// Timeline of "Wow! Signal" (reel3, 96.0 s Hindi/Hinglish, 10 shots, one per script line).
// Script/windows: ~/workspace/user/files/WOW_Signal.md. Contracts: projects/wow-signal/CONTRACTS.md +
// SHOT_PLAN.md (binding). 1080x1920, 30 fps, TOTAL=2880, no captions (diegetic 6EQUJ5 + handwritten
// Wow! only), grain off. Accuracy: 6EQUJ5 = intensity scale (peak ~30x background), 1420 MHz hydrogen
// proximity, Jerry line = condensed 1994 interview adaptation, 2026 cloud/flare = hypothesis only,
// radio visuals are illustrative sonification, never an "original recording".
//
// Coordinates (metres, camera side -x everywhere):
// - Big Ear field at origin: ground plane y=0, x -30..30, z -14..14; flat reflector wall z=-16
//   (x -26..26, height ~14, tilted back ~20 deg); parabolic reflector z=+16 facing -z; feed horn
//   near z=+6. The 52 m structure is framed on -x diagonals so it fits 9:16 by cropping the panel
//   ends by design. Equipment building should sit near the feed (screen edge in shot 2's last key).
// - Office set OFFICE_X=200: floor y=0, desk top y=1.05, printout sheet centre (200, 1.06, 0)
//   tilted toward camera (-x); Jerry stands +x side of the desk facing -x/camera (shots 3-5 CU
//   cameras assume exactly this; hands/pen align to the sheet centre).
// - Graph set GRAPH_X=300: dark void, six bars in the x=300 plane arranged along z (span ~z -3.6..3.6,
//   +-4.09 incl. bar/label width), baseline y=0, peak (U) bar ~6.5 m, "30x" sign above U at y~7.45
//   (shot 6 frames all six with margin from ~18 m at fov 54; 9:16 horizontal FOV is the constraint).
// - Cosmos COSMOS_X=400: hydrogen atom motif near (400, 3.1, 0), wave ribbon + distant galaxy light
//   beyond it at +x (camera pulls through stars toward it, shot 7).
// - Cloud CLOUD_X=520: cold hydrogen cloud centre (520, 3.2, 0), flare star beyond/above it (+x/+y).
// - Ending END_X=640: hero printout sheet floating against starfield, centre (640, 2.15, 0) facing
//   -x, ~0.9 m wide so 6EQUJ5 + Wow! read at shot start, then slow pull-back (shot 10).
//
// Camera grammar: smootherstep glides 18-40 f, every hold creeps (drift + pushK, no static hold
// >= 4 f), ~4 deg (0.07 rad) rolls on emphasis (pulse shot 1, Wow! shot 4, graph peak shot 6,
// flare shot 9), foreground framing in shots 2 (truss/panel end), 3 (lamp/papers), 5 (desk edge),
// 10 (printout edge) — world builds that foreground, hence FOREGROUND=[]. DOF: printout/Jerry
// close-ups cInf 12-15, wides 0 (see DOF table).
export const FPS = 30;
export const TOTAL = 2880; // exactly 96.0 s at 30 fps
export const OFFICE_X = 200; // office/printout interior set centre (floor y=0, desk top y=1.05)
export const GRAPH_X = 300; // intensity-graph explainer set centre (dark void)
export const COSMOS_X = 400; // hydrogen/cosmos set centre
export const CLOUD_X = 520; // cold hydrogen cloud + flare set centre
export const END_X = 640; // ending hero printout against starfield
export type V3 = [number, number, number];

// Legacy maryceleste export names kept as aliases so copied world/cast/build imports still resolve
// while those files are adapted (semantics remapped; prefer the Wow! names above in new code).
export const CABIN_X = OFFICE_X;
export const INQUIRY_X = GRAPH_X;
export const DECK_Y = 1.05; // was ship deck; now office desk-top height
export const QUAY_Y = 0; // was quay top; now Big Ear ground plane

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** reference camera ease: symmetric smootherstep (attack = release) */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
/** smoothstep interpolation through [t, value] keys, clamped at the ends */
const curve = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + (y1 - y0) * smooth((x - x0) / (x1 - x0));
  }
  return pts[pts.length - 1][1];
};

