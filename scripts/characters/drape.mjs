// Cloth for the six outfits. Every large garment panel gets its own region of
// one atlas. Creases, seams, knit and quilting are drawn into a height field in
// metres, which then drives the normal map, the shading and, on the sleeves and
// trousers, the shape of the mesh. Small trims share plain material swatches.
import sharp from "sharp";
import * as T from "three";
const { sin, cos, abs, min, max, exp, floor, round, PI, hypot } = Math;
const bell = (x) => exp(-x * x);
const sat = (x) => min(1, max(0, x));
const ramp = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
const mix = (a, b, t) => a + (b - a) * t;

// Outfit order follows sculpt.mjs: Saqlain, Khurram, Ali, Anas, Sami, Saqib.
export const wardrobe = [
  {
    outer: ["canvas", 0x9d978a],
    inner: ["jersey", 0xb38f4b],
    pants: ["denim", 0x202b3e],
  },
  {
    outer: ["fleece", 0xdad3c5],
    inner: ["rib", 0xd8d1c3],
    pants: ["chino", 0xa08b70],
  },
  {
    outer: ["puffer", 0x222b42],
    inner: ["kurta", 0xb5a396],
    pants: ["kurta", 0xb5a396],
  },
  {
    outer: ["leather", 0x222226],
    inner: ["sweater", 0xc3b69f],
    pants: ["washed", 0x6883a3],
  },
  {
    outer: ["nylon", 0x37333c],
    inner: ["shirting", 0x3c3c42],
    pants: ["chino", 0xa5a199],
  },
  {
    outer: ["wool", 0x45444a],
    inner: ["shirting", 0x101014],
    pants: ["denim", 0x2c415f],
  },
];
// roughness, crease count per square metre, crease depth in mm, width in mm
const cloths = {
  canvas: [0.9, 60, 5.2, 8],
  fleece: [0.97, 30, 8, 15],
  puffer: [0.52, 20, 2, 8],
  leather: [0.36, 36, 5, 10],
  nylon: [0.66, 66, 5, 8],
  wool: [0.97, 20, 6, 16],
  jersey: [0.93, 32, 5, 11],
  rib: [0.95, 10, 2, 12],
  sweater: [0.96, 14, 3, 15],
  kurta: [0.88, 32, 5, 11],
  shirting: [0.72, 42, 4, 8],
  denim: [0.88, 48, 5.4, 9],
  washed: [0.88, 44, 6.4, 11],
  chino: [0.86, 38, 6, 11],
  shoe: [0.6],
  hide: [0.34],
  suede: [0.97],
  knitshoe: [0.93],
  rubber: [0.78],
  metal: [0.3],
  horn: [0.42],
  cord: [0.95],
};
export const swatches = [
  "outer",
  "inner",
  "pants",
  "shoe",
  "rubber",
  "metal",
  "horn",
  "cord",
];

