// Static scenery + ships for Mary Celeste: merged batches (one mesh per material), box-section strands,
// the hero 1872 brigantine (31 m, black topsides / white band, NO gun decks), a simpler Dei Gratia from
// the same builder, 1872 New York waterfront, cabin + inquiry interior sets, Azores silhouette.
// No GLB kit: loadKit() resolves {} and everything here is procedural.
// Coordinates (CONTRACTS): water y=0, bow z=-15.5, stern z=+15.5, beam x+-4, DECK_Y=3.2, bulwark top
// ~4.3, cabin top ~5.2, foremast z=-8 (truck ~24), mainmast z=+5 (truck ~22), bowsprit to z=-21,
// camera side -x. Cabin set centre x=200, inquiry x=260, floors y=0 (story/cast anchors).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { QUAY_Y, DECK_Y, CABIN_X, INQUIRY_X } from "./story";
import { rng, ctex, rep, planksHD, stoneHD, cobbleHD, brick, roofHD, hullTex, sternTex, sailTex, barrelTex,
  ensignTex, pennantTex, warehouseTex, cabinWallTex, inquiryWallTex, chartTex, letterTex, logSlateTex,
  compassTex, portholeTex, glowTex, deckhouseTex } from "./paint";
import { twoTone } from "./shade";

export type Kit = Record<string, THREE.Object3D>;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const clamp01 = (x: number) => clamp(x, 0, 1);
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const table = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

/** world/set anchors for cast+story alignment (ship-local unless noted) */
export const ANCHORS = {
  deckY: DECK_Y, bulwarkTop: DECK_Y + 1.1, cabinTop: DECK_Y + 2.0,
  foremastZ: -8, mainmastZ: 5, bowZ: -15.5, sternZ: 15.5, bowspritTip: [0, 7.0, -21] as const,
  wheel: [0, DECK_Y, 10.2] as const, binnacle: [0, DECK_Y, 9.3] as const, logSlate: [-1.7, DECK_Y, 10.9] as const,
  cabinDoor: [0, DECK_Y, 8.9] as const, deckhouse: { z0: 3.9, z1: 8.9, halfW: 2.55 },
  mainHatch: [0, DECK_Y, 0.6] as const, foreHatch: [0, DECK_Y, -5.2] as const, boatCradle: [0, DECK_Y + 0.85, 0.6] as const,
  davits: { x: 2.7, z: 14.7, armTipZ: 16.9, armTipY: DECK_Y + 2.5 },
  pumps: [0, DECK_Y, 4.15] as const, sternLantern: [0, DECK_Y + 2.9, 15.7] as const,
  cabinDesk: [CABIN_X, 0.8, 0] as const, inquiryTable: [INQUIRY_X, 0.82, 0] as const,
  quayEdgeX: 7.2, gangplankZ: 8,
  deiGratia: { pos: [-32.2, 2.4, 21.5] as const, deckY: 5.6, railX: -28.2 },
};

// ---------------- materials (shared, cached, two-tone) ----------------
const mats = new Map<string, THREE.Material>();
export const lam = (key: string, make: () => THREE.MeshLambertMaterialParameters) => {
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) { m = twoTone(new THREE.MeshLambertMaterial(make())); mats.set(key, m); }
  return m;
};
export const colMat = (hex: string) => lam("c" + hex, () => ({ color: hex }));
export const shipMat = lam;
export const woodMat = (hex = "#8a5f3a") => lam("wood" + hex, () => ({ color: hex }));
export const ironMat = () => lam("iron", () => ({ color: "#2c2a28" }));
export const bronzeMat = () => {
  let m = mats.get("bronze") as THREE.Material | undefined;
  if (!m) { m = twoTone(new THREE.MeshPhongMaterial({ color: "#8a6a34", specular: "#d8b878", shininess: 55, emissive: "#2e2114", emissiveIntensity: 0.35 }), 0.2); mats.set("bronze", m); }
  return m;
};
export const goldMat = () => lam("gold", () => ({ color: "#c9a24e" }));
export const lanternGlowMat = () => {
  let m = mats.get("lanternGlow") as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.25, 0.55) }); mats.set("lanternGlow", m); }
  return m;
};
const sailMat = () => lam("sailCanvas", () => ({ map: sailTex(), side: THREE.DoubleSide, emissive: "#554e40", emissiveIntensity: 0.2 })); // low emissive: cloth modelling, not flat cream
const ropeMat = () => lam("rigging", () => ({ color: "#2e2822" }));
const darkMat = () => lam("darkVoid", () => ({ color: "#14100c" }));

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
export const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
  const g = new THREE.BufferGeometry();
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
  g.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c].flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 2].flatMap(() => [n.x, n.y, n.z]), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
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
  addObject(o: THREE.Object3D, m: THREE.Matrix4) {
    o.updateMatrixWorld(true);
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh) return;
      this.add(mesh.geometry, Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, new THREE.Matrix4().multiplyMatrices(m, mesh.matrixWorld));
    });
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

// ---------------- strands: box-section tube along a path (rails, ropes, davits) ----------------
export class Strand {
  mesh: THREE.Mesh;
  private pos: Float32Array; private nor: Float32Array; private uv: Float32Array;
  constructor(public n: number, public w: number, public h: number, mat: THREE.Material, public tile = 1, cast = true) {
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 12); this.nor = new Float32Array(n * 12); this.uv = new Float32Array(n * 8);
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(this.uv, 2));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = (i + 1) * 4 + ((k + 1) % 4), d = (i + 1) * 4 + k;
      idx.push(a, b, c, a, c, d);
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.receiveShadow = true;
  }
  private T = new THREE.Vector3(); private S = new THREE.Vector3(); private N = new THREE.Vector3();
  set(pts: THREE.Vector3[]) {
    const { T, S, N } = this;
    let len = 0;
    for (let i = 0; i < this.n; i++) {
      const p = pts[Math.min(i, pts.length - 1)];
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      T.subVectors(b, a).normalize();
      S.crossVectors(T, V(0, 1, 0));
      if (S.lengthSq() < 1e-6) S.set(1, 0, 0);
      S.normalize(); N.crossVectors(S, T).normalize();
      if (i) len += p.distanceTo(pts[Math.min(i - 1, pts.length - 1)]);
      for (let k = 0; k < 4; k++) {
        const sx = k === 0 || k === 3 ? -1 : 1, sy = k < 2 ? -1 : 1, j = (i * 4 + k) * 3;
        this.pos[j] = p.x + S.x * sx * this.w / 2 + N.x * sy * this.h / 2;
        this.pos[j + 1] = p.y + S.y * sx * this.w / 2 + N.y * sy * this.h / 2;
        this.pos[j + 2] = p.z + S.z * sx * this.w / 2 + N.z * sy * this.h / 2;
        const nx = S.x * sx + N.x * sy, ny = S.y * sx + N.y * sy, nz = S.z * sx + N.z * sy, nl = Math.hypot(nx, ny, nz);
        this.nor[j] = nx / nl; this.nor[j + 1] = ny / nl; this.nor[j + 2] = nz / nl;
        this.uv[(i * 4 + k) * 2] = k / 4; this.uv[(i * 4 + k) * 2 + 1] = len / this.tile;
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.uv.needsUpdate = true;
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
export const strandOf = (pts: THREE.Vector3[], w: number, h: number, mat: THREE.Material, cast = false) => {
  const s = new Strand(pts.length, w, h, mat, 1, cast);
  s.set(pts);
  return s.mesh;
};
export type Ray = { o: THREE.Vector3; d: THREE.Vector3; len: number; core: boolean };
export const flagTex = ensignTex;

// ---------------- props ----------------
const barrelGeo = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector2(0.295 + 0.075 * Math.sin(u * Math.PI), u * 0.92)); }
  pts.push(new THREE.Vector2(0.001, 0.92));
  return new THREE.LatheGeometry(pts, 14);
})();
const barrelMat = () => lam("barrelTex", () => ({ map: barrelTex() }));
export const addBarrel = (b: Batch, x: number, y: number, z: number, s = 1, yaw = 0) => {
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(s, s, s));
  b.add(barrelGeo, barrelMat(), m);
};
/** instanced barrels (one draw call): positions are [x, y(base), z, scale?, yaw?] */
export const makeBarrels = (list: [number, number, number, number?, number?][]): THREE.InstancedMesh => {
  const im = new THREE.InstancedMesh(barrelGeo, barrelMat(), Math.max(1, list.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  list.forEach(([x, y, z, s = 1, yaw = 0], i) => {
    q.setFromAxisAngle(V(0, 1, 0), yaw);
    m4.compose(V(x, y, z), q, V(s, s, s));
    im.setMatrixAt(i, m4);
  });
  im.count = list.length;
  im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
  return im;
};
export const addCrate = (b: Batch, x: number, y: number, z: number, s = 0.8, yaw = 0) => {
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  ubox(b, woodMat("#b0824f"), -s / 2, s / 2, 0, s, -s / 2, s / 2, m);
  const f = woodMat("#8a5f36"), t = 0.09 * s + 0.03;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    ubox(b, f, sx * s / 2 - t / 2, sx * s / 2 + t / 2, 0, s, sz * s / 2 - t / 2, sz * s / 2 + t / 2, m);
  ubox(b, f, -s / 2 - 0.02, s / 2 + 0.02, s - t, s, -s / 2 - 0.02, -s / 2 + t, m);
  ubox(b, f, -s / 2 - 0.02, s / 2 + 0.02, s - t, s, s / 2 - t, s / 2 + 0.02, m);
};
const addLanternPost = (b: Batch, x: number, y: number, z: number, h: number) => {
  const iron = ironMat();
  b.add(new THREE.CylinderGeometry(0.05, 0.09, h, 8).translate(0, h / 2, 0), iron, new THREE.Matrix4().makeTranslation(x, y, z));
  ubox(b, lanternGlowMat(), x - 0.14, x + 0.14, y + h - 0.05, y + h + 0.34, z - 0.14, z + 0.14);
  b.add(new THREE.ConeGeometry(0.3, 0.28, 4).rotateY(Math.PI / 4), iron, new THREE.Matrix4().makeTranslation(x, y + h + 0.48, z));
  ubox(b, iron, x - 0.17, x + 0.17, y + h - 0.12, y + h - 0.04, z - 0.17, z + 0.17);
};
export const prop = (b: Batch, kit: Kit, name: string, x: number, y: number, z: number, h: number, yaw = 0) => {
  switch (name) {
    case "barrel": addBarrel(b, x, y, z, h / 0.92, yaw); return;
    case "crate": addCrate(b, x, y, z, h, yaw); return;
    case "lantern": addLanternPost(b, x, y, z, h); return;
  }
  const o = kit[name];
  if (o) {
    const box = new THREE.Box3().setFromObject(o), s = h / Math.max(0.01, box.max.y - box.min.y);
    b.addObject(o, new THREE.Matrix4().compose(V(x, y - box.min.y * s, z),
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(s, s, s)));
  }
};
export const kitClone = (kit: Kit, name: string, h: number): THREE.Object3D | null => {
  if (!["barrel", "crate", "lantern"].includes(name) && !kit[name]) return null;
  const b = new Batch(), grp = new THREE.Group();
  prop(b, kit, name, 0, 0, 0, h, 0);
  b.build(grp, false);
  grp.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.matrixAutoUpdate = true; });
  return grp;
};

// ---------------- small boat hull (lifeboat yawl) ----------------
export const boatHullGeo = (len: number, beam: number, top: number, bot: number) => {
  const zs = [-0.5, -0.42, -0.3, -0.15, 0, 0.15, 0.3, 0.42, 0.5].map((u) => u * len);
  const plan = [0.04, 0.42, 0.78, 0.96, 1, 0.98, 0.9, 0.78, 0.68];
  const prof: [number, number][] = [[bot, 0.1], [bot + (top - bot) * 0.35, 0.62], [bot + (top - bot) * 0.7, 0.92], [top, 1]];
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const side of [-1, 1]) {
    const base = pos.length / 3;
    zs.forEach((z, j) => prof.forEach(([y, s]) => {
      pos.push(side * (beam / 2) * plan[j] * s, y + (j === 0 || j === zs.length - 1 ? (top - y) * 0.35 : 0), z);
      uv.push(j / (zs.length - 1), (y - bot) / (top - bot));
    }));
    for (let j = 0; j < zs.length - 1; j++) for (let k = 0; k < prof.length - 1; k++) {
      const a = base + j * prof.length + k, c = a + prof.length;
      if (side < 0) idx.push(a, c, c + 1, a, c + 1, a + 1); else idx.push(a, c + 1, c, a, a + 1, c + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
export type BoatKind = "row" | "tow" | "sail";
/** the yawl/lifeboat: white-painted outside, thwarts, gunwale, oars shipped */
export const buildBoat = (_kind: BoatKind = "row"): THREE.Group => {
  const grp = new THREE.Group(), b = new Batch();
  const len = 6.4, beam = 2.0;
  const hullM = lam("boatWhite", () => ({ map: planksHD(), color: "#e8e0cc", side: THREE.DoubleSide }));
  b.add(boatHullGeo(len, beam, 0.78, -0.5), hullM);
  b.add(quad(V(-beam * 0.34, 0.78, len / 2), V(beam * 0.34, 0.78, len / 2), V(beam * 0.3, -0.28, len / 2), V(-beam * 0.3, -0.28, len / 2)), hullM);
  const wood = woodMat("#a87c4c");
  for (const z of [-len * 0.3, -len * 0.05, len * 0.22]) ubox(b, wood, -beam * 0.42, beam * 0.42, 0.4, 0.5, z - 0.2, z + 0.2);
  ubox(b, wood, -beam * 0.38, beam * 0.38, -0.3, -0.2, -len * 0.4, len * 0.42);
  for (const side of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 8; j++) { const u = j / 8;
      pts.push(V(side * (beam / 2) * table([[-0.5, 0.04], [-0.3, 0.78], [0, 1], [0.3, 0.9], [0.5, 0.68]], u - 0.5), 0.82, (u - 0.5) * len)); }
    b.add(tubeGeo(pts, 0.15, 0.1), woodMat("#6e4a2c"));
    b.add(sparGeo(V(side * 0.55, 0.62, -1.8), V(side * 0.72, 0.5, 1.6), 0.035, 0.03, 6), wood); // shipped oar
  }
  b.add(sparGeo(V(0, 0.65, len / 2), V(0, 1.05, len / 2 + 0.85), 0.045, 0.035, 6), wood); // tiller
  b.build(grp, true);
  return grp;
};

// ---------------- the brigantine (hero + Dei Gratia) ----------------
export const halfW = (z: number, y: number) => {
  const plan = table([[-15.5, 0.03], [-14.5, 0.34], [-12.5, 0.62], [-9.5, 0.86], [-6, 0.97], [-2, 1], [2, 1],
    [6, 0.99], [9.5, 0.95], [12.5, 0.88], [14.5, 0.8], [15.5, 0.76]], z);
  const sect = table([[-2.6, 0.12], [-1.8, 0.5], [-0.8, 0.8], [0, 0.95], [0.9, 1], [1.9, 0.99], [2.8, 0.96],
    [3.6, 0.93], [4.3, 0.9]], y);
  return 4.0 * plan * sect;
};
export const deckLevel = (_z: number) => DECK_Y;
export const railY = (_z: number) => DECK_Y + 1.1;

export type SailName = "course" | "lowerTop" | "upperTop" | "topgallant" | "jib" | "staysail" | "spanker" | "gaffTop";
export type SailDef = {
  name: SailName; kind: "square" | "gaff" | "tri"; mesh: THREE.Mesh; order: number; phase: number;
  z: number; yardY: number; topW: number; botW: number; h: number;          // square
  head: [THREE.Vector3, THREE.Vector3]; foot: [THREE.Vector3, THREE.Vector3]; // gaff / tri (foot[1] = clew)
};
export type FlagDef = { mesh: THREE.Mesh; w: number; h: number; phase: number; pennant: boolean };
export type ShipPose = { sail: number; gust: number; t: number; boat: boolean; found: boolean };
export type ShipRig = {
  group: THREE.Group; sails: SailDef[]; flags: FlagDef[];
  wheel: THREE.Group; door: THREE.Group; foreHatchCover: THREE.Group;
  pose: (p: ShipPose) => void;
};

const sailGrid = (nu = 12, nv = 9) => {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3), uv = new Float32Array((nu + 1) * (nv + 1) * 2), idx: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const k = j * (nu + 1) + i;
    uv[k * 2] = i / nu; uv[k * 2 + 1] = 1 - j / nv;
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b2 = a + 1, c = a + nu + 1, d = c + 1;
    idx.push(a, c, b2, b2, c, d);
  }
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
};
const flagGrid = () => {
  const g = sailGrid(14, 5);
  return g;
};

