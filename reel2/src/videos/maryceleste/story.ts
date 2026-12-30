// Timeline of "Mary Celeste — The Ghost Ship" (reel2, 40.0 s Hindi, 9 shots, one per script line).
// Coordinates per projects/mary-celeste/CONTRACTS.md: water y=0, Mary Celeste centre at the origin, bow
// z=-15.5, stern z=+15.5 (31 m), beam x -4..+4, camera side -x, main deck DECK_Y=3.2, bulwark top ~4.3,
// cabin top ~5.2, foremast z=-8 (truck ~24), mainmast z=+5 (truck ~22), bowsprit to z=-21. Heel is degrees,
// positive = mastheads lean toward -x (the camera). Empty lifeboat davits at the stern quarters/stern must
// read in shots 1, 5, 6, 7, 9; the boat itself is present only in the departure (shot 3).
// Interior sets are offset far +x (contract: x>=200): letter cabin centred x=CABIN_X, inquiry room centred
// x=INQUIRY_X, both with floor y=0 and the hero furniture (desk / table) near the set centre, family /
// investigators beyond it (+x/+z). World/cast should build/place to CABIN_X/INQUIRY_X below.
// Camera grammar from the skill: smootherstep glides of 18-40 f, every hold creeps (pushK, no static hold
// >= 4 f), rolls of ~4-5 deg on emphasis words, foreground framing in ~1/3 of shots (Dei Gratia shoulder
// shot 5, lamp/desk shot 2, table/papers shot 8, davits shot 7), ship framed on bow/stern diagonals so the
// 31 m hull + 24 m mast fit the 9:16 frame; ends crop by design in the close shots, never by accident.
export const FPS = 30;
export const TOTAL = 1200; // exactly 40.0 s at 30 fps
export const QUAY_Y = 2.2; // 1872 New York departure quay top
export const DECK_Y = 3.2;
export const CABIN_X = 200; // letter-cabin interior set centre (floor y=0)
export const INQUIRY_X = 260; // Gibraltar inquiry-room set centre (floor y=0)
export type V3 = [number, number, number];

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
// One shot per script line (SCRIPT.md fixed windows). Light arc: eerie dawn -> warm letter -> day
// departure -> dusk last entry -> cold discovery/boarding/evidence -> interior inquiry -> fog final.
export type Light = "dawn" | "warm" | "day" | "dusk" | "cold" | "interior" | "fog";
export type Crowd = "none" | "family" | "depart" | "discover" | "board" | "inquiry";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0,    b: 120,  light: "dawn",     crowd: "none",     tau: (t) => t }, // 0-4s   hook: ghost ship
  { id: 2, a: 120,  b: 240,  light: "warm",     crowd: "family",   tau: (t) => t }, // 4-8s   Briggs' letter
  { id: 3, a: 240,  b: 450,  light: "day",      crowd: "depart",   tau: (t) => t }, // 8-15s  NY departure
  { id: 4, a: 450,  b: 570,  light: "dusk",     crowd: "none",     tau: (t) => t }, // 15-19s last log entry
  { id: 5, a: 570,  b: 720,  light: "cold",     crowd: "discover", tau: (t) => t }, // 19-24s Dei Gratia finds her
  { id: 6, a: 720,  b: 810,  light: "cold",     crowd: "board",    tau: (t) => t }, // 24-27s Deveau boards
  { id: 7, a: 810,  b: 960,  light: "cold",     crowd: "none",     tau: (t) => t }, // 27-32s evidence -> empty davits
  { id: 8, a: 960,  b: 1050, light: "interior", crowd: "inquiry",  tau: (t) => t }, // 32-35s Gibraltar inquiry
  { id: 9, a: 1050, b: 1200, light: "fog",      crowd: "none",     tau: (t) => t }, // 35-40s into the fog
];
/** crossfades (frames) at place/time changes: into the cabin, out to New York, the 18-day jump to the
 *  last entry, the discovery, into the inquiry room, and out to the final fog. Shots 6/7 are continuous
 *  with 5/6 (same ship, same hour), so they hard-cut. */
