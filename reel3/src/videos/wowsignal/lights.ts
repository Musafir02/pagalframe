// Light presets for Wow! Signal (CONTRACTS Light union). The sun/moon key is CAMERA-RELATIVE and
// frozen per shot (world.ts update()): az = degrees from the shot camera's forward axis (0 = key
// straight ahead = backlight/rim, +90 = screen right, 180 = behind camera), el = elevation.
// lit/shade/lift are LINEAR RGB multipliers for shade.ts (may exceed 1).
// Palette discipline: night/cosmos shade is deep desaturated blue (never washed lavender), warmth
// lives in the office lamp presets and in emissive windows/printout paper; dusk keeps an orange
// horizon band under a blue vault. Characters must stay readable at night: charTint never below ~0.8.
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
  // Shots 1/2 hook+telescope: deep blue Ohio night, moonlit rim on the mesh reflectors, warm building windows.
  night: {
    az: 32, el: 24,
    lit: [1.02, 1.14, 1.52], shade: [0.27, 0.32, 0.44], lift: [0.042, 0.052, 0.078], lambert: 0.34, sideK: 0.88, term: 0.18,
    charTint: [0.84, 0.88, 1.0], charShade: 0.84, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.86, 0.90, 1.04],
    blob: [0.5, 0.55, 0.66], actorShadow: true,
    top: "#0a1834", hor: "#2a4470", skyCurve: [0.0, 0.5, 0.6], fog: "#1d3358", fogNear: 72, fogFar: 380, sunDisc: "#e6eeff",
    sunCol: "#b9cfff", sunI: 2.4, sky: "#7288b8", ground: "#24342a", hemiI: 0.62,
    bias: -0.0004, normalBias: 0.03,
  },
  // Shot 2 early / transitions: last orange band, blue-violet shade, reflectors rimmed warm.
  dusk: {
    az: 38, el: 10,
    lit: [1.52, 0.96, 0.58], shade: [0.23, 0.25, 0.34], lift: [0.040, 0.038, 0.042], lambert: 0.34, sideK: 0.86, term: 0.16,
    charTint: [0.97, 0.87, 0.80], charShade: 0.86, charGrad: 0.1, bodyGrad: 0.26, sideTint: [0.84, 0.88, 1.02],
    blob: [0.5, 0.54, 0.64], actorShadow: true,
    top: "#26355c", hor: "#e08a4e", skyCurve: [0.05, 0.6, 1.0], fog: "#4a4a5e", fogNear: 60, fogFar: 380, sunDisc: "#ffb066",
    sunCol: "#ff9a4e", sunI: 3.4, sky: "#7d84a8", ground: "#33382c", hemiI: 0.5,
    bias: -0.0005, normalBias: 0.03,
  },
  // Shots 3/4 office/printout: 1977 desk lamp + fluorescent fill, paper must read crisp and bright.
  office: {
    az: 58, el: 36,
    lit: [1.34, 1.18, 0.94], shade: [0.43, 0.37, 0.30], lift: [0.10, 0.082, 0.058], lambert: 0.32, sideK: 0.88, term: 0.16,
    charTint: [1.02, 0.95, 0.87], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.22, sideTint: [1.0, 0.94, 0.87],
    blob: [0.62, 0.52, 0.44], actorShadow: false,
    top: "#4c3f30", hor: "#7a6448", skyCurve: [0.0, 0.5, 0.6], fog: "#5e4c38", fogNear: 16, fogFar: 70, sunDisc: "#000000",
    sunCol: "#ffd9a8", sunI: 3.0, sky: "#d8c09a", ground: "#6e5840", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.015,
  },
  // Shot 5 Jerry reflective: deeper amber, softer contrast, face warm.
  warm: {
    az: 50, el: 30,
    lit: [1.42, 1.14, 0.84], shade: [0.42, 0.34, 0.26], lift: [0.115, 0.086, 0.058], lambert: 0.32, sideK: 0.88, term: 0.16,
    charTint: [1.04, 0.94, 0.83], charShade: 0.9, charGrad: 0.08, bodyGrad: 0.22, sideTint: [1.02, 0.92, 0.82],
    blob: [0.62, 0.5, 0.42], actorShadow: false,
    top: "#54402c", hor: "#8a683e", skyCurve: [0.0, 0.5, 0.6], fog: "#6b5236", fogNear: 14, fogFar: 64, sunDisc: "#000000",
    sunCol: "#ffc088", sunI: 3.1, sky: "#dcba90", ground: "#70563a", hemiI: 0.55,
    bias: -0.0003, normalBias: 0.015,
  },
  // Shot 6 scale explainer: near-black void, cyan key so bars/labels glow against darkness.
  graph: {
    az: 44, el: 28,
    lit: [0.72, 1.02, 1.24], shade: [0.10, 0.14, 0.21], lift: [0.016, 0.026, 0.040], lambert: 0.3, sideK: 0.9, term: 0.2,
    charTint: [0.88, 0.96, 1.02], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.96, 1.04],
    blob: [0.45, 0.55, 0.66], actorShadow: false,
    top: "#02050f", hor: "#0a1626", skyCurve: [0.0, 0.5, 0.6], fog: "#050b16", fogNear: 26, fogFar: 120, sunDisc: "#000000",
    sunCol: "#9fd8ff", sunI: 2.2, sky: "#3d5a80", ground: "#0a1220", hemiI: 0.45,
    bias: -0.0003, normalBias: 0.02,
  },
  // Shot 7 hydrogen/cosmos: starfield black-blue, cool rim on atom/wave, galaxy glow carries warmth.
  cosmos: {
    az: 36, el: 26,
    lit: [0.86, 0.98, 1.26], shade: [0.11, 0.14, 0.22], lift: [0.014, 0.020, 0.036], lambert: 0.32, sideK: 0.9, term: 0.18,
    charTint: [0.86, 0.90, 1.0], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.92, 1.04],
    blob: [0.48, 0.54, 0.66], actorShadow: false,
    top: "#01030a", hor: "#0c1830", skyCurve: [0.0, 0.5, 0.6], fog: "#060d1e", fogNear: 40, fogFar: 220, sunDisc: "#000000",
    sunCol: "#c4d8ff", sunI: 2.3, sky: "#46587e", ground: "#0c1424", hemiI: 0.45,
    bias: -0.0003, normalBias: 0.02,
  },
  // Shot 8 search: neutral base; world.ts cycles sky/fog/field colours through seasons on top of this.
  search: {
    az: 64, el: 34,
    lit: [1.34, 1.24, 1.08], shade: [0.27, 0.29, 0.33], lift: [0.036, 0.038, 0.042], lambert: 0.35, sideK: 0.85, term: 0.18,
    charTint: [0.96, 0.94, 0.94], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.92, 0.94, 0.98],
    blob: [0.56, 0.58, 0.62], actorShadow: true,
    top: "#3d5a86", hor: "#b9c8d4", skyCurve: [0.0, 0.5, 0.6], fog: "#9db0bc", fogNear: 70, fogFar: 420, sunDisc: "#ffe9c4",
    sunCol: "#ffe2b8", sunI: 2.8, sky: "#b8c8d8", ground: "#4c5548", hemiI: 0.52,
    bias: -0.00035, normalBias: 0.025,
  },
  // Shot 9 cold hydrogen cloud: icy blue, flare adds a warm emissive accent (world.ts), glow tentative.
  cloud: {
    az: 40, el: 22,
    lit: [0.78, 1.0, 1.32], shade: [0.12, 0.18, 0.29], lift: [0.018, 0.030, 0.048], lambert: 0.3, sideK: 0.9, term: 0.2,
    charTint: [0.86, 0.94, 1.02], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.96, 1.05],
    blob: [0.48, 0.58, 0.7], actorShadow: false,
    top: "#020612", hor: "#12263f", skyCurve: [0.0, 0.5, 0.6], fog: "#081426", fogNear: 36, fogFar: 200, sunDisc: "#000000",
    sunCol: "#a8ccff", sunI: 2.2, sky: "#3d5c86", ground: "#0e1a2c", hemiI: 0.45,
    bias: -0.0003, normalBias: 0.02,
  },
  // Shot 10 ending: night again but a touch warmer/dimmer; printout sheet is the brightest thing.
  final: {
    az: 34, el: 26,
    lit: [1.08, 1.12, 1.34], shade: [0.30, 0.32, 0.42], lift: [0.05, 0.05, 0.07], lambert: 0.34, sideK: 0.88, term: 0.18,
    charTint: [0.88, 0.9, 0.99], charShade: 0.86, charGrad: 0.08, bodyGrad: 0.22, sideTint: [0.88, 0.92, 1.03],
    blob: [0.5, 0.54, 0.64], actorShadow: false,
    top: "#04081a", hor: "#1a2a4c", skyCurve: [0.0, 0.5, 0.6], fog: "#101e36", fogNear: 50, fogFar: 320, sunDisc: "#e6eeff",
    sunCol: "#c2d4ff", sunI: 2.0, sky: "#5d74a8", ground: "#1a2620", hemiI: 0.5,
    bias: -0.0004, normalBias: 0.03,
  },
};