/** Found-state sail profile (research note): lower topsail + jib + staysail set, foresail (course)
 *  missing/torn away, upper topsail torn, spanker partly set. Never a full suit when found. */
const FOUND: Record<SailName, number> = {
  course: 0, lowerTop: 0.66, upperTop: 0.26, topgallant: 0, jib: 0.68, staysail: 0.42, spanker: 0.37, gaffTop: 0,
};

export const buildShip = (opt: { alt?: boolean; name?: string; simple?: boolean } = {}): ShipRig => {
  const alt = !!opt.alt, simple = !!opt.simple;
  const group = new THREE.Group();
  const b = new Batch();        // hull + fixed detail
  const rb = new Batch();       // spars
  const gb = new Batch();       // rigging (one dark material, one draw)
  const hullM = lam(alt ? "hullDei" : "hullMC", () => ({ map: hullTex(alt) }));
  const sternM = lam("stern" + (opt.name ?? "MARY CELESTE"), () => ({ map: sternTex(opt.name ?? "MARY CELESTE") }));
  const deckM = lam("shipDeck", () => ({ map: rep(planksHD(), 3, 8), color: "#e0cba6", side: THREE.DoubleSide }));
  const whiteM = lam("paintWhite", () => ({ color: "#d8cdb4" }));
  const blackM = lam("paintBlack", () => ({ color: "#121110" })); // warm neutral black topsides
  const wood = woodMat("#8a5f3a"), woodDark = woodMat("#5c3f26"), sparM = woodMat("#7a5a38");
  const iron = ironMat(), gold = goldMat(), rope = ropeMat(), dark = darkMat();
  const DY = DECK_Y, BY = DY + 1.1; // deck / bulwark top
  const sternGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.06, 0.025) }); // pose() drives it

  // ---- hull loft: stations x levels, both sides; v maps keel..bulwark for hullTex bands ----
  const stations = [-15.5, -14.5, -12.5, -9.5, -6, -2, 2, 6, 9.5, 12.5, 14.5, 15.5];
  const levels = [-2.6, -1.8, -0.8, 0, 0.9, 1.9, 2.8, 3.6, 4.3];
  {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      stations.forEach((z) => levels.forEach((y) => {
        pos.push(side * halfW(z, y), y, z);
        uv.push((z + 15.5) / 31, (y + 2.6) / 6.9);
      }));
      const nl = levels.length;
      for (let j = 0; j < stations.length - 1; j++) for (let k = 0; k < nl - 1; k++) {
        const a = base + j * nl + k, c = a + nl;
        if (side < 0) idx.push(a, c, c + 1, a, c + 1, a + 1); else idx.push(a, c + 1, c, a, a + 1, c + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    b.add(g, hullM);
    b.add(boxGeo(V(-0.16, -2.95, -11), V(0.16, -2.3, 12.5), 0), woodDark); // keel
    // deck strip + bulwark inner faces + cap rail following the sheer
    const dPos: number[] = [], dUv: number[] = [], dIdx: number[] = [];
    stations.forEach((z, j) => {
      const wDeck = halfW(z, DY) - 0.06, wTop = halfW(z, BY);
      dPos.push(-wDeck, DY, z, wDeck, DY, z, -wTop, BY, z, wTop, BY, z);
      dUv.push(0, j / 2, 1, j / 2, 0, j / 2, 1, j / 2);
      if (j) {
        const a = (j - 1) * 4, c = j * 4;
        dIdx.push(a, c, a + 1, a + 1, c, c + 1);          // deck
        dIdx.push(a + 2, a, c + 2, a, c, c + 2);          // inner bulwark -x
        dIdx.push(a + 1, a + 3, c + 1, a + 3, c + 3, c + 1); // inner bulwark +x
      }
    });
    const dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.Float32BufferAttribute(dPos, 3));
    dg.setAttribute("uv", new THREE.Float32BufferAttribute(dUv, 2));
    dg.setIndex(dIdx); dg.computeVertexNormals();
    b.add(dg, deckM);
    for (const side of [-1, 1]) { // cap rail + white bulwark interior band is deckM; add black rail cap
      const pts = stations.map((z) => V(side * halfW(z, BY), BY + 0.05, z));
      b.add(tubeGeo(pts, 0.3, 0.14), blackM);
      const pts2 = stations.filter((z) => z > -14.5).map((z) => V(side * (halfW(z, 1.68) + 0.04), 1.68, z));
      b.add(tubeGeo(pts2, 0.16, 0.22), blackM); // rubbing strake under the white band
      const pts3 = stations.filter((z) => z > -14.5).map((z) => V(side * (halfW(z, 2.86) + 0.04), 2.86, z));
      b.add(tubeGeo(pts3, 0.13, 0.17), blackM); // strake over the band: topsides read black, band is a stripe
    }
    // stern transom with name board + cabin windows (painted), slight rake
    const sw = halfW(15.5, 3.6);
    b.add(quad(V(-sw, -1.2, 15.62), V(sw, -1.2, 15.62), V(sw * 0.96, BY, 15.34), V(-sw * 0.96, BY, 15.34)), sternM);
    // stem + figurehead scroll
    b.add(tubeGeo([V(0, -2.2, -13.4), V(0, 0.4, -15.1), V(0, 2.6, -15.55), V(0, BY + 0.35, -15.3)], 0.34, 0.3), blackM);
    b.add(new THREE.TorusGeometry(0.42, 0.13, 7, 16, Math.PI * 1.5), whiteM,
      new THREE.Matrix4().compose(V(0, BY - 0.55, -15.72), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0.6)), V(1, 1, 1)));
    b.add(new THREE.ConeGeometry(0.2, 0.9, 8), gold,
      new THREE.Matrix4().compose(V(0, BY - 1.25, -15.6), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.5), V(1, 1, 1)));
  }

  // ---- deckhouse / cabin trunk (z 3.9..8.9, top DY+2=5.2), door on aft face z=8.9 ----
  {
    const hw = 2.55, z0 = 3.9, z1 = 8.9, top = DY + 2.0;
    const houseM = lam("deckhouse", () => ({ map: deckhouseTex() }));
    b.add(boxGeo(V(-hw, DY, z0), V(hw, top - 0.16, z1), 0), houseM);
    b.add(boxGeo(V(-hw - 0.18, top - 0.16, z0 - 0.18), V(hw + 0.18, top, z1 + 0.18), 2), woodDark); // roof
    ubox(b, blackM, -hw - 0.2, hw + 0.2, DY + 0.02, DY + 0.22, z0 - 0.06, z1 + 0.06);                  // base strake
    // skylight on the roof + companionway hatch forward
    ubox(b, woodDark, -0.85, 0.85, top, top + 0.34, 5.1, 7.3);
    const glassM = lam("skylightGlass", () => ({ color: "#5e7078", emissive: "#2c383e", emissiveIntensity: 0.25 }));
    ubox(b, glassM, -0.72, 0.72, top + 0.3, top + 0.4, 5.3, 7.1);
    for (const zz of [5.75, 6.2, 6.65]) ubox(b, woodDark, -0.78, 0.78, top + 0.38, top + 0.46, zz - 0.05, zz + 0.05);
    ubox(b, wood, -0.7, 0.7, top, top + 0.5, 4.15, 4.95); // companionway
    for (const xx of [-0.46, 0, 0.46]) ubox(b, woodDark, xx - 0.05, xx + 0.05, top, top + 0.52, 4.12, 4.18);
    ubox(b, woodDark, -0.74, 0.74, top + 0.5, top + 0.58, 4.1, 5.0); // companionway lid
    // side windows: glass + frame + muntins, stiles and a waist rail breaking every wall
    const winGlass = lam("houseGlass", () => ({ color: "#5e7078", emissive: "#2c383e", emissiveIntensity: 0.35 }));
    for (const side of [-1, 1]) {
      ubox(b, woodDark, side * hw - 0.04, side * hw + 0.04, DY + 0.88, DY + 0.98, z0 + 0.05, z1 - 0.05); // waist rail
      for (const zz of [4.15, 5.65, 7.15, 8.65])
        ubox(b, woodDark, side * hw - 0.035, side * hw + 0.035, DY + 0.2, top - 0.18, zz - 0.07, zz + 0.07); // stiles
      for (const zz of [4.9, 6.4, 7.9]) {
        ubox(b, winGlass, side * hw - 0.05, side * hw + 0.05, DY + 1.08, DY + 1.6, zz - 0.3, zz + 0.3);
        ubox(b, woodDark, side * hw - 0.07, side * hw + 0.07, DY + 1.6, DY + 1.7, zz - 0.4, zz + 0.4);
        ubox(b, woodDark, side * hw - 0.07, side * hw + 0.07, DY + 0.98, DY + 1.08, zz - 0.4, zz + 0.4);
        ubox(b, woodDark, side * hw - 0.06, side * hw + 0.06, DY + 1.08, DY + 1.6, zz - 0.035, zz + 0.035); // muntin
      }
    }
    // fore face (z0, the wall the evidence glide stares at): two windows, louvered vent, stiles, rail
    ubox(b, woodDark, -hw + 0.05, hw - 0.05, DY + 0.88, DY + 0.98, z0 - 0.04, z0 + 0.04);
    for (const xx of [-2.35, -0.8, 0.8, 2.35])
      ubox(b, woodDark, xx - 0.07, xx + 0.07, DY + 0.2, top - 0.18, z0 - 0.035, z0 + 0.035);
    for (const xx of [-1.55, 1.55]) {
      ubox(b, winGlass, xx - 0.34, xx + 0.34, DY + 1.08, DY + 1.6, z0 - 0.05, z0 + 0.05);
      ubox(b, woodDark, xx - 0.44, xx + 0.44, DY + 1.6, DY + 1.7, z0 - 0.07, z0 + 0.07);
      ubox(b, woodDark, xx - 0.44, xx + 0.44, DY + 0.98, DY + 1.08, z0 - 0.07, z0 + 0.07);
      ubox(b, woodDark, xx - 0.035, xx + 0.035, DY + 1.08, DY + 1.6, z0 - 0.06, z0 + 0.06);
      ubox(b, woodDark, xx - 0.34, xx + 0.34, DY + 1.3, DY + 1.37, z0 - 0.06, z0 + 0.06);
    }
    ubox(b, woodDark, -0.42, 0.42, DY + 1.02, DY + 1.66, z0 - 0.05, z0 + 0.03); // louvered vent panel
    for (let i = 0; i < 4; i++) ubox(b, dark, -0.34, 0.34, DY + 1.1 + i * 0.14, DY + 1.16 + i * 0.14, z0 - 0.07, z0 - 0.04);
    ubox(b, gold, -0.3, 0.3, DY + 0.55, DY + 0.72, z0 - 0.05, z0 - 0.01); // brass name plate
    // coat + hat left on pegs by the fore face: belongings, and the wall is broken
    const coatM = lam("coatRust", () => ({ color: "#6e4636", side: THREE.DoubleSide }));
    b.add(quad(V(2.02, DY + 1.52, z0 - 0.1), V(2.44, DY + 1.52, z0 - 0.1), V(2.5, DY + 0.62, z0 - 0.16), V(1.96, DY + 0.62, z0 - 0.16)), coatM);
    b.add(new THREE.CylinderGeometry(0.21, 0.23, 0.04, 12), dark, new THREE.Matrix4().makeTranslation(-2.18, DY + 1.56, z0 - 0.14));
    b.add(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 10), dark, new THREE.Matrix4().makeTranslation(-2.18, DY + 1.65, z0 - 0.14));
    // aft face: door opening (dark) — the door itself is a separate hinged group
    ubox(b, dark, -0.46, 0.46, DY, DY + 1.78, z1 - 0.04, z1 + 0.05);
    ubox(b, woodDark, -0.58, 0.58, DY + 1.78, DY + 1.92, z1 - 0.02, z1 + 0.1);
    for (const side of [-1, 1]) {
      ubox(b, woodDark, side * 0.46 - 0.06, side * 0.46 + 0.06, DY, DY + 1.86, z1 - 0.02, z1 + 0.1);
      ubox(b, dark, side * 1.55 - 0.3, side * 1.55 + 0.3, DY + 1.05, DY + 1.6, z1 - 0.03, z1 + 0.06); // aft windows
    }
    // stove pipe + ventilator cowls on the roof
    b.add(new THREE.CylinderGeometry(0.11, 0.13, 0.85, 8), iron, new THREE.Matrix4().makeTranslation(1.7, top + 0.42, 8.2));
    for (const side of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.12, 0.14, 0.62, 8), woodDark, new THREE.Matrix4().makeTranslation(side * 1.9, top + 0.26, 4.6));
      b.add(new THREE.SphereGeometry(0.19, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), lam("ventRed", () => ({ color: "#5c4a3e" })),
        new THREE.Matrix4().compose(V(side * 1.9, top + 0.58, 4.6), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.9), V(1, 1, 1)));
    }
  }
  // cabin door, hinged at x=-0.46 on the aft face; world swings it (open in found scenes)
  const door = new THREE.Group();
  door.position.set(-0.46, DY, 8.95);
  {
    const db = new Batch();
    ubox(db, woodMat("#6e4a2c"), 0, 0.92, 0, 1.78, -0.045, 0.045);
    ubox(db, woodDark, 0.1, 0.82, 1.06, 1.62, 0.045, 0.075);
    ubox(db, woodDark, 0.1, 0.82, 0.18, 0.86, 0.045, 0.075);
    db.add(new THREE.SphereGeometry(0.055, 8, 7), bronzeMat(), new THREE.Matrix4().makeTranslation(0.8, 0.95, 0.1));
    db.build(door, true);
  }
  group.add(door);

  // ---- forecastle fittings: windlass, bitts, catheads + anchors, hatch coamings ----
  {
    b.add(new THREE.CylinderGeometry(0.34, 0.34, 2.6, 10).rotateZ(Math.PI / 2), woodDark,
      new THREE.Matrix4().makeTranslation(0, DY + 0.55, -12.6)); // windlass barrel
    for (const side of [-1, 1]) {
      ubox(b, woodDark, side * 1.35 - 0.16, side * 1.35 + 0.16, DY, DY + 0.95, -12.95, -12.25);
      b.add(new THREE.TorusGeometry(0.42, 0.09, 6, 14), iron,
        new THREE.Matrix4().compose(V(side * 1.55, DY + 0.55, -12.6), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), V(1, 1, 1)));
      // cathead beam + anchor stowed close against the bow (hull halfW here is only ~1.8-2.1)
      b.add(beamGeo(V(side * 1.35, BY - 0.25, -12.9), V(side * 2.42, BY + 0.1, -13.45), 0.24), woodDark);
      const ax = side * 2.08, az = -13.05; // flat against the bow planking (halfW here ~1.9-2.1)
      b.add(sparGeo(V(ax, BY + 0.05, az), V(ax, DY - 1.2, az), 0.09, 0.08, 7), iron);
      b.add(beamGeo(V(ax, BY - 0.35, az - 0.62), V(ax, BY - 0.35, az + 0.62), 0.11), woodDark); // stock
      b.add(beamGeo(V(ax, DY - 1.05, az - 0.8), V(ax, DY - 1.05, az + 0.8), 0.13), iron);
      for (const e of [-1, 1])
        b.add(new THREE.ConeGeometry(0.26, 0.62, 6), iron,
          new THREE.Matrix4().compose(V(ax, DY - 0.78, az + e * 0.88), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), e * 0.7), V(1, 1, 1)));
      b.add(new THREE.TorusGeometry(0.2, 0.05, 6, 12), iron, new THREE.Matrix4().makeTranslation(ax, BY + 0.24, az));
      gb.add(tubeGeo([V(side * 2.4, BY + 0.1, -13.45), V(ax, BY + 0.3, az)], 0.045, 0.045), rope); // cat fall to the ring
      gb.add(tubeGeo([V(ax, BY + 0.22, az), V(side * 2.45, BY - 0.42, -11.75)], 0.04, 0.04), rope); // chain to the hawse
      gb.add(tubeGeo([V(ax, DY - 0.5, az - 0.55), V(side * 1.95, DY - 0.62, az - 0.2)], 0.035, 0.035), rope); // griping lashing to the hull
      // hawse pipe
      b.add(new THREE.CylinderGeometry(0.17, 0.2, 0.5, 9), iron,
        new THREE.Matrix4().compose(V(side * 2.5, BY - 0.5, -11.7), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), side * 0.5), V(1, 1, 1)));
    }
    // bitts + cleats along the deck
    for (const [x, z] of [[-2.9, -10.5], [2.9, -10.5], [-3.1, 12.8], [3.1, 12.8], [-3.2, -1], [3.2, -1]] as const)
      ubox(b, woodDark, x - 0.14, x + 0.14, DY, DY + 0.85, z - 0.14, z + 0.14);
    // capstan aft of the mainmast
    b.add(new THREE.CylinderGeometry(0.42, 0.55, 1.05, 12), woodDark, new THREE.Matrix4().makeTranslation(0, DY + 0.52, 11.9));
    b.add(new THREE.CylinderGeometry(0.6, 0.6, 0.16, 12), wood, new THREE.Matrix4().makeTranslation(0, DY + 1.1, 11.9));
  }
  // hatches: fore hatch (cover hinged, OPEN when found), main hatch secured with boat cradle across it
  const foreHatchCover = new THREE.Group();
  {
    const hatch = (zc: number, w: number, l: number) => {
      ubox(b, woodDark, -w / 2 - 0.14, w / 2 + 0.14, DY, DY + 0.62, zc - l / 2 - 0.14, zc - l / 2);
      ubox(b, woodDark, -w / 2 - 0.14, w / 2 + 0.14, DY, DY + 0.62, zc + l / 2, zc + l / 2 + 0.14);
      for (const side of [-1, 1]) ubox(b, woodDark, side * w / 2 - 0.07, side * w / 2 + 0.07, DY, DY + 0.62, zc - l / 2, zc + l / 2);
    };
    hatch(-5.2, 3.0, 3.4); hatch(0.6, 3.4, 4.2);
    // dark hold + barrel tops glimpsed in the fore hatch
    ubox(b, dark, -1.45, 1.45, DY - 1.6, DY + 0.1, -6.85, -3.55);
    // main hatch cover boards, secured (tarpaulin battens)
    ubox(b, woodMat("#7d6242"), -1.72, 1.72, DY + 0.6, DY + 0.78, -1.55, 2.75);
    for (let i = 0; i < 5; i++) ubox(b, woodDark, -1.78, 1.78, DY + 0.78, DY + 0.88, -1.3 + i * 0.95, -1.12 + i * 0.95);
    foreHatchCover.position.set(0, DY + 0.62, -6.9);
    const fb = new Batch();
    ubox(fb, woodMat("#6e5638"), -1.56, 1.56, 0, 0.16, 0, 3.4);
    for (let i = 0; i < 4; i++) {
      ubox(fb, woodDark, -1.62, 1.62, 0.16, 0.25, 0.35 + i * 0.85, 0.52 + i * 0.85);
      ubox(fb, woodDark, -1.62, 1.62, -0.09, 0, 0.35 + i * 0.85, 0.52 + i * 0.85); // underside battens (face camera when open)
    }
    fb.build(foreHatchCover, true);
    group.add(foreHatchCover);
  }
  // EMPTY boat cradle across the main hatch (accurate evidence detail): dark-wood skids and bilge
  // chocks, a thin outline rail tracing where the yawl's gunwale sat, and cut lashings hanging slack.
  // The yawl sits here only in the departure shot (state.boat); afterwards the outline is bare.
  const boat = buildBoat("row");
  const cutLashings = new THREE.Group(); // visible only once the boat is gone
  {
    const cradleWood = woodMat("#45301e"), cradleDark = woodMat("#33241a");
    const padM = lam("cradlePad", () => ({ color: "#4c3a2c" })); // dark leather pads, never white blocks
    const hempM = lam("hempRope", () => ({ color: "#a68d64" }));
    for (const zz of [-0.32, 1.52]) // longitudinal skid rails under the boat's sides
      ubox(b, cradleWood, -2.95, 2.95, DY + 0.88, DY + 1.1, zz - 0.13, zz + 0.13);
    for (const xx of [-2.3, -0.8, 0.8, 2.3]) // cross bearers + segmented keel blocks
      ubox(b, cradleDark, xx - 0.16, xx + 0.16, DY + 0.86, DY + 1.04, -0.5, 1.7);
    for (const xx of [-1.7, -0.55, 0.6, 1.75])
      ubox(b, cradleWood, xx - 0.34, xx + 0.34, DY + 1.04, DY + 1.3, 0.38, 0.82);
    for (const xx of [-2.05, 0, 2.05]) for (const side of [-1, 1]) { // bilge chocks angled in the z-y plane
      const zBase = 0.6 + side * 1.02, zTop = 0.6 + side * 0.72;
      b.add(beamGeo(V(xx, DY + 0.98, zBase), V(xx, DY + 1.62, zTop), 0.2), cradleWood);
      b.add(beamGeo(V(xx, DY + 1.58, zTop + side * 0.05), V(xx, DY + 1.74, zTop - side * 0.12), 0.24), padM);
      ubox(b, cradleDark, xx - 0.14, xx + 0.14, DY + 0.88, DY + 1.06, zBase - 0.16, zBase + 0.16); // chock foot
    }
    // empty-boat outline: closed gunwale-shaped rail (pointed bow -x, square stern +x), sheer rising at ends
    const planHalf = (u: number) => 0.98 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.abs(u), u < 0 ? 2.6 : 3.4))) + (u > 0.86 ? 0.34 * (u - 0.86) / 0.14 : 0);
    const outline: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) { const u = -1 + (i / 14) * 2;
      outline.push(V(u * 3.05, DY + 1.94 + 0.22 * Math.pow(Math.abs(u), 3), 0.6 - planHalf(u))); }
    for (let i = 14; i >= 0; i--) { const u = -1 + (i / 14) * 2;
      outline.push(V(u * 3.05, DY + 1.94 + 0.22 * Math.pow(Math.abs(u), 3), 0.6 + planHalf(u))); }
    outline.push(outline[0].clone());
    b.add(tubeGeo(outline, 0.085, 0.085), cradleWood);
    for (const [xx, zz] of [[-2.85, 0.6], [-1.5, -0.28], [-1.5, 1.48], [1.5, -0.28], [1.5, 1.48], [2.9, 0.6]] as const)
      b.add(beamGeo(V(xx, DY + 1.06, zz), V(xx, DY + 1.96 + (Math.abs(xx) > 2.5 ? 0.18 : 0), zz + (zz === 0.6 ? 0 : (zz < 0.6 ? -0.06 : 0.06))), 0.09), cradleDark); // outline stanchions
    // cut lashings: straps that held the boat now sag slack across the empty outline, ends frayed
    const lb = new Batch();
    for (const xx of [-1.65, 1.65]) {
      lb.add(tubeGeo([V(xx, DY + 2.0, -0.34), V(xx + 0.12, DY + 1.34, 0.6), V(xx, DY + 2.0, 1.54)], 0.055, 0.055), hempM);
      for (const side of [-1, 1]) {
        const z0 = 0.6 + side * 0.94;
        lb.add(tubeGeo([V(xx, DY + 1.98, z0), V(xx + side * 0.16, DY + 1.42, z0 + side * 0.3), V(xx + 0.05, DY + 1.02, z0 + side * 0.22)], 0.05, 0.05), hempM);
        lb.add(tubeGeo([V(xx + 0.05, DY + 1.04, z0 + side * 0.22), V(xx - 0.1, DY + 0.82, z0 + side * 0.34)], 0.028, 0.028), hempM); // frayed split end
        lb.add(tubeGeo([V(xx + 0.05, DY + 1.04, z0 + side * 0.22), V(xx + 0.2, DY + 0.86, z0 + side * 0.3)], 0.028, 0.028), hempM);
      }
    }
    lb.build(cutLashings, true);
    group.add(cutLashings);
    boat.position.set(0, DY + 1.28, 0.6);
    boat.rotation.y = Math.PI / 2; // athwartships across the hatch, as lashed historically
    group.add(boat);
  }
  // deck cargo barrels (instanced) along both rails + a few aft; personal stores near the cabin
  if (!simple) {
    const list: [number, number, number, number?, number?][] = [];
    const r = rng(1872);
    for (const side of [-1, 1]) for (let i = 0; i < 7; i++)
      list.push([side * (2.95 + (r() - 0.5) * 0.2), DY, -3.6 + i * 1.12 + (r() - 0.5) * 0.2, 0.96 + r() * 0.1, r() * 3]);
    list.push([-2.7, DY, 12.6, 1, 0.4], [-2.75, DY, 13.7, 0.95, 1.2], [2.8, DY, 13.2, 1, 2.1], [2.6, DY, -10.8, 0.95, 0.8]);
    list.push([-1.0, DY - 0.75, -5.6, 1, 0.2], [0.15, DY - 0.75, -4.7, 1, 1.4], [1.05, DY - 0.75, -5.9, 0.95, 2.6]); // in the open fore hatch
    // second tier on the camera (-x) rail so cargo reads OVER the bulwark in the evidence glide
    list.push([-2.95, DY + 0.92, -2.9, 0.98, 0.7], [-2.9, DY + 0.92, -0.6, 1, 1.9], [-2.95, DY + 0.92, 1.7, 0.96, 2.8], [-2.7, DY + 0.92, 12.6, 0.95, 1.1]);
    group.add(makeBarrels(list));
    // crates + coiled rope + water cask by the foremast
    addCrate(b, -2.5, DY, -9.8, 0.95, 0.3); addCrate(b, -2.45, DY + 0.95, -9.75, 0.78, -0.2);
    addCrate(b, 2.55, DY, 9.9, 0.85, 0.5);
    b.add(new THREE.TorusGeometry(0.52, 0.15, 7, 18).rotateX(Math.PI / 2), lam("ropeCoil", () => ({ color: "#a8875a" })),
      new THREE.Matrix4().makeTranslation(2.4, DY + 0.13, -6.9));
    b.add(new THREE.TorusGeometry(0.42, 0.13, 7, 16).rotateX(Math.PI / 2), lam("ropeCoil", () => ({ color: "#a8875a" })),
      new THREE.Matrix4().makeTranslation(-2.5, DY + 0.11, 3.1));
    // ---- evidence dressing along the -x deck edge (shot 7 glide, bow -> stern): food stores,
    // personal belongings left behind. Tall enough to read over the bulwark; all merged into b.
    const sackM = lam("sackCanvas", () => ({ color: "#a38a62" })); // grubby canvas, not white pillows
    const loafM = woodMat("#b0824f"), cheeseM = lam("cheese", () => ({ color: "#e0bc72" }));
    // open provision crate by the foremast: loaves + cheese wheel on top of the stacked crates
    for (const [lx, lz] of [[-2.68, -9.95], [-2.3, -9.6], [-2.52, -9.78]] as const)
      b.add(new THREE.SphereGeometry(0.17, 10, 8), loafM,
        new THREE.Matrix4().compose(V(lx, DY + 1.82, lz), new THREE.Quaternion(), V(1.25, 0.72, 0.9)));
    b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.17, 14), cheeseM, new THREE.Matrix4().makeTranslation(-2.42, DY + 1.8, -10.18));
    // flour/grain sacks slumped against the barrel row amidships
    for (const [sx, sz, ss] of [[-2.3, -2.25, 1.18], [-2.45, -1.3, 1.0], [-2.35, -3.25, 1.05]] as const) {
      b.add(new THREE.SphereGeometry(0.42, 11, 9), sackM,
        new THREE.Matrix4().compose(V(sx, DY + 0.34 * ss, sz), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.18), V(ss, ss * 0.82, ss * 0.9)));
      b.add(new THREE.CylinderGeometry(0.13, 0.2, 0.22, 8), sackM, new THREE.Matrix4().makeTranslation(sx - 0.06, DY + 0.72 * ss, sz));
    }
    // salt-meat / water cask open on the main hatch edge: dark brine disc + pale contents
    b.add(new THREE.CylinderGeometry(0.34, 0.34, 0.05, 14), dark, new THREE.Matrix4().makeTranslation(-1.95, DY + 0.95, 2.35));
    b.add(new THREE.SphereGeometry(0.2, 10, 8), lam("yarn", () => ({ color: "#7d5a52" })),
      new THREE.Matrix4().compose(V(-1.95, DY + 1.0, 2.35), new THREE.Quaternion(), V(1.2, 0.55, 1)));
    // belongings by the cabin door: sea chest, folded shawl/blanket, sewing basket, child's toy boat
    ubox(b, woodMat("#6e4a2c"), -2.85, -1.95, DY, DY + 0.52, 7.35, 8.35);
    ubox(b, woodDark, -2.89, -1.91, DY + 0.52, DY + 0.62, 7.31, 8.39);
    ubox(b, lam("blanket", () => ({ color: "#5a6a7e" })), -2.75, -2.05, DY + 0.62, DY + 0.78, 7.5, 8.15);
    ubox(b, lam("yarn", () => ({ color: "#7d5a52" })), -2.68, -2.12, DY + 0.78, DY + 0.9, 7.62, 8.02);
    b.add(new THREE.CylinderGeometry(0.26, 0.19, 0.28, 12, 1, true), lam("basket", () => ({ color: "#b08a58", side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(-2.45, DY + 0.14, 6.75));
    b.add(new THREE.SphereGeometry(0.12, 10, 8), lam("yarn2", () => ({ color: "#5a7a8c" })), new THREE.Matrix4().makeTranslation(-2.5, DY + 0.3, 6.7));
    b.add(new THREE.SphereGeometry(0.1, 10, 8), lam("yarn", () => ({ color: "#7d5a52" })), new THREE.Matrix4().makeTranslation(-2.32, DY + 0.28, 6.86));
    // shawl draped over the cap rail aft: thin top + two hanging flaps, slate-blue wool (was a pink slab)
    const shawlM = lam("shawl", () => ({ color: "#5f6e7a" }));
    ubox(b, shawlM, -3.66, -3.2, BY + 0.04, BY + 0.16, 9.4, 10.0);
    ubox(b, shawlM, -3.66, -3.57, BY - 0.82, BY + 0.06, 9.44, 9.96);
    ubox(b, shawlM, -3.29, -3.2, BY - 0.58, BY + 0.06, 9.44, 9.96);
    // boots and a hat left by the wheel
    for (const bx of [-1.35, -1.05]) {
      ubox(b, dark, bx - 0.09, bx + 0.09, DY, DY + 0.34, 11.15, 11.42);
      ubox(b, dark, bx - 0.09, bx + 0.09, DY, DY + 0.1, 10.88, 11.42);
    }
    b.add(new THREE.CylinderGeometry(0.3, 0.32, 0.05, 14), dark, new THREE.Matrix4().makeTranslation(-1.72, DY + 0.03, 11.05));
    b.add(new THREE.CylinderGeometry(0.17, 0.19, 0.2, 12), dark, new THREE.Matrix4().makeTranslation(-1.72, DY + 0.14, 11.05));
    // provision crate in the cradle->deckhouse gap (f850 hero zone): loaves, cheese, bottles, tin mug
    addCrate(b, 0.85, DY, 3.34, 0.88, 0.18);
    for (const [lx, lz] of [[0.65, 3.2], [0.99, 3.48], [0.81, 3.36]] as const)
      b.add(new THREE.SphereGeometry(0.19, 10, 8), loafM,
        new THREE.Matrix4().compose(V(lx, DY + 0.96, lz), new THREE.Quaternion(), V(1.3, 0.72, 0.92)));
    b.add(new THREE.CylinderGeometry(0.27, 0.27, 0.16, 14), cheeseM, new THREE.Matrix4().makeTranslation(1.15, DY + 0.94, 3.14));
    const bottleM = lam("bottleGlass", () => ({ color: "#33473c", emissive: "#16211b", emissiveIntensity: 0.4 }));
    for (const [bx, bz] of [[0.53, 3.56], [0.69, 3.64]] as const) {
      b.add(new THREE.CylinderGeometry(0.085, 0.095, 0.34, 9), bottleM, new THREE.Matrix4().makeTranslation(bx, DY + 1.02, bz));
      b.add(new THREE.CylinderGeometry(0.032, 0.06, 0.16, 8), bottleM, new THREE.Matrix4().makeTranslation(bx, DY + 1.26, bz));
    }
    b.add(new THREE.CylinderGeometry(0.09, 0.075, 0.13, 10, 1, true), lam("tinMug", () => ({ color: "#9aa0a2", side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(1.23, DY + 0.93, 3.52));
    // folded blankets + child's shoe on the hatch aft corner, beside the empty outline
    ubox(b, lam("blanket", () => ({ color: "#5a6a7e" })), -1.68, -0.98, DY + 0.88, DY + 1.04, 2.18, 2.68);
    ubox(b, lam("yarn", () => ({ color: "#7d5a52" })), -1.6, -1.06, DY + 1.04, DY + 1.17, 2.26, 2.6);
    ubox(b, dark, -1.18, -1.02, DY + 0.88, DY + 1.0, 2.3, 2.52);
    ubox(b, dark, -1.18, -1.02, DY + 0.88, DY + 0.95, 2.16, 2.52);
    // grain sack slumped against the deckhouse fore face, tied neck + spilled grain
    b.add(new THREE.SphereGeometry(0.46, 11, 9), sackM,
      new THREE.Matrix4().compose(V(2.35, DY + 0.36, 3.42), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.16), V(1, 0.84, 0.92)));
    b.add(new THREE.TorusGeometry(0.15, 0.035, 6, 12).rotateX(Math.PI / 2), lam("hempRope", () => ({ color: "#a68d64" })), new THREE.Matrix4().makeTranslation(2.28, DY + 0.78, 3.42));
    b.add(new THREE.CylinderGeometry(0.3, 0.42, 0.07, 12), lam("grainSpill", () => ({ color: "#c8a86a" })),
      new THREE.Matrix4().makeTranslation(1.85, DY + 0.04, 3.2));
    // open book / letter left on the main hatch cover, pages pale against the tarpaulin
    ubox(b, lam("paperCream", () => ({ color: "#efe4c8" })), -1.25, -0.82, DY + 0.9, DY + 0.95, -0.15, 0.42);
    ubox(b, lam("paperCream", () => ({ color: "#efe4c8" })), -0.8, -0.38, DY + 0.92, DY + 0.97, -0.12, 0.45);
  }

  // ---- pumps by the mainmast (one dismantled when found), wheel, binnacle, log slate ----
  const pumpParts = new THREE.Group();       // dismantled pump pieces lying on deck (found only)
  const pumpTop = new THREE.Group();         // intact pump top (hidden when found)
  const binnacleOk = new THREE.Group(), binnacleSmashed = new THREE.Group();
  const wheel = new THREE.Group();
  if (!simple) {
    for (const side of [-1, 1]) {
      b.add(new THREE.CylinderGeometry(0.17, 0.2, 1.15, 10), iron, new THREE.Matrix4().makeTranslation(side * 0.85, DY + 0.57, 4.15));
      b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10), woodDark, new THREE.Matrix4().makeTranslation(side * 0.85, DY + 0.07, 4.15));
    }
    // intact tops: cross handles
    for (const side of [-1, 1]) {
      const pb = new Batch();
      pb.add(new THREE.CylinderGeometry(0.09, 0.11, 0.5, 8), iron, new THREE.Matrix4().makeTranslation(side * 0.85, DY + 1.38, 4.15));
      pb.add(beamGeo(V(side * 0.85 - 0.75, DY + 1.62, 4.15), V(side * 0.85 + 0.75, DY + 1.62, 4.15), 0.07), wood);
      pb.build(pumpTop, true);
    }
    group.add(pumpTop);
    // dismantled: +x pump's handle + rod + bucket lying beside it, spanner
    const db2 = new Batch();
    db2.add(beamGeo(V(1.35, DY + 0.09, 3.5), V(2.5, DY + 0.09, 4.35), 0.07), wood);
    db2.add(sparGeo(V(1.5, DY + 0.06, 4.7), V(2.45, DY + 0.06, 4.15), 0.035, 0.03, 6), iron);
    db2.add(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 10), woodMat("#9a7248"),
      new THREE.Matrix4().compose(V(2.35, DY + 0.2, 3.45), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.25), V(1, 1, 1)));
    db2.add(beamGeo(V(1.7, DY + 0.05, 4.95), V(2.05, DY + 0.05, 5.2), 0.05), iron);
    db2.build(pumpParts, true);
    group.add(pumpParts);
    // wheel at z=10.2 (helmsman stands +x of it, clear), pedestal + drum
    ubox(b, woodDark, -0.55, 0.55, DY, DY + 0.95, 10.45, 10.95);
    ubox(b, woodMat("#6e4a2c"), -0.44, 0.44, DY + 0.14, DY + 0.82, 10.42, 10.46); // pedestal panel
    b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.46, 12).rotateX(Math.PI / 2), woodMat("#7a5636"), new THREE.Matrix4().makeTranslation(0, DY + 1.28, 10.62));
    for (const zz of [10.46, 10.62, 10.78])
      b.add(new THREE.TorusGeometry(0.255, 0.028, 6, 16), iron, new THREE.Matrix4().makeTranslation(0, DY + 1.28, zz)); // drum bands
    wheel.position.set(0, DY + 1.28, 10.28);
    const wb = new Batch();
    wb.add(new THREE.TorusGeometry(0.78, 0.055, 8, 28), woodMat("#8a5f36"));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      wb.add(sparGeo(V(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0), V(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0), 0.04, 0.032, 6), woodMat("#8a5f36"));
      wb.add(new THREE.SphereGeometry(0.055, 8, 7), woodDark, new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.99, Math.sin(a) * 0.99, 0));
    }
    wb.add(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10).rotateX(Math.PI / 2), bronzeMat());
    wb.build(wheel, true);
    group.add(wheel);
    // binnacle z=9.3: intact brass dome + compass card; smashed variant for found scenes
    const bb = new Batch();
    bb.add(new THREE.CylinderGeometry(0.2, 0.27, 1.02, 10), woodDark, new THREE.Matrix4().makeTranslation(0, DY + 0.51, 9.3));
    bb.add(new THREE.SphereGeometry(0.27, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.55), bronzeMat(), new THREE.Matrix4().makeTranslation(0, DY + 1.06, 9.3));
    bb.add(new THREE.CircleGeometry(0.21, 18).rotateX(-Math.PI / 2.6), lam("compassFace", () => ({ map: compassTex() })),
      new THREE.Matrix4().makeTranslation(0, DY + 1.12, 9.42));
    bb.build(binnacleOk, true);
    const sb = new Batch();
    sb.add(new THREE.CylinderGeometry(0.2, 0.27, 1.02, 10), woodDark,
      new THREE.Matrix4().compose(V(0.06, DY + 0.5, 9.34), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.13), V(1, 1, 1)));
    sb.add(new THREE.SphereGeometry(0.27, 12, 7, 0, Math.PI * 1.25, 0, Math.PI * 0.5), bronzeMat(),
      new THREE.Matrix4().compose(V(0.52, DY + 0.1, 9.75), new THREE.Quaternion().setFromEuler(new THREE.Euler(2.4, 0.4, 0.8)), V(1, 1, 1)));
    sb.add(new THREE.CircleGeometry(0.21, 18), lam("compassFace", () => ({ map: compassTex() })),
      new THREE.Matrix4().compose(V(0.14, DY + 1.04, 9.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.1, 0.3, 0.5)), V(1, 1, 1)));
    for (let i = 0; i < 5; i++) // glass shards
      sb.add(new THREE.ConeGeometry(0.05, 0.16, 4), lam("glassShard", () => ({ color: "#b9d2d8" })),
        new THREE.Matrix4().compose(V(-0.3 + i * 0.17, DY + 0.05, 9.85 + (i % 2) * 0.22),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(1.4, i, 0.4)), V(1, 1, 1)));
    sb.build(binnacleSmashed, true);
    group.add(binnacleOk, binnacleSmashed);
    // log slate on a stand by the wheel (shot 4 close-up), chalk marks, last line trailing off
    ubox(b, woodDark, -1.95, -1.45, DY, DY + 0.95, 10.75, 11.05);
    const slate = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.76, 0.05),
      [woodDark, woodDark, woodDark, woodDark, lam("logSlate", () => ({ map: logSlateTex(), emissive: "#39434a", emissiveIntensity: 0.32 })), woodDark]);
    slate.position.set(-1.7, DY + 1.22, 10.9);
    slate.rotation.set(-0.42, 0.5, 0);
    slate.castShadow = true;
    group.add(slate);
  }

  // ---- stern: EMPTY davits (hero read), falls with hooks, lantern, ensign staff, taffrail ----
  {
    for (const side of [-1, 1]) {
      const x = side * 2.7;
      const pts = [V(x, DY + 0.2, 14.2), V(x, DY + 1.7, 14.55), V(x, DY + 2.42, 15.3), V(x, DY + 2.55, 16.35), V(x, DY + 2.42, 16.9)];
      b.add(tubeGeo(pts, 0.17, 0.2), iron);
      ubox(b, iron, x - 0.16, x + 0.16, DY, DY + 0.5, 14.05, 14.4);
      // empty falls: rope hanging from the davit head, block + hook, nothing on them
      gb.add(tubeGeo([V(x, DY + 2.42, 16.85), V(x + side * 0.05, DY + 1.5, 16.92), V(x - side * 0.03, DY + 0.85, 16.88)], 0.04, 0.04), rope);
      ubox(b, woodDark, x - 0.09, x + 0.09, DY + 0.62, DY + 0.88, 16.8, 16.96);
      b.add(new THREE.TorusGeometry(0.11, 0.035, 6, 12, Math.PI * 1.4), iron,
        new THREE.Matrix4().compose(V(x, DY + 0.52, 16.88), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 2.4)), V(1, 1, 1)));
    }
    // taffrail across the stern + stanchions
    const railPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; railPts.push(V((u - 0.5) * 5.6, BY + 0.42, 15.28 - Math.abs(u - 0.5) * 0.5)); }
    b.add(tubeGeo(railPts, 0.09, 0.09), woodDark);
    for (let i = 0; i <= 6; i++) { const u = i / 6; ubox(b, iron, (u - 0.5) * 5.6 - 0.035, (u - 0.5) * 5.6 + 0.035, BY, BY + 0.42, 15.24 - Math.abs(u - 0.5) * 0.5, 15.32 - Math.abs(u - 0.5) * 0.5); }
    // stern lantern on a staff + ensign staff raked aft (own glow mat: dark on the derelict, lit under way)
    b.add(sparGeo(V(0, BY - 0.4, 15.35), V(0, DY + 3.35, 15.85), 0.06, 0.045, 7), woodDark);
    ubox(b, sternGlow, -0.16, 0.16, DY + 2.74, DY + 3.12, 15.59, 15.91);
    for (const xx of [-0.18, 0.18]) for (const zz of [15.57, 15.93])
      ubox(b, iron, xx - 0.025, xx + 0.025, DY + 2.68, DY + 3.18, zz - 0.025, zz + 0.025); // lantern cage bars
    b.add(new THREE.ConeGeometry(0.34, 0.3, 4).rotateY(Math.PI / 4), iron, new THREE.Matrix4().makeTranslation(0, DY + 3.28, 15.75));
    ubox(b, iron, -0.2, 0.2, DY + 2.62, DY + 2.72, 15.55, 15.95);
    rb.add(sparGeo(V(0, DY + 1.2, 15.1), V(0, DY + 5.6, 17.6), 0.055, 0.035, 7), sparM);
  }

  // ---- masts, yards, gaff/boom, bowsprit ----
  const foreZ = -8, mainZ = 5;
  const yards: { y: number; half: number }[] = [
    { y: 10.6, half: 6.6 }, { y: 15.4, half: 5.9 }, { y: 19.3, half: 4.9 }, { y: 22.2, half: 3.7 },
  ];
  {
    rb.add(sparGeo(V(0, DY - 0.5, foreZ), V(0, 15.9, foreZ), 0.3, 0.2, 10), sparM);
    rb.add(sparGeo(V(0, 15.2, foreZ), V(0, 24.0, foreZ), 0.17, 0.08, 9), sparM);
    rb.add(sparGeo(V(0, DY - 0.5, mainZ), V(0, 14.6, mainZ), 0.3, 0.2, 10), sparM);
    rb.add(sparGeo(V(0, 13.9, mainZ), V(0, 22.0, mainZ), 0.16, 0.075, 9), sparM);
    for (const [mz, ty] of [[foreZ, 15.7], [mainZ, 14.4]] as const) { // tops (platforms)
      rb.add(new THREE.CylinderGeometry(1.05, 1.15, 0.14, 12), woodDark, new THREE.Matrix4().makeTranslation(0, ty, mz));
      rb.add(new THREE.TorusGeometry(1.02, 0.045, 6, 18).rotateX(Math.PI / 2), iron, new THREE.Matrix4().makeTranslation(0, ty + 0.42, mz));
    }
    for (const yd of yards)
      rb.add(sparGeo(V(-yd.half, yd.y, foreZ), V(yd.half, yd.y, foreZ), 0.09, 0.09, 8), sparM);
    rb.add(sparGeo(V(0, 4.6, -13.6), V(0, 7.0, -21), 0.2, 0.09, 9), sparM);       // bowsprit
    rb.add(sparGeo(V(0, 13.9, mainZ + 0.15), V(0, 17.3, 12.7), 0.11, 0.08, 8), sparM); // gaff
    rb.add(sparGeo(V(0, DY + 1.85, mainZ + 0.3), V(0, DY + 2.15, 14.6), 0.12, 0.09, 8), sparM); // boom
    // mast bands + truck balls
    for (const [mz, ty] of [[foreZ, 24.05], [mainZ, 22.05]] as const)
      rb.add(new THREE.SphereGeometry(0.14, 9, 7), gold, new THREE.Matrix4().makeTranslation(0, ty, mz));
  }
  // ---- rigging: stays, shrouds + ratlines, lifts, braces, sheets (merged, one draw) ----
  {
    const line = (a: THREE.Vector3, c: THREE.Vector3, w = 0.035) => gb.add(tubeGeo([a, c], w, w), rope);
    line(V(0, 23.6, foreZ), V(0, 7.0, -20.8), 0.045);            // fore topmast stay
    line(V(0, 19.6, foreZ), V(0, 6.2, -18.4), 0.04);
    line(V(0, 15.7, foreZ), V(0, 5.2, -15.9), 0.045);            // forestay
    line(V(0, 21.6, mainZ), V(0, 16.4, foreZ), 0.04);            // main topmast stay
    line(V(0, 14.4, mainZ), V(0, 9.8, foreZ), 0.045);            // mainstay
    line(V(0, 6.9, -20.9), V(0, 0.6, -15.2), 0.04);              // bobstay
    for (const side of [-1, 1]) {
      line(V(0, 6.6, -19.6), V(side * 3.3, 2.4, -13.2), 0.035);  // bowsprit shrouds
      for (const [mz, topY, topY2] of [[foreZ, 15.55, 23.2], [mainZ, 14.25, 21.2]] as const) {
        const feet: THREE.Vector3[] = [];
        for (let i = 0; i < 4; i++) { // lower shrouds to the channels
          const fz = mz - 1.7 + i * 1.13;
          const foot = V(side * (halfW(fz, BY) + 0.42), BY - 0.55, fz);
          feet.push(foot);
          line(V(side * 0.55, topY, mz), foot, 0.042);
          gb.add(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 8).rotateZ(Math.PI / 2), woodDark,
            new THREE.Matrix4().makeTranslation(foot.x, foot.y + 0.28, foot.z)); // deadeye
        }
        ubox(b, blackM, side * (halfW(mz, BY) + 0.1) - 0.45, side * (halfW(mz, BY) + 0.1) + 0.45, BY - 0.72, BY - 0.5, mz - 2.1, mz + 2.1); // channel
        for (const foot of feet) // chainplate straps hugging the topsides, breaking the white band
          b.add(beamGeo(V(side * (halfW(foot.z, BY - 0.45) + 0.07), BY - 0.45, foot.z),
            V(side * (halfW(foot.z, 1.7) + 0.07), 1.7, foot.z), 0.13), iron);
        if (!simple) for (let ry = BY + 0.5; ry < topY - 0.7; ry += 0.62) { // ratlines
          const u = (ry - (BY - 0.55)) / (topY - BY + 0.55);
          const a = feet[0].clone().lerp(V(side * 0.55, topY, mz), u);
          const c = feet[3].clone().lerp(V(side * 0.55, topY, mz), u);
          line(a, c, 0.02);
        }
        for (let i = 0; i < 3; i++) // topmast shrouds to the top
          line(V(side * 0.3, topY2, mz), V(side * 1.0, (mz === foreZ ? 15.7 : 14.4), mz - 0.8 + i * 0.8), 0.032);
        line(V(side * 0.3, topY2, mz), V(side * 3.4, BY - 0.3, mz + 6.5), 0.038); // backstay
        line(V(side * 0.55, topY, mz), V(side * 3.6, BY - 0.3, mz + 4.6), 0.038);
      }
      for (const yd of yards) { // lifts + braces
        line(V(0, Math.min(23.4, yd.y + 4.6), foreZ), V(side * (yd.half - 0.15), yd.y, foreZ), 0.028);
        line(V(side * (yd.half - 0.15), yd.y, foreZ), V(side * 3.3, BY + 0.2, 9.5), 0.026);
      }
      line(V(0, 17.3, 12.7), V(side * 3.2, BY + 0.3, 13.8), 0.03);   // gaff vangs
      line(V(0, DY + 2.15, 14.6), V(side * 3.0, BY + 0.2, 14.2), 0.03); // boom sheet
    }
    line(V(0, 21.8, mainZ), V(0, DY + 5.4, 17.4), 0.03); // ensign halyard-ish backstay centre
  }

  // ---- sails ----
  const sails: SailDef[] = [];
  const furled: { mesh: THREE.Mesh; name: SailName }[] = [];
  const tornStrips = new THREE.Group();
  {
    const sm = sailMat();
    const mkSail = (s: Omit<SailDef, "mesh">) => {
      const mesh = new THREE.Mesh(sailGrid(), sm);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      group.add(mesh);
      sails.push({ ...s, mesh });
    };
    const sq = (name: SailName, yardIdx: number, h: number, order: number) => {
      const yd = yards[yardIdx];
      mkSail({ name, kind: "square", order, phase: order * 1.7, z: foreZ, yardY: yd.y - 0.12, topW: yd.half * 2 - 0.5, botW: yd.half * 2 - 1.1, h,
        head: [V(0, 0, 0), V(0, 0, 0)], foot: [V(0, 0, 0), V(0, 0, 0)] });
      const bundle = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, yd.half * 2 - 0.7, 9).rotateZ(Math.PI / 2), sm);
      bundle.position.set(0, yd.y - 0.34, foreZ);
      bundle.castShadow = true;
      group.add(bundle);
      furled.push({ mesh: bundle, name });
    };
    sq("course", 0, 5.6, 0); sq("lowerTop", 1, 4.5, 1); sq("upperTop", 2, 3.6, 2); sq("topgallant", 3, 2.7, 3);
    // torn strips hanging from the course yard (found state: foresail gone, ribbons left)
    const tb = new Batch();
    for (let i = 0; i < 7; i++) {
      const x = -4.9 + i * 1.55 + (i % 2) * 0.3, len = [1.5, 0.7, 1.9, 0.95, 1.65, 0.6, 1.25][i], wdt = 0.34 + (i % 3) * 0.14;
      tb.add(quad(V(x, yards[0].y - 0.3, foreZ + 0.06), V(x + wdt, yards[0].y - 0.34, foreZ + 0.06),
        V(x + wdt * 0.7, yards[0].y - 0.3 - len, foreZ + 0.34), V(x + 0.05, yards[0].y - 0.3 - len * 0.82, foreZ + 0.24)), sm);
    }
    tb.build(tornStrips, true);
    group.add(tornStrips);
    // spanker (gaff main) + gaff topsail
    mkSail({ name: "spanker", kind: "gaff", order: 1, phase: 2.9, z: mainZ, yardY: 0, topW: 0, botW: 0, h: 0,
      head: [V(0, 13.75, mainZ + 0.35), V(0, 17.05, 12.55)], foot: [V(0, DY + 2.0, mainZ + 0.55), V(0, DY + 2.3, 14.4)] });
    mkSail({ name: "gaffTop", kind: "tri", order: 3, phase: 4.1, z: mainZ, yardY: 0, topW: 0, botW: 0, h: 0,
      head: [V(0, 21.5, mainZ), V(0, 17.1, 12.6)], foot: [V(0, 14.1, mainZ + 0.4), V(0, 17.1, 12.6)] });
    // jib + fore staysail
    mkSail({ name: "jib", kind: "tri", order: 0, phase: 0.8, z: foreZ, yardY: 0, topW: 0, botW: 0, h: 0,
      head: [V(0, 21.8, foreZ), V(0, 7.15, -20.6)], foot: [V(0, 9.3, -7.1), V(0, 7.15, -20.6)] });
    mkSail({ name: "staysail", kind: "tri", order: 1, phase: 1.9, z: foreZ, yardY: 0, topW: 0, botW: 0, h: 0,
      head: [V(0, 16.8, mainZ), V(0, 6.8, -6.4)], foot: [V(0, 9.4, -0.5), V(0, 6.8, -6.4)] });
  }
  // ---- flags: US ensign at the stern staff, commission pennant at the main truck ----
  const flags: FlagDef[] = [];
  {
    const ens = new THREE.Mesh(flagGrid(), lam("ensign", () => ({ map: ensignTex(), side: THREE.DoubleSide, emissive: "#453630", emissiveIntensity: 0.26 })));
    ens.position.set(0, DY + 4.98, 17.02); ens.rotation.x = 0.28; ens.castShadow = true; ens.frustumCulled = false;
    group.add(ens);
    flags.push({ mesh: ens, w: 1.85, h: 0.98, phase: 0.4, pennant: false }); // one consistent ensign size
    const pen = new THREE.Mesh(flagGrid(), lam("pennant", () => ({ map: pennantTex(), side: THREE.DoubleSide, emissive: "#3a3230", emissiveIntensity: 0.3 })));
    pen.position.set(0, 21.75, mainZ); pen.castShadow = true; pen.frustumCulled = false;
    group.add(pen);
    flags.push({ mesh: pen, w: 1.9, h: 0.27, phase: 2.2, pennant: true });
  }

  b.build(group, true);
  rb.build(group, true);
  gb.build(group, false);

  const pose = (p: ShipPose) => {
    const { sail, gust, t, found } = p;
    boat.visible = p.boat;
    cutLashings.visible = !p.boat;
    door.rotation.y = found ? -1.85 : -0.12;                    // cabin door hanging open when found
    foreHatchCover.rotation.x = found ? -1.48 : 0;              // fore hatch open, main hatch secured
    binnacleOk.visible = !found; binnacleSmashed.visible = found;
    pumpTop.visible = !found; pumpParts.visible = found;
    tornStrips.visible = found;
    sternGlow.color.setRGB(found ? 0.032 : 1.65, found ? 0.02 : 1.0, found ? 0.009 : 0.42); // derelict lantern cold
    wheel.rotation.z = found ? 0.32 * Math.sin(t * 0.9) + 0.1 * Math.sin(t * 2.3) : 0.06 * Math.sin(t * 0.7);
    for (const s of sails) {
      const profile = found ? FOUND[s.name] : 1;
      const drop = smooth(clamp01(sail * 1.45 - s.order * 0.14)) * profile;
      s.mesh.visible = drop > 0.03;
      const bundle = furled.find((f) => f.name === s.name);
      if (bundle) bundle.mesh.visible = drop < 0.55 && !(found && s.name === "course");
      if (!s.mesh.visible) continue;
      const pos = s.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const uv = s.mesh.geometry.attributes.uv as THREE.BufferAttribute;
      const belly = drop * (0.35 + 1.25 * gust + 0.4 * sail) * (found ? 0.52 : 1); // slack, not drawing, when found
      const torn = found && s.name === "upperTop" ? 0.55 : 1;   // upper topsail torn short
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i), v = uv.getY(i), down = 1 - v;
        if (s.kind === "square") {
          const width = s.topW + (s.botW - s.topW) * down;
          const x = (u - 0.5) * width * (1 - 0.06 * Math.sin(Math.PI * down)) + (found ? 0.34 * down * down : 0); // foot swung loose
          const jag = found && s.name === "upperTop" ? 0.5 * Math.abs(Math.sin(u * 21 + 1.3)) * down ** 3
            : found && s.name === "lowerTop" ? (0.72 * Math.exp(-((u - 0.72) ** 2) / 0.004) + 0.4 * Math.exp(-((u - 0.3) ** 2) / 0.002)) * down ** 3 : 0; // torn notches
          const y = s.yardY - down * s.h * drop * torn + 0.85 * Math.pow(Math.abs(2 * u - 1), 3) * down ** 3 * drop
            - (found ? 0.52 * Math.sin(Math.PI * u) * down ** 2 + 0.3 * u * down ** 2 : 0) + jag; // clews up, foot sagging slack, one side lower
          const z = s.z - belly * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, down * 0.92 + 0.08))
            + 0.09 * gust * Math.sin(t * 6 - u * 9 + s.phase) * down * drop
            + (found ? 0.3 * Math.sin(t * 5.2 + u * 11 + s.phase) * down ** 2 * (0.4 + gust) : 0)
            + (torn < 1 ? 0.22 * Math.sin(t * 7 + u * 14) * down * down : 0); // torn edge flapping
          pos.setXYZ(i, x, y, z);
        } else if (s.kind === "gaff") {
          const hx = s.head[0].clone().lerp(s.head[1], u), fx = s.foot[0].clone().lerp(s.foot[1], u);
          const pt = hx.lerp(fx, down * drop);
          pt.z += 0.42 * Math.sin(Math.PI * down) * u ** 3; // roached leech, no rigid rectangle edge
          pt.y -= (found ? 0.72 : 0.22) * Math.sin(Math.PI * u) * down * down; // foot sag / derelict droop
          pt.y += found ? 0.55 * Math.exp(-((u - 0.78) ** 2) / 0.005) * down ** 3 : 0; // torn foot notch
          pt.x -= belly * 0.85 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, down * 0.9 + 0.1))
            + 0.07 * gust * Math.sin(t * 5.4 - u * 7 + s.phase) * down
            + (found ? 0.26 * Math.sin(t * 4.6 + u * 9) * down * down : 0);
          pos.setXYZ(i, pt.x, pt.y, pt.z);
        } else { // triangular: head[0] apex, head[1] tack, foot[0] clew
          const luff = s.head[0].clone().lerp(s.head[1], down);
          const leech = s.head[0].clone().lerp(s.foot[0], down);
          const pt = luff.lerp(leech, u * drop);
          pt.y -= (found ? 0.48 : 0.16) * Math.sin(Math.PI * u) * down; // slack belly sag, not a blade
          pt.y += found && s.name === "staysail" ? 0.4 * Math.exp(-((u - 0.62) ** 2) / 0.006) * down ** 2 : 0; // torn leech
          pt.x -= belly * 0.7 * Math.sin(Math.PI * u) * Math.sin(Math.PI * down)
            + 0.06 * gust * Math.sin(t * 6.4 - u * 8 - down * 5 + s.phase) * down
            + (found ? 0.2 * Math.sin(t * 5.8 + u * 10 - down * 4) * down : 0);
          pos.setXYZ(i, pt.x, pt.y, pt.z);
        }
      }
      pos.needsUpdate = true;
      s.mesh.geometry.computeVertexNormals();
    }
    for (const flag of flags) {
      const pos = flag.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const uv = flag.mesh.geometry.attributes.uv as THREE.BufferAttribute;
      const amp = (0.05 + 0.16 * gust) * (found ? 0.55 : 1);
      for (let i = 0; i < pos.count; i++) {
        const u = uv.getX(i), v = uv.getY(i);
        const taper = flag.pennant ? 1 - u * 0.55 : 1;
        pos.setXYZ(i,
          Math.sin(t * (4.2 + 6 * gust) - u * 5.4 + flag.phase) * amp * u,
          (v - 0.5) * flag.h * taper + 0.06 * u * Math.sin(t * 3.0 - u * 4 + flag.phase)
            - (found ? (flag.pennant ? 0.4 : 0.5) * (1.05 - gust) : 0.1) * u * u,
          u * flag.w);
      }
      pos.needsUpdate = true;
      flag.mesh.geometry.computeVertexNormals();
    }
  };
  pose({ sail: 0.55, gust: 0.35, t: 0, boat: false, found: true });
  return { group, sails, flags, wheel, door, foreHatchCover, pose };
};

