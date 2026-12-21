// keys.js — the Keys dialog: the alternate keys (reva-ui's key aliases)
// listed beside the keys they stand for, and the settings: another
// prefix, the table as text, back to the defaults.  Kept in the page's
// storage per package and, in the desktop app, in the file the terminal
// reads too (reva-ui-base's keys_file), which comes first; sent to the VM as a `keymap =TABLE` event, so the
// model (components/ui, keytable.rs) does the work in every host.

/** The default table, as reva-ui's Keymap::default makes it. */
export function defaults() {
  let text = "prefix C-o\nC-o literal\n";
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="].forEach((k, i) => {
    text += `${k} F${i + 1}\ns ${k} sF${i + 1}\nc ${k} cF${i + 1}\n`;
  });
  return text + "e run\na cF6\no next-pane\nw F8\n? keys\n, keys\nC-+ zoom+\nC-= zoom+\n"
    + "C-- zoom-\nC-0 zoom0\nd pop\nt tile\nC-t cascade\nSPC mark\nx exchange\nl line\np paragraph\nh all";
}

const DOES = {
  run: "F6, or Shift-F6 when text is selected (run the line or the selection)",
  "next-pane": "the next pane", keys: "this list and the settings",
  pop: "this pane in a window of its own, or back", tile: "the windows side by side, filling the screen",
  cascade: "the windows in steps",
  "zoom+": "larger text in this pane", "zoom-": "smaller text in this pane", zoom0: "normal text in this pane",
  mark: "set the mark: the caret's moves then select (C-g: drop it)", exchange: "swap the caret and the mark",
  line: "select the line", paragraph: "select the paragraph (a definition)", all: "select everything",
  literal: "the prefix itself, to the program",
};
const does = (a) => DOES[a] ?? (/^([sc]?)F(\d+)$/.test(a) ? a.replace(/^s/, "Shift-").replace(/^c/, "Ctrl-") : a);

/** What a prefix is already used for, where; "" if nothing known. */
export function clash(chord) {
  const k = chord.replace(/^C-/, "").toLowerCase();
  if (!chord.startsWith("C-")) return "Use Ctrl and a key.";
  return {
    x: "Ctrl-X is cut on Windows and Linux; it would no longer cut there.",
    n: "a browser tab keeps Ctrl-N (a new window): only the desktop app gets it.",
    t: "a browser tab keeps Ctrl-T (a new tab): only the desktop app gets it.",
    w: "a browser tab keeps Ctrl-W (close the tab): only the desktop app gets it.",
    b: "Ctrl-B moves back a character in the panes, and is tmux's prefix in a terminal.",
    c: "Ctrl-C copies.", v: "Ctrl-V pastes.", z: "Ctrl-Z undoes.", y: "Ctrl-Y redoes.",
    q: "Ctrl-Q quits Firefox on Linux.", g: "Ctrl-G cancels a started prefix.",
    spc: "Ctrl-Space sets the mark, and switches input sources on a Mac.",
    a: "an Emacs key in the panes (start of line).", e: "an Emacs key in the panes (end of line).",
    f: "an Emacs key in the panes (forward).", p: "an Emacs key in the panes (line up).",
    d: "an Emacs key in the panes (delete).", h: "an Emacs key in the panes (backspace).",
    k: "an Emacs key in the panes (kill the line).",
  }[k] ?? "";
}

/** The table's lines as [keys, action]; the prefix apart. */
function rows(text) {
  const out = { prefix: "C-o", rows: [] };
  for (const line of text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))) {
    const w = line.split(/\s+/), act = w.pop();
    if (w.join(" ") === "prefix") out.prefix = act;
    else out.rows.push([w.join(" "), act]);
  }
  return out;
}

const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

