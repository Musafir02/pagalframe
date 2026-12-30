// Static scenery + set rigs for Wow! Signal: merged batches (one mesh per material), the Big Ear
// field (flat tiltable reflector taller than the fixed parabolic, aluminium ground plane, twin feed
// horns at z=+6 per story cameras, equipment building, fence, Ohio field/trees), the 1977 office
// (desk top y=1.05, hero fanfold printout with animated red circle + Wow! ink overlays, IBM printer,
// lamp, colleague desks), the intensity-graph void, hydrogen cosmos, cold cloud, ending sheet.
// No GLB kit: loadKit() resolves {} and everything here is procedural.
// Coordinates (CONTRACTS/story): camera side -x; office OFFICE_X=200 printout centre (200,1.06,0);
// graph GRAPH_X=300 bars along z span 5.9 baseline y=0 U peak 6.5 (all six + 30x in frame);
// cosmos atom (400,3.1,0); cloud centre (520,3.2,0) flare +x/+y; ending sheet (640,2.15,0)
// facing -x, ~1.35 m wide so 6EQUJ5 + Wow! stay readable through the pull-back.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { OFFICE_X, GRAPH_X, COSMOS_X, CLOUD_X, END_X } from "./story";
import { rng, rep, meshTex, groundPlaneTex, grassTex, dirtTex, sidingTex, chainLinkTex,
  printoutTex, wowInkTex, paperTex, officeWallTex, linoleumTex, deskWoodTex, chartTex, blindsTex,
  glyphTex, glowTex, puffTex, galaxyTex, PRINTOUT } from "./paint";
import { twoTone } from "./shade";

export type Kit = Record<string, THREE.Object3D>;
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** set anchors for cast/story alignment (world metres) */
export const ANCHORS = {
  horn: [0, 2.3, 6] as const, hornL: [-0.8, 2.3, 6] as const, hornR: [0.8, 2.3, 6] as const,
  flatReflector: [0, 7, -16] as const, parabolicReflector: [0, 5.2, 17] as const,
  equipmentBuilding: [11.5, 1.6, 12.6] as const,
  deskTopY: 1.05, printout: [OFFICE_X, 1.06, 0] as const,
  printoutColumn: [OFFICE_X + 0.05, 1.1, -0.02] as const, // 6EQUJ5 column centre on the sheet
  lamp: [OFFICE_X + 0.28, 1.5, -0.99] as const,
  colleagueDeskA: [OFFICE_X + 1.7, 0.78, -1.7] as const,
  colleagueDeskB: [OFFICE_X + 1.55, 0.78, 1.85] as const,
  graphBase: [GRAPH_X, 0, 0] as const, graphPeak: [GRAPH_X, 6.5, 0.59] as const,
  atom: [COSMOS_X, 3.1, 0] as const, galaxy: [COSMOS_X + 26, 6.2, -5] as const,
  cloud: [CLOUD_X, 3.2, 0] as const, flare: [CLOUD_X + 11, 6.4, 3.2] as const,
  endingSheet: [END_X, 2.15, 0] as const,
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
export const aluMat = () => lam("alu", () => ({ color: "#c3ccd2", emissive: "#2c343c", emissiveIntensity: 0.35 }));
export const lanternGlowMat = () => {
  let m = mats.get("lanternGlow") as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.25, 0.55) }); mats.set("lanternGlow", m); }
  return m;
};
const basic = (key: string, make: () => THREE.MeshBasicMaterialParameters) => {
  let m = mats.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!m) { m = new THREE.MeshBasicMaterial(make()); mats.set(key, m); }
  return m;
};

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

// ---------------- hero printout rig (desk sheet + ending sheet share this) ----------------
export type PrintoutRig = {
  group: THREE.Group;
  setInk: (circleP: number, wowP: number) => void;   // 0..1 draw-on progress (world timing)
  setHighlight: (k: number) => void;                  // warm glow over the 6EQUJ5 column
};
/** sheet in local XY (1.5 wide x 0.86 tall), normal +z, texture upright. Red circle = tube ellipse
 *  revealed by drawRange (animated stroke); Wow! = ink texture plane revealed left-to-right with
 *  repeat-crop so letters appear in writing order without squashing. */
export const makePrintout = (boost = false): PrintoutRig => {
  const group = new THREE.Group();
  // boost (ending sheet): emissiveMap = same hero texture, so paper glows but glyphs stay dark
  const sheetMat = boost
    ? lam("printoutSheetBoost", () => ({ map: printoutTex(), emissive: "#ddd5be", emissiveMap: printoutTex(), emissiveIntensity: 0.95 }))
    : lam("printoutSheet", () => ({ map: printoutTex(), emissive: "#8a8474", emissiveIntensity: 0.22 }));
  const sheet = meshOf(new THREE.PlaneGeometry(1.5, 0.86), sheetMat, 0, 0, 0, false, true);
  const back = meshOf(new THREE.PlaneGeometry(1.5, 0.86), colMat("#e6e0ca"), 0, 0, -0.004, false, false);
  back.rotation.y = Math.PI;
  group.add(sheet, back);
  const colX = (PRINTOUT.colX / PRINTOUT.w - 0.5) * 1.5;                    // ~= +0.10
  const rowY = (0.5 - PRINTOUT.rowY / PRINTOUT.h) * 0.86;                   // ~= +0.063
  // highlight wash over the column (eyes-find-it beat, shot 3)
  const hlMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.15, 0.82, 0.4), transparent: true,
    opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const hl = meshOf(new THREE.PlaneGeometry(0.13, 0.56), hlMat, colX, rowY, 0.004, false, false);
  hl.renderOrder = 3;
  group.add(hl);
  // red circle: ellipse tube, start at top, drawRange reveals the stroke
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 72; i++) {
    const a = Math.PI / 2 - (i / 72) * Math.PI * 2;
    pts.push(V(colX + Math.cos(a) * 0.082, rowY + Math.sin(a) * 0.205, 0.009));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const circleGeo = new THREE.TubeGeometry(curve, 144, 0.007, 6, true);
  const circle = meshOf(circleGeo, boost
    ? basic("redInkBoost", () => ({ color: new THREE.Color(1.65, 0.10, 0.10) }))
    : basic("redInk", () => ({ color: new THREE.Color(0.98, 0.09, 0.09) })), 0, 0, 0, false, false);
  circle.renderOrder = 4;
  group.add(circle);
  const circleIndex = circleGeo.index!.count;
  // Wow! ink plane, anchored at its left edge, texture cropped by repeat.x as it reveals
  const wowTex = wowInkTex().clone();
  wowTex.needsUpdate = true;
  const wowMat = new THREE.MeshBasicMaterial({ map: wowTex, transparent: true, depthWrite: false,
    color: boost ? new THREE.Color(1.55, 1.18, 1.18) : new THREE.Color(1, 1, 1) });
  const wowGeo = new THREE.PlaneGeometry(0.26, 0.13).translate(0.13, 0, 0);
  const wow = meshOf(wowGeo, wowMat, colX - 0.20, rowY - 0.30, 0.008, false, false);
  wow.renderOrder = 4;
  group.add(wow);
  const setInk = (circleP: number, wowP: number) => {
    const cp = clamp01(circleP), wp = clamp01(wowP);
    circle.visible = cp > 0.003;
    const seg = Math.floor((cp * circleIndex) / 36) * 36; // whole tube segments only
    circleGeo.setDrawRange(0, Math.min(circleIndex, seg));
    wow.visible = wp > 0.003;
    wow.scale.x = Math.max(0.003, wp);
    wowTex.repeat.x = Math.max(0.003, wp);
  };
  setInk(0, 0);
  return { group, setInk, setHighlight: (k) => { hlMat.opacity = clamp01(k) * (boost ? 0.5 : 0.32); hl.visible = k > 0.01; } };
};

