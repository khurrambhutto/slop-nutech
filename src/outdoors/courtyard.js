import { buildings, terrace } from "./layout";
export { terraceHeight } from "./layout";
const pi = Math.PI;
const brown = "#77655a",
  bronze = "#75645a",
  ivory = "#f8efd9",
  trim = "#c8b79d",
  iron = "#35343a",
  steel = "#8c8c87",
  white = "#fff9ec";

export function courtyard(kit) {
  labs(kit);
  hall(kit);
  administration(kit);
  garden(kit);
}

function labs({ B, C, wall, sign, glass, shade, place }) {
  const [x, z, w, len] = buildings.labs;
  wall(x, z, w, len, true);
  B(x, 7.35, z, w, 14.7, len, ivory);
  const front = z + len / 2;
  for (const side of [-1, 1]) {
    const v = z + side * (len / 2 + 0.12);
    for (const s of [-1, 1]) B(x + s * 6.46, 7.2, v, 2.19, 14.4, 1, brown);
    B(x, 13.78, v, 15.06, 2.11, 1.03, brown);
    for (let i = 0; i < 4; i++) {
      const y = 1.53 + i * 3.43;
      for (let s of [-1, 1]) {
        let u = x + 2.75 * s;
        B(u, y, v, 3.42, 2.1, 0.27, iron);
        B(u, y, v + 0.15 * side, 3.29, 1.97, 0.06, glass);
        for (let j of [-1, 1])
          B(u + j * 0.56, y, v + 0.22 * side, 0.055, 1.98, 0.053, iron);
        B(u, y + 0.49, v + 0.22 * side, 3.31, 0.067, 0.053, iron);
        B(u, y - 1.08, v + 0.18 * side, 3.61, 0.16, 0.68, trim);
      }
      if (i < 3) B(x, y + 1.65, v, 11.04, 0.92, 0.84, brown);
    }
    let u = x + (side * w) / 2;
    B(u, 13.91, z, 1, 2.14, len + 0.81, brown);
    for (let j = -3; j <= 3; j++) {
      let a = z + j * 5.68;
      B(u, 6.7, a, 1.04, 13.4, 1.07, brown);
      if (j === 3) continue;
      for (let k = 0; k < 4; k++) {
        const y = 1.48 + k * 3.43;
        B(u + 0.05 * side, y, a + 2.84, 0.19, 2.3, 4.33, iron);
        B(u + 0.18 * side, y, a + 2.84, 0.101, 2.14, 4.21, glass);
        B(u + 0.28 * side, y + 0.52, a + 2.84, 0.1, 0.067, 4.21, iron);
        for (let i = -1; i <= 1; i++)
          B(u + 0.28 * side, y, a + 2.84 + i, 0.12, 2.19, 0.058, iron);
        B(u + 0.36 * side, y - 1.18, a + 2.84, 0.83, 0.128, 4.56, trim);
      }
    }
    B(
      x + 3.85 * side,
      15.1,
      z,
      7.79,
      0.18,
      len + 0.91,
      "#2f68a2",
      0,
      0,
      -side * 0.114,
    );
    for (let j = 0; j < 53; j++)
      B(
        x + 3.85 * side,
        15.2,
        z - 19.21 + j * 0.739,
        7.81,
        0.05,
        0.066,
        "#628fd1",
        0,
        0,
        -side * 0.114,
      );
    B(x + 7.66 * side, 14.68, z, 0.28, 0.215, len + 1, white);
  }
  sign("Labs Block", x, 13.78, front + 0.66, 7.9, 1.08, white, "transparent");
  const sx = x + w / 2 + 1.46,
    sz = -117.1;
  for (let k = 0; k < 4; k++) {
    let dir = k % 2 ? 1 : -1,
      y = k * 3.43;
    B(sx, y, sz - dir * 3.6, 2.16, 0.175, 1.51, steel);
    if (k === 3) break;
    for (let i = 0; i < 19; i++) {
      const a = sz + dir * (i - 9) * 0.305,
        h = y + ((i + 1) * 3.43) / 19;
      B(sx, h - 0.063, a, 2.03, 0.129, 0.321, steel);
      if (i % 3 === 0) B(sx + 1, h + 0.5, a, 0.064, 1, 0.064, iron);
    }
    for (const h of [0, 0.44, 0.69, 1.03])
      B(
        sx + 1,
        y + 1.745 + h,
        sz,
        0.095,
        h ? 0.057 : 0.26,
        6.81,
        iron,
        -dir * 0.536,
      );
  }
  for (let s of [-1, 1]) {
    B(sx + 0.89, 5.82, sz + s * 4.24, 0.21, 11.64, 0.21, iron);
    B(sx - 0.09, 1.45, sz + s * 4.44, 0.43, 2.91, 0.43, steel);
  }
  wall(sx, sz, 2.2, 9.12);
  shade(x + 6, -114, 7, 19);
  for (const v of [-117, -115.67]) {
    B(sx - 0.6, 0.65, v, 0.84, 1.21, 1.16, white);
    C(sx - 0.14, 0.71, v, 0.693, 0.072, 0.693, iron, 0, 0, pi / 2);
    for (let j = -4; j <= 4; j++)
      B(sx - 0.09, 0.71 + j * 0.071, v, 0.033, 0.038, 0.69, steel);
  }
  for (const [x, z, turn, tint] of [
    [-51, -102, -0.045, "#efe8dc"],
    [-45, -102, pi, "#7e8998"],
    [-58, -135, -pi / 2, "#c7c0bb"],
    [-58, -140, -pi / 2, "#f3f6fb"],
  ]) {
    place("Saloon", x, 0.008, z, turn, 1, tint);
    const cross = Math.abs(Math.sin(turn)) > 0.5;
    wall(x, z, cross ? 4.55 : 1.97, cross ? 1.97 : 4.55);
    shade(x, z, cross ? 6.52 : 3.61, cross ? 3.6 : 6.53);
  }
}

