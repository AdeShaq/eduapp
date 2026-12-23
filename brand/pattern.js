// A timetable made only of the bar from the mark. Rows are days, columns are hours, so every class starts on the hour.
// In a row named in movedAt, the class at that position has slid half an hour into the free time beside it.
export function pattern(w, h, { cell = 60, ink, moved, seed = 5, movedAt = [[2, 1]] }) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rnd();
  const gap = cell / 5, barH = cell * 0.62, r = barH * 0.4, step = barH + gap * 1.4; let out = "";
  for (let row = 0, y = gap; y < h; row++, y += step) {
    let x = gap / 2 - cell * Math.floor(rnd() * 3), i = 0; const hit = movedAt.find((m) => m[0] === row);
    while (x < w) {
      const on = hit && i === hit[1], n = on ? 3 : 1 + Math.floor(rnd() * 3);
      out += `<rect x="${x + (on ? cell / 2 : 0)}" y="${y}" width="${n * cell - gap}" height="${barH}" rx="${r}" fill="${on ? moved : ink}"/>`;
      x += cell * (n + (on ? 1 : rnd() < 0.4 ? 1 + Math.floor(rnd() * 2) : 0)); i++;
    }
  }
  return out;
}