/** world-only look per light (sky stops by elevation in degrees, field/ground tints, cloud palette).
 *  All colours are ON-SCREEN targets under the PBR-Neutral tone map; world.ts pre-inverts the tone
 *  map (shade.ts untone) for sky/fog. `field` tints the Ohio grass + ground plane via material colour. */
export type WorldLook = {
  sky: { c: string[]; e: number[] };                         // 5 stops: c[i] at elevation e[i] (deg), smoothstep between
  field: { grass: string; tree: string; plane: string };     // seasonal/base tints (multiplied into painted textures)
  bounce: C3;                                                 // shade.ts uBounce: bounce on shaded faces to the lens
  sat: number;                                                // shade.ts uSat: world albedo saturation (1 = as painted)
  cloud: { lit: string; mid: string; shade: string };
  star: number;                                               // starfield + Milky Way opacity 0..1
};
export const LOOK: Record<LightName, WorldLook> = {
  night: {
    sky: { c: ["#2c4874", "#243c66", "#1c3157", "#132747", "#0b1936"], e: [0, 3, 9, 18, 42] },
    field: { grass: "#72846e", tree: "#506a54", plane: "#aab6be" },
    cloud: { lit: "#8a9cc0", mid: "#5d6f96", shade: "#35466a" },
    bounce: [0.065, 0.085, 0.14], sat: 1.0, star: 1,
  },
  dusk: {
    sky: { c: ["#e8975a", "#c97e56", "#7d6a72", "#44507a", "#26355c"], e: [0, 3, 8, 17, 40] },
    field: { grass: "#7a7a5c", tree: "#4c5a44", plane: "#9aa0a4" },
    cloud: { lit: "#eebd94", mid: "#a87e74", shade: "#4c5570" },
    bounce: [0.09, 0.05, 0.03], sat: 1.02, star: 0.35,
  },
  office: {
    sky: { c: ["#6e5638", "#62503a", "#544434", "#46382c", "#3a2f24"], e: [0, 4, 10, 20, 40] },
    field: { grass: "#6e7a62", tree: "#4c5c4a", plane: "#98a0a6" },
    cloud: { lit: "#d9c2a0", mid: "#b09472", shade: "#7a6448" },
    bounce: [0.06, 0.045, 0.03], sat: 0.94, star: 0,
  },
  warm: {
    sky: { c: ["#7a5c36", "#6b5232", "#5a4630", "#4a3a28", "#3c2f20"], e: [0, 4, 10, 20, 40] },
    field: { grass: "#6e7a62", tree: "#4c5c4a", plane: "#98a0a6" },
    cloud: { lit: "#e8c9a0", mid: "#c9a06c", shade: "#8a6a44" },
    bounce: [0.07, 0.05, 0.03], sat: 0.96, star: 0,
  },
  graph: {
    sky: { c: ["#0d1c30", "#0a1626", "#060f1e", "#030814", "#02050f"], e: [0, 3, 9, 18, 42] },
    field: { grass: "#44524a", tree: "#33423a", plane: "#7d8a96" },
    cloud: { lit: "#7d94b8", mid: "#4c6488", shade: "#2c3f5c" },
    bounce: [0.02, 0.05, 0.08], sat: 1.04, star: 0.5,
  },
  cosmos: {
    sky: { c: ["#101e3a", "#0c1830", "#071126", "#030a1c", "#01030a"], e: [0, 3, 9, 18, 42] },
    field: { grass: "#44524a", tree: "#33423a", plane: "#7d8a96" },
    cloud: { lit: "#8aa2c4", mid: "#546c96", shade: "#303f60" },
    bounce: [0.03, 0.04, 0.08], sat: 1.05, star: 1,
  },
  search: {
    sky: { c: ["#c8d6de", "#b9c8d4", "#8aa4bc", "#5f7fa4", "#3d5a86"], e: [0, 3, 9, 18, 42] },
    field: { grass: "#7d9468", tree: "#4f6e4a", plane: "#a8b0b4" },
    cloud: { lit: "#f4f0e6", mid: "#c2ccd4", shade: "#7d8fa2" },
    bounce: [0.05, 0.05, 0.04], sat: 0.98, star: 0.12,
  },
  cloud: {
    sky: { c: ["#12263f", "#0e1e36", "#08162a", "#040d1c", "#020612"], e: [0, 3, 9, 18, 42] },
    field: { grass: "#44524a", tree: "#33423a", plane: "#7d8a96" },
    cloud: { lit: "#9db8dc", mid: "#6482ac", shade: "#38506e" },
    bounce: [0.03, 0.05, 0.09], sat: 1.05, star: 0.9,
  },
  final: {
    sky: { c: ["#16264a", "#12203e", "#0c1830", "#060f22", "#03061a"], e: [0, 3, 9, 18, 42] },
    field: { grass: "#5a6e5e", tree: "#3d5244", plane: "#8a97a4" },
    cloud: { lit: "#8a9cc0", mid: "#5d6f96", shade: "#35466a" },
    bounce: [0.09, 0.09, 0.12], sat: 1.0, star: 1,
  },
};
