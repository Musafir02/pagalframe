// Static scenery + set rigs for Harrison Okene (reel4): merged batches (one mesh per material),
// procedural everything, no GLB kit (loadKit() resolves {} in world.ts).
// Sets (metres, camera side -x everywhere, story.ts owns cameras):
//   wreck   x=0    seabed + inverted Jascon-4 (settled roll 132 deg, keel up), dark encounter
//                  opening at (0,1.65,0.9), torch cones, marine snow, bubbles   (shots 1, 7, 8, 10a)
//   sea     x=200  open Nigeria sea, tug afloat bow -z (22 m hull), exterior capsize by
//                  state.roll (degrees) + sinking by state.flood              (shots 2, 3)
//   cabin   x=400  air-pocket interior in SETTLED orientation (never re-rolled), floor y=0
//                  ceiling y=2.6, back wall x=+2.2, open wall x=-2.2, waterY plane (shots 4-6)
//   control x=600  rescue control room, monitor wall x=+2.5, desk top y=0.95   (shot 9)
//   chamber x=800  decompression chamber, cylinder axis z, round window -x side (shot 10b)
//   ending  x=1000 rescue-vessel deck y=0 at dawn, sea horizon y=-1.6, rail foreground,
//                  superstructure +x, 11 memorial lights on the water          (shot 11)
// Every rig exposes pose(state, t): a pure function of story state + absolute seconds.
// No graphic bodies anywhere: the wreck and cabin stay empty of crew; only cast.ts people appear.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, rep, hullTex, nameTex, deckTex, cabinPaintTex, seaTex, seabedTex, causticTex,
  bulkheadTex, cabinFloorTex, blanketTex, controlWallTex, chartTex, monitorTex, gaugeTex,
  paperTex, woodTex, glowTex, puffTex, bubbleTex, moteTex } from "./paint";
import { twoTone } from "./shade";

export type Kit = Record<string, THREE.Object3D>;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** set centres (world x); story.ts cameras/anchors should agree with these */
export const WRECK_X = 0, SEA_X = 200, CABIN_X = 400, CONTROL_X = 600, CHAMBER_X = 800, END_X = 1000;

/** story state as consumed here (story.ts OkeneState; every field optional so a missing/renamed
 *  field degrades to a sane visual instead of NaN geometry) */
export type PoseState = {
  scene?: string; roll?: number; // vessel roll in DEGREES (story.ts), settled wreck ~132
  flood?: number; waterY?: number; torch?: number;
  grab?: number; reach?: number; pray?: number; dayFrac?: number; rescue?: number; chamber?: number;
};
export type NormState = Required<PoseState>;
export const normState = (s: PoseState = {}): NormState => {
  const flood = clamp01(s.flood ?? 0);
  return {
    scene: s.scene ?? "", roll: s.roll ?? 132, flood,
    waterY: s.waterY ?? 0.12 + flood * 0.98, // air-pocket waterline settles ~1.1 m
    torch: clamp01(s.torch ?? 0), grab: clamp01(s.grab ?? 0), reach: clamp01(s.reach ?? 0),
    pray: clamp01(s.pray ?? 0), dayFrac: s.dayFrac ?? 0.25,
    rescue: clamp01(s.rescue ?? 0), chamber: clamp01(s.chamber ?? 0),
  };
};

/** daylight 0..1 from story dayFrac (0 dawn, ~0.5 midday, wraps at 1) */
export const daylightOf = (dayFrac: number) => clamp01(Math.sin(clamp01(dayFrac) * Math.PI));

/** set anchors for cast/story alignment (world metres) */
export const ANCHORS = {
  wreckOpening: [WRECK_X, 1.65, 0.9] as const,             // dark hull opening, hand emerges -z
  encounter: [WRECK_X, 1.65, 0] as const, diverHook: [WRECK_X, 1.7, -1.1] as const,
  tugDeck: [SEA_X, 1.6, 0] as const, tugDoor: [SEA_X + 0.8, 1.6, 2.5] as const,
  cabinHero: [CABIN_X + 0.6, 1.1, 0.4] as const,           // Harrison standing in the pocket water
  cabinBunkTop: [CABIN_X + 1.75, 1.78, -1.0] as const,
  cabinToiletDoor: [CABIN_X + 1.35, 1.05, -1.72] as const,
  cabinPorthole: [CABIN_X + 2.18, 1.92, 1.6] as const,
  cabinWaterlineY: 1.1, cabinCeilY: 2.6, cabinFloorY: 0,
  controlDesk: [CONTROL_X + 1.3, 0.95, 0] as const, controlScreen: [CONTROL_X + 2.46, 2.05, 0] as const,
  coordinator: [CONTROL_X + 1, 0, 0.3] as const,
  chamberWindow: [CHAMBER_X - 1.1, 1.6, 0] as const, chamberCentre: [CHAMBER_X, 1.5, 0] as const,
  endingHero: [END_X + 0.6, 0, 0] as const, endingDeckY: 0, endingSeaY: -1.6,
};

// ---------------- materials (shared, cached, two-tone) ----------------
const mats = new Map<string, THREE.Material>();
export const lam = (key: string, make: () => THREE.MeshLambertMaterialParameters) => {
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) { m = twoTone(new THREE.MeshLambertMaterial(make())); mats.set(key, m); }
  return m;
};
export const colMat = (hex: string) => lam("c" + hex, () => ({ color: hex }));
export const woodMat = (hex = "#8a5f3a") => lam("wood" + hex, () => ({ color: hex }));
export const ironMat = () => lam("iron", () => ({ color: "#2e3238" }));
export const steelMat = () => lam("steel", () => ({ color: "#93a2ae" }));
const basic = (key: string, make: () => THREE.MeshBasicMaterialParameters) => {
  let m = mats.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = new THREE.MeshBasicMaterial(make()); mats.set(key, m); }
  return m;
};
const glassMat = () => basic("glassDark", () => ({ color: new THREE.Color(0.10, 0.22, 0.28) }));
const warmGlassMat = () => basic("glassWarm", () => ({ color: new THREE.Color(1.9, 1.25, 0.55) }));

// ---------------- geometry pieces ----------------
const f32 = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return new THREE.Float32BufferAttribute(out, a.itemSize);
};
export const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u1 = 1, v1 = 1, u0 = 0, v0 = 0) => {
  const g = new THREE.BufferGeometry();
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
  g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2));
  return g;
};
export const boxGeo = (min: THREE.Vector3, max: THREE.Vector3, tile = 0, bottom = false) => {
  const [x0, y0, z0] = [min.x, min.y, min.z], [x1, y1, z1] = [max.x, max.y, max.z];
  const t = (a: number) => (tile ? a / tile : 1);
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  const faces = [
    quad(V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1), t(w), t(h)),
    quad(V(x1, y0, z0), V(x0, y0, z0), V(x0, y1, z0), V(x1, y1, z0), t(w), t(h)),
    quad(V(x0, y0, z0), V(x0, y0, z1), V(x0, y1, z1), V(x0, y1, z0), t(d), t(h)),
    quad(V(x1, y0, z1), V(x1, y0, z0), V(x1, y1, z0), V(x1, y1, z1), t(d), t(h)),
    quad(V(x0, y1, z1), V(x1, y1, z1), V(x1, y1, z0), V(x0, y1, z0), t(w), t(d)),
  ];
  if (bottom) faces.push(quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0, z1), V(x0, y0, z1), t(w), t(d)));
  return mergeGeometries(faces, false);
};
const UB = new THREE.BoxGeometry(1, 1, 1);
export const ubox = (b: Batch, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m?: THREE.Matrix4) => {
  const local = new THREE.Matrix4().compose(V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.Quaternion(), V(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)));
  b.add(UB, mat, m ? m.clone().multiply(local) : local);
};
export const beamGeo = (a: THREE.Vector3, b: THREE.Vector3, th: number, th2 = th) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th2);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
export const sparGeo = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, seg = 8) => {
  const g = new THREE.CylinderGeometry(r1, r0, a.distanceTo(b), seg, 1);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};

/** collects pieces by material and merges them into one static mesh per material */
export class Batch {
  private g = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(geo: THREE.BufferGeometry, mat: THREE.Material, m?: THREE.Matrix4) {
    const src = geo.index ? geo.toNonIndexed() : geo;
    const x = new THREE.BufferGeometry();
    x.setAttribute("position", f32(src.attributes.position));
    if (src.attributes.normal) x.setAttribute("normal", f32(src.attributes.normal)); else x.computeVertexNormals();
    x.setAttribute("uv", src.attributes.uv ? f32(src.attributes.uv) : new THREE.Float32BufferAttribute(new Float32Array(src.attributes.position.count * 2), 2));
    if (m) x.applyMatrix4(m);
    const l = this.g.get(mat);
    if (l) l.push(x); else this.g.set(mat, [x]);
  }
  build(parent: THREE.Object3D, cast = true, receive = true): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    for (const [mat, list] of this.g) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), mat);
      mesh.castShadow = cast; mesh.receiveShadow = receive; mesh.matrixAutoUpdate = false;
      parent.add(mesh); out.push(mesh);
    }
    this.g.clear();
    return out;
  }
}
export const tubeGeo = (pts: THREE.Vector3[], w: number, h: number) => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3();
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], bb = pts[Math.min(pts.length - 1, i + 1)];
    T.subVectors(bb, a).normalize();
    S.crossVectors(T, V(0, 1, 0));
    if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
    S.normalize(); N.crossVectors(S, T).normalize();
    for (let k = 0; k < 4; k++) {
      const sx = k === 0 || k === 3 ? -1 : 1, sy = k < 2 ? -1 : 1;
      pos.push(p.x + S.x * sx * w / 2 + N.x * sy * h / 2, p.y + S.y * sx * w / 2 + N.y * sy * h / 2, p.z + S.z * sx * w / 2 + N.z * sy * h / 2);
      const nx = S.x * sx + N.x * sy, ny = S.y * sx + N.y * sy, nz = S.z * sx + N.z * sy, nl = Math.hypot(nx, ny, nz);
      nor.push(nx / nl, ny / nl, nz / nl);
      uv.push(k / 4, i);
    }
    if (i) { const a0 = (i - 1) * 4, b0 = i * 4;
      for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; idx.push(a0 + k, a0 + k2, b0 + k2, a0 + k, b0 + k2, b0 + k); } }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
};
const meshOf = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true, recv = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
  return m;
};
const glowSprite = (color: THREE.Color, scale: number, opacity = 0.6) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity }));
  s.scale.setScalar(scale);
  return s;
};

// ---------------- shared water / particles / torch ----------------
/** animated painted sea surface (CPU waves; only the visible set is posed each frame) */
const makeSeaSurface = (size: number, seg: number, texRep: number, key: string) => {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const mat = twoTone(new THREE.MeshLambertMaterial({ map: rep(seaTex(), texRep, texRep), color: "#ffffff" }));
  mat.name = key;
  const mesh = meshOf(geo, mat, 0, 0, 0, false, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const base = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { base[i * 2] = pos.getX(i); base[i * 2 + 1] = pos.getZ(i); }
  const pose = (t: number, amp: number) => {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 2], z = base[i * 2 + 1];
      pos.setY(i, amp * (Math.sin(x * 0.32 + t * 1.15) * 0.55 + Math.sin(z * 0.47 - t * 0.9 + x * 0.12) * 0.45
        + Math.sin((x + z) * 0.9 + t * 1.9) * 0.22));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    const map = mat.map!;
    map.offset.set((t * 0.006) % 1, (t * 0.004) % 1);
  };
  return { mesh, mat, pose };
};

