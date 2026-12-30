// Hand-painted Canvas2D textures for Mary Celeste (cached, all <=1024): brigantine hull (black topsides,
// white band, NO gunports), deck planks, sail canvas, US ensign, 1872 warehouse facades, cabin/inquiry
// interiors, charts/letter/log slate, ocean crest marks, grey Atlantic clouds. Seams and plank lines are
// painted in as dark tints so the ink pass only has to find silhouettes and creases.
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
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length];
const INKL = "rgba(38,30,34,0.85)";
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

// ---------------- generic surfaces ----------------
export const planksHD = () => ctex("mcPlanks", 1024, 1024, (g, r) => {
  const rows = 10, rh = 1024 / rows;
  for (let i = 0; i < rows; i++) {
    g.fillStyle = jit(r, "#a38a68", 0.13, 3, 0.07); g.fillRect(0, i * rh, 1024, rh);
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(90,64,38,${0.08 + r() * 0.16})`; g.lineWidth = 1 + r() * 2;
      const y = i * rh + r() * rh; g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(300, y + (r() - 0.5) * 7, 700, y + (r() - 0.5) * 7, 1024, y); g.stroke();
    }
    g.fillStyle = "rgba(30,22,16,0.9)"; g.fillRect(0, i * rh, 1024, 3);
    const bx = (i * 397) % 1024; g.fillRect(bx, i * rh, 3, rh);
    for (const nx of [bx + 14, bx - 14]) { g.fillStyle = "rgba(40,36,34,0.8)"; g.beginPath(); g.arc((nx + 1024) % 1024, i * rh + rh / 2, 3, 0, 7); g.fill(); }
  }
  grain(g, r, 1024, 1024, 2600, 0.06);
});
export const planks = planksHD;
export const stoneHD = (key = "mcStone", cols = ["#b8ab94", "#a99a82", "#c2b49c", "#9d8e76"], mortar = "#776c5c") =>
  ctex(key, 1024, 512, (g, r) => {
    g.fillStyle = mortar; g.fillRect(0, 0, 1024, 512);
    const rh = 64;
    for (let row = 0; row < 512 / rh; row++) {
      let x = row % 2 ? -70 : 0;
      while (x < 1024) {
        const w = 120 + r() * 90;
        g.fillStyle = jit(r, pick(r, cols), 0.08, 3, 0.1);
        g.fillRect(x + 3, row * rh + 3, w - 6, rh - 6);
        g.fillStyle = "rgba(255,252,240,0.13)"; g.fillRect(x + 3, row * rh + 3, w - 6, 5);
        g.fillStyle = "rgba(30,26,20,0.18)"; g.fillRect(x + 3, row * rh + rh - 9, w - 6, 6);
        x += w;
      }
    }
    grain(g, r, 1024, 512, 1800, 0.07);
  });
export const stone = stoneHD;
export const cobbleHD = () => ctex("mcCobble", 1024, 1024, (g, r) => {
  g.fillStyle = "#5d554a"; g.fillRect(0, 0, 1024, 1024);
  const n = 12, s = 1024 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = (i + 0.5) * s + (r() - 0.5) * 8, cy = (j + 0.5) * s + (r() - 0.5) * 8;
    g.fillStyle = jit(r, pick(r, ["#8d8272", "#7d7264", "#99907e", "#6f6558"]), 0.1, 3, 0.1);
    g.beginPath(); g.ellipse(cx, cy, s * 0.44, s * 0.4, r() * 0.6, 0, 7); g.fill();
    g.fillStyle = "rgba(255,252,240,0.14)";
    g.beginPath(); g.ellipse(cx - s * 0.13, cy - s * 0.14, s * 0.2, s * 0.13, -0.5, 0, 7); g.fill();
  }
  grain(g, r, 1024, 1024, 2200, 0.08);
});
export const cobble = cobbleHD;
export const brick = () => ctex("mcBrick", 512, 512, (g, r) => {
  g.fillStyle = "#8d8272"; g.fillRect(0, 0, 512, 512);
  const bh = 32, bw = 104;
  for (let row = 0; row < 512 / bh; row++) {
    const off = row % 2 ? -bw / 2 : 0;
    for (let x = off; x < 512; x += bw) {
      g.fillStyle = jit(r, pick(r, ["#86604e", "#7a5747", "#8f6852", "#70503f"]), 0.1, 4, 0.12);
      g.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
      g.fillStyle = "rgba(255,240,220,0.1)"; g.fillRect(x + 2, row * bh + 2, bw - 4, 4);
    }
  }
  grain(g, r, 512, 512, 1500, 0.08);
});
export const roofHD = (col: string, slate = false) => ctex("mcRoof" + col, 512, 512, (g, r) => {
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  const rh = slate ? 52 : 44;
  for (let y = 0; y < 512; y += rh) {
    for (let x = (y / rh) % 2 ? -32 : 0; x < 512; x += 64) {
      g.fillStyle = jit(r, col, 0.12, 3, 0.1); g.fillRect(x + 2, y + 2, 60, rh - 3);
    }
    g.fillStyle = "rgba(20,18,20,0.45)"; g.fillRect(0, y + rh - 5, 512, 5);
  }
  grain(g, r, 512, 512, 1200, 0.07);
});
export const grassHD = () => ctex("mcGrass", 512, 512, (g, r) => {
  g.fillStyle = "#6d7f56"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = pick(r, ["rgba(84,102,64,.4)", "rgba(122,140,92,.35)", "rgba(96,110,74,.4)"]);
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 24 + r() * 60, 14 + r() * 34, r() * 3, 0, 7); g.fill();
  }
  g.lineCap = "round";
  for (let i = 0; i < 2200; i++) {
    g.strokeStyle = pick(r, ["#57683f", "#7d9160", "#687a4c"]); g.lineWidth = 2;
    const x = r() * 512, y = r() * 512;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 5, y - 6 - r() * 8); g.stroke();
  }
});
export const grass = grassHD;
export const beam = () => ctex("mcBeam", 256, 256, (g, r) => {
  g.fillStyle = "#7a5a38"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(52,36,20,${0.12 + r() * 0.2})`; g.lineWidth = 1 + r() * 2.5;
    const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + (r() - 0.5) * 10); g.stroke();
  }
});
export const water = () => ctex("mcWaterPlain", 512, 512, (g, r) => {
  g.fillStyle = "#33525e"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    g.strokeStyle = `rgba(200,220,222,${0.05 + r() * 0.14})`; g.lineWidth = 2 + r() * 3; g.lineCap = "round";
    const x = r() * 512, y = r() * 512, l = 24 + r() * 70;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4 - r() * 5, x + l, y); g.stroke();
  }
});
export const bed = water;

