// Brand objects under one light. Units are centimetres. Every picture for a brand uses the same light and the same kind of backdrop, so they look like one shoot.
import { Group, Scene, PerspectiveCamera, WebGLRenderer, PMREMGenerator, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, DirectionalLight, BoxGeometry, PlaneGeometry, CylinderGeometry, LatheGeometry, ExtrudeGeometry, ShapeGeometry, Shape, Path, Vector2, Vector3, Color, CanvasTexture, SRGBColorSpace, NoColorSpace, NeutralToneMapping, PCFSoftShadowMap, DoubleSide, BackSide } from "./assets/three.min.js";

const noise = (() => { let c; return () => { if (c) return c; const n = 512, e = document.createElement("canvas"); e.width = e.height = n; const g = e.getContext("2d"), d = g.createImageData(n, n); let s = 7; for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; const v = 118 + (s % 20); d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0); c = new CanvasTexture(e); c.wrapS = c.wrapT = 1000; c.colorSpace = NoColorSpace; return c; }; })();
// Materials by what the thing is made of.
export function stuff(kind, colour = "#FFFFFF", map = null) {
  const o = { paper: { roughness: 0.82, bumpScale: 0.5 }, coated: { roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 }, metal: { roughness: 0.3, metalness: 1 }, glaze: { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }, lacquer: { roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 } }[kind];
  if (!o) throw new Error("No material called " + kind);
  const m = new MeshPhysicalMaterial({ color: colour, map, ...o });
  if (o.bumpScale) { m.bumpMap = noise(); }
  return m;
}
// Artwork drawn on a canvas. draw(ctx, w, h) works in pixels.
export function art(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 16; return t; }
export function drawMark(g, path, x, y, size, colour) { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.fillStyle = colour; g.fill(new Path2D(path)); g.restore(); }

