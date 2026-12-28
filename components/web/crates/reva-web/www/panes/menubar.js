// menubar.js — the page's menu bar for the dialogs' windows: its menus'
// items are [label, action] (or "-" for a line); `act(action)` runs one.
// The desktop app has the same items as its own menu (reva-desktop's menu.rs).

/** The menus, shared with the desktop app's (same actions). */
export const MENUS = [
  ["Layout", [
    ["Stacked", "stacked"], ["Side by side", "side"], ["Two over one wide", "over"],
    ["One beside two", "beside"], ["The program's layout", "program"], "-",
    ["Rotate the panes", "rotate"], ["Swap with the next pane", "swap"], "-",
    ["Larger text, every pane", "font+"], ["Smaller text, every pane", "font-"], ["Normal text, every pane", "font0"], "-",
    ["Pop the pane out, or back  (C-o d)", "pop"], ["Every pane in its own window", "popall"],
    ["All panes back in one window", "back"], ["Tile the windows  (C-o t)", "tile"], ["Cascade the windows  (C-o C-t)", "cascade"], "-",
    ["Keys…", "keys"],
  ]],
];

export function menubar(act) {
  const bar = document.createElement("nav");
  bar.className = "p-menubar";
  bar.setAttribute("role", "menubar");
  let open = null;
  const close = () => { open?.classList.remove("open"); open = null; };
  for (const [title, items] of MENUS) {
    const menu = document.createElement("div");
    menu.className = "p-menu";
    const head = Object.assign(document.createElement("button"), { type: "button", textContent: title, tabIndex: -1 });
    const list = document.createElement("div");
    list.className = "p-items";
    list.setAttribute("role", "menu");
    for (const item of items) {
      if (item === "-") { list.append(Object.assign(document.createElement("hr"), {})); continue; }
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: item[0], tabIndex: -1 });
      b.dataset.action = item[1];
      b.setAttribute("role", "menuitem");
      b.addEventListener("click", () => { close(); act(item[1]); });
      list.append(b);
    }
    // the keyboard stays in its pane
    menu.addEventListener("mousedown", (e) => e.preventDefault());
    head.addEventListener("click", () => {
      const was = open === menu;
      close();
      if (!was) { menu.classList.add("open"); open = menu; }
    });
    menu.append(head, list);
    bar.append(menu);
  }
  addEventListener("mousedown", (e) => { if (open && !open.contains(e.target)) close(); });
  addEventListener("keydown", (e) => { if (open && e.key === "Escape") close(); });
  return bar;
}
