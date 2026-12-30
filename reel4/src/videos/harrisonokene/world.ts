// The whole place as one three.js scene for Harrison Okene (reel4, 104 s / 3120 f):
// underwater wreck (shots 1, 7, 8, 10a), Nigeria sea + exterior capsize (2, 3), air-pocket cabin
// + cold dark + waiting (4-6), rescue control room (9), decompression chamber (10b), dawn
// rescue deck (11), and the cast. update(id, f, cam, scene) is a pure
// function of (id, f) via story signalState/camAt; each set rig poses from the same state.
// No GLB kit: loadKit() resolves {} and everything is procedural (build.ts/paint.ts).
import * as THREE from "three";
import { V, Kit, buildWreck, buildSea, buildCabin, buildControl, buildChamber, buildEnding,
  WreckRig, SeaRig, CabinRig, ControlRig, ChamberRig, EndingRig, normState, PoseState } from "./build";
import { ctex, glowTex } from "./paint";
import { LIGHTS, LOOK, LightPreset, LightName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, Stage, Place, FxPlace, CamInfo } from "./cast";
import { FPS, SHOTS, camAt, signalState, ShotDef } from "./story";

export const loadKit = (): Promise<Kit> => Promise.resolve({});

const discTex = () => ctex("okSunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.82, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const lerpC = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
const lerp3 = (a: readonly number[], b: readonly number[], k: number): [number, number, number] =>
  [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** blend two light presets (capsize flood -> teal, waiting day/night cycle) */
const blendPreset = (A: LightPreset, B: LightPreset, k: number): LightPreset => k <= 0.001 ? A : {
  ...A,
  lit: lerp3(A.lit, B.lit, k), shade: lerp3(A.shade, B.shade, k), lift: lerp3(A.lift, B.lift, k),
  charTint: lerp3(A.charTint, B.charTint, k), sideTint: lerp3(A.sideTint, B.sideTint, k),
  fog: "#" + lerpC(A.fog, B.fog, k).getHexString(),
  sunCol: "#" + lerpC(A.sunCol, B.sunCol, k).getHexString(),
  sky: "#" + lerpC(A.sky, B.sky, k).getHexString(),
  ground: "#" + lerpC(A.ground, B.ground, k).getHexString(),
  sunI: A.sunI + (B.sunI - A.sunI) * k, hemiI: A.hemiI + (B.hemiI - A.hemiI) * k,
  fogNear: A.fogNear + (B.fogNear - A.fogNear) * k, fogFar: A.fogFar + (B.fogFar - A.fogFar) * k,
  charShade: A.charShade + (B.charShade - A.charShade) * k,
};

/** which set each shot lives in (story contract: 1 hook wreck, 2 sea, 3 exterior capsize sea,
 *  4-6 cabin, 7-8 wreck search/light-pass, 9 control, 10 wreck extraction -> chamber at 87 s,
 *  11 dawn deck) */
type SetName = "wreck" | "sea" | "cabin" | "control" | "chamber" | "ending";
const SET_OF: Record<number, SetName> = {
  1: "wreck", 2: "sea", 3: "sea", 4: "cabin", 5: "cabin", 6: "cabin",
  7: "wreck", 8: "wreck", 9: "control", 10: "wreck", 11: "ending",
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#0d3d44", 7, 46);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private wreck: WreckRig; private sea: SeaRig; private cabin: CabinRig;
  private control: ControlRig; private chamber: ChamberRig; private ending: EndingRig;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit = {}) {
    const R = this.root;
    // ---- sky/water dome (gradient follows the camera; teal underwater, blue day, gold ending) ----
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 140.0; gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(920, 40, 20), this.skyMat);
    this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), fog: false, depthWrite: false, transparent: true }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), fog: false, depthWrite: false,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -7; this.sunHalo.renderOrder = -7;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    // ---- lights ----
    this.hemi = new THREE.HemisphereLight("#3d7a80", "#16281f", 0.55);
    this.sun = new THREE.DirectionalLight("#7fd4d8", 1.7);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.fill = new THREE.DirectionalLight("#9fd8d4", 0);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    // ---- sets ----
    this.wreck = buildWreck();
    this.sea = buildSea();
    this.cabin = buildCabin();
    this.control = buildControl();
    this.chamber = buildChamber();
    this.ending = buildEnding();
    R.add(this.wreck.group, this.sea.group, this.cabin.group,
      this.control.group, this.chamber.group, this.ending.group);
    // transparent basic/points/sprite materials never take world ink (quad edges would outline):
    // torch cones, water, caustics, bubbles, marine snow, glows all stay ink-free
    R.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Sprite).isSprite) return;
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (mat && mat.transparent && (mat instanceof THREE.MeshBasicMaterial || mat instanceof THREE.PointsMaterial
        || mat instanceof THREE.SpriteMaterial)) o.layers.set(NOINK);
    });
  }

  /** camera-relative key light, frozen per shot (az/el from LIGHTS, turned from the shot's mean view) */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene): THREE.Vector3 {
    const t = f / FPS;
    const shot = SHOTS[id - 1] ?? SHOTS[SHOTS.length - 1];
    const rawState = signalState(id, t);
    const state = normState(rawState as PoseState);
    const light = shot.light as LightName;
    const setName: SetName = id === 10 && t >= 87 ? "chamber" : SET_OF[id] ?? "wreck";
    const interior = setName === "cabin" || setName === "control" || setName === "chamber";
    const underwater = setName === "wreck";
    // preset blends driven by story state: the capsize sinks from storm into teal dark with
    // flood; the air pocket keeps a lamp-warm floor; waiting breathes with dayFrac daylight
    let L = LIGHTS[light];
    const look = LOOK[light];
    if (id === 3) {
      L = blendPreset(L, LIGHTS.night, state.flood * 0.82);
    } else if (id === 4) {
      L = blendPreset(L, LIGHTS.warm, 0.2);
    } else if (id === 5) {
      L = blendPreset(L, LIGHTS.graph, 0.45); // cold dark close-up
    } else if (id === 6) {
      const daylight = Math.max(0, Math.sin(Math.max(0, Math.min(1, state.dayFrac)) * Math.PI));
      L = blendPreset(L, LIGHTS.warm, 0.12 + 0.42 * daylight);
    }
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.12; cam.far = 1900; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const sunDir = this.shotSun(id, shot, LIGHTS[light]);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol);
    this.sun.intensity = L.sunI;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 11, 64);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const shc = this.sun.shadow.camera;
    shc.left = -Rr; shc.right = Rr; shc.top = Rr; shc.bottom = -Rr; shc.near = 40; shc.far = 560; shc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 16);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit);
    TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...look.bounce); TONE.uSat.value = look.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky/water dome, fog (= horizon / water colour), sun disc, surface tints ----
    const su = this.skyMat.uniforms;
    look.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = look.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    this.sky.visible = !interior;
    this.fog.color.copy(untone(L.fog, new THREE.Color()));
    this.fog.near = L.fogNear;
    this.fog.far = underwater ? L.fogFar * (0.72 + 0.38 * state.torch) : L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showDisc = !interior && !underwater && LIGHTS[light].sunDisc !== "#000000";
    this.sunDisc.visible = this.sunHalo.visible = showDisc;
    if (showDisc) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 850);
      const discR = light === "final" ? 30 : 20;
      this.sunDisc.scale.setScalar(discR * 2);
      this.sunHalo.position.copy(this.sunDisc.position);
      this.sunHalo.scale.setScalar(light === "final" ? 320 : 210);
      (this.sunDisc.material as THREE.SpriteMaterial).color.set(LIGHTS[light].sunDisc).multiplyScalar(2.6);
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(LIGHTS[light].sunDisc).multiplyScalar(0.5);
    }
    this.sea.seaMat.color.set(look.sea);
    this.ending.seaMat.color.set(look.sea);
    this.wreck.bedMat.color.set(look.bed);
    this.wreck.hullMat.color.set(look.hull);
    this.sea.hullMat.color.set(look.hull);
    this.ending.hullMat.color.set(look.hull);
    // ---- set visibility + pose (only the live set is posed; crossfade layers each own a World) ----
    this.wreck.group.visible = setName === "wreck";
    this.sea.group.visible = setName === "sea";
    this.cabin.group.visible = setName === "cabin";
    this.control.group.visible = setName === "control";
    this.chamber.group.visible = setName === "chamber";
    this.ending.group.visible = setName === "ending";
    if (this.wreck.group.visible) this.wreck.pose(state, t);
    if (this.sea.group.visible) this.sea.pose(state, t);
    if (this.cabin.group.visible) this.cabin.pose(state, t);
    if (this.control.group.visible) this.control.pose(state, t);
    if (this.chamber.group.visible) this.chamber.pose(state, t);
    if (this.ending.group.visible) this.ending.pose(state, t);
    // ---- cast (bean characters via stage(); world only places the cards) ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const camInfo: CamInfo = { pos: cam.position, right, sun: sunDir };
    const st: Stage = stage(id, t, rawState, camInfo);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places as Place[]) {
      const s2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * s2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, kk] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, kk, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -s2 : s2, s2, s2);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx as FxPlace[]) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
