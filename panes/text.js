// text.js — one text pane: a real text area whose text, caret and
// selection are the VM's.  Keys go to the VM, which edits (so a program's
// own keys come first, with the caret where it is seen) and sends the new
// text back; the mouse, scrolling and copying are the browser's, and a
// caret placed or a selection dragged is reported.

import { charsBefore, offsetOf } from "./model.js?v=3300095626";

const FONT = 14, SMALLEST = 8, LARGEST = 40;

export class TextPane {
  /** `ui`: the renderer (send, key, paste, saved font sizes). */
  constructor(ui, node) {
    this.ui = ui;
    this.node = node;
    this.el = document.createElement("div");
    this.el.className = node.kind === "multiline" ? "p-text" : "p-text p-line";
    this.area = document.createElement("textarea");
    this.area.spellcheck = false;
    this.area.autocapitalize = "off";
    this.area.setAttribute("autocomplete", "off");
    if (node.kind === "text") this.area.rows = 1;
    this.caret = document.createElement("div");
    this.caret.className = "p-caret";
    this.clip = document.createElement("div");
    this.clip.className = "p-clip";
    this.clip.append(this.caret);
    this.el.append(this.area, this.clip);
    this.font = FONT;
    this.listen();
    new ResizeObserver(() => { this.placeCaret(); this.measure(); }).observe(this.area);
  }

  listen() {
    const a = this.area, { ui, node } = this;
    a.addEventListener("focus", () => { ui.focused(node.h); this.el.classList.add("on"); });
    a.addEventListener("blur", () => this.el.classList.remove("on"));
    a.addEventListener("keydown", (e) => this.key(e));
    // the VM edits: nothing changes the text here (a drop, a spelling menu)
    a.addEventListener("beforeinput", (e) => {
      if (e.isComposing) return;
      e.preventDefault();
      // text that came without a key: an emoji picker, a phone's keyboard
      if (e.inputType === "insertText") ui.paste(e.data);
      else if (e.inputType === "insertFromDrop") ui.paste(e.dataTransfer?.getData("text/plain"));
    });
    // accents and Asian input: the system edits until it is done (its own caret shown)
    a.addEventListener("compositionstart", () => this.el.classList.add("composing"));
    a.addEventListener("compositionend", (e) => { this.el.classList.remove("composing"); this.sync(); ui.paste(e.data); });
    a.addEventListener("paste", (e) => { e.preventDefault(); ui.paste(e.clipboardData?.getData("text/plain") ?? ""); });
    a.addEventListener("cut", (e) => {
      e.preventDefault();
      if (a.selectionStart === a.selectionEnd) return;
      e.clipboardData.setData("text/plain", a.value.slice(a.selectionStart, a.selectionEnd));
      ui.key("Delete");
    });
    a.addEventListener("scroll", () => this.placeCaret());
    a.addEventListener("mousedown", () => {
      this.dragging = true;
      a.ownerDocument.defaultView.addEventListener("mouseup", () => setTimeout(() => { this.dragging = false; this.report(); }), { once: true });
    });
    a.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      this.zoom(e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
  }

  key(e) {
    if (e.isComposing || e.key === "Process" || e.key === "Dead") return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && (e.key === "a" || e.key === "A") && e.metaKey) {
      e.preventDefault();
      this.area.select();
      this.report();
    } else {
      this.ui.keydown(e);
    }
  }

  /** The columns and lines the pane shows, to the VM (Page Up and Down) when they change. */
  measure() {
    const a = this.area, ctx = (TextPane.ctx ??= document.createElement("canvas").getContext("2d"));
    ctx.font = getComputedStyle(a).font;
    const cols = Math.max(1, Math.floor((a.clientWidth - 12) / (ctx.measureText("M").width || 8)));
    const lines = Math.max(1, Math.floor((a.clientHeight - 12) / this.lineHeight()) - 1);
    const size = `${cols} ${lines}`;
    if (a.clientHeight && size !== this.size) {
      this.size = size;
      this.ui.send(`size ${this.node.h} ${size}`);
    }
  }

