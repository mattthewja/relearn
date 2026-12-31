// Exporting and importing topic files. The dialogs open here, not from the
// page, so the page can only reach a file the user has just picked.

use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

use crate::storage;

/// Far larger than any real list; stops a wrongly picked huge file filling memory.
const MAX_IMPORT_BYTES: u64 = 20 * 1024 * 1024;

#[derive(Debug, serde::Serialize)]
pub struct ImportedFile {
    name: String,
    contents: String,
}

/// Ask where to save, then save. Returns the file name, or None if cancelled.
/// Async so the dialog doesn't block the main thread.
#[tauri::command]
pub async fn export_file(
    app: AppHandle,
    window: WebviewWindow,
    suggested_name: String,
    contents: String,
) -> Result<Option<String>, String> {
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Export topics")
        .set_file_name(suggested_name)
        .add_filter("Relearn topics", &["json"])
        .blocking_save_file();
    let Some(picked) = picked else { return Ok(None) };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    export_to(&path, &storage::data_dir(&app)?, &contents)?;
    Ok(Some(file_name(&path)))
}

/// Ask for a file and read it. Returns None if cancelled.
#[tauri::command]
pub async fn import_file(app: AppHandle, window: WebviewWindow) -> Result<Option<ImportedFile>, String> {
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Import topics")
        .add_filter("Relearn topics", &["json"])
        .blocking_pick_file();
    let Some(picked) = picked else { return Ok(None) };
    let path = picked.into_path().map_err(|e| e.to_string())?;
    read_import(&path).map(Some)
}

fn file_name(path: &Path) -> String {
    path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()
}

/// The system dialog has already asked before replacing an existing file.
fn export_to(path: &Path, data_dir: &Path, contents: &str) -> Result<(), String> {
    // Exporting over topics.json or settings.json could damage the live data.
    let folder = path.parent().map(PathBuf::from).unwrap_or_default();
    if let (Ok(folder), Ok(data)) = (folder.canonicalize(), data_dir.canonicalize()) {
        if folder == data {
            return Err("That folder holds Relearn's own files. Choose another folder.".into());
        }
    }
    storage::write_atomically(path, contents)
}

fn read_import(path: &Path) -> Result<ImportedFile, String> {
    let name = file_name(path);
    let size = fs::metadata(path).map_err(|e| e.to_string())?.len();
    if size > MAX_IMPORT_BYTES {
        return Err(format!("{name} is too large to be a Relearn topics file."));
    }
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let text = String::from_utf8(bytes).map_err(|_| format!("{name} is not a Relearn topics file."))?;
    // Some editors add a byte order mark, which JSON doesn't allow.
    let contents = text.strip_prefix('\u{feff}').unwrap_or(&text).to_string();
    Ok(ImportedFile { name, contents })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("relearn-transfer-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn exports_then_reads_back_the_same_text() {
        let (backup, data) = (temp_dir("out"), temp_dir("out-data"));
        let file = backup.join("backup.json");
        fs::write(&file, "an older file the user chose to replace").unwrap();
        export_to(&file, &data, "[{\"name\":\"Café\"}]").unwrap();
        let read = read_import(&file).unwrap();
        assert_eq!((read.name.as_str(), read.contents.as_str()), ("backup.json", "[{\"name\":\"Café\"}]"));
        assert_eq!(fs::read_dir(&backup).unwrap().count(), 1); // no temporary file left
    }

    #[test]
    fn refuses_to_export_into_the_data_folder() {
        let data = temp_dir("own");
        fs::write(data.join("settings.json"), "{}").unwrap();
        assert!(export_to(&data.join("settings.json"), &data, "[]").is_err());
        assert_eq!(fs::read_to_string(data.join("settings.json")).unwrap(), "{}");
    }

    #[test]
    fn drops_a_byte_order_mark_and_refuses_binary_files() {
        let dir = temp_dir("bom");
        fs::write(dir.join("bom.json"), "\u{feff}[]").unwrap();
        assert_eq!(read_import(&dir.join("bom.json")).unwrap().contents, "[]");
        fs::write(dir.join("photo.json"), [0xff, 0xd8, 0xff]).unwrap();
        assert!(read_import(&dir.join("photo.json")).unwrap_err().contains("not a Relearn topics file"));
    }
}
