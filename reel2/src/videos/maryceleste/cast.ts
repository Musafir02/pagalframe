// Mary Celeste cast as lit flat sprites in the 3D world (1872). Each frame every character asks for a drawing (a key + a draw
// call); the pool keeps one canvas per distinct drawing, so crowds/runners in step share canvases. Characters are
// yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward the sun, painted
// crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards. Cards,
// effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
//
// Staging contract (CONTRACTS.md): stage(id, t, state, cam) with t in absolute seconds; deck people are placed
// via shipPoint() so feet stay planted through heel; reactions land LEAD (2 frames) before beat/EVENTS times.
// 9 shots per SHOT_PLAN.md; nobody on Mary Celeste in shots 1/5/6/7/9 except Deveau alone in 6.
// Actor count <= 26 per frame (cap ~40). Anchors exported as ANCHORS for WORLD/STORY alignment.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, sailor, crowd, silhouette, investigator,
  BRIGGS, SARAH, SOPHIA, MOREHOUSE, DEVEAU,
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
    this.mesh.onBeforeRender = (r, _sc, cam) => {
      const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920;
      // Foreground-shoulder cards draw over their own ship's bulwark/rigging occlusion — in r1 f645
      // Morehouse at the Dei Gratia rail anchor was completely absent from the still. SCENE-GATED to
      // shot 5's set only: the card must stand in the Dei Gratia foreground zone (within 6 m of the
      // Morehouse anchor; his crew line reaches 4.4 m from it) AND be < 4.5 m from camera. The old
      // distance-only rule also fired on seated Briggs in the cabin (shot 2, ~4.5 m from its camera),
      // drawing his legs/body THROUGH the desk front (r4 f180, transparent-desk effect); cabin,
      // inquiry and deck cards now always keep normal depth testing, so furniture occludes them
      // below the desktop/tabletop while face/torso/hands/letter above it stay visible. Depth is
      // still written for foreground cards, so DOF still blurs them as foreground. (At the current
      // shot-5 camera Morehouse is ~6.9 m out, so the rule is dormant there until a closer push-in.)
      const a = ANCHORS.deiGratia.morehouse;
      const p = this.mesh.position;
      const inDeiZone = (p.x - a[0]) ** 2 + (p.y - a[1]) ** 2 + (p.z - a[2]) ** 2 < 36;
      const fg = inDeiZone && p.distanceTo(cam.position) < 4.5;
      this.mat.depthTest = !fg; this.mesh.renderOrder = fg ? 3 : 1;
    };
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
const SAILORS = pool(7, (v) => sailor(v), "sail");       // the seven crew (also Dei Gratia hands)
const FOLK = pool(18, (v) => crowd(v), "folk");          // 1872 New York quay crowd
const INV = pool(6, (v) => investigator(v), "inv");      // Gibraltar inquiry
const BRG: Who = { i: 501, o: BRIGGS, okey: "briggs" };
const SAR: Who = { i: 502, o: SARAH, okey: "sarah" };
const SOP: Who = { i: 503, o: SOPHIA, okey: "sophia" };
const MOR: Who = { i: 504, o: MOREHOUSE, okey: "morehouse" };
const DEV: Who = { i: 505, o: DEVEAU, okey: "deveau" };
const HELM: Who = { i: 506, o: silhouette(0), okey: "helmsman" };
const pick = (arr: Who[], i: number): Who => ({ ...arr[((i % arr.length) + arr.length) % arr.length], i });

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: string = "day";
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
const CONTACT: Record<string, [number, number, number]> = {
  day: [0.2, 0.21, 0.33], dawn: [0.22, 0.22, 0.36], dusk: [0.24, 0.2, 0.33], golden: [0.24, 0.2, 0.33],
  cold: [0.2, 0.24, 0.38], fog: [0.3, 0.32, 0.42], warm: [0.3, 0.22, 0.24], interior: [0.28, 0.22, 0.26],
};
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if ((LNAME === "day" || LNAME === "dawn" || LNAME === "dusk") && k > 0.75) {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h;
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME] ?? CONTACT.day, k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};
// ---------------- staging anchors (for WORLD / STORY alignment; report any move) ----------------
// Ship: bow z=-15.5, stern z=+15.5, beam x+-4, DECK_Y=3.2, camera side -x (CONTRACTS.md).
// Interiors are sets offset far +x; cameras sit on the -x side of each set looking +x, people face -x.
// Dei Gratia foreground deck is at -x with her people looking +x toward Mary Celeste at the origin.
// NY quay is behind the ship at +x (crowd faces -x toward ship/camera), top QUAY_Y.
export const ANCHORS = {
  // QA r1 fix: Briggs offset +z of the lamp/books sightline (lamp z=-0.62, books z=-0.68 on the desk),
  // seated on a real chair height (toon seat:0.95) so head/torso/hands/letter clear the desktop;
  // Sarah/Sophia pulled closer (+x 202.2 -> 201.55) and scaled up, still soft beyond him.
  cabin: { floorY: 0, desk: [200, 0, 0] as V3, deskTopY: 0.8, briggs: [201.05, 0, 0.55] as V3, sarah: [201.55, 0, 2.05] as V3 }, // CABIN_X=200
  // QA r1 fix: seated row compressed into the inquiry camera's frame (z -0.7..2.15, was -2.5..2.5 with
  // two men off-frame left), pulled toward the table edge, seat:0.95 torsos above the tabletop.
  inquiry: { floorY: 0, table: [260, 0, 0] as V3, tableTopY: 0.82, seatedX: 261.1, standing: [261.0, 0, 2.45] as V3 }, // INQUIRY_X=260
  // CONFIRMED for story camera (-34,9,23.5) -> (-35.5,9.8,25): Morehouse at the Dei Gratia rail
  // (-28.2,5.6,21.2) projects sx~0.92 (large foreground lower-right); QA r2: side profile scale 1.45,
  // telescope tube sx ~0.68..0.89 pointing screen-left at Mary Celeste; crew line the same rail to his
  // left at scale 1.08. Raised-deck cheat +0.45 in shot5 so head/telescope clear her bulwark.
  deiGratia: { deckY: 5.6, morehouse: [-28.2, 5.6, 21.2] as V3, crewX: -28.6, crewZ: [16.8, 18.0, 19.2, 20.4] },
  quay: { y: QUAY_Y, x0: 7.6, gangplankZ: 8 },
  wheel: [0, DECK_Y, 10] as V3,            // ship-local, via shipPoint (wheel/log z~10)
  // QA r2 fix (f510): helmsman/writer stands aft of the log slate (world slate centre -1.7,DECK_Y+1.22,10.9)
  // in large side profile facing screen-left, chalk hand on the slate's right edge (projected sx~0.43,
  // sy~0.53 at f510; torso sx 0.48..0.64 clear of the chalk grid, wheel rim peeking behind him).
  logWriter: [-1.35, DECK_Y + 0.15, 11.7] as V3, // ship-local, via shipPoint; scale 1.42 in shot4
  // Family prominent at the stern rail foreground-right (story S3 elevated stern-quarter camera),
  // seven crew receding along the camera-side rail lane — QA r2: distance-graduated hero scale
  // 1.42-1.82 + raised-deck cheat y=DECK_Y+0.5 in shot3 so all 10 bodies count at f300 (sx 0.03..0.84).
  familyDeck: [-3.1, DECK_Y + 0.35, 8.6] as V3,  // ship-local stern rail; Sarah/Sophia just aft in shot3
};