// ---------------- 1872 New York waterfront (shot 3; quay +x, warehouses behind, no modern skyline) ----
export const buildWaterfront = (): { group: THREE.Group; gangplank: THREE.Group } => {
  const group = new THREE.Group(), b = new Batch(), r = rng(1872);
  const cobble = lam("quayCobble", () => ({ map: rep(cobbleHD(), 6, 30) }));
  const stoneWall = lam("quayWall", () => ({ map: rep(stoneHD("quayWallHD"), 24, 1), side: THREE.DoubleSide }));
  const cope = lam("quayCope", () => ({ map: stoneHD("copeHD") }));
  // quay: edge x=7.2 (cast anchor x0=7.6 crowd), top QUAY_Y, stone face into the water, timber fenders
  b.add(boxGeo(V(7.2, QUAY_Y - 0.4, -95), V(26.5, QUAY_Y, 95), 0), cobble);
  b.add(quad(V(7.2, -2.4, 95), V(7.2, -2.4, -95), V(7.2, QUAY_Y, -95), V(7.2, QUAY_Y, 95), 40, 1), stoneWall);
  b.add(boxGeo(V(7.0, QUAY_Y - 0.05, -95), V(7.9, QUAY_Y + 0.13, 95), 2), cope);
  for (let z = -88; z <= 88; z += 11) { // bollards + fender piles
    b.add(new THREE.CylinderGeometry(0.2, 0.28, 0.8, 9).translate(0, 0.4, 0), ironMat(),
      new THREE.Matrix4().makeTranslation(8.1, QUAY_Y, z));
    b.add(new THREE.SphereGeometry(0.25, 10, 7), ironMat(), new THREE.Matrix4().makeTranslation(8.1, QUAY_Y + 0.82, z));
    b.add(sparGeo(V(6.85, -1.6, z + 3), V(7.05, 1.5, z + 3), 0.17, 0.14, 7), woodMat("#5c4630"));
  }
  // warehouses: two rows facing -x, brick, hoist doors, gabled slate roofs, chimneys, sign bands
  const walls = ["#7c5f4e", "#74604f", "#816452", "#6b5546", "#77604e"]; // grey-brown brick, not pink
  const warehouse = (cx: number, cz: number, w: number, d: number, h: number, si: number) => {
    const variant = si % 4; // quantised facade variants keep the waterfront to a handful of draw calls
    const floors = 4 + (variant % 2), bays = 5 + (variant > 1 ? 1 : 0);
    const front = lam(`wh${variant}`, () => ({ map: warehouseTex(`wh${variant}`, walls[variant % walls.length], floors, bays), side: THREE.DoubleSide }));
    const side = lam("whSide" + variant, () => ({ map: rep(brick(), 3, 4), color: "#c4bba9", side: THREE.DoubleSide })); // tint only: brick tex carries hue
    const x0 = cx - d / 2, x1 = cx + d / 2, z0 = cz - w / 2, z1 = cz + w / 2, y0 = QUAY_Y;
    b.add(quad(V(x0, y0, z1), V(x0, y0, z0), V(x0, y0 + h, z0), V(x0, y0 + h, z1)), front);       // face -x
    b.add(quad(V(x1, y0, z0), V(x1, y0, z1), V(x1, y0 + h, z1), V(x1, y0 + h, z0)), side);
    b.add(quad(V(x0, y0, z0), V(x1, y0, z0), V(x1, y0 + h, z0), V(x0, y0 + h, z0)), side);
    b.add(quad(V(x1, y0, z1), V(x0, y0, z1), V(x0, y0 + h, z1), V(x1, y0 + h, z1)), side);
    const rh = d * 0.32, rm = lam("whRoof", () => ({ map: roofHD("#4d5560", true), side: THREE.DoubleSide }));
    b.add(quad(V(x0 - 0.4, y0 + h - 0.2, z1 + 0.4), V(x0 - 0.4, y0 + h - 0.2, z0 - 0.4), V(cx, y0 + h + rh, z0 - 0.4), V(cx, y0 + h + rh, z1 + 0.4), w / 4, 2), rm);
    b.add(quad(V(x1 + 0.4, y0 + h - 0.2, z0 - 0.4), V(x1 + 0.4, y0 + h - 0.2, z1 + 0.4), V(cx, y0 + h + rh, z1 + 0.4), V(cx, y0 + h + rh, z0 - 0.4), w / 4, 2), rm);
    b.add(tri(V(x0, y0 + h, z0), V(x1, y0 + h, z0), V(cx, y0 + h + rh, z0)), side);
    b.add(tri(V(x1, y0 + h, z1), V(x0, y0 + h, z1), V(cx, y0 + h + rh, z1)), side);
    ubox(b, cope, x0 - 0.25, x0 + 0.3, y0 + h - 0.55, y0 + h - 0.2, z0 - 0.2, z1 + 0.2);          // cornice
    for (let i = 0; i < 3; i++) { // chimneys
      const czz = z0 + (i + 0.5) * (w / 3);
      b.add(boxGeo(V(cx - 0.45, y0 + h + rh * 0.4, czz - 0.45), V(cx + 0.45, y0 + h + rh + 1.3, czz + 0.45), 2),
        lam("whChim", () => ({ map: brick() })));
    }
    // hoist beam + rope + hook over the central doors
    b.add(beamGeo(V(x0 + 0.4, y0 + h - 1.1, cz), V(x0 - 2.1, y0 + h - 0.75, cz), 0.2), woodMat("#5c3f26"));
    b.add(tubeGeo([V(x0 - 1.95, y0 + h - 0.8, cz), V(x0 - 1.95, y0 + h * 0.45, cz)], 0.04, 0.04), ropeMat());
    ubox(b, woodMat("#8a5f36"), x0 - 2.15, x0 - 1.75, y0 + h * 0.45 - 0.3, y0 + h * 0.45, cz - 0.2, cz + 0.2);
  };
  let z = -78, si = 0;
  while (z < 78) {
    const w = 15 + r() * 7, h = 12.5 + r() * 4.5;
    warehouse(32, z + w / 2, w, 13, h, si++);
    z += w + 0.7;
  }
  z = -86;
  while (z < 86) { // second row, taller silhouettes behind (still brick + slate, no skyline)
    const w = 19 + r() * 9, h = 16 + r() * 6;
    warehouse(51, z + w / 2, w, 15, h, si++);
    z += w + 1.4;
  }
  // low church spire far down the waterfront (period NY, not a skyscraper)
  {
    const cx = 40, cz = -66;
    b.add(boxGeo(V(cx - 4, QUAY_Y, cz - 7), V(cx + 4, QUAY_Y + 13, cz + 7), 4), lam("churchStone", () => ({ map: stoneHD("churchHD") })));
    b.add(boxGeo(V(cx - 2.4, QUAY_Y, cz + 7), V(cx + 2.4, QUAY_Y + 21, cz + 11.8), 3), lam("churchStone", () => ({ map: stoneHD("churchHD") })));
    const spire = new THREE.ConeGeometry(3.4, 12, 4); spire.rotateY(Math.PI / 4);
    b.add(spire, lam("spireSlate", () => ({ color: "#46525e" })), new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 27, cz + 9.4));
    ubox(b, goldMat(), cx - 0.07, cx + 0.07, QUAY_Y + 32.6, QUAY_Y + 34.2, cz + 9.33, cz + 9.47);
  }
  // quay dressing: derrick crane, barrel stacks (instanced), crates, carts, lamps, mooring lines
  {
    const dx = 11.5, dz = -16;
    b.add(sparGeo(V(dx, QUAY_Y, dz), V(dx, QUAY_Y + 11, dz), 0.22, 0.15, 9), woodMat("#6e4a2c"));
    b.add(sparGeo(V(dx, QUAY_Y + 1.2, dz), V(dx - 5.2, QUAY_Y + 8.6, dz), 0.14, 0.1, 8), woodMat("#6e4a2c"));
    b.add(tubeGeo([V(dx - 5.0, QUAY_Y + 8.5, dz), V(dx - 5.0, QUAY_Y + 3.4, dz)], 0.04, 0.04), ropeMat());
    addBarrel(b, dx - 5.0, QUAY_Y + 2.45, dz, 1.05);
    b.add(tubeGeo([V(dx, QUAY_Y + 10.8, dz), V(dx - 5.1, QUAY_Y + 8.6, dz)], 0.035, 0.035), ropeMat());
    const list: [number, number, number, number?, number?][] = [];
    for (const [cx, cz] of [[13, -30], [14.5, -6], [13.5, 18], [15, 34], [12.5, -46], [14, 52], [16, -20], [16.5, 6]] as const) {
      for (let i = 0; i < 6; i++) list.push([cx + (r() - 0.5) * 2.4, QUAY_Y, cz + (r() - 0.5) * 2.6, 0.95 + r() * 0.12, r() * 3]);
      list.push([cx, QUAY_Y + 0.92, cz, 0.95, r() * 3], [cx + 0.9, QUAY_Y + 0.92, cz + 0.5, 0.9, r() * 3]);
      addCrate(b, cx - 2.2, QUAY_Y, cz + 1.4, 1.05, r()); addCrate(b, cx - 2.1, QUAY_Y + 1.05, cz + 1.45, 0.85, r());
    }
    group.add(makeBarrels(list));
    for (const zz of [-52, -26, 26, 52]) addLanternPost(b, 9.6, QUAY_Y, zz, 3.6);
    // horse cart (no horse): bed, big wheels, shafts, barrels aboard
    const cart = (x: number, zz: number, yaw: number) => {
      const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, QUAY_Y, zz), wood = woodMat("#8a5f3a");
      ubox(b, wood, -0.8, 0.8, 0.78, 0.92, -1.25, 1.25, m);
      for (const sx of [-1, 1]) {
        ubox(b, wood, sx * 0.8 - 0.05, sx * 0.8 + 0.05, 0.92, 1.42, -1.25, 1.25, m);
        b.add(new THREE.TorusGeometry(0.68, 0.06, 6, 18), woodMat("#6e4a2c"),
          m.clone().multiply(new THREE.Matrix4().compose(V(sx * 0.92, 0.68, 0.15), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), V(1, 1, 1))));
        b.add(beamGeo(V(sx * 0.55, 0.85, -1.2), V(sx * 0.6, 0.1, -2.7), 0.07), wood, m);
      }
      ubox(b, woodMat("#9a7248"), -0.45, 0.45, 0.92, 1.8, -0.95, -0.1, m); // crated cargo aboard
      ubox(b, woodMat("#b0824f"), -0.4, 0.4, 0.92, 1.62, 0.25, 1.05, m);
    };
    cart(15.5, -38, 0.35); cart(16, 44, -0.5);
    // other ships' masts + yards behind the warehouses and one moored brig down the quay
    for (const [mx, mz, mh] of [[23, -58, 28], [24, 63, 31], [22.5, -34, 25]] as const) {
      b.add(sparGeo(V(mx, QUAY_Y, mz), V(mx, QUAY_Y + mh, mz), 0.2, 0.08, 8), woodMat("#6e5236"));
      for (const yy of [0.45, 0.68, 0.86]) b.add(sparGeo(V(mx, QUAY_Y + mh * yy, mz - mh * 0.21), V(mx, QUAY_Y + mh * yy, mz + mh * 0.21), 0.07, 0.07, 6), woodMat("#6e5236"));
    }
  }
  b.build(group, false);
  // gangplank z=8 from quay edge to the ship's rail (separate: world fades/slides it as she pulls away)
  const gangplank = new THREE.Group();
  {
    const gb2 = new Batch();
    const a = V(7.5, QUAY_Y + 0.12, 8), c = V(3.75, DECK_Y + 0.32, 8);
    const dir = c.clone().sub(a), len = dir.length();
    const m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), dir.normalize()), V(1, 1, 1));
    ubox(gb2, lam("gangPlanks", () => ({ map: planksHD() })), -len / 2, len / 2, -0.06, 0.06, -0.55, 0.55, m);
    for (const side of [-1, 1]) { // rope handrails on stanchions
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 4; i++) {
        const u = i / 4, p = a.clone().lerp(c, u);
        pts.push(V(p.x, p.y + 0.92, 8 + side * 0.52));
        gb2.add(sparGeo(V(p.x, p.y, 8 + side * 0.52), V(p.x, p.y + 0.92, 8 + side * 0.52), 0.035, 0.03, 6), woodMat("#6e4a2c"));
      }
      gb2.add(tubeGeo(pts, 0.04, 0.04), ropeMat());
    }
    gb2.build(gangplank, true);
  }
  return { group, gangplank };
};
export const buildTown = (root: THREE.Object3D, _kit: Kit, _rays: Ray[] = []) => {
  const { group, gangplank } = buildWaterfront();
  root.add(group, gangplank);
};

