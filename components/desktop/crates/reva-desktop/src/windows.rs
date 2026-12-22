//! More windows (the canvas, panes in windows of their own, tiled or
//! cascaded), the Dock icon.

use std::collections::VecDeque;
use std::sync::Mutex;

/// The pane windows `popup` made that the page has not asked about yet,
/// oldest first: the page asks (`pane_opened`) right after each
/// `window.open`, in the same order, so the first is its window.
static OPENED: Mutex<VecDeque<String>> = Mutex::new(VecDeque::new());

/// Windows `open_window` may open: each is `<name>.html` from the page.
const WINDOWS: &[(&str, f64, f64)] = &[("canvas", 820.0, 880.0)];

/// Open window `name` (or show it if it is open).  `async`, so it runs off
/// the main thread: on Windows a synchronous command that builds a window
/// deadlocks (WebView2 needs the main thread the command is blocking;
/// Tauri's docs say so, and the smoke test's turtle check hung there).
#[tauri::command]
pub async fn open_window(app: tauri::AppHandle, name: String, title: String) -> Result<(), String> {
    use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};
    let &(name, w, h) = WINDOWS
        .iter()
        .find(|(n, _, _)| *n == name)
        .ok_or(format!("no window named {name}"))?;
    if let Some(win) = app.get_webview_window(name) {
        let _ = win.show();
        let _ = win.set_focus();
        return Ok(());
    }
    // Placement is left to the window manager.
    WebviewWindowBuilder::new(&app, name, WebviewUrl::App(format!("{name}.html").into()))
        .title(title)
        .inner_size(w, h)
        .build()
        .map(drop)
        .map_err(|e| format!("{name}: {e}"))
}

/// Show `png` as the app's Dock and app-switcher icon.  macOS takes these
/// from the running bundle, not from windows, so `set_icon` alone leaves
/// Reva's; NSApplication's `applicationIconImage` replaces it until the app
/// quits.  Finder and Launchpad still show the bundle's own icon.
#[cfg(target_os = "macos")]
pub fn set_dock_icon(png: &[u8]) {
    use objc2::{AllocAnyThread, MainThreadMarker};
    use objc2_app_kit::{NSApplication, NSImage};
    use objc2_foundation::NSData;
    let Some(mtm) = MainThreadMarker::new() else {
        return;
    };
    let data = NSData::with_bytes(png);
    if let Some(img) = NSImage::initWithData(NSImage::alloc(), &data) {
        // SAFETY: on the main thread (mtm), with a non-nil image.
        unsafe { NSApplication::sharedApplication(mtm).setApplicationIconImage(Some(&img)) };
    }
}

/// A window the page opens with `window.open` (a pane in a window of its
/// own, www/panes/popout.js): a native window sharing the page's web view
/// setup (Tauri's `window_features`), so the page draws into it and its
/// keys reach the page's handlers.  Its title follows the document's.
pub fn popup(
    app: &tauri::AppHandle,
    features: tauri::webview::NewWindowFeatures,
) -> tauri::webview::NewWindowResponse<tauri::Wry> {
    use std::sync::atomic::{AtomicU32, Ordering};
    use tauri::webview::NewWindowResponse;
    static NEXT: AtomicU32 = AtomicU32::new(1);
    let label = format!("pane-{}", NEXT.fetch_add(1, Ordering::Relaxed));
    let blank = tauri::WebviewUrl::External("about:blank".parse().expect("about:blank"));
    let made = tauri::WebviewWindowBuilder::new(app, label, blank)
        .window_features(features)
        .on_document_title_changed(|win, title| drop(win.set_title(&title)))
        .build();
    match made {
        Ok(window) => {
            if let Ok(mut q) = OPENED.lock() {
                q.push_back(window.label().to_string());
            }
            NewWindowResponse::Create { window }
        }
        Err(e) => {
            eprintln!("reva-desktop: a pane's window: {e}");
            NewWindowResponse::Deny
        }
    }
}

/// The label of the pane window the page opened last (see `OPENED`), so
/// it can close it: WebKit's `window.close()` reaches no handler of wry's
/// (no `webViewDidClose`), and the window would stay.
#[tauri::command]
pub fn pane_opened() -> Option<String> {
    OPENED.lock().ok()?.pop_front()
}

/// Pane window `label` (one `popup` made; no other): `close` it, or
/// `focus` it, to the front with the keyboard (Tab into a pane there:
/// WebKit's `window.focus()`, like its `close()`, reaches nothing in wry).
/// `focus` of `main` too, Tab back.
#[tauri::command]
pub async fn pane_window(app: tauri::AppHandle, label: String, act: String) -> Result<(), String> {
    use tauri::Manager;
    let ours = label.starts_with("pane-") || (label == "main" && act == "focus");
    let Some(w) = app.get_webview_window(&label).filter(|_| ours) else {
        return Err(format!("not a pane's window: {label}"));
    };
    match act.as_str() {
        "close" => w.destroy(),
        "focus" => w.set_focus(),
        _ => return Err(format!("{label}: no {act}")),
    }
    .map_err(|e| format!("{label}: {e}"))
}

/// Tile (a grid) or cascade (steps) every window of the app on the work
/// area of the main window's screen: the Layout menu's, C-o t, C-o C-t.
#[tauri::command]
pub async fn arrange_windows(app: tauri::AppHandle, mode: String) -> Result<(), String> {
    use tauri::{Manager, PhysicalPosition, PhysicalSize};
    let all = app.webview_windows();
    let main = all.get("main").ok_or("no main window")?;
    let screen = main
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| main.primary_monitor().ok().flatten());
    let area = *screen.ok_or("no screen")?.work_area();
    let mut wins: Vec<_> = all
        .values()
        .filter(|w| w.is_visible().unwrap_or(false))
        .collect();
    // the main window first, the others in the order they opened
    wins.sort_by_key(|w| (w.label() != "main", w.label().len(), w.label().to_string()));
    let rect = (
        area.position.x,
        area.position.y,
        area.size.width as i32,
        area.size.height as i32,
    );
    for (w, (x, y, ww, hh)) in wins.iter().zip(places(&mode, wins.len(), rect)) {
        let _ = w.unminimize();
        let _ = w.set_position(PhysicalPosition::new(x, y));
        let _ = w.set_size(PhysicalSize::new(ww.max(200) as u32, hh.max(150) as u32));
    }
    Ok(())
}

/// The places of `n` windows in `area` (x, y, width, height): a grid for
/// `tile`, steps of 40 for `cascade` (as popout.js's `places`).
fn places(mode: &str, n: usize, (x, y, w, h): (i32, i32, i32, i32)) -> Vec<(i32, i32, i32, i32)> {
    if mode == "cascade" {
        let (ww, hh) = (w * 3 / 5, h * 7 / 10);
        return (0..n as i32)
            .map(|i| (x + 40 * (i % 8), y + 40 * (i % 8), ww, hh))
            .collect();
    }
    let cols = (n as f64).sqrt().ceil().max(1.0) as i32;
    let rows = (n as i32 + cols - 1) / cols;
    (0..n as i32)
        .map(|i| {
            let (c, r) = (i % cols, i / cols);
            let (x0, y0) = (x + w * c / cols, y + h * r / rows);
            (
                x0,
                y0,
                x + w * (c + 1) / cols - x0,
                y + h * (r + 1) / rows - y0,
            )
        })
        .collect()
}
