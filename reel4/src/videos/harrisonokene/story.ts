// Timeline of "60 Hours Underwater — Harrison Okene" (reel4, 104.0 s Hindi/Hinglish, 11 shots, one
// per script line). Script/windows: ~/workspace/user/files/60_Hours_Underwater.md (windows below match
// it exactly). 1080x1920, 30 fps, TOTAL=3120, no captions (diegetic monitor/clock text only), grain
// off. Accuracy: 26 May 2013, Nigerian tugboat cook Harrison Okene, air pocket in the sunken wreck,
// rescued after 60+ hours; Harrison's cold line is a later interview, Colby Werrett's "woh zinda hai"
// is the documented rescue moment (Hindi recreation, not original audio); 12 aboard, Harrison the
// sole survivor. SFX/score are illustrative recreations.
//
// Coordinates (metres, camera side -x everywhere, sets spaced 200 apart on +x):
// - Wreck WRECK_X=0 (shots 1, 7, 8, 10a): seabed y=0, inverted tug hull length z -11..11, beam
//   x -3.4..3.4, keel up ~y=4.6, settled roll ~132 deg (state.roll). Encounter point (0, 1.65, 0):
//   diver centred ~(0, 1.7, -1.1) facing +z into a dark hull opening at z~+0.9, Harrison's hand/arm
//   emerges from that opening reaching -z (hook CU + grab bookend assume exactly this staging).
// - Sea SEA_X=200 (shots 2, 3): sea surface y=0, tug afloat centre (200, 0, 0), length z -11..11
//   (bow -z), beam x 196.6..203.4, deck DECK_Y=1.6, wheelhouse top ~y=5.2, mast ~y=8. Harrison on
//   deck by the galley/cabin door ~(200.8, 1.6, 2.5) facing -x/camera (shot 2 medium assumes this).
//   Capsize (shot 3) is EXTERIOR: world rolls the tug group about the z axis through (200, 0, 0) by
//   state.roll (positive = masthead leans toward -x/camera, shipPoint formula) and sinks it by
//   ~state.flood (hull submerges as flood -> 1, bubbles/debris up); the cabin flood itself is state
//   only (waterY) until the shot 4 interior. By f780 the inverted hull is mostly under, dark.
// - Cabin CABIN_X=400 (shots 4, 5, 6): air-pocket interior built in SETTLED orientation (do NOT
//   re-rotate by state.roll; roll there is narrative only, for dangling props). Floor y=0, ceiling
//   y=2.6, back wall x=402.2, open camera wall x=397.8, side walls z=+-2.7, bunk along the back
//   wall, toilet cubicle at the -z end. Water plane y=state.waterY (settles 1.1, air pocket above);
//   Harrison hero spot (400.6, waterline, 0.4), head ~y=1.55 standing in the water, facing -x.
// - Control CONTROL_X=600 (shot 9): rescue control room, floor y=0, monitor wall x=602.5, desk top
//   y=0.95, coordinator seated/standing ~(601, 0, 0.3) facing -x/camera, monitors behind him (+x).
// - Chamber CHAMBER_X=800 (shot 10b): decompression chamber, horizontal cylinder axis along z,
//   centre (800, 1.5, 0), radius ~1.1, z -2.2..2.2, round window on the -x side centred
//   (798.9, 1.6, 0) with Harrison's face behind it (window push assumes exactly this).
// - Ending END_X=1000 (shot 11): rescue-vessel deck y=0 at dawn, sea horizon y=-1.6, superstructure
//   behind at +x; Harrison standing (1000.6, 0, 0) facing -x, diver beside him at z~+0.9. Camera
//   starts a medium two-shot and pulls back to the wide sea/vessel framing.
//
// Camera grammar: smootherstep glides 18-40 f, every hold creeps (drift + pushK, no static hold
// >= 4 f), camera rolls on the capsize (counter-roll as the tug goes over) and on both grabs
// (hook f105, rescue grab f2280, ~5 deg), foreground framing in shots 1/8 (hull ribs), 2/3 (wave
// crests), 4 (cabin door frame), 9 (monitor edge), 10 (chamber pipes), 11 (deck rail) — world builds
// that foreground, hence FOREGROUND=[]. DOF: hand/face close-ups cInf 12-15, wides 0 (see DOF table).
export const FPS = 30;
export const TOTAL = 3120; // exactly 104.0 s at 30 fps
export const WRECK_X = 0; // sunken inverted tug on the seabed (hook / tapping / light pass / extraction)
export const SEA_X = 200; // tug afloat on the surface (sea intro + exterior capsize)
export const CABIN_X = 400; // air-pocket cabin interior (settled orientation, waterY plane)
export const CONTROL_X = 600; // rescue control room (comms beat)
export const CHAMBER_X = 800; // decompression chamber (round window on -x side)
export const END_X = 1000; // ending: rescue-vessel deck at dawn, pull-back to sea
export type V3 = [number, number, number];

