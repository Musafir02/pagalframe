// Hand-painted Canvas2D textures for Wow! Signal (cached, all <=1024): wire-mesh reflectors,
// aluminium ground plane, Ohio field grass, the hero IBM fanfold printout (6EQUJ5 vertical in one
// channel column, red Wow! drawn separately as overlay geometry in build.ts so it can animate),
// office surfaces, graph glyphs, galaxy/Milky Way/puff sprites. Seams painted in as dark tints so
// the ink pass only has to find silhouettes and creases. Diegetic text only: 6EQUJ5, Wow!, 30x, 1420.
import * as THREE from "three";

export const rng = (seed: number) => {
  let s = (seed * 9301 + 49297) % 233280 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
};
const cache = new Map<string, THREE.CanvasTexture>();
export const ctex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void) => {
  let t = cache.get(key);
  if (!t) {
    const cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    draw(cv.getContext("2d")!, rng(key.length * 131 + key.charCodeAt(0) * 17 + 7));
    t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    cache.set(key, t);
  }
  return t;
};
export const rep = (t: THREE.Texture, x: number, y: number) => {
  const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c;
};
const _jc = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
export const jit = (r: () => number, hex: string, dv = 0.1, dh = 5, ds = 0.15) => {
  _jc.set(hex).getHSL(_hsl);
  const k = (a: number) => 1 + (r() * 2 - 1) * a;
  _jc.setHSL((_hsl.h + ((r() * 2 - 1) * dh) / 360 + 1) % 1, Math.min(1, _hsl.s * k(ds)), Math.min(0.97, _hsl.l * k(dv)));
  return "#" + _jc.getHexString();
};
const grain = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, a = 0.05) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,250,238,${a * r()})` : `rgba(24,20,18,${a * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  }
};

