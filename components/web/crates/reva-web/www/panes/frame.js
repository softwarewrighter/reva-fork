// frame.js — a dialog's window in the page: the first fills the page (the
// app's own window is resized), the others have a title bar to move them
// by and edges to resize them by; buttons arrange the panes or close.
// Double-clicking the title bar fills the page, or goes back.  (The desktop's own windows: step local-panes-desktop.)

const LEAST_W = 240, LEAST_H = 140;

export class Frame {
  /** `on`: { close(), arrange(), changed(state), front() }. */
  constructor(area, on) {
    this.area = area;
    this.on = on;
    const make = (cls, ...kids) => { const e = document.createElement("div"); e.className = cls; e.append(...kids); return e; };
    this.title = make("p-title");
    const button = (text, tip, f) => {
      const b = document.createElement("button");
      b.type = "button"; b.tabIndex = -1; b.textContent = text; b.title = tip;
      b.addEventListener("mousedown", (e) => e.preventDefault()); // the focus stays in its pane
      b.addEventListener("click", f);
      return b;
    };
    this.arrange = button("◫", "Panes side by side or stacked", () => on.arrange());
    this.close = button("×", "Close", () => on.close());
    this.bar = make("p-bar", this.title, this.arrange, this.close);
    this.body = make("p-body");
    this.el = make("p-window", this.bar, this.body);
    for (const edge of ["e", "s", "se"]) {
      const grip = make(`p-grip p-${edge}`);
      this.el.append(grip);
      this.drag(grip, (dx, dy) => {
        if (edge !== "s") this.box.w = Math.max(LEAST_W, this.from.w + dx);
        if (edge !== "e") this.box.h = Math.max(LEAST_H, this.from.h + dy);
      });
    }
    this.drag(this.bar, (dx, dy) => {
      this.box.x = Math.max(0, this.from.x + dx);
      this.box.y = Math.max(0, this.from.y + dy);
    });
    this.bar.addEventListener("dblclick", (e) => { if (e.target === this.bar || e.target === this.title) this.toggle(); });
    this.el.addEventListener("pointerdown", () => on.front(), true);
  }

  drag(handle, move) {
    handle.addEventListener("pointerdown", (e) => {
      if (e.target.tagName === "BUTTON") return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const x = e.clientX, y = e.clientY;
      let moved = false;
      const step = (m) => {
        if (!moved && Math.abs(m.clientX - x) + Math.abs(m.clientY - y) < 4) return;
        if (!moved) { this.measure(); this.from = { ...this.box }; this.full = false; moved = true; }
        move(m.clientX - x, m.clientY - y);
        this.place();
      };
      handle.addEventListener("pointermove", step);
      const up = () => { handle.removeEventListener("pointermove", step); if (moved) this.save(); };
      handle.addEventListener("pointerup", up, { once: true });
      handle.addEventListener("pointercancel", up, { once: true });
    });
  }

  measure() {
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = this.el;
    this.box = { x, y, w, h };
  }

  toggle() {
    if (!this.full && !this.box) this.measure();
    if (this.full && !this.box) {
      const { clientWidth: w, clientHeight: h } = this.area;
      this.box = { x: w * 0.1, y: h * 0.1, w: w * 0.8, h: h * 0.8 };
    }
    this.full = !this.full;
    this.place();
    this.save();
  }

  save() {
    this.on.changed({ full: this.full, box: this.box });
  }

  /** Where it goes: a saved state, else `full` or at `x`, `y` (negative: centred). */
  start(saved, full, x, y, w, h) {
    this.full = saved?.full ?? full;
    this.box = saved?.box;
    if (!this.box && !full) {
      const { clientWidth: W, clientHeight: H } = this.area;
      w = Math.min(w, W); h = Math.min(h, H);
      this.box = { x: Math.min(x < 0 ? (W - w) / 2 : x, W - w), y: Math.min(y < 0 ? (H - h) / 2 : y, H - h), w, h };
    }
    this.place();
  }

  place() {
    this.el.classList.toggle("full", this.full);
    const px = (n) => `${Math.round(n)}px`, b = this.box;
    Object.assign(this.el.style, this.full || !b ? { left: "0", top: "0", width: "100%", height: "100%" }
      : { left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) });
  }
}