// ---------------- cabin interior set (shot 2; centre x=CABIN_X, floor y=0, camera -x) ----------------
export const buildCabin = (): { group: THREE.Group; lamp: THREE.Object3D } => {
  const X = CABIN_X, group = new THREE.Group(), b = new Batch();
  const wallM = lam("cabinWall", () => ({ map: rep(cabinWallTex(), 2, 1), side: THREE.DoubleSide }));
  const floorM = lam("cabinFloor", () => ({ map: rep(planksHD(), 3, 3), color: "#b3a184", side: THREE.DoubleSide }));
  const wood = woodMat("#8a6a48"), woodDark = woodMat("#65503a");
  // room: x X-4.6..X+4.6 (back wall +x), z -4.6..4.6, height 3.4; -x side open for the camera
  b.add(quad(V(X - 4.6, 0, 4.6), V(X + 4.6, 0, 4.6), V(X + 4.6, 0, -4.6), V(X - 4.6, 0, -4.6), 3, 3), floorM);
  b.add(quad(V(X + 4.6, 0, 4.6), V(X + 4.6, 0, -4.6), V(X + 4.6, 3.66, -4.6), V(X + 4.6, 3.66, 4.6), 2, 1), wallM);
  b.add(quad(V(X - 4.6, 0, -4.6), V(X + 4.6, 0, -4.6), V(X + 4.6, 3.66, -4.6), V(X - 4.6, 3.66, -4.6), 2, 1), wallM);
  b.add(quad(V(X + 4.6, 0, 4.6), V(X - 4.6, 0, 4.6), V(X - 4.6, 3.66, 4.6), V(X + 4.6, 3.66, 4.6), 2, 1), wallM);
  for (let i = 0; i < 5; i++) ubox(b, woodDark, X - 4.6, X + 4.6, 3.28, 3.52, -4.4 + i * 2.2, -4.05 + i * 2.2); // ceiling beams
  ubox(b, lam("cabinCeil", () => ({ color: "#7d6a52" })), X - 4.6, X + 4.6, 3.52, 3.66, -4.6, 4.6);
  // rug under the desk
  b.add(quad(V(X - 1.9, 0.02, 1.7), V(X + 2.1, 0.02, 1.7), V(X + 2.1, 0.02, -1.7), V(X - 1.9, 0.02, -1.7)),
    lam("cabinRug", () => ({ color: "#74504e" })));
  ubox(b, lam("rugBorder", () => ({ color: "#c9a24e" })), X - 1.9, X + 2.1, 0.015, 0.03, 1.55, 1.7);
  ubox(b, lam("rugBorder", () => ({ color: "#c9a24e" })), X - 1.9, X + 2.1, 0.015, 0.03, -1.7, -1.55);
  // desk at (X,0,0), top y=0.8; Briggs' chair behind it at +x
  ubox(b, wood, X - 0.62, X + 0.62, 0.74, 0.8, -0.95, 0.95);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    ubox(b, woodDark, X + sx * 0.52 - 0.05, X + sx * 0.52 + 0.05, 0, 0.74, sz * 0.82 - 0.05, sz * 0.82 + 0.05);
  ubox(b, wood, X - 0.55, X + 0.55, 0.52, 0.72, -0.88, -0.6); // drawer bank
  ubox(b, wood, X - 0.55, X + 0.55, 0.52, 0.72, 0.6, 0.88);
  for (const zz of [-0.74, 0.74]) b.add(new THREE.SphereGeometry(0.04, 8, 7), bronzeMat(), new THREE.Matrix4().makeTranslation(X - 0.58, 0.62, zz));
  // letter page + envelope + inkwell + books on the desk
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.66), lam("letterPage", () => ({ map: letterTex() })));
  letter.rotation.set(-Math.PI / 2, 0, 0.22); letter.position.set(X - 0.08, 0.815, 0.12); letter.receiveShadow = true;
  group.add(letter);
  ubox(b, lam("paperCream", () => ({ color: "#efe4c8" })), X + 0.18, X + 0.52, 0.8, 0.83, -0.72, -0.4);
  b.add(new THREE.CylinderGeometry(0.055, 0.07, 0.09, 9), darkMat(), new THREE.Matrix4().makeTranslation(X + 0.34, 0.85, 0.42));
  const bookCols = ["#6e3436", "#33455e", "#4a5a3c"];
  bookCols.slice(0, 2).forEach((c, i) => ubox(b, lam("book" + c, () => ({ color: c })), X + 0.3, X + 0.58, 0.8 + i * 0.055, 0.855 + i * 0.055, 0.56, 0.88));
  // oil lamp on the desk (the warm key source, world flickers its glow)
  const lamp = new THREE.Group();
  lamp.position.set(X + 0.42, 0.8, -0.74); lamp.scale.setScalar(0.74); // far desk edge, shrunk: Briggs reads over it
  {
    const lb = new Batch();
    lb.add(new THREE.CylinderGeometry(0.11, 0.14, 0.07, 12), bronzeMat(), new THREE.Matrix4().makeTranslation(0, 0.035, 0));
    lb.add(new THREE.SphereGeometry(0.105, 12, 9), bronzeMat(), new THREE.Matrix4().makeTranslation(0, 0.16, 0));
    lb.add(new THREE.CylinderGeometry(0.045, 0.075, 0.3, 10, 1, true),
      lam("lampGlass", () => ({ color: "#ffe2b0", emissive: "#d89a4e", emissiveIntensity: 1.0, side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(0, 0.42, 0));
    lb.add(new THREE.SphereGeometry(0.05, 10, 8), lanternGlowMat(), new THREE.Matrix4().makeTranslation(0, 0.36, 0));
    lb.build(lamp, false);
  }
  group.add(lamp);
  // chair behind desk (+x) + a small chair for Sarah near the bunk
  const chair = (x: number, z: number, yaw: number) => {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
    ubox(b, wood, -0.24, 0.24, 0.44, 0.5, -0.24, 0.24, m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      ubox(b, woodDark, sx * 0.2 - 0.03, sx * 0.2 + 0.03, 0, 0.44, sz * 0.2 - 0.03, sz * 0.2 + 0.03, m);
    ubox(b, wood, 0.19, 0.25, 0.5, 1.02, -0.24, 0.24, m);
    ubox(b, wood, 0.2, 0.26, 0.86, 1.02, -0.2, 0.2, m);
  };
  chair(X + 1.15, 0.2, 0);
  chair(X + 1.7, 2.9, -0.7);
  // bunk along the back wall +z (Sarah/Sophia background at 202.2,0,1.9): frame, mattress, blanket, pillow
  ubox(b, woodDark, X + 3.35, X + 4.5, 0.32, 0.48, 0.9, 3.9);
  for (const zz of [0.95, 3.85]) ubox(b, woodDark, X + 3.35, X + 4.5, 0, 1.05, zz - 0.06, zz + 0.06);
  ubox(b, lam("mattress", () => ({ color: "#e2d8c2" })), X + 3.42, X + 4.44, 0.48, 0.66, 1.0, 3.8);
  ubox(b, lam("blanket", () => ({ color: "#5a6a7e" })), X + 3.4, X + 4.46, 0.6, 0.72, 1.0, 2.9);
  ubox(b, lam("blanketFold", () => ({ color: "#7a8a9c" })), X + 3.4, X + 4.46, 0.66, 0.76, 2.75, 3.05);
  ubox(b, lam("pillow", () => ({ color: "#f0e8d8" })), X + 3.55, X + 4.35, 0.66, 0.84, 3.25, 3.75);
  ubox(b, woodDark, X + 3.35, X + 4.5, 1.55, 1.68, 0.9, 3.9); // upper bunk board
  ubox(b, lam("mattress", () => ({ color: "#e2d8c2" })), X + 3.42, X + 4.44, 1.68, 1.84, 1.0, 3.8);
  // portholes in the back wall, dawn sea-light discs + brass rings
  for (const zz of [-2.6, 0, 2.6]) {
    b.add(new THREE.CircleGeometry(0.28, 20), lam("portholeSea", () => ({ map: portholeTex(), emissive: "#6a7c84", emissiveIntensity: 0.5, emissiveMap: portholeTex() })),
      new THREE.Matrix4().compose(V(X + 4.57, 2.15, zz), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.PI / 2), V(1, 1, 1)));
    b.add(new THREE.TorusGeometry(0.3, 0.045, 7, 20), bronzeMat(),
      new THREE.Matrix4().compose(V(X + 4.55, 2.15, zz), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), V(1, 1, 1)));
    ubox(b, ironMat(), X + 4.52, X + 4.56, 1.89, 2.41, zz - 0.018, zz + 0.018);
    ubox(b, ironMat(), X + 4.52, X + 4.56, 2.132, 2.168, zz - 0.26, zz + 0.26);
  }
  // chart pinned on the -z wall, shelf with books + bottles, sea chest, stove, toy boat, sewing basket
  const chart = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.42), lam("cabinChart", () => ({ map: chartTex("cabinChartTex") })));
  chart.position.set(X + 1.6, 1.95, -4.55); chart.rotation.z = 0.02;
  group.add(chart);
  ubox(b, woodDark, X - 1.6, X + 1.2, 2.02, 2.1, -4.58, -4.28);
  for (let i = 0; i < 7; i++)
    ubox(b, lam("book" + bookCols[i % 3], () => ({ color: bookCols[i % 3] })), X - 1.45 + i * 0.19, X - 1.3 + i * 0.19, 2.1, 2.52 - (i % 3) * 0.05, -4.52, -4.34);
  for (const bx of [0.35, 0.62]) b.add(new THREE.CylinderGeometry(0.07, 0.08, 0.34, 9),
    lam("bottleGlass", () => ({ color: "#3c5a4a", emissive: "#1e3428", emissiveIntensity: 0.4 })),
    new THREE.Matrix4().makeTranslation(X + bx, 2.27, -4.43));
  ubox(b, woodMat("#6e4a2c"), X + 3.5, X + 4.45, 0, 0.55, -2.2, -0.9); // sea chest
  ubox(b, woodDark, X + 3.46, X + 4.49, 0.55, 0.66, -2.24, -0.86);
  for (const zz of [-1.95, -1.15]) ubox(b, ironMat(), X + 3.44, X + 4.51, 0, 0.68, zz - 0.05, zz + 0.05);
  b.add(new THREE.CylinderGeometry(0.3, 0.34, 0.85, 12), ironMat(), new THREE.Matrix4().makeTranslation(X + 3.9, 0.43, -3.7)); // stove
  b.add(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 8), ironMat(), new THREE.Matrix4().makeTranslation(X + 3.9, 2.1, -3.7));
  ubox(b, lanternGlowMat(), X + 3.56, X + 3.66, 0.3, 0.52, -3.82, -3.58);
  { // Sophia's toy boat on the floor + sewing basket by Sarah's chair (still life, nothing running)
    const tb2 = new Batch();
    tb2.add(boatHullGeo(0.62, 0.2, 0.09, -0.06), woodMat("#a83a3c"));
    tb2.add(sparGeo(V(0, 0.05, -0.05), V(0, 0.52, -0.05), 0.014, 0.01, 6), wood);
    tb2.add(tri(V(0, 0.5, -0.05), V(0, 0.12, -0.05), V(0, 0.12, 0.3)), lam("toySail", () => ({ color: "#ece4d2", side: THREE.DoubleSide })));
    const toy = new THREE.Group();
    tb2.build(toy, true);
    toy.position.set(X + 1.9, 0.1, 1.15); toy.rotation.y = 0.7;
    group.add(toy);
  }
  b.add(new THREE.CylinderGeometry(0.24, 0.18, 0.26, 12, 1, true), lam("basket", () => ({ color: "#b08a58", side: THREE.DoubleSide })),
    new THREE.Matrix4().makeTranslation(X + 2.15, 0.13, 2.55));
  b.add(new THREE.SphereGeometry(0.11, 10, 8), lam("yarn", () => ({ color: "#7d5a52" })), new THREE.Matrix4().makeTranslation(X + 2.1, 0.28, 2.5));
  b.add(new THREE.SphereGeometry(0.09, 10, 8), lam("yarn2", () => ({ color: "#5a7a8c" })), new THREE.Matrix4().makeTranslation(X + 2.28, 0.26, 2.66));
  // melodeon (Sarah's harmonium, research-supported) against the +z wall: case, keys, pedals, music desk
  ubox(b, woodMat("#6e4a2c"), X + 2.45, X + 3.25, 0.12, 0.92, 4.02, 4.52);
  ubox(b, woodDark, X + 2.4, X + 3.3, 0.92, 1.0, 3.98, 4.56);
  ubox(b, lam("paperCream", () => ({ color: "#efe4c8" })), X + 2.52, X + 3.18, 0.8, 0.86, 3.94, 4.04);
  for (let i = 0; i < 9; i++) ubox(b, darkMat(), X + 2.56 + i * 0.07, X + 2.6 + i * 0.07, 0.84, 0.88, 3.94, 4.0);
  ubox(b, woodDark, X + 2.55, X + 3.15, 1.0, 1.42, 4.4, 4.5);
  ubox(b, lam("letterPage", () => ({ map: letterTex() })), X + 2.62, X + 3.08, 1.04, 1.38, 4.36, 4.41);
  for (const px of [2.68, 3.0]) ubox(b, bronzeMat(), X + px, X + px + 0.12, 0.02, 0.09, 3.86, 4.05);
  // lamp pool: additive glow sprite at the desk lamp so the warm light has a visible source/falloff
  const pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.position.set(X + 0.42, 1.12, -0.74); pool.scale.setScalar(1.9);
  group.add(pool);
  // hanging lamp from a beam (swings gently in world via group rotation? static here; glow only)
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), ironMat(), new THREE.Matrix4().makeTranslation(X + 0.4, 3.0, -2.2));
  ubox(b, lanternGlowMat(), X + 0.28, X + 0.52, 2.5, 2.78, -2.32, -2.08);
  b.build(group, true);
  return { group, lamp };
};

