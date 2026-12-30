// Static scenery + the ship: merged batches (one mesh per material), box-section strands, Stockholm harbour
// town (quay, painted timber/brick houses, Tre Kronor castle, church spire), procedural period props and small
// boats, and the Vasa herself built to real proportions (69 m, 11.7 m beam, two gun decks, high sterncastle).
// No GLB kit: loadKit() resolves {} and everything here is procedural (period-accurate, no 404s).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { QUAY_Y, DECK_Y } from "./story";
import { brick, rng, ctex, rep, facadeHD, roofHD, stoneHD, cobbleHD, grassHD, planksHD, hullTex, sternTex, galleryTex, sailTex } from "./paint";
import { twoTone } from "./shade";

export type Kit = Record<string, THREE.Object3D>;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** piecewise-linear table lookup, pts sorted by x */
const table = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};

// ---------------- materials (shared, cached, two-tone) ----------------
const mats = new Map<string, THREE.Material>();
export const lam = (key: string, make: () => THREE.MeshLambertMaterialParameters) => {
  let m = mats.get(key) as THREE.MeshLambertMaterial | undefined;
  if (!m) { m = twoTone(new THREE.MeshLambertMaterial(make())); mats.set(key, m); }
  return m;
};
export const colMat = (hex: string) => lam("c" + hex, () => ({ color: hex }));
/** ship materials with a dark-hull (preserved) counterpart for raised/museum */
const darkPairs = new Map<THREE.Material, THREE.Material>();
export const shipMat = (key: string, make: () => THREE.MeshLambertMaterialParameters, dark?: () => THREE.MeshLambertMaterialParameters) => {
  const m = lam(key, make);
  if (dark && !darkPairs.has(m)) darkPairs.set(m, lam(key + "|dark", dark));
  return m;
};
const darkWood = () => ({ color: "#3e2d1f" }); // preserved wood: dark warm brown, silhouettes against water/hall
export const woodMat = (hex = "#8a5f3a") => shipMat("wood" + hex, () => ({ color: hex }), darkWood);
export const ironMat = () => shipMat("iron", () => ({ color: "#3d414c" }), () => ({ color: "#241d18" }));
let bronze: THREE.Material | null = null;
export const bronzeMat = () => {
  if (!bronze) {
    bronze = twoTone(new THREE.MeshPhongMaterial({ color: "#8a6a34", specular: "#d8b878", shininess: 55 }), 0.2);
    darkPairs.set(bronze, lam("bronze|dark", () => ({ color: "#3a2c1e" })));
  }
  return bronze;
};
export const goldMat = () => shipMat("gold", () => ({ color: "#c9a24e" }), () => ({ color: "#6e5636" }));

// ---------------- geometry pieces ----------------
const f32 = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => {
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return new THREE.Float32BufferAttribute(out, a.itemSize);
};
/** quad a,b,c,d counter-clockwise seen from its front; uv (u0,v0) at a, (u1,v1) at c */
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
/** axis box from min to max, texture tiled every `tile` metres (0 = one image per face) */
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
/** unit box scaled into a batch (optionally under a parent matrix) */
export const ubox = (b: Batch, mat: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m?: THREE.Matrix4) => {
  const local = new THREE.Matrix4().compose(V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.Quaternion(), V(x1 - x0, y1 - y0, z1 - z0));
  b.add(UB, mat, m ? m.clone().multiply(local) : local);
};
/** beam (box section) between two points */
export const beamGeo = (a: THREE.Vector3, b: THREE.Vector3, th: number, th2 = th) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th2);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
/** tapered cylinder between two points */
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

// ---------------- strands: box-section tube along a path (rails, ropes, stem) ----------------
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
/** box-section tube along a path as plain geometry (merges into a Batch: rails, wales, stays) */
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
/** a static strand already posed (rails etc.) */
export const strandOf = (pts: THREE.Vector3[], w: number, h: number, mat: THREE.Material, cast = false) => {
  const s = new Strand(pts.length, w, h, mat, 1, cast);
  s.set(pts);
  return s.mesh;
};

// ---------------- sight-line culling (houses/props that would block a camera) ----------------
export type Ray = { o: THREE.Vector3; d: THREE.Vector3; len: number; core: boolean };
let sight: Ray[] = [];
const inTheWay = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, coreOnly = false) => {
  for (const { o, d, len, core } of sight) {
    if (coreOnly && !core) continue;
    let t0 = 0, t1 = len;
    for (const [oo, dd, a, b] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
      if (Math.abs(dd) < 1e-9) { if (oo < a || oo > b) t0 = Infinity; continue; }
      const ta = (a - oo) / dd, tb = (b - oo) / dd;
      t0 = Math.max(t0, Math.min(ta, tb)); t1 = Math.min(t1, Math.max(ta, tb));
    }
    if (t0 <= t1) return true;
  }
  return false;
};

// ---------------- Swedish flag (period-correct: blue field, yellow cross) ----------------
export const flagTex = () => ctex("flagSwedish", 256, 160, (g) => {
  g.fillStyle = "#2456a0"; g.fillRect(0, 0, 256, 160);
  g.fillStyle = "#f2c230"; g.fillRect(0, 58, 256, 44); g.fillRect(56, 0, 46, 160); // thick yellow CROSS
  g.fillStyle = "rgba(20,30,60,0.10)"; g.fillRect(0, 148, 256, 12);
  g.fillStyle = "rgba(255,255,255,0.07)"; g.fillRect(120, 0, 26, 160); g.fillRect(196, 0, 18, 160);
});

// ---------------- Stockholm houses ----------------
type Style = { wall: string; shutter: string; roof: string; timber?: boolean; brick?: boolean };
// 1628 waterfront: brick red, ochre, cream plaster, timber-frame; steep tile/slate roofs, stepped gables.
// Albedos stay warm (the two-tone shade multiplies blue-violet; neutrals would read lavender).
const STYLES: Style[] = [
  { wall: "#e8d3a8", shutter: "#3f6fb5", roof: "#b8644f" },               // cream plaster
  { wall: "#d8a95f", shutter: "#2f6a43", roof: "#8f4a3a" },               // ochre
  { wall: "#c47a5c", shutter: "#2f5f6a", roof: "#6e7686", brick: true },  // brick
  { wall: "#efdcb8", shutter: "#5a3b2a", roof: "#c9775a", timber: true }, // timber frame
  { wall: "#ddbd78", shutter: "#8c3b4a", roof: "#7a4a3a" },               // straw ochre
  { wall: "#e2c49a", shutter: "#2f5f6a", roof: "#8f97a8" },               // sandstone, slate roof
];
const roofMat = (col: string) => lam("roof" + col, () => ({ map: roofHD(col, col === "#8f97a8" || col === "#6e7686"), side: THREE.DoubleSide }));
const trimM = () => lam("trimStone", () => ({ color: "#efe3c8" }));
const plinthM = () => lam("plinthHD", () => ({ map: stoneHD("copeHD") }));

/** gabled house: front facade (local +z) width w, depth d, wall height h, steep ridge along local x.
 *  Quantised sizes in buildTown keep the facade-texture count small. Left out if it blocks a camera. */
export const house = (b: Batch, x: number, z: number, yaw: number, w: number, d: number, h: number, si: number, y = QUAY_Y) => {
  const across = Math.abs(Math.sin(yaw)) > 0.5, hx = (across ? d : w) / 2 + 0.6, hz = (across ? w : d) / 2 + 0.6;
  if (inTheWay(x - hx, x + hx, y, y + h + d * 0.55 + 1.2, z - hz, z + hz)) return;
  const st = STYLES[si % STYLES.length];
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  const front = lam(`hf${si % STYLES.length}_${w}_${h}`, () => ({ map: facadeHD(`hf${si % STYLES.length}_${w}_${h}`, w, h, { ...st, door: true }) }));
  const side = lam(`hs${si % STYLES.length}_${h}`, () => ({ map: facadeHD(`hs${si % STYLES.length}_${h}`, 8, h, st) }));
  const wall = lam("wall" + st.wall, () => ({ color: st.brick ? "#c8643f" : st.wall }));
  const hw = w / 2, hd = d / 2, rh = d * 0.55, o = 0.35;
  b.add(quad(V(-hw, 0, hd), V(hw, 0, hd), V(hw, h, hd), V(-hw, h, hd)), front, m);
  b.add(quad(V(hw, 0, -hd), V(-hw, 0, -hd), V(-hw, h, -hd), V(hw, h, -hd)), side, m);
  b.add(quad(V(-hw, 0, -hd), V(-hw, 0, hd), V(-hw, h, hd), V(-hw, h, -hd)), side, m);
  b.add(quad(V(hw, 0, hd), V(hw, 0, -hd), V(hw, h, -hd), V(hw, h, hd)), side, m);
  b.add(tri(V(-hw, h, -hd), V(-hw, h, hd), V(-hw, h + rh, 0)), wall, m);
  b.add(tri(V(hw, h, hd), V(hw, h, -hd), V(hw, h + rh, 0)), wall, m);
  const ru = (w + 2 * o) / 4, rv = Math.hypot(hd + o, rh) / 4, rm = roofMat(st.roof);
  b.add(quad(V(-hw - o, h - 0.25, hd + o), V(hw + o, h - 0.25, hd + o), V(hw + o, h + rh, 0), V(-hw - o, h + rh, 0), ru, rv), rm, m);
  b.add(quad(V(hw + o, h - 0.25, -hd - o), V(-hw - o, h - 0.25, -hd - o), V(-hw - o, h + rh, 0), V(hw + o, h + rh, 0), ru, rv), rm, m);
  // stepped gable on the street front (every third house): three stone steps up to the ridge
  if (si % 3 === 0) for (let s = 0; s < 3; s++) {
    const sw = hw * (1 - s * 0.3), sy = h + (rh * s) / 3;
    ubox(b, wall, -sw, sw, sy, sy + rh / 3 + 0.12, hd - 0.28, hd + 0.06, m);
  }
  const cx = hw * 0.45 * (si % 2 ? 1 : -1);
  b.add(boxGeo(V(cx - 0.4, h + rh * 0.3, -hd * 0.35 - 0.4), V(cx + 0.4, h + rh + 1.1, -hd * 0.35 + 0.4), 2),
    lam("chim", () => ({ map: rep(brick(), 1, 1) })), m);
  ubox(b, lam("chimCap", () => ({ color: "#9a8778" })), cx - 0.52, cx + 0.52, h + rh + 1.1, h + rh + 1.26, -hd * 0.35 - 0.52, -hd * 0.35 + 0.52, m);
  b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.42, 8).translate(0, 0.21, 0),
    lam("chimPot", () => ({ color: "#b8684a" })), m.clone().multiply(new THREE.Matrix4().makeTranslation(cx, h + rh + 1.26, -hd * 0.35)));
  // relief: plinth, cornice, front window sills/hoods + door step (facadeHD layout: nWin=floor(w/2.2), sill fl*2.8+0.9)
  b.add(boxGeo(V(-hw - 0.07, -0.05, -hd - 0.07), V(hw + 0.07, 0.45, hd + 0.07), 2), plinthM(), m);
  const tm = trimM(), floors = Math.max(1, Math.floor(h / 2.8)), nWin = Math.max(1, Math.floor(w / 2.2));
  ubox(b, tm, -hw - 0.12, hw + 0.12, h - 0.52, h - 0.25, hd, hd + 0.17, m);
  for (let fl = 0; fl < floors; fl++) for (let i = 0; i < nWin; i++) {
    const px = -hw + ((i + 0.5) / nWin) * w, yb = fl * 2.8 + 0.9;
    if (fl === 0 && i === Math.floor(nWin / 2)) { ubox(b, plinthM(), px - 0.82, px + 0.82, 0, 0.2, hd, hd + 0.5, m); continue; }
    ubox(b, tm, px - 0.6, px + 0.6, yb - 0.2, yb - 0.08, hd, hd + 0.14, m);
    ubox(b, tm, px - 0.55, px + 0.55, yb + 1.33, yb + 1.43, hd, hd + 0.08, m);
  }
};

