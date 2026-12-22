// The windows with real text panes (www/panes), used as a person would:
// tests/workbench opens in the real page in headless Chrome (chrome.mjs),
// with real key presses, clicks and drags; then what the panes show is
// checked.  First the DOM-free model on its own.  Prints a transcript,
// exits non-zero on any mismatch and with 2 if no Chrome is found.
//
//   node components/web/crates/reva-web/test/panes.mjs
//   PANES_PNG=DIR node ...      also writes pictures of it into DIR
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withChrome } from "./chrome.mjs";
import { Model, charsBefore, expands, offsetOf, tiles, userSize } from "../www/panes/model.js";
import { fits, leaves, place, preset, program, rotate, swap } from "../www/panes/layout.js";

let failed = 0;
const check = (what, got, want = true) => {
  const [g, w] = [JSON.stringify(got), JSON.stringify(want)];
  if (g !== w) failed++;
  console.log(`${g === w ? "ok  " : "FAIL"} ${what}${g === w ? "" : `: ${g} (want ${w})`}`);
};

// The model: changes, what expands, how a box divides.
const m = new Model();
m.apply(`created 1 vbox
created 2 label
created 3 multiline
created 4 label
created 5 multiline
created 6 hbox
created 7 button
created 8 dialog
attr 3 EXPAND =YES
attr 3 SIZE =300x48
attr 5 EXPAND =YES
attr 5 VALUE =a\\sb\\\\n\\nsecond
appended 1 2
appended 1 3
appended 1 4
appended 1 5
appended 6 7
appended 1 6
appended 8 1
shown 8 -1 -1 modeless`);
check("escapes", m.nodes.get(5).attrs.get("VALUE"), "a b\\n\nsecond");
check("a row of buttons does not expand", expands(m.nodes.get(6), "x"), false);
check("SIZE in characters", userSize(m.nodes.get(3)), [75, 6]);
const t = tiles(m.nodes.get(1), "y");
check("two panes, each with its label", t.groups.map((g) => [g.labels.map((n) => n.h), g.pane.h]), [[[2], 3], [[4], 5]]);
check("the buttons stay outside", t.after.map((n) => n.h), [6]);
check("drawable", m.drawable());
m.apply("created 9 canvas\nappended 1 9");
check("a canvas is for the cells", m.drawable(), false);
check("offset of 2,3", offsetOf("a😀b\nsecond", "2,3"), 7);
check("characters, not UTF-16 units", charsBefore("a😀b", 3), 2);

// Arrangements: trees of rows and columns over panes 0 .. n-1.
const own = program(3, false);
check("the program's: stacked, in order", [own.row, leaves(own)], [false, [0, 1, 2]]);
const over = preset("over", [0, 1, 2]);
check("two over one wide", [over.row, over.kids[0].row, leaves(over.kids[0]), over.kids[1]], [false, true, [0, 1], 2]);
check("one beside two", leaves(preset("beside", [2, 0, 1])), [2, 0, 1]);
check("rotate: each one place on", leaves(rotate(own)), [2, 0, 1]);
check("swap", leaves(swap(own, 0, 2)), [2, 1, 0]);
const moved = place(over, 2, 0, "right");
check("onto an edge: beside it, the rest closing up", [moved.row, leaves(moved)], [true, [0, 2, 1]]);
check("its space shared", moved.sizes.slice(0, 2), [0.5, 0.5]);
const split = place(own, 2, 1, "left");
check("across the way: the two in a part of their own", [leaves(split), split.kids[1].row, leaves(split.kids[1])], [[0, 2, 1], true, [2, 1]]);
check("onto the middle: they swap", leaves(place(own, 0, 2, "middle")), [2, 1, 0]);
check("a saved arrangement is checked", [fits(over, 3), fits(over, 4), fits({ row: true, kids: [0, 0, 1] }, 3), fits("junk", 3)], [true, false, false, false]);

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../../..");
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