type Particles = { points: THREE.Points; mat: THREE.PointsMaterial; pose: (t: number, k?: number) => void };
/** deterministic drifting motes (marine snow) or rising bubbles in a local box */
const makeParticles = (n: number, box: [number, number, number, number, number, number],
  opts: { size: number; color: string; opacity: number; rise: number; sway: number; tex: THREE.Texture; seed: number }): Particles => {
  const r = rng(opts.seed);
  const [x0, x1, y0, y1, z0, z1] = box;
  const seedArr = Array.from({ length: n }, () => ({
    x: x0 + r() * (x1 - x0), y: r(), z: z0 + r() * (z1 - z0),
    sp: 0.5 + r(), ph: r() * 6.28, sz: 0.6 + r() * 0.9,
  }));
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  const c = new THREE.Color(opts.color);
  seedArr.forEach((p, i) => {
    const k = 0.55 + 0.65 * p.sz;
    col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ map: opts.tex, size: opts.size, vertexColors: true, transparent: true,
    opacity: opts.opacity, depthWrite: false, sizeAttenuation: true });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  const pose = (t: number, k = 1) => {
    const h = y1 - y0;
    seedArr.forEach((p, i) => {
      const u = ((p.y + (t * opts.rise * p.sp) / h) % 1 + 1) % 1;
      pos[i * 3] = p.x + Math.sin(t * 0.5 * p.sp + p.ph) * opts.sway;
      pos[i * 3 + 1] = y0 + u * h;
      pos[i * 3 + 2] = p.z + Math.cos(t * 0.42 * p.sp + p.ph) * opts.sway;
    });
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    mat.opacity = opts.opacity * k;
    points.visible = k > 0.02;
  };
  pose(0);
  return { points, mat, pose };
};

/** volumetric-ish torch: inner + outer additive cones, apex glow, pool glow at the hit point.
 *  pose(from, to, k, flare): k = beam strength 0..1, flare = grab/touch emphasis 0..1. */
const makeTorch = (length: number, radius: number) => {
  const group = new THREE.Group();
  const mkCone = (rad: number, col: THREE.Color) => {
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const geo = new THREE.CylinderGeometry(0.05, rad, length, 24, 1, true).rotateX(-Math.PI / 2);
    const m = meshOf(geo, mat, 0, 0, length / 2, false, false);
    m.renderOrder = 7; m.frustumCulled = false;
    group.add(m);
    return mat;
  };
  const outer = mkCone(radius, new THREE.Color(0.55, 0.62, 0.5));
  const inner = mkCone(radius * 0.55, new THREE.Color(1.15, 1.12, 0.92));
  const apex = glowSprite(new THREE.Color(1.8, 1.7, 1.35), 0.55, 0);
  group.add(apex);
  const pool = glowSprite(new THREE.Color(1.25, 1.2, 0.95), radius * 1.7, 0);
  pool.renderOrder = 7;
  const pose = (from: THREE.Vector3, to: THREE.Vector3, k: number, flare = 0) => {
    group.position.copy(from);
    group.lookAt(to);
    const flick = 0.94 + 0.06 * Math.sin(from.x * 13.7 + to.y * 29.1);
    outer.opacity = k * (0.045 + 0.035 * flare) * flick;
    inner.opacity = k * (0.11 + 0.07 * flare) * flick;
    apex.material.opacity = k * (0.45 + 0.2 * flare);
    apex.scale.setScalar(0.5 + 0.35 * flare);
    pool.position.copy(to);
    pool.material.opacity = k * (0.13 + 0.16 * flare);
    pool.scale.setScalar(radius * (1.05 + 0.4 * flare));
    group.visible = pool.visible = k > 0.02;
  };
  return { group, pool, pose };
};

/** slanted additive light-ray planes (underwater god rays / ending sun rays) */
const makeRays = (n: number, w: number, h: number, color: THREE.Color, seed: number) => {
  const group = new THREE.Group();
  const r = rng(seed);
  const mats: THREE.MeshBasicMaterial[] = [];
  for (let i = 0; i < n; i++) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.06,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const m = meshOf(new THREE.PlaneGeometry(w * (0.6 + r() * 0.9), h), mat,
      (r() - 0.5) * 16, h / 2, (r() - 0.5) * 16, false, false);
    m.rotation.set(0, r() * Math.PI, 0.32 + r() * 0.18);
    m.renderOrder = 4; m.frustumCulled = false;
    mats.push(mat);
    group.add(m);
  }
  const pose = (t: number, k: number) => {
    mats.forEach((m, i) => { m.opacity = k * (0.045 + 0.035 * (0.5 + 0.5 * Math.sin(t * 0.4 + i * 1.9))); });
    group.visible = k > 0.02;
  };
  return { group, pose };
};