  /** The caret or selection the mouse left, to the VM. */
  report() {
    const { selectionStart: a, selectionEnd: b, value } = this.area;
    if (a === this.start && b === this.end) return;
    [this.start, this.end] = [a, b];
    this.ui.send(`select ${this.node.h} ${charsBefore(value, a)} ${charsBefore(value, b)}`);
  }

  /** Text, selection and caret as the model has them. */
  sync() {
    const at = this.node.attrs, a = this.area, value = at.get("VALUE") ?? "";
    const caret = at.get("CARET") ?? "1,1", sel = at.get("SELECTION");
    const changed = a.value !== value;
    const key = `${caret} ${sel ?? ""}`;
    if (changed) {
      const { scrollTop, scrollLeft } = a;
      a.value = value;
      [a.scrollTop, a.scrollLeft] = [scrollTop, scrollLeft];
    }
    this.at = offsetOf(value, caret);
    if (!this.dragging && (changed || key !== this.key0)) {
      const [from, to] = sel ? sel.split(":").map((p) => offsetOf(value, p)) : [this.at, this.at];
      a.setSelectionRange(from, to);
      [this.start, this.end] = [from, to];
      this.reveal();
    }
    this.key0 = key;
    this.el.title = at.get("TIP") ?? "";
    this.placeCaret();
  }

  lineHeight() {
    return Math.round(this.font * 1.35);
  }

  /**
   * The caret's place in the text, in pixels from the first character:
   * where a copy of the text, wrapped as the pane wraps it, puts a mark.
   */
  point() {
    const a = this.area, s = a.ownerDocument.defaultView.getComputedStyle(a);
    if (!this.mirror) {
      this.mirror = Object.assign(document.createElement("div"), { className: "p-mirror" });
      this.mark = document.createElement("span");
      this.el.append(this.mirror);
    }
    const m = this.mirror, key = [a.value.length, this.at, a.clientWidth, s.font, s.whiteSpace].join(" ");
    if (key === this.pointKey && a.value === this.pointValue) return this.pointAt; // scrolling: the same place
    for (const p of ["font", "lineHeight", "whiteSpace", "overflowWrap", "wordBreak", "tabSize", "letterSpacing"]) m.style[p] = s[p];
    m.style.width = `${Math.max(1, a.clientWidth - 12)}px`; // its padding is 6
    this.mark.textContent = "\u200b";
    m.replaceChildren(a.value.slice(0, this.at), this.mark);
    [this.pointKey, this.pointValue] = [key, a.value];
    return (this.pointAt = [this.mark.offsetLeft, this.mark.offsetTop]);
  }

  /** Scroll as little as shows the caret. */
  reveal() {
    const a = this.area, [x, y] = this.point(), lh = this.lineHeight(), pad = 6;
    if (y < a.scrollTop) a.scrollTop = y;
    else if (y + lh + 2 * pad > a.scrollTop + a.clientHeight) a.scrollTop = y + lh + 2 * pad - a.clientHeight;
    if (x < a.scrollLeft + 20) a.scrollLeft = Math.max(0, x - 40);
    else if (x + 30 > a.scrollLeft + a.clientWidth) a.scrollLeft = x + 60 - a.clientWidth;
  }

  /** Our own caret, over the text: seen in every pane, dim without the focus. */
  placeCaret() {
    const a = this.area, [x, y] = this.point();
    Object.assign(this.clip.style, { width: `${a.clientWidth}px`, height: `${a.clientHeight}px` });
    Object.assign(this.caret.style, {
      transform: `translate(${x + 5 - a.scrollLeft}px, ${y + 6 - a.scrollTop}px)`,
      height: `${this.lineHeight()}px`, width: `${Math.max(2, Math.round(this.font / 7))}px`,
    });
  }

  setFont(px) {
    this.font = Math.min(LARGEST, Math.max(SMALLEST, px || FONT));
    this.area.style.fontSize = `${this.font}px`;
    this.area.style.lineHeight = `${this.lineHeight()}px`;
    this.reveal();
    this.placeCaret();
    this.measure();
  }

  /** One size larger or smaller; 0: back to normal. */
  zoom(way) {
    this.setFont(way ? this.font + way * (this.font >= 20 ? 2 : 1) : FONT);
    this.ui.saveText(this.node, { font: this.font === FONT ? undefined : this.font });
  }
}
