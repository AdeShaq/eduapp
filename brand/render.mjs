#!/usr/bin/env node
// Renders a page that draws itself from time alone. No npm install: needs Node 22+, Chrome or Edge, and ffmpeg for video.
//   node render.mjs still <page.html> --at 3,8.5 --size 1920x1080 --out stills   PNG per time, plus sheet.jpg
//   node render.mjs film  <page.html> --size 1920x1080 --out film.mp4 [--from 0 --to 5] [--workers 4]
//   node render.mjs cues  <page.html> --out cues.json                            sound cues the page declares
// Page contract: window.FILM = {duration, fps, cues?}; window.ready (promise); window.renderAt(seconds), may be async.
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve, sep } from "node:path";

const [mode, page, ...rest] = process.argv.slice(2);
const opt = { size: "1920x1080", at: "0", out: "", workers: "", from: "0", to: "", scale: "1", crf: "17" };
for (let i = 0; i < rest.length; i += 2) opt[rest[i].replace(/^--/, "")] = rest[i + 1];
if (!["still", "film", "cues"].includes(mode) || !page) {
  console.error(readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 6).join("\n"));
  process.exit(2);
}
const [W, H] = opt.size.split("x").map(Number);
const file = resolve(page);
const root = dirname(file);

export function findFfmpeg(name = "ffmpeg") {
  if (process.env.FFMPEG_DIR) return join(process.env.FFMPEG_DIR, name);
  if (spawnSync(name, ["-version"]).status === 0) return name;
  // winget installs ffmpeg, but programs already open do not see the new PATH until they restart.
  const base = join(process.env.LOCALAPPDATA || "", "Microsoft/WinGet/Packages");
  if (existsSync(base))
    for (const p of readdirSync(base).filter((d) => /FFmpeg/i.test(d)))
      for (const v of readdirSync(join(base, p))) {
        const f = join(base, p, v, "bin", `${name}.exe`);
        if (existsSync(f)) return f;
      }
  throw new Error("ffmpeg not found. Windows: winget install --id Gyan.FFmpeg -e   Mac: brew install ffmpeg");
}