// ---------------- Big Ear field ----------------
export type BigEarRig = {
  group: THREE.Group;
  grassMat: THREE.MeshLambertMaterial; treeMat: THREE.MeshLambertMaterial; planeMat: THREE.MeshLambertMaterial;
  windowMat: THREE.MeshBasicMaterial; beaconMat: THREE.MeshBasicMaterial; windowPaper: THREE.Mesh;
};
const meshSkinMat = () => {
  let m = mats.get("meshSkin") as THREE.MeshLambertMaterial | undefined;
  if (!m) {
    m = twoTone(new THREE.MeshLambertMaterial({ map: rep(meshTex(), 9, 3), color: "#e4eef6",
      emissive: "#4c5e70", emissiveIntensity: 0.5, side: THREE.DoubleSide, transparent: true, opacity: 0.36, depthWrite: false }));
    mats.set("meshSkin", m);
  }
  return m;
};
export const buildBigEar = (): BigEarRig => {
  const group = new THREE.Group();
  const r = rng(1977);
  const steel = steelMat(), iron = ironMat(), alu = aluMat();
  // moonlit rim steel for reflector frames (brighter than general steel so the Big Ear
  // silhouette reads against the night sky) + pale edge strips on panel tops/sides
  const rimSteel = lam("rimSteel", () => ({ color: "#bccdd9", emissive: "#42566a", emissiveIntensity: 0.6 }));
  const rimGlow = basic("rimGlow", () => ({ color: new THREE.Color(0.52, 0.82, 1.25) }));
  const grassMat = twoTone(new THREE.MeshLambertMaterial({ map: rep(grassTex(), 20, 14), color: "#8fa07e" }));
  const treeMat = twoTone(new THREE.MeshLambertMaterial({ color: "#4c6448", emissive: "#16200f", emissiveIntensity: 0.3 }));
  const planeMat = twoTone(new THREE.MeshLambertMaterial({ map: rep(groundPlaneTex(), 6, 4), color: "#c2ccd2",
    emissive: "#2c343a", emissiveIntensity: 0.45 }));
  // Ohio field + dirt path to the equipment building
  const grass = meshOf(new THREE.PlaneGeometry(300, 210).rotateX(-Math.PI / 2), grassMat, 6, -0.03, 0, false, true);
  group.add(grass);
  const path = meshOf(new THREE.PlaneGeometry(30, 3.4).rotateX(-Math.PI / 2),
    lam("dirtPath", () => ({ map: rep(dirtTex(), 8, 1), color: "#b09a7c" })), 16, 0.005, 15.5, false, true);
  path.rotation.y = 0.32;
  group.add(path);
  // aluminium ground plane (contract x -30..30, z -14..14) on a low skirt
  const plane = meshOf(new THREE.PlaneGeometry(60, 28).rotateX(-Math.PI / 2), planeMat, 0, 0.12, 0, false, true);
  group.add(plane);
  const b = new Batch();
  ubox(b, colMat("#5d686f"), -30.3, 30.3, -0.05, 0.12, -14.3, -14);
  ubox(b, colMat("#5d686f"), -30.3, 30.3, -0.05, 0.12, 14, 14.3);
  ubox(b, colMat("#5d686f"), -30.3, -30, -0.05, 0.12, -14.3, 14.3);
  ubox(b, colMat("#5d686f"), 30, 30.3, -0.05, 0.12, -14.3, 14.3);
  // ---- flat reflector (north, z=-16): 340 ft x 100 ft slant in reality -> taller than parabolic,
  // tiltable, tilted back 20 deg here. Wire mesh, not solid.
  const flat = new THREE.Group();
  flat.position.set(0, 0.1, -14.4);
  flat.rotation.x = -0.35;
  const flatPanel = meshOf(new THREE.PlaneGeometry(52, 15, 26, 6), meshSkinMat(), 0, 7.5, 0, false, true);
  flat.add(flatPanel);
  const fb = new Batch();
  for (let x = -26; x <= 26; x += 4) fb.add(beamGeo(V(x, 0, 0.14), V(x, 15, 0.14), 0.2), rimSteel);
  for (const y of [0.1, 3.75, 7.5, 11.25, 14.9]) fb.add(beamGeo(V(-26, y, 0.14), V(26, y, 0.14), 0.22), rimSteel);
  fb.add(beamGeo(V(-26, 15.02, 0.16), V(26, 15.02, 0.16), 0.15), rimGlow); // flat top edge
  for (const sx of [-26, 26]) fb.add(beamGeo(V(sx, 0, 0.16), V(sx, 15, 0.16), 0.13), rimGlow);
  for (let x = -26; x < 26; x += 4) for (let j = 0; j < 4; j++) {
    const y0 = j * 3.75, y1 = y0 + 3.75;
    fb.add(beamGeo(V(x, y0, -0.12), V(x + 4, y1, -0.12), 0.09), iron);
  }
  fb.build(flat);
  group.add(flat);
  // flat reflector back trusses: struts from panel back down to ground anchors
  for (const x of [-24, -16, -8, 0, 8, 16, 24]) {
    const topY = 13.5 * Math.cos(0.35), topZ = -14.4 - 13.5 * Math.sin(0.35);
    const midY = 7.5 * Math.cos(0.35), midZ = -14.4 - 7.5 * Math.sin(0.35);
    b.add(beamGeo(V(x, topY, topZ - 0.3), V(x, 0, -23.5), 0.24), rimSteel);
    b.add(beamGeo(V(x, midY, midZ - 0.3), V(x, 0, -21), 0.16), iron);
    b.add(beamGeo(V(x, 0, -23.5), V(x, 0, -15), 0.18), iron);
    ubox(b, colMat("#8d9296"), x - 0.5, x + 0.5, 0, 0.35, -24, -23);
  }
  // ---- parabolic reflector (south, z=+16): 360 ft x 70 ft fixed, curved in plan, vertical.
  const paraZ = (x: number) => 19 - 5.5 * (x / 26) ** 2;
  const segX = 32, segY = 4, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= segY; j++) for (let i = 0; i <= segX; i++) {
    const x = -26 + (52 * i) / segX;
    pos.push(x, 0.1 + (9.2 * j) / segY, paraZ(x));
    uv.push(i / segX, j / segY);
  }
  for (let j = 0; j < segY; j++) for (let i = 0; i < segX; i++) {
    const a = j * (segX + 1) + i;
    idx.push(a, a + 1, a + segX + 1, a + 1, a + segX + 2, a + segX + 1);
  }
  const paraGeo = new THREE.BufferGeometry();
  paraGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  paraGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  paraGeo.setIndex(idx);
  paraGeo.computeVertexNormals();
  const para = meshOf(paraGeo, meshSkinMat(), 0, 0, 0, false, true);
  group.add(para);
  for (let x = -26; x <= 26; x += 4) b.add(beamGeo(V(x, 0, paraZ(x) - 0.14), V(x, 9.3, paraZ(x) - 0.14), 0.2), rimSteel);
  for (const y of [0.15, 3.1, 6.1, 9.1]) for (let x = -26; x < 26; x += 4)
    b.add(beamGeo(V(x, y, paraZ(x) - 0.14), V(x + 4, y, paraZ(x + 4) - 0.14), 0.2), rimSteel);
  for (let x = -26; x < 26; x += 4) // parabolic top edge (curved silhouette line)
    b.add(beamGeo(V(x, 9.34, paraZ(x) - 0.16), V(x + 4, 9.34, paraZ(x + 4) - 0.16), 0.14), rimGlow);
  for (const sx of [-26, 26]) b.add(beamGeo(V(sx, 0, paraZ(sx) - 0.16), V(sx, 9.3, paraZ(sx) - 0.16), 0.13), rimGlow);
  for (const x of [-20, -10, 0, 10, 20]) {
    b.add(beamGeo(V(x, 8.6, paraZ(x) + 0.3), V(x, 0, paraZ(x) + 6.5), 0.24), rimSteel);
    b.add(beamGeo(V(x, 4.6, paraZ(x) + 0.3), V(x, 0, paraZ(x) + 5), 0.16), iron);
    ubox(b, colMat("#8d9296"), x - 0.5, x + 0.5, 0, 0.35, paraZ(x) + 6, paraZ(x) + 7);
  }
  // ---- twin feed horns (aluminium funnels side by side, z=+6 per story cameras; cast figures here)
  for (const hx of [-0.8, 0.8]) {
    const funnel = meshOf(new THREE.CylinderGeometry(0.88, 0.2, 1.6, 20, 1, true).rotateX(Math.PI / 2),
      lam("hornAlu", () => ({ color: "#ccd4da", emissive: "#333c44", emissiveIntensity: 0.4, side: THREE.DoubleSide })),
      hx, 2.3, 6, true, true);
    const throat = meshOf(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 12).rotateX(Math.PI / 2), steel, hx, 2.3, 5.0);
    const feedRod = meshOf(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6).rotateX(Math.PI / 2), iron, hx, 2.3, 6.1);
    const feedTip = meshOf(new THREE.SphereGeometry(0.11, 10, 8), alu, hx, 2.3, 6.62);
    group.add(funnel, throat, feedRod, feedTip);
    for (const [lx, lz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]] as const)
      b.add(beamGeo(V(hx + lx, 0.12, 5.6 + lz), V(hx + lx * 0.4, 1.95, 5.6 + lz * 0.4), 0.11), steel);
  }
  b.add(beamGeo(V(-1.7, 1.95, 5.6), V(1.7, 1.95, 5.6), 0.16), steel);
  b.add(beamGeo(V(-1.7, 0.9, 4.9), V(1.7, 0.9, 4.9), 0.1), iron);
  ubox(b, colMat("#6e7a72"), -0.55, 0.55, 0.12, 1.0, 4.55, 5.35); // receiver equipment box
  // cable run horns -> equipment building (sagging tube)
  const cablePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    cablePts.push(V(0.8 + u * 8.6, 1.6 - Math.sin(u * Math.PI) * 0.55 + u * 0.7, 5.2 + u * 6.4));
  }
  b.add(tubeGeo(cablePts, 0.05, 0.05), iron);
  // ---- equipment building near the feed (screen edge, shot 2 last key), warm windows
  const bld = new THREE.Group();
  bld.position.set(11.5, 0, 12.6);
  const bb = new Batch();
  const siding = lam("siding", () => ({ map: rep(sidingTex(), 2, 1), color: "#d8d2c2" }));
  bb.add(boxGeo(V(-2.3, 0, -3.2), V(2.3, 3.2, 3.2), 2.2), siding);
  bb.add(boxGeo(V(-2.7, 3.2, -3.6), V(2.7, 3.5, 3.6), 2.2), colMat("#5e4a3c")); // roof slab
  bb.add(boxGeo(V(-2.9, -0.05, -3.8), V(2.9, 0.14, 3.8)), colMat("#979da0"));   // concrete pad
  ubox(bb, colMat("#4c5a52"), -2.42, -2.28, 0.1, 2.15, 1.55, 2.45);            // door (-x face)
  ubox(bb, iron, -2.46, -2.4, 1.0, 1.08, 1.68, 1.76);                          // handle
  for (const wz of [-2.1, -0.4]) {                                              // window frames
    ubox(bb, colMat("#e2dccb"), -2.4, -2.3, 1.25, 2.55, wz - 0.62, wz + 0.62);
    ubox(bb, iron, -2.44, -2.4, 1.86, 1.94, wz - 0.62, wz + 0.62);
  }
  ubox(bb, steel, 1.4, 1.9, 3.5, 4.1, -2.6, -2.1);                             // roof vent
  bb.add(sparGeo(V(1.8, 3.5, 2.6), V(1.8, 7.6, 2.6), 0.05, 0.03, 6), iron);    // antenna mast
  bb.add(beamGeo(V(1.8, 7.0, 1.9), V(1.8, 7.0, 3.3), 0.04), iron);
  bb.add(beamGeo(V(1.8, 6.4, 2.05), V(1.8, 6.4, 3.15), 0.04), iron);
  bb.build(bld);
  const windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.18, 0.52) });
  for (const wz of [-2.1, -0.4]) {
    const win = meshOf(new THREE.PlaneGeometry(1.12, 1.18), windowMat, -2.42, 1.9, wz, false, false);
    win.rotation.y = -Math.PI / 2;
    bld.add(win);
  }
  // printout strip emerging in the near window (shot 2 beat, world scales it)
  const windowPaper = meshOf(new THREE.PlaneGeometry(0.52, 0.8).translate(0, -0.4, 0),
    lam("windowPaper", () => ({ map: paperTex(), emissive: "#6e6858", emissiveIntensity: 0.5 })), -2.46, 2.42, -0.4, false, false);
  windowPaper.rotation.y = -Math.PI / 2;
  windowPaper.scale.y = 0.05;
  bld.add(windowPaper);
  const beaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.2, 0.16) });
  bld.add(meshOf(new THREE.SphereGeometry(0.09, 10, 8), beaconMat, 1.8, 7.68, 2.6, false, false));
  // crates + barrels by the building
  ubox(b, woodMat("#a07a4e"), 8.2, 9.1, 0, 0.9, 15.6, 16.5);
  ubox(b, woodMat("#8a6844"), 8.35, 9.0, 0.9, 1.55, 15.75, 16.4);
  for (const [bx, bz] of [[8.6, 8.6], [9.4, 8.9]] as const)
    b.add(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 12).translate(bx, 0.46, bz), colMat("#5e6e7a"));
  group.add(bld);
  // ---- perimeter fence (posts instanced, chain-link alphaTest planes, top rail)
  const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.75, 6).translate(0, 0.875, 0);
  const postPos: [number, number][] = [];
  for (let x = -32; x <= 32; x += 4) { postPos.push([x, -20], [x, 20]); }
  for (let z = -16; z <= 16; z += 4) { postPos.push([-32, z], [32, z]); }
  const posts = new THREE.InstancedMesh(postGeo, steel, postPos.length);
  const m4 = new THREE.Matrix4();
  postPos.forEach(([x, z], i) => posts.setMatrixAt(i, m4.makeTranslation(x, 0, z)));
  posts.castShadow = true; posts.frustumCulled = false;
  group.add(posts);
  const linkMat = lam("chainLink", () => ({ map: rep(chainLinkTex(), 32, 1), color: "#c8d2da",
    emissive: "#2c343c", emissiveIntensity: 0.35, side: THREE.DoubleSide, alphaTest: 0.4 }));
  const linkMatS = lam("chainLinkS", () => ({ map: rep(chainLinkTex(), 20, 1), color: "#c8d2da",
    emissive: "#2c343c", emissiveIntensity: 0.35, side: THREE.DoubleSide, alphaTest: 0.4 }));
  for (const [wdt, x, z, ry, mat] of [[64, 0, -20, 0, linkMat], [64, 0, 20, 0, linkMat],
    [40, -32, 0, Math.PI / 2, linkMatS], [40, 32, 0, Math.PI / 2, linkMatS]] as const) {
    const link = meshOf(new THREE.PlaneGeometry(wdt, 1.5), mat, x, 0.85, z, false, false);
    link.rotation.y = ry;
    group.add(link);
  }
  b.add(beamGeo(V(-32, 1.66, -20), V(32, 1.66, -20), 0.05), steel);
  b.add(beamGeo(V(-32, 1.66, 20), V(32, 1.66, 20), 0.05), steel);
  b.add(beamGeo(V(-32, 1.66, -20), V(-32, 1.66, 20), 0.05), steel);
  b.add(beamGeo(V(32, 1.66, -20), V(32, 1.66, 20), 0.05), steel);
  // ---- Ohio trees / bushes / grass tufts (instanced)
  const treeSpots: [number, number, number][] = [];
  for (let i = 0; i < 84; i++) {
    const side = i % 4;
    const u = r() * 2 - 1;
    const d = 40 + r() * 42;
    const x = side === 0 ? d : side === 1 ? -d - 8 : u * 78;
    const z = side === 2 ? 30 + r() * 34 : side === 3 ? -30 - r() * 34 : u * 52;
    if (Math.abs(x) < 37 && Math.abs(z) < 25) continue;
    treeSpots.push([x, z, 0.75 + r() * 0.9]);
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 2.6, 7).translate(0, 1.3, 0),
    colMat("#5a4632"), treeSpots.length);
  const canopies = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.1, 1).translate(0, 4.1, 0), treeMat, treeSpots.length);
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  treeSpots.forEach(([x, z, s], i) => {
    q.setFromEuler(e.set(0, r() * 6.28, 0));
    m4.compose(V(x, 0, z), q, V(s, s * (0.9 + r() * 0.5), s));
    trunks.setMatrixAt(i, m4); canopies.setMatrixAt(i, m4);
  });
  trunks.frustumCulled = canopies.frustumCulled = false;
  canopies.castShadow = true;
  group.add(trunks, canopies);
  const bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 1).translate(0, 0.5, 0), treeMat, 46);
  for (let i = 0; i < 46; i++) {
    const along = r();
    const x = along < 0.5 ? -34 + r() * 68 : (r() > 0.5 ? 33.5 : -33.5);
    const z = along < 0.5 ? (r() > 0.5 ? 21.5 : -21.5) : -19 + r() * 38;
    const s = 0.6 + r() * 1.1;
    q.setFromEuler(e.set(0, r() * 6.28, 0));
    m4.compose(V(x, 0, z), q, V(s, s * 0.75, s));
    bushes.setMatrixAt(i, m4);
  }
  bushes.frustumCulled = false;
  group.add(bushes);
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 0.55, 6).translate(0, 0.26, 0),
    lam("tuft", () => ({ color: "#6e8a58", emissive: "#141f0e", emissiveIntensity: 0.3 })), 260);
  for (let i = 0; i < 260; i++) {
    let x = (r() * 2 - 1) * 36, z = (r() * 2 - 1) * 23;
    if (Math.abs(x) < 30.5 && Math.abs(z) < 14.5) z = Math.sign(z || 1) * (15 + r() * 7);
    const s = 0.7 + r() * 1.2;
    q.setFromEuler(e.set((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3));
    m4.compose(V(x, 0, z), q, V(s, s, s));
    tufts.setMatrixAt(i, m4);
  }
  tufts.frustumCulled = false;
  group.add(tufts);
  // utility poles + sagging wires along the north fence; distant hills, water tower, barn
  for (let x = -36; x <= 36; x += 18) {
    b.add(sparGeo(V(x, 0, -25), V(x, 8.6, -25), 0.14, 0.1, 7), colMat("#4e3f30"));
    b.add(beamGeo(V(x - 1.1, 8.1, -25), V(x + 1.1, 8.1, -25), 0.09), colMat("#4e3f30"));
  }
  for (const wy of [8.25, 7.8]) for (let x = -36; x < 36; x += 18) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(V(x + u * 18, wy - Math.sin(u * Math.PI) * 0.8, -25)); }
    b.add(tubeGeo(pts, 0.025, 0.025), iron);
  }
  const hillMat = colMat("#3d5248");
  for (const [hx, hz, hs] of [[95, -70, 60], [120, 10, 74], [90, 78, 56], [-30, -115, 80], [30, 118, 84], [-95, 60, 62]] as const) {
    const hill = meshOf(new THREE.SphereGeometry(hs, 20, 10), hillMat, hx, -hs * 0.86, hz, false, false);
    group.add(hill);
  }
  // water tower silhouette (east horizon) + red barn
  const tw = new Batch();
  tw.add(new THREE.CylinderGeometry(4.6, 4.6, 5.4, 14).translate(88, 17.5, -52), colMat("#9db4c2"));
  tw.add(new THREE.ConeGeometry(5.0, 2.4, 14).translate(88, 21.4, -52), colMat("#7d94a4"));
  for (const [lx, lz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const)
    tw.add(beamGeo(V(88 + lx, 0, -52 + lz), V(88 + lx * 0.7, 15, -52 + lz * 0.7), 0.32), iron);
  tw.add(boxGeo(V(68, 0, 34), V(78, 5.4, 42)), colMat("#8a4038"));
  tw.add(boxGeo(V(67.6, 5.4, 37.2), V(78.4, 7.6, 38.8)), colMat("#6e342e"));
  tw.build(group, false, false);
  b.build(group);
  return { group, grassMat, treeMat, planeMat, windowMat, beaconMat, windowPaper };
};

