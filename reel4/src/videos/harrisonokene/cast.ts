// Harrison Okene cast as lit flat sprites in the 3D world (reel4, 2013). Each frame every character asks
// for a drawing (a key + a draw call); the pool keeps one canvas per distinct drawing. Characters are
// yaw-only bean-head billboards shaded by cardShade() (scene tint, bright floor, side gradient toward the
// sun, painted crescent in the drawing); standing ones on dry ground get a soft multiply contact blob.
// Effects are unlit cards. Cards, effects and blobs live on the NOINK layer so the world ink pass never
// outlines their quads.
//
// Staging contract: stage(id, t, state, cam), t absolute seconds, state = OkeneState from story.ts
// {scene, roll, flood, waterY, torch, grab, reach, pray, dayFrac, rescue, chamber}; 11 shots, frames
// 0-150-390-780-1110-1290-1650-1950-2370-2460-2730-3120 (104 s). Sets along x, camera side -x, z lateral
// (screen-right = +z): wreck 0, sea/deck 200, cabin 400 (floor y=0, waterline y=1.1), control 600,
// chamber 800, ending 1000. Encounter staging (story): diver screen-left at z=-1.1 facing +z into the
// dark hull opening, grip point (0, 1.65, 0). The hand-grab (shots 1 + 8) is one big fxGrabArm card timed
// by state.grab: forearm lunging out of the darkness, fingers closing over the diver's orange sleeve.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, officeWorker,
  HARRISON_COOK, HARRISON_WATER, HARRISON_DARK, HARRISON_CHAMBER, HARRISON_END,
  DIVER_ORANGE, DIVER_YELLOW, COLBY, MEDIC, crew,
  fxBurst, fxStars, fxShadow, fxContact, fxSplash,
  fxBubbles, fxGlow, fxTorchCone, fxGrabArm, fxMemorial, fxBreath,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, SHOTS, V3, smooth, clamp01, OkeneState,
  WRECK_X, SEA_X, CABIN_X, CONTROL_X, CHAMBER_X, END_X, DECK_Y, shipPoint,
} from "./story";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // legacy template export, kept for world compat
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its
 *  silhouette when world.ts says so. Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame).
    // No deskCrop cards in this reel, so the head/torso zone offset stays 0.
    this.mesh.onBeforeRender = (r) => {
      const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920;
      CARD_K.uVShift.value = 0;
    };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (glow, bubbles) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false;
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };
export type Stage = { places: Place[]; fx: FxPlace[] };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** defensive read of a state field (story owns the envelopes; a missing field must never NaN a card) */
const num = (v: unknown, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);
/** head-shape seed: 7 shapes, so people in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1080 x 1920 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- set centres (story/world contract, imported from story.ts) ----------------
export { WRECK_X, SEA_X, CABIN_X, CONTROL_X, CHAMBER_X, END_X };
export const CABIN_WATER_Y = 1.1; // air-pocket waterline; cabin floor y=0, ceiling y=2.6

// ---------------- cast (one Who per person; Harrison keeps one head seed across outfits) ----------------
type Who = { i: number; o: Outfit; okey: string };
const HAR_COOK: Who = { i: 701, o: HARRISON_COOK, okey: "harCook" };
const HAR_WATER: Who = { i: 701, o: HARRISON_WATER, okey: "harWater" };
const HAR_DARK: Who = { i: 701, o: HARRISON_DARK, okey: "harDark" };
const HAR_CHAM: Who = { i: 701, o: HARRISON_CHAMBER, okey: "harCham" };
const HAR_END: Who = { i: 701, o: HARRISON_END, okey: "harEnd" };
const DIVER1: Who = { i: 702, o: DIVER_ORANGE, okey: "diverOrange" };
const DIVER2: Who = { i: 703, o: DIVER_YELLOW, okey: "diverYellow" };
const COL: Who = { i: 704, o: COLBY, okey: "colby" };
const MED: Who = { i: 705, o: MEDIC, okey: "medic" };
const CREW: Who[] = [0, 1, 2].map((v) => ({ i: 710 + v, o: crew(v), okey: `crew${v}` }));
const COLLEAGUE: Who = { i: 720, o: officeWorker(2), okey: "colleague" };
const DIVER_DECK: Who = { i: 702, o: { ...DIVER_ORANGE, helmet: undefined, hose: undefined }, okey: "diverDeck" }; // helmet off, ending

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: string = "night";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

// ---------------- life: blinks and reaction timing ----------------
/** expression/action changes land 0-3 frames before the narration event */
const LEAD = 2 / FPS;
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number,
  view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing card on dry ground (deck / control / chamber / ending shore):
 *  tight multiply contact pool + a lighter tail away from the sun outdoors. Never underwater. */
