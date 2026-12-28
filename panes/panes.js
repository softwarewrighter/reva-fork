// panes.js — the dialogs of IUP programs as windows with real text panes
// (docs/ui-model.md): the change stream in, event lines out, as the cell
// renderer (components/ui-web) has them.  tui.js gives both the same
// changes and shows this one unless the page asks for cells or a dialog
// has something only the cells draw.

import { Model, expands, tiles, userSize } from "./model.js?v=3300095626";
import { Memory } from "./memory.js?v=3300095626";
import { TextPane } from "./text.js?v=3300095626";
import { tileBox } from "./tiles.js?v=3300095626";
import { Frame } from "./frame.js?v=3300095626";
import { Keys } from "./keys.js?v=3300095626";
import { Popouts } from "./popout.js?v=3300095626";
import { widget } from "./widgets.js?v=3300095626";
import { draggable } from "./drag.js?v=3300095626";
import { fits, leaves, next, place, preset, program, rotate, swap } from "./layout.js?v=3300095626";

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

/**
 * Arrangement `node` drawn with tiles `made`, those in `out` (in windows
 * of their own) left out and their space shared; `save()` keeps a divider
 * moved.  `null` when every tile is out.
 */
function drawn(node, made, out, save) {
  if (typeof node === "number") return out.has(node) ? null : made[node];
  const parts = node.kids.map((k, i) => ({ el: drawn(k, made, out, save), size: node.sizes?.[i] ?? 1, i })).filter((p) => p.el);
  if (!parts.length) return null;
  // one left (the rest in windows of their own): still in a box, which fills
  return tileBox(parts, node.row, (z) => {
    node.sizes = node.kids.map((_, i) => z[parts.findIndex((p) => p.i === i)] ?? node.sizes?.[i] ?? 1);
    save();
  });
}

export class Panes {
  /**
   * `root`: the element to draw in.  `on`: { event(line), keys ({ package, saved, save }: keys.js),
   * code(key, shift, ctrl, alt), busy(), arrange(mode)? (the host tiles
   * or cascades its windows; else only the panes' own move), paneWindows?
   * (popout.js) }.  `name`: whose layout to keep.
   */
  constructor(root, on, name) {
    this.root = root;
    this.on = on;
    this.memory = new Memory(name);
    // panes in windows of their own; one the person closed comes back
    this.pops = new Popouts((key, place) => this.returned(key, place), on.paneWindows);
    this.keys = new Keys(name, (text) => this.send(`keymap =${escape(text)}`), on.keys ?? {});
    this.reset();
  }

  reset() {
    // a restarted VM has the default keys again: the person's go back
    if (this.model && this.keys.text !== this.keys.sent) this.keys.send(this.keys.text);
    this.pops?.close(() => true);
    this.model = new Model();
    this.views = new Map();
    this.leaf?.clear();
    this.boxes?.clear(); // handle → { el, sync(), focus()?, pane? }
    this.frames = new Map(); // dialog's handle → Frame
    this.leaf = new Map(); // a pane's handle → { box, i }: its box and number there
    this.boxes = new Map(); // a tiled box's handle → { tree, own, key, d }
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
    const asked = []; // the model's COMMAND changes (C-o ?, C-o d, ...): menu actions
    model.apply(text, {
      attr: (n, name) => (name === "ZOOM" ? zooms.push(n) : name === "COMMAND" ? asked.push(n.attrs.get("COMMAND")) : dirty.add(n)),
      shape: (n) => shaped.add(n),
    });
    for (const action of asked) this.menu(action);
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
      if (!model.shown.some((s) => s.h === h)) {
        f.el.remove();
        this.frames.delete(h);
        this.pops.close((key) => key.startsWith(`${h}:`));
        focus = true;
      }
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
    const to = n && model.dialogOf(n) === top ? n : model.texts(top)[0], v = this.views.get(to?.h);
    v?.focus?.();
    // its window to the front with the keyboard (Tab into, or out of, a pane's own window)
    if (v) this.pops.raise(v.el.ownerDocument.defaultView);
  }

  /** A pane or button took the browser's focus. */
  focused(h) {
    if (this.views.get(h)?.pane) this.lastText = h;
    // one caret blinks: each window keeps a focused pane of its own
    for (const [k, v] of this.views) if (k !== h) v.pane?.el.classList.remove("on");
    if (this.model.focus === h) return;
    this.model.focus = h;
    this.send(`focus ${h}`);
  }

