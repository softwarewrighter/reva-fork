//! Editing a [`Text`]: replacing, typing, deleting, moving the caret.

use crate::pos::moved;

use crate::text::{Motion, Text};

impl Text {
    /// A text holding `value`, the caret at its end.
    pub fn new(value: &str, multiline: bool) -> Text {
        let chars: Vec<char> = value.chars().collect();
        Text {
            caret: chars.len(),
            chars,
            multiline,
            ..Text::default()
        }
    }

    /// The selection, start before end; `None` if nothing is selected.
    pub fn selection(&self) -> Option<(usize, usize)> {
        let a = self.anchor?;
        let (a, b) = (a.min(self.caret), a.max(self.caret));
        (a < b).then_some((a, b))
    }

    /// Select `a`..`b`, the caret at `b`; an empty range selects nothing.
    pub fn select(&mut self, a: usize, b: usize) {
        let len = self.chars.len();
        let (a, b) = (a.min(len), b.min(len));
        self.caret = b;
        self.anchor = (a != b).then_some(a);
    }

    /// Put `s` at the caret, replacing the selection; the caret ends after
    /// it.  One undo step.
    pub fn insert(&mut self, s: &str) {
        self.edit(s, false);
    }

    /// Backspace (`forward` false) or Delete: the selection, else one
    /// character before or after the caret.
    pub fn delete(&mut self, forward: bool) {
        if self.selection().is_none() {
            let to = moved(
                &self.chars,
                self.caret,
                if forward { Motion::Right } else { Motion::Left },
            );
            self.select(self.caret, to);
        }
        self.insert("");
    }

    /// Move the caret; with `extend` (Shift held) the selection grows or
    /// shrinks with it, otherwise it goes.
    pub fn move_caret(&mut self, motion: Motion, extend: bool) {
        let anchor = if extend {
            self.anchor.unwrap_or(self.caret)
        } else {
            self.caret
        };
        let to = moved(&self.chars, self.caret, motion);
        self.select(if extend { anchor } else { to }, to);
        self.typing = false;
    }
}