const CONTACT: Record<string, [number, number, number]> = {
  night: [0.16, 0.18, 0.34], dusk: [0.24, 0.2, 0.33], day: [0.3, 0.3, 0.36], sea: [0.3, 0.3, 0.36],
  deck: [0.3, 0.3, 0.36], office: [0.3, 0.22, 0.24], control: [0.3, 0.22, 0.24], chamber: [0.3, 0.26, 0.26],
  warm: [0.3, 0.22, 0.24], cloud: [0.22, 0.24, 0.36], search: [0.18, 0.2, 0.34], ending: [0.2, 0.22, 0.36], final: [0.2, 0.22, 0.36],
};
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if ((LNAME === "dusk" || LNAME === "sea" || LNAME === "deck" || LNAME === "day") && k > 0.75) {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME] ?? CONTACT.night, k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- staging anchors (for WORLD / STORY alignment; report any move) ----------------
// Cabin: Harrison card y=0.18 at scale 1.05, submerge cut design 560 -> cut world y ~= 1.12 (waterline 1.1),
// head centre ~= 1.69, bothUp hands ~= y 1.85 at z +-0.40: the pipe he holds should run along z at
// (CABIN_X, 1.85, 0). Wreck hook: diver mirrored (torch arm screen-left), hand/forearm at z ~= 0.1,
// y ~= 1.53; grab-arm grip point lands z ~= 0.16, y 1.52 at grab=1. Chamber: Harrison seated centre
// (porthole), medic standing screen-right outside. Ending: Harrison back-view screen-left, the eleven
// memorial lights arc screen-right/above him at END_X+3 (beyond him, over the sea).
export const ANCHORS = {
  wreck: { // encounter point (0, 1.65, 0): diver screen-left facing +z into the dark opening at z~+0.9
    diver: [WRECK_X, 0.6, -1.1] as V3, diverScale: 1.18,
    harrisonDark: [WRECK_X + 0.4, 0.15, 1.75] as V3,
    grabGrip: [WRECK_X - 0.25, 1.65, 0] as V3,
  },
  sea: { // deck DECK_Y=1.6; Harrison by the galley door (200.8, 1.6, 2.5)
    deckY: DECK_Y, harrison: [SEA_X + 0.8, DECK_Y, 2.5] as V3,
    crew: [[SEA_X + 0.6, DECK_Y, -1.8], [SEA_X + 1.2, DECK_Y, 5.2]] as V3[],
  },
  cabin: { // hero spot (400.6, waterline, 0.4), head centre ~y1.55; pipe along z over his hands
    floorY: 0, waterY: CABIN_WATER_Y, harrison: [CABIN_X + 0.6, 0.04, 0.4] as V3, harrisonScale: 1.05,
    pipe: [CABIN_X + 0.6, 1.67, 0.4] as V3,
  },
  control: { floorY: 0, colby: [CONTROL_X + 1, 0, 0.3] as V3, colleague: [CONTROL_X + 1.4, 0, 2.1] as V3 },
  chamber: { // round window centred (798.9, 1.6, 0): Harrison's seated face lands exactly there
    floorY: 0, harrison: [CHAMBER_X, 0.28, 0] as V3, harrisonScale: 1.08,
    medic: [CHAMBER_X - 1.7, 0, 1.12] as V3,
  },
  ending: { harrison: [END_X + 0.6, 0, 0] as V3, diver: [END_X + 0.6, 0, 1.15] as V3, lights: [END_X + 3, 3.0, 0.4] as V3, lightCount: 11 },
};

type Ctx = { id: number; t: number; lt: number; dur: number; u: number; state: OkeneState; cam: CamInfo; out: Stage; swaps: number[] };

const put = (c: Ctx, who: Who, x: number, y: number, z: number, fo: FrontOpts,
  opt: { scale?: number; view?: { side: boolean; mirror: boolean }; so?: SideOpts; blobK?: number; roll?: number; mirror?: boolean } = {}) => {
  const scale = opt.scale ?? 1.05;
  const p = person(c.cam, who, x, y, z, opt.view ?? { side: false, mirror: false },
    { blink: lidAt(c.t, who.i, c.swaps), ...fo }, opt.so ?? {}, scale);
  if (opt.roll) p.roll = opt.roll;
  if (opt.mirror) p.mirror = true;
  c.out.places.push(p);
  if (opt.blobK) blob(c.out, x, y, z, scale, opt.blobK);
  return p;
};