// ---------------- Big Ear surfaces ----------------
/** wire-mesh reflector skin: pale wires, translucent holes so sky/stars breathe through the panels */
export const meshTex = () => ctex("wowMesh", 512, 512, (g, r) => {
  g.clearRect(0, 0, 512, 512);
  g.fillStyle = "rgba(168,184,198,0.05)"; g.fillRect(0, 0, 512, 512);
  const step = 24;
  for (let i = 0; i <= 512; i += step) {
    g.strokeStyle = `rgba(228,240,250,${0.85 + r() * 0.15})`; g.lineWidth = 1.7;
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    g.strokeStyle = "rgba(52,64,78,0.30)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(i + 2, 0); g.lineTo(i + 2, 512); g.stroke();
  }
  g.fillStyle = "rgba(40,50,62,0.8)";
  g.fillRect(0, 0, 512, 5); g.fillRect(0, 256, 512, 4); g.fillRect(0, 0, 5, 512); g.fillRect(256, 0, 4, 512);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(90,104,116,${0.05 + r() * 0.1})`;
    g.fillRect(r() * 512, r() * 300, 3 + r() * 8, 60 + r() * 180);
  }
});
/** aluminium ground plane: big riveted panels with mesh grid ghosting through */
export const groundPlaneTex = () => ctex("wowGroundPlane", 1024, 512, (g, r) => {
  g.fillStyle = "#aeb8be"; g.fillRect(0, 0, 1024, 512);
  const cols = 8, rows = 4, cw = 1024 / cols, ch = 512 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    g.fillStyle = jit(r, "#aeb8be", 0.07, 4, 0.1); g.fillRect(i * cw, j * ch, cw, ch);
    g.strokeStyle = "rgba(70,82,92,0.18)"; g.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      g.beginPath(); g.moveTo(i * cw + (k * cw) / 6, j * ch); g.lineTo(i * cw + (k * cw) / 6, (j + 1) * ch); g.stroke();
      g.beginPath(); g.moveTo(i * cw, j * ch + (k * ch) / 6); g.lineTo((i + 1) * cw, j * ch + (k * ch) / 6); g.stroke();
    }
    g.fillStyle = "rgba(46,56,66,0.9)";
    for (const [dx, dy] of [[8, 8], [cw - 8, 8], [8, ch - 8], [cw - 8, ch - 8]]) {
      g.beginPath(); g.arc(i * cw + dx, j * ch + dy, 3, 0, 7); g.fill();
    }
  }
  g.fillStyle = "rgba(38,48,58,0.95)";
  for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 2, 0, 4, 512);
  for (let j = 0; j <= rows; j++) g.fillRect(0, j * ch - 2, 1024, 4);
  grain(g, r, 1024, 512, 1800, 0.05);
});
/** Ohio field grass: painted strokes, tinted per light/season by material colour in world.ts */
export const grassTex = () => ctex("wowGrass", 512, 512, (g, r) => {
  g.fillStyle = "#7d9a62"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = jit(r, i % 2 ? "#74925c" : "#87a46a", 0.1, 6, 0.12);
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 90, 14 + r() * 40, r() * 3, 0, 7); g.fill();
  }
  grain(g, r, 512, 512, 900, 0.04);
});
export const dirtTex = () => ctex("wowDirt", 512, 512, (g, r) => {
  g.fillStyle = "#9a8568"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 200; i++) {
    g.fillStyle = jit(r, "#8d775c", 0.12, 5, 0.1);
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 16 + r() * 60, 8 + r() * 26, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = jit(r, "#7a6650", 0.16, 5, 0.1);
    g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 3.4, 0, 7); g.fill();
  }
});
/** equipment building: pale siding, seams, grime at the base */
export const sidingTex = () => ctex("wowSiding", 512, 512, (g, r) => {
  g.fillStyle = "#c8c2b2"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    g.fillStyle = jit(r, "#c8c2b2", 0.05, 3, 0.08); g.fillRect(0, y, 512, 32);
    g.fillStyle = "rgba(70,64,54,0.75)"; g.fillRect(0, y + 29, 512, 3);
    g.fillStyle = "rgba(255,252,240,0.5)"; g.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(96,92,78,${0.06 + r() * 0.12})`;
    g.fillRect(r() * 512, 380 + r() * 120, 4 + r() * 14, 40 + r() * 90);
  }
  grain(g, r, 512, 512, 1200, 0.05);
});
export const chainLinkTex = () => ctex("wowChainLink", 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = "rgba(196,208,216,0.9)"; g.lineWidth = 2;
  for (let i = -256; i < 512; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke();
    g.beginPath(); g.moveTo(i + 256, 0); g.lineTo(i, 256); g.stroke();
  }
});