type Ctx = { id: number; t: number; lt: number; dur: number; u: number; state: ShipState; cam: CamInfo; out: Stage; swaps: number[] };
/** absolute event time from EVENTS, falling back to shot-local seconds if the key is absent */
const ev = (c: Ctx, name: string, fallbackLt: number) => EVENTS[name] ?? (c.t - c.lt + fallbackLt);
const after = (c: Ctx, tAbs: number) => c.t >= tAbs - LEAD;

const put = (c: Ctx, who: Who, x: number, y: number, z: number, fo: FrontOpts,
  opt: { scale?: number; view?: { side: boolean; mirror: boolean }; so?: SideOpts; blobK?: number; roll?: number; mirror?: boolean } = {}) => {
  const scale = opt.scale ?? (who.o.build === "kid" ? 0.92 : who.o.build === "toddler" ? 0.85 : 1.04);
  const p = person(c.cam, who, x, y, z, opt.view ?? { side: false, mirror: false },
    { blink: lidAt(c.t, who.i, c.swaps), ...fo }, opt.so ?? {}, scale);
  if (opt.roll) p.roll = opt.roll;
  if (opt.mirror) p.mirror = true; // front card flipped (e.g. telescope tube pointing screen-left)
  c.out.places.push(p);
  if (opt.blobK) blob(c.out, x, y, z, scale, opt.blobK);
  return p;
};

