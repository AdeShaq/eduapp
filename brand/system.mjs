// Renders system.html to preview/system.png. Needs Playwright. NODE_PATH=$(npm root -g) node system.mjs
import { createRequire } from "node:module"; import { createServer } from "node:http"; import { readFileSync } from "node:fs"; import { extname } from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const types = { ".js": "text/javascript", ".html": "text/html", ".png": "image/png", ".ttf": "font/ttf" };
const s = createServer((q, r) => { try { const f = "." + q.url.split("?")[0]; r.writeHead(200, { "content-type": types[extname(f)] || "text/plain" }).end(readFileSync(f)); } catch { r.writeHead(404).end(); } }).listen(0);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 900 }, deviceScaleFactor: 1.5 });
await p.goto(`http://127.0.0.1:${s.address().port}/system.html`); await p.waitForFunction(() => window.done); await p.evaluate(() => window.done);
await p.screenshot({ path: "preview/system.png", fullPage: true }); await b.close(); s.close();