// ---------------- procedural period props ----------------
const LEAF = ["#6d9a4e", "#5d8a45", "#7aa356", "#4f7d42", "#86a860"]; // desaturated, varied
const leafMat = (i: number) => lam("leaf" + (i % LEAF.length), () => ({ color: LEAF[i % LEAF.length] }));
const barrelGeo = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new THREE.Vector2(0.30 + 0.07 * Math.sin(u * Math.PI), u * 0.92)); }
  return new THREE.LatheGeometry(pts, 12);
})();
export const addBarrel = (b: Batch, x: number, y: number, z: number, s = 1, yaw = 0) => {
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(s, s, s));
  b.add(barrelGeo, woodMat("#9a6c40"), m);
  for (const hy of [0.14, 0.46, 0.78]) {
    const hoop = new THREE.TorusGeometry(0.315 + 0.06 * Math.sin((hy / 0.92) * Math.PI), 0.018, 5, 16);
    hoop.rotateX(Math.PI / 2);
    b.add(hoop, ironMat(), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, hy, 0)));
  }
};
export const addCrate = (b: Batch, x: number, y: number, z: number, s = 0.8, yaw = 0) => {
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  ubox(b, woodMat("#b0824f"), -s / 2, s / 2, 0, s, -s / 2, s / 2, m);
  const f = woodMat("#7a5230"), t = 0.09 * s + 0.03;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    ubox(b, f, sx * s / 2 - t / 2, sx * s / 2 + t / 2, 0, s, sz * s / 2 - t / 2, sz * s / 2 + t / 2, m);
  ubox(b, f, -s / 2 - 0.02, s / 2 + 0.02, s - t, s, -s / 2 - 0.02, -s / 2 + t, m);
  ubox(b, f, -s / 2 - 0.02, s / 2 + 0.02, s - t, s, s / 2 - t, s / 2 + 0.02, m);
};
const addTree = (b: Batch, x: number, y: number, z: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed)) % 200000 + 7);
  b.add(new THREE.CylinderGeometry(0.09 * h * 0.35, 0.16 * h * 0.35, h * 0.48, 7).translate(0, h * 0.24, 0),
    lam("bark", () => ({ color: "#8f5d3b" })), new THREE.Matrix4().makeTranslation(x, y - 0.1, z));
  const li = Math.floor(r() * LEAF.length), leaf = leafMat(li), leaf2 = leafMat(li + 2), lobe = new THREE.SphereGeometry(1, 12, 9); let lobeI = 0;
  const put = (px: number, py: number, pz: number, rad: number) =>
    b.add(lobe, lobeI++ % 2 ? leaf2 : leaf, new THREE.Matrix4().compose(V(x + px, y + py, z + pz),
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), r() * 6.28), V(rad, rad * 0.88, rad)));
  put(0, h * 0.66, 0, h * 0.27);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.28 + r(); put(Math.cos(a) * h * 0.19, h * 0.56, Math.sin(a) * h * 0.19, h * 0.2); }
  put(0, h * 0.84, 0, h * 0.19);
};
const addBush = (b: Batch, x: number, y: number, z: number, h: number, seed: number) => {
  const r = rng(Math.abs(Math.floor(seed)) % 200000 + 3), leaf = leafMat(1 + Math.floor(r() * 3));
  const lobe = new THREE.SphereGeometry(1, 12, 9);
  b.add(lobe, leaf, new THREE.Matrix4().compose(V(x, y + h * 0.45, z), new THREE.Quaternion(), V(h * 0.55, h * 0.48, h * 0.55)));
  b.add(lobe, leaf, new THREE.Matrix4().compose(V(x + h * 0.4, y + h * 0.32, z + h * 0.15), new THREE.Quaternion(), V(h * 0.36, h * 0.3, h * 0.36)));
  b.add(lobe, leaf, new THREE.Matrix4().compose(V(x - h * 0.38, y + h * 0.3, z - h * 0.12), new THREE.Quaternion(), V(h * 0.33, h * 0.28, h * 0.33)));
};
export const lanternGlowMat = () => {
  let m = mats.get("lanternGlow") as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.25, 0.55) }); mats.set("lanternGlow", m); }
  return m;
};
const addLantern = (b: Batch, x: number, y: number, z: number, h: number) => {
  // 1628 oil lantern: tarred timber post, crossarm, lantern hanging on a short chain (dim glass by day)
  const post = woodMat("#5f4028");
  b.add(new THREE.CylinderGeometry(0.07, 0.11, h, 8).translate(0, h / 2, 0), post, new THREE.Matrix4().makeTranslation(x, y, z));
  ubox(b, post, x - 0.85, x + 0.18, y + h - 0.09, y + h + 0.05, z - 0.06, z + 0.06);       // crossarm toward the water
  b.add(beamGeo(V(x - 0.05, y + h - 0.75, z), V(x - 0.78, y + h - 0.06, z), 0.07), post); // brace
  const lx = x - 0.72, ly = y + h - 0.62;
  b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 5), ironMat(), new THREE.Matrix4().makeTranslation(lx, ly + 0.42, z));
  ubox(b, lanternGlowMat(), lx - 0.15, lx + 0.15, ly - 0.2, ly + 0.2, z - 0.15, z + 0.15);
  for (const [ox, oz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]] as const)
    ubox(b, ironMat(), lx + ox - 0.025, lx + ox + 0.025, ly - 0.24, ly + 0.24, z + oz - 0.025, z + oz + 0.025);
  b.add(new THREE.ConeGeometry(0.34, 0.3, 4).rotateY(Math.PI / 4), ironMat(), new THREE.Matrix4().makeTranslation(lx, ly + 0.38, z));
  ubox(b, ironMat(), lx - 0.19, lx + 0.19, ly - 0.3, ly - 0.22, z - 0.19, z + 0.19);      // oil reservoir base
};
const addCart = (b: Batch, x: number, y: number, z: number, s: number, yaw: number) => {
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z), wood = woodMat("#8a5f3a");
  ubox(b, wood, -0.75 * s, 0.75 * s, 0.72 * s, 0.84 * s, -1.15 * s, 1.15 * s, m);            // bed
  for (const sx of [-1, 1]) ubox(b, wood, sx * 0.75 * s - 0.05, sx * 0.75 * s + 0.05, 0.84 * s, 1.3 * s, -1.15 * s, 1.15 * s, m); // side rails
  ubox(b, wood, -0.75 * s, 0.75 * s, 0.84 * s, 1.3 * s, 1.1 * s, 1.2 * s, m);
  for (const sx of [-1, 1]) { // big spoked wheels
    const wheel = new THREE.TorusGeometry(0.62 * s, 0.055 * s, 6, 18);
    b.add(wheel, woodMat("#6e4a2c"), m.clone().multiply(new THREE.Matrix4().compose(V(sx * 0.85 * s, 0.62 * s, 0.15 * s),
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), V(1, 1, 1))));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI;
      b.add(beamGeo(V(sx * 0.85 * s, 0.62 * s - Math.cos(a) * 0.58 * s, 0.15 * s - Math.sin(a) * 0.58 * s),
        V(sx * 0.85 * s, 0.62 * s + Math.cos(a) * 0.58 * s, 0.15 * s + Math.sin(a) * 0.58 * s), 0.05 * s), wood, m);
    }
  }
  for (const sx of [-1, 1]) // shafts resting toward the ground
    b.add(beamGeo(V(sx * 0.5 * s, 0.78 * s, -1.1 * s), V(sx * 0.55 * s, 0.08 * s, -2.5 * s), 0.07 * s), wood, m);
  // cargo: two barrels standing in the bed (batch coords via the cart matrix)
  for (const cz of [-0.45, 0.45]) {
    const cm = m.clone().multiply(new THREE.Matrix4().compose(V(0, 0.84 * s, cz * s),
      new THREE.Quaternion(), V(0.9 * s, 0.9 * s, 0.9 * s)));
    b.add(barrelGeo, woodMat("#9a6c40"), cm);
  }
};
/** place a procedural prop into a batch, base at y, scaled to height h. Unknown names fall back to the kit. */
export const prop = (b: Batch, kit: Kit, name: string, x: number, y: number, z: number, h: number, yaw = 0) => {
  switch (name) {
    case "barrel": addBarrel(b, x, y, z, h / 0.92, yaw); return;
    case "crate": addCrate(b, x, y, z, h, yaw); return;
    case "lantern": addLantern(b, x, y, z, h); return;
    case "cart": addCart(b, x, y, z, h / 1.35, yaw); return;
    case "plant_bushDetailed": case "plant_bushLarge": case "plant_bush": case "bush": addBush(b, x, y, z, h, x * 91 + z * 37); return;
    default:
      if (name.startsWith("tree")) { addTree(b, x, y, z, h, x * 92.7 + z * 31.3 + yaw * 1000); return; }
  }
  const o = kit[name];
  if (o) {
    const box = new THREE.Box3().setFromObject(o), s = h / Math.max(0.01, box.max.y - box.min.y);
    b.addObject(o, new THREE.Matrix4().compose(V(x, y - box.min.y * s, z),
      new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(s, s, s)));
  }
};
/** a procedural prop as its own object, base at y = 0, scaled to height h (foreground framing) */
export const kitClone = (kit: Kit, name: string, h: number): THREE.Object3D | null => {
  const known = ["barrel", "crate", "lantern", "cart", "bush", "plant_bushDetailed", "plant_bushLarge", "plant_bush"].includes(name) || name.startsWith("tree");
  if (!known && !kit[name]) return null;
  const b = new Batch(), grp = new THREE.Group();
  if (name === "cart") addCart(b, 0, 0, 0, h / 1.35, 0);
  else prop(b, kit, name, 0, 0, 0, h, 0);
  b.build(grp, false);
  grp.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.matrixAutoUpdate = true; });
  return grp;
};

