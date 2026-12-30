// The whole place as one three.js scene: sky, harbour water, Stockholm quay/town, the Vasa posed from
// shipState (heel/sink/sail/salute/gust), small boats, gulls, scene dressing (test / explanation / raised /
// museum) and the cast. update(id, f, camera, scene) is a pure function of (id, f). No GLB kit.
import * as THREE from "three";
import { Batch, tubeGeo, boxGeo, quad, ubox, V, lam, woodMat, ironMat, buildTown, buildShip, buildBoat,
  boatHullGeo, addBarrel, addCrate, lanternGlowMat, Kit, Ray, ShipRig } from "./build";
import { ctex, waterNear, waterFar, cloudHD, planksHD, stoneHD, wardrobeTex, sectionTex } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, LFB, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, Stage, Place, FxPlace, CamInfo } from "./cast";
import { FPS, SHOTS, camAt, shipState, shipPoint, smooth, clamp01, ShipState, ShotDef, Light } from "./story";

export const loadKit = (): Promise<Kit> => Promise.resolve({});

const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const foamTex = () => ctex("foamCollar", 512, 1024, (g, r) => {
  g.clearRect(0, 0, 512, 1024);
  for (let i = 0; i < 340; i++) { // broken foam blobs hugging the hull ellipse, gaps everywhere
    const a = r() * Math.PI * 2, rr = 0.86 + r() * 0.2;
    const x = 256 + Math.cos(a) * 238 * rr, y = 512 + Math.sin(a) * 492 * rr;
    const rad = 4 + r() * 15;
    g.fillStyle = `rgba(238,248,252,${0.25 + r() * 0.6})`;
    g.beginPath(); g.ellipse(x, y, rad * (1.4 + r()), rad * 0.55, a, 0, 7); g.fill();
  }
  for (let i = 0; i < 90; i++) { // inner streaks washing along the hull side
    const side = r() > 0.5 ? 1 : -1, y = 60 + r() * 900;
    g.strokeStyle = `rgba(238,248,252,${0.2 + r() * 0.4})`; g.lineWidth = 2 + r() * 4; g.lineCap = "round";
    g.beginPath(); g.moveTo(256 + side * (168 + r() * 40), y); g.lineTo(256 + side * (168 + r() * 40), y + 26 + r() * 60); g.stroke();
  }
});
const smokeTex = () => ctex("cannonSmoke", 256, 256, (g) => {
  for (const [x, y, r, c] of [[90, 150, 58, "rgba(143,141,150,0.85)"], [150, 118, 68, "rgba(175,173,180,0.85)"],
    [172, 166, 52, "rgba(143,141,150,0.8)"], [118, 98, 48, "rgba(196,194,200,0.85)"], [128, 140, 44, "rgba(220,218,224,0.9)"]] as const) {
    g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * 0.82, 0, 0, 7); g.fill();
  }
});
/** every lens position of the film: centre/sides/top rays (houses blocking them are left out of the town) */
const sightLines = (): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a; f < s.b; f += 3) {
    const c = camAt(s.id, f), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = fw.length();
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]] as const)
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};