function hall({ B, C, wall, sign, panel, seal, shade, place, glass, light }) {
  const [x, z, w, l] = buildings.auditorium;
  B(x, 15.12, z, w, 0.22, l, ivory);
  B(x - w / 2, 1.3, z, 0.44, 2.58, l, ivory);
  B(x - w / 2, 10.54, z, 0.29, 9.56, l, ivory);
  B(5.8, 7.72, z, 0.28, 15.4, 22.8, ivory);
  for (let s of [-1, 1]) {
    B(x - 0.1, 7.41, z + s * 13.33, w, 0.29, 0.36, ivory);
    B(x - w / 2, 4.28, z + s * 11.79, 0.28, 3.49, 3.23, ivory);
  }
  wall(x, z, w, l, true);
  B(x, 15.28, z, w + 0.48, 0.72, l + 0.46, brown);
  B(x, 15.94, z, w - 2, 0.91, l - 2, steel);
  const { start, run, height, half, end } = terrace;
  const center = (end + start + run) / 2;
  const depth = end - start - run;
  place("Canopy", center, 0, z);
  B(center, 1.24, z, depth, 2.48, half * 2, bronze);
  B(center, 2.54, z, depth, 0.12, half * 2, "#c9c7c2");
  for (let j = 0; j < 16; j++) {
    let u = start + ((j + 0.5) * run) / 16,
      y = ((j + 1) * height) / 16;
    B(u, y / 2, z, run / 16 + 0.005, y, half * 2, "#a5a3a0");
    B(u - 0.15, y, z, 0.055, 0.018, half * 2, trim);
  }
  for (let i = 0; i < 9; i++) {
    let v = z + (i - 4) * 2.89;
    B(end - 0.05, 11.47, v, 0.12, 3.39, 1.52, iron);
    B(end - 0.133, 11.47, v, 0.064, 3.24, 1.39, glass);
    B(end - 0.22, 12.14, v, 0.081, 0.072, 1.4, iron);
    B(end - 0.156, 9.72, v, 0.52, 0.13, 1.77, trim);
  }
  B(end - 0.16, 6.91, z, 0.36, 1.73, 25.3, "#e9dcc7");
  sign(
    "ADMIN BLOCK   /   AUDITORIUM",
    end - 0.37,
    6.75,
    z,
    9.75,
    0.87,
    iron,
    "transparent",
    -pi / 2,
  );
  panel(seal, end - 0.364, 6.8, z + 5.92, 1.12, 1.12, -pi / 2);
  B(end - 0.18, 4.24, z, 0.33, 3.26, 8.9, "#5d3933");
  sign(
    "UNIVERSITY  FOR  INDUSTRY",
    end - 0.364,
    4.39,
    z,
    7.78,
    0.9,
    white,
    "transparent",
    -pi / 2,
  );
  for (const s of [-1, 1]) {
    let v = z + s * 7.61;
    B(end - 0.13, 5.82, v, 0.29, 0.36, 5.61, iron);
    for (let k = -2; k <= 2; k++) {
      if (k * s < 0) continue;
      B(end - 0.292, 4.27, v + k * 1.09, 0.06, 3.34, 1.02, glass);
      B(end - 0.37, 5.11, v + k * 1.09, 0.054, 0.071, 1.07, steel);
      B(end - 0.381, 3.94, v + k * 1.09 + 0.44, 0.06, 0.87, 0.055, steel);
    }
    let edge = z + s * half,
      garden = edge + s * 2.58;
    B(center, 1.26, garden, depth, 2.52, 5.16, ivory);
    B(center, 2.53, garden, depth, 0.14, 5.16, "#638441");
    wall(center, garden, depth, 5.16);
    for (let k = 0; k < 7; k++) {
      let u = start + run + 1.36 + 2.77 * k;
      B(u, 1.25, garden + s * 2.61, 2.21, 1.68, 0.12, iron);
      B(u, 1.25, garden + s * 2.71, 2.08, 1.52, 0.09, glass);
    }
    for (let u = start + run; u < end; u += 1.32)
      B(u, 3.13, edge, 0.072, 1.06, 0.072, iron);
    for (let h of [0.48, 0.72, 1.04]) {
      B(center, height + h, edge, depth, 0.071, 0.071, iron);
      B(
        start + run / 2,
        height / 2 + h,
        edge,
        Math.hypot(run, height),
        0.066,
        0.064,
        steel,
        0,
        0,
        0.446,
      );
      B(start + run + 0.11, height + h, garden, 0.063, 0.07, 5.14, iron);
    }
    for (let j = 0; j <= 4; j++)
      B(
        start + 0.094 + (j * run) / 4,
        0.54 + (j * height) / 4,
        edge,
        0.073,
        1.04,
        0.077,
        iron,
      );
    wall((start + end) / 2, edge, end - start, 0.125);
    B(center - 3, 2.606, edge - s * 0.89, 8, 0.019, 0.85, "#976e5f");
    B(center + 1.13, 2.607, z + s * 4.5, 0.72, 0.019, 4.9, "#976e5f");
    const face = z + s * (l / 2 + 0.12);
    // Solid side wall, so the plaza never shows through the empty shell.
    B(x, 7.5, z + s * (l / 2 - 0.06), w, 15, 0.1, ivory);
    B(x, 14.18, face, w + 1, 2.22, 0.77, brown);
    for (let a of [x - w / 2 + 0.46, x + w / 2 - 0.46])
      B(a, 7.18, face, 1.66, 14.36, 1.47, brown);
    for (let i = 0; i < 9; i++) {
      let u = x + (i - 4) * 2.78;
      for (let h of [1.52, 4.92]) {
        B(u, h, face, 2.05, 2.17, 0.13, iron);
        B(u, h, face + s * 0.095, 1.89, 2.02, 0.061, glass);
        B(u, h, face + s * 0.18, 0.075, 2.04, 0.087, iron);
      }
    }
    for (let i = 0; i < 3; i++)
      B(x, 9.3 + 0.37 * i, face, 24, 0.081, 0.37, bronze);
    sign(
      "Admin Block   /   Auditorium",
      x,
      11.45,
      face + s * 0.26,
      15.1,
      1.16,
      iron,
      "transparent",
      s < 0 ? pi : 0,
    );
    for (let j = -1; j <= 1; j++)
      B(center, 7.45, z + j * 4, 0.88, 0.062, 0.45, "#fffbe9", 0, 0, 0, light);
  }
  shade(-38, -77, 25, 35);
}