// ---------------- shots ----------------
// One shot per script line (user-file windows). Light arc: night hook -> dusk telescope -> warm
// office discovery -> graph void -> cosmos -> seasons search -> cold cloud -> unresolved final.
export type Light = "night" | "dusk" | "office" | "warm" | "graph" | "cosmos" | "search" | "cloud" | "final";
export type Crowd = "none" | "office" | "jerry" | "searchers";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
export const SHOTS: ShotDef[] = [
  { id: 1,  a: 0,    b: 150,  light: "night",  crowd: "none",      tau: (t) => t }, // 0-5s    hook: pulse arrives
  { id: 2,  a: 150,  b: 510,  light: "dusk",   crowd: "none",      tau: (t) => t }, // 5-17s   Big Ear 1977 recording
  { id: 3,  a: 510,  b: 840,  light: "office", crowd: "office",    tau: (t) => t }, // 17-28s  Ehman scans printout
  { id: 4,  a: 840,  b: 1020, light: "office", crowd: "office",    tau: (t) => t }, // 28-34s  red circle + Wow!
  { id: 5,  a: 1020, b: 1230, light: "warm",   crowd: "jerry",     tau: (t) => t }, // 34-41s  Jerry reflective line
  { id: 6,  a: 1230, b: 1560, light: "graph",  crowd: "none",      tau: (t) => t }, // 41-52s  intensity bars, peak ~30x
  { id: 7,  a: 1560, b: 1860, light: "cosmos", crowd: "none",      tau: (t) => t }, // 52-62s  hydrogen frequency/cosmos
  { id: 8,  a: 1860, b: 2100, light: "search", crowd: "searchers", tau: (t) => t }, // 62-70s  searching, seasons pass
  { id: 9,  a: 2100, b: 2520, light: "cloud",  crowd: "none",      tau: (t) => t }, // 70-84s  2026 cloud/flare hypothesis
  { id: 10, a: 2520, b: 2880, light: "final",  crowd: "none",      tau: (t) => t }, // 84-96s  unresolved pull-back
];
/** crossfades (frames) at place/time changes: hook->1977 field, into the office, out to the graph
 *  void, cosmos, back to the field for the search, out to the cloud, into the ending. Shots 4/5 are
 *  continuous with 3/4 (same office, same hour), so they hard-cut. */
export const XFADE: Record<number, number> = { 2: 8, 3: 10, 6: 10, 7: 10, 8: 10, 9: 10, 10: 12 };
/** no white flash in this reel (the pulse blooms via SignalState.glow, never a frame flash) */
export const FLASH_AT = -1;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** event times in seconds (script-line onsets from CONTRACTS; reactions land 0-3 f before their
 *  word in cast/world). Extra beats: find = eyes stop on 6EQUJ5, wowWord = spoken "Wow!",
 *  peak = graph U bar tops out (~30x), flare = cloud flare brightest (hypothesis, then dims). */
export const EVENTS: Record<string, number> = {
  hook: 0, telescope: 5, printout: 17, wow: 28, jerry: 34,
  scale: 41, hydrogen: 52, search: 62, cloud: 70, ending: 84,
  pulse: 2.2, circle: 30.5,
  find: 25, wowWord: 32.5, peak: 47.5, flare: 77.8,
};