// ---------------- Stockholm harbour town ----------------
const chapelTex = () => ctex("chapel", 512, 512, (g) => {
  g.fillStyle = "#e9e0cc"; g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(0,0,0,.06)"; for (let y = 0; y < 512; y += 32) g.fillRect(0, y, 512, 2);
  for (const cx of [128, 384]) {
    g.fillStyle = "#33406b"; g.strokeStyle = "rgba(40,30,40,.85)"; g.lineWidth = 6;
    g.beginPath(); g.moveTo(cx - 40, 430); g.lineTo(cx - 40, 190); g.arc(cx, 190, 40, Math.PI, 0); g.lineTo(cx + 40, 430); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = "rgba(160,200,255,.35)"; g.fillRect(cx - 30, 200, 16, 220);
    g.strokeStyle = "#d9c9a0"; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, 160); g.lineTo(cx, 430); g.moveTo(cx - 40, 300); g.lineTo(cx + 40, 300); g.stroke();
  }
});
const clockTex = () => ctex("clock", 256, 256, (g) => {
  g.fillStyle = "#f7f1e1"; g.strokeStyle = "#221f2e"; g.lineWidth = 12;
  g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill(); g.stroke();
  g.lineCap = "round";
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.lineWidth = 8; g.beginPath(); g.moveTo(128 + 80 * Math.cos(a), 128 + 80 * Math.sin(a)); g.lineTo(128 + 96 * Math.cos(a), 128 + 96 * Math.sin(a)); g.stroke(); }
  g.lineWidth = 12; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 62); g.stroke();
  g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(178, 150); g.stroke();
});

/** Quay (x 18..30, top QUAY_Y), waterfront houses x>32 facing the water (-x), Tre Kronor castle far +x/+z,
 *  church spire +x/-z, quay furniture, distant shores. Static: merged, castShadow off (outside the sun fit). */
export const buildTown = (root: THREE.Object3D, kit: Kit, rays: Ray[] = []) => {
  const b = new Batch(), r = rng(1628);
  sight = rays;
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length) % a.length];
  const cobble = lam("cobbleHD", () => ({ map: cobbleHD() }));
  const stoneWall = lam("quayWall", () => ({ map: stoneHD("wallHD") }));
  const cope = plinthM();
  // quay: cobbled top, stone face down into the water, coping edge, bollards, mooring posts, water stairs
  b.add(boxGeo(V(18, QUAY_Y - 0.35, -118), V(31, QUAY_Y, 118), 4), cobble);
  b.add(quad(V(18, -2.2, 118), V(18, -2.2, -118), V(18, QUAY_Y, -118), V(18, QUAY_Y, 118), 59, 1.1), stoneWall);
  b.add(boxGeo(V(17.8, QUAY_Y - 0.06, -118), V(18.7, QUAY_Y + 0.14, 118), 2), cope);
  for (let z = -112; z <= 112; z += 16) {
    b.add(new THREE.CylinderGeometry(0.22, 0.3, 0.85, 9).translate(0, 0.42, 0), ironMat(),
      new THREE.Matrix4().makeTranslation(19.3, QUAY_Y, z));
    b.add(new THREE.SphereGeometry(0.27, 10, 7), ironMat(), new THREE.Matrix4().makeTranslation(19.3, QUAY_Y + 0.88, z));
  }
  for (let z = -104; z <= 104; z += 26) // timber dolphins in the water off the quay
    for (const dz of [-0.5, 0.5])
      b.add(sparGeo(V(15.6, -1.5, z + dz), V(15.9, 1.7, z + dz * 0.4), 0.17, 0.14, 7), woodMat("#6e4a2c"));
  for (const zc of [-46, 46]) for (let s = 0; s < 5; s++) // stairs down to the water
    b.add(boxGeo(V(18 - (s + 1) * 0.55, QUAY_Y - (s + 1) * 0.44 - 0.2, zc - 1.6), V(18 - s * 0.55, QUAY_Y - (s + 1) * 0.44, zc + 1.6), 2), cope);
  // town ground: cobbles by the houses, grass beyond
  b.add(quad(V(31, QUAY_Y - 0.03, 150), V(95, QUAY_Y - 0.03, 150), V(95, QUAY_Y - 0.03, -150), V(31, QUAY_Y - 0.03, -150), 16, 75), cobble);
  b.add(quad(V(95, QUAY_Y - 0.06, 260), V(320, QUAY_Y - 0.06, 260), V(320, QUAY_Y - 0.06, -260), V(95, QUAY_Y - 0.06, -260), 56, 130),
    lam("grassHD", () => ({ map: grassHD(), color: "#9fb2a2" }))); // tinted down: distant ground, not a bright green slab at the frame edge
  // houses: three rows facing -x (front local +z -> yaw -PI/2), quantised sizes
  const rows: [number, number, number][] = [[38.5, -96, 96], [55, -104, 104], [72, -88, 88]];
  rows.forEach(([cx, z0, z1], row) => {
    let z = z0 + r() * 4;
    while (z < z1) {
      const w = pick([6.6, 8.8]), h = pick([8.4, 8.4, 11.2]), cz = z + w / 2;
      const inCastle = cx > 60 && cz > 38 && cz < 92, inChurch = cx > 44 && cx < 66 && cz > -70 && cz < -36;
      if (!inCastle && !inChurch && r() > (row === 2 ? 0.3 : 0.06))
        house(b, cx + (r() - 0.5) * 1.2, cz, -Math.PI / 2, w, 8, h, Math.floor(r() * 6));
      z += w + (r() < 0.22 ? 3.2 : 0.35);
    }
  });
  // Tre Kronor castle silhouette (far +x/+z): great round keep, spire, turrets with gilded crowns, curtain wall
  {
    const cx = 92, cz = 66, brickM = lam("castleBrick", () => ({ map: rep(brick(), 6, 8), color: "#dec0a4" })); // muted brick: same value near + far
    const slate = roofMat("#4d5d78"); // deep slate so the keep reads against sky/fog, not a pale tent
    b.add(new THREE.CylinderGeometry(10.5, 12, 30, 18, 1), brickM, new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 15, cz));
    b.add(new THREE.CylinderGeometry(11.4, 11.4, 1.6, 18), cope, new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 30.6, cz));
    b.add(new THREE.ConeGeometry(11.8, 17, 18), slate, new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 39.5, cz));
    b.add(new THREE.SphereGeometry(0.9, 10, 8), goldMat(), new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 48.6, cz));
    for (let i = 0; i < 3; i++) {
      const a = 2.2 + i * 1.15, tx = cx + Math.cos(a) * 13.5, tz = cz + Math.sin(a) * 13.5;
      b.add(new THREE.CylinderGeometry(3.2, 3.8, 21, 12), brickM, new THREE.Matrix4().makeTranslation(tx, QUAY_Y + 10.5, tz));
      b.add(new THREE.ConeGeometry(4.1, 9, 12), slate, new THREE.Matrix4().makeTranslation(tx, QUAY_Y + 25.5, tz));
      b.add(new THREE.ConeGeometry(0.85, 1.5, 6), goldMat(), new THREE.Matrix4().makeTranslation(tx, QUAY_Y + 30.6, tz)); // crown
    }
    b.add(boxGeo(V(cx - 30, QUAY_Y, cz + 14), V(cx + 16, QUAY_Y + 13, cz + 30), 6), brickM);
    b.add(quad(V(cx - 31, QUAY_Y + 12.8, cz + 13.4), V(cx + 17, QUAY_Y + 12.8, cz + 13.4), V(cx + 17, QUAY_Y + 18, cz + 22), V(cx - 31, QUAY_Y + 18, cz + 22), 12, 2), roofMat("#8a5a48"));
    const winM = colMat("#2c3448");
    for (let i = 0; i < 14; i++) { const a = 2.6 + (i % 7) * 0.32, y = QUAY_Y + 8 + Math.floor(i / 7) * 11;
      ubox(b, winM, cx + Math.cos(a) * 11.2 - 0.5, cx + Math.cos(a) * 11.2 + 0.5, y, y + 2.2, cz + Math.sin(a) * 11.2 - 0.5, cz + Math.sin(a) * 11.2 + 0.5); }
  }
  // church (Storkyrkan-like): nave, tower, tall copper-green spire, clock facing the water
  {
    const cx = 58, cz = -53, ch = lam("chapel", () => ({ map: chapelTex() })), st = lam("tstone", () => ({ map: stoneHD("tstoneHD") }));
    b.add(boxGeo(V(cx - 6, QUAY_Y, cz - 11), V(cx + 6, QUAY_Y + 10, cz + 11), 6), ch);
    const sl = roofMat("#6e7686");
    b.add(quad(V(cx - 6.5, QUAY_Y + 9.8, cz - 11.5), V(cx - 6.5, QUAY_Y + 9.8, cz + 11.5), V(cx, QUAY_Y + 15, cz + 11.5), V(cx, QUAY_Y + 15, cz - 11.5), 6, 2), sl);
    b.add(quad(V(cx + 6.5, QUAY_Y + 9.8, cz + 11.5), V(cx + 6.5, QUAY_Y + 9.8, cz - 11.5), V(cx, QUAY_Y + 15, cz - 11.5), V(cx, QUAY_Y + 15, cz + 11.5), 6, 2), sl);
    b.add(boxGeo(V(cx - 3.2, QUAY_Y, cz + 11), V(cx + 3.2, QUAY_Y + 24, cz + 17.5), 4), st);
    b.add(boxGeo(V(cx - 3.7, QUAY_Y + 23.6, cz + 10.6), V(cx + 3.7, QUAY_Y + 24.6, cz + 17.9), 4), st);
    const spire = new THREE.ConeGeometry(4.6, 17, 4); spire.rotateY(Math.PI / 4);
    b.add(spire, lam("copper", () => ({ color: "#3f7a6a" })), new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 33.1, cz + 14.25));
    b.add(new THREE.SphereGeometry(0.55, 10, 8), goldMat(), new THREE.Matrix4().makeTranslation(cx, QUAY_Y + 42.2, cz + 14.25));
    b.add(quad(V(cx - 3.25, QUAY_Y + 16, cz + 15.6), V(cx - 3.25, QUAY_Y + 16, cz + 12.9), V(cx - 3.25, QUAY_Y + 18.7, cz + 12.9), V(cx - 3.25, QUAY_Y + 18.7, cz + 15.6)),
      lam("clock", () => ({ map: clockTex(), alphaTest: 0.5 })));
  }
  // quay dressing: lanterns, bunting poles with Swedish pennants, barrels/crates/carts (kept clear of the
  // central crowd stretch), trees behind the quay
  for (let z = -96; z <= 96; z += 24) prop(b, kit, "lantern", 20.2, QUAY_Y, z + 6, 3.1);
  const buntCols = [colMat("#2a5f9e"), colMat("#e8b93a")];
  for (let z = -84; z < 84; z += 21) {
    for (const zz of [z, z + 21])
      b.add(new THREE.CylinderGeometry(0.05, 0.07, 5.4, 7).translate(0, 2.7, 0), woodMat("#6e4a2c"),
        new THREE.Matrix4().makeTranslation(21.2, QUAY_Y, zz));
    for (let i = 0; i < 9; i++) { // sagging string of pennants
      const u = (i + 0.5) / 9, zz = z + u * 21, y = QUAY_Y + 5.3 - Math.sin(u * Math.PI) * 0.85;
      b.add(tri(V(21.2, y, zz - 0.42), V(21.2, y, zz + 0.42), V(21.2, y - 0.95, zz)), buntCols[i % 2]);
    }
  }
  const cargo: [number, number][] = [[26, -58], [27.5, -44], [25.5, 52], [27, 66], [28, -78], [26.5, 84], [28.5, 38], [28.5, -36]];
  for (const [x, z] of cargo) {
    addBarrel(b, x, QUAY_Y, z, 1); addBarrel(b, x + 0.85, QUAY_Y, z + 0.4, 0.95); addBarrel(b, x + 0.4, QUAY_Y + 0.9, z + 0.2, 0.9);
    addCrate(b, x - 1.1, QUAY_Y, z + 1.2, 0.95, r()); addCrate(b, x - 1.0, QUAY_Y + 0.95, z + 1.25, 0.8, r());
  }
  prop(b, kit, "cart", 26.5, QUAY_Y, -68, 1.5, 0.4);
  prop(b, kit, "cart", 27, QUAY_Y, 74, 1.5, -0.5);
  for (let z = -100; z <= 100; z += 25) if (Math.abs(z) > 20) prop(b, kit, "tree_oak", 30.6, QUAY_Y, z + r() * 5, 7.5 + r() * 2.5);
  for (let i = 0; i < 26; i++) prop(b, kit, "tree_oak", 88 + r() * 90, QUAY_Y, (r() - 0.5) * 260, 8 + r() * 4);
  // distant shores: layered, LOW, irregular blue-green treeline ridges across the water (-x) and at both
  // ends of the harbour. Muted desaturated albedo (the two-tone lit term + fog do the rest) and many
  // overlapping domes of varied height/shade, so the silhouette breaks up instead of one flat bright slab
  // towering over the roofs: crests top out around y 9-16, near/below roof height, paler with distance.
  const hill = new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  const hm = [lam("hillA", () => ({ color: "#46685a" })), lam("hillB", () => ({ color: "#557a66" })),
    lam("hillC", () => ({ color: "#3c5c54" }))];
  const ridge = (x0: number, z0: number, x1: number, z1: number, n: number, hMin: number, hMax: number) => {
    const dx = x1 - x0, dz = z1 - z0, yaw = Math.atan2(-dz, dx), px = -dz, pz = dx, pl = Math.hypot(px, pz) || 1;
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1), off = (r() - 0.5) * 26;
      const x = x0 + dx * t + (px / pl) * off, z = z0 + dz * t + (pz / pl) * off;
      const sy = hMin + r() * (hMax - hMin); // dome height; base sunk to y=-4, crest = sy-4
      b.add(hill, hm[Math.floor(r() * 3) % 3], new THREE.Matrix4().compose(V(x, -4, z),
        new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw + (r() - 0.5) * 0.35),
        V(46 + r() * 30, sy, 52 + r() * 34))); // elongated along the shore, deep enough to close the waterline
    }
  };
  ridge(-262, -230, -252, 230, 10, 15, 21);   // far row across the water (crest y ~11-17, mostly fog)
  ridge(-196, -215, -188, 215, 9, 11, 16);    // near shore row (crest y ~7-12)
  ridge(-190, -292, 210, -282, 9, 14, 20);    // harbour end, -z (behind the church side)
  ridge(-170, -238, 190, -232, 8, 10, 15);
  ridge(-190, 292, 220, 282, 9, 14, 20);      // harbour end, +z (behind the castle side)
  ridge(-170, 238, 200, 232, 8, 10, 15);
  // tree silhouettes along the near shorelines: varied cones break the crest into a treeline
  const shoreTree = (x: number, z: number) => {
    const h = 7 + r() * 5.5;
    b.add(new THREE.ConeGeometry(2.6 + r() * 1.7, h, 7), hm[Math.floor(r() * 3) % 3],
      new THREE.Matrix4().makeTranslation(x, h / 2 - 1.2, z));
  };
  for (let i = 0; i < 46; i++) shoreTree(-166 - r() * 30, -205 + i * 9.1 + r() * 5);
  for (let i = 0; i < 34; i++) { shoreTree(-150 + i * 10.5 + r() * 5, -224 - r() * 24); shoreTree(-150 + i * 10.5 + r() * 5, 224 + r() * 24); }
  b.build(root, false);
  sight = [];
};