// ---------------- hero printout ----------------
// Sheet canvas 1024x586 maps to 1.5 m (z, across columns) x 0.86 m (x, down rows) on the desk.
// 6EQUJ5 runs VERTICALLY in one channel column (successive rows), column centre canvas x=580
// -> world z ~= +0.10, rows centred canvas y=250 -> far half of the sheet (hand/pen alignment,
// cast ellipse centre (200.53,1.13,0)). Blank gutter left of the column is where the red Wow!
// overlay lands (left-margin writing, per Ehman's report). Green-bar fanfold, sprocket holes.
export const PRINTOUT = { w: 1024, h: 586, colX: 497, rowY: 250, rowH: 52, colW: 34 };
const CHARS = "12345";
export const printoutTex = () => ctex("wowPrintout", PRINTOUT.w, PRINTOUT.h, (g, r) => {
  const { w, h, colX, rowY, rowH, colW } = PRINTOUT;
  g.fillStyle = "#f4f1e2"; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 12; j++) if (j % 2 === 0) { g.fillStyle = "rgba(168,198,164,0.34)"; g.fillRect(0, j * rowH - 8, w, rowH); }
  for (const mx of [26, w - 26]) {
    g.fillStyle = "rgba(210,204,182,0.9)"; g.fillRect(mx - 22, 0, 44, h);
    for (let y = 24; y < h; y += 44) {
      g.fillStyle = "#fdfbf2"; g.beginPath(); g.arc(mx, y, 9, 0, 7); g.fill();
      g.strokeStyle = "rgba(120,112,92,0.8)"; g.lineWidth = 2; g.stroke();
    }
  }
  g.fillStyle = "rgba(120,112,92,0.55)"; g.fillRect(52, 0, 2, h); g.fillRect(w - 54, 0, 2, h);
  g.textAlign = "center"; g.textBaseline = "middle";
  const heroCol = Math.round((colX - 90) / colW);
  for (let c = 0; c < 26; c++) {
    const x = 90 + c * colW;
    if (x > w - 70) break;
    for (let j = 0; j < 11; j++) {
      const y = 34 + j * rowH;
      if (c === heroCol && Math.abs(y - rowY) < rowH * 3.4) continue;
      if (c >= heroCol - 4 && c < heroCol + 1 && y > rowY + rowH * 2.9) continue; // Wow! gutter below the run
      const roll = r();
      if (roll < 0.42) continue;
      const ch = roll > 0.93 ? "6789AB"[Math.floor(r() * 6)] : CHARS[Math.floor(r() * CHARS.length)];
      g.font = "600 30px 'Courier New', monospace";
      g.fillStyle = `rgba(38,40,52,${0.62 + r() * 0.3})`;
      g.fillText(ch, x + (r() - 0.5) * 3, y + (r() - 0.5) * 3);
    }
  }
  g.font = "600 24px 'Courier New', monospace"; g.fillStyle = "rgba(38,40,52,0.66)";
  for (let j = 0; j < 11; j++) {
    const y = 34 + j * rowH;
    const grp = () => String(Math.floor(r() * 90 + 10));
    g.fillText(`${grp()} ${grp()} ${grp()}`, w - 150, y);
  }
  const hero = "6EQUJ5";
  g.font = "700 40px 'Courier New', monospace";
  for (let i = 0; i < 6; i++) {
    const y = rowY + (i - 2.5) * rowH;
    g.fillStyle = "rgba(24,26,40,0.96)";
    g.fillText(hero[i], colX, y);
  }
  g.font = "600 30px 'Courier New', monospace"; g.fillStyle = "rgba(38,40,52,0.7)";
  g.fillText("2", colX, rowY - 3.5 * rowH); g.fillText("1", colX, rowY + 3.5 * rowH);
  grain(g, r, w, h, 700, 0.035);
});
/** handwritten red Wow! on transparent ground; build.ts reveals it left-to-right (32.1-32.9 s) */
export const wowInkTex = () => ctex("wowInk", 512, 256, (g) => {
  g.clearRect(0, 0, 512, 256);
  g.strokeStyle = "#c81e1e"; g.fillStyle = "#c81e1e";
  g.lineCap = "round"; g.lineJoin = "round";
  const stroke = (pts: [number, number][], wdt: number) => {
    g.lineWidth = wdt; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]); g.stroke();
  };
  stroke([[28, 58], [52, 168], [66, 196], [92, 96], [112, 62], [132, 150], [146, 190], [176, 66], [196, 44]], 13); // W
  stroke([[232, 104], [214, 132], [222, 168], [252, 182], [282, 164], [284, 124], [258, 102], [232, 104]], 12); // o
  stroke([[306, 112], [322, 172], [336, 186], [356, 122], [372, 108], [390, 164], [402, 182], [428, 104]], 12); // w
  stroke([[462, 52], [456, 128], [452, 158]], 13); // !
  g.beginPath(); g.arc(450, 196, 10, 0, 7); g.fill();
});
/** generic fanfold/paper stack texture (printer strip, desk piles): faint columns, no hero text */
export const paperTex = () => ctex("wowPaper", 512, 512, (g, r) => {
  g.fillStyle = "#f2eedd"; g.fillRect(0, 0, 512, 512);
  for (let j = 0; j < 10; j++) if (j % 2 === 0) { g.fillStyle = "rgba(168,198,164,0.3)"; g.fillRect(0, j * 52, 512, 52); }
  g.textAlign = "center"; g.textBaseline = "middle"; g.font = "600 26px 'Courier New', monospace";
  for (let c = 0; c < 13; c++) for (let j = 0; j < 10; j++) {
    if (r() < 0.45) continue;
    g.fillStyle = `rgba(38,40,52,${0.5 + r() * 0.35})`;
    g.fillText(CHARS[Math.floor(r() * 5)], 44 + c * 36, 30 + j * 52);
  }
  for (const mx of [16, 496]) for (let y = 22; y < 512; y += 42) {
    g.fillStyle = "#fdfbf2"; g.beginPath(); g.arc(mx, y, 7, 0, 7); g.fill();
    g.strokeStyle = "rgba(120,112,92,0.7)"; g.lineWidth = 1.6; g.stroke();
  }
});