// ---------------- signal state ----------------
export type SignalState = {
  scene: "hook" | "telescope" | "printout" | "wow" | "jerry" | "scale" | "hydrogen" | "search" | "cloud" | "ending";
  pulse: number;  // 0..1 illustrative radio-signal strength (rings/beam/bars/sonification envelope)
  glow: number;   // 0..1 emissive bloom driver (feed, printout highlight, bars, flare, final sheet)
  fog: number;    // 0..1 atmosphere haze
  season: number; // 0..1 year cycle (0.62 ~ mid-August 1977; spins fast in the search shot)
};
const SCENES: SignalState["scene"][] = ["hook", "telescope", "printout", "wow", "jerry", "scale", "hydrogen", "search", "cloud", "ending"];
export const sceneOf = (id: number): SignalState["scene"] => SCENES[id - 1] ?? "hook";
/** per-shot signal/atmosphere envelope; t is absolute seconds. Deterministic, no noise. */
export const signalState = (id: number, t: number): SignalState => {
  switch (id) {
    case 1: { // hook: pulse ring descends to the feed, blooms at ~2.7 s, fades into uneasy pause
      const pulse = curve([[0, 0], [1.8, 0], [2.2, 0.55], [2.7, 1], [3.6, 0.45], [4.6, 0.08], [5, 0]], t);
      return { scene: "hook", pulse, glow: 0.15 + 0.85 * pulse, fog: 0.18, season: 0.62 };
    }
    case 2: { // telescope: recording builds, printout emerging beat near the end
      const pulse = curve([[5, 0.1], [9, 0.35], [13, 0.5], [16, 0.8], [17, 0.6]], t);
      return { scene: "telescope", pulse, glow: 0.3 + 0.4 * pulse, fog: curve([[5, 0.1], [17, 0.2]], t), season: 0.62 };
    }
    case 3: // printout: quiet office, lamp glow only until his eyes stop (EVENTS.find)
      return { scene: "printout", pulse: 0, glow: curve([[17, 0.3], [25, 0.35], [28, 0.55]], t), fog: 0, season: 0.62 };
    case 4: // wow: glow rises with the red circle and the handwritten Wow!
      return { scene: "wow", pulse: 0.2, glow: curve([[28, 0.4], [30.5, 0.6], [32.5, 0.85], [34, 0.65]], t), fog: 0, season: 0.62 };
    case 5: // jerry: warm reflective hold
      return { scene: "jerry", pulse: 0.1, glow: 0.45, fog: 0, season: 0.62 };
    case 6: { // scale: 6 E Q U J 5 rise/fall as strength bars, U peaks ~30x at EVENTS.peak
      const pulse = curve([[41, 0], [43, 0.18], [45, 0.38], [46.5, 0.62], [47.5, 1], [49, 0.55], [50.5, 0.3], [52, 0.12]], t);
      return { scene: "scale", pulse, glow: 0.1 + 0.9 * pulse, fog: 0, season: 0.62 };
    }
    case 7: // hydrogen: gentle wave-ribbon pulse through the cosmos pull
      return { scene: "hydrogen", pulse: 0.35 + 0.2 * Math.sin(1.4 * t), glow: 0.55, fog: 0.08, season: 0.62 };
    case 8: { // search: seasons/years cycle fast (one year per 2 s), search pulses decay to silence
      const lt = Math.max(0, t - 62);
      return {
        scene: "search",
        pulse: clamp01(Math.exp(-lt / 4) * (0.5 + 0.5 * Math.sin(6 * t))),
        glow: 0.2, fog: 0.25 + 0.15 * Math.sin(Math.PI * lt), season: (lt / 2) % 1,
      };
    }
    case 9: { // cloud: flare brightens the cold cloud radio-bright, then dims — tentative hypothesis
      const glow = curve([[70, 0.15], [74, 0.25], [76.5, 0.7], [77.8, 1], [79.5, 0.65], [82, 0.3], [84, 0.18]], t);
      return { scene: "cloud", pulse: 0.8 * glow, glow, fog: 0.12, season: 0.62 };
    }
    default: // 10 ending: faint echo, glow dies into the silence tail
      return {
        scene: "ending",
        pulse: curve([[84, 0.05], [88, 0.22], [91, 0.1], [96, 0]], t),
        glow: curve([[84, 0.35], [90, 0.25], [96, 0.12]], t),
        fog: 0.2, season: 0.62,
      };
  }
};
// Legacy aliases (copied maryceleste world/cast import these names; see header note).
export type ShipState = SignalState;
export const shipState = signalState;
/** was ship-local -> world through heel; no heel here, identity (kept for copied cast imports) */
export const shipPoint = (x: number, y: number, z: number, _s?: SignalState): V3 => [x, y, z];

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: camera slides toward the look point by factor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** slow continuous drift between two framings over [f0, f1] (tracking / rising / arc moves), eased at both ends */
const drift = (f: number, f0: number, f1: number, a: Shot, b: Shot): Shot => {
  const k = glide((f - f0) / Math.max(1, f1 - f0));
  return {
    pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
    look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
    fov: (a.fov ?? 40) + ((b.fov ?? 40) - (a.fov ?? 40)) * k,
    roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * k,
  };
};
const creep = (f: number, f0: number, f1: number, a: Shot, b: Shot, rate = 0.0006): Shot => {
  const d = drift(f, f0, f1, a, b);
  return dolly(d.pos, d.look, pushK(f, f0, rate), { fov: d.fov, roll: d.roll });
};

