//! Sources compiled into the binary, so every host (including the browser,
//! which has no file system) can boot the same Forth code.
//!
//! The boot source is `src/reva.f` itself, **verbatim**, cut just before its
//! last step, which writes a new native executable with `(save)` and exits.
//! Everything before that — the primitive words written as machine-code
//! bytes, the embedded x86 assembler, contexts, `needs`, the FFI layer and
//! the OS personality — runs unmodified on the vx86 core.  The portable
//! equivalent of that last step is a saved image (`reva --save-image`).
//!
//! Hosts see one virtual install prefix, [`INSTALL_PREFIX`]: the core
//! reports its program path as `/reva/bin/lin/reva` (the original layout:
//! `bin/<os>/reva`, `bin/help.db`, `lib/`), so `reva.f`'s `libdir` resolves
//! `needs` to `/reva/lib/...` and `helpdir` is `/reva/bin/`.  Each host maps that prefix to real
//! files (the CLI: the repository checkout or `$REVA_HOME`).

/// `src/reva.f` from this repository.
pub const REVA_F: &str = include_str!("../../../../../src/reva.f");

/// Where the boot source is cut: the step that saves a native executable.
pub const BOOT_MARKER: &str = "| Generate the Reva executable:";

/// Virtual install prefix seen by Forth code (see the module docs).
pub const INSTALL_PREFIX: &str = "/reva/";

/// The program path the core reports (`appname`): `appdir` is
/// `/reva/bin/lin/`, `helpdir` is `/reva/bin/` and `libdir` is `/reva/lib/`.
pub const APP_PATH: &str = "/reva/bin/lin/reva";

/// The part of `path` below [`INSTALL_PREFIX`] (`lib/util/locals` for
/// `/reva/lib/util/locals`), or `None` for any other path.
pub fn install_relative(path: &str) -> Option<&str> {
    path.strip_prefix(INSTALL_PREFIX)
}

/// Split what booting printed into reva.f's progress marks (`'1 emit` ...)
/// and the rest (normally the `reva_version::version::BANNER` and the first
/// prompt; anything else means something went wrong).
pub fn split_boot_output(out: &str) -> (&str, &str) {
    let n = out
        .bytes()
        .take_while(|b| b.is_ascii_digit() || b.is_ascii_uppercase() && *b <= b'F')
        .count();
    out.split_at(n)
}

/// Virtual path under which the boot source is served.
pub const BOOT_PATH: &str = "boot/reva.f";

/// What runs in place of the cut-off tail: restart the system as the
/// saved executable would have started (see `Gate::BootRestart`), telling
/// the core where reva.f's interpreter loop is (for fault recovery).
pub const BOOT_TAIL: &str = "' ~priv.exception-reset (boot-restart)\n";

/// `reva.f` hides the compiled-string area here, just after `save` was
/// defined.  `save` hands that area to `setextra`, so the executable's
/// startup code (`getextra` ... `(compstr) !`) finds its strings again.
pub const STRINGS_MARKER: &str = "hide (compstrend)";

/// The line inserted before [`STRINGS_MARKER`]: what `save` does with the
/// string area before it writes an executable, as a word that stays
/// visible, so a host that saves an image itself (the CLI's
/// `--save-image`, [`SAVE_STRINGS`]) records strings compiled after boot.
/// Run once here for the boot image.
pub const STRINGS_SAVE: &str =
    ": (save-strings) (compstr) @ (compstrend) @ over - setextra ; (save-strings)\n";

