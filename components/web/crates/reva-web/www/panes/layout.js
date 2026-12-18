// layout.js — how the panes of a box are arranged: a tree of rows and
// columns whose leaves are the panes (their numbers in the program's
// order), each node with the sizes of its parts.  Pure: no DOM, so node
// tests it.  { row: true, kids: [0, { row: false, kids: [1, 2], sizes: [1, 1] }], sizes: [1, 2] }

/** The program's own arrangement of `n` panes, side by side if `row`. */
export function program(n, row, sizes) {
  return { row, kids: [...Array(n).keys()], sizes: sizes ?? Array(n).fill(1) };
}

/** The panes in the order they stand. */
export const leaves = (t) => (typeof t === "number" ? [t] : t.kids.flatMap(leaves));

/** Whether `t` is an arrangement of exactly the panes 0 .. n-1. */
export function fits(t, n) {
  try {
    const l = leaves(t);
    return l.length === n && l.every((p, i) => l.indexOf(p) === i && p >= 0 && p < n) && valid(t);
  } catch { return false; }
}
const valid = (t) => typeof t === "number" || (Array.isArray(t.kids) && t.kids.length > 0 && t.kids.every(valid));

/** A named arrangement of the panes `order`: stacked, side, over (all but
 *  the last side by side over the last, full width), beside (the first
 *  beside the others, stacked). */
export function preset(name, order) {
  const n = order.length, ones = (k) => Array(k).fill(1);
  if (name === "stacked" || name === "side" || n < 3) return { row: name !== "stacked", kids: [...order], sizes: ones(n) };
  if (name === "over") return { row: false, kids: [{ row: true, kids: order.slice(0, -1), sizes: ones(n - 1) }, order[n - 1]], sizes: [2, 1] };
  return { row: true, kids: [order[0], { row: false, kids: order.slice(1), sizes: ones(n - 1) }], sizes: [1, 1] };
}

/** `t` with its panes put in the order `order`, the shape kept. */
export function reorder(t, order) {
  let i = 0;
  const put = (k) => (typeof k === "number" ? order[i++] : { ...k, kids: k.kids.map(put) });
  return put(t);
}

/** Each pane one place on (the last first). */
export function rotate(t) {
  const l = leaves(t);
  return reorder(t, [l.at(-1), ...l.slice(0, -1)]);
}

/** Panes `a` and `b` trade places. */
export const swap = (t, a, b) => reorder(t, leaves(t).map((p) => (p === a ? b : p === b ? a : p)));

/** The pane after `p` in the order they stand (the first after the last). */
export function next(t, p) {
  const l = leaves(t);
  return l[(l.indexOf(p) + 1) % l.length];
}

/** `t` without pane `p`: a part left with one piece becomes that piece. */
function without(t, p) {
  if (typeof t === "number") return t === p ? null : t;
  const kept = t.kids.map((k, i) => [without(k, p), t.sizes?.[i] ?? 1]).filter(([k]) => k !== null);
  if (kept.length === 1) return kept[0][0];
  return { row: t.row, kids: kept.map((k) => k[0]), sizes: kept.map((k) => k[1]) };
}

/**
 * Pane `p` moved to the `side` ("left", "right", "top", "bottom") of pane
 * `to`, sharing its space; "middle": the two swap.
 */
export function place(t, p, to, side) {
  if (p === to) return t;
  if (side === "middle") return swap(t, p, to);
  const row = side === "left" || side === "right", first = side === "left" || side === "top";
  const put = (k) => {
    if (typeof k === "number") return k === to ? { row, kids: first ? [p, to] : [to, p], sizes: [1, 1] } : k;
    // beside a pane in a part that runs the same way: a part of its own there
    const at = k.kids.indexOf(to);
    if (at >= 0 && k.row === row) {
      const kids = [...k.kids], sizes = [...(k.sizes ?? kids.map(() => 1))];
      const half = sizes[at] / 2;
      sizes[at] = half;
      kids.splice(first ? at : at + 1, 0, p);
      sizes.splice(first ? at : at + 1, 0, half);
      return { ...k, kids, sizes };
    }
    return { ...k, kids: k.kids.map(put) };
  };
  return put(without(t, p));
}