function hash(x, y, s) {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Value noise in [-1, 1], periodic in x when a period is given.
function noise(x, y, s, period = 0) {
  const X = floor(x),
    Y = floor(y),
    fx = ramp(x - X),
    fy = ramp(y - Y);
  const w = (n) => (period ? ((n % period) + period) % period : n);
  const a = hash(w(X), Y, s),
    b = hash(w(X + 1), Y, s),
    c = hash(w(X), Y + 1, s),
    d = hash(w(X + 1), Y + 1, s);
  return 2 * mix(mix(a, b, fx), mix(c, d, fx), fy) - 1;
}

function creases(region, kind, rand) {
  const { w, h, W, H, tag } = region;
  const [, density, depth, width] = cloths[kind];
  const field = region.height,
    px = w / W;
  // One pinched valley with a softer ridge on each side.
  function stroke(cx, cy, angle, length, wide, deep, bend = 0, lean = 1) {
    const c = cos(angle),
      s = sin(angle),
      reach = length / 2 + wide * 3;
    const x0 = floor((cx - reach) * px),
      x1 = Math.ceil((cx + reach) * px);
    const y0 = max(0, floor((cy - reach) * px)),
      y1 = min(h - 1, Math.ceil((cy + reach) * px));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (!tag.wrap && (x < 0 || x >= w)) continue;
        const dx = x / px - cx,
          dy = y / px - cy;
        const along = (dx * c + dy * s) / (length / 2);
        if (abs(along) >= 1) continue;
        const taper = (1 - along * along) ** 1.5;
        const width = wide * (0.45 + 0.55 * taper);
        const t = (dy * c - dx * s - bend * along * along * length) / width;
        if (abs(t) > 4) continue;
        field[y * w + (((x % w) + w) % w)] +=
          deep *
          taper *
          (0.75 * bell((t + 1.25 * lean) / 1.05) -
            bell(t / 0.72) +
            0.34 * bell((t - 1.5 * lean) / 1.25));
      }
  }
  const mm = 0.001;
  const size = () => width * mm * (0.65 + 0.8 * rand());
  const deep = (k = 1) => depth * mm * k * (0.45 + 0.75 * rand());
  const some = (n) => floor(n + rand());
  const pick = (a, b) => mix(a, b, rand());
  if (tag.part === "sleeve") {
    const k = density / 34;
    // The inside of the elbow gathers, and creases fan out around it.
    for (let j = 0; j < some(9 * k); j++) {
      const up = rand() < 0.5 ? -1 : 1;
      stroke(
        W * pick(0.36, 0.64),
        H * (0.49 + up * pick(0.0, 0.1)),
        pick(-0.5, 0.5),
        pick(0.1, 0.2),
        size(),
        deep(1.25),
        pick(-0.12, 0.12),
        up,
      );
    }
    // Long diagonals twist down from the shoulder and across the forearm.
    for (let j = 0; j < some(11 * k); j++)
      stroke(
        W * rand(),
        H * (rand() < 0.55 ? pick(0.14, 0.42) : pick(0.56, 0.8)),
        (rand() < 0.5 ? 1 : -1) * pick(0.35, 1.1),
        pick(0.09, 0.21),
        size() * 1.15,
        deep(0.8),
        pick(-0.15, 0.15),
      );
    // Fabric stacks above the cuff.
    for (let j = 0; j < some(9 * k); j++)
      stroke(
        W * rand(),
        H * pick(0.74, 0.9),
        pick(-0.32, 0.32),
        pick(0.09, 0.19),
        size(),
        deep(0.9),
        pick(-0.09, 0.09),
      );
  } else if (tag.part === "leg") {
    const k = density / 34;
    // Whiskers point from the crotch to the hip.
    for (let j = 0; j < some(8 * k); j++)
      stroke(
        W * (0.5 - tag.side * pick(-0.03, 0.17)),
        H * pick(0.05, 0.21),
        tag.side * pick(0.12, 0.62),
        pick(0.09, 0.17),
        size(),
        deep(0.75),
        pick(-0.08, 0.08),
      );
    // Behind the knee, then shallower folds over the front.
    for (let j = 0; j < some(12 * k); j++) {
      const back = rand() < 0.62;
      stroke(
        W * (back ? pick(-0.12, 0.12) : pick(0.25, 0.75)),
        H * (0.5 + pick(-0.09, 0.09)),
        pick(-0.5, 0.5),
        pick(0.1, 0.2),
        size(),
        deep(back ? 1.15 : 0.7),
        pick(-0.12, 0.12),
        rand() < 0.5 ? -1 : 1,
      );
    }
    // Break over the shoe.
    for (let j = 0; j < some(13 * k); j++)
      stroke(
        W * rand(),
        H * (1 - 0.24 * rand() ** 1.4 - 0.05),
        pick(-0.4, 0.4),
        pick(0.1, 0.22),
        size() * 1.1,
        deep(1.15),
        pick(-0.12, 0.12),
        rand() < 0.5 ? -1 : 1,
      );
    // Slow vertical drape.
    for (let j = 0; j < some(6 * k); j++)
      stroke(
        W * rand(),
        H * pick(0.2, 0.8),
        PI / 2 + pick(-0.22, 0.22),
        pick(0.18, 0.4),
        size() * 2,
        deep(0.6),
        pick(-0.05, 0.05),
      );
  } else {
    const area = W * H,
      n = density * area;
    for (let j = 0; j < some(n); j++) {
      const u = rand(),
        v = rand() ** 0.8;
      const a = tag.at(u, v).a,
        side = sin(a);
      // Drag lines fall away from the armpit and the waist on each side.
      const angle =
        abs(side) > 0.45 || rand() < 0.6
          ? (side > 0 ? 1 : -1) * (cos(a) > 0 ? 1 : -1) * pick(0.25, 1)
          : pick(1.2, 1.9);
      stroke(
        W * u,
        H * v,
        angle,
        pick(0.08, 0.24),
        size() * 1.1,
        deep(kind === "fleece" ? 0.42 : 0.75) *
          (1 - 0.6 * ramp((0.12 - v) / 0.12)),
        pick(-0.13, 0.13),
        rand() < 0.5 ? -1 : 1,
      );
    }
  }
}