// ---------------- small boats ----------------
/** simple clinker hull loft: length along z (bow -z), gunwale y=top, keel y=bot */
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
  // transom + floor
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
export type BoatKind = "row" | "tow" | "sail";
export const buildBoat = (kind: BoatKind): THREE.Group => {
  const grp = new THREE.Group(), b = new Batch();
  const len = kind === "tow" ? 8.5 : 6.8, beam = kind === "tow" ? 2.6 : 2.1;
  const hullM = shipMat("boatHull" + kind, () => ({ map: planksHD(), color: kind === "sail" ? "#b57a5c" : kind === "tow" ? "#b08256" : "#c69c6e", side: THREE.DoubleSide }), darkWood); // planked, warm: reads as a hull in fg, not a dark blob
  b.add(boatHullGeo(len, beam, 0.85, -0.55), hullM);
  b.add(quad(V(-beam * 0.34, 0.85, len / 2), V(beam * 0.34, 0.85, len / 2), V(beam * 0.3, -0.3, len / 2), V(-beam * 0.3, -0.3, len / 2)), hullM); // transom
  const wood = woodMat("#b0824f");
  for (const z of [-len * 0.28, 0, len * 0.28]) ubox(b, wood, -beam * 0.42, beam * 0.42, 0.42, 0.52, z - 0.22, z + 0.22); // thwarts
  ubox(b, wood, -beam * 0.4, beam * 0.4, -0.28, -0.18, -len * 0.42, len * 0.44); // floor boards
  for (const side of [-1, 1]) { // gunwale rail
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 8; j++) { const u = j / 8, z = (u - 0.5) * len;
      pts.push(V(side * (beam / 2) * table([[-0.5, 0.04], [-0.3, 0.78], [0, 1], [0.3, 0.9], [0.5, 0.68]], u - 0.5), 0.88, z)); }
    b.add(tubeGeo(pts, 0.16, 0.11), wood); // thick pale-wood gunwale rail catches the light (same batch: no extra draw)
  }
  for (const side of [-1, 1]) { // ochre rub strake along the hull side
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 8; j++) { const u = j / 8;
      pts.push(V(side * ((beam / 2) * table([[-0.5, 0.04], [-0.3, 0.78], [0, 1], [0.3, 0.9], [0.5, 0.68]], u - 0.5) + 0.03), 0.52, (u - 0.5) * len)); }
    b.add(tubeGeo(pts, 0.13, 0.16), woodMat("#a8642e"));
  }
  if (kind === "row" || kind === "tow") for (const side of [-1, 1]) for (const z of [-0.6, 0.9]) {
    b.add(sparGeo(V(side * beam * 0.4, 0.75, z), V(side * (beam * 0.4 + 2.1), 0.05, z + 0.55), 0.035, 0.028, 6), wood); // oar shaft
    ubox(b, wood, side * (beam * 0.4 + 2.05), side * (beam * 0.4 + 2.5), -0.06, 0.1, z + 0.42, z + 0.72);              // blade
  }
  if (kind === "sail") {
    b.add(sparGeo(V(0, 0.4, -0.8), V(0, 6.4, -0.8), 0.09, 0.05, 7), wood);
    b.add(sparGeo(V(-2.2, 5.2, -0.8), V(2.2, 5.2, -0.8), 0.05, 0.05, 6), wood);
    const bundle = new THREE.CylinderGeometry(0.17, 0.17, 4.1, 8); bundle.rotateZ(Math.PI / 2);
    b.add(bundle, lam("sailFurled", () => ({ map: sailTex(), color: "#fff6e2", emissive: "#8a6f42", emissiveIntensity: 0.3 })), new THREE.Matrix4().makeTranslation(0, 4.95, -0.8));
    b.add(barrelGeo, wood, new THREE.Matrix4().compose(V(0.45, -0.15, 1.6), new THREE.Quaternion(), V(0.85, 0.85, 0.85)));
    ubox(b, wood, -0.85, -0.15, -0.15, 0.55, 1.85, 2.55);
  }
  if (kind === "tow") {
    b.add(barrelGeo, wood, new THREE.Matrix4().compose(V(0.5, -0.15, 2.4), new THREE.Quaternion(), V(0.9, 0.9, 0.9)));
    ubox(b, wood, -0.92, -0.18, -0.15, 0.6, 2.22, 2.98);
  }
  b.add(sparGeo(V(0, 0.7, len / 2), V(0, 1.15, len / 2 + 0.9), 0.045, 0.035, 6), wood); // tiller
  b.build(grp, true);
  return grp;
};

// ---------------- the Vasa ----------------
// Real proportions (CONTRACTS): 69 m bow z=-34.5 .. stern z=+34.5, beam 11.7 m, keel y=-5, lower ports
// y=1.4, upper y=4.2, main deck y=7.2, sterncastle top ~13, main truck ~47 above water. Camera side -x.
export const halfW = (z: number, y: number) => {
  const plan = table([[-34.5, 0.05], [-33, 0.3], [-30, 0.56], [-26, 0.79], [-20, 0.93], [-14, 0.99], [-7, 1], [0, 1],
    [7, 1], [14, 0.99], [20, 0.95], [25, 0.9], [29, 0.84], [32, 0.79], [34.5, 0.74]], z);
  const sect = table([[-5, 0.1], [-3.5, 0.46], [-2, 0.72], [-0.5, 0.9], [0.8, 0.99], [2.2, 1], [3.6, 0.985],
    [5, 0.94], [6.2, 0.9], [7.2, 0.87], [9, 0.82], [11, 0.78], [13, 0.74]], y); // tumblehome above the wale
  return 5.85 * plan * sect;
};
/** deck level by z: forecastle / waist (DECK_Y) / quarterdeck / poop */
export const deckLevel = (z: number) => (z < -22 ? 8.6 : z < 16 ? DECK_Y : z < 27 ? 9.4 : 11.6);
export const railY = (z: number) => deckLevel(z) + 1.05;