// ---------------- 1977 office (OFFICE_X=200, desk top y=1.05, printout centre (200,1.06,0)) ----------------
export type OfficeRig = {
  group: THREE.Group;
  printout: PrintoutRig;
  lampBulbMat: THREE.MeshBasicMaterial; lampGlow: THREE.Sprite;
  printerStrip: THREE.Mesh; printerLightMat: THREE.MeshBasicMaterial;
};
export const buildOffice = (): OfficeRig => {
  const group = new THREE.Group();
  group.position.x = OFFICE_X;
  const b = new Batch();
  const wood = lam("deskTop", () => ({ map: deskWoodTex(), color: "#b08c62" }));
  const woodDark = woodMat("#6e4f30");
  const cream = colMat("#d8d0ba"), greyMetal = colMat("#8d9296"), darkMetal = colMat("#4a4e52");
  // floor + rug + walls (open on camera side -x, no ceiling over the lens)
  const floor = meshOf(new THREE.PlaneGeometry(11, 10.4).rotateX(-Math.PI / 2),
    lam("linoleum", () => ({ map: rep(linoleumTex(), 3, 3), color: "#c4b294" })), 0.9, 0, 0, false, true);
  const rug = meshOf(new THREE.PlaneGeometry(4.6, 4.2).rotateX(-Math.PI / 2), colMat("#7a4a42"), 0.7, 0.012, 0, false, true);
  group.add(floor, rug);
  const wallMat = lam("officeWall", () => ({ map: rep(officeWallTex(), 2, 1), color: "#d4c6a4" }));
  const backWall = meshOf(new THREE.PlaneGeometry(10.4, 3.7), wallMat, 4.7, 1.85, 0, false, true);
  backWall.rotation.y = -Math.PI / 2;
  group.add(backWall);
  for (const sz of [-5.1, 5.1]) {
    const side = meshOf(new THREE.PlaneGeometry(11, 3.7), wallMat, 0.9, 1.85, sz, false, true);
    side.rotation.y = sz < 0 ? 0 : Math.PI;
    group.add(side);
  }
  for (const bx of [1.6, 3.0, 4.4]) ubox(b, woodDark, bx - 0.09, bx + 0.09, 3.42, 3.62, -5.1, 5.1); // ceiling beams
  ubox(b, cream, 4.55, 4.7, 3.55, 3.7, -5.1, 5.1);
  // star chart + blinds window on the back wall (behind Jerry, offset so his head clears them)
  const chart = meshOf(new THREE.PlaneGeometry(1.8, 1.35), lam("chart", () => ({ map: chartTex(), emissive: "#2c3a52", emissiveIntensity: 0.5 })),
    4.62, 2.25, 1.15, false, false);
  chart.rotation.y = -Math.PI / 2;
  const blinds = meshOf(new THREE.PlaneGeometry(1.45, 1.9), lam("blinds", () => ({ map: blindsTex(), emissive: "#3a3f4a", emissiveIntensity: 0.45 })),
    4.62, 2.1, -1.25, false, false);
  blinds.rotation.y = -Math.PI / 2;
  group.add(chart, blinds);
  ubox(b, woodDark, 4.56, 4.66, 1.52, 1.6, 0.18, 2.12);
  ubox(b, woodDark, 4.56, 4.66, 2.9, 2.98, 0.18, 2.12);
  // wall clock (ticks only, no numerals) + corkboard on side wall
  const clock = meshOf(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 24).rotateZ(Math.PI / 2), cream, 4.62, 3.05, -3.1, false, false);
  group.add(clock);
  ubox(b, darkMetal, 4.56, 4.6, 3.03, 3.07, -3.1, -2.88);
  ubox(b, darkMetal, 4.56, 4.6, 3.05, 3.28, -3.12, -3.08);
  ubox(b, colMat("#a8845c"), -0.6, 1.8, 1.35, 2.5, 5.02, 5.1);
  // ---- hero desk: top y=1.05, printout overhangs the near (-x) edge like draped fanfold
  ubox(b, wood, 0.02, 0.78, 0.99, 1.05, -1.3, 1.3);
  ubox(b, woodDark, 0.06, 0.72, 0.9, 0.99, -1.24, 1.24);
  for (const pz of [-1.02, 1.02]) { // drawer pedestals
    ubox(b, wood, 0.08, 0.68, 0.06, 0.9, pz - 0.24, pz + 0.24);
    for (let d = 0; d < 3; d++) {
      ubox(b, woodDark, 0.04, 0.09, 0.16 + d * 0.27, 0.36 + d * 0.27, pz - 0.19, pz + 0.19);
      ubox(b, greyMetal, 0.01, 0.04, 0.24 + d * 0.27, 0.28 + d * 0.27, pz - 0.07, pz + 0.07);
    }
  }
  ubox(b, woodDark, 0.6, 0.72, 0.06, 0.9, -0.78, 0.78); // modesty panel (Jerry side)
  // paper stack propping the far edge of the sheet + fanfold tail across the desk
  ubox(b, lam("paperStack", () => ({ map: paperTex(), color: "#f0ead6" })), 0.36, 0.72, 1.05, 1.27, -0.55, 0.55);
  const tail = meshOf(new THREE.PlaneGeometry(0.62, 1.9).rotateX(-Math.PI / 2),
    lam("paperTail", () => ({ map: rep(paperTex(), 1, 2), color: "#f0ead6" })), 0.42, 1.062, 1.55, false, true);
  tail.rotation.y = 0.12;
  group.add(tail);
  // hero printout sheet, centre (0,1.06,0) local = (200,1.06,0), tilted toward camera (-x)
  const printout = makePrintout();
  const sheetMount = new THREE.Group();
  sheetMount.position.set(0, 1.06, 0);
  sheetMount.rotation.y = -Math.PI / 2;
  const tilt = new THREE.Group();
  tilt.rotation.x = -Math.PI / 2 + 0.58;
  tilt.add(printout.group);
  sheetMount.add(tilt);
  group.add(sheetMount);
  // desk props: red pen, mug, papers, rotary phone, pencil cup
  const pen = meshOf(new THREE.CylinderGeometry(0.012, 0.016, 0.17, 8).rotateZ(Math.PI / 2),
    basic("penRed", () => ({ color: new THREE.Color(0.85, 0.12, 0.12) })), 0.05, 1.075, 0.62, false, false);
  pen.rotation.y = 0.6;
  group.add(pen);
  b.add(new THREE.CylinderGeometry(0.05, 0.042, 0.1, 14).translate(0.08, 1.1, 0.98), colMat("#b84a3c"));
  ubox(b, lam("deskPapers", () => ({ map: paperTex(), color: "#eee8d4" })), 0.02, 0.42, 1.05, 1.085, -1.22, -0.84);
  ubox(b, colMat("#2e2a26"), 0.32, 0.62, 1.05, 1.17, -1.12, -0.86);            // phone body
  b.add(new THREE.TorusGeometry(0.09, 0.028, 8, 14, Math.PI).rotateY(Math.PI / 2).translate(0.47, 1.19, -0.99), colMat("#2e2a26"));
  b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.11, 12).translate(0.55, 1.105, 0.95), colMat("#4c6e8a"));
  for (let i = 0; i < 4; i++)
    b.add(sparGeo(V(0.55, 1.12, 0.95), V(0.52 + i * 0.02, 1.32, 0.92 + i * 0.018), 0.006, 0.004, 5),
      colMat(["#c8a03c", "#b84a3c", "#3c6e8a", "#4c7a4c"][i]));
  // ---- desk lamp (foreground, shot 3): green enamel shade, warm bulb + glow sprite
  const lampBase = meshOf(new THREE.CylinderGeometry(0.11, 0.13, 0.04, 16), darkMetal, 0.1, 1.07, -1.05);
  const lampArm = meshOf(sparGeo(V(0.1, 1.09, -1.05), V(0.2, 1.52, -1.0), 0.018, 0.018, 8), darkMetal);
  const lampShade = meshOf(new THREE.ConeGeometry(0.17, 0.2, 20, 1, true),
    lam("lampShade", () => ({ color: "#2e5c4a", emissive: "#12362a", emissiveIntensity: 0.5, side: THREE.DoubleSide })),
    0.24, 1.56, -0.99);
  lampShade.rotation.z = 0.5;
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.8) });
  const bulb = meshOf(new THREE.SphereGeometry(0.045, 12, 10), lampBulbMat, 0.28, 1.5, -0.99, false, false);
  const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(1.5, 0.95, 0.45),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lampGlow.position.set(0.28, 1.5, -0.99);
  lampGlow.scale.setScalar(0.85);
  group.add(lampBase, lampArm, lampShade, bulb, lampGlow);
  // ---- colleague desks (cast anchors (201.7,-1.7) / (201.55,1.85)): small desks + chairs, keep clear
  const colleagueDesk = (cx: number, cz: number, withLamp: boolean) => {
    ubox(b, wood, cx - 0.4, cx + 0.4, 0.72, 0.78, cz - 0.78, cz + 0.78);
    for (const [lx, lz] of [[-0.34, -0.7], [-0.34, 0.7], [0.34, -0.7], [0.34, 0.7]] as const)
      ubox(b, woodDark, cx + lx - 0.03, cx + lx + 0.03, 0, 0.72, cz + lz - 0.03, cz + lz + 0.03);
    ubox(b, lam("colPapers", () => ({ map: paperTex(), color: "#eee8d4" })), cx - 0.28, cx + 0.24, 0.78, 0.83, cz - 0.4, cz + 0.25);
    b.add(new THREE.CylinderGeometry(0.045, 0.04, 0.09, 12).translate(cx + 0.18, 0.825, cz + 0.55), colMat("#4c6e8a"));
    if (withLamp) {
      b.add(sparGeo(V(cx + 0.25, 0.78, cz - 0.6), V(cx + 0.12, 1.18, cz - 0.55), 0.014, 0.014, 6), darkMetal);
      b.add(new THREE.ConeGeometry(0.12, 0.14, 16, 1, true).translate(cx + 0.1, 1.22, cz - 0.54),
        lam("lampShade2", () => ({ color: "#2e5c4a", emissive: "#1d4a38", emissiveIntensity: 0.7, side: THREE.DoubleSide })));
    }
    // chair behind (+x side, colleague faces -x/camera)
    ubox(b, woodDark, cx + 0.62, cx + 1.06, 0.44, 0.5, cz - 0.24, cz + 0.24);
    ubox(b, woodDark, cx + 1.0, cx + 1.08, 0.5, 1.02, cz - 0.24, cz + 0.24);
    for (const [lx, lz] of [[0.66, -0.2], [0.66, 0.2], [1.02, -0.2], [1.02, 0.2]] as const)
      ubox(b, darkMetal, cx + lx - 0.025, cx + lx + 0.025, 0, 0.44, cz + lz - 0.025, cz + lz + 0.025);
  };
  colleagueDesk(1.7, -1.7, true);
  colleagueDesk(1.55, 1.85, false);
  // Jerry's chair, offset in z so it never intersects him at the desk
  ubox(b, woodDark, 1.05, 1.5, 0.46, 0.52, 0.68, 1.16);
  ubox(b, woodDark, 1.44, 1.52, 0.52, 1.08, 0.68, 1.16);
  for (const [lx, lz] of [[1.1, 0.74], [1.1, 1.1], [1.46, 0.74], [1.46, 1.1]] as const)
    ubox(b, darkMetal, lx - 0.025, lx + 0.025, 0, 0.46, lz - 0.025, lz + 0.025);
  // ---- IBM-era line printer (back corner): cabinet, cover, fanfold strip emerging, output stack
  const printer = new THREE.Group();
  printer.position.set(3.35, 0, -3.45);
  printer.rotation.y = 0.5;
  const pb = new Batch();
  pb.add(boxGeo(V(-0.48, 0.08, -0.62), V(0.48, 1.02, 0.62)), cream);
  pb.add(boxGeo(V(-0.52, 1.02, -0.66), V(0.52, 1.14, 0.66)), colMat("#6e7a80"));
  pb.add(boxGeo(V(-0.4, 0.86, -0.5), V(-0.46, 0.98, 0.1)), darkMetal);        // control panel
  ubox(pb, darkMetal, -0.5, 0.5, 0, 0.08, -0.64, 0.64);
  for (const [lx, lz] of [[-0.4, -0.54], [-0.4, 0.54], [0.4, -0.54], [0.4, 0.54]] as const)
    pb.add(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10).translate(lx, 0.04, lz), darkMetal);
  ubox(pb, lam("printerStack", () => ({ map: paperTex(), color: "#eee8d4" })), -0.95, -0.55, 0.1, 0.62, -0.42, 0.42);
  pb.build(printer);
  const printerLightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 0.5) });
  for (let i = 0; i < 3; i++)
    printer.add(meshOf(new THREE.SphereGeometry(0.022, 8, 6), i === 0 ? printerLightMat : darkMetal,
      -0.47, 0.92, -0.38 + i * 0.14, false, false));
  const printerStrip = meshOf(new THREE.PlaneGeometry(0.86, 1.15, 1, 8),
    lam("printerStrip", () => ({ map: rep(paperTex(), 1, 1.6), color: "#f2ecd8", side: THREE.DoubleSide })),
    0, 1.32, 0, false, false);
  { // curl the strip as it feeds out of the slot
    const p = printerStrip.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), u = (y + 0.575) / 1.15;
      p.setZ(i, -Math.sin(u * 1.9) * 0.34);
      p.setY(i, y - u * u * 0.22);
    }
    printerStrip.geometry.computeVertexNormals();
  }
  printerStrip.rotation.y = Math.PI / 2;
  printer.add(printerStrip);
  group.add(printer);
  // filing cabinets + shelves with binders + plant (back wall / corners, clear of colleague desks)
  for (const cz of [2.9, 3.75]) {
    ubox(b, greyMetal, 4.02, 4.62, 0, 1.42, cz - 0.4, cz + 0.4);
    for (let d = 0; d < 4; d++) {
      ubox(b, darkMetal, 3.98, 4.02, 0.14 + d * 0.34, 0.4 + d * 0.34, cz - 0.34, cz + 0.34);
      ubox(b, cream, 3.96, 3.99, 0.24 + d * 0.34, 0.3 + d * 0.34, cz - 0.08, cz + 0.08);
    }
  }
  ubox(b, lam("cabinetPapers", () => ({ map: paperTex(), color: "#eee8d4" })), 4.1, 4.55, 1.42, 1.58, 2.6, 3.2);
  const binderCols = ["#7a3c34", "#34506e", "#3c6248", "#8a6e34", "#5c4468", "#74604a"];
  const rr = rng(42);
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 0.55 + shelf * 0.62;
    ubox(b, woodDark, 4.28, 4.66, sy, sy + 0.05, -4.7, -3.1);
    let z = -4.62;
    while (z < -3.25) {
      const wdt = 0.06 + rr() * 0.07;
      ubox(b, colMat(binderCols[Math.floor(rr() * binderCols.length)]), 4.34, 4.62, sy + 0.05, sy + 0.48 + rr() * 0.08, z, z + wdt);
      z += wdt + 0.012;
    }
  }
  ubox(b, woodDark, 4.28, 4.66, 0, 2.42, -4.74, -4.66);
  ubox(b, woodDark, 4.28, 4.66, 0, 2.42, -3.14, -3.06);
  b.add(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 12).translate(3.9, 0.17, 4.55), colMat("#a85c3c"));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add(sparGeo(V(3.9, 0.34, 4.55), V(3.9 + Math.cos(a) * 0.34, 0.95 + (i % 3) * 0.14, 4.55 + Math.sin(a) * 0.34), 0.03, 0.012, 5),
      colMat("#3c6248"));
  }
  b.build(group);
  return { group, printout, lampBulbMat, lampGlow, printerStrip, printerLightMat };
};