// Shot 1 HOOK (night): Big Ear silhouette low in frame under starfield/Milky Way. QA R1: the old
// close SW diagonal looked THROUGH the parabolic mesh cage and the structure was unreadable, so the
// camera now sits far west-southwest (x~-54, z~+19, west of both panel ends, never behind/through
// the parabolic) on the corridor axis: flat reflector wall recedes at frame left, ground plane
// centre, feed horn centre-right, parabolic top-edge curve at frame right, full beam path
// (sky -> flat -> parabolic -> feed) in frame, sky filling the top ~40%. Slow push-in; glide at f60
// (pulse, EVENTS.pulse) punches in along the same axis with a ~4 deg roll, then uneasy hold.
const S1a = (f: number) => creep(f, 0, 150,
  { pos: [-56, 14, 20], look: [11, 9.5, 0], fov: 59, roll: 0.02 },
  { pos: [-51, 12.5, 17.5], look: [10, 8.5, -1], fov: 58, roll: -0.03 }, 0.0007);
const S1b = (f: number) => dolly([-47, 11.5, 15.5], [8, 7.5, -1], pushK(f, 60, 0.0008, 0.0022, 30), { fov: 57, roll: -0.07 });
// Shot 2 TELESCOPE (dusk->night): 12 s glide along the structure in three legs, all on the same
// west-southwest corridor axis as shot 1 (QA R1: the old legs put the ground plane centre-frame
// with both reflectors cropped out). Leg A: flat reflector wall hero at frame left, ground plane +
// feed below/right. Leg B: widen to the both-walls framing — flat wall left AND parabolic curve
// right in frame together during the glide. Leg C: push in (staying west of the parabolic west
// end, x<=-30, so the lens never sits behind its mesh) toward the feed horn + equipment building
// as the printout emerges, parabolic curve still receding at frame right.
const S2a = (f: number) => creep(f, 150, 300,
  { pos: [-50, 12, 18], look: [9, 6.5, -2], fov: 58, roll: 0.03 },
  { pos: [-54, 13.5, 20], look: [11, 6, -0.5], fov: 59, roll: 0 }, 0.0005);
const S2b = (f: number) => creep(f, 300, 430,
  { pos: [-54, 13, 20], look: [11, 6, 0], fov: 59, roll: 0 },
  { pos: [-42, 9.5, 16], look: [7, 5, 1], fov: 57, roll: -0.03 }, 0.0005);
const S2c = (f: number) => creep(f, 430, 510,
  { pos: [-36, 8.5, 15], look: [5, 4.4, 4.5], fov: 56, roll: -0.02 },
  { pos: [-30, 6.5, 13], look: [5, 3.4, 7], fov: 55, roll: 0.04 }, 0.0008);
// Shot 3 PRINTOUT (office): over the desk from the lamp side (lamp/papers foreground), Jerry beyond
// the printout (+x, facing camera) scanning fanfold columns; camera glides along the paper rows
// (z -1.7 -> +0.6), then at f720 pushes toward the 6EQUJ5 column as his eyes stop (EVENTS.find).
const S3a = (f: number) => creep(f, 510, 720,
  { pos: [OFFICE_X - 2.9, 2.05, -1.7], look: [OFFICE_X + 0.4, 1.2, -0.2], fov: 48, roll: 0.025 },
  { pos: [OFFICE_X - 2.5, 1.85, 0.6], look: [OFFICE_X + 0.2, 1.1, 0.25], fov: 46, roll: -0.01 }, 0.0006);
const S3b = (f: number) => dolly([OFFICE_X - 1.5, 1.6, 0.75], [OFFICE_X, 1.06, 0.1],
  pushK(f, 720, 0.0009, 0.002, 40), { fov: 44, roll: -0.045 });
