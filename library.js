import { hills } from "./prints";
import { level, besideCore } from "./floors";

const pi = Math.PI,
  ink = "#293437",
  ivory = "#f6f4eb",
  brass = "#ba9854",
  moss = "#9faa59",
  teal = "#164c46",
  woodTone = "#af764e",
  blue = "#354670";
export const stairwell = {
  x: -19,
  d: 11.29,
  r: 1.23,
  near: 6.68,
  far: 13.36,
  west: -21.06,
  east: -11.42,
};

export function library({
  B,
  C,
  hit,
  label,
  panel,
  paint,
  wood,
  glass,
  light,
  metal,
  prop,
  zone,
  actions,
  occupy,
  downlight,
}) {
  const { x: sx, d: sd, near, far, west, east } = stairwell;
  const lower = level * 6,
    upper = level * 7;
  let shelfNumber = 0;
  function plant(x, d, i, scale = 1) {
    prop("Areca", x, level * i, d, 0, scale);
    hit(x, d, 0.48 * scale, 0.48 * scale, i, 1.47 * scale);
  }
  function stack(x, d, i, turn = 0) {
    prop(++shelfNumber % 2 ? "StacksA" : "StacksB", x, level * i, d, turn);
    hit(
      x,
      d,
      turn === 0 || turn === pi ? 1.605 : 0.39,
      turn === 0 || turn === pi ? 0.4 : 1.605,
      i,
      2.37,
    );
  }
  function study(x, d, i) {
    const a = i * level;
    prop("StudyTable", x, a, d);
    hit(x, d, 1.65, 1.65, i, 0.97);
    for (const angle of [0, pi * 0.5, pi, pi * 1.5]) {
      let u = x + Math.sin(angle) * 1.035,
        v = d - Math.cos(angle) * 1.035;
      prop("StudyChair", u, a, v, angle + pi);
      hit(u, v, 0.576, 0.58, i, 1);
      // Place readers at the open book, and pairs at selected tables.
      if (angle === 0 || (angle === pi && x < -15))
        occupy(i, u, v, angle, "reading");
    }
  }

  for (const i of [6, 7]) {
    const a = i * level;
    zone(i === 6 ? "library" : "reading");
    // Full perimeter, lift lobby and the central support line.
    for (let s of [-1, 1]) {
      B(23 * s, a + 2.12, 9, 0.282, 4.25, 18, ivory);
      B(22.81 * s, a + 0.11, 9, 0.111, 0.22, 18, ink);
      hit(23 * s, 9, 0.31, 18, i);
      for (let d of [0.061, 17.957]) {
        B(11.5 * s, a + 2.125, d, 23, 4.25, 0.197, ivory);
        B(11.5 * s, a + 0.089, d, 23, 0.178, 0.31, ink);
        hit(11.5 * s, d, 23, 0.31, i);
      }
    }
    for (const x of [-21.12, -11.38, -6.56, 6.56, 12.77, 19.08]) {
      for (const d of [6.68, 13.36]) {
        B(x, a + 2.11, d, 0.5, 4.22, 0.5, ivory);
        B(x, a + 0.147, d, 0.57, 0.294, 0.57, ink);
        B(x, a + 3.94, d, 0.666, 0.581, 0.666, ivory);
        hit(x, d, 0.55, 0.55, i);
      }
    }
    B(0, a + 1.98, 13.53, 5.67, 3.96, 2.22, "#95704e", wood);
    for (let d of [1.6, 4.6, 7.63, 10.65, 13.71, 16.6]) {
      for (let x = -21; x <= 21; x += 3) {
        if (i === 6 && x > west && x < east && d > near && d < far) continue;
        downlight(x, a + 4.004, d);
      }
    }
    if (i === 7) {
      B(0, a + 4.179, 9, 46, 0.21, 18, "#f4f1e7");
      for (let d = 0.6; d < 18; d += 1.2)
        B(0, a + 4.068, d, 46, 0.014, 0.023, "#c5c6c2");
      for (let x = -22; x < 23; x += 1.2)
        B(x, a + 4.068, 9, 0.021, 0.015, 18, "#c5c6c2");
    }
    for (let x = -20; x <= 20; x += 5) {
      if (x === 0) continue;
      B(x, a + 1.985, 0.162, 4.12, 2.52, 0.14, ink);
      B(x, a + 1.985, 0.255, 3.954, 2.348, 0.077, "#ddf1ff", light);
      for (let j = -1; j <= 1; j++)
        B(x + j * 1.01, a + 1.985, 0.33, 0.055, 2.39, 0.085, "#61554a");
      B(x, a + 2.74, 0.32, 4.1, 0.058, 0.096, "#473e35");
      B(x, a + 0.717, 0.304, 4.224, 0.097, 0.508, "#a99781");
      B(x, a + 3.207, 0.32, 4.23, 0.141, 0.246, woodTone, wood);
      if (i === 6) B(x, a + 2.987, 0.393, 4.03, 0.436, 0.049, "#667176");
    }
    // A reader leaving the lift faces the front glazing, so the stacks are
    // to their right. Keep the first sign visible from inside either car.
    for (let k = -16; k <= 16; k++)
      B(k * 0.154, a + 2.07, 0.242, 0.102, 4.093, 0.147, woodTone, wood);
    B(0, a + 2.11, 0.371, 4.321, 2.264, 0.114, teal);
    const board = paint(1536, 768, (c, w, h) => {
      c.fillStyle = "#184a42";
      c.fillRect(0, 0, w, h);
      c.textAlign = "center";
      c.fillStyle = "#efd18a";
      c.font = "bold 76px Arial";
      c.fillText("N U T E C H     /     0" + i, w / 2, 131);
      c.font = "bold 146px Georgia";
      c.fillStyle = "#fff9ed";
      c.fillText(i === 6 ? "Library" : "Quiet reading", w / 2, 359);
      c.fillStyle = "#e6c472";
      c.fillRect(105, 453, w - 210, 5);
      c.fillStyle = "#fff9ed";
      c.font = "bold 69px Arial";
      c.fillText("←  Study tables", 373, 616);
      c.fillText(i === 6 ? "Book stacks  →" : "Reading room  →", 1158, 616);
    });
    panel(0, a + 2.132, 0.441, 4.111, 2.067, board, pi);
    for (let s of [-1, 1]) {
      plant(s * 2.713, 1.064, i, 1.37);
      prop("OliveSofa", s * 4.619, a, 1.533, pi);
      hit(s * 4.619, 1.533, 2.152, 0.886, i, 1);
    }
    // Library wayfinding on the lift-facing wall.
    label(
      0,
      a + 3.66,
      9.688,
      5.39,
      0.357,
      i === 6 ? "06     •     LIBRARY" : "07     •     QUIET READING",
      teal,
      ivory,
    );
    for (const s of [-1, 1]) {
      // The stair core replaces the west plant beside the lifts.
      if (s > 0) plant(s * 3.33, 10.24, i, 1.31);
      B(6.61 * s, a + 2.12, 12.01, 0.36, 4.25, 11.86, "#e9e8d7");
      hit(6.61 * s, 12.01, 0.37, 11.9, i);
      B(6.61 * s, a + 2.07, 1.31, 0.36, 4.12, 2.64, "#e4e5cc");
      hit(6.61 * s, 1.31, 0.37, 2.64, i);
      B(6.61 * s, a + 3.537, 4.37, 0.376, 1.12, 3.66, ivory);
      for (let d of [2.619, 6.037])
        B(6.61 * s, a + 1.501, d, 0.38, 2.99, 0.079, ink);
      label(
        6.396 * s,
        a + 3.365,
        4.33,
        3.09,
        0.46,
        s === 1 ? "Study tables" : i === 6 ? "Library" : "Reading room",
        teal,
        ivory,
        (-s * pi) / 2,
      );
    }
    for (let x of [
      -21.86, -20.266, -18.672, -17.078, -15.484, -13.89, -12.296, -10.702,
      -9.108,
    ])
      stack(x, 17.618, i);
    for (let d of [2.32, 3.92, 5.52, 14.62, 16.22]) stack(-22.54, d, i, pi / 2);
    // Study wing. Its glass partition keeps the entrance legible from the lift.
    zone("study" + i);
    for (let x of [10.25, 15.45, 20.52]) {
      for (let d of [4.226, 11.161]) study(x, d, i);
      for (let offset of [-1, 1]) stack(x + offset * 0.797, 17.616, i);
    }
    for (let x of [12.785, 19.03]) {
      plant(x, 7.41, i, 1.27);
      plant(x, 14.11, i, 1.27);
    }
    B(15.45, a + 3.287, 17.59, 12.98, 0.762, 0.29, "#636f4f");
    label(
      15.45,
      a + 3.307,
      17.42,
      10.64,
      0.596,
      i === 6 ? "REFERENCE  COLLECTION" : "SILENT  STUDY",
      null,
      ivory,
    );
    actions.push({
      name: "Open study notes",
      x: 15,
      d: 8,
      r: 10,
      i,
      run() {
        return "Study notes   ·   Signals and systems";
      },
    });
  }

  zone("library");
  // The upper gallery wraps around a real opening above the reading lounge.
  for (const [x, d, w, l] of [
    [0, near / 2, 46, near],
    [0, (18 + far) / 2, 46, 18 - far],
    [(-23 + west) / 2, 10.02, 23 + west, far - near],
    [(23 + east) / 2, 10.02, 23 - east, far - near],
  ]) {
    const tint = x < 0 ? "#c2c88a" : "#eeeee5";
    besideCore(x, d, w, l, (x, d, w, l) => {
      B(x, upper - 0.089, d, w, 0.171, l, "#ece8de");
      B(x, upper - 0.201, d, w, 0.066, l, tint);
    });
  }
  B(
    (west + east) / 2,
    upper + 4.029,
    10.02,
    east - west,
    0.092,
    far - near,
    moss,
  );
  for (const x of [-19.25, -16.17, -13.09]) {
    for (const d of [7.79, 10.31, 12.82]) downlight(x, upper + 3.953, d);
  }
  for (const [x, d, length, turn] of [
    [(west + east) / 2, near, east - west, 0],
    [(west - 18.82) / 2, far, -18.82 - west, 0],
    [(east - 17.02) / 2, far, east + 17.02, 0],
    [west, (near + far) / 2, far - near, pi / 2],
    [east, (near + far) / 2, far - near, pi / 2],
  ]) {
    const side = turn !== 0,
      n = Math.ceil(length / 2.4);
    B(
      x,
      upper - 0.051,
      d,
      side ? 0.205 : length,
      0.677,
      side ? length : 0.205,
      "#d7c49b",
    );
    B(
      x,
      upper + 0.333,
      d,
      side ? 0.207 : length,
      0.097,
      side ? length : 0.207,
      woodTone,
      wood,
    );
    B(
      x,
      upper + 1.022,
      d,
      side ? 0.127 : length,
      0.097,
      side ? length : 0.127,
      "#674635",
      wood,
    );
    for (let j = 0; j < n; j++) {
      const v = ((j + 0.5) * length) / n - length / 2;
      prop(
        "Screen",
        x + (side ? 0 : v),
        upper + 0.372,
        d + (side ? v : 0),
        turn,
        [length / (n * 2.4), 1, 1],
      );
    }
    hit(x, d, side ? 0.19 : length, side ? length : 0.19, 7, 1.1, false);
  }
  hit(
    (west + east) / 2,
    (near + far) / 2,
    east - west,
    far - near,
    7,
    1,
    false,
  );
  B(-22.791, lower + 2.194, 9.697, 0.139, 2.381, 4.164, ink);
  panel(-22.714, lower + 2.194, 9.697, 4.027, 2.267, hills(paint), pi / 2);
  prop("Spiral", sx, lower, sd);
  hit(sx, sd, 3.38, 3.38, 6, 4.25);
  label(
    -14.2,
    upper - 0.071,
    far - 0.113,
    5.35,
    0.407,
    "R E A D    •    E X P L O R E",
    null,
    ink,
  );
  for (let s of [-1, 1]) {
    prop("OliveSofa", -15.23, lower, 7.943 + 1.49 * s, s === 1 ? 0 : pi);
    occupy(6, -15.23 + 0.576 * s, 7.943 + 1.41 * s, s === 1 ? pi : 0, "lounge");
    hit(-15.23, 7.943 + 1.49 * s, 2.16, 0.87, 6, 0.99);
  }
  prop("BookTable", -15.23, lower, 7.943);
  hit(-15.23, 7.943, 1.486, 0.691, 6, 0.55);
  prop("OliveSofa", -19.676, lower, 3.86, pi / 2);
  hit(-19.676, 3.86, 0.915, 2.161, 6, 1);
  prop("BookTable", -18.252, lower, 3.856, pi / 2);
  hit(-18.252, 3.856, 0.696, 1.491, 6, 0.611);
  for (let x of [-16.05, -14.45, -12.85]) stack(x, 13.98, 6);
  for (let [x, d] of [
    [-11.38, 7.34],
    [-21.04, 5.92],
    [-17.5, 1.13],
    [-9.1, 15.19],
    [-15.81, 13.12],
  ])
    plant(x, d, 6, 1.14);
  B(-9.088, lower + 0.574, 10.99, 1.211, 1.144, 4.76, "#b3b566");
  B(-9.088, lower + 1.183, 10.99, 1.342, 0.102, 4.89, woodTone, wood);
  B(-9.088, lower + 0.122, 10.99, 1.231, 0.204, 4.769, ink);
  hit(-9.088, 10.99, 1.342, 4.89, 6, 1.276);
  label(
    -9.725,
    lower + 0.696,
    11.096,
    4.006,
    0.512,
    "Circulation",
    teal,
    ivory,
    -pi / 2,
  );
  prop("StudyChair", -7.793, lower, 10.827, -pi / 2);
  hit(-7.793, 10.827, 0.65, 0.56, 6, 1);
  B(-9.113, lower + 1.491, 11.97, 0.071, 0.431, 0.695, ink);
  C(-9.114, lower + 1.314, 11.97, 0.122, 0.146, 0.121, ink, metal);
  B(-14.85, lower + 3.48, 17.68, 13.71, 0.899, 0.211, "#869945");
  label(
    -14.85,
    lower + 3.47,
    17.542,
    9.1,
    0.743,
    "NUTECH   LIBRARY",
    null,
    ivory,
  );
  for (let x of [-11.77, -16.31, -21.06]) {
    C(x, lower + 3.86, 3.54, 0.038, 0.532, 0.038, brass);
    C(x, lower + 3.592, 3.54, 1.082, 0.079, 1.082, ivory);
    C(x, lower + 3.55, 3.54, 0.978, 0.017, 0.978, "#fff3d4", light);
  }
  zone("reading");
  for (const [x, d] of [
    [-17.1, 3.79],
    [-12.569, 3.696],
    [-9.304, 9.36],
  ])
    study(x, d, 7);
  for (let d of [8.13, 9.73, 11.33]) stack(-7.034, d, 7, -pi / 2);
  for (let [x, d] of [
    [-11.38, 5.934],
    [-21.29, 6.06],
    [-21.164, 14.18],
    [-10.634, 13.11],
  ])
    plant(x, d, 7, 1.18);
  label(
    -14.85,
    upper + 3.359,
    17.69,
    9.98,
    0.598,
    "LIBRARY    /    QUIET READING",
    teal,
    ivory,
  );
  B(-15.14, upper + 3.47, 6.636, 10.08, 0.186, 0.127, woodTone, wood);
  for (let i = 0; i < 5; i++) {
    let x = -19.1 + i * 1.97;
    B(x, upper + 1.76, 6.661, 1.9, 3.224, 0.041, "#bfdfef", glass);
    B(x - 0.966, upper + 1.74, 6.643, 0.059, 3.371, 0.061, ink);
  }

  const books = [
    "Computer Networks",
    "Fundamentals of Physics",
    "The Art of Computer Programming",
    "Linear Algebra",
    "Engineering Mechanics",
  ];
  let selected = 0;
  for (let i of [6, 7])
    actions.push({
      name: "Browse books",
      x: -17.2,
      d: 13.61,
      r: 7.2,
      i,
      run() {
        return "On the shelf · " + books[selected++ % books.length];
      },
    });
}
