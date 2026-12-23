// Rendered objects, all under the same light. Computer renders, not photographs. Every name, code and room is an example.
import { Group, Mesh, BoxGeometry, CylinderGeometry, SphereGeometry } from "./assets/three.min.js";
import { B } from "./brand.js"; import { joinQR } from "./qr.js"; import { pattern } from "./pattern.js";
import { shoot, art, sheet, solid, mug, markShapes, stuff } from "./mockup.js";
const [blue, paper, ink, orange] = B.colours.map((c) => c.hex), M = B.mark, W = "#FFFFFF";
const put = (g, d, x, y, size, c) => { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.fillStyle = c; g.fill(new Path2D(d)); g.restore(); };
export const mark = (g, m, x, y, size, a = W, b = orange) => { put(g, M[m].frame, x, y, size, a); if (M[m].bar) put(g, M[m].bar, x, y, size, b); };
const say = (g, t, x, y, size, c, { f = "Display", align = "left", lead = 0.96 } = {}) => { g.font = `${size}px ${f}`; g.fillStyle = c; g.textAlign = align; g.textBaseline = "alphabetic"; t.split("\n").forEach((l, i) => g.fillText(l, x, y + i * size * lead)); };
const lockup = (g, x, y, size, a, c) => { mark(g, "onTime", x, y, size, a); say(g, B.name, x + size * 1.22, y + size * 0.99, size * 1.36, c); };
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
const qr = (g, x, y, size, c = ink) => { const n = joinQR.length, k = size / n; g.fillStyle = c; joinQR.forEach((r, j) => [...r].forEach((v, i) => { if (v === "1") g.fillRect(Math.floor(x + i * k), Math.floor(y + j * k), Math.ceil(k), Math.ceil(k)); })); };
const box = (w, h, d, m) => { const b = new Mesh(new BoxGeometry(w, h, d), m); b.castShadow = b.receiveShadow = true; return b; };
const rects = (g, svg) => { for (const m of svg.matchAll(/x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)" fill="(#\w+)"/g)) { g.fillStyle = m[6]; g.beginPath(); g.roundRect(+m[1], +m[2], +m[3], +m[4], +m[5]); g.fill(); } };
const lay = (o, x, y, z, turn = 0) => { o.rotation.set(-Math.PI / 2, 0, turn); o.position.set(x, y, z); return o; };

export const slide = art(2560, 1440, (g, w, h) => {
  fill(g, w, h, blue); lockup(g, 130, 110, 104, W, W);
  say(g, "PHY 211", 122, 560, 300, W); say(g, "Join with this code", 134, 700, 92, W, { f: "Text" });
  [..."H4KX9P"].forEach((c, i) => { g.fillStyle = W; g.beginPath(); g.roundRect(130 + i * 216, 850, 192, 270, 34); g.fill(); say(g, c, 226 + i * 216, 1062, 226, ink, { align: "center" }); });
  say(g, "Open Attenda, then scan or type the code.", 134, 1290, 72, W, { f: "Text" });
  g.fillStyle = W; g.beginPath(); g.roundRect(1580, 300, 840, 840, 60); g.fill(); qr(g, 1660, 380, 680);
});
export const poster = art(1680, 2376, (g, w, h) => {
  fill(g, w, h, blue); mark(g, "moved", -110, 1010, 1560);
  lockup(g, 110, 110, 96, W, W); say(g, "Class moved?\nYou already know.", 110, 500, 212, W);
});
const notice = art(1240, 1754, (g, w, h) => { fill(g, w, h, "#F6F5F0"); say(g, "Notice", 110, 230, 150, ink); g.fillStyle = "#121212"; for (let i = 0; i < 13; i++) g.fillRect(114, 340 + i * 74, i % 5 === 4 ? 560 : 1000 - ((i * 37) % 90), 12); });
const grid = art(1754, 1240, (g, w, h) => { fill(g, w, h, "#FBFAF6"); say(g, "Lecture timetable", 90, 150, 104, ink); g.strokeStyle = "#121212"; g.lineWidth = 5; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(90, 220 + i * 150); g.lineTo(1660, 220 + i * 150); g.stroke(); } for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(90 + i * 224.3, 220); g.lineTo(90 + i * 224.3, 1120); g.stroke(); } g.fillStyle = "#12121266"; for (let i = 0; i < 40; i++) if ((i * 7) % 5 < 2) g.fillRect(112 + (i % 7) * 224.3, 280 + Math.floor(i / 7) * 150, 150, 30); });
const lock = art(1170, 2532, (g, w, h) => {
  fill(g, w, h, blue); const s = pattern(w, h, { cell: 150, ink: "#3A54EA", moved: "#3A54EA", seed: 9, movedAt: [] }); rects(g, s);
  say(g, "Tuesday 19 January", w / 2, 390, 60, W, { f: "Text", align: "center" }); say(g, "12:40", w / 2, 690, 330, W, { align: "center" });
  g.fillStyle = "#FBFBF9"; g.beginPath(); g.roundRect(54, 1110, w - 108, 366, 64); g.fill(); g.fillStyle = blue; g.beginPath(); g.roundRect(100, 1160, 150, 150, 36); g.fill(); mark(g, "onTime", 137, 1196, 76);
  say(g, "PHY 211 moved", 290, 1228, 78, ink); say(g, "Attenda, now", 290, 1294, 44, "#5A5A56", { f: "Text" }); say(g, "Now 2pm in Physics Lab 3.", 104, 1408, 58, ink, { f: "Text" });
});
const desk = art(1900, 900, (g, w, h) => { fill(g, w, h, paper); say(g, "Dr Amina Bello", 110, 330, 250, ink); say(g, "Physics", 118, 460, 92, "#3A3A37", { f: "Text" }); lockup(g, 116, h - 210, 100, blue, ink); g.fillStyle = W; g.fillRect(1390, 390, 420, 420); qr(g, 1424, 424, 352); });
const round = (bg, m, a, b) => art(1000, 1000, (g, w, h) => { fill(g, w, h, bg); mark(g, m, w * 0.24 - (m === "moved" ? 24 : 0), h * 0.23, w * 0.52, a, b); });
const strip = (t, bg, c) => art(1800, 560, (g, w, h) => { fill(g, w, h, bg); say(g, t, w / 2, h * 0.67, 300, c, { align: "center" }); });
const book = art(1480, 2100, (g, w, h) => { fill(g, w, h, blue); rects(g, pattern(w, h, { cell: 185, ink: W, moved: orange, seed: 21, movedAt: [[6, 1]] })); g.fillStyle = blue; g.fillRect(0, h - 470, w, 470); lockup(g, 110, h - 300, 150, W, W); });

export const scenes = [
  // 0 The mark as a sign
  (c) => shoot(c, { ground: blue, window: false, eye: [-13, 17, 56], look: [1, 10.4, 0], lens: 22, wall: -3, curve: 0.2, sun: [-16, 24, 17], power: 3.4, fill: 0.7 }, (s) => {
    const f = solid(markShapes(M.moved.frame), 16, 2, stuff("lacquer", "#F7F7F5")); f.position.set(0, 10.5, -2.9); s.add(f);
    const b = solid(markShapes(M.moved.bar), 16, 1.5, stuff("lacquer", orange)); b.position.set(0, 10.5, -0.75); s.add(b);
  }),
  // 1 Lecture hall screen
  (c) => shoot(c, { ground: "#6B6862", window: false, eye: [-12, 22, 96], look: [0, 18.5, 0], lens: 32, wall: -6, curve: 0.2, sun: [-10, 40, 30], power: 1.7, fill: 0.5 }, (s) => {
    const p = sheet(64, 36, slide, { r: 0.05, thick: 0.4, edge: "#E9E9E6" }); p.position.set(0, 26, -5); p.children[1].material.emissive.set("#FFFFFF"); p.children[1].material.emissiveMap = slide; p.children[1].material.emissiveIntensity = 0.75; s.add(p);
    const wood = stuff("coated", "#7A4B2A"), dark = stuff("coated", "#23221F");
    for (let r = 0; r < 3; r++) { const z = 12 + r * 15, y = r * 0.6; const top = box(120, 0.8, 4.6, wood); top.position.set(0, 5.2 + y, z); s.add(top); const back = box(120, 4.4, 0.5, dark); back.position.set(0, 2.6 + y, z + 2); s.add(back); }
  }),
  // 2 Notice board
  (c) => shoot(c, { ground: "#D3CEC3", window: false, eye: [-20, 23, 104], look: [0, 21.6, 0], lens: 30, wall: -1.6, curve: 0.2, power: 3.3 }, (s) => {
    const cork = sheet(80, 44, art(1600, 880, (g, w, h) => { fill(g, w, h, "#B98A58"); let k = 3; for (let i = 0; i < 26000; i++) { k = (k * 16807) % 2147483647; const x = k % w; k = (k * 16807) % 2147483647; g.fillStyle = ["#A87846", "#C99B69", "#976A3C"][k % 3]; g.fillRect(x, (k >> 8) % h, 2 + (k % 3), 2); } }), { r: 0.1, thick: 0.6, edge: "#5B3D22" }); cork.position.set(0, 22, -0.9); s.add(cork);
    const frame = stuff("coated", "#5B3D22"); for (const [x, y, w, h] of [[0, 44.6, 83, 1.6], [0, -0.6 + 0.6, 83, 1.6], [-40.8, 22, 1.6, 46], [40.8, 22, 1.6, 46]]) { const b = box(w, h, 1.6, frame); b.position.set(x, y, -0.6); s.add(b); }
    const pin = (x, y, col) => { const p = new Mesh(new SphereGeometry(0.55, 24, 16), stuff("lacquer", col)); p.castShadow = true; p.position.set(x, y, -0.1); s.add(p); };
    const hang = (a, w, h, x, y, t, col) => { const p = sheet(w, h, a, { r: 0.02, thick: 0.05 }); p.position.set(x, y, -0.7); p.rotation.z = t; s.add(p); pin(x, y + h / 2 - 1.1, col); };
    hang(grid, 25, 17.7, -25, 30, 0.02, "#E9E9E6"); hang(notice, 14, 19.8, -30, 12.2, -0.03, "#121212"); hang(notice, 12, 17, -13.6, 11, 0.025, "#E9E9E6"); hang(poster, 27, 38.2, 9.6, 22, -0.006, W); hang(notice, 12.6, 17.8, 31.4, 30.6, 0.03, "#121212");
  }),
  // 3 Phone
  (c) => shoot(c, { ground: paper, window: false, sun: [-18, 20, -6], eye: [-2, 26, 15], look: [0, 0, 0.3], lens: 35, wall: -60, power: 3.2 }, (s) => { const p = sheet(7.4, 15.7, lock, { r: 1.05, thick: 0.8, edge: "#1A1A1B", kind: "coated" }); lay(p, 0, 0.82, 0, 0.2); p.children[1].scale.set(0.955, 0.98, 1); s.add(p); }),
  // 4 Desk sign
  (c) => shoot(c, { ground: "#9A6A42", window: false, eye: [-9, 9, 40], look: [0, 4.2, 0], lens: 25, wall: -70, power: 3.3 }, (s) => { const p = sheet(20, 9.47, desk, { r: 0.1, thick: 0.12, edge: paper }); p.rotation.x = -0.26; p.position.set(0, 4.7, 0); s.add(p); const k = sheet(20, 9.47, null, { r: 0.1, thick: 0.12, edge: paper }); k.rotation.x = 0.26; k.position.set(0, 4.7, -2.5); s.add(k); const pen = new Mesh(new CylinderGeometry(0.36, 0.36, 13, 32), stuff("lacquer", blue)); pen.castShadow = true; pen.rotation.set(0, 0.24, Math.PI / 2); pen.position.set(4.4, 0.36, 7); s.add(pen); }),
  // 5 Stickers
  (c) => shoot(c, { ground: paper, window: false, eye: [-3, 30, 17], look: [0, 0, 0.4], lens: 30, wall: -80, power: 3 }, (s) => {
    const st = (a, w, h, r, x, z, t) => { s.add(lay(sheet(w + 0.55, h + 0.55, null, { r: r + 0.27, thick: 0.05, edge: W, kind: "coated" }), x, 0.06, z, t)); s.add(lay(sheet(w, h, a, { r, thick: 0.02, edge: W, kind: "coated" }), x, 0.085, z, t)); };
    st(round(blue, "onTime", W, orange), 6.4, 6.4, 3.19, -5.6, -2.6, 0.12); st(round(ink, "moved", W, orange), 6.4, 6.4, 1.3, 2.2, -3.4, -0.1); st(round(paper, "onTime", blue, orange), 4.6, 4.6, 2.29, 8.4, -0.6, 0.2);
    st(strip("Moved to 2pm", orange, ink), 9.6, 2.98, 1.48, -4, 4, -0.08); st(strip("I knew first", blue, W), 8.4, 2.6, 0.5, 6.4, 4.3, 0.1);
  }),
  // 6 Mug and exercise book
  (c) => shoot(c, { ground: blue, eye: [4, 23, 47], look: [0.6, 2.4, 1.4], lens: 26, wall: -40, power: 3.6 }, (s) => {
    const m = mug(4, 9, art(2048, 900, (g, w, h) => { fill(g, w, h, W); mark(g, "moved", w * 0.5 - h * 0.36, h * 0.14, h * 0.66, blue); }), { colour: W, drink: "#5A2C12" }); m.rotation.y = 3.25; m.position.set(-6.4, 0, 0); s.add(m);
    const k = new Group(); k.add(sheet(14.8, 21, book, { r: 0.35, thick: 0.9, edge: W })); lay(k, 6.6, 0.92, 1.4, -0.24); s.add(k);
  }),
];