// ---------------- tugboat (Jascon-4) ----------------
// Local: bow +z, deck y~1.6, keel y~-1.45, length 14.2 m, beam 4.9 m. Waterline y=0 afloat.
const HULL_SECTIONS: [number, number, number, number][] = [ // z, halfW, deckY, keelY
  [-7, 1.9, 1.72, -0.85], [-5.5, 2.3, 1.6, -1.28], [-2, 2.45, 1.55, -1.45],
  [2, 2.4, 1.55, -1.4], [4.5, 2.05, 1.66, -1.08], [6.2, 1.35, 1.88, -0.45], [7.2, 0.22, 2.08, 0.65],
];
const hullLoft = () => {
  const ring = (s: [number, number, number, number]) => {
    const [z, hw, dy, ky] = s;
    return [V(-hw, dy, z), V(-hw, 0.25, z), V(-hw * 0.8, ky + 0.38, z), V(0, ky, z),
      V(hw * 0.8, ky + 0.38, z), V(hw, 0.25, z), V(hw, dy, z)];
  };
  const rings = HULL_SECTIONS.map(ring);
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  rings.forEach((rg, i) => rg.forEach((p, j) => {
    pos.push(p.x, p.y, p.z);
    uv.push(i / (rings.length - 1) * 3, j / (rg.length - 1));
  }));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 6; j++) {
    const a = i * 7 + j;
    idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
export type TugRig = { group: THREE.Group; hullMat: THREE.MeshLambertMaterial; lampMat: THREE.MeshBasicMaterial };
const makeTug = (wrecked: boolean): TugRig => {
  const group = new THREE.Group();
  const hullMat = twoTone(new THREE.MeshLambertMaterial({ map: hullTex(wrecked), color: "#ffffff", side: THREE.DoubleSide }));
  const paint = lam(wrecked ? "tugPaintWreck" : "tugPaint", () => ({
    map: cabinPaintTex(), color: wrecked ? "#8fa39c" : "#ffffff",
  }));
  const deckMat = lam(wrecked ? "tugDeckWreck" : "tugDeck", () => ({
    map: rep(deckTex(), 2, 4), color: wrecked ? "#7d8f8a" : "#ffffff",
  }));
  const red = colMat(wrecked ? "#7a4438" : "#b84a34"), black = colMat("#22282c"),
    orange = colMat("#e07028"), white = colMat("#f0ece0"), tyreMat = colMat("#1e2224");
  group.add(meshOf(hullLoft(), hullMat));
  const b = new Batch();
  // deck cap + stern cap + bulwark walls + rim rail
  for (let i = 0; i < HULL_SECTIONS.length - 1; i++) {
    const [z0, hw0, dy0] = HULL_SECTIONS[i], [z1, hw1, dy1] = HULL_SECTIONS[i + 1];
    b.add(quad(V(-hw0, dy0, z0), V(hw0, dy0, z0), V(hw1, dy1, z1), V(-hw1, dy1, z1), 1, 1), deckMat);
    for (const sgn of [-1, 1]) {
      b.add(quad(V(sgn * hw0, dy0, z0), V(sgn * hw1, dy1, z1),
        V(sgn * (hw1 - 0.07), dy1 + 0.55, z1), V(sgn * (hw0 - 0.07), dy0 + 0.55, z0), 2, 0.3), hullMat);
      b.add(beamGeo(V(sgn * (hw0 - 0.07), dy0 + 0.57, z0), V(sgn * (hw1 - 0.07), dy1 + 0.57, z1), 0.09), red);
    }
  }
  b.add(quad(V(-1.9, -0.85, -7), V(1.9, -0.85, -7), V(1.9, 1.72, -7), V(-1.9, 1.72, -7), 1, 1), hullMat);
  // wheelhouse: two tiers, window bands, roof, door, life ring, name boards
  ubox(b, paint, -1.55, 1.55, 1.55, 3.05, 2.1, 4.7);
  ubox(b, paint, -1.35, 1.35, 3.05, 4.35, 2.5, 4.55);
  ubox(b, red, -1.48, 1.48, 4.35, 4.52, 2.38, 4.68);            // roof
  ubox(b, paint, -1.7, 1.7, 1.55, 1.78, 1.95, 4.85);            // casing skirt
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 3; i++) // upper wheelhouse windows, both sides
      ubox(b, wrecked ? black : glassMat(), sgn * 1.35, sgn * 1.39, 3.62, 4.14, 2.85 + i * 0.62, 3.32 + i * 0.62);
    for (let i = 0; i < 2; i++) // lower cabin portholes/windows
      ubox(b, wrecked ? black : warmGlassMat(), sgn * 1.55, sgn * 1.59, 2.25, 2.72, 2.7 + i * 1.05, 3.25 + i * 1.05);
    const name = meshOf(new THREE.PlaneGeometry(2.3, 0.43),
      lam("tugName", () => ({ map: nameTex(), emissive: "#222222", emissiveIntensity: 0.4 })),
      sgn * 2.42, 1.02, 3.1, false, false);
    name.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
    group.add(name);
  }
  for (let i = 0; i < 3; i++) // front windows facing the bow
    ubox(b, wrecked ? black : glassMat(), -0.95 + i * 0.72, -0.42 + i * 0.72, 3.62, 4.14, 4.55, 4.59);
  ubox(b, colMat("#3c5a54"), -1.59, -1.55, 1.78, 2.95, 2.25, 2.85); // side door (-x, camera side)
  // funnel behind the wheelhouse: black stack, red band, cap (bent on the wreck)
  const funnel = new THREE.Group();
  funnel.position.set(0.45, 1.55, 0.7);
  if (wrecked) funnel.rotation.z = 0.34;
  const fb = new Batch();
  fb.add(new THREE.CylinderGeometry(0.62, 0.72, 3.6, 18).translate(0, 1.8, 0), black);
  fb.add(new THREE.CylinderGeometry(0.66, 0.66, 0.85, 18).translate(0, 2.95, 0), red);
  fb.add(new THREE.CylinderGeometry(0.7, 0.64, 0.22, 18).translate(0, 3.68, 0), ironMat());
  fb.add(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 10).translate(0.85, 0.75, -0.5), steelMat()); // exhaust pipe
  fb.build(funnel);
  group.add(funnel);
  ubox(b, paint, -0.2, 1.25, 1.55, 2.5, -0.15, 1.75);          // engine casing (deck walkway kept clear)
  // mast on the wheelhouse roof + boom + rigging (fallen across the deck on the wreck)
  const mast = new THREE.Group();
  mast.position.set(0, 4.5, 3.6);
  if (wrecked) { mast.rotation.z = 1.15; mast.position.y = 3.4; }
  const mb = new Batch();
  mb.add(sparGeo(V(0, 0, 0), V(0, 3.1, 0), 0.07, 0.045, 8), ironMat());
  mb.add(beamGeo(V(-0.85, 2.35, 0), V(0.85, 2.35, 0), 0.06), ironMat());
  mb.add(sparGeo(V(0, 0.25, 0), V(0, 1.5, 1.9), 0.05, 0.035, 7), ironMat()); // cargo boom to bow
  mb.build(mast);
  const lampMat = new THREE.MeshBasicMaterial({ color: wrecked ? new THREE.Color(0.2, 0.22, 0.2) : new THREE.Color(2.2, 1.7, 0.9) });
  mast.add(meshOf(new THREE.SphereGeometry(0.09, 10, 8), lampMat, 0, 3.18, 0, false, false));
  group.add(mast);
  if (!wrecked) {
    b.add(tubeGeo([V(0, 7.45, 3.6), V(0, 4.6, 5.6), V(0, 2.5, 6.9)], 0.022, 0.022), black);   // forestay
    b.add(tubeGeo([V(0, 7.45, 3.6), V(0, 5.4, 0.7)], 0.022, 0.022), black);                    // backstay to funnel
    b.add(tubeGeo([V(-0.85, 6.85, 3.6), V(-2.1, 2.2, 4.9)], 0.02, 0.02), black);
    b.add(tubeGeo([V(0.85, 6.85, 3.6), V(2.1, 2.2, 4.9)], 0.02, 0.02), black);
  }
  // aft working deck: towing hook + H-bitts, winch, crates, barrels, coiled rope
  ubox(b, ironMat(), -0.16, 0.16, 1.55, 2.25, -3.4, -3.05);
  b.add(new THREE.TorusGeometry(0.24, 0.07, 8, 16).translate(0, 2.32, -3.22), steelMat());
  for (const [bx, bz] of [[-1.5, -5.6], [1.5, -5.6], [-1.7, 5.2], [1.7, 5.2]] as const) {
    b.add(new THREE.CylinderGeometry(0.13, 0.13, 0.62, 10).translate(bx, 1.9, bz), ironMat());
    b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10).translate(bx, 2.24, bz), ironMat());
  }
  ubox(b, colMat("#5e6e62"), -0.85, 0.85, 1.6, 2.25, 5.35, 6.15); // anchor winch
  b.add(new THREE.CylinderGeometry(0.34, 0.34, 1.3, 14).rotateZ(Math.PI / 2).translate(0, 2.3, 5.75), ironMat());
  const crateMat = lam("crateWood", () => ({ map: woodTex(), color: wrecked ? "#8a948a" : "#c8a878" }));
  ubox(b, crateMat, 0.95, 1.75, 1.6, 2.5, -3.3, -2.5);
  ubox(b, crateMat, 1.05, 1.65, 2.5, 3.1, -3.2, -2.6);
  ubox(b, crateMat, -1.8, -1.05, 1.6, 2.35, -4.6, -3.9);
  for (const [bx, bz] of [[1.55, -0.6], [1.05, -0.35]] as const)
    b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.88, 12).translate(bx, 2.04, bz), colMat(wrecked ? "#4c5c58" : "#3c6e8a"));
  b.add(new THREE.TorusGeometry(0.42, 0.13, 8, 20).rotateX(Math.PI / 2).translate(-1.35, 1.68, -4.3), colMat("#a88a5e")); // rope coil
  // life ring on the wheelhouse side + orange life-raft canister aft
  const ring = meshOf(new THREE.TorusGeometry(0.34, 0.11, 10, 22), orange, -1.62, 2.55, 4.15);
  ring.rotation.y = Math.PI / 2;
  group.add(ring);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.4;
    ubox(b, white, -1.66, -1.58, 2.55 + Math.sin(a) * 0.34 - 0.09, 2.55 + Math.sin(a) * 0.34 + 0.09,
      4.15 + Math.cos(a) * 0.34 - 0.09, 4.15 + Math.cos(a) * 0.34 + 0.09);
  }
  b.add(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 14).rotateX(Math.PI / 2).translate(1.35, 2.85, -0.9), orange);
  ubox(b, ironMat(), 1.05, 1.65, 1.6, 2.45, -1.35, -0.45);
  // aft galley deckhouse: door on the -x side is Harrison's shot-2 backdrop (world z ~+2.5, bow -z)
  ubox(b, paint, -1.6, -0.62, 1.55, 2.95, -1.95, -0.55);
  ubox(b, red, -1.7, -0.52, 2.95, 3.1, -2.06, -0.44);
  ubox(b, colMat("#3c5a54"), -0.66, -0.62, 1.62, 2.82, -1.85, -1.25); // galley door (world x~0.86, z~2.4)
  ubox(b, wrecked ? black : warmGlassMat(), -0.66, -0.62, 2.3, 2.72, -1.1, -0.72);
  ubox(b, wrecked ? black : warmGlassMat(), -1.64, -1.6, 2.3, 2.72, -1.6, -0.95);
  // tyre fenders hanging along both sides (fewer, silted, on the wreck)
  const tyreZ = wrecked ? [-4.6, -1.2, 2.6] : [-5.4, -3.6, -1.8, 0.2, 2.2, 4.0];
  for (const sgn of [-1, 1]) for (const tz of tyreZ) {
    const hw = 2.45 - Math.max(0, Math.abs(tz) - 2) * 0.09;
    const tyre = meshOf(new THREE.TorusGeometry(0.42, 0.17, 10, 20), tyreMat, sgn * (hw + 0.1), 0.72, tz);
    tyre.rotation.y = Math.PI / 2;
    group.add(tyre);
    b.add(sparGeo(V(sgn * (hw - 0.1), 2.12, tz), V(sgn * (hw + 0.1), 1.12, tz), 0.03, 0.03, 5), black);
  }
  // railing across the stern + side gates
  for (let x = -1.8; x <= 1.81; x += 0.6) b.add(sparGeo(V(x, 2.27, -6.85), V(x, 3.05, -6.85), 0.03, 0.03, 5), steelMat());
  b.add(beamGeo(V(-1.85, 3.05, -6.85), V(1.85, 3.05, -6.85), 0.05), steelMat());
  b.add(beamGeo(V(-1.85, 2.66, -6.85), V(1.85, 2.66, -6.85), 0.035), steelMat());
  if (wrecked) {
    // torn breach on the camera (-x) hull side: dark opening + bent plate lips + interior frames.
    // Empty darkness only — no bodies, no faces.
    const breach = meshOf(new THREE.PlaneGeometry(2.5, 1.95),
      basic("breachDark", () => ({ color: new THREE.Color(0.012, 0.045, 0.05) })), -2.47, 0.62, -0.4, false, false);
    breach.rotation.y = -Math.PI / 2;
    group.add(breach);
    const lip = colMat("#3d4f52");
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const y = 0.62 + Math.sin(a) * 0.98, z = -0.4 + Math.cos(a) * 1.26;
      b.add(beamGeo(V(-2.5, y, z), V(-2.78 - (i % 3) * 0.09, y + Math.sin(a) * 0.22, z + Math.cos(a) * 0.22), 0.09), lip);
    }
    for (const fz of [-1.35, -0.4, 0.55]) // exposed frames inside the opening
      b.add(beamGeo(V(-2.44, -0.3, fz), V(-2.44, 1.55, fz), 0.11), ironMat());
    b.add(beamGeo(V(-2.44, 0.62, -1.6), V(-2.44, 0.62, 0.8), 0.09), ironMat());
  }
  b.build(group);
  return { group, hullMat, lampMat };
};
/** story tug dimensions: length z -11..11 (bow -z), beam x +-3.4, deck y=1.6, mast ~y=8.
 *  Outer group takes pose (roll/bob/sink); inner tug is scaled + turned bow-to--z. */
const wrapTug = (tug: TugRig) => {
  const outer = new THREE.Group();
  tug.group.scale.set(1.38, 1.02, 1.55);
  tug.group.rotation.y = Math.PI;
  outer.add(tug.group);
  return outer;
};

// ---------------- wreck set (x=0, shots 1 + 7) ----------------
export type WreckRig = { group: THREE.Group; bedMat: THREE.MeshLambertMaterial; hullMat: THREE.MeshLambertMaterial;
  pose: (s: NormState, t: number) => void };
