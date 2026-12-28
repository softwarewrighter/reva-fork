// tui.js — the page's side of the TUI of IUP programs (docs/ui-model.md).
//
//   VM (worker) ──ui wait {changes}──▶ page ──changes──▶ TUI element (Yew)
//               ◀──hostreply {event}──       ◀──"key 65", "click 5"──
//               ──ui {channel:"tui"}──▶      (changes outside the loop)
//
// The VM's event loop asks with `ui` `wait` host calls carrying the
// changes since the last one; the TUI element (ui/reva_ui_web.js, built by
// scripts/build-web.sh) keeps its copy of the model, draws it as a grid of
// cells and reports keys and clicks as event lines, the next of which
// answers the wait (events that come while the VM is busy wait in turn).
// Changes made outside the loop arrive on the "tui" UI channel after each
// run slice.  While a dialog is shown the TUI takes the place of the REPL's
// output and input line in its column, so the graphics pane stays in sight.
// The changes go to two renderers: the cells above, and windows with real
// text panes (panes/panes.js), which are the ones shown unless the page
// says `cells` or a dialog has something only the cells draw (a canvas, a
// list, a menu, ...).
// File dialogs are answered "cancelled" for now.

import { Panes } from "./panes/panes.js?v=3300095626";
import { menubar } from "./panes/menubar.js?v=3300095626";

export class TuiPane {
  /**
   * `cells`: dialogs as cells only; `name`: whose window layout to keep;
   * `onMenu(f)`: the host has its own Layout menu and calls `f(action)`.
   * `keys`: { package (the manifest's key table), saved (the host's,
   * the desktop app's file), save(text) (to keep them there) }.
   * `arrange(mode)`: the host tiles or cascades its windows.
   * `paneWindows`: { opened(), close(label) }: the host's own pane windows.
   */
  constructor(pane, { cells = false, name, onMenu, keys, arrange, paneWindows } = {}) {
    this.pane = pane;
    this.arrange = arrange;
    this.paneWindows = paneWindows;
    this.keys = keys;
    this.onMenu = onMenu;
    this.cells = cells;
    this.name = name;
    this.queue = [];
    this.waiter = null;
    this.mod = null;
    this.chain = Promise.resolve(); // keeps changes in order while loading
  }

  /** The TUI element, loaded and mounted on first use. */
  async load() {
    if (this.mod) return this.mod;
    const mod = await import("./ui/reva_ui_web.js?v=3300095626");
    await mod.default();
    this.screen = this.pane.querySelector(".tui-root");
    mod.mount(this.screen, (line) => this.event(line));
    if (!this.cells) {
      const wrap = Object.assign(document.createElement("div"), { id: "panes-wrap" });
      const root = Object.assign(document.createElement("div"), { id: "panes-root" });
      // the Layout menu: the desktop app's own, else the page's
      if (this.onMenu) this.onMenu((action) => this.panes?.menu(action));
      else wrap.append(menubar((action) => this.panes?.menu(action)));
      wrap.append(root);
      this.pane.append(wrap);
      this.panes = new Panes(root, {
        event: (line) => this.event(line),
        code: (...key) => mod.key_code(...key),
        busy: () => !this.waiter,
        keys: this.keys,
        arrange: this.arrange,
        paneWindows: this.paneWindows,
      }, this.name);
    }
    this.mod = mod;
    this.choose();
    new ResizeObserver(() => this.fit()).observe(this.pane);
    // A paste the element did not take (WebKit may send it to the document).
    document.addEventListener("paste", (e) => {
      if (this.pane.hidden || e.defaultPrevented) return;
      e.preventDefault();
      mod.paste(e.clipboardData?.getData("text/plain") ?? "");
    });
    this.fit();
    return mod;
  }

  /** Tell the element how many cells fit the pane. */
  fit() {
    if (!this.mod || this.pane.hidden) return;
    const probe = (this.probe ??= Object.assign(document.createElement("span"), { className: "tui-probe", textContent: "M" }));
    if (!probe.isConnected) this.pane.append(probe);
    const cell = probe.getBoundingClientRect();
    const cols = Math.floor(this.pane.clientWidth / Math.max(cell.width, 1));
    const rows = Math.floor(this.pane.clientHeight / Math.max(cell.height, 1));
    this.mod.resize(Math.max(cols, 20), Math.max(rows, 5));
  }

