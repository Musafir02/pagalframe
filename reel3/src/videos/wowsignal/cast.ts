// Wow! Signal cast as lit flat sprites in the 3D world (1977). Each frame every character asks for a drawing (a key + a draw
// call); the pool keeps one canvas per distinct drawing, so crowds/runners in step share canvases. Characters are
// yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward the sun, painted
// crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards. Cards,
// effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
//
// Staging contract (CONTRACTS.md): stage(id, t, state, cam) with t in absolute seconds, state = SignalState;
// reactions land LEAD (2 frames) before beat/EVENTS times. 10 shots per SHOT_PLAN.md; people only in shots
// 2 (field silhouettes), 3/4/5 (Jerry + office), 8 (searchers). Nobody in hook/graph/cosmos/cloud/ending.
// Actor count <= 6 per frame (cap ~25). Anchors exported as ANCHORS for WORLD/STORY alignment.
// Desk contract: desk top y=1.05 at OFFICE_X, printout sheet centre (OFFICE_X, 1.06, 0), Jerry +x side.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, officeWorker, searcher, silhouette, JERRY, JERRY_SWEATER, CIRCLE_HAND, WRITE_HAND, PEN_TIP, DESK_CROP_SHIFT,
  fxBurst, fxStars, fxRing, fxShadow, fxContact, fxSparkle,
  Outfit, Expr, FrontOpts, SideOpts, Gesture,
} from "./toon";
import {
  FPS, SHOTS, EVENTS, OFFICE_X, V3, smooth, clamp01, SignalState,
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
      // Hero printout CU (shot 4): when the camera is within 1.7 m of the desk sheet centre, Jerry's
      // card draws over the sheet so the red pen/hand circle ON the printout instead of being occluded
      // by it (his card stands +x of the sheet, camera -x). Scene-gated to that CU only: shot 3/5
      // cameras are farther out, so desk occlusion of his legs/lower body stays normal there.
      // Depth is still written, so DOF blurs him as foreground if the shot asks for it.
      // QA r2: that foreground rule also drew his seated stick legs over the sheet (standing ON the
      // printout). Shot 4 now uses toon's deskCrop drawing (no legs, torso extended past the card
      // bottom, body shifted up inside the card), so only head/torso/arm/pen draw over the sheet and
      // the shirt is cropped by the frame bottom. uVShift offsets cardshade's head/torso v zones by
      // the same shift for that drawing only (identified by its pool key, since world.ts does not
      // pass place flags through to the Actor), keeping its shading identical to the unshifted body.
      const p = this.mesh.position;
      const nearSheet = (cam.position.x - OFFICE_X) ** 2 + (cam.position.y - 1.06) ** 2 + cam.position.z ** 2 < 2.89;
      const inOffice = Math.abs(p.x - OFFICE_X) < 1.6 && Math.abs(p.z) < 1.6;
      const fg = nearSheet && inOffice;
      this.mat.depthTest = !fg; this.mesh.renderOrder = fg ? 3 : 1;
      CARD_K.uVShift.value = this.r?.key.includes('"deskCrop":true') ? DESK_CROP_SHIFT / 1000 : 0;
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
const OFFICE = pool(6, (v) => officeWorker(v), "off");   // 1977 office colleagues (shots 3/5 bg)
const SEARCH = pool(4, (v) => searcher(v), "srch");      // Big Ear field searchers (shots 2/8)
const SIL = pool(2, (v) => silhouette(v), "sil");        // field scale silhouettes
const JER: Who = { i: 601, o: JERRY, okey: "jerry" };
const JER2: Who = { i: 602, o: JERRY_SWEATER, okey: "jerrySweater" };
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
  night: [0.16, 0.18, 0.34], dusk: [0.24, 0.2, 0.33], office: [0.3, 0.22, 0.24], warm: [0.3, 0.22, 0.24],
  graph: [0.2, 0.2, 0.36], cosmos: [0.16, 0.18, 0.34], search: [0.22, 0.22, 0.36],
  cloud: [0.18, 0.22, 0.4], final: [0.16, 0.18, 0.34],
};
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if ((LNAME === "dusk" || LNAME === "search") && k > 0.75) { // low-sun tail outdoors only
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
// Office set at OFFICE_X (CONTRACTS): desk top y=1.05, printout sheet centre (OFFICE_X, 1.06, 0) tilted
// toward camera, Jerry on the +x side facing -x/camera. Jerry's seated card is raised (y cheat, chair +
// legs hidden behind the desk) and scaled hero-size so his hands land ON the sheet at desk height:
// scan/circle hand design y=613 -> local (975-613)*SU = 0.782 m x scale; scale 1.22 + y 0.16 -> hand
// y = 1.11, pen tip ~0.05 below the hand -> on the sheet. Shot 4 solves the card position from the
// sheet centre exactly (see jerryCircling). Big Ear field: ground y=0, feed horn near z=+6 (CONTRACTS);
// field figures stand near the feed / ground plane for scale, clear of the reflectors (z=+-16).
export const ANCHORS = {
  office: {
    floorY: 0, desk: [OFFICE_X, 0, 0] as V3, deskTopY: 1.05, sheet: [OFFICE_X, 1.06, 0] as V3,
    jerrySeated: [OFFICE_X + 0.82, 0.16, 0.18] as V3, jerryScale: 1.22,
    jerryStanding: [OFFICE_X + 0.78, 0, 0.12] as V3, // shot 5, holding the printout
    colleagues: [[OFFICE_X + 1.7, 0, -1.7], [OFFICE_X + 1.55, 0, 1.85]] as V3[], // bg desks, soft
  },
  field: {
    feed: [0, 0, 6] as V3,
    silhouettes: [[2.6, 0, 4.6], [-3.4, 0, 1.2]] as V3[], // shot 2 scale figures near feed / ground plane
    searchers: [[2.2, 0, 4.2], [-2.8, 0, 0.6], [4.6, 0, 7.4]] as V3[], // shot 8
  },
};

type Ctx = { id: number; t: number; lt: number; dur: number; u: number; state: SignalState; cam: CamInfo; out: Stage; swaps: number[] };
/** absolute event time from EVENTS, falling back to shot-local seconds if the key is absent */
const ev = (c: Ctx, name: string, fallbackLt: number) => EVENTS[name] ?? (c.t - c.lt + fallbackLt);

const put = (c: Ctx, who: Who, x: number, y: number, z: number, fo: FrontOpts,
  opt: { scale?: number; view?: { side: boolean; mirror: boolean }; so?: SideOpts; blobK?: number; roll?: number; mirror?: boolean } = {}) => {
  const scale = opt.scale ?? 1.04;
  const p = person(c.cam, who, x, y, z, opt.view ?? { side: false, mirror: false },
    { blink: lidAt(c.t, who.i, c.swaps), ...fo }, opt.so ?? {}, scale);
  if (opt.roll) p.roll = opt.roll;
  if (opt.mirror) p.mirror = true;
  c.out.places.push(p);
  if (opt.blobK) blob(c.out, x, y, z, scale, opt.blobK);
  return p;
};

/** Jerry seated at the desk, card position SOLVED so the pen TIP's ellipse centre (hand centre design
 *  point + PEN_TIP) sits exactly on the camera ray through `tipTarget` (a point on the sheet): the card
 *  stands at x = OFFICE_X + 0.5 on Jerry's side of the desk (depth absorbed by the shot-4 foreground
 *  rule in Actor), and y/z are solved from that ray, iterating the billboard yaw. Screen registration
 *  is what reads, so the tip tracks the ink even though the card is ~0.45 m behind the sheet. */
const jerryCircling = (c: Ctx, fo: FrontOpts, scale: number, tipTarget: V3, handCx: number, handCy: number) => {
  const x = OFFICE_X + 0.5;
  const lx = (handCx + PEN_TIP.dx - 300) * SU * scale, ly = (975 - (handCy + PEN_TIP.dy)) * SU * scale;
  let y = tipTarget[1] - ly, z = tipTarget[2];
  for (let i = 0; i < 4; i++) {
    const yaw = Math.atan2(c.cam.pos.x - x, c.cam.pos.z - z); // billboard yaw world.ts will apply
    const ox = lx * Math.cos(yaw), oz = -lx * Math.sin(yaw); // card-local +x in world (yaw about Y)
    const s = (x + ox - c.cam.pos.x) / (tipTarget[0] - c.cam.pos.x); // ray cam -> tipTarget at tip depth
    y = c.cam.pos.y + s * (tipTarget[1] - c.cam.pos.y) - ly;
    z = c.cam.pos.z + s * (tipTarget[2] - c.cam.pos.z) - oz;
  }
  put(c, JER, x, y, z, fo, { scale });
};

// ---------------- per-shot staging (10 shots, SHOT_PLAN.md; max 6 actors, cap ~25) ----------------
// Shot 1 HOOK (0-5s): night sky, Big Ear silhouette, pulse arrives. Nobody — scale comes from the dish.
const shot1 = (_c: Ctx) => {};

// Shot 2 TELESCOPE (5-17s): Big Ear recording, dusk->night. Two minimal silhouettes for scale only:
// one standing by the feed horn looking up at the reflectors, one walking the ground plane slowly
// with a clipboard (printout beat near the end: he stops and looks toward the equipment building).
const shot2 = (c: Ctx) => {
  const [a, b] = ANCHORS.field.silhouettes;
  put(c, pick(SIL, 0), a[0], a[1], a[2], {
    mode: "stand", facing: -1, look: -1, expr: "neutral", gesture: "shield", headTilt: -6,
    tilt: q(Math.sin(c.t * 0.7) * 1.2, 2),
  }, { scale: 1.02, blobK: 0.55 });
  const walk = smooth(clamp01((c.lt - 2) / 8)); // slow traverse, stops for the printout beat
  const bx = b[0] + walk * 3.4, bz = b[2] + walk * 1.6;
  const moving = c.lt > 2 && c.lt < 10;
  put(c, pick(SEARCH, 1), bx, b[1], bz, {
    mode: moving ? "stroll" : "stand", phase: q((walk * 3.75 / 1.6) % 1, 24), lift: 34,
    facing: 1, look: moving ? 1 : -1, expr: "neutral",
    gesture: moving ? undefined : "hold", prop: moving ? null : "paper",
    headTilt: moving ? 0 : -4,
  }, { scale: 1.0, blobK: 0.55 });
};

// Shot 3 PRINTOUT (17-28s): office. Jerry seated at the desk scanning fanfold columns — eyes track
// left-right in steps (look quantized so drawings cache), right hand slides along the rows, gaze down.
// Scanning slows from ~22.7s, eyes stop and WIDEN on 6EQUJ5 at EVENTS.find = 25s (blink hides the swap),
// hands freeze on the sheet, head lifts a touch. Two colleagues soft at bg desks (typing / reading).
const shot3 = (c: Ctx) => {
  const A = ANCHORS.office;
  const find = ev(c, "find", 8); // EVENTS.find = 25s: eyes stop on the column (story camera pushes in f720)
  const found = c.t >= find - LEAD;
  const slow = smooth(clamp01((c.t - (find - 2.3)) / 2.3)); // scan decelerates into the find
  const track = found ? 0 : Math.round(Math.sin(c.t * (2.6 - 1.9 * slow)) * 2) / 2; // eye steps -1..1
  const slide = found ? 0.35 : q(Math.sin(c.t * (1.7 - 1.2 * slow)) * (1 - 0.7 * slow), 6);
  put(c, JER, A.jerrySeated[0], A.jerrySeated[1], A.jerrySeated[2], {
    mode: "sit", seat: 0.95, facing: -1, look: track, gaze: found ? 0.55 : 1,
    expr: found ? "widen" : "scan", headTilt: found ? -3 : 6, tilt: 2,
    gesture: "scan", write: slide, prop: found ? "redpen" : null, // pen already in hand when it lands
  }, { scale: A.jerryScale, blobK: 0.6 });
  if (found && c.t < find + 0.9) { // tiny twinkle on the column as his eyes lock (not a label, a beat)
    const u = q(clamp01((c.t - find) / 0.9), 30);
    c.out.fx.push({ key: `spark${u}`, cw: 300, ch: 300, draw: (p) => fxSparkle(p, u),
      x: OFFICE_X - 0.12, y: 1.22, z: -0.18, w: 0.42, h: 0.42, soft: true });
  }
  // background colleagues: typist left-bg, reader right-bg (small, never competing with Jerry)
  put(c, pick(OFFICE, 0), A.colleagues[0][0], 0.1, A.colleagues[0][2], {
    mode: "sit", seat: 0.95, facing: -1, look: 0, gaze: 0.8, expr: "scan",
    gesture: "type", write: q(Math.sin(c.t * 9.5) * 0.85, 6), headTilt: 5,
  }, { scale: 1.02, blobK: 0.5 });
  put(c, pick(OFFICE, 4), A.colleagues[1][0], 0, A.colleagues[1][2], {
    mode: "stand", facing: -1, look: -1, expr: "neutral", gesture: "hold", prop: "paper",
    gaze: 0.7, headTilt: 4, tilt: q(Math.sin(c.t * 1.1 + 2) * 1.4, 2),
  }, { scale: 1.0, blobK: 0.55 });
};

// Shot 4 WOW (28-34s): hero CU printout. Jerry's red pen circles 6EQUJ5 (EVENTS.circle = 30.5s,
// 1.5s stroke), then scribbles "Wow!" beside it as the word lands (EVENTS.wowWord = 32.5s; world
// draws the ink 32.1-32.9s, the hand tracks it), then holds readable.
// QA r1 fix: scale 1.34 -> 1.0 and the pen moved to the left hand reaching left of the torso
// (toon CIRCLE_HAND), so the ray-solved card (see jerryCircling) parks Jerry at the frame's right
// edge — card ~(OFFICE_X+0.5, 0.27, +0.22), torso left edge ~47% of frame width — while the pen tip
// ellipse stays registered on the ink circle centre (OFFICE_X+0.05, 1.10, -0.02). The scribble anchor
// is just above the Wow! ink so the torso never re-covers the column/circle while writing.
// QA r2 fix: deskCrop drawing (toon DESK_CROP_SHIFT) — no legs, torso extended past the card bottom,
// body shifted up inside the card; registering the hand anchor at handCy - DESK_CROP_SHIFT drops the
// solved card by the same amount, so head/torso/arm/pen screen position, pen-tip registration and
// circle/Wow! timing are unchanged and only the stick legs over the printout are gone, the shirt now
// cropped by the frame bottom above the desk edge.
const shot4 = (c: Ctx) => {
  const circleAt = ev(c, "circle", 2.5);
  const enter = smooth(clamp01((c.t - (circleAt - 1.6)) / 1.2)); // pen hand slides in from frame right (+z)
  const prog = clamp01((c.t - circleAt) / 1.5); // circle stroke 30.5-32.0s
  const approach = smooth(clamp01((c.t - (circleAt + 1.5)) / 0.15)); // dart circle-top -> Wow! start, 32.0-32.15s
  const scribble = clamp01((c.t - (circleAt + 1.65)) / 0.75); // Wow! scribble, done 32.9s with the ink
  const writing = c.t >= circleAt + 1.5;
  const done = c.t >= circleAt + 2.4;
  const lift = smooth(clamp01((c.t - (circleAt + 2.4)) / 0.4)); // pen lifts clear of the finished Wow!
  // tip-ellipse centre target + reference hand centre, lerped circle -> scribble anchor on the approach
  const circT: V3 = [OFFICE_X + 0.05, 1.10 + (1 - enter) * 0.12, -0.02 + (1 - enter) * 0.4];
  const writeT: V3 = [OFFICE_X - 0.08, 0.97 + lift * 0.05, -0.04 + lift * 0.04];
  const tip: V3 = [0, 1, 2].map((i) => circT[i] + (writeT[i] - circT[i]) * approach) as V3;
  const handCx = CIRCLE_HAND.cx + (WRITE_HAND.cx + WRITE_HAND.travel / 2 - CIRCLE_HAND.cx) * approach;
  const handCy = CIRCLE_HAND.cy + (WRITE_HAND.cy - CIRCLE_HAND.cy) * approach;
  jerryCircling(c, {
    mode: "sit", seat: 0.95, facing: -1, look: writing ? -0.5 : 0, gaze: done ? 0.2 : 0.85,
    expr: done ? "reflect" : prog > 0 && prog < 1 ? "widen" : "scan",
    headTilt: done ? -4 : 6, tilt: 2,
    gesture: writing ? "write" : "circle",
    write: writing ? q(approach < 1 ? approach - 1 : scribble, 60) : q(prog, 60),
    prop: "redpen", deskCrop: true, // QA r2: upper body only, legs hidden below the desk/frame bottom
  }, 1.0, tip, handCx, handCy - DESK_CROP_SHIFT); // anchor follows the shifted drawing (see above)
  if (done && c.t < circleAt + 3.3) { // small twinkle as the Wow! lands, then hold readable
    const u = q(clamp01((c.t - (circleAt + 2.4)) / 0.9), 30);
    c.out.fx.push({ key: `spark${u}`, cw: 300, ch: 300, draw: (p) => fxSparkle(p, u),
      x: OFFICE_X - 0.12, y: 1.12, z: 0.02, w: 0.5, h: 0.5, soft: true });
  }
};

// Shot 5 JERRY (34-41s): medium shot, Jerry standing +x of the desk holding the printout up in both
// hands (red circle + Wow! readable on the sheet prop), reflective half-smile, slight head shake,
// gaze drifting from the sheet to middle distance. One colleague crosses soft in the bg with papers.
const shot5 = (c: Ctx) => {
  const A = ANCHORS.office;
  const shake = q(Math.sin(c.t * 1.9) * 3.2 * (0.4 + 0.6 * smooth(clamp01(c.lt / 2))), 1);
  put(c, JER2, A.jerryStanding[0], A.jerryStanding[1], A.jerryStanding[2], {
    mode: "stand", facing: -1, look: c.u < 0.45 ? 0 : -0.5, gaze: c.u < 0.45 ? 0.65 : 0.1,
    expr: "reflect", headTilt: shake, tilt: q(Math.sin(c.t * 0.9) * 1.1, 2),
    gesture: "holdSheet", prop: "printout",
  }, { scale: 1.26, blobK: 0.7 });
  const cross = smooth(clamp01((c.lt - 1.2) / 4.6)); // colleague walks behind him, papers in hand
  put(c, pick(OFFICE, 2), OFFICE_X + 1.9, 0, -2.1 + cross * 3.6, {
    mode: cross > 0 && cross < 1 ? "stroll" : "stand", phase: q((cross * 3.6 / 1.6) % 1, 24), lift: 32,
    facing: 1, look: 1, expr: "neutral", gesture: "hold", prop: "paper", gaze: 0.4, headTilt: 3,
  }, { scale: 1.0, blobK: 0.55 });
};

// Shot 6 SCALE (41-52s): graph explainer void. Nobody — the bars are the characters.
const shot6 = (_c: Ctx) => {};
// Shot 7 HYDROGEN (52-62s): cosmos. Nobody.
const shot7 = (_c: Ctx) => {};

// Shot 8 SEARCH (62-70s): Big Ear field again, years/seasons passing, silence. Three subdued
// searchers: one shielding eyes up at the sky, one walking the ground plane with a clipboard,
// one standing still by the feed, head slowly turning. Tired, not hopeful. Nobody finds anything.
const shot8 = (c: Ctx) => {
  const [a, b, d] = ANCHORS.field.searchers;
  put(c, pick(SEARCH, 0), a[0], a[1], a[2], {
    mode: "stand", facing: -1, look: -1, expr: c.u > 0.7 ? "tired" : "neutral",
    gesture: "shield", headTilt: -7, tilt: q(Math.sin(c.t * 0.6) * 1.1, 2),
  }, { scale: 1.04, blobK: 0.55 });
  const walk = (c.lt % 8) / 8; // slow patrol loop along the ground plane
  const bx = b[0] + Math.sin(walk * Math.PI * 2) * 2.6;
  put(c, pick(SEARCH, 2), bx, b[1], b[2] + Math.cos(walk * Math.PI * 2) * 0.8, {
    mode: "stroll", phase: q((c.lt * 0.55) % 1, 24), lift: 30,
    facing: Math.cos(walk * Math.PI * 2) > 0 ? 1 : -1, look: 0, expr: "tired",
    gesture: "hold", prop: "paper", gaze: 0.6, headTilt: 4,
  }, { scale: 1.0, blobK: 0.55 });
  put(c, pick(SIL, 1), d[0], d[1], d[2], {
    mode: "stand", facing: Math.sin(c.t * 0.45) > 0 ? -1 : 1, look: -1, expr: "tired",
    headTilt: q(Math.sin(c.t * 0.8) * 4, 1),
  }, { scale: 1.02, blobK: 0.5 });
};

// Shot 9 CLOUD (70-84s): cold hydrogen cloud + flare hypothesis. Nobody.
const shot9 = (_c: Ctx) => {};
// Shot 10 ENDING (84-96s): printout against starfield, unresolved pull-back. Nobody.
const shot10 = (_c: Ctx) => {};

/** expression-swap beat times (absolute s) per shot: blinks hide the swaps, reactions lead by LEAD */
const BEATS: Record<number, number[]> = {
  3: [25], 4: [30.5, 32.9], 5: [37.2], 8: [67.6],
};

/** everything with a face in shot `id` at absolute time t (seconds).
 *  People only in shots 2 (field silhouettes), 3/4/5 (Jerry + office colleagues), 8 (searchers);
 *  hook/graph/cosmos/cloud/ending are empty by design. */
export const stage = (id: number, t: number, state: SignalState, cam: CamInfo): Stage => {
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
    case 10: shot10(c); break;
    default: break; // unknown shot: empty stage, never a stray crowd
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
/** expanding radio pulse ring lying flat at (x, y, z), playing for 1.6 s after t0; no-op outside.
 *  Illustrative sonification visual only (world may prefer its own beam/rings). */
export const pulseFx = (out: Stage, x: number, y: number, z: number, scale: number, t0: number, t: number) => {
  const u = (t - t0) / 1.6;
  if (u < 0 || u >= 1) return;
  const r = q(clamp01(u), 30);
  out.fx.push({ key: `ring${r}`, cw: 600, ch: 600, draw: (p) => fxRing(p, r), x, y, z, w: 6 * scale, h: 6 * scale, flat: true, soft: true });
};
export { FPS };
