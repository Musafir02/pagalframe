// Light presets for Mary Celeste (CONTRACTS Light union). The sun is CAMERA-RELATIVE and frozen per shot
// (world.ts update()): az = degrees from the shot camera's forward axis (0 = sun straight ahead =
// backlight/rim, +90 = screen right, 180 = behind camera), el = elevation. lit/shade/lift are LINEAR RGB
// multipliers for shade.ts (may exceed 1).
// Palette discipline (vasa lesson, no washed lavender): dawn/fog/cold shade is desaturated blue-GREY or
// steel with the warmth carried by a low warm rim (lit term) and warm bounce; interiors are amber with
// brown shade. Saturation is kept low overall (uSat < 1 outdoors) so the Atlantic reads grey, not tropical.
type C3 = [number, number, number];
export type LightName = "dawn" | "warm" | "day" | "dusk" | "cold" | "interior" | "fog";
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
  // Shot 1 hook: eerie grey dawn, low warm rim from ahead-left, ship mostly in blue-grey shade.
  dawn: {
    az: 26, el: 11,
    lit: [1.5, 1.18, 0.94], shade: [0.29, 0.31, 0.34], lift: [0.026, 0.029, 0.033], lambert: 0.34, sideK: 0.86, term: 0.16,
    charTint: [0.94, 0.90, 0.92], charShade: 0.82, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.90, 1.0],
    blob: [0.55, 0.58, 0.66], actorShadow: true,
    top: "#43586e", hor: "#b3c0c7", skyCurve: [0.0, 0.5, 0.6], fog: "#a7b6bd", fogNear: 36, fogFar: 290, sunDisc: "#ffd9a8",
    sunCol: "#ffb877", sunI: 3.4, sky: "#aebfcc", ground: "#4c565e", hemiI: 0.55,
    bias: -0.0004, normalBias: 0.025,
  },
  // Shot 2 letter cabin: amber oil-lamp warmth, brown shade, hopeful.
  warm: {
    az: 55, el: 32,
    lit: [1.38, 1.15, 0.88], shade: [0.44, 0.36, 0.28], lift: [0.11, 0.085, 0.06], lambert: 0.32, sideK: 0.88, term: 0.16,
    charTint: [1.02, 0.93, 0.84], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.22, sideTint: [1.0, 0.92, 0.84],
    blob: [0.62, 0.5, 0.42], actorShadow: false,
    top: "#5c4c38", hor: "#9a7c58", skyCurve: [0.0, 0.5, 0.6], fog: "#7d6448", fogNear: 14, fogFar: 60, sunDisc: "#000000",
    sunCol: "#ffc088", sunI: 3.2, sky: "#d8b98e", ground: "#6e5840", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.015,
  },
  // Shot 3 departure: clear November morning in New York, muted blue, warm sun from the side.
  day: {
    az: 72, el: 42,
    lit: [1.5, 1.38, 1.16], shade: [0.31, 0.33, 0.36], lift: [0.04, 0.042, 0.046], lambert: 0.35, sideK: 0.84, term: 0.2,
    charTint: [1.0, 0.95, 0.92], charShade: 0.86, charGrad: 0.07, bodyGrad: 0.2, sideTint: [0.95, 0.93, 0.95],
    blob: [0.6, 0.6, 0.64], actorShadow: false,
    top: "#4d7cae", hor: "#c2d4e2", skyCurve: [0.0, 0.5, 0.6], fog: "#b9cbd9", fogNear: 90, fogFar: 520, sunDisc: "#000000",
    sunCol: "#ffe9c4", sunI: 2.9, sky: "#cfdfec", ground: "#7a7264", hemiI: 0.55,
    bias: -0.00025, normalBias: 0.015,
  },
  // Shot 4 last entry: darkening sea near the Azores, last orange rim, deep blue-grey shade.
  dusk: {
    az: 36, el: 12,
    lit: [1.55, 0.95, 0.58], shade: [0.26, 0.27, 0.30], lift: [0.048, 0.044, 0.04], lambert: 0.34, sideK: 0.86, term: 0.16,
    charTint: [0.98, 0.86, 0.78], charShade: 0.86, charGrad: 0.1, bodyGrad: 0.26, sideTint: [0.82, 0.86, 1.0],
    blob: [0.5, 0.54, 0.64], actorShadow: true,
    top: "#3c4c66", hor: "#d9a06a", skyCurve: [0.05, 0.6, 1.0], fog: "#8b98a4", fogNear: 70, fogFar: 380, sunDisc: "#ffb066",
    sunCol: "#ff9a4e", sunI: 3.6, sky: "#8fa2b8", ground: "#3e464e", hemiI: 0.5,
    bias: -0.0005, normalBias: 0.03,
  },
  // Shots 5-7 discovery/boarding/evidence: cold steel-blue Atlantic light, hard and empty.
  cold: {
    az: 48, el: 26,
    lit: [1.24, 1.3, 1.37], shade: [0.25, 0.27, 0.29], lift: [0.028, 0.031, 0.035], lambert: 0.36, sideK: 0.83, term: 0.14,
    charTint: [0.92, 0.95, 1.0], charShade: 0.82, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.86, 0.92, 1.02],
    blob: [0.54, 0.58, 0.66], actorShadow: true,
    top: "#54687e", hor: "#bcc9d2", skyCurve: [0.0, 0.5, 0.6], fog: "#a3b5c0", fogNear: 60, fogFar: 430, sunDisc: "#e8eef2",
    sunCol: "#dfe9f2", sunI: 3.0, sky: "#b6c7d4", ground: "#46525a", hemiI: 0.5,
    bias: -0.00035, normalBias: 0.02,
  },
  // Shot 8 Gibraltar inquiry room: dim, atmospheric, warm-grey window light, deep brown shade.
  interior: {
    az: 64, el: 38,
    lit: [1.52, 1.36, 1.1], shade: [0.42, 0.38, 0.33], lift: [0.1, 0.09, 0.07], lambert: 0.33, sideK: 0.88, term: 0.15,
    charTint: [1.03, 0.97, 0.9], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.98, 0.94, 0.9],
    blob: [0.58, 0.52, 0.48], actorShadow: false,
    top: "#4e463c", hor: "#857257", skyCurve: [0.0, 0.5, 0.6], fog: "#6e6050", fogNear: 18, fogFar: 80, sunDisc: "#000000",
    sunCol: "#ffe0b4", sunI: 3.0, sky: "#c2ac8c", ground: "#5e5040", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.015,
  },
  // Shot 9 final: flat fog light, low contrast, ship dissolving; world.ts also closes the fog in.
  fog: {
    az: 30, el: 16,
    lit: [1.22, 1.2, 1.22], shade: [0.29, 0.31, 0.34], lift: [0.03, 0.032, 0.036], lambert: 0.36, sideK: 0.88, term: 0.2,
    charTint: [0.94, 0.96, 0.98], charShade: 0.9, charGrad: 0.06, bodyGrad: 0.18, sideTint: [0.92, 0.95, 1.0],
    blob: [0.66, 0.68, 0.72], actorShadow: false,
    top: "#576d7f", hor: "#b7c2c6", skyCurve: [0.0, 0.5, 0.6], fog: "#a9b7bc", fogNear: 24, fogFar: 225, sunDisc: "#e6e2d4",
    sunCol: "#dde4e2", sunI: 2.4, sky: "#c3ced2", ground: "#5c666c", hemiI: 0.5,
    bias: -0.0004, normalBias: 0.025,
  },
};