/** someone standing/walking on Mary Celeste's deck: ship-local (x, z) -> world via shipPoint, feet planted
 *  through heel; brace tilt grows with heel. Deck is flat DECK_Y (bulwark top ~4.3, cabin top ~5.2). */
const onDeck = (c: Ctx, who: Who, x: number, z: number, fo: FrontOpts,
  opt: { scale?: number; view?: { side: boolean; mirror: boolean }; so?: SideOpts; blobK?: number; y?: number } = {}) => {
  const [px, py, pz] = shipPoint(x, opt.y ?? DECK_Y, z, c.state);
  return put(c, who, px, py, pz,
    { tilt: q(clamp(c.state.heel * 0.45, -6, 6), 1), ...fo },
    { blobK: 0.55, ...opt });
};

/** walking along the deck (side view when the camera sees the profile): march phase from distance so
 *  feet plant at ~0.8 m stride; dir = +1 toward stern, -1 toward bow. Returns world pos. */
const walkDeck = (c: Ctx, who: Who, x: number, z: number, dir: 1 | -1, dist: number,
  fo: FrontOpts, scale = 1.04, y = DECK_Y) => {
  const [px, py, pz] = shipPoint(x, y, z, c.state);
  const view = viewOf(c.cam, px, pz, 0, dir);
  const phase = q((dist / 1.6) % 1, 24);
  put(c, who, px, py, pz,
    { mode: "march", phase, lift: 46, tilt: q(clamp(c.state.heel * 0.4, -5, 5), 1), ...fo },
    { view, scale, blobK: 0.5,
      so: { mode: "march", phase, expr: fo.expr, blink: lidAt(c.t, who.i, c.swaps),
        stride: q(clamp(view.fs, 0.35, 1), 10), lean: q(clamp(c.state.heel * 0.35, -4, 4), 1),
        gesture: fo.gesture, prop: fo.prop } });
  return [px, py, pz] as V3;
};

// ---------------- per-shot staging (9 shots, SHOT_PLAN.md; max ~26 actors, cap ~40) ----------------
// Shot 1 HOOK (0-4s): ghost ship, empty deck. Nobody. Ever.
const shot1 = (_c: Ctx) => {};

// Shot 2 LETTER (4-8s): warm cabin. Briggs seated at the desk writing (pen scratching, gaze down,
// pauses and looks up hopeful near the end of the line); Sarah soft behind cradling Sophia.
const shot2 = (c: Ctx) => {
  const A = ANCHORS.cabin;
  const lookUp = c.u > 0.78; // reaction lands before the line turns hopeful
  const scratch = lookUp ? 0 : q(Math.sin(c.t * 11) * 0.85, 6);
  // QA r3 polish (anchors unchanged, local offsets only): the whole family group shifts -z so Sophia
  // is no longer cropped at the right edge (head sx 0.97 -> 0.88 at f180) and Briggs sits left of
  // centre (sx 0.49 -> 0.41), still clear of the desk lamp at the left edge (sx ~0.13) — lamp and
  // letter now frame him instead of crowding the family out of frame.
  put(c, BRG, A.briggs[0], A.briggs[1], A.briggs[2] - 0.18, {
    mode: "sit", seat: 0.95, facing: -1, look: lookUp ? -1 : 0, gaze: lookUp ? 0 : 1,
    expr: lookUp ? "smile" : "neutral", headTilt: lookUp ? -2 : 5,
    gesture: lookUp ? "hold" : "write", write: scratch, prop: lookUp ? "letter" : "pen",
    tilt: 2,
  }, { scale: 1.16, blobK: 0.7 });
  // Sarah standing behind-right, Sophia cradled at her chest; both gentle, hopeful
  const sway = q(Math.sin(c.t * 1.6) * 1.6, 2);
  put(c, SAR, A.sarah[0], A.sarah[1], A.sarah[2] - 0.3, {
    mode: "stand", facing: -1, look: -1, expr: c.u > 0.6 ? "smile_closed" : "smile",
    gesture: "cradle", tilt: sway, headTilt: 3,
  }, { scale: 1.12, blobK: 0.8 });
  put(c, SOP, A.sarah[0] - 0.37, A.floorY + 0.98 + 0.012 * Math.sin(c.t * 1.6), A.sarah[2] - 0.3, {
    mode: "sit", seat: 0.2, facing: -1, look: -1, expr: c.u > 0.5 ? "grin" : "smile",
    wave: c.u > 0.72 ? q(Math.sin(c.t * 7), 6) : undefined, tilt: sway,
  }, { scale: 0.94 });
};