// Legacy wowsignal export names kept as aliases so copied world/cast/build imports still resolve
// while those files are adapted (semantics remapped to the nearest Okene set; prefer names above).
export const OFFICE_X = CONTROL_X; // was office interior -> control room
export const GRAPH_X = CHAMBER_X; // was graph void -> chamber set
export const COSMOS_X = SEA_X; // was cosmos -> sea surface set
export const CLOUD_X = WRECK_X; // was hydrogen cloud -> wreck set
export const INQUIRY_X = CONTROL_X; // was maryceleste inquiry room -> control room
export const DECK_Y = 1.6; // tug deck height above sea surface (SEA set)
export const QUAY_Y = 0; // was quay top -> sea surface / seabed plane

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
// One shot per script line (user-file windows). Light arc (union reused from wowsignal; grade/lights
// remap the palettes): torch-lit wreck night -> warm sea dusk -> storm cloud capsize -> dark cabin
// night (air pocket / cold / waiting) -> searching torch -> control-room office -> warm rescue ->
// dawn final.
export type Light = "night" | "dusk" | "office" | "warm" | "graph" | "cosmos" | "search" | "cloud" | "final";
export type Crowd = "none" | "office" | "jerry" | "searchers" | "crew" | "harrison" | "divers" | "control";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
export const SHOTS: ShotDef[] = [
  { id: 1,  a: 0,    b: 150,  light: "night",  crowd: "divers",   tau: (t) => t }, // 0-5s     hook: hand grabs the diver
  { id: 2,  a: 150,  b: 390,  light: "dusk",   crowd: "crew",     tau: (t) => t }, // 5-13s    26 May 2013, tug at sea
  { id: 3,  a: 390,  b: 780,  light: "cloud",  crowd: "crew",     tau: (t) => t }, // 13-26s   capsize + flooding + sinking
  { id: 4,  a: 780,  b: 1110, light: "night",  crowd: "harrison", tau: (t) => t }, // 26-37s   air pocket in the cabin
  { id: 5,  a: 1110, b: 1290, light: "night",  crowd: "harrison", tau: (t) => t }, // 37-43s   cold / darkness line (CU)
  { id: 6,  a: 1290, b: 1650, light: "night",  crowd: "harrison", tau: (t) => t }, // 43-55s   two days waiting, praying
  { id: 7,  a: 1650, b: 1950, light: "search", crowd: "divers",   tau: (t) => t }, // 55-65s   tapping, rescue divers search
  { id: 8,  a: 1950, b: 2370, light: "search", crowd: "divers",   tau: (t) => t }, // 65-79s   light passes, reach miss, grab
  { id: 9,  a: 2370, b: 2460, light: "office", crowd: "control",  tau: (t) => t }, // 79-82s   comms: "woh zinda hai!"
  { id: 10, a: 2460, b: 2730, light: "warm",   crowd: "divers",   tau: (t) => t }, // 82-91s   extraction -> decompression chamber
  { id: 11, a: 2730, b: 3120, light: "final",  crowd: "crew",     tau: (t) => t }, // 91-104s  sole survivor, dawn pull-back
];
/** crossfades (frames) at place/time changes: hook->flashback sea, into the cabin air pocket, the
 *  two-day wait, down to the searching divers, control->extraction, chamber->dawn ending. Shots 3
 *  (same tug, continuous), 5/6 (same cabin), 8 (same wreck, continuous) and 9 (comms punch) hard-cut. */
export const XFADE: Record<number, number> = { 2: 8, 4: 10, 6: 10, 7: 10, 10: 8, 11: 12 };
/** no white flash in this reel (both grabs land via camera punch/roll + kickAt, never a frame flash) */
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

/** event times in seconds (script-line onsets; reactions land 0-3 f before their word in cast/world).
 *  Extra beats: grabHook = hook hand closes (3.5 s), capsize = roll passes the point of no return
 *  (~16 s, peaks ~140 deg at 20 s, settled by ~23 s), reachMiss = hand falls short of the passing
 *  light (~68 s), grab = hand closes on the diver (76 s, the music-cut moment), alive = comms line,
 *  chamberCut = shot 10 hard cut wreck->chamber (87 s), clasp = ending hand-clasp echo (~100.5 s). */