/** world-only look per light (sky stops by elevation in degrees, ocean colours, cloud palette). All colours
 *  are ON-SCREEN targets under the PBR-Neutral tone map; world.ts pre-inverts the tone map (shade.ts untone). */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  water: { near: string; mid: string; far: string; crest: string; trough: string; glint: string; shade: C3 };
  bounce: C3;                                                 // shade.ts uBounce: warm bounce on shaded faces to the lens
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string };
};
export const LOOK: Record<LightName, WorldLook> = {
  dawn: {
    // grey-blue vault, pale warm-grey horizon band where the sun is about to break; no violet anywhere
    sky: { c: ["#cfbda0", "#b3c0c7", "#7f97a8", "#5b7186", "#43586e"], e: [0, 3, 9, 18, 42] },
    water: { near: "#223a44", mid: "#2a4652", far: "#4e6673", crest: "#93a9ab", trough: "#182b34", glint: "#f2d9ae", shade: [0.46, 0.52, 0.6] },
    cloud: { lit: "#e8e2d6", mid: "#aebac2", shade: "#71869a" },
    bounce: [0.09, 0.06, 0.03], sat: 0.96,
  },
  warm: {
    sky: { c: ["#8a6238", "#7a5630", "#66482a", "#543c24", "#46311e"], e: [0, 4, 10, 20, 40] },
    water: { near: "#3a2e20", mid: "#443626", far: "#54422c", crest: "#c9a468", trough: "#2c2218", glint: "#ffd9a0", shade: [0.55, 0.46, 0.38] },
    cloud: { lit: "#e8c9a0", mid: "#c9a06c", shade: "#8a6a44" },
    bounce: [0.07, 0.05, 0.035], sat: 0.8,
  },
  day: {
    sky: { c: ["#cfe0ec", "#b4cde2", "#84aacd", "#5f8ab8", "#48749f"], e: [0, 3, 8, 16, 40] },
    water: { near: "#263f47", mid: "#2c4a52", far: "#5d7683", crest: "#a9c0c2", trough: "#1e4050", glint: "#eef4ea", shade: [0.52, 0.58, 0.66] },
    cloud: { lit: "#f7f4ec", mid: "#dde4ea", shade: "#aebfcf" },
    bounce: [0.05, 0.04, 0.025], sat: 0.9,
  },
  dusk: {
    sky: { c: ["#e8a05e", "#c98a5e", "#8d7d7a", "#5d687e", "#3f5069"], e: [0, 3, 8, 17, 40] },
    water: { near: "#26384a", mid: "#31485e", far: "#7d7f7e", crest: "#c2aa8c", trough: "#182636", glint: "#ffb877", shade: [0.44, 0.48, 0.6] },
    cloud: { lit: "#eebd94", mid: "#b08d7e", shade: "#626e84" },
    bounce: [0.11, 0.075, 0.04], sat: 0.96,
  },
  cold: {
    sky: { c: ["#c9d4da", "#b2c2cc", "#8499aa", "#64798e", "#4e6276"], e: [0, 3, 9, 18, 42] },
    water: { near: "#283f49", mid: "#2e4a56", far: "#5f7885", crest: "#a4baba", trough: "#1b303c", glint: "#e8f0f0", shade: [0.48, 0.54, 0.63] },
    cloud: { lit: "#eef0ee", mid: "#c3ced4", shade: "#8799a8" },
    bounce: [0.04, 0.04, 0.04], sat: 0.93,
  },
  interior: {
    sky: { c: ["#6e5c46", "#62503c", "#544434", "#46382c", "#3a2f24"], e: [0, 4, 10, 20, 40] },
    water: { near: "#33291e", mid: "#3d3124", far: "#4c3e2e", crest: "#b89a6c", trough: "#261d14", glint: "#ffd9a0", shade: [0.52, 0.46, 0.4] },
    cloud: { lit: "#d9c2a0", mid: "#b09472", shade: "#7a6448" },
    bounce: [0.055, 0.045, 0.035], sat: 0.86,
  },
  fog: {
    // sky and sea converge on one pale grey: the horizon simply stops existing
    sky: { c: ["#b7c2c6", "#aebec4", "#8fa3ae", "#718695", "#576d7f"], e: [0, 3, 9, 18, 42] },
    water: { near: "#2f454e", mid: "#3d565f", far: "#7d959c", crest: "#a7bab6", trough: "#24363e", glint: "#eef0ea", shade: [0.5, 0.56, 0.62] },
    cloud: { lit: "#e8ecea", mid: "#bfccd0", shade: "#8fa2ac" },
    bounce: [0.06, 0.055, 0.045], sat: 0.94,
  },
};