// Shot 3 DEPARTURE (8-15s): QA r3 polish — family + seven crew COUNTABLE at 90x160 thumbnail
// (r3 f300: people collapsed to dots, first crew cropped at sx 0.01, an extra pale quay head
// behind the mid-deck crew at sx ~0.42 muddied the count, rigging crossed faces). Anchors
// unchanged. Fixes, all cast-side: (1) crew z re-spaced for EVEN screen spacing — heads land at
// sx ~0.06/0.15/0.23/0.31/0.38/0.48/0.55 at f300, family 0.72/0.82/0.88, with the mainmast
// (sx ~0.65) in the gap before Briggs and nobody on the foremast pole (sx ~0.19); (2) hero scale
// up ~15% (crew 1.70-1.95 graduated by distance, family 1.55-1.72) so each body is ~12-16% of
// frame height; (3) rail lane pulled to x=-3.55 (camera-side of the shroud plane at face height,
// so lower rigging passes behind bodies instead of over faces), alternating x=-3.05 inboard for
// head separation; (4) quay crowd REMOVED — every quay head behind the ship projects into the
// crew band (that was the extra pale head), so the ten aboard are now the only heads in frame;
// warehouses/quay/gangplank still carry the port. Distinct arm silhouettes + brighter, mutually
// contrasting sailor coats/hats (toon.ts) keep neighbours separable at thumbnail size.
const shot3 = (c: Ctx) => {
  const cheer = c.u > 0.45; // sails rise / ship pulls away: waving turns to cheers
  const driftZ = 0.8 * smooth(c.u); // slight aft shift as she pulls away; line stays framed
  const railY = DECK_Y + 0.5;
  const famZ = ANCHORS.familyDeck[2] + driftZ; // Briggs at the stern rail, Sarah/Sophia just aft
  onDeck(c, BRG, -3.1, famZ, {
    mode: "stand", facing: -1, look: -1,
    expr: cheer ? "grin" : "smile", gesture: cheer ? "raise" : undefined,
    wave: cheer ? undefined : q(Math.sin(c.t * 5.5), 6), // captain waves farewell with the family
  }, { scale: 1.72, y: railY });
  onDeck(c, SAR, -2.95, famZ + 1.45, {
    mode: "stand", facing: -1, look: -1,
    expr: cheer ? "laugh" : "smile_closed", wave: q(Math.sin(c.t * 6.5), 6),
  }, { scale: 1.66, y: railY });
  onDeck(c, SOP, -2.8, famZ + 2.3, { // beside Sarah at the rail, waving both arms when cheerful
    mode: "stand", facing: -1, look: -1,
    expr: cheer ? "laugh" : "grin",
    gesture: cheer ? "bothUp" : undefined, wave: cheer ? undefined : q(Math.sin(c.t * 8), 6),
  }, { scale: 1.55, y: railY + 0.42 }); // lifted at the rail so Sophia reads beside Sarah, not a head behind the bulwark
  // seven crew, each with a job, z chosen for even screen spacing at f300 (see header), x alternating
  // rail (-3.55, in front of the shrouds) / inboard (-3.05). Scale grows with distance from the
  // stern-quarter camera so all seven land the same size on screen.
  const haul = q(Math.sin(c.t * 2.6) * 4, 2);
  const crew: { x: number; z: number; fo: FrontOpts; scale: number }[] = [
    { x: -3.55, z: -7.0, scale: 1.95, fo: { mode: "stand", facing: -1, look: -1, expr: cheer ? "grin" : "smile", gesture: "point", headTilt: -7 } }, // pointing up at the rising sails
    { x: -3.05, z: -4.9, scale: 1.9, fo: { mode: "stand", facing: -1, look: -1, expr: "nervous", gesture: "grip", tilt: haul } },                    // hauling a line
    { x: -3.55, z: -1.7, scale: 1.86, fo: { mode: "stand", facing: 1, look: 1, expr: "neutral", gesture: "push", tilt: -haul } },                      // hauling, opposite phase
    { x: -3.05, z: 0.1, scale: 1.82, fo: { mode: "stand", facing: -1, expr: "smile", gesture: "cradle", prop: "barrel", tilt: q(Math.sin(c.t * 3.2) * 2, 2) } }, // loading a cask
    { x: -3.55, z: 2.2, scale: 1.78, fo: { mode: "stand", facing: -1, look: -1, expr: cheer ? "laugh" : "grin", wave: q(Math.sin(c.t * 6 + 2), 6) } },  // waving to the quay
    { x: -3.05, z: 4.1, scale: 1.74, fo: { mode: "stand", facing: -1, look: -1, expr: "neutral", gesture: "salute" } },                                 // saluting the family aft
    { x: -3.55, z: 6.0, scale: 1.7, fo: { mode: "stand", facing: -1, look: -1, expr: cheer ? "grin" : "neutral", gesture: cheer ? "bothUp" : "raise" } }, // cheering aft
  ];
  crew.forEach((j, i) => onDeck(c, pick(SAILORS, i), j.x, j.z + driftZ, j.fo,
    { scale: j.scale, y: railY }));
  // No quay crowd (QA r3): quay heads behind the hull project into the crew band and break the
  // ten-person count — the extra pale head mid-deck in r3 f300 was a quay figure at sx ~0.42.
  // FOLK pool kept for other shots/compat; the port reads from warehouses, quay and gangplank.
};

