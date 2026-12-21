//! The Layout menu: how the dialogs' panes are arranged (the page's
//! `www/panes/menubar.js` has the same items, for the browser).  On a Mac it
//! joins the app's usual menus at the top of the screen; on Windows and
//! Linux it is the window's menu bar.  An item sends its action to the page
//! as the `reva-menu` event (host.js `onMenu`).

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{App, Emitter};

/// The items: label and action ("-": a line between).
const LAYOUT: &[(&str, &str)] = &[
    ("Stacked", "stacked"),
    ("Side by side", "side"),
    ("Two over one wide", "over"),
    ("One beside two", "beside"),
    ("The program's layout", "program"),
    ("-", ""),
    ("Rotate the panes", "rotate"),
    ("Swap with the next pane", "swap"),
    ("-", ""),
    ("Larger text, every pane", "font+"),
    ("Smaller text, every pane", "font-"),
    ("Normal text, every pane", "font0"),
    ("-", ""),
    ("Pop the Pane Out, or Back  (C-o d)", "pop"),
    ("Every Pane in Its Own Window", "popall"),
    ("All Panes Back in One Window", "back"),
    ("Tile the Windows  (C-o t)", "tile"),
    ("Cascade the Windows  (C-o C-t)", "cascade"),
    ("-", ""),
    ("Keys…", "keys"),
];

/// The app's menus with the Layout menu added; its items to the page.
pub fn add(app: &App) -> tauri::Result<()> {
    let h = app.handle();
    let layout = Submenu::new(h, "Layout", true)?;
    for (label, action) in LAYOUT {
        if *label == "-" {
            layout.append(&PredefinedMenuItem::separator(h)?)?;
        } else {
            layout.append(&MenuItem::with_id(h, *action, *label, true, None::<&str>)?)?;
        }
    }
    let menu = Menu::default(h)?;
    menu.append(&layout)?;
    app.set_menu(menu)?;
    app.on_menu_event(|app, e| {
        let _ = app.emit_to("main", "reva-menu", e.id().0.clone());
    });
    Ok(())
}