export const buildWreck = (): WreckRig => {
  const group = new THREE.Group();
  group.position.x = WRECK_X;
  const bedMat = twoTone(new THREE.MeshLambertMaterial({ map: rep(seabedTex(), 7, 6), color: "#aeb8a4" }));
  group.add(meshOf(new THREE.PlaneGeometry(95, 75).rotateX(-Math.PI / 2), bedMat, 4, -0.02, 0, false, true));
  const b = new Batch();
  const r = rng(2013);
  for (let i = 0; i < 16; i++) { // silt mounds burying the hull line
    const x = (r() - 0.5) * 26, z = (r() - 0.5) * 30, s = 1.2 + r() * 3.2;
    b.add(new THREE.SphereGeometry(s, 14, 9).scale(1, 0.16 + r() * 0.12, 1).translate(x, 0, z),
      lam("silt", () => ({ color: "#5d6a58" })));
  }
  const rockMat = colMat("#4c5852");
  const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 0), rockMat, 70);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 70; i++) {
    const x = (r() - 0.5) * 44, z = (r() - 0.5) * 44, s = 0.25 + r() * 1.5;
    q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3));
    m4.compose(V(x, s * 0.18, z), q, V(s, s * 0.7, s));
    rocks.setMatrixAt(i, m4);
  }
  rocks.frustumCulled = false;
  group.add(rocks);
  // debris field: crates, barrels, pipe run, anchor + chain (equipment only)
  const crateMat = lam("crateWoodWreck", () => ({ map: woodTex(), color: "#7d8a7c" }));
  for (const [x, z, ry] of [[-6.5, 5.5, 0.5], [-5.6, -6.8, 1.2], [5.8, 6.4, 0.2], [7.5, -4.5, 2.1]] as const) {
    const m = new THREE.Matrix4().compose(V(x, 0.42, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(1, 1, 1));
    ubox(b, crateMat, -0.5, 0.5, -0.42, 0.42, -0.5, 0.5, m);
  }
  for (const [x, z] of [[-7.8, 1.5], [6.8, 1.8], [-4.2, 8.6]] as const)
    b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12).rotateZ(Math.PI / 2).translate(x, 0.32, z), colMat("#46564f"));
  b.add(sparGeo(V(4.5, 0.3, -8), V(9.5, 0.5, -11), 0.22, 0.22, 10), colMat("#54625a"));
  b.add(sparGeo(V(-9, 0.25, -3), V(-13, 0.4, -6), 0.18, 0.18, 10), colMat("#54625a"));
  const chainPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) { const u = i / 20; chainPts.push(V(-2.5 - u * 8, 1.6 - u * 1.45 + Math.sin(u * 9) * 0.05, 5.8 + u * 3.5)); }
  b.add(tubeGeo(chainPts, 0.09, 0.09), ironMat());
  b.add(sparGeo(V(-11, 0.15, 9.6), V(-11, 1.15, 9.6), 0.09, 0.07, 7), ironMat()); // anchor shank
  b.add(beamGeo(V(-11.8, 0.2, 9.6), V(-10.2, 0.2, 9.6), 0.13), ironMat());
  b.add(beamGeo(V(-11, 1.0, 8.9), V(-11, 1.0, 10.3), 0.09), ironMat());
  b.build(group);
  // the wreck herself: inverted, settled roll 132 deg (keel up ~y=4.6), wheelhouse in the silt
  const tug = makeTug(true);
  const tugWrap = wrapTug(tug);
  tugWrap.rotation.z = (132 * Math.PI) / 180;
  tugWrap.position.set(0.4, 2.3, 0);
  group.add(tugWrap);
  // dark encounter opening (0,1.65,0.9) facing -z: Harrison's hand emerges from here (cast).
  // Empty darkness only — no bodies, no faces.
  const opening = meshOf(new THREE.CircleGeometry(0.95, 26),
    basic("openingDark", () => ({ color: new THREE.Color(0.008, 0.035, 0.04) })), 0, 1.65, 0.95, false, false);
  opening.rotation.y = Math.PI;
  opening.scale.set(1, 0.88, 1);
  const openingRim = meshOf(new THREE.TorusGeometry(0.95, 0.09, 9, 30), colMat("#3d4f52"), 0, 1.65, 0.92);
  openingRim.scale.set(1, 0.88, 1);
  group.add(opening, openingRim);
  const ribB = new Batch();
  for (let i = 0; i < 7; i++) { // torn plate lips around the opening
    const a = (i / 7) * Math.PI * 2;
    ribB.add(beamGeo(V(Math.cos(a) * 0.95, 1.65 + Math.sin(a) * 0.84, 0.9),
      V(Math.cos(a) * 1.14, 1.65 + Math.sin(a) * 1.0, 0.62 - (i % 3) * 0.08), 0.1), colMat("#46585c"));
  }
  for (const [rx, rz, tilt] of [[-2.2, -3.9, 0.3], [-2.6, 3.6, -0.2], [2.4, -3.6, 0.5]] as const) {
    // exposed hull ribs in the foreground (shots 1/8 framing, DOF softens them)
    const rib = meshOf(new THREE.TorusGeometry(1.45, 0.055, 8, 26, Math.PI * 0.95), ironMat(), rx, 0.15, rz);
    rib.rotation.set(0, tilt, 0.35);
    group.add(rib);
  }
  ribB.build(group);
  // caustic web crawling over the seabed + hull base
  const causticMat = new THREE.MeshBasicMaterial({ map: rep(causticTex(), 5, 4), transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const caustic = meshOf(new THREE.PlaneGeometry(42, 34).rotateX(-Math.PI / 2), causticMat, 0, 0.06, 0, false, false);
  caustic.renderOrder = 2;
  group.add(caustic);
  const rays = makeRays(5, 3.2, 26, new THREE.Color(0.35, 0.75, 0.72), 77);
  rays.group.position.y = 2;
  group.add(rays.group);
  const snow = makeParticles(750, [-15, 15, 0.1, 10, -15, 15],
    { size: 0.075, color: "#e8f2e4", opacity: 0.75, rise: -0.055, sway: 0.35, tex: moteTex(), seed: 31 });
  group.add(snow.points);
  const bubbles = makeParticles(240, [-3.4, 1.5, 0.4, 9.5, -3.2, 2.6],
    { size: 0.13, color: "#dff6f8", opacity: 0.85, rise: 0.55, sway: 0.16, tex: bubbleTex(), seed: 47 });
  group.add(bubbles.points);
  const siltPuffs: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: new THREE.Color(0.42, 0.5, 0.44),
      transparent: true, depthWrite: false, opacity: 0 }));
    s.position.set(-2.6 + (r() - 0.5) * 3, 0.7 + r() * 1.6, -0.4 + (r() - 0.5) * 4.5);
    s.scale.setScalar(2.2 + r() * 2.4);
    s.renderOrder = 4;
    siltPuffs.push(s);
    group.add(s);
  }
  const torch = makeTorch(6.5, 1.7);
  const torch2 = makeTorch(9, 2.3);
  group.add(torch.group, torch.pool, torch2.group, torch2.pool);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const from2 = new THREE.Vector3(), to2 = new THREE.Vector3();
  const pose = (s: NormState, t: number) => {
    // encounter beats (hook/lightpass/rescue): diver at (0,1.7,-1.1), beam rakes the opening and
    // steadies on the hand as reach/grab land; tapping: two torches sweep along the inverted hull
    const steady = Math.max(s.reach, s.grab);
    if (s.scene === "tapping") {
      const sweepZ = Math.sin(t * 0.42) * 5.5;
      from.set(-5.2, 2.9 + Math.sin(t * 0.8) * 0.3, sweepZ - 2.2);
      to.set(-0.6, 2.3, sweepZ);
      from2.set(-6.4, 3.6, -sweepZ - 3.5);
      to2.set(-0.6, 2.6, -sweepZ);
      torch.pose(from, to, s.torch * 0.3, 0);
      torch2.pose(from2, to2, s.torch * 0.2, 0);
    } else {
      const wander = (1 - steady) * (s.scene === "lightpass" ? 1 : 0.45);
      from.set(Math.sin(t * 0.5) * 0.3 * wander, 1.78 + Math.sin(t * 0.9) * 0.09, -1.25);
      to.set(Math.sin(t * 0.62 + 1.1) * 1.15 * wander, 1.62 + Math.sin(t * 0.8) * 0.4 * wander, 0.55);
      torch.pose(from, to, s.torch, Math.max(s.grab, s.reach * 0.55));
      from2.set(-4.8, 3.1, -4.6);
      to2.set(-0.8, 2.2, -0.6);
      torch2.pose(from2, to2, s.torch * 0.38, 0);
    }
    snow.pose(t, 0.55 + 0.45 * s.torch);
    bubbles.pose(t, 0.35 + 0.65 * Math.max(s.rescue, s.grab, 0.25));
    causticMat.map!.offset.set((t * 0.014) % 1, (t * 0.009) % 1);
    causticMat.opacity = 0.1 + 0.1 * s.torch;
    rays.pose(t, 0.5 + 0.5 * s.torch);
    siltPuffs.forEach((p, i) => {
      p.material.opacity = (0.05 + 0.3 * s.rescue) * (0.6 + 0.4 * Math.sin(t * 0.5 + i * 2.2));
      p.position.y = 0.7 + ((t * 0.07 + i * 0.31) % 1) * 1.9;
    });
  };
  pose(normState(), 0);
  return { group, bedMat, hullMat: tug.hullMat, pose };
};

// ---------------- sea set (x=200, shot 2) ----------------
export type SeaRig = { group: THREE.Group; seaMat: THREE.MeshLambertMaterial; hullMat: THREE.MeshLambertMaterial;
  pose: (s: NormState, t: number) => void };
export const buildSea = (): SeaRig => {
  const group = new THREE.Group();
  group.position.x = SEA_X;
  const sea = makeSeaSurface(150, 46, 7, "seaDay");
  group.add(sea.mesh);
  const tug = makeTug(false);
  const tugWrap = wrapTug(tug);
  group.add(tugWrap);
  // foam collar + wake
  const foamMat = new THREE.MeshBasicMaterial({ map: rep(causticTex(), 3, 6), transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(0.9, 1.05, 1.0) });
  const foam = meshOf(new THREE.PlaneGeometry(9.5, 24).rotateX(-Math.PI / 2), foamMat, 0, 0.07, -0.4, false, false);
  foam.renderOrder = 2;
  const wake = meshOf(new THREE.PlaneGeometry(4.6, 26).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: rep(causticTex(), 2, 7), transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(0.85, 1.0, 0.95) }),
    0, 0.05, 24, false, false); // wake trails astern (+z, bow is -z)
  wake.renderOrder = 2;
  group.add(foam, wake);
  const b = new Batch();
  // distant Nigeria coast: low green band + palm silhouettes + a far sister tug
  const land = meshOf(new THREE.BoxGeometry(26, 2.6, 150), colMat("#4c7248"), 58, 0.4, 0, false, false);
  group.add(land);
  const r = rng(99);
  for (let i = 0; i < 26; i++) {
    const z = -62 + i * 5 + r() * 3, h = 3.4 + r() * 2.2;
    b.add(sparGeo(V(47 + r() * 5, 1.2, z), V(47 + r() * 5, 1.2 + h, z), 0.14, 0.09, 6), colMat("#4a5a3c"));
    b.add(new THREE.ConeGeometry(1.7, 1.1, 8).translate(47, 1.5 + h, z), colMat("#3c6e42"));
  }
  for (const [bx, bz] of [[-16, 18], [13, -22], [-22, -14]] as const) { // channel buoys
    b.add(new THREE.CylinderGeometry(0.42, 0.55, 1.0, 10).translate(bx, 0.35, bz), colMat("#c84a34"));
    b.add(sparGeo(V(bx, 0.8, bz), V(bx, 1.9, bz), 0.05, 0.04, 6), ironMat());
  }
  b.build(group, false, false);
  const far = makeTug(false);
  const farWrap = wrapTug(far);
  farWrap.scale.setScalar(0.62);
  farWrap.position.set(34, 0.1, -38);
  farWrap.rotation.y = 0.9;
  group.add(farWrap);
  const sinkBubbles = makeParticles(320, [-4.5, 4.5, -0.4, 2.6, -10, 10],
    { size: 0.16, color: "#eaf8f4", opacity: 0.9, rise: 0.8, sway: 0.3, tex: bubbleTex(), seed: 71 });
  group.add(sinkBubbles.points);
  const glints = makeParticles(420, [-26, 26, 0.12, 0.5, -26, 26],
    { size: 0.14, color: "#fff6dc", opacity: 0.55, rise: 0.012, sway: 0.5, tex: moteTex(), seed: 61 });
  group.add(glints.points);
  const pose = (s: NormState, t: number) => {
    const storm = s.scene === "capsize" ? 1 : 0.35;
    sea.pose(t, 0.14 + 0.3 * storm + 0.35 * s.flood);
    // exterior capsize: roll about z through the waterline (degrees, masthead toward -x/camera),
    // sinking as flood rises until the inverted hull is mostly under, dark
    tugWrap.rotation.z = (s.roll * Math.PI) / 180;
    tugWrap.rotation.x = Math.sin(t * 0.5 + 1.3) * 0.012 * (1 - s.flood) + s.flood * 0.05;
    tugWrap.position.y = Math.sin(t * 0.85) * 0.09 * (1 - s.flood) - Math.pow(s.flood, 1.25) * 1.15;
    foamMat.map!.offset.set(0, (-t * 0.05) % 1);
    foamMat.opacity = 0.34 + 0.45 * s.flood + 0.08 * Math.sin(t * 2.1);
    foam.position.y = 0.07 + s.flood * 0.1;
    sinkBubbles.pose(t, s.flood > 0.04 ? Math.min(1, s.flood * 1.6) : 0);
    farWrap.position.y = 0.1 + Math.sin(t * 0.7 + 2) * 0.08;
    farWrap.rotation.z = Math.sin(t * 0.55) * 0.02;
    glints.pose(t, s.scene === "capsize" ? 0.25 : 0.8);
  };
  pose(normState(), 0);
  return { group, seaMat: sea.mat, hullMat: tug.hullMat, pose };
};