// Shot 4 LAST ENTRY (15-19s): QA r2 fix — the writer EXISTS (r2 f510: slate a tiny prop, no hand, no
// writer; the old back-view figure at x0.9,z8.6 hid behind wheel/binnacle at scale 1.06). Now one
// anonymous helmsman in LARGE side profile (scale 1.42, ~42% of frame height at f510) standing aft of
// the log slate at ANCHORS.logWriter, facing screen-left (mirrored side card), bowed over the slate
// with BOTH hands forward: chalk hand scratching on the slate's right edge, far hand steadying it.
// He is on the camera side of the slate plane, so the hand/chalk draw over the chalk grid, while his
// torso (sx 0.48..0.64) stays clear of the grid (sx ~0.18..0.45) and the wheel rim peeks behind him.
// The chalk freezes mid-line when the entry stops (u>0.62) — hand stays on the slate, sway dies.
// Nobody else.
const shot4 = (c: Ctx) => {
  const stopped = c.u > 0.62;
  const scratch = stopped ? 0 : q(Math.sin(c.t * 9) * 0.85, 6); // chalk scratching, then frozen mid-entry
  const [wx, wy, wz] = ANCHORS.logWriter;
  onDeck(c, HELM, wx, wz, { mode: "stand", expr: "neutral" }, {
    scale: 1.42, y: wy, blobK: 0.45,
    view: { side: true, mirror: true }, // profile facing screen-left, toward the slate
    so: {
      mode: "stand", expr: stopped ? "nervous" : "neutral", blink: lidAt(c.t, HELM.i, c.swaps),
      gesture: "write", prop: "chalk", write: scratch,
      lean: stopped ? 3 : 7, // bowed over the slate; straightens a touch as the hand stops
    },
  });
  if (c.state.gust > 0.5) creakFx(c.t, [shipPoint(-1, DECK_Y + 8, -8, c.state)], c.out, 0.9);
};