export const EVENTS: Record<string, number> = {
  hook: 0, sea: 5, capsizeLine: 13, airpocket: 26, cold: 37, waiting: 43,
  tapping: 55, lightpass: 65, comms: 79, rescue: 82, ending: 91,
  grabHook: 3.5, waveHit: 16, capsize: 16, capsizePeak: 20, settled: 23,
  pocketFind: 30, dayOne: 46, dayTwo: 50, tapFirst: 57.5,
  reachMiss: 68, grab: 76, alive: 79.5, chamberCut: 87, clasp: 100.5,
};

// ---------------- okene state ----------------
export type OkeneState = {
  scene: string;   // hook|sea|capsize|airpocket|cold|waiting|tapping|lightpass|comms|rescue|ending
  roll: number;    // vessel roll, degrees about z (positive = masthead toward -x/camera); settled wreck ~132
  flood: number;   // 0..1 flooding/sinking progress (shot 3 rises; 1 = fully flooded wreck)
  waterY: number;  // cabin water plane height in metres (0 dry -> 1.1 settled air pocket)
  torch: number;   // 0..1 diver torch / practical-light intensity (on in shots 1, 7, 8, 10a)
  grab: number;    // 0..1 Harrison's hand closed on the diver (snaps at 3.5 s and 76 s)
  reach: number;   // 0..1 Harrison reaching out (miss peaks ~68 s, second reach lands the grab)
  pray: number;    // 0..1 praying posture/energy (shot 6, breathing modulation)
  dayFrac: number; // 0..1 day cycle (0 dawn, ~0.5 midday, wraps at 1); cycles twice in shot 6
  rescue: number;  // 0..1 extraction progress (shot 10a)
  chamber: number; // 0..1 decompression-chamber progress (shot 10b)
  // Legacy wowsignal mirrors so copied world/cast code keeps compiling while it is adapted:
  pulse: number;   // tapping/grab envelope (was radio-signal strength)
  glow: number;    // = torch (was emissive bloom driver)
  fog: number;     // underwater murk / storm haze (was atmosphere haze)
  season: number;  // = dayFrac (was year cycle)
};
export type SignalState = OkeneState;
const SCENES = ["hook", "sea", "capsize", "airpocket", "cold", "waiting", "tapping", "lightpass", "comms", "rescue", "ending"];
export const sceneOf = (id: number): string => SCENES[id - 1] ?? "hook";
/** per-shot vessel/water/torch/hand envelope; t is absolute seconds. Deterministic, no noise. */
export const okeneState = (id: number, t: number): OkeneState => {
  const base = {
    scene: sceneOf(id), roll: 132, flood: 1, waterY: 1.1, torch: 0, grab: 0, reach: 0,
    pray: 0, dayFrac: 0.9, rescue: 0, chamber: 0, pulse: 0, glow: 0, fog: 0.5, season: 0.9,
  };
  const done = (s: Partial<OkeneState>): OkeneState => {
    const r = { ...base, ...s };
    r.glow = r.torch; r.season = r.dayFrac; // legacy mirrors always track their source field
    return r;
  };
  switch (id) {
    case 1: { // hook: torch-lit wreck, hand reaches out of the dark and grabs at 3.5 s, held to the cut
      const grab = curve([[0, 0], [3.2, 0], [3.5, 1], [5, 1]], t);
      return done({
        roll: 132 + 0.4 * Math.sin(0.8 * t), torch: 0.93 + 0.07 * Math.sin(7 * t),
        reach: curve([[0, 0], [2.6, 0], [3.5, 1], [5, 1]], t), grab,
        pulse: grab, fog: 0.55, dayFrac: 0.92,
      });
    }
    case 2: { // sea: tug afloat on a building swell, morning; roll amplitude grows toward the storm
      const amp = curve([[5, 1.6], [10, 3], [13, 5.5]], t);
      return done({
        roll: amp * Math.sin(1.15 * t), flood: 0, waterY: 0, fog: curve([[5, 0.12], [13, 0.3]], t),
        dayFrac: curve([[5, 0.16], [13, 0.22]], t),
      });
    }
    case 3: { // capsize: heavy rocking, wave hit at ~16 s, roll to ~140 deg by 20 s, settle ~132 deg
      // as she floods (flood/waterY rise) and sinks; torch stays off (exterior, storm light only)
      // rock phase chosen so she is heeled ~+12 deg toward camera at the 16.4 s handover (continuous)
      const rock = curve([[13, 5.5], [15, 9], [16.4, 12]], t) * Math.sin(1.5 * t + 2.2);
      const roll = t < 16.4 ? rock
        : curve([[16.4, 12], [17.5, 48], [19, 108], [20, 140], [21.5, 127], [23, 134], [26, 132]], t);
      return done({
        roll,
        flood: curve([[13, 0], [16, 0.05], [18, 0.35], [20, 0.7], [22, 0.92], [26, 1]], t),
        waterY: curve([[13, 0], [16.5, 0], [19, 0.55], [21, 0.95], [24, 1.1], [26, 1.1]], t),
        fog: curve([[13, 0.3], [17, 0.45], [22, 0.55], [26, 0.6]], t),
        dayFrac: curve([[13, 0.22], [26, 0.34]], t),
      });
    }
    case 4: // airpocket: settled wreck, water plane bobbing gently under the trapped air
      return done({
        roll: 132 + 0.3 * Math.sin(0.6 * t), waterY: 1.1 + 0.02 * Math.sin(1.1 * t),
        pray: curve([[26, 0], [34, 0.1], [37, 0.2]], t), fog: 0.18,
        dayFrac: curve([[26, 0.55], [37, 0.82]], t),
      });
    case 5: // cold: night in the pocket, shivering stillness (camera/DOF carry the CU)
      return done({ waterY: 1.1 + 0.015 * Math.sin(1.3 * t), pray: 0.25, fog: 0.15, dayFrac: 0.88 });
    case 6: { // waiting: two full day cycles in 12 s (wrap = new day), praying with breathing swell,
      // head lifts as the shot ends (tapping is about to be heard)
      const lt = Math.max(0, t - 43);
      return done({
        waterY: 1.1 + 0.02 * Math.sin(0.9 * t),
        pray: curve([[43, 0.25], [46, 1], [53.5, 1], [55, 0.55]], t) * (0.92 + 0.08 * Math.sin(1.6 * t)),
        fog: 0.15, dayFrac: (0.15 + lt / 6) % 1,
      });
    }
    case 7: { // tapping: divers' torches sweep the wreck, tapping pulses; Harrison listens, reaches
      const torch = curve([[55, 0], [56, 0.9], [65, 1]], t);
      return done({
        torch, pray: curve([[55, 0.55], [57, 0.15], [65, 0]], t),
        reach: curve([[55, 0], [60, 0.25], [65, 0.4]], t),
        pulse: clamp01(0.5 + 0.5 * Math.sin(5.2 * t)) * curve([[55, 0], [57.5, 1], [65, 0.7]], t),
        fog: 0.55, dayFrac: 0.3,
      });
    }
    case 8: { // lightpass: torch passes (reach miss ~68 s), dims as it moves away, returns; the
      // second reach lands and the hand grabs at 76 s (music-cut moment), held through the cut
      const grab = curve([[65, 0], [75.7, 0], [76, 1], [79, 1]], t);
      return done({
        torch: curve([[65, 1], [68, 1], [70.5, 0.35], [73, 0.6], [75.5, 1], [79, 0.95]], t),
        reach: curve([[65, 0.4], [66.5, 0.55], [68, 1], [69.5, 0.15], [72, 0.1], [74.5, 0.55], [76, 1], [79, 1]], t),
        grab, pulse: grab, fog: 0.55, dayFrac: 0.32,
      });
    }
    case 9: // comms: control room, monitors glow (torch=0; world drives screens), rescue begins
      return done({ grab: 1, rescue: curve([[79, 0], [82, 0.15]], t), fog: 0.05, dayFrac: 0.35 });
    case 10: { // rescue/chamber: extraction from the wreck (torch on, hand held, waterY falls as he
      // leaves the pocket), hard cut at 87 s to the chamber (roll steps to 0 at the cut)
      const chamber = curve([[82, 0], [87, 0], [88.5, 0.45], [91, 1]], t);
      return done({
        roll: t < 87 ? 132 : 0,
        flood: curve([[82, 1], [87, 1], [87.1, 0], [91, 0]], t),
        waterY: curve([[82, 1.1], [84.5, 1.1], [87, 0], [91, 0]], t),
        torch: curve([[82, 0.95], [86.8, 0.95], [87.2, 0.25], [91, 0.25]], t),
        grab: curve([[82, 1], [86.5, 1], [88, 0.4], [91, 0.3]], t),
        reach: curve([[82, 1], [87, 0.6], [91, 0.3]], t),
        rescue: curve([[82, 0.15], [84, 0.4], [86, 0.8], [87, 1], [91, 1]], t),
        chamber, pulse: chamber, fog: t < 87 ? 0.5 : 0.05, dayFrac: 0.4,
      });
    }
    default: { // 11 ending: dawn on deck, gentle vessel roll, hand-clasp echo at ~100.5 s
      const grab = curve([[91, 0], [99, 0], [100.5, 0.8], [104, 0.8]], t);
      return done({
        roll: 1.5 * Math.sin(0.7 * t), flood: 0, waterY: 0, grab, reach: grab,
        rescue: 1, chamber: 1, pulse: grab, fog: 0.12,
        dayFrac: curve([[91, 0.08], [104, 0.16]], t),
      });
    }
  }
};
export const signalState = okeneState;
// Legacy aliases (copied maryceleste/wowsignal world/cast import these names; see header note).
export type ShipState = OkeneState;
export const shipState = okeneState;
/** vessel-local point -> world offset: roll rotation about z (positive = masthead toward -x/camera).
 *  Local coords only — add the set centre (SEA_X/WRECK_X, 0, 0) for world position. */