/// Inserted with [`STRINGS_SAVE`]: words that are built in by loading
/// their library on first use, as `reva.f`'s `help` does.  Each stub runs
/// `needs`, then the library's word by its full name (a `~` stub shadows
/// the library's word for `find`), so it reads the rest of the line as
/// typed; once loaded, `needs` costs a lookup.  Nothing loads at boot.
/// `console-type?` says whether `type` still goes to the console (the
/// notebook sends it to a pane), so `pp` colours only there.
pub const AUTOLOAD: &str = "\
variable (type0)  : (type0!) ['] type @ (type0) ! ; (type0!)
: console-type? ( -- flag ) ['] type @ (type0) @ = ;
: (autoload) ( needs-a n word-a n -- ) 2swap eval find ?dup if execute else 2drop then ;
: pp ( <file> -- ) \" needs highlight/core\" \" ~highlight.pp\" (autoload) ;
: hl-type ( a n -- ) \" needs highlight/core\" \" ~highlight.hl-type\" (autoload) ;
: ls ( <dir> -- ) \" needs os/ls\" \" ~os.ls\" (autoload) ;
: (ls) ( a n -- ) \" needs os/ls\" \" ~os.(ls)\" (autoload) ;
: notebook ( -- ) \" needs ui/notebook\" \" ~.notebook\" (autoload) ;
hide (autoload) hide (type0!) hide (type0)
";

/// The input a host feeds before it saves an image itself.
pub const SAVE_STRINGS: &str = "(save-strings)\n";

/// `reva.f` defines its banner word here.  The line after it gets
/// [`reva_version::version::VER_WORD`]: this fork's `.ver`.
pub const VER_MARKER: &str = ": .ver ";

/// `reva.f` defines `ERROR` (the "ERROR: ..." message) here.
pub const ERROR_MARKER: &str = ": ERROR ( a' n' a n  -- )";

/// Inserted after the [`ERROR_MARKER`] line: the same `ERROR`, first
/// printing `FILE:LINE: ` while a file is being included (`(where)`), so an
/// error in a file says where; every later use (`word?`, `needs`) gets it.
pub const ERROR_WORD: &str = ": ERROR ( a' n' a n -- ) cr (where) .\" ERROR: \" type_ type cr ;\n";

/// `reva.f`'s Linux `rename`: it passes three arguments to the
/// two-argument rename system call, so it took one cell more than its
/// `a1 n1 a2 n2` (Reva's Mac and Windows `rename` do not).
pub const RENAME_LINUX: &str = ": rename zt -rot zt 3 38 syscall ioerr ! ;";

/// What replaces [`RENAME_LINUX`]: the same call with two arguments.
pub const RENAME_WORD: &str = ": rename ( a1 n1 a2 n2 -- ) zt -rot zt 2 38 syscall ioerr ! ;";

/// `reva.f`'s interpreter loop.  When `interp` returns (after an unknown
/// word) or `catchme` has reported a throw, both leaving the stack as it
/// was, its `emit` wrote whatever cell lay there: a stray byte after
/// `ERROR: unknown word: ... ...` and `Caught: N`, 0 or leftover data
/// (CoSy's ask 5; the original Reva wrote it too).
pub const EXCEPTION_RESET_REVA: &str =
    ": exception-reset reset p: [ ['] interp catchme emit exception-reset ;";

/// What replaces [`EXCEPTION_RESET_REVA`]: the same loop without the `emit`.
pub const EXCEPTION_RESET_WORD: &str =
    ": exception-reset reset p: [ ['] interp catchme exception-reset ;";

/// The boot source: `reva.f` up to [`BOOT_MARKER`] with [`AUTOLOAD`] and
/// [`STRINGS_SAVE`] inserted before [`STRINGS_MARKER`], the fork's `.ver` after the
/// [`VER_MARKER`] line, [`ERROR_WORD`] after the [`ERROR_MARKER`] line,
/// [`RENAME_WORD`] in place of [`RENAME_LINUX`], [`EXCEPTION_RESET_WORD`] in
/// place of [`EXCEPTION_RESET_REVA`], then [`BOOT_TAIL`].
/// `STRINGS_SAVE` and `BOOT_TAIL`
/// together stand in for "save an executable, then run it".
pub fn boot_source() -> &'static str {
    static SRC: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    SRC.get_or_init(|| {
        let head = match REVA_F.find(BOOT_MARKER) {
            Some(i) => &REVA_F[..i],
            None => REVA_F,
        };
        let mut src = match head.find(STRINGS_MARKER) {
            Some(j) => format!("{}{AUTOLOAD}{STRINGS_SAVE}{}", &head[..j], &head[j..]),
            None => head.to_string(),
        }
        .replacen(RENAME_LINUX, RENAME_WORD, 1)
        .replacen(EXCEPTION_RESET_REVA, EXCEPTION_RESET_WORD, 1);
        for (marker, text) in [
            (VER_MARKER, reva_version::version::VER_WORD),
            (ERROR_MARKER, ERROR_WORD),
        ] {
            if let Some(k) = src.find(marker) {
                let eol = src[k..].find('\n').map_or(src.len(), |n| k + n + 1);
                src.insert_str(eol, text);
            }
        }
        src.push_str(BOOT_TAIL);
        src
    })
}

/// Look up an embedded file by virtual path.
pub fn file(path: &str) -> Option<&'static [u8]> {
    match path {
        BOOT_PATH => Some(boot_source().as_bytes()),
        "src/reva.f" => Some(REVA_F.as_bytes()),
        _ => None,
    }
}

/// Where the library tree `lib/` appears: `libdir` (see [`APP_PATH`]).
pub const LIB_ROOT: &str = "/reva/lib";

// `LIB_FILES`: (path below `lib/`, contents) for every file in `lib/`,
// sorted by path; generated by build.rs.  Empty without `embed-lib`.
include!(concat!(env!("OUT_DIR"), "/lib_files.rs"));

/// An embedded library file by absolute path (`/reva/lib/util/locals`).
pub fn lib_file(path: &str) -> Option<&'static [u8]> {
    let rel = path.strip_prefix(LIB_ROOT)?.strip_prefix('/')?;
    LIB_FILES
        .binary_search_by(|(p, _)| (*p).cmp(rel))
        .ok()
        .map(|i| LIB_FILES[i].1)
}

/// The names in an embedded directory (`/`, `/reva`, `/reva/lib`, or a
/// directory below it), or `None` if the embedded tree has no such
/// directory.
pub fn lib_dir(path: &str) -> Option<Vec<String>> {
    let prefix = if path == "/" {
        "/".to_string()
    } else {
        format!("{path}/")
    };
    let mut names: Vec<String> = Vec::new();
    for (rel, _) in LIB_FILES {
        let full = format!("{LIB_ROOT}/{rel}");
        if let Some(rest) = full.strip_prefix(&prefix) {
            let name = rest.split('/').next().unwrap_or(rest);
            if !names.iter().any(|n| n == name) {
                names.push(name.to_string());
            }
        }
    }
    (!names.is_empty()).then_some(names)
}