function administration({ B, wall, sign, glass, panel, seal, shade }) {
  const [x, z, w, d] = buildings.admin;
  wall(x, z, w, d, true);
  B(x, 10.72, z, w, 6.81, d, ivory);
  B(x + w / 2, 1.28, z, 0.286, 2.56, d, ivory);
  for (let s of [-1, 1]) {
    B(x, 3.65, z + s * 13.43, w, 7.35, 0.13, ivory);
    B(x + w / 2, 4.94, z + s * 9.27, 0.28, 4.77, 8.72, ivory);
  }
  B(x, 14.29, z, w + 0.61, 1.21, d + 0.56, brown);
  B(x, 14.93, z, w + 0.85, 0.17, d + 0.75, trim);
  for (let i = 0; i < 5; i++) {
    B(x - 13 + i * 6.46, 15.61, z + 6, 3.3, 1.22, 4.31, steel);
    for (let k = -3; k <= 3; k++)
      B(x - 13 + i * 6.46, 15.65 + k * 0.13, z + 8.18, 2.97, 0.07, 0.07, iron);
  }
  for (let s of [-1, 1]) {
    const v = z + s * (d / 2 + 0.062);
    for (let u of [x - w / 2 + 0.78, x + w / 2 - 1.86])
      B(u, 7.28, v, 3.18, 14.56, 0.869, brown);
    for (let k = 0; k < 4; k++) {
      const y = 1.66 + 3.39 * k;
      for (let j = -4; j <= 4; j++) {
        const a = x + j * 3.84;
        B(a, y, v, 2.62, 1.98, 0.18, iron);
        B(a, y, v + s * 0.12, 2.46, 1.84, 0.073, glass);
        for (let dir of [-1, 1])
          B(a + 0.43 * dir, y, v + s * 0.2, 0.069, 1.85, 0.064, iron);
        B(a, y + 0.41, v + s * 0.2, 2.44, 0.063, 0.069, iron);
        B(a, y - 1.02, v + s * 0.24, 2.83, 0.14, 0.51, trim);
      }
      if (k > 0) B(x, y - 1.61, v, w, 0.4, 0.49, "#d3c4ac");
    }
    B(x, 5.93, v + s * 0.46, 16.48, 11.86, 1.26, brown);
    B(x, 5.57, v + s * 0.59, 14.21, 11.14, 1.27, ivory);
    B(x, 3.72, v + s * 1.35, 12.87, 7.44, 0.36, "#ece4d4");
    for (let j = -2; j <= 2; j++) {
      B(x + j * 2.47, 2.21, v + s * 1.59, 2.17, 4.28, 0.17, iron);
      B(x + j * 2.47, 2.2, v + s * 1.73, 2.01, 4.12, 0.15, glass);
      B(x + j * 2.47, 2.19, v + s * 1.83, 0.06, 4.11, 0.11, steel);
    }
    sign(
      "Admin Block",
      x,
      8.36,
      v + s * 1.26,
      9.48,
      1.22,
      bronze,
      "transparent",
      s < 0 ? pi : 0,
    );
    wall(x, v + s * 0.72, 16.56, 2.52);
    shade(x, v + s * 2, 27, 7.5);
  }
  const face = x + w / 2;
  for (let s of [-1, 1]) {
    B(face, 7.15, z + s * 12.44, 0.76, 14.37, 2.1, brown);
    for (let k = 0; k < 3; k++) {
      B(face + 0.071, 8.16, z + s * (6.58 + 1.86 * k), 0.25, 9.21, 1.41, iron);
      B(face + 0.24, 8.16, z + s * (6.58 + 1.86 * k), 0.15, 8.99, 1.23, glass);
    }
    B(face + 2.66, 5.51, z + s * 4.52, 0.47, 6.26, 0.54, bronze);
    wall(face + 2.66, z + s * 4.52, 0.55, 0.62);
  }
  B(face + 0.15, 7.85, z, 0.43, 4.49, 10.24, glass);
  for (let s of [-1, 1])
    B(face + 0.13, 4.09, z + s * 3.36, 0.28, 3.09, 3.348, glass);
  for (let i = -4; i <= 4; i++)
    B(
      face + 0.43,
      Math.abs(i) > 1 ? 6.39 : 7.91,
      z + i * 1.13,
      0.16,
      Math.abs(i) > 1 ? 7.47 : 4.39,
      0.1,
      iron,
    );
  B(face + 2.11, 8.59, z, 4.75, 0.83, 10.84, trim);
  B(face + 2.11, 9.06, z, 4.81, 0.14, 10.89, bronze);
  sign(
    "NUTECH",
    face + 4.52,
    8.6,
    z,
    4.97,
    0.71,
    "#372d28",
    "transparent",
    pi / 2,
  );
  panel(seal, face + 0.39, 11.61, z, 2.28, 2.28, pi / 2);
}
function garden({ B, C, L, wall, shade, tree, palm, leaves, place, sign }) {
  for (const [x, v, w] of [
    [-22.8, -99.7, 9.2],
    [4, -99.7, 7.2],
    [-29.7, -110, 5.4],
    [7.5, -113, 5.5],
  ]) {
    wall(x, v, w, 2.36);
    shade(x, v, w * 1.38, 4.73);
    B(x, 0.11, v, w, 0.22, 2.36, "#908473");
    B(x, 0.21, v, w - 0.31, 0.09, 2.05, "#554626");
    for (let s of [-1, 1]) {
      B(x, 0.236, v + 1.12 * s, w, 0.104, 0.164, trim);
      for (let i = 0; i < w * 2; i++) {
        let a = x - w / 2 + 0.28 + i * 0.462,
          b = v + s * 0.78;
        leaves(a, 0.433, b, 0.68, 4);
        for (let k = 0; k < 3; k++)
          L(
            a + 0.14 * Math.cos(k * 2),
            0.656 + 0.08 * Math.sin(i * 4 + k),
            b + 0.14 * Math.sin(k * 2),
            0.103,
            0.093,
            0.101,
            k ? "#ed8e22" : "#ffe9ac",
          );
      }
    }
    if (v === -99.7) {
      tree(x, v, 6.1);
      for (let s of [-1, 1]) {
        place("Bench", x + s * w * 0.26, 0.012, v - 1.66, pi);
        wall(x + s * w * 0.26, v - 1.66, 2.25, 0.64);
        shade(x + s * w * 0.26, v - 1.66, 3.5, 1.79);
      }
    } else palm(x, v, 3.02);
  }
  // A raised overlook and retaining walls align with the far end of the quad.
  for (let z of [-96, -122]) {
    B(38, 1.14, z, 17, 2.4, 0.46, "#927c66", 0, 0, 0.145);
    wall(38, z, 17, 0.47);
    for (let h of [0.51, 0.91])
      B(38, 1.35 + h, z, 17.2, 0.068, 0.091, iron, 0, 0, 0.145);
    for (let i = 0; i < 9; i++)
      B(30 + i * 2, 0.59 + i * 0.288, z, 0.081, 1.01, 0.083, iron);
  }
  for (let z of [-115, -101]) {
    place("GardenSeat", 48, 2.6, z, -pi / 2);
    wall(48, z, 0.63, 2.52);
    place("Areca", 48, 2.6, z + 1.85, 0, 1.5);
  }
  for (let s of [-1, 1]) {
    const x = s < 0 ? -32 : 18;
    C(x, 0.61, -96.4, 0.144, 1.22, 0.144, iron);
    C(x, 1.15, -96.4, 0.177, 0.14, 0.177, "#ffcb53");
    wall(x, -96.4, 0.21, 0.21);
  }
}
