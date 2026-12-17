// Headless Chrome for the page's tests (cd-pixels.mjs, panes.mjs): found,
// started with a scratch profile and no window, driven over the DevTools
// protocol with Node's own WebSocket; and the page's folder over HTTP.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const www = path.join(path.dirname(fileURLToPath(import.meta.url)), "../www");

/** Chrome: $CHROME, the Mac's, Windows' usual places, or one on PATH. */
function chrome() {
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  const win = ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"]
    .map((v) => process.env[v] && path.join(process.env[v], "Google/Chrome/Application/chrome.exe"));
  const found = [process.env.CHROME, mac, ...win].find((p) => p && existsSync(p));
  if (found) return found;
  const which = process.platform === "win32" ? ["where", []] : ["sh", ["-c"]];
  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"]) {
    try {
      const arg = which[0] === "sh" ? `command -v ${name}` : name;
      return execFileSync(which[0], [...which[1], arg], { encoding: "utf8" }).split(/\r?\n/)[0].trim();
    } catch { /* next */ }
  }
  return null;
}

/** www/ over HTTP on a free port of 127.0.0.1; `pkg`: a folder served as /pkg/. */
function serve(pkg) {
  const TYPES = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm",
    ".css": "text/css", ".json": "application/json", ".png": "image/png", ".ico": "image/x-icon" };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const root = pkg && url.startsWith("/pkg/") ? pkg : www;
    const file = path.join(root, root === www ? (url.endsWith("/") ? url + "index.html" : url) : url.slice(5));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    try {
      const data = readFileSync(file);
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      res.end(data);
    } catch { res.writeHead(404); res.end(); }
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

/** Headless Chrome, and its DevTools WebSocket URL. */
function launch(bin, profile) {
  const proc = spawn(bin, [
    "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
    "--no-first-run", "--no-default-browser-check", "--window-size=1024,768",
    "--force-device-scale-factor=1", "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  return new Promise((ok, fail) => {
    let err = "";
    proc.stderr.on("data", (d) => {
      err += d;
      const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) ok({ proc, ws: m[1] });
    });
    proc.on("exit", (code) => fail(new Error(`chrome exited ${code}: ${err}`)));
  });
}

/** A DevTools connection: send(method, params, session) → result. */
async function devtools(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    const w = waiting.get(m.id);
    if (!w) return;
    waiting.delete(m.id);
    m.error ? w.fail(new Error(m.error.message)) : w.ok(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
    waiting.set(++id, { ok, fail });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
  return { send, close: () => ws.close() };
}

/**
 * `test({ dt, url })` with the page served at `url` and a DevTools
 * connection to a new headless Chrome; everything is stopped after it.
 * Exits with 2 if there is no Chrome.
 */
export async function withChrome(name, test, pkg) {
  const bin = chrome();
  if (!bin) {
    console.error(`${name}: no Chrome found (set CHROME to its path)`);
    process.exit(2);
  }
  const server = await serve(pkg);
  const profile = mkdtempSync(path.join(tmpdir(), `reva-${name}-`));
  const { proc, ws } = await launch(bin, profile);
  try {
    const dt = await devtools(ws);
    await test({ dt, url: `http://127.0.0.1:${server.address().port}/index.html` });
    dt.close();
  } finally {
    const gone = new Promise((ok) => proc.on("exit", ok));
    proc.kill();
    await gone;
    server.close();
    // Chrome's helpers may still be writing to the profile after it exits:
    // retry, and a leftover scratch folder is not a failure of the test.
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch (e) {
      console.error(`${name}: left ${profile} (${e.code})`);
    }
  }
}
