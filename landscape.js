import { medians, groundHeight, bounds } from "./layout";

export function landscape({
  B,
  C,
  L,
  panel,
  seal,
  leaves,
  rand,
  pick,
  shade,
  tree,
  palm,
  lamp,
  wall,
  place,
  iron,
  sign,
}) {
  const pi = Math.PI,
    granite = "#b0a18a",
    stone = "#e9daba";
  for (const [x, z, w, d] of medians) {
    B(x, 2.71, z, w, 0.246, d, granite);
    wall(x, z, w, d);
    B(x, 2.84, z, w - 0.29, 0.064, d - 0.27, "#696638");
    for (let i = 0; i < w; i++) leaves(x - w / 2 + i + 0.61, 3.18, z, 1.22, 7);
    lamp(x, z);
  }
  // Friendship Park. Radial paths, mature shade trees and a round central bed.
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4;
    B(
      12 + sin(a) * 14,
      2.604,
      6 + cos(a) * 14,
      2.29,
      0.021,
      23.4,
      granite,
      0,
      a,
    );
    for (let r of [9, 17, 24]) {
      const u = 12 + sin(a + 0.36) * r,
        v = 6 + cos(a + 0.36) * r;
      if (r < 10) palm(u, v, 3.55 + rand() * 1.5);
      else tree(u, v, 6 + rand() * 5);
    }
    const x = 12 + sin(a + 0.42) * 7,
      z = 6 + cos(a + 0.42) * 7;
    place("Bench", x, 2.62, z, a + 0.42 + pi);
    wall(x, z, 1.87, 1.61);
    shade(x, z, 3.9, 2.73, 2.629);
  }
  C(12, 2.552, 6, 12, 0.19, 12, granite);
  C(12, 2.884, 6, 5.75, 0.59, 5.75, stone);
  C(12, 3.141, 6, 5.41, 0.155, 5.41, "#527330");
  wall(12, 6, 5.4, 5.4);
  tree(12, 6, 11.74);
  for (let i = 0; i < 36; i++)
    leaves(12 + 2.45 * sin(i * 0.174), 3.36, 6 + 2.45 * cos(i * 0.174), 1.1, 7);

  for (const s of [-1, 1]) {
    const v = -35 + s * 9.14;
    for (let x = -90; x <= 88; x += 1.5) {
      if ((x > -60 && x < -44) || (x > 50 && x < 73)) continue;
      B(x, 2.641, v, 1.493, 0.163, 0.264, "#aca492");
    }
    for (let x of [-84, -68, -41, -18, -2, 21, 45, 78]) {
      if (s < 0 && x > -42 && x < 45) continue;
      tree(x + rand() * 3, v + s * 3.8, 6 + rand() * 4);
    }
    for (let x of [-87, -62, -41, 12, 46, 81]) lamp(x, v + s * 0.54);
  }
  for (let i = 0; i < 14; i++) {
    const x = -38 + 6.4 * i;
    tree(x, -59 - (i % 2) * 1.45, 7 + rand() * 3);
    if (!(i % 3)) {
      place("Bench", x, 2.61, -47, 0);
      wall(x, -47, 2.24, 0.7);
    }
    for (let j = 0; j < 3; j++) leaves(x + j * 1.94, 2.97, -46.18, 1.74, 8);
  }
  for (const [x, z] of [
    [-45, -89],
    [-45, -65],
    [-42, -90],
    [-42, -64],
  ])
    palm(x, z, 2.85);
  // Flag lawn on the inside of the turn towards the academic courtyard.
  for (let i = -2; i <= 2; i++) {
    const x = -30 + i * 3.1,
      z = -51.63,
      y = groundHeight(x, z);
    B(x, y + 0.24, z, 0.72, 0.48, 0.72, granite);
    C(x, y + 4.42, z, 0.078, 8.7, 0.078, "#dadbdc");
    L(x, y + 8.83, z, 0.18, 0.18, 0.18, "#e2b363");
    B(
      x + 1.32,
      y + 7.65,
      z,
      2.59,
      1.58,
      0.048,
      ["#ce8254", "#0b568c", "#136649", "#008587", "#b74236"][i + 2],
    );
    panel(seal, x + 1.25, y + 7.65, z + 0.031, 1.09, 1.09);
    wall(x, z, 0.74, 0.74);
  }
  B(-30, 3.438, -49.16, 13.63, 1.54, 0.57, "#646254");
  wall(-30, -49.16, 13.63, 0.64);
  sign(
    "NATIONAL UNIVERSITY OF TECHNOLOGY",
    -30,
    3.51,
    -48.858,
    12.63,
    0.73,
    "#ffefd1",
    "transparent",
  );

  // The stone arch and marigolds by the tower.
  for (const x of [60, 64, 68]) {
    B(x, 4.1, -55, 0.59, 3.11, 0.68, stone);
    wall(x, -55, 0.62, 0.69);
  }
  B(64, 5.51, -55, 8.66, 0.68, 0.75, stone);
  for (const x of [60, 64, 68]) panel(seal, x, 5.53, -54.61, 0.83, 0.83);
  for (let i = 0; i < 56; i++) {
    const x = 60 + rand() * 8,
      z = -54 + rand() * 1.37;
    leaves(x, 2.963, z, 0.83, 3);
    for (let j = 0; j < 3; j++)
      L(
        x + rand() * 0.31,
        3.19 + rand() * 0.27,
        z + rand() * 0.25,
        0.142,
        0.125,
        0.142,
        pick(["#ff901f", "#ffbd33", "#fac724"]),
      );
  }
  // Long lines of trees at the boundary, with occasional lower plantings.
  for (let x = -86; x < 95; x += 7.28) {
    for (let z of [45, -159])
      tree(x + rand() * 3, z + rand() * 2, 8 + rand() * 7);
    if (x < -65)
      for (let z = -132; z < -52; z += 12)
        tree(x, z + rand() * 3, 7 + rand() * 5);
  }
  for (let z = -146; z < 41; z += 8.1) {
    if (z < -48 || z > -21) tree(-94 + rand() * 3, z, 8 + rand() * 6);
    tree(93 + rand() * 2, z, 9 + rand() * 5);
  }
  for (let x = -34; x < 44; x += 14) palm(x, -19, 4 + rand() * 1.6);
  for (let z of [-130, -115, -99, -61, -53]) lamp(-60, z);
  for (let z of [-143, -99, -88, -56, -14, 12]) lamp(70, z);
  for (const [x, z, w, d] of [
    [-2, bounds.back, 191, 0.51],
    [-2, bounds.front, 191, 0.51],
    [bounds.right, -56, 0.51, 208],
  ]) {
    B(x, 1.3, z, w, 4.76, d, "#ac8d72");
    B(x, 3.69, z, w + 0.17, 0.16, d + 0.12, stone);
  }
  // Distant foothills behind the treeline.
  for (let i = 0; i < 32; i++) {
    L(
      191 * cos(i * 0.196),
      -7,
      -62 + 183 * sin(i * 0.196),
      76,
      28 + rand() * 23,
      63,
      "#789693",
      0,
      i,
    );
  }
}
const { sin, cos } = Math;
