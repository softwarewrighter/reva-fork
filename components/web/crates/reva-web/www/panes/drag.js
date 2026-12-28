// drag.js — a pane dragged by its label onto another pane of its box:
// onto an edge it goes there, onto the middle the two swap.  A shaded
// part of the target shows where it will go.

/** Which part of `r` the point is over: an edge, or the middle. */
export function part(r, x, y) {
  const dx = (x - r.left) / r.width, dy = (y - r.top) / r.height;
  if (dx > 0.3 && dx < 0.7 && dy > 0.3 && dy < 0.7) return "middle";
  const edges = { left: dx, right: 1 - dx, top: dy, bottom: 1 - dy };
  return Object.keys(edges).reduce((a, b) => (edges[a] <= edges[b] ? a : b));
}

const SHADE = { left: [0, 0, 0.5, 1], right: [0.5, 0, 0.5, 1], top: [0, 0, 1, 0.5], bottom: [0, 0.5, 1, 0.5], middle: [0, 0, 1, 1] };

/**
 * Make `handle` drag the tile it is in.  Tiles of one box share `box`
 * (their data-box); `drop(from, to, part)` with their data-leaf numbers.
 */
export function draggable(handle, tile, drop) {
  handle.classList.add("p-handle");
  handle.title ||= "Drag onto another pane: its edge puts this pane there, its middle swaps them";
  handle.addEventListener("pointerdown", (e) => {
    const doc = handle.ownerDocument, win = doc.defaultView; // a pane in a window of its own
    if (e.button !== 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let shade = null, target = null;
    const find = (m) => {
      const under = doc.elementsFromPoint(m.clientX, m.clientY).find((el) => el.dataset?.leaf !== undefined
        && el.dataset.box === tile.dataset.box && el !== tile);
      if (!under) return null;
      return { el: under, part: part(under.getBoundingClientRect(), m.clientX, m.clientY) };
    };
    const move = (m) => {
      if (!shade && Math.abs(m.clientX - x0) + Math.abs(m.clientY - y0) < 6) return;
      if (!shade) {
        shade = Object.assign(doc.createElement("div"), { className: "p-shade" });
        doc.body.append(shade);
        doc.body.classList.add("p-dragging");
        handle.setPointerCapture(e.pointerId);
      }
      target = find(m);
      shade.hidden = !target;
      if (!target) return;
      const r = target.el.getBoundingClientRect(), [a, b, w, h] = SHADE[target.part];
      Object.assign(shade.style, { left: `${r.left + a * r.width}px`, top: `${r.top + b * r.height}px`, width: `${w * r.width}px`, height: `${h * r.height}px` });
    };
    const up = () => {
      removeEventListener("pointermove", move);
      if (!shade) return;
      shade.remove();
      doc.body.classList.remove("p-dragging");
      if (target) drop(Number(tile.dataset.leaf), Number(target.el.dataset.leaf), target.part);
    };
    win.addEventListener("pointermove", move);
    win.addEventListener("pointerup", up, { once: true });
  });
}