export const shipPoint = (x: number, y: number, z: number, s?: OkeneState): V3 => {
  const th = ((s?.roll ?? 0) * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
  return [x * c - y * sn, x * sn + y * c, z];
};
export const okenePoint = shipPoint;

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

// Shot 1 HOOK (night, wreck): close on the diver + dark hull opening, torch beam raking across the
// encounter point (0,1.65,0); hull ribs foreground. Slow creep push, then at f96 a punch-in with a
// ~5 deg roll as the hand shoots out and grabs (EVENTS.grabHook f105), uneasy held creep to the cut.
const S1a = (f: number) => creep(f, 0, 150,
  { pos: [-5.6, 2.2, -3.2], look: [0, 1.6, 0.1], fov: 48, roll: 0.03 },
  { pos: [-5.0, 2.05, -2.7], look: [0, 1.62, 0.15], fov: 47, roll: -0.01 }, 0.0007);
const S1b = (f: number) => dolly([-4.9, 1.95, -2.5], [0, 1.62, -0.18], pushK(f, 96, 0.0008, 0.0024, 28), { fov: 45, roll: -0.09 });
// Shot 2 SEA (dusk): tug afloat on a building swell, framed on the bow diagonal so the 22 m hull +
// wheelhouse fit 9:16 with the ends cropping by design; wave crests foreground. Leg A wide arc,
// leg B glides in to a medium on Harrison at the cabin door as the sea roughens.
const S2a = (f: number) => creep(f, 150, 390,
  { pos: [SEA_X - 24, 7.5, -17], look: [SEA_X, 2.6, 1], fov: 55, roll: 0.02 },
  { pos: [SEA_X - 20, 6, -10], look: [SEA_X + 0.5, 2.8, 2], fov: 53, roll: -0.02 }, 0.0005);
const S2b = (f: number) => creep(f, 300, 390,
  { pos: [SEA_X - 12.5, 4.6, -7.5], look: [SEA_X + 0.6, 2.6, 2.4], fov: 49, roll: -0.02 },
  { pos: [SEA_X - 8.2, 3.5, -3.8], look: [SEA_X + 0.7, 2.55, 2.5], fov: 48, roll: 0.03 }, 0.0008);
// Shot 3 CAPSIZE (cloud/storm, exterior): medium-wide on the tug in heavy seas; at f480 (wave hit,
// EVENTS.waveHit) the camera punches/tracks in with a counter-roll as she goes over to ~140 deg,
// then at f600 pulls wider and higher as the inverted, flooding hull sinks away into the dark.
const S3a = (f: number) => creep(f, 390, 780,
  { pos: [SEA_X - 17, 6.5, -13], look: [SEA_X, 2.8, 0], fov: 54, roll: 0.03 },
  { pos: [SEA_X - 16, 6, -11], look: [SEA_X, 2.6, 0.3], fov: 53, roll: -0.03 }, 0.0005);
const S3b = (f: number) => creep(f, 480, 780,
  { pos: [SEA_X - 13.5, 5.8, -10.5], look: [SEA_X, 2.2, 0.3], fov: 52, roll: -0.11 },
  { pos: [SEA_X - 12.5, 5.4, -9.5], look: [SEA_X, 2.0, 0.4], fov: 51, roll: -0.06 }, 0.0006);
const S3c = (f: number) => creep(f, 600, 780,
  { pos: [SEA_X - 16.5, 7.0, -11.5], look: [SEA_X, 1.2, 0], fov: 54, roll: 0.05 },
  { pos: [SEA_X - 20, 9.5, -15], look: [SEA_X, 0.9, 0], fov: 55, roll: 0.02 }, 0.0004);
// Shot 4 AIRPOCKET (night, cabin): waterline framing — camera just above the water plane (y~1.4,
// waterY=1.1 in the lower third), Harrison's head/shoulders in the trapped air, cabin door frame
// foreground; slow push + lateral drift, closer key as he finds the pocket (EVENTS.pocketFind).
const S4a = (f: number) => creep(f, 780, 1110,
  { pos: [CABIN_X - 5.6, 1.5, -2.2], look: [CABIN_X + 0.6, 1.35, 0.4], fov: 48, roll: 0.02 },
  { pos: [CABIN_X - 5.0, 1.38, -0.7], look: [CABIN_X + 0.6, 1.38, 0.4], fov: 47, roll: -0.015 }, 0.0006);
const S4b = (f: number) => dolly([CABIN_X - 3.9, 1.42, -0.9], [CABIN_X + 0.6, 1.42, 0.4],
  pushK(f, 900, 0.0007, 0.0014, 36), { fov: 46, roll: -0.04 });
// Shot 5 COLD (night, cabin CU): face close-up in near-darkness for the interview line, waterline
// just below frame centre; slow creep with a small shiver roll.
const S5a = (f: number) => creep(f, 1110, 1290,
  { pos: [CABIN_X - 3.1, 1.78, -1.5], look: [CABIN_X + 0.6, 1.5, 0.4], fov: 45, roll: 0.025 },
  { pos: [CABIN_X - 2.8, 1.68, -0.9], look: [CABIN_X + 0.6, 1.48, 0.4], fov: 44, roll: -0.03 }, 0.0007);
// Shot 6 WAITING (night, cabin): wider two-day arc — camera swings slowly from the +z side to the
// -z side as dayFrac cycles (porthole light comes and goes); push-in key at f1470 on the praying
// figure (day two), then the hold lifts with his head at the end.
const S6a = (f: number) => creep(f, 1290, 1650,
  { pos: [CABIN_X - 6.4, 2.05, 2.7], look: [CABIN_X + 0.5, 1.3, 0.2], fov: 50, roll: 0.02 },
  { pos: [CABIN_X - 6.0, 1.8, -2.5], look: [CABIN_X + 0.55, 1.35, 0.3], fov: 49, roll: -0.02 }, 0.00045);
const S6b = (f: number) => dolly([CABIN_X - 3.7, 1.68, -1.3], [CABIN_X + 0.6, 1.42, 0.4],
  pushK(f, 1470, 0.0006, 0.0012, 40), { fov: 46, roll: -0.045 });
// Shot 7 TAPPING (search, wreck): divers' torches sweep the inverted hull; camera tracks along the
// hull (z -10 -> +5) keeping the torch cones + tapping diver in frame, closer key at f1800 as the
// tapping localises near the encounter opening.
const S7a = (f: number) => creep(f, 1650, 1950,
  { pos: [-13, 4.6, -10], look: [0, 2.2, -1], fov: 54, roll: 0.02 },
  { pos: [-11.5, 3.9, 4.5], look: [0, 2.0, 1.2], fov: 52, roll: -0.02 }, 0.0005);
const S7b = (f: number) => creep(f, 1800, 1950,
  { pos: [-7.2, 3.0, -3.0], look: [0, 1.9, 0.2], fov: 50, roll: -0.03 },
  { pos: [-6.8, 2.8, -0.8], look: [0, 1.8, 0.6], fov: 48, roll: 0.015 }, 0.0007);
// Shot 8 LIGHTPASS (search, wreck, hook bookend): tracking the passing torch along the hull to the
// encounter opening; reach miss at f2040 (EVENTS.reachMiss) as the light slides past, push-in as it
// returns, punch + ~5 deg roll on the grab at f2280 (EVENTS.grab, music cut), held creep to comms.
const S8a = (f: number) => creep(f, 1950, 2370,
  { pos: [-6.2, 2.4, -4.6], look: [0, 1.65, -0.2], fov: 50, roll: 0.025 },
  { pos: [-5.4, 2.15, -3.0], look: [0, 1.65, 0.1], fov: 48, roll: -0.01 }, 0.0006);
const S8b = (f: number) => dolly([-5.0, 2.05, -2.5], [0, 1.63, 0.15], pushK(f, 2190, 0.0007, 0.0014, 36), { fov: 46, roll: -0.04 });
const S8c = (f: number) => dolly([-4.9, 1.95, -2.5], [0, 1.62, -0.18], pushK(f, 2265, 0.0007, 0.0024, 28), { fov: 45, roll: -0.09 });
// Shot 9 COMMS (office, control): medium on the coordinator + monitor wall, monitor edge foreground;
// punch-in with a small roll as "woh zinda hai!" lands (EVENTS.alive f2385).
const S9a = (f: number) => creep(f, 2370, 2460,
  { pos: [CONTROL_X - 4.6, 1.95, -1.9], look: [CONTROL_X + 1, 1.45, 0.3], fov: 47, roll: 0.02 },
  { pos: [CONTROL_X - 4.3, 1.88, -1.5], look: [CONTROL_X + 1, 1.45, 0.3], fov: 46, roll: -0.01 }, 0.0007);
const S9b = (f: number) => dolly([CONTROL_X - 3.6, 1.8, -1.1], [CONTROL_X + 1, 1.45, 0.3],
  pushK(f, 2385, 0.0008, 0.002, 26), { fov: 45, roll: 0.055 });
// Shot 10 RESCUE/CHAMBER (warm): leg A extraction at the wreck — divers bring Harrison out and the
// camera rises/tilts up with them toward the surface light; hard cut at f2610 (EVENTS.chamberCut)
// to the chamber, then a slow push into the round window (face behind glass, pipes foreground).
const S10a = (f: number) => creep(f, 2460, 2610,
  { pos: [-10, 3.8, -8], look: [0, 2.0, 0], fov: 52, roll: 0.02 },
  { pos: [-9.2, 4.6, -6.4], look: [0, 2.9, 0.4], fov: 50, roll: -0.015 }, 0.0006);
const S10b = (f: number) => creep(f, 2520, 2610,
  { pos: [-8.6, 5.8, -5.4], look: [0, 3.8, 0.5], fov: 50, roll: -0.03 },
  { pos: [-8.0, 6.6, -4.6], look: [0, 4.4, 0.5], fov: 49, roll: 0.01 }, 0.0007);
const S10c = (f: number) => creep(f, 2610, 2730,
  { pos: [CHAMBER_X - 5.6, 2.0, -2.3], look: [CHAMBER_X - 1.0, 1.55, 0.25], fov: 48, roll: 0.015 },
  { pos: [CHAMBER_X - 4.2, 1.85, -1.8], look: [CHAMBER_X - 1.1, 1.6, 0], fov: 45, roll: -0.01 }, 0.0006);
const S10d = (f: number) => dolly([CHAMBER_X - 3.2, 1.75, -0.9], [CHAMBER_X - 1.1, 1.6, 0],
  pushK(f, 2660, 0.0007, 0.0013, 38), { fov: 44, roll: -0.035 });
// Shot 11 ENDING (final, dawn deck): medium two-shot (Harrison + diver, hand-clasp echo at f3015)
// opening into one continuous slow pull-back — vessel, rail foreground, sea horizon and dawn sky
// widen around them; faint counter-creep so the last frames never freeze as the drift eases out.
const S11a = (f: number) => creep(f, 2730, 3120,
  { pos: [END_X - 4.4, 2.05, -1.7], look: [END_X + 0.6, 1.55, 0.2], fov: 46, roll: 0.03 },
  { pos: [END_X - 11.5, 4.6, -6.0], look: [END_X, 2.0, 0.2], fov: 50, roll: -0.015 }, 0.0003);
const S11b = (f: number) => creep(f, 3000, 3120,
  { pos: [END_X - 8.2, 3.5, -4.7], look: [END_X + 0.4, 1.75, 0.3], fov: 49, roll: 0.045 },
  { pos: [END_X - 12.5, 5.0, -6.6], look: [END_X, 2.1, 0.2], fov: 51, roll: 0.01 }, 0.0003);

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 96, dur: 24, s: S1b }],        // creep CU, punch + roll on the hook grab
  2: [{ f: 150, s: S2a }, { f: 300, dur: 40, s: S2b }],     // wide tug diagonal -> Harrison medium
  3: [{ f: 390, s: S3a }, { f: 480, dur: 36, s: S3b }, { f: 600, dur: 40, s: S3c }], // storm -> capsize track -> sinking pull-wide
  4: [{ f: 780, s: S4a }, { f: 900, dur: 36, s: S4b }],     // waterline framing, push to the pocket
  5: [{ f: 1110, s: S5a }],                                 // cold face CU creep
  6: [{ f: 1290, s: S6a }, { f: 1380, dur: 40, s: S6b }],   // two-day arc, praying push-in
  7: [{ f: 1650, s: S7a }, { f: 1690, dur: 36, s: S7b }],   // torch track along hull -> tapping closer
  8: [{ f: 1950, s: S8a }, { f: 2190, dur: 36, s: S8b }, { f: 2265, dur: 24, s: S8c }], // light pass -> return -> grab punch + roll
  9: [{ f: 2370, s: S9a }, { f: 2385, dur: 24, s: S9b }],   // coordinator medium, alive-line punch
  10: [{ f: 2460, s: S10a }, { f: 2520, dur: 36, s: S10b }, { f: 2610, cut: true, s: S10c }, { f: 2660, dur: 36, s: S10d }], // extraction rise, cut to chamber window push
  11: [{ f: 2730, s: S11a }, { f: 3000, dur: 40, s: S11b }], // continuous dawn pull-back, clasp roll beat
};

