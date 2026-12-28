//! Key aliases: home-row chords for the keys programs bind (the function
//! keys above all) and the mark keys, so no one needs the function row.
//! A prefix (C-o, unless the person chose another) and the keys after it,
//! as a table a renderer may replace (the `keymap` event: the page's Keys
//! dialog).  An alias applies only when the program has no callback for
//! the chord itself, so a program's own keys always win.

use reva_ui_base::change::Change;
use reva_ui_base::keys::{CTRL, SHIFT, SP, from_name, name};
use reva_ui_text::text::Mark;

use crate::keytable::{Action, Keymap};
use crate::ui::{Call, Event, Ui};

impl Ui {
    /// A key or a `keymap` event the aliases take: `Some(what it does)`;
    /// `None` to go on as usual.
    pub(crate) fn alias(&mut self, event: Event) -> Option<Option<Call>> {
        let code = match event {
            Event::Keymap => {
                let text = std::mem::take(&mut self.carried);
                self.keymap = Keymap::parse(&text).unwrap_or_default();
                return Some(None);
            }
            Event::Key(code) => code,
            _ => return None,
        };
        if std::mem::take(&mut self.keymap.bypass) {
            return None;
        }
        let target = self.focus.or_else(|| self.shown.last().copied())?;
        let own = name(code).is_some_and(|n| self.tree.callback(target, &n).is_some());
        if let Some(keys) = self.keymap.pending.take() {
            return Some(self.after_prefix(keys, code));
        }
        if own {
            return None;
        }
        if code == self.keymap.prefix {
            self.keymap.pending = Some(vec![]);
            return Some(None);
        }
        self.mark_key(code)
    }

    /// A key after the prefix: an alias's action, more keys awaited, or
    /// nothing (C-g, or keys the table does not have).
    fn after_prefix(&mut self, mut keys: Vec<u32>, code: u32) -> Option<Call> {
        if code == 'G' as u32 | CTRL {
            return None;
        }
        keys.push(code);
        let found = self
            .keymap
            .table
            .iter()
            .find(|(k, _)| *k == keys)
            .map(|e| e.1.clone());
        if found.is_none() && self.keymap.table.iter().any(|(k, _)| k.starts_with(&keys)) {
            self.keymap.pending = Some(keys);
            return None;
        }
        let focus = self.focus?;
        match found? {
            Action::Key(c) => self.event(Event::Key(c)),
            Action::Run => {
                let sel = self
                    .texts
                    .get(&focus)
                    .is_some_and(|t| t.selection().is_some());
                self.event(Event::Key(from_name("K_F6")? | if sel { SHIFT } else { 0 }))
            }
            Action::Literal => {
                self.keymap.bypass = true;
                self.event(Event::Key(self.keymap.prefix))
            }
            Action::NextPane => {
                let dialog = *self.tree.dialog_path(focus).last()?;
                let panes: Vec<_> = self
                    .focusable(dialog)
                    .into_iter()
                    .filter(|h| self.texts.contains_key(h))
                    .collect();
                let at = panes.iter().position(|h| *h == focus).map_or(0, |i| i + 1);
                self.event(Event::Focus(*panes.get(at % panes.len().max(1))?))
            }
            Action::Tell(name, value) => {
                self.tree.changes.push(Change::Attr {
                    handle: focus,
                    name: name.into(),
                    value: Some(value.into()),
                });
                None
            }
            Action::Mark(m) => self.mark_text(m),
        }
    }

    /// C-SPC sets the mark in the focused text; C-g drops it (and the
    /// selection), when there is one, else C-g is the program's.
    fn mark_key(&mut self, code: u32) -> Option<Option<Call>> {
        let text = self.texts.get(&self.focus?)?;
        match code {
            c if c == SP | CTRL => Some(self.mark_text(Mark::Set)),
            c if c == 'G' as u32 | CTRL && (text.marking || text.selection().is_some()) => {
                Some(self.mark_text(Mark::Cancel))
            }
            _ => None,
        }
    }

    fn mark_text(&mut self, m: Mark) -> Option<Call> {
        let focus = self.focus?;
        self.texts.get_mut(&focus)?.mark(m);
        self.note_text(focus);
        None
    }
}