// Colour in linear light, fine relief in metres, for one point on a panel.
// X and Y are metres across the panel. fold is the crease height in metres.
function weaveAt(kind, base, X, Y, fold, seed) {
  let tone = 1,
    relief = 0,
    rough = cloths[kind][0],
    rgb = base;
  const n1 = noise(X * 900, Y * 900, seed),
    big = noise(X * 14, Y * 14, seed + 1);
  if (kind === "leather") {
    const grain = noise(X * 420, Y * 420, seed + 2);
    relief = 0.00007 * grain + 0.00004 * n1;
    rough += 0.05 * big + 0.05 * grain - 14 * max(0, fold);
    tone = 1 + 0.1 * grain + 150 * max(0, fold);
  } else if (kind === "sweater") {
    // Fine welts run around the body, dark in the groove.
    const row = Y * 2 * PI * 118;
    const welt = sin(row + 0.7 * noise(X * 40, Y * 30, seed));
    relief = 0.0007 * welt + 0.0002 * sin(X * 2 * PI * 260);
    tone = 0.9 + 0.12 * welt + 0.05 * n1;
  } else if (kind === "rib") {
    relief = 0.0005 * sin(X * 2 * PI * 190);
    tone = 0.97 + 0.04 * sin(X * 2 * PI * 190);
  } else if (kind === "denim" || kind === "washed") {
    const twill = sin((X + Y) * 2 * PI * 430);
    const slub = noise(X * 520, Y * 38, seed + 3);
    relief = 0.00006 * twill + 0.00005 * n1;
    const pale = kind === "washed" ? 0.09 : 0.045;
    tone =
      1 +
      pale * slub +
      0.05 * n1 +
      pale * big +
      (kind === "washed" ? 75 : 55) * fold;
  } else if (kind === "wool") {
    // Heathered yarn: pale and dark fibres in short felted patches.
    const fibre = noise(X * 640, Y * 260, seed + 4),
      nap = noise(X * 170, Y * 170, seed + 5);
    relief = 0.00016 * fibre + 0.00014 * nap;
    tone = 1 + 0.2 * fibre + 0.1 * nap + 0.12 * n1;
  } else if (kind === "canvas" || kind === "kurta") {
    const slub =
      noise(X * 700, Y * 55, seed) + noise(X * 55, Y * 700, seed + 6);
    relief = 0.00006 * slub + 0.00004 * n1;
    tone =
      1 + 0.045 * slub + 0.035 * big + (kind === "canvas" ? 34 : 22) * fold;
  } else if (kind === "fleece") {
    relief = 0.00009 * n1 + 0.00012 * noise(X * 260, Y * 260, seed);
    tone = 1 + 0.018 * n1 + 0.012 * big;
  } else if (kind === "shirting") {
    // A small woven dobby check.
    const dot = sin(X * 2 * PI * 150) * sin(Y * 2 * PI * 150);
    relief = 0.00007 * dot;
    tone = 1 + 0.09 * dot + 0.04 * n1;
  } else if (kind === "suede" || kind === "knitshoe" || kind === "cord") {
    relief = 0.0001 * n1;
    tone = 1 + 0.07 * n1 + 0.05 * big;
  } else {
    relief = 0.00004 * n1;
    tone = 1 + 0.02 * n1 + 0.025 * big;
  }
  return { rgb, tone, relief, rough };
}