// Shot 5 DISCOVERY (19-24s): QA r2 fix — Morehouse + telescope READ (r2 f645: blurred blank faces, no
// telescope anywhere). He stays at the confirmed rail anchor (-28.2,5.6,21.2) but is now a large side
// PROFILE (scale 1.45, mirrored side card facing screen-left toward Mary Celeste) instead of a front
// card: profile + long bright-brass tube to the eye, both hands supporting it (toon side telescope),
// tube spanning sx ~0.68..0.89 at f645 aimed at Mary's deck/hull, beard/cap profile clear of the tube.
// Story is reducing DOF for this shot (cInf 2.2, focus midway) so face + tube stay sharp. Four crew
// line the same rail smaller (scale 1.08) pointing / shielding / gripping. Mary Celeste: nobody.
const shot5 = (c: Ctx) => {
  const A = ANCHORS.deiGratia;
  const raised = c.u > 0.06 && c.u < 0.86; // telescope up almost immediately, held, lowered for the shock
  const tense = c.u > 0.62;
  put(c, MOR, A.morehouse[0], A.deckY + 0.45, A.morehouse[2], { mode: "stand", expr: "stern" }, {
    scale: 1.45, blobK: 0.6,
    view: { side: true, mirror: true }, // profile facing screen-left: telescope points at Mary Celeste
    so: {
      mode: "stand", blink: lidAt(c.t, MOR.i, c.swaps),
      expr: c.u >= 0.86 ? "shock" : tense ? "nervous" : "stern",
      gesture: raised ? "telescope" : c.u >= 0.86 ? "horror" : "grip",
      prop: raised ? "telescope" : null,
      lean: raised ? 2 : 0, // slight forward lean into the telescope
    },
  });
  const jobs: { g: Gesture; e: Expr }[] = [
    { g: "point", e: tense ? "shock" : "nervous" },
    { g: "shield", e: "nervous" },
    { g: "grip", e: tense ? "nervous" : "neutral" },
    { g: "pointL", e: tense ? "shock" : "neutral" },
  ];
  jobs.forEach((j, i) => {
    put(c, pick(SAILORS, i * 2 + 1), A.crewX, A.deckY + 0.3, A.crewZ[i], {
      mode: "stand", facing: 1, look: 1, expr: j.e, gesture: j.g,
      headTilt: j.g === "shield" ? -4 : 0, tilt: q((hh(i, 24) - 0.5) * 2.4 + Math.sin(c.t * 1.3 + i) * 0.8, 2),
    }, { scale: 1.08, blobK: 0.6 }); // smaller than Morehouse (1.45): he is the subject, they are witnesses
  });
};

// Shot 6 BOARDING (24-27s): Deveau alone, full body. QA r3 polish: scale 1.3 -> 1.58 and lane
// x=-1.2 -> -1.55 (toward camera, clear of the cabin wall/door plane) so at f765 he is ~35% of
// frame height instead of ~15% visible — aloneness acted AND staged, shocked face thumbnail-
// readable. Slight raised-deck cheat (y=DECK_Y+0.3), path timing matched to the story S6
// tracking camera: steps aboard at the stern (z11.8), walks to the cabin door (z9.3) calling
// out, listens in frame. Nobody else.
const shot6 = (c: Ctx) => {
  const lt = c.lt, railY = DECK_Y + 0.3, SC = 1.58;
  // z path (ship-local): 11.8 aboard -> 9.6 call-out (f~765) -> 9.3 at the cabin door, listening.
  // Lane x=-1.55 (aft deck, door at x0/z8.9) keeps him centred under the story S6 tracking camera.
  const zAt = (t: number) => t < 0.45 ? 11.8
    : t < 1.5 ? 11.8 - (t - 0.45) * 2.1
    : t < 1.85 ? 9.6
    : Math.max(9.3, 9.6 - (t - 1.85) * 0.6);
  const z = zAt(lt), dist = 11.8 - z;
  if (lt < 0.45) { // just stepped aboard, taking in the empty deck
    onDeck(c, DEV, -1.55, z, {
      mode: "stand", facing: -1, look: -1, expr: "nervous", gesture: "grip", headTilt: -3,
    }, { scale: SC, y: railY });
  } else if (lt < 1.5) { // hurried search forward beside the deckhouse, glancing side to side
    walkDeck(c, DEV, -1.55, z, -1, dist,
      { expr: "nervous", facing: (Math.floor(lt * 1.6) % 2 ? -1 : 1) as -1 | 1 }, SC, railY);
  } else if (lt < 1.85) { // calls out (centred at the QA frame f765)
    onDeck(c, DEV, -1.55, z, {
      mode: "stand", facing: -1, look: -1, expr: "shock", gesture: "call", headTilt: -6,
    }, { scale: SC, y: railY });
  } else if (lt < 2.6) { // no answer: edges toward the cabin door
    walkDeck(c, DEV, -1.55, z, -1, dist, { expr: "nervous", facing: -1 }, SC, railY);
  } else { // silence: stops at the door, listens, head turning slowly
    onDeck(c, DEV, -1.55, z, {
      mode: "stand", facing: Math.sin(c.t * 0.9) > 0 ? -1 : 1, look: -1,
      expr: "nervous", headTilt: q(Math.sin(c.t * 1.7) * 5, 1),
    }, { scale: SC, y: railY });
  }
  if (c.state.gust > 0.35) creakFx(c.t, [shipPoint(0, DECK_Y + 7, 5, c.state), shipPoint(-2, DECK_Y + 5, -8, c.state)], c.out, 0.8);
};

