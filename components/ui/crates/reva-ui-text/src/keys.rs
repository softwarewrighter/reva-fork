//! Keys: what a key does to a text, as reva-ui-base's codes name them.

use reva_ui_base::keys::{
    BS, CR, CTRL, DEL, DOWN, END, HOME, LEFT, PGDN, PGUP, RIGHT, SHIFT, UP, printable,
};

use crate::pos::{line_bounds, line_col, paragraph};
use crate::text::{Mark, Motion, Text};

/// Emacs keys (as the REPL's line editor has them): Ctrl and a letter, and
/// the key it stands for.  Ctrl-K, kill to the end of the line, is apart.
const EMACS: &[(char, u32)] = &[
    ('A', HOME),
    ('E', END),
    ('B', LEFT),
    ('F', RIGHT),
    ('P', UP),
    ('N', DOWN),
    ('D', DEL),
    ('H', BS),
];

/// The motion of key `code` (Shift aside), Page Up and Down by `page`
/// lines; `None` if it does not move the caret.
pub fn motion(code: u32, page: usize) -> Option<Motion> {
    let ctrl = code & CTRL != 0;
    Some(match code & !(SHIFT | CTRL) {
        LEFT if ctrl => Motion::WordLeft,
        RIGHT if ctrl => Motion::WordRight,
        LEFT => Motion::Left,
        RIGHT => Motion::Right,
        PGUP => Motion::PageUp(page),
        PGDN => Motion::PageDown(page),
        UP => Motion::Up,
        DOWN => Motion::Down,
        HOME if ctrl => Motion::TextStart,
        HOME => Motion::LineStart,
        END if ctrl => Motion::TextEnd,
        END => Motion::LineEnd,
        _ => return None,
    })
}

impl Text {
    /// Edit as key `code` (reva-ui-base's `keys`) does: typing, Backspace,
    /// Delete, Enter in a multiline, the arrows, Home and End (with Ctrl
    /// the ends of the text; with Shift extending the selection).  The
    /// Emacs keys too: Ctrl-A, -E, -B, -F, -P, -N, -D, -H, and Ctrl-K killing
    /// to the end of the line (or joining the next).  Ctrl-Z undoes (Cmd-Z
    /// in the page), Ctrl-Y redoes.  False if the key does not edit.
    pub fn key(&mut self, code: u32) -> bool {
        if code == ('Z' as u32 | CTRL) || code == ('Y' as u32 | CTRL) {
            if code & 0xFF == 'Z' as u32 {
                self.undo()
            } else {
                self.redo()
            };
            return true;
        }
        if code == ('K' as u32 | CTRL) {
            self.move_caret(Motion::LineEnd, true);
            self.delete(true);
            return true;
        }
        let code = EMACS
            .iter()
            .find(|e| code == (e.0 as u32 | CTRL))
            .map_or(code, |e| e.1);
        let shift = code & SHIFT != 0;
        let page = if self.page == 0 { 10 } else { self.page };
        let motion = motion(code, page);
        match (motion, code) {
            (Some(m), _) => self.move_caret(m, shift || self.marking),
            (None, BS) => self.delete(false),
            (None, DEL) => self.delete(true),
            (None, c) if self.cut(c) => {}
            (None, CR) if self.multiline => self.insert("\n"),
            _ => match printable(code) {
                Some(c) => self.edit(c.encode_utf8(&mut [0; 4]), true),
                None => return false,
            },
        }
        true
    }

    /// Ctrl-Backspace and Ctrl-Delete (Option on a Mac): a word, or the
    /// selection; Ctrl-X, when the program has no use for it, the
    /// selection (the page has copied it already).  False for other keys.
    fn cut(&mut self, code: u32) -> bool {
        let word = match code {
            c if c == BS | CTRL => Motion::WordLeft,
            c if c == DEL | CTRL => Motion::WordRight,
            c if c == 'X' as u32 | CTRL && self.selection().is_some() => Motion::Left,
            _ => return false,
        };
        if self.selection().is_none() {
            self.move_caret(word, true);
        }
        self.delete(true);
        true
    }

    /// A mark key (see [`Mark`]).
    pub fn mark(&mut self, what: Mark) {
        let (a, b) = match what {
            Mark::Set => (self.caret, self.caret),
            Mark::Exchange => (self.caret, self.anchor.unwrap_or(self.caret)),
            Mark::Line => line_bounds(&self.chars, line_col(&self.chars, self.caret).0),
            Mark::Paragraph => paragraph(&self.chars, self.caret),
            Mark::All => (0, self.chars.len()),
            Mark::Cancel => (self.caret, self.caret),
        };
        self.select(a, b);
        self.marking = matches!(what, Mark::Set | Mark::Exchange);
        self.typing = false;
    }
}