// ---------------- ocean marks (r=crest foam, g=trough shade, b=glint) ----------------
export const waterMarks = (key: string, nCrest: number, nGlint: number) => ctex("mcWaterMarks" + key, 1024, 1024, (g, r) => {
  g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 1024);
  g.lineCap = "round";
  for (let i = 0; i < 130; i++) {
    g.strokeStyle = `rgba(0,${80 + r() * 80},0,${0.12 + r() * 0.22})`; g.lineWidth = 8 + r() * 20;
    const x = r() * 1024, y = r() * 1024, l = 90 + r() * 240;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + 14 + r() * 22, x + l, y + (r() - 0.5) * 30); g.stroke();
  }
  for (let i = 0; i < nCrest; i++) {
    const x = r() * 1024, y = r() * 1024, l = 30 + r() * 84, bend = 6 + r() * 14;
    const segs = 3 + Math.floor(r() * 4);
    for (let sIdx = 0; sIdx < segs; sIdx++) {
      const u0 = sIdx / segs, u1 = u0 + (0.45 + r() * 0.4) / segs;
      g.strokeStyle = `rgba(${150 + r() * 70},0,0,${0.16 + r() * 0.3})`; g.lineWidth = 1.8 + r() * 3.2;
      g.beginPath();
      g.moveTo(x + l * u0, y - Math.sin(u0 * Math.PI) * bend);
      g.quadraticCurveTo(x + l * ((u0 + u1) / 2), y - Math.sin(((u0 + u1) / 2) * Math.PI) * bend - 3, x + l * u1, y - Math.sin(u1 * Math.PI) * bend);
      g.stroke();
    }
  }
  for (let i = 0; i < nGlint; i++) {
    g.fillStyle = `rgba(0,0,${140 + r() * 80},${0.22 + r() * 0.34})`;
    const x = r() * 1024, y = r() * 1024;
    g.beginPath(); g.ellipse(x, y, 4 + r() * 12, 1.6 + r() * 2.6, (r() - 0.5) * 0.5, 0, 7); g.fill();
  }
});
export const waterNear = () => waterMarks("near", 34, 4);
export const waterFar = () => waterMarks("far", 150, 18);

// ---------------- clouds ----------------
export const CLOUD_DAY = { lit: "#f7f4ec", mid: "#dde4ea", shade: "#aebfcf" };
export const CLOUD_GOLD = { lit: "#eebd94", mid: "#b08d7e", shade: "#626e84" };
export const cloudHD = (seed: number, pal = CLOUD_DAY) => ctex(`mcCloud_${pal.lit}_${seed}`, 1024, 512, (g, r) => {
  g.clearRect(0, 0, 1024, 512);
  const blob = (x: number, y: number, rx: number, ry: number, col: string, a: number) => {
    const gr = g.createRadialGradient(x, y - ry * 0.3, rx * 0.1, x, y, rx);
    gr.addColorStop(0, col); gr.addColorStop(0.72, col); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = a; g.fillStyle = gr;
    g.beginPath(); g.ellipse(x, y, rx, ry, (r() - 0.5) * 0.35, 0, 7); g.fill(); g.globalAlpha = 1;
  };
  // 3 uneven clusters with real gaps and a towered middle: no single horizontal sausage
  const clusters: [number, number, number][] = [
    [255 + r() * 70, 318 + r() * 26, 0.72 + r() * 0.2],
    [505 + r() * 60, 272 + r() * 30, 1.0],
    [745 + r() * 70, 326 + r() * 24, 0.62 + r() * 0.22],
  ];
  for (const [cx, cy, k] of clusters) {
    for (let i = 0; i < 9; i++) { // shaded base, lobes at jittered heights/radii
      const a = r() * Math.PI * 2, d = r() * 118 * k;
      blob(cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d * 0.34 + 24 * k,
        (62 + r() * 78) * k, (34 + r() * 40) * k, pal.shade, 0.5 + r() * 0.3);
    }
    for (let i = 0; i < 8; i++) {
      const a = r() * Math.PI * 2, d = r() * 96 * k;
      blob(cx + Math.cos(a) * d * 1.15, cy - 26 * k + Math.sin(a) * d * 0.4,
        (54 + r() * 66) * k, (32 + r() * 38) * k, pal.mid, 0.55 + r() * 0.32);
    }
    for (let i = 0; i < 6; i++) { // lit crowns, highest over the middle cluster
      const a = r() * Math.PI * 2, d = r() * 70 * k;
      blob(cx + Math.cos(a) * d, cy - (62 + r() * 52) * k + Math.sin(a) * 16,
        (42 + r() * 52) * k, (26 + r() * 30) * k, pal.lit, 0.6 + r() * 0.3);
    }
  }
  for (let i = 0; i < 7; i++) { // thin broken wisps trailing under the bases
    const x = 150 + r() * 720, y = 372 + r() * 52;
    blob(x, y, 60 + r() * 110, 9 + r() * 13, pal.mid, 0.16 + r() * 0.16);
  }
});