export type SailDef = { mesh: THREE.Mesh; z: number; yardY: number; topW: number; botW: number; h: number; order: number; phase: number };
export type FlagDef = { mesh: THREE.Mesh; w: number; h: number; phase: number; pennant: boolean };
export type CannonDef = { x: number; y: number; z: number; side: number; row: number; idx: number };
export type ShipRig = {
  group: THREE.Group; rig: THREE.Group; sails: SailDef[]; furled: THREE.Object3D[]; flags: FlagDef[];
  cannons: THREE.InstancedMesh; carriages: THREE.InstancedMesh; cannonData: CannonDef[];
  deckBarrels: THREE.Mesh[]; setDark: (dark: boolean) => void;
};
const SCULPT_HEX = ["#2f5f9e", "#a83a3a", "#3f7a4a", "#c9862e", "#33526e", "#7a4a8c"];
/** relief sculpture figure at (x,y,z) facing yaw (+z local), height h: broad robe, posed arms,
 *  shield or spear on some, gilded belt + crown/helmet. Sized to read as carving, not peg dolls. */
const reliefFigure = (b: Batch, x: number, y: number, z: number, yaw: number, h: number, hex: string, pose = 0) => {
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  const robe = shipMat("sculpt" + hex, () => ({ color: hex }), () => ({ color: "#38291c" }));
  const skin = shipMat("sculptSkin", () => ({ color: "#e8b98d" }), () => ({ color: "#4a3826" }));
  b.add(new THREE.CylinderGeometry(h * 0.17, h * 0.3, h * 0.8, 9).translate(0, h * 0.4, 0), robe, m);
  b.add(new THREE.SphereGeometry(h * 0.16, 10, 8), skin, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h * 0.92, 0)));
  if (pose % 3 === 0) { // gilded crown: band + points
    b.add(new THREE.CylinderGeometry(h * 0.17, h * 0.17, h * 0.09, 9), goldMat(),
      m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h * 1.04, 0)));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2;
      b.add(new THREE.ConeGeometry(h * 0.045, h * 0.13, 5), goldMat(),
        m.clone().multiply(new THREE.Matrix4().makeTranslation(Math.cos(a) * h * 0.14, h * 1.14, Math.sin(a) * h * 0.14))); }
  } else b.add(new THREE.SphereGeometry(h * 0.165, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), woodMat("#5a3a20"),
    m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h * 0.96, 0)));
  const arm = (sx: number, ex: number, ey: number) =>
    b.add(sparGeo(V(sx * h * 0.15, h * 0.7, 0), V(ex * h, ey * h, h * 0.1), h * 0.065, h * 0.05, 6), robe, m);
  if (pose % 4 === 0) { arm(-1, -0.42, 0.4); arm(1, 0.42, 0.4); }
  else if (pose % 4 === 1) { arm(-1, -0.4, 1.02); arm(1, 0.42, 0.42); }
  else if (pose % 4 === 2) { arm(-1, -0.42, 0.58); arm(1, 0.34, 0.82); }
  else { arm(-1, -0.38, 0.36); arm(1, 0.46, 0.98); }
  if (pose % 4 === 2) { // round shield, gold boss
    b.add(new THREE.CylinderGeometry(h * 0.24, h * 0.24, h * 0.06, 14).rotateX(Math.PI / 2),
      shipMat("sculptShield", () => ({ color: "#33526e" }), () => ({ color: "#33261a" })),
      m.clone().multiply(new THREE.Matrix4().makeTranslation(-h * 0.42, h * 0.55, h * 0.16)));
    b.add(new THREE.SphereGeometry(h * 0.08, 8, 6), goldMat(),
      m.clone().multiply(new THREE.Matrix4().makeTranslation(-h * 0.42, h * 0.55, h * 0.22)));
  }
  if (pose % 4 === 3) { // spear
    b.add(sparGeo(V(h * 0.46, 0, h * 0.1), V(h * 0.46, h * 1.28, h * 0.1), h * 0.03, h * 0.025, 6), woodMat("#5a3a20"), m);
    b.add(new THREE.ConeGeometry(h * 0.07, h * 0.2, 6), ironMat(),
      m.clone().multiply(new THREE.Matrix4().makeTranslation(h * 0.46, h * 1.38, h * 0.1)));
  }
  b.add(new THREE.TorusGeometry(h * 0.21, h * 0.04, 5, 14).rotateX(Math.PI / 2), goldMat(),
    m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h * 0.82, 0))); // gilded collar
  b.add(new THREE.TorusGeometry(h * 0.24, h * 0.035, 5, 14).rotateX(Math.PI / 2), goldMat(),
    m.clone().multiply(new THREE.Matrix4().makeTranslation(0, h * 0.5, 0))); // gilded belt
};

