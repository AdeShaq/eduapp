// Writes the logo files into logo/. node export.mjs
import { writeFileSync } from "node:fs";
import { B } from "./brand.js";
const [blue, , ink, orange] = B.colours.map((c) => c.hex), M = B.mark, W = "#FFFFFF";
const file = (name, width, body) => writeFileSync(`logo/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-22 -22 ${width + 44} 144">${body}</svg>\n`);
const p = (d, c) => `<path fill="${c}" d="${d}"/>`;
const two = (m, a) => p(m.frame, a) + p(m.bar, orange);
for (const [way, a, name] of [["on-light", blue, ink], ["on-dark", W, W]]) {
  file(`logo-${way}`, B.lockupWidth, two(M.onTime, a) + p(B.word, name));
  file(`mark-${way}`, 100, two(M.onTime, a));
  file(`mark-moved-${way}`, 110, two(M.moved, a));
}
for (const [way, c] of [["black", "#000000"], ["white", W]]) {
  file(`logo-${way}`, B.lockupWidth, p(M.oneOnTime, c) + p(B.word, c));
  file(`mark-${way}`, 100, p(M.oneOnTime, c));
  file(`mark-moved-${way}`, 110, p(M.oneMoved, c));
}