// ---------------- shared fx ----------------
const bubbles = (c: Ctx, x: number, y: number, z: number, seed: number, w = 0.85, rate = 0.34) => {
  const ph = q((c.t * rate + seed * 0.37) % 1, 40);
  c.out.fx.push({ key: `bub${seed}|${ph}`, cw: 300, ch: 420, draw: (p) => fxBubbles(p, ph, seed),
    x, y, z, w, h: w * 1.4, soft: true });
};
const glow = (c: Ctx, x: number, y: number, z: number, size: number, k: number, col = "255,230,160") => {
  const kk = q(clamp01(k), 20);
  if (kk <= 0.02) return;
  c.out.fx.push({ key: `glow|${col}|${kk}`, cw: 300, ch: 300, draw: (p) => fxGlow(p, col, kk),
    x, y, z, w: size, h: size, soft: true });
};
/** torch beam: apex at (x,y,z) opening toward screen-left (dir=-1) or screen-right (dir=1), slight droop */
const cone = (c: Ctx, x: number, y: number, z: number, dir: -1 | 1, len: number, k: number, droop = 0.1) => {
  const kk = q(clamp01(k), 20);
  if (kk <= 0.02) return;
  c.out.fx.push({ key: `cone|${kk}`, cw: 800, ch: 400, draw: (p) => fxTorchCone(p, kk),
    x, y, z: z + (dir * len) / 2, w: len, h: len * 0.5, rot: dir < 0 ? Math.PI - droop : droop, soft: true });
};
/** the big grab arm: grip point (canvas ~81% x, 52% y) lands on (gx, gy, gz) at grab=1; before that the
 *  whole arm is retracted toward the darkness (screen-left) with fingers open. */
const grabArm = (c: Ctx, gx: number, gy: number, gz: number, grab: number, w = 2.95) => {
  // arm reaches -z out of the hull opening (screen-right darkness): canvas mirrored, grip at ~19% x
  const g = clamp01(grab), h = w * (460 / 800), gg = q(g, 30);
  const cz = gz + 0.31 * w + (1 - g) * 1.05, cy = gy + 0.02 * h; // retracted deep in the dark until the snap
  c.out.fx.push({ key: `grabR|${gg}`, cw: 800, ch: 460,
    draw: (p) => { p.g.save(); p.g.translate(800, 0); p.g.scale(-1, 1); fxGrabArm(p, gg); p.g.restore(); },
    x: gx - 0.38, y: cy, z: cz, w, h, rot: 0.04 });
};
const breath = (c: Ctx, x: number, y: number, z: number, period = 2.4, dir: -1 | 1 = 1) => {
  const ph = q(((c.t / period) % 1 + 1) % 1, 30);
  if (ph > 0.75) return;
  c.out.fx.push({ key: `breath|${ph}`, cw: 300, ch: 200, draw: (p) => fxBreath(p, ph),
    x, y, z: z + dir * 0.28, w: 0.72, h: 0.48, rot: dir < 0 ? Math.PI : 0, soft: true });
};
const bob = (c: Ctx, amp = 0.035, rate = 0.9, ph = 0) => q(Math.sin(c.t * rate + ph) * amp, 60);

/** roll from story: radians, but tolerate degrees if a value arrives large */
const rollRad = (v: unknown) => { const r = num(v); return clamp(Math.abs(r) > 1.6 ? (r * Math.PI) / 180 : r, -1.25, 1.25); };

// ---------------- per-shot staging (11 shots; max ~4 actors, cap ~25) ----------------
// Shot 1 HOOK (0-5s): wreck darkness, encounter point (0, 1.65, 0). Diver screen-left (orange,
// helmet lamp + hand torch) faces +z into the dark hull opening; Harrison is only a faint head/shoulder
// in that opening until his arm comes out of the black and grabs the diver's forearm at 3.5 s
// (state.grab snaps). Diver freezes, shock; torch flickers; bubbles burst.
const shot1 = (c: Ctx) => {
  const grab = clamp01(num(c.state.grab)), torch = clamp01(num(c.state.torch, 0.9));
  const A = ANCHORS.wreck, grabbed = grab > 0.5;
  put(c, HAR_DARK, A.harrisonDark[0], A.harrisonDark[1] + bob(c, 0.03, 0.7), A.harrisonDark[2], {
    mode: "stand", facing: -1, look: -1, expr: grabbed ? "hope" : "fear", gesture: "grip",
    headTilt: grabbed ? -4 : 3, submerge: 640,
  }, { scale: 1.05, roll: -0.06 });
  put(c, DIVER1, A.diver[0], A.diver[1] + bob(c, 0.04, 0.8, 2) + (grabbed ? 0.05 : 0), A.diver[2], {
    mode: "stand", facing: 1, look: grabbed ? 1 : 0.5, expr: grabbed ? "shock" : "neutral",
    gesture: "torch", prop: "torch", headTilt: grabbed ? 6 : -3,
    tilt: q(Math.sin(c.t * 0.8) * 1.6, 2),
  }, { scale: A.diverScale, roll: grabbed ? 0.1 : 0.17 }); // torch arm screen-right, into the opening
  const flick = grabbed && c.lt % 0.9 < 0.12 ? 0.45 : 1;
  cone(c, WRECK_X - 0.3, 1.78, -0.5, 1, 2.9, (0.28 + 0.34 * torch) * flick);
  glow(c, WRECK_X - 0.35, 1.79, -0.48, 0.6, 0.45 * torch * flick);
  glow(c, WRECK_X - 0.2, 2.5, -0.75, 0.6, 0.55 * torch); // helmet lamp
  grabArm(c, A.grabGrip[0], A.grabGrip[1], A.grabGrip[2], grab);
  bubbles(c, WRECK_X - 0.25, 2.35, -1.0, 1, grabbed ? 1.15 : 0.8, grabbed ? 0.55 : 0.34);
  if (grab > 0.15) bubbles(c, WRECK_X - 0.2, 1.9, 1.5, 2, 0.7, 0.4);
};

