//! A script of events, one per line:
//!
//! ```text
//! # a comment
//! key K_F6          a key, by IUP's name or code
//! type 2 3 +        the characters, one key each
//! click 5           a button, toggle or menu item (by handle)
//! focus 3
//! caret 4 2 5       text element 4's caret on line 2, column 5 (from 1)
//! select 4 0 5      characters 0 to 5 of text element 4 selected (a drag)
//! paste =a\sb\n     text pasted into the focused text (escaped as
//!                   attribute values are: \s a space, \n a new line)
//! size 4 40 12      text element 4 shows 40 columns, 12 lines
//! tap 12 6          a click at column 12, row 6 of the 80x24 screen
//!                   (from 0): the events it gives in the page or terminal
//! close 1           a dialog's close box
//! file /tmp/a.txt   the answer to a file dialog
//! cancel            a file dialog cancelled
//! screen 100x30     print the screen as the TUI shows it (80x24 by default)
//! ```

use std::collections::VecDeque;

use reva_ui_mirror::mirror::Mirror;

/// The events not yet given, and what the host showed so far.
#[derive(Clone, Debug, Default)]
pub struct UiScript {
    pub lines: VecDeque<String>,
    /// The UI as the changes sent so far describe it, for `screen`.
    pub mirror: Mirror,
}

/// The script `text` as lines of events: comments and blank lines left
/// out, `type` made one `key` per character.
pub fn lines(text: &str) -> VecDeque<String> {
    let mut out = VecDeque::new();
    for line in text
        .lines()
        .map(str::trim_end)
        .filter(|l| !l.trim().is_empty() && !l.starts_with('#'))
    {
        match line.strip_prefix("type ") {
            Some(chars) => out.extend(chars.chars().map(|c| format!("key {}", c as u32))),
            None => out.push_back(line.trim().to_string()),
        }
    }
    out
}