// Shot 7 EVIDENCE (27-32s): nobody. Only a faint creak tick near the empty stern davits.
const shot7 = (c: Ctx) => {
  creakFx(c.t, [shipPoint(-2.5, DECK_Y + 2.2, 15.2, c.state)], c.out, 0.7); // empty davits z~15.5
};

// Shot 8 INQUIRY (32-35s): Gibraltar room. QA r3 polish — model ship off faces via seating shift
// (r3 f1005: model sails/rigging crossed two seated faces at sx 0.69/0.82, right man cropped at
// sx 0.93, investigators small/clustered). Anchors unchanged (table/seatedX/standing export kept;
// local offsets only). New seating: FOUR seated shifted -z clear of the model (heads sx
// ~0.12/0.29/0.44/0.57 at f1005, model fore sail sx ~0.72), scale 1.08 -> 1.16; TWO standing
// behind/right of the model with heads above its sails (sx ~0.75 and ~0.89, un-cropped) — six
// investigators total, every face clear, head-shaking in turns, one writing notes, the far
// standing man pointing at the evidence then throwing both hands up. No answers.
const shot8 = (c: Ctx) => {
  const A = ANCHORS.inquiry;
  const zs = [-1.5, -0.85, -0.2, 0.45];
  zs.forEach((z, i) => {
    const shake = q(Math.sin(c.t * 3.4 + i * 1.9) * (c.u > 0.35 ? 6 : 2), 1); // head shakes build
    const writing = i === 1;
    put(c, pick(INV, i), A.seatedX + (i % 2) * 0.18, A.floorY, z, {
      mode: "sit", seat: 0.95, facing: -1, look: -1, gaze: writing ? 1 : 0.3,
      expr: c.u > 0.7 ? "nervous" : i % 2 ? "stern" : "neutral",
      gesture: writing ? "write" : i % 2 ? "grip" : "hold",
      write: writing ? q(Math.sin(c.t * 9) * 0.8, 6) : undefined,
      prop: writing ? "pen" : null,
      headTilt: shake, tilt: q((hh(i, 26) - 0.5) * 2, 2),
    }, { scale: 1.16, blobK: 0.65 });
  });
  // standing pair beyond the model: heads above the model sails, faces clear of its rigging
  put(c, pick(INV, 4), A.seatedX + 0.4, A.floorY, 1.85, {
    mode: "stand", facing: -1, look: -1,
    expr: c.u > 0.7 ? "nervous" : "neutral",
    gesture: "hold", headTilt: q(Math.sin(c.t * 3.4 + 4 * 1.9) * (c.u > 0.35 ? 5 : 2), 1),
  }, { scale: 1.26, blobK: 0.8 });
  put(c, pick(INV, 5), A.standing[0], A.standing[1], A.standing[2] - 0.25, {
    mode: "stand", facing: -1, look: -1,
    expr: c.u > 0.68 ? "shock" : "stern",
    gesture: c.u > 0.68 ? "bothUp" : "pointL", headTilt: c.u > 0.68 ? -4 : 2,
  }, { scale: 1.24, blobK: 0.85 });
};

// Shot 9 FINAL (35-40s): ghost ship into fog, empty davits. Nobody.
const shot9 = (_c: Ctx) => {};

/** expression-swap beat times (absolute s) per shot: blinks hide the swaps, reactions lead by LEAD */
const BEATS: Record<number, number[]> = {
  2: [7.1], 3: [11.2], 4: [17.5], 5: [19.9, 22.1], 6: [24.7, 26.0, 26.55], 8: [33.0, 34.0],
};

/** everything with a face in shot `id` at absolute time t (seconds).
 *  People on Mary Celeste only in shots 2 (cabin set), 3, 4 (silhouette) and 6 (Deveau alone);
 *  shots 1, 7, 9 empty, shot 5 people are on Dei Gratia, shot 8 in the inquiry set. */
export const stage = (id: number, t: number, state: ShipState, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1] ?? SHOTS[SHOTS.length - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const lt = t - s.a / FPS, dur = Math.max(0.1, (s.b - s.a) / FPS);
  const swaps = [...(BEATS[id] ?? []), ...Object.values(EVENTS).filter((v) => typeof v === "number")];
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
    default: break; // unknown shot: empty stage, never a stray crowd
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