// Shot 2 DECK (5-13s): 26 May 2013, tugboat deck (DECK_Y=1.6) in daylight. Harrison the cook by the
// galley door with a tray, easy smile, small traverse; two crew work soft along the deck. Last calm.
const shot2 = (c: Ctx) => {
  const walk = smooth(clamp01((c.lt - 0.6) / 6.4));
  const hz = 1.7 + walk * 1.5, moving = walk > 0 && walk < 1;
  put(c, HAR_COOK, SEA_X + 0.8, DECK_Y, hz, {
    mode: moving ? "stroll" : "stand", phase: q((walk * 1.5 / 1.5) % 1, 24), lift: 34,
    facing: 1, look: 0.6, expr: c.u > 0.82 ? "neutral" : "smile", gesture: "hold", prop: "tray",
    headTilt: q(Math.sin(c.t * 0.9) * 2.4, 1), tilt: q(Math.sin(c.t * 0.55) * 1.1, 2), // deck sway
  }, { scale: 1.1, blobK: 0.85, roll: rollRad(c.state.roll) * 0.5 });
  const [a, b] = ANCHORS.sea.crew;
  put(c, CREW[0], a[0], DECK_Y, a[2], {
    mode: "stand", facing: -1, look: -1, expr: "neutral", gesture: "point", headTilt: -5,
    tilt: q(Math.sin(c.t * 0.7 + 1) * 1.2, 2),
  }, { scale: 0.98, blobK: 0.6, roll: rollRad(c.state.roll) * 0.5 });
  put(c, CREW[1], b[0], DECK_Y, b[2] + q(Math.sin(c.t * 0.32) * 0.4, 30), {
    mode: "stroll", phase: q((c.t * 0.42) % 1, 24), lift: 30,
    facing: Math.cos(c.t * 0.32) > 0 ? 1 : -1, look: 0, expr: "neutral", gesture: "hold", prop: "paper", gaze: 0.5, headTilt: 4,
  }, { scale: 0.98, blobK: 0.6, roll: rollRad(c.state.roll) * 0.5 });
};

