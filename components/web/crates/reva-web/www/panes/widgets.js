// widgets.js — the elements that are not text panes: labels, buttons,
// toggles, frames and fills.  Each is { el, sync(), focus()? }.

/** A title as shown: `&` marks a mnemonic, `&&` is one `&`. */
const shown = (title) => title.replace(/&(&?)/g, "$1");

const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });

function common(n, el) {
  el.title = n.attrs.get("TIP") ?? "";
  el.style.visibility = n.attrs.get("VISIBLE") === "NO" ? "hidden" : "";
}

function button(ui, n) {
  const toggle = n.kind === "toggle", el = make("button", toggle ? "p-toggle" : "p-button");
  el.type = "button";
  el.tabIndex = -1; // Tab is the program's: the model moves the focus
  if (toggle) el.setAttribute("role", "checkbox");
  el.addEventListener("mousedown", (e) => e.preventDefault()); // the caret stays in its pane
  el.addEventListener("click", () => ui.send(`click ${n.h}`));
  el.addEventListener("focus", () => ui.focused(n.h));
  el.addEventListener("keydown", (e) => ui.keydown(e));
  return {
    el,
    focus: () => el.focus({ preventScroll: true }),
    sync() {
      const on = n.attrs.get("VALUE") === "ON";
      el.textContent = (toggle ? (on ? "☑ " : "☐ ") : "") + shown(n.attrs.get("TITLE") ?? "");
      if (toggle) el.setAttribute("aria-checked", on);
      el.disabled = n.attrs.get("ACTIVE") === "NO";
      common(n, el);
    },
  };
}

/** The view of a label, button, toggle, frame or fill. */
export function widget(ui, n) {
  if (n.kind === "button" || n.kind === "toggle") return button(ui, n);
  if (n.kind === "frame") {
    const el = make("div", "p-frame"), title = make("div", "p-legend"), body = make("div", "p-col p-inside");
    el.append(title, body);
    return { el, body, sync() { title.textContent = shown(n.attrs.get("TITLE") ?? ""); common(n, el); } };
  }
  const el = make("div", n.kind === "label" ? "p-label" : "p-fill");
  return { el, sync() { if (n.kind === "label") el.textContent = shown(n.attrs.get("TITLE") ?? ""); common(n, el); } };
}