export const XFADE: Record<number, number> = { 2: 10, 3: 10, 4: 8, 5: 8, 8: 10, 9: 12 };
/** no white flash in this reel (the hook dissolves into the warm cabin instead) */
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

/** event times in seconds (script-line onsets; reactions land 0-3 f before their word in cast/world) */
export const EVENTS: Record<string, number> = {
  letter: 4,    // Briggs reads his letter (shot 2)
  depart: 8,    // 7 Nov 1872, New York departure (shot 3)
  log: 15,      // 25 Nov last log entry (shot 4)
  discover: 19, // 4 Dec, Morehouse sights her (shot 5)
  board: 24,    // Deveau steps aboard (shot 6)
  evidence: 27, // cargo present, lifeboat gone (shot 7)
  inquiry: 32,  // Gibraltar inquiry (shot 8)
  final: 35,    // ghost ship into fog (shot 9)
  impact: 37,   // cinematic impact, then silence to 40 s
};

// ---------------- ship state ----------------
export type ShipState = {
  heel: number; sinkY: 0; sail: number;
  scene: "hook" | "letter" | "depart" | "log" | "discover" | "board" | "cargo" | "inquiry" | "final";
  fog: number; gust: number; boat: boolean;
};
/** ship-local point -> world: heel rotation about z at the waterline origin, plus sinkY (world poses the
 *  ship group with the same heel/sinkY, so deck feet stay planted). She never sinks: sinkY is always 0. */
