// The whole place as one three.js scene: grey Atlantic sky/ocean/fog, the Mary Celeste posed from
// shipState (heel/sail/fog/gust/boat), Dei Gratia for the discovery, 1872 New York waterfront, cabin
// and inquiry interior sets (x=200 / x=260), Azores silhouette, gulls, and the cast.
// update(id, f, camera, scene) is a pure function of (id, f). No GLB kit: loadKit() resolves {}.
import * as THREE from "three";
import { V, lam, buildShip, buildWaterfront, buildCabin, buildInquiry, buildAzores, lanternGlowMat,
  Kit, ShipRig, ANCHORS } from "./build";
import { ctex, waterNear, waterFar, cloudHD } from "./paint";
import { LIGHTS, LOOK, LightPreset, LightName } from "./lights";
import { TONE, CHAR, LFB, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, Stage, Place, FxPlace, CamInfo } from "./cast";
import { FPS, SHOTS, camAt, shipState, smooth, clamp01, ShipState, ShotDef } from "./story";

export const loadKit = (): Promise<Kit> => Promise.resolve({});

const discTex = () => ctex("mcSunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("mcSunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.5 * Math.exp(-((u / 0.25) ** 2)) + 0.32 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const foamTex = () => ctex("mcFoamCollar", 512, 1024, (g, r) => {
  g.clearRect(0, 0, 512, 1024);
  for (let i = 0; i < 560; i++) { // fine broken foam flecks hugging the hull ellipse, gaps everywhere
    const a = r() * Math.PI * 2, rr = 0.88 + r() * 0.16;
    const x = 256 + Math.cos(a) * 232 * rr, y = 512 + Math.sin(a) * 488 * rr;
    const rad = 1.6 + r() * 6.5;
    g.fillStyle = `rgba(226,238,238,${0.1 + r() * 0.3})`;
    g.beginPath(); g.ellipse(x, y, rad * (1.4 + r()), rad * 0.55, a, 0, 7); g.fill();
  }
  for (let i = 0; i < 110; i++) { // streaks washing along the hull sides + bow wave
    const side = r() > 0.5 ? 1 : -1, y = 40 + r() * 940;
    g.strokeStyle = `rgba(226,238,238,${0.08 + r() * 0.22})`; g.lineWidth = 1.2 + r() * 2.2; g.lineCap = "round";
    g.beginPath(); g.moveTo(256 + side * (165 + r() * 45), y); g.lineTo(256 + side * (165 + r() * 45), y + 30 + r() * 70); g.stroke();
  }
});
const fogBankTex = () => ctex("mcFogBank", 512, 256, (g, r) => {
  g.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 26; i++) {
    const x = 60 + r() * 392, y = 90 + r() * 80, rad = 55 + r() * 95;
    const gr = g.createRadialGradient(x, y, rad * 0.1, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.16)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(x, y, rad, rad * 0.42, 0, 0, 7); g.fill();
  }
});

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#a7b6bd", 36, 290);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps = new Map<LightName, THREE.Texture[]>();
  private clouds: THREE.Mesh[] = [];
  private ocean: THREE.Mesh;
  private ship: ShipRig;
  private dei: ShipRig;
  private waterfront: THREE.Group; private gangplank: THREE.Group;
  private cabin: THREE.Group; private inquiry: THREE.Group; private azores: THREE.Group;
  private foam: THREE.Mesh; private foamMat: THREE.MeshBasicMaterial;
  private deiFoam: THREE.Mesh;
  private fogBanks: { s: THREE.Sprite; mat: THREE.SpriteMaterial; a: number; d: number; y: number; sp: number }[] = [];
  private gulls: THREE.InstancedMesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private q = new THREE.Quaternion();

  constructor(_kit: Kit = {}) {
    const R = this.root;
    // ---- sky + lights ----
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
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 40, 20), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(5.0, 3.4, 1.9), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#aebfcc", "#4c565e", 0.5);
    this.sun = new THREE.DirectionalLight("#ffb877", 3.4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); // CONTRACTS budget
    this.fill = new THREE.DirectionalLight("#9fb8cc", 0);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5, d = 620 + (i % 3) * 70;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 1.05, 1.05), transparent: true, depthWrite: false, fog: false }));
      const w = 128 + (i % 4) * 38 + (i % 2) * 22;
      m.position.set(Math.cos(a) * d, 168 + (i % 4) * 46, Math.sin(a) * d); m.scale.set(w, w / 2.15, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    // ---- Atlantic ocean: swell-displaced plane, painted crest/trough/glint marks ----
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.64) }, wNearTex: { value: wNear }, wFarTex: { value: wFar },
      wTime: { value: 0 }, wGust: { value: 0 },
    };
    const oceanM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    oceanM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;\nuniform float wTime; uniform float wGust;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vec4 wp0 = modelMatrix * vec4(position, 1.0);
          float swell = sin(wp0.x * 0.055 + wTime * 0.85) * 0.42 + sin(wp0.z * 0.042 - wTime * 0.62 + wp0.x * 0.02) * 0.5
            + sin((wp0.x + wp0.z) * 0.11 + wTime * 1.35) * 0.16;
          transformed.y += swell * (0.55 + 0.75 * wGust) * smoothstep(6.0, 42.0, length(wp0.xz));`)
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    oceanM.customProgramCacheKey = () => "atlanticOcean1";
    const og = new THREE.PlaneGeometry(1300, 1300, 150, 150);
    og.rotateX(-Math.PI / 2);
    this.ocean = new THREE.Mesh(og, oceanM);
    this.ocean.position.set(-30, 0, 0);
    this.ocean.receiveShadow = true;
    R.add(this.ocean);
    // ---- ships + sets ----
    this.ship = buildShip();
    R.add(this.ship.group);
    this.dei = buildShip({ alt: true, name: "DEI GRATIA", simple: true });
    const dp = ANCHORS.deiGratia.pos;
    this.dei.group.position.set(dp[0], dp[1], dp[2]); // deck y=5.6, rail x=-28.2 (cast anchors)
    R.add(this.dei.group);
    const wf = buildWaterfront();
    this.waterfront = wf.group; this.gangplank = wf.gangplank;
    R.add(this.waterfront, this.gangplank);
    this.cabin = buildCabin().group;
    this.inquiry = buildInquiry().group;
    this.azores = buildAzores();
    this.azores.position.set(-300, 0, -215);
    this.azores.rotation.y = 0.65;
    R.add(this.cabin, this.inquiry, this.azores);
    // ---- foam collars, fog banks, gulls ----
    this.foamMat = new THREE.MeshBasicMaterial({ map: foamTex(), transparent: true, opacity: 0.4, depthWrite: false });
    this.foam = new THREE.Mesh(new THREE.PlaneGeometry(12, 39).rotateX(-Math.PI / 2), this.foamMat);
    this.foam.position.y = 0.07; this.foam.renderOrder = 2;
    R.add(this.foam);
    this.deiFoam = new THREE.Mesh(new THREE.PlaneGeometry(12, 39).rotateX(-Math.PI / 2), this.foamMat);
    this.deiFoam.position.set(dp[0], 0.07, dp[2]); this.deiFoam.renderOrder = 2;
    R.add(this.deiFoam);
    const fbt = fogBankTex();
    for (let i = 0; i < 8; i++) {
      const mat = new THREE.SpriteMaterial({ map: fbt, transparent: true, opacity: 0, depthWrite: false, fog: false });
      const s = new THREE.Sprite(mat);
      s.renderOrder = 4; s.layers.set(NOINK); s.frustumCulled = false;
      this.fogBanks.push({ s, mat, a: (i / 8) * Math.PI * 2 + 0.4, d: 52 + (i % 4) * 22, y: 1.6 + (i % 3) * 1.7, sp: 0.008 + (i % 3) * 0.004 });
      R.add(s);
    }
    const wing = new THREE.BufferGeometry();
    wing.setAttribute("position", new THREE.Float32BufferAttribute(
      [0, 0, -0.15, 0, 0, 0.2, 0.82, 0.05, 0.1, 0, 0, -0.15, 0.82, 0.05, 0.1, 0.88, 0.05, -0.06], 3));
    wing.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0.7, 0, 0, 1, 0.7, 1, 0.3], 2));
    wing.computeVertexNormals();
    this.gulls = new THREE.InstancedMesh(wing, lam("gull", () => ({ color: "#eef2f2", emissive: "#9aa6ac", emissiveIntensity: 0.65, side: THREE.DoubleSide })), 16);
    this.gulls.frustumCulled = false;
    R.add(this.gulls);
  }

  private cloudTex(light: LightName, i: number): THREE.Texture {
    let arr = this.cloudMaps.get(light);
    if (!arr) { arr = [0, 1, 2, 3].map((k) => cloudHD(k, LOOK[light].cloud)); this.cloudMaps.set(light, arr); }
    return arr[i % 4];
  }
  /** camera-relative sun, frozen per shot (az/el from LIGHTS, turned from the shot's mean view direction) */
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
    const state: ShipState = shipState(id, t);
    const light = shot.light as LightName;
    const L = LIGHTS[light], K = LOOK[light];
    const lt = t - shot.a / FPS, dur = Math.max(0.1, (shot.b - shot.a) / FPS), u = clamp01(lt / dur);
    const sc = state.scene;
    const interior = sc === "letter" || sc === "inquiry";
    const found = sc === "hook" || sc === "discover" || sc === "board" || sc === "cargo" || sc === "final";
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.15; cam.far = 1800; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot; final shot light dies into the fog ----
    const sunDir = this.shotSun(id, shot, L);
    const die = sc === "final" ? 1 - 0.28 * state.fog : 1;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI * die;
    const Rr = THREE.MathUtils.clamp(dist * 1.15 + 9, 13, 72);
    this.sun.position.copy(focus).addScaledVector(sunDir, 260); this.sun.target.position.copy(focus);
    const shc = this.sun.shadow.camera;
    shc.left = -Rr; shc.right = Rr; shc.top = Rr; shc.bottom = -Rr; shc.near = 40; shc.far = 560; shc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 16);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(L.lit[0] * die, L.lit[1] * die, L.lit[2] * die);
    TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog (= horizon), sun disc, clouds, ocean colours ----
    const su = this.skyMat.uniforms;
    const fogCol = untone(L.fog, new THREE.Color());
    K.sky.c.forEach((h, i) => {
      untone(h, su["c" + i].value);
      if (!interior) (su["c" + i].value as THREE.Color).lerp(fogCol, state.fog * (i === 0 ? 0.18 : 0.3));
    });
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    this.sky.visible = !interior;
    this.fog.color.copy(fogCol);
    this.fog.near = interior ? L.fogNear : Math.max(30, THREE.MathUtils.lerp(L.fogNear, 30, state.fog));
    this.fog.far = interior ? L.fogFar : Math.max(215, THREE.MathUtils.lerp(L.fogFar, 215, state.fog));
    scene.fog = this.fog; scene.background = null;
    const showSun = !interior && L.sunDisc !== "#000000" && state.fog < 0.85;
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 980);
      this.sunDisc.scale.setScalar(2 * 980 * Math.tan(THREE.MathUtils.degToRad(light === "dawn" || light === "dusk" ? 1.9 : 1.3)));
      this.sunHalo.position.copy(this.sunDisc.position);
      this.sunHalo.scale.setScalar(2 * 980 * Math.tan(THREE.MathUtils.degToRad(15)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(0.55 * (1 - state.fog * 0.75));
      (this.sunDisc.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(3.2 * die);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.visible = !interior;
      m.position.x = Math.cos((i / 6) * Math.PI * 2 + 0.5 + t * 0.0022) * (620 + (i % 3) * 70) + cam.position.x * 0.92;
      m.position.z = Math.sin((i / 6) * Math.PI * 2 + 0.5 + t * 0.0022) * (620 + (i % 3) * 70) + cam.position.z * 0.92;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudTex(light, i);
      mat.opacity = (0.4 + (i % 3) * 0.07) * (1 - state.fog * 0.85); // broken, faint: no solid sausage/smudge
      mat.color.setScalar(1.05 * die);
    }
    const W = this.WU, wc = K.water;
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t; W.wGust.value = state.gust;
    // ---- scene visibility ----
    this.ocean.visible = !interior;
    this.ship.group.visible = !interior;
    this.dei.group.visible = sc === "discover";
    this.deiFoam.visible = sc === "discover";
    this.waterfront.visible = sc === "depart";
    this.gangplank.visible = sc === "depart" && u < 0.6;
    this.cabin.visible = sc === "letter";
    this.inquiry.visible = sc === "inquiry";
    this.azores.visible = sc === "log";
    this.foam.visible = !interior;
    // lantern/lamp glow by light; cabin lamp flickers (deterministic)
    const flick = sc === "letter" ? 1 + 0.13 * Math.sin(t * 11.3) * Math.sin(t * 5.1 + 1.7) : 1;
    const glowK = (interior ? 1.9 : light === "day" ? 0.22 : light === "cold" ? 0.5 : light === "fog" ? 1.25 : light === "dusk" ? 1.15 : 0.75) * flick;
    lanternGlowMat().color.setRGB(2.0 * glowK, 1.22 * glowK, 0.52 * glowK);
    // ---- ship pose: heel about the waterline origin (matches cast shipPoint exactly) ----
    this.ship.group.rotation.set(0.006 * Math.sin(t * 0.5 + 1.2), 0, THREE.MathUtils.degToRad(state.heel));
    this.ship.group.position.set(0, state.sinkY + 0.07 * Math.sin(t * 0.55) * (interior ? 0 : 1), 0);
    this.ship.pose({ sail: state.sail, gust: state.gust, t, boat: state.boat, found });
    // foam collar wash, stronger on the lee/camera side with gust
    this.foamMat.opacity = this.foam.visible ? Math.min(0.55, (0.17 + 0.32 * state.gust) * (light === "day" ? 0.5 : 1)) : 0;
    const pulse = 1 + 0.022 * Math.sin(t * 2.0) + 0.035 * state.gust;
    this.foam.scale.set(pulse, 1, pulse);
    this.foam.position.x = -0.9 * state.gust;
    // ---- Dei Gratia: foreground shoulder, under sail, gentle roll (deck stays ~5.6 for cast) ----
    if (this.dei.group.visible) {
      const dp = ANCHORS.deiGratia.pos;
      this.dei.group.position.set(dp[0], dp[1] + 0.05 * Math.sin(t * 0.6 + 2.0), dp[2]);
      this.dei.group.rotation.set(0, 0.05, THREE.MathUtils.degToRad(2.2 + 0.8 * Math.sin(t * 0.55 + 2.0)));
      this.dei.pose({ sail: 0.85, gust: state.gust, t: t + 40, boat: false, found: false });
    }
    // ---- departure: the waterfront slides away as she pulls out (ship stays at origin for cast) ----
    if (sc === "depart") {
      const away = smooth(clamp01((u - 0.52) / 0.48));
      this.waterfront.position.set(away * 16, 0, away * 13);
      this.gangplank.position.set(away * 3.2, -away * 0.4, away * 1.5);
      this.gangplank.rotation.z = -away * 0.12;
    } else {
      this.waterfront.position.set(0, 0, 0);
      this.gangplank.position.set(0, 0, 0);
      this.gangplank.rotation.z = 0;
    }
    // ---- fog banks drifting around the ship ----
    for (const fb of this.fogBanks) {
      const a = fb.a + t * fb.sp;
      fb.s.position.set(Math.cos(a) * fb.d, fb.y + 0.6 * Math.sin(t * 0.23 + fb.a * 3), Math.sin(a) * fb.d);
      const w = fb.d * 1.45;
      fb.s.scale.set(w, w * 0.2, 1);
      fb.mat.color.copy(fogCol).multiplyScalar(0.98);
      const front = fb.s.position.distanceTo(cam.position) < dist ? 0.3 : 1; // veil in front, bank behind
      fb.mat.opacity = interior ? 0 : 0.36 * state.fog * front;
      fb.s.visible = fb.mat.opacity > 0.02;
    }
    this.poseGulls(t, sc);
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
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }

  private poseGulls(t: number, sc: ShipState["scene"]) {
    const show = sc === "depart" || sc === "log"; // no gull-specks in the discovery sky
    this.gulls.visible = show;
    if (!show) return;
    for (let i = 0; i < 7; i++) {
      const a = t * (0.14 + (i % 3) * 0.025) + i * 2.35;
      const rad = 19 + (i % 4) * 5;
      const cx = -6 + Math.cos(a) * rad * 0.6, cz = Math.sin(a) * rad;
      const cy = 19 + (i % 5) * 2.6 + Math.sin(t * 0.9 + i * 1.8) * 1.2;
      const flap = Math.sin(t * (5.2 + (i % 3)) + i * 2.2) * 0.65;
      const heading = Math.atan2(-Math.sin(a) * rad, Math.cos(a) * rad * 0.6);
      for (const side of [-1, 1]) {
        this.q.setFromEuler(new THREE.Euler(0, heading, side * flap, "YXZ"));
        this.m4.compose(this.v.set(cx, cy, cz), this.q, V(side * 1.05, 1.05, 1.05));
        this.gulls.setMatrixAt(i * 2 + (side < 0 ? 0 : 1), this.m4);
      }
    }
    for (let i = 14; i < 16; i++) { this.m4.makeScale(0, 0, 0); this.gulls.setMatrixAt(i, this.m4); }
    this.gulls.instanceMatrix.needsUpdate = true;
  }
}

const WATER_DECL = `#include <common>
varying vec3 vWP;
uniform vec3 wNearC, wMidC, wFarC, wCrest, wTrough, wGlint, wShade;
uniform sampler2D wNearTex, wFarTex;
uniform float wTime, wGust;`;
const WATER_COL = `
  vec3 wV = vWP - cameraPosition;
  float wd = length(wV);
  float wDep = asin(clamp(-wV.y / wd, 0.0, 1.0));
  float wf = 1.0 - smoothstep(0.0, 0.42, wDep);
  vec3 wc = mix(mix(wNearC, wMidC, smoothstep(0.0, 0.55, wf)), wFarC, smoothstep(0.55, 1.0, wf));
  vec2 wp = vWP.xz + vec2(0.26 * wTime * (1.0 + wGust), 0.15 * wTime);
  vec4 mk = mix(texture2D(wNearTex, wp / 17.0), texture2D(wFarTex, wp / 62.0 + 0.37), smoothstep(34.0, 115.0, wd));
  mk.rgb *= mix(0.35, 1.0, smoothstep(10.0, 52.0, wd));
  wc = mix(wc, wTrough, mk.g * (0.32 + 0.22 * wGust));
  wc = mix(wc, wCrest, mk.r * (0.2 + 0.22 * wGust));
  wc = mix(wc, wGlint, mk.b * (0.06 + 0.15 * wf) * (0.6 + 0.8 * wGust));
  diffuseColor.rgb = wc;`;
