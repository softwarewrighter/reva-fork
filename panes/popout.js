// popout.js — panes in windows of their own (the user, 2026-12-16: the
// panes of a dialog share a window or have their own).  A pane's tile is
// moved into a second window of this page (window.open: in the desktop
// app a native window, made by reva-desktop's popup handler; in a browser
// a popup), so its keys, text and program go on as before.  Closing that
// window puts the pane back.  Where popups are blocked, the pane stays.

const STYLE = `body.p-pop { margin:0; height:100vh; display:flex; flex-direction:column; overflow:hidden; }
body.p-pop > .p-col { flex:1 1 0; min-height:0; padding:6px; }`;

/** The windows' places for `mode` (tile: a grid; cascade: steps) in `area`. */
export function places(mode, n, area) {
  const { x, y, w, h } = area;
  if (mode === "cascade") {
    const step = 36, ww = Math.round(w * 0.6), hh = Math.round(h * 0.7);
    return [...Array(n).keys()].map((i) => ({ x: x + step * (i % 8), y: y + step * (i % 8), w: ww, h: hh }));
  }
  const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
  return [...Array(n).keys()].map((i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x0 = x + Math.round((w * c) / cols), y0 = y + Math.round((h * r) / rows);
    return { x: x0, y: y0, w: x + Math.round((w * (c + 1)) / cols) - x0, h: y + Math.round((h * (r + 1)) / rows) - y0 };
  });
}

export class Popouts {
  /**
   * `back(key, place)`: the person closed window `key` (where it was).
   * `host`: { opened(), close(label) } where the host makes the windows
   * (the desktop app: WebKit's window.close does not reach it).
   */
  constructor(back, host) {
    this.wins = new Map(); // key → { win, place, label? }
    this.back = back;
    this.host = host;
    addEventListener("pagehide", () => this.close(() => true));
  }

  /** `tile` into window `key`, opened at `place` if need be; false if it cannot open. */
  show(key, title, tile, place = {}) {
    let e = this.wins.get(key);
    if (!e || e.win.closed) {
      const f = ["popup", `width=${Math.round(place.w ?? 560)}`, `height=${Math.round(place.h ?? 420)}`];
      if (place.x !== undefined) f.push(`left=${Math.round(place.x)}`, `top=${Math.round(place.y)}`);
      // about:blank by name: WebKit gives "" an empty URL, which the desktop
      // app's handler (Tauri) cannot parse, and refuses the window
      const win = window.open("about:blank", `reva-pane-${key.replace(/\W/g, "_")}`, f.join(","));
      if (!win) return false;
      dress(win);
      this.wins.set(key, (e = { win, place }));
      // the host's name for it, asked at once: it answers in the order opened
      const asked = e;
      this.host?.opened().then((label) => { asked.label = label; if (asked.gone && label) this.host.close(label); });
      this.watch();
    }
    e.win.document.title = title;
    e.win.document.body.replaceChildren(tile);
    return true;
  }

  /** Window `win` (this page's, or a pane's) to the front with the keyboard, if it has not. */
  raise(win) {
    if (!win || win.document.hasFocus()) return;
    const label = win === window ? "main" : [...this.wins.values()].find((e) => e.win === win)?.label;
    if (this.host?.focus && label) this.host.focus(label);
    else win.focus();
  }

  /** Close the windows whose keys `which` picks (the program closed them, or the person put them back). */
  close(which) {
    for (const [key, e] of this.wins) {
      if (!which(key)) continue;
      this.wins.delete(key);
      e.gone = true;
      if (e.label) this.host.close(e.label);
      else if (!this.host) e.win.close();
    }
  }

  /** Each open window's place, kept up to date, and the ones the person closed. */
  watch() {
    this.timer ??= setInterval(() => {
      for (const [key, e] of this.wins) {
        if (e.win.closed) { this.wins.delete(key); this.back(key, e.place); continue; }
        e.place = { x: e.win.screenX, y: e.win.screenY, w: e.win.innerWidth, h: e.win.innerHeight };
      }
      if (!this.wins.size) { clearInterval(this.timer); this.timer = null; }
    }, 400);
  }

  /** Tile or cascade the windows a page may move: its popups. */
  arrange(mode) {
    const wins = [...this.wins.values()].map((e) => e.win).filter((w) => !w.closed);
    const s = screen, area = { x: s.availLeft ?? 0, y: s.availTop ?? 0, w: s.availWidth, h: s.availHeight };
    places(mode, wins.length, area).forEach((p, i) => { wins[i].moveTo(p.x, p.y); wins[i].resizeTo(p.w, p.h); });
  }
}

/** A new window dressed as the page: its styles, its theme. */
function dress(win) {
  const d = win.document;
  for (const s of document.querySelectorAll('link[rel="stylesheet"], style')) {
    const c = d.importNode(s, true);
    if (s.href) c.href = s.href; // absolute: about:blank has no base of its own
    d.head.append(c);
  }
  d.head.append(Object.assign(d.createElement("style"), { textContent: STYLE }));
  d.documentElement.className = document.documentElement.className;
  d.documentElement.style.cssText = document.documentElement.style.cssText;
  d.body.className = `p-pop ${document.body.className}`;
}
