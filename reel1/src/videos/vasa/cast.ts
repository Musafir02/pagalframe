// Vasa cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw
// call); the pool keeps one canvas per distinct drawing, so crowds/runners in step share canvases. Characters are
// yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward the sun, painted
// crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards. Cards,
// effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
//
// Staging contract (CONTRACTS.md): stage(id, t, state, cam) with t in absolute seconds; deck people are placed
// via shipPoint() so feet stay planted through heel/sink; reactions land LEAD (2 frames) before EVENTS times.
// Actor count stays <= ~66 per frame (target <= 110).
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, sailor, crowd, silhouette, crowd1961, visitor, officer, CAPTAIN, ADMIRAL, MESSENGER,
  fxBurst, fxSplash, fxStars, fxCreak, fxRing, fxShadow, fxContact,
  Outfit, Expr, FrontOpts, SideOpts, Gesture,
} from "./toon";
import {
  FPS, SHOTS, shipPoint, EVENTS, QUAY_Y, DECK_Y, V3, smooth, clamp01, ShipState,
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
export const SU_SWING = 2.3 / 1830; // legacy template export (swing card), kept for world compat
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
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
/** head-shape seed: 7 shapes, so people in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1080 x 1920 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- cast pools (shared outfit objects -> shared canvases) ----------------
type Who = { i: number; o: Outfit; okey: string };
const pool = (n: number, make: (v: number) => Outfit, tag: string): Who[] =>
  Array.from({ length: n }, (_, v) => ({ i: v, o: make(v), okey: `${tag}${v}` }));
const SAILORS = pool(8, (v) => sailor(v), "sail");
/** test runners: saturated shirts so 30 bodies read against the deck/bulwark at distance */
const RUNNERS = pool(8, (v) => sailor(v, { jacket: ["#e83a2c", "#f2c230", "#2e6ec9", "#2ea85a", "#e87ab0", "#e86a2c", "#18a8b8", "#8a4ae0"][v % 8] }), "run");
const FOLK = pool(18, (v) => crowd(v), "folk");
const SIL = pool(6, (v) => silhouette(v), "sil");
const F61 = pool(18, (v) => crowd1961(v), "y61");
const VIS = pool(16, (v) => visitor(v), "vis");
const OFFICERS = pool(2, (v) => officer(v), "off");
const CAP: Who = { i: 501, o: CAPTAIN, okey: "captain" };
const ADM: Who = { i: 502, o: ADMIRAL, okey: "admiral" };
const MSG: Who = { i: 503, o: MESSENGER, okey: "messenger" };
const pick = (arr: Who[], i: number): Who => ({ ...arr[((i % arr.length) + arr.length) % arr.length], i });

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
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

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** expression/action changes land 0-3 frames before the narration event */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Gaps 0.5-2.3 s, 4-frame blink half/shut/shut/half, plus a blink across every
 *  expression swap (the shut frames hide the swap). swaps = absolute event times. */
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

/** ground shadow under a standing/sitting card, multiply, blue-violet: a TIGHT contact pool right under the feet
 *  (~.5 on screen at the core) so nobody floats, plus by day a lighter soft tail stretched AWAY from the sun.
 *  Golden: world.ts casts real card shadows, contact pool only. k scales strength (deck/walkway weaker). */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day" && k > 0.75) {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
const WATERLINE = hexOf([0.3, 0.36, 0.52], 1);
/** sitting in water: bobbing ring + darker waterline where the body meets the surface */
const waterFx = (out: Stage, t: number, i: number, x: number, z: number, bob: number) => {
  const u = ((t + hh(i, 7) * 2) % 2.2) / 2.2;
  out.fx.push({ key: `ring${q(u, 30)}`, cw: 600, ch: 600, draw: (p) => fxRing(p, q(u, 30)), x, y: 0.03, z, w: 2.0, h: 2.0, flat: true });
  out.fx.push({ key: `blob|contact|${WATERLINE}`, cw: 128, ch: 128, draw: (p) => fxContact(p, WATERLINE), x, y: 0.034 + bob * 0.3, z, w: 0.7, h: 0.5, flat: true });
};

// ---------------- moods ----------------
type Mood = "watch" | "proud" | "cheer" | "nervous" | "shock" | "horror" | "relief" | "sad";
const EXPRS: Record<Mood, Expr[]> = {
  watch: ["smile", "neutral", "smile_closed", "grin"],
  proud: ["grin", "smile", "smile_closed", "neutral"],
  cheer: ["laugh", "grin", "smile_closed", "laugh"],
  nervous: ["nervous", "nervous", "shock", "nervous"],
  shock: ["shock", "shock", "nervous", "shock"],
  horror: ["shock", "shock", "nervous", "shock"],
  relief: ["relief", "relief_open", "laugh", "smile_closed"],
  sad: ["nervous", "neutral", "smile_closed", "nervous"],
};
const exprFor = (mood: Mood, i: number): Expr => EXPRS[mood][((i % 4) + 4) % 4];
/** gesture/wave for a mood; cheer waves in turns so the crowd does not move as one block */
const armsFor = (mood: Mood, i: number, t: number): { gesture?: Gesture; wave?: number } => {
  switch (mood) {
    case "cheer": return i % 4 === 0 ? { gesture: "bothUp" } : i % 4 === 1 ? { wave: q(Math.sin(t * 9 + i * 1.3), 6) } : i % 4 === 2 ? { gesture: "clap", wave: q(Math.sin(t * 11 + i * 1.9), 6) } : { gesture: i % 2 ? "point" : "pointL" };
    case "horror": return i % 2 ? { gesture: "horror" } : { gesture: "bothUp" };
    case "shock": return i % 3 === 0 ? { gesture: "horror" } : {};
    case "relief": return i % 4 === 0 ? { gesture: "bothUp" } : i % 4 === 1 ? { wave: q(Math.sin(t * 7 + i), 6) } : i % 4 === 2 ? { gesture: "clap", wave: q(Math.sin(t * 10 + i * 2.1), 6) } : {};
    case "proud": return i % 4 === 0 ? { wave: q(Math.sin(t * 6 + i * 2), 6) } : i % 4 === 1 ? { gesture: "point" } : i % 4 === 2 ? { gesture: "pointL" } : i % 8 === 3 ? { gesture: "bothUp" } : {};
    case "watch": return i % 5 === 0 ? { gesture: "point" } : i % 5 === 2 ? { gesture: "pointL" } : i % 5 === 3 ? { wave: q(Math.sin(t * 5 + i * 1.7), 6) } : {};
    default: return {};
  }
};

type Ctx = { id: number; t: number; lt: number; dur: number; u: number; state: ShipState; cam: CamInfo; out: Stage; swaps: number[] };
/** absolute event time from EVENTS, falling back to shot-local seconds if the key is absent */
const ev = (c: Ctx, name: string, fallbackLt: number) => EVENTS[name] ?? (c.t - c.lt + fallbackLt);
const after = (c: Ctx, tAbs: number) => c.t >= tAbs - LEAD;

const put = (c: Ctx, who: Who, x: number, y: number, z: number, fo: FrontOpts,
  opt: { scale?: number; view?: { side: boolean; mirror: boolean }; so?: SideOpts; blobK?: number; roll?: number } = {}) => {
  const scale = opt.scale ?? (who.o.build === "kid" ? 0.92 : 1);
  const p = person(c.cam, who, x, y, z, opt.view ?? { side: false, mirror: false },
    { blink: lidAt(c.t, who.i, c.swaps), ...fo }, opt.so ?? {}, scale);
  if (opt.roll) p.roll = opt.roll;
  c.out.places.push(p);
  if (opt.blobK) blob(c.out, x, y, z, scale, opt.blobK);
  return p;
};

/** deck surface height by z (mirrors build.ts deckLevel; cast stays import-light) */
const deckYFor = (z: number) => (z < -22 ? 8.6 : z < 16 ? DECK_Y : z < 27 ? 9.4 : 11.6);
/** camera-side rail x by z (hull narrows toward bow/stern; keep feet inside the bulwark) */
const railX = (z: number) => (z >= 27 ? -3.05 : z >= 16 ? -3.85 : z < -22 ? -3.5 : -4.25);

/** quay crowd packed in 6 staggered rows from the shore rail (x0..x0+7.3) on QUAY_Y, scale 1.1,
 *  facing the ship/camera, waving/pointing/clapping; kids hop when cheering. zC centres the crowd
 *  on the shot's look point so the visible stretch is dense instead of spread over the whole quay. */
const quayCrowd = (c: Ctx, mood: Mood, n: number, arr: Who[] = FOLK, zHalf = 26, photoProp?: "camera", zC = 4, x0 = 19.0) => {
  for (let i = 0; i < n; i++) {
    const row = i % 6, k = Math.floor(i / 6), per = Math.ceil(n / 6);
    const x = x0 + row * 1.45 + (hh(i, 3) - 0.5) * 0.6;
    const z = zC - zHalf + (2 * zHalf * (k + 0.5)) / per + (hh(i, 4) - 0.5) * 1.8 + (row % 2) * 0.9;
    const who = pick(arr, i * 7 + row * 3);
    const kid = who.o.build === "kid";
    const hop = mood === "cheer" && (kid || i % 6 === 0) ? Math.max(0, Math.sin(c.t * 7 + i * 1.7)) * (kid ? 0.16 : 0.05) : 0;
    const arms = armsFor(mood, i, c.t);
    const photo = photoProp && i % 5 === 2 && mood !== "horror" && mood !== "shock";
    const facing = (((i * 7 + row) % 3) - 1) as -1 | 0 | 1; // three-quarter variety, faces toward ship/camera
    put(c, who, x, QUAY_Y + hop, z, {
      mode: "stand", expr: exprFor(mood, i), facing, look: facing || -1,
      tilt: q((hh(i, 21) - 0.5) * 2.4, 2),
      gesture: photo ? "photo" : arms.gesture, wave: photo ? undefined : arms.wave,
      prop: photo ? photoProp : null,
    }, { blobK: hop > 0.02 ? 0.6 : 1, scale: kid ? 1.0 : 1.1 });
  }
};

/** sailors/officers standing on the main deck via shipPoint; brace tilt grows with heel */
const deckCrew = (c: Ctx, mood: Mood, n: number, grip = false) => {
  const heel = c.state.heel;
  for (let i = 0; i < n; i++) {
    const z = -21 + (44 * (i + 0.5)) / n + (hh(i, 5) - 0.5) * 1.6;
    // rail-side deck: front rank hard against the camera bulwark (x~railX-0.35, still inside the
    // bulwark inner face), second rank just behind it — torsos clear the rail, no heads-only row
    const x = railX(z) - 0.35 + (i % 2) * 0.95;
    const [px, py, pz] = shipPoint(x, deckYFor(z), z, c.state);
    if (py < 0.1) continue; // deck under water: nobody stands there any more
    const arms = armsFor(mood, i, c.t);
    put(c, pick(SAILORS, i * 3 + 1), px, py, pz, {
      mode: "stand", expr: exprFor(mood, i), look: i % 3 === 0 ? -1 : 0,
      tilt: q(clamp(heel * 0.45, -8, 8) + (hh(i, 22) - 0.5) * 1.6, 1),
      gesture: grip && i % 2 === 0 ? "grip" : arms.gesture, wave: grip ? undefined : arms.wave,
      facing: -1,
    }, { blobK: 0.55, scale: 1.18 });
  }
};

/** captain on deck (stern, camera rail); returns false once the deck is under water */
const captainDeck = (c: Ctx, expr: Expr, gesture?: Gesture, z = 16.5) => {
  const [px, py, pz] = shipPoint(railX(z) + 0.25, deckYFor(z), z, c.state);
  if (py < 0.1) return false;
  put(c, CAP, px, py, pz, {
    mode: "stand", expr, gesture, facing: -1,
    tilt: q(clamp(c.state.heel * 0.4, -7, 7), 1),
  }, { blobK: 0.6, scale: 1.14 });
  return true;
};

/** people sitting in small boats (world builds the boats); rowers work an oar gesture in turns */
const boatFolk = (c: Ctx, mood: Mood, spots: [number, number][], rowing = false) => {
  spots.forEach(([x, z], i) => {
    const bob = 0.04 * Math.sin(c.t * 1.9 + i * 1.7);
    put(c, pick(SAILORS, i * 5 + 2), x, 0.48 + bob, z, {
      mode: "sit", expr: exprFor(mood, i), look: -1,
      tilt: rowing ? q(3 * Math.sin(c.t * 2.4 + i * 2), 1) : q((hh(i, 23) - 0.5) * 3, 2),
      gesture: rowing && i % 2 === 0 ? "row" : armsFor(mood, i, c.t).gesture,
      wave: rowing ? undefined : armsFor(mood, i, c.t).wave,
    }, { scale: 1.18 });
  });
};

// ---------------- per-shot staging ----------------
const shot1 = (c: Ctx) => { // HOOK: foreground silhouettes in boats + quay crowd + deck sailors
  const fg: [number, number, boolean][] = [[-15.5, -20, false], [-16.5, -12.5, true], [-15, -6, true],
    [-15, 7, true], [-16.5, 14, false], [-15.5, 21, false]];
  fg.forEach(([x, z, sit], i) => {
    const bob = 0.04 * Math.sin(c.t * 1.7 + i * 2.3);
    put(c, pick(SIL, i), x, (sit ? 0.58 : 0.72) + bob, z, {
      mode: sit ? "sit" : "stand", expr: i % 2 ? "smile" : "neutral", look: 1, facing: 1,
      tilt: q((hh(i, 24) - 0.5) * 2.6, 2),
      gesture: i === 3 ? "point" : i === 1 ? "pointL" : undefined,
      wave: i === 4 ? q(Math.sin(c.t * 6), 6) : undefined,
    }, { scale: 1.22 });
  });
  quayCrowd(c, "watch", 42, FOLK, 26, undefined, 6);
  deckCrew(c, "proud", 10);
};

const shot2 = (c: Ctx) => { // SETTING: packed waterfront, boats, flags day
  quayCrowd(c, c.u > 0.55 ? "cheer" : "watch", 58, FOLK, 25, undefined, 6);
  boatFolk(c, "watch", [[-12, -24], [-10, -14], [-13, 12], [-9, 22], [9, -26], [11, 18], [12, -8], [10, 28]], true);
  deckCrew(c, "proud", 12);
};

const shot3 = (c: Ctx) => { // PRIDE: captain + officers on the poop rail facing the camera side (-x), proud poses;
  // sailors along the quarterdeck rail below them, small quay row behind
  captainDeck(c, "grin", c.u > 0.35 ? "point" : "grip", 29.6); // poop deck y=11.6 via deckYFor
  const officers: [number, number, Gesture][] = [[-3.0, 31.6, "grip"], [-2.2, 27.9, "pointL"]];
  officers.forEach(([x, z, g], i) => {
    const [px, py, pz] = shipPoint(x, deckYFor(z), z, c.state);
    put(c, pick(OFFICERS, i), px, py, pz, {
      mode: "stand", expr: i ? "smile" : "grin", facing: -1, look: -1,
      gesture: c.u > 0.3 ? g : undefined, tilt: -1.5, // chest out toward the camera side
    }, { blobK: 0.6, scale: 1.14 });
  });
  for (let i = 0; i < 8; i++) { // quarterdeck rail (y=9.4), waving/pointing down at the quay
    const z = 17.6 + i * 1.25, x = railX(z) + (i % 2) * 0.7;
    const [px, py, pz] = shipPoint(x, deckYFor(z), z, c.state);
    const arms = armsFor("proud", i + 1, c.t);
    put(c, pick(SAILORS, i * 3 + 1), px, py, pz, {
      mode: "stand", expr: exprFor("proud", i), facing: -1, look: -1,
      gesture: arms.gesture, wave: arms.wave, tilt: q((hh(i, 22) - 0.5) * 1.6, 1),
    }, { blobK: 0.55, scale: 1.16 });
  }
  deckCrew(c, "proud", 6); // a few more along the waist/forecastle
  quayCrowd(c, "watch", 12, FOLK, 18, undefined, 10);
};

const shot4 = (c: Ctx) => { // THE TEST: thirty sailors run side to side in unison; admiral stops it.
  // Two clear streams at x~-3.0 / +3.0 (waist) and x~-2.55 / +2.55 (quarterdeck) swinging +-1.35 /
  // +-0.9 m toward the centreline and back: lanes never cross the centreline hatches (x+-1.9,
  // z -14/-6/6/12.5), the ship's boat (z -13.6..-7.4) or the capstan (z 2.5) that hid/clipped the
  // old centre lanes, and feet stay inside the bulwark (inner face x~-4.9 waist / -4.4 quarter).
  // All 30 spread z -19..+14.5 (waist) and 17.8..25.8 (quarter) at scale 1.2 in saturated shirts.
  const stopT = c.dur * 0.8;
  // time warp: after the admiral's signal the runners decelerate to a halt instead of freezing mid-stride
  const w = c.lt <= stopT ? c.lt : stopT + (1 - Math.exp(-(c.lt - stopT) / 0.45)) * 0.45;
  const Tc = 2.4; // seconds per crossing
  const p = w / Tc + 0.3;
  const swing = Math.cos(Math.PI * p); // -1..1, streams converge/diverge together
  const speed = Math.abs(Math.sin(Math.PI * p)) * (c.lt <= stopT ? 1 : Math.exp(-(c.lt - stopT) / 0.45));
  const mood: Mood = c.u < 0.35 ? "proud" : c.u < 0.68 ? "nervous" : c.u < 0.85 ? "shock" : "relief";
  for (let i = 0; i < 30; i++) {
    const raised = i >= 20; // 10 runners on the quarterdeck, 20 on the waist
    const k = raised ? i - 20 : i;
    const side = k % 2 ? 1 : -1, rank = Math.floor(k / 2);
    const laneC = raised ? 2.55 : 3.0, amp = raised ? 0.9 : 1.35;
    const x = side * (laneC - amp * (0.5 + 0.5 * swing)) + (hh(i, 6) - 0.5) * 0.25;
    const dir = side * (Math.sin(Math.PI * p) >= 0 ? 1 : -1); // moving toward/away from centreline
    const z = raised ? 17.8 + rank * 2.0 + (hh(i, 7) - 0.5) * 0.4
      : -19 + rank * 3.7 + (hh(i, 7) - 0.5) * 0.5;
    const [px, py, pz] = shipPoint(x, deckYFor(z), z, c.state);
    const view = viewOf(c.cam, px, pz, dir, 0);
    const phase = q((w * 1.55) % 1, 16); // in unison: one shared phase, brisk cadence
    const expr = exprFor(mood, i);
    put(c, pick(RUNNERS, i), px, py, pz, {
      mode: "march", run: true, phase, expr, lift: Math.round((70 + 50 * speed) / 10) * 10,
      tilt: q(clamp(c.state.heel * 0.55, -9, 9), 1),
    }, {
      view, scale: 1.2,
      so: {
        mode: "march", run: true, phase, expr, blink: lidAt(c.t, i, c.swaps),
        stride: q(clamp(0.45 + speed * 1.15, 0.4, 1.7) * view.fs, 10),
        lean: q(clamp(c.state.heel * 0.4, -7, 7), 1),
      },
      blobK: 0.5,
    });
  }
  // captain at the waist rail clear of the streams; admiral up on the poop (y=11.6) where the
  // both-arms-up stop gesture silhouettes big against the sterncastle/town
  captainDeck(c, c.u < 0.5 ? "nervous" : c.u < 0.85 ? "shock" : "relief", "grip", 15.4);
  {
    const [px, py, pz] = shipPoint(-2.7, deckYFor(28.8), 28.8, c.state);
    const stopping = c.u > 0.76;
    put(c, ADM, px, py, pz, {
      mode: "stand", expr: stopping ? "shock" : "stern", facing: -1, look: -1,
      gesture: stopping ? "bothUp" : "point", tilt: q(clamp(c.state.heel * 0.4, -7, 7), 1),
    }, { blobK: 0.6, scale: 1.22 });
  }
  quayCrowd(c, c.u < 0.6 ? "watch" : "nervous", 12, FOLK, 16, undefined, 2);
};

const shot5 = (c: Ctx) => { // THE ORDER: admiral + captain + messenger with the king's letter, close on the quay.
  // Trio at x~21 (stepped back from the quay lip that swallowed the messenger's legs into a cone),
  // span z -1.15..2.2; background sailors behind them only — no quay crowd inside the close-up
  // frame (the cropped foreground man at the left edge is gone).
  const told = c.u > 0.42, sunk = c.u > 0.68;
  put(c, ADM, 21.3, QUAY_Y, -1.15, {
    mode: "stand", expr: "stern", facing: 1, look: 1,
    gesture: c.u > 0.25 && c.u < 0.75 ? "point" : undefined,
    tilt: 1,
  }, { blobK: 1, scale: 1.08 });
  put(c, CAP, 21.1, QUAY_Y, 0.55, {
    mode: "stand", facing: -1, look: -1,
    expr: !told ? "smile" : !sunk ? "shock" : "nervous",
    headTilt: sunk ? 7 : 0, tilt: sunk ? 3 : 0,
    gesture: sunk ? undefined : "grip",
  }, { blobK: 1, scale: 1.08 });
  put(c, MSG, 20.9, QUAY_Y, 2.2, {
    mode: "stand", facing: -1, look: -1, gesture: "hold", prop: "letter",
    expr: told ? "nervous" : "neutral",
    tilt: -1,
  }, { blobK: 1, scale: 1.08 });
  for (let i = 0; i < 3; i++) // background sailors well behind the trio, inside its span
    put(c, pick(SAILORS, i * 2), 24.6, QUAY_Y, -1.8 + i * 2.0, {
      mode: "stand", expr: told ? "nervous" : "neutral", facing: -1, look: -1,
    }, { blobK: 0.9, scale: 0.98 });
};

const shot6 = (c: Ctx) => { // DEPARTURE + SALUTE: cheering crowd, flinch at the cannon salute, then louder cheers
  const salute = ev(c, "salute", c.dur * 0.55);
  const flinch = c.t >= salute - LEAD && c.t < salute + 0.4;
  quayCrowd(c, flinch ? "shock" : "cheer", 56, FOLK, 25, undefined, 6);
  deckCrew(c, flinch ? "shock" : "cheer", 18);
  captainDeck(c, flinch ? "shock" : "grin",
    c.t >= salute - 0.5 && c.t < salute + 0.9 ? "salute" : "point");
  boatFolk(c, flinch ? "shock" : "cheer", [[-11, -20], [-9, 16], [10, -24], [12, 10], [-13, 26], [9, 30]], true);
};

const shot7 = (c: Ctx) => { // FIRST GUST: nervous lean, then relief and a nervous laugh
  const gust = ev(c, "gust1", c.dur * 0.3);
  const mood: Mood = !after(c, gust) ? "watch" : c.t < gust + 2.4 ? "nervous" : "relief";
  quayCrowd(c, mood, 44, FOLK, 24, undefined, 4);
  deckCrew(c, mood, 16, mood === "nervous");
  captainDeck(c, mood === "nervous" ? "nervous" : mood === "relief" ? "relief" : "smile",
    mood === "nervous" ? "grip" : undefined);
  if (c.state.gust > 0.45) creakFx(c.t, [shipPoint(-2, DECK_Y + 9, -8, c.state), shipPoint(0, DECK_Y + 13, 6, c.state)], c.out, 1.1);
};

const shot8 = (c: Ctx) => { // SECOND GUST: shock as the lower ports dip under
  const gust = ev(c, "gust2", c.dur * 0.35);
  const ports = ev(c, "portsUnder", c.dur * 0.8);
  const mood: Mood = !after(c, gust) ? "nervous" : after(c, ports) ? "horror" : "shock";
  quayCrowd(c, mood, 44, FOLK, 24, undefined, 4);
  deckCrew(c, mood, 16, true);
  captainDeck(c, after(c, gust) ? "shock" : "nervous", "grip");
  if (c.state.gust > 0.4) creakFx(c.t, [shipPoint(-2, DECK_Y + 9, -8, c.state), shipPoint(0, DECK_Y + 13, 6, c.state), shipPoint(-3, DECK_Y + 5, 16, c.state)], c.out, 1.2);
};

const shot9 = (c: Ctx) => { // THE SINKING: sliding deck, jumpers, rescue boats, swimmers, horrified quay -> relief
  const sink = c.state.sink, heel = c.state.heel;
  const sinkStart = ev(c, "sinkStart", c.dur * 0.25);
  // sailors sliding across the tilting deck toward the low rail, then sitting in the water as it floods
  for (let i = 0; i < 12; i++) {
    const slideK = smooth(clamp01((sink - 0.04 - (i % 4) * 0.05) / 0.45));
    const x = (2.8 - (i % 3) * 2.2) * (1 - slideK) + -4.35 * slideK;
    const z = -18 + i * 3.1 + (hh(i, 8) - 0.5) * 1.2;
    const [px, py, pz] = shipPoint(x, deckYFor(z) + 0.05, z, c.state);
    const bob = 0.04 * Math.sin(c.t * 2.1 + i * 1.9);
    if (py > 0.15) {
      put(c, pick(RUNNERS, i * 3), px, py, pz, {
        mode: slideK > 0.25 ? "sit" : "stand",
        expr: sink > 0.8 ? "relief" : slideK > 0.25 ? "shock" : "nervous",
        tilt: q(-16 * slideK + clamp(heel * 0.4, -6, 6), 1),
        gesture: slideK > 0.25 ? "bothUp" : "grip",
      }, { blobK: 0.4, scale: 1.14 });
    } else {
      put(c, pick(RUNNERS, i * 3), px, -0.34 + bob, pz, {
        mode: "sit", expr: sink > 0.7 ? "relief" : "shock", look: -1,
        gesture: i % 2 ? "bothUp" : undefined, wave: i % 2 ? undefined : q(Math.sin(c.t * 8 + i * 1.6), 6),
      }, { scale: 1.2 });
      waterFx(c.out, c.t, i, px, pz, bob);
    }
  }
  // jumpers: staggered leaps from the low rail to the water, splash on landing, then swim/sit
  for (let i = 0; i < 6; i++) {
    const z = -14 + i * 5.2;
    const tJump = sinkStart + 0.3 + i * 0.55, dur = 0.95;
    const [sx, sy, sz] = shipPoint(-4.6, DECK_Y, z, c.state);
    const lx = -9.6 - (i % 3) * 0.8, lz = z + (hh(i, 10) - 0.5) * 1.5;
    const bob = 0.04 * Math.sin(c.t * 2.3 + i * 2.7);
    if (c.t < tJump - LEAD) {
      if (sy > 0.15) put(c, pick(RUNNERS, i * 5 + 1), sx, sy, sz, {
        mode: "stand", expr: "nervous", gesture: "grip", tilt: q(clamp(heel * 0.45, -8, 8), 1),
      }, { blobK: 0.45, scale: 1.16 });
    } else if (c.t < tJump + dur) {
      const k = clamp01((c.t - tJump) / dur);
      const x = sx + (lx - sx) * k, y = sy + (-0.55 - sy) * k * k + Math.sin(k * Math.PI) * 1.1, zz = sz + (lz - sz) * k;
      put(c, pick(RUNNERS, i * 5 + 1), x, y, zz, {
        mode: "fall", expr: "shock", tilt: q(-24 * k, 2),
      }, { roll: -0.35 * k, scale: 1.16 });
    } else {
      put(c, pick(RUNNERS, i * 5 + 1), lx, -0.34 + bob, lz, {
        mode: "sit", expr: sink > 0.7 ? "relief" : "shock", look: -1,
        gesture: i % 2 ? "bothUp" : undefined, wave: i % 2 ? undefined : q(Math.sin(c.t * 8 + i * 2.2), 6),
      }, { scale: 1.2 });
      waterFx(c.out, c.t, i + 40, lx, lz, bob);
      splashFx(c.out, lx, lz, 1, tJump + dur, c.t);
    }
  }
  // rescue boats rowing in + swimmers already clear of the hull
  const boats: [number, number][] = [[-12.5, -18], [-11, -6], [-12, 6], [-11.5, 18], [8, -20], [9.5, 14], [-13, 28], [7, 26]];
  boatFolk(c, sink > 0.75 ? "relief" : "nervous", boats.map(([x, z]) => [x + Math.sign(x) * -sink * 1.6, z] as [number, number]), true);
  for (let i = 0; i < 6; i++) {
    const x = -7.6 - (i % 2) * 1.1, z = -16 + i * 6.4, bob = 0.04 * Math.sin(c.t * 2 + i * 3.1);
    put(c, pick(RUNNERS, i * 7 + 3), x, -0.34 + bob, z, {
      mode: "sit", expr: sink > 0.7 ? "relief" : "nervous", look: -1,
      gesture: i % 3 === 0 ? "bothUp" : undefined, wave: i % 3 === 0 ? undefined : q(Math.sin(c.t * 7.5 + i * 1.4), 6),
    }, { scale: 1.2 });
    waterFx(c.out, c.t, i + 80, x, z, bob);
  }
  // captain grips the stern rail until the deck floods, then is picked up in a boat
  if (!captainDeck(c, sink > 0.75 ? "relief" : "shock", "grip", 17.5)) {
    const bob = 0.04 * Math.sin(c.t * 1.9);
    put(c, CAP, -10.5, 0.4 + bob, 20, { mode: "sit", expr: "relief", facing: -1, gesture: "point" }, { scale: 1.14 });
  }
  put(c, ADM, 20.3, QUAY_Y, 4, {
    mode: "stand", facing: -1, look: -1,
    expr: sink > 0.78 ? "relief" : "shock",
    gesture: sink > 0.78 ? undefined : "horror",
  }, { blobK: 1, scale: 1.14 });
  quayCrowd(c, sink > 0.78 ? "relief" : sink > 0.15 ? "horror" : "shock", 36, FOLK, 24, undefined, 4);
};

/** explain-scene anchors, aligned to world.ts buildExplain: dock top y=1.0 (edge x=6.9),
 *  canoe+wardrobe x=4.6 z=-1 in the water, sailors on the dock edge x=8 z=+-6.5, audience
 *  x=12.5 in front of the section board (x=14.2). */
export const EXPLAIN = {
  dockY: 1.0, presenter: [8, 1.0, 6.5] as V3, pusher: [8, 1.0, -6.5] as V3,
  wardrobe: [4.6, 0.42, -1.0] as V3, audienceX: 12.5,
};
const shot10 = (c: Ctx) => { // EXPLANATION: two sailors demonstrate beside the canoe/wardrobe prop.
  // Scale 1.25 so gestures/expressions read; wardrobe tips over u 0.55..0.85 (world.ts): the
  // pusher's lean + push pose build through that window, the presenter points at the wardrobe
  // then throws both arms up; the audience gasps, then applauds/cheers.
  const rock = Math.sin(c.t * 2.2);
  const tip = smooth(clamp01((c.u - 0.5) / 0.32));
  const tipped = c.u > 0.85;
  put(c, pick(RUNNERS, 2), ...EXPLAIN.presenter, {
    mode: "stand", facing: -1, look: -1,
    expr: tipped ? "laugh" : "grin",
    gesture: tipped ? "bothUp" : "pointL", // point at the wardrobe/canoe, up-left on screen
    tilt: q(-3 + 2.2 * rock, 2),
  }, { blobK: 0.8, scale: 1.25 });
  put(c, pick(RUNNERS, 5), ...EXPLAIN.pusher, {
    mode: "stand", facing: 1, look: 1,
    expr: tipped ? "shock" : c.u > 0.5 ? "nervous" : "smile",
    gesture: tipped ? "horror" : "push",
    // lean into the push as the wardrobe goes: gentle rock-pulse before, full shove through the tip
    tilt: q(4 + 2 * Math.sin(c.t * 2.2 + 1.2) * (1 - tip) + 11 * tip, 2),
  }, { blobK: 0.8, scale: 1.25 });
  for (let i = 0; i < 8; i++) { // audience behind, reacting to the tip
    const mood: Mood = tipped ? "cheer" : c.u > 0.55 ? "shock" : "watch";
    const arms = armsFor(mood, i, c.t);
    put(c, pick(FOLK, i * 4 + 2), EXPLAIN.audienceX + (i % 2) * 1.2, EXPLAIN.dockY, -7 + i * 2.0, {
      mode: "stand", expr: exprFor(mood, i), facing: -1, look: -1,
      gesture: arms.gesture, wave: arms.wave,
      tilt: q((hh(i, 27) - 0.5) * 2, 2),
    }, { blobK: 0.8, scale: 1.16 });
  }
};

const shot11 = (c: Ctx) => { // RAISED 1961: shore crowd at the quay rail (front row x=18.7) in
  // period dress — fedoras/straw boaters, bright dresses, handbags — cameras held up (photo
  // gesture, every 5th), applauding as she breaks surface; workers on the camera-side pontoon
  // (deck top y=0.9, x=-13.5) pointing/waving, clear of the A-frames (z -14/0/14).
  const raised = ev(c, "raised", c.dur * 0.4);
  quayCrowd(c, after(c, raised) ? "cheer" : "watch", 52, F61, 24, "camera", 6, 18.7);
  [[-13.5, -19], [-13.5, -8], [-13.5, 7], [-13.5, 19], [13.5, -8], [13.5, 10]].forEach(([x, z], i) => {
    const bob = 0.03 * Math.sin(c.t * 1.8 + i * 2);
    put(c, pick(F61, i * 6 + 1), x, 0.9 + bob, z, {
      mode: "stand", expr: after(c, raised) ? "grin" : "neutral", look: x < 0 ? 1 : -1, facing: x < 0 ? 1 : -1,
      gesture: after(c, raised) ? (i % 2 ? "bothUp" : "point") : i % 2 ? "point" : undefined,
      tilt: q((hh(i, 25) - 0.5) * 2.4, 2),
    }, { blobK: 0.5, scale: 1.12 });
  });
};

const shot12 = (c: Ctx) => { // MUSEUM: visitors small against the hull (scale 1.0, muted palette),
  // clustered at the walkway rails with feet planted on the deck tops (walkways x=+-11.3..13.9,
  // tops y=4/10/16, inner rail x=+-11.3). Camera-side groups are seen from behind (back view,
  // heads tilted up at the hull, phones held up); far-side groups face the camera/hull in
  // three-quarter. No floating groups: every cluster sits on a real walkway level.
  type Cl = { x: number; y: number; cz: number; back: boolean; n: number };
  const clusters: Cl[] = [
    { x: -12.1, y: 4, cz: -9, back: true, n: 4 }, { x: -12.1, y: 4, cz: 3, back: true, n: 3 },
    { x: -12.1, y: 4, cz: 14, back: true, n: 4 }, { x: -12.1, y: 10, cz: -4, back: true, n: 3 },
    { x: -12.1, y: 10, cz: 10, back: true, n: 3 }, { x: -12.1, y: 16, cz: 4, back: true, n: 2 },
    { x: 12.1, y: 10, cz: -7, back: false, n: 3 }, { x: 12.1, y: 10, cz: 8, back: false, n: 3 },
    { x: 12.1, y: 16, cz: 0, back: false, n: 2 }, { x: 12.1, y: 4, cz: 16, back: false, n: 3 },
  ];
  let i = 0;
  for (const cl of clusters) for (let k = 0; k < cl.n; k++, i++) {
    const who = pick(VIS, i * 5 + k);
    const photo = k === 1, pointing = k === 0;
    put(c, who, cl.x + (hh(i, 13) - 0.5) * 0.7, cl.y, cl.cz + (k - (cl.n - 1) / 2) * 1.05, {
      mode: "stand", expr: exprFor(i % 4 === 0 ? "proud" : "watch", i),
      look: cl.x < 0 ? 1 : -1, facing: cl.x < 0 ? 1 : -1, back: cl.back,
      headTilt: cl.back ? -6 : -4, // looking up at the towering hull
      gesture: photo ? "photo" : pointing ? (cl.x < 0 ? "point" : "pointL") : undefined,
      prop: photo ? "phone" : null,
      wave: k === 2 && i % 2 === 0 ? q(Math.sin(c.t * 5 + i), 6) : undefined,
      tilt: q((hh(i, 26) - 0.5) * 1.8, 2),
    }, { blobK: 0.65, scale: who.o.build === "kid" ? 0.92 : 1.0 });
  }
};

/** everything with a face in shot `id` at absolute time t (seconds) */
export const stage = (id: number, t: number, state: ShipState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1] ?? SHOTS[SHOTS.length - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const lt = t - s.a / FPS, dur = Math.max(0.1, (s.b - s.a) / FPS);
  const swaps = Object.values(EVENTS).filter((v) => typeof v === "number");
  const c: Ctx = { id, t, lt, dur, u: clamp01(lt / dur), state, cam, out, swaps };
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
    case 12: shot12(c); break;
    default: quayCrowd(c, "watch", 24); deckCrew(c, "watch", 8); break;
  }
  return out;
};

