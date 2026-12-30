// Timeline of "The Ship That Sank Before It Left" (Vasa, Stockholm, 10 August 1628).
// Everything is timed to the measured narration (projects/vasa/voice/words.json; line starts below are exact
// speech onsets, mid-line word times are estimates). Coordinates per projects/vasa/CONTRACTS.md: water y=0,
// ship centre at the origin, bow z=-34.5, stern z=+34.5, beam x -5.85..+5.85, camera side -x, quay x=+18..+30
// (top QUAY_Y), town x>+32. Heel is degrees, positive = mastheads lean toward -x (the camera), so the visible
// lower gun ports (y=1.4) dip under. Camera grammar from the skill: smootherstep glides of 18-40 f, every hold
// creeps in (no static hold >= 4 f), rolls of 4-5 deg on emphasis, impact kicks that flip sign and decay in 7 f,
// reactions land 0-3 f before their word. The ship is 69 m long and 47 m to the mainmast truck, so in the
// 9:16 frame she is framed in intentional sections (stern, deck, ports) or from 90-120 m on a bow/stern
// diagonal that foreshortens her length; ends/mastheads crop by design, never by accident.
export const FPS = 30;
export const TOTAL = 2057; // ceil(68.555 s voice.wav * 30): picture and audio lengths match exactly
export const QUAY_Y = 2.2;
export const DECK_Y = 7.2;
export type V3 = [number, number, number];

/** measured line starts (s), L1..L20, from voice/README.md (exact onsets; do not re-derive) */
export const LINE_T = [
  0.150, 4.050, 8.855, 13.990, 16.045, 18.760, 23.180, 26.080, 29.520, 32.780,
  34.530, 36.500, 41.035, 44.600, 47.920, 50.470, 53.775, 57.950, 61.425, 65.205,
]; // last word ends 68.155, voice.wav 68.555 s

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
/** Catmull-Rom through keys: keeps velocity through intermediate keys (heel must not pause upright) */
const spline = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  const n = pts.length;
  if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 1; while (x > pts[i][0]) i++;
  const p1 = pts[i - 1], p2 = pts[i], p0 = pts[Math.max(0, i - 2)], p3 = pts[Math.min(n - 1, i + 1)];
  const u = (x - p1[0]) / (p2[0] - p1[0]);
  const m1 = ((p2[1] - p0[1]) / (p2[0] - p0[0])) * (p2[0] - p1[0]);
  const m2 = ((p3[1] - p1[1]) / (p3[0] - p1[0])) * (p2[0] - p1[0]);
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
};