// ---------------- office surfaces ----------------
export const officeWallTex = () => ctex("wowOfficeWall", 512, 512, (g, r) => {
  g.fillStyle = "#b8ac8e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    g.fillStyle = jit(r, "#b2a586", 0.06, 4, 0.08);
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 26 + r() * 80, 16 + r() * 44, 0, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(84,74,58,0.85)"; g.fillRect(0, 428, 512, 84);
  g.fillStyle = "rgba(60,52,40,0.9)"; g.fillRect(0, 422, 512, 6);
  for (let x = 0; x < 512; x += 86) g.fillRect(x, 428, 3, 84);
  grain(g, r, 512, 512, 1500, 0.05);
});
export const linoleumTex = () => ctex("wowLinoleum", 512, 512, (g, r) => {
  const cols = ["#8a7a5e", "#7d6f56", "#94835f", "#857558"];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = jit(r, cols[(i + j) % 4], 0.05, 3, 0.06);
    g.fillRect(i * 128, j * 128, 128, 128);
  }
  g.fillStyle = "rgba(52,44,34,0.8)";
  for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 1, 0, 3, 512); g.fillRect(0, i * 128 - 1, 512, 3); }
  grain(g, r, 512, 512, 3200, 0.07);
});
export const deskWoodTex = () => ctex("wowDeskWood", 512, 512, (g, r) => {
  g.fillStyle = "#8a6844"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(${70 + r() * 40},${48 + r() * 26},${26 + r() * 16},${0.16 + r() * 0.3})`;
    g.lineWidth = 1 + r() * 3;
    const y = r() * 512;
    g.beginPath(); g.moveTo(0, y);
    g.bezierCurveTo(170, y + (r() - 0.5) * 12, 340, y + (r() - 0.5) * 12, 512, y + (r() - 0.5) * 8); g.stroke();
  }
  grain(g, r, 512, 512, 1100, 0.05);
});
/** star chart pinned in the office: dots + constellation lines, no labels */
export const chartTex = () => ctex("wowChart", 512, 384, (g, r) => {
  g.fillStyle = "#1c2a44"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "rgba(140,168,204,0.35)"; g.lineWidth = 1;
  for (let x = 0; x <= 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); }
  for (let y = 0; y <= 384; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  const pts: [number, number][] = [];
  for (let i = 0; i < 130; i++) {
    const x = r() * 512, y = r() * 384, s = 0.8 + r() * 2.2;
    g.fillStyle = `rgba(240,246,255,${0.45 + r() * 0.55})`;
    g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    if (i % 9 === 0) pts.push([x, y]);
  }
  g.strokeStyle = "rgba(255,214,140,0.75)"; g.lineWidth = 1.6; g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  g.strokeStyle = "rgba(240,246,255,0.8)"; g.lineWidth = 3; g.strokeRect(6, 6, 500, 372);
});
/** night window with blinds slats (office back wall) */
export const blindsTex = () => ctex("wowBlinds", 384, 512, (g, r) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, "#0a1730"); gr.addColorStop(1, "#1d3157");
  g.fillStyle = gr; g.fillRect(0, 0, 384, 512);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(240,246,255,${0.3 + r() * 0.7})`;
    g.beginPath(); g.arc(r() * 384, r() * 512, 0.8 + r() * 1.6, 0, 7); g.fill();
  }
  for (let y = 0; y < 512; y += 26) {
    g.fillStyle = "rgba(214,204,182,0.92)"; g.fillRect(0, y, 384, 15);
    g.fillStyle = "rgba(90,82,66,0.8)"; g.fillRect(0, y + 15, 384, 3);
  }
});