// Shot 3 CAPSIZE (13-26s): EXTERIOR (story contract). The tug rolls about z through (200,0,0) by
// state.roll degrees and sinks by state.flood; Harrison in cook whites rides the deck point through
// shipPoint(), is thrown (fall + horror) past the point of no return, and the sea crops up his body
// as she floods. Crew cling on along the deck, then are lost to the water (no bodies shown).
const shot3 = (c: Ctx) => {
  const flood = clamp01(num(c.state.flood)), roll = rollRad(c.state.roll);
  const thrown = Math.abs(num(c.state.roll)) > 38;
  const deckPt = (lx: number, lz: number): V3 => {
    const p = shipPoint(lx, DECK_Y, lz, c.state);
    return [SEA_X + p[0], p[1] - flood * 1.15, p[2]];
  };
  const hp = deckPt(0.8, 2.5 - flood * 1.1);
  put(c, HAR_COOK, hp[0], hp[1], hp[2], {
    mode: thrown ? "fall" : "stand", facing: -1, look: -0.6,
    expr: flood > 0.06 || thrown ? "fear" : "shock", gesture: thrown ? "horror" : "grip",
    headTilt: q(clamp(roll * 10, -12, 12), 1),
    submerge: flood > 0.35 ? Math.round(940 - (flood - 0.35) * 520) : undefined,
  }, { scale: 1.1, roll: clamp(roll * 0.32, -0.42, 0.42) });
  if (flood < 0.72) for (const [i, lz] of [[0, -1.8], [1, 5.2]] as const) {
    const cp = deckPt(i ? 1.2 : 0.6, lz);
    put(c, CREW[i], cp[0], cp[1], cp[2], {
      mode: thrown ? "fall" : "stand", facing: i ? 1 : -1, look: 0,
      expr: thrown ? "fear" : "nervous", gesture: thrown ? "horror" : "grip",
      submerge: flood > 0.3 ? Math.round(920 - flood * 420) : undefined,
    }, { scale: 0.98, roll: clamp(roll * 0.3, -0.4, 0.4) });
  }
  if (flood > 0.12 && flood < 0.97) {
    const u = q((c.t * 0.7) % 1, 30);
    c.out.fx.push({ key: `splash${u}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, u),
      x: hp[0] - 0.4, y: Math.max(0.25, hp[1] + 0.5), z: hp[2] - 0.4, w: 2.6, h: 2.6, soft: true });
  }
  if (flood > 0.55) bubbles(c, hp[0] - 0.3, hp[1] + 1.7, hp[2], 3, 1.1, 0.5);
};

// Shot 4 AIR POCKET (26-37s): cabin, head and shoulders above the waterline (1.1), both hands gripping
// the pipe overhead. Vest + shorts now. Breath visible; he looks up at the trapped air.
const shot4 = (c: Ctx) => {
  const A = ANCHORS.cabin, wy = num(c.state.waterY, CABIN_WATER_Y);
  const y = A.harrison[1] + clamp(wy - CABIN_WATER_Y, -0.25, 0.3) + bob(c, 0.03, 0.75);
  put(c, HAR_WATER, CABIN_X + 0.6, y, 0.4, {
    mode: "stand", facing: 0, look: q(Math.sin(c.t * 0.5) * 0.7, 4), expr: c.u < 0.75 ? "fear" : "hope",
    gesture: "bothUp", headTilt: -7, submerge: 510,
  }, { scale: A.harrisonScale, roll: q(Math.sin(c.t * 0.6) * 0.02, 60) });
  breath(c, CABIN_X + 0.3, 1.62, 0.52, 2.6, 1);
  bubbles(c, CABIN_X + 0.4, 0.95, -0.45, 4, 0.65, 0.26);
  bubbles(c, CABIN_X + 0.4, 0.95, 1.3, 5, 0.55, 0.22);
};

// Shot 5 COLD (37-43s): close on Harrison for his line — shivering (quantized jitter), teeth, arms
// clutched to his chest, breath fogging. Same cabin anchor; the camera does the close-up.
const shot5 = (c: Ctx) => {
  const A = ANCHORS.cabin, wy = num(c.state.waterY, CABIN_WATER_Y);
  const y = A.harrison[1] + clamp(wy - CABIN_WATER_Y, -0.25, 0.3) + bob(c, 0.02, 0.9);
  put(c, HAR_WATER, CABIN_X + 0.6, y, 0.4, {
    mode: "stand", facing: 0, look: q(Math.sin(c.t * 0.8) * 0.5, 4), expr: "cold",
    gesture: "grip", headTilt: 7, submerge: 495,
    shiver: q(Math.sin(c.t * 21) * 1.7 + Math.sin(c.t * 13.7) * 0.9, 2),
  }, { scale: A.harrisonScale });
  breath(c, CABIN_X + 0.3, 1.56, 0.5, 1.9, 1);
  bubbles(c, CABIN_X + 0.4, 0.9, 1.25, 6, 0.5, 0.2);
};

// Shot 6 PRAYER (43-55s): a day, then another. Palms together, eyes shut, head bowed deeper as
// state.pray rises; body slumps with state.dayFrac. A faint shaft of day-glow fades overhead.
const shot6 = (c: Ctx) => {
  const A = ANCHORS.cabin, pray = clamp01(num(c.state.pray, c.u)), day = clamp01(num(c.state.dayFrac, c.u));
  const wy = num(c.state.waterY, CABIN_WATER_Y);
  const y = A.harrison[1] + clamp(wy - CABIN_WATER_Y, -0.25, 0.3) - day * 0.07 + bob(c, 0.022, 0.55);
  put(c, HAR_WATER, CABIN_X + 0.6, y, 0.4, {
    mode: "stand", facing: 0, look: 0, expr: "pray", gesture: "pray",
    headTilt: q(6 + pray * 9 + Math.sin(c.t * 0.45) * 1.6, 1), submerge: 580,
    shiver: q(Math.sin(c.t * 17) * 0.55 * (1 - pray * 0.6), 2),
  }, { scale: A.harrisonScale, roll: q(Math.sin(c.t * 0.4) * 0.018, 60) });
  glow(c, CABIN_X + 0.6, 2.6, 0.4, 2.6, 0.36 * Math.max(0, Math.sin(day * Math.PI * 2)), "190,220,245"); // day shaft, two cycles
  breath(c, CABIN_X + 0.3, 1.54, 0.5, 3.1, 1);
  bubbles(c, CABIN_X + 0.4, 0.9, -0.4, 7, 0.5, 0.18);
};

// Shot 7 DIVERS ENTER (55-65s): wreck, distant. Two divers swim in along the hull, torch cones
// sweeping; Harrison a listening silhouette in the dark opening (z+), hope rising as tapping nears.
const shot7 = (c: Ctx) => {
  const enter = smooth(clamp01(c.lt / 7)), torch = clamp01(num(c.state.torch, 0.9));
  put(c, HAR_DARK, WRECK_X - 1.9, 0.18 + bob(c, 0.03, 0.65), 1.9, {
    mode: "stand", facing: -1, look: q(Math.sin(c.t * 0.9) * -0.9, 4), expr: "hope",
    gesture: "grip", headTilt: -3, submerge: 640,
  }, { scale: 0.95, roll: -0.05 });
  const z1 = -3.7 + enter * 2.0, z2 = -5.9 + enter * 2.4;
  put(c, DIVER1, WRECK_X - 3.4, 0.85 + bob(c, 0.06, 0.85), z1, {
    mode: "stand", facing: 1, look: 0.7, expr: "neutral", gesture: "torch", prop: "torch", headTilt: 4,
  }, { scale: 1.06, roll: 0.24 });
  put(c, DIVER2, WRECK_X - 2.7, 1.15 + bob(c, 0.06, 0.78, 3), z2, {
    mode: "stand", facing: 1, look: 0.7, expr: "neutral", gesture: "torch", prop: "torch", headTilt: 4,
  }, { scale: 0.98, roll: 0.2 });
  cone(c, WRECK_X - 3.7, 1.72, z1 + 0.42, 1, 2.6, 0.45 * torch, 0.16);
  cone(c, WRECK_X - 3.0, 2.0, z2 + 0.4, 1, 2.6, 0.42 * torch, 0.16);
  bubbles(c, WRECK_X - 3.6, 2.1, z1, 8, 0.75, 0.42);
  bubbles(c, WRECK_X - 2.9, 2.35, z2, 9, 0.7, 0.38);
};

// Shot 8 THE TOUCH (65-79s): same encounter staging as the hook. Torchlight passes the opening;
// Harrison reaches and MISSES (state.reach peaks ~68 s with a clear gap to the diver's hand), sinks
// back as the torch dims away — then the second chance: state.grab snaps at 76 s and the big arm card
// closes on the diver's sleeve. Harrison hope -> fear -> relief; diver neutral -> shock -> relief.
const shot8 = (c: Ctx) => {
  const reach = clamp01(num(c.state.reach)), grab = clamp01(num(c.state.grab));
  const torch = clamp01(num(c.state.torch, 0.9)), grabbed = grab > 0.5;
  const hz = 1.18 - reach * 0.42 - grab * 0.22;
  put(c, HAR_WATER, WRECK_X - 1.35, 0.22 + bob(c, 0.035, 0.8) - (reach < 0.3 && grab < 0.1 && c.lt > 4 ? 0.05 : 0), hz, {
    mode: "stand", facing: -1, look: -1,
    expr: grabbed ? "relief_open" : reach > 0.55 ? "hope" : "fear",
    gesture: "pointL", headTilt: grabbed ? -5 : -2, submerge: 600,
    shiver: q(Math.sin(c.t * 19) * 0.8 * (1 - grab), 2),
  }, { scale: 1.06, roll: -0.05 - reach * 0.08 });
  put(c, DIVER1, WRECK_X, 0.6 + bob(c, 0.04, 0.8, 2) + (grabbed ? 0.05 : 0), -1.1, {
    mode: "stand", facing: 1, look: 1,
    expr: grabbed ? "relief" : grab > 0.1 ? "shock" : "neutral",
    gesture: "torch", prop: "torch", headTilt: grabbed ? -4 : 5,
  }, { scale: 1.15, roll: grabbed ? 0.08 : 0.16 });
  cone(c, WRECK_X - 0.3, 1.78, -0.5, 1, 2.9, 0.22 + 0.4 * torch, 0.08);
  glow(c, WRECK_X - 0.35, 1.79, -0.48, 0.6, 0.45 * torch);
  glow(c, WRECK_X - 0.2, 2.5, -0.75, 0.6, 0.55 * torch);
  if (grab > 0.02) grabArm(c, WRECK_X - 0.25, 1.65, 0, grab); // miss reads on his own arm + the gap; the card is the grab
  bubbles(c, WRECK_X - 0.25, 2.35, -1.0, 10, grabbed ? 1.1 : 0.8, grabbed ? 0.55 : 0.36);
  bubbles(c, WRECK_X, 1.95, hz - 0.25, 11, 0.75, 0.44);
};

// Shot 9 COLBY (79-82s): control/comms room. Headset on, Colby shouts "woh zinda hai!" — both arms up,
// then clapping joy; a colleague reacts beside him. Three seconds, all release.
const shot9 = (c: Ctx) => {
  const A = ANCHORS.control, shout = c.lt < 1.7;
  put(c, COL, CONTROL_X, shout ? q(Math.abs(Math.sin(c.t * 7)) * 0.05, 40) : 0, A.colby[2], {
    mode: "stand", facing: -1, look: -0.5, expr: shout ? "shout" : "joy",
    gesture: shout ? "bothUp" : "clap", wave: q(Math.sin(c.t * 9), 6),
    headTilt: shout ? -6 : q(Math.sin(c.t * 3.2) * 4, 1),
  }, { scale: 1.12, blobK: 0.8 });
  put(c, COLLEAGUE, A.colleague[0], 0, A.colleague[2], {
    mode: "stand", facing: -1, look: -0.8, expr: c.lt < 0.7 ? "shock" : "joy",
    gesture: "clap", wave: q(Math.sin(c.t * 8 + 2), 6), headTilt: -4,
  }, { scale: 1.0, blobK: 0.6 });
};

// Shot 10 RESCUE -> CHAMBER (82-91s): extraction at the wreck first (hand still held, both rising
// with state.rescue, torch on), hard cut at 87 s to the decompression chamber: Harrison seated, face
// in the round window (798.9, 1.6, 0), waving relieved; the medic outside smiles, clipboard in hand.
const shot10 = (c: Ctx) => {
  const A = ANCHORS.chamber;
  if (c.t < 87) {
    const rescue = clamp01(num(c.state.rescue)), grab = clamp01(num(c.state.grab, 1));
    const lift = rescue * 0.55;
    put(c, HAR_WATER, WRECK_X + 0.4, 0.15 + lift + bob(c, 0.035, 0.8), 1.0, {
      mode: "stand", facing: -1, look: -1, expr: "relief_open", gesture: "pointL",
      headTilt: -5, submerge: 620,
    }, { scale: 1.06, roll: -0.08 });
    put(c, DIVER1, WRECK_X, 0.6 + lift + bob(c, 0.04, 0.8, 2), -1.1, {
      mode: "stand", facing: 1, look: 1, expr: "relief", gesture: "torch", prop: "torch", headTilt: -3,
    }, { scale: 1.15, roll: 0.1 });
    cone(c, WRECK_X - 0.3, 1.78 + lift, -0.5, 1, 2.9, 0.9, 0.08);
    glow(c, WRECK_X - 0.35, 1.79 + lift, -0.48, 0.85, 0.75);
    grabArm(c, WRECK_X - 0.25, 1.65 + lift, 0, Math.max(0.55, grab));
    bubbles(c, WRECK_X - 0.25, 2.35 + lift, -1.0, 12, 1.05, 0.52);
    bubbles(c, WRECK_X, 1.95 + lift, 0.75, 13, 0.8, 0.46);
    return;
  }
  const amp = 0.45 + 0.55 * clamp01(num(c.state.chamber, 0.7));
  put(c, HAR_CHAM, CHAMBER_X - 0.55, A.harrison[1], A.harrison[2], {
    mode: "sit", seat: 0.95, facing: 0, look: 0.4, expr: c.lt < 5.6 ? "relief_open" : "joy",
    wave: q(Math.sin(c.t * 5.2) * amp, 8), headTilt: q(Math.sin(c.t * 2.1) * 3.4, 1),
  }, { scale: 1.18 });
  put(c, MED, A.medic[0], 0, A.medic[2], {
    mode: "stand", facing: -1, look: -0.9, expr: "smile", gesture: "hold", prop: "paper",
    gaze: 0.25, headTilt: q(Math.sin(c.t * 1.1) * 2, 1),
  }, { scale: 1.04, blobK: 0.7 });
  glow(c, CHAMBER_X - 1.25, 1.6, 0, 1.1, 0.06, "255,236,200"); // warm chamber light on his face
};

// Shot 11 ENDING (91-104s): dawn on the rescue-vessel deck. Harrison stands with the diver beside
// him (helmet off); their hands meet in a quiet clasp echo at ~100.5 s (state.grab). Eleven small
// warm lights kindle one by one in an arc over the sea — twelve crew, eleven lost. Tasteful, still.
const shot11 = (c: Ctx) => {
  const A = ANCHORS.ending, clasp = clamp01(num(c.state.grab));
  put(c, HAR_END, A.harrison[0], 0, A.harrison[2], {
    mode: "stand", facing: 1, look: clasp > 0.2 ? 1 : 0.4,
    expr: clasp > 0.45 ? "relief" : "reflect",
    gesture: clasp > 0.15 ? "point" : "grip",
    headTilt: q(7 - smooth(clamp01(c.u * 1.6)) * 6 + Math.sin(c.t * 0.5) * 1.2, 1),
    tilt: q(Math.sin(c.t * 0.42) * 0.9, 2),
  }, { scale: 1.2, blobK: 0.6 });
  put(c, DIVER_DECK, A.diver[0], 0, A.diver[2], {
    mode: "stand", facing: -1, look: -1, expr: clasp > 0.45 ? "relief" : "smile",
    gesture: clasp > 0.15 ? "pointL" : "grip", headTilt: -3,
    tilt: q(Math.sin(c.t * 0.5 + 2) * 0.8, 2),
  }, { scale: 1.08, blobK: 0.6 });
  for (let i = 0; i < 11; i++) {
    const on = smooth(clamp01((c.u - 0.08 - i * 0.045) / 0.16));
    if (on <= 0.02) continue;
    const a = (i / 10 - 0.5) * 1.9; // arc over the sea horizon behind them
    const z = 0.45 + Math.sin(a) * 2.9, y = 4.75 + Math.cos(a) * 0.85 + (i % 3) * 0.14;
    const tw = 0.82 + 0.18 * Math.sin(c.t * 1.7 + i * 2.4), k = q(on * tw, 24);
    c.out.fx.push({ key: `mem|${k}`, cw: 160, ch: 160, draw: (p) => fxMemorial(p, k),
      x: END_X + 2.7, y, z, w: 1.05, h: 1.05, soft: true });
  }
};

/** expression-swap beat times (absolute s) per shot: blinks hide the swaps, reactions lead by LEAD */
const BEATS: Record<number, number[]> = {
  1: [3.5], 3: [16, 20], 4: [30], 5: [37.2], 6: [48, 52.5], 7: [60], 8: [68, 76], 9: [79.5, 80.7], 10: [87], 11: [100.5],
};

/** everything with a face in shot `id` at absolute time t (seconds). All 11 shots carry people:
 *  the grab hook, deck, capsize, air pocket, cold line, prayer, divers entering, the touch,
 *  Colby, the chamber, and the memorial ending. Unknown shot: empty stage. */
export const stage = (id: number, t: number, state: OkeneState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1] ?? SHOTS[SHOTS.length - 1];
  LNAME = String((s as { light?: unknown }).light ?? "night");
  findSun(cam, SUN);
  const lt = t - s.a / FPS, dur = Math.max(0.1, (s.b - s.a) / FPS);
  const c: Ctx = { id, t, lt, dur, u: clamp01(lt / dur), state, cam, out, swaps: BEATS[id] ?? [] };
  switch (id) {
    case 1: shot1(c); break;
    case 2: shot2(c); break;
    case 3: shot3(c); break;
    case 4: shot4(c); break;
    case 5: shot5(c); break;
    case 6: shot6(c); break;
    case 7: shot7(c); break;
    case 8: shot8(c); break;
    case 9: shot9(c); break;
    case 10: shot10(c); break;
    case 11: shot11(c); break;
    default: break;
  }
  return out;
};

// ---------------- one-off effects (for world.ts) ----------------
/** impact starburst at a world point, playing for 0.45 s after t0 (absolute seconds); no-op outside */
export const burstFx = (out: Stage, at: V3, size: number, t0: number, t: number) => {
  const u = (t - t0) / 0.45;
  if (u < 0 || u >= 1) return;
  out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x: at[0], y: at[1], z: at[2], w: size, h: size });
};
/** circling stars over a dazed head at (x, y, z) */
export const starsFx = (out: Stage, x: number, y: number, z: number, t: number, i = 0) => {
  const u = (t * 0.9 + hh(i)) % 1;
  out.fx.push({ key: `stars${q(u, 30)}`, cw: 420, ch: 210, draw: (p) => fxStars(p, q(u, 30)), x, y, z, w: 0.75, h: 0.375 });
};
/** bubble column at a world point (diver helmet / Harrison), for world.ts dressing */
export const bubblesFx = (out: Stage, x: number, y: number, z: number, t: number, seed = 0, w = 0.85) => {
  const ph = q((t * 0.36 + seed * 0.37) % 1, 40);
  out.fx.push({ key: `bub${seed}|${ph}`, cw: 300, ch: 420, draw: (p) => fxBubbles(p, ph, seed),
    x, y, z, w, h: w * 1.4, soft: true });
};
export { FPS };
export type { Expr };