// Shot 4 WOW (office hero CU): red pen circles 6EQUJ5 (EVENTS.circle f915) and Wow! is written
// beside it; punch + ~4 deg roll on the circle, then a readable creeping hold. QA R1: at the old
// ~1.1 m the foreground Jerry card's torso/arm covered the column entirely, and the Wow! ink
// (sheet-local x -0.22..+0.04, column at x~-0.02) ran off the left edge. Camera now pulls back to
// ~1.6 m, oblique on the -z side, look shifted +z so the full 6EQUJ5 column + red circle + whole
// Wow! word sit left-of-centre with margin (Wow! ~16-64% of frame width at the hold), while cast's
// shrunk/shifted Jerry (scale 1.0, left-hand pen) parks his torso at the right edge, arm reaching
// in from the right. Distance to the sheet centre stays < 1.7 m so cast's foreground-card rule
// still draws pen/hand OVER the sheet.
const S4a = (f: number) => creep(f, 840, 1020,
  { pos: [OFFICE_X - 1.45, 1.62, -0.52], look: [OFFICE_X + 0.02, 1.05, 0.02], fov: 47, roll: -0.02 },
  { pos: [OFFICE_X - 1.4, 1.58, -0.44], look: [OFFICE_X + 0.02, 1.04, 0.04], fov: 46.5, roll: 0.02 }, 0.0005);
const S4b = (f: number) => dolly([OFFICE_X - 1.38, 1.56, -0.4], [OFFICE_X + 0.02, 1.03, 0.05],
  pushK(f, 915, 0.0006, 0.0018, 35), { fov: 46, roll: 0.07 });
// Shot 5 JERRY (warm): medium shot, Jerry holding the printout, desk edge foreground across the
// bottom; slow creep push + slight arc, small roll as he shakes his head / smiles reflectively.
const S5a = (f: number) => creep(f, 1020, 1230,
  { pos: [OFFICE_X - 2.5, 1.95, -1.45], look: [OFFICE_X + 0.7, 1.4, 0.1], fov: 47, roll: 0.02 },
  { pos: [OFFICE_X - 2.1, 1.85, -0.7], look: [OFFICE_X + 0.65, 1.38, 0.15], fov: 46, roll: -0.015 }, 0.0007);
const S5b = (f: number) => dolly([OFFICE_X - 2.15, 1.82, -0.55], [OFFICE_X + 0.65, 1.38, 0.15],
  pushK(f, 1110, 0.0008, 0.0016, 30), { fov: 46, roll: -0.04 });
// Shot 6 SCALE (graph void): six glowing bars 6 E Q U J 5 (span z -4.09..4.09 incl. labels, peak
// ~6.5 m tall + "30x" sign above U, baseline noise ticks below); slow lateral drift so bars
// rise/fall in sequence, punch + ~4 deg roll as U peaks ~30x (EVENTS.peak f1425). Bars = strength,
// not a password. QA R1: at ~15 m / fov 50 in 9:16 the outer bars (6 and J/5) cropped off both
// edges. Camera now stays ~17-20 m out at fov 54, near-frontal (lateral drift only +-1.8 m, look
// z=0) with gentler creep/punch rates, so all six bars + labels + sign keep >= ~7% frame margin
// at every frame including the peak punch and the shot tail; U + sign still dominate centre-right.
const S6a = (f: number) => creep(f, 1230, 1560,
  { pos: [GRAPH_X - 20, 3.7, -1.8], look: [GRAPH_X, 3.1, 0], fov: 54, roll: 0.015 },
  { pos: [GRAPH_X - 19, 3.3, 1.8], look: [GRAPH_X, 3.15, 0], fov: 54, roll: -0.015 }, 0.00025);
const S6b = (f: number) => dolly([GRAPH_X - 19.2, 3.2, 0.9], [GRAPH_X, 3.15, 0],
  pushK(f, 1410, 0.00035, 0.001, 40), { fov: 54, roll: 0.07 });
