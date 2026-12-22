// host.js for the desktop app (served in place of components/web/crates/reva-web/www/host.js).
//
// Files live in a folder on disk (~/Reva, or the package).  The page keeps
// files through a Web Storage object, read once at start and written on
// every change, so this file gives it one: an in-memory copy of the folder,
// loaded through the `session` command, whose writes go back to disk
// through `write_file` / `remove_file`.  Keys are "reva:fs:" + VM path; the
// VM path `/a/b` is `<folder>/a/b`.  See crates/reva-desktop/src/main.rs.

const PREFIX = "reva:fs:";

export async function hostSetup() {
  const invoke = globalThis.__TAURI__.core.invoke;
  const s = await invoke("session");
  const map = new Map(s.files.map(([path, data]) => [PREFIX + path, data]));
  const report = (e) => console.warn("reva-desktop:", e);
  const storage = {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem(k, v) {
      map.set(k, v);
      if (k.startsWith(PREFIX)) invoke("write_file", { path: k.slice(PREFIX.length), data: v }).catch(report);
    },
    removeItem(k) {
      map.delete(k);
      if (k.startsWith(PREFIX)) invoke("remove_file", { path: k.slice(PREFIX.length) }).catch(report);
    },
  };
  return {
    storage,
    start: s.start,
    input: s.input,
    title: s.title,
    canvas: s.canvas ?? undefined,
    // a saved image to start from (--image, or the manifest's "image")
    image: s.image ? new Uint8Array(await invoke("image")) : undefined,
    // the open package's manifest keys for the About dialog (about.js)
    package: s.package ?? undefined,
    // links (About) open in the system browser, not in this window
    // the Layout menu (menu.rs): its item's action to the page
    // the person's key settings, in a file the terminal reads too
    keys: s.keys ?? undefined,
    saveKeys: (text) => invoke("save_keys", { text }).catch(report),
    onMenu: (f) => globalThis.__TAURI__.event.listen("reva-menu", (e) => f(e.payload)),
    // tile or cascade every window of the app (the Layout menu, C-o t)
    arrangeWindows: (mode) => invoke("arrange_windows", { mode }).catch(report),
    // a pane's window: which it is, right after window.open; closing it
    // (WebKit's window.close does not reach the app)
    paneWindows: {
      opened: () => invoke("pane_opened").catch(() => null),
      close: (label) => invoke("pane_window", { label, act: "close" }).catch(report),
      // to the front with the keyboard ("main": the page's own window)
      focus: (label) => invoke("pane_window", { label, act: "focus" }).catch(report),
    },
    openUrl: (url) => invoke("open_url", { url }).catch(report),
    // SQLite for lib/db/sqlite: the VM's host calls, answered natively
    // (crates/reva-desktop/src/sql.rs) as { int }, { bytes } or { error }
    hostCall: (call) => invoke("host_call", { call }).catch((e) => ({ error: String(e) })),
    // files are the folder's: the page must not pick its own storage prefix
    keepsFiles: true,
    notes: [`files are kept in ${s.root}`, ...s.notes],
    output: s.print_output ? (text) => invoke("print", { text }) : undefined,
    // Let pending writes reach the disk before the window closes.
    halted: (code) => setTimeout(() => invoke("halt", { code }), 300),
    openWindow,
  };
}

// More windows (see www/ui.js): a second native window per name, opened by
// the `open_window` command (panes, as in the split view, are iframes in
// the page, handled by ui.js as in a browser); messages go down as `reva-ui-down` events and
// come up as `reva-ui-up` (the app adds `closed` when a window is closed).
// Events are JSON, so drawing ops travel as plain arrays.
const upListeners = new Map();
let listening = null;

function openWindow(name, { onMessage = () => {}, title = name, where = "window" } = {}) {
  if (where !== "window") return null;
  const { core, event } = globalThis.__TAURI__;
  listening ??= event.listen("reva-ui-up", (e) => upListeners.get(e.payload?.window)?.(e.payload));
  let closed = false;
  upListeners.set(name, (m) => {
    if (m.type === "closed") closed = true;
    onMessage(m);
  });
  core.invoke("open_window", { name, title }).catch((e) => console.warn("reva-desktop:", e));
  return {
    where: "window",
    post: (m) => event.emitTo(name, "reva-ui-down", m.ops ? { ...m, ops: Array.from(m.ops) } : m),
    closed: () => closed,
    focus: () => core.invoke("open_window", { name, title }),
  };
}
