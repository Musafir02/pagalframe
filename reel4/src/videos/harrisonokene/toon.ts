// Our own flat 2D cartoon cast for the Harrison Okene short (reel4, 2013: Harrison the cook, commercial
// rescue divers, coordinator Colby) + 2D effects, drawn on a canvas. Adapted from the Wow! Signal engine.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#241726";
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid" | "toddler";
/** hat kinds: widebrim (1628, cap=colour, plume=feather), sailorcap (soft flop cap, cap=colour), flatcap,
 *  kerchief (woman's headscarf, cap=colour), coif (white cap), bun (hair + bun), hair, cap (modern, cap=colour),
 *  beanie, straw (1961 boater), fedora (1961), bonnet/tophat/shako (legacy template kinds, unused by the Vasa cast) */
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build;
  /** 1628 details: wide white falling collar, neckerchief triangle, apron over a dress, shoulder shawl,
   *  beard colour, feather plume colour, gold braid rows (trim), diagonal sash, breeches + stockings, loose shirt */
  collar?: string; neckerchief?: string; apron?: string; shawl?: string; beard?: string; plume?: string;
  trim?: string; sashDiag?: boolean; breeches?: boolean; stockings?: string; loose?: boolean;
  /** modern visitor: backpack colour (drawn at the torso edge) */
  backpack?: string;
  /** spectacles (round wire), bow, waistcoat + tie, frock tails (legacy engine kinds, kept for compat) */
  spectacles?: boolean; bow?: string; vest?: string; tie?: string; frock?: boolean;
  /** 1977 details: rectangular glasses frames, shirt colour under a sweater/cardigan V, pocket protector */
  glasses?: boolean; shirt?: string; pocket?: boolean;
  /** Okene details: commercial diving helmet colour (+ umbilical hose colour), comms headset, glove colour,
   *  bare arms (vest top), shorts over bare legs, sleeveless vest neckline */
  helmet?: string; hose?: string; headset?: boolean; gloves?: string;
  bareArms?: boolean; shorts?: boolean; vestTop?: boolean;
};
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];
const LINEN = "#f3ead6", COLLAR = "#fbf7ec";

/** JERRY EHMAN, ~40s in 1977: short side-parted brown hair greying at the temples, rectangular glasses,
 *  pale shirt + rust tie + pocket protector, brown slacks. The hero outfit (shots 3-4 scanning/circling). */
export const JERRY: Outfit = {
  jacket: "#e9e1cc", pants: "#5a4632", boots: "#2e2118", skin: SKINS[1],
  hat: "hair", hair: "#5a4632", glasses: true,
  vest: "#ddd2b8", tie: "#a83a32", pocket: true, buttons: "#8a7a62",
};
/** Jerry reflective variant (shot 5): rust cardigan over the shirt, tie loosened away, printout in hand */
export const JERRY_SWEATER: Outfit = {
  jacket: "#9a5a34", pants: "#4a4038", boots: "#2e2118", skin: SKINS[1],
  hat: "hair", hair: "#5a4632", glasses: true,
  vest: "#e9e1cc", pocket: false, buttons: "#5a3a26",
};
/** 1977 Big Ear office / searcher background figures: shirts + ties, sweater vests, 70s moustaches,
 *  one woman in a blouse + long skirt with a bun. Variants cycle roles; kept small/soft in frame. */
export const officeWorker = (v = 0): Outfit => {
  const role = v % 6, skin = SKINS[v % 4];
  if (role === 4) return { // woman colleague: teal blouse, long skirt, bun, glasses
    jacket: "#2e6e6a", dress: "#4a3a5e", pants: "#3b3f52", boots: "#2e2118", skin,
    hat: "bun", hair: "#3a2a1e", glasses: v % 12 === 4, collar: COLLAR,
  };
  const shirts = ["#cfe0ea", "#e9e1cc", "#d8e6d2", "#e6d3c2", "#d2d8ea", "#ead9a8"];
  const o: Outfit = {
    jacket: shirts[v % 6], pants: ["#4a4038", "#3e4a5a", "#5a4632", "#33303a"][v % 4],
    boots: "#2e2118", skin, hat: "hair",
    hair: ["#2a201a", "#4a3426", "#6e625a", "#3a2a1e", "#8a8078", "#5a4632"][v % 6],
    vest: v % 2 ? shirts[(v + 2) % 6] : undefined,
    tie: v % 2 ? ["#2e4a6e", "#7a2434", "#3a6e5a", "#8c6a2e"][v % 4] : undefined,
    glasses: v % 3 === 0, pocket: v % 3 === 1, buttons: "#8a7a62",
    build: v % 5 === 3 ? "stout" : "adult",
  };
  if (role === 1 || role === 3) o.moustache = o.hair; // 1977
  if (role === 2) { o.jacket = ["#7a5a34", "#4e6e5a", "#6e4a5e"][v % 3]; o.vest = "#e9e1cc"; o.tie = undefined; } // cardigan
  return o;
};
/** outdoor searcher (shots 2/8, Big Ear field): work jacket + cap or hair, clipboard/paper is a prop */
export const searcher = (v = 0): Outfit => {
  const o = officeWorker(v + 1);
  return {
    ...o,
    jacket: ["#4a5a6e", "#6e5a3e", "#3e5e4a", "#5e4a3a"][v % 4],
    vest: undefined, tie: undefined, pocket: false,
    hat: v % 2 ? "cap" : "hair", cap: ["#8c4a3a", "#2e4a6e", "#c9a86a"][v % 3],
  };
};
/** near-silhouette figure for scale in the Big Ear field (shots 2/8): slate blue-grey so the figure
 *  separates from the night field without becoming a subject. */
export const silhouette = (v = 0): Outfit => ({
  jacket: "#3d4a63", pants: "#2c3444", boots: "#1c1a26", skin: "#d9b08c",
  hat: v % 2 ? "cap" : "hair", cap: "#2a3242", hair: "#241c18",
});

/** HARRISON OKENE: Nigerian cook, dark brown skin, short black hair. Cook whites + apron + skull cap on deck
 *  (shot 2); tasteful sleeveless vest + shorts in the water (shots 3-8); dry top + blanket colours in the
 *  decompression chamber (shot 10); near-silhouette for the memorial ending (shot 11). */
export const HARRISON_SKIN = "#6b3f2a";
export const HARRISON_COOK: Outfit = {
  jacket: "#f4efe2", pants: "#3e4a5a", boots: "#2e2118", skin: HARRISON_SKIN,
  hat: "skullcap", cap: "#fbf7ec", hair: "#14100e", apron: "#e8e2d2", neckerchief: "#b03a3a", buttons: "#8a7a62",
};
export const HARRISON_WATER: Outfit = {
  jacket: "#d8d2c2", pants: "#2e3a4a", boots: HARRISON_SKIN, skin: HARRISON_SKIN,
  hat: "hair", hair: "#14100e", bareArms: true, shorts: true, vestTop: true,
};
export const HARRISON_DARK: Outfit = { // faint in the wreck darkness (hook / listening), same man, unlit colours
  jacket: "#4a4238", pants: "#232a34", boots: HARRISON_SKIN, skin: "#54301f",
  hat: "hair", hair: "#100c0a", bareArms: true, shorts: true, vestTop: true,
};
export const HARRISON_CHAMBER: Outfit = {
  jacket: "#2e6e6a", pants: "#3e4a5a", boots: "#2e2118", skin: HARRISON_SKIN,
  hat: "hair", hair: "#14100e", sash: "#c9a86a", buttons: "#1e4a47",
};
export const HARRISON_END: Outfit = { // back-view silhouette against the sea (shot 11)
  jacket: "#2c3444", pants: "#1e242e", boots: "#14161c", skin: "#3a2618",
  hat: "hair", hair: "#100c0a",
};
/** commercial rescue divers: bulky suit, helmet with faceplate + lamp, umbilical hose, gloves.
 *  Hero diver orange suit / yellow helmet; second diver yellow suit / orange helmet so they never merge. */
export const DIVER_ORANGE: Outfit = {
  jacket: "#e06a1e", pants: "#c9571a", boots: "#2e2118", skin: "#c99067",
  hat: "hair", hair: "#2a201a", helmet: "#f2c230", hose: "#2e3a4a", gloves: "#f2c230", build: "stout",
};
export const DIVER_YELLOW: Outfit = {
  jacket: "#e8b81e", pants: "#d19f16", boots: "#2e2118", skin: "#8a5a3a",
  hat: "hair", hair: "#14100e", helmet: "#e06a1e", hose: "#3a2e2a", gloves: "#e06a1e", build: "stout",
};
/** COLBY WERRETT, rescue coordinator in the comms/control room: headset with mic boom, work shirt. */
export const COLBY: Outfit = {
  jacket: "#2e4a6e", pants: "#33303a", boots: "#2e2118", skin: "#f5c9a0",
  hat: "hair", hair: "#4a3426", headset: true, vest: "#e9e1cc", buttons: "#1e324a",
};
/** medic outside the decompression chamber (shot 10): scrubs + white coat colours, clipboard prop. */
export const MEDIC: Outfit = {
  jacket: "#f0ece0", pants: "#2e6e6a", boots: "#2e2118", skin: "#8a5a3a",
  hat: "bun", hair: "#1e1611", vest: "#2e6e6a", buttons: "#b8b0a0",
};
/** tugboat crew on deck (shot 2 background): work clothes + cap variants. */
export const crew = (v = 0): Outfit => ({
  jacket: ["#c9571a", "#2e4a6e", "#3e5e4a"][v % 3], pants: "#333a44", boots: "#2e2118",
  skin: ["#6b3f2a", "#8a5a3a", "#54301f"][v % 3], hat: "cap",
  cap: ["#2e4a6e", "#b03a3a", "#e8b81e"][v % 3], hair: "#14100e",
});