// ---------------- inquiry room set (shot 8; centre x=INQUIRY_X, floor y=0, camera -x) ----------------
export const buildInquiry = (): { group: THREE.Group } => {
  const X = INQUIRY_X, group = new THREE.Group(), b = new Batch();
  const wallM = lam("inquiryWall", () => ({ map: rep(inquiryWallTex(), 2.4, 1), side: THREE.DoubleSide }));
  const floorM = lam("inquiryFloor", () => ({ map: rep(planksHD(), 4, 4), color: "#ac9678", side: THREE.DoubleSide }));
  const wood = woodMat("#7d6248"), woodDark = woodMat("#5a4632");
  b.add(quad(V(X - 5.4, 0, 5.6), V(X + 5.4, 0, 5.6), V(X + 5.4, 0, -5.6), V(X - 5.4, 0, -5.6), 4, 4), floorM);
  b.add(quad(V(X + 5.4, 0, 5.6), V(X + 5.4, 0, -5.6), V(X + 5.4, 4.5, -5.6), V(X + 5.4, 4.5, 5.6), 2.4, 1), wallM);
  b.add(quad(V(X - 5.4, 0, -5.6), V(X + 5.4, 0, -5.6), V(X + 5.4, 4.5, -5.6), V(X - 5.4, 4.5, -5.6), 2.4, 1), wallM);
  b.add(quad(V(X + 5.4, 0, 5.6), V(X - 5.4, 0, 5.6), V(X - 5.4, 4.5, 5.6), V(X + 5.4, 4.5, 5.6), 2.4, 1), wallM);
  for (let i = 0; i < 5; i++) ubox(b, woodDark, X - 5.4, X + 5.4, 4.12, 4.34, -5.2 + i * 2.6, -4.82 + i * 2.6);
  ubox(b, lam("inquiryCeil", () => ({ color: "#77664e" })), X - 5.4, X + 5.4, 4.34, 4.5, -5.6, 5.6);
  b.add(quad(V(X - 2.6, 0.02, 3.6), V(X + 3.0, 0.02, 3.6), V(X + 3.0, 0.02, -3.6), V(X - 2.6, 0.02, -3.6)),
    lam("inquiryRug", () => ({ color: "#5d5058" })));
  // long table at (X,0,0), top y=0.82; investigators seated +x at x=X+1.4
  ubox(b, wood, X - 0.85, X + 0.85, 0.76, 0.82, -2.7, 2.7);
  ubox(b, woodDark, X - 0.95, X + 0.95, 0.7, 0.76, -2.8, 2.8);
  for (const sx of [-1, 1]) for (const zz of [-2.45, 0, 2.45])
    ubox(b, woodDark, X + sx * 0.7 - 0.07, X + sx * 0.7 + 0.07, 0, 0.7, zz - 0.07, zz + 0.07);
  const chair = (x: number, z: number, yaw: number) => {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
    ubox(b, wood, -0.26, 0.26, 0.46, 0.52, -0.26, 0.26, m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      ubox(b, woodDark, sx * 0.22 - 0.03, sx * 0.22 + 0.03, 0, 0.46, sz * 0.22 - 0.03, sz * 0.22 + 0.03, m);
    ubox(b, wood, 0.21, 0.27, 0.52, 1.14, -0.26, 0.26, m);
    ubox(b, lam("chairLeather", () => ({ color: "#5a3a34" })), -0.24, 0.24, 0.52, 0.58, -0.24, 0.24, m);
  };
  for (const zz of [-1.9, -0.65, 0.65, 1.9]) chair(X + 1.45, zz, 0);
  chair(X - 1.5, -1.2, Math.PI); chair(X - 1.5, 1.4, Math.PI + 0.3);
  // charts + papers + inkwell + candlesticks on the table
  const chart1 = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.0), lam("tableChart", () => ({ map: chartTex() })));
  chart1.rotation.set(-Math.PI / 2, 0, 0.14); chart1.position.set(X - 0.1, 0.835, -1.15); chart1.receiveShadow = true;
  group.add(chart1);
  const chart2 = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.86), lam("tableChart2", () => ({ map: chartTex("chartB") })));
  chart2.rotation.set(-Math.PI / 2, 0, -0.3); chart2.position.set(X + 0.15, 0.838, 1.85);
  group.add(chart2);
  const r = rng(99);
  for (let i = 0; i < 9; i++)
    ubox(b, lam("paperCream", () => ({ color: "#efe4c8" })), X - 0.6 + r() * 1.0, X - 0.25 + r() * 1.0, 0.82 + i * 0.004, 0.832 + i * 0.004, -2.4 + r() * 4.8, -2.05 + r() * 4.8);
  b.add(new THREE.CylinderGeometry(0.06, 0.075, 0.1, 9), darkMat(), new THREE.Matrix4().makeTranslation(X + 0.55, 0.87, -0.3));
  for (const zz of [-2.35, 2.35]) {
    b.add(new THREE.CylinderGeometry(0.09, 0.12, 0.05, 10), bronzeMat(), new THREE.Matrix4().makeTranslation(X, 0.845, zz));
    b.add(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 8), lam("candle", () => ({ color: "#f0e6ce" })), new THREE.Matrix4().makeTranslation(X, 1.04, zz));
    b.add(new THREE.SphereGeometry(0.05, 8, 7), lanternGlowMat(), new THREE.Matrix4().makeTranslation(X, 1.27, zz));
  }
  // model brigantine on the table (the ship in miniature, evidence centrepiece)
  {
    const mb = new Batch(), mTop = 0.82;
    ubox(mb, woodDark, -0.16, 0.16, mTop, mTop + 0.07, -0.85, 0.85);
    const hull = boatHullGeo(1.65, 0.42, 0.2, -0.14);
    mb.add(hull, lam("modelHull", () => ({ color: "#1a1a1c", side: THREE.DoubleSide })),
      new THREE.Matrix4().makeTranslation(0, mTop + 0.24, 0));
    for (const side of [-1, 1]) { // painted white band + gold sheer line, like the real ship
      ubox(mb, lam("paintWhite", () => ({ color: "#ded5c2" })), side * 0.2 - 0.012, side * 0.2 + 0.012, mTop + 0.33, mTop + 0.41, -0.58, 0.58);
      ubox(mb, goldMat(), side * 0.205 - 0.01, side * 0.205 + 0.01, mTop + 0.42, mTop + 0.45, -0.6, 0.6);
    }
    ubox(mb, woodMat("#a8875e"), -0.17, 0.17, mTop + 0.43, mTop + 0.47, -0.68, 0.68); // pale deck
    mb.add(tubeGeo([V(0, mTop + 1.48, -0.42), V(0, mTop + 0.6, -1.1)], 0.008, 0.008), ropeMat());
    mb.add(tubeGeo([V(0, mTop + 1.34, 0.28), V(0, mTop + 0.52, 0.92)], 0.008, 0.008), ropeMat());
    mb.add(tubeGeo([V(0, mTop + 1.34, 0.28), V(0, mTop + 1.06, -0.42)], 0.008, 0.008), ropeMat());
    mb.add(sparGeo(V(0, mTop + 0.36, -0.42), V(0, mTop + 1.5, -0.42), 0.022, 0.012, 6), wood);
    mb.add(sparGeo(V(0, mTop + 0.36, 0.28), V(0, mTop + 1.36, 0.28), 0.022, 0.012, 6), wood);
    mb.add(sparGeo(V(0, mTop + 0.44, -0.72), V(0, mTop + 0.62, -1.12), 0.016, 0.01, 6), wood);
    for (const yy of [0.78, 1.08, 1.32])
      mb.add(sparGeo(V(-0.42 + (yy - 0.78) * 0.3, mTop + yy, -0.42), V(0.42 - (yy - 0.78) * 0.3, mTop + yy, -0.42), 0.012, 0.012, 5), wood);
    mb.add(quad(V(-0.4, mTop + 0.76, -0.44), V(0.4, mTop + 0.76, -0.44), V(0.37, mTop + 1.06, -0.5), V(-0.37, mTop + 1.06, -0.5)),
      lam("modelSail", () => ({ map: sailTex(), emissive: "#6a5f4c", emissiveIntensity: 0.5, side: THREE.DoubleSide })));
    mb.add(quad(V(-0.31, mTop + 1.06, -0.44), V(0.31, mTop + 1.06, -0.44), V(0.27, mTop + 1.3, -0.49), V(-0.27, mTop + 1.3, -0.49)),
      lam("modelSail", () => ({ map: sailTex(), emissive: "#6a5f4c", emissiveIntensity: 0.5, side: THREE.DoubleSide })));
    mb.add(tri(V(0, mTop + 1.28, 0.28), V(0, mTop + 0.52, 0.36), V(0, mTop + 0.56, 0.88)),
      lam("modelSail", () => ({ map: sailTex(), emissive: "#6a5f4c", emissiveIntensity: 0.5, side: THREE.DoubleSide })));
    const model = new THREE.Group();
    mb.build(model, true);
    model.position.set(X - 0.16, 0, 0.55);
    model.rotation.y = -0.38; model.scale.setScalar(0.94);
    group.add(model);
  }
  // tall windows in the back wall, cold Gibraltar light + shutters; big chart board between them
  for (const zz of [-3.6, 3.6]) {
    ubox(b, lam("windowGlow", () => ({ color: "#e2eae6", emissive: "#b4c8c4", emissiveIntensity: 0.95 })),
      X + 5.32, X + 5.42, 1.15, 3.65, zz - 0.72, zz + 0.72);
    ubox(b, woodDark, X + 5.26, X + 5.36, 3.65, 3.8, zz - 0.85, zz + 0.85);
    ubox(b, woodDark, X + 5.26, X + 5.36, 1.0, 1.15, zz - 0.85, zz + 0.85);
    ubox(b, woodDark, X + 5.28, X + 5.38, 1.15, 3.65, zz - 0.05, zz + 0.05);
    ubox(b, woodDark, X + 5.28, X + 5.38, 2.35, 2.45, zz - 0.72, zz + 0.72);
    for (const side of [-1, 1]) // louvred shutters, half open
      ubox(b, lam("shutter", () => ({ color: "#4a5a52" })), X + 5.05, X + 5.3, 1.15, 3.65, zz + side * 0.78 - 0.06, zz + side * 0.78 + 0.5);
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.5), lam("wallChart", () => ({ map: chartTex("wallChartTex") })));
  board.position.set(X + 5.34, 2.35, 0); board.rotation.y = -Math.PI / 2;
  group.add(board);
  ubox(b, woodDark, X + 5.3, X + 5.4, 3.62, 3.76, -1.8, 1.8);
  ubox(b, woodDark, X + 5.3, X + 5.4, 0.94, 1.08, -1.8, 1.8);
  // fireplace on the -z wall, bookcase + globe on +z, portraits
  ubox(b, lam("fireStone", () => ({ map: stoneHD("fireHD") })), X + 1.2, X + 3.6, 0, 1.5, -5.6, -5.05);
  ubox(b, darkMat(), X + 1.85, X + 2.95, 0.12, 1.05, -5.35, -5.02);
  ubox(b, lanternGlowMat(), X + 2.15, X + 2.65, 0.16, 0.42, -5.3, -5.08);
  ubox(b, woodDark, X + 1.05, X + 3.75, 1.5, 1.64, -5.62, -4.95);
  ubox(b, woodDark, X + 0.6, X + 3.4, 0, 2.5, 5.05, 5.55); // bookcase carcass
  const bookCols = ["#6e3436", "#33455e", "#4a5a3c", "#7a5a34", "#4a3a5e"];
  for (let shelf = 0; shelf < 4; shelf++) {
    ubox(b, wood, X + 0.72, X + 3.28, 0.32 + shelf * 0.55, 0.38 + shelf * 0.55, 5.0, 5.5);
    let bx = X + 0.8;
    while (bx < X + 3.1) {
      const w = 0.07 + r() * 0.07;
      ubox(b, lam("book" + bookCols[Math.floor(r() * 5)], () => ({ color: bookCols[Math.floor(r() * 5)] })),
        bx, bx + w, 0.38 + shelf * 0.55, 0.78 + shelf * 0.55 - r() * 0.08, 5.08, 5.42);
      bx += w + 0.015;
    }
  }
  b.add(new THREE.SphereGeometry(0.42, 18, 13), lam("globe", () => ({ map: chartTex("globeTex") })),
    new THREE.Matrix4().compose(V(X - 3.4, 1.25, 4.3), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.41), V(1, 1, 1)));
  ubox(b, woodDark, X - 3.55, X - 3.25, 0, 0.82, 4.15, 4.45);
  for (const [pz, pw] of [[-3.4, 1.1], [4.3, 0.9]] as const) { // framed portraits, dark varnish faces
    ubox(b, goldMat(), X + 5.3, X + 5.4, 2.2, 3.55, pz - pw / 2, pz + pw / 2);
    ubox(b, lam("portrait", () => ({ color: "#3a342c" })), X + 5.26, X + 5.32, 2.32, 3.43, pz - pw / 2 + 0.1, pz + pw / 2 - 0.1);
  }
  const pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.position.set(X, 1.55, 0.3); pool.scale.set(3.6, 2.4, 1);
  group.add(pool);
  b.build(group, true);
  return { group };
};