// ---------------- intensity graph (GRAPH_X=300, bars along z span 5.9, baseline y=0, U peak 6.5) ----------------
export const GRAPH_CHARS = "6EQUJ5";
export const GRAPH_LEVELS = [6, 14, 26, 30, 19, 5]; // intensity units; U = 30x the ~1-unit baseline noise
export type GraphRig = {
  group: THREE.Group;
  setBars: (levels: number[], glow: number, signP: number, t: number) => void;
};
export const buildGraph = (): GraphRig => {
  const group = new THREE.Group();
  group.position.x = GRAPH_X;
  // dark void floor: disc + faint rings + baseline rail
  const floor = meshOf(new THREE.CircleGeometry(11, 40).rotateX(-Math.PI / 2),
    lam("graphFloor", () => ({ color: "#101c2c", emissive: "#060c16", emissiveIntensity: 0.6 })), 0, -0.02, 0, false, true);
  group.add(floor);
  const b = new Batch();
  for (const rad of [3.2, 5.4, 7.8]) {
    const ring = new THREE.TorusGeometry(rad, 0.022, 6, 72).rotateX(Math.PI / 2).translate(0, 0.01, 0);
    b.add(ring, basic("graphRing", () => ({ color: new THREE.Color(0.12, 0.4, 0.62), transparent: true, opacity: 0.55 })));
  }
  ubox(b, colMat("#2c3e54"), -0.75, 0.75, 0, 0.1, -3.75, 3.75); // baseline rail
  b.build(group, false, false);
  const barCols = ["#3c8ac8", "#3ca8c8", "#3cc8b8", "#ffd76a", "#3cc8b8", "#3c8ac8"];
  const bars: THREE.Mesh[] = [], caps: THREE.Mesh[] = [], labels: THREE.Mesh[] = [];
  const barGeo = new THREE.BoxGeometry(0.92, 1, 0.86).translate(0, 0.5, 0);
  for (let i = 0; i < 6; i++) {
    const z = -2.95 + i * 1.18; // span 5.9: outer labels stay inside the 9:16 frame
    const mat = twoTone(new THREE.MeshLambertMaterial({ color: barCols[i],
      emissive: barCols[i], emissiveIntensity: 0.55 }));
    const bar = meshOf(barGeo, mat, 0, 0.1, z, true, false);
    bar.scale.y = 0.001;
    const cap = meshOf(new THREE.BoxGeometry(1.0, 0.09, 0.94),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.5, 1.9) }), 0, 0.15, z, false, false);
    const label = meshOf(new THREE.PlaneGeometry(0.98, 0.98),
      new THREE.MeshBasicMaterial({ map: glyphTex(GRAPH_CHARS[i]), transparent: true, depthWrite: false, opacity: 0 }),
      -0.62, 0.78, z, false, false);
    label.rotation.y = -Math.PI / 2;
    label.renderOrder = 3;
    bars.push(bar); caps.push(cap); labels.push(label);
    group.add(bar, cap, label);
  }
  // "30x" diegetic sign above the U bar (z=0.59), kept low enough to stay in frame, halo behind
  const signGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
    color: new THREE.Color(0.45, 0.85, 1.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  signGlow.position.set(-0.5, 7.18, 0.59);
  signGlow.scale.set(3.4, 2.0, 1);
  group.add(signGlow);
  const sign = meshOf(new THREE.PlaneGeometry(1.85, 0.93),
    new THREE.MeshBasicMaterial({ map: glyphTex("30x"), transparent: true, depthWrite: false, opacity: 0 }),
    -0.7, 7.18, 0.59, false, false);
  sign.rotation.y = -Math.PI / 2;
  sign.renderOrder = 3;
  group.add(sign);
  // baseline noise ticks (instanced, jittered in setBars): ~1 unit tall vs U at 30
  const NOISE_N = 56;
  const noise = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 1, 0.16).translate(0, 0.5, 0),
    lam("noiseTick", () => ({ color: "#4c7a9e", emissive: "#1d3a52", emissiveIntensity: 0.7 })), NOISE_N);
  noise.frustumCulled = false;
  group.add(noise);
  const m4 = new THREE.Matrix4(), rr = rng(72);
  const noiseSeed = Array.from({ length: NOISE_N }, () => ({ z: -3.65 + rr() * 7.3, x: -0.45 + rr() * 0.9, ph: rr() * 6.28 }));
  const setBars = (levels: number[], glow: number, signP: number, t: number) => {
    for (let i = 0; i < 6; i++) {
      const h = Math.max(0.001, levels[i] * (6.5 / 30));
      bars[i].scale.y = h;
      caps[i].position.y = 0.1 + h + 0.045;
      const capMat = caps[i].material as THREE.MeshBasicMaterial;
      const hot = i === 3 ? 1 + glow * 1.6 : 0.75 + glow * 0.5;
      capMat.color.setRGB(0.55 * hot, (i === 3 ? 1.25 : 1.35) * hot, (i === 3 ? 0.45 : 1.7) * hot);
      (labels[i].material as THREE.MeshBasicMaterial).opacity = clamp01(levels[i] / 2.5) * 0.98;
      labels[i].position.y = 0.78;
    }
    const sp = clamp01(signP);
    (sign.material as THREE.MeshBasicMaterial).opacity = sp;
    signGlow.material.opacity = sp * 0.55;
    const ss = 0.7 + 0.3 * sp;
    sign.scale.set(ss, ss, 1);
    sign.visible = sp > 0.01;
    noiseSeed.forEach((n, i) => {
      const h = 0.12 + 0.2 * (0.5 + 0.5 * Math.sin(t * 7 + n.ph * 3)) * (1 - glow * 0.35);
      m4.makeScale(1, h, 1).setPosition(n.x, 0.1, n.z);
      noise.setMatrixAt(i, m4);
    });
    noise.instanceMatrix.needsUpdate = true;
  };
  setBars([0, 0, 0, 0, 0, 0], 0, 0, 0);
  return { group, setBars };
};