export class Keys {
  /**
   * `name`: whose keys (the package); `send(text)`: the table to the VM;
   * `package`: the manifest's table; `saved`, `save(text)`: the host's.
   */
  constructor(name, send, { package: fallback, saved: file, save } = {}) {
    this.keep = save;
    this.key = `reva:${name || "reva"}:keys`;
    this.send = (text) => { this.sent = text; send(text); };
    this.sent = defaults();
    let saved = null;
    try { saved = localStorage.getItem(this.key); } catch { /* none */ }
    saved = file?.trim() ? file : saved;
    this.text = saved ?? fallback ?? defaults();
    if (saved || fallback) this.send(this.text);
  }

  save(text) {
    this.text = text;
    try { localStorage.setItem(this.key, text); } catch { /* this visit only */ }
    this.keep?.(text);
    this.send(text);
    this.fill();
  }

  /** The prefix chord changed: the table's prefix line and its literal line. */
  prefix(chord) {
    const { prefix } = rows(this.text);
    this.save(this.text.split("\n").map((l) => (l.trim() === `prefix ${prefix}` ? `prefix ${chord}`
      : l.trim() === `${prefix} literal` ? `${chord} literal` : l)).join("\n"));
  }

  open() {
    this.dialog ??= this.build();
    this.fill();
    if (!this.dialog.open) this.dialog.showModal();
  }

  build() {
    const d = make("dialog", { className: "p-keys" });
    this.list = make("tbody");
    this.chord = make("button", { type: "button", title: "Click, then press Ctrl and a key" });
    this.warn = make("p", { className: "p-warn" });
    this.area = make("textarea", { rows: 12, spellcheck: false });
    this.chord.addEventListener("click", () => { this.chord.textContent = "press Ctrl and a key…"; this.chord.dataset.listen = "1"; });
    this.chord.addEventListener("keydown", (e) => {
      if (!this.chord.dataset.listen || ["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      delete this.chord.dataset.listen;
      if (e.key === "Escape") return this.fill();
      if (!e.ctrlKey) { this.warn.textContent = "Use Ctrl and a key."; return; }
      this.prefix(`C-${e.key === " " ? "SPC" : e.key.toLowerCase()}`);
    });
    const button = (text, f) => { const b = make("button", { type: "button", textContent: text }); b.addEventListener("click", f); return b; };
    d.append(
      make("h2", { textContent: "Keys" }),
      make("p", { textContent: "Keys for the panes that need no function keys. The program's own keys come first." }),
      make("p", {}, "Prefix: ", this.chord),
      this.warn,
      make("table", {}, make("thead", {}, make("tr", {}, make("th", { textContent: "Keys" }), make("th", { textContent: "Does" }))), this.list),
      make("details", {}, make("summary", { textContent: "Edit the table" }), this.area,
        make("p", {}, button("Apply", () => this.save(this.area.value)))),
      make("p", { className: "p-buttons" }, button("Back to the defaults", () => this.save(defaults())), button("Close", () => d.close())),
    );
    document.body.append(d);
    return d;
  }

  fill() {
    if (!this.dialog) return;
    const { prefix, rows: all } = rows(this.text);
    this.chord.textContent = prefix;
    this.warn.textContent = clash(prefix);
    this.area.value = this.text;
    const fkeys = all.filter(([, a]) => /^[sc]?F\d+$/.test(a) && a !== "cF6" && a !== "F8");
    const row = (keys, text) => make("tr", {}, make("td", {}, make("kbd", { textContent: keys })), make("td", { textContent: text }));
    const shown = all.filter((r) => !fkeys.includes(r));
    this.list.replaceChildren(
      ...(fkeys.length ? [row(`${prefix} 1 … 9 0 - =`, "F1 … F12; with s or c before the digit: Shift- or Ctrl-"),] : []),
      ...shown.map(([k, a]) => row(`${prefix} ${k}`, does(a))),
      row("C-SPC", "set the mark (also " + `${prefix} SPC` + ")"), row("C-g", "drop the mark, or cancel the prefix"),
    );
  }
}
