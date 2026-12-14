import * as T from "three";

const pi = Math.PI;
const linen = "#f8ead6",
  oak = "#c99868",
  dark = "#39231c",
  bronze = "#785338",
  black = "#242328",
  brass = "#edbb68",
  rail = "#634024",
  ivory = "#fff7ec";
// The audience and the chair geometry share these exact seat centres.
export const seats = [];
for (let row = 0; row < 12; row++)
  for (let side of [-1, 1])
    for (let j = 0; j < 14; j++)
      seats.push({
        row,
        u: side * (1.424 + j * 0.627),
        d: 4.6 + (row + 0.5) * 1.01,
        y: -0.16 * (row + 0.5),
      });
for (let row = 0; row < 3; row++)
  for (let side of [-1, 1])
    for (let j = 0; j < 10; j++)
      seats.push({
        row,
        u: side * (3.775 + j * 0.661),
        d: 1.186 + row * 1.12,
        y: 3.808 + (2 - row) * 0.32,
        balcony: true,
      });
function slide(paint, k) {
  return paint(2048, 1152, (c, w, h) => {
    const wash = c.createLinearGradient(0, 0, w, h);
    const [a, b] = [
      ["#07294b", "#116662"],
      ["#371637", "#993c4b"],
      ["#dcebe2", "#b8d6db"],
    ][k];
    wash.addColorStop(0, a);
    wash.addColorStop(1, b);
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(1782, 547);
    for (let i = 0; i < 38; i++) {
      c.rotate(0.071);
      c.strokeStyle = k === 2 ? "#196b7135" : "#9de1d646";
      c.lineWidth = 3;
      c.beginPath();
      for (let j = 0; j <= 12; j++) {
        const t = (j * pi) / 6,
          r = (j % 2 ? 306 : 477) + i * 5.52;
        c.lineTo(r * Math.cos(t), r * Math.sin(t));
      }
      c.stroke();
    }
    c.restore();
    const text = k === 2 ? "#123238" : "#fcf5e8",
      accent = k === 2 ? "#10524b" : "#ffda83";
    c.fillStyle = accent;
    c.fillRect(124, 135, 108, 12);
    c.font = "bold 46px Arial";
    c.fillText("NATIONAL UNIVERSITY OF TECHNOLOGY", 125, 236);
    c.font = "bold 159px Georgia";
    c.fillStyle = text;
    c.fillText(["Welcome to", "Annual", "Engineering"][k], 117, 525, 1320);
    c.fillText(["NUTECH", "Convocation", "Showcase"][k], 117, 711, 1340);
    c.font = "58px Arial";
    c.fillStyle = accent;
    c.fillText(
      [
        "Student orientation",
        "Celebrating our graduates",
        "Student design projects",
      ][k],
      126,
      852,
    );
    c.fillStyle = text;
    c.globalAlpha = 0.72;
    c.fillRect(125, 937, w - 250, 3);
    c.font = "bold 36px Arial";
    c.fillText("I S L A M A B A D", 128, 1028);
    c.textAlign = "right";
    c.fillText("UNIVERSITY FOR INDUSTRY", w - 126, 1028);
  });
}
export function makeTheatre({
  B,
  C,
  block,
  place,
  panel,
  sign,
  paint,
  badge,
  parent,
}) {
  // Platform, twelve individually modelled risers and a continuous walking slope.
  B(0, -0.105, 2.3, 22.93, 0.21, 4.6, ivory, "carpet");
  for (let row = 0; row < 12; row++) {
    const d = 4.6 + (row + 0.5) * 1.01,
      y = -0.16 * (row + 0.5);
    B(0, y - 0.142, d, 22.93, 0.274, 1.01, ivory, "carpet");
    for (let side of [-1, 1]) {
      B(side * 10.733, y + 0.009, d + 0.474, 1.428, 0.028, 0.054, brass);
      B(side * 0.522, y + 0.005, d + 0.474, 1.043, 0.026, 0.054, bronze);
      B(
        side * 0.873,
        y + 0.022,
        d + 0.482,
        0.204,
        0.024,
        0.032,
        "#ffe4a6",
        "lamp",
      );
    }
  }
  for (const { row, u, y, d } of seats) {
    place(
      row < 5 ? "TheatreRed" : "TheatreBlue",
      u,
      y,
      d,
      pi,
      1,
      row % 3 === 0 ? "#ebeeee" : "#ffffff",
    );
  }
  for (let s of [-1, 1]) block(s * 5.504, 10.67, 8.811, 12.02, 1.1);
  B(0, -2.038, 19.467, 22.93, 0.236, 5.574, ivory, "carpet");
  for (let s of [-1, 1]) {
    for (let u of [2.57, 5.198, 7.826]) {
      place("FrontRow", u * s, -1.92, 17.64, pi);
      place("TeaTable", u * s, -1.92, 18.77, pi);
      block(u * s, 17.64, 2.14, 0.92, 1);
      block(u * s, 18.77, 1.52, 0.684, 0.52);
      B(u * s, -1.913, 17.694, 2.099, 0.009, 0.807, "#6c5a4a");
    }
    B(s * 10.29, -1.211, 21.393, 2.05, 1.43, 1.52, "#dcbb85", "wood");
    for (let i = 0; i < 7; i++) {
      const h = ((i + 1) * 1.08) / 7,
        d = 20.57 + ((i + 0.5) * 1.55) / 7;
      B(s * 8.68, -1.92 + h / 2, d, 2.22, h, 1.55 / 7, "#946238", "wood");
      B(s * 8.68, -1.919 + h, d - 0.08, 2.213, 0.016, 0.049, brass);
    }
    block(s * 10.671, 21.34, 1.77, 1.565, 1.11);
  }
  B(0, -1.38, 24.996, 22.91, 1.08, 5.76, "#995334", "wood");
  for (let j = 0; j < 28; j++)
    B(0, -0.837, 22.17 + 0.21 * j, 22.65, 0.012, 0.015, bronze);
  for (let i = -13; i <= 13; i++) {
    B(i * 0.776, -1.382, 22.063, 0.753, 0.923, 0.08, "#7c4728", "wood");
  }
  B(0, -0.845, 22.072, 20.897, 0.105, 0.197, rail, "wood");
  B(0, -0.916, 22.011, 20.894, 0.047, 0.098, brass);
  // Planter separating the stage apron from the front row.
  B(0, -1.793, 21.879, 14.873, 0.271, 0.489, bronze, "wood");
  block(0, 21.86, 14.87, 0.54, 0.46);
  for (let j = -53; j <= 53; j++) {
    const u = j * 0.137;
    for (let s of [-1, 1]) {
      const h = -1.575 + Math.sin(2.176 * j + s) * 0.051;
      B(
        u,
        h,
        21.82 + 0.127 * s,
        0.179,
        0.337,
        0.11,
        j % 4 ? "#597237" : "#374f2c",
        "plaster",
        j,
        0.48 * s,
        0.23 * j,
      );
      C(
        u,
        h + 0.133,
        21.82 + 0.127 * s,
        0.157,
        0.135,
        0.151,
        j % 7 === 0 ? ivory : j % 3 === 0 ? "#ed9834" : "#efc543",
      );
    }
  }
  B(0, 4.533, 27.701, 22.96, 11.3, 0.43, "#492c23", "wood");
  block(0, 27.652, 23, 0.42);
  B(0, 4.142, 27.247, 15.15, 10.765, 0.618, "#522d20", "wood");
  for (let i = -44; i <= 44; i++)
    B(
      i * 0.166,
      4.254,
      26.898,
      0.141,
      10.481,
      0.113,
      i % 3 ? "#683820" : "#553222",
      "wood",
    );
  B(0, 4.535, 26.696, 13.533, 7.771, 0.46, black);
  B(0, 4.54, 26.42, 13.233, 7.519, 0.131, "#140d10");
  block(0, 26.609, 15.12, 1.05);
  const pages = [0, 1, 2].map((k) => slide(paint, k));
  const display = panel(0, 4.54, 26.347, 13.06, 7.346, pages[0]);
  display.material.transparent = false;
  for (let i = 0; i < 9; i++) {
    const u = (i - 4) * 1.484;
    B(u, -0.33, 26.693, 1.441, 1.015, 0.53, "#723d25", "wood");
    B(u, -0.33, 26.398, 1.264, 0.766, 0.083, "#48271f");
    B(u, -0.33, 26.339, 1.179, 0.667, 0.046, "#25272c");
  }
  place("Lectern", -5.67, -0.829, 23.698, 0, 0.918);
  panel(-5.67, -0.226, 23.426, 0.438, 0.438, badge);
  block(-5.67, 23.69, 1.134, 0.94, 1.6);
  B(5.57, -0.285, 24.191, 1.806, 1.083, 0.816, "#6d3a25", "wood");
  B(5.57, 0.294, 24.191, 1.824, 0.094, 0.836, bronze, "wood");
  panel(5.57, -0.303, 23.76, 0.484, 0.484, badge);
  block(5.57, 24.191, 1.82, 0.869, 1.32);

  function curtain(side) {
    const mesh = new T.PlaneGeometry(3.879, 10.74, 172, 9);
    const position = mesh.attributes.position;
    const colors = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i);
      const phase = x * 20 + 0.079 * y;
      const depth = 0.156 * Math.sin(phase) + 0.036 * Math.cos(phase * 2);
      position.setZ(i, depth);
      position.setX(i, x * (1 - y * 0.004));
      const light =
        0.724 +
        0.159 * Math.sin(phase) +
        0.09 * Math.cos(phase) +
        (0.1 * y) / 5.37;
      colors.push(light, light * 0.88, light * 0.665);
    }
    mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const drape = new T.Mesh(
      mesh,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
    drape.position.set(side * 9.349, 4.558, -25.94);
    parent.add(drape);
    block(side * 9.349, 26.249, 3.96, 1.41);
  }
  for (let s of [-1, 1]) {
    curtain(s);
    B(10.967 * s, 4.622, 25.502, 0.588, 10.84, 1.44, bronze, "wood");
    for (let j = 0; j < 5; j++) {
      const h = 7.817 - j * 0.479;
      B(
        s * 10.556,
        h,
        23.172,
        0.672,
        0.455,
        0.756,
        black,
        "plaster",
        0,
        0.151 - j * 0.063,
      );
      B(s * 10.556, h, 22.761, 0.593, 0.376, 0.032, "#39393b");
    }
    B(s * 10.556, 8.786, 23.306, 0.041, 2.11, 0.044, black);
    place("Areca", s * 7.963, -0.83, 24.158, 0, 1.552);
    block(s * 7.963, 24.158, 0.93, 0.87, 2.15);
  }
  for (let y of [9.41, 9.735, 10.067]) {
    B(0, y, 25.57, 22.65, 0.335, 0.647, bronze, "wood");
    B(0, y - 0.11, 25.234, 22.56, 0.07, 0.13, brass);
  }
  for (let i = -55; i <= 55; i++)
    B(
      i * 0.197,
      9.21 + 0.065 * Math.cos(i * 0.78),
      25.446,
      0.177,
      0.645,
      0.433,
      i % 2 ? "#d9b17a" : "#edcd85",
      "plaster",
      0.09 * i,
    );

  // Linen acoustic panels and the irregular diamond wall installations.
  for (let s of [-1, 1]) {
    for (const [d, l] of [
      [9.01, 18.02],
      [24.813, 6.39],
    ]) {
      B(11.478 * s, 4.275, d, 0.257, 13.418, l, linen);
      block(11.472 * s, d, 0.251, l);
      for (let j = 0; j < l / 0.236; j++) {
        const v = d - l / 2 + 0.139 + j * 0.236;
        B(11.323 * s, 4.421, v, 0.041, 12.832, 0.014, "#d9bd98");
      }
    }
    for (const d of [2.39, 6.04, 9.69, 13.34, 16.99, 21.786, 25.034]) {
      B(s * 11.205, 4.336, d, 0.322, 12.664, 0.447, oak, "wood");
      B(s * 11.031, 4.411, d, 0.036, 12.544, 0.032, brass);
    }
    B(11.478 * s, 6.353, 19.82, 0.257, 8.947, 3.61, linen);
    B(11.323 * s, 1.867, 19.82, 0.43, 0.465, 3.75, bronze, "wood");
    sign(
      s * 11.06,
      1.862,
      19.82,
      2.49,
      0.357,
      "EXIT   •   ADMIN BLOCK",
      "#155c46",
      ivory,
      (-s * pi) / 2,
    );
    for (const [k, d] of [6.62, 12.472, 18.47].entries()) {
      for (let i = -2; i <= 2; i++)
        for (let j = -1; j <= 1; j++) {
          if ((Math.abs(i) + Math.abs(j) > 2 && i * j > 0) || (i === 2 && !j))
            continue;
          const y = 4.139 + 0.719 * j + 0.293 * i - (k - 1) * 0.501;
          const v = d + 0.614 * i - 0.41 * j;
          const color =
            k === 1
              ? ["#a13f28", "#bd8532", "#315b54", "#c9a148", "#652e29"][i + 2]
              : ["#774932", "#573d36", "#b79460"][j + 1];
          B(11.136 * s, y, v, 0.115, 0.546, 0.546, color, "plaster", 0, 0.746);
          B(
            11.069 * s,
            y,
            v,
            0.093,
            0.319,
            0.319,
            k === 1 ? bronze : linen,
            "plaster",
            0,
            0.746,
          );
        }
    }
  }
  // Upper rear gallery behind a timber handrail, facing the same stage.
  B(0, 6.972, 0.032, 22.913, 7.935, 0.257, linen);
  for (const [u, w] of [
    [0, 9.286],
    [-9.114, 4.632],
    [9.114, 4.632],
  ]) {
    B(u, 1.537, 0.036, w, 3.074, 0.274, "#90613e", "wood");
    block(u, 0.128, w, 0.315);
  }
  B(0, 3.566, 2.3, 22.88, 0.421, 4.662, ivory);
  B(0, 4.06, 4.68, 22.762, 0.679, 0.258, linen);
  B(0, 4.487, 4.659, 22.89, 0.137, 0.291, bronze, "wood");
  B(0, 4.785, 4.649, 22.79, 0.093, 0.083, brass);
  for (let i = -12; i <= 12; i++)
    B(i * 0.915, 4.607, 4.647, 0.045, 0.331, 0.047, brass);
  for (let j = 0; j < 3; j++) {
    const y = 3.808 + (2 - j) * 0.32,
      d = 1.186 + j * 1.12;
    B(0, y - 0.422, d, 22.782, 0.842, 1.14, bronze);
  }
  B(0, 5.213, 2.35, 6.32, 2.968, 3.474, linen);
  B(0, 5.501, 4.12, 5.736, 1.446, 0.18, black);
  B(0, 5.501, 4.228, 5.629, 1.336, 0.065, "#354556");
  for (let u of [-1.6, 0, 1.6]) B(u, 5.501, 4.273, 0.066, 1.399, 0.061, bronze);
  sign(
    0,
    4.081,
    4.829,
    9.498,
    0.513,
    "University for Industry",
    null,
    bronze,
    pi,
  );
  for (let s of [-1, 1]) {
    sign(
      s * 7.421,
      4.062,
      4.824,
      4.092,
      0.352,
      "N U T E C H",
      null,
      bronze,
      pi,
    );
    for (let u = 1; u <= 10; u += 2.1)
      C(s * u, 3.326, 3.607, 0.235, 0.058, 0.235, "#fff9d1", "lamp");
  }
  // A hanging grid of recessed ceiling bays, brass trim and paired warm spots.
  B(0, 10.978, 13.97, 23.027, 0.362, 28.271, "#f4ece4");
  for (let j = 0; j < 8; j++) {
    const d = j * 3.65 + 0.31;
    B(0, 10.484, d, 22.91, 0.666, 0.54, "#dfd3c3");
    B(0, 10.14, d, 22.922, 0.044, 0.617, brass);
    B(0, 10.297, d - 0.292, 22.87, 0.046, 0.036, "#ffeac4", "lamp");
    for (let i = -5; i <= 5; i++) {
      if (j === 7) continue;
      const u = i * 2.017;
      for (let k of [1.17, 2.66]) {
        C(u, 10.744, d + k, 0.325, 0.091, 0.325, bronze);
        C(u, 10.689, d + k, 0.257, 0.032, 0.257, "#fff3d9", "lamp");
      }
    }
  }
  for (let s of [-1, 1]) {
    B(s * 10.519, 10.399, 13.87, 1.782, 0.831, 27.782, linen);
    for (let i = 0; i < 14; i++)
      C(
        s * 10.45,
        9.964,
        1.23 + i * 1.887,
        0.416,
        0.052,
        0.416,
        "#fff2c1",
        "lamp",
      );
  }
  let current = 0;
  return {
    get page() {
      return current;
    },
    next() {
      current = (current + 1) % pages.length;
      display.material.map = pages[current];
      return [
        "Student orientation",
        "Annual convocation",
        "Engineering showcase",
      ][current];
    },
  };
}