// ---------------- one-off effects (for world.ts) ----------------
/** splash crown at water position (x, z): call every frame; it plays for 1.1 s after tLand (absolute seconds).
 *  scale 1 = ~3.4 m wide crown. Safe to call outside the window (no-op). */
export const splashFx = (out: Stage, x: number, z: number, scale: number, tLand: number, t: number) => {
  const u = (t - tLand) / 1.1;
  if (u < 0 || u >= 1) return;
  out.fx.push({ key: `splash${q(u, 30)}`, cw: 800, ch: 800, draw: (p) => fxSplash(p, q(u, 30)), x, y: 1.55 * scale, z, w: 3.4 * scale, h: 3.4 * scale });
  const r = q(clamp01(u * 1.2), 30);
  out.fx.push({ key: `ring${r}`, cw: 600, ch: 600, draw: (p) => fxRing(p, r), x, y: 0.035, z, w: 3.2 * scale, h: 3.2 * scale, flat: true });
};
/** jittering strain ticks at world points (rigging/mast creaks): call while the gust strains the ship */
export const creakFx = (t: number, pts: V3[], out: Stage, size = 0.8) =>
  pts.forEach(([x, y, z], i) => {
    const u = q((t * 1.3 + i * 0.37) % 1, 30);
    out.fx.push({ key: `creak${u}`, cw: 300, ch: 300, draw: (p) => fxCreak(p, u), x, y, z, w: size, h: size, rot: i * 0.6 - 0.6 });
  });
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
export { FPS };