// ---------------- cabin set (x=400, shots 3-6 + 8) ----------------
// Interior: x -1.6..1.8 (open camera side -x with framing pillars), z -2.6..2.6, floor 0, ceiling 2.6.
export type CabinRig = { group: THREE.Group; pose: (s: NormState, t: number) => void };
export const buildCabin = (): CabinRig => {
  const group = new THREE.Group();
  group.position.x = CABIN_X;
  const room = new THREE.Group(); // rolls with the boat; water counter-rolls to stay level
  group.add(room);
  const wallMat = lam("cabinWall", () => ({ map: rep(bulkheadTex(), 2, 1), color: "#ffffff" }));
  const wallMatS = lam("cabinWallS", () => ({ map: rep(bulkheadTex(), 1.6, 1), color: "#f2f0e4" }));
  const floor = meshOf(new THREE.PlaneGeometry(4.7, 5.6).rotateX(-Math.PI / 2),
    lam("cabinFloor", () => ({ map: rep(cabinFloorTex(), 2, 3), color: "#ffffff" })), 0, 0, 0, false, true);
  const ceil = meshOf(new THREE.PlaneGeometry(4.7, 5.6).rotateX(Math.PI / 2),
    lam("cabinCeil", () => ({ map: rep(bulkheadTex(), 2, 3), color: "#cfd2c2" })), 0, 2.6, 0, false, true);
  const back = meshOf(new THREE.PlaneGeometry(5.6, 2.6), wallMat, 2.2, 1.3, 0, false, true);
  back.rotation.y = -Math.PI / 2;
  room.add(floor, ceil, back);
  for (const sz of [-2.7, 2.7]) {
    const side = meshOf(new THREE.PlaneGeometry(4.7, 2.6), wallMatS, 0, 1.3, sz, false, true);
    side.rotation.y = sz < 0 ? 0 : Math.PI;
    room.add(side);
  }
  const b = new Batch();
  const steel = steelMat(), iron = ironMat(), pipeRed = colMat("#9e4636"), pipeTeal = colMat("#3c6e6a");
  // camera-side framing: pillars + header + partial wall returns (foreground, DOF softens them)
  for (const sz of [-2.7, 2.7]) ubox(b, wallMatS, -2.32, -2.1, 0, 2.6, sz - Math.sign(sz) * 0.78, sz);
  ubox(b, wallMatS, -2.32, -2.1, 2.28, 2.6, -2.7, 2.7);
  ubox(b, iron, -2.36, -2.06, 2.24, 2.32, -2.7, 2.7);
  // ceiling beams + pipe runs + cable tray
  for (const bz of [-1.7, 0, 1.7]) ubox(b, colMat("#6a7468"), -2.2, 2.2, 2.42, 2.6, bz - 0.09, bz + 0.09);
  b.add(sparGeo(V(-2.05, 2.34, -2.5), V(2.1, 2.34, -2.5), 0.075, 0.075, 10), pipeRed);
  b.add(sparGeo(V(-2.05, 2.2, -2.5), V(2.1, 2.2, -2.5), 0.05, 0.05, 8), steel);
  b.add(sparGeo(V(2.02, 2.38, -2.55), V(2.02, 2.38, 2.55), 0.06, 0.06, 9), pipeTeal);
  b.add(sparGeo(V(2.02, 0, 2.5), V(2.02, 2.38, 2.5), 0.06, 0.06, 9), pipeTeal);
  b.add(sparGeo(V(-1.9, 0, -2.5), V(-1.9, 2.34, -2.5), 0.075, 0.075, 10), pipeRed);
  for (const vz of [-1.4, 0.9]) { // valve wheels on the back-wall pipe
    const wheel = meshOf(new THREE.TorusGeometry(0.14, 0.028, 8, 18), pipeRed, 1.92, 1.72, vz);
    wheel.rotation.y = Math.PI / 2;
    room.add(wheel);
    b.add(sparGeo(V(2.02, 1.72, vz), V(1.9, 1.72, vz), 0.035, 0.035, 6), steel);
  }
  // bunk beds along the back wall (z -2.25..0.15): frames, mattresses, blankets, pillows, ladder
  const mattress = colMat("#d8d2bc");
  const blanketA = lam("blanketA", () => ({ map: blanketTex("#7a4a42", "#c8a878"), color: "#ffffff" }));
  const blanketB = lam("blanketB", () => ({ map: blanketTex("#3c5a6e", "#c8b088"), color: "#ffffff" }));
  for (const [by, bl] of [[0.52, blanketB], [1.52, blanketA]] as const) {
    ubox(b, steel, 1.38, 2.16, by, by + 0.07, -2.25, 0.15);                    // bunk board
    ubox(b, mattress, 1.42, 2.14, by + 0.07, by + 0.19, -2.2, 0.1);           // mattress
    ubox(b, bl, 1.4, 2.16, by + 0.17, by + 0.26, -1.55, 0.12);                // blanket
    const pillow = meshOf(new THREE.SphereGeometry(0.3, 12, 9).scale(1.05, 0.34, 0.72), colMat("#ece6d4"), 1.78, by + 0.24, -1.92);
    room.add(pillow);
    ubox(b, steel, 1.38, 1.44, by + 0.26, by + 0.52, -2.25, 0.15);            // guard rail
  }
  for (const [px, pz] of [[1.42, -2.2], [1.42, 0.1], [2.12, -2.2], [2.12, 0.1]] as const)
    b.add(sparGeo(V(px, 0, pz), V(px, 2.06, pz), 0.035, 0.035, 7), steel);
  for (let i = 0; i < 4; i++) b.add(beamGeo(V(1.34, 0.3 + i * 0.42, 0.32), V(1.34, 0.3 + i * 0.42, 0.62), 0.04), steel);
  b.add(sparGeo(V(1.34, 0, 0.32), V(1.34, 1.8, 0.32), 0.03, 0.03, 6), steel);
  b.add(sparGeo(V(1.34, 0, 0.62), V(1.34, 1.8, 0.62), 0.03, 0.03, 6), steel);
  // locker + shelf + life jacket + boots under the bunk
  ubox(b, colMat("#4c6a62"), 1.58, 2.16, 0, 2.05, 1.95, 2.55);
  ubox(b, iron, 1.54, 1.58, 0.95, 1.25, 2.16, 2.22);
  for (let i = 0; i < 5; i++) ubox(b, iron, 1.55, 1.58, 1.62 + i * 0.07, 1.66 + i * 0.07, 2.05, 2.42);
  ubox(b, colMat("#6a7468"), 1.7, 2.18, 2.12, 2.17, 0.55, 1.8);               // shelf
  ubox(b, lam("cabinBooks", () => ({ map: paperTex(), color: "#c8b898" })), 1.78, 2.12, 2.17, 2.42, 0.7, 1.05);
  const jacket = meshOf(new THREE.TorusGeometry(0.23, 0.1, 9, 18, Math.PI * 1.25), colMat("#e07028"), 2.08, 1.42, 2.38);
  jacket.rotation.set(0, Math.PI / 2, 2.5);
  room.add(jacket);
  for (const bz of [-1.7, -1.35]) ubox(b, colMat("#2c2c2c"), 1.12, 1.4, 0, 0.34, bz, bz + 0.16); // boots
  // small table + stool + mug + papers (z + side, clear of the bunk)
  ubox(b, lam("cabinTable", () => ({ map: woodTex(), color: "#b08c62" })), 0.95, 1.85, 0.78, 0.84, 1.15, 2.0);
  for (const [lx, lz] of [[1.02, 1.22], [1.02, 1.93], [1.78, 1.22], [1.78, 1.93]] as const)
    ubox(b, iron, lx - 0.03, lx + 0.03, 0, 0.78, lz - 0.03, lz + 0.03);
  b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.07, 14).translate(0.72, 0.52, 1.58), colMat("#7a4a42"));
  b.add(sparGeo(V(0.72, 0, 1.58), V(0.72, 0.5, 1.58), 0.035, 0.035, 7), iron);
  b.add(new THREE.CylinderGeometry(0.05, 0.042, 0.1, 12).translate(1.2, 0.89, 1.35), colMat("#b84a3c"));
  ubox(b, lam("cabinPapers", () => ({ map: paperTex(), color: "#f0ead6" })), 1.25, 1.7, 0.84, 0.875, 1.5, 1.9);
  // porthole in the back wall: ring, bolts, glow disc (day/night cycle via dayFrac)
  const portRing = meshOf(new THREE.TorusGeometry(0.34, 0.055, 10, 28), steel, 2.18, 1.92, 1.6);
  portRing.rotation.y = Math.PI / 2;
  room.add(portRing);
  const portMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.75, 0.78) });
  const portDisc = meshOf(new THREE.CircleGeometry(0.33, 28), portMat, 2.2, 1.92, 1.6, false, false);
  portDisc.rotation.y = -Math.PI / 2;
  room.add(portDisc);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.add(new THREE.SphereGeometry(0.028, 8, 6).translate(2.15, 1.92 + Math.sin(a) * 0.34, 1.6 + Math.cos(a) * 0.34), iron);
  }
  // hand pipe along z over the hero spot: Harrison holds it above the waterline (cast anchor)
  b.add(sparGeo(V(0.6, 1.88, -1.15), V(0.6, 1.88, 1.95), 0.045, 0.045, 9), pipeTeal);
  b.add(sparGeo(V(0.6, 1.88, -1.15), V(1.5, 2.3, -1.15), 0.04, 0.04, 8), pipeTeal);
  b.add(sparGeo(V(0.6, 1.88, 1.95), V(1.5, 2.3, 1.95), 0.04, 0.04, 8), pipeTeal);
  // hanging lamp over the table side + warm glow (flickers as she floods, steadies for prayer)
  b.add(sparGeo(V(0.25, 2.6, 0.7), V(0.25, 2.32, 0.7), 0.016, 0.016, 6), iron);
  const shade = meshOf(new THREE.ConeGeometry(0.19, 0.17, 18, 1, true),
    lam("cabinLampShade", () => ({ color: "#2e5c4a", emissive: "#12362a", emissiveIntensity: 0.5, side: THREE.DoubleSide })), 0.25, 2.3, 0.7);
  room.add(shade);
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.65, 0.8) });
  room.add(meshOf(new THREE.SphereGeometry(0.05, 12, 10), bulbMat, 0.25, 2.23, 0.7, false, false));
  const lampGlow = glowSprite(new THREE.Color(1.45, 0.92, 0.44), 0.95, 0.7);
  lampGlow.position.set(0.25, 2.23, 0.7);
  room.add(lampGlow);
  const prayGlow = glowSprite(new THREE.Color(1.3, 0.95, 0.55), 1.5, 0);
  prayGlow.position.set(0.7, 1.85, 0.4);
  room.add(prayGlow);
  // toilet cubicle (z - side): partition, ajar door (animated), bowl + cistern + small porthole
  ubox(b, wallMatS, 0.9, 0.96, 0, 2.6, -2.7, -1.72);
  ubox(b, wallMatS, 0.9, 2.2, 2.32, 2.6, -1.78, -1.72);
  const door = new THREE.Group();
  door.position.set(0.96, 0, -1.72);
  const db = new Batch();
  ubox(db, colMat("#5e7a72"), 0, 0.78, 0.04, 2.28, -0.03, 0.03);
  ubox(db, iron, 0.62, 0.72, 1.02, 1.08, -0.07, 0.07);
  ubox(db, colMat("#48625c"), 0.1, 0.68, 1.5, 2.05, -0.045, -0.03);
  db.build(door);
  room.add(door);
  b.add(new THREE.CylinderGeometry(0.21, 0.15, 0.42, 14).translate(1.72, 0.21, -2.2), colMat("#e8ece4"));
  b.add(new THREE.TorusGeometry(0.2, 0.045, 9, 20).rotateX(Math.PI / 2).translate(1.72, 0.44, -2.2), colMat("#d4dcd2"));
  ubox(b, colMat("#e8ece4"), 1.92, 2.18, 0.72, 1.18, -2.44, -1.96);           // cistern
  b.add(sparGeo(V(2.02, 0.72, -2.2), V(1.85, 0.44, -2.2), 0.035, 0.035, 7), steel);
  b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 12).translate(1.2, 0.25, -2.38), colMat("#3c6e8a")); // bucket
  b.build(room);
  // ---- air-pocket water: translucent volume + caustic surface + meniscus + floating debris ----
  const waterGroup = new THREE.Group();
  room.add(waterGroup);
  const volMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.34, 0.38), transparent: true,
    opacity: 0.3, depthWrite: false });
  const volume = meshOf(new THREE.BoxGeometry(4.35, 1, 5.5), volMat, 0, 0.5, 0, false, false);
  volume.renderOrder = 3;
  const surfMat = new THREE.MeshBasicMaterial({ map: rep(causticTex(), 2.4, 3.6),
    color: new THREE.Color(0.45, 1.05, 1.05), transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const surface = meshOf(new THREE.PlaneGeometry(4.35, 5.5, 18, 26).rotateX(-Math.PI / 2), surfMat, 0, 1.1, 0, false, false);
  surface.renderOrder = 4;
  const surfPos = surface.geometry.attributes.position as THREE.BufferAttribute;
  const surfBase = new Float32Array(surfPos.count * 2);
  for (let i = 0; i < surfPos.count; i++) { surfBase[i * 2] = surfPos.getX(i); surfBase[i * 2 + 1] = surfPos.getZ(i); }
  waterGroup.add(volume, surface);
  const menMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.25, 1.2), transparent: true,
    opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const meniscus: THREE.Mesh[] = [];
  const menBack = meshOf(new THREE.PlaneGeometry(5.5, 0.05), menMat, 2.19, 1.1, 0, false, false);
  menBack.rotation.y = -Math.PI / 2;
  meniscus.push(menBack);
  for (const sz of [-2.69, 2.69]) {
    const m = meshOf(new THREE.PlaneGeometry(4.35, 0.05), menMat, 0, 1.1, sz, false, false);
    if (sz > 0) m.rotation.y = Math.PI;
    meniscus.push(m);
  }
  meniscus.forEach((m) => { m.renderOrder = 4; room.add(m); });
  type Debris = { mesh: THREE.Object3D; x: number; z: number; ph: number; spin: number };
  const debris: Debris[] = [];
  const dr = rng(60);
  const debrisMakers: (() => THREE.Object3D)[] = [
    () => meshOf(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 10).rotateZ(Math.PI / 2), colMat("#3c8a6e")),
    () => meshOf(new THREE.PlaneGeometry(0.34, 0.44).rotateX(-Math.PI / 2), lam("floatPaper", () => ({ map: paperTex(), color: "#e8e2cc", side: THREE.DoubleSide })), 0, 0, 0, false, false),
    () => meshOf(new THREE.BoxGeometry(0.42, 0.3, 0.42), lam("floatCrate", () => ({ map: woodTex(), color: "#a88a62" }))),
    () => meshOf(new THREE.CylinderGeometry(0.14, 0.11, 0.26, 12), colMat("#b84a3c")),
    () => meshOf(new THREE.BoxGeometry(0.3, 0.09, 0.13), colMat("#2c2c2c")),
    () => { const g = new THREE.Group();
      g.add(meshOf(new THREE.TorusGeometry(0.24, 0.09, 9, 18).rotateX(Math.PI / 2), colMat("#e07028")));
      return g; },
  ];
  for (let i = 0; i < 14; i++) {
    const mesh = debrisMakers[i % debrisMakers.length]();
    let dz = -2.3 + dr() * 4.6; const dx = -1.7 + dr() * 3.1; if (dx > -0.7 && Math.abs(dz - 0.4) < 1.05) dz += dz < 0.4 ? -1.7 : 1.7;
    const d: Debris = { mesh, x: dx, z: dz, ph: dr() * 6.28, spin: (dr() - 0.5) * 0.5 };
    debris.push(d);
    waterGroup.add(mesh);
  }
  const cabinBubbles = makeParticles(170, [-1.9, 2.0, 0.05, 1.05, -2.5, 2.5],
    { size: 0.07, color: "#dff6f8", opacity: 0.8, rise: 0.3, sway: 0.08, tex: bubbleTex(), seed: 83 });
  waterGroup.add(cabinBubbles.points);
  const drips = makeParticles(130, [-1.9, 2.0, 0.2, 2.55, -2.5, 2.5],
    { size: 0.05, color: "#cfeee8", opacity: 0.7, rise: -0.85, sway: 0.02, tex: moteTex(), seed: 97 });
  room.add(drips.points);
  const torch = makeTorch(4.6, 1.15);
  room.add(torch.group, torch.pool);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const nightPort = new THREE.Color(0.1, 0.42, 0.46), dayPort = new THREE.Color(1.15, 1.5, 1.45);
  const pose = (s: NormState, t: number) => {
    // settled orientation (story contract): the room never re-rolls; only props sway
    room.rotation.z = Math.sin(t * 0.6) * 0.004;
    waterGroup.rotation.z = Math.sin(t * 0.8 + 1) * 0.006;
    const wy = clamp(s.waterY, 0, 2.45);
    const wet = wy > 0.03;
    volume.visible = surface.visible = wet;
    volume.scale.y = Math.max(0.001, wy);
    volume.position.y = wy / 2;
    volMat.opacity = 0.36 + 0.14 * s.flood;
    surface.position.y = wy;
    surfMat.map!.offset.set((t * 0.02) % 1, (t * 0.013) % 1);
    surfMat.opacity = 0.2 + 0.16 * Math.max(s.torch, s.flood * 0.7);
    const slosh = 0.012 + 0.05 * s.flood + 0.02 * Math.abs(Math.sin(t * 0.8));
    for (let i = 0; i < surfPos.count; i++) {
      const x = surfBase[i * 2], z = surfBase[i * 2 + 1];
      surfPos.setY(i, Math.sin(x * 2.6 + t * 2.2) * slosh + Math.sin(z * 1.9 - t * 1.7) * slosh * 0.8);
    }
    surfPos.needsUpdate = true;
    meniscus.forEach((m) => { m.position.y = wy + 0.015; m.visible = wet; });
    menMat.opacity = wet ? 0.4 + 0.25 * s.torch : 0;
    debris.forEach((d) => {
      d.mesh.visible = wet;
      d.mesh.position.set(d.x + Math.sin(t * 0.3 + d.ph) * 0.07,
        wy + 0.015 + Math.sin(t * 1.6 + d.ph) * (0.012 + 0.03 * s.flood),
        d.z + Math.cos(t * 0.24 + d.ph) * 0.07);
      d.mesh.rotation.set(Math.sin(t * 1.3 + d.ph) * 0.09, d.ph + t * d.spin * 0.14, Math.cos(t * 1.1 + d.ph) * 0.09);
    });
    cabinBubbles.pose(t, wet ? 0.3 + 0.7 * Math.max(s.flood, s.rescue) : 0);
    drips.pose(t, s.flood * 0.9);
    door.rotation.y = -0.42 - s.flood * 0.5 + Math.sin(t * 1.4) * 0.07 * (0.3 + s.flood);
    const flick = 1 - s.flood * 0.35 * (0.5 + 0.5 * Math.sin(t * 17.3) * Math.sin(t * 6.1));
    const lampK = Math.max(0.12, (1 - s.flood * 0.55) * flick + s.pray * 0.25);
    bulbMat.color.setRGB(2.5 * lampK, 1.65 * lampK, 0.8 * lampK);
    lampGlow.material.opacity = 0.68 * lampK;
    prayGlow.material.opacity = s.pray * (0.2 + 0.08 * Math.sin(t * 1.1));
    prayGlow.scale.setScalar(1.45 + 0.18 * Math.sin(t * 0.9));
    // waiting day/night: dayFrac 0 dawn -> 0.5 midday -> wraps; porthole breathes with it
    const daylight = daylightOf(s.dayFrac);
    portMat.color.copy(nightPort).lerp(dayPort, daylight);
    // cabin practical spill only (diver torch beats live on the wreck set): a soft beam through
    // the doorway when story raises torch here; normally torch=0 in cabin scenes
    const steady = Math.max(s.reach, s.grab);
    from.set(-2.1, 1.6 + Math.sin(t * 0.8) * 0.1, 2.3);
    to.set(1.4, Math.max(wy + 0.12, 1.15) + Math.sin(t * 0.62) * 0.4 * (1 - steady),
      0.2 + Math.sin(t * 0.5 + 0.8) * 1.15 * (1 - steady));
    torch.pose(from, to, s.torch * 0.55, s.grab);
  };
  pose(normState({ waterY: 1.1 }), 0);
  return { group, pose };
};