// ---------------- shots ----------------
// Boundaries on line starts (frames = round(s*30)): 1 hook L1, 2 setting L2, 3 pride L3, 4 test flashback
// L4-L6, 5 order L7, 6 departure/salute L8, 7 first gust + relief L9-L10, 8 second gust L11 + start of L12
// (to "dip" 38.34 s), 9 sinking + survivors rest of L12-L16, 10 explanation L17-L18, 11 raised L19,
// 12 museum L20. Light: DAY everywhere (round-1 still review: golden washed hull/sails/water purple and
// killed colour accuracy; the sailing-afternoon read comes from the warm grade/world, accuracy wins).
export type Light = "day" | "golden";
export type Crowd = "quay" | "deck" | "test" | "order" | "sinking" | "explain" | "raised" | "museum" | "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
const F = (s: number) => Math.round(s * FPS);
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: F(LINE_T[1]), light: "day", crowd: "quay", tau: (t) => t },              // 0-122    hook
  { id: 2, a: F(LINE_T[1]), b: F(LINE_T[2]), light: "day", crowd: "quay", tau: (t) => t, towns: true }, // 122-266 setting
  { id: 3, a: F(LINE_T[2]), b: F(LINE_T[3]), light: "day", crowd: "deck", tau: (t) => t },   // 266-420  pride
  { id: 4, a: F(LINE_T[3]), b: F(LINE_T[6]), light: "day", crowd: "test", tau: (t) => t },      // 420-695  test flashback
  { id: 5, a: F(LINE_T[6]), b: F(LINE_T[7]), light: "day", crowd: "order", tau: (t) => t },     // 695-782  the order
  { id: 6, a: F(LINE_T[7]), b: F(LINE_T[8]), light: "day", crowd: "quay", tau: (t) => t },   // 782-886  departure/salute
  { id: 7, a: F(LINE_T[8]), b: F(LINE_T[10]), light: "day", crowd: "deck", tau: (t) => t },  // 886-1036 first gust + relief
  { id: 8, a: F(LINE_T[10]), b: F(38.34), light: "day", crowd: "sinking", tau: (t) => t },   // 1036-1150 second gust, ports dip
  { id: 9, a: F(38.34), b: F(LINE_T[16]), light: "day", crowd: "sinking", tau: (t) => t },   // 1150-1613 sinking + survivors
  { id: 10, a: F(LINE_T[16]), b: F(LINE_T[18]), light: "day", crowd: "explain", tau: (t) => t }, // 1613-1843 explanation
  { id: 11, a: F(LINE_T[18]), b: F(LINE_T[19]), light: "day", crowd: "raised", tau: (t) => t, towns: true }, // 1843-1956 raised 1961
  { id: 12, a: F(LINE_T[19]), b: TOTAL, light: "day", crowd: "museum", tau: (t) => t },         // 1956-2057 museum payoff
];
/** crossfades (frames) at place/time changes: into the flashback, back to sailing day, explanation, raised, museum */
export const XFADE: Record<number, number> = { 4: 8, 6: 8, 10: 10, 11: 10, 12: 10 };
/** 4-frame white flash on the cut out of the hook (L1 ends 3.60 s, L2 starts frame 122) */
export const FLASH_AT = 122;

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

/** event times in seconds, refined from words.json word starts (reactions lead by 0-3 f in cast/world) */
export const EVENTS: Record<string, number> = {
  salute: 28.50,     // "cannons fire" (fire 28.56): first gun of the salute
  gust1: 29.55,      // "A gust fills the sails" (gust 29.61)
  gust2: 35.60,      // "a stronger gust hits" (gust 35.61, hits 35.94): wind arrives on "gust"
  portsUnder: 38.45, // "lower gun ports dip under" (dip 38.34, under 38.52): ports go under
  sinkStart: 39.60,  // "the sea pours straight inside" (sea 39.59, pours 39.77): flooding begins
  raised: 63.35,     // "Sweden raised her" (raised 63.39): main deck breaks the surface
  museum: 66.05,     // "in her own museum" (museum 66.11)
};

// ---------------- ship state ----------------
export type ShipState = {
  heel: number; sink: number; sinkY: number; sail: number; salute: number; gust: number;
  scene: "harbour" | "test" | "explain" | "raised" | "museum"; darkHull: boolean;
};
/** ship-local point -> world: heel rotation about z at the waterline origin, plus sinkY (world poses the
 *  ship group with the same heel/sinkY, so deck feet stay planted) */