// ---------------- hydrogen cosmos (atom (400,3.1,0), wave ribbon, galaxy +x) ----------------
export type CosmosRig = {
  group: THREE.Group; atom: THREE.Group; electron: THREE.Object3D; electronGlow: THREE.Sprite;
  ribbons: THREE.Mesh[]; galaxyMat: THREE.SpriteMaterial; questionMat: THREE.PointsMaterial;
};
export const buildCosmos = (): CosmosRig => {
  const group = new THREE.Group();
  group.position.x = COSMOS_X;
  const atom = new THREE.Group();
  atom.position.set(0, 3.1, 0);
  const protonCols = ["#d84a3c", "#f2e2c8", "#d84a3c", "#f2e2c8", "#c83c30"];
  const rr = rng(1420);
  for (let i = 0; i < 5; i++) {
    const s = meshOf(new THREE.SphereGeometry(0.36, 18, 14),
      lam("proton" + i, () => ({ color: protonCols[i], emissive: protonCols[i], emissiveIntensity: 0.28 })),
      (rr() - 0.5) * 0.62, (rr() - 0.5) * 0.62, (rr() - 0.5) * 0.62, false, false);
    atom.add(s);
  }
  const orbitMat = basic("orbit", () => ({ color: new THREE.Color(0.35, 1.1, 1.5), transparent: true, opacity: 0.75 }));
  for (const [rx, rz] of [[0.4, 0.2], [1.25, -0.5], [-0.7, 1.05]] as const) {
    const ring = meshOf(new THREE.TorusGeometry(1.62, 0.02, 6, 72), orbitMat, 0, 0, 0, false, false);
    ring.rotation.set(rx + Math.PI / 2, 0, rz);
    atom.add(ring);
  }
  const electron = new THREE.Group();
  const eBall = meshOf(new THREE.SphereGeometry(0.17, 14, 10),
    basic("electron", () => ({ color: new THREE.Color(0.8, 1.9, 2.6) })), 1.62, 0, 0, false, false);
  const electronGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
    color: new THREE.Color(0.4, 1.2, 1.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  electronGlow.position.set(1.62, 0, 0);
  electronGlow.scale.setScalar(1.15);
  electron.add(eBall, electronGlow);
  electron.rotation.x = Math.PI / 2 + 0.4;
  atom.add(electron);
  group.add(atom);
  // frequency wave ribbons traversing the frame (along z), 1420 diegetic tag
  const ribbons: THREE.Mesh[] = [];
  for (const [phase, op, rad] of [[0, 0.95, 0.055], [1.7, 0.4, 0.04]] as const) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const z = -7 + (14 * i) / 72;
      pts.push(V(-1.6, 1.85 + Math.sin(z * 2.6 + phase) * 0.42, z));
    }
    const ribbon = meshOf(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 144, rad, 6, false),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.5, 2.0), transparent: true, opacity: op }), 0, 0, 0, false, false);
    ribbons.push(ribbon);
    group.add(ribbon);
  }
  const tag = meshOf(new THREE.PlaneGeometry(1.5, 0.75),
    new THREE.MeshBasicMaterial({ map: glyphTex("1420"), transparent: true, depthWrite: false, opacity: 0.9 }),
    -1.9, 1.35, 3.4, false, false);
  tag.rotation.y = -Math.PI / 2;
  group.add(tag);
  // distant galaxy + question-mark of light (civilisation question beat)
  const galaxyMat = new THREE.SpriteMaterial({ map: galaxyTex(), color: new THREE.Color(1.25, 1.18, 1.1),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const galaxy = new THREE.Sprite(galaxyMat);
  galaxy.position.set(26, 6.2, -5);
  galaxy.scale.set(19, 10, 1);
  group.add(galaxy);
  const qPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 26; i++) { // "?" curve in the YZ plane facing camera
    const u = i / 26, a = Math.PI * (0.15 + u * 1.35);
    qPts.push(V(19, 8.6 + Math.sin(a) * 1.25 - u * u * 1.7, 4.6 + Math.cos(a) * 0.95));
  }
  qPts.push(V(19, 5.55, 4.6));
  const qGeo = new THREE.BufferGeometry().setFromPoints(qPts);
  const questionMat = new THREE.PointsMaterial({ map: glowTex(), color: new THREE.Color(1.5, 1.25, 0.75),
    size: 0.6, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  const question = new THREE.Points(qGeo, questionMat);
  question.frustumCulled = false;
  group.add(question);
  return { group, atom, electron, electronGlow, ribbons, galaxyMat, questionMat };
};

// ---------------- cold hydrogen cloud + flare (centre (520,3.2,0), flare +x/+y) ----------------
export type CloudRig = {
  group: THREE.Group; puffMat: THREE.PointsMaterial; coreGlow: THREE.Sprite;
  flare: THREE.Sprite; flareCore: THREE.Sprite; flareCross: THREE.Sprite[]; rings: THREE.Mesh[];
};
export const buildCloud = (): CloudRig => {
  const group = new THREE.Group();
  group.position.x = CLOUD_X;
  const rr = rng(2026);
  const N = 760, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  // clumped masses (not uniform speckle): each clump has its own tone -- dark clumps leave
  // near-black gaps between bright ones, and the flare side (+y/+z, screen top-right) is lit
  const tones = [new THREE.Color("#16283f"), new THREE.Color("#2c4a72"), new THREE.Color("#4a6f9e"),
    new THREE.Color("#7ea6cf"), new THREE.Color("#b9d4ee")];
  const clumps = Array.from({ length: 34 }, () => {
    const u = rr() * 2 - 1, a = rr() * Math.PI * 2, rad = Math.pow(rr(), 0.6);
    const sq = Math.sqrt(1 - u * u);
    return { x: Math.cos(a) * sq * rad * 3.4, y: 3.2 + u * rad * 1.9, z: Math.sin(a) * sq * rad * 4.9,
      tone: tones[Math.min(4, Math.floor(Math.pow(rr(), 1.35) * 5))], spread: 0.75 + rr() * 0.9 };
  });
  const gauss = () => (rr() + rr() + rr() - 1.5) / 1.5;
  const tc = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let x: number, y: number, z: number;
    if (rr() < 0.16) { // diffuse halo wisps around the masses
      const u = rr() * 2 - 1, a = rr() * Math.PI * 2, rad = 0.55 + Math.pow(rr(), 0.7) * 0.6;
      const sq = Math.sqrt(1 - u * u);
      x = Math.cos(a) * sq * rad * 4.6; y = 3.2 + u * rad * 2.6; z = Math.sin(a) * sq * rad * 6.4;
      tc.copy(tones[1 + Math.floor(rr() * 2)]).multiplyScalar(0.55 + rr() * 0.4);
    } else {
      const c = clumps[Math.floor(rr() * clumps.length)];
      x = c.x + gauss() * 1.15 * c.spread; y = c.y + gauss() * 0.68 * c.spread; z = c.z + gauss() * 1.45 * c.spread;
      tc.copy(c.tone).multiplyScalar(0.72 + rr() * 0.55);
    }
    const litK = clamp01(0.5 + ((y - 3.2) / 2.8) * 0.34 + (z / 7) * 0.22); // flare-side rim light
    tc.multiplyScalar(0.62 + 0.78 * litK);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b;
  }
  const puffGeo = new THREE.BufferGeometry();
  puffGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  puffGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const puffMat = new THREE.PointsMaterial({ map: puffTex(), size: 0.95, vertexColors: true, transparent: true,
    opacity: 0.4, depthWrite: false, sizeAttenuation: true });
  const puffs = new THREE.Points(puffGeo, puffMat);
  puffs.frustumCulled = false;
  puffs.renderOrder = 2;
  // dark backing mass behind the puffs: deepens the gaps so the cloud silhouettes against sky
  const backing = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color("#060f1e"),
    transparent: true, opacity: 0.62, depthWrite: false }));
  backing.position.set(2.8, 3.2, 0);
  backing.scale.set(15.5, 8.6, 1);
  group.add(backing, puffs);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
    color: new THREE.Color(0.22, 0.5, 0.95), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.2 }));
  coreGlow.position.set(0, 3.2, 0);
  coreGlow.scale.set(11, 6.4, 1);
  group.add(coreGlow);
  // distant cosmic flare star (+x/+y): core + halo + diffraction cross, brightened by world.ts
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
    color: new THREE.Color(1.25, 0.95, 0.58), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.35 }));
  flare.position.set(11, 6.4, 3.2);
  flare.scale.setScalar(4);
  const flareCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
    color: new THREE.Color(3.4, 2.9, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
  flareCore.position.copy(flare.position);
  flareCore.scale.setScalar(1.0);
  const flareCross: THREE.Sprite[] = [];
  for (const [sx, sy] of [[6, 0.3], [0.3, 6]] as const) { // diffraction spikes (screen-aligned)
    const spike = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
      color: new THREE.Color(1.7, 1.35, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
    spike.position.copy(flare.position);
    spike.scale.set(sx, sy, 1);
    flareCross.push(spike);
  }
  group.add(flare, flareCore, ...flareCross);
  // radio-bright rings expanding from the cloud when the flare hits (tentative, fade out)
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = meshOf(new THREE.TorusGeometry(1, 0.011, 6, 72),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.85, 1.35), transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false }), 0, 3.2, 0, false, false);
    ring.rotation.y = Math.PI / 2;
    rings.push(ring);
    group.add(ring);
  }
  return { group, puffMat, coreGlow, flare, flareCore, flareCross, rings };
};

