// The whole place as one three.js scene: Big Ear field under a starfield/Milky Way (shots 1/2/8,
// signal pulse rings + illustrative beam, season colour cycle in the search shot), 1977 office with
// hero printout (3/4/5, red circle ink 30.5-32.0 s, Wow! ink 32.1-32.9 s), intensity-graph void (6),
// hydrogen cosmos (7), cold cloud + flare (9), ending sheet against stars (10), and the cast.
// update(id, f, cam, scene) is a pure function of (id, f) via story signalState/camAt.
// No GLB kit: loadKit() resolves {}.
import * as THREE from "three";
import { V, Kit, buildBigEar, buildOffice, buildGraph, buildCosmos, buildCloud, buildEnding,
  BigEarRig, OfficeRig, GraphRig, CosmosRig, CloudRig, EndingRig, GRAPH_LEVELS, ANCHORS } from "./build";
import { ctex, milkyWayTex, glowTex, rng } from "./paint";
import { LIGHTS, LOOK, LightPreset, LightName } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, Stage, Place, FxPlace, CamInfo } from "./cast";
import { FPS, SHOTS, camAt, signalState, smooth, clamp01, easeOut, SignalState, ShotDef, EVENTS } from "./story";

export const loadKit = (): Promise<Kit> => Promise.resolve({});