// Construction details: seams, quilting, ribbed bands and washed areas.
function detail(i, region, u, v, X, Y, out) {
  const { tag, W } = region;
  const groove = (d, w = 0.0018, k = 0.0011) => {
    out.relief -= k * bell(d / w);
    out.tone *= 1 - 0.3 * bell(d / (w * 1.1));
  };
  // A dashed line of topstitching beside a seam.
  const stitch = (d, along, colour = 1.25) => {
    if (abs(d) > 0.0016) return;
    const on = ramp((sin((along * 2 * PI) / 0.0052) + 0.25) / 0.4);
    const k = bell(d / 0.0009) * on;
    out.relief += 0.00035 * k;
    out.tone *= mix(1, colour, k);
  };
  const ribs = (d, amount) => {
    if (amount <= 0) return;
    const f = cos((d * 2 * PI) / 0.0068);
    out.relief += 0.0011 * f * amount;
    out.tone *= 1 + 0.11 * f * amount;
  };
  if (tag.part === "sleeve") {
    const under = (abs(u - 0.25) < 0.5 ? u - 0.25 : u) * W; // underside seam
    if (i !== 1) groove(under);
    if (tag.kind === "puffer") {
      const t = v * 8.2,
        q = t - floor(t),
        d = min(q, 1 - q);
      const body = ramp((v - 0.03) / 0.03) * ramp((0.94 - v) / 0.02);
      out.relief += body * (0.0055 * sin(PI * q) ** 0.6 - 0.0025);
      const pucker = noise(X * 95, floor(t + 0.5) * 7, 31, round(W * 95));
      out.relief += body * 0.0016 * pucker * bell(d / 0.2);
      out.tone *= 1 - 0.3 * body * bell(d / 0.045);
    }
    if (i === 1 || i === 4) ribs(X, ramp((v - 0.915) / 0.012));
    if (i === 1 || i === 4) groove((v - 0.913) * region.H, 0.002, 0.0016);
    if (i === 0 || i === 3 || i === 5) {
      const d = (v - (i === 5 ? 0.86 : 0.915)) * region.H;
      if (i !== 5) groove(d);
      stitch(d - 0.005, X, i === 0 ? 1.16 : 1.5);
    }
    if (i === 2) {
      const cuff = ramp((v - 0.94) / 0.01);
      out.tone *= 1 - 0.55 * cuff;
      ribs(X, cuff);
    }
    if (i === 3) groove((v - 0.24 - 0.02 * cos(2 * PI * u)) * region.H);
    return;
  }
  if (tag.part === "leg") {
    const denim = tag.kind === "denim" || tag.kind === "washed";
    const outside = tag.side > 0 ? 0.75 : 0.25;
    const outer = (u - outside) * W,
      inner = (u - (1 - outside)) * W;
    groove(outer);
    groove(inner);
    if (denim) {
      stitch(inner - 0.005, Y, 1.5);
      stitch(inner - 0.011, Y, 1.5);
    }
    const hem = (1 - v) * region.H;
    if (tag.kind !== "kurta") {
      groove(hem - 0.026, 0.0016, 0.0005);
      stitch(hem - 0.023, X, denim ? 1.5 : 1.12);
    }
    if (denim) {
      // Sun-bleached thigh and knee, darker towards the seams and calf.
      const front = max(0, -cos(2 * PI * u)),
        back = max(0, cos(2 * PI * u));
      const thigh = bell((v - 0.24) / 0.17),
        knee = bell((v - 0.52) / 0.1);
      const patchy = 0.8 + 0.32 * noise(X * 22, Y * 9, 77, round(W * 22));
      const wash =
        (front * (0.95 * thigh + 0.7 * knee) + 0.42 * back * thigh) * patchy;
      const k = tag.kind === "washed" ? 0.52 : i === 5 ? 0.42 : 0.16;
      out.tone *= 1 - 0.13 * k + k * wash;
      out.pale = tag.kind === "washed" ? 0.25 * wash : 0.08 * wash;
      out.tone *= 1 + 0.22 * bell((hem - 0.002) / 0.003);
    }
    if (i === 1 || i === 4) {
      // A soft pressed crease down the front and back.
      const d = min(abs(u - 0.5), u, 1 - u) * W;
      out.relief += 0.0016 * bell(d / 0.006) * ramp((0.93 - v) / 0.2);
    }
    return;
  }
  const { a, y } = tag.at(u, v);
  const f = cos(a),
    s = sin(a);
  const back = f < 0,
    mid = (abs(a) - PI) * 0.17; // metres from the centre back
  if (tag.part === "outer") {
    if (i !== 1 && i !== 2) groove((abs(abs(a) - PI / 2) - 0.02) * 0.17);
    if (i === 2) {
      const t = (y - 0.832) / 0.0755,
        q = t - floor(t),
        d = min(q, 1 - q);
      const body = ramp((1.452 - y) / 0.03);
      const pucker = noise(a * 17, floor(t + 0.5) * 7, 19);
      out.relief +=
        body * (0.0038 * sin(PI * q) ** 0.6 + 0.0019 * pucker * bell(d / 0.22));
      out.tone *= 1 - 0.32 * body * bell(d / 0.04);
    }
    if (i === 3) {
      if (back) groove((a - PI) * 0.17, 0.0018, 0.0014);
      groove(y - (back ? 1.405 : 1.42));
      if (back) stitch(abs(a - PI) * 0.17 - 0.006, y, 1.6);
      groove(y - tag.hem - 0.034, 0.0016, 0.0006);
      stitch(y - tag.hem - 0.031, X, 1.6);
    }
    if (i === 0) {
      if (back) {
        groove(y - 1.41);
        stitch(y - 1.404, X, 1.18);
      }
      groove(y - tag.hem - 0.026, 0.0016, 0.0006);
      stitch(y - tag.hem - 0.023, X, 1.18);
      // Worn edges on the washed canvas.
      out.tone *= 1 + 0.12 * bell((y - tag.hem) / 0.006);
    }
    if (i === 4) {
      if (back) groove(y - 1.33 - 0.004 * cos(4 * a), 0.0016, 0.0009);
      const band = ramp((tag.hem + 0.057 - y) / 0.004);
      ribs(X, band);
      out.tone *= 1 - 0.12 * band;
      groove(y - tag.hem - 0.059, 0.0022, 0.002);
    }
    if (i === 5) {
      if (back) groove((a - PI) * 0.17, 0.002, 0.0014);
      groove((abs(s) - 0.6) * 0.17 + (f > 0 ? 0 : 0.2), 0.0018, 0.0006);
    }
    if (i === 1) {
      const band = ramp((0.919 - y) / 0.004);
      ribs(X, band);
      groove(y - 0.92, 0.002, 0.0018);
      // Raglan-free drop shoulder with a flat twin-needle seam.
      groove((abs(s) - 0.93) * 0.2, 0.0016, 0.0003 * ramp((y - 1.3) / 0.1));
    }
  } else if (tag.part === "inner") {
    if (i === 3) ribs(X, ramp((tag.hem + 0.045 - y) / 0.004));
    if (i === 0) stitch(y - tag.hem - 0.02, X, 0.86);
    if (i === 2) {
      stitch(y - tag.hem - 0.022, X, 0.8);
      groove((abs(abs(a) - PI / 2) - 0.03) * 0.17, 0.0016, 0.0006);
    }
    if (i === 4) stitch(y - tag.hem - 0.012, X, 0.8);
  }
}

