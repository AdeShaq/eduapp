// Writes the logo files. node export.mjs
import { writeFileSync } from "node:fs";
import { B } from "./brand.js";
const [blue, paper, ink, orange] = B.colours.map((c) => c.hex);
const svg = (m, a, b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-14 -14 ${m === "moved" ? 139 : 128} 128"><path fill="${a}" d="${B.mark[m].frame}"/>${B.mark[m].bar ? `<path fill="${b}" d="${B.mark[m].bar}"/>` : ""}</svg>\n`;
for (const m of ["onTime", "moved", "small"]) {
  const n = { onTime: "mark", moved: "mark-moved", small: "mark-small" }[m];
  writeFileSync(`logo/${n}-on-light.svg`, svg(m, blue, orange));
  writeFileSync(`logo/${n}-on-dark.svg`, svg(m, "#FFFFFF", orange));
  writeFileSync(`logo/${n}-black.svg`, svg(m, "#000000", "#000000"));
  writeFileSync(`logo/${n}-white.svg`, svg(m, "#FFFFFF", "#FFFFFF"));
}
