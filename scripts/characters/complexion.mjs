import sharp from "sharp";

const { exp, abs, sin, cos, min, max, hypot, atan2, floor } = Math;
const bell = (x) => exp(-x * x);
const sat = (x) => min(1, max(0, x));
const soft = (x) => {
  const t = sat(x);
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// Fast deterministic 2D value noise for organic brow hairs and subtle multi-scale skin texture.
function hash2(ix, iy, seed) {
  let h =
    Math.imul(ix | 0, 374761393) ^
    Math.imul(iy | 0, 668265263) ^
    Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function val2(x, y, seed) {
  const ix = floor(x);
  const iy = floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm2(x, y, seed) {
  return (
    0.65 * val2(x, y, seed) +
    0.35 * val2(x * 2.07 + 13.4, y * 2.07 - 7.1, seed + 17)
  );
}

// Individual upper-face, complexion, lip, and eye profiles for the six friends:
// 0: Saqlain, 1: Khurram, 2: Ali, 3: Anas, 4: Sami, 5: Saqib
const PROFILES = [
  // 0: Saqlain — softer, higher gently arched groomed brows; open double lids;
  // bright clean under-eye with warm smile roll; warm chestnut eyes; peachy cheeks; rosy lips.
  {
    brow: {
      clean: 0.98,
      innerU: 10.2,
      peakU: 38.0,
      outerU: 57.5,
      yInner: 124.5,
      yPeak: 122.4,
      yOuter: 126.2,
      thickIn: 4.25,
      thickMid: 4.5,
      thickOut: 1.15,
      density: 0.91,
      feather: 0.3,
      glabella: 0.0,
      rgb: [39, 29, 24],
      shadow: 0.085,
    },
    lid: {
      creaseClean: 0.82,
      creaseY: 134.8,
      creaseCurve: 0.0115,
      creaseTilt: -0.028,
      creaseWidth: 1.4,
      creaseDepth: 0.16,
      pretarsalGlow: 0.09,
      hoodShade: 0.025,
      lashDepth: 0.25,
      lowerRoll: 0.075,
      lowerCrease: 0.06,
      tearTrough: 0.04,
      troughRgb: [-0.02, -0.04, -0.03],
      crowsFeet: 0.045,
      socketShade: 0.04,
    },
    eye: {
      irisR: 9.85,
      pupilR: 3.45,
      irisMid: [66, 42, 26],
      irisInner: [94, 62, 36],
      limbal: 0.58,
      sclera: [208, 200, 194],
      lidShadow: 0.42,
      lidShadowY: -3.2,
      lowerRim: 0.14,
      shine: 0.72,
      shineR: 1.05,
      bounce: 0.22,
    },
    skin: {
      cheekRgb: [0.035, -0.01, -0.01],
      cheekGlow: 0.05,
      cheekY: 175,
      cheekU: 43,
      contour: 0.032,
      bridgeShade: 0.07,
      bridgeGlow: 0.05,
      foreheadGlow: 0.038,
      templeShade: 0.042,
      foreheadLine: 0.0,
      poreAmp: 0.018,
      cheekPore: 0.012,
      mottleAmp: 0.018,
      foldAmp: 0.08,
    },
    lip: {
      width: 24.8,
      upThick: 3.4,
      loThick: 4.5,
      smileLift: 0.0046,
      upRgb: [164, 94, 88],
      loRgb: [190, 118, 112],
      blend: 0.52,
      cushion: 0.08,
      lineDepth: 0.18,
    },
    facial: {
      beard: 0.355,
      lipWidth: 33,
      yr0: 194.2,
      yrCurv: 0.007,
      mThick: 4.2,
      mSplit: 0.6,
      mAmp: 0.61,
      edgeBase: 237,
      edgeTemple: 6,
      conn: 0.019,
    },
  },

  // 1: Khurram — straight, low-set, closer dense dark brows behind glasses;
  // heavy/hooded relaxed upper lid; subtle student under-eye shadow; deep espresso eyes;
  // matte smooth skin; fuller plumper muted rose-plum lips.
  {
    brow: {
      clean: 0.98,
      innerU: 10.6,
      peakU: 35.5,
      outerU: 56.5,
      yInner: 123.8,
      yPeak: 122.8,
      yOuter: 126.2,
      thickIn: 4.0,
      thickMid: 3.9,
      thickOut: 1.35,
      density: 0.87,
      feather: 0.24,
      glabella: 0.14,
      rgb: [29, 23, 20],
      shadow: 0.135,
    },
    lid: {
      creaseClean: 0.88,
      creaseY: 137.5,
      creaseCurve: 0.0055,
      creaseTilt: 0.012,
      creaseWidth: 1.85,
      creaseDepth: 0.16,
      pretarsalGlow: 0.01,
      hoodShade: 0.175,
      lashDepth: 0.27,
      lowerRoll: 0.02,
      lowerCrease: 0.05,
      tearTrough: 0.155,
      troughRgb: [-0.04, -0.07, -0.05],
      crowsFeet: 0.0,
      socketShade: 0.08,
    },
    eye: {
      irisR: 9.7,
      pupilR: 3.25,
      irisMid: [40, 26, 18],
      irisInner: [58, 38, 24],
      limbal: 0.64,
      sclera: [197, 191, 188],
      lidShadow: 0.56,
      lidShadowY: -1.4,
      lowerRim: 0.16,
      shine: 0.46,
      shineR: 0.92,
      bounce: 0.13,
    },
    skin: {
      cheekRgb: [0.018, -0.012, -0.01],
      cheekGlow: 0.016,
      cheekY: 179,
      cheekU: 44,
      contour: 0.048,
      bridgeShade: 0.095,
      bridgeGlow: 0.03,
      foreheadGlow: 0.025,
      templeShade: 0.055,
      foreheadLine: 0.0,
      poreAmp: 0.022,
      cheekPore: 0.018,
      mottleAmp: 0.02,
      foldAmp: 0.04,
    },
    lip: {
      width: 22.8,
      upThick: 4.8,
      loThick: 6.2,
      smileLift: 0.001,
      upRgb: [130, 74, 74],
      loRgb: [158, 94, 94],
      blend: 0.6,
      cushion: 0.105,
      lineDepth: 0.23,
    },
    facial: {
      beard: 0.51,
      lipWidth: 30,
      yr0: 193.4,
      yrCurv: 0.013,
      mThick: 4.1,
      mSplit: 0.5,
      mAmp: 0.53,
      edgeBase: 229,
      edgeTemple: 8,
      conn: 0.02,
    },
  },

  // 2: Ali — bold thick clean elevated brows with high open upper eyelid crease;
  // calm relaxed dark almond eyes; noticeable natural cheek pore/micro-texture; two-tone muted lips.
  {
    brow: {
      clean: 0.98,
      innerU: 7.6,
      peakU: 39.0,
      outerU: 58.5,
      yInner: 126.2,
      yPeak: 124.6,
      yOuter: 126.4,
      thickIn: 4.2,
      thickMid: 4.35,
      thickOut: 1.4,
      density: 0.92,
      feather: 0.22,
      glabella: 0.19,
      rgb: [24, 19, 18],
      shadow: 0.125,
    },
    lid: {
      creaseClean: 0.78,
      creaseY: 134.5,
      creaseCurve: 0.009,
      creaseTilt: -0.015,
      creaseWidth: 1.45,
      creaseDepth: 0.29,
      pretarsalGlow: 0.075,
      hoodShade: 0.055,
      lashDepth: 0.28,
      lowerRoll: 0.03,
      lowerCrease: 0.045,
      tearTrough: 0.12,
      troughRgb: [-0.04, -0.05, -0.07],
      crowsFeet: 0.02,
      socketShade: 0.06,
    },
    eye: {
      irisR: 10.05,
      pupilR: 3.35,
      irisMid: [45, 29, 20],
      irisInner: [66, 44, 27],
      limbal: 0.64,
      sclera: [202, 194, 187],
      lidShadow: 0.5,
      lidShadowY: -2.0,
      lowerRim: 0.15,
      shine: 0.56,
      shineR: 0.98,
      bounce: 0.16,
    },
    skin: {
      cheekRgb: [0.026, -0.014, -0.022],
      cheekGlow: 0.028,
      cheekY: 178,
      cheekU: 45,
      contour: 0.052,
      bridgeShade: 0.09,
      bridgeGlow: 0.048,
      foreheadGlow: 0.03,
      templeShade: 0.05,
      foreheadLine: 0.015,
      poreAmp: 0.026,
      cheekPore: 0.076,
      mottleAmp: 0.028,
      foldAmp: 0.045,
    },
    lip: {
      width: 24.2,
      upThick: 3.9,
      loThick: 4.9,
      smileLift: 0.0022,
      upRgb: [126, 70, 64],
      loRgb: [164, 100, 93],
      blend: 0.54,
      cushion: 0.07,
      lineDepth: 0.21,
    },
    facial: {
      beard: 0.72,
      lipWidth: 34,
      yr0: 193.2,
      yrCurv: 0.012,
      mThick: 6.4,
      mSplit: 0.17,
      mAmp: 0.92,
      edgeBase: 225,
      edgeTemple: 14,
      conn: 0.49,
    },
  },

  // 3: Anas — distinctive rounded high-arched feathery brows; warm smiling rounded eyes
  // with strong lower-lid puff & laugh crinkles; sparkling warm brown eyes; ruddy cheeks; subtle brow lines.
  {
    brow: {
      clean: 0.98,
      innerU: 8.3,
      peakU: 35.5,
      outerU: 57.0,
      yInner: 124.2,
      yPeak: 123.7,
      yOuter: 127.8,
      thickIn: 4.2,
      thickMid: 5.0,
      thickOut: 1.55,
      density: 0.9,
      feather: 0.48,
      glabella: 0.09,
      rgb: [33, 26, 23],
      shadow: 0.105,
    },
    lid: {
      creaseClean: 0.8,
      creaseY: 135.1,
      creaseCurve: 0.0135,
      creaseTilt: 0.022,
      creaseWidth: 1.5,
      creaseDepth: 0.27,
      pretarsalGlow: 0.065,
      hoodShade: 0.045,
      lashDepth: 0.24,
      lowerRoll: 0.105,
      lowerCrease: 0.135,
      tearTrough: 0.085,
      troughRgb: [-0.02, -0.05, -0.04],
      crowsFeet: 0.145,
      socketShade: 0.05,
    },
    eye: {
      irisR: 10.15,
      pupilR: 3.65,
      irisMid: [58, 37, 23],
      irisInner: [86, 56, 33],
      limbal: 0.56,
      sclera: [208, 199, 191],
      lidShadow: 0.36,
      lidShadowY: -3.6,
      lowerRim: 0.16,
      shine: 0.84,
      shineR: 1.15,
      bounce: 0.26,
    },
    skin: {
      cheekRgb: [0.041, -0.016, -0.018],
      cheekGlow: 0.062,
      cheekY: 173,
      cheekU: 43,
      contour: 0.04,
      bridgeShade: 0.075,
      bridgeGlow: 0.058,
      foreheadGlow: 0.035,
      templeShade: 0.052,
      foreheadLine: 0.058,
      poreAmp: 0.03,
      cheekPore: 0.028,
      mottleAmp: 0.026,
      foldAmp: 0.155,
    },
    lip: {
      width: 25.5,
      upThick: 3.8,
      loThick: 5.0,
      smileLift: 0.0058,
      upRgb: [158, 88, 84],
      loRgb: [188, 116, 110],
      blend: 0.5,
      cushion: 0.09,
      lineDepth: 0.2,
    },
    facial: {
      beard: 0.86,
      lipWidth: 37,
      yr0: 194.5,
      yrCurv: 0.009,
      mThick: 7.8,
      mSplit: 0.08,
      mAmp: 0.98,
      edgeBase: 228,
      edgeTemple: 22,
      conn: 0.81,
    },
  },

  // 4: Sami (masked) — bold thick gently upward-sweeping brows peaking cleanly out;
  // deep-set hooded inner upper lid; dark focused eyes with strong upper-lid shadow; clear smooth forehead.
  {
    brow: {
      clean: 0.98,
      innerU: 13.0,
      peakU: 41.5,
      outerU: 58.5,
      yInner: 124.3,
      yPeak: 123.8,
      yOuter: 128.4,
      thickIn: 4.5,
      thickMid: 4.65,
      thickOut: 1.5,
      density: 0.93,
      feather: 0.22,
      glabella: 0.02,
      rgb: [24, 20, 19],
      shadow: 0.14,
    },
    lid: {
      creaseClean: 0.88,
      creaseY: 137.2,
      creaseCurve: 0.0075,
      creaseTilt: -0.038,
      creaseWidth: 1.75,
      creaseDepth: 0.19,
      pretarsalGlow: 0.018,
      hoodShade: 0.22,
      lashDepth: 0.29,
      lowerRoll: 0.025,
      lowerCrease: 0.055,
      tearTrough: 0.135,
      troughRgb: [-0.04, -0.06, -0.04],
      crowsFeet: 0.015,
      socketShade: 0.085,
    },
    eye: {
      irisR: 9.8,
      pupilR: 3.25,
      irisMid: [35, 22, 16],
      irisInner: [52, 34, 22],
      limbal: 0.66,
      sclera: [200, 195, 192],
      lidShadow: 0.58,
      lidShadowY: -1.2,
      lowerRim: 0.16,
      shine: 0.52,
      shineR: 0.95,
      bounce: 0.14,
    },
    skin: {
      cheekRgb: [0.025, -0.01, -0.012],
      cheekGlow: 0.025,
      cheekY: 177,
      cheekU: 43,
      contour: 0.035,
      bridgeShade: 0.11,
      bridgeGlow: 0.048,
      foreheadGlow: 0.058,
      templeShade: 0.068,
      foreheadLine: 0.01,
      poreAmp: 0.016,
      cheekPore: 0.012,
      mottleAmp: 0.022,
      foldAmp: 0.02,
    },
    lip: {
      width: 23.5,
      upThick: 3.6,
      loThick: 4.5,
      smileLift: 0.002,
      upRgb: [148, 88, 84],
      loRgb: [172, 108, 102],
      blend: 0.42,
      cushion: 0.06,
      lineDepth: 0.19,
    },
    facial: {
      beard: 0.74,
      lipWidth: 31,
      yr0: 194.0,
      yrCurv: 0.008,
      mThick: 6.0,
      mSplit: 0.2,
      mAmp: 0.88,
      edgeBase: 228,
      edgeTemple: 18,
      conn: 0.12,
    },
  },

  // 5: Saqib — low brows with a soft outer arch;
  // very low hooded squinting-smile lids with lower-lid roll; deep dark shaded eyes; warm olive-peach smile.
  {
    brow: {
      clean: 0.98,
      innerU: 11.4,
      peakU: 37.5,
      outerU: 55.0,
      yInner: 128.3,
      yPeak: 125.9,
      yOuter: 128.5,
      thickIn: 3.35,
      thickMid: 3.1,
      thickOut: 1.2,
      density: 0.87,
      feather: 0.2,
      glabella: 0.07,
      rgb: [27, 21, 18],
      shadow: 0.14,
    },
    lid: {
      creaseClean: 0.9,
      creaseY: 138.0,
      creaseCurve: 0.0045,
      creaseTilt: 0.005,
      creaseWidth: 1.75,
      creaseDepth: 0.15,
      pretarsalGlow: 0.012,
      hoodShade: 0.23,
      lashDepth: 0.29,
      lowerRoll: 0.088,
      lowerCrease: 0.1,
      tearTrough: 0.09,
      troughRgb: [-0.03, -0.05, -0.06],
      crowsFeet: 0.095,
      socketShade: 0.082,
    },
    eye: {
      irisR: 9.5,
      pupilR: 3.15,
      irisMid: [44, 28, 19],
      irisInner: [64, 42, 26],
      limbal: 0.64,
      sclera: [201, 192, 185],
      lidShadow: 0.6,
      lidShadowY: -1.0,
      lowerRim: 0.22,
      shine: 0.56,
      shineR: 0.95,
      bounce: 0.16,
    },
    skin: {
      cheekRgb: [0.048, -0.012, -0.026],
      cheekGlow: 0.045,
      cheekY: 175,
      cheekU: 44,
      contour: 0.046,
      bridgeShade: 0.095,
      bridgeGlow: 0.042,
      foreheadGlow: 0.034,
      templeShade: 0.055,
      foreheadLine: 0.012,
      poreAmp: 0.021,
      cheekPore: 0.018,
      mottleAmp: 0.022,
      foldAmp: 0.145,
    },
    lip: {
      width: 24.8,
      upThick: 3.1,
      loThick: 4.1,
      smileLift: 0.005,
      upRgb: [148, 88, 78],
      loRgb: [176, 112, 98],
      blend: 0.48,
      cushion: 0.07,
      lineDepth: 0.18,
    },
    facial: {
      beard: 0.92,
      lipWidth: 32,
      yr0: 194.5,
      yrCurv: 0.006,
      mThick: 4.1,
      mSplit: 0.51,
      mAmp: 0.74,
      edgeBase: 221,
      edgeTemple: 20,
      conn: 0.25,
    },
  },
];

// Piecewise smooth brow centerline y(u), thickness(u), and local growth slope dy/du.
function browCurve(b, u) {
  let y;
  let dy;
  let thick;
  if (u <= b.peakU) {
    const span = max(1, b.peakU - b.innerU);
    const t = sat((u - b.innerU) / span);
    const s = t * t * (3 - 2 * t);
    const ds = (6 * t * (1 - t)) / span;
    y = mix(b.yInner, b.yPeak, s);
    dy = (b.yPeak - b.yInner) * ds;
    thick = mix(b.thickIn, b.thickMid, t);
  } else {
    const span = max(1, b.outerU - b.peakU);
    const t = sat((u - b.peakU) / span);
    const s = t * t * (2.4 - 1.4 * t);
    const ds = (4.8 * t - 4.2 * t * t) / span;
    y = mix(b.yPeak, b.yOuter, s);
    dy = (b.yOuter - b.yPeak) * ds;
    thick = mix(b.thickMid, b.thickOut, t ** 1.15);
  }
  return { y, dy, thick };
}

// Two leftovers of the source texture show on every friend: a warmer strip of
// neck outside the repainted area, and loose curls on one side of the hairline.
function tidy(data, W, H, k) {
  const at = (x, y) => 3 * (Math.round(y * k) * W + Math.round(x * k));
  const inside = [0, 0, 0],
    outside = [0, 0, 0];
  for (let y = 226; y < 300; y++)
    for (const side of [0, 1])
      for (let d = 2; d < 8; d++)
        for (let c = 0; c < 3; c++) {
          const edge = side ? 461 : 51,
            step = side ? -d : d;
          inside[c] += data[at(edge + step, y) + c];
          outside[c] += data[at(edge - step, y) + c];
        }
  const gain = inside.map((v, c) => v / outside[c]);
  for (let r = Math.round(200 * k); r < 384 * k; r++)
    for (let q = 0; q < W; q++) {
      const x = q / k,
        y = r / k;
      const t = max(
        soft((51.6 - x) / 0.8),
        soft((x - 460.6) / 0.8),
        soft((y - 344.6) / 0.8),
      );
      const j = 3 * (r * W + q);
      // Skin only: the cropped hair above the nape is dark.
      const skin = t * soft((data[j] - 70) / 60);
      for (let c = 0; c < 3; c++)
        data[j + c] = min(255, data[j + c] * mix(1, gain[c], skin));
    }
  const copy = Buffer.from(data);
  for (let r = Math.round(72 * k); r < 98 * k; r++)
    for (let q = Math.round(304 * k); q < 336 * k; q++) {
      const x = q / k,
        y = r / k;
      const t =
        soft((x - 304) / 5) *
        soft((336 - x) / 5) *
        soft((y - 72) / 5) *
        soft((98 - y) / 5);
      const j = 3 * (r * W + q),
        m = 3 * (r * W + (W - 1 - q));
      for (let c = 0; c < 3; c++)
        data[j + c] = mix(copy[j + c], copy[m + c], t);
    }
}

// Paint the rig's UV layout in atlas coordinates. All marks are generated from
// curves and procedural noise. The layout keeps the original eye sockets and mouth cavity.
export async function complexion(base, i) {
  const tex = base.getMaterial().getBaseColorTexture();
  const { data, info } = await sharp(tex.getImage())
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const raw = Buffer.from(data);
  const W = info.width;
  const H = info.height;
  const k = W / 512;
  const p = structuredClone(PROFILES[i] ?? PROFILES[0]);
  const { brow: B, lid: L, eye: E, skin: S, lip: P, facial: F } = p;
  // Soften the contrast of the sclera under campus lighting.
  E.pupilR *= 1.16;
  E.shineR *= 1.64;
  E.sclera = E.sclera.map((c) => c * 0.86);
  E.lidShadowY += 2.4;
  const seedBase = 67953 + i * 977;

  // Pre-sample clean forehead & upper-brow-bone reference skin per column so the
  // baked Rocketbox brow and harsh upper-lid crease can be neutralized smoothly.
  const topSkin = new Float32Array(W * 3);
  const botSkin = new Float32Array(W * 3);
  const sampleAt = (c, y512, out, off) => {
    const r0 = min(H - 1, max(0, Math.round(y512 * k)));
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let cnt = 0;
    for (let dc = -3; dc <= 3; dc += 3) {
      const cc = min(W - 1, max(0, c + dc));
      const idx = (r0 * W + cc) * 3;
      sr += raw[idx];
      sg += raw[idx + 1];
      sb += raw[idx + 2];
      cnt++;
    }
    out[off] = sr / cnt;
    out[off + 1] = sg / cnt;
    out[off + 2] = sb / cnt;
  };

  for (let c = 0; c < W; c++) {
    const u = abs(c / k - 256);
    if (u > 72) continue;
    const off = c * 3;
    const tmpA = [0, 0, 0];
    const tmpB = [0, 0, 0];
    sampleAt(c, 114.5, tmpA, 0);
    sampleAt(c, 117.5, tmpB, 0);
    topSkin[off] = 0.5 * (tmpA[0] + tmpB[0]);
    topSkin[off + 1] = 0.5 * (tmpA[1] + tmpB[1]);
    topSkin[off + 2] = 0.5 * (tmpA[2] + tmpB[2]);

    // Below the base brow: clean brow-bone skin at y=132.5 for inner/mid eye,
    // transitioning early (u=36..44) to forehead-derived temple skin so we never
    // sample the baked Rocketbox outer brow tail into the clean reference.
    sampleAt(c, 132.5, tmpA, 0);
    const outerMix = soft((u - 36) / 8);
    botSkin[off] = mix(tmpA[0], topSkin[off] * 0.95, outerMix);
    botSkin[off + 1] = mix(tmpA[1], topSkin[off + 1] * 0.92, outerMix);
    botSkin[off + 2] = mix(tmpA[2], topSkin[off + 2] * 0.89, outerMix);
  }

  // Smooth the per-column skin references horizontally to prevent vertical streaks.
  const smoothCols = (arr) => {
    const copy = Float32Array.from(arr);
    const rad = Math.max(2, Math.round(3 * k));
    for (let c = rad; c < W - rad; c++) {
      const u = abs(c / k - 256);
      if (u > 69) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      for (let d = -rad; d <= rad; d++) {
        const o = (c + d) * 3;
        r += copy[o];
        g += copy[o + 1];
        b += copy[o + 2];
        n++;
      }
      const o = c * 3;
      arr[o] = r / n;
      arr[o + 1] = g / n;
      arr[o + 2] = b / n;
    }
  };
  smoothCols(topSkin);
  smoothCols(botSkin);

  let seed = 67953 + i;
  const rng = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;

  for (let r = 0; r < H; r++) {
    const y = r / k;
    const inEyeY = y > 431;
    const inFaceY = y >= 43 && y <= 345;
    if (!inEyeY && !inFaceY) continue;

    for (let c = 0; c < W; c++) {
      const x = c / k - 256;
      const u = abs(x);
      const ix = (r * W + c) * 3;

      // ---- 1. PROCEDURAL EYEBALL (eliminates shared staring eyes & glare) ----
      if (inEyeY) {
        if (x >= -76 || x <= -156) continue;
        const dx = x + 121.2;
        const dy = y - 478.15;
        const dist = hypot(dx, dy);
        if (dist >= 27) continue;

        const r0 = raw[ix];
        const g0 = raw[ix + 1];
        const b0 = raw[ix + 2];

        // Natural warm sclera with gentle peripheral vascular warmth and soft socket blend.
        const periph = soft((dist - E.irisR - 2.0) / 12.5);
        let er = E.sclera[0] * (1 - 0.14 * periph) + 12 * periph;
        let eg = E.sclera[1] * (1 - 0.24 * periph);
        let eb = E.sclera[2] * (1 - 0.3 * periph);

        // Subtle organic scleral micro-variation so the white of the eye isn't sterile.
        const sclNoise =
          (fbm2(dx * 0.28 + 19, dy * 0.28 - 11, seedBase + 31) - 0.5) * 10;
        er += sclNoise;
        eg += sclNoise * 0.85;
        eb += sclNoise * 0.8;

        // Iris + limbal ring + radial fibers + pupil
        const irisMask = 1 - soft((dist - (E.irisR - 0.65)) / 1.3);
        if (irisMask > 0.001) {
          const ang = atan2(dy, dx);
          const normR = sat(dist / E.irisR);
          // Radial iris striations (multi-frequency angular fibers)
          const f1 = sin(ang * 23 + i * 1.7) * 0.5 + 0.5;
          const f2 = val2(ang * 5.2 + 20, normR * 4.5, seedBase + 71);
          const fibers = 0.72 + 0.32 * f2 + 0.12 * f1;

          // Collarette warmth near pupil + internal caustic scatter on lower-right iris
          const collarette = bell((normR - 0.44) / 0.24);
          const caustic =
            soft((dy * 0.7 + dx * 0.45) / E.irisR + 0.15) * (1 - normR * 0.35);
          const limbalRing = soft((normR - 0.76) / 0.24);

          let ir =
            mix(E.irisMid[0], E.irisInner[0], collarette * 0.75) * fibers;
          let ig =
            mix(E.irisMid[1], E.irisInner[1], collarette * 0.72) * fibers;
          let ib =
            mix(E.irisMid[2], E.irisInner[2], collarette * 0.65) * fibers;

          // Subtle warm internal light bounce in lower iris
          ir += caustic * 24;
          ig += caustic * 15;
          ib += caustic * 7;

          // Dark outer limbal border softens transition into sclera
          const limbalMul = 1 - E.limbal * limbalRing;
          ir *= limbalMul;
          ig *= limbalMul;
          ib *= limbalMul;

          // Deep pupil with crisp anti-aliased margin
          const pupilMask = 1 - soft((dist - (E.pupilR - 0.4)) / 0.85);
          ir = mix(ir, 9, pupilMask);
          ig = mix(ig, 7, pupilMask);
          ib = mix(ib, 8, pupilMask);

          er = mix(er, ir, irisMask);
          eg = mix(eg, ig, irisMask);
          eb = mix(eb, ib, irisMask);
        }

        // Upper-eyelid cast shadow across top of sclera & iris (warm subsurface tint, key anti-stare cue!)
        const lidCurveY = E.lidShadowY + 0.014 * dx * dx;
        const upperShade = soft((lidCurveY - dy) / 8.2) * E.lidShadow;
        // Subtle wet lower-lid rim shading at bottom of eyeball
        const lowerShade = soft((dy - 8.8) / 6.2) * E.lowerRim;
        const eyeAO = 1 - sat(upperShade + lowerShade);
        er *= eyeAO * (1 + 0.03 * upperShade);
        eg *= eyeAO * (1 - 0.05 * upperShade);
        eb *= eyeAO * (1 - 0.1 * upperShade);

        // Restrained naturalistic catchlight (small upper-left specular + faint lower-right bounce)
        const sp1 =
          bell((dx + 2.9) / E.shineR) * bell((dy + 1.9) / (E.shineR * 0.92));
        const sp2 =
          bell((dx - 2.5) / 1.55) * bell((dy - 2.9) / 1.45) * E.bounce;
        const spec = (sp1 * E.shine * 282 + sp2 * 50) * (1 - upperShade * 0.42);
        er += spec;
        eg += spec * 0.97;
        eb += spec * 0.94;

        // Blend smoothly back into Rocketbox orbital dark surround outside dist=19..26
        const socketBlend = soft((dist - 19.0) / 6.8);
        data[ix] = min(255, max(0, Math.round(mix(er, r0, socketBlend))));
        data[ix + 1] = min(255, max(0, Math.round(mix(eg, g0, socketBlend))));
        data[ix + 2] = min(255, max(0, Math.round(mix(eb, b0, socketBlend))));
        continue;
      }

      // ---- 2. FACE & COMPLEXION UV PAINTING ----
      // The atlas wraps behind both ears at the edges. Blend the short
      // temple hairs into close stubble as the fade drops around the nape.
      if (i === 4 && u > 72 && y > 85 && y < 225) {
        const around = soft((u - 116) / 108);
        const cut = 98 + 38 * around + 6 * bell((u - 96) / 17);
        const grain = val2(u * 1.8, y * 1.35, seedBase + 19);
        const nape = soft((u - 159) / 26) * soft((225 - y) / 13);
        const coverage =
          soft((u - 72) / 38) *
          soft((y - cut + grain * 5) / 62) *
          max(nape, soft((170 - raw[ix]) / 72) * soft((219 - y) / 15));
        const light =
          0.68 + 0.2 * grain + 0.12 * around + 0.16 * soft((y - 188) / 32);
        data[ix] = mix(raw[ix], 162 * light, coverage);
        data[ix + 1] = mix(raw[ix + 1], 117 * light, coverage);
        data[ix + 2] = mix(raw[ix + 2], 96 * light, coverage);
      }
      if (u > 205) continue;
      const side = soft((88 - u) / 27);
      const scatter = rng() - 0.5;

      let rBase = data[ix];
      let gBase = data[ix + 1];
      let bBase = data[ix + 2];

      // ---- 2A. Neutralize baked Rocketbox eyebrow & harsh base upper-lid crease ----
      if (y >= 115 && y <= 142 && u <= 69) {
        const co = c * 3;
        const tVert = sat((y - 117) / 17);
        const refR = mix(topSkin[co], botSkin[co], tVert);
        const refG = mix(topSkin[co + 1], botSkin[co + 1], tVert);
        const refB = mix(topSkin[co + 2], botSkin[co + 2], tVert);

        // Baked Arjun brow path: peaks ~125.5 at u=28 and hooks down to ~137 at u=61.
        // Extend the lower neutralization cutoff over the outer temple (u > 44) so
        // Arjun's drooping outer brow tail is completely erased without touching the lid.
        const baseBrowY =
          125.6 + 0.008 * (u - 28) * (u - 28) + (u > 42 ? 0.08 * (u - 42) : 0);
        const lowCut = 135.2 + 5.8 * soft((u - 44) / 7.5);
        const browEnv =
          bell((y - baseBrowY) / (u > 43 ? 6.6 : 6.1)) *
          soft((u - 7.5) / 4.8) *
          soft((68.5 - u) / 5.5) *
          soft((lowCut - y) / 2.2);

        if (browEnv > 0.004) {
          const refLum = 0.299 * refR + 0.587 * refG + 0.114 * refB;
          const rawLum = 0.299 * rBase + 0.587 * gBase + 0.114 * bBase;
          const darkDeficit = sat((refLum - rawLum) / 34);
          const wClean =
            B.clean * browEnv * (0.48 + 0.52 * soft(darkDeficit * 1.45));
          // Reintroduce subtle fine organic grain so neutralized forehead looks natural
          const fineGrain =
            (fbm2(x * 0.45, y * 0.45, seedBase + 101) - 0.5) * 7.5;
          rBase = mix(rBase, refR + fineGrain, wClean);
          gBase = mix(gBase, refG + fineGrain * 0.85, wClean);
          bBase = mix(bBase, refB + fineGrain * 0.75, wClean);
        }

        // Soften baked Rocketbox upper-eyelid crease (y ~ 134..139, u ~ 15..54)
        // while staying safely above the eye socket opening (y >= 140).
        if (y >= 132.5 && y <= 139.6 && u >= 14 && u <= 55) {
          const baseCreaseY = 135.8 + 0.007 * (u - 33) * (u - 33);
          const crEnv =
            bell((y - baseCreaseY) / 2.2) *
            soft((u - 14.5) / 5.5) *
            soft((54.5 - u) / 6.0) *
            soft((139.5 - y) / 1.3);
          if (crEnv > 0.005) {
            const lidRefR = botSkin[co] * 0.94;
            const lidRefG = botSkin[co + 1] * 0.9;
            const lidRefB = botSkin[co + 2] * 0.87;
            const rawLum = 0.299 * rBase + 0.587 * gBase + 0.114 * bBase;
            const refLum = 0.299 * lidRefR + 0.587 * lidRefG + 0.114 * lidRefB;
            const crDark = sat((refLum - rawLum) / 35);
            const wCr = L.creaseClean * crEnv * (0.4 + 0.6 * crDark);
            rBase = mix(rBase, lidRefR, wCr);
            gBase = mix(gBase, lidRefG, wCr);
            bBase = mix(bBase, lidRefB, wCr);
          }
        }
      }

      // ---- 2B. Upper-face anatomy: eyelid folds, lash lines, under-eye, brow bone ----
      let tint = 0;
      let dR = 0;
      let dG = 0;
      let dB = 0;

      if (y >= 126 && y <= 168 && u <= 64) {
        const uEye = u - 33.5;
        const eyeHoriz = soft((u - 16.5) / 6.5) * soft((53.5 - u) / 6.5);

        // Individual upper eyelid crease (supratarsal fold)
        const creaseY =
          L.creaseY + L.creaseCurve * uEye * uEye + L.creaseTilt * uEye;
        const upperCrease =
          bell((y - creaseY) / L.creaseWidth) *
          eyeHoriz *
          soft((139.6 - y) / 1.1);
        tint -= upperCrease * L.creaseDepth;

        // Subtle warm pretarsal lid highlight just below the crease (for open lids)
        const pretarsal =
          bell((y - (creaseY + 2.0)) / 1.55) *
          eyeHoriz *
          soft((139.7 - y) / 1.0);
        tint += pretarsal * L.pretarsalGlow;

        // Hooded / deep-set brow-bone overhang shadow above the crease
        const hood =
          bell((y - (creaseY - 3.6)) / 3.4) *
          soft((u - 14) / 7) *
          soft((54 - u) / 8);
        tint -= hood * L.hoodShade;

        // Soft orbital socket depth & subtle upper lash-line definition
        const socket = bell((u - 33.5) / 19) * bell((y - 148) / 12);
        tint -= socket * L.socketShade;

        const upperLashY = 140.2 + 0.0085 * uEye * uEye;
        const upperLash =
          bell((y - upperLashY) / 1.05) *
          soft((u - 18.5) / 4.5) *
          soft((51.5 - u) / 4.5);
        tint -= upperLash * L.lashDepth;

        // Lower eyelid smile roll (aegyo-sal) & soft lower crease
        const loRollY = 153.4 - 0.0045 * uEye * uEye;
        const loRoll = bell((y - loRollY) / 2.2) * eyeHoriz;
        tint += loRoll * L.lowerRoll;

        const loCreaseY = 156.8 - 0.005 * uEye * uEye;
        const loCrease = bell((y - loCreaseY) / 1.85) * eyeHoriz;
        tint -= loCrease * L.lowerCrease;

        // Tear trough / under-eye hollow (stronger medially)
        const troughY = 159.2 + 0.08 * max(0, u - 26);
        const trough =
          bell((y - troughY) / 3.8) * soft((u - 14) / 6) * soft((48 - u) / 10);
        tint -= trough * L.tearTrough;
        dR += trough * L.troughRgb[0] * L.tearTrough * 4.5;
        dG += trough * L.troughRgb[1] * L.tearTrough * 4.5;
        dB += trough * L.troughRgb[2] * L.tearTrough * 4.5;

        // Outer-corner smiling crow's-feet crinkles (Anas, Saqib)
        if (L.crowsFeet > 0.005 && u > 46 && y > 141 && y < 157) {
          const cu = u - 51;
          const cy = y - 148.5;
          const cfEnv = bell(cu / 6.5) * bell(cy / 4.8) * soft((u - 46.5) / 3);
          const cfLines =
            0.5 +
            0.5 * sin((cy - cu * 0.25) * 2.1) * sin((cy + cu * 0.2) * 1.4);
          tint -= cfEnv * cfLines * L.crowsFeet;
        }
      }

      // ---- 2C. Forehead, temple, nose bridge, cheeks & nasolabial folds ----
      if (y < 145) {
        // Subtle central forehead glow & soft temple wrap
        const fhGlow = bell(x / 32) * bell((y - 108) / 15);
        tint += fhGlow * S.foreheadGlow;
        const tmpShade = soft((u - 52) / 18) * bell((y - 118) / 22);
        tint -= tmpShade * S.templeShade;

        // Faint soft horizontal forehead expression lines (Anas, subtle on Ali/Saqib)
        if (S.foreheadLine > 0.005 && y > 96 && y < 120 && u < 44) {
          const flEnv = bell(x / 27) * bell((y - 108) / 7.5);
          const flWave =
            bell((y - 105.5 - 0.0018 * x * x) / 1.15) +
            0.85 * bell((y - 112.5 - 0.0015 * x * x) / 1.15);
          tint -= flEnv * flWave * S.foreheadLine;
        }
      }

      // Nose bridge side shading & slim central highlight
      if (y >= 130 && y <= 185 && u <= 24) {
        const bridgeSide = bell((u - 12.5) / 4.8) * bell((y - 161) / 18);
        const bridgeCenter = bell(x / 4.2) * bell((y - 160) / 18);
        tint -= bridgeSide * S.bridgeShade;
        tint += bridgeCenter * S.bridgeGlow;
      }

      // Cheek tones, apple highlight, and soft sub-malar contour
      const cheek = bell((u - S.cheekU) / 19) * bell((y - S.cheekY) / 15);
      const cheekApple =
        bell((u - (S.cheekU - 4)) / 13) * bell((y - (S.cheekY - 5)) / 10);
      const subMalar =
        bell((u - 58) / 15) * bell((y - 196) / 16) * soft((84 - u) / 18);
      tint += cheekApple * S.cheekGlow - subMalar * S.contour;
      dR += cheek * S.cheekRgb[0];
      dG += cheek * S.cheekRgb[1];
      dB += cheek * S.cheekRgb[2];

      // Nasolabial fold
      const fold =
        bell((u - 21 - (y - 185) * 0.57) / 3.6) * bell((y - 198) / 15);
      tint -= fold * S.foldAmp;

      // ---- 2D. Subtle multi-scale organic skin texture (pores & micro-mottling) ----
      let skinTex = 0;
      if (side > 0.01 && y < 275) {
        const mottle = fbm2(x * 0.065, y * 0.065, seedBase + 211) - 0.5;
        const finePore = val2(x * 0.55, y * 0.55, seedBase + 307) - 0.5;
        const poreZone =
          0.45 +
          0.55 * bell((u - 36) / 28) * bell((y - 176) / 28) +
          0.35 * bell(x / 16) * bell((y - 174) / 14);
        skinTex += mottle * S.mottleAmp + finePore * S.poreAmp * poreZone;

        // Extra natural cheek pore micro-relief (notably Ali's real cheek texture)
        if (S.cheekPore > 0.02 && u > 24 && u < 74 && y > 160 && y < 210) {
          const cpEnv = bell((u - 48) / 17) * bell((y - 184) / 16);
          const p1 = val2(x * 0.72, y * 0.72, seedBase + 409);
          const p2 = val2(x * 1.45 + 9.2, y * 1.45 - 4.1, seedBase + 521);
          const dimple = sat((0.36 - p1) / 0.36) * 0.75 + (p2 - 0.5) * 0.45;
          skinTex -= cpEnv * dimple * S.cheekPore;
        }
        // Subtle warm/cool mottling tint so skin feels alive
        dR += mottle * S.mottleAmp * 0.55;
        dB -= mottle * S.mottleAmp * 0.35;
      }

      // ---- 2E. Individualized procedural eyebrows with directional hair strokes ----
      let browHair = 0;
      let browShadow = 0;
      if (y >= 112 && y <= 138 && u <= 65) {
        // Tiny organic left/right asymmetry (natural, never robotic)
        const asym = x < 0 ? 0.22 : -0.18;
        const bc = browCurve(B, u);
        const yB = bc.y + asym * soft((u - 22) / 18);
        const dy = y - yB;
        const halfH = bc.thick;

        // Soft inner-head fade and smooth tapered outer tail
        const inFade = soft((u - (B.innerU - 1.5)) / 6.2);
        const outFade = soft((B.outerU + 2.5 - u) / 8.5);
        const horiz = inFade * outFade;

        if (horiz > 0.002) {
          // Hair growth direction fans upward at inner head, sweeps outward along brow curve
          const hairSlope = mix(-0.78, bc.dy * 0.88, soft((u - B.innerU) / 13));
          const invLen = 1 / hypot(1, hairSlope);
          const tx = invLen;
          const ty = hairSlope * invLen;
          // Project local coordinates along & perpendicular to hair growth
          const sAlong = x * tx + y * ty;
          const sPerp = -x * ty + y * tx;

          const strandA =
            1 - abs(val2(sPerp * 2.15, sAlong * 0.3, seedBase + 613) * 2 - 1);
          const strandB =
            1 -
            abs(
              val2(sPerp * 3.85 + 5.7, sAlong * 0.55 - 3.1, seedBase + 719) *
                2 -
                1,
            );
          const strands = 0.56 * strandA + 0.44 * strandB;

          // Edge feathering breaks up the silhouette so brows never look painted-on
          const edgeJagged = (strands - 0.5) * (1.25 + 2.3 * B.feather);
          const core = bell((dy + edgeJagged * 0.55) / halfH);
          const innerSparse = 0.56 + 0.44 * soft((u - B.innerU) / 9.5);
          const fiberMod = mix(
            0.72 + 0.44 * strands,
            0.34 + 0.98 * strands,
            B.feather + 0.3 * (1 - core),
          );

          browHair = sat(core * horiz * B.density * innerSparse * fiberMod);
          // Soft sub-brow skin shadow seats the hairs naturally into the brow ridge
          browShadow = bell((dy - 0.85) / (halfH * 1.45)) * horiz * B.shadow;
        }

        // Optional very subtle glabella bridge hairs/shadow for closer-set brows
        if (B.glabella > 0.01 && u < B.innerU + 3) {
          const glab =
            bell((y - B.yInner - 0.6) / 3.2) *
            soft((B.innerU + 2 - u) / 5) *
            B.glabella;
          const gStrands = val2(x * 1.9, y * 0.45, seedBase + 823);
          browHair = max(browHair, glab * (0.45 + 0.65 * gStrands));
        }
      }
      tint -= browShadow;

      // ---- 2F. Individualized lips (shape, two-tone colour, moisture cushion) ----
      let lipMix = 0;
      let lipTargetR = 0;
      let lipTargetG = 0;
      let lipTargetB = 0;
      if (y >= 195 && y <= 217 && u <= P.width + 6) {
        const lineY = 205.5 - P.smileLift * x * x;
        const bow = 1.05 * bell(x / 5.2) - 0.35 * bell((u - 6.5) / 3.8);
        const horizLip = soft((P.width - u) / 6.5);

        const upCenter = lineY - P.upThick * 0.52 + bow * 0.45;
        const loCenter = lineY + P.loThick * 0.58;
        const upMask =
          bell((y - upCenter) / (P.upThick * 0.62)) *
          soft((lineY + 0.6 - y) / 1.4) *
          horizLip;
        const loMask =
          bell((y - loCenter) / (P.loThick * 0.68)) *
          soft((y - (lineY - 0.5)) / 1.5) *
          horizLip;

        const lipLine =
          bell((y - lineY) / 1.25) * soft((P.width - 1 - u) / 6.0);
        tint -= lipLine * P.lineDepth;

        const totalLip = sat(upMask + loMask);
        if (totalLip > 0.005) {
          const loFrac = loMask / (upMask + loMask + 1e-4);
          lipTargetR = mix(P.upRgb[0], P.loRgb[0], loFrac);
          lipTargetG = mix(P.upRgb[1], P.loRgb[1], loFrac);
          lipTargetB = mix(P.upRgb[2], P.loRgb[2], loFrac);

          // Soft lower-lip center moisture highlight & subtle vertical lip texture
          const cushion =
            bell(x / 10.5) * bell((y - (lineY + P.loThick * 0.55)) / 2.2);
          const lipVertTex =
            (val2(x * 1.1, y * 0.25, seedBase + 911) - 0.5) * 7;
          const lift = 1 + cushion * P.cushion;
          lipTargetR = lipTargetR * lift + lipVertTex;
          lipTargetG = lipTargetG * lift + lipVertTex * 0.7;
          lipTargetB = lipTargetB * lift + lipVertTex * 0.7;
          lipTargetR = mix(lipTargetR, 166, 0.45);
          lipTargetG = mix(lipTargetG, 112, 0.45);
          lipTargetB = mix(lipTargetB, 98, 0.45);
          lipMix = totalLip * P.blend * 0.8;
        }
      }

      // ---- 2G. Lower-face facial hair (preserved for compatibility with sculpt/beard) ----
      let facialHair = 0;
      if (y >= 154 && u <= 135) {
        const yr = F.yr0 + F.yrCurv * u * u + 0.8 * sin(u * 0.3);
        const mustache =
          bell((y - yr) / F.mThick) *
          soft((F.lipWidth - u) / 8) *
          (1 - F.mSplit * (1 - soft(u / 6)));
        const soul = bell((y - 221) / 5.6) * bell(x / 13);

        // The cheek UVs turn sharply behind the jaw. Carry the beard up to
        // the sideburn there and fade it out before reaching the ear.
        const temple = soft((u - 79) / 23);
        const beardEdge =
          F.edgeBase -
          0.5 * max(0, u - 14) -
          F.edgeTemple * temple +
          5 * bell((u - 32) / 14);
        const stubble =
          soft((y - 154) / 33) *
          soft((y - beardEdge + scatter * 11) / 19) *
          soft((294 - y) / 31) *
          soft((122 - u) / 20);
        const goatee = bell((y - 243) / 13) * bell(x / 22);
        const connectors =
          bell((u - 31 - 0.16 * (y - 205)) / 6) * bell((y - 209) / 16);
        // Break up the cheek shadow with short, directional stubble on the UV surface.
        const follicles = val2(
          (u + 0.27 * y + 0.57 * sin(0.51 * y)) * 0.83,
          y * 0.29,
          seedBase + 471,
        );
        const grains =
          1 +
          scatter * 0.2 +
          (follicles - 0.5) * [0.31, 0.52, 0.4, 0.21, 0.37, 0.36][i];

        facialHair = sat(
          max(
            mustache * F.mAmp,
            stubble * F.beard * (0.86 + 0.14 * soft((65 - u) / 25)),
            goatee * [0.71, 0.68, 0.81, 0.97, 0.84, 0.96][i],
            connectors * F.conn,
            soul * F.beard,
          ) * grains,
        );
      }

      // ---- 2H. Final skin, lip, brow, and facial hair compositing ----
      const shade = 1 + side * tint + skinTex;
      const desat = 0.23 + (0.5 - 0.5 * side) * 0.19;
      const mid = (rBase + gBase + bBase) / 3;

      let outR = (rBase * (1 - desat) + mid * desat) * shade * (1 + side * dR);
      let outG = (gBase * (1 - desat) + mid * desat) * shade * (1 + side * dG);
      let outB = (bBase * (1 - desat) + mid * desat) * shade * (1 + side * dB);

      // Subtle organic pixel micro-dither (much finer than harsh 4*scatter snow)
      const dither = scatter * 1.6;
      outR += dither;
      outG += dither * 0.9;
      outB += dither * 0.85;

      // Blend individualized lip colour
      if (lipMix > 0.001) {
        outR = mix(outR, lipTargetR, lipMix);
        outG = mix(outG, lipTargetG, lipMix);
        outB = mix(outB, lipTargetB, lipMix);
      }

      // Composite individualized brow hair (separate hair tint from beard stubble)
      if (browHair > 0.001) {
        const bVar = (val2(x * 1.3, y * 1.3, seedBase + 977) - 0.5) * 10;
        outR = mix(outR, B.rgb[0] + bVar, browHair);
        outG = mix(outG, B.rgb[1] + bVar * 0.85, browHair);
        outB = mix(outB, B.rgb[2] + bVar * 0.8, browHair);
      }

      // Composite lower-face beard/mustache hair
      if (facialHair > 0.001) {
        const fVar = scatter * 10;
        outR = mix(outR, 32 + fVar, facialHair);
        outG = mix(outG, 25 + fVar, facialHair);
        outB = mix(outB, 25 + fVar, facialHair);
      }

      data[ix] = min(255, max(0, Math.round(outR)));
      data[ix + 1] = min(255, max(0, Math.round(outG)));
      data[ix + 2] = min(255, max(0, Math.round(outB)));
    }
  }

  tidy(data, W, H, k);
  tex.setImage(
    await sharp(data, {
      raw: { width: W, height: H, channels: 3 },
    })
      .webp({ quality: 95 })
      .toBuffer(),
  );
}