// Impact kick: image offset flips sign every frame (~3 px at 720p per unit), decays to 0 in 7 f.
// Wave hit, both grabs and the comms line only; the waiting/darkness beats stay eerily still.
const KICKS: [number, number][] = [[EVENTS.grabHook, 0.8], [EVENTS.waveHit, 0.6], [EVENTS.grab, 1.0], [EVENTS.alive, 0.35]];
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
 *  Hand/face close-ups 12-15, mediums 9-12, wides 0 (extraction keeps a whisper so murk separates).
 *  Entries switch on cuts or ramp with the camera glide they share f/dur with. focus = world point
 *  (else the camera look point). Focus always sits ON the story subject (hand/Harrison/window). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 14, focus: () => [0, 1.65, 0] },                          // hook CU: diver + hand sharp, ribs soft
  { f: 150, cInf: 0, focus: () => [SEA_X, 2.8, 0] },                     // sea wide: tug + swell sharp
  { f: 300, dur: 40, cInf: 9, focus: () => [SEA_X + 0.8, 2.6, 2.5] },    // Harrison medium at the cabin door
  { f: 390, cInf: 0, focus: () => [SEA_X, 2.6, 0] },                     // capsize wide: whole tug sharp
  { f: 780, cInf: 12, focus: () => [CABIN_X + 0.6, 1.45, 0.4] },         // air pocket waterline: head sharp
  { f: 1110, cInf: 15, focus: () => [CABIN_X + 0.6, 1.52, 0.4] },        // cold CU: face razor sharp
  { f: 1290, cInf: 9, focus: () => [CABIN_X + 0.55, 1.4, 0.35] },        // waiting arc: cabin softens
  { f: 1470, dur: 40, cInf: 12, focus: () => [CABIN_X + 0.6, 1.45, 0.4] }, // praying push-in
  { f: 1650, cInf: 0, focus: () => [0, 2.1, 0] },                        // tapping wide: wreck + torches sharp
  { f: 1800, dur: 36, cInf: 9, focus: () => [0, 1.85, 0.7] },            // tapping closer
  { f: 1950, cInf: 12, focus: () => [0, 1.65, 0] },                      // light pass: encounter point sharp
  { f: 2265, dur: 24, cInf: 15, focus: () => [0, 1.63, 0.1] },           // grab CU: hands razor sharp
  { f: 2370, cInf: 12, focus: () => [CONTROL_X + 1, 1.5, 0.3] },         // comms: coordinator sharp, monitors soft
  { f: 2460, cInf: 3, focus: () => [0, 2.4, 0.2] },                      // extraction: divers sharp, murk separates
  { f: 2610, cInf: 13, focus: () => [CHAMBER_X - 1.1, 1.6, 0] },         // chamber window: face sharp, pipes soft
  { f: 2730, cInf: 12, focus: () => [END_X + 0.6, 1.6, 0.2] },           // ending two-shot sharp
  { f: 2940, dur: 150, cInf: 3, focus: () => [END_X + 0.3, 1.9, 0.2] },  // pull-back: focus widens into the dawn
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

/** near framing props: world builds its own foreground (hull ribs shots 1/8, wave crests 2/3, cabin
 *  door frame 4, monitor edge 9, chamber pipes 10, deck rail 11), so none here — foreground framing
 *  is in the cameras above */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
