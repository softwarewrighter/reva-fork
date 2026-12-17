// panes.js — the dialogs of IUP programs as windows with real text panes
// (docs/ui-model.md): the change stream in, event lines out, as the cell
// renderer (components/ui-web) has them.  tui.js gives both the same
// changes and shows this one unless the page asks for cells or a dialog
// has something only the cells draw.

import { Model, expands, tiles, userSize } from "./model.js";
import { Memory } from "./memory.js";
import { TextPane } from "./text.js";
import { tileBox } from "./tiles.js";
import { Frame } from "./frame.js";
import { widget } from "./widgets.js";

const ZOOM = { "+": 1, "-": -1, 0: 0 };
const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
const ESCAPES = { "\\": "\\\\", " ": "\\s", "\n": "\\n", "\r": "\\r", "\t": "\\t" };
/** `text` as reva-ui-base's codec writes attribute values. */
const escape = (text) => text.replace(/[\\ \n\r\t]/g, (c) => ESCAPES[c]);

/**
 * A Mac's text keys as the model has them: Cmd with the arrows to the ends
 * of the line or the text, Option with the arrows or Backspace by words,
 * Cmd-Shift-Z redo.  [key, ctrl] or null.
 */
function macKey(e) {
  const k = e.key, arrows = { ArrowLeft: "Home", ArrowRight: "End", ArrowUp: "Home", ArrowDown: "End" };
  if (e.metaKey && !e.ctrlKey && !e.altKey && k in arrows) return [arrows[k], k === "ArrowUp" || k === "ArrowDown"];
  if (e.altKey && !e.metaKey && !e.ctrlKey && /^(ArrowLeft|ArrowRight|Backspace|Delete)$/.test(k)) return [k, true];
  if (e.metaKey && e.shiftKey && k.toLowerCase() === "z") return ["y", true];
  return null;
}

export class Panes {
  /**
   * `root`: the element to draw in.  `on`: { event(line),
   * code(key, shift, ctrl, alt), busy() }.  `name`: whose layout to keep.
   */
  constructor(root, on, name) {
    this.root = root;
    this.on = on;
    this.memory = new Memory(name);
    this.reset();
  }

  reset() {
    this.model = new Model();
    this.views = new Map(); // handle → { el, sync(), focus()?, pane? }
    this.frames = new Map(); // dialog's handle → Frame
    this.lastText = null;
    this.root.replaceChildren();
  }

  send(line) { this.on.event(line); }
  /** Text into the focused pane: one line, one undo step (`paste =TEXT`). */
  paste(text) { if (text) this.send(`paste =${escape(text)}`); }

  /** Apply change lines and draw what they changed. */
  changes(text) {
    const { model } = this, dirty = new Set(), shaped = new Set();
    let focus = false;
    const zooms = [];
    model.apply(text, {
      attr: (n, name) => (name === "ZOOM" ? zooms.push(n) : dirty.add(n)),
      shape: (n) => shaped.add(n),
    });
    // the font keys no program callback took (reva-ui's ZOOM change)
    for (const n of zooms) (this.views.get(n.h)?.pane ?? this.views.get(this.lastText)?.pane)?.zoom(ZOOM[n.attrs.get("ZOOM")] ?? 0);
    focus = /^focus /m.test(text);
    if (!model.drawable()) { this.stale = true; return; } // the cells draw it
    if (this.stale) {
      this.stale = false;
      this.views.clear();
      this.frames.clear();
      this.root.replaceChildren();
    }
    for (const h of this.views.keys()) if (!model.nodes.has(h)) this.views.delete(h);
    for (const [h, f] of this.frames) {
      if (!model.shown.some((s) => s.h === h)) { f.el.remove(); this.frames.delete(h); focus = true; }
    }
    const rebuild = new Set([...shaped].map((n) => model.dialogOf(n)?.h));
    model.shown.forEach((s, i) => {
      const n = model.nodes.get(s.h), known = this.frames.get(s.h);
      if (!known) { this.open(s, n); focus = true; }
      else if (rebuild.has(s.h)) this.fill(n, known);
      const f = this.frames.get(s.h);
      f.el.style.zIndex = i + 1;
      f.el.classList.toggle("top", i === model.shown.length - 1);
      f.el.inert = model.shown.slice(i + 1).some((o) => o.modal);
    });
    for (const n of dirty) {
      this.views.get(n.h)?.sync();
      if (n.kind === "dialog") this.label(n);
    }
    if (focus) this.refocus();
  }

