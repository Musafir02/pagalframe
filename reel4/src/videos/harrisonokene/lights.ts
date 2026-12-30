// Light presets for Harrison Okene (reel4). The Light union names are reused from the Wow! Signal
// engine with remapped semantics (story.ts assigns them per shot; world.ts/grade.ts follow):
//   night  = teal-dark wreck + air-pocket cabin (shots 1, 4-6)   dusk   = Nigeria sea, warm morning (2)
//   office = rescue control room, warm practicals (9)            warm   = extraction/chamber warmth (10)
//   graph  = cold near-black close-up variant (unused by story)  cosmos = underwater torch teal variant
//   search = searching divers, torch teal (7, 8)                 cloud  = storm capsize, grey-teal (3)
//   final  = dawn rescue deck, golden (11)
// The sun/moon key is CAMERA-RELATIVE and frozen per shot (world.ts): az = degrees from the shot
// camera's forward axis (0 = key straight ahead = backlight/rim, +90 = screen right, 180 = behind
// camera), el = elevation. lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// Palette discipline: underwater shade is deep TEAL (never washed lavender/navy), warmth lives in
// the cabin lamp, torch cones and the golden ending; characters stay readable in the dark
// (charTint never below ~0.78) because the hand-grab beats must read.
type C3 = [number, number, number];
export type LightName = "night" | "dusk" | "office" | "warm" | "graph" | "cosmos" | "search" | "cloud" | "final";
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;      // world two-tone (shade.ts)
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3; // character cards (cast.ts)
  blob: C3; actorShadow: boolean;                                                    // contact blobs / card shadows
  top: string; hor: string; skyCurve: C3; fog: string; fogNear: number; fogFar: number; sunDisc: string;
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;         // three lights (unpatched mats only)
  bias: number; normalBias: number;
};
export const LIGHTS: Record<LightName, LightPreset> = {
  // Underwater wreck: deep teal gloom, faint surface light from above, torch does the storytelling.
  night: {
    az: 26, el: 52,
    lit: [0.42, 0.86, 0.92], shade: [0.10, 0.24, 0.27], lift: [0.012, 0.045, 0.052], lambert: 0.34, sideK: 0.9, term: 0.2,
    charTint: [0.80, 0.92, 0.94], charShade: 0.84, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.82, 0.94, 0.96],
    blob: [0.42, 0.58, 0.6], actorShadow: false,
    top: "#0a3238", hor: "#14525a", skyCurve: [0.0, 0.5, 0.6], fog: "#0d3d44", fogNear: 7, fogFar: 46, sunDisc: "#000000",
    sunCol: "#7fd4d8", sunI: 1.7, sky: "#3d7a80", ground: "#16281f", hemiI: 0.55,
    bias: -0.0004, normalBias: 0.03,
  },
  // Nigeria sea by day (Jascon-4 at work): bright blue sky, white superstructure, teal water.
  dusk: {
    az: 52, el: 44,
    lit: [1.42, 1.34, 1.2], shade: [0.30, 0.42, 0.47], lift: [0.045, 0.06, 0.065], lambert: 0.34, sideK: 0.86, term: 0.17,
    charTint: [1.0, 0.98, 0.94], charShade: 0.88, charGrad: 0.08, bodyGrad: 0.24, sideTint: [0.96, 0.96, 0.96],
    blob: [0.52, 0.6, 0.62], actorShadow: true,
    top: "#2e6ea8", hor: "#bcd9de", skyCurve: [0.0, 0.5, 0.6], fog: "#a8c8cc", fogNear: 60, fogFar: 420, sunDisc: "#fff3d0",
    sunCol: "#fff0cc", sunI: 3.3, sky: "#bcd8e4", ground: "#2a5a5e", hemiI: 0.6,
    bias: -0.0004, normalBias: 0.03,
  },
  // Rescue control room: warm-dim practicals, monitor teal in the shadows.
  office: {
    az: 58, el: 34,
    lit: [1.24, 1.02, 0.8], shade: [0.34, 0.36, 0.34], lift: [0.07, 0.065, 0.05], lambert: 0.32, sideK: 0.88, term: 0.17,
    charTint: [1.0, 0.94, 0.86], charShade: 0.88, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.96, 0.94, 0.9],
    blob: [0.56, 0.52, 0.46], actorShadow: false,
    top: "#3a3630", hor: "#5c5548", skyCurve: [0.0, 0.5, 0.6], fog: "#3d4440", fogNear: 9, fogFar: 42, sunDisc: "#000000",
    sunCol: "#ffd9a8", sunI: 2.7, sky: "#c8b490", ground: "#3c4642", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.015,
  },
  // Extraction / decompression chamber: amber warmth over clinical pale, window glow carries it.
  warm: {
    az: 50, el: 30,
    lit: [1.38, 1.08, 0.78], shade: [0.36, 0.33, 0.28], lift: [0.09, 0.07, 0.045], lambert: 0.32, sideK: 0.88, term: 0.16,
    charTint: [1.04, 0.94, 0.83], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.22, sideTint: [1.0, 0.92, 0.84],
    blob: [0.58, 0.5, 0.42], actorShadow: false,
    top: "#4a3a2a", hor: "#6e5638", skyCurve: [0.0, 0.5, 0.6], fog: "#54432e", fogNear: 10, fogFar: 48, sunDisc: "#000000",
    sunCol: "#ffc088", sunI: 2.9, sky: "#dcba90", ground: "#4c4232", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.015,
  },
  // Cold dark close-up (shot 5, "sab kaala tha"): near-black teal, face carried by charTint + rim.
  graph: {
    az: 40, el: 26,
    lit: [0.34, 0.62, 0.68], shade: [0.045, 0.11, 0.13], lift: [0.006, 0.024, 0.03], lambert: 0.3, sideK: 0.9, term: 0.2,
    charTint: [0.78, 0.88, 0.9], charShade: 0.82, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.8, 0.9, 0.92],
    blob: [0.4, 0.52, 0.54], actorShadow: false,
    top: "#04181c", hor: "#0a2c30", skyCurve: [0.0, 0.5, 0.6], fog: "#072226", fogNear: 5, fogFar: 30, sunDisc: "#000000",
    sunCol: "#6fc4c8", sunI: 1.4, sky: "#2c5a5e", ground: "#0c1c18", hemiI: 0.45,
    bias: -0.0003, normalBias: 0.02,
  },
  // Rescue underwater: torch teal, a touch brighter than night so divers + hand read.
  cosmos: {
    az: 34, el: 40,
    lit: [0.58, 1.02, 1.06], shade: [0.13, 0.3, 0.33], lift: [0.02, 0.058, 0.066], lambert: 0.33, sideK: 0.9, term: 0.19,
    charTint: [0.86, 0.97, 0.98], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.98, 1.0],
    blob: [0.45, 0.6, 0.62], actorShadow: false,
    top: "#0c3c42", hor: "#1a6068", skyCurve: [0.0, 0.5, 0.6], fog: "#11484f", fogNear: 8, fogFar: 52, sunDisc: "#000000",
    sunCol: "#8fe0e2", sunI: 2.0, sky: "#478a90", ground: "#1a3026", hemiI: 0.58,
    bias: -0.00035, normalBias: 0.025,
  },
  // Searching divers (shots 7-8): torch teal, brighter than night so divers + hand read.
  search: {
    az: 34, el: 40,
    lit: [0.58, 1.02, 1.06], shade: [0.13, 0.3, 0.33], lift: [0.02, 0.058, 0.066], lambert: 0.33, sideK: 0.9, term: 0.19,
    charTint: [0.86, 0.97, 0.98], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.98, 1.0],
    blob: [0.45, 0.6, 0.62], actorShadow: false,
    top: "#0c3c42", hor: "#1a6068", skyCurve: [0.0, 0.5, 0.6], fog: "#11484f", fogNear: 8, fogFar: 52, sunDisc: "#000000",
    sunCol: "#8fe0e2", sunI: 2.0, sky: "#478a90", ground: "#1a3026", hemiI: 0.58,
    bias: -0.00035, normalBias: 0.025,
  },
  // Storm capsize (shot 3): grey-teal heavy weather, world.ts sinks it toward night with flood.
  cloud: {
    az: 48, el: 30,
    lit: [0.86, 1.02, 1.04], shade: [0.24, 0.36, 0.38], lift: [0.035, 0.055, 0.058], lambert: 0.34, sideK: 0.87, term: 0.18,
    charTint: [0.92, 0.97, 0.96], charShade: 0.87, charGrad: 0.08, bodyGrad: 0.23, sideTint: [0.9, 0.96, 0.96],
    blob: [0.48, 0.58, 0.58], actorShadow: true,
    top: "#3c5a66", hor: "#8aa4a6", skyCurve: [0.0, 0.5, 0.6], fog: "#6e8a8c", fogNear: 26, fogFar: 240, sunDisc: "#000000",
    sunCol: "#c8dcd6", sunI: 2.4, sky: "#8aa8ac", ground: "#2a4c4e", hemiI: 0.58,
    bias: -0.0004, normalBias: 0.03,
  },
  // Memorial ending: golden sea, warm sun low, teal only in the wave shadows.
  final: {
    az: 38, el: 14,
    lit: [1.62, 1.08, 0.66], shade: [0.26, 0.38, 0.42], lift: [0.055, 0.055, 0.05], lambert: 0.34, sideK: 0.87, term: 0.16,
    charTint: [1.05, 0.94, 0.82], charShade: 0.88, charGrad: 0.09, bodyGrad: 0.24, sideTint: [1.0, 0.9, 0.8],
    blob: [0.54, 0.56, 0.56], actorShadow: false,
    top: "#3a5a8a", hor: "#f2b06a", skyCurve: [0.0, 0.5, 0.6], fog: "#d8a878", fogNear: 45, fogFar: 380, sunDisc: "#ffd9a0",
    sunCol: "#ffb066", sunI: 3.4, sky: "#e8c8a0", ground: "#2a5a5c", hemiI: 0.55,
    bias: -0.0004, normalBias: 0.03,
  },
};