// The chest print on the hoodie, drawn once as artwork and laid on the panel.
async function chestPrint() {
  const w = 620,
    h = 660;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <g font-family="DejaVu Sans Condensed, Arial, sans-serif" font-weight="bold">
  <path d="M95 230 L215 130 L340 230 L520 330 L520 470 A212 180 0 0 1 95 470 Z" fill="#8f9698"/>
  <path d="M95 300 H520 M95 372 H520 M95 444 H520 M170 200 V600 M260 170 V640" stroke="#7f878a" stroke-width="7"/>
  <rect x="40" y="92" width="172" height="150" fill="#4b433d"/>
  <path d="M62 196 q34 -60 60 -12 t66 -34" stroke="#b9b2a5" stroke-width="5" fill="none"/>
  <text x="40" y="74" font-size="33" fill="#5a524b" textLength="172">STUDIO</text>
  <rect x="40" y="258" width="172" height="13" fill="#4b433d"/>
  <rect x="306" y="34" width="248" height="440" fill="#443c37"/>
  <g fill="#e9e2d4"><text x="328" y="92" font-size="32" textLength="180">PROGRESS</text>
  <text x="328" y="134" font-size="32">NOT</text>
  <text x="328" y="176" font-size="32" textLength="206">PERFECTION</text>
  <text x="328" y="362" font-size="68" textLength="176">CREA-</text>
  <text x="328" y="436" font-size="68" textLength="142">TIVE</text></g></g></svg>`;
  const data = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer();
  return { data, w, h };
}

const toByte = (c) => {
  c = sat(c);
  return round(
    255 * (c < 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055),
  );
};
const fromByte = (b) => {
  b /= 255;
  return b < 0.04045 ? b / 12.92 : ((b + 0.055) / 1.055) ** 2.4;
};

// Shelf packing at the largest scale that fits the sheet.
function layout(regions, w, h, pad) {
  const order = [...regions].sort((a, b) => b.H - a.H);
  for (let scale = 1500; scale > 100; scale *= 0.985) {
    let x = pad,
      y = pad,
      row = 0,
      ok = true;
    for (const r of order) {
      const share = r.tag.share ?? 1;
      r.w = round(r.W * scale * share);
      r.h = round(r.H * scale * share);
      if (x + r.w + pad > w) {
        x = pad;
        y += row + 2 * pad;
        row = 0;
      }
      if (y + r.h + pad > h || r.w + 2 * pad > w) {
        ok = false;
        break;
      }
      r.x = x;
      r.y = y;
      x += r.w + 2 * pad;
      row = max(row, r.h);
    }
    if (ok) return scale;
  }
  throw new Error("Outfit panels do not fit the atlas.");
}

export async function tailorCloth({ i, grids, positions, normals, colors }) {
  let seed = 90017 + i * 7919;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const width = 2048,
    height = 1024,
    pad = 5;
  const outfit = wardrobe[i];
  const linear = (hex) => new T.Color(hex).toArray();
  const regions = grids
    .filter((g) => g.tag?.part)
    .map((g) => ({
      tag: g.tag,
      grid: g,
      W: g.tag.W,
      H: g.tag.H,
    }));
  const patches = swatches.map((name) => ({
    tag: { part: "swatch", name, share: 1 },
    W: 0.06,
    H: 0.06,
  }));
  layout([...regions, ...patches], width, height, pad);
  const colour = Buffer.alloc(width * height * 3, 255),
    normal = Buffer.alloc(width * height * 3),
    surface = Buffer.alloc(width * height * 3);
  for (let k = 0; k < width * height; k++) {
    normal[3 * k] = normal[3 * k + 1] = 128;
    normal[3 * k + 2] = 255;
    surface[3 * k + 1] = 225;
  }
  const art = i === 1 ? await chestPrint() : null;
  for (const r of [...regions, ...patches]) {
    const { w, h, W, H, tag } = r;
    r.height = new Float32Array(w * h);
    const tiny = tag.part === "swatch";
    let kind = tag.kind;
    if (tiny)
      kind =
        tag.name in outfit
          ? outfit[tag.name][0]
          : tag.name === "shoe"
            ? ["suede", "knitshoe", "hide", "knitshoe", "knitshoe", "suede"][i]
            : tag.name;
    if (!tiny) creases(r, kind, rand);
    const base = tiny ? [1, 1, 1] : linear(outfit[tag.dye][1]);
    const relief = new Float32Array(w * h);
    const s = 100 * i + regions.indexOf(r) * 13;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = y * w + x,
          u = (x + 0.5) / w,
          v = (y + 0.5) / h,
          X = u * W,
          Y = v * H;
        const slow = tiny
          ? 0
          : 0.0011 *
            noise(
              u * round(W * 16),
              Y * 9,
              s + 9,
              tag.wrap ? round(W * 16) : 0,
            );
        const fold = r.height[k];
        const out = weaveAt(kind, base, X, Y, fold, s);
        if (!tiny) detail(i, r, u, v, X, Y, out);
        relief[k] = fold + slow + out.relief;
        // Compressed valleys hold less light than the ridges beside them.
        let tone = out.tone * (1 + max(-0.3, min(0.12, 42 * fold)));
        let rgb = out.rgb.map((c) => c * tone);
        if (out.pale)
          rgb = rgb.map((c, j) => mix(c, [0.5, 0.58, 0.66][j], out.pale * 0.5));
        if (art && tag.part === "outer") {
          const { a, y: Y1 } = tag.at(u, v);
          const px = floor(((a + 0.36) / 0.72) * art.w),
            py = floor(((1.375 - Y1) / 0.156) * art.h);
          if (abs(a) < 0.36 && py >= 0 && py < art.h && px >= 0 && px < art.w) {
            const q = 4 * (py * art.w + px),
              alpha = (art.data[q + 3] / 255) * 0.94;
            rgb = rgb.map((c, j) =>
              mix(c, fromByte(art.data[q + j]) * min(1.05, tone), alpha),
            );
          }
        }
        const at = 3 * ((r.y + y) * width + r.x + x);
        for (let j = 0; j < 3; j++) colour[at + j] = toByte(rgb[j]);
        surface[at] = 255;
        surface[at + 1] = round(255 * sat(out.rough));
        surface[at + 2] = kind === "metal" ? 235 : 0;
      }
    r.relief = relief;
    const step = W / w,
      get = (x, y) =>
        relief[
          max(0, min(h - 1, y)) * w +
            (tag.wrap ? ((x % w) + w) % w : max(0, min(w - 1, x)))
        ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (get(x + 1, y) - get(x - 1, y)) / (2 * step),
          dy = (get(x, y + 1) - get(x, y - 1)) / (2 * step);
        const l = hypot(dx, dy, 1),
          at = 3 * ((r.y + y) * width + r.x + x);
        normal[at] = round(127.5 + (127.5 * -dx) / l);
        normal[at + 1] = round(127.5 + (127.5 * dy) / l);
        normal[at + 2] = round(127.5 + 127.5 / l);
      }
    // Bleed the edges so mip levels never pull in a neighbour.
    for (const map of [colour, normal, surface])
      for (let y = -pad; y < h + pad; y++)
        for (let x = -pad; x < w + pad; x++) {
          if (x >= 0 && x < w && y >= 0 && y < h) continue;
          const sx = tag.wrap ? (x + w) % w : max(0, min(w - 1, x)),
            sy = max(0, min(h - 1, y));
          const from = 3 * ((r.y + sy) * width + r.x + sx),
            to = 3 * ((r.y + y) * width + r.x + x);
          map.copy(map, to, from, from + 3);
        }
  }

  const uv = new Float32Array((positions.length / 3) * 2);
  for (const g of grids) {
    const r = g.tag?.part
      ? regions.find((q) => q.grid === g)
      : patches.find((q) => q.tag.name === (g.tag ?? "outer"));
    for (let row = 0; row <= g.rows; row++)
      for (let col = 0; col <= g.cols; col++) {
        const k = g.first + row * (g.cols + 1) + col;
        const u = col / g.cols,
          v = row / g.rows;
        uv[2 * k] = (r.x + u * r.w) / width;
        uv[2 * k + 1] = (r.y + v * r.h) / height;
        if (!g.tag?.part) continue;
        colors[3 * k] = colors[3 * k + 1] = colors[3 * k + 2] = 1;
        if (!g.tag.shape) continue;
        // Push the silhouette with the same creases, easing off at both ends.
        const x = floor(u * r.w) % r.w,
          y = min(r.h - 1, floor(v * r.h));
        const d =
          g.tag.shape *
          r.height[y * r.w + x] *
          ramp(v / 0.08) *
          ramp((1 - v) / 0.04);
        for (let j = 0; j < 3; j++)
          positions[3 * k + j] += normals[3 * k + j] * d;
      }
  }
  const image = (data, options) =>
    sharp(data, { raw: { width, height, channels: 3 } }).webp(options);
  return {
    uv,
    colour: await image(colour, {
      quality: 86,
      smartSubsample: true,
    }).toBuffer(),
    normal: await image(normal, {
      quality: 88,
      smartSubsample: true,
    }).toBuffer(),
    surface: await sharp(surface, { raw: { width, height, channels: 3 } })
      .resize(1024, 512)
      .webp({ quality: 84 })
      .toBuffer(),
  };
}