const discTex = () => ctex("wowMoonDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 52, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.82, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const lerpC = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
const lerp3 = (a: readonly number[], b: readonly number[], k: number): [number, number, number] =>
  [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** season keyframes for the search shot (season 0=winter .. 0.62=mid-August .. 1=winter) */
const SEASONS = [
  { s: 0.0, top: "#5d7a9e", hor: "#aebcc6", fog: "#96a6b0", grass: "#b9c2b4", tree: "#5d6a5e", sun: 0.72 },
  { s: 0.25, top: "#3d6aa8", hor: "#a8c4ae", fog: "#92ac9c", grass: "#7fae62", tree: "#4c7a44", sun: 1.0 },
  { s: 0.5, top: "#2e5c9e", hor: "#a4c2d8", fog: "#88a4ba", grass: "#6e9a52", tree: "#3e6e3c", sun: 1.12 },
  { s: 0.75, top: "#44548a", hor: "#d29a5e", fog: "#a28464", grass: "#b08a4e", tree: "#a8642e", sun: 0.92 },
  { s: 1.0, top: "#5d7a9e", hor: "#aebcc6", fog: "#96a6b0", grass: "#b9c2b4", tree: "#5d6a5e", sun: 0.72 },
];
const seasonAt = (s: number) => {
  const x = ((s % 1) + 1) % 1;
  let i = 0;
  while (i < SEASONS.length - 2 && x > SEASONS[i + 1].s) i++;
  const a = SEASONS[i], b = SEASONS[i + 1], k = smooth((x - a.s) / Math.max(0.001, b.s - a.s));
  return {
    top: lerpC(a.top, b.top, k), hor: lerpC(a.hor, b.hor, k), fog: lerpC(a.fog, b.fog, k),
    grass: lerpC(a.grass, b.grass, k), tree: lerpC(a.tree, b.tree, k), sun: a.sun + (b.sun - a.sun) * k,
  };
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private stars: THREE.Points; private starMat: THREE.PointsMaterial;
  private milkyWay: THREE.Mesh; private milkyMat: THREE.MeshBasicMaterial;
  private fog = new THREE.Fog("#14243f", 55, 340);
  private moonDisc: THREE.Sprite; private moonHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private field: BigEarRig; private office: OfficeRig; private graph: GraphRig;
  private cosmos: CosmosRig; private cloud: CloudRig; private ending: EndingRig;
  private beamMats: THREE.MeshBasicMaterial[] = [];
  private rings: THREE.Mesh[] = []; private ringMats: THREE.MeshBasicMaterial[] = [];
  private dropRing: THREE.Mesh; private dropMat: THREE.MeshBasicMaterial;
  private hornGlow: THREE.Sprite;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit = {}) {
    const R = this.root;
    // ---- sky dome + Milky Way + instanced starfield (all follow the camera) ----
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
    this.milkyMat = new THREE.MeshBasicMaterial({ map: milkyWayTex(), transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false });
    this.milkyWay = new THREE.Mesh(new THREE.SphereGeometry(880, 40, 20), this.milkyMat);
    this.milkyWay.rotation.set(0.32, 0.4, 0.62);
    this.milkyWay.renderOrder = -9; this.milkyWay.frustumCulled = false; this.milkyWay.layers.set(NOINK);
    R.add(this.milkyWay);
    const r = rng(6800), N = 3800, spos = new Float32Array(N * 3), scol = new Float32Array(N * 3);
    const starCols = [new THREE.Color("#ffffff"), new THREE.Color("#c8dcff"), new THREE.Color("#ffe6c4"), new THREE.Color("#aebfff")];
    for (let i = 0; i < N; i++) {
      const u = r() * 1.92 - 0.86, a = r() * Math.PI * 2, sq = Math.sqrt(Math.max(0, 1 - u * u));
      spos[i * 3] = Math.cos(a) * sq * 860; spos[i * 3 + 1] = u * 860; spos[i * 3 + 2] = Math.sin(a) * sq * 860;
      const c = starCols[Math.floor(r() * starCols.length)].clone().multiplyScalar(0.75 + Math.pow(r(), 2.0) * 2.1);
      scol[i * 3] = c.r; scol[i * 3 + 1] = c.g; scol[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(spos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(scol, 3));
    this.starMat = new THREE.PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true,
      transparent: true, opacity: 1, depthWrite: false, fog: false });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.stars.renderOrder = -8; this.stars.frustumCulled = false; this.stars.layers.set(NOINK);
    R.add(this.stars);
    this.moonDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), fog: false, depthWrite: false, transparent: true }));
    this.moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), fog: false, depthWrite: false,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.moonDisc.renderOrder = -7; this.moonHalo.renderOrder = -7;
    for (const m of [this.moonDisc, this.moonHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    // ---- lights ----
    this.hemi = new THREE.HemisphereLight("#5d74a8", "#1c2a22", 0.5);
    this.sun = new THREE.DirectionalLight("#b9cfff", 2.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); // CONTRACTS budget
    this.fill = new THREE.DirectionalLight("#9fb8cc", 0);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    // ---- sets ----
    this.field = buildBigEar();
    this.office = buildOffice();
    this.graph = buildGraph();
    this.cosmos = buildCosmos();
    this.cloud = buildCloud();
    this.ending = buildEnding();
    R.add(this.field.group, this.office.group, this.graph.group, this.cosmos.group, this.cloud.group, this.ending.group);
    // transparent basic/points/sprite materials never take world ink (quad edges would outline)
    R.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh && !(o as THREE.Points).isPoints && !(o as THREE.Sprite).isSprite) return;
      const mat = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (mat && mat.transparent && (mat instanceof THREE.MeshBasicMaterial || mat instanceof THREE.PointsMaterial
        || mat instanceof THREE.SpriteMaterial)) o.layers.set(NOINK);
    });
    // ---- illustrative signal beam: sky -> flat reflector -> parabolic -> twin feed horns ----
    const beamPts = [V(-7, 44, -34), V(-2, 18, -24), V(0, 8.6, -16.8), V(0, 6.2, 0), V(0, 5.6, 17.6),
      V(0, 3.6, 11), V(0, 2.35, 6.4)];
    for (const [rad, op] of [[0.075, 0.85], [0.24, 0.22]] as const) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.8, 2.6), transparent: true,
        opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const beam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beamPts), 96, rad, 6, false), mat);
      beam.frustumCulled = false; beam.layers.set(NOINK); beam.renderOrder = 6;
      this.beamMats.push(mat);
      (beam as THREE.Mesh).userData.op = op;
      this.field.group.add(beam);
      this.rings.push(beam); // tracked only for visibility grouping via field
    }
    this.rings.length = 0;
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 1.8, 2.6), transparent: true,
        opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 72), mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(...ANCHORS.horn);
      ring.frustumCulled = false; ring.layers.set(NOINK); ring.renderOrder = 6;
      this.rings.push(ring); this.ringMats.push(mat);
      this.field.group.add(ring);
    }
    this.dropMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.9, 2.7), transparent: true,
      opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.dropRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 72), this.dropMat);
    this.dropRing.rotation.x = Math.PI / 2;
    this.dropRing.frustumCulled = false; this.dropRing.layers.set(NOINK); this.dropRing.renderOrder = 6;
    this.field.group.add(this.dropRing);
    this.hornGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(),
      color: new THREE.Color(0.5, 1.5, 2.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    this.hornGlow.position.set(...ANCHORS.horn);
    this.hornGlow.layers.set(NOINK);
    this.field.group.add(this.hornGlow);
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
    const state: SignalState = signalState(id, t);
    const light = shot.light as LightName;
    // shot 2 blends dusk -> night across the recording glide; everything else is its preset
    const nightK = id === 2 ? smooth((t - 9) / 7) : 0;
    const L0 = LIGHTS[light], L1 = LIGHTS.night, K0 = LOOK[light], K1 = LOOK.night;
    const L: LightPreset = nightK > 0 ? {
      ...L0, lit: lerp3(L0.lit, L1.lit, nightK), shade: lerp3(L0.shade, L1.shade, nightK),
      lift: lerp3(L0.lift, L1.lift, nightK), charTint: lerp3(L0.charTint, L1.charTint, nightK),
      sideTint: lerp3(L0.sideTint, L1.sideTint, nightK),
      fog: "#" + lerpC(L0.fog, L1.fog, nightK).getHexString(),
      sunCol: "#" + lerpC(L0.sunCol, L1.sunCol, nightK).getHexString(),
      sunI: L0.sunI + (L1.sunI - L0.sunI) * nightK, hemiI: L0.hemiI + (L1.hemiI - L0.hemiI) * nightK,
      fogNear: L0.fogNear + (L1.fogNear - L0.fogNear) * nightK, fogFar: L0.fogFar + (L1.fogFar - L0.fogFar) * nightK,
    } : L0;
    const season = id === 8 ? seasonAt(state.season) : null;
    const interior = id >= 3 && id <= 5;
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.12; cam.far = 1900; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig ----
    const sunDir = this.shotSun(id, shot, L0);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol);
    this.sun.intensity = L.sunI * (season ? season.sun : 1);
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 13, 72);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const shc = this.sun.shadow.camera;
    shc.left = -Rr; shc.right = Rr; shc.top = Rr; shc.bottom = -Rr; shc.near = 40; shc.far = 560; shc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 16);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit);
    TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...K0.bounce); TONE.uSat.value = K0.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, stars, Milky Way, fog (= horizon), moon/sun disc, field tints ----
    const su = this.skyMat.uniforms;
    const fogCol = season ? untone("#" + season.fog.getHexString(), new THREE.Color()) : untone(L.fog, new THREE.Color());
    K0.sky.c.forEach((h, i) => {
      if (season) {
        const cMix = i <= 1 ? season.hor : i >= 3 ? season.top : season.hor.clone().lerp(season.top, 0.55);
        untone("#" + cMix.getHexString(), su["c" + i].value);
      } else if (nightK > 0) {
        untone("#" + lerpC(h, K1.sky.c[i], nightK).getHexString(), su["c" + i].value);
      } else untone(h, su["c" + i].value);
    });
    const e = K0.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    this.sky.visible = !interior;
    const starK = interior ? 0 : (K0.star + (K1.star - K0.star) * nightK) * (season ? 0.1 : 1);
    this.stars.visible = this.milkyWay.visible = starK > 0.02;
    if (this.stars.visible) {
      this.stars.position.copy(cam.position);
      this.milkyWay.position.copy(cam.position);
      this.starMat.opacity = starK;
      this.milkyMat.opacity = Math.min(1, starK * 1.05);
    }
    this.fog.color.copy(fogCol);
    this.fog.near = L.fogNear;
    this.fog.far = interior || id === 6 ? L.fogFar : L.fogFar * (1 - 0.42 * state.fog);
    scene.fog = this.fog; scene.background = null;
    const showDisc = !interior && L0.sunDisc !== "#000000" && !season;
    this.moonDisc.visible = this.moonHalo.visible = showDisc;
    if (showDisc) {
      this.moonDisc.position.copy(cam.position).addScaledVector(sunDir, 850);
      const discR = light === "dusk" ? 26 : 15;
      this.moonDisc.scale.setScalar(discR * 2);
      this.moonHalo.position.copy(this.moonDisc.position);
      this.moonHalo.scale.setScalar(light === "dusk" ? 260 : 150);
      (this.moonDisc.material as THREE.SpriteMaterial).color.set(L0.sunDisc).multiplyScalar(light === "night" || light === "final" ? 2.0 : 3.0);
      (this.moonHalo.material as THREE.SpriteMaterial).color.set(L0.sunDisc).multiplyScalar(light === "night" || light === "final" ? 0.75 : 0.4);
    }
    // field tints: preset, dusk->night blend, or season cycle
    if (season) {
      this.field.grassMat.color.copy(season.grass);
      this.field.treeMat.color.copy(season.tree);
      this.field.planeMat.color.set("#a8b2ba");
    } else {
      this.field.grassMat.color.copy(lerpC(K0.field.grass, K1.field.grass, nightK));
      this.field.treeMat.color.copy(lerpC(K0.field.tree, K1.field.tree, nightK));
      this.field.planeMat.color.copy(lerpC(K0.field.plane, K1.field.plane, nightK));
    }
    // ---- set visibility ----
    this.field.group.visible = id === 1 || id === 2 || id === 8;
    this.office.group.visible = interior;
    this.graph.group.visible = id === 6;
    this.cosmos.group.visible = id === 7;
    this.cloud.group.visible = id === 9;
    this.ending.group.visible = id === 10;
    // ---- per-shot animation ----
    if (this.field.group.visible) this.animateField(id, t, state);
    if (interior) this.animateOffice(id, t, state);
    if (id === 6) {
      const levels = GRAPH_LEVELS.map((target, i) => {
        const rise = easeOut((t - (42.2 + i * 1.15)) / 1.8);
        const settle = 1 - 0.16 * smooth((t - 49.8) / 2);
        return target * rise * settle * (1 + 0.012 * Math.sin(t * 5 + i * 1.7));
      });
      this.graph.setBars(levels, state.glow, smooth((t - 47.3) / 0.7), t);
    }
    if (id === 7) {
      this.cosmos.atom.rotation.y = t * 0.22;
      this.cosmos.atom.position.y = 3.1 + Math.sin(t * 0.7) * 0.08;
      this.cosmos.electron.rotation.set(Math.PI / 2 + 0.4, 0, -t * 1.9);
      this.cosmos.ribbons.forEach((rb, i) => {
        rb.position.y = Math.sin(t * 3.1 + i * 1.7) * 0.07;
        (rb.material as THREE.MeshBasicMaterial).opacity = (i === 0 ? 0.95 : 0.4) * (0.65 + 0.5 * state.pulse);
      });
      this.cosmos.galaxyMat.opacity = 0.72 + 0.28 * state.glow;
      this.cosmos.questionMat.opacity = 0.25 + 0.65 * smooth((t - 57.5) / 3);
    }
    if (id === 9) {
      const g = state.glow;
      this.cloud.puffMat.opacity = 0.3 + 0.28 * g;
      this.cloud.coreGlow.material.opacity = 0.04 + 0.2 * g;
      const cs = 8 + 3.5 * g;
      this.cloud.coreGlow.scale.set(cs, cs * 0.58, 1);
      this.cloud.flare.material.opacity = 0.14 + 0.58 * g;
      this.cloud.flare.scale.setScalar(3.5 + 7 * g);
      this.cloud.flareCore.material.opacity = 0.6 + 0.4 * g;
      this.cloud.flareCore.scale.setScalar(0.7 + 1.7 * g);
      this.cloud.flareCross.forEach((spike, i) => {
        const len = 2.2 + 6.8 * g, th = 0.16 + 0.3 * g;
        spike.material.opacity = 0.1 + 0.8 * g;
        if (i === 0) spike.scale.set(len, th, 1); else spike.scale.set(th, len, 1);
      });
      this.cloud.rings.forEach((ring, i) => {
        const ph = ((t - 76.6) / 2.4 + i / 3) % 1;
        const on = t > 76.6 && ph >= 0;
        ring.visible = on;
        if (on) {
          const rad = 3.2 + ph * 6.8;
          ring.scale.set(rad, rad * 0.48, 1);
          (ring.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * g * 0.15;
        }
      });
    }
    if (id === 10) {
      this.ending.group.position.y = 2.15 + Math.sin(t * 0.5) * 0.045;
      this.ending.group.rotation.z = Math.sin(t * 0.34) * 0.012;
      this.ending.glow.material.opacity = 0.32 + 0.78 * state.glow;
      this.ending.printout.setHighlight(0.5 + 0.5 * state.pulse);
    }
    // ---- cast ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const camInfo: CamInfo = { pos: cam.position, right, sun: sunDir };
    const st: Stage = stage(id, t, state, camInfo);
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

  private animateField(id: number, t: number, state: SignalState) {
    const pulse = state.pulse;
    // beam strength: hook arrival strongest, recording steady, search scans decay to silence
    const beamK = id === 1 ? pulse : id === 2 ? 0.25 + 0.75 * pulse : pulse * 0.55;
    this.beamMats[0].opacity = beamK * 0.85;
    this.beamMats[1].opacity = beamK * 0.22;
    // descending pulse ring (hook): falls from the sky onto the feed horns
    if (id === 1) {
      const u = clamp01((t - 1.3) / 1.45);
      const ease = u * u;
      this.dropRing.visible = u > 0 && t < 3.4;
      this.dropRing.position.set(0, 30 - ease * 27.7, 6);
      const rad = 4.6 - ease * 3.3;
      this.dropRing.scale.set(rad, rad, 1);
      this.dropMat.opacity = Math.sin(Math.min(1, u) * Math.PI) * 1.0;
    } else this.dropRing.visible = false;
    // expanding rings at the horns / scanning arcs (search: rising, fading, nothing answers)
    this.rings.forEach((ring, i) => {
      let ph = -1, strength = 0;
      if (id === 1) { ph = (t - EVENTS.pulse - i * 0.38) / 1.7; strength = 1.3; }
      else if (id === 2) { ph = ((t - 5) / 3.1 + i / 3) % 1; strength = 0.3 + 0.45 * pulse; }
      else { ph = ((t - 62) / 1.5 + i / 3) % 1; strength = 0.55 * Math.exp(-(t - 62) / 3.2); }
      const on = ph >= 0 && ph <= 1;
      ring.visible = on;
      if (!on) return;
      const rad = 0.7 + ph * (id === 8 ? 15 : 7.5);
      ring.scale.set(rad, rad, 1);
      ring.position.y = ANCHORS.horn[1] + (id === 8 ? ph * 6.5 : ph * 0.8);
      this.ringMats[i].opacity = (1 - ph) * strength;
    });
    this.hornGlow.material.opacity = 0.2 + 0.85 * pulse;
    this.hornGlow.scale.setScalar(2.9 + 5.4 * pulse);
    // equipment building: warm windows, printout emerging in the window late in shot 2, beacon blink
    const winK = id === 8 ? 0.55 : 0.85 + 0.35 * state.glow;
    this.field.windowMat.color.setRGB(1.9 * winK, 1.18 * winK, 0.52 * winK);
    this.field.windowPaper.scale.y = id === 2 ? 0.05 + 0.95 * smooth((t - 13.6) / 3) : 0.05;
    const blink = Math.pow(0.5 + 0.5 * Math.sin(t * 2.4), 6);
    this.field.beaconMat.color.setRGB(0.25 + 1.7 * blink, 0.05 + 0.16 * blink, 0.04 + 0.12 * blink);
  }

  private animateOffice(id: number, t: number, state: SignalState) {
    // red ink timing matched to cast hand: circle 30.5-32.0 s, Wow! 32.1-32.9 s
    const circleP = clamp01((t - EVENTS.circle) / 1.5);
    const wowP = clamp01((t - 32.1) / 0.8);
    this.office.printout.setInk(circleP, wowP);
    const hl = id === 3 ? smooth((t - 24.4) / 1.4) : id === 4 ? 0.4 : 0.22;
    this.office.printout.setHighlight(hl * (0.8 + 0.3 * state.glow));
    const flick = 1 + 0.045 * Math.sin(t * 11.3) * Math.sin(t * 5.1 + 1.7);
    this.office.lampBulbMat.color.setRGB(2.6 * flick, 1.7 * flick, 0.8 * flick);
    this.office.lampGlow.material.opacity = 0.75 * flick;
    this.office.lampGlow.scale.setScalar(0.85 * flick);
    // printer feeds fanfold in small ka-chunk steps; ready light blinks
    const stepFeed = Math.floor(t * 1.6) / 1.6;
    this.office.printerStrip.position.y = 1.32 + 0.035 * Math.sin(stepFeed * 9.0) + 0.012 * Math.sin(t * 22);
    const blink = Math.sin(t * 3.2) > 0.2 ? 1 : 0.25;
    this.office.printerLightMat.color.setRGB(0.3 * blink, 1.6 * blink, 0.45 * blink);
  }
}