/** world-only look per light (sky stops by elevation in degrees, sea/seabed/hull tints).
 *  All colours are ON-SCREEN targets under the PBR-Neutral tone map; world.ts pre-inverts the tone
 *  map (shade.ts untone) for sky/fog. `sea`/`bed`/`hull` multiply the painted textures. */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                    // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  sea: string; bed: string; hull: string;               // material-colour tints for sea surface / seabed / tug hull
  bounce: C3;                                           // shade.ts uBounce: bounce on shaded faces to the lens
  sat: number;                                          // shade.ts uSat: world albedo saturation (1 = as painted)
  snow: number;                                         // marine-snow / surface-glint particle opacity 0..1
};
export const LOOK: Record<LightName, WorldLook> = {
  night: { // underwater: teal gradient, brighter toward the surface overhead
    sky: { c: ["#0d3d44", "#10454c", "#14525a", "#1a6068", "#227078"], e: [-24, -6, 4, 18, 48] },
    sea: "#5a8a90", bed: "#7d8a7c", hull: "#a8bcbc",
    bounce: [0.02, 0.07, 0.075], sat: 1.02, snow: 0.9,
  },
  dusk: { // sea day
    sky: { c: ["#cfe4e2", "#bcd9de", "#8ab8d4", "#4a86b8", "#2e6ea8"], e: [0, 3, 9, 20, 46] },
    sea: "#ffffff", bed: "#8a9684", hull: "#ffffff",
    bounce: [0.05, 0.06, 0.055], sat: 1.04, snow: 0.25,
  },
  office: { // cabin flood
    sky: { c: ["#4a443a", "#443e34", "#3c362e", "#332e28", "#2a2620"], e: [0, 4, 10, 20, 40] },
    sea: "#7a9a9c", bed: "#7d8a7c", hull: "#c8c4b4",
    bounce: [0.06, 0.045, 0.03], sat: 0.98, snow: 0.35,
  },
  warm: { // air pocket / control
    sky: { c: ["#6e5638", "#62503a", "#544434", "#46382c", "#3a2f24"], e: [0, 4, 10, 20, 40] },
    sea: "#8aa8a4", bed: "#8a9684", hull: "#d8cdb4",
    bounce: [0.07, 0.05, 0.03], sat: 1.0, snow: 0.3,
  },
  graph: { // cold dark
    sky: { c: ["#072226", "#08282c", "#0a2c30", "#0c3438", "#0e3c40"], e: [-24, -6, 4, 18, 48] },
    sea: "#4a7478", bed: "#6a7a6c", hull: "#8aa4a4",
    bounce: [0.012, 0.05, 0.055], sat: 1.0, snow: 0.55,
  },
  cosmos: { // rescue torch teal
    sky: { c: ["#11484f", "#14525a", "#1a6068", "#227078", "#2a828a"], e: [-24, -6, 4, 18, 48] },
    sea: "#6a9a9e", bed: "#86947e", hull: "#b4c8c4",
    bounce: [0.025, 0.08, 0.085], sat: 1.04, snow: 1,
  },
  search: { // searching divers, torch teal
    sky: { c: ["#11484f", "#14525a", "#1a6068", "#227078", "#2a828a"], e: [-24, -6, 4, 18, 48] },
    sea: "#6a9a9e", bed: "#86947e", hull: "#b4c8c4",
    bounce: [0.025, 0.08, 0.085], sat: 1.04, snow: 1,
  },
  cloud: { // storm capsize
    sky: { c: ["#8aa4a6", "#7a969c", "#5e7e8a", "#46646e", "#3c5a66"], e: [0, 3, 9, 20, 46] },
    sea: "#a8c0bc", bed: "#8a9684", hull: "#c4ccc2",
    bounce: [0.035, 0.06, 0.06], sat: 0.96, snow: 0.3,
  },
  final: { // golden memorial sea
    sky: { c: ["#f2b06a", "#e8a878", "#c8989a", "#7a7aa8", "#3a5a8a"], e: [0, 3, 8, 18, 44] },
    sea: "#f0d0a8", bed: "#8a9684", hull: "#f4e0c0",
    bounce: [0.09, 0.055, 0.03], sat: 1.06, snow: 0.4,
  },
};