  /** The keyboard where the model has it, else in the top dialog's first pane. */
  refocus() {
    const { model } = this, top = model.nodes.get(model.top());
    if (!top) return;
    const n = model.nodes.get(model.focus);
    const to = n && model.dialogOf(n) === top ? n : model.texts(top)[0];
    this.views.get(to?.h)?.focus?.();
  }

  /** A pane or button took the browser's focus. */
  focused(h) {
    if (this.views.get(h)?.pane) this.lastText = h;
    if (this.model.focus === h) return;
    this.model.focus = h;
    this.send(`focus ${h}`);
  }

  open(s, n) {
    const saved = this.memory.get(n);
    const frame = new Frame(this.root, {
      close: () => this.send(`close ${n.h}`),
      arrange: () => {
        this.memory.set(n, { turned: !this.memory.get(n).turned });
        this.fill(n, frame);
        this.refocus();
      },
      changed: (state) => this.memory.set(n, { frame: state }),
      front: () => this.front(n.h),
    });
    this.frames.set(n.h, frame);
    this.root.append(frame.el);
    this.fill(n, frame);
    this.label(n);
    const grows = expands(n, "y"), [cols, rows] = userSize(n);
    const { clientWidth: W, clientHeight: H } = this.root;
    const w = cols ? cols * 8.5 + 24 : grows ? W * 0.7 : frame.el.offsetWidth;
    const h = rows ? rows * 19 + 60 : grows ? H * 0.7 : frame.el.offsetHeight;
    frame.start(saved.frame, grows && this.model.shown[0].h === n.h, s.x, s.y, w, h);
  }

  front(h) {
    const all = [...this.frames.values()], f = this.frames.get(h);
    const most = Math.max(...all.map((o) => Number(o.el.style.zIndex)));
    if (Number(f.el.style.zIndex) < most) f.el.style.zIndex = most + 1;
  }

  label(n) {
    const f = this.frames.get(n.h);
    if (f) f.title.textContent = n.attrs.get("TITLE") ?? "";
  }

  /** (Re)build a dialog's inside; text panes keep their elements. */
  fill(n, frame) {
    this.tiled = false;
    frame.body.replaceChildren(...n.kids.map((k) => this.build(k, n, "y")));
    frame.arrange.hidden = !this.tiled;
    const { fonts = {} } = this.memory.get(n);
    this.model.texts(n).forEach((t, i) => this.views.get(t.h).pane.setFont(fonts[i]));
    const sync = (k) => { this.views.get(k.h)?.sync(); k.kids.forEach(sync); };
    sync(n);
  }

  /** Remember a text pane's font size. */
  saveText(node, { font }) {
    const d = this.model.dialogOf(node), i = this.model.texts(d).indexOf(node);
    if (i >= 0) this.memory.set(d, { fonts: { ...this.memory.get(d).fonts, [i]: font } });
  }

  /** The element of `n`, standing in a box along `axis`. */
  build(n, parent, axis) {
    let el;
    if (n.kind === "vbox" || n.kind === "hbox") el = this.box(n);
    else {
      let v = this.views.get(n.h);
      if (!v) this.views.set(n.h, (v = this.view(n)));
      el = v.el;
      if (n.kind === "frame") v.body.replaceChildren(...n.kids.map((k) => this.build(k, n, "y")));
    }
    const across = axis === "y" ? "x" : "y", [cols, rows] = userSize(n);
    const text = n.kind === "text" || n.kind === "multiline";
    const size = { x: cols && `${cols + (text ? 3 : 0)}ch`, y: rows && `${rows * 1.35 + (text ? 1 : 0)}em` };
    const grows = { x: expands(n, "x"), y: expands(n, "y") };
    el.style.flex = n.kind === "fill" || grows[axis] ? "1 1 0px" : "0 0 auto";
    el.style.alignSelf = grows[across] ? "stretch" : axis === "x" ? "center" : "flex-start";
    el.style.width = !grows.x && size.x ? size.x : "";
    el.style.height = !grows.y && size.y ? size.y : "";
    return el;
  }