export const shipPoint = (x: number, y: number, z: number, s: ShipState): V3 => {
  const th = (s.heel * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
  return [x * c - y * sn, x * sn + y * c + s.sinkY, z];
};

// Harbour timeline (shots 1-3, 6-9 share one continuous curve of absolute t, so cuts never jump the heel):
// upright and proud at the quay, ~2 deg under sail, gust 1 heels her to ~9 deg, she shudders and rights to
// ~3 deg, gust 2 takes her to ~17 deg (lower ports under), then she sinks over L12-L14 and settles at
// ~7 deg with sinkY -20 (deck and sterncastle under, masts and sail tops still above water).
const HEEL_HARBOUR: [number, number][] = [
  [0, 1.0], [25.7, 1.2], [27.5, 1.9], [29.5, 2.2], [30.2, 5.5], [30.9, 8.8], [31.15, 9.2],
  [31.7, 6.5], [32.5, 3.2], [34.5, 2.8], [35.6, 3.0], [36.7, 6.0], [37.6, 11.0], [38.45, 16.2],
  [39.2, 17.4], [40.2, 17.0], [41.2, 14.5], [42.6, 10.5], [44.2, 7.8], [46.0, 7.1], [53.8, 7.0],
];
const SINK_HARBOUR: [number, number][] = [ // 0 until the sea pours in, most of the way down by "Luckily"
  [EVENTS.sinkStart, 0], [41.0, 0.10], [42.4, 0.38], [43.8, 0.68], [45.2, 0.86], [47.0, 0.96], [48.5, 1],
];
const GUST_HARBOUR: [number, number][] = [
  [0, 0.12], [26.0, 0.14], [28.3, 0.22], [EVENTS.gust1, 0.30], [30.4, 0.78], [31.2, 0.70],
  [32.6, 0.30], [34.5, 0.24], [EVENTS.gust2, 0.35], [36.8, 0.85], [37.8, 1.0], [39.6, 0.92],
  [41.5, 0.45], [43.5, 0.22], [53.8, 0.14],
];
const harbourState = (t: number): ShipState => {
  const gust = curve(GUST_HARBOUR, t);
  const sink = curve(SINK_HARBOUR, t);
  // gentle harbour sway, damped as the gusts take over; a short shudder on "shudders" (31.02 s)
  const sway = 0.35 * (1 - 0.7 * gust) * Math.sin(0.5 * t + 1.0);
  const shudder = 0.8 * Math.exp(-(((t - 31.25) / 0.45) ** 2)) * Math.sin(18 * (t - 31.0));
  return {
    heel: spline(HEEL_HARBOUR, t) + sway + shudder,
    sink, sinkY: -20 * sink,
    // four sails rise on L8 (26.81-27.54 s), full by the salute; they collapse as the masts go down
    sail: smooth((t - 26.7) / 1.6) * (1 - 0.72 * smooth((t - 42.0) / 3.0)),
    salute: smooth((t - EVENTS.salute) / 0.9),
    gust, scene: "harbour", darkHull: false,
  };
};

// The test (shot 4): heel is locked to the runners' crossing in cast.ts (2.4 s per crossing, phase +0.3,
// runners decelerate after stopT = 0.8 of the shot). Amplitude grows each crossing: +5 deg toward camera,
// -7.5 away, then +12 toward camera just before the admiral stops it ("stopped" 20.89 s); then she settles.
const testState = (t: number): ShipState => {
  const s = SHOTS[3], lt = t - s.a / FPS, dur = (s.b - s.a) / FPS, stopT = dur * 0.8;
  const w = lt <= stopT ? lt : stopT + (1 - Math.exp(-(lt - stopT) / 0.45)) * 0.45;
  const amp = curve([[0, 3.0], [1.68, 5.0], [4.08, 7.5], [6.48, 12.0], [7.35, 11.0], [9.2, 2.0]], lt);
  return {
    heel: -amp * Math.cos(Math.PI * (w / 2.4 + 0.3)) + 0.6,
    sink: 0, sinkY: 0, sail: 0, salute: 0, gust: 0.08, scene: "test", darkHull: false,
  };
};

export const shipState = (id: number, t: number): ShipState => {
  switch (id) {
    case 4: return testState(t);
    case 5: // the order: still at the quay a month earlier, upright, sails furled
      return { heel: 1.1 + 0.3 * Math.sin(0.5 * t + 1.0), sink: 0, sinkY: 0, sail: 0, salute: 0, gust: 0.10, scene: "harbour", darkHull: false };
    case 10: // explanation set replaces the ship (world hides her); neutral state
      return { heel: 0, sink: 0, sinkY: 0, sail: 0, salute: 0, gust: 0.10, scene: "explain", darkHull: false };
    case 11: { // raised 1961: dark mastless hull lifted from sinkY -13 (sterncastle awash) to -3 (hull clear)
      const sinkY = curve([[61.425, -13], [62.0, -13], [EVENTS.raised, -7.4], [64.7, -3.2], [65.205, -3.0]], t);
      const rise = smooth((t - 62.0) / 2.7);
      return {
        heel: 3.5 - 1.5 * rise + 0.4 * (1 - rise) * Math.sin(0.9 * t),
        sink: clamp01(-sinkY / 20), sinkY, sail: 0, salute: 0, gust: 0.15, scene: "raised", darkHull: true,
      };
    }
    case 12: // museum: sinkY=0, heel=0 by contract — world builds the hall, walkways and cradle supports
      // around the ship at the origin (keel y=-5 above the hall floor, hull resting on the supports)
      return { heel: 0, sink: 0, sinkY: 0, sail: 0, salute: 0, gust: 0, scene: "museum", darkHull: true };
    default: return harbourState(t);
  }
};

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
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// Round-2 QA reframe (REPORT.md must-fixes 1-4, 8-11): beats were too small in frame, so wides that carry a
// story beat moved in to 27-40 m sections (runners / ports / hull side / stern), explanation and museum went
// low and close, and shots 4/7/8 roll dynamically with the heel (see camAt). Positions are base framings;
// pushK creeps a few % closer. Projected checks (9:16, NDC) are quoted per shot.
// Shot 1 HOOK: opens on the bow section so the beakhead + gilded figurehead (0,9.5,-40; NDC x-0.61) read
// once, foremast towering right; glide/pan at 58 f to the broadside, stern ensign uncropped (tip x+0.91).
const S1a = (f: number) => dolly([-30, 4, -58], [-2, 11, -34], pushK(f, 0, 0.0012), { fov: 52, roll: -0.03 });
const S1b = (f: number) => dolly([-44, 4, -44], [1, 12.5, 8], pushK(f, 58, 0.0016, 0.0035, 28), { fov: 50, roll: 0.05 });
// Shot 2 SETTING: high tracking glide along the waterfront, then a closer crowd-insert key (222 f): camera
// over the deck looking past it to the quay rows (crowd depth ~46-56 m vs ~80 m in the wide, packed rows
// readable), deck/hull as foreground bottom, mainmast right — ship not lost.
const S2a = (f: number) => { const d = drift(f, 122, 240,
  { pos: [-48, 25, -40], look: [10, 6.5, 4], fov: 48, roll: 0.02 },
  { pos: [-34, 22, -24], look: [12, 6, 10], fov: 50, roll: -0.015 });
  return dolly(d.pos, d.look, pushK(f, 122, 0.0008), { fov: d.fov, roll: d.roll }); };
const S2b = (f: number) => dolly([-18, 20, -20], [15, 5, 8], pushK(f, 222, 0.0012), { fov: 52, roll: -0.035 });
// Shot 3 PRIDE: closer 3/4 stern (drift 37.5 m -> 28.3 m) so the sculpture row (depth ~22-28 m at the end)
// and captain on the poop read; ensign fully in frame at the start (tip x+0.90), cropping only as we push in.
const S3a = (f: number) => { const d = drift(f, 266, 420,
  { pos: [-26, 11, 56], look: [1, 11, 30], fov: 52, roll: -0.02 },
  { pos: [-20, 10.5, 50], look: [0, 10.5, 30], fov: 52, roll: 0.03 });
  return dolly(d.pos, d.look, pushK(f, 266, 0.0008), { fov: d.fov, roll: d.roll }); };
// Shot 4 TEST: over the waist at 34 m / y19 (was ~57 m / y28) looking at deck centre z=3: waist+quarter
// runners span the frame edge-to-edge at readable size (near column z=-12 just crops left), cannon decks
// are a band below the deck diagonal instead of the lower half, waterline in frame so the roll reads.
// Cut at 590 f to the stern quarter (30 m): admiral on the quarter rail (z=26.2, depth ~24 m, x+0.35) and
// captain (z=16.9) large enough for the stop gesture, quarter runners between them. Camera roll is dynamic
// (camAt): +-~6 deg swinging with the test heel.
const S4a = (f: number) => dolly([-16, 19, -25], [0, 7.6, 3], pushK(f, 420, 0.0005), { fov: 54, roll: 0 });
const S4b = (f: number) => dolly([-19, 18, 43], [-1, 9.5, 19], pushK(f, 590, 0.0008), { fov: 50, roll: 0 });
// Shot 5 ORDER: pulled back and shifted to z=-12 so the trio (admiral 21.4/-1.7, captain 21.1/1.5,
// messenger 20.1/3.6 on QUAY_Y) sits centred with margins; the z=0 bunting pole stays a thin line between
// admiral and captain (unavoidable from the water side), bollard low between captain/messenger, lantern out.
const S5a = (f: number) => dolly([14, 4.7, -12], [20.8, 3.55, 0.9], pushK(f, 695, 0.0018), { fov: 41, roll: 0.03 });
const S5b = (f: number) => dolly([14.5, 4.5, -10.5], [20.85, 3.6, 0.9], pushK(f, 728, 0.002, 0.0035, 30), { fov: 40, roll: -0.045 });
// Shot 6 DEPARTURE: high bow-diagonal wide (~78 m, y 26->24) so sails + both gun decks + cheering quay
// behind the deck all read; glide in for the salute.
const S6a = (f: number) => dolly([-52, 26, -46], [6, 11, 8], pushK(f, 782, 0.0014), { fov: 48, roll: -0.025 });
const S6b = (f: number) => dolly([-46, 24, -38], [4, 10.5, 9], pushK(f, 838, 0.0016, 0.003, 24), { fov: 47, roll: 0.04 });
// Shot 7 FIRST GUST: lower and closer (40 m, y12 at the peak key) so deck, both port rows and the waterline
// (NDC y-0.50) are all in frame and the heel shows against the water; dynamic roll ~5 deg at the 9 deg peak
// (camAt), easing back as she rights herself for the relief key.
const S7a = (f: number) => dolly([-38, 16, 34], [2, 9, 2], pushK(f, 886, 0.0012), { fov: 50, roll: 0 });
const S7b = (f: number) => dolly([-30, 12, 30], [0, 7.5, 4], pushK(f, 918, 0.0014), { fov: 50, roll: 0 });
const S7c = (f: number) => dolly([-33, 13, 32], [1, 8, 3], pushK(f, 972, 0.0012), { fov: 50, roll: 0.01 });
// Shot 8 SECOND GUST: wider approach, then drop to water level and close on the lower gun ports (depth
// ~24 m at z=0, was ~33 m) with the waterline at NDC y-0.38; dynamic roll grows to ~7 deg as they dip.
const S8a = (f: number) => dolly([-34, 7, -28], [-1, 6, 3], pushK(f, 1036, 0.0014), { fov: 48, roll: 0 });
const S8b = (f: number) => dolly([-24, 3.2, -16], [-3, 4.4, 4], pushK(f, 1092, 0.0016, 0.0035, 30), { fov: 50, roll: 0 });
// Shot 9 SINKING (long): wide bow diagonal from ~102 m (whole ship, masts stay up; composition confirmed
// in stills), glide in to the rescue boats and swimmers (x~-12..-8) for "Luckily", then to the quiet
// masts + quay for "Unluckily" through L16.
const S9a = (f: number) => dolly([-52, 21, -88], [0, 11, 0], pushK(f, 1150, 0.0012), { fov: 38, roll: 0.02 });
const S9b = (f: number) => dolly([-35, 6.5, -31], [-6, 2.5, 3], pushK(f, 1330, 0.002), { fov: 42, roll: -0.045 });
const S9c = (f: number) => dolly([-46, 11, 40], [5, 13, 0], pushK(f, 1436, 0.0014), { fov: 40, roll: 0.035 });
// Shot 10 EXPLANATION (round-3 reframe): pulled back to ~21-24 m effective and raised to y~5.5, near-frontal
// (slight -z diagonal, fov 55 so both sailors fit: they span z=+-6.5) looking at the dock/canoe centre
// (5,2,-0.5). Projected at f1720 (after push creep): pusher x-0.90, presenter x+0.90, wardrobe centred
// x-0.08 uncropped (top y+0.07), canoe ends x-0.79/+0.60, section board x-0.32..+0.06 (top y+0.29),
// audience ends x-0.88/+0.73, dock edge y-0.06 with the canoe/water foreground below it and town/sky above
// the board. Punch on "push" (1679 f), then cut across to the mirror framing for L18 (look z+0.5 centres
// the presenter side; same margins by the end of the shot).
const S10a = (f: number) => dolly([-18.5, 5.8, -4], [5, 2, -0.5], pushK(f, 1613, 0.0008), { fov: 55, roll: 0.03 });
const S10b = (f: number) => dolly([-18, 5.5, -3], [5, 2, -0.5], pushK(f, 1662, 0.0012, 0.0025, 28), { fov: 55, roll: -0.05 });
const S10c = (f: number) => dolly([-19, 5.8, 2], [5, 2, 0.5], pushK(f, 1748, 0.001), { fov: 55, roll: 0.04 });
// Shot 11 RAISED (round-3 reframe): high bow-diagonal, y14 and ~46 m from the hull centre (~47 m effective
// to the look point at f1900), looking along the hull side to the stern. Projected at f1900: hull side
// centre (x+0.06, waterline y-0.25), stern x+0.82 (top y+0.22, rising to y+0.37 by the end, uncropped),
// camera-side A-frames thin at x+0.04 (z=-14) and at the right edge x+0.94 (z=0), pontoon deck low left
// (y-0.82), worker boats small and low (x-0.58/-0.15, y-0.59/-0.40; depths >30 m, no foreground block),
// shore crowd behind the hull left (z=15..25 at x-0.58..-0.23, y+0.16..+0.19). Glide in as she breaks surface.
const S11a = (f: number) => dolly([-29, 14, -33], [0, 3, 7], pushK(f, 1843, 0.0012), { fov: 54, roll: -0.02 });
const S11b = (f: number) => dolly([-28.5, 14.5, -32.5], [0, 3.2, 7], pushK(f, 1896, 0.0016), { fov: 54, roll: 0.04 });
// Shot 12 MUSEUM: between walkway (x-11.3) and hull at x=-10, y8.5, looking along the hull to the stern:
// dark hull + ports fill left/centre, mast towering (y20 at NDC y+0.77), stern centred far, visitors small
// at the right foreground edge (x+0.85..1.0), rail a right-edge diagonal instead of crossing the centre.
const S12a = (f: number) => dolly([-10, 8.5, -24], [-3.5, 9.5, 14], pushK(f, 1956, 0.001), { fov: 54, roll: 0.02 });
const S12b = (f: number) => dolly([-10, 9, -19], [-3, 10, 16], pushK(f, 1992, 0.0016), { fov: 53, roll: -0.03 });

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 58, dur: 36, s: S1b }], // glide centred 75 ("sank"), roll -0.03 -> +0.055
  2: [{ f: 122, s: S2a }, { f: 218, dur: 36, s: S2b }], // tracking glide, reframed on "watch the Vasa sail"
  3: [{ f: 266, s: S3a }], // continuous rise up the stern
  4: [
    { f: 420, s: S4a },
    { f: 590, cut: true, s: S4b }, // cut to the stern quarter just before "rolled" (593)
    { f: 630, dur: 24, s: rolled(S4b, 0.015) }, // roll back as the admiral stops the test (636)
  ],
  5: [{ f: 695, s: S5a }, { f: 728, dur: 30, s: S5b }], // centred 743 ("ordered" 739), punch through "sail anyway"
  6: [{ f: 782, s: S6a }, { f: 838, dur: 30, s: S6b }], // centred 853, salute guns at 855
  7: [
    { f: 886, s: S7a },
    { f: 918, dur: 30, s: S7b }, // centred 933, heel peak 935; camera rolls with her
    { f: 972, dur: 28, s: S7c }, // centred 986, "the crowd breathes again" (983)
  ],
  8: [{ f: 1036, s: S8a }, { f: 1092, dur: 34, s: S8b }], // centred 1109 ("leans" 1100), ports dip at 1150
  9: [
    { f: 1150, s: S9a },
    { f: 1330, cut: true, s: S9b }, // cut in to boats/survivors just before "Luckily" (1338)
    { f: 1436, cut: true, s: S9c }, // cut to the quiet masts on "Unluckily" (1438), held through L16
  ],
  10: [
    { f: 1613, s: S10a },
    { f: 1662, dur: 32, s: S10b }, // centred 1678, "push" at 1679
    { f: 1748, cut: true, s: S10c }, // cut to the presenter side for L18 "too much ship" (1766)
  ],
  11: [{ f: 1843, s: S11a }, { f: 1896, dur: 34, s: S11b }], // centred 1913, deck breaks surface 1902
  12: [{ f: 1956, s: S12a }, { f: 1992, dur: 32, s: S12b }], // centred 2008 ("warship" 2002), push to the end
};

