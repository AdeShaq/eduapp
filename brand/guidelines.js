// The guidelines book. Every value comes from brand.js. guidelines.html?all shows the whole book in one scroll.
import { B } from "./brand.js"; import { pattern } from "./pattern.js";
const [blue, paper, ink, orange] = B.colours.map((c) => c.hex), M = B.mark, W = "#FFFFFF";
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${typeof v === "number" ? v + "px" : v}`).join(";");
const at = (x, y, w, html, more = {}, cls = "") => `<div class="at ${cls}" style="${css({ left: x, top: y, width: w, ...more })}">${html}</div>`;
const mark = (m, size, a = blue, b = orange, extra = "") => `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${extra}<path d="${M[m].frame}" fill="${a}"/>${M[m].bar ? `<path d="${M[m].bar}" fill="${b}"/>` : ""}</svg>`;
const one = (d, size, c) => `<svg viewBox="0 0 100 100" width="${size}" height="${size}"><path d="${d}" fill="${c}"/></svg>`;
const logo = (h, a, c, b = orange) => `<svg viewBox="0 0 ${B.lockupWidth} 100" height="${h}" width="${(h * B.lockupWidth) / 100}"><path d="${M.onTime.frame}" fill="${a}"/><path d="${M.onTime.bar}" fill="${b}"/><path d="${B.word}" fill="${c}"/></svg>`;
const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const head = (t, p, w = 760) => at(100, 92, w, `<h2>${t}</h2>`) + at(1160, 104, 660, `<p>${p}</p>`);
const shot = (n, pos = "center") => `<img class="fill" src="mockups/${["sign", "hall-screen", "notice-board", "phone", "desk-sign", "stickers", "mug-and-book"][n]}.png" style="object-position:${pos}" alt="">`;

const pages = [
  ["blue", at(760, -70, 1300, mark("moved", 1300, W)) + at(100, 92, 700, logo(104, W, W)) + at(100, 760, 640, `<h2>Brand guidelines</h2><p style="margin-top:22px">First edition, December 2026</p>`)],
  ["", at(100, 92, 860, `<h2 style="font-size:210px">The line that moved.</h2>`) + at(100, 770, 640, `<p>The bar across the A is a class. When the class moves, the bar moves. Attenda tells you before you walk to the wrong room.</p>`)
    + at(1010, 190, 700, mark("moved", 700, blue, orange, "") + `<svg viewBox="0 0 100 100" width="700" height="700" style="position:absolute;inset:0"><path d="${M.onTime.bar}" fill="none" stroke="${ink}" stroke-width=".55" stroke-dasharray="1.8 1.5"/></svg>`)],
  ["blue", shot(0)],
  ["", head("One bar, three kinds of news", "The bar is 74 wide and 22 high on a mark 100 wide. A move is always 23 to the right, never more, and never up or down.")
    + [["onTime", "On time", "The logo and the app icon."], ["moved", "Moved", "Posters, alerts and motion."], ["cancelled", "Cancelled", "No bar. Use it only in the app and in motion."]].map(([m, t, u], i) => at(100 + i * 600, 420, 520, mark(m, 330) + `<p class="k" style="margin-top:38px">${t}</p><p>${u}</p>`)).join("")],
  ["", `<div class="row" style="inset:0;grid-template:1fr 1fr/1fr 1fr">${[[blue, W, W], [paper, blue, ink], [ink, W, W]].map(([g, a, c]) => `<div class="cell" style="background:${g}">${logo(150, a, c)}</div>`).join("")}<div class="cell" style="background:${W}"><svg viewBox="0 0 ${B.lockupWidth} 100" height="150" width="${1.5 * B.lockupWidth}"><path d="${M.oneOnTime}${B.word}" fill="#000"/></svg></div></div>`
    + [["White and orange on Biro blue", 36, 32, W], ["Blue, orange and black on Foolscap", 996, 32, ink], ["White and orange on Blackboard", 36, 572, W], ["One colour, for stamps, vinyl and cheap printing", 996, 572, ink]].map(([t, x, y, c]) => at(x, y, 860, t, { color: c, "font-size": "26px" })).join(""), "bare"],
  ["", head("Give it room", "Keep a clear space as high as the bar on every side. Below 24 px use the mark alone. Below 16 px use nothing.")
    + (() => { const h = 170, w = (h * B.lockupWidth) / 100, c = 37, x = 100 + c, y = 480; return at(x - c, y - c, w + 2 * c, "", { height: h + 2 * c, border: `2px dashed ${ink}66` }) + at(x, y, w, logo(h, blue, ink)) + at(x - c, y + h + c + 26, 800, "Clear space: the height of the bar"); })()
    + [96, 48, 32, 24, 16].map((s, i) => at([1240, 1410, 1530, 1640, 1740][i], 554 + 96 - s, 120, mark("onTime", s) ) + at([1240, 1410, 1530, 1640, 1740][i], 676, 120, `${s} px`, { "font-size": "26px" })).join("")],
  ["", head("Leave it as it is", "Take the files from the logo folder. If a surface fights with the colours, use the one-colour version.")
    + `<div class="row" style="top:370px;height:560px;grid-template:1fr 1fr/repeat(3,1fr);gap:24px 40px">${[
      ["Don't tilt it", `<div style="transform:rotate(-14deg)">${mark("onTime", 140)}</div>`, "#E0E0DC"],
      ["Don't swap the colours", mark("onTime", 140, orange, blue), "#E0E0DC"],
      ["Don't move the bar up", `<svg viewBox="0 0 100 100" width="140" height="140"><path d="${M.onTime.frame}" fill="${blue}"/><path transform="translate(0 -40)" d="${M.onTime.bar}" fill="${orange}"/></svg>`, "#E0E0DC"],
      ["Don't stretch it", `<div style="transform:scaleX(1.5)">${mark("onTime", 140)}</div>`, "#E0E0DC"],
      ["Don't put blue on black", mark("onTime", 140), ink],
      ["Don't add a glow or a shadow", `<div style="filter:drop-shadow(0 14px 12px #0009)">${mark("onTime", 140)}</div>`, "#E0E0DC"],
    ].map(([t, a, g]) => `<div><div class="cell" style="background:${g};height:210px">${a}</div><p style="margin-top:8px;font-size:26px">${t}</p></div>`).join("")}</div>`],
  ["", (() => { let x = 0; return B.colours.map((c) => { const w = 19.2 * c.share, s = at(x, 0, w, "", { height: 1080, background: c.hex }) + (c.share > 5 ? at(x + (x ? 40 : 100), 92, w - (x ? 70 : 130), `<div class="d" style="font-size:${c.share > 20 ? 108 : 56}px">${c.name}</div><p style="margin-top:24px" class="k">${c.share}%</p><p>${c.hex}</p><p style="margin-top:24px;font-size:28px">${c.use}.</p><p style="position:absolute;top:760px;font-size:28px">${c.from}.</p>`, { color: c.on }) : at(x, 92, w, `<div class="d" style="writing-mode:vertical-rl;font-size:62px;margin-left:14px">${c.name}&ensp;${c.share}%&ensp;${c.hex}</div>`, { color: c.on })); x += w; return s; }).join(""); })(), "bare"],
  ["", head("Pairs that can be read", "Text needs 4.5 to 1. Orange fails on blue and on Foolscap, so it is never the colour of words. Words on orange are black.")
    + `<div class="row" style="top:420px;height:500px;grid-template:1fr 1fr/repeat(3,1fr);gap:0">${[[blue, W, "White on blue"], [paper, ink, "Black on Foolscap"], [ink, paper, "Foolscap on black"], [orange, ink, "Black on orange"], [paper, blue, "Blue on Foolscap"], [W, ink, "Black on white"]].map(([g, c, t]) => `<div style="background:${g};color:${c};padding:28px 32px;display:flex;flex-direction:column;justify-content:space-between${g === paper ? `;box-shadow:inset 0 0 0 2px #12121222` : ""}"><div class="d" style="font-size:104px">${ratio(g, c).toFixed(1)}</div><p>${t}</p></div>`).join("")}</div>`],
  ["blue", at(90, 110, 1800, `<div class="d" style="font-size:530px;white-space:nowrap">Now 2pm</div>`) + at(100, 740, 760, `<p class="k">Barlow Condensed Bold</p><p>Headlines, times and course codes. Tracking -1%, line height 96%, sentence case.</p>`) + at(1160, 740, 640, `<div class="d" style="font-size:92px">PHY 211 MTH 203<br>0123456789 :.,?</div>`)],
  ["", at(100, 92, 900, `<p style="font-size:86px;line-height:1.1;letter-spacing:-.01em">Everything that isn't a headline is Barlow, set in plain sentences.</p>`)
    + at(1160, 104, 640, `<p class="k">Barlow Medium</p><p>For reading. 100 to 140% line height, no tracking.</p><p class="k" style="margin-top:36px">Barlow SemiBold</p><p class="k">For labels, buttons and the one word that matters.</p>`)
    + at(100, 700, 1720, `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:40px;border-top:2px solid;padding-top:30px"><div><p class="k">Headline</p><p>4 times the text size</p></div><div><p class="k">Smallest on a poster</p><p>18 pt on A3</p></div><div><p class="k">Smallest in the app</p><p>12 px</p></div><div><p class="k">On a hall screen</p><p>A 20th of the height</p></div></div>`)],
  ["blue", `<svg class="fill" viewBox="0 0 1920 1080">${pattern(1920, 1080, { cell: 150, ink: W, moved: orange, seed: 21, movedAt: [[4, 1]] })}</svg>`, "bare"],
  ["", head("The pattern is a timetable", "Rows are days and columns are hours. Every bar starts on the hour except one, which has slid half an hour. That one is orange.")
    + at(100, 400, 1080, `<svg viewBox="0 0 1080 520" width="1080" height="520" style="overflow:hidden;background:${blue}">${pattern(1080, 520, { cell: 90, ink: W, moved: orange, seed: 21, movedAt: [[4, 1]] })}</svg>`)
    + at(1240, 400, 580, `<svg viewBox="0 0 580 250" width="580" height="250" style="overflow:hidden;background:${paper};box-shadow:inset 0 0 0 2px #12121222">${pattern(580, 250, { cell: 90, ink: "#D6D6D1", moved: orange, seed: 9, movedAt: [[1, 1]] })}</svg><p style="margin-top:36px">Keep words off it, or make the bars nearly the colour of the ground, as on the phone lock screen.</p>`)],
  ["", `<div class="row" style="inset:0;gap:20px;grid-template-columns:1.25fr 1fr 1fr">${[[blue, W, -260, 120, 1500, "moved"], [ink, blue, -640, -260, 1500, "onTime"], [paper, blue, -120, -120, 1300, "moved"]].map(([g, a, x, y, s, m]) => `<div style="position:relative;overflow:hidden;background:${g}">${at(x, y, s, mark(m, s, a))}</div>`).join("")}</div>`, "bare"],
  ["ink", at(100, 92, 1700, `<h2 style="font-size:228px">Say what changed, then where to be.</h2>`) + at(100, 740, 760, `<p>Never blame anyone. A lecturer had a reason and a student may have been in the room. Give the fact, then the next step.</p>`)],
  ["", at(100, 92, 1100, `<h2>What we say</h2>`) + at(1300, 150, 520, `<p style="color:#5A5A56">What a portal would say</p>`)
    + at(100, 250, 1720, B.voice.map(([w, us, them]) => `<div style="display:grid;grid-template-columns:260px 1fr 520px;gap:40px;align-items:center;border-top:2px solid #12121233;height:134px"><p class="k" style="font-size:26px">${w}</p><p class="d" style="font-size:50px;line-height:1.05;text-wrap:balance">${us}</p><p style="color:#5A5A56">${them}</p></div>`).join(""))],
  ["ink", shot(1), "bare"], ["", shot(2), "bare"],
  ["", `<div class="row" style="inset:0;grid-template-columns:1fr 1fr">${[[3, "52% 50%"], [6, "36% 50%"], [4, "48% 50%"], [5, "45% 50%"]].map(([n, p]) => `<div style="position:relative;overflow:hidden">${shot(n, p)}</div>`).join("")}</div>`, "bare four"],
  ["blue", at(100, 92, 900, `<h2 style="font-size:210px">Class moved? You already know.</h2>`) + at(1160, 104, 660, [["Logo files", "The logo folder has SVGs on light, on dark, black and white."], ["Fonts", "Barlow and Barlow Condensed, free to use under the SIL Open Font License."], ["Pictures", "The objects are computer renders, not photographs. No image in this book was made by AI. Names, codes and rooms are examples."], ["Printing", "These are screen colours. Ask the printer for a proof before a long run."]].map(([t, p]) => `<p class="k">${t}</p><p style="margin-bottom:34px">${p}</p>`).join("")) + at(1160, 830, 500, logo(84, W, W))],
];
const root = document.documentElement.style; root.setProperty("--blue", blue); root.setProperty("--paper", paper); root.setProperty("--ink", ink); root.setProperty("--orange", orange);
document.body.innerHTML = pages.map(([g, html, k = ""], i) => {
  const dark = g === "blue" || g === "ink", foot = k.includes("bare") || i === 0 || i === 2 ? "" : `<div class="day" style="--bar:${dark ? W : ink};--num:${dark ? (g === "blue" ? blue : ink) : W}"><i></i><b style="left:${((1720 - 118) * i) / (pages.length - 1)}px">${i + 1}</b></div>`;
  return `<section class="${g}" ${k.includes("four") ? 'style="--four:1"' : ""}>${html}${foot}</section>`;
}).join("");
document.querySelectorAll('[style*="--four"] .row').forEach((r) => (r.style.gridTemplateRows = "1fr 1fr"));
const all = [...document.querySelectorAll("section")];
if (location.search.includes("all")) document.body.classList.add("all");
window.renderAt = (n) => all.forEach((s, i) => s.classList.toggle("on", i === Math.floor(n)));
window.FILM = { duration: pages.length, fps: 30 };
window.ready = Promise.all([document.fonts.load("40px Display"), document.fonts.load("500 40px Text"), document.fonts.load("600 40px Text"), ...[...document.images].map((i) => i.decode())]).then(() => renderAt(0));
