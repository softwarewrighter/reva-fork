//! The text of an element, its caret and its selection.

/// Text being edited.  Positions count characters from 0; the selection
/// runs between `anchor` and the caret.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Text {
    pub chars: Vec<char>,
    pub caret: usize,
    pub anchor: Option<usize>,
    /// IUP's MULTILINE: positions are "lin,col" rather than "col", and
    /// Enter types a newline.
    pub multiline: bool,
    /// The texts (and carets) before each edit, the last on top, for undo;
    /// and those undone, for redo.
    pub undo: Vec<(Vec<char>, usize)>,
    pub redo: Vec<(Vec<char>, usize)>,
    /// Whether the last edit was typing, so typing goes on in one step.
    pub typing: bool,
    /// The lines the renderer shows at once (Page Up and Down); 0: unknown.
    pub page: usize,
    /// A mark is set (Emacs's C-SPC): the caret's motions extend the
    /// selection from it, until an edit or C-g.
    pub marking: bool,
}

/// What the keyboard does to the selection without moving the caret
/// (the mark keys): set the mark, swap the caret and the mark, select
/// the line, the paragraph, everything; drop the mark and the selection.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mark {
    Set,
    Exchange,
    Line,
    Paragraph,
    All,
    Cancel,
}

/// A caret motion (the arrows, Home and End, Ctrl-Home and Ctrl-End).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Motion {
    Left,
    Right,
    Up,
    Down,
    LineStart,
    LineEnd,
    TextStart,
    TextEnd,
    /// To the start of the word before, or past the end of the next.
    WordLeft,
    WordRight,
    /// Up or down by this many lines.
    PageUp(usize),
    PageDown(usize),
}