// ---------------- ship surfaces ----------------
/** Brigantine hull side, u along length, v: 0 keel .. 1 bulwark top (build.ts maps v=(y+2.6)/6.9).
 *  Copper-brown bottom, black topsides, broad WHITE BAND (plain merchantman, NO gunports), gold sheer
 *  stripe, plank seams, waterline scum, rust weeps. `alt` = Dei Gratia (duller, no gold). */
export const hullTex = (alt = false) => ctex(alt ? "mcHullDei" : "mcHull", 1024, 512, (g, r) => {
  const bands: [number, number, string][] = [
    [0, 0.36, alt ? "#54402e" : "#63452c"],
    [0.36, 0.405, "#1a1815"],
    [0.405, 0.63, alt ? "#100f0e" : "#0c0b0a"],
    [0.63, 0.78, alt ? "#cfc6ae" : "#d6cbb2"],
    [0.78, 0.94, alt ? "#100f0e" : "#0c0b0a"],
    [0.94, 0.958, alt ? "#7d6c4a" : "#b28f42"],
    [0.958, 1.0, "#1c1916"],
  ];
  for (const [v0, v1, col] of bands) { g.fillStyle = col; g.fillRect(0, (1 - v1) * 512, 1024, (v1 - v0) * 512); }
  // strake shading inside the white band so it reads as painted planking, not a flat stripe
  for (let i = 0; i < 7; i++) {
    const y = (1 - 0.78) * 512 + i * ((0.78 - 0.63) * 512) / 7;
    g.fillStyle = i % 2 ? "rgba(120,104,80,0.20)" : "rgba(255,252,240,0.16)";
    g.fillRect(0, y, 1024, ((0.78 - 0.63) * 512) / 7);
    g.fillStyle = "rgba(52,44,36,0.55)"; g.fillRect(0, y, 1024, 2.5);
    for (let k = 0; k < 4; k++) g.fillRect((i * 263 + k * 337) % 1024, y, 2.5, ((0.78 - 0.63) * 512) / 7);
  }
  g.fillStyle = "rgba(24,22,20,0.8)"; // thin pinstripes splitting the band (merchant paint scheme)
  g.fillRect(0, (1 - 0.705) * 512 - 2, 1024, 4);
  for (let i = 0; i < 26; i++) {
    const y = (i / 26) * 512;
    g.fillStyle = "rgba(10,10,10,0.42)"; g.fillRect(0, y, 1024, 2);
    g.fillStyle = "rgba(255,252,244,0.07)"; g.fillRect(0, y + 2, 1024, 2);
    for (let k = 0; k < 3; k++) g.fillRect((i * 331 + k * 449) % 1024, y, 2, 512 / 26);
  }
  g.fillStyle = "rgba(12,12,13,0.9)";
  g.fillRect(0, (1 - 0.78) * 512 - 3, 1024, 6); g.fillRect(0, (1 - 0.63) * 512 - 2, 1024, 6);
  // scupper holes just above the band + small round cabin portholes aft only (no gunports)
  g.fillStyle = "rgba(8,8,9,0.9)";
  for (let x = 60; x < 1024; x += 86) g.fillRect(x, (1 - 0.815) * 512, 26, 9);
  for (const x of [806, 866, 926]) {
    g.beginPath(); g.arc(x, (1 - 0.705) * 512, 13, 0, 7); g.fillStyle = "#10161a"; g.fill();
    g.lineWidth = 4; g.strokeStyle = "#8c743f"; g.stroke();
    g.fillStyle = "rgba(190,214,224,0.45)"; g.beginPath(); g.arc(x - 4, (1 - 0.705) * 512 - 4, 4.5, 0, 7); g.fill();
  }
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(112,124,104,${0.1 + r() * 0.3})`;
    g.beginPath(); g.ellipse(r() * 1024, (1 - 0.375) * 512 + (r() - 0.5) * 16, 8 + r() * 30, 3 + r() * 5, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * 1024;
    const gr = g.createLinearGradient(0, 60, 0, 230);
    gr.addColorStop(0, `rgba(128,74,40,${0.16 + r() * 0.22})`); gr.addColorStop(1, "rgba(128,74,40,0)");
    g.fillStyle = gr; g.fillRect(x, 60 + r() * 60, 3 + r() * 6, 120 + r() * 90);
  }
  grain(g, r, 1024, 512, 2400, 0.07);
});
export const sternTex = (name = "MARY CELESTE") => ctex("mcStern" + name, 1024, 512, (g, r) => {
  g.fillStyle = "#100f0e"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#d6cbb2"; g.fillRect(0, 210, 1024, 84);
  g.fillStyle = "rgba(12,12,13,0.9)"; g.fillRect(0, 204, 1024, 6); g.fillRect(0, 294, 1024, 6); g.fillRect(0, 248, 1024, 4);
  g.fillStyle = "#c9a24e"; g.fillRect(0, 26, 1024, 7);
  for (let i = 0; i < 14; i++) { g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(0, i * 38, 1024, 2); }
  for (let i = 0; i < 5; i++) {
    const x = 150 + i * 150;
    g.fillStyle = "#0f1418"; g.fillRect(x, 64, 92, 104);
    g.strokeStyle = "#c9a24e"; g.lineWidth = 6; g.strokeRect(x, 64, 92, 104);
    g.fillStyle = "rgba(190,214,224,0.4)"; g.fillRect(x + 10, 74, 30, 84);
    g.strokeStyle = "rgba(201,162,78,0.8)"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x + 46, 64); g.lineTo(x + 46, 168); g.stroke();
  }
  g.fillStyle = "#23201c"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "600 74px Georgia, 'Times New Roman', serif";
  g.fillText(name.split("").join("  "), 512, 252);
  g.fillStyle = "#6e4a30"; g.fillRect(0, 400, 1024, 112);
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(112,124,104,${0.12 + r() * 0.25})`; g.beginPath(); g.ellipse(r() * 1024, 404 + r() * 20, 16 + r() * 34, 5, 0, 0, 7); g.fill(); }
  grain(g, r, 1024, 512, 1600, 0.07);
});
export const galleryTex = sternTex;
export const sailTex = () => ctex("mcSail", 512, 512, (g, r) => {
  g.fillStyle = "#dcd0b8"; g.fillRect(0, 0, 512, 512);
  // broad soft modelling first, so cloth reads as one breathing surface, not panels
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(${118 + r() * 40 | 0},${108 + r() * 30 | 0},${84 + r() * 26 | 0},${0.04 + r() * 0.09})`;
    g.beginPath(); g.ellipse(r() * 512, r() * 512, 46 + r() * 130, 30 + r() * 90, r() * 3, 0, 7); g.fill();
  }
  for (let i = 0; i < 12; i++) {
    g.fillStyle = `rgba(252,244,224,${0.05 + r() * 0.1})`;
    g.beginPath(); g.ellipse(r() * 512, r() * 380, 40 + r() * 110, 26 + r() * 70, r() * 3, 0, 7); g.fill();
  }
  // cloths of uneven width, barely-there seams (no regular grid for the eye to lock onto)
  let x = 0;
  while (x < 512) {
    const w = 44 + r() * 46;
    g.fillStyle = jit(r, r() > 0.5 ? "#e0d4ba" : "#d5c8ab", 0.035, 3, 0.06);
    g.globalAlpha = 0.5; g.fillRect(x, 0, w, 512); g.globalAlpha = 1;
    const gr = g.createLinearGradient(x, 0, x + w, 0); // gentle sag shading inside each cloth
    gr.addColorStop(0, "rgba(96,84,62,0.10)"); gr.addColorStop(0.45, "rgba(255,250,236,0.07)"); gr.addColorStop(1, "rgba(96,84,62,0.06)");
    g.fillStyle = gr; g.fillRect(x, 0, w, 512);
    g.fillStyle = "rgba(96,82,60,0.16)"; g.fillRect(x, 0, 1.6, 512);
    x += w;
  }
  const sg = g.createLinearGradient(0, 0, 512, 512);
  sg.addColorStop(0, "rgba(255,228,188,0.13)"); sg.addColorStop(0.55, "rgba(255,255,255,0)"); sg.addColorStop(1, "rgba(96,110,122,0.16)");
  g.fillStyle = sg; g.fillRect(0, 0, 512, 512);
  // reef bands: soft, uneven, no stitch ticks
  for (const y of [118 + r() * 26, 248 + r() * 26, 378 + r() * 26]) {
    const gr = g.createLinearGradient(0, y - 16, 0, y + 16);
    gr.addColorStop(0, "rgba(150,132,100,0)"); gr.addColorStop(0.5, "rgba(150,132,100,0.20)"); gr.addColorStop(1, "rgba(150,132,100,0)");
    g.fillStyle = gr; g.fillRect(0, y - 16, 512, 32);
    g.fillStyle = "rgba(96,82,60,0.14)"; g.fillRect(0, y - 1, 512, 2);
  }
  // a few worn patches + salt stains, edges soft
  for (let i = 0; i < 3; i++) {
    const px = r() * 420, py = r() * 420, w = 46 + r() * 54, h = 40 + r() * 46;
    g.fillStyle = jit(r, "#d8cbae", 0.05, 3, 0.08); g.globalAlpha = 0.75; g.fillRect(px, py, w, h); g.globalAlpha = 1;
    g.strokeStyle = "rgba(120,104,78,0.22)"; g.lineWidth = 1.6; g.setLineDash([7, 6]); g.strokeRect(px + 4, py + 4, w - 8, h - 8); g.setLineDash([]);
  }
  for (let i = 0; i < 16; i++) { // mildew / salt bloom, heavier toward the foot
    g.fillStyle = `rgba(128,126,106,${0.04 + r() * 0.1})`;
    g.beginPath(); g.ellipse(r() * 512, 300 + r() * 212, 18 + r() * 62, 10 + r() * 34, r() * 3, 0, 7); g.fill();
  }
  const fg = g.createLinearGradient(0, 400, 0, 512); // grubby foot
  fg.addColorStop(0, "rgba(104,92,70,0)"); fg.addColorStop(1, "rgba(104,92,70,0.20)");
  g.fillStyle = fg; g.fillRect(0, 400, 512, 112);
  g.strokeStyle = "rgba(88,72,50,0.34)"; g.lineWidth = 4; g.strokeRect(3, 3, 506, 506);
  grain(g, r, 512, 512, 1100, 0.04);
});
/** Deckhouse painted boarding: weathered off-white planks, panel seams, grime streaks (never a blank wall). */
export const deckhouseTex = () => ctex("mcDeckhouse", 512, 256, (g, r) => {
  g.fillStyle = "#ddd2ba"; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 6; i++) {
    const y = i * 43;
    g.fillStyle = jit(r, i % 2 ? "#d8ccb0" : "#e2d8c2", 0.05, 3, 0.07); g.fillRect(0, y, 512, 43);
    g.fillStyle = "rgba(92,78,58,0.42)"; g.fillRect(0, y, 512, 2.5);
    g.fillStyle = "rgba(255,252,240,0.20)"; g.fillRect(0, y + 2.5, 512, 3);
    g.fillRect((i * 197) % 512, y, 2.5, 43);
  }
  for (let x = 64; x < 512; x += 128) { // panel stiles
    g.fillStyle = "rgba(92,78,58,0.30)"; g.fillRect(x, 0, 3, 256);
    g.fillStyle = "rgba(255,252,240,0.16)"; g.fillRect(x + 3, 0, 3, 256);
  }
  for (let i = 0; i < 22; i++) { // rain grime running down from the roof edge
    const x = r() * 512, gr = g.createLinearGradient(0, 0, 0, 150);
    gr.addColorStop(0, `rgba(96,86,70,${0.10 + r() * 0.16})`); gr.addColorStop(1, "rgba(96,86,70,0)");
    g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 9, 70 + r() * 110);
  }
  const bg = g.createLinearGradient(0, 196, 0, 256);
  bg.addColorStop(0, "rgba(80,68,52,0)"); bg.addColorStop(1, "rgba(80,68,52,0.30)");
  g.fillStyle = bg; g.fillRect(0, 196, 512, 60);
  grain(g, r, 512, 256, 900, 0.05);
});
export const barrelTex = () => ctex("mcBarrel", 256, 256, (g, r) => {
  g.fillStyle = "#9a7248"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = jit(r, "#9a7248", 0.12, 4, 0.12); g.fillRect(i * 19, 0, 19, 256);
    g.fillStyle = "rgba(52,36,20,0.75)"; g.fillRect(i * 19, 0, 2, 256);
    for (let k = 0; k < 5; k++) {
      g.strokeStyle = `rgba(70,48,26,${0.15 + r() * 0.2})`; g.lineWidth = 1.5;
      const x = i * 19 + 3 + r() * 13; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 4, 256); g.stroke();
    }
  }
  for (const v of [0.1, 0.5, 0.9]) {
    const y = (1 - v) * 256;
    g.fillStyle = "#33302e"; g.fillRect(0, y - 9, 256, 18);
    g.fillStyle = "rgba(220,224,228,0.35)"; g.fillRect(0, y - 9, 256, 3);
    g.fillStyle = "rgba(140,80,44,0.5)";
    for (let i = 0; i < 12; i++) g.fillRect(r() * 256, y - 8 + r() * 14, 3 + r() * 7, 2.5);
  }
  grain(g, r, 256, 256, 700, 0.08);
});
export const ensignTex = () => ctex("mcEnsign", 512, 272, (g, r) => {
  const sh = 272 / 13;
  for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? "#e9e0ca" : "#8f3438"; g.fillRect(0, i * sh, 512, sh + 1); }
  g.fillStyle = "#2a3350"; g.fillRect(0, 0, 218, sh * 7);
  g.fillStyle = "#f2ecdc";
  for (let row = 0; row < 6; row++) for (let col = 0; col < 7; col++) {
    const x = 18 + col * 28 + (row % 2) * 13, y = 16 + row * 24;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, rad = k % 2 ? 3.4 : 8;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  }
  for (let i = 0; i < 7; i++) { // fold shading so it reads as cloth, not a stiff board
    const x = 40 + i * 72, gr = g.createLinearGradient(x, 0, x + 44, 0);
    gr.addColorStop(0, "rgba(30,24,30,0.20)"); gr.addColorStop(0.5, "rgba(255,252,240,0.10)"); gr.addColorStop(1, "rgba(30,24,30,0)");
    g.fillStyle = gr; g.fillRect(x, 0, 44, 272);
  }
  grain(g, r, 512, 272, 900, 0.06);
});
export const pennantTex = () => ctex("mcPennant", 512, 64, (g) => {
  g.fillStyle = "#ece5d4"; g.fillRect(0, 0, 512, 32);
  g.fillStyle = "#a83a3c"; g.fillRect(0, 32, 512, 32);
  g.fillStyle = "#2c3a63"; g.fillRect(0, 0, 96, 64);
  g.fillStyle = "#f2ecdc";
  for (const [x, y] of [[24, 20], [48, 20], [72, 20], [24, 44], [48, 44], [72, 44]] as const) {
    g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }
});

// ---------------- 1872 New York waterfront ----------------
export const warehouseTex = (key: string, wall: string, floors: number, bays: number) =>
  ctex(key, 1024, 1024, (g, r) => {
    g.fillStyle = wall; g.fillRect(0, 0, 1024, 1024);
    const bh = 26, bw = 86;
    for (let row = 0; row < 1024 / bh; row++) {
      const off = row % 2 ? -bw / 2 : 0;
      for (let x = off; x < 1024; x += bw) {
        g.fillStyle = jit(r, wall, 0.09, 2, 0.05); g.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    const fh = 1024 / floors, bayW = 1024 / bays;
    g.fillStyle = "#c9bda2"; g.fillRect(30, 26, 964, 64);
    g.strokeStyle = "rgba(70,56,44,0.75)"; g.lineWidth = 5; g.strokeRect(30, 26, 964, 64);
    g.fillStyle = "rgba(74,58,44,0.8)";
    let sx = 90;
    while (sx < 880) { const w = 26 + r() * 40; g.fillRect(sx, 44 + r() * 8, w, 30 - r() * 10); sx += w + 22 + r() * 26; }
    for (let fl = 0; fl < floors; fl++) {
      const yTop = 110 + fl * ((1024 - 110) / floors), yBot = yTop + (1024 - 110) / floors;
      g.fillStyle = "rgba(240,232,214,0.5)"; g.fillRect(0, yTop - 6, 1024, 7);
      for (let b = 0; b < bays; b++) {
        const cx = (b + 0.5) * bayW, hoist = b === Math.floor(bays / 2);
        const w = hoist ? bayW * 0.52 : bayW * 0.44, h = (yBot - yTop) * (hoist ? 0.82 : 0.68);
        const x = cx - w / 2, y = yBot - h - fh * 0.08;
        g.fillStyle = "#d3c7ab";
        g.beginPath(); g.moveTo(x - 9, yBot); g.lineTo(x - 9, y + 26); g.arc(cx, y + 26, w / 2 + 9, Math.PI, 0); g.lineTo(x + w + 9, yBot); g.closePath(); g.fill();
        if (hoist) {
          g.fillStyle = "#5e4630"; g.fillRect(x, y + 8, w, h);
          for (let i = 1; i < 5; i++) { g.fillStyle = "rgba(30,20,12,0.7)"; g.fillRect(x + (w / 5) * i, y + 8, 3, h); }
          g.fillStyle = "#2c2a28";
          g.fillRect(x, y + h * 0.24, w, 9); g.fillRect(x, y + h * 0.72, w, 9);
          g.fillStyle = "rgba(30,20,12,0.8)"; g.fillRect(cx - 2, y + 8, 4, h);
        } else {
          const lit = r() < 0.05;
          g.fillStyle = lit ? "#a87a48" : "#33424c"; g.fillRect(x, y + 8, w, h);
          g.fillStyle = lit ? "rgba(255,214,150,0.75)" : "rgba(190,212,224,0.4)";
          g.beginPath(); g.moveTo(x + 6, y + h); g.lineTo(x + w * 0.44, y + 12); g.lineTo(x + w * 0.66, y + 12); g.lineTo(x + w * 0.3, y + h); g.closePath(); g.fill();
          g.strokeStyle = "#d3c7ab"; g.lineWidth = 5;
          g.beginPath(); g.moveTo(cx, y + 8); g.lineTo(cx, y + h + 8); g.moveTo(x, y + h * 0.52); g.lineTo(x + w, y + h * 0.52); g.stroke();
          g.strokeStyle = INKL; g.lineWidth = 3; g.strokeRect(x, y + 8, w, h);
        }
        g.fillStyle = "#d3c7ab"; g.fillRect(x - 12, yBot - fh * 0.08, w + 24, 9);
      }
    }
    const gr = g.createLinearGradient(0, 1024, 0, 860);
    gr.addColorStop(0, "rgba(34,30,26,0.55)"); gr.addColorStop(1, "rgba(34,30,26,0)");
    g.fillStyle = gr; g.fillRect(0, 860, 1024, 164);
    grain(g, r, 1024, 1024, 2600, 0.07);
  });
export const facadeHD = (key: string, wm: number, hm: number, o: { wall: string; shutter: string; door?: boolean; timber?: boolean; brick?: boolean }) =>
  warehouseTex(key, o.wall, Math.max(2, Math.round(hm / 3)), Math.max(3, Math.round(wm / 2.4)));
export const facade = facadeHD;
export const chainTex = () => ctex("mcChain", 128, 512, (g) => {
  g.clearRect(0, 0, 128, 512);
  g.strokeStyle = "#2c2a28"; g.lineWidth = 9;
  for (let y = 24; y < 512; y += 44) { g.beginPath(); g.ellipse(64, y, 20, 30, 0, 0, 7); g.stroke(); }
});
export const chainHD = chainTex;

// ---------------- interiors + paper ----------------
export const cabinWallTex = () => ctex("mcCabinWall", 1024, 512, (g, r) => {
  g.fillStyle = "#8a7355"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(70,56,40,${0.1 + r() * 0.16})`; g.lineWidth = 1 + r() * 2.5;
    const y = r() * 512; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(340, y + (r() - 0.5) * 9, 680, y + (r() - 0.5) * 9, 1024, y); g.stroke();
  }
  for (let p = 0; p < 4; p++) {
    const x = 36 + p * 256, y = 56, w = 196, h = 330;
    g.fillStyle = "rgba(255,226,180,0.13)"; g.fillRect(x, y, w, 7); g.fillRect(x, y, 7, h);
    g.fillStyle = "rgba(30,20,12,0.5)"; g.fillRect(x, y + h - 7, w, 7); g.fillRect(x + w - 7, y, 7, h);
    g.strokeStyle = "rgba(46,32,18,0.85)"; g.lineWidth = 4; g.strokeRect(x + 16, y + 16, w - 32, h - 32);
    g.fillStyle = "rgba(255,226,180,0.07)"; g.fillRect(x + 20, y + 20, w - 40, h - 40);
  }
  g.fillStyle = "#6b5840"; g.fillRect(0, 420, 1024, 92);
  g.fillStyle = "rgba(255,226,180,0.16)"; g.fillRect(0, 420, 1024, 6);
  grain(g, r, 1024, 512, 1600, 0.06);
});
export const inquiryWallTex = () => ctex("mcInquiryWall", 1024, 512, (g, r) => {
  g.fillStyle = "#989c88"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${r() > 0.5 ? "255,250,230" : "40,44,36"},${0.03 + r() * 0.05})`;
    g.beginPath(); g.ellipse(r() * 1024, r() * 360, 60 + r() * 150, 30 + r() * 70, 0, 0, 7); g.fill();
  }
  g.fillStyle = "#66543e"; g.fillRect(0, 368, 1024, 144);
  for (let p = 0; p < 5; p++) {
    const x = 30 + p * 205;
    g.strokeStyle = "rgba(24,16,10,0.8)"; g.lineWidth = 4; g.strokeRect(x, 392, 160, 96);
    g.fillStyle = "rgba(255,226,180,0.09)"; g.fillRect(x, 392, 160, 5);
  }
  g.fillStyle = "#7a6548"; g.fillRect(0, 356, 1024, 14);
  g.fillStyle = "rgba(255,250,230,0.14)"; g.fillRect(0, 356, 1024, 3);
  g.fillStyle = "#83876f"; g.fillRect(0, 44, 1024, 8);
  grain(g, r, 1024, 512, 1400, 0.06);
});
export const chartTex = (key = "mcChart") => ctex(key, 1024, 768, (g, r) => {
  g.fillStyle = "#e3d3ac"; g.fillRect(0, 0, 1024, 768);
  g.strokeStyle = "rgba(130,108,74,0.65)"; g.lineWidth = 2.4;
  for (let x = 64; x < 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 768); g.stroke(); }
  for (let y = 64; y < 768; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
  for (const [cx, cy] of [[300, 380], [760, 300]] as const) {
    g.strokeStyle = "rgba(146,110,70,0.4)"; g.lineWidth = 1.6;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 900, cy + Math.sin(a) * 900); g.stroke();
    }
  }
  const land = (pts: [number, number][]) => {
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
    g.fillStyle = "#c9ad7c"; g.fill();
    g.strokeStyle = "#6e5a3c"; g.lineWidth = 4; g.stroke();
    g.save(); g.clip();
    g.strokeStyle = "rgba(110,90,60,0.35)"; g.lineWidth = 2;
    for (let i = 0; i < 46; i++) { const x = r() * 1024, y = r() * 768; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 16, y - 8); g.stroke(); }
    g.restore();
  };
  land([[-20, -20], [330, -20], [300, 130], [380, 210], [290, 330], [350, 470], [240, 620], [270, 788], [-20, 788]]);
  land([[1044, 90], [860, 60], [800, 180], [880, 300], [820, 430], [910, 560], [1044, 640]]);
  land([[520, 640], [600, 590], [660, 650], [620, 730], [540, 720]]);
  const rose = (cx: number, cy: number, rad: number) => {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, long = k % 2 === 0;
      g.fillStyle = k % 2 ? "#8a6f44" : "#4c3f2a";
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * rad * (long ? 1 : 0.62), cy + Math.sin(a) * rad * (long ? 1 : 0.62));
      g.lineTo(cx + Math.cos(a + 0.32) * rad * 0.2, cy + Math.sin(a + 0.32) * rad * 0.2);
      g.lineTo(cx + Math.cos(a - 0.32) * rad * 0.2, cy + Math.sin(a - 0.32) * rad * 0.2);
      g.closePath(); g.fill();
    }
    g.fillStyle = "#e9dfc6"; g.beginPath(); g.arc(cx, cy, rad * 0.16, 0, 7); g.fill();
    g.strokeStyle = "#4c3f2a"; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, rad * 0.16, 0, 7); g.stroke();
  };
  rose(300, 380, 92); rose(760, 300, 64);
  g.strokeStyle = "rgba(70,60,50,0.85)"; g.lineWidth = 3; g.setLineDash([12, 9]);
  g.beginPath(); g.moveTo(360, 300); g.quadraticCurveTo(540, 380, 700, 470); g.stroke(); g.setLineDash([]);
  for (const [x, y] of [[440, 338], [560, 398], [700, 470]] as const) {
    g.strokeStyle = "#8c3a34"; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x - 11, y - 11); g.lineTo(x + 11, y + 11); g.moveTo(x + 11, y - 11); g.lineTo(x - 11, y + 11); g.stroke();
  }
  g.fillStyle = "rgba(90,76,54,0.75)"; g.font = "italic 21px Georgia, serif";
  for (let i = 0; i < 26; i++) g.fillText(String(12 + Math.floor(r() * 80)), 380 + r() * 420, 90 + r() * 600);
  g.strokeStyle = "#6e5a3c"; g.lineWidth = 6; g.strokeRect(14, 14, 996, 740);
  grain(g, r, 1024, 768, 1200, 0.05);
});
export const letterTex = () => ctex("mcLetter", 512, 640, (g, r) => {
  g.fillStyle = "#f0e6ce"; g.fillRect(0, 0, 512, 640);
  g.strokeStyle = "rgba(70,58,44,0.85)"; g.lineWidth = 2.6; g.lineCap = "round";
  for (let line = 0; line < 15; line++) {
    const y = 92 + line * 36; let x = line === 0 ? 250 : 52 + (line % 5 === 4 ? 30 : 0);
    const xEnd = 452 - (line === 14 ? 170 : r() * 40);
    while (x < xEnd) {
      const w = 26 + r() * 46;
      g.beginPath(); g.moveTo(x, y);
      for (let sIdx = 0; sIdx <= 6; sIdx++) g.lineTo(x + (w / 6) * sIdx, y - Math.abs(Math.sin(sIdx * 2.1 + r())) * (5 + r() * 7));
      g.stroke();
      if (r() < 0.3) { g.beginPath(); g.moveTo(x + w * 0.4, y - 13); g.lineTo(x + w * 0.44, y + 3); g.stroke(); }
      x += w + 13;
    }
  }
  g.strokeStyle = "rgba(70,58,44,0.9)";
  g.beginPath(); g.moveTo(300, 612); g.bezierCurveTo(350, 578, 400, 626, 452, 600); g.stroke();
  grain(g, r, 512, 640, 500, 0.04);
});
export const logSlateTex = () => ctex("mcLogSlate", 512, 384, (g, r) => {
  g.fillStyle = "#39434a"; g.fillRect(0, 0, 512, 384);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(220,228,230,${0.03 + r() * 0.05})`;
    g.beginPath(); g.ellipse(r() * 512, r() * 384, 30 + r() * 80, 10 + r() * 26, r(), 0, 7); g.fill();
  }
  g.strokeStyle = "rgba(232,238,238,0.78)"; g.lineWidth = 3;
  for (const x of [128, 256, 384]) { g.beginPath(); g.moveTo(x, 26); g.lineTo(x, 358); g.stroke(); }
  g.beginPath(); g.moveTo(26, 74); g.lineTo(486, 74); g.stroke();
  g.strokeStyle = "rgba(240,244,244,0.92)"; g.lineWidth = 3.4; g.lineCap = "round";
  const chalk = (x: number, y: number, w: number) => {
    g.beginPath(); g.moveTo(x, y);
    for (let sIdx = 0; sIdx <= 5; sIdx++) g.lineTo(x + (w / 5) * sIdx, y - Math.abs(Math.sin(sIdx * 2.4 + r())) * 8);
    g.stroke();
  };
  for (let row = 0; row < 6; row++) for (let col = 0; col < 4; col++) {
    if (row === 5 && col > 1) continue;
    chalk(44 + col * 128, 116 + row * 42, row === 5 && col === 1 ? 44 : 62 + r() * 26);
  }
  chalk(44, 52, 70); chalk(172, 52, 70); chalk(300, 52, 70); chalk(428, 52, 44);
  g.strokeStyle = "rgba(240,244,244,0.5)"; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(150, 326); g.quadraticCurveTo(196, 336, 228, 352); g.stroke();
});
export const compassTex = () => ctex("mcCompass", 256, 256, (g) => {
  g.fillStyle = "#ece2c8"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, long = k % 8 === 0;
    g.fillStyle = k % 2 ? "#8a6f44" : "#3c3428";
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * (long ? 112 : 74), 128 + Math.sin(a) * (long ? 112 : 74));
    g.lineTo(128 + Math.cos(a + 0.14) * 26, 128 + Math.sin(a + 0.14) * 26);
    g.lineTo(128 + Math.cos(a - 0.14) * 26, 128 + Math.sin(a - 0.14) * 26);
    g.closePath(); g.fill();
  }
  g.fillStyle = "#a83a3c"; g.beginPath(); g.moveTo(128, 8); g.lineTo(140, 44); g.lineTo(116, 44); g.closePath(); g.fill();
  g.fillStyle = "#3c3428"; g.beginPath(); g.arc(128, 128, 13, 0, 7); g.fill();
});