type BoatRole = { g: THREE.Group; kind: string; phase: number };

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 300);
  private WU: Record<string, THREE.IUniform>;
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<Light, THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private harbour = new THREE.Group();
  private water: THREE.Mesh;
  private ship: ShipRig;
  private boats: BoatRole[] = [];
  private towRopes: THREE.LineSegments;
  private gulls: THREE.InstancedMesh;
  private explain = new THREE.Group();
  private canoe = new THREE.Group(); private wardrobe = new THREE.Group(); private section = new THREE.Group();
  private explainSplash: THREE.Mesh;
  private raised = new THREE.Group();
  private pontoons: THREE.Group[] = [];
  private cables!: THREE.InstancedMesh;
  private museum = new THREE.Group();
  private foam: THREE.Mesh; private foamMat: THREE.MeshBasicMaterial;
  private sheets: THREE.InstancedMesh; private sheetMat: THREE.MeshBasicMaterial;
  private smoke: { s: THREE.Sprite; mat: THREE.SpriteMaterial }[] = [];
  private rings: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; z: number }[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();
  private q = new THREE.Quaternion(); private one = V(1, 1, 1);

  constructor(kit: Kit = {}) {
    const R = this.root;
    // ---- sky + lights (skill final values via LIGHTS/LOOK) ----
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
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 40, 20), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 0.55);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); // software WebGL budget (CONTRACTS)
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4, d = 640 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 140 + (i % 4) * 32;
      m.position.set(Math.cos(a) * d, 130 + (i % 4) * 40, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }
    // ---- harbour town + water ----
    buildTown(this.harbour, kit, sightLines());
    R.add(this.harbour);
    const wNear = waterNear(), wFar = waterFar();
    for (const t of [wNear, wFar]) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; }
    this.WU = {
      wNearC: { value: new THREE.Color() }, wMidC: { value: new THREE.Color() }, wFarC: { value: new THREE.Color() },
      wCrest: { value: new THREE.Color() }, wTrough: { value: new THREE.Color() }, wGlint: { value: new THREE.Color() },
      wShade: { value: new THREE.Vector3(0.5, 0.56, 0.72) }, wNearTex: { value: wNear }, wFarTex: { value: wFar },
      wTime: { value: 0 }, wGust: { value: 0 },
    };
    const waterM = new THREE.MeshLambertMaterial({ color: 0xffffff });
    waterM.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.WU);
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", WATER_DECL)
        .replace("#include <map_fragment>", WATER_COL)
        .replace("#include <lights_fragment_begin>", "float sunVis = 1.0;\n" + LFB)
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.directDiffuse = diffuseColor.rgb * mix(wShade, vec3(1.0), sunVis);\n  reflectedLight.indirectDiffuse = vec3(0.0);");
    };
    waterM.customProgramCacheKey = () => "harbourWater1";
    const wg = new THREE.PlaneGeometry(760, 760);
    wg.rotateX(-Math.PI / 2);
    this.water = new THREE.Mesh(wg, waterM);
    this.water.position.set(-90, 0, 0);
    this.water.receiveShadow = true;
    R.add(this.water);
    // ---- the ship ----
    this.ship = buildShip();
    R.add(this.ship.group);
    // ---- small boats ----
    const boatDefs: [string, "row" | "tow" | "sail"][] = [["towA", "tow"], ["towB", "tow"],
      ["spec0", "row"], ["spec1", "row"], ["spec2", "sail"], ["spec3", "row"], ["spec4", "row"], ["spec5", "row"], ["spec6", "row"], ["spec7", "row"]];
    boatDefs.forEach(([kind, bk], i) => {
      const g = buildBoat(bk);
      this.boats.push({ g, kind, phase: i * 1.73 });
      R.add(g);
    });
    const ropeGeo = new THREE.BufferGeometry();
    ropeGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    this.towRopes = new THREE.LineSegments(ropeGeo, new THREE.LineBasicMaterial({ color: "#4a3826" }));
    this.towRopes.frustumCulled = false;
    R.add(this.towRopes);
    // ---- gulls: instanced wings circling, scatter at the salute ----
    const wing = new THREE.BufferGeometry();
    wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.22, 0.85, 0.06, 0.02], 3));
    wing.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0.5], 2));
    wing.computeVertexNormals();
    this.gulls = new THREE.InstancedMesh(wing, lam("gull", () => ({ color: "#f2f0ea", side: THREE.DoubleSide })), 20);
    this.gulls.frustumCulled = false;
    R.add(this.gulls);
    // ---- foam collar + water sheets through the ports + splash rings + cannon smoke ----
    this.foamMat = new THREE.MeshBasicMaterial({ map: foamTex(), transparent: true, opacity: 0.15, depthWrite: false });
    this.foam = new THREE.Mesh(new THREE.PlaneGeometry(19, 82).rotateX(-Math.PI / 2), this.foamMat);
    this.foam.position.y = 0.05; this.foam.renderOrder = 2;
    R.add(this.foam);
    this.sheetMat = new THREE.MeshBasicMaterial({ color: "#cfeaf6", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.sheets = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15, 3.4), this.sheetMat, 15);
    this.sheets.frustumCulled = false; this.sheets.renderOrder = 3;
    R.add(this.sheets);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: "#eaf6fb", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 26).rotateX(-Math.PI / 2), mat);
      m.position.y = 0.06; m.renderOrder = 2;
      this.rings.push({ m, mat, z: -26 + i * 10.5 });
      R.add(m);
    }
    const st = smokeTex();
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.SpriteMaterial({ map: st, transparent: true, opacity: 0, depthWrite: false });
      const s = new THREE.Sprite(mat);
      s.visible = false; s.renderOrder = 4; s.layers.set(NOINK);
      this.smoke.push({ s, mat });
      R.add(s);
    }
    // ---- scene dressing ----
    this.explainSplash = this.buildExplain();
    this.buildRaised();
    this.buildMuseum();
    R.add(this.explain, this.raised, this.museum);
  }

  /** Explanation set (shot 10) aligned to cast EXPLAIN: dock top y=1.0, sailors x=8 z=+-6.5, audience
   *  x=12.5. Dock edge at x=6.9 so the canoe (x=4.6, z=-1) floats IN THE WATER in front of the dock with
   *  the wardrobe standing in it; small cross-section board behind the audience at x=14.2, painted face
   *  toward the camera (-x). (Was broken: dock slab ran to x=1.5, swallowing canoe+wardrobe base, and the
   *  painted quads wound +x so the camera saw the dark box backs.) Ship hidden in this scene. */
  private buildExplain(): THREE.Mesh {
    const b = new Batch();
    const deckM = lam("explainDeck", () => ({ map: planksHD() }));
    b.add(boxGeo(V(6.9, 0.55, -13.5), V(15.8, 1.0, 13.5), 2), deckM); // dock: edge x=6.9, water in front
    ubox(b, woodMat("#6e4a2c"), 6.75, 7.05, 0.35, 1.06, -13.5, 13.5);  // edge beam facing the canoe
    for (let x = 7.6; x <= 15; x += 3.7) for (const z of [-12.5, -6, 6, 12.5])
      b.add(new THREE.CylinderGeometry(0.22, 0.26, 2.4, 8), woodMat("#6e4a2c"), new THREE.Matrix4().makeTranslation(x, -0.2, z));
    addBarrel(b, 14.6, 1.0, 11.8, 1); addBarrel(b, 13.8, 1.0, 12.4, 0.95); addCrate(b, 14.8, 1.0, -12.2, 1.0, 0.3);
    b.add(new THREE.TorusGeometry(0.55, 0.14, 7, 18).rotateX(Math.PI / 2), woodMat("#a8875a"),
      new THREE.Matrix4().makeTranslation(7.6, 1.08, 9.6)); // rope coil
    b.build(this.explain, true);
    // canoe (narrow hull, pale gunwales, thwarts, paddle) carrying the wardrobe; both posed in update()
    const cb = new Batch();
    cb.add(boatHullGeo(8.6, 1.35, 0.62, -0.42),
      lam("canoeHull", () => ({ map: planksHD(), color: "#cf9f68", side: THREE.DoubleSide })));
    for (const side of [-1, 1]) { // gunwale rails sweeping up to raised bow/stern tips
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 8; j++) { const u = j / 8;
        pts.push(V(side * 0.675 * [0.04, 0.42, 0.78, 0.96, 1, 0.98, 0.9, 0.78, 0.68][j],
          0.66 + Math.pow(Math.abs(u - 0.5) * 2, 3) * 0.42, (u - 0.5) * 8.6)); }
      cb.add(tubeGeo(pts, 0.13, 0.1), woodMat("#d8b06a"));
    }
    for (const e of [-1, 1]) // bow/stern tip caps
      cb.add(new THREE.ConeGeometry(0.17, 0.85, 8), woodMat("#a8642e"),
        new THREE.Matrix4().compose(V(0, 1.12, e * 4.18), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), e * 0.5), V(1, 1, 1)));
    for (const z of [-2.6, 2.6]) ubox(cb, woodMat("#c79a68"), -0.5, 0.5, 0.3, 0.44, z - 0.24, z + 0.24); // thwarts
    ubox(cb, woodMat("#9a6c40"), -0.42, 0.42, -0.3, -0.18, -3.2, 3.2); // floor the wardrobe stands on
    cb.add(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 6), woodMat("#c79a68"),
      new THREE.Matrix4().compose(V(0.72, 0.6, -3.0), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.75), V(1, 1, 1))); // paddle
    ubox(cb, woodMat("#c79a68"), 0.98, 1.3, -0.05, 0.5, -3.35, -2.95); // paddle blade in the water
    cb.build(this.canoe, true);
    this.canoe.position.set(4.6, 0.1, -1.0);
    // wardrobe ~2.3 m, standing IN the canoe (same x/z centre), two panelled doors + brass knobs to camera.
    // Painted quad wound for a -x front: a=bottom-left(-z) b=bottom-right(+z) c=top-right d=top-left.
    const wb = new Batch();
    const wFront = lam("wardrobeFront", () => ({ map: wardrobeTex() }));
    ubox(wb, woodMat("#a06a38"), -0.36, 0.36, 0, 2.2, -0.75, 0.75);                 // carcass
    wb.add(quad(V(-0.38, 0.02, -0.73), V(-0.38, 0.02, 0.73), V(-0.38, 2.18, 0.73), V(-0.38, 2.18, -0.73)), wFront);
    ubox(wb, woodMat("#5f3c20"), -0.46, 0.46, 2.2, 2.38, -0.84, 0.84);              // cornice
    ubox(wb, woodMat("#5f3c20"), -0.44, 0.44, -0.16, 0, -0.82, 0.82);               // plinth feet
    for (const s of [-1, 1]) wb.add(new THREE.SphereGeometry(0.075, 10, 8),
      lam("wardrobeKnob", () => ({ color: "#e3bc5e" })), new THREE.Matrix4().makeTranslation(-0.44, 1.12, s * 0.14)); // 3D knobs
    wb.build(this.wardrobe, true);
    this.wardrobe.position.set(4.6, 0.42, -1.0); // base down inside the canoe hull (gunwale y~0.76)
    // cross-section board: SMALLER (3.6 wide x 4.6 tall) on a timber stand behind the audience (x=14.2),
    // painted cutaway face toward -x (same winding as the wardrobe), pale timber back, never a dark plane
    const sb = new Batch();
    ubox(sb, woodMat("#9a6c40"), -0.14, 0.14, 0, 4.1, -1.6, 1.6);
    sb.add(quad(V(-0.16, 0.1, -1.5), V(-0.16, 0.1, 1.5), V(-0.16, 4.0, 1.5), V(-0.16, 4.0, -1.5)),
      lam("sectionBoard", () => ({ map: sectionTex() })));
    ubox(sb, woodMat("#6e4a2c"), -0.2, 0.2, 4.1, 4.28, -1.72, 1.72); // top rail
    for (const s of [-1, 1]) {
      sb.add(new THREE.CylinderGeometry(0.11, 0.14, 2.6, 8), woodMat("#6e4a2c"),
        new THREE.Matrix4().compose(V(0.75, 0.9, s * 1.45), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.62), V(1, 1, 1)));
      ubox(sb, woodMat("#6e4a2c"), -0.6, 1.3, -0.45, -0.15, s * 1.45 - 0.15, s * 1.45 + 0.15);
    }
    sb.build(this.section, true);
    this.section.position.set(14.7, 1.0, -0.6); // smaller, behind the audience, feet still on the dock
    const splashMat = new THREE.MeshBasicMaterial({ color: "#eaf6fb", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const splash = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 26).rotateX(-Math.PI / 2), splashMat);
    splash.position.set(2.4, 0.07, -1.0); splash.renderOrder = 2;
    this.explain.add(this.canoe, this.wardrobe, this.section, splash);
    return splash;
  }

  /** Raised 1961 (shot 11): two lifting pontoons either side, A-frames, cables to the hull (posed in update). */
  private buildRaised() {
    for (const side of [-1, 1]) {
      const g = new THREE.Group(), b = new Batch();
      for (let i = 0; i < 4; i++) {
        const z = -16.5 + i * 11;
        const pontoon = new THREE.CylinderGeometry(1.5, 1.5, 10.4, 14);
        pontoon.rotateX(Math.PI / 2);
        b.add(pontoon, lam("pontoon", () => ({ color: "#454b52" })), new THREE.Matrix4().makeTranslation(0, -1.1, z));
        b.add(boxGeo(V(-1.7, 0.32, z - 5.2), V(1.7, 0.58, z + 5.2), 0), lam("pontoonDeck", () => ({ color: "#5d564c" }))); // low, grey: hull is the subject
      }
      const frameM = lam("aframe", () => ({ color: "#343a41" })); // thin, dark
      for (const z of [-14, 0, 14]) { // A-frame lifting towers
        for (const s of [-1, 1])
          b.add(new THREE.CylinderGeometry(0.07, 0.1, 9.6, 8), frameM,
            new THREE.Matrix4().compose(V(s * 1.35, 5.35, z), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), s * 0.15), V(1, 1, 1)));
        ubox(b, frameM, -1.55, 1.55, 9.95, 10.15, z - 0.11, z + 0.11);
        b.add(new THREE.TorusGeometry(0.28, 0.06, 6, 14), frameM, new THREE.Matrix4().makeTranslation(0, 9.6, z));
      }
      b.build(g, true);
      g.position.x = side * 15.5;
      this.pontoons.push(g);
      this.raised.add(g);
    }
    // 1961 cues on the quay: press cameras on tripods + red/white barriers holding the crowd back
    const b = new Batch();
    const darkM = lam("camera1961", () => ({ color: "#2c2e33" }));
    const chromeM = lam("cameraChrome", () => ({ color: "#b9bcc2" }));
    for (const z of [-17, -3, 12]) {
      const x = 20.6, y = 2.2;
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5;
        b.add(new THREE.CylinderGeometry(0.035, 0.045, 1.7, 6), darkM,
          new THREE.Matrix4().compose(V(x + Math.cos(a) * 0.42, y + 0.8, z + Math.sin(a) * 0.42),
            new THREE.Quaternion().setFromAxisAngle(V(Math.sin(a), 0, -Math.cos(a)), 0.42), V(1, 1, 1))); }
      ubox(b, darkM, x - 0.34, x + 0.34, y + 1.55, y + 2.05, z - 0.3, z + 0.3);       // camera body
      ubox(b, chromeM, x - 0.36, x + 0.36, y + 2.05, y + 2.18, z - 0.32, z + 0.32);  // top plate
      b.add(new THREE.CylinderGeometry(0.13, 0.16, 0.5, 10).rotateZ(Math.PI / 2), darkM,
        new THREE.Matrix4().makeTranslation(x - 0.55, y + 1.82, z));                  // lens toward the ship
      b.add(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10).rotateZ(Math.PI / 2), chromeM,
        new THREE.Matrix4().makeTranslation(x - 0.82, y + 1.82, z));
    }
    const stripeA = lam("barrierRed", () => ({ color: "#b03a30" })), stripeB = lam("barrierWhite", () => ({ color: "#e8e2d4" }));
    for (let z = -27; z <= 27; z += 6) {
      for (const dz of [-2.7, 2.7]) ubox(b, darkM, 18.75, 18.9, 2.2, 3.35, z + dz - 0.07, z + dz + 0.07);
      for (let k = 0; k < 6; k++) // striped plank
        ubox(b, k % 2 ? stripeA : stripeB, 18.78, 18.88, 3.02, 3.32, z - 2.7 + k * 0.9, z - 1.8 + k * 0.9);
    }
    b.build(this.raised, true);
    // lifting cables: instanced tubes (1px lines were invisible), posed taut in update()
    this.cables = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 7),
      lam("liftCable", () => ({ color: "#1e1c1a" })), 12);
    this.cables.frustumCulled = false; this.cables.castShadow = true;
    this.raised.add(this.cables);
  }

  /** Museum (shot 12): tall hall around the dark hull, walkways centred x=+-12.5 (deck tops y=4/10/16),
   *  spotlights, cradle supports under the hull. Walls are inward-facing quads (invisible from outside). */
  private buildMuseum() {
    const b = new Batch();
    const floorM = lam("museumFloor", () => ({ color: "#4e4236" }));
    const wallM = lam("museumWall", () => ({ color: "#7e7264", side: THREE.DoubleSide })); // muted hall: dark hull + spot pools carry it
    const concM = lam("museumConc", () => ({ map: stoneHD("copeHD"), color: "#9a8b76" }));
    const steelM = lam("museumSteel", () => ({ color: "#3a3f47" }));
    b.add(quad(V(-32, -9, 60), V(32, -9, 60), V(32, -9, -60), V(-32, -9, -60), 16, 30), floorM);
    b.add(quad(V(-30, -9, 58), V(-30, 56, 58), V(-30, 56, -58), V(-30, -9, -58), 29, 16), wallM);
    b.add(quad(V(30, -9, -58), V(30, 56, -58), V(30, 56, 58), V(30, -9, 58), 29, 16), wallM);
    b.add(quad(V(30, -9, 58), V(30, 56, 58), V(-30, 56, 58), V(-30, -9, 58), 15, 16), wallM);
    b.add(quad(V(-30, -9, -58), V(-30, 56, -58), V(30, 56, -58), V(30, -9, -58), 15, 16), wallM);
    b.add(quad(V(-30, 56, -58), V(30, 56, -58), V(30, 56, 58), V(-30, 56, 58), 15, 29), wallM); // ceiling
    // wall panelling: dark wainscot + pale band + pilasters on the far (+x) and end walls
    const wainsM = lam("museumWains", () => ({ color: "#4a3e32" }));
    ubox(b, wainsM, 29.55, 30, -9, 1.5, -58, 58);
    ubox(b, concM, 29.6, 30, 14, 15.2, -58, 58);
    ubox(b, wainsM, -30, 30, -9, 1.5, 57.55, 58);
    ubox(b, wainsM, -30, 30, -9, 1.5, -58, -57.55);
    for (let z = -48; z <= 48; z += 12) ubox(b, concM, 29.35, 29.95, -9, 40, z - 0.55, z + 0.55);
    for (let z = -52; z <= 52; z += 13) { // columns + roof trusses + skylight strips
      for (const sx of [-29, 29]) ubox(b, concM, sx - 0.4, sx + 0.4, -9, 52, z - 0.4, z + 0.4);
      ubox(b, steelM, -30, 30, 51.5, 52.6, z - 0.35, z + 0.35);
    }
    const skyM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.92, 1.0) });
    for (const sx of [-12, 0, 12]) ubox(b, skyM, sx - 3.4, sx + 3.4, 55.7, 56, -56, 56);
    // walkways both sides, three levels, with rails and support columns
    for (const side of [-1, 1]) for (const wy of [4, 10, 16]) {
      const x0 = side * 11.9, x1 = side * 13.9; // narrow deck (visitors x=+-12.5 still stand on it), thin rail inner
      b.add(boxGeo(V(Math.min(x0, x1), wy - 0.32, -36), V(Math.max(x0, x1), wy, 36), 3), concM);
      for (let z = -34; z <= 34; z += 4.25)
        ubox(b, steelM, x0 - 0.02, x0 + 0.02, wy, wy + 1.05, z - 0.02, z + 0.02);
      b.add(tubeGeo(Array.from({ length: 9 }, (_, i) => V(x0, wy + 1.08, -36 + i * 9)), 0.035, 0.035), steelM);
      b.add(tubeGeo(Array.from({ length: 9 }, (_, i) => V(x0, wy + 0.55, -36 + i * 9)), 0.025, 0.025), steelM);
    }
    for (const side of [-1, 1]) for (let z = -33; z <= 33; z += 11) // slim walkway columns (were 1.1 m pillars)
      ubox(b, concM, side * 13.7 - 0.2, side * 13.7 + 0.2, -9, 16, z - 0.2, z + 0.2);
    // cradle supports under the hull + keel blocks
    for (let z = -28; z <= 28; z += 8) {
      ubox(b, concM, -1.4, 1.4, -9, -5.6, z - 1.1, z + 1.1);
      for (const side of [-1, 1]) {
        const prop = new THREE.CylinderGeometry(0.28, 0.36, 9.5, 9);
        b.add(prop, steelM, new THREE.Matrix4().compose(V(side * 5.4, -4.6, z),
          new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), side * 0.52), V(1, 1, 1)));
        ubox(b, concM, side * 7.6 - 1.1, side * 7.6 + 1.1, -9, -8.1, z - 1.1, z + 1.1);
      }
    }
    // spotlights: fixtures on the walkway edges + translucent cones onto the hull
    const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.0, 1.5) });
    const coneM = new THREE.MeshBasicMaterial({ color: "#ffe6bb", transparent: true, opacity: 0.055,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    for (const side of [-1, 1]) for (const z of [-24, -8, 8, 24]) {
      const from = V(side * 14.6, 21.5, z), to = V(0, 6, z * 0.72);
      ubox(b, steelM, from.x - 0.32, from.x + 0.32, from.y - 0.32, from.y + 0.32, from.z - 0.32, from.z + 0.32);
      b.add(new THREE.SphereGeometry(0.24, 9, 7), lampM, new THREE.Matrix4().makeTranslation(from.x, from.y, from.z));
      const len = from.distanceTo(to);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, len, 18, 1, true), coneM);
      cone.position.copy(from).add(to).multiplyScalar(0.5);
      cone.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(to).normalize());
      cone.renderOrder = 6; cone.layers.set(NOINK);
      this.museum.add(cone);
    }
    // spotlight pools: warm ellipses pooled on the camera-side hull + floor (additive, no ink)
    const poolM = new THREE.MeshBasicMaterial({ color: "#ffdfae", transparent: true, opacity: 0.13,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    for (const z of [-20, -4, 12, 26]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 26), poolM);
      pool.position.set(-5.95, 5.2, z); pool.rotation.y = -Math.PI / 2; pool.scale.set(7.5, 3.6, 1);
      pool.renderOrder = 6; pool.layers.set(NOINK); this.museum.add(pool);
      const fpool = new THREE.Mesh(new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2), poolM);
      fpool.position.set(-8.5, -8.85, z); fpool.scale.set(4.5, 1, 7);
      fpool.renderOrder = 6; fpool.layers.set(NOINK); this.museum.add(fpool);
    }
    ubox(b, concM, -16.5, -13.5, -9, -7.6, -3, 3); // info plinth by the walkway
    b.build(this.museum, false);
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
    const L = LIGHTS[shot.light], K = LOOK[shot.light];
    const lt = t - shot.a / FPS, dur = Math.max(0.1, (shot.b - shot.a) / FPS), u = clamp01(lt / dur);
    const museum = state.scene === "museum", explain = state.scene === "explain";
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1600; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    // ---- light rig: camera-relative sun frozen per shot; museum key from upper camera-side ----
    const sunDir = museum ? V(-0.55, 0.78, -0.28).normalize() : this.shotSun(id, shot, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = museum ? 0.3 : L.hemiI;
    this.sun.color.set(museum ? "#ffe8c8" : L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.1 + 10, 16, 78);
    if (shot.light === "golden") Rr = Math.max(Rr, 34);
    if (museum) Rr = Math.max(Rr, 55);
    this.sun.position.copy(focus).addScaledVector(sunDir, 240); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 40; sc.far = 520; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 16);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    if (state.scene === "test") { // flashback a month earlier: cooler light
      TONE.uLitCol.value.set(1.34, 1.44, 1.48); TONE.uShadeCol.value.set(0.30, 0.32, 0.37);
    }
    if (museum) { // warm spotlit hall: dimmer, warmer key, deep shade
      TONE.uLitCol.value.set(1.46, 1.27, 1.0); TONE.uShadeCol.value.set(0.16, 0.14, 0.12); TONE.uShadeLift.value.set(0.03, 0.025, 0.02);
    }
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog, sun disc, clouds, water colours ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    this.sky.visible = !museum;
    if (museum) { this.fog.color.set("#241e18"); this.fog.near = 70; this.fog.far = 230; }
    else { untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar; } // one fog for every day scene incl. raised
    scene.fog = this.fog; scene.background = null;
    const showSun = shot.light === "golden" && !museum;
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 950);
      this.sunDisc.scale.setScalar(2 * 950 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position);
      this.sunHalo.scale.setScalar(2 * 950 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.visible = !museum;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[shot.light][i % 4];
    }
    const W = this.WU, wc = K.water;
    untone(wc.near, W.wNearC.value); untone(wc.mid, W.wMidC.value); untone(wc.far, W.wFarC.value);
    untone(wc.crest, W.wCrest.value); untone(wc.trough, W.wTrough.value); untone(wc.glint, W.wGlint.value);
    W.wShade.value.set(...wc.shade); W.wTime.value = t; W.wGust.value = state.gust;
    // ---- scene dressing visibility ----
    this.harbour.visible = !museum;
    this.water.visible = !museum;
    this.ship.group.visible = !explain;
    this.explain.visible = explain;
    this.raised.visible = state.scene === "raised";
    this.museum.visible = museum;
    this.foam.visible = !museum && !explain;
    lanternGlowMat().color.setRGB(...(museum ? [0.95, 0.58, 0.26] : shot.light === "golden" ? [1.8, 1.1, 0.5] : [0.82, 0.66, 0.42]) as [number, number, number]); // pale glass by day
    // ---- ship pose: heel about the waterline origin, sinkY (matches cast shipPoint exactly) ----
    const ship = this.ship;
    ship.group.rotation.set(0, 0, THREE.MathUtils.degToRad(state.heel));
    ship.group.position.set(0, state.sinkY, 0);
    ship.setDark(state.darkHull);
    ship.rig.visible = state.scene !== "raised"; // 1961: the raised hull is mastless, as she came up
    ship.cannons.visible = ship.carriages.visible = !state.darkHull;
    this.poseSails(state, t);
    this.poseFlags(state, t);
    this.poseCannons(state, t);
    // deck barrels slide/roll with the heel (the test, the gusts)
    const slide = clamp01(Math.abs(state.heel) / 13) * Math.sign(state.heel);
    ship.deckBarrels.forEach((barrel, i) => {
      const baseX = [-2.6, 1.8, -1.2, 3.0][i];
      const x = Math.max(-4.2, Math.min(4.2, baseX - slide * (2.2 + (i % 3) * 0.7)));
      barrel.position.x = x;
      barrel.rotation.z = (baseX - x) / 0.37;
    });
    // foam collar + splash rings + water pouring through the lower ports
    const foamK = Math.min(0.92, 0.1 + 0.55 * state.sink + 0.38 * state.gust + (state.scene === "raised" ? 0.35 : 0));
    this.foamMat.opacity = this.foam.visible ? foamK : 0;
    const pulse = 1 + 0.02 * Math.sin(t * 2.1) + 0.06 * state.sink + 0.04 * state.gust;
    this.foam.scale.set(pulse, 1, pulse);
    this.foam.position.x = -1.4 * state.gust - 0.8 * state.sink; // wash piles up on the camera/lee side
    this.rings.forEach((ring, i) => {
      const active = (state.sink > 0.03 && state.sink < 0.98) || state.gust > 0.45;
      const uu = ((t * 0.55 + i * 0.23) % 1);
      ring.m.visible = active && !museum && !explain;
      ring.m.position.x = -7.6 - uu * 2.5;
      ring.m.position.z = ring.z;
      const s = 2.2 + uu * 4.5;
      ring.m.scale.set(s, 1, s * 1.7);
      ring.mat.opacity = active ? 0.42 * (1 - uu) * Math.max(Math.sin(Math.PI * clamp01(state.sink * 1.15)), state.gust * 0.8) : 0;
    });
    const pour = clamp01((state.heel - 11) / 5) * (1 - smooth(state.sink * 1.35)) * (state.scene === "harbour" ? 1 : 0);
    this.sheets.visible = pour > 0.02;
    if (this.sheets.visible) {
      this.sheetMat.opacity = 0.38 * pour;
      const ports = ship.cannonData.filter((d) => d.side < 0 && d.row === 0);
      ports.forEach((d, i) => {
        const [px, py, pz] = shipPoint(d.x, d.y, d.z, state);
        const len = 0.4 + pour * (0.75 + 0.25 * Math.sin(t * 7 + i * 1.9));
        this.q.setFromAxisAngle(V(0, 0, 1), 0.72);
        this.m4.compose(this.v.set(px - 1.05 * len, py - 1.25 * len, pz), this.q, V(1, len, 1));
        this.sheets.setMatrixAt(i, this.m4);
      });
      this.sheets.instanceMatrix.needsUpdate = true;
    }
    // ---- boats under the cast boat folk + tow boats + gulls ----
    this.poseBoats(id, t, state);
    this.poseGulls(t, state);
    // ---- explanation demo: canoe rocks, wardrobe tips late in the shot, section rocks gently ----
    if (explain) {
      const rock = Math.sin(lt * 2.2) * (0.05 + 0.13 * u);
      const tip = smooth(clamp01((u - 0.3) / 0.34)); // f1720: ~half-tipped; f1800: over
      this.canoe.rotation.z = rock + tip * 0.38;     // canoe dips on the -x side as the wardrobe falls that way
      this.canoe.position.y = 0.1 + 0.04 * Math.sin(lt * 2.6) - tip * 0.12;
      this.canoe.position.x = 4.6 + tip * 0.35;
      this.wardrobe.rotation.z = rock * 1.7 + tip * 1.12; // top falls toward -x (the camera)
      this.wardrobe.position.x = 4.6 - tip * 1.75;
      this.wardrobe.position.y = 0.42 - smooth(clamp01((u - 0.68) / 0.2)) * 0.8;
      this.section.rotation.z = Math.sin(lt * 2.2 + 0.7) * 0.02 * (1 + u);
      const sp = this.explainSplash.material as THREE.MeshBasicMaterial;
      const suu = clamp01((u - 0.62) / 0.3); // splash as the wardrobe hits the water
      sp.opacity = suu > 0 ? 0.6 * Math.sin(Math.PI * Math.min(1, suu)) : 0;
      this.explainSplash.scale.setScalar(1.8 + suu * 3.6);
      this.explainSplash.position.x = 2.6 - tip * 0.6;
    }
    // ---- raised: pontoons bob, cables from A-frames to the hull ----
    if (state.scene === "raised") {
      this.pontoons.forEach((p, i) => {
        p.position.y = 0.07 * Math.sin(t * 1.15 + i * 2.1);
        p.rotation.z = 0.008 * Math.sin(t * 0.9 + i);
      });
      let k = 0;
      const up = V(0, 1, 0), from = new THREE.Vector3(), to = new THREE.Vector3(), mid = new THREE.Vector3(), dir = new THREE.Vector3();
      for (const side of [-1, 1]) for (const z of [-14, 0, 14]) for (const dz of [-4.5, 4.5]) {
        const [hx, hy, hz] = shipPoint(side * 4.4, 4.8, z + dz, state);
        from.set(side * 15.5, 10.05, z); to.set(hx, hy, hz);
        mid.copy(from).add(to).multiplyScalar(0.5); dir.copy(to).sub(from);
        this.q.setFromUnitVectors(up, dir.clone().normalize());
        this.m4.compose(mid, this.q, V(1, dir.length(), 1));
        this.cables.setMatrixAt(k++, this.m4);
      }
      this.cables.instanceMatrix.needsUpdate = true;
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

  /** four sails unfurl in order and belly with the gust; furled bundles show until their sail drops */
  private poseSails(state: ShipState, t: number) {
    const ship = this.ship;
    for (const sail of ship.sails) {
      const drop = smooth(clamp01(state.sail * 1.4 - sail.order * 0.13));
      sail.mesh.visible = drop > 0.02 && !state.darkHull;
      if (!sail.mesh.visible) continue;
      const pos = sail.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const uv = sail.mesh.geometry.attributes.uv as THREE.BufferAttribute;
      const belly = drop * (0.4 + 1.55 * state.gust + 0.45 * state.sail);
      for (let i = 0; i < pos.count; i++) {
        const uu = uv.getX(i), vv = uv.getY(i); // vv 1 = head (yard), 0 = foot
        const down = 1 - vv;
        const width = sail.topW + (sail.botW - sail.topW) * down;
        const x = (uu - 0.5) * width * (1 - 0.07 * Math.sin(Math.PI * down));
        const y = sail.yardY - down * sail.h * drop + 0.55 * (2 * uu - 1) ** 2 * down ** 3 * drop;
        const z = sail.z - belly * Math.sin(Math.PI * uu) * Math.sin(Math.PI * Math.min(1, down * 0.92 + 0.08))
          + 0.1 * state.gust * Math.sin(t * 6 - uu * 9 + sail.phase) * down * drop;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      sail.mesh.geometry.computeVertexNormals();
    }
    for (const bundle of ship.furled) {
      if (state.darkHull) { bundle.visible = false; continue; }
      const sail = ship.sails.find((s) => Math.abs(s.z - bundle.position.z) < 0.01 && Math.abs(s.yardY - 0.32 - bundle.position.y) < 0.01);
      bundle.visible = !sail || smooth(clamp01(state.sail * 1.4 - sail.order * 0.13)) < 0.55;
    }
  }
  private poseFlags(state: ShipState, t: number) {
    for (const flag of this.ship.flags) {
      flag.mesh.visible = !state.darkHull;
      if (!flag.mesh.visible) continue;
      const pos = flag.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const uv = flag.mesh.geometry.attributes.uv as THREE.BufferAttribute;
      const amp = 0.055 + 0.17 * state.gust; // gentle fold: the yellow cross must read
      for (let i = 0; i < pos.count; i++) {
        const uu = uv.getX(i), vv = uv.getY(i);
        const taper = flag.pennant ? 1 - uu * 0.52 : 1;
        pos.setXYZ(i,
          Math.sin(t * (4.5 + 6 * state.gust) - uu * 5.2 + flag.phase) * amp * uu,
          (vv - 0.5) * flag.h * taper + 0.07 * uu * Math.sin(t * 3.1 - uu * 4 + flag.phase),
          uu * flag.w); // streams aft (+z)
      }
      pos.needsUpdate = true;
      flag.mesh.geometry.computeVertexNormals();
    }
  }
  /** cannons run out; the camera-side battery recoils in a ripple through the salute, with smoke */
  private poseCannons(state: ShipState, t: number) {
    const ship = this.ship;
    let smokeI = 0;
    ship.cannonData.forEach((d, i) => {
      const firing = d.side < 0 ? clamp01(state.salute * 1.55 - (d.idx / 15) * 0.45 - d.row * 0.08) : 0;
      const recoil = firing > 0 && firing < 1 ? Math.sin(firing * Math.PI) * 0.8 : 0;
      const yaw = d.side < 0 ? Math.PI : 0;
      this.q.setFromAxisAngle(V(0, 1, 0), yaw);
      const bx = d.x + d.side * (0.55 - recoil);
      this.m4.compose(this.v.set(bx, d.y, d.z), this.q, this.one);
      ship.cannons.setMatrixAt(i, this.m4);
      this.m4.compose(this.v.set(bx - d.side * 0.25, d.y - 0.12, d.z), this.q, this.one);
      ship.carriages.setMatrixAt(i, this.m4);
      if (d.side < 0 && (d.idx + d.row) % 2 === 0 && smokeI < this.smoke.length) {
        const sm = this.smoke[smokeI++];
        const age = firing;
        sm.s.visible = age > 0.02 && age < 1 && !state.darkHull;
        if (sm.s.visible) {
          const [mx, my, mz] = shipPoint(d.x - 2.6, d.y + 0.15, d.z, state);
          sm.s.position.set(mx - age * 4.2, my + age * 1.7, mz + age * 0.7);
          const s = 1.5 + age * 5.2;
          sm.s.scale.set(s, s * 0.82, 1);
          sm.mat.opacity = 0.72 * Math.sin(Math.PI * Math.min(1, age * 1.12));
          sm.mat.rotation = age * 0.7 + d.idx;
        }
      }
    });
    ship.cannons.instanceMatrix.needsUpdate = true;
    ship.carriages.instanceMatrix.needsUpdate = true;
    void t;
  }

  /** Boat hulls under the cast boat folk (exact cast spots per shot), tow boats ahead on departure,
   *  rescue boats drifting 1.6 m toward the hull as sink rises (matching cast), workers' boats raised. */
  private poseBoats(id: number, t: number, state: ShipState) {
    const spots: Record<number, [number, number][]> = {
      1: [[-15.5, -20], [-16.5, -12.5], [-15, -6], [-15, 7], [-16.5, 14], [-15.5, 21]],
      2: [[-12, -24], [-10, -14], [-13, 12], [-9, 22], [9, -26], [11, 18], [12, -8], [10, 28]],
      6: [[-11, -20], [-9, 16], [10, -24], [12, 10], [-13, 26], [9, 30]],
      9: [[-12.5, -18], [-11, -6], [-12, 6], [-11.5, 18], [8, -20], [9.5, 14], [-13, 28], [7, 26]],
      11: [[-11, -15], [-10, -9], [-11, 12], [-10, 19]],
    };
    const fallback: [number, number][] = [[-13, -26], [12, -18], [-14, 20], [13, 24], [-16, 34], [14, -34], [-15, -38], [15, 40]];
    const list = spots[id] ?? fallback;
    const bobK = id === 1 ? (i: number) => 0.04 * Math.sin(t * 1.7 + i * 2.3) : (i: number) => 0.04 * Math.sin(t * 1.9 + i * 1.7);
    this.boats.forEach((boat, bi) => {
      const g = boat.g;
      if (boat.kind === "towA" || boat.kind === "towB") {
        const s = boat.kind === "towA" ? -1 : 1;
        const towing = id >= 6 && id <= 8;
        const x = towing ? s * 3.6 : 13.2, z = towing ? -47.5 : s * 38;
        g.visible = state.scene !== "museum" && state.scene !== "explain";
        g.position.set(x, 0.05 + 0.05 * Math.sin(t * 1.6 + boat.phase) * (1 + state.gust), z);
        g.rotation.set(0.02 * Math.sin(t * 1.3 + boat.phase), towing ? 0.06 * s : Math.PI, 0.03 * Math.sin(t * 1.8 + boat.phase));
        return;
      }
      const i = bi - 2;
      const spot = list[i];
      g.visible = !!spot && state.scene !== "museum" && state.scene !== "explain";
      if (!spot) return;
      let [x, z] = spot;
      if (id === 9) x += Math.sign(x) * -state.sink * 1.6; // rescuers row in (cast does the same)
      if (id === 2 || id === 6) z += 0.5 * Math.sin(t * 0.35 + i * 2.1); // slow drift among the spectators
      g.position.set(x, bobK(i) + 0.03, z);
      const yaw = id === 9 ? (x < 0 ? -Math.PI / 2 + 0.25 : Math.PI / 2 - 0.25) : 0.22 * Math.sin(i * 2.7) + (x > 0 ? Math.PI : 0);
      g.rotation.set(0.025 * Math.sin(t * 1.5 + boat.phase) * (1 + state.gust * 1.6), yaw,
        0.035 * Math.sin(t * 1.85 + boat.phase) * (1 + state.gust * 1.8));
    });
    // tow ropes from the tow boats to the bow while she is being towed out
    const towing = id >= 6 && id <= 8;
    this.towRopes.visible = towing;
    if (towing) {
      const pos = this.towRopes.geometry.attributes.position as THREE.BufferAttribute;
      [-1, 1].forEach((s, i) => {
        const boat = this.boats[i].g.position;
        const [bx, by, bz] = shipPoint(s * 1.6, 7.6, -33.5, state);
        pos.setXYZ(i * 2, boat.x, 0.95, boat.z + 4.2);
        pos.setXYZ(i * 2 + 1, bx, by, bz);
      });
      pos.needsUpdate = true;
    }
  }
  private poseGulls(t: number, state: ShipState) {
    const show = state.scene === "harbour" || state.scene === "test" || state.scene === "raised";
    this.gulls.visible = show;
    if (!show) return;
    const scatter = 1 + state.salute * 0.9 + state.sink * 0.5;
    for (let i = 0; i < 6; i++) {
      const a = t * (0.16 + (i % 3) * 0.03) + i * 2.4;
      const rad = (17 + (i % 4) * 4.5) * scatter;
      const cx = -7 + Math.cos(a) * rad * 0.55, cz = Math.sin(a) * rad;
      const cy = 24 + (i % 5) * 2.6 + Math.sin(t * 0.9 + i * 1.8) * 1.3 + state.salute * 5;
      const flap = Math.sin(t * (5.5 + (i % 3)) + i * 2.2) * 0.7;
      const heading = Math.atan2(-Math.sin(a) * rad, Math.cos(a) * rad * 0.55);
      for (const side of [-1, 1]) {
        const e = new THREE.Euler(0, heading, side * flap, "YXZ");
        this.q.setFromEuler(e);
        this.m4.compose(this.v.set(cx, cy, cz), this.q, V(side * 1.75, 1.75, 1.75));
        this.gulls.setMatrixAt(i * 2 + (side < 0 ? 0 : 1), this.m4);
      }
    }
    for (let i = 12; i < 20; i++) { this.m4.makeScale(0, 0, 0); this.gulls.setMatrixAt(i, this.m4); } // 6 birds only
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
  vec2 wp = vWP.xz + vec2(0.22 * wTime * (1.0 + wGust), 0.13 * wTime);
  vec4 mk = mix(texture2D(wNearTex, wp / 15.0), texture2D(wFarTex, wp / 55.0 + 0.37), smoothstep(30.0, 100.0, wd));
  mk.rgb *= mix(0.3, 1.0, smoothstep(9.0, 48.0, wd)); // foreground water stays calm: no chalk scribbles
  wc = mix(wc, wTrough, mk.g * (0.3 + 0.2 * wGust));
  wc = mix(wc, wCrest, mk.r * (0.32 + 0.3 * wGust));
  wc = mix(wc, wGlint, mk.b * (0.08 + 0.2 * wf) * (0.6 + 0.8 * wGust));
  diffuseColor.rgb = wc;`;