export const buildShip = (): ShipRig => {
  const group = new THREE.Group(), rig = new THREE.Group();
  group.add(rig);
  const b = new Batch();       // hull + fixed detail (dark-swappable)
  const rb = new Batch();      // rig batch (masts/yards)
  const hullM = shipMat("hullSide", () => ({ map: hullTex(false) }), () => ({ map: hullTex(true) }));
  const sternM = shipMat("sternPanel", () => ({ map: sternTex(false) }), () => ({ map: sternTex(true) }));
  const galleryM = shipMat("galleryPanel", () => ({ map: galleryTex(false) }), () => ({ map: galleryTex(true) }));
  const deckM = shipMat("shipDeck", () => ({ map: planksHD() }), () => ({ color: "#3a2b1e" }));
  const redM = shipMat("upperRed", () => ({ color: "#8c3226" }), darkWood);
  const ochreM = shipMat("ochreTrim", () => ({ color: "#c9862e" }), () => ({ color: "#a37c46" })); // dark wales/port frames stay as pale rims
  const darkM = shipMat("portDark", () => ({ color: "#17100c" }), () => ({ color: "#0f0b08" }));
  const wood = woodMat("#8a5f3a"), woodDark = woodMat("#5f4028"), iron = ironMat(), gold = goldMat();

  // ---- hull loft: stations x profile levels up to the rail, both sides + flat bottom ----
  const stations = [-34.5, -33, -30, -26, -20, -14, -7, 0, 7, 14, 20, 25, 29, 32, 34.5];
  const levels = [-5, -3.5, -2, -0.5, 0.8, 2.2, 3.6, 5, 6.2, 7.2, 8.4, 9.6, 10.8, 12, 12.7];
  {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const side of [-1, 1]) {
      const base = pos.length / 3;
      stations.forEach((z) => {
        const top = railY(z);
        levels.forEach((y0) => {
          const y = Math.min(y0, top);
          pos.push(side * halfW(z, y), y, z);
          uv.push((z + 34.5) / 69, (y + 5) / 18);
        });
      });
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
    // keel + flat bottom strip
    b.add(boxGeo(V(-0.28, -5.45, -30), V(0.28, -4.7, 31), 0), woodDark);
    stations.slice(1, -1).forEach((z, j) => {
      const z2 = stations[j + 2], w1 = halfW(z, -5), w2 = halfW(z2, -5);
      b.add(quad(V(-w1, -5, z), V(w1, -5, z), V(w2, -5, z2), V(-w2, -5, z2)), woodDark);
    });
    // wales: proud strakes along both sides (ochre + black) following the hull curve
    for (const side of [-1, 1]) for (const [wy, wm, th] of [[0.35, ochreM, 0.22], [2.85, ochreM, 0.26], [5.55, woodDark, 0.24], [7.0, ochreM, 0.2]] as const) {
      const pts = stations.filter((z) => z > -33 && z < 34.5).map((z) => V(side * (halfW(z, wy) + 0.05), wy, z));
      b.add(tubeGeo(pts, th, th * 1.25), wm);
    }
  }
  // ---- stern transom (painted panel) + quarter galleries + rudder ----
  {
    const shape = new THREE.Shape();
    const prof = levels.filter((y) => y <= 12.7);
    prof.forEach((y, i) => { const x = halfW(34.5, y); if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y); });
    [...prof].reverse().forEach((y) => shape.lineTo(-halfW(34.5, y), y));
    const g = new THREE.ShapeGeometry(shape, 4);
    const p = g.attributes.position as THREE.BufferAttribute, uvs = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uvs.setXY(i, (p.getX(i) / 9.4) + 0.5, Math.min(1, Math.max(0, (p.getY(i) + 0.5) / 13.2))); // canvas = y -0.5..12.7, all above water
    b.add(g, sternM, new THREE.Matrix4().makeTranslation(0, 0, 34.56));
    for (const side of [-1, 1]) { // quarter gallery panels wrapping the corners
      const x = side * (halfW(31, 9) + 0.06);
      b.add(quad(V(x, 5.6, side < 0 ? 34.4 : 27.5), V(x, 5.6, side < 0 ? 27.5 : 34.4),
        V(x, 11.7, side < 0 ? 27.5 : 34.4), V(x, 11.7, side < 0 ? 34.4 : 27.5)), galleryM);
      b.add(boxGeo(V(Math.min(x, side * 3.4), 11.7, 27.5), V(Math.max(x, side * 3.4), 12.0, 34.6), 0), redM); // gallery roof
    }
    b.add(boxGeo(V(-0.22, -4.6, 34.6), V(0.22, 3.4, 35.5), 0), woodDark); // rudder
    for (const y of [-2.5, 0, 2.5]) ubox(b, iron, -0.3, 0.3, y, y + 0.3, 34.45, 35.0);
  }
  // ---- decks (stepped) + bulwark inners + rail caps + posts ----
  {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const dz: number[] = [];
    for (let z = -33.5; z <= 34.01; z += 2.25) dz.push(z);
    dz.forEach((z) => {
      const y = deckLevel(z), w = halfW(z, y) - 0.12;
      pos.push(-w, y, z, w, y, z); uv.push(-w / 2, z / 2, w / 2, z / 2);
    });
    for (let j = 0; j < dz.length - 1; j++) { const a = j * 2; idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    b.add(g, deckM);
    for (const [z, y0, y1] of [[-22, DECK_Y, 8.6], [16, DECK_Y, 9.4], [27, 9.4, 11.6]] as const) { // risers
      const w = halfW(z, y1) - 0.12;
      b.add(quad(V(-w, y0, z), V(w, y0, z), V(w, y1, z), V(-w, y1, z), 4, 1), redM);
      for (const side of [-1, 1]) for (let s = 0; s < 5; s++) // companion stairs at the sides
        ubox(b, wood, side * (w - 1.1), side * (w - 0.15), y0 + ((y1 - y0) * s) / 5, y0 + ((y1 - y0) * (s + 1)) / 5,
          z - 1.5 + s * 0.3, z - 1.2 + s * 0.3);
    }
    for (const side of [-1, 1]) {
      const inner: number[] = [], iuv: number[] = [], iidx: number[] = [];
      stations.forEach((z) => {
        const top = railY(z), bot = deckLevel(z) + 0.05;
        inner.push(side * (halfW(z, bot) - 0.16), bot, z, side * (halfW(z, top) - 0.16), top, z);
        iuv.push(z / 4, 0, z / 4, 1);
      });
      for (let j = 0; j < stations.length - 1; j++) { const a = j * 2;
        if (side < 0) iidx.push(a, a + 1, a + 3, a, a + 3, a + 2); else iidx.push(a, a + 3, a + 1, a, a + 2, a + 3); }
      const ig = new THREE.BufferGeometry();
      ig.setAttribute("position", new THREE.Float32BufferAttribute(inner, 3));
      ig.setAttribute("uv", new THREE.Float32BufferAttribute(iuv, 2));
      ig.setIndex(iidx); ig.computeVertexNormals();
      b.add(ig, redM);
      const railPts = stations.map((z) => V(side * (halfW(z, railY(z)) - 0.05), railY(z) + 0.06, z));
      b.add(tubeGeo(railPts, 0.3, 0.16), woodDark);
      for (let z = -31; z <= 33; z += 2.3) { // rail posts / stanchions
        const y = deckLevel(z);
        ubox(b, woodDark, side * (halfW(z, y + 0.5) - 0.24), side * (halfW(z, y + 0.5) - 0.08), y, y + 1.05, z - 0.07, z + 0.07);
      }
    }
    // stern rail across the poop
    const sp = [-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2].map((x) => V(x, 12.72, 34.3));
    b.add(tubeGeo(sp, 0.3, 0.16), woodDark);
  }
  // ---- gun ports (two rows), open lids on the camera side, channels + deadeyes ----
  const cannonData: CannonDef[] = [];
  {
    const rows: [number, number, number][] = [[1.4, -23.5, 15], [4.2, -21.8, 13]]; // y, first z, count per side
    rows.forEach(([py, z0, n], row) => {
      for (let i = 0; i < n; i++) {
        const z = z0 + i * 3.45;
        for (const side of [-1, 1]) {
          const x = side * (halfW(z, py) + 0.03);
          ubox(b, ochreM, Math.min(x, x + side * 0.1), Math.max(x, x + side * 0.1), py - 0.58, py + 0.58, z - 0.58, z + 0.58); // frame
          ubox(b, darkM, Math.min(x + side * 0.06, x + side * 0.16), Math.max(x + side * 0.06, x + side * 0.16), py - 0.47, py + 0.47, z - 0.47, z + 0.47); // opening
          // lid: dark wood outside (red only as a smaller inner-face plate), smaller, hinged up ~50deg on
          // the camera side so it reads as a port lid, not a bright red flag; closed flush on +x
          const lid = new THREE.BoxGeometry(0.08, 0.86, 0.86);
          const m = side < 0
            ? new THREE.Matrix4().compose(V(x - 0.34, py + 0.68, z), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -0.88), V(1, 1, 1))
            : new THREE.Matrix4().makeTranslation(x + 0.1, py, z);
          b.add(lid, woodDark, m);
          if (side < 0) b.add(new THREE.BoxGeometry(0.03, 0.66, 0.66), redM,
            m.clone().multiply(new THREE.Matrix4().makeTranslation(0.055, 0, 0))); // red inner face, edge only
          if (side < 0) b.add(new THREE.TorusGeometry(0.09, 0.025, 5, 10), iron,
            new THREE.Matrix4().compose(V(x - 0.72, py + 0.42, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), V(1, 1, 1)));
          cannonData.push({ x, y: py, z, side, row, idx: i });
        }
      }
    });
    // stern chasers (2) + bow chasers (2): ports only, barrels in the instanced set facing aft/fore
    for (const x of [-1.9, 1.9]) {
      ubox(b, ochreM, x - 0.55, x + 0.55, 3.6, 4.7, 34.5, 34.62);
      ubox(b, darkM, x - 0.45, x + 0.45, 3.7, 4.6, 34.58, 34.7);
    }
    for (const side of [-1, 1]) for (const mz of [-20, -2, 19]) { // channels (chainwales) + deadeyes
      const cx = side * (halfW(mz, 6.3) + 0.55);
      ubox(b, woodDark, Math.min(cx - 0.55, cx + 0.55), Math.max(cx - 0.55, cx + 0.55), 6.15, 6.42, mz - 3.1, mz + 3.1);
      for (let i = 0; i < 6; i++)
        b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 9).rotateZ(Math.PI / 2), woodDark,
          new THREE.Matrix4().makeTranslation(cx + side * 0.3, 6.62, mz - 2.5 + i));
    }
  }
  // ---- cannons: instanced bronze barrels + carriages (recoil posed in world.update) ----
  const barrelGeo = (() => {
    const pts = [[0.001, -1.15], [0.13, -1.12], [0.17, -0.95], [0.15, -0.6], [0.19, -0.45], [0.16, -0.1],
      [0.15, 0.7], [0.18, 1.0], [0.14, 1.35], [0.13, 1.95], [0.19, 2.15], [0.2, 2.3], [0.001, 2.32]]
      .map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 12);
    g.rotateZ(-Math.PI / 2); // muzzle toward +x, trunnion near origin
    return g;
  })();
  const carriageGeo = (() => {
    const cb = new Batch(), grp = new THREE.Group();
    for (const s of [-1, 1]) ubox(cb, woodMat("#7a4a2a"), -0.85, 0.75, -0.62, -0.08, s * 0.3 - 0.07, s * 0.3 + 0.07);
    for (const [wx, wz] of [[-0.6, -0.38], [-0.6, 0.38], [0.5, -0.38], [0.5, 0.38]] as const)
      cb.add(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 10).rotateX(Math.PI / 2), woodMat("#7a4a2a"),
        new THREE.Matrix4().makeTranslation(wx, -0.78, wz));
    ubox(cb, woodMat("#7a4a2a"), -0.95, -0.7, -0.5, -0.2, -0.3, 0.3);
    const meshes = cb.build(grp, false);
    return meshes[0].geometry;
  })();
  const cannons = new THREE.InstancedMesh(barrelGeo, bronzeMat(), cannonData.length);
  const carriages = new THREE.InstancedMesh(carriageGeo, woodMat("#7a4a2a"), cannonData.length);
  cannons.castShadow = true; carriages.castShadow = false;
  cannons.frustumCulled = carriages.frustumCulled = false;
  group.add(cannons, carriages);

  // ---- beakhead, stem, figurehead lion, anchors, catheads ----
  {
    const stemPts = [V(0, -3.5, -31.5), V(0, -1, -33.6), V(0, 1.5, -34.6), V(0, 4.5, -34.9), V(0, 7.4, -34.6), V(0, 9.2, -33.8)];
    b.add(tubeGeo(stemPts, 0.42, 0.5), woodDark);
    // beakhead platform: tapered grating reaching forward, rails, support knees
    b.add(quad(V(-1.9, 7.7, -33.6), V(1.9, 7.7, -33.6), V(0.85, 8.3, -41.2), V(-0.85, 8.3, -41.2), 2, 3), deckM);
    for (const side of [-1, 1]) {
      const rp = [V(side * 1.9, 8.85, -33.6), V(side * 1.4, 9.15, -37.5), V(side * 0.85, 9.4, -41.2)];
      b.add(tubeGeo(rp, 0.16, 0.14), gold); // gilded beakhead rail
      for (const [z, w] of [[-35, 1.55], [-37.5, 1.15], [-39.8, 0.8]] as const)
        ubox(b, woodDark, side * w - 0.06, side * w + 0.06, 7.75, 8.95, z - 0.06, z + 0.06);
      b.add(beamGeo(V(side * 0.7, 7.9, -39.6), V(side * 1.5, 4.6, -33.4), 0.2), woodDark); // knee
      // cathead beam + anchor hanging at the bow
      b.add(beamGeo(V(side * 2.6, 9.0, -27.5), V(side * 5.6, 9.5, -28.6), 0.34), woodDark);
      const ax = side * 5.15, ay = 4.4, az = -27.8;
      b.add(sparGeo(V(ax, ay + 2.6, az), V(ax, ay - 1.6, az), 0.13, 0.11, 7), iron);
      ubox(b, wood, ax - 0.16, ax + 0.16, ay + 2.15, ay + 2.5, az - 1.5, az + 1.5); // stock
      for (const s2 of [-1, 1]) {
        b.add(sparGeo(V(ax, ay - 1.5, az), V(ax, ay - 0.55, az + s2 * 1.45), 0.11, 0.09, 7), iron);
        b.add(new THREE.ConeGeometry(0.42, 0.95, 4), iron,
          new THREE.Matrix4().compose(V(ax, ay - 0.35, az + s2 * 1.6),
            new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), s2 * 2.2), V(0.35, 1, 1)));
      }
      b.add(new THREE.TorusGeometry(0.34, 0.07, 6, 14), iron, new THREE.Matrix4().makeTranslation(ax, ay + 2.95, az));
    }
    // figurehead: gilded-wood lion seated/rearing on the beakhead, ~1/3 smaller than the old cartoon blob,
    // antique-gold albedo (not saturated yellow), carved tufted mane + ink-dark detail, haunches and all
    // four paws planted on the platform (top y ~8.0 at z=-38 rising to ~8.25 at the tip) with a carved
    // support fin under the belly, so it sits ON the beakhead instead of floating over it.
    const lionM = shipMat("lionGold", () => ({ color: "#a87c3a" }), () => ({ color: "#43321f" }));
    const maneM = shipMat("lionMane", () => ({ color: "#74451f" }), () => ({ color: "#38291c" }));
    const mane2 = woodMat("#8a5f3a"); // second carved shade for alternating mane tufts (cached mat, no new draw)
    const ell = (mat: THREE.Material, x: number, y: number, z: number, r0: number, sx: number, sy: number, sz: number, rx = 0) =>
      b.add(new THREE.SphereGeometry(r0, 13, 10), mat,
        new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), rx), V(sx, sy, sz)));
    ell(lionM, 0, 8.62, -37.9, 0.62, 0.72, 0.85, 1.0);            // haunches, seated on the platform
    ell(lionM, 0, 8.95, -38.4, 0.5, 0.65, 0.8, 1.15, -0.3);       // belly bridging haunches to chest
    ell(lionM, 0, 9.35, -38.85, 0.58, 0.68, 1.05, 0.95, -0.35);  // chest rearing up
    b.add(beamGeo(V(0, 8.8, -38.15), V(0, 8.16, -39.55), 0.2, 0.34), maneM); // carved support fin to the platform
    for (let i = 0; i < 3; i++) // carved rib/fur lines around the torso (ink-dark, mostly embedded)
      b.add(new THREE.TorusGeometry(0.47 - i * 0.02, 0.028, 5, 18), woodDark,
        new THREE.Matrix4().compose(V(0, 9.02 + i * 0.22, -38.55 - i * 0.3),
          new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.35), V(0.8, 1, 1)));
    ell(maneM, 0, 10.15, -39.5, 0.52, 1, 1.05, 0.75);            // mane core
    for (let k = 0; k < 11; k++) { // carved mane tufts: break the round-blob silhouette
      const a = (k / 11) * Math.PI * 2 + 0.28, dir = V(Math.cos(a), Math.sin(a), -0.18).normalize();
      b.add(new THREE.ConeGeometry(0.17, 0.46, 7), k % 2 ? maneM : mane2,
        new THREE.Matrix4().compose(V(dir.x * 0.52, 10.15 + dir.y * 0.56, -39.52),
          new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir), V(1, 1, 0.72)));
    }
    ell(lionM, 0, 10.12, -39.92, 0.38, 0.92, 1, 0.95);           // head
    ell(ochreM, 0, 9.92, -40.28, 0.22, 0.85, 0.65, 1.1);         // muzzle, paler gilding
    ell(woodDark, 0, 10.03, -40.5, 0.09, 1.15, 0.7, 0.7);        // nose
    ubox(b, woodDark, -0.1, 0.1, 9.79, 9.84, -40.5, -40.42);      // mouth line
    b.add(new THREE.ConeGeometry(0.13, 0.34, 7), maneM,          // chin beard tuft
      new THREE.Matrix4().compose(V(0, 9.68, -40.18), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI - 0.3), V(1, 1, 1)));
    for (const s of [-1, 1]) {
      ell(mane2, s * 0.3, 10.46, -39.68, 0.11, 1, 1, 0.7);       // ears tucked into the mane
      ell(iron, s * 0.16, 10.22, -40.24, 0.055, 1, 1, 0.6);      // eyes
      ubox(b, woodDark, s * 0.16 - 0.09, s * 0.16 + 0.09, 10.33, 10.38, -40.22, -40.13); // brow line, embedded in the head
      // foreleg: shoulder -> elbow -> paw planted near the tip; hind leg folded, paw flat by the haunch
      b.add(sparGeo(V(s * 0.33, 9.55, -39.12), V(s * 0.42, 8.95, -39.52), 0.17, 0.13, 8), lionM);
      b.add(sparGeo(V(s * 0.42, 8.95, -39.52), V(s * 0.44, 8.36, -39.98), 0.13, 0.11, 8), lionM);
      ell(lionM, s * 0.44, 8.3, -40.08, 0.17, 0.95, 0.62, 1.25); // fore paw on the platform
      b.add(sparGeo(V(s * 0.4, 8.78, -37.85), V(s * 0.53, 8.38, -38.3), 0.2, 0.15, 8), lionM);
      ell(lionM, s * 0.53, 8.2, -38.62, 0.17, 0.95, 0.6, 1.35);  // hind paw flat on the platform
      for (const dz of [-0.07, 0.07]) // toe grooves (ink lines on the fore paws)
        ubox(b, woodDark, s * 0.44 + dz - 0.018, s * 0.44 + dz + 0.018, 8.34, 8.42, -40.3, -40.12);
    }
    const tail = [V(0.22, 8.95, -37.42), V(0.6, 9.3, -37.18), V(0.64, 9.9, -37.52)]; // low curl hugging the haunch
    b.add(tubeGeo(tail, 0.11, 0.11), lionM);
    ell(maneM, 0.62, 10.06, -37.58, 0.17, 0.9, 1.15, 0.9);       // tail tuft
    // gilded scroll volutes where beakhead meets the stem
    for (const s of [-1, 1])
      b.add(new THREE.TorusGeometry(0.55, 0.16, 7, 16), gold,
        new THREE.Matrix4().compose(V(s * 0.72, 7.6, -35.6), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 2), V(1, 1, 1)));
  }
  // ---- stern relief figures, lanterns, side sculpture figures ----
  {
    for (let i = 0; i < 7; i++) reliefFigure(b, -3.45 + i * 1.15, 11.7, 34.8, 0, 2.15 + (i % 2) * 0.25, SCULPT_HEX[(i * 3) % SCULPT_HEX.length], i + 1);
    for (const side of [-1, 1]) {
      reliefFigure(b, side * 4.3, 9.9, 34.75, side * 0.5, 2.7, "#c9862e", side < 0 ? 1 : 3); // gilded supporters
      for (let i = 0; i < 4; i++)
        reliefFigure(b, side * (halfW(29.5 - i * 1.9, 10.6) + 0.2), 10.4, 29.5 - i * 1.9, side * Math.PI / 2, 1.75, SCULPT_HEX[(i * 5 + 2) % SCULPT_HEX.length], i + 2);
    }
    const glow = lanternGlowMat();
    for (const [lx, ly, lz, s] of [[-2.7, 13.15, 35.15, 1], [0, 13.55, 35.35, 1.3], [2.7, 13.15, 35.15, 1]] as const) {
      b.add(sparGeo(V(lx * 0.8, ly - 1.1, 34.5), V(lx, ly - 0.25, lz), 0.07, 0.06, 6), iron);
      ubox(b, glow, lx - 0.24 * s, lx + 0.24 * s, ly - 0.3 * s, ly + 0.34 * s, lz - 0.24 * s, lz + 0.24 * s);
      b.add(new THREE.ConeGeometry(0.46 * s, 0.5 * s, 6), gold, new THREE.Matrix4().makeTranslation(lx, ly + 0.58 * s, lz));
      b.add(new THREE.SphereGeometry(0.11 * s, 8, 6), gold, new THREE.Matrix4().makeTranslation(lx, ly + 0.92 * s, lz));
      for (const [ox, oz] of [[-0.26, -0.26], [0.26, -0.26], [-0.26, 0.26], [0.26, 0.26]] as const)
        ubox(b, gold, lx + ox * s - 0.035, lx + ox * s + 0.035, ly - 0.36 * s, ly + 0.4 * s, lz + oz * s - 0.035, lz + oz * s + 0.035);
    }
  }
  // ---- deck details: hatches, capstan, bitts, pumps, boat on skids, cannonballs, belfry, whipstaff ----
  const deckBarrels: THREE.Mesh[] = [];
  {
    for (const [hz, hw2] of [[-14, 3.4], [-6, 3.8], [6, 3.8], [12.5, 3.2]] as const) {
      ubox(b, woodDark, -hw2 / 2, hw2 / 2, DECK_Y, DECK_Y + 0.55, hz - 1.5, hz + 1.5);
      for (let i = 0; i < 7; i++) ubox(b, wood, -hw2 / 2 + 0.15, hw2 / 2 - 0.15, DECK_Y + 0.55, DECK_Y + 0.66, hz - 1.35 + i * 0.45, hz - 1.12 + i * 0.45);
    }
    b.add(new THREE.CylinderGeometry(0.62, 0.85, 1.5, 12).translate(0, 0.75, 0), woodDark,
      new THREE.Matrix4().makeTranslation(0, DECK_Y, 2.5)); // capstan
    b.add(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 12), wood, new THREE.Matrix4().makeTranslation(0, DECK_Y + 1.55, 2.5));
    for (const [bx, bz] of [[-3.6, -17], [3.6, -17], [-3.8, 14], [3.8, 14], [-3.4, -25], [3.4, -25]] as const)
      ubox(b, woodDark, bx - 0.22, bx + 0.22, deckLevel(bz), deckLevel(bz) + 1.15, bz - 0.22, bz + 0.22); // bitts
    for (const px of [-1.6, 1.6]) {
      b.add(new THREE.CylinderGeometry(0.24, 0.28, 1.7, 9).translate(0, 0.85, 0), wood,
        new THREE.Matrix4().makeTranslation(px, DECK_Y, -3.4)); // pumps by the mainmast
      b.add(beamGeo(V(px, DECK_Y + 1.65, -3.4), V(px * 1.7, DECK_Y + 2.1, -3.4), 0.09), iron);
    }
    // ship's boat on skids in the waist
    const boat = buildBoat("row");
    boat.scale.setScalar(0.92); boat.position.set(0, DECK_Y + 0.85, -10.5);
    group.add(boat);
    for (const sx of [-1.6, 1.6]) ubox(b, woodDark, sx - 0.14, sx + 0.14, DECK_Y, DECK_Y + 0.9, -13.6, -7.4);
    for (const [gx, gz] of [[-4.1, -8], [4.1, 4], [-4.1, 10]] as const) // cannonball pyramids
      for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 3 - layer; i++) for (let j = 0; j < 3 - layer; j++)
        b.add(new THREE.SphereGeometry(0.19, 9, 7), iron,
          new THREE.Matrix4().makeTranslation(gx + (i - (2 - layer) / 2) * 0.4, DECK_Y + 0.19 + layer * 0.32, gz + (j - (2 - layer) / 2) * 0.4));
    // belfry + whipstaff on the quarterdeck
    for (const sx of [-0.85, 0.85]) ubox(b, woodDark, sx - 0.09, sx + 0.09, 9.4, 11.9, 15.2, 15.38);
    ubox(b, woodDark, -1.05, 1.05, 11.9, 12.12, 15.05, 15.55);
    b.add(new THREE.ConeGeometry(0.34, 0.55, 10), bronzeMat(), new THREE.Matrix4().makeTranslation(0, 11.45, 15.3));
    b.add(sparGeo(V(0, 9.4, 21.5), V(0, 11.6, 20.6), 0.09, 0.07, 7), wood); // whipstaff
    // loose deck barrels (posed per frame: they slide as she heels / during the test)
    for (let i = 0; i < 4; i++) {
      const bb = new Batch();
      bb.add(barrelGeo, woodMat("#9a6c40"));
      for (const hy of [0.14, 0.46, 0.78])
        bb.add(new THREE.TorusGeometry(0.315 + 0.06 * Math.sin((hy / 0.92) * Math.PI), 0.02, 5, 16).rotateX(Math.PI / 2),
          woodMat("#9a6c40"), new THREE.Matrix4().makeTranslation(0, hy, 0));
      const grp = new THREE.Group();
      bb.build(grp, true);
      grp.position.set([-2.6, 1.8, -1.2, 3.0][i], DECK_Y, [-12, -5, 8, 12][i]);
      group.add(grp);
      deckBarrels.push(grp as unknown as THREE.Mesh);
    }
  }

  // ---- masts, yards, sails, flags, rigging ----
  const sails: SailDef[] = [], flags: FlagDef[] = [], furled: THREE.Object3D[] = [];
  const sailM = lam("sailCloth", () => ({ map: sailTex(), color: "#fff6e2", emissive: "#8a6f42", emissiveIntensity: 0.42, side: THREE.DoubleSide })); // warm canvas cream at ALL angles
  const flagM = lam("flagCloth", () => ({ map: flagTex(), emissive: "#ffffff", emissiveMap: flagTex(), emissiveIntensity: 0.34, side: THREE.DoubleSide })); // cross reads in shade too
  const furledM = lam("sailFurled", () => ({ map: sailTex(), color: "#fff6e2", emissive: "#8a6f42", emissiveIntensity: 0.3 }));
  type Mast = { z: number; base: number; lowerTop: number; topTop: number; truck: number; r: number };
  const masts: Mast[] = [
    { z: -20, base: 8.6, lowerTop: 27, topTop: 38, truck: 42.5, r: 0.42 },  // fore
    { z: -2, base: DECK_Y, lowerTop: 30, topTop: 41, truck: 47, r: 0.48 }, // main (truck 47 m)
    { z: 19, base: 9.4, lowerTop: 24, topTop: 31, truck: 34.5, r: 0.36 },  // mizzen
  ];
  const yard = (z: number, y: number, len: number, sailH: number, order: number) => {
    rb.add(sparGeo(V(-len / 2, y, z), V(len / 2, y, z), 0.13, 0.13, 7), woodDark);
    rb.add(sparGeo(V(-len / 2, y, z), V(-len / 2 + 1.6, y, z), 0.07, 0.13, 7), woodDark);
    rb.add(sparGeo(V(len / 2 - 1.6, y, z), V(len / 2, y, z), 0.13, 0.07, 7), woodDark);
    if (sailH > 0) {
      const geo = new THREE.PlaneGeometry(1, 1, 12, 8);
      const mesh = new THREE.Mesh(geo, sailM);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      rig.add(mesh);
      sails.push({ mesh, z, yardY: y, topW: len * 0.94, botW: len * 0.8, h: sailH, order, phase: z * 0.37 + y });
      const bundle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, len * 0.9, 8).rotateZ(Math.PI / 2), furledM);
      bundle.position.set(0, y - 0.32, z); bundle.castShadow = true;
      rig.add(bundle); furled.push(bundle);
    } else {
      rb.add(new THREE.CylinderGeometry(0.2, 0.2, len * 0.88, 8).rotateZ(Math.PI / 2), furledM,
        new THREE.Matrix4().makeTranslation(0, y - 0.3, z));
    }
  };
  for (const mst of masts) {
    rb.add(sparGeo(V(0, mst.base - 1.5, mst.z), V(0, mst.lowerTop, mst.z), mst.r, mst.r * 0.62, 10), wood);
    rb.add(sparGeo(V(0, mst.lowerTop - 2.2, mst.z + 0.55), V(0, mst.topTop, mst.z + 0.55), mst.r * 0.55, mst.r * 0.34, 9), wood);
    rb.add(sparGeo(V(0, mst.topTop - 1.8, mst.z + 0.9), V(0, mst.truck, mst.z + 0.9), mst.r * 0.32, 0.07, 8), wood);
    // top platform + rim + cap
    rb.add(new THREE.CylinderGeometry(mst.r * 3.6, mst.r * 3.9, 0.22, 14), woodDark,
      new THREE.Matrix4().makeTranslation(0, mst.lowerTop - 0.4, mst.z + 0.25));
    rb.add(new THREE.TorusGeometry(mst.r * 3.6, 0.07, 6, 18).rotateX(Math.PI / 2), woodDark,
      new THREE.Matrix4().makeTranslation(0, mst.lowerTop - 0.05, mst.z + 0.25));
    rb.add(new THREE.SphereGeometry(0.17, 9, 7), gold, new THREE.Matrix4().makeTranslation(0, mst.truck + 0.12, mst.z + 0.9));
    // wooldings (rope bands) on the lower mast
    for (let i = 0; i < 5; i++) {
      const y = mst.base + 2 + i * ((mst.lowerTop - mst.base - 4) / 5);
      rb.add(new THREE.TorusGeometry(mst.r * (1 - (y - mst.base) / (mst.lowerTop - mst.base) * 0.35) + 0.03, 0.045, 5, 12).rotateX(Math.PI / 2),
        woodDark, new THREE.Matrix4().makeTranslation(0, y, mst.z));
    }
  }
  // bowsprit + spritsail yard
  rb.add(sparGeo(V(0, 8.4, -31.5), V(0, 16.6, -47.5), 0.34, 0.13, 9), wood);
  rb.add(sparGeo(V(-4.6, 13.2, -42.5), V(4.6, 13.2, -42.5), 0.09, 0.09, 7), woodDark);
  rb.add(new THREE.CylinderGeometry(0.18, 0.18, 8.2, 8).rotateZ(Math.PI / 2), furledM,
    new THREE.Matrix4().makeTranslation(0, 12.95, -42.5));
  // four sails set on departure: main course, fore course, main topsail, fore topsail (unfurl order)
  yard(-2, 26.2, 21, 9.6, 0);
  yard(-20, 23.6, 19, 8.6, 1);
  yard(-1.45, 35.8, 16, 7.6, 2);
  yard(-19.45, 32.8, 14.5, 7.0, 3);
  yard(-1.1, 42.8, 10.5, 0, 9);   // main topgallant (furled)
  yard(-19.1, 38.8, 9.5, 0, 9);   // fore topgallant (furled)
  yard(19.55, 27.6, 11, 0, 9);    // mizzen topsail (furled)
  { // mizzen lateen yard, sail furled along it
    rb.add(sparGeo(V(0, 11.8, 25.5), V(0, 26.5, 11.5), 0.14, 0.09, 7), woodDark);
    rb.add(new THREE.CylinderGeometry(0.2, 0.2, 19.5, 8), furledM,
      new THREE.Matrix4().compose(V(0, 18.9, 18.5),
        new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(0, 26.5 - 11.8, 11.5 - 25.5).normalize()), V(1, 1, 1)));
  }
  // flags: stern ensign (big), masthead pennants, jack at the bowsprit
  const flag = (x: number, y: number, z: number, w: number, h: number, pennant: boolean) => {
    const geo = new THREE.PlaneGeometry(1, 1, 12, 4);
    const mesh = new THREE.Mesh(geo, flagM);
    mesh.position.set(x, y, z); mesh.castShadow = true; mesh.frustumCulled = false;
    rig.add(mesh);
    flags.push({ mesh, w, h, phase: z * 0.61 + y * 0.23, pennant });
  };
  rb.add(sparGeo(V(0, 11.4, 34.2), V(0, 17.6, 36.6), 0.09, 0.05, 7), woodDark); // ensign staff
  flag(0, 16.55, 36.35, 5.6, 3.0, false);
  for (const mst of masts) flag(0, mst.truck - 0.35, mst.z + 0.9, 6.0, 1.1, true);
  flag(0, 16.9, -47.4, 3.2, 1.9, false);
  // rigging: line segments (shrouds + ratlines, stays, backstays, lifts, braces) + thick main stays
  {
    const seg: number[] = [];
    const line = (a: THREE.Vector3, b: THREE.Vector3) => seg.push(a.x, a.y, a.z, b.x, b.y, b.z);
    for (const mst of masts) {
      for (const side of [-1, 1]) {
        const top = V(side * 0.5, mst.lowerTop - 0.7, mst.z + 0.25);
        const feet: THREE.Vector3[] = [];
        for (let i = 0; i < 6; i++) {
          const f = V(side * (halfW(mst.z, 6.3) + 0.85), 6.65, mst.z - 2.6 + i * 1.05);
          feet.push(f); line(top, f);
        }
        for (let y = 8.2; y < mst.lowerTop - 2.4; y += 1.15) { // ratlines
          const k = (y - 6.65) / (mst.lowerTop - 0.7 - 6.65);
          line(feet[0].clone().lerp(top, k), feet[5].clone().lerp(top, k));
        }
        // backstays + topmast shrouds
        line(V(side * 0.3, mst.topTop - 0.6, mst.z + 0.55), V(side * (halfW(mst.z + 9, 6.3) + 0.8), 6.65, mst.z + 9));
        line(V(side * 0.3, mst.truck - 1.2, mst.z + 0.9), V(side * (halfW(mst.z + 12, 6.3) + 0.8), 6.65, mst.z + 12));
        for (let i = 0; i < 3; i++)
          line(V(side * 0.35, mst.topTop - 0.8, mst.z + 0.55), V(side * mst.r * 3.4, mst.lowerTop - 0.3, mst.z - 0.9 + i * 0.9));
      }
    }
    const stays: [THREE.Vector3, THREE.Vector3][] = [
      [V(0, 26.4, -19.8), V(0, 15.9, -46.2)], [V(0, 37.4, -19.45), V(0, 16.4, -47.3)],
      [V(0, 29.4, -1.8), V(0, 10.2, -19.2)], [V(0, 40.4, -1.45), V(0, 26.2, -19.6)],
      [V(0, 46.2, -1.1), V(0, 37.6, -19.4)], [V(0, 23.4, 19.2), V(0, 11.2, -0.8)],
      [V(0, 30.4, 19.55), V(0, 28.8, -1.6)], [V(0, 15.6, -45.8), V(0, 1.2, -34.4)],
      [V(0, 13.4, -42.5), V(0, 5.2, -34.7)],
    ];
    for (const [a, bb] of stays) rb.add(tubeGeo([a, bb], 0.085, 0.085), woodDark);
    // lifts + braces for every yard
    const yards: [number, number, number, number][] = [ // z, y, len, mastTopY
      [-2, 26.2, 21, 29.4], [-20, 23.6, 19, 26.4], [-1.45, 35.8, 16, 40.4], [-19.45, 32.8, 14.5, 37.4],
      [-1.1, 42.8, 10.5, 46.2], [-19.1, 38.8, 9.5, 41.8], [19.55, 27.6, 11, 30.4],
    ];
    for (const [z, y, len, topY] of yards) for (const side of [-1, 1]) {
      line(V(side * len / 2, y, z), V(0, topY, z + 0.4));
      line(V(side * len / 2, y, z), V(side * 4.6, deckLevel(z + 13) + 0.8, z + 13));
      line(V(side * len * 0.42, y - 0.2, z), V(side * 4.4, deckLevel(z + 10) + 0.8, z + 10));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2e2118" }));
    lines.frustumCulled = false;
    rig.add(lines);
  }
  const shipMeshes = [...b.build(group, true), ...rb.build(rig, true)];
  let dark = false;
  const setDark = (d: boolean) => {
    if (d === dark) return;
    dark = d;
    const swap = (o: THREE.Object3D) => o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh) return;
      const cur = mesh.material as THREE.Material;
      if (d && darkPairs.has(cur)) mesh.material = darkPairs.get(cur)!;
      else if (!d) for (const [light, dk] of darkPairs) if (dk === cur) { mesh.material = light; break; }
    });
    swap(group);
    void shipMeshes;
  };
  return { group, rig, sails, furled, flags, cannons, carriages, cannonData, deckBarrels, setDark };
};