export const shipPoint = (x: number, y: number, z: number, s: ShipState): V3 => {
  const th = (s.heel * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
  return [x * c - y * sn, x * sn + y * c + s.sinkY, z];
};

// She is seaworthy in every shot: a gentle Atlantic roll (sway period ~11 s, amplitude grows with gust),
// partly set sails when found (never the myth of a full suit in perfect order), fog a dawn haze in the
// hook (0.35) closing to 0.75 max in the final (R2: higher values washed the ship white with world fog). sail 0 furled..1 set; fog/gust 0..1; boat=true only in shot 3.
const SCENES: ShipState["scene"][] = ["hook", "letter", "depart", "log", "discover", "board", "cargo", "inquiry", "final"];
export const shipState = (id: number, t: number): ShipState => {
  const sway = (amp: number, phase = 0) => amp * Math.sin(0.55 * t + phase);
  switch (id) {
    case 1: // hook: drifting alone at dawn, partly set sails, fog, empty davits
      return { heel: 3.0 + sway(1.3), sinkY: 0, sail: 0.55, scene: "hook", fog: 0.35, gust: 0.35, boat: false };
    case 2: // letter: interior set; ship not shown, neutral state
      return { heel: 0, sinkY: 0, sail: 0, scene: "letter", fog: 0, gust: 0.05, boat: false };
    case 3: { // departure: sails rise late in the shot as she pulls away; lifeboat aboard (only here)
      const sail = 0.12 + 0.88 * smooth((t - 11.2) / 2.6);
      return { heel: 1.4 + sway(0.5, 1.0), sinkY: 0, sail, scene: "depart", fog: 0.08, gust: 0.22 + 0.25 * sail, boat: true };
    }
    case 4: // last entry: darkening sea, working sails, heavier roll near the Azores
      return { heel: 4.2 + sway(1.6, 2.0), sinkY: 0, sail: 0.8, scene: "log", fog: 0.25, gust: 0.55, boat: false };
    case 5: // discovery: under partly set sail, nobody visible, cold haze
      return { heel: 3.0 + sway(1.2, 0.6), sinkY: 0, sail: 0.6, scene: "discover", fog: 0.35, gust: 0.4, boat: false };
    case 6: // boarding: Deveau alone on the empty deck, wheel nudging in the swell
      return { heel: 2.5 + sway(1.1, 1.4), sinkY: 0, sail: 0.45, scene: "board", fog: 0.3, gust: 0.3, boat: false };
    case 7: // evidence: cargo aboard, davits empty; calmer so the glide reads
      return { heel: 2.2 + sway(0.9, 2.2), sinkY: 0, sail: 0.45, scene: "cargo", fog: 0.3, gust: 0.25, boat: false };
    case 8: // inquiry: interior set; ship model on the table only
      return { heel: 0, sinkY: 0, sail: 0, scene: "inquiry", fog: 0, gust: 0, boat: false };
    default: { // 9 final: sails set, fog closes 0.45 -> 0.75 max (R2: 1.0 + world fog erased her), wind dies after impact
      const fog = curve([[35, 0.45], [37, 0.58], [38.5, 0.68], [40, 0.75]], t);
      const gust = curve([[35, 0.45], [EVENTS.impact, 0.4], [38.5, 0.22], [40, 0.15]], t);
      return { heel: 3.4 + sway(1.2, 0.3) * (1 - 0.5 * fog), sinkY: 0, sail: 0.65, scene: "final", fog, gust, boat: false };
    }
  }
};
export const sceneOf = (id: number): ShipState["scene"] => SCENES[id - 1] ?? "hook";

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

// R1 fix round (QA 4.9/10): every exterior camera is now elevated + diagonal so the DECK (where the story
// lives) is visible over the bulwark instead of a flat side elevation with dead water below; subjects were
// placed by projecting the world/cast anchors into the 9:16 frame (fov is vertical, so the horizontal
// half-angle is only ~0.56x — whole-ship framings need ~55-60 m or a diagonal). DOF blur cut wherever it
// sat on the subject (log/evidence/inquiry).
// Shot 1 HOOK (dawn): R2 closer — high bow-quarter at ~41 m (was 56 m, then pulling back to 66 m: a pale
// wireframe in empty fog). Ship now fills the width (bow at the left edge, bowsprit cropped by design,
// EMPTY davits sx~0.93 right, mastheads sy~0.1), deck surface readable from above. Glide at 48 f arcs
// abeam at the SAME distance (no pull-back) so deck/davits grow before "gayab"; punch creep on "gayab".
const S1a = (f: number) => dolly([-27, 12.2, -29.5], [0, 9.8, -2], pushK(f, 0, 0.0008), { fov: 54, roll: 0.04 });
const S1b = (f: number) => dolly([-30, 13.5, -27.5], [0, 9.8, -1], pushK(f, 48, 0.0006, 0.0018, 30), { fov: 53, roll: -0.05 });
// Shot 2 LETTER (warm cabin): three-quarter from the lamp side, Briggs' face/hands/letter centre-left
// over the desk, Sarah + Sophia right background. R3 polish (f180 table+floor void ~40%): pushed in
// ~15%, camera lowered and look raised so the desk edge diagonals across the bottom and the floor
// leaves the frame; look shifted +z so Sophia's head clears the right edge. Slow arc + creep.
const S2a = (f: number) => { const d = drift(f, 120, 240,
  { pos: [CABIN_X - 2.62, 2.14, -1.42], look: [CABIN_X + 0.92, 1.34, 0.72], fov: 49, roll: 0.025 },
  { pos: [CABIN_X - 2.48, 2.06, -1.3], look: [CABIN_X + 0.95, 1.36, 0.78], fov: 48, roll: -0.01 });
  return dolly(d.pos, d.look, pushK(f, 120, 0.0009), { fov: d.fov, roll: d.roll }); };
const S2b = (f: number) => dolly([CABIN_X - 2.3, 1.98, -1.18], [CABIN_X + 0.95, 1.34, 0.88], pushK(f, 196, 0.0012, 0.0026, 30), { fov: 47, roll: -0.04 });
// Shot 3 DEPARTURE (day, NY 1872): elevated stern-quarter diagonal looking along the deck — family at the
// stern rail foreground-right, seven crew receding along the deck (countable bodies over the bulwark, not
// heads), quay crowd + gangplank behind amidships, warehouses pushed to the upper-right background.
// Second key pulls wider/higher as sails rise and she pulls away (yawl on the cradle, its only appearance).
// R3 polish (f300 thumbnail dots, gangway hidden, water void): push IN and UP through the first half —
// by f300 the camera looks ~20 deg down on the deck, so all ten read as separated bodies over the
// bulwark (projected heads sx ~0.04..0.82, family largest at right), the far-side gangway (z8) clears
// the deckhouse into frame at sx ~0.93..0.99, and the hull diagonal fills the bottom, not flat water.
const S3a = (f: number) => { const d = drift(f, 240, 345,
  { pos: [-21.5, 12.8, 23.5], look: [-0.9, 5.1, 2.2], fov: 56, roll: 0.03 },
  { pos: [-18.6, 15.2, 24.6], look: [-1.0, 4.95, 2.6], fov: 55, roll: -0.02 });
  return dolly(d.pos, d.look, pushK(f, 240, 0.0006), { fov: d.fov, roll: d.roll }); };
const S3b = (f: number) => dolly([-23.5, 14, 28.5], [-0.2, 5.6, 2.5], pushK(f, 362, 0.001, 0.0024, 34), { fov: 53, roll: -0.05 });
// Shot 4 LAST ENTRY (dusk): aft of the deckhouse on the stern quarter, looking down at the log slate
// (world anchor -1.7,3.2,10.9) + wheel (0,3.2,10.2) + binnacle, helmsman (x0.9,z8.6) beyond the wheel.
// (R1 camera was inside the deckhouse wall.) Push-in as the hand stops; roll grows with the suspense.
// R3 polish (f510 gaff-vang pole bisected the writer, aft barrel occluded the slate): camera shifted
// outboard/abeam (x~-6.6, z~14) — parallax throws the vang (foot -3.2,4.6,13.8) off the right edge
// (projected sx>1.1) and the second-tier barrel (-2.7,12.6) to right foreground (sx~0.76), leaving
// slate (sx~0.27) + writer (sx~0.60) + wheel/binnacle behind them clear and unoccluded.
const S4a = (f: number) => dolly([-6.9, 6.1, 14.3], [-1.5, 4.5, 11.2], pushK(f, 450, 0.0012), { fov: 46, roll: -0.045 });
const S4b = (f: number) => dolly([-6.4, 5.9, 13.9], [-1.55, 4.45, 11.1], pushK(f, 508, 0.0016, 0.003, 28), { fov: 45, roll: 0.06 });
// Shot 5 DISCOVERY (cold): over Morehouse's shoulder from Dei Gratia's deck — he is the large foreground
// figure lower-right (anchor -28.2,5.6,21.2), her rail diagonals across the bottom, a crewman lower-left,
// Mary Celeste ahead beyond with nobody visible. Camera stays north of Dei Gratia's mainmast/sail plane
// (x=-32.2,z>=26.5) so her own canvas never blocks Mary. Glide back/up as the telescope lowers.
const S5a = (f: number) => dolly([-34, 9, 23.5], [-2, 8.5, 2.5], pushK(f, 570, 0.0002), { fov: 54, roll: 0.035 });
const S5b = (f: number) => dolly([-35.5, 9.8, 25], [-2, 8.5, 3], pushK(f, 648, 0.0004, 0.0012, 32), { fov: 54, roll: -0.065 });
// Shot 6 BOARDING (cold): stern-quarter tracking Deveau full-body on the visible empty deck — he steps
// aboard z11.8, walks to the cabin door z9.3, camera drifts/pushes with him, wheel + open door in
// frame. Nobody else aboard. R3 polish (f765 Deveau ~15% of frame, hull diagonal void bottom ~40%):
// pushed in ~30% and lowered/tilted up — he now spans ~1/3 of frame height at f765, the bulwark is a
// low foreground edge (hull side mostly out of frame), and sea/deckhouse fill the background.
const S6a = (f: number) => { const d = drift(f, 720, 810,
  { pos: [-8.4, 7.1, 15.0], look: [-1.15, 4.7, 10.9], fov: 48, roll: 0.03 },
  { pos: [-6.7, 6.25, 13.1], look: [-1.1, 4.72, 9.55], fov: 47, roll: -0.02 });
  return dolly(d.pos, d.look, pushK(f, 720, 0.0007), { fov: d.fov, roll: d.roll }); };
const S6b = (f: number) => dolly([-6.5, 6.1, 12.8], [-1.05, 4.75, 9.45], pushK(f, 768, 0.0014, 0.0028, 26), { fov: 46, roll: -0.055 });
// Shot 7 EVIDENCE (cold): glide OVER the deck (camera above bulwark height, looking down the deck
// diagonal) in two legs — fore hatch + provision crates/barrels, then a near-hover at f~850 on the
// EMPTY boat cradle across the main hatch (z0.6: skids/chocks centre-frame sx~0.37..0.68, flour sacks
// + barrel rows foreground, deckhouse pushed to the right edge, no blank wall), then accelerating
// aft past chest/basket/wheel to land by f~898 on the EMPTY davits (arm tips z16.9); push + hardest
// roll on "lifeboat gayab thi" (~f905). R3: the old single drift had already passed the cradle by
// f850, leaving white chock blocks against the deckhouse wall. Bulwark is a foreground edge only.
const S7a = (f: number) => { const d = f < 852
  ? drift(f, 810, 852,
    { pos: [-8.5, 9.6, -13.5], look: [-0.5, 4.0, -6.5], fov: 53, roll: 0.03 },
    { pos: [-8.6, 9.8, -6.5], look: [-0.4, 4.1, 1.2], fov: 52, roll: 0.0 })
  : drift(f, 852, 898,
    { pos: [-8.6, 9.8, -6.5], look: [-0.4, 4.1, 1.2], fov: 52, roll: 0.0 },
    { pos: [-8.5, 9.2, 8.5], look: [0, 4.6, 16], fov: 53, roll: -0.03 });
  return dolly(d.pos, d.look, pushK(f, 810, 0.0006), { fov: d.fov, roll: d.roll }); };
const S7b = (f: number) => dolly([-7.8, 8.8, 10.5], [0.2, 4.7, 16.4], pushK(f, 892, 0.0014, 0.0032, 36), { fov: 52, roll: -0.07 });
// Shot 8 INQUIRY (interior): corner angle down the table diagonal — all five seated investigators with
// torsos above the table, standing investigator at the far end, chart + model ship between camera and
// faces. Slow push + roll as heads shake. R3 polish (f1005 floor void bottom ~35% + lone chair):
// pushed in, lowered and tilted up — table diagonal fills the bottom, chair exits right, faces larger.
const S8a = (f: number) => { const d = drift(f, 960, 1050,
  { pos: [INQUIRY_X - 4.05, 3.05, -4.05], look: [INQUIRY_X + 0.9, 1.16, 0.0], fov: 51, roll: 0.025 },
  { pos: [INQUIRY_X - 3.95, 2.98, -3.95], look: [INQUIRY_X + 0.9, 1.18, 0.04], fov: 50, roll: -0.015 });
  return dolly(d.pos, d.look, pushK(f, 960, 0.0009), { fov: d.fov, roll: d.roll }); };
const S8b = (f: number) => dolly([INQUIRY_X - 3.8, 2.92, -3.8], [INQUIRY_X + 0.9, 1.18, 0.16], pushK(f, 1006, 0.0012, 0.0026, 28), { fov: 49, roll: -0.045 });
// Shot 9 FINAL (fog): stern-quarter pull-back, ~38 m -> ~44 m. R3 polish (f1150 ship small under ~35%
// empty sky, foremast cropped left, davits invisible): swung further astern and closer — the hull
// foreshortens into the vertical frame (projected f1150: foremast sx~0.20 with yard tip at the left
// edge, mastheads sy~0.11, stern hull bottom sy~0.87, BOTH empty davits separated at sx~0.63/0.93
// against the sea), so she is the poster, not a speck under sky. The fog (0.45->0.75), not
// remoteness, swallows her by f1200. Continuous drift out, roll eases through the 37 s impact.
const S9a = (f: number) => { const d = drift(f, 1050, 1200,
  { pos: [-18, 18, 36], look: [0, 10, 5.5], fov: 53, roll: -0.04 },
  { pos: [-16.5, 20, 40], look: [0, 9.8, 5.5], fov: 50, roll: 0.045 });
  // faint counter-creep so the last frames never freeze as the drift eases out (pull-back still wins)
  return dolly(d.pos, d.look, pushK(f, 1050, 0.0003), { fov: d.fov, roll: d.roll }); };

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: 48, dur: 36, s: S1b }],   // glide to stern quarter/davits, punch on "gayab"
  2: [{ f: 120, s: S2a }, { f: 196, dur: 28, s: S2b }], // push on "phir milunga"
  3: [{ f: 240, s: S3a }, { f: 362, dur: 38, s: S3b }], // tracking, then stern quarter as sails rise
  4: [{ f: 450, s: S4a }, { f: 508, dur: 32, s: S4b }], // across the stern, hand stops
  5: [{ f: 570, s: S5a }, { f: 648, dur: 36, s: S5b }], // over-shoulder glide in
  6: [{ f: 720, s: S6a }, { f: 768, dur: 28, s: S6b }], // follow Deveau to the cabin door
  7: [{ f: 810, s: S7a }, { f: 892, dur: 36, s: S7b }], // evidence glide -> empty davits punch
  8: [{ f: 960, s: S8a }, { f: 1006, dur: 28, s: S8b }], // inquiry push
  9: [{ f: 1050, s: S9a }],                              // continuous fog pull-back to f1200
};

