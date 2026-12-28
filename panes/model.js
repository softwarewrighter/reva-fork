// model.js — the pane renderer's copy of the dialogs (docs/ui-model.md):
// the change lines of reva-ui-base's codec applied to plain objects.
// No DOM here, so node tests it (test/panes.mjs).

const ESCAPES = { "\\\\": "\\", "\\s": " ", "\\n": "\n", "\\r": "\r", "\\t": "\t" };
const unescape = (s) => s.replace(/\\[\\snrt]/g, (e) => ESCAPES[e]);

/** What the panes can draw; a dialog with anything else is drawn as cells. */
const DRAWN = new Set(["vbox", "hbox", "fill", "label", "button", "toggle", "text", "multiline", "frame", "dialog"]);

export const isText = (n) => n.kind === "text" || n.kind === "multiline";
export const isBox = (n) => n.kind === "vbox" || n.kind === "hbox" || n.kind === "frame" || n.kind === "dialog";

export class Model {
  constructor() {
    this.nodes = new Map(); // handle → { h, kind, attrs: Map, kids: [], parent }
    this.shown = []; // { h, x, y, modal }, the one on top last
    this.focus = null;
  }

  /**
   * Apply change lines.  `on.attr(node, name)` for each attribute set and
   * `on.shape(node)` for a node whose children changed; both optional.
   */
  apply(text, on = {}) {
    for (const line of text.split("\n")) {
      const w = line.split(" ");
      const h = Number(w[1]);
      const n = this.nodes.get(h);
      if (w[0] === "created") {
        this.nodes.set(h, { h, kind: w[2], attrs: new Map(), kids: [], parent: null });
      } else if (w[0] === "appended") {
        const child = this.nodes.get(Number(w[2]));
        if (!n || !child) continue;
        this.detach(child, on);
        child.parent = n;
        n.kids.push(child);
        on.shape?.(n);
      } else if (w[0] === "detached" && n) {
        this.detach(n, on);
      } else if (w[0] === "destroyed" && n) {
        this.detach(n, on);
        this.nodes.delete(h);
        this.shown = this.shown.filter((s) => s.h !== h);
        if (this.focus === h) this.focus = null;
      } else if (w[0] === "attr" && n) {
        if (w[3] === undefined) n.attrs.delete(w[2]);
        else n.attrs.set(w[2], unescape(w[3].slice(1)));
        on.attr?.(n, w[2]);
      } else if (w[0] === "shown") {
        this.shown = this.shown.filter((s) => s.h !== h);
        this.shown.push({ h, x: Number(w[2]), y: Number(w[3]), modal: w[4] === "modal" });
      } else if (w[0] === "hidden") {
        this.shown = this.shown.filter((s) => s.h !== h);
      } else if (w[0] === "focus") {
        this.focus = h;
      }
    }
  }

  detach(n, on) {
    if (!n.parent) return;
    const p = n.parent;
    p.kids = p.kids.filter((k) => k !== n);
    n.parent = null;
    on.shape?.(p);
  }

  /** The dialog on top, or null. */
  top() {
    return this.shown.at(-1)?.h ?? null;
  }

  /** Whether every dialog shown has only what the panes draw. */
  drawable() {
    const ok = (n) => n && DRAWN.has(n.kind) && !n.attrs.has("MENU") && n.kids.every(ok);
    return this.shown.every((s) => ok(this.nodes.get(s.h)));
  }

  /** Where `n` is in its dialog: child numbers from the top, "0.2". */
  path(n) {
    return n.parent ? [this.path(n.parent), n.parent.kids.indexOf(n)].filter((p) => p !== "").join(".") : "";
  }

  dialogOf(n) {
    while (n && n.kind !== "dialog") n = n.parent;
    return n;
  }

  /** The multi-line texts of a dialog, in order. */
  texts(n) {
    return n.kind === "multiline" ? [n] : n.kids.flatMap((k) => this.texts(k));
  }
}

/** Whether `n` takes extra space along `axis` ("x" or "y"). */
export function expands(n, axis) {
  const own = (n.attrs.get("EXPAND") ?? (isBox(n) ? "YES" : "NO")).toUpperCase();
  const ok = own === "YES" || own === (axis === "x" ? "HORIZONTAL" : "VERTICAL");
  return ok && (!isBox(n) || n.kids.some((k) => k.kind !== "fill" && expands(k, axis)));
}

/** SIZE as [columns, rows] of text, each or both null (IUP's units: a
 *  quarter of a character across, an eighth down). */
export function userSize(n) {
  const m = /^(\d*)x(\d*)$/i.exec((n.attrs.get("SIZE") ?? "").trim());
  return m ? [m[1] ? m[1] / 4 : null, m[2] ? m[2] / 8 : null] : [null, null];
}

/**
 * How a box's children become tiles along its axis: each child that
 * expands is a pane and takes with it what stands just before it (its
 * label).  `null` with fewer than two.  Fills between panes only spread
 * them in IUP; the panes fill the space here, so they are left out.
 */
export function tiles(box, axis) {
  const kids = box.kids.filter((k) => k.kind !== "fill");
  const panes = kids.filter((k) => expands(k, axis));
  if (panes.length < 2) return null;
  const before = [], groups = [];
  let held = [];
  for (const k of kids) {
    if (!panes.includes(k)) { held.push(k); continue; }
    if (!groups.length && held.length > 1) before.push(...held.splice(0, held.length - 1));
    groups.push({ labels: held, pane: k });
    held = [];
  }
  return { before, groups, after: held };
}

/** Offset (UTF-16) in `value` of IUP's position "line,column", from 1. */
export function offsetOf(value, pos) {
  const [lin, col] = pos.split(",").map(Number);
  let at = 0;
  for (let i = 1; i < lin; i++) {
    const nl = value.indexOf("\n", at);
    if (nl < 0) break;
    at = nl + 1;
  }
  for (let i = 1; i < col && at < value.length && value[at] !== "\n"; i++) at += value.codePointAt(at) > 0xffff ? 2 : 1;
  return at;
}

/** Characters (not UTF-16 units) in `value` before offset `at`. */
export const charsBefore = (value, at) => [...value.slice(0, at)].length;