// Impact kicks: image offset flips sign every frame (~3 px at 720p per unit), decays to 0 in 7 f.
const KICKS: [number, number][] = [[EVENTS.salute, 0.8], [35.94, 0.5], [EVENTS.sinkStart, 0.6]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  let c = run(CAMS[id] ?? CAMS[1], f);
  // Heel-following roll (shots 4/7/8): the camera rolls with ~half the heel so the roll reads against the
  // horizon/waterline in stills, not only in motion (test +-12 deg heel -> +-6-7 deg roll, gust1 9 -> ~5,
  // gust2 16 -> ~8). Sign: heel tips the mastheads toward -x; projected, that leans right from the bow
  // side and left from the stern side, hence sign(look.z - pos.z); magnitude fades toward broadside.
  if (id === 4 || id === 7 || id === 8) {
    const heel = (shipState(id, f / FPS).heel * Math.PI) / 180;
    const dz = c.look[2] - c.pos[2], dx = c.look[0] - c.pos[0];
    const k = (id === 8 ? 0.55 : 0.65) * (0.45 + 0.55 * Math.abs(dz) / (Math.hypot(dx, dz) || 1));
    c = { ...c, roll: c.roll + heel * k * Math.sign(dz || 1) };
  }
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
 *  Skill values: close-ups 12-16, medium shots 10-12, wides 0-7. Entries switch on cuts or ramp with the
 *  camera glide they share f/dur with. focus = world point (else the camera look point). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 5, focus: () => [-2, 10, 8] },         // hook wide: hull/masts sharp, silhouettes readable
  { f: 122, cInf: 4 },                                 // setting wide: mild
  { f: 266, cInf: 7, focus: () => [0, 10.5, 31] },     // pride: stern face + captain/officers
  { f: 420, cInf: 6, focus: () => [0, 8, 4] },         // test: runners on deck
  { f: 695, cInf: 12, focus: () => [21, 3.8, 0.9] },   // order close-up: faces sharp, town soft
  { f: 782, cInf: 5 },                                 // departure wide
  { f: 886, cInf: 6, focus: () => [0, 8, 4] },        // first gust: sails/deck
  { f: 1036, cInf: 8, focus: () => [-5, 2.5, 3] },     // second gust: lower gun ports at the waterline
  { f: 1150, cInf: 0 },                                // sinking wide: all sharp, readable
  { f: 1330, cInf: 8, focus: () => [-10, 1.2, 0] },    // survivors/boats, masts soft behind
  { f: 1436, cInf: 5, focus: () => [0, 16, 0] },       // quiet masts
  { f: 1613, cInf: 10, focus: () => [5, 2.2, -1] },     // explanation: sailors + wardrobe
  { f: 1843, cInf: 5, focus: () => [0, 3, 10] },        // raised hull
  { f: 1956, cInf: 7, focus: () => [-2, 9, 14] },       // museum: hull sharp, walkway visitors soft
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

/** near framing props: world builds its own foreground (boat silhouettes, rigging, walkways), so none here */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