await withChrome("panes", async ({ dt, url }) => {
  const { targetId } = await dt.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await dt.send("Target.attachToTarget", { targetId, flatten: true });
  const S = (method, params) => dt.send(method, params, sessionId);
  const P0 = S;
  const ev = async (expression) => (await S("Runtime.evaluate", { expression, returnByValue: true })).result.value;
  const until = async (what, expression) => {
    for (let i = 0; i < 100; i++) {
      if (await ev(expression)) return;
      await sleep(100);
    }
    throw new Error(`panes: ${what}: not within 10 s\n${await ev("document.body?.innerText")}`);
  };
  const key = async (name, vk, modifiers = 0, text) => {
    await S("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", key: name, windowsVirtualKeyCode: vk, modifiers, text });
    await S("Input.dispatchKeyEvent", { type: "keyUp", key: name, windowsVirtualKeyCode: vk, modifiers });
  };
  const mouse = (type, x, y) => S("Input.dispatchMouseEvent",
    { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
  const box = (selector, i = 0) => ev(`(() => { const r = document.querySelectorAll(${JSON.stringify(selector)})[${i}].getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map(Math.round); })()`);
  const drag = async (x, y, dx, dy) => {
    await mouse("mousePressed", x, y);
    await mouse("mouseMoved", x + dx / 2, y + dy / 2);
    await mouse("mouseMoved", x + dx, y + dy);
    await mouse("mouseReleased", x + dx, y + dy);
    await sleep(200);
  };
  const click = async (selector, i = 0) => {
    const [x, y, w, h] = await box(selector, i);
    await drag(x + Math.min(w / 2, 30), y + Math.min(h / 2, 14), 0, 0);
  };
  const panes = async () => JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll(".p-text")].map((p) => {
    const a = p.querySelector("textarea");
    return { on: p.classList.contains("on"), font: a.style.fontSize, w: p.offsetWidth, h: p.offsetHeight, text: a.value,
      across: a.scrollWidth > a.clientWidth, down: a.scrollHeight > a.clientHeight }; }))`));
  const picture = async (name) => process.env.PANES_PNG && writeFileSync(path.join(process.env.PANES_PNG, name),
    Buffer.from((await S("Page.captureScreenshot", {})).data, "base64"));
  const open = async (query = "") => {
    await S("Page.navigate", { url: `${url}?package=pkg/${query}` });
    await until("the package", 'document.body?.innerText.includes("to open the window")');
    await ev('document.getElementById("line").focus()');
    await S("Input.insertText", { text: "workbench" });
    await key("Enter", 13, 0, "\r");
  };
  const CTRL = 2, SHIFT = 8;

  await S("Page.enable");
  await S("Emulation.setDeviceMetricsOverride", { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false });
  await open();
  await until("the window", 'document.querySelectorAll(".p-text textarea").length === 3 && !!document.querySelector(".p-text.on")');
  let p = await panes();
  check("three panes, the first has the keyboard", p.map((q) => q.on), [true, false, false]);
  check("no scrollbars while the text fits", p.some((q) => q.across || q.down), false);
  await key("F6", 117);
  await until("F6 runs the line", '[...document.querySelectorAll(".p-text textarea")][0].value.includes("42")');
  check("F6 ran the caret's line", true);

  for (let i = 0; i < 4; i++) await key("=", 187, CTRL);
  // they go to the program first and come back (a ZOOM change)
  await until("the font keys", 'document.querySelector(".p-text textarea").style.fontSize === "18px"').catch(() => {});
  check("Ctrl-+ enlarges the focused pane only", (await panes()).map((q) => q.font), ["18px", "14px", "14px"]);
  await key("-", 189, CTRL);
  await until("the font keys", 'document.querySelector(".p-text textarea").style.fontSize === "17px"').catch(() => {});
  check("Ctrl-- makes it smaller", (await panes())[0].font, "17px");

  p = await panes();
  let [x, y] = await box(".p-divider");
  await drag(x + 50, y + 4, 0, 70);
  let q = await panes();
  check("a divider resizes the panes beside it", [q[0].h - p[0].h, q[1].h - p[1].h, q[2].h - p[2].h], [70, -70, 0]);
  check("a scrollbar where the text no longer fits", q.map((r) => r.down), [false, true, false]);
  await picture("stacked.png");

  await click(".p-text", 2);
  for (const c of "hello") await key(c, c.toUpperCase().charCodeAt(0), 0, c);
  await until("typing", '[...document.querySelectorAll(".p-text textarea")][2].value.includes("hello")');
  q = await panes();
  check("a click moves the keyboard, typing lands there", [q[2].on, q[0].text.includes("hello"), q[1].text.includes("hello")], [true, false, false]);
  const log = () => ev('document.querySelectorAll(".p-text textarea")[2].value');
  const sel = () => ev('(() => { const a = document.querySelectorAll(".p-text textarea")[2]; return [a.selectionStart, a.selectionEnd]; })()');
  const settled = async () => { const v = await log(); await sleep(300); for (let i = 0; i < 20 && v !== (await log()); i++) await sleep(200); };
  const before = await log();
  await ev(`(() => { const d = new DataTransfer(); d.setData("text/plain", "one two\\nthree");
    document.querySelectorAll(".p-text textarea")[2].dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); })()`);
  await until("the paste", `document.querySelectorAll(".p-text textarea")[2].value.includes("one two\\nthree")`);
  await key("z", 90, CTRL);
  await settled();
  check("a paste is one undo step", await log(), before);
  await key("y", 89, CTRL);
  await settled();
  const pasted = await log();
  check("and one redo", pasted.includes("one two\nthree"));
  const end = (await sel())[0];
  await key("ArrowLeft", 37, CTRL);
  await settled();
  check("Ctrl-Left: back a word", (await sel())[0], end - "three".length);
  await key("ArrowLeft", 37, CTRL | SHIFT);
  await settled();
  const [s0, s1] = await sel();
  check("with Shift it selects", [s1 - s0 > 0, pasted.slice(s0, s1)], [true, "two\n"]);
  await key("Home", 36, CTRL);
  await key("PageDown", 34);
  await settled();
  check("Page Down moves as far as the pane shows", (await log()).slice(0, (await sel())[0]).split("\n").length > 1);
  await key("Tab", 9, SHIFT);
  await until("Shift-Tab", 'document.querySelectorAll(".p-text")[1].classList.contains("on")');
  check("Shift-Tab goes to the pane before", true);

  const menu = async (action) => {
    await click(".p-menu > button");
    await click(`.p-items [data-action="${action}"]`);
    await sleep(200);
  };
  await menu("side");
  q = await panes();
  check("side by side", q.every((r) => Math.abs(r.w - q[0].w) < 3 && r.h > 300));
  check("the keyboard stays in its pane", q.map((r) => r.on), [false, true, false]);
  check("the first window fills the page", (await box(".p-window"))[2] > 1100);
  await picture("side-by-side.png");

  await key("F8", 119);
  await until("a second window", 'document.querySelectorAll(".p-window").length === 2');
  const was = await box(".p-window.top");
  const [gx, gy] = await box(".p-window.top .p-se");
  await drag(gx + 7, gy + 7, -120, -60);
  const now = await box(".p-window.top");
  check("a corner resizes a second window", [now[2] - was[2], now[3] - was[3]], [-120, -60]);
  await picture("two-windows.png");
  await click(".p-window.top .p-bar button:last-of-type");
  await until("its closing", 'document.querySelectorAll(".p-window").length === 1');
  check("a second window opens and closes", true);

  await open();
  await until("the window again", 'document.querySelectorAll(".p-text textarea").length === 3');
  await sleep(200);
  q = await panes();
  check("the layout is remembered", [q[0].font, q[0].h === q[1].h && q[0].w < 500], ["17px", true]);

  // where each pane stands: [x, y, width] by its number in the program
  const places = async () => JSON.parse(await ev(`JSON.stringify([...document.querySelectorAll("[data-leaf]")]
    .sort((a, b) => a.dataset.leaf - b.dataset.leaf).map((t) => { const r = t.getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round); }))`));
  await menu("over");
  let at = await places();
  check("Layout, Two over one wide", [at[0][1] === at[1][1], at[0][0] < at[1][0], at[2][1] > at[0][1], at[2][2] > at[0][2] * 1.8], [true, true, true, true]);
  const [hx, hy] = await box('[data-leaf="2"] .p-handle');
  const [tx, ty, tw, th] = await box('[data-leaf="0"]');
  await drag(hx + 10, hy + 5, tx + tw - 8 - hx - 10, ty + th / 2 - hy - 5);
  at = await places();
  check("dragged onto Output's right edge, Log stands between", [at[0][0] < at[2][0], at[2][0] < at[1][0], at[0][1] === at[2][1]], [true, true, true]);
  await menu("rotate");
  at = await places();
  check("Layout, Rotate", [at[1][0] < at[0][0], at[0][0] < at[2][0]], [true, true]);
  await menu("program");
  at = await places();
  check("Layout, The program's layout", [at[0][1] < at[1][1], at[1][1] < at[2][1]], [true, true]);
  await menu("font+");
  check("Layout, Larger text, every pane", (await panes()).map((r) => r.font), ["18px", "15px", "15px"]);
  await picture("layouts.png");

  // panes in windows of their own: popped out, typed in, closed back
  const count = async () => ev('document.querySelectorAll(".p-text").length');
  const popups = async () => (await dt.send("Target.getTargets")).targetInfos.filter((t) => t.type === "page" && t.openerId === targetId);
  await click(".p-text", 2); // the Log: typing there changes no line run later
  await menu("pop");
  await until("a pane out", 'document.querySelectorAll(".p-text").length === 2');
  let pops = await popups();
  check("Layout, Pop the pane out: a window of its own", [await count(), pops.length], [2, 1]);
  const pop = (await dt.send("Target.attachToTarget", { targetId: pops[0].targetId, flatten: true })).sessionId;
  const P = (method, params) => dt.send(method, params, pop);
  const pev = async (x) => (await P("Runtime.evaluate", { expression: x, returnByValue: true })).result.value;
  check("its window: the pane, the title", [await pev('document.querySelectorAll(".p-text textarea").length'), (await pev("document.title")).includes("Workbench")], [1, true]);
  await pev('document.querySelector(".p-text textarea").focus()');
  await P("Input.insertText", { text: "zz" });
  await sleep(300);
  check("typing in its window reaches the program", (await pev('document.querySelector(".p-text textarea").value')).includes("zz"));
  await click(".p-text", 1);
  check("one caret blinks, in one window", [await ev('document.querySelectorAll(".p-text.on").length'), await pev('document.querySelectorAll(".p-text.on").length')], [1, 0]);
  await dt.send("Target.closeTarget", { targetId: pops[0].targetId });
  await until("the pane back", 'document.querySelectorAll(".p-text").length === 3');
  check("its window closed: the pane back", await count(), 3);
  // two out, one left: it fills its window and takes typing (the user, 2026-12-22)
  await click(".p-text", 2); await menu("pop");
  await until("the Log out", 'document.querySelectorAll(".p-text").length === 2');
  await click(".p-text", 0); await menu("pop");
  await until("the Output out", 'document.querySelectorAll(".p-text").length === 1');
  check("one pane left: it fills the window", await ev('document.querySelector(".p-text").getBoundingClientRect().height > 200'));
  const notes = async () => ev('document.querySelector(".p-text textarea").value');
  const notesWas = await notes();
  await click(".p-text", 0);
  await key("q", 81, 0, "q");
  await until("typed", `document.querySelector(".p-text textarea").value !== ${JSON.stringify(notesWas)}`).catch(() => {});
  check("and takes typing", (await notes()).includes("q"));
  await key("Backspace", 8);
  await menu("back");
  await until("all back", 'document.querySelectorAll(".p-text").length === 3');
  await sleep(300);
  check("all back: their windows closed", (await popups()).length, 0);
  // long lines wrap at the pane's width, the caret where the wrapped text puts it
  await click(".p-text", 2);
  await P0("Input.insertText", { text: "w".repeat(400) });
  await until("the long line", 'document.querySelectorAll(".p-text textarea")[2].value.includes("w".repeat(400))').catch(() => {});
  check("a long line wraps", await ev('(() => { const a = document.querySelectorAll(".p-text textarea")[2]; return a.scrollWidth <= a.clientWidth + 1; })()'));
  check("the caret inside the pane", await ev('(() => { const p = document.querySelectorAll(".p-text")[2], c = p.querySelector(".p-caret").getBoundingClientRect(), r = p.getBoundingClientRect(); return c.left >= r.left && c.right <= r.right; })()'));
  await menu("popall");
  // a browser lets a click open one popup: the others stay (in the desktop app, all go)
  await until("a pane out", 'document.querySelectorAll(".p-text").length === 2');
  check("Every pane in its own window (a browser: one a click)", (await popups()).length, 1);
  await menu("tile");
  await menu("back");
  await until("every pane back", 'document.querySelectorAll(".p-text").length === 3');
  await sleep(300);
  check("All panes back in one window: their windows closed", (await popups()).length, 0);

  // the alternate keys: C-o 6 is F6; C-o ? lists them; another prefix
  await click(".p-text", 1);
  const logLength = async () => (await ev('document.querySelectorAll(".p-text textarea")[2].value.length'));
  let logWas = await logLength();
  await key("o", 79, CTRL);
  await key("6", 54, 0, "6");
  await until("C-o 6", `document.querySelectorAll(".p-text textarea")[2].value.length > ${logWas}`).catch(() => {});
  check("C-o 6 runs a line, as F6", (await logLength()) > logWas);
  await key("o", 79, CTRL);
  await key("?", 191, SHIFT, "?");
  await until("the Keys dialog", '!!document.querySelector("dialog.p-keys")?.open').catch(() => {});
  check("C-o ? lists the keys", await ev('document.querySelector("dialog.p-keys")?.open && document.querySelector("dialog.p-keys").innerText.includes("F6, or Shift-F6")'));
  await click("dialog.p-keys p button");
  await key("\\", 220, CTRL);
  check("the prefix set by pressing it", await ev('[document.querySelector("dialog.p-keys p button").textContent, document.querySelector("dialog.p-keys .p-warn").textContent]'), ["C-\\", ""]);
  await click("dialog.p-keys p button");
  await key("x", 88, CTRL);
  check("a clash is named", (await ev('document.querySelector("dialog.p-keys .p-warn").textContent')).includes("cut"));
  await click("dialog.p-keys p button");
  await key("\\", 220, CTRL);
  await ev('document.querySelector("dialog.p-keys").close()');
  await click(".p-text", 1);
  logWas = await logLength();
  await key("\\", 220, CTRL);
  await key("6", 54, 0, "6");
  await until("C-\\ 6", `document.querySelectorAll(".p-text textarea")[2].value.length > ${logWas}`).catch(() => {});
  check("the new prefix works", (await logLength()) > logWas);
  await picture("keys.png");
  await ev('[...document.querySelectorAll("dialog.p-keys button")].find((b) => b.textContent.startsWith("Back"))?.click()');
  check("back to the defaults", await ev('localStorage.getItem("reva:workbench:keys")?.startsWith("prefix C-o")'));

  await open("&dialogs=cells");
  await until("the cells", '!!document.querySelector(".tui")?.innerText.includes("Workbench")');
  check("?dialogs=cells draws characters", await ev('document.querySelectorAll(".p-window").length'), 0);
}, path.join(root, "tests/workbench"));
process.exit(failed ? 1 : 0);
