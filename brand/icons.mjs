// Draws the app's icon files from brand.js. NODE_PATH=$(npm root -g) node icons.mjs <path to assets/images>
import { createRequire } from "node:module"; import { B } from "./brand.js";
const { chromium } = createRequire(import.meta.url)("playwright"), out = process.argv[2] || "../assets/images", M = B.mark;
const solid = `<defs><linearGradient id="w" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#E7EBFC"/></linearGradient><linearGradient id="o" x2="0" y2="1"><stop stop-color="#FF7E45"/><stop offset="1" stop-color="#FF5B1F"/></linearGradient><filter id="s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dy="3.5" stdDeviation="3.2" flood-color="#0B1766" flood-opacity=".55"/></filter><filter id="t" x="-30%" y="-60%" width="160%" height="260%"><feDropShadow dy="2.5" stdDeviation="2.2" flood-color="#0B1766" flood-opacity=".5"/></filter></defs>
<g filter="url(#s)"><path d="${M.onTime.frame}" transform="translate(0 5.2)" fill="#A9B4EE"/><path d="${M.onTime.frame}" fill="url(#w)"/></g><g filter="url(#t)"><path d="${M.onTime.bar}" transform="translate(0 4.6)" fill="#B83A0C"/><path d="${M.onTime.bar}" fill="url(#o)"/><path d="${M.onTime.bar}" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width=".8"/></g>`;
const ground = "radial-gradient(120% 90% at 50% 0%, #4A62F2 0%, #2B45E0 55%, #2034BC 100%)";
const at = (size, art, dy = 0) => `<svg style="position:absolute;left:50%;top:50%;width:${size}px;height:${size}px;transform:translate(-50%,calc(-50% + ${dy}px));overflow:visible" viewBox="0 0 100 100">${art}</svg>`;
const flat = `<path fill="#fff" d="${M.oneOnTime}"/>`;
const files = [["icon", 1024, ground, at(520, solid, -14)], ["android-icon-background", 1024, ground, ""], ["android-icon-foreground", 1024, null, at(400, solid, -10)], ["android-icon-monochrome", 1024, null, at(400, flat)], ["notification-icon", 96, null, at(74, flat)], ["splash-icon", 1024, null, at(560, solid, 0)], ["favicon", 48, "#2B45E0", at(34, `<path fill="#fff" d="${M.onTime.frame}"/><path fill="#FF5B1F" d="${M.onTime.bar}"/>`)]];
const b = await chromium.launch(), p = await b.newPage();
for (const [name, size, bg, art] of files) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(`<body style="margin:0;width:${size}px;height:${size}px;position:relative;overflow:hidden;background:${bg || "transparent"}">${art}`);
  await p.screenshot({ path: `${out}/${name}.png`, omitBackground: !bg });
}
await b.close();