  view(n) {
    if (n.kind === "text" || n.kind === "multiline") {
      const pane = new TextPane(this, n);
      return { el: pane.el, pane, sync: () => pane.sync(), focus: () => pane.area.focus({ preventScroll: true }) };
    }
    return widget(this, n);
  }

  /** A vbox or hbox: its panes as tiles, the rest at its natural size. */
  box(n) {
    const axis = n.kind === "vbox" ? "y" : "x";
    const el = document.createElement("div");
    el.className = axis === "y" ? "p-box p-col" : "p-box p-row";
    const t = tiles(n, axis);
    if (!t) {
      el.append(...n.kids.map((k) => this.build(k, n, axis)));
      return el;
    }
    this.tiled = true;
    const d = this.model.dialogOf(n), saved = this.memory.get(d);
    const row = (axis === "x") !== !!saved.turned;
    const key = `${this.model.path(n)}${row ? "x" : "y"}`;
    const sizes = t.groups.map((g) => userSize(g.pane)[axis === "x" ? 0 : 1]);
    const known = sizes.filter(Boolean), mean = known.reduce((a, b) => a + b, 0) / known.length || 1;
    const groups = t.groups.map((g, i) => {
      const tile = document.createElement("div");
      tile.className = "p-col";
      tile.append(...g.labels.map((k) => this.build(k, n, "y")), this.build(g.pane, n, "y"));
      // a pane fills its tile, whichever way the tiles stand
      tile.lastChild.style.flex = "1 1 0px";
      tile.lastChild.style.alignSelf = "stretch";
      return { el: tile, size: saved.sizes?.[key]?.[i] ?? (row === (axis === "x") ? sizes[i] ?? mean : 1) };
    });
    el.append(
      ...t.before.map((k) => this.build(k, n, axis)),
      tileBox(groups, row, (s) => this.memory.set(d, { sizes: { ...this.memory.get(d).sizes, [key]: s } })),
      ...t.after.map((k) => this.build(k, n, axis)),
    );
    return el;
  }

  /** A key pressed in a pane or on a button, by its browser name. */
  key(name) {
    const code = this.on.code(name, false, false, false);
    if (code !== undefined) this.send(`key ${code}`);
  }

  keydown(e) {
    const mac = MAC && macKey(e);
    if (mac) {
      e.preventDefault();
      const code = this.on.code(mac[0], e.shiftKey, mac[1], false);
      if (code !== undefined) this.send(`key ${code}`);
      return;
    }
    const mod = e.ctrlKey || e.metaKey, a = e.target;
    const graph = e.getModifierState("AltGraph") || (e.altKey && !mod && /^[^\x00-\x7f]$/u.test(e.key));
    const k = e.key.toLowerCase();
    // Ctrl-X: the selection copied, then the key to the program, which cuts
    // unless it has its own use for it (Cmd-X is the browser's cut)
    if (e.ctrlKey && !e.metaKey && !graph && k === "x" && a.selectionStart !== a.selectionEnd) document.execCommand("copy");
    if (mod && !graph && k === "c" && a.selectionStart === a.selectionEnd && e.ctrlKey && this.on.busy()) {
      e.preventDefault();
      this.send("interrupt"); // nothing to copy, and the program is running on
      return;
    }
    // copying and pasting are the browser's (text.js takes the paste)
    if (mod && !graph && (k === "c" || k === "v" || (k === "x" && e.metaKey))) return;
    // the font keys as their unshifted key (Ctrl-+ is Ctrl-=), for the program first
    const name = e.key === "=" && mod ? "+" : e.key === "_" && mod ? "-" : e.key;
    const code = this.on.code(name, e.shiftKey, mod && !graph, e.altKey && !graph);
    if (code === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    this.send(`key ${code}`);
  }
}