// Shot 7 HYDROGEN (cosmos): pull through stars past the hydrogen atom motif + wave ribbon toward
// distant galaxy light at +x; gentle rising tension, question-beat punch near the end.
const S7a = (f: number) => creep(f, 1560, 1860,
  { pos: [COSMOS_X - 13, 3.2, -5], look: [COSMOS_X + 1, 3.1, 0], fov: 55, roll: -0.02 },
  { pos: [COSMOS_X - 6.5, 4.4, 3.5], look: [COSMOS_X + 7, 3.6, 0.5], fov: 52, roll: 0.035 }, 0.0005);
const S7b = (f: number) => dolly([COSMOS_X - 5, 4.6, 2.5], [COSMOS_X + 8, 3.6, 0.5],
  pushK(f, 1740, 0.0007, 0.0016, 35), { fov: 51, roll: 0.05 });
// Shot 8 SEARCH (field, seasons): seasons/colour cycle fast and scanning arcs fade; subdued, empty
// sky. No answer comes back. QA R1: the old arc swung round to the flat reflector's back truss with
// the telescope mostly out of frame and the searchers tiny on a dominant ground plane. The arc now
// stays on the south-west corridor axis (same readable both-walls framing as shots 1/2, closer):
// flat wall left, parabolic curve right, ground plane + feed centre, and the three searchers
// (~4-5% of frame height) readable against the plane as the camera pushes in. Camera stays west
// of the parabolic west end throughout, so it never sits behind/through its mesh.
const S8a = (f: number) => creep(f, 1860, 2100,
  { pos: [-45, 12.5, 20.5], look: [8, 5.5, -0.5], fov: 58, roll: 0.02 },
  { pos: [-37, 9.5, 16], look: [7, 4.5, 1], fov: 56, roll: -0.02 }, 0.0005);
const S8b = (f: number) => dolly([-36, 9.2, 15], [6, 4.2, 1.5],
  pushK(f, 1980, 0.0006, 0.0012, 30), { fov: 56, roll: -0.04 });
// Shot 9 CLOUD (cold space): drift around the hydrogen cloud; flare key at f2280 punches in with a
// ~4 deg roll as the cloud glows radio-bright (EVENTS.flare), then settles back wider as the glow
// dims — hypothesis feel, restrained wonder, nothing confirmed.
const S9a = (f: number) => creep(f, 2100, 2520,
  { pos: [CLOUD_X - 15, 4.2, -7], look: [CLOUD_X, 3.2, 0], fov: 53, roll: 0.02 },
  { pos: [CLOUD_X - 11, 4.8, 4], look: [CLOUD_X, 3.2, 0], fov: 51, roll: -0.02 }, 0.0005);
const S9b = (f: number) => dolly([CLOUD_X - 9, 4.6, 2], [CLOUD_X, 3.3, 0],
  pushK(f, 2280, 0.0007, 0.002, 40), { fov: 50, roll: 0.07 });
const S9c = (f: number) => dolly([CLOUD_X - 13, 4.4, 5], [CLOUD_X, 3.2, 0],
  pushK(f, 2400, 0.0006), { fov: 51, roll: -0.01 });
// Shot 10 ENDING (final): hero printout sheet against starfield, 6EQUJ5 + Wow! readable once more
// at the start (sheet ~80% of frame width), then one continuous slow pull-back into the stars,
// unresolved; faint counter-creep so the last frames never freeze as the drift eases out. QA R1:
// the old pull-back (2.9 m -> 8.5 m) shrank the sheet to ~20% of frame width and unreadable by
// mid-shot. It is now much gentler (2.5 m -> 4.6 m): sheet still ~45%+ of frame width at ~92 s
// (6EQUJ5 + Wow! readable) and ~40% at the final frame, stars closing in around it.
const S10a = (f: number) => creep(f, 2520, 2880,
  { pos: [END_X - 2.5, 2.55, -0.5], look: [END_X, 2.15, 0], fov: 44, roll: 0.035 },
  { pos: [END_X - 4.6, 3.1, -1.6], look: [END_X, 2.2, 0], fov: 47, roll: -0.02 }, 0.00025);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 60, dur: 30, s: S1b }],       // punch to feed on the pulse
  2: [{ f: 150, s: S2a }, { f: 300, dur: 40, s: S2b }, { f: 430, dur: 36, s: S2c }], // reflector -> ground/parabolic -> feed
  3: [{ f: 510, s: S3a }, { f: 720, dur: 36, s: S3b }],    // glide rows, push to 6EQUJ5 column
  4: [{ f: 840, s: S4a }, { f: 915, dur: 30, s: S4b }],    // hero CU, circle/Wow! punch + roll
  5: [{ f: 1020, s: S5a }, { f: 1110, dur: 32, s: S5b }],  // Jerry medium, creep push
  6: [{ f: 1230, s: S6a }, { f: 1410, dur: 36, s: S6b }],  // bars full frame, peak punch + roll
  7: [{ f: 1560, s: S7a }, { f: 1740, dur: 36, s: S7b }],  // cosmos pull, question beat
  8: [{ f: 1860, s: S8a }, { f: 1980, dur: 32, s: S8b }],  // seasons arc, scanning fades
  9: [{ f: 2100, s: S9a }, { f: 2280, dur: 36, s: S9b }, { f: 2400, dur: 36, s: S9c }], // flare punch, settle back
  10: [{ f: 2520, s: S10a }],                              // continuous pull-back to f2880
};