// ---------------- ending sheet (640,2.15,0) facing -x, ~1.35 m wide, ink complete ----------------
export type EndingRig = { group: THREE.Group; printout: PrintoutRig; glow: THREE.Sprite };
export const buildEnding = (): EndingRig => {
  const group = new THREE.Group();
  group.position.set(END_X, 2.15, 0);
  const printout = makePrintout(true);
  printout.setInk(1, 1);
  const mount = new THREE.Group();
  mount.rotation.y = -Math.PI / 2;
  mount.scale.setScalar(0.9); // 1.5 m sheet -> 1.35 m wide, readable through the pull-back
  const tilt = new THREE.Group();
  tilt.rotation.x = -0.07;
  tilt.rotation.z = 0.035;
  tilt.add(printout.group);
  mount.add(tilt);
  group.add(mount);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
    color: new THREE.Color(0.9, 0.82, 0.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5 }));
  glow.position.set(0.35, 0, 0); // behind the sheet: halo spills round the edges, text stays crisp
  glow.scale.set(4.1, 2.9, 1);
  group.add(glow);
  return { group, printout, glow };
};

// ---------------- foreground prop helpers (kit compat; no GLB kit in this reel) ----------------
export const prop = (b: Batch, _kit: Kit, name: string, x: number, y: number, z: number, h: number, yaw = 0) => {
  const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(1, 1, 1));
  if (name === "crate") ubox(b, woodMat("#a07a4e"), -h / 2, h / 2, 0, h, -h / 2, h / 2, m);
  else if (name === "barrel") b.add(new THREE.CylinderGeometry(h * 0.34, h * 0.34, h, 12).translate(0, h / 2, 0), colMat("#5e6e7a"), m);
  else if (name === "lantern") {
    b.add(new THREE.CylinderGeometry(0.04, 0.06, h, 8).translate(0, h / 2, 0), ironMat(), m);
    ubox(b, lanternGlowMat(), -0.13, 0.13, h - 0.05, h + 0.3, -0.13, 0.13, m);
  } else if (name === "truss") {
    b.add(beamGeo(V(0, 0, 0), V(0, h, 0), 0.14), steelMat(), m);
    b.add(beamGeo(V(0, 0, 0), V(0.7, h * 0.8, 0), 0.1), steelMat(), m);
    b.add(beamGeo(V(0, h * 0.45, 0), V(0.42, h * 0.45, 0), 0.08), steelMat(), m);
  }
};
export const kitClone = (_kit: Kit, name: string, h: number): THREE.Object3D | null => {
  if (!["barrel", "crate", "lantern", "truss"].includes(name)) return null;
  const b = new Batch(), grp = new THREE.Group();
  prop(b, {}, name, 0, 0, 0, h, 0);
  b.build(grp, false);
  grp.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.matrixAutoUpdate = true; });
  return grp;
};
