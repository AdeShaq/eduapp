// Rendered objects, all under the same light. Pictures of objects, not photographs.
import { B } from "./brand.js";
import { shoot, art, sheet, solid, markShapes, stuff } from "./mockup.js";
const [blue, paper, ink, orange] = B.colours.map((c) => c.hex);
const put = (g, d, x, y, size, c) => { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.fillStyle = c; g.fill(new Path2D(d)); g.restore(); };
const say = (g, t, x, y, size, c, f = "Display") => { g.font = `${size}px ${f}`; g.fillStyle = c; g.textBaseline = "alphabetic"; t.split("\n").forEach((l, i) => g.fillText(l, x, y + i * size * 0.96)); };
const M = B.mark.moved;
export const poster = art(1680, 2376, (g, w, h) => {
  g.fillStyle = blue; g.fillRect(0, 0, w, h);
  put(g, M.frame, -330, 900, 1700, "#FFFFFF"); put(g, M.bar, -330, 900, 1700, orange);
  say(g, "Class moved?\nYou already know.", 110, 300, 212, "#FFFFFF");
});
export const scenes = [
  (c) => shoot(c, { ground: blue, window: false, eye: [-11, 16, 54], look: [1.4, 10.2, 0], lens: 25, wall: -3, curve: 0.2, sun: [-16, 24, 17], power: 3.4, fill: 0.7 }, (s) => {
    const f = solid(markShapes(M.frame), 16, 2.2, stuff("lacquer", "#F7F7F5")); f.position.set(0, 10.5, -2.9); s.add(f);
    const b = solid(markShapes(M.bar), 16, 3.6, stuff("lacquer", orange)); b.position.set(0, 10.5, -2.9); s.add(b);
  }),
  (c) => shoot(c, { ground: "#CFCCC4", eye: [-17, 13, 68], look: [0, 17, 0], lens: 28, wall: -1.2, curve: 0.2, power: 3.4 }, (s) => {
    const p = sheet(21, 29.7, poster, { r: 0.02, thick: 0.05 }); p.position.set(0, 17, -1.1); s.add(p);
  }),
];