// ---------------- graph / cosmos glyphs + sprites ----------------
/** glowing glyph card (transparent): one of 6 E Q U J 5, or "30x" / "1420" diegetic explainer text */
export const glyphTex = (txt: string) => ctex("wowGlyph" + txt, 256, 256, (g) => {
  g.clearRect(0, 0, 256, 256);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `700 ${txt.length > 2 ? 92 : txt.length > 1 ? 120 : 168}px 'Courier New', monospace`;
  g.shadowColor = "rgba(120,220,255,0.95)"; g.shadowBlur = 20;
  g.strokeStyle = "rgba(4,18,38,0.9)"; g.lineWidth = 11; g.lineJoin = "round";
  g.strokeText(txt, 128, 134);
  g.fillStyle = "#f2fbff";
  g.fillText(txt, 128, 134); g.fillText(txt, 128, 134);
});
export const glowTex = () => ctex("wowGlow", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.22) ** 2)) + 0.34 * Math.exp(-((u / 0.58) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** soft irregular puff for the cold hydrogen cloud (Points sprite) */
export const puffTex = () => ctex("wowPuff", 256, 256, (g, r) => {
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 20; i++) {
    const x = 128 + (r() - 0.5) * 104, y = 128 + (r() - 0.5) * 104, rad = 42 + r() * 70;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.34)"); gr.addColorStop(0.55, "rgba(255,255,255,0.16)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
});
/** spiral galaxy sprite: warm core, blue arms, star dust */
export const galaxyTex = () => ctex("wowGalaxy", 512, 512, (g, r) => {
  g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const arm = i % 2, t = Math.pow(r(), 0.62);
    const ang = arm * Math.PI + t * 4.4 + (r() - 0.5) * (0.55 - t * 0.3);
    const rad = 14 + t * 225;
    const x = 256 + Math.cos(ang) * rad, y = 256 + Math.sin(ang) * rad * 0.52;
    const warm = 1 - t;
    g.fillStyle = `rgba(${215 + warm * 40},${205 + warm * 30},${235 - warm * 60},${0.16 + r() * 0.5})`;
    g.beginPath(); g.arc(x, y, 0.7 + r() * (2.6 - t * 1.4), 0, 7); g.fill();
  }
  const core = g.createRadialGradient(256, 256, 2, 256, 256, 86);
  core.addColorStop(0, "rgba(255,244,214,0.98)"); core.addColorStop(0.4, "rgba(255,222,168,0.55)"); core.addColorStop(1, "rgba(255,222,168,0)");
  g.fillStyle = core; g.beginPath(); g.ellipse(256, 256, 96, 52, 0, 0, 7); g.fill();
});
/** Milky Way band for the sky dome: diagonal dust lane with dense star speckle */
export const milkyWayTex = () => ctex("wowMilkyWay", 1024, 512, (g, r) => {
  g.clearRect(0, 0, 1024, 512);
  for (let i = 0; i < 90; i++) {
    const t = r(), x = t * 1024, y = 120 + t * 270 + (r() - 0.5) * 90, rad = 60 + r() * 130;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, `rgba(205,222,250,${0.11 + r() * 0.14})`); gr.addColorStop(1, "rgba(196,212,240,0)");
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.42, 0.42, 0, 7); g.fill();
  }
  for (let i = 0; i < 46; i++) {
    const t = r(), x = t * 1024, y = 126 + t * 270 + (r() - 0.5) * 26, rad = 26 + r() * 60;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, "rgba(4,8,20,0.44)"); gr.addColorStop(1, "rgba(4,8,20,0)");
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * 0.36, 0.42, 0, 7); g.fill();
  }
  for (let i = 0; i < 1100; i++) { // dense star speckle concentrated in the band
    const t = r(), spread = (r() + r() - 1) * 74;
    const x = t * 1024, y = 120 + t * 270 + spread;
    g.fillStyle = `rgba(240,247,255,${0.35 + r() * 0.65})`;
    g.beginPath(); g.arc(x, y, 0.6 + r() * 1.5, 0, 7); g.fill();
  }
});
