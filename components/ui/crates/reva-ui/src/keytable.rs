//! The table of key aliases: the prefix and the keys after it, what they
//! do, the defaults, and the table as text (the `keymap` event; the
//! page's Keys dialog).  [`crate::keymap`] uses it.

use reva_ui_base::keys::{CTRL, SP, code, from_name};
use reva_ui_text::text::Mark;
/// What an alias does.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Action {
    /// A key the program binds (`K_F6`).
    Key(u32),
    /// F6, or Shift-F6 when the focused text has a selection.
    Run,
    /// The focus to the next text pane.
    NextPane,
    /// The renderer is told: ZOOM (+, -, 0) or COMMAND (keys); not kept.
    Tell(&'static str, &'static str),
    Mark(Mark),
    /// The prefix itself, to the program.
    Literal,
}

/// The prefix, the table, and the keys typed after the prefix so far.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Keymap {
    pub prefix: u32,
    pub table: Vec<(Vec<u32>, Action)>,
    pub pending: Option<Vec<u32>>,
    /// The next key goes to the program as it is (an alias's own).
    pub bypass: bool,
}

/// The table after the prefix, but for the function keys (made in
/// [`Keymap::default`]): keys, then what they do.
pub const DEFAULT: &str = "e run\na cF6\no next-pane\nw F8\n? keys\n, keys\nC-+ zoom+\nC-= zoom+\n\
C-- zoom-\nC-0 zoom0\nd pop\nt tile\nC-t cascade\nSPC mark\nx exchange\nl line\np paragraph\nh all";

impl Default for Keymap {
    fn default() -> Keymap {
        let fkeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="]
            .iter()
            .enumerate();
        let mut text = String::from("prefix C-o\nC-o literal\n");
        for (i, k) in fkeys {
            text += &format!("{k} F{n}\ns {k} sF{n}\nc {k} cF{n}\n", n = i + 1);
        }
        Keymap::parse(&(text + DEFAULT)).expect("the default keymap")
    }
}

/// The code of one key as the table writes it: `SPC`, `C-x` (Ctrl and a
/// character), or a character.
fn chord(word: &str) -> Option<u32> {
    let one = |s: &str| {
        let mut c = s.chars();
        c.next().filter(|_| c.next().is_none())
    };
    match word {
        "SPC" => Some(SP),
        w => match w.strip_prefix("C-") {
            Some("SPC") => Some(SP | CTRL),
            Some(rest) => one(rest).map(|c| code(c as u32, false, true, false)),
            None => one(w).map(|c| c as u32),
        },
    }
}

impl Keymap {
    /// A table as text: `prefix CHORD`, then a line per alias: the keys
    /// after the prefix, then the action (`F6`, `sF6`, `cF6`, `run`,
    /// `next-pane`, `keys`, `zoom+`, `zoom-`, `zoom0`, `pop`, `tile`,
    /// `cascade`, `mark`, `exchange`,
    /// `line`, `paragraph`, `all`, `literal`).  `None` if a line is wrong.
    pub fn parse(text: &str) -> Option<Keymap> {
        let mut map = Keymap {
            prefix: 0,
            table: vec![],
            pending: None,
            bypass: false,
        };
        for line in text
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty() && !l.starts_with('#'))
        {
            let words: Vec<&str> = line.split_whitespace().collect();
            let (act, keys) = words.split_last()?;
            if keys == ["prefix"] {
                map.prefix = chord(act)?;
                continue;
            }
            let keys = keys
                .iter()
                .map(|k| chord(k))
                .collect::<Option<Vec<u32>>>()?;
            map.table.push((keys, action(act)?));
        }
        (map.prefix != 0).then_some(map)
    }
}

/// An action by its name in the table.
fn action(word: &str) -> Option<Action> {
    let mark = |m| Some(Action::Mark(m));
    match word {
        "run" => Some(Action::Run),
        "next-pane" => Some(Action::NextPane),
        "keys" => Some(Action::Tell("COMMAND", "keys")),
        "pop" => Some(Action::Tell("COMMAND", "pop")),
        "tile" => Some(Action::Tell("COMMAND", "tile")),
        "cascade" => Some(Action::Tell("COMMAND", "cascade")),
        "zoom+" => Some(Action::Tell("ZOOM", "+")),
        "zoom-" => Some(Action::Tell("ZOOM", "-")),
        "zoom0" => Some(Action::Tell("ZOOM", "0")),
        "mark" => mark(Mark::Set),
        "exchange" => mark(Mark::Exchange),
        "line" => mark(Mark::Line),
        "paragraph" => mark(Mark::Paragraph),
        "all" => mark(Mark::All),
        "literal" => Some(Action::Literal),
        w => from_name(&format!("K_{w}")).map(Action::Key),
    }
}