  /**
   * IUP timers: the change lines say which elements are timers and their
   * TIME (ms) and RUN; a running one sends `timer H` every TIME ms (its
   * ACTION_CB), at most one waiting at a time, so a busy VM is not flooded.
   */
  timers(text) {
    this.timer ??= new Map();
    for (const line of text.split("\n")) {
      const [verb, h, name, value] = line.split(" ");
      const t = this.timer.get(h);
      if (verb === "created" && name === "timer") this.timer.set(h, { time: 1000, run: false, id: null });
      else if (verb === "destroyed" && t) { clearInterval(t.id); this.timer.delete(h); }
      else if (verb === "attr" && t && (name === "TIME" || name === "RUN")) {
        const v = (value ?? "").replace(/^=/, "");
        if (name === "TIME") t.time = Math.max(1, Number(v) || 1000);
        else t.run = v === "YES";
        clearInterval(t.id);
        t.id = t.run ? setInterval(() => {
          if (!this.queue.includes(`timer ${h}`)) this.event(`timer ${h}`);
        }, t.time) : null;
      }
    }
  }

  /** Apply change lines; show the pane while a dialog is shown. */
  apply(text) {
    this.timers(text);
    this.chain = this.chain.then(async () => {
      const mod = await this.load();
      const on = mod.changes(text);
      this.show(on); // first, so that the windows find the pane's size
      this.panes?.changes(text);
      this.choose();
    });
    return this.chain;
  }

  /** The answer to a `ui` host call. */
  async answer(call) {
    if (call.op === "file") return { int: -1 };
    if (call.op !== "wait") return { error: `ui ${call.op} is not available on this page` };
    try {
      await this.apply(new TextDecoder().decode(Uint8Array.from(call.bytes[0] ?? [])));
    } catch (e) {
      return { error: `the TUI could not be loaded: ${e?.message ?? e}` };
    }
    if (this.queue.length) return this.reply(this.queue.shift());
    return new Promise((resolve) => (this.waiter = resolve));
  }

  /** A message on the "tui" UI channel: changes, or a reset after `restart`. */
  handle(m) {
    if (m.reset) {
      for (const t of this.timer?.values() ?? []) clearInterval(t.id);
      this.timer = new Map();
      this.chain = this.chain.then(() => { this.mod?.reset(); this.panes?.reset(); this.queue = []; this.show(false); });
    } else if (m.text) {
      this.apply(m.text).catch((e) => console.warn("reva: TUI:", e));
    }
  }

  /**
   * An event line from the element: answers the wait, or waits its turn.
   * `interrupt` (a second Ctrl-C) stops the run instead: a waiting loop's
   * wait fails, which ends it with a message; a busy VM is stopped by the
   * page (`onInterrupt`).
   */
  event(line) {
    if (line === "interrupt") {
      this.queue = [];
      const w = this.waiter;
      this.waiter = null;
      if (w) w({ error: "stopped (Ctrl-C)" });
      else this.onInterrupt?.();
      return;
    }
    const w = this.waiter;
    if (w) {
      this.waiter = null;
      w(this.reply(line));
    } else {
      this.queue.push(line);
    }
  }

  reply(line) {
    return { bytes: Array.from(new TextEncoder().encode(line)) };
  }

  /** The Keys dialog (the header's Keys button). */
  async openKeys() {
    await this.load();
    this.panes?.keys.open();
  }

  /** Windows, or cells if the page wants them or only they can draw this. */
  choose() {
    const panes = !!this.panes?.model.drawable();
    if (panes === this.windows) return;
    this.windows = panes;
    this.pane.classList.toggle("panes", panes);
    document.body.classList.toggle("panes-on", panes && !this.pane.hidden);
    if (!panes && !this.pane.hidden) { this.fit(); this.pane.querySelector(".tui")?.focus(); }
  }

  /** Show the TUI in place of the REPL's output and input line, or not. */
  show(on) {
    const was = !this.pane.hidden;
    this.pane.hidden = !on;
    document.body.classList.toggle("tui-on", on);
    document.body.classList.toggle("panes-on", on && !!this.windows);
    if (on !== was) this.onShow?.(on);
    if (on && !was) {
      this.fit();
      if (this.windows) this.panes.refocus();
      else this.pane.querySelector(".tui")?.focus();
    }
    if (!on && was) document.getElementById("line")?.focus();
  }
}
