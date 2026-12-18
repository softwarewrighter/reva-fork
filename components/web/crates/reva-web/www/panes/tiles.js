// tiles.js — the panes of a box as tiles with dividers between them: each
// divider resizes the two panes beside it and no other.  The tiles can
// stand one above another or side by side.

const LEAST = 48; // pixels a pane keeps

/**
 * `groups`: [{ el, size }], sizes relative to each other.  `row`: side by
 * side.  `onSizes(sizes)` after a drag.
 */
export function tileBox(groups, row, onSizes) {
  const box = document.createElement("div");
  box.className = row ? "p-tiles p-row" : "p-tiles p-col";
  const set = (g) => { g.el.style.flex = `${g.size} 1 0px`; };
  groups.forEach((g, i) => {
    g.el.classList.add("p-tile");
    set(g);
    if (i) box.append(divider(groups[i - 1], g));
    box.append(g.el);
  });

  function divider(a, b) {
    const d = document.createElement("div");
    d.className = "p-divider";
    d.setAttribute("role", "separator");
    d.title = "Drag to resize the panes beside it; double-click: the same size";
    // fractions of a pixel too, so the panes not dragged keep their size exactly
    const length = (g) => { const r = g.el.getBoundingClientRect(); return row ? r.width : r.height; };
    d.addEventListener("dblclick", () => {
      a.size = b.size = (a.size + b.size) / 2;
      set(a); set(b);
      onSizes(groups.map((g) => g.size));
    });
    d.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      d.setPointerCapture(e.pointerId);
      // relative sizes become the pixels seen, so only these two move
      for (const g of groups) g.px = length(g);
      for (const g of groups) { g.size = g.px; set(g); }
      const from = row ? e.clientX : e.clientY, sum = a.px + b.px, least = Math.min(LEAST, sum / 2);
      const move = (m) => {
        const by = (row ? m.clientX : m.clientY) - from;
        a.size = Math.min(sum - least, Math.max(least, a.px + by));
        b.size = sum - a.size;
        set(a); set(b);
      };
      const up = () => {
        d.removeEventListener("pointermove", move);
        onSizes(groups.map((g) => Math.round(g.size)));
      };
      d.addEventListener("pointermove", move);
      d.addEventListener("pointerup", up, { once: true });
      d.addEventListener("pointercancel", up, { once: true });
    });
    return d;
  }
  return box;
}