// ---------------- control room (x=600, shot 9) ----------------
export type ControlRig = { group: THREE.Group; pose: (s: NormState, t: number) => void };
export const buildControl = (): ControlRig => {
  const group = new THREE.Group();
  group.position.x = CONTROL_X;
  const wallMat = lam("controlWall", () => ({ map: rep(controlWallTex(), 2.4, 1), color: "#ffffff" }));
  const floor = meshOf(new THREE.PlaneGeometry(4.6, 6.6).rotateX(-Math.PI / 2),
    lam("controlFloor", () => ({ map: rep(cabinFloorTex(), 2.4, 3.4), color: "#b8c0b4" })), 0.2, 0, 0, false, true);
  const back = meshOf(new THREE.PlaneGeometry(6.6, 3.1), wallMat, 2.5, 1.55, 0, false, true);
  back.rotation.y = -Math.PI / 2;
  group.add(floor, back);
  for (const sz of [-3.3, 3.3]) {
    const side = meshOf(new THREE.PlaneGeometry(4.6, 3.1), wallMat, 0.2, 1.55, sz, false, true);
    side.rotation.y = sz < 0 ? 0 : Math.PI;
    group.add(side);
  }
  const b = new Batch();
  for (const sz of [-3.3, 3.3]) ubox(b, wallMat, -2.02, -1.82, 0, 3.1, sz - Math.sign(sz) * 0.8, sz);
  ubox(b, wallMat, -2.02, -1.82, 2.72, 3.1, -3.3, 3.3);
  for (const bz of [-2.2, 0, 2.2]) ubox(b, colMat("#7a8478"), -1.9, 2.5, 2.94, 3.1, bz - 0.09, bz + 0.09);
  // console desk + monitor bank
  ubox(b, colMat("#46524e"), 0.85, 1.75, 0.08, 0.89, -2.35, 1.92);
  ubox(b, lam("consoleTop", () => ({ map: woodTex(), color: "#8a9a92" })), 0.78, 1.82, 0.89, 0.95, -2.45, 2.0);
  ubox(b, ironMat(), 0.8, 1.8, 0, 0.08, -2.4, 1.97);
  const screenMats: THREE.MeshBasicMaterial[] = [];
  const mkScreen = (w: number, h: number, kind: number, x: number, y: number, z: number, tilt = 0) => {
    const mat = new THREE.MeshBasicMaterial({ map: monitorTex(kind), color: new THREE.Color(1.15, 1.2, 1.18) });
    screenMats.push(mat);
    const frame = meshOf(new THREE.BoxGeometry(0.07, h + 0.1, w + 0.1), ironMat(), x, y, z);
    const scr = meshOf(new THREE.PlaneGeometry(w, h), mat, x - 0.045, y, z, false, false);
    scr.rotation.y = -Math.PI / 2;
    frame.rotation.z = tilt; scr.rotation.z = tilt;
    group.add(frame, scr);
    return scr;
  };
  mkScreen(2.5, 1.42, 0, 2.46, 2.05, 0);                    // big sonar screen on the monitor wall
  for (const [mz, kind] of [[-1.55, 1], [-0.52, 2], [0.52, 0], [1.55, 1]] as const) {
    mkScreen(0.88, 0.62, kind, 1.62, 1.39, mz, -0.1);
    ubox(b, ironMat(), 1.5, 1.72, 0.95, 1.09, mz - 0.07, mz + 0.07);
    ubox(b, colMat("#2c3436"), 0.92, 1.34, 0.95, 0.99, mz - 0.34, mz + 0.34); // keyboard slab
  }
  // sweep line travelling the big screen
  const sweepMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 2.0, 1.7), transparent: true,
    opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const sweep = meshOf(new THREE.PlaneGeometry(0.035, 1.42), sweepMat, 2.4, 2.05, 0, false, false);
  sweep.rotation.y = -Math.PI / 2;
  sweep.renderOrder = 3;
  group.add(sweep);
  // chairs, headset, papers, mug, phone
  for (const cz of [-1.05, 0.15, 1.25]) {
    ubox(b, colMat("#3c4a52"), -0.05, 0.5, 0.5, 0.58, cz - 0.27, cz + 0.27);
    ubox(b, colMat("#3c4a52"), 0.42, 0.5, 0.58, 1.22, cz - 0.27, cz + 0.27);
    b.add(sparGeo(V(0.22, 0.08, cz), V(0.22, 0.5, cz), 0.04, 0.04, 7), ironMat());
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      b.add(beamGeo(V(0.22, 0.09, cz), V(0.22 + Math.cos(a) * 0.3, 0.05, cz + Math.sin(a) * 0.3), 0.04), ironMat());
    }
  }
  const headset = meshOf(new THREE.TorusGeometry(0.14, 0.028, 8, 20, Math.PI * 1.15), ironMat(), 1.05, 1.03, 0.15);
  headset.rotation.set(Math.PI / 2.4, 0, 0.6);
  group.add(headset);
  ubox(b, lam("controlPapers", () => ({ map: paperTex(), color: "#f0ead6" })), 0.9, 1.35, 0.95, 0.985, -0.75, -0.35);
  b.add(new THREE.CylinderGeometry(0.05, 0.042, 0.1, 12).translate(1.15, 1.0, 1.95), colMat("#3c6e8a"));
  ubox(b, colMat("#2e2a26"), 1.25, 1.55, 0.95, 1.07, -2.2, -1.95);
  // chart + clock + blinds window on the side walls, status tower, wall speaker
  const chart = meshOf(new THREE.PlaneGeometry(1.9, 1.42), lam("nauticalChart", () => ({ map: chartTex(), emissive: "#3a4438", emissiveIntensity: 0.35 })),
    0.4, 1.95, -3.28, false, false);
  group.add(chart);
  const clock = meshOf(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 24).rotateZ(Math.PI / 2), colMat("#eef0e4"), 2.46, 2.78, -2.5, false, false);
  group.add(clock);
  ubox(b, ironMat(), 2.4, 2.44, 2.76, 2.8, -2.5, -2.3);
  ubox(b, ironMat(), 2.4, 2.44, 2.78, 2.98, -2.52, -2.48);
  for (let i = 0; i < 9; i++) // venetian blinds, daylight slats (+z wall)
    ubox(b, colMat("#d8dcc8"), -0.6, 1.4, 1.35 + i * 0.17, 1.44 + i * 0.17, 3.24, 3.3);
  ubox(b, warmGlassMat(), -0.65, 1.45, 1.3, 2.92, 3.3, 3.34);
  b.add(sparGeo(V(1.95, 0, 2.85), V(1.95, 1.65, 2.85), 0.035, 0.035, 7), ironMat());
  const towerMats = [new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.25, 0.18) }),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.25, 0.3) }),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.8, 0.55) })];
  towerMats.forEach((m, i) => group.add(meshOf(new THREE.CylinderGeometry(0.085, 0.085, 0.17, 14), m, 1.95, 1.78 + i * 0.19, 2.85, false, false)));
  ubox(b, colMat("#3c4642"), 2.32, 2.5, 2.2, 2.62, 2.35, 2.75); // wall speaker
  for (let i = 0; i < 4; i++) ubox(b, ironMat(), 2.3, 2.33, 2.28 + i * 0.09, 2.32 + i * 0.09, 2.42, 2.68);
  b.build(group);
  const pose = (s: NormState, t: number) => {
    const alive = Math.max(s.rescue, 0.35);
    sweep.position.z = -1.22 + ((t * 0.55) % 1) * 2.44;
    sweepMat.opacity = 0.3 + 0.45 * alive;
    screenMats.forEach((m, i) => {
      const k = 0.85 + 0.3 * alive + 0.06 * Math.sin(t * 3.1 + i * 1.7);
      m.color.setRGB(1.12 * k, 1.18 * k, 1.15 * k);
    });
    const blink = Math.sin(t * 4.2) > 0 ? 1 : 0.25;
    towerMats[0].color.setRGB(1.8 * (1 - s.rescue) * blink + 0.15, 0.22, 0.16);
    towerMats[1].color.setRGB(1.9 * (0.35 + 0.4 * Math.sin(t * 2.3)), 1.25 * 0.7, 0.3);
    towerMats[2].color.setRGB(0.3, 0.35 + 1.9 * s.rescue, 0.55);
  };
  pose(normState(), 0);
  return { group, pose };
};