// Impact kick: image offset flips sign every frame (~3 px at 720p per unit), decays to 0 in 7 f. Only the
// final 37 s cinematic impact; the rest of the reel stays eerily smooth.
const KICKS: [number, number][] = [[EVENTS.impact, 1.0]];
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
 *  Skill values: close-ups 12-16, medium shots 10-12, wides 0-7. Entries switch on cuts or ramp with the
 *  camera glide they share f/dur with. focus = world point (else the camera look point). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 3, focus: () => [0, 8.5, 0] },                  // hook closer (R2): hull/deck/davits sharp, fog soft
  { f: 120, cInf: 6, focus: () => [CABIN_X + 0.8, 1.2, 0.4] }, // letter: Briggs/letter sharp, family readable-soft
  { f: 240, cInf: 2.5, focus: () => [-1.5, 5.0, 2.5] },        // departure: all 10 + gangway sharp/countable at thumbnail, warehouses soft
  { f: 362, dur: 38, cInf: 4, focus: () => [-1, 5, 4] },       // pull-wide, sails rising
  { f: 450, cInf: 3, focus: () => [-1.7, 4.4, 10.9] },         // log: focus ON the slate hero, wheel/helmsman near-sharp
  { f: 570, cInf: 1.8, focus: () => [-16, 8, 13] },             // discovery (R2): focus midway — Morehouse/telescope + crew faces read (was cInf 7 on Mary: fg CoC hit the 24px clamp, faces were blobs), Mary ~1px soft
  { f: 720, cInf: 5, focus: () => [-1.2, 4.6, 10] },           // boarding: Deveau/deck sharp, sea soft (R3 closer camera)
  { f: 810, cInf: 6, focus: (f) => f < 852 ? [-0.4, 4.3, -6 + 7.2 * clamp01((f - 810) / 42)] : [-0.2, 4.6, 1.2 + 15 * clamp01((f - 852) / 46)] }, // evidence: focus tracks provisions -> cradle (f850) -> davits
  { f: 892, dur: 36, cInf: 7, focus: () => [0, 4.9, 16.2] },   // empty davits hero, sharp
  { f: 960, cInf: 6, focus: () => [INQUIRY_X + 0.7, 1.1, 0] }, // inquiry table + faces
  { f: 1050, cInf: 2.5, focus: () => [0, 8, 6] },              // final stern-quarter (R3): hull/davits sharp, fog does the work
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

/** near framing props: world builds its own foreground (Dei Gratia rail/rigging, lamp, table papers,
 *  davits), so none here — foreground framing is in the camera composition above */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
