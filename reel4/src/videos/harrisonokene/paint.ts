// Hand-painted Canvas2D textures for Harrison Okene (reel4, cached, all <=1024): tugboat hull/deck,
// painted sea + seabed, cabin/control-room surfaces, monitor + gauge faces, caustics, bubbles,
// glow/puff sprites. Seams and grime are painted in as dark tints so the ink pass only has to find
// silhouettes and creases. Diegetic text only: the boat name JASCON-4 on the hull name boards.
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
    g.fillStyle = r() > 0.5 ? `rgba(255,250,238,${a * r()})` : `rgba(16,24,26,${a * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  }
};
const blotches = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, base: string, n: number, aMax = 0.16) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = jit(r, base, 0.12, 6, 0.14);
    g.globalAlpha = 0.25 + r() * aMax;
    g.beginPath(); g.ellipse(r() * w, r() * h, 24 + r() * 90, 12 + r() * 44, r() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
};

// ---------------- tugboat ----------------
/** hull plating: steel plates, rivet rows, rust weeps running down (v = up the hull side) */
export const hullTex = (wrecked = false) => ctex(wrecked ? "okHullWreck" : "okHull", 1024, 512, (g, r) => {
  const base = wrecked ? "#33454a" : "#274b57";
  g.fillStyle = base; g.fillRect(0, 0, 1024, 512);
  blotches(g, r, 1024, 512, base, 130);
  const cols = 8, rows = 4, cw = 1024 / cols, ch = 512 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    g.fillStyle = jit(r, base, 0.08, 4, 0.1); g.globalAlpha = 0.55;
    g.fillRect(i * cw, j * ch, cw, ch); g.globalAlpha = 1;
    g.fillStyle = "rgba(10,18,20,0.85)";
    for (const [dx, dy] of [[10, 10], [cw - 10, 10], [10, ch - 10], [cw - 10, ch - 10], [cw / 2, 10], [cw / 2, ch - 10]]) {
      g.beginPath(); g.arc(i * cw + dx, j * ch + dy, 3.2, 0, 7); g.fill();
    }
  }
  g.fillStyle = "rgba(8,16,18,0.9)";
  for (let i = 0; i <= cols; i++) g.fillRect(i * cw - 2, 0, 4, 512);
  for (let j = 0; j <= rows; j++) g.fillRect(0, j * ch - 2, 1024, 4);
  // rust weeps + algae/silt tide lines (heavier on the wreck)
  const weeps = wrecked ? 90 : 34;
  for (let i = 0; i < weeps; i++) {
    const x = r() * 1024, y = r() * 300, len = 60 + r() * 240;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(150,84,44,${0.35 + r() * 0.4})`); gr.addColorStop(1, "rgba(150,84,44,0)");
    g.fillStyle = gr; g.fillRect(x, y, 3 + r() * 9, len);
  }
  for (let i = 0; i < (wrecked ? 70 : 18); i++) {
    g.fillStyle = `rgba(84,110,72,${0.1 + r() * 0.25})`;
    g.beginPath(); g.ellipse(r() * 1024, 380 + r() * 132, 30 + r() * 90, 8 + r() * 22, 0, 0, 7); g.fill();
  }
  g.fillStyle = wrecked ? "rgba(20,34,34,0.55)" : "rgba(196,72,44,0.92)"; // boot-top stripe
  g.fillRect(0, 452, 1024, 26);
  grain(g, r, 1024, 512, 2200, 0.06);
});
/** diegetic name board for the hull sides */
export const nameTex = () => ctex("okName", 512, 96, (g) => {
  g.fillStyle = "#1d3a44"; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = "rgba(240,244,238,0.85)"; g.lineWidth = 4; g.strokeRect(6, 6, 500, 84);
  g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "700 58px Arial, sans-serif"; g.fillStyle = "#f2f4ea";
  g.fillText("JASCON-4", 256, 52);
});
/** worn steel deck plates with painted walkway stripes */
export const deckTex = () => ctex("okDeck", 512, 512, (g, r) => {
  g.fillStyle = "#4c5a58"; g.fillRect(0, 0, 512, 512);
  blotches(g, r, 512, 512, "#4c5a58", 90);
  for (let i = 0; i <= 4; i++) { g.fillStyle = "rgba(18,26,26,0.85)"; g.fillRect(i * 128 - 2, 0, 4, 512); g.fillRect(0, i * 128 - 2, 512, 4); }
  g.fillStyle = "rgba(226,178,64,0.75)"; g.fillRect(0, 240, 512, 12);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(220,228,222,${0.08 + r() * 0.2})`;
    g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 2.4, 0, 7); g.fill();
  }
  grain(g, r, 512, 512, 1600, 0.06);
});
/** white superstructure paint: panel seams, salt streaks, grime at the base */
export const cabinPaintTex = () => ctex("okCabinPaint", 512, 512, (g, r) => {
  g.fillStyle = "#e8e2d2"; g.fillRect(0, 0, 512, 512);
  blotches(g, r, 512, 512, "#e8e2d2", 70, 0.1);
  g.fillStyle = "rgba(96,92,78,0.8)";
  for (let x = 0; x <= 512; x += 128) g.fillRect(x - 1.5, 0, 3, 512);
  g.fillRect(0, 168, 512, 3); g.fillRect(0, 340, 512, 3);
  for (let i = 0; i < 30; i++) {
    const x = r() * 512, y = r() * 240, len = 50 + r() * 180;
    const gr = g.createLinearGradient(0, y, 0, y + len);
    gr.addColorStop(0, `rgba(146,110,72,${0.18 + r() * 0.3})`); gr.addColorStop(1, "rgba(146,110,72,0)");
    g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 6, len);
  }
  const gr = g.createLinearGradient(0, 420, 0, 512);
  gr.addColorStop(0, "rgba(70,76,66,0)"); gr.addColorStop(1, "rgba(70,76,66,0.5)");
  g.fillStyle = gr; g.fillRect(0, 420, 512, 92);
  grain(g, r, 512, 512, 1200, 0.05);
});

// ---------------- sea + seabed ----------------
/** painted open-sea surface: layered wave strokes + foam flecks (tinted by light preset) */
export const seaTex = () => ctex("okSea", 1024, 1024, (g, r) => {
  g.fillStyle = "#1d6e7e"; g.fillRect(0, 0, 1024, 1024);
  blotches(g, r, 1024, 1024, "#1d6e7e", 160, 0.2);
  blotches(g, r, 1024, 1024, "#2a8a96", 90, 0.16);
  for (let i = 0; i < 340; i++) {
    const x = r() * 1024, y = r() * 1024, len = 26 + r() * 90, a = (r() - 0.5) * 0.7;
    g.strokeStyle = r() > 0.72 ? `rgba(226,246,244,${0.25 + r() * 0.5})` : `rgba(12,64,80,${0.2 + r() * 0.35})`;
    g.lineWidth = 2 + r() * 4; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5 - 4 - r() * 7, x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(238,250,246,${0.15 + r() * 0.55})`;
    g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 1.5 + r() * 5, 0.8 + r() * 2, r() * 3, 0, 7); g.fill();
  }
});
/** muddy seabed: silt ripples, shell flecks, dark patches (no bodies, ever) */
export const seabedTex = () => ctex("okSeabed", 1024, 1024, (g, r) => {
  g.fillStyle = "#4a5548"; g.fillRect(0, 0, 1024, 1024);
  blotches(g, r, 1024, 1024, "#4a5548", 170, 0.2);
  blotches(g, r, 1024, 1024, "#5d6a52", 90, 0.16);
  blotches(g, r, 1024, 1024, "#333f3a", 70, 0.2);
  for (let y = 0; y < 1024; y += 34) {
    g.strokeStyle = `rgba(24,34,30,${0.25 + r() * 0.25})`; g.lineWidth = 5 + r() * 5;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * 0.012 + y) * 9 + (r() - 0.5) * 6);
    g.stroke();
    g.strokeStyle = `rgba(168,178,150,${0.14 + r() * 0.2})`; g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y - 8 + Math.sin(x * 0.012 + y) * 9);
    g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = jit(r, "#9aa48c", 0.2, 6, 0.12);
    g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 1.5 + r() * 4, 1 + r() * 2.4, r() * 3, 0, 7); g.fill();
  }
  grain(g, r, 1024, 1024, 2600, 0.06);
});
/** caustic light web (additive, offset-animated on seabed / cabin water / hull) */
export const causticTex = () => ctex("okCaustic", 512, 512, (g, r) => {
  g.clearRect(0, 0, 512, 512);
  for (let i = 0; i < 210; i++) {
    const x = r() * 512, y = r() * 512, rad = 16 + r() * 46;
    g.strokeStyle = `rgba(190,240,238,${0.12 + r() * 0.3})`;
    g.lineWidth = 1.6 + r() * 2.6;
    g.beginPath();
    const n = 6 + Math.floor(r() * 4);
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, rr = rad * (0.72 + r() * 0.5);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.62;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
});

// ---------------- interiors ----------------
/** cabin bulkhead: painted steel panels, rivets, tide stain low down */
export const bulkheadTex = () => ctex("okBulkhead", 512, 512, (g, r) => {
  g.fillStyle = "#b9bfae"; g.fillRect(0, 0, 512, 512);
  blotches(g, r, 512, 512, "#b9bfae", 80, 0.12);
  for (let x = 0; x <= 512; x += 170) {
    g.fillStyle = "rgba(70,78,70,0.85)"; g.fillRect(x - 2, 0, 4, 512);
    g.fillStyle = "rgba(52,60,54,0.9)";
    for (let y = 18; y < 512; y += 42) { g.beginPath(); g.arc(x + 14, y, 3, 0, 7); g.fill(); g.beginPath(); g.arc(x - 14, y, 3, 0, 7); g.fill(); }
  }
  g.fillStyle = "rgba(70,78,70,0.7)"; g.fillRect(0, 254, 512, 3);
  const gr = g.createLinearGradient(0, 330, 0, 512);
  gr.addColorStop(0, "rgba(52,84,78,0)"); gr.addColorStop(1, "rgba(52,84,78,0.62)");
  g.fillStyle = gr; g.fillRect(0, 330, 512, 182);
  for (let i = 0; i < 26; i++) {
    const x = r() * 512, y = 120 + r() * 220, len = 40 + r() * 140;
    const gr2 = g.createLinearGradient(0, y, 0, y + len);
    gr2.addColorStop(0, `rgba(140,96,58,${0.16 + r() * 0.3})`); gr2.addColorStop(1, "rgba(140,96,58,0)");
    g.fillStyle = gr2; g.fillRect(x, y, 2 + r() * 5, len);
  }
  grain(g, r, 512, 512, 1400, 0.05);
});
/** cabin deck: dark checker steel plates, wet sheen streaks */
export const cabinFloorTex = () => ctex("okCabinFloor", 512, 512, (g, r) => {
  const cols = ["#3e4c4c", "#465654", "#384644", "#42524e"];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = jit(r, cols[(i + j) % 4], 0.06, 4, 0.08);
    g.fillRect(i * 128, j * 128, 128, 128);
  }
  g.fillStyle = "rgba(14,22,22,0.9)";
  for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 1.5, 0, 3, 512); g.fillRect(0, i * 128 - 1.5, 512, 3); }
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = `rgba(196,220,214,${0.05 + r() * 0.16})`;
    g.beginPath(); g.arc(r() * 512, r() * 512, 1 + r() * 2, 0, 7); g.fill();
  }
  grain(g, r, 512, 512, 1800, 0.06);
});
/** bunk blanket: faded stripes */
export const blanketTex = (base = "#7a4a42", stripe = "#c8a878") => ctex("okBlanket" + base, 256, 256, (g, r) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  blotches(g, r, 256, 256, base, 40, 0.14);
  for (let y = 18; y < 256; y += 52) { g.fillStyle = stripe; g.globalAlpha = 0.8; g.fillRect(0, y, 256, 9); g.globalAlpha = 1; }
  grain(g, r, 256, 256, 900, 0.07);
});
/** control-room wall: pale panels + pin-board feel */
export const controlWallTex = () => ctex("okControlWall", 512, 512, (g, r) => {
  g.fillStyle = "#c2c8bc"; g.fillRect(0, 0, 512, 512);
  blotches(g, r, 512, 512, "#c2c8bc", 70, 0.1);
  g.fillStyle = "rgba(90,98,92,0.75)";
  for (let x = 0; x <= 512; x += 170) g.fillRect(x - 1.5, 0, 3, 512);
  g.fillRect(0, 430, 512, 82);
  g.fillStyle = "rgba(64,72,68,0.9)"; g.fillRect(0, 424, 512, 6);
  grain(g, r, 512, 512, 1200, 0.05);
});
/** nautical chart on the control-room wall: coast line, depth rings, no labels */
export const chartTex = () => ctex("okChart", 512, 384, (g, r) => {
  g.fillStyle = "#d8e2d4"; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = "rgba(110,140,150,0.4)"; g.lineWidth = 1;
  for (let x = 0; x <= 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 384); g.stroke(); }
  for (let y = 0; y <= 384; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.fillStyle = "#c9b98a";
  g.beginPath(); g.moveTo(0, 384);
  for (let x = 0; x <= 512; x += 42) g.lineTo(x, 268 + Math.sin(x * 0.016) * 44 + (r() - 0.5) * 22);
  g.lineTo(512, 384); g.closePath(); g.fill();
  g.strokeStyle = "rgba(70,110,130,0.75)"; g.lineWidth = 2.4;
  for (const off of [0, 26, 54, 88]) {
    g.beginPath();
    for (let x = 0; x <= 512; x += 42) {
      const y = 268 - off + Math.sin(x * 0.016) * 44;
      if (x) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
  }
  g.strokeStyle = "rgba(190,70,50,0.85)"; g.lineWidth = 2.6; g.setLineDash([9, 7]);
  g.beginPath(); g.moveTo(60, 90); g.quadraticCurveTo(250, 150, 420, 196); g.stroke();
  g.setLineDash([]);
  g.fillStyle = "rgba(190,70,50,0.95)";
  g.beginPath(); g.arc(420, 196, 7, 0, 7); g.fill();
  g.strokeStyle = "rgba(60,70,66,0.9)"; g.lineWidth = 4; g.strokeRect(4, 4, 504, 376);
});
/** monitor face: dark screen, sonar rings / trace lines / status bars (kind 0/1/2), no text */
export const monitorTex = (kind = 0) => ctex("okMonitor" + kind, 384, 288, (g, r) => {
  const gr = g.createRadialGradient(192, 144, 20, 192, 144, 300);
  gr.addColorStop(0, "#0e2e34"); gr.addColorStop(1, "#06181e");
  g.fillStyle = gr; g.fillRect(0, 0, 384, 288);
  g.strokeStyle = "rgba(90,200,190,0.28)"; g.lineWidth = 1;
  for (let x = 0; x <= 384; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 288); g.stroke(); }
  for (let y = 0; y <= 288; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(384, y); g.stroke(); }
  if (kind === 0) { // sonar sweep rings + wreck blob
    for (const rad of [36, 72, 108, 140]) {
      g.strokeStyle = "rgba(110,230,205,0.55)"; g.lineWidth = 2;
      g.beginPath(); g.arc(192, 150, rad, 0, 7); g.stroke();
    }
    const a = -0.7;
    g.strokeStyle = "rgba(170,255,225,0.95)"; g.lineWidth = 3.4;
    g.beginPath(); g.moveTo(192, 150); g.lineTo(192 + Math.cos(a) * 142, 150 + Math.sin(a) * 142); g.stroke();
    g.fillStyle = "rgba(255,214,120,0.95)";
    g.beginPath(); g.ellipse(252, 104, 20, 9, 0.5, 0, 7); g.fill();
    g.fillStyle = "rgba(140,255,220,0.9)";
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(r() * 384, r() * 288, 1.4 + r() * 2.2, 0, 7); g.fill(); }
  } else if (kind === 1) { // depth / pressure traces
    const cols = ["#6ee6c8", "#ffd678", "#7ab8ff"];
    cols.forEach((c, ci) => {
      g.strokeStyle = c; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x <= 384; x += 8) {
        const y = 70 + ci * 66 + Math.sin(x * 0.045 + ci * 2.1) * 16 + Math.sin(x * 0.013 + ci) * 10;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    });
    g.fillStyle = "rgba(255,120,90,0.95)"; g.beginPath(); g.arc(330, 42, 9, 0, 7); g.fill();
  } else { // status bars
    for (let j = 0; j < 6; j++) {
      const y = 34 + j * 42, wdt = 90 + r() * 230;
      g.fillStyle = "rgba(70,140,140,0.5)"; g.fillRect(28, y, 328, 20);
      g.fillStyle = j === 2 ? "rgba(255,190,90,0.95)" : "rgba(110,230,195,0.9)";
      g.fillRect(28, y, wdt, 20);
    }
  }
  g.fillStyle = "rgba(220,255,246,0.10)"; g.fillRect(0, 0, 384, 46); // glass sheen
});
/** pressure gauge dial: ticks + red zone, needle is separate geometry */
export const gaugeTex = () => ctex("okGauge", 256, 256, (g) => {
  g.fillStyle = "#eef0e4"; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.strokeStyle = "#2c3436"; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 120, 0, 7); g.stroke();
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.78 + (i / 20) * Math.PI * 1.44;
    const big = i % 5 === 0;
    g.strokeStyle = i >= 16 ? "#c8402e" : "#2c3436"; g.lineWidth = big ? 6 : 3;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * (big ? 88 : 98), 128 + Math.sin(a) * (big ? 88 : 98));
    g.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112);
    g.stroke();
  }
  g.strokeStyle = "rgba(200,64,46,0.85)"; g.lineWidth = 11;
  g.beginPath(); g.arc(128, 128, 102, Math.PI * 0.78 + (16 / 20) * Math.PI * 1.44, Math.PI * 0.78 + Math.PI * 1.44); g.stroke();
  g.fillStyle = "#2c3436"; g.beginPath(); g.arc(128, 128, 11, 0, 7); g.fill();
});
/** generic paper stack / floating sheet */
export const paperTex = () => ctex("okPaper", 256, 256, (g, r) => {
  g.fillStyle = "#efe9d6"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(90,96,110,0.55)";
  for (let y = 34; y < 240; y += 22) g.fillRect(28, y, 150 + r() * 55, 5);
  grain(g, r, 256, 256, 500, 0.04);
});
/** wood planks (crates, bunk boards) */
export const woodTex = () => ctex("okWood", 512, 512, (g, r) => {
  g.fillStyle = "#8a6844"; g.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 4; p++) {
    g.fillStyle = jit(r, "#8a6844", 0.08, 4, 0.1); g.fillRect(0, p * 128, 512, 128);
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(${70 + r() * 40},${48 + r() * 26},${26 + r() * 16},${0.16 + r() * 0.3})`;
      g.lineWidth = 1 + r() * 3;
      const y = p * 128 + r() * 128;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(170, y + (r() - 0.5) * 10, 340, y + (r() - 0.5) * 10, 512, y + (r() - 0.5) * 7); g.stroke();
    }
    g.fillStyle = "rgba(40,28,18,0.9)"; g.fillRect(0, p * 128 - 2, 512, 4);
  }
  grain(g, r, 512, 512, 1100, 0.05);
});

// ---------------- sprites ----------------
export const glowTex = () => ctex("okGlow", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.22) ** 2)) + 0.34 * Math.exp(-((u / 0.58) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
/** soft irregular puff (marine snow clumps, vapour, silt clouds) */
export const puffTex = () => ctex("okPuff", 256, 256, (g, r) => {
  g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 20; i++) {
    const x = 128 + (r() - 0.5) * 104, y = 128 + (r() - 0.5) * 104, rad = 42 + r() * 70;
    const gr = g.createRadialGradient(x, y, 2, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.34)"); gr.addColorStop(0.55, "rgba(255,255,255,0.16)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
  }
});
/** bubble sprite: rim highlight + specular dot */
export const bubbleTex = () => ctex("okBubble", 128, 128, (g) => {
  g.clearRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 8, 64, 64, 60);
  gr.addColorStop(0, "rgba(220,246,250,0.05)"); gr.addColorStop(0.78, "rgba(220,246,250,0.10)");
  gr.addColorStop(0.94, "rgba(235,252,252,0.75)"); gr.addColorStop(1, "rgba(235,252,252,0)");
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill();
  g.fillStyle = "rgba(255,255,255,0.95)";
  g.beginPath(); g.ellipse(44, 40, 9, 5.5, -0.7, 0, 7); g.fill();
});
/** marine-snow mote */
export const moteTex = () => ctex("okMote", 64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  gr.addColorStop(0, "rgba(255,252,240,1)"); gr.addColorStop(0.4, "rgba(255,252,240,0.5)"); gr.addColorStop(1, "rgba(255,252,240,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