// ---------------- decompression chamber (x=800, shot 10b) ----------------
// Cylinder axis along z: centre (0,1.5,0), r=1.12, z -2.2..2.2; round window on the -x side
// centred (-1.1,1.6,0) with Harrison's face behind it (cast); pipes foreground for the push-in.
export type ChamberRig = { group: THREE.Group; pose: (s: NormState, t: number) => void };
export const buildChamber = (): ChamberRig => {
  const group = new THREE.Group();
  group.position.x = CHAMBER_X;
  const wallMat = lam("chamberWall", () => ({ map: rep(controlWallTex(), 2.6, 1), color: "#e4ece8" }));
  const floor = meshOf(new THREE.PlaneGeometry(6.2, 7).rotateX(-Math.PI / 2),
    lam("chamberFloor", () => ({ map: rep(cabinFloorTex(), 3, 3.4), color: "#c4ccc2" })), 0.4, 0, 0, false, true);
  const back = meshOf(new THREE.PlaneGeometry(7, 3.3), wallMat, 3.1, 1.65, 0, false, true);
  back.rotation.y = -Math.PI / 2;
  group.add(floor, back);
  for (const sz of [-3.5, 3.5]) {
    const side = meshOf(new THREE.PlaneGeometry(6.2, 3.3), wallMat, 0.4, 1.65, sz, false, true);
    side.rotation.y = sz < 0 ? 0 : Math.PI;
    group.add(side);
  }
  const b = new Batch();
  const holeCv = document.createElement("canvas"); holeCv.width = 1024; holeCv.height = 512;
  { const g = holeCv.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = "#000"; g.beginPath(); g.ellipse(0.75 * 1024, 0.5 * 512, 62, 50, 0, 0, Math.PI * 2); g.fill(); }
  const holeTex = new THREE.CanvasTexture(holeCv);
  const shellMat = twoTone(new THREE.MeshLambertMaterial({ map: rep(bulkheadTex(), 4, 1.4), color: "#dfe8e2",
    alphaMap: holeTex, alphaTest: 0.5, side: THREE.DoubleSide }));
  const shell = meshOf(new THREE.CylinderGeometry(1.12, 1.12, 4.4, 36, 1, true).rotateX(Math.PI / 2), shellMat, 0, 1.5, 0);
  group.add(shell);
  for (const rz of [-2.05, -0.7, 0.7, 2.05]) { // stiffening rings
    const ring = meshOf(new THREE.TorusGeometry(1.14, 0.055, 10, 40), steelMat(), 0, 1.5, rz);
    group.add(ring);
  }
  for (const [cz, ry] of [[-2.2, Math.PI], [2.2, 0]] as const) { // end caps + rivets
    const cap = meshOf(new THREE.CircleGeometry(1.12, 36), shellMat, 0, 1.5, cz);
    cap.rotation.y = ry;
    group.add(cap);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      b.add(new THREE.SphereGeometry(0.035, 8, 6).translate(Math.cos(a) * 1.02, 1.5 + Math.sin(a) * 1.02, cz + Math.sign(cz) * 0.02), ironMat());
    }
  }
  // round window on the -x side: warm interior glow, ring, bolts, pillow silhouette inside
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.95, 0.6), transparent: true, opacity: 0.06, depthWrite: false });
  const win = meshOf(new THREE.CircleGeometry(0.4, 32), winMat, -1.1, 1.6, 0, false, false);
  win.rotation.y = -Math.PI / 2;
  const winRing = meshOf(new THREE.TorusGeometry(0.42, 0.06, 10, 32), steelMat(), -1.12, 1.6, 0);
  winRing.rotation.y = Math.PI / 2;
  const pillow = meshOf(new THREE.SphereGeometry(0.3, 12, 9).scale(0.5, 0.35, 1.15), colMat("#ece6d4"), -0.15, 1.08, -0.35, false, false);
  group.add(win, winRing, pillow);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b.add(new THREE.SphereGeometry(0.03, 8, 6).translate(-1.14, 1.6 + Math.sin(a) * 0.42, Math.cos(a) * 0.42), ironMat());
  }
  const winGlow = glowSprite(new THREE.Color(1.35, 0.92, 0.45), 1.35, 0.5);
  winGlow.position.set(-1.28, 1.6, 0);
  group.add(winGlow);
  // hatch wheel on the -z cap + hinges + instruction plate
  const wheel = new THREE.Group();
  wheel.position.set(0.42, 1.12, -2.3);
  const wb = new Batch();
  wb.add(new THREE.TorusGeometry(0.27, 0.035, 9, 24), colMat("#9e4636"));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    wb.add(beamGeo(V(Math.cos(a) * -0.27, Math.sin(a) * -0.27, 0), V(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0), 0.04), colMat("#9e4636"));
  }
  wb.build(wheel);
  group.add(wheel);
  ubox(b, ironMat(), -0.95, -0.72, 2.1, 2.27, -2.28, -2.18);
  ubox(b, ironMat(), -0.95, -0.72, 0.73, 0.9, -2.28, -2.18);
  ubox(b, lam("chamberPlate", () => ({ map: paperTex(), color: "#e8e2cc" })), -0.78, -0.42, 1.85, 2.15, -2.26, -2.2);
  // cradle saddles + feet
  for (const cz of [-1.35, 1.35]) {
    ubox(b, colMat("#46524e"), -0.95, 0.95, 0, 0.62, cz - 0.22, cz + 0.22);
    ubox(b, ironMat(), -1.1, 1.1, 0, 0.1, cz - 0.3, cz + 0.3);
  }
  // foreground pipework (camera push-in framing) + top pipe run to the gauge panel
  b.add(sparGeo(V(-2.35, 0, -2.15), V(-2.35, 2.9, -2.15), 0.07, 0.07, 10), colMat("#3c6e6a"));
  b.add(sparGeo(V(-2.35, 2.55, -2.15), V(-0.6, 2.55, -1.4), 0.055, 0.055, 9), colMat("#3c6e6a"));
  b.add(sparGeo(V(-2.05, 0, -2.5), V(-2.05, 2.3, -2.5), 0.05, 0.05, 9), steelMat());
  b.add(sparGeo(V(0.35, 2.58, -1.8), V(0.35, 2.58, 1.8), 0.055, 0.055, 9), steelMat());
  b.add(sparGeo(V(0.35, 2.58, 1.8), V(1.55, 1.85, 1.9), 0.055, 0.055, 9), steelMat());
  ubox(b, colMat("#54625c"), 1.55, 1.99, 0.75, 1.85, 1.55, 2.38);              // gauge panel
  const needles: THREE.Group[] = [];
  for (const [gy, gz] of [[1.58, 1.82], [1.58, 2.2], [1.12, 2.0]] as const) {
    const dial = meshOf(new THREE.CircleGeometry(0.17, 24),
      lam("gaugeDial", () => ({ map: gaugeTex(), emissive: "#55584c", emissiveIntensity: 0.4 })), 1.54, gy, gz, false, false);
    dial.rotation.y = -Math.PI / 2;
    group.add(dial);
    const needle = new THREE.Group();
    needle.position.set(1.52, gy, gz);
    const nb = new Batch();
    ubox(nb, colMat("#c8402e"), -0.012, 0.012, 0, 0.135, -0.014, 0.014);
    nb.build(needle, false, false);
    needles.push(needle);
    group.add(needle);
  }
  const valveWheel = meshOf(new THREE.TorusGeometry(0.15, 0.03, 8, 18), colMat("#3c6e8a"), 1.5, 0.92, 1.78);
  valveWheel.rotation.y = Math.PI / 2;
  group.add(valveWheel);
  for (const [bx, bz, col] of [[2.45, 1.7, "#3c7a52"], [2.45, 2.15, "#3c7a52"], [2.45, 2.6, "#3c6e8a"]] as const) {
    b.add(new THREE.CylinderGeometry(0.17, 0.17, 1.35, 14).translate(bx, 0.68, bz), colMat(col));
    b.add(new THREE.SphereGeometry(0.17, 14, 9).translate(bx, 1.36, bz), colMat(col));
    b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8).translate(bx, 1.56, bz), steelMat());
  }
  ubox(b, steelMat(), -2.1, -1.25, 0.82, 0.88, 2.65, 3.35);                    // medical trolley
  for (const [lx, lz] of [[-2.02, 2.73], [-2.02, 3.27], [-1.33, 2.73], [-1.33, 3.27]] as const)
    b.add(sparGeo(V(lx, 0.06, lz), V(lx, 0.82, lz), 0.028, 0.028, 6), steelMat());
  ubox(b, colMat("#e8ece4"), -1.95, -1.65, 0.88, 1.02, 2.8, 3.1);
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 10).translate(-1.4, 0.99, 3.2), colMat("#7ab8c8"));
  b.add(sparGeo(V(-2.5, 0, 2.45), V(-2.5, 2.05, 2.45), 0.03, 0.03, 7), steelMat()); // IV stand
  b.add(beamGeo(V(-2.5, 2.05, 2.2), V(-2.5, 2.05, 2.7), 0.035), steelMat());
  ubox(b, lam("ivBag", () => ({ color: "#d8e8dc", emissive: "#4c5a50", emissiveIntensity: 0.35 })), -2.57, -2.43, 1.62, 1.98, 2.27, 2.45);
  b.build(group);
  const vapour: THREE.Sprite[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color: new THREE.Color(0.85, 0.95, 0.95),
      transparent: true, depthWrite: false, opacity: 0 }));
    s.position.set(1.35, 1.0, 1.7);
    s.renderOrder = 4;
    vapour.push(s);
    group.add(s);
  }
  const pose = (s: NormState, t: number) => {
    const k = s.chamber;
    needles.forEach((n, i) => { n.rotation.x = lerp(2.25, -0.85 + i * 0.34, k) + Math.sin(t * 2.2 + i * 2) * 0.02 * (0.3 + k); });
    wheel.rotation.z = k * 1.4 + Math.sin(t * 0.6) * 0.03;
    valveWheel.rotation.x = t * 0.15 * k;
    winMat.color.setRGB(1.0 + 0.3 * k, 0.8 + 0.25 * k, 0.5 + 0.15 * k);
    winGlow.material.opacity = 0.05 + 0.07 * k + 0.03 * Math.sin(t * 1.3);
    vapour.forEach((p, i) => {
      const u = ((t * 0.24 + i / vapour.length) % 1);
      p.position.set(1.35 - u * 0.5, 0.95 + u * 0.85, 1.7 + Math.sin(u * 5 + i) * 0.12);
      p.scale.setScalar(0.35 + u * 0.9);
      p.material.opacity = k * 0.34 * Math.sin(u * Math.PI);
    });
  };
  pose(normState(), 0);
  return { group, pose };
};