// generic aliases (other files may import these names; values are the 1977 roles)
export const crowd = officeWorker;
export const visitor = searcher;

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
    gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by);
    gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow);
    this.path(pts, true); g.fillStyle = gr; g.fill();
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick"
  /** Wow! Signal: scanning columns (lidded, concentrated), eyes widen on 6EQUJ5 (not a scream),
   *  reflective half-smile (shot 5), tired searcher */
  | "scan" | "widen" | "reflect" | "tired"
  /** Okene: fear (capsize / grab), cold (shivering line), pray (eyes shut, calm), hope (hears divers),
   *  joy (Colby / chamber), shout (Colby "woh zinda hai!") */
  | "fear" | "cold" | "pray" | "hope" | "joy" | "shout";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK }> = {
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  scan: { eye: ["lid", "lid"], brow: [2, 0], mouth: "dash" },
  widen: { eye: ["shock", "shock"], brow: [-6, -5], mouth: "o" },
  reflect: { eye: ["dot", "dot"], brow: [-2, 0], mouth: "smile" },
  tired: { eye: ["slit", "slit"], brow: [-1, 2], mouth: "frown" },
  fear: { eye: ["shock", "shock"], brow: [-3, 3], mouth: "wave" },
  cold: { eye: ["squeeze", "squeeze"], brow: [-3, 2], mouth: "teeth" },
  pray: { eye: ["dash", "dash"], brow: [-1, 1], mouth: "smile" },
  hope: { eye: ["shock", "shock"], brow: [-6, -4], mouth: "smile" },
  joy: { eye: ["happy", "happy"], brow: [-4, -4], mouth: "grin" },
  shout: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "laugh" },
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
const eyeKind = (k: EyeK, lid: number): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u;
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 8.6 * u, 9.2 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.2 * u, ey + 1.2 * u, 3.6 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 8.6 * u, 9.2 * u, skin, 0, 180, 360); p.stroke([[x - 8.6 * u, ey], [x + 8.6 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u;
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
  }
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, beard?: string, spectacles = false, gaze = 0, glasses = false) => {
  const u = W / 100, F = FACE[expr], fx = cx + 7 * u * facing;
  const ex = 13 * u, ey = cy + gaze * 6 * u; // gaze>0: eyes dropped to a letter / logbook
  if (beard) { // jaw crescent under the mouth (mouth + moustache draw over it), sideburns up the cheeks
    const bx = cx + 4 * u * facing;
    p.ell(bx, cy + 19 * u, 37 * u, 31 * u, beard, 0, -12, 192);
    for (const s of [-1, 1]) taper(p, [bx + s * 40 * u, cy - 4 * u], [bx + s * 35 * u, cy + 20 * u], 9 * u, 13 * u, beard);
  }
  for (const side of [-1, 1]) {
    const x = fx + side * ex;
    const kind = eyeKind(F.eye[(facing ? side === facing : side > 0) ? 1 : 0], lid);
    eye(p, kind, x, ey, u, side, look, skin);
    const [dI, dO] = F.brow, by = ey - (brim ? 17 : 20) * u;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 4 * u, 8 * u, 2.6 * u, 200, 340, 4 * u);
    else taper(p, [x - side * 8.5 * u, by + dI * u], [x + side * 8.5 * u, by + dO * u], 5 * u, 2.5 * u);
  }
  if (glasses) { // 1977 rectangular frames: rounded-rect rims, bridge, temple arms (Jerry's signature)
    for (const side of [-1, 1]) {
      p.poly(rrect(fx + side * ex - 13.5 * u, ey - 11 * u, fx + side * ex + 13.5 * u, ey + 11 * u, 5 * u), null, 3 * u);
      p.stroke([[fx + side * (ex + 13 * u), ey - 4 * u], [cx + side * 46 * u, ey - 7 * u]], 2.4 * u);
    }
    p.stroke([[fx - ex + 13 * u, ey - 3 * u], [fx, ey - 5 * u], [fx + ex - 13 * u, ey - 3 * u]], 2.6 * u);
  }
  if (spectacles) { // round wire spectacles: rims round both eyes, bridge, temple arms to the head edge
    for (const side of [-1, 1]) {
      p.ell(fx + side * ex, ey, 12.5 * u, 12.5 * u, null, 2.4 * u);
      p.stroke([[fx + side * (ex + 12 * u), ey - 3 * u], [cx + side * 46 * u, ey - 6 * u]], 2 * u);
    }
    p.stroke([[fx - ex + 12 * u, ey - 2 * u], [fx, ey - 4.5 * u], [fx + ex - 12 * u, ey - 2 * u]], 2.2 * u);
  }
  const mx = cx + 8 * u * facing, my = cy + 20 * u + gaze * 3 * u;
  mouth(p, F.mouth, mx, my, u);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false, beard?: string, spectacles = false, glasses = false) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy;
  if (beard) { // profile beard: jaw crescent sweeping from sideburn to chin point
    p.ell(hx + 14 * u, hy + 20 * u, 34 * u, 30 * u, beard, 0, -18, 178);
    taper(p, [hx - 8 * u, hy - 6 * u], [hx - 4 * u, hy + 22 * u], 9 * u, 13 * u, beard);
  }
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, u, 1, 0.6, skin);
  const by = ey - (brim ? 17 : 20) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * u, 9 * u, 3 * u, 200, 340, 4 * u);
  else taper(p, [ex + 8 * u, by + dI * u], [ex - 7 * u, by - u + dO * u], 5 * u, 2.5 * u);
  if (glasses) { p.poly(rrect(ex - 13.5 * u, ey - 11 * u, ex + 13.5 * u, ey + 11 * u, 5 * u), null, 3 * u);
    p.stroke([[ex - 13 * u, ey - 4 * u], [hx - 40 * u, ey - 8 * u]], 2.4 * u); }
  if (spectacles) { p.ell(ex, ey, 12.5 * u, 12.5 * u, null, 2.4 * u);
    p.stroke([[ex - 12 * u, ey - 3 * u], [hx - 40 * u, ey - 7 * u]], 2 * u); }
  p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);
  mouth(p, F.mouth, hx + 33 * u, hy + 21 * u, u, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  const u = (2 * H.a) / 100;
  if (o.hat === "bun") { // hair bun behind the crown
    const bx = cx - (side ? 44 : 34) * u, by = hc - H.b * 0.72;
    p.ell(bx, by, 15 * u, 14 * u, o.hair ?? "#4a3426", ow * 0.8);
    return;
  }
  if (o.hat === "kerchief") { // scarf tails down the back of the neck
    const col = o.cap ?? "#b03a3a", tx = cx - (side ? 30 : 0) * u;
    p.poly([[tx - 16 * u, hc + H.b * 0.55], [tx + 16 * u, hc + H.b * 0.55], [tx + 6 * u, hc + H.b * 1.25], [tx - 10 * u, hc + H.b * 1.18]],
      shade(col, 0.85), ow * 0.7);
    return;
  }
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u;
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5)); // tilt with the head, +-2 deg extra
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "widebrim" || o.hat === "fedora" || o.hat === "straw") {
    // 1628 wide-brim (or 1961 fedora / straw boater): low soft crown, broad brim ellipse, optional plume
    const col = o.hat === "straw" ? "#e3c98a" : o.cap ?? "#2a2430";
    const yb = crown + 0.3 * HH, ht = (o.hat === "straw" ? 0.26 : 0.44) * HH, wb = 0.34 * W, wt = 0.3 * W;
    const brimRx = (o.hat === "widebrim" ? 0.62 : o.hat === "straw" ? 0.6 : 0.52) * W;
    if (o.plume) { // feather sweeping up-back from the crown band
      const s = side ? -1 : facing || -1;
      const fp = curve([cx + s * 0.24 * W, yb - 0.1 * HH], [cx + s * 0.52 * W, yb - 0.62 * HH], [cx + s * 0.3 * W, yb - 0.95 * HH], 14);
      const fw = fp.map(([x, y], i) => [x + 7 * u * Math.sin((i / 14) * Math.PI), y] as P2);
      p.poly([...fp, ...fw.reverse()], o.plume, 2.2 * u);
    }
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.1 * HH], [cx + wt + 4 * u, yb - 0.1 * HH]]),
      o.trim ?? shade(col, 0.65), 0.11 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx + (side ? 8 * u : 0), yb + 1 * u]])[0];
    p.ell(bx, by, brimRx, 0.075 * HH, shade(col, 0.88), ow, 0, 360, (a * 180) / Math.PI);
    p.ell(bx, by - 1.5 * u, brimRx * 0.55, 0.045 * HH, col, 0, 0, 360, (a * 180) / Math.PI); // brim top light
  } else if (o.hat === "sailorcap" || o.hat === "flatcap" || o.hat === "beanie" || o.hat === "peaked") {
    // soft cloth cap: a flop dome over the crown with a small front peak (sailor/flat) or a ribbed band (beanie)
    const col = o.cap ?? "#5a4632", cut = crown + 0.34 * HH;
    const arc = hp.filter(([, y]) => y < cut).map(([x, y]) => [cx + (x - cx) * 1.06, hc + (y - hc) * 1.04 - 3 * u] as P2);
    if (arc.length >= 3) {
      p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
      p.poly(arc, null, ow);
      if (o.plume) { const s = side ? -1 : facing || 1; // messenger's cockade feather
        const fp = curve([cx + s * 30 * u, cut - 14 * u], [cx + s * 54 * u, cut - 42 * u], [cx + s * 40 * u, cut - 64 * u], 12);
        const fw = fp.map(([x, y], i) => [x + s * 6 * u * Math.sin((i / 12) * Math.PI), y] as P2);
        p.poly([...fp, ...fw.reverse()], o.plume, 2 * u); }
      if (o.hat === "beanie") p.band(R([[cx - 0.46 * W, cut - 2 * u], [cx + 0.46 * W, cut - 2 * u]]), shade(col, 0.78), 0.09 * HH, 1 * u);
      else if (o.hat === "peaked") { // captain's peaked cap: stiff band + glossy peak, brass badge dot
        p.band(R([[cx - 0.47 * W, cut - 4 * u], [cx + 0.47 * W, cut - 4 * u]]), shade(col, 0.6), 0.1 * HH, 1 * u);
        if (side) p.poly(R([[cx + 34 * u, cut + 1 * u], [cx + 78 * u, cut + 8 * u], [cx + 36 * u, cut + 9 * u]]), "#14161c", ow * 0.8);
        else { const s = facing || 1, [px, py] = R([[cx + s * 8 * u, cut + 3 * u]])[0];
          p.ell(px, py, 36 * u, 0.055 * HH, "#14161c", ow * 0.8, 0, 180, (a * 180) / Math.PI);
          p.dot(cx + s * 8 * u, cut - 12 * u, 4 * u, "#c9a84a"); }
      }
      else if (side) p.poly(R([[cx + 38 * u, cut - 3 * u], [cx + 72 * u, cut + 3 * u], [cx + 38 * u, cut + 5 * u]]), shade(col, 0.8), ow * 0.8);
      else { const s = facing || 1, [px, py] = R([[cx + s * 6 * u, cut]])[0];
        p.ell(px, py, 30 * u, 0.05 * HH, shade(col, 0.8), ow * 0.8, 0, 180, (a * 180) / Math.PI); }
    }
  } else if (o.hat === "kerchief" || o.hat === "coif") {
    // woman's headscarf / white coif: dome over the crown, knot at the front hairline (kerchief)
    const col = o.hat === "coif" ? "#f3ead6" : o.cap ?? "#b03a3a", cut = crown + 0.4 * HH;
    const arc = hp.filter(([, y]) => y < cut).map(([x, y]) => [cx + (x - cx) * 1.05, hc + (y - hc) * 1.03] as P2);
    if (arc.length >= 3) {
      p.shadedFill(arc, col, mul(col, SH_CLOTH), light, H.a, 0.35);
      p.poly(arc, null, ow);
      if (o.hat === "kerchief") {
        const kx = cx + (side ? 34 : 10 * (facing || 1)) * u;
        p.ell(kx, cut - 6 * u, 8 * u, 7 * u, shade(col, 0.85), 2 * u); // knot
        p.stroke([[cx - 0.4 * W, cut - 14 * u], [cx, cut - 20 * u], [cx + 0.4 * W, cut - 14 * u]], 1.6 * u, shade(col, 0.7));
      } else p.band(R([[cx - 0.44 * W, cut - 3 * u], [cx + 0.44 * W, cut - 3 * u]]), "#e2d4b8", 0.07 * HH, 0.8 * u);
    }
  } else if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "cap" || o.hat === "hair" || o.hat === "bun" || o.hat === "bow" || o.hat === "skullcap") {
    const cut = crown + (o.hat === "cap" || o.hat === "skullcap" ? 0.3 : 0.42) * HH;
    const keep = (x: number, y: number) => y < cut || (side && o.hat !== "cap" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat !== "cap") { // scalloped lower edge
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" || o.hat === "skullcap" ? o.cap! : o.hair!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    p.poly(arc, null, ow);
    if (o.hat === "skullcap") p.band([[cx - 0.44 * W, cut - 2 * u], [cx + 0.44 * W, cut - 2 * u]], shade(col, 0.88), 0.07 * HH, 0.9 * u);
    else if (o.hat !== "cap") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "bow") { // toddler hair bow: two loops + knot on the crown
      const bc = o.bow ?? "#c93a4a", bx = cx + (side ? 6 : 14) * u, by = crown + 0.1 * HH;
      for (const s of [-1, 1]) p.ell(bx + s * 17 * u, by - 3 * u, 17 * u, 10 * u, bc, 2.4 * u, 0, 360, s * -24);
      p.ell(bx, by, 7.5 * u, 7.5 * u, shade(bc, 0.85), 2.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

/** commercial diving helmet over the bean head: dome, faceplate ring (face stays readable inside),
 *  side pods, crown lamp, umbilical hose curving away over the shoulder. side=true: profile, hose trails back. */
const helmetOn = (p: Pen, o: Outfit, cx: number, hc: number, W: number, HH: number, light: number, side: boolean) => {
  if (!o.helmet) return;
  const u = W / 100, col = o.helmet, dark = shade(col, 0.62);
  if (o.hose) { // umbilical: thick dark hose with a thinner colour core, from the pod up and away
    const sx = cx + (side ? -34 : 50) * u, sy = hc + 6 * u;
    const hose = curve([sx, sy], [sx + (side ? -70 : 66) * u, sy - 46 * u], [sx + (side ? -118 : 96) * u, sy - 150 * u], 14);
    p.stroke(hose, 13 * u, INK); p.stroke(hose, 8.5 * u, o.hose);
    p.stroke(hose, 2.6 * u, shade(o.hose, 1.7));
  }
  const dome = ellPts(cx + (side ? 4 : 0) * u, hc - 4 * u, 0.56 * W, 0.54 * HH, 180, 360);
  p.shadedFill(dome, col, mul(col, SH_FELT), light, 0.56 * W, 0.35);
  p.poly(dome, null, 4.4 * u);
  p.band([[cx - 0.55 * W, hc - 2 * u], [cx + 0.55 * W, hc - 2 * u]], dark, 7 * u, 1.2 * u); // helmet band
  for (const sd of side ? [-1] : [-1, 1]) // side pods (comms / valves)
    p.ell(cx + sd * 0.52 * W, hc + 8 * u, 11 * u, 14 * u, dark, 3 * u);
  // faceplate: heavy ring + glass glint, face drawn underneath stays visible
  p.ell(cx + (side ? 12 : 0) * u, hc + 8 * u, 0.4 * W, 0.42 * HH, null, 9 * u);
  p.arc(cx + (side ? 12 : 0) * u, hc + 8 * u, 0.34 * W, 0.36 * HH, 205, 285, 3.4 * u, "rgba(210,240,255,0.85)");
  // crown lamp: housing + warm lens (the torch source the world/cast glow hangs on)
  const lx = cx + (side ? 30 : 34) * u, ly = hc - 0.52 * HH;
  p.poly([[lx - 11 * u, ly + 8 * u], [lx + 11 * u, ly + 8 * u], [lx + 8 * u, ly - 10 * u], [lx - 8 * u, ly - 10 * u]], "#2e3440", 3 * u);
  p.ell(lx, ly - 2 * u, 6.5 * u, 6.5 * u, "#fff3b0", 2 * u);
};

/** comms headset: band over the crown, ear cups, mic boom curving to the mouth corner */
const headsetOn = (p: Pen, cx: number, hc: number, W: number, HH: number, side: boolean) => {
  const u = W / 100;
  p.arc(cx, hc - 2 * u, 0.5 * W, 0.52 * HH, 185, 355, 6 * u, "#23202a");
  for (const sd of side ? [-1] : [-1, 1])
    p.ell(cx + sd * 0.48 * W, hc + 4 * u, 10 * u, 15 * u, "#2e3440", 3 * u);
  const mx = cx + (side ? 30 : 16) * u, my = hc + 24 * u;
  p.stroke(curve([cx + (side ? -46 : 46) * u, hc + 12 * u], [cx + 44 * u, hc + 34 * u], [mx, my], 10), 4 * u, "#23202a");
  p.ell(mx, my, 6 * u, 5 * u, "#3a4250", 2.2 * u);
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** Jerry's circling-hand ellipse in design units (front view, seated seat:0.95, adult): centre + radii.
 *  QA r1 shot 4: the pen is in the LEFT hand, reaching well left of the torso (cx 122 vs torso left edge
 *  ~204), so cast.ts can park the torso at the frame's right edge while the pen tip still tracks the
 *  6EQUJ5 ink ellipse. Radii are plain design units (the old rx/ry were multiplied by u=2.36 in the
 *  gesture, sweeping ~3x wider than the ink circle); rx 49 / ry 80 at cast scale 1.0 matches the ink
 *  ellipse's screen size from the shot-4 camera (tall because the sheet is tilted toward camera). */
export const CIRCLE_HAND = { cx: 122, cy: 613, rx: 49, ry: 80 };
/** Wow! scribble hand (left hand, same reach): starts at (cx, cy), travels +travel design units
 *  left-to-right with the `write` progress 0..1, small vertical bob; write = -1..0 is the approach
 *  dart from the circle's top end (CIRCLE_HAND.cx, cy - ry) down to the scribble start. */
export const WRITE_HAND = { cx: 58, cy: 724, travel: 64 };
/** red-pen nib tip offset from the gripping hand, design units (left hand: tip down-right onto the
 *  sheet; the scan gesture's right hand mirrors it). cast.ts registers this point, not the hand. */
export const PEN_TIP = { dx: 16, dy: 34 };
/** scanning right-hand rest point, same seated geometry (hand slides +-16u with the `write` phase) */
export const SCAN_HAND = { cx: 348, cy: 613 };
/** QA r2 shot 4 desk crop: the foreground card drew Jerry's full seated body OVER the printout, stick
 *  legs standing on the sheet. With FrontOpts.deskCrop the drawing shifts UP by this many design units
 *  inside the card, the legs are not drawn, and the torso is extended past the card's bottom edge, so
 *  only head/torso/arm/pen show and the body is cropped by the frame bottom like a person behind the
 *  desk. cast.ts compensates by registering the hand anchor at cy - DESK_CROP_SHIFT, which drops the
 *  card by the same amount: head/torso/arm/pen land on exactly the same screen pixels as before, only
 *  the legs are gone and the shirt continues to the frame bottom. 270 keeps the hair (design y ~285
 *  unshifted, ~15 shifted) on the card while the card bottom (screen y ~0.79-0.83 unshifted in shot 4)
 *  moves past the frame bottom. cardshade's v zones are offset by the same amount for this card. */
export const DESK_CROP_SHIFT = 270;
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | "letter" | "phone" | "camera" | "pen" | "chalk" | "telescope" | "paper" | "barrel" | ["hammer", number]
  /** Wow! Signal: red pen (tip down toward the sheet), fanfold printout sheet held in both hands */
  | "redpen" | "printout"
  /** Okene: diver hand torch, cook's tray with a pot */
  | "torch" | "tray";
/** arm gesture (front view; side view uses point/raise/grip/push on the near arm) */
export type Gesture = "point" | "pointL" | "raise" | "salute" | "grip" | "push" | "hold" | "bothUp" | "horror" | "row" | "photo" | "clap"
  | "write" | "cradle" | "call" | "telescope" | "shield"
  /** Wow! Signal: scan = both hands on the desk printout (right hand tracks columns, phase in `write` -1..1);
   *  circle = left hand ellipses round the 6EQUJ5 column (`write` = progress 0..1, starts at top, clockwise);
   *  write (seated) = left hand scribbles Wow! (`write` -1..0 approach dart, 0..1 left-to-right scribble);
   *  holdSheet = both hands up holding the printout at chest height; type = hands forward jittering (office bg) */
  | "scan" | "circle" | "holdSheet" | "type"
  /** Okene: pray = palms together at the chest, elbows out; torch = right arm out holding the hand torch */
  | "pray" | "torch";

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
  toddler: { a: 104, torso: 0.62, legs: 0.55, tw: 0.68 }, // ~2.2 head-heights: Sophia, age two
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number; gesture?: Gesture;
  /** run cycle: pumping bent arms + bigger bob (pair with mode "march" and a large lift) */
  run?: boolean;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  light?: number; facing?: -1 | 0 | 1; seed?: number;
  /** back / three-quarter-back view: back of head + hair, no face, backpack centred (museum visitors looking up) */
  back?: boolean;
  /** downward gaze 0..1 (letter / logbook / chart) */
  gaze?: number;
  /** writing-hand phase -1..1 for gesture "write" (pen scratching) */
  write?: number;
  /** seat height for mode "sit", in head-heights above the sole (torso bottom). Default 0.2 = cradled
   *  toddler (Sophia in Sarah's arms, place y is chest height). Adults at a desk/table pass ~0.95 so the
   *  hips sit on a real chair seat (~0.5 m) and head/torso/hands clear the desktop (QA r1: seated adults
   *  were sunk to chin-at-desktop, heads only behind desk/table). */
  seat?: number;
  /** upper-body desk crop (shot 4 hero CU only, see DESK_CROP_SHIFT): drawing shifted up inside the
   *  card, no legs/feet, torso extended past the card bottom. The caller must register hand anchors
   *  at cy - DESK_CROP_SHIFT so the visible body stays put on screen. */
  deskCrop?: boolean;
  /** waterline crop: design-y below which nothing draws (wavy clip edge), so a swimmer/air-pocket
   *  figure ends at the water instead of showing legs through it. ~560 = chest, ~700 = waist. */
  submerge?: number;
  /** shiver offset in degrees, added to the body tilt (cast quantizes it so drawings cache) */
  shiver?: number;
};

const footStroke = (p: Pen, a: P2, b: P2, w: number, col: string) => {
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave, gesture, run, back,
    light = DEF_LIGHT, facing = 0, seed = 1 } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H = headBlob(seed, Bd.a, facing), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  if (opts.submerge) { // waterline: clip everything below the wavy surface line (design coords)
    const g = p.g, cut = opts.submerge, wave: P2[] = [];
    for (let i = 0; i <= 24; i++) wave.push([(600 * i) / 24, cut + 7 * Math.sin(i * 1.35)]);
    g.save(); p.path([[0, -40], [600, -40], ...wave.reverse()], true); g.clip();
  }
  const crop = !!opts.deskCrop, cyOff = crop ? DESK_CROP_SHIFT : 0;
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975 - cyOff; // deskCrop: whole drawing up by cyOff (see DESK_CROP_SHIFT)
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? (run ? 0.038 : 0.025) * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const seatHH = opts.seat ?? 0.2, sitDesk = mode === "sit" && seatHH > 0.5;
  const torsoBot = mode === "sit" ? sole - seatHH * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u;
  const legCol = mix(o.pants, INK, 0.55), footCol = o.boots;
  const armCol = o.bareArms ? mix(skin, INK, 0.22) : mix(o.jacket, INK, 0.5);
  const shinCol = o.shorts ? mix(skin, INK, 0.22) : legCol;
  const legW = 5.8 * u, footW = 7.5 * u;
  // ---- legs + feet (not rotated; deskCrop draws none: the torso extension below is cropped by the
  // card/frame bottom, so the legs stay hidden under the desk) ----
  p.rot = null;
  if (crop) { /* no legs */ }
  else if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * (sitDesk ? 46 : 36) * u, hipY + (sitDesk ? 0.34 : 0.2) * HH], f: P2 = [300 + side * (sitDesk ? 54 : 44) * u, sole - 8 * u];
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      p.stroke(curve(h, k, f), legW, legCol);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      p.stroke([[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + side * 15 * u, fx = 300 + side * 22 * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * (1.5 * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      p.stroke(curve([hx, hipY], k, [fx, fy]), o.stockings ? legW * 1.3 : legW, o.stockings ? mix(o.stockings, INK, 0.45) : shinCol);
      if (o.shorts) p.stroke(curve([hx, hipY], k, lerp2(k, [fx, fy], 0.32)), legW * 2.5, legCol); // shorts leg over the thigh
      if (o.breeches) { // baggy breeches to just below the knee, gathered band, stocking shin below
        const g = lerp2(k, [fx, fy], 0.18);
        p.stroke(curve([hx, hipY], k, g), legW * 2.1, legCol);
        p.stroke([g, lerp2(k, [fx, fy], 0.3)], legW * 1.5, shade(legCol, 0.8));
      }
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway + (opts.shiver ?? 0);
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06 * (o.loose ? 1.14 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.build === "stout" ? 0.17 : 0.12,
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 3 * u * facing, tcy = torsoBot - T.b;
  let tp = blobPts(tcx, tcy, T); // 72 pts, right -> down -> left -> up; bottom cap is pts 12..24
  if (crop && !dress) { // deskCrop: drop the torso's bottom cap and run its sides straight past the
    // card bottom (y 1030 > 1000), one shape so fill/gradient/ink ring stay continuous and the shirt
    // is cropped by the card/frame bottom instead of ending in a hem over the printout. Side x stays
    // inside the torso's widest extent, so the column never covers more of the sheet than the torso did.
    const extY = 1030, sideX = 0.92 * T.a;
    tp = [...tp.slice(0, 12),
      [tcx + sideX, torsoBot + 0.3 * HH], [tcx + sideX, extY], [tcx - sideX, extY], [tcx - sideX, torsoBot + 0.3 * HH],
      ...tp.slice(25)];
  }
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a, chin + 0.12 * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + 4 * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean };
  const arms: Arm[] = [];
  if (mode === "sit" && !gesture) for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else if (gesture) {
    const gArm = (side: number): Arm => {
      const S = sh(side);
      switch (gesture) {
        case "point": case "pointL": return { pts: [S, [tcx + side * (1.18 * T.a + 14 * u), S[1] - 0.02 * HH], [tcx + side * (1.24 * T.a + 46 * u), S[1] - 0.32 * HH]], front: false };
        case "raise": return { pts: [S, [tcx + side * (1.12 * T.a + 10 * u), S[1] - 0.3 * HH], [tcx + side * (1.05 * T.a + 14 * u), S[1] - 0.78 * HH]], front: false };
        case "salute": return { pts: [S, [tcx + side * (1.2 * T.a + 12 * u), S[1] - 0.05 * HH], [300 + side * 40 * u, hc - 0.28 * HH]], front: true };
        case "grip": return { pts: [S, [tcx + side * (1.15 * T.a + 8 * u), S[1] + 0.42 * HH], [tcx + side * 0.62 * T.a, chin + (sitDesk ? 0.6 : 0.92) * HH]], front: true };
        case "push": return { pts: [S, [tcx + side * (1.16 * T.a + 12 * u), S[1] + 0.3 * HH], [tcx + side * 0.58 * T.a, chin + 0.48 * HH]], front: true };
        case "hold": return { pts: [S, [tcx + side * (1.1 * T.a + 6 * u), S[1] + 0.46 * HH], [tcx + side * 0.42 * T.a, chin + (sitDesk ? 0.52 : 0.66) * HH]], front: true };
        case "bothUp": return { pts: [S, [tcx + side * (1.2 * T.a + 14 * u), S[1] - 0.36 * HH], [tcx + side * (1.34 * T.a + 26 * u), S[1] - 0.86 * HH]], front: false };
        case "horror": return { pts: [S, [tcx + side * (1.22 * T.a + 14 * u), S[1] + 0.16 * HH], [300 + side * 44 * u, hc + 12 * u]], front: true };
        case "row": return { pts: [S, [tcx + side * (1.05 * T.a + 4 * u), S[1] + 0.4 * HH], [tcx + side * 0.5 * T.a, chin + 0.8 * HH]], front: true };
        case "photo": return { pts: [S, [tcx + side * (1.18 * T.a + 16 * u), S[1] - 0.12 * HH], [300 + side * 36 * u, hc - 0.1 * HH]], front: true };
        case "clap": return { pts: [S, [tcx + side * (1.12 * T.a + 10 * u), S[1] + 0.38 * HH], [300 + side * (9 + 15 * Math.abs(wave ?? 0.5)) * u, chin + 0.52 * HH]], front: true };
        case "write": { const w = opts.write ?? 0; // seated: left pen hand scribbles Wow! left of the torso
          // (shot 4, see WRITE_HAND); standing: chalk hand at chest height on the log slate
          if (sitDesk && side < 0) {
            const hand: P2 = w < 0 // approach dart: circle top -> scribble start (cyOff: deskCrop shift)
              ? [CIRCLE_HAND.cx + (WRITE_HAND.cx - CIRCLE_HAND.cx) * (1 + w),
                 CIRCLE_HAND.cy - CIRCLE_HAND.ry + (WRITE_HAND.cy - (CIRCLE_HAND.cy - CIRCLE_HAND.ry)) * (1 + w) - cyOff]
              : [WRITE_HAND.cx + clamp(w, 0, 1) * WRITE_HAND.travel,
                 WRITE_HAND.cy + Math.sin(clamp(w, 0, 1) * Math.PI * 5) * 7 - cyOff]; // letter bob
            return { pts: [S, [tcx - (1.16 * T.a + 8 * u), S[1] + 0.42 * HH], hand], front: true };
          }
          return { pts: [S, [tcx + side * (1.14 * T.a + 8 * u), S[1] + 0.44 * HH],
            [tcx + side * 0.52 * T.a + w * 9 * u, chin + (sitDesk ? 0.54 : 0.74) * HH + Math.abs(w) * 3 * u]], front: true }; }
        case "cradle": return { pts: [S, [tcx + side * (1.16 * T.a + 10 * u), S[1] + 0.42 * HH], [tcx - side * 0.18 * T.a, chin + 0.88 * HH]], front: true };
        case "call": return { pts: [S, [tcx + side * (1.24 * T.a + 14 * u), S[1] + 0.14 * HH], [300 + side * 30 * u, hc + 24 * u]], front: true };
        case "telescope": return { pts: [S, [tcx + side * (1.2 * T.a + 12 * u), S[1] - 0.1 * HH], [300 + side * 34 * u, hc - 2 * u]], front: true };
        case "shield": return { pts: [S, [tcx + side * (1.22 * T.a + 14 * u), S[1] - 0.18 * HH], [300 + side * 26 * u, hc - 0.42 * HH]], front: true };
        case "scan": { const w = opts.write ?? 0; // hands flat on the desk sheet; right hand tracks the columns
          return { pts: [S, [tcx + side * (1.16 * T.a + 8 * u), S[1] + 0.42 * HH],
            side > 0 ? [SCAN_HAND.cx + w * 16 * u, chin + 0.42 * HH] : [tcx - 0.62 * T.a, chin + 0.44 * HH]], front: true }; }
        case "circle": { const w = clamp(opts.write ?? 0, 0, 1), a = w * Math.PI * 2; // left pen hand round the column,
          // right hand steadying on the sheet; radii in design units (see CIRCLE_HAND)
          return { pts: [S, [tcx + side * (1.16 * T.a + 8 * u), S[1] + 0.42 * HH],
            side < 0 ? [CIRCLE_HAND.cx + Math.sin(a) * CIRCLE_HAND.rx, CIRCLE_HAND.cy - cyOff - Math.cos(a) * CIRCLE_HAND.ry]
                     : [tcx + 0.62 * T.a, chin + 0.44 * HH]], front: true }; }
        case "holdSheet": return { pts: [S, [tcx + side * (1.14 * T.a + 8 * u), S[1] + 0.4 * HH],
          [tcx + side * 0.78 * T.a, chin + 0.5 * HH]], front: true };
        case "pray": return { pts: [S, [tcx + side * (1.24 * T.a + 12 * u), S[1] + 0.42 * HH], [300 + side * 5 * u, chin + 0.58 * HH]], front: true };
        case "torch": return { pts: [S, [tcx + side * (1.16 * T.a + 10 * u), S[1] + 0.3 * HH], [tcx + side * (1.3 * T.a + 34 * u), chin + 0.42 * HH]], front: true };
        case "type": { const w = opts.write ?? 0;
          return { pts: [S, [tcx + side * (1.12 * T.a + 6 * u), S[1] + 0.42 * HH],
            [tcx + side * 0.5 * T.a + (side > 0 ? w : -w) * 6 * u, chin + (sitDesk ? 0.5 : 0.68) * HH - Math.abs(w) * 3 * u]], front: true }; }
      }
    };
    const both = gesture === "grip" || gesture === "push" || gesture === "bothUp" || gesture === "horror" || gesture === "row" || gesture === "photo" || gesture === "clap"
      || gesture === "cradle" || gesture === "call" || gesture === "scan" || gesture === "circle" || gesture === "holdSheet" || gesture === "type" || gesture === "pray";
    if (gesture === "pointL") { arms.push(gArm(-1), { pts: hang(1, sw), front: false }); }
    else if (gesture === "write" && sitDesk) { const S = sh(1); // left hand writes, right hand steadies the sheet
      arms.push(gArm(-1), { pts: [S, [tcx + (1.16 * T.a + 8 * u), S[1] + 0.42 * HH], [tcx + 0.62 * T.a, chin + 0.44 * HH]], front: true }); }
    else if (gesture === "write") { const S = sh(-1);
      arms.push({ pts: [S, [tcx - (1.1 * T.a + 6 * u), S[1] + 0.46 * HH], [tcx - 0.44 * T.a, chin + 0.76 * HH]], front: true }, gArm(1)); }
    else { arms.push(both ? gArm(-1) : { pts: hang(-1, -sw), front: false }); arms.push(gArm(1)); }
  } else if (run) {
    const pump = (side: number, fwd: number): Arm => {
      const S = sh(side), e: P2 = [tcx + side * (1.18 * T.a + 10 * u), S[1] + 0.46 * HH];
      return { pts: [S, e, [e[0] - side * 6 * u, e[1] - 0.38 * HH + fwd * 0.3 * HH]], front: true };
    };
    arms.push(pump(-1, sw), pump(1, -sw));
  } else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.12 * T.a + 12 * u + 3 * u * wave, S[1] - 0.3 * HH], [tcx + 1.22 * T.a + 22 * u + 14 * u * wave, S[1] - 0.78 * HH]], front: false });
    } else if (prop === "icecream") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else arms.push({ pts: hang(1, sw), front: false });
  }
  const drawArm = (a: Arm) => { p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), (o.loose ? 7 : 5.2) * u, armCol);
    if (o.gloves) p.ell(a.pts[2][0], a.pts[2][1], 7.5 * u, 6.5 * u, o.gloves, 2 * u); else p.dot(a.pts[2][0], a.pts[2][1], 5.5 * u); };
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  for (const a of arms) if (!a.front) drawArm(a);
  if (o.backpack && !dress && !back) { // pack peeking past the torso edge
    const s = facing || 1, bx = tcx + s * 0.92 * T.a;
    p.poly([[bx - 12 * u, chin + 0.18 * HH], [bx + 14 * u, chin + 0.18 * HH], [bx + 16 * u, torsoBot - 0.16 * HH], [bx - 14 * u, torsoBot - 0.16 * HH]],
      o.backpack, 2.4 * u);
    p.stroke([[bx - 12 * u, chin + 0.42 * HH], [bx + 14 * u, chin + 0.42 * HH]], 2 * u, shade(o.backpack, 0.7));
  }
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const D: Blob = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
    if (o.apron && !back) { // white apron over the skirt, waist band + bib
      const ap: P2[] = [[300 - 0.3 * W, chin + 0.55 * HH], [300 + 0.3 * W, chin + 0.55 * HH],
        [300 + 0.4 * W, sole - 0.42 * HH], [300 - 0.4 * W, sole - 0.42 * HH]];
      p.gradFill(ap, o.apron, mul(o.apron, SH_CLOTH), light);
      p.poly(ap, null, ow * 0.7);
      p.band([[300 - 0.32 * W, chin + 0.55 * HH], [300 + 0.32 * W, chin + 0.55 * HH]], shade(o.apron, 0.88), 0.07 * HH, 1.2 * u);
    }
    if (o.shawl) { // shoulder shawl: wide triangle over the bodice
      const sh2: P2[] = [[300 - 0.44 * W, chin + 0.1 * HH], [300 + 0.44 * W, chin + 0.1 * HH], [300, chin + 0.78 * HH]];
      p.gradFill(sh2, o.shawl, mul(o.shawl, SH_CLOTH), light);
      p.poly(sh2, null, ow * 0.8);
    }
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    if (!back) p.clip(tp, () => {
      if (o.belt) {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash && o.sashDiag) p.band([[tcx - 1.05 * T.a, chin + 0.02 * HH], [tcx + 1.05 * T.a, torsoBot - 0.18 * HH]], o.sash, 0.17 * HH, 1.8 * u);
      else if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      if (o.trim) for (let i = 0; i < 3; i++) { const y = chin + 0.3 * HH + i * 0.24 * HH; // gold braid rows across the chest
        p.band([[tcx - 0.72 * T.a, y], [tcx + 0.72 * T.a, y]], o.trim, 2.6 * u, 0.7 * u); }
      if (o.vest) { // waistcoat/shirt V opening + tie knot
        const vx = tcx + 2 * u * facing;
        p.poly([[vx - 0.42 * T.a, chin - 0.02 * HH], [vx + 0.42 * T.a, chin - 0.02 * HH], [vx, chin + 0.62 * HH]], o.vest, 1.6 * u);
        p.poly([[vx - 0.3 * T.a, chin - 0.02 * HH], [vx + 0.3 * T.a, chin - 0.02 * HH], [vx, chin + 0.34 * HH]], LINEN, 0);
        if (o.tie) { p.ell(vx, chin + 0.05 * HH, 6 * u, 5 * u, o.tie, 1.6 * u);
          p.poly([[vx - 4 * u, chin + 0.08 * HH], [vx + 4 * u, chin + 0.08 * HH], [vx + 2 * u, chin + 0.4 * HH], [vx - 2 * u, chin + 0.4 * HH]], o.tie, 1.4 * u); }
      }
      if (o.pocket) { // pocket protector with two pens, screen-left chest (1977 volunteer astronomer)
        const px = tcx - 0.52 * T.a, py = chin + 0.3 * HH;
        p.poly([[px - 11 * u, py], [px + 11 * u, py], [px + 10 * u, py + 24 * u], [px - 10 * u, py + 24 * u]], "#f4efe0", 1.8 * u);
        p.band([[px - 5 * u, py - 9 * u], [px - 5 * u, py + 8 * u]], "#2e4a6e", 3.4 * u, 1 * u, "round");
        p.band([[px + 4 * u, py - 11 * u], [px + 4 * u, py + 8 * u]], "#c93a32", 3.4 * u, 1 * u, "round");
      }
      if (o.apron) { // cook's apron: bib + skirt panel + waist band over the whites
        const ap: P2[] = [[tcx - 0.52 * T.a, chin + 0.34 * HH], [tcx + 0.52 * T.a, chin + 0.34 * HH],
          [tcx + 0.72 * T.a, torsoBot + 0.06 * HH], [tcx - 0.72 * T.a, torsoBot + 0.06 * HH]];
        p.gradFill(ap, o.apron, mul(o.apron, SH_CLOTH), light); p.poly(ap, null, 2 * u);
        p.band([[tcx - 0.6 * T.a, chin + 0.72 * HH], [tcx + 0.6 * T.a, chin + 0.72 * HH]], shade(o.apron, 0.86), 0.06 * HH, 1 * u);
        p.poly([[tcx + 0.2 * T.a, chin + 0.82 * HH], [tcx + 0.52 * T.a, chin + 0.82 * HH],
          [tcx + 0.5 * T.a, chin + 1.0 * HH], [tcx + 0.22 * T.a, chin + 1.0 * HH]], shade(o.apron, 0.94), 1.6 * u); // pocket
      }
      if (o.vestTop) // sleeveless vest: skin V at the neckline, armholes read against bare arms
        p.poly([[tcx - 0.4 * T.a, chin - 0.02 * HH], [tcx + 0.4 * T.a, chin - 0.02 * HH], [tcx, chin + 0.44 * HH]], mix(skin, INK, 0.12), 1.6 * u);
      for (let i = 0; i < (crop ? 16 : 4); i++) { // deskCrop: buttons continue down the extended shirt front
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (crop && y > 965) break; // stop above the card bottom (the rest is cropped by the frame)
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
      }
    });
    if (o.sash && !o.sashDiag) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    p.inkRing(tp, ow, thick);
    if (o.frock && (mode !== "sit" || sitDesk)) { // frock-coat skirt over the thighs, centre split (seated: tails over the chair edge)
      for (const s of [-1, 1]) {
        const tail: P2[] = [[tcx + s * 0.08 * T.a, torsoBot - 0.34 * HH], [tcx + s * 0.98 * T.a, torsoBot - 0.3 * HH],
          [tcx + s * 0.92 * T.a, torsoBot + 0.52 * HH], [tcx + s * 0.14 * T.a, torsoBot + 0.46 * HH]];
        p.gradFill(tail, shade(o.jacket, 0.92), mul(o.jacket, SH_CLOTH), light);
        p.poly(tail, null, ow * 0.8);
      }
    }
  }
  if (o.neckerchief && !back) { // knotted scarf triangle at the throat
    const nk: P2[] = [[300 - 26 * u, chin + 0.02 * HH], [300 + 26 * u, chin + 0.02 * HH], [300 + 4 * u * facing, chin + 0.42 * HH]];
    p.gradFill(nk, o.neckerchief, mul(o.neckerchief, SH_CLOTH), light);
    p.poly(nk, null, ow * 0.7);
    p.ell(300, chin + 0.04 * HH, 9 * u, 7 * u, shade(o.neckerchief, 0.85), 1.8 * u);
  }
  if (o.neckerchief && back) { // scarf tails down the back: a colour accent so a back-view figure reads at dusk
    const nk: P2[] = [[300 - 24 * u, chin + 0.02 * HH], [300 + 24 * u, chin + 0.02 * HH], [300 + 6 * u, chin + 0.5 * HH], [300 - 10 * u, chin + 0.44 * HH]];
    p.gradFill(nk, o.neckerchief, mul(o.neckerchief, SH_CLOTH), light);
    p.poly(nk, null, ow * 0.7);
    p.ell(300, chin + 0.05 * HH, 9 * u, 7 * u, shade(o.neckerchief, 0.85), 1.8 * u);
  }
  if (o.collar && !back) { // wide white falling collar (1628): two flaps over the shoulders, band at the throat
    for (const s of [-1, 1]) {
      const flap: P2[] = [[300 + s * 6 * u, chin - 0.06 * HH], [300 + s * 0.52 * W, chin + 0.02 * HH],
        [300 + s * 0.46 * W, chin + 0.3 * HH], [300 + s * 10 * u, chin + 0.34 * HH]];
      p.gradFill(flap, o.collar, mul(o.collar, SH_CLOTH), light);
      p.poly(flap, null, ow * 0.75);
    }
    p.band([[300 - 20 * u, chin - 0.02 * HH], [300 + 20 * u, chin - 0.02 * HH]], shade(o.collar, 0.94), 0.08 * HH, 1 * u);
  }
  if (back && o.backpack) { // pack centred on the back, straps over both shoulders
    const bp: P2[] = [[tcx - 0.52 * T.a, chin + 0.22 * HH], [tcx + 0.52 * T.a, chin + 0.22 * HH],
      [tcx + 0.58 * T.a, torsoBot - 0.18 * HH], [tcx - 0.58 * T.a, torsoBot - 0.18 * HH]];
    p.gradFill(bp, o.backpack, mul(o.backpack, SH_CLOTH), light);
    p.poly(bp, null, ow * 0.8);
    p.stroke([[tcx - 0.5 * T.a, chin + 0.55 * HH], [tcx + 0.5 * T.a, chin + 0.55 * HH]], 2.4 * u, shade(o.backpack, 0.65));
    for (const s of [-1, 1]) p.band([[tcx + s * 0.62 * T.a, chin + 0.1 * HH], [tcx + s * 0.48 * T.a, chin + 0.34 * HH]], shade(o.backpack, 0.8), 5 * u, 1.2 * u);
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "redpen" && ((gesture === "circle" || gesture === "write") ? hx < 300 : hx > 300)) {
      // red pen, tip down toward the sheet (hero prop, shot 4 left hand; shot 3 scan right hand mirrors).
      // QA r1: shrunk from a 122-unit marker to ~81 units long / 10 wide so it stops dwarfing the column;
      // nib point = hand + PEN_TIP (mirrored for the right hand), which cast.ts registers on the ink.
      const s = hx < 300 ? 1 : -1;
      p.band([[hx - s * 8 * u, hy - 22 * u], [hx + s * 5 * u, hy + 10 * u]], "#d42f2f", 4.2 * u, 1.6 * u, "round");
      p.poly([[hx + s * 2 * u, hy + 8 * u], [hx + s * 10 * u, hy + 11 * u],
              [hx + s * PEN_TIP.dx, hy + PEN_TIP.dy]], "#8c1f1f", 1.4 * u); // nib
      p.band([[hx - s * 6 * u, hy - 17 * u], [hx - s * 8 * u, hy - 22 * u]], "#f4efe0", 4.2 * u, 1.4 * u, "round"); // cap end
      p.ell(hx, hy, 6 * u, 5.2 * u, skin, 1.8 * u); // skin hand gripping it
    } else if (prop === "printout" && hx < 300 && !back) { // fanfold sheet held up in both hands (shot 5):
      // cream sheet, alphanumeric columns, the 6EQUJ5 column circled in red + handwritten Wow! beside it
      const sx0 = 218, sx1 = 382, sy0 = chin + 0.16 * HH, sy1 = chin + 0.86 * HH;
      p.poly([[sx0, sy0 + 6 * u], [sx1, sy0 - 4 * u], [sx1 - 4 * u, sy1], [sx0 + 4 * u, sy1 + 8 * u]], "#f8f3e2", 3 * u);
      const g = p.g;
      g.save(); g.fillStyle = "#4a4a58"; g.font = `bold ${Math.round(13 * u)}px monospace`; g.textAlign = "left";
      const rows = ["1  2  1  1  3", "2  1  1  2  1", "1  3  2  1  2", "6  E  Q  U  J  5", "2  1  1  1  2", "1  2  3  1  1"];
      rows.forEach((r, i) => g.fillText(r, sx0 + 22 * u, sy0 + (34 + i * 24) * u));
      g.restore();
      p.ell(sx0 + 82 * u, sy0 + 100 * u, 74 * u, 17 * u, null, 4.5 * u, 0, 360, -3); // red circle (ink ring below)
      p.arc(sx0 + 82 * u, sy0 + 100 * u, 74 * u, 17 * u, 0, 360, 4.5 * u, "#d42f2f");
      g.save(); g.fillStyle = "#d42f2f"; g.font = `bold italic ${Math.round(30 * u)}px Georgia, serif`;
      g.fillText("Wow!", sx0 + 96 * u, sy0 + 62 * u); g.restore();
      p.dot(hx, hy + 4 * u, 5.5 * u);
    } else if (prop === "torch" && hx > 300) { // diver hand torch: fat body, warm lens, grip hand over it
      const s = 1;
      p.band([[hx - 26 * u, hy + 6 * u], [hx + 20 * u, hy - 8 * u]], "#2e3440", 13 * u, 2.4 * u, "round");
      p.band([[hx + 12 * u, hy - 6 * u], [hx + 26 * u, hy - 10 * u]], "#f2c230", 16 * u, 2.4 * u, "round");
      p.ell(hx + 28 * u, hy - 11 * u, 5 * u, 9 * u, "#fff3b0", 2 * u);
      p.ell(hx - s * 2 * u, hy + 2 * u, 7.5 * u, 6.5 * u, o.gloves ?? skin, 2 * u);
    } else if (prop === "tray" && hx < 300) { // cook's tray with a lidded pot, carried flat on the left hand
      p.poly([[hx - 52 * u, hy - 6 * u], [hx + 52 * u, hy - 10 * u], [hx + 46 * u, hy + 2 * u], [hx - 46 * u, hy + 4 * u]], "#9aa4ae", 2.6 * u);
      p.poly([[hx - 30 * u, hy - 10 * u], [hx + 30 * u, hy - 12 * u], [hx + 26 * u, hy - 38 * u], [hx - 26 * u, hy - 36 * u]], "#c8d0d8", 2.6 * u);
      p.arc(hx, hy - 38 * u, 27 * u, 9 * u, 180, 360, 5 * u, "#8a949e");
      p.dot(hx, hy - 48 * u, 4.5 * u, "#2e3440");
      p.stroke(curve([hx - 12 * u, hy - 56 * u], [hx - 18 * u, hy - 72 * u], [hx - 10 * u, hy - 86 * u], 8), 3 * u, "rgba(240,248,255,0.9)"); // steam
      p.stroke(curve([hx + 10 * u, hy - 56 * u], [hx + 16 * u, hy - 70 * u], [hx + 8 * u, hy - 84 * u], 8), 3 * u, "rgba(240,248,255,0.9)");
      p.dot(hx, hy + 6 * u, 5.5 * u);
    } else if (prop === "letter") { // sealed royal letter held out
      p.poly([[hx - 34 * u, hy - 46 * u], [hx + 36 * u, hy - 36 * u], [hx + 34 * u, hy + 22 * u], [hx - 36 * u, hy + 12 * u]], "#f6ecd2", 2.8 * u);
      p.stroke([[hx - 34 * u, hy - 46 * u], [hx + 1 * u, hy - 12 * u], [hx + 36 * u, hy - 36 * u]], 2.2 * u, "#c9b48a");
      for (let i = 0; i < 3; i++) p.stroke([[hx - 24 * u, hy + (-2 + i * 9) * u], [hx + (24 - i * 6) * u, hy + (-5 + i * 9) * u]], 1.8 * u, "#8a7a62");
      p.ell(hx + 1 * u, hy - 8 * u, 9 * u, 9 * u, "#b03a3a", 2 * u); // wax seal
      p.dot(hx, hy + 10 * u, 5.5 * u);
    } else if (gesture === "photo" && (prop === "camera" || prop === "phone")) {
      if (hx < 300) { // left hand only: one big device centred at face height
        const cxp = 300, cyp = hc - 0.12 * HH;
        if (prop === "camera") {
          p.poly([[cxp - 30 * u, cyp - 20 * u], [cxp + 30 * u, cyp - 20 * u], [cxp + 30 * u, cyp + 18 * u], [cxp - 30 * u, cyp + 18 * u]], "#2e2a24", 3 * u);
          p.ell(cxp, cyp, 13 * u, 13 * u, "#9fd4ff", 3 * u); p.ell(cxp, cyp, 6 * u, 6 * u, "#1e3a4a", 0);
          p.ell(cxp + 20 * u, cyp - 13 * u, 5 * u, 5 * u, "#fff3b0", 2 * u); // flash window
          p.poly([[cxp - 12 * u, cyp - 28 * u], [cxp + 12 * u, cyp - 28 * u], [cxp + 9 * u, cyp - 20 * u], [cxp - 9 * u, cyp - 20 * u]], "#4a443a", 2.4 * u);
        } else {
          p.poly([[cxp - 17 * u, cyp - 30 * u], [cxp + 17 * u, cyp - 30 * u], [cxp + 17 * u, cyp + 24 * u], [cxp - 17 * u, cyp + 24 * u]], "#23202a", 3 * u);
          p.poly([[cxp - 12 * u, cyp - 24 * u], [cxp + 12 * u, cyp - 24 * u], [cxp + 12 * u, cyp + 16 * u], [cxp - 12 * u, cyp + 16 * u]], "#bfe2f2", 0);
          p.dot(cxp, cyp - 26 * u, 2.4 * u, "#9fd4ff");
        }
      }
      p.dot(hx, hy, 5.5 * u);
    } else if (prop === "phone") {
      p.poly([[hx - 8 * u, hy - 20 * u], [hx + 9 * u, hy - 19 * u], [hx + 8 * u, hy + 6 * u], [hx - 9 * u, hy + 5 * u]], "#23202a", 2 * u);
      p.poly([[hx - 5 * u, hy - 16 * u], [hx + 6 * u, hy - 15 * u], [hx + 5 * u, hy + 2 * u], [hx - 6 * u, hy + 1 * u]], "#9fd4ff", 0);
      p.dot(hx, hy + 6 * u, 5.5 * u);
    } else if (prop === "camera") { // 1961 box camera held up
      p.poly([[hx - 16 * u, hy - 16 * u], [hx + 16 * u, hy - 16 * u], [hx + 16 * u, hy + 10 * u], [hx - 16 * u, hy + 10 * u]], "#3a342c", 2.4 * u);
      p.ell(hx, hy - 3 * u, 8 * u, 8 * u, "#9fd4ff", 2.2 * u);
      p.ell(hx + 11 * u, hy - 12 * u, 3.5 * u, 3.5 * u, "#e8c45a", 1.5 * u);
      p.dot(hx - 14 * u, hy + 8 * u, 5.5 * u); p.dot(hx + 14 * u, hy + 8 * u, 5.5 * u);
    } else if (prop === "pen" && hx > 300) { // dip pen in the writing hand, nib down to the letter
      p.band([[hx - 4 * u, hy - 26 * u], [hx + 7 * u, hy + 9 * u]], "#4a3426", 3.4 * u, 1.4 * u, "round");
      p.poly([[hx + 3 * u, hy + 6 * u], [hx + 11 * u, hy + 7 * u], [hx + 7 * u, hy + 15 * u]], "#c9a84a", 1.4 * u);
      p.ell(hx, hy, 7 * u, 6 * u, skin, 2 * u); // skin hand, not an ink dot (QA r2: hands must read)
    } else if (prop === "chalk" && hx > 300) { // white chalk stick on the log slate, tip down-left to the chalk grid
      p.band([[hx + 10 * u, hy - 14 * u], [hx - 12 * u, hy + 10 * u]], "#f4f1e6", 7 * u, 2 * u, "round");
      p.ell(hx - 14 * u, hy + 12 * u, 4 * u, 3 * u, "#ffffff", 0); // chalk dust at the contact point
      p.ell(hx, hy, 7.5 * u, 6.5 * u, skin, 2 * u);
    } else if ((prop === "paper" || gesture === "write") && hx < 300 && !back) { // letter sheet under the steadying
      // hand (never in back view: there the writer faces the log slate, and a paper sheet would cover it)
      p.poly([[hx - 40 * u, hy - 8 * u], [hx + 52 * u, hy - 14 * u], [hx + 56 * u, hy + 30 * u], [hx - 36 * u, hy + 36 * u]], "#f8f1dc", 2.6 * u);
      for (let i = 0; i < 4; i++) p.stroke([[hx - 28 * u, hy + (0 + i * 8) * u], [hx + (38 - i * 7) * u, hy + (-4 + i * 8) * u]], 1.9 * u, "#8a7a62");
      p.dot(hx, hy + 4 * u, 5.5 * u);
    } else if (prop === "telescope" && hx > 300) { // brass telescope to the eye, tube pointing screen-right.
      // QA r2: f645's thin dark-brown tube dissolved under DOF blur — now fat, bright brass with a pale
      // objective lens and glint, so the segment past the head survives blur at thumbnail size.
      const ty = hy - 2 * u;
      p.poly([[hx - 10 * u, ty - 13 * u], [hx + 86 * u, ty - 17 * u], [hx + 86 * u, ty + 11 * u], [hx - 10 * u, ty + 13 * u]], "#c9973f", 3.2 * u);
      p.poly([[hx + 56 * u, ty - 16 * u], [hx + 86 * u, ty - 17 * u], [hx + 86 * u, ty + 11 * u], [hx + 56 * u, ty + 10 * u]], "#a87c2e", 2.4 * u);
      p.ell(hx + 87 * u, ty - 3 * u, 6.5 * u, 14.5 * u, "#bfe6ff", 2.6 * u);
      p.ell(hx + 89 * u, ty - 9 * u, 2.4 * u, 4.5 * u, "#ffffff", 0); // lens glint
      p.band([[hx + 18 * u, ty - 14 * u], [hx + 18 * u, ty + 13 * u]], "#4a3426", 7 * u, 1.6 * u);
      p.band([[hx + 42 * u, ty - 15 * u], [hx + 42 * u, ty + 12 * u]], "#4a3426", 6 * u, 1.6 * u);
      p.ell(hx, hy + 8 * u, 7.5 * u, 6.5 * u, skin, 2 * u);
    } else if (prop === "barrel" && hx < 300) { // small cask cradled at the chest (loading stores)
      const bx = 300, by = chin + 0.72 * HH;
      p.poly([[bx - 34 * u, by - 30 * u], [bx + 34 * u, by - 30 * u], [bx + 40 * u, by], [bx + 34 * u, by + 34 * u],
        [bx - 34 * u, by + 34 * u], [bx - 40 * u, by]], "#8a5f3a", 2.8 * u);
      for (const dy of [-22, 2, 26]) p.stroke([[bx - 38 * u, by + dy * u], [bx + 38 * u, by + dy * u]], 4.5 * u, "#3a3f4a");
      for (const dx of [-16, 0, 16]) p.stroke([[bx + dx * u, by - 29 * u], [bx + dx * 1.15 * u, by + 33 * u]], 1.8 * u, "#6e4a2c");
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    }
  }
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    p.dot(hx, hy, 5.5 * u);
  }
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  hatBehind(p, o, H, 300, hc, light, thick, ow, false);
  const hp = blobPts(300, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, 300, hc, light, seed, facing, false);
  const brim = o.hat === "widebrim" || o.hat === "fedora" || o.hat === "straw" || o.hat === "shako" || o.hat === "shako_tall" || o.hat === "tophat" || o.hat === "peaked";
  if (back) { // back/three-quarter: hair covers the face side, ears at the edges, nape above the collar line
    const hair = o.hair ?? "#4a3426", hx2 = 300 + 6 * u * facing;
    p.ell(hx2, hc + 10 * u, 0.44 * W, 0.46 * HH, hair, ow * 0.7);
    p.arc(hx2, hc + 16 * u, 0.3 * W, 0.3 * HH, 25, 155, 2.2 * u, shade(hair, 0.65));
    for (const s of [-1, 1]) p.ell(300 + s * 0.48 * W, hc + 8 * u, 7 * u, 10 * u, skin, 2.2 * u);
    if (o.hat === "bun") p.ell(300 - 30 * u, hc - H.b * 0.62, 15 * u, 14 * u, hair, ow * 0.8);
  } else faceFront(p, 300, hc, W, expr, facing, look, lid, brim, skin, o.moustache, o.build === "stout", o.beard, o.spectacles, opts.gaze ?? 0, o.glasses);
  if (!back) { helmetOn(p, o, 300, hc, W, HH, light, false); if (o.headset) headsetOn(p, 300, hc, W, HH, false); }
  p.rot = null;
  if (opts.submerge) p.g.restore();
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  gesture?: Gesture; prop?: Prop;
  /** run cycle: deeper lean, higher knee lift, pumping bent arms (pair with mode "march", stride ~1.6) */
  run?: boolean;
  /** extra lean in degrees (+ = forward), e.g. bracing against the ship's heel */
  lean?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
  /** writing-hand phase -1..1 for gesture "write" (chalk scratching on the log slate, shot 4) */
  write?: number;
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, expr = "neutral", mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1, gesture, run } = opts;
  const Bd = BUILD[o.build ?? "adult"], skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, sole = 975, ankY = sole - 4 * u;
  const thick = thickAngle(light), ow = 5 * u;
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = o.shorts ? mix(skin, INK, 0.22) : mix(o.pants, INK, 0.55);
  const farCol = o.shorts ? mix(skin, INK, 0.38) : mix(o.pants, INK, 0.75), footCol = o.boots;
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (mode === "march") {
    const S = 370 * stride, liftH = Math.max(22, (run ? 95 : 40) + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad(35 * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = (run ? 11 : 4) + 3 * Math.cos(2 * two * phase); // 7 deg at contact, 1 deg at passing (run: ~11-14)
    nearFwd = nL.x / (S / 2);
  } else if (mode === "push") {
    hipY = ankY - 0.87 * legLen;
    legs.push({ ank: [300 - 0.5 * legLen, ankY], pitch: rad(-8), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true });
    lean = 14 * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  lean += opts.lean ?? 0;
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    const shin = o.stockings ? mix(o.stockings, INK, L.near ? 0.35 : 0.5) : L.near ? nearCol : farCol;
    p.stroke([hp0, knee, L.ank], 5.8 * u, shin);
    if (o.shorts) p.stroke([hp0, knee, lerp2(knee, L.ank, 0.3)], 13 * u, mix(o.pants, INK, L.near ? 0.55 : 0.7));
    if (o.breeches) p.stroke([hp0, knee, lerp2(knee, L.ank, 0.2)], 11 * u, L.near ? nearCol : farCol);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      7.5 * u, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82));
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W * (o.loose ? 1.12 : 1), b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = o.bareArms ? mix(skin, INK, 0.22) : mix(o.jacket, INK, 0.5);
  const farArm = o.bareArms ? mix(skin, INK, 0.38) : mix(o.jacket, INK, 0.68);
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    near = [S, [(S[0] + hN[0]) / 2, (S[1] + hN[1]) / 2 + 0.06 * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - 4 * u, (S[1] + hN[1]) / 2 - 0.02 * HH], [hN[0] - 6 * u, hN[1] - 0.08 * HH]];
  } else if (gesture) {
    far = swingArm(rad(6));
    switch (gesture) {
      case "point": case "pointL": near = [S, [S[0] + 0.36 * HH, S[1] - 0.02 * HH], [S[0] + 0.78 * HH, S[1] - 0.24 * HH]]; break;
      case "raise": case "bothUp": near = [S, [S[0] + 0.2 * HH, S[1] - 0.34 * HH], [S[0] + 0.26 * HH, S[1] - 0.8 * HH]]; break;
      case "salute": near = [S, [S[0] + 0.3 * HH, S[1] + 0.02 * HH], [S[0] + 0.3 * HH, hc - 0.3 * HH]]; break;
      case "grip": near = [S, [S[0] + 0.3 * HH, S[1] + 0.36 * HH], [S[0] + 0.52 * HH, chin + 0.86 * HH]]; break;
      case "push": case "row": near = [S, [S[0] + 0.32 * HH, S[1] + 0.3 * HH], [S[0] + 0.66 * HH, chin + 0.6 * HH]]; break;
      case "hold": near = [S, [S[0] + 0.24 * HH, S[1] + 0.42 * HH], [S[0] + 0.44 * HH, chin + 0.62 * HH]]; break;
      case "horror": near = [S, [S[0] + 0.34 * HH, S[1] + 0.2 * HH], [300 + 40 * u, hc + 12 * u]]; break;
      case "photo": near = [S, [S[0] + 0.34 * HH, S[1] - 0.08 * HH], [S[0] + 0.3 * HH, hc - 0.08 * HH]]; break;
      case "clap": near = [S, [S[0] + 0.32 * HH, S[1] + 0.3 * HH], [S[0] + 0.58 * HH, chin + 0.52 * HH]]; break;
      case "write": { const w = opts.write ?? 0; // QA r2 log-slate pose: BOTH hands reach forward to the slate —
        // near hand chalking at chest height (chin+0.72HH = slate-centre height at cast scale), far hand
        // steadying the slate edge; scratch phase jitters the chalk hand along the chalk line
        near = [S, [S[0] + 0.3 * HH, S[1] + 0.36 * HH],
          [S[0] + (0.54 + 0.035 * w) * HH, chin + 0.72 * HH + Math.abs(w) * 0.02 * HH]];
        far = [S, [S[0] + 0.27 * HH, S[1] + 0.38 * HH], [S[0] + 0.45 * HH, chin + 0.82 * HH]];
        break; }
      case "cradle": near = [S, [S[0] + 0.3 * HH, S[1] + 0.38 * HH], [S[0] + 0.5 * HH, chin + 0.82 * HH]]; break;
      case "call": near = [S, [S[0] + 0.34 * HH, S[1] + 0.12 * HH], [300 + 42 * u, hc + 22 * u]]; break;
      case "telescope": // QA r2: near hand at the eye (faceSide eye = 300+31u, hc), far hand up under the tube
        // supporting it — two hands on a long tube is what reads "telescope" in profile at thumbnail size
        near = [S, [S[0] + 0.32 * HH, S[1] - 0.06 * HH], [300 + 33 * u, hc + 4 * u]];
        far = [S, [S[0] + 0.36 * HH, S[1] + 0.1 * HH], [300 + 62 * u, hc + 12 * u]];
        break;
      case "shield": near = [S, [S[0] + 0.34 * HH, S[1] - 0.16 * HH], [300 + 44 * u, hc - 0.4 * HH]]; break;
      case "scan": case "circle": case "type": { const w = opts.write ?? 0; // both hands forward onto the desk sheet
        near = [S, [S[0] + 0.3 * HH, S[1] + 0.36 * HH],
          [S[0] + (0.56 + 0.04 * (gesture === "circle" ? Math.sin(clamp(w, 0, 1) * Math.PI * 2) : w)) * HH,
           chin + 0.66 * HH - (gesture === "circle" ? Math.cos(clamp(w, 0, 1) * Math.PI * 2) * 0.05 * HH : 0)]];
        far = [S, [S[0] + 0.27 * HH, S[1] + 0.38 * HH], [S[0] + 0.46 * HH, chin + 0.74 * HH]];
        break; }
      case "holdSheet": near = [S, [S[0] + 0.28 * HH, S[1] + 0.34 * HH], [S[0] + 0.5 * HH, chin + 0.52 * HH]];
        far = [S, [S[0] + 0.25 * HH, S[1] + 0.36 * HH], [S[0] + 0.44 * HH, chin + 0.6 * HH]]; break;
      case "pray": near = [S, [S[0] + 0.3 * HH, S[1] + 0.4 * HH], [S[0] + 0.42 * HH, chin + 0.58 * HH]];
        far = [S, [S[0] + 0.27 * HH, S[1] + 0.42 * HH], [S[0] + 0.4 * HH, chin + 0.64 * HH]]; break;
      case "torch": near = [S, [S[0] + 0.34 * HH, S[1] + 0.28 * HH], [S[0] + 0.72 * HH, chin + 0.44 * HH]]; break;
    }
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = mode === "march" ? swingArm(rad(30) * nearFwd) : swingArm(0); }
  else if (run) {
    const pump = (fwd: number): [P2, P2, P2] => {
      const e: P2 = [S[0] + Math.sin(rad(50) * fwd) * aLen * 0.48, S[1] + Math.cos(rad(50) * fwd) * aLen * 0.48];
      return [S, e, [e[0] + 0.38 * HH, e[1] - 0.32 * HH + fwd * 0.18 * HH]];
    };
    near = pump(-nearFwd); far = pump(nearFwd);
  } else { near = swingArm(rad(-30) * nearFwd); far = mode === "march" ? swingArm(rad(30) * nearFwd) : null; }
  if (far) { p.stroke(curve(far[0], far[1], far[2]), 5.2 * u, farArm); p.dot(far[2][0], far[2][1], 5.5 * u); }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash && o.sashDiag) p.band([[tcx - 0.8 * T.a, chin + 0.06 * HH], [tcx + 0.9 * T.a, torsoBot - 0.2 * HH]], o.sash, 0.16 * HH, 1.8 * u);
    else if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (o.trim) for (let i = 0; i < 3; i++) { const y = chin + 0.3 * HH + i * 0.24 * HH;
      p.band([[tcx - 0.6 * T.a, y], [tcx + 0.8 * T.a, y]], o.trim, 2.6 * u, 0.7 * u); }
    if (o.apron) p.poly([[tcx + 0.1 * T.a, chin + 0.5 * HH], [tcx + 0.95 * T.a, chin + 0.55 * HH],
      [tcx + 1.05 * T.a, torsoBot + 0.3 * HH], [tcx + 0.15 * T.a, torsoBot + 0.28 * HH]], o.apron, 0);
    if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  p.inkRing(tp, ow, thick);
  if (o.frock && mode !== "swing") { const tail: P2[] = [[tcx - 0.85 * T.a, torsoBot - 0.36 * HH], [tcx + 0.55 * T.a, torsoBot - 0.32 * HH],
      [tcx + 0.3 * T.a, torsoBot + 0.5 * HH], [tcx - 0.95 * T.a, torsoBot + 0.54 * HH]];
    p.gradFill(tail, shade(o.jacket, 0.92), mul(o.jacket, SH_CLOTH), light); p.poly(tail, null, ow * 0.8); }
  if (o.backpack) p.poly([[tcx - 1.25 * T.a, chin + 0.16 * HH], [tcx - 0.55 * T.a, chin + 0.16 * HH],
    [tcx - 0.5 * T.a, torsoBot - 0.14 * HH], [tcx - 1.2 * T.a, torsoBot - 0.14 * HH]], o.backpack, 2.4 * u);
  if (o.shawl) { const sh2: P2[] = [[tcx - 0.95 * T.a, chin + 0.08 * HH], [tcx + 0.95 * T.a, chin + 0.14 * HH], [tcx + 0.3 * T.a, chin + 0.8 * HH]];
    p.gradFill(sh2, o.shawl, mul(o.shawl, SH_CLOTH), light); p.poly(sh2, null, ow * 0.8); }
  if (o.neckerchief) { const nk: P2[] = [[tcx - 0.5 * T.a, chin], [tcx + 0.75 * T.a, chin + 0.04 * HH], [tcx + 0.45 * T.a, chin + 0.42 * HH]];
    p.gradFill(nk, o.neckerchief, mul(o.neckerchief, SH_CLOTH), light); p.poly(nk, null, ow * 0.7); }
  if (o.collar) { // falling collar flap behind + over the shoulder
    const flap: P2[] = [[tcx - 0.95 * T.a, chin - 0.04 * HH], [tcx + 0.55 * T.a, chin + 0.02 * HH],
      [tcx + 0.4 * T.a, chin + 0.34 * HH], [tcx - 0.8 * T.a, chin + 0.3 * HH]];
    p.gradFill(flap, o.collar, mul(o.collar, SH_CLOTH), light); p.poly(flap, null, ow * 0.75);
  }
  if (o.dress && mode !== "swing") { // skirt flare over the legs (side view)
    const sk: P2[] = [[tcx - 0.75 * T.a, torsoBot - 0.34 * HH], [tcx + 0.8 * T.a, torsoBot - 0.34 * HH],
      [tcx + 1.2 * T.a, sole - 0.3 * HH], [tcx - 1.15 * T.a, sole - 0.3 * HH]];
    p.gradFill(sk, o.dress, mul(o.dress, SH_CLOTH), light); p.poly(sk, null, ow * 0.8);
    if (o.apron) p.poly([[tcx + 0.25 * T.a, torsoBot - 0.3 * HH], [tcx + 0.85 * T.a, torsoBot - 0.3 * HH],
      [tcx + 1.15 * T.a, sole - 0.38 * HH], [tcx + 0.3 * T.a, sole - 0.38 * HH]], o.apron, ow * 0.6);
  }
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  // story-prop arms (writing / telescope) get an ink under-stroke so the arm separates from the torso —
  // in QA r2 stills the arm vanished into the coat and only the hand showed
  if (gesture === "write" || gesture === "telescope" || gesture === "scan" || gesture === "circle")
    p.stroke(curve(near[0], near[1], near[2]), (o.loose ? 7 : 5.2) * u + 3.2 * u, INK);
  p.stroke(curve(near[0], near[1], near[2]), (o.loose ? 7 : 5.2) * u, armCol);
  if (opts.prop === "letter") { const [hx, hy] = near[2];
    p.poly([[hx - 6 * u, hy - 26 * u], [hx + 30 * u, hy - 20 * u], [hx + 28 * u, hy + 8 * u], [hx - 8 * u, hy + 2 * u]], "#f6ecd2", 2.4 * u);
    p.ell(hx + 12 * u, hy - 8 * u, 6 * u, 6 * u, "#b03a3a", 1.8 * u);
  } else if (opts.prop === "telescope") { const [hx, hy] = near[2];
    // QA r2: long fat bright-brass tube from the eye (hx ~ eye x) to the card edge, slight upward aim,
    // pale objective + glint, dark grip bands — must survive DOF blur and read at thumbnail size (f645)
    const ty = hy - 6 * u; // tube axis at eye height, objective a touch higher
    p.poly([[hx - 8 * u, ty - 12 * u], [hx + 84 * u, ty - 19 * u], [hx + 84 * u, ty + 8 * u], [hx - 8 * u, ty + 12 * u]], "#c9973f", 3.2 * u);
    p.poly([[hx + 54 * u, ty - 17 * u], [hx + 84 * u, ty - 19 * u], [hx + 84 * u, ty + 8 * u], [hx + 54 * u, ty + 9 * u]], "#a87c2e", 2.4 * u);
    p.ell(hx + 85 * u, ty - 6 * u, 6.5 * u, 14 * u, "#bfe6ff", 2.6 * u);
    p.ell(hx + 87 * u, ty - 12 * u, 2.4 * u, 4.5 * u, "#ffffff", 0); // lens glint
    p.band([[hx + 16 * u, ty - 13 * u], [hx + 16 * u, ty + 12 * u]], "#4a3426", 7 * u, 1.6 * u);
    p.band([[hx + 40 * u, ty - 15 * u], [hx + 40 * u, ty + 11 * u]], "#4a3426", 6 * u, 1.6 * u);
    p.ell(hx + 62 * u, ty + 12 * u, 7 * u, 6 * u, skin, 2 * u); // far hand cradling the tube underside
  } else if (opts.prop === "chalk") { const [hx, hy] = near[2];
    // white chalk stick angled down-forward, tip past the hand toward the slate face + dust at contact
    p.band([[hx - 12 * u, hy - 16 * u], [hx + 16 * u, hy + 12 * u]], "#f4f1e6", 7.5 * u, 2 * u, "round");
    p.ell(hx + 19 * u, hy + 15 * u, 4.5 * u, 3.5 * u, "#ffffff", 0);
  } else if (opts.prop === "redpen") { const [hx, hy] = near[2];
    p.band([[hx + 12 * u, hy - 32 * u], [hx - 8 * u, hy + 13 * u]], "#d42f2f", 6.5 * u, 2 * u, "round");
    p.poly([[hx - 12 * u, hy + 9 * u], [hx - 3 * u, hy + 16 * u], [hx - 10 * u, hy + 21 * u]], "#8c1f1f", 1.6 * u);
  } else if (opts.prop === "printout") { const [hx, hy] = near[2];
    p.poly([[hx - 4 * u, hy - 62 * u], [hx + 58 * u, hy - 52 * u], [hx + 54 * u, hy + 30 * u], [hx - 8 * u, hy + 22 * u]], "#f8f3e2", 2.8 * u);
    for (let i = 0; i < 5; i++) p.stroke([[hx + 6 * u, hy + (-42 + i * 15) * u], [hx + 46 * u, hy + (-38 + i * 15) * u]], 2 * u, "#8a8a98");
    p.arc(hx + 26 * u, hy - 2 * u, 24 * u, 9 * u, 0, 360, 3.6 * u, "#d42f2f");
  } else if (opts.prop === "pen") { const [hx, hy] = near[2];
    p.band([[hx - 4 * u, hy - 26 * u], [hx + 7 * u, hy + 9 * u]], "#4a3426", 3.4 * u, 1.4 * u, "round");
  } else if (opts.prop === "phone" || opts.prop === "camera") { const [hx, hy] = near[2];
    p.poly([[hx - 9 * u, hy - 22 * u], [hx + 10 * u, hy - 21 * u], [hx + 9 * u, hy + 5 * u], [hx - 10 * u, hy + 4 * u]], "#23202a", 2 * u);
    p.ell(hx, hy - 9 * u, 5 * u, 5 * u, "#9fd4ff", 1.6 * u);
  }
  // skin hand when it holds the story prop (telescope / chalk / pen): an ink dot vanished in QA r2 stills
  if (opts.prop === "telescope" || opts.prop === "chalk" || opts.prop === "pen" || opts.prop === "redpen" || gesture === "write" || gesture === "scan" || gesture === "circle")
    p.ell(near[2][0], near[2][1], 7.5 * u, 6.5 * u, skin, 2 * u);
  else if (o.gloves) p.ell(near[2][0], near[2][1], 7.5 * u, 6.5 * u, o.gloves, 2 * u);
  else p.dot(near[2][0], near[2][1], 5.5 * u);
  // ---- head ----
  const hx = 300 + 4 * u;
  hatBehind(p, o, H, hx, hc, light, thick, ow, true);
  const hp = blobPts(hx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  hatOn(p, o, hp, H, hx, hc, light, seed, 1, true);
  const brim = o.hat === "widebrim" || o.hat === "fedora" || o.hat === "straw" || o.hat === "shako" || o.hat === "shako_tall" || o.hat === "tophat" || o.hat === "peaked";
  faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout", o.beard, o.spectacles, o.glasses);
  helmetOn(p, o, hx, hc, W, HH, light, true);
  if (o.headset) headsetOn(p, hx, hc, W, HH, true);
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** four-point twinkle star on a 300 x 300 canvas; t in 0..1 (6EQUJ5 find / circle complete) */
export const fxSparkle = (p: Pen, t: number, col = "#ffe9a8") => {
  const c = 150, r = 30 + 95 * Math.sin(Math.min(1, t) * Math.PI), w = r * 0.22;
  p.poly([[c, c - r], [c + w, c - w], [c + r, c], [c + w, c + w], [c, c + r], [c - w, c + w], [c - r, c], [c - w, c - w]], col, 5);
  p.ell(c, c, w * 0.9, w * 0.9, WHITE, 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** rising bubble cluster on a 300 x 420 canvas; t in 0..1 loops, seed varies the column.
 *  Pale rim + white glint so bubbles read against near-black water without becoming snow. */
export const fxBubbles = (p: Pen, t: number, seed = 0) => {
  for (let i = 0; i < 9; i++) {
    const ph = (t + rnd(seed + 3, i) * 0.9 + i * 0.13) % 1;
    const x = 70 + rnd(seed + 5, i) * 160 + 22 * Math.sin(ph * 9 + i * 2.1);
    const y = 400 - ph * 380, r = (7 + rnd(seed + 7, i) * 15) * (0.7 + 0.5 * ph);
    const a = Math.sin(Math.min(1, ph * 1.15) * Math.PI);
    p.ell(x, y, r, r * 1.08, `rgba(170,220,245,${(0.16 * a).toFixed(3)})`, 0);
    p.arc(x, y, r, r * 1.08, 0, 360, 3.2, `rgba(215,242,255,${(0.85 * a).toFixed(3)})`);
    p.arc(x, y, r * 0.62, r * 0.62, 195, 265, 3.4, `rgba(255,255,255,${(0.95 * a).toFixed(3)})`);
  }
};

/** soft radial glow on a 300 x 300 canvas (torch head / memorial light halo); col = rgb triplet string */
export const fxGlow = (p: Pen, col = "255,230,160", k = 1) => {
  const g = p.g, gr = g.createRadialGradient(150, 150, 0, 150, 150, 150);
  gr.addColorStop(0, `rgba(${col},${(0.85 * k).toFixed(3)})`);
  gr.addColorStop(0.35, `rgba(${col},${(0.32 * k).toFixed(3)})`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, 300, 300);
};

/** torch beam cone on an 800 x 400 canvas, apex at left-centre opening to the right; soft card.
 *  Cast rotates it (rot ~ PI points it screen-left, toward Harrison in the dark). */
export const fxTorchCone = (p: Pen, k = 1) => {
  const g = p.g, gr = g.createLinearGradient(30, 0, 790, 0);
  gr.addColorStop(0, `rgba(255,240,190,${(0.5 * k).toFixed(3)})`);
  gr.addColorStop(0.55, `rgba(255,232,170,${(0.16 * k).toFixed(3)})`);
  gr.addColorStop(1, "rgba(255,232,170,0)");
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(30, 188); g.lineTo(790, 26); g.lineTo(790, 374); g.lineTo(30, 212); g.closePath(); g.fill();
  for (let i = 0; i < 14; i++) { // marine snow caught in the beam
    const x = 90 + rnd(21, i) * 640, spread = 12 + (x / 800) * 150;
    p.dot(x, 200 + (rnd(23, i) - 0.5) * 2 * spread, 2.6, `rgba(255,250,230,${(0.5 * k).toFixed(3)})`);
  }
};

/** THE HAND (hook + shot 8): Harrison's forearm reaching out of darkness on an 800 x 460 canvas.
 *  Arm enters from the left edge (darkness), big readable hand at right; grab 0 = fingers open,
 *  reaching; grab 1 = fingers curled shut around the diver's arm (drawn as the orange sleeve band
 *  the fingers wrap over, so the grip reads at thumbnail size). Pale rim light on top edges only —
 *  a living hand in torchlight, never gore. */
export const fxGrabArm = (p: Pen, grab: number, skin = HARRISON_SKIN) => {
  const g = clamp(grab, 0, 1), lit = mix(skin, "#ffd9a8", 0.38), mid = mix(skin, INK, 0.18);
  const wrist: P2 = [520, 238], elbow: P2 = [250, 272];
  // forearm: tapered, thick at the dark edge, narrowing to the wrist
  p.poly([[-30, 168], [250, 196], [wrist[0], wrist[1] - 44], [wrist[0] + 6, wrist[1] + 46],
    [240, 348], [-30, 392]], mid, 13);
  p.stroke(curve([-20, 196], [240, 216], [wrist[0] - 6, wrist[1] - 38], 10), 15, lit); // torch rim along the top
  p.stroke(curve([-20, 360], [230, 330], [wrist[0] - 4, wrist[1] + 38], 10), 10, mix(skin, INK, 0.45));
  // diver's orange sleeve the hand closes on (vertical band at the grip point)
  p.poly([[624, 82], [676, 90], [672, 384], [620, 376]], "#b44a16", 12);
  p.stroke([[632, 98], [628, 366]], 8, "#e88a4a");
  p.stroke([[664, 104], [660, 372]], 8, mix("#b44a16", INK, 0.4));
  // palm
  const palm = blobPts(566, 238, { a: 74, b: 66, nTop: 2.1, nBot: 2.4, egg: -0.06, asym: 0.05, rot: rad(-8), noise: 0.01, seed: 4 });
  p.shadedFill(palm, skin, mix(skin, INK, 0.42), rad(-115), 74, 0.4);
  p.inkRing(palm, 12, rad(65));
  // four fingers: open = reaching past the sleeve; shut = curled back over it, fingertips gripping
  for (let i = 0; i < 4; i++) {
    const fy = 176 + i * 42, len = 128 - Math.abs(i - 1.5) * 16;
    const tip: P2 = [612 + len * (1 - g) + 34 * g, fy + 10 + g * 52];
    const knuckle: P2 = [636 + len * 0.42 * (1 - g * 0.55), fy - 8 + g * 14];
    const base: P2 = [612, fy + 6];
    p.line([base, knuckle, tip], mid, 30 - i * 1.5);
    p.stroke(curve(base, [knuckle[0], knuckle[1] - 13], [tip[0] - 4, tip[1] - 12], 8), 7, lit);
    p.ell(tip[0], tip[1], 15, 13, skin, 7); // fingertip pad
  }
  // thumb wrapping from below
  const thTip: P2 = [600 + 66 * (1 - g) + 16 * g, 356 - g * 66];
  p.line([[540, 302], [596, 352], thTip], mid, 34);
  p.ell(thTip[0], thTip[1], 16, 14, skin, 7);
  p.stroke(curve([548, 288], [600, 332], [thTip[0] - 6, thTip[1] - 10], 8), 7, lit);
};

/** one memorial light on a 160 x 160 canvas: small warm star with a halo (shot 11, eleven of them) */
export const fxMemorial = (p: Pen, k = 1) => {
  fxGlowAt(p, 80, 80, 78, "255,214,150", k);
  const r = 26 * (0.6 + 0.4 * k), w = r * 0.2;
  p.poly([[80, 80 - r], [80 + w, 80 - w], [80 + r, 80], [80 + w, 80 + w], [80, 80 + r], [80 - w, 80 + w], [80 - r, 80], [80 - w, 80 - w]],
    `rgba(255,238,200,${(0.95 * k).toFixed(3)})`, 0);
  p.dot(80, 80, 5.5, "#fffaf0");
};
const fxGlowAt = (p: Pen, cx: number, cy: number, r: number, col: string, k: number) => {
  const g = p.g, gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
  gr.addColorStop(0, `rgba(${col},${(0.8 * k).toFixed(3)})`);
  gr.addColorStop(0.4, `rgba(${col},${(0.28 * k).toFixed(3)})`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
};

/** cold breath puff on a 300 x 200 canvas; t in 0..1 (air-pocket shots, visible in the torch gloom) */
export const fxBreath = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const ph = clamp(t * 1.3 - i * 0.1, 0, 1), x = 60 + ph * 170 + i * 9, y = 104 - ph * 26 + (i % 2) * 12;
    p.ell(x, y, 20 + ph * 42, 14 + ph * 26, `rgba(215,238,250,${(0.34 * Math.sin(ph * Math.PI)).toFixed(3)})`, 0);
  }
};