// Impact kick: image offset flips sign every frame (~3 px at 720p per unit), decays to 0 in 7 f.
// Only the hook pulse landing; the rest of the reel stays eerily smooth (silence tail included).
const KICKS: [number, number][] = [[EVENTS.pulse, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id] ?? CAMS[1], f);
  const a = kickAt(f / FPS);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a; // metres at the look distance for 3 px x a
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
/** frame at which the current key's move has finished (for picking billboard views per key, not per frame) */
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id] ?? []) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens: depth of field + foreground framing ----------------
/** Lens blur per beat (thin lens). cInf = blur-disc radius in px at 1080x1920 for things at infinity; 0 = sharp.
 *  Close-ups 12-15, medium 9-12, wides 0 (cosmos/cloud keep a whisper so stars/cloud separate).
 *  Entries switch on cuts or ramp with the camera glide they share f/dur with. focus = world point
 *  (else the camera look point). Focus always sits ON the story subject (printout/Jerry/bars). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0, focus: () => [0, 8, 0] },                              // hook wide: silhouette + stars sharp
  { f: 150, cInf: 0, focus: () => [0, 5, 0] },                            // telescope wide: whole structure sharp
  { f: 510, cInf: 9, focus: () => [OFFICE_X, 1.06, 0] },                 // printout scan: sheet sharp, lamp fg soft
  { f: 720, dur: 36, cInf: 13, focus: () => [OFFICE_X, 1.06, 0.1] },      // push to 6EQUJ5 column
  { f: 840, cInf: 14, focus: () => [OFFICE_X, 1.06, 0.05] },             // Wow! hero CU: sheet razor sharp
  { f: 1020, cInf: 12, focus: () => [OFFICE_X + 0.7, 1.45, 0.1] },       // Jerry medium: face/printout sharp
  { f: 1230, cInf: 0, focus: () => [GRAPH_X, 3, 0] },                     // graph: every bar + label sharp
  { f: 1560, cInf: 3, focus: () => [COSMOS_X, 3.1, 0] },                  // cosmos: atom sharp, stars separate
  { f: 1860, cInf: 0, focus: () => [0, 6, 0] },                           // search wide: field sharp through seasons
  { f: 2100, cInf: 3, focus: () => [CLOUD_X, 3.2, 0] },                   // cloud: puffs sharp, space soft
  { f: 2280, dur: 36, cInf: 5, focus: () => [CLOUD_X, 3.3, 0] },          // flare punch
  { f: 2400, dur: 36, cInf: 3, focus: () => [CLOUD_X, 3.2, 0] },          // settle back
  { f: 2520, cInf: 12, focus: () => [END_X, 2.15, 0] },                   // ending sheet readable, stars soft
  { f: 2640, dur: 150, cInf: 4, focus: () => [END_X, 2.2, 0] },           // pull-back: focus widens into starfield
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
/** what the lens focuses on (DOF): the DOF table's focus point, else the camera look point */
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};

/** near framing props: world builds its own foreground (truss/panel end shot 2, lamp/papers shot 3,
 *  desk edge shot 5, printout edge shot 10), so none here — foreground framing is in the cameras above */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