// ---------------- Azores silhouette (shot 4; placed far off by world) ----------------
export const buildAzores = (): THREE.Group => {
  const group = new THREE.Group(), b = new Batch(), r = rng(25);
  const hillM = lam("azoresHill", () => ({ color: "#42565e" }));
  const hillM2 = lam("azoresHill2", () => ({ color: "#546a70" }));
  const dome = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const ridge: [number, number, number, number][] = [ // [x, z, radius, height]
    [0, 0, 150, 34], [-120, 40, 110, 24], [130, -30, 120, 27], [-230, -10, 90, 17], [250, 30, 95, 19], [40, 90, 130, 21],
  ];
  ridge.forEach(([x, z, rad, h], i) => {
    b.add(dome, i % 2 ? hillM2 : hillM, new THREE.Matrix4().compose(V(x, -6, z),
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 3), V(rad, h, rad * 0.62)));
  });
  // white lighthouse on the near point
  b.add(new THREE.CylinderGeometry(2.2, 3.0, 17, 10), lam("lighthouse", () => ({ color: "#e8e2d2" })),
    new THREE.Matrix4().makeTranslation(-96, 12, 58));
  b.add(new THREE.CylinderGeometry(2.5, 2.5, 3.4, 10), lam("lighthouseBand", () => ({ color: "#8c3a34" })),
    new THREE.Matrix4().makeTranslation(-96, 15.5, 58));
  b.add(new THREE.ConeGeometry(2.8, 3.6, 10), ironMat(), new THREE.Matrix4().makeTranslation(-96, 23.2, 58));
  ubox(b, lanternGlowMat(), -97.2, -94.8, 19.6, 21.6, 56.8, 59.2);
  b.build(group, false);
  return group;
};
