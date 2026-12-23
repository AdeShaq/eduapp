#!/usr/bin/env node
// Puts pictures into one PDF, a page each, in name order. Needs ffmpeg to make the JPEGs.
//   node pdf.mjs stills/t*.png --out guidelines.pdf
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";
import { dirname, basename, join } from "node:path";
const args = process.argv.slice(2), at = args.indexOf("--out"), out = at < 0 ? "pages.pdf" : args.splice(at, 2)[1];
const files = args.flatMap((a) => (a.includes("*") ? readdirSync(dirname(a)).filter((f) => new RegExp("^" + basename(a).replace(/[.]/g, "\\.").replace(/\*/g, ".*") + "$").test(f)).map((f) => join(dirname(a), f)) : a)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
if (!files.length) throw new Error("No pictures given");
const parts = [], start = []; let size = 0;
const put = (b) => { b = Buffer.from(b); parts.push(b); size += b.length; }, obj = (n, body) => { start[n] = size; put(`${n} 0 obj\n`); body(); put("\nendobj\n"); };
put("%PDF-1.4\n%\xE2\xE3\n");
obj(1, () => put("<</Type/Catalog/Pages 2 0 R>>"));
obj(2, () => put(`<</Type/Pages/Count ${files.length}/Kids[${files.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}]>>`));
files.forEach((f, i) => {
  const jpg = execFileSync("ffmpeg", ["-v", "error", "-i", f, "-frames:v", "1", "-q:v", "2", "-pix_fmt", "yuvj444p", "-f", "mjpeg", "-"], { maxBuffer: 1 << 28 }); let p = 2; while (!(jpg[p + 1] >= 0xc0 && jpg[p + 1] <= 0xc2)) p += 2 + jpg.readUInt16BE(p + 2);
  const h = jpg.readUInt16BE(p + 5), w = jpg.readUInt16BE(p + 7), W = 960, H = Math.round((960 * h) / w), n = 3 + i * 3, draw = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`;
  obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${W} ${H}]/Contents ${n + 1} 0 R/Resources<</XObject<</I ${n + 2} 0 R>>>>>>`));
  obj(n + 1, () => put(`<</Length ${draw.length}>>stream\n${draw}\nendstream`));
  obj(n + 2, () => { put(`<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`); put(jpg); put("\nendstream"); });
});
const xref = size; put(`xref\n0 ${start.length}\n0000000000 65535 f \n${start.slice(1).map((s) => String(s).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${start.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
writeFileSync(out, Buffer.concat(parts)); console.log(`${files.length} pages -> ${out}`);
