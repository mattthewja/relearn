// Whether the system will really start Relearn at sign-in. The autostart
// plugin turns it on and off, but its own check can't tell "no entry" from
// "the user turned it off in Windows' Startup apps", which must be respected.

use tauri::AppHandle;

#[derive(serde::Serialize, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum StartupState {
    On,
    /// No entry, or an entry for a copy of Relearn somewhere else.
    Off,
    /// The user turned it off in the system's settings, whether or not the entry is still there.
    Blocked,
}

#[cfg(windows)]
#[tauri::command]
pub fn startup_state(app: AppHandle) -> Result<StartupState, String> {
    use windows_registry::CURRENT_USER;
    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

    let name = &app.package_info().name; // the name the autostart plugin uses
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let command = CURRENT_USER.open(RUN).and_then(|key| key.get_string(name)).ok();
    let approval = CURRENT_USER.open(APPROVED).and_then(|key| key.get_value(name)).ok();
    Ok(state_from(command.as_deref(), approval.as_deref(), &exe.display().to_string()))
}

#[cfg(not(windows))]
#[tauri::command]
pub fn startup_state(app: AppHandle) -> Result<StartupState, String> {
    use tauri_plugin_autostart::ManagerExt;
    let on = app.autolaunch().is_enabled().map_err(|e| e.to_string())?;
    Ok(if on { StartupState::On } else { StartupState::Off })
}

/// `command` is the entry in the Run key. `approval` is Windows' own record
/// of its switch: an odd first byte means the user turned the entry off.
#[cfg(any(windows, test))]
fn state_from(command: Option<&str>, approval: Option<&[u8]>, exe: &str) -> StartupState {
    let ours = command.is_some_and(|c| c.to_lowercase().contains(&exe.to_lowercase()));
    if approval.and_then(|a| a.first()).is_some_and(|first| first % 2 == 1) {
        StartupState::Blocked
    } else if ours {
        StartupState::On
    } else {
        StartupState::Off
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const EXE: &str = r"C:\Users\me\AppData\Local\Relearn\relearn.exe";
    const ENTRY: &str = r#""c:\users\me\appdata\local\relearn\Relearn.exe" --hidden"#;

    #[test]
    fn on_when_the_entry_starts_this_copy() {
        assert_eq!(state_from(Some(ENTRY), None, EXE), StartupState::On);
        assert_eq!(state_from(Some(ENTRY), Some(&[2, 0, 0, 0]), EXE), StartupState::On);
        assert_eq!(state_from(Some(ENTRY), Some(&[6, 0, 0, 0]), EXE), StartupState::On);
    }

    #[test]
    fn off_without_an_entry_or_with_one_for_another_copy() {
        assert_eq!(state_from(None, None, EXE), StartupState::Off);
        assert_eq!(state_from(None, Some(&[2, 0, 0, 0]), EXE), StartupState::Off);
        assert_eq!(state_from(Some(r#""D:\old\relearn.exe" --hidden"#), None, EXE), StartupState::Off);
    }

    #[test]
    fn blocked_when_turned_off_in_windows() {
        assert_eq!(state_from(Some(ENTRY), Some(&[3, 0, 0, 0]), EXE), StartupState::Blocked);
        assert_eq!(state_from(Some(ENTRY), Some(&[7, 0, 0, 0]), EXE), StartupState::Blocked);
        // Windows keeps the choice when the entry goes, for example after uninstalling.
        assert_eq!(state_from(None, Some(&[3, 0, 0, 0]), EXE), StartupState::Blocked);
    }
}
