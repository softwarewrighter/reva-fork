//! The person's key settings (the Keys dialog's table), in the file the
//! terminal reads too.

use std::fs;

/// The person's key settings, from the Keys dialog: kept where the
/// terminal reads them too (reva-ui-base's `keys_file`).
#[tauri::command]
pub fn save_keys(text: String) -> Result<(), String> {
    let file = keys_file().ok_or("no home folder for the key settings")?;
    file.parent()
        .map(fs::create_dir_all)
        .transpose()
        .map_err(|e| e.to_string())?;
    fs::write(&file, text).map_err(|e| format!("{}: {e}", file.display()))
}

pub fn keys_file() -> Option<std::path::PathBuf> {
    reva_ui_base::keys::keys_file(|n| std::env::var(n).ok())
}