function findChrome() {
  const env = process.env;
  const list = [env.CHROME_PATH,
    ...[env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean).flatMap((d) => [
      join(d, "Google/Chrome/Application/chrome.exe"), join(d, "Microsoft/Edge/Application/msedge.exe")]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/opt/pw-browsers/chromium"];
  const hit = list.find((p) => p && existsSync(p));
  if (!hit) throw new Error("Chrome not found. Install it or set CHROME_PATH.");
  return hit;
}

const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".glb": "model/gltf-binary" };
const server = createServer((q, r) => {
  const p = resolve(join(root, decodeURIComponent(new URL(q.url, "http://x").pathname)));
  if (!p.startsWith(root + sep) || !existsSync(p) || !statSync(p).isFile()) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": types[extname(p).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" }).end(readFileSync(p));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/${encodeURIComponent(basename(file))}`;

const profile = mkdtempSync(join(tmpdir(), "render-"));
const chrome = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run",
  "--hide-scrollbars", "--force-color-profile=srgb", "--font-render-hinting=none", "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--mute-audio",
  ...(process.platform === "linux" ? ["--no-sandbox"] : []), "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((ok, no) => {
  let s = "";
  chrome.stderr.on("data", (d) => { s += d; const m = /ws:\/\/\S+/.exec(s); if (m) ok(m[0]); });
  chrome.on("exit", () => no(new Error("Chrome closed at start:\n" + s)));
  setTimeout(() => no(new Error("Chrome did not start in 20 s")), 20000).unref();
});

const ws = new WebSocket(wsUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
let seq = 0;
const waiting = new Map();
const problems = new Set();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) {
    const w = waiting.get(m.id);
    waiting.delete(m.id);
    m.error ? w.no(new Error(m.error.message)) : w.ok(m.result);
  } else if (m.method === "Runtime.exceptionThrown") problems.add(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  else if (m.method === "Network.responseReceived" && m.params.response.status >= 400 && !m.params.response.url.endsWith("favicon.ico")) problems.add("missing file: " + m.params.response.url);
};
const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
  const id = ++seq;
  waiting.set(id, { ok, no });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

async function openPage() {
  // A window each, so no page is a hidden tab that the browser slows down.
  // Its own context too, which gives each page its own process: in a shared one, a page busy building its scene
  // stalls the others, and Chrome then cancels their font and image requests.
  const { browserContextId } = await send("Target.createBrowserContext");
  const { targetId } = await send("Target.createTarget", { browserContextId, url: "about:blank", newWindow: true });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  const run = async (expression) => {
    const r = await s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await s("Runtime.enable");
  await s("Network.enable");
  await s("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: Number(opt.scale), mobile: false });
  await s("Page.navigate", { url });
  for (let i = 0; !(await run("!!window.renderAt && !!window.FILM").catch(() => false)); i++) {
    if (i > 200) throw new Error("The page never defined window.renderAt and window.FILM.\n" + [...problems].join("\n"));
    await new Promise((r) => setTimeout(r, 50));
  }
  await run("Promise.all([window.ready, document.fonts.ready]).then(() => 1)");
  const shoot = async (t, format) => {
    await run(`Promise.resolve(window.renderAt(${t})).then(() => 1)`);
    const r = await s("Page.captureScreenshot", { format, ...(format === "jpeg" ? { quality: 96 } : {}), optimizeForSpeed: format !== "jpeg" });
    return Buffer.from(r.data, "base64");
  };
  return { run, shoot, s };
}

let code = 0;
try {
  const first = await openPage();
  const film = await first.run("JSON.parse(JSON.stringify(window.FILM))");
  if (mode === "cues") {
    writeFileSync(opt.out || "cues.json", JSON.stringify(film, null, 1));
    console.log(`${film.cues?.length ?? 0} cues, ${film.duration} s`);
  } else if (mode === "still") {
    const out = resolve(opt.out || "stills");
    mkdirSync(out, { recursive: true });
    const cells = [];
    for (const t of opt.at.split(",").map(Number)) {
      const png = await first.shoot(t, "png");
      writeFileSync(join(out, `t${t.toFixed(2)}.png`), png);
      cells.push(`<figure><img src="data:image/png;base64,${png.toString("base64")}"><figcaption>${t.toFixed(2)} s</figcaption></figure>`);
    }
    const cols = H > W ? 6 : 4;
    const cw = Math.floor(1800 / cols);
    await first.s("Emulation.setDeviceMetricsOverride", { width: 1800, height: Math.ceil(cells.length / cols) * (Math.round((cw * H) / W) + 30), deviceScaleFactor: 1, mobile: false });
    await first.run(`document.documentElement.innerHTML=${JSON.stringify(`<style>body{margin:0;background:#8a8a90;display:grid;grid-template-columns:repeat(${cols},1fr);font:14px sans-serif}figure{margin:0;padding:3px}img{width:100%;display:block}</style>` + cells.join(""))};Promise.all([...document.images].map(i=>i.decode())).then(()=>1)`);
    const sheet = await first.s("Page.captureScreenshot", { format: "jpeg", quality: 88 });
    writeFileSync(join(out, "sheet.jpg"), Buffer.from(sheet.data, "base64"));
    console.log(`${cells.length} stills and sheet.jpg in ${out}`);
  } else {
    const ffmpeg = findFfmpeg();
    const a = Math.round(Number(opt.from) * film.fps);
    const b = Math.round((opt.to ? Number(opt.to) : film.duration) * film.fps);
    const n = b - a;
    const workers = Math.min(n, Number(opt.workers) || Math.max(1, Math.min(6, Math.floor(availableParallelism() / 2))));
    const frames = join(profile, "frames");
    mkdirSync(frames);
    const pages = [first];
    while (pages.length < workers) pages.push(await openPage());
    let next = 0;
    const began = Date.now();
    await Promise.all(pages.map(async (p) => {
      for (let i; (i = next++) < n; ) writeFileSync(join(frames, `f${String(i).padStart(5, "0")}.jpg`), await p.shoot((a + i) / film.fps, "jpeg"));
    }));
    const out = resolve(opt.out || "film.mp4");
    mkdirSync(dirname(out), { recursive: true });
    const r = spawnSync(ffmpeg, ["-y", "-v", "error", "-framerate", String(film.fps), "-i", join(frames, "f%05d.jpg"), "-c:v", "libx264", "-crf", opt.crf,
      "-preset", "medium", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709",
      "-color_trc", "bt709", "-movflags", "+faststart", out], { stdio: "inherit" });
    if (r.status !== 0) throw new Error("ffmpeg failed");
    console.log(`${n} frames, ${workers} pages, ${((Date.now() - began) / 1000).toFixed(1)} s -> ${out}`);
  }
  if (problems.size) { console.error("Page problems:\n" + [...problems].join("\n")); code = 1; }
} catch (e) {
  console.error(e.message);
  code = 1;
} finally {
  await send("Browser.close").catch(() => {});
  await new Promise((ok) => { chrome.once("exit", ok); setTimeout(() => { chrome.kill(); ok(); }, 3000).unref(); });
  server.close();
  // Windows holds the profile's files for a moment after Chrome exits.
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 }); } catch {}
  process.exit(code);
}