// ---------------- ending set (x=1000, shot 11) ----------------
// Rescue-vessel deck y=0 at dawn: Harrison (0.6,0,0) + diver z~0.9 (cast), rail foreground at
// x=-2.85, superstructure behind at +x, sea horizon y=-1.6, eleven memorial lights on the water.
export type EndingRig = { group: THREE.Group; seaMat: THREE.MeshLambertMaterial; hullMat: THREE.MeshLambertMaterial;
  pose: (s: NormState, t: number) => void };
export const buildEnding = (): EndingRig => {
  const group = new THREE.Group();
  group.position.x = END_X;
  const sea = makeSeaSurface(190, 46, 8, "seaEnding");
  sea.mesh.position.y = -1.6;
  group.add(sea.mesh);
  const b = new Batch();
  const deckMat = lam("endingDeck", () => ({ map: rep(deckTex(), 3, 5), color: "#d8c8ae" }));
  const deck = meshOf(new THREE.PlaneGeometry(11, 13).rotateX(-Math.PI / 2), deckMat, 2.2, 0, 0, false, true);
  group.add(deck);
  ubox(b, colMat("#274b57"), -3.35, -3.05, -1.7, 0, -6.5, 6.5);                 // hull side below rail
  ubox(b, colMat("#b84a34"), -3.1, -2.95, -0.32, -0.1, -6.5, 6.5);              // boot-top stripe
  for (let z = -6.4; z <= 6.41; z += 0.8)                                        // deck rail (foreground)
    b.add(sparGeo(V(-2.85, 0, z), V(-2.85, 1.08, z), 0.032, 0.032, 6), steelMat());
  b.add(beamGeo(V(-2.85, 1.08, -6.5), V(-2.85, 1.08, 6.5), 0.055), steelMat());
  b.add(beamGeo(V(-2.85, 0.58, -6.5), V(-2.85, 0.58, 6.5), 0.04), steelMat());
  // superstructure behind at +x: wheelhouse block, warm windows, funnel, mast, life ring
  const paint = lam("endingPaint", () => ({ map: cabinPaintTex(), color: "#f4e8d4" }));
  ubox(b, paint, 4.3, 7.6, 0, 2.5, -2.9, 2.9);
  ubox(b, paint, 4.7, 7.3, 2.5, 4.35, -2.3, 2.3);
  ubox(b, colMat("#b84a34"), 4.55, 7.45, 4.35, 4.55, -2.45, 2.45);
  for (let i = 0; i < 4; i++) ubox(b, warmGlassMat(), 4.68, 4.72, 3.35, 4.05, -1.8 + i * 0.95, -1.15 + i * 0.95);
  for (let i = 0; i < 3; i++) ubox(b, warmGlassMat(), 4.28, 4.32, 1.45, 2.05, -1.9 + i * 1.5, -1.15 + i * 1.5);
  ubox(b, colMat("#3c5a54"), 4.28, 4.32, 0.05, 2.05, 1.55, 2.25);               // deck door
  b.add(new THREE.CylinderGeometry(0.55, 0.65, 2.9, 16).translate(6.6, 5.9, -1.2), colMat("#22282c"));
  b.add(new THREE.CylinderGeometry(0.59, 0.59, 0.7, 16).translate(6.6, 6.75, -1.2), colMat("#b84a34"));
  b.add(sparGeo(V(5.4, 4.55, 1.4), V(5.4, 7.6, 1.4), 0.06, 0.04, 8), ironMat());
  b.add(beamGeo(V(5.4, 6.9, 0.65), V(5.4, 6.9, 2.15), 0.05), ironMat());
  const ring = meshOf(new THREE.TorusGeometry(0.36, 0.12, 10, 22), colMat("#e07028"), 4.24, 1.75, -2.35);
  ring.rotation.y = Math.PI / 2;
  group.add(ring);
  const crateMat = lam("endingCrate", () => ({ map: woodTex(), color: "#c8a878" }));
  ubox(b, crateMat, 2.6, 3.5, 0, 0.85, -3.6, -2.75);
  ubox(b, crateMat, 2.75, 3.4, 0.85, 1.45, -3.5, -2.85);
  for (const [bx, bz] of [[-1.9, -4.6], [-1.9, 4.8], [3.2, 4.4]] as const) {
    b.add(new THREE.CylinderGeometry(0.14, 0.14, 0.66, 10).translate(bx, 0.33, bz), ironMat());
    b.add(new THREE.CylinderGeometry(0.18, 0.18, 0.1, 10).translate(bx, 0.7, bz), ironMat());
  }
  b.add(new THREE.TorusGeometry(0.45, 0.14, 8, 20).rotateX(Math.PI / 2).translate(-1.7, 0.1, 3.4), colMat("#a88a5e"));
  b.build(group);
  const boat = makeTug(false); // distant sister vessel on the dawn sea
  const boatWrap = wrapTug(boat);
  boatWrap.scale.setScalar(0.55);
  boatWrap.position.set(30, -1.55, -30);
  boatWrap.rotation.y = -0.5;
  group.add(boatWrap);
  const rays = makeRays(6, 4.5, 34, new THREE.Color(1.15, 0.72, 0.38), 113);
  rays.group.position.set(16, -1, -10);
  group.add(rays.group);
  const sunGlow = glowSprite(new THREE.Color(1.7, 1.05, 0.5), 36, 0.75);
  sunGlow.position.set(78, 8, -30);
  const sunCore = glowSprite(new THREE.Color(2.6, 1.9, 1.15), 12, 0.95);
  sunCore.position.copy(sunGlow.position);
  group.add(sunGlow, sunCore);
  // (the eleven memorial lights are cast fx arcing over the sea — not duplicated here)
  const glints = makeParticles(520, [-32, 36, -1.45, -1.1, -32, 26],
    { size: 0.16, color: "#ffe2ae", opacity: 0.7, rise: 0.01, sway: 0.6, tex: moteTex(), seed: 127 });
  group.add(glints.points);
  const pose = (s: NormState, t: number) => {
    sea.pose(t, 0.13);
    boatWrap.position.y = -1.55 + Math.sin(t * 0.66) * 0.07;
    boatWrap.rotation.z = Math.sin(t * 0.5) * 0.018;
    rays.pose(t, 0.85);
    sunGlow.material.opacity = 0.68 + 0.1 * Math.sin(t * 0.4);
    glints.pose(t, 0.9);
    void s;
  };
  pose(normState(), 0);
  return { group, seaMat: sea.mat, hullMat: boat.hullMat, pose };
};
