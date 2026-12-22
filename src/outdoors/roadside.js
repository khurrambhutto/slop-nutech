import { groundHeight } from "./layout";

// Details from the walking tour of the campus: clipped hedges and conifers
// along the main walk, tall blue direction boards, shaded parking with its
// signs, the red hydrant and the bright benches facing the Academic Block.
export function roadside({ B, C, L, wall, shade, place, leaves, panel, paint, rand }) {
  const pi = Math.PI,
    galvanised = "#b9bfc1",
    kerb = "#c9c2b4";

  function conifer(x, z, h) {
    const y = groundHeight(x, z);
    wall(x, z, 0.5, 0.5);
    shade(x, z, h * 0.8, h * 0.8, y + 0.025);
    C(x, y + h * 0.2, z, 0.17, h * 0.42, 0.17, "#7a5d43");
    for (let k = 0; k < 7; k++) {
      const t = k / 6,
        r = h * 0.25 * (1 - t) + 0.12;
      for (let j = 0; j < 5 - Math.floor(t * 3); j++) {
        const a = j * 2.4 + k;
        leaves(
          x + Math.sin(a) * r * 0.55,
          y + h * (0.27 + t * 0.66),
          z + Math.cos(a) * r * 0.55,
          r * 1.5 + 0.3,
          3,
        );
      }
    }
  }
  for (const [x, z, h] of [
    [-86, -47.6, 4.6], [-80, -48.4, 5.4], [-74, -47.4, 4.9], [-66, -48.2, 5.6],
    [-88, -22, 4.8], [-78, -21.4, 5.5], [-70, -22.2, 4.7],
    [-36, -21.4, 5.2], [-24, -21.8, 4.6], [-8, -21.4, 5.6],
    [25, -48.2, 5.2], [33, -48.8, 4.6], [42, -48.1, 5.5], [81, -48, 5],
  ])
    conifer(x, z, h);

  // Clipped yellow-green balls and low hedges between them.
  const clipped = ["#7f9a33", "#6d8a2e", "#8da63c"];
  function ball(x, z, s) {
    const y = groundHeight(x, z);
    C(x, y + s * 0.3, z, 0.09, s * 0.7, 0.09, "#6e573f");
    L(x, y + s * 0.92, z, s, s, s, clipped[Math.floor(rand() * 3)], rand(), rand());
    leaves(x, y + s * 0.95, z, s * 1.05, 6);
  }
  for (const s of [-1, 1])
    for (let x = -88; x < 88; x += 4.4) {
      if ((x > -61 && x < -43) || (x > 49 && x < 74)) continue;
      ball(x, -35 + s * 10.3, 0.8 + rand() * 0.35);
    }
  function hedge(x, z, w, d) {
    const y = groundHeight(x, z);
    B(x, y + 0.36, z, w, 0.7, d, "#48631f");
    B(x, y + 0.72, z, w - 0.08, 0.05, d - 0.08, "#67832b");
    const along = w > d ? w : d;
    for (let i = 0.35; i < along; i += 0.62) {
      const u = i - along / 2;
      leaves(w > d ? x + u : x, y + 0.66, w > d ? z : z + u, 0.62, 4);
      for (const s of [-1, 1])
        leaves(w > d ? x + u : x + s * d * 0.5, y + 0.36, w > d ? z + s * d * 0.5 : z + u, 0.7, 5);
    }
    wall(x, z, w, d);
    shade(x, z, w * 1.15 + 0.6, d + 1.4, y + 0.026);
  }
  hedge(-10.2, -106.4, 3.9, 1.3);
  hedge(-1, -106.4, 4.8, 1.3);
  hedge(-26, -106, 4.6, 1.2);
  hedge(17, -107.9, 5, 1.2);

  // Tall, narrow boards with the seal over a list of places.
  const board = paint(256, 1024, (c) => {
    c.fillStyle = "#0f6bb8";
    c.fillRect(0, 0, 256, 1024);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 7;
    c.strokeRect(10, 10, 236, 492);
    c.strokeRect(10, 522, 236, 492);
    c.textAlign = "center";
    for (const [top, lines] of [
      [0, ["NUTECH", "Academic", "Labs", "Library", "↑"]],
      [512, ["CTTI", "Admin", "Auditorium", "Parking", "→"]],
    ]) {
      lines.forEach((line, i) => {
        c.fillStyle = "#fff";
        c.font = (i ? "600 " : "bold ") + (i ? 43 : 52) + "px Arial";
        c.fillText(line, 128, top + 92 + i * 88, 214);
      });
    }
  });
  for (const [x, z] of [[-73.4, -36.6], [-14.6, -36.6], [31, -36.6]]) {
    const y = groundHeight(x, z);
    B(x, y + 2.25, z, 0.14, 4.1, 1.12, "#0c5a9d");
    for (const s of [-1, 1]) panel(board, x + s * 0.08, y + 2.35, z, 1.04, 3.8, (s * pi) / 2);
    wall(x, z, 0.3, 1.2);
  }

  // Tensile shades over the parking row behind the Labs Block.
  function parking(x, z, bays) {
    const w = 5.4,
      span = 2.9 * bays,
      y = groundHeight(x, z);
    for (let i = 0; i <= bays; i += 2) {
      const v = z - span / 2 + (i * span) / bays;
      C(x - w / 2, y + 1.55, v, 0.13, 3.1, 0.13, galvanised);
      wall(x - w / 2, v, 0.2, 0.2);
      for (let j = 0; j < 5; j++) {
        const a = j / 5;
        B(
          x - w / 2 + (j + 0.5) * (w / 5), y + 3 + 0.62 * Math.sin((a + 0.1) * pi), v,
          w / 5 + 0.05, 0.07, 0.07, galvanised, 0, 0, 0.36 * Math.cos((a + 0.1) * pi),
        );
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = (j + 0.5) / 7;
      B(
        x - w / 2 + a * w, y + 3.07 + 0.62 * Math.sin(a * pi), z,
        w / 7 + 0.07, 0.035, span + 0.5, "#efe9d9", 0, 0, 0.36 * Math.cos(a * pi),
      );
    }
  }
  parking(-60.6, -138.75, 5);
  for (const [z, tint] of [[-143.1, "#7d868f"], [-131.6, "#b8262c"]]) {
    place("Saloon", -58, 0.008, z, -pi / 2, 1, tint);
    wall(-58, z, 4.55, 1.97);
    shade(-58, z, 6.5, 3.6);
  }

  function post(x, z, draw, w, h, turn = 0) {
    const y = groundHeight(x, z);
    C(x, y + 1.35, z, 0.075, 2.7, 0.075, galvanised);
    C(x, y + 0.1, z, 0.95, 0.2, 0.95, kerb);
    const map = paint(256, Math.round((256 * h) / w), draw),
      nx = Math.sin(turn) * 0.05,
      nz = Math.cos(turn) * 0.05;
    for (const s of [-1, 1])
      panel(map, x + s * nx, y + 2.4, z + s * nz, w, h, turn + (s < 0 ? pi : 0));
    wall(x, z, 0.6, 0.6);
  }
  const letterP = (c, w, h) => {
    c.fillStyle = "#1463b5";
    c.fillRect(0, 0, 256, 340);
    c.strokeStyle = c.fillStyle = "#fff";
    c.lineWidth = 8;
    c.strokeRect(10, 10, 236, 320);
    c.textAlign = "center";
    c.font = "bold 210px Arial";
    c.fillText("P", 128, 215);
    c.font = "bold 58px Arial";
    c.fillText("←  →", 128, 296);
  };
  const limit = (c) => {
    for (const [r, col] of [[126, "#d3222a"], [98, "#fff"]]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(128, 128, r, 0, 2 * pi);
      c.fill();
    }
    c.fillStyle = "#16191c";
    c.textAlign = "center";
    c.font = "bold 126px Arial";
    c.fillText("30", 128, 173);
  };
  post(-54.6, -128, letterP, 0.62, 0.82);
  post(-59.8, -60, letterP, 0.62, 0.82);
  post(-60.2, -26.4, limit, 0.72, 0.72, pi / 2);
  post(-90, -26.6, limit, 0.72, 0.72, pi / 2);

  // Pillar hydrant with its two outlets and a wheel.
  for (const [x, z] of [[-17.6, -110.7], [19.5, -98]]) {
    const y = groundHeight(x, z),
      red = "#cf1f22";
    C(x, y + 0.05, z, 0.62, 0.1, 0.62, "#8f1518");
    C(x, y + 0.65, z, 0.2, 1.2, 0.2, red);
    L(x, y + 1.3, z, 0.32, 0.3, 0.32, red);
    C(x, y + 1.52, z, 0.08, 0.26, 0.08, "#8f1518");
    C(x, y + 1.64, z, 0.4, 0.04, 0.4, red);
    for (const s of [-1, 1]) {
      C(x + s * 0.2, y + 1.02, z, 0.15, 0.3, 0.15, red, 0, 0, pi / 2);
      C(x + s * 0.36, y + 1.02, z, 0.2, 0.07, 0.2, "#e7c65a", 0, 0, pi / 2);
    }
    wall(x, z, 0.6, 0.6);
    shade(x, z, 1.7, 1.7, y + 0.03);
  }

  // Red, orange and yellow benches under the auditorium's side wall.
  ["#d92c26", "#ee6a23", "#d92c26", "#f0b429", "#ee6a23", "#d92c26"].forEach((color, i) => {
    const x = -20 + i * 2.45,
      z = -93.2,
      y = groundHeight(x, z);
    B(x, y + 0.44, z, 1.9, 0.07, 0.5, color);
    B(x, y + 0.75, z + 0.24, 1.9, 0.4, 0.06, color);
    for (const s of [-1, 1]) B(x + s * 0.8, y + 0.21, z, 0.08, 0.42, 0.46, "#3c3f43");
    wall(x, z, 1.9, 0.56);
    shade(x, z, 2.6, 1.3, y + 0.03);
  });
}
