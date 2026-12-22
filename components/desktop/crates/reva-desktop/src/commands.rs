//! The page's commands: its start, files written and removed, output for
//! `--print-output`, `bye`, and links opened in the system browser.

use reva_desktop_pkg::paths::{from_latin1, real_path, web_url};
use reva_desktop_pkg::snapshot::layered;
use reva_desktop_state::state::{Session, State};
use serde::Serialize;
use std::fs;
use std::sync::Mutex;

/// What `session` sends: the session and the folder's files.
#[derive(Serialize)]
pub struct Start {
    #[serde(flatten)]
    session: Session,
    files: Vec<(String, String)>,
    /// The person's key settings (the Keys dialog's table), if saved.
    keys: Option<String>,
}

/// The session and the folder's files, for the page to start with.
#[tauri::command]
pub fn session(state: tauri::State<'_, Mutex<State>>) -> Start {
    let st = state.lock().unwrap();
    let mut session = st.session.clone();
    let files = layered(st.base.as_deref(), &st.root, &mut session.notes);
    let keys = crate::keys::keys_file().and_then(|f| fs::read_to_string(f).ok());
    Start {
        session,
        files,
        keys,
    }
}

/// The saved image to start from, as raw bytes (an ArrayBuffer in the
/// page), when the session says there is one.
#[tauri::command]
pub fn image(state: tauri::State<'_, Mutex<State>>) -> Result<tauri::ipc::Response, String> {
    let st = state.lock().unwrap();
    let path = st.image.as_ref().ok_or("no image")?;
    let bytes = fs::read(path).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(tauri::ipc::Response::new(bytes))
}

/// Write a file the VM wrote (under the folder only).
#[tauri::command]
pub fn write_file(
    state: tauri::State<'_, Mutex<State>>,
    path: String,
    data: String,
) -> Result<(), String> {
    let st = state.lock().unwrap();
    let Some(p) = real_path(&st.root, &path) else {
        return Ok(());
    };
    let bytes = from_latin1(&data).ok_or("file data is not bytes")?;
    if let Some(dir) = p.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("{path}: {e}"))?;
    }
    fs::write(&p, bytes).map_err(|e| format!("{path}: {e}"))
}

/// Remove a file the VM removed (under the folder only).
#[tauri::command]
pub fn remove_file(state: tauri::State<'_, Mutex<State>>, path: String) -> Result<(), String> {
    let st = state.lock().unwrap();
    let Some(p) = real_path(&st.root, &path) else {
        return Ok(());
    };
    match fs::remove_file(&p) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(format!("{path}: {e}")),
        _ => Ok(()),
    }
}

/// Copy what Reva printed to stdout (`--print-output`).
#[tauri::command]
pub fn print(text: String) {
    use std::io::Write;
    let mut out = std::io::stdout().lock();
    let _ = out.write_all(text.as_bytes());
    let _ = out.flush();
}

/// `bye`: close the app with Forth's exit code.
#[tauri::command]
pub fn halt(app: tauri::AppHandle, code: i32) {
    app.exit(code);
}

/// Open an http(s) link (the About dialog's) in the system browser.  Any
/// other scheme is refused, so the page cannot launch local programs.
#[tauri::command]
pub fn open_url(url: String) -> Result<(), String> {
    if !web_url(&url) {
        return Err(format!("not an http(s) link: {url}"));
    }
    let mut c = if cfg!(target_os = "macos") {
        std::process::Command::new("open")
    } else if cfg!(windows) {
        std::process::Command::new("explorer")
    } else {
        std::process::Command::new("xdg-open")
    };
    c.arg(&url)
        .spawn()
        .map(|mut child| drop(std::thread::spawn(move || child.wait())))
        .map_err(|e| format!("{url}: {e}"))
}
