// Reading and writing Relearn's data files.

use std::fs;
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::thread::sleep;
use std::time::Duration;

use tauri::{AppHandle, Manager};

/// The only files the page may read or write.
const DATA_FILES: [&str; 2] = ["topics.json", "settings.json"];

/// The one place that decides where Relearn keeps its files:
/// %APPDATA%\Relearn on Windows, ~/.config/Relearn on Linux (the same
/// folders version 0.1 used). Development builds use "Relearn-dev", or
/// RELEARN_DATA_DIR if it is set. To share topics between systems later,
/// change this to a folder on a shared partition.
pub fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if cfg!(debug_assertions) {
        if let Ok(dir) = std::env::var("RELEARN_DATA_DIR") {
            return Ok(PathBuf::from(dir));
        }
    }
    let base = app.path().config_dir().map_err(|e| e.to_string())?;
    Ok(base.join(if cfg!(debug_assertions) { "Relearn-dev" } else { "Relearn" }))
}

fn data_file(app: &AppHandle, name: &str) -> Result<PathBuf, String> {
    if !DATA_FILES.contains(&name) {
        return Err(format!("Unknown data file: {name}"));
    }
    Ok(data_dir(app)?.join(name))
}

#[derive(serde::Serialize)]
pub struct DataFile {
    location: String,
    contents: Option<String>,
    error: Option<String>,
}

#[tauri::command]
pub fn read_data(app: AppHandle, name: String) -> Result<DataFile, String> {
    let path = data_file(&app, &name)?;
    let location = path.display().to_string();
    Ok(match fs::read_to_string(&path) {
        Ok(contents) => DataFile { location, contents: Some(contents), error: None },
        Err(e) if e.kind() == ErrorKind::NotFound => DataFile { location, contents: None, error: None },
        Err(e) => DataFile { location, contents: None, error: Some(e.to_string()) },
    })
}

#[tauri::command]
pub fn write_data(app: AppHandle, name: String, contents: String) -> Result<(), String> {
    let path = data_file(&app, &name)?;
    write_json_safely(&path, &contents)
}

/// Show the file in the system file manager (or its folder if it doesn't exist yet).
#[tauri::command]
pub fn reveal_data(app: AppHandle, name: String) -> Result<(), String> {
    let path = data_file(&app, &name)?;
    if path.exists() {
        tauri_plugin_opener::reveal_item_in_dir(&path).map_err(|e| e.to_string())
    } else {
        let dir = data_dir(&app)?;
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        tauri_plugin_opener::open_path(dir.display().to_string(), None::<&str>).map_err(|e| e.to_string())
    }
}

/// Write JSON so a crash leaves either the old file or the new one, never half.
/// Refuses to replace an existing file that is not valid JSON: that file may
/// hold the user's only copy of their topics.
pub fn write_json_safely(path: &Path, contents: &str) -> Result<(), String> {
    serde_json::from_str::<serde_json::Value>(contents).map_err(|e| format!("Refusing to save invalid JSON: {e}"))?;
    match fs::read_to_string(path) {
        Ok(existing) => {
            if serde_json::from_str::<serde_json::Value>(&existing).is_err() {
                return Err(format!("{} can't be read, so it was not overwritten.", path.display()));
            }
        }
        Err(e) if e.kind() == ErrorKind::NotFound => {}
        Err(e) => return Err(format!("{} can't be read, so it was not overwritten: {e}", path.display())),
    }
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    write_atomically(path, contents)
}

/// Write to a temporary file beside `path`, flush it, then rename it into place.
pub fn write_atomically(path: &Path, contents: &str) -> Result<(), String> {
    let tmp = path.with_extension("json.tmp");
    {
        let mut file = fs::File::create(&tmp).map_err(|e| e.to_string())?;
        file.write_all(contents.as_bytes()).map_err(|e| e.to_string())?;
        file.sync_all().map_err(|e| e.to_string())?;
    }
    rename_with_retry(&tmp, path)
}

/// On Windows, antivirus or indexing can lock a file for a moment.
fn rename_with_retry(from: &Path, to: &Path) -> Result<(), String> {
    let mut attempt = 0;
    loop {
        match fs::rename(from, to) {
            Ok(()) => return Ok(()),
            Err(e) if e.kind() == ErrorKind::PermissionDenied && attempt < 5 => {
                attempt += 1;
                sleep(Duration::from_millis(50 * attempt));
            }
            Err(e) => return Err(e.to_string()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("relearn-test-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn writes_and_replaces_valid_json() {
        let file = temp_dir("write").join("topics.json");
        write_json_safely(&file, "[]").unwrap();
        write_json_safely(&file, "[{\"id\":\"a\"}]").unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "[{\"id\":\"a\"}]");
        assert!(!file.with_extension("json.tmp").exists());
    }

    #[test]
    fn keeps_an_unreadable_file() {
        let file = temp_dir("keep").join("topics.json");
        fs::write(&file, "[{\"id\":\"half writ").unwrap();
        assert!(write_json_safely(&file, "[]").is_err());
        assert_eq!(fs::read_to_string(&file).unwrap(), "[{\"id\":\"half writ");
    }

    #[test]
    fn refuses_invalid_json() {
        let file = temp_dir("invalid").join("topics.json");
        assert!(write_json_safely(&file, "not json").is_err());
        assert!(!file.exists());
    }
}