/** Porthole glass: dawn sea + horizon + hull-side shadow, so it never reads as a blank white disc. */
export const portholeTex = () => ctex("mcPorthole", 256, 256, (g, r) => {
  const sky = g.createLinearGradient(0, 0, 0, 150);
  sky.addColorStop(0, "#aebfc6"); sky.addColorStop(0.75, "#d9c9a8"); sky.addColorStop(1, "#e8d3a4");
  g.fillStyle = sky; g.fillRect(0, 0, 256, 150);
  const sea = g.createLinearGradient(0, 150, 0, 256);
  sea.addColorStop(0, "#5d7683"); sea.addColorStop(1, "#2c454f");
  g.fillStyle = sea; g.fillRect(0, 150, 256, 106);
  g.strokeStyle = "rgba(240,244,240,0.75)"; g.lineWidth = 3; g.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const x = r() * 220, y = 158 + r() * 88, l = 14 + r() * 42;
    g.globalAlpha = 0.25 + r() * 0.5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = "rgba(255,238,200,0.5)"; g.beginPath(); g.arc(178, 138, 17, 0, 7); g.fill();
  const vg = g.createRadialGradient(128, 128, 78, 128, 128, 130);
  vg.addColorStop(0, "rgba(20,16,12,0)"); vg.addColorStop(1, "rgba(20,16,12,0.55)");
  g.fillStyle = vg; g.fillRect(0, 0, 256, 256);
});
/** Soft radial glow sprite (lamp pool / candle halo), warm white, alpha falls to 0 at the rim. */
export const glowTex = () => ctex("mcGlow", 256, 256, (g) => {
  const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  gr.addColorStop(0, "rgba(255,236,196,0.9)"); gr.addColorStop(0.35, "rgba(255,214,150,0.38)");
  gr.addColorStop(0.7, "rgba(255,196,120,0.12)"); gr.addColorStop(1, "rgba(255,196,120,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});

export const wardrobeTex = cabinWallTex;
export const sectionTex = chartTex;