  open(s, n) {
    const saved = this.memory.get(n);
    const frame = new Frame(this.root, {
      close: () => this.send(`close ${n.h}`),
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
    frame.body.replaceChildren(...n.kids.map((k) => this.build(k, n, "y")));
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
    const d = this.model.dialogOf(n), key = this.model.path(n);
    const sizes = t.groups.map((g) => userSize(g.pane)[axis === "x" ? 0 : 1]);
    const known = sizes.filter(Boolean), mean = known.reduce((x, y) => x + y, 0) / known.length || 1;
    const own = program(t.groups.length, axis === "x", sizes.map((z) => z ?? mean));
    const saved = this.memory.get(d).layouts?.[key];
    const tree = fits(saved, t.groups.length) ? saved : own;
    const made = t.groups.map((g, i) => {
      const tile = document.createElement("div");
      tile.className = "p-col";
      Object.assign(tile.dataset, { leaf: i, box: `${d.h}:${key}` });
      tile.append(...g.labels.map((k) => this.build(k, n, "y")), this.build(g.pane, n, "y"));
      // a pane fills its tile, whichever way the tiles stand
      tile.lastChild.style.flex = "1 1 0px";
      tile.lastChild.style.alignSelf = "stretch";
      this.leaf.set(g.pane.h, { box: n, i });
      const handle = g.labels.length ? tile.firstChild : tile.insertBefore(Object.assign(document.createElement("div"), { className: "p-grip-bar" }), tile.firstChild);
      draggable(handle, tile, (from, to, side) => this.arrange(n, (tr) => place(tr, from, to, side)));
      return tile;
    });
    this.boxes.set(n.h, { tree, own, key, d, n: t.groups.length });
    const out = this.popOut(d, key, made, t.groups);
    const save = () => this.memory.set(d, { layouts: { ...this.memory.get(d).layouts, [key]: tree } });
    el.append(...t.before.map((k) => this.build(k, n, axis)), ...[drawn(tree, made, out, save)].filter(Boolean),
      ...t.after.map((k) => this.build(k, n, axis)));
    return el;
  }

  /**
   * The tiles of box `key` the person keeps in windows of their own, moved
   * there (the rest, and those that cannot open, stay): the set moved.
   */
  popOut(d, key, made, groups) {
    const mem = this.memory.get(d), want = new Set(mem.popped?.[key] ?? []), out = new Set();
    const id = (i) => `${d.h}:${key}:${i}`;
    for (const i of want) {
      const name = groups[i]?.labels[0]?.attrs.get("TITLE") ?? "";
      const title = [d.attrs.get("TITLE"), name].filter(Boolean).join(" — ");
      if (made[i] && this.pops.show(id(i), title, made[i], mem.windows?.[`${key}:${i}`])) out.add(i);
    }
    this.pops.close((k) => k.startsWith(`${d.h}:${key}:`) && !out.has(Number(k.split(":").pop())));
    if (out.size !== want.size) this.memory.set(d, { popped: { ...mem.popped, [key]: [...out] } });
    return out;
  }

  /** The person closed a pane's window: the pane back in its place. */
  returned(id, place) {
    const [h, ...rest] = id.split(":"), i = Number(rest.pop()), key = rest.join(":");
    const d = this.model.nodes.get(Number(h));
    if (!d || !this.frames.has(d.h)) return;
    const mem = this.memory.get(d);
    this.memory.set(d, { popped: { ...mem.popped, [key]: (mem.popped?.[key] ?? []).filter((p) => p !== i) },
      windows: { ...mem.windows, [`${key}:${i}`]: place } });
    this.fill(d, this.frames.get(d.h));
    this.refocus();
  }

  /** Box `b`'s panes in windows of their own: `change(set)` gives the new set. */
  pop(b, change) {
    const mem = this.memory.get(b.d), now = new Set(mem.popped?.[b.key] ?? []);
    this.memory.set(b.d, { popped: { ...mem.popped, [b.key]: [...change(now)].sort() } });
    this.fill(b.d, this.frames.get(b.d.h));
    this.refocus();
  }

  /** Arrange box `n`'s panes anew: `change(tree)` gives the new tree. */
  arrange(n, change) {
    const b = this.boxes.get(n.h);
    if (!b) return;
    const tree = change(b.tree);
    this.memory.set(b.d, { layouts: { ...this.memory.get(b.d).layouts, [b.key]: tree } });
    this.fill(b.d, this.frames.get(b.d.h));
    this.refocus();
  }

  /**
   * A menu's action (menubar.js, the desktop app's menu) for the panes of
   * the dialog last typed in, else the one on top.
   */
  menu(action) {
    const last = this.model.nodes.get(this.lastText);
    const d = (last && this.frames.has(this.model.dialogOf(last)?.h) ? this.model.dialogOf(last) : null)
      ?? this.model.nodes.get(this.model.top());
    if (action === "keys") return this.keys.open();
    if (action === "tile" || action === "cascade") return this.on.arrange ? this.on.arrange(action) : this.pops.arrange(action);
    if (!d) return;
    if (action === "popall" || action === "back") {
      for (const b of this.boxes.values()) if (b.d === d) this.pop(b, () => (action === "back" ? [] : [...Array(b.n).keys()]));
      return;
    }
    if (action.startsWith("font")) {
      const way = { "font+": 1, "font-": -1, font0: 0 }[action];
      for (const t of this.model.texts(d)) this.views.get(t.h)?.pane?.zoom(way);
      return;
    }
    // the box of the pane last typed in, else the dialog's first with panes
    const at = this.leaf.get(last?.h);
    const h = at && this.boxes.get(at.box.h)?.d === d ? at.box.h : [...this.boxes].find(([, b]) => b.d === d)?.[0];
    const box = this.model.nodes.get(h);
    if (!box) return;
    const i = at?.box === box ? at.i : leaves(this.boxes.get(h).tree)[0];
    if (action === "pop") {
      return this.pop(this.boxes.get(h), (s) => (s.has(i) ? (s.delete(i), s) : s.add(i)));
    }
    this.arrange(box, (tree) => {
      if (action === "program") return this.boxes.get(box.h).own;
      if (action === "rotate") return rotate(tree);
      if (action === "swap") return swap(tree, i, next(tree, i));
      return preset(action, leaves(tree));
    });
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
    if (e.ctrlKey && !e.metaKey && !graph && k === "x" && a.selectionStart !== a.selectionEnd) a.ownerDocument.execCommand("copy");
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