const add = (geo, mat, parent) => { const m = new Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
function rounded(w, h, r) { const s = new Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; }
function face(w, h, r) { const g = new ShapeGeometry(rounded(w, h, r), 48), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; }
// A flat thing lying in its own XY plane, artwork on +z: card, letter, phone screen, coaster, poster.
export function sheet(w, h, map, { r = 0.15, thick = 0.05, edge = "#FFFFFF", kind = "paper", back = null } = {}) {
  const g = new Group(), b = Math.min(thick * 0.2, 0.05), m = add(new ExtrudeGeometry(rounded(w - b * 2, h - b * 2, Math.max(0.01, r - b)), { depth: thick - b * 2, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 48 }), stuff(kind, edge), g); m.position.z = -thick + b;
  add(face(w - b, h - b, r), stuff(kind, "#FFFFFF", map), g).position.z = 0.004; if (back) { const k = add(face(w - b, h - b, r), stuff(kind, "#FFFFFF", back), g); k.rotation.y = Math.PI; k.position.z = -thick - 0.004; } return g;
}
// Folding carton standing on y = 0. front, side and top are artwork.
export function carton(w, h, d, { front, side, top }, kind = "coated") { const g = new Group(), m = (t) => stuff(kind, "#FFFFFF", t); const b = add(new BoxGeometry(w, h, d), [m(side), m(side), m(top), m(top), m(front), m(front)], g); b.position.y = h / 2; return g; }
// Tin with a lid. wrap runs once round; lid is the disc on top.
export function tin(r, h, wrap, { lid = null, lidColour = "#D9D5CC", kind = "lacquer", metalLid = false } = {}) {
  const g = new Group(), m = metalLid ? stuff("metal", lidColour) : stuff(kind, lidColour); add(new CylinderGeometry(r, r, h - 0.2, 128, 1, true), stuff(kind, "#FFFFFF", wrap), g).position.y = h / 2 + 0.1;
  const e = 0.12, R = r + 0.07, H = h * 0.2; const pts = [[R, 0], [R, H - e], [R - e * 0.3, H - e * 0.3], [R - e, H], [R - 0.35, H], [R - 0.45, H - 0.07], [0, H - 0.07]].map((p) => new Vector2(...p)); add(new LatheGeometry(pts, 128), m, g).position.y = h - H * 0.75; m.side = DoubleSide;
  add(new LatheGeometry([[0, 0], [r - 0.1, 0], [r + 0.05, 0.05], [r + 0.05, 0.18], [r, 0.24]].map((p) => new Vector2(...p)), 128), m, g);
  if (lid) { const d = add(face(2 * (R - 0.46), 2 * (R - 0.46), R - 0.465), stuff(kind, "#FFFFFF", lid), g); d.rotation.x = -Math.PI / 2; d.position.y = h + H * 0.25 - 0.06; } return g;
}
// Mug with a handle and something in it.
export function mug(r, h, wrap, { colour = "#FFFFFF", drink = "#8A3A12" } = {}) {
  const g = new Group(), m = stuff("glaze", colour); m.side = DoubleSide; const w = 0.28; add(new CylinderGeometry(r, r * 0.97, h - 0.5, 128, 1, true), stuff("glaze", "#FFFFFF", wrap), g).position.y = h / 2;
  add(new LatheGeometry([[0, 0.02], [r * 0.8, 0], [r * 0.94, 0.08], [r * 0.97, 0.27]].map((p) => new Vector2(...p)), 128), m, g);
  add(new LatheGeometry([[r, h - 0.27], [r, h - 0.1], [r - 0.05, h - 0.02], [r - w / 2, h], [r - w + 0.04, h - 0.03], [r - w, h - 0.14], [r - w, 0.6], [0, 0.5]].map((p) => new Vector2(...p)), 128), m, g);
  const tea = add(new CylinderGeometry(r - w, r - w, 0.02, 96), stuff("glaze", drink), g); tea.position.y = h * 0.86; const s = new Shape(); s.absellipse(0, 0, 0.62, 0.36, 0, Math.PI * 2);
  const pts = []; for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 40; pts.push(new Vector3(r * 0.94 + Math.cos(a) * r * 0.62, h * 0.5 + Math.sin(a) * h * 0.3, 0)); }
  const curve = { getPointAt: (t) => pts[Math.round(t * 40)].clone() }; for (let i = 0; i < 40; i++) { const a = curve.getPointAt(i / 40), b = curve.getPointAt((i + 1) / 40), c = add(new CylinderGeometry(0.36, 0.36, a.distanceTo(b) * 1.25, 28, 1, true).scale(0.72, 1, 1), m, g); c.position.copy(a).add(b).multiplyScalar(0.5); c.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2; } return g;
}
// The mark as a solid object: shop sign, stand, paperweight. shapes come from markShapes().
export function solid(shapes, size, depth, material) { const g = new Group(), k = size / 100; for (const s of shapes) { const m = add(new ExtrudeGeometry(s, { depth: depth / k, bevelSize: 0.7, bevelThickness: 0.7, bevelSegments: 4, curveSegments: 64 }), material, g); m.position.set(-50, 50, 0); } g.scale.setScalar(k); const o = new Group(); o.add(g); return o; }
// Turns filled SVG path data into shapes by walking its outline, so any mark without strokes works. A piece inside another becomes a hole.
export function markShapes(d) {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path"), inside = (q, a) => { let c = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) if (a[i].y > q.y !== a[j].y > q.y && q.x < ((a[j].x - a[i].x) * (q.y - a[i].y)) / (a[j].y - a[i].y) + a[i].x) c = !c; return c; };
  if (/m(?![^M]*$)/.test(d.replace(/^\s*m/i, ""))) throw new Error("Write the mark with capital M for each piece");
  const loops = d.split(/(?=M)/).filter((s) => s.trim()).map((s) => { p.setAttribute("d", s); const n = 360, L = p.getTotalLength(); return Array.from({ length: n }, (_, i) => { const q = p.getPointAtLength((L * i) / n); return new Vector2(q.x, -q.y); }); });
  const depth = loops.map((a, i) => loops.filter((b, j) => j !== i && inside(a[0], b)).length), out = []; loops.forEach((a, i) => { if (depth[i] % 2 === 0) { const s = new Shape(a); loops.forEach((b, j) => { if (depth[j] === depth[i] + 1 && inside(b[0], a)) s.holes.push(new Path(b)); }); out.push(s); } }); return out;
}
// One picture. ground: colour of the paper sweep, wall: how far back it turns up. window: throws the shadow of a window across the scene.
let R, env;
export function shoot(canvas, { ground = "#CFE0EA", eye = [0, 14, 40], look = [0, 5, 0], lens = 24, wall = -16, sun = [-14, 22, 16], power = 3.1, fill = 0.62, window: pane = true, curve = 7 }, build) {
  if (!R) { R = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.toneMapping = NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = PCFSoftShadowMap; R.setPixelRatio(1);
    const s = new Scene(); s.background = new Color(0.36, 0.36, 0.37); const panel = (x, y, z, w, h, v) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(v, v, v), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }; panel(-9, 6, 4, 6, 9, 5); panel(9, 4, 2, 2.2, 9, 3.4); panel(0, 11, 0, 9, 5, 2.6); panel(0, 1, 13, 12, 2, 0.9); panel(3, -9, 3, 14, 14, 0.25); env = new PMREMGenerator(R).fromScene(s, 0.03).texture; }
  const w = canvas.width, h = canvas.height, big = 2; R.setSize(w * big, h * big, false); const scene = new Scene(); scene.environment = env; scene.environmentIntensity = fill; scene.background = new Color(ground);
  const profile = [[90, 0], [wall + curve, 0]]; for (let i = 1; i <= 24; i++) { const a = (Math.PI / 2) * (i / 24); profile.push([wall + curve - Math.sin(a) * curve, curve - Math.cos(a) * curve]); } profile.push([wall, 90]);
  const sweep = new PlaneGeometry(260, 1, 1, profile.length - 1), pos = sweep.attributes.position; for (let i = 0; i < pos.count; i++) { const [z, y] = profile[Math.floor(i / 2)]; pos.setY(i, y); pos.setZ(i, z); } sweep.computeVertexNormals(); const floor = new Mesh(sweep, stuff("paper", ground)); floor.material.side = DoubleSide; floor.material.bumpMap = null; floor.receiveShadow = true; scene.add(floor);
  const key = new DirectionalLight("#FFF3E2", power); key.position.set(...sun).multiplyScalar(3); key.target.position.set(...look); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.06; Object.assign(key.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 220 }); scene.add(key, key.target);
  if (pane) { const bar = new Group(), m = new MeshBasicMaterial({ colorWrite: false, depthWrite: false }); const put = (x, y, a, b) => { const k = new Mesh(new BoxGeometry(a, b, 0.4), m); k.castShadow = true; k.position.set(x, y, 0); bar.add(k); }; for (const x of [-26, -9, 8]) put(x, 0, 1.3, 90); for (const y of [-20, 2, 24]) put(-9, y, 60, 1.3); put(-52, 0, 50, 120); put(36, 0, 54, 120); bar.position.copy(new Vector3(...sun).multiplyScalar(1.6)); bar.lookAt(...look); scene.add(bar); }
  const camera = new PerspectiveCamera(lens, w / h, 0.5, 400); camera.position.set(...eye); camera.lookAt(...look); build(scene); R.render(scene, camera); canvas.getContext("2d").imageSmoothingQuality = "high"; canvas.getContext("2d").drawImage(R.domElement, 0, 0, w, h);
}
