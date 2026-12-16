import { hills } from "./prints";
import { level, cafeEntry } from "./floors";
const pi = Math.PI;
const cream = "#f7f2e9",
  coal = "#293236",
  oak = "#c77d40",
  burgundy = "#592e3b",
  sage = "#064d46";

export function cafe({
  B,
  C,
  hit,
  label,
  panel,
  paint,
  wood,
  glass,
  metal,
  light,
  prop,
  zone,
  downlight,
  actions,
  occupy,
}) {
  zone("cafe");
  // Keep a clear aisle from the balcony to the service counter.
  B(-18.87, 4.15, -2.7, 8.26, 0.19, 5.4, cream);
  B(-18.87, 2.03, -5.29, 8.26, 4.1, 0.12, cream);
  B(-18.87, 0.1, -5.21, 8.26, 0.2, 0.06, coal);
  B(-22.98, 2.04, -2.7, 0.12, 4.12, 5.4, cream);
  B(-14.92, 2.03, -1.74, 0.12, 4.1, 3.48, cream);
  B(-14.82, 3.42, -4.4, 0.12, 1.24, 1.92, cream);
  label(-14.9, 3.16, -4.42, 1.75, 0.35, "Courtyard", sage, cream, -pi / 2);
  for (const x of [-21, -18, -15.6]) {
    for (const d of [-1.5, -4.5]) downlight(x, 4.03, d);
    B(x, 3.99, -2.69, 0.12, 0.12, 5.38, cream);
  }
  for (const d of [-1.2, -2.4, -3.6, -4.8])
    B(-18.87, 4.045, d, 8.22, 0.02, 0.016, "#bdbab2");
  panel(-17.88, 2.15, -5.21, 3.2, 1.48, hills(paint, true), pi);
  const shop = cafeEntry.doorLeft + 0.12,
    bay = -3.18,
    counter = -21.05;
  const shopSign = (x, y, d, w, h, text, bg, fg) =>
    label(shop + x, y, d, w, h, text, bg, fg, pi / 2);
  B(shop + 0.03, 1.43, bay, 0.06, 2.86, 3.72, sage);
  B(shop + 0.25, 0.49, bay, 0.46, 0.98, 3.72, oak, wood);
  B(shop + 0.28, 1, bay, 0.56, 0.08, 3.72, cream);
  prop("Servery", counter, 0, bay, pi / 2);
  hit(counter, bay, 1.07, 3.63, 0, 1.67);
  hit(shop + 0.25, bay, 0.56, 3.72, 0, 2.86);
  B(
    counter + 0.35,
    1.205,
    bay,
    0.013,
    0.41,
    3.36,
    "#acd6de",
    glass,
    0,
    0,
    0.292,
  );
  B(
    counter + 0.18,
    1.502,
    bay,
    0.012,
    0.283,
    3.36,
    "#bdedef",
    glass,
    0,
    0,
    0.86,
  );
  B(counter + 0.66, 3.55, bay, 0.18, 0.88, 3.94, sage);
  label(
    counter + 0.76,
    3.55,
    bay,
    3.28,
    0.64,
    "TUCK SHOP",
    null,
    cream,
    pi / 2,
  );
  B(counter + 0.66, 3.09, bay, 0.21, 0.04, 3.94, "#ffc667", light);
  for (let i = 0; i < 21; i++)
    B(counter, 3.62, bay - 1.84 + i * 0.184, 1.33, 0.74, 0.1, oak, wood);
  for (const d of [bay - 1.28, bay, bay + 1.28]) {
    C(counter + 0.45, 2.88, d, 0.02, 0.62, 0.02, coal);
    C(counter + 0.45, 2.54, d, 0.25, 0.14, 0.25, burgundy);
    C(counter + 0.45, 2.46, d, 0.2, 0.026, 0.2, "#ffdb8d", light);
  }
  const wrappers = ["#c63726", "#f1aa24", "#227c56", "#30588c", "#8a3154"];
  for (let row = 0; row < 3; row++) {
    const y = 1.09 + row * 0.39;
    B(shop + 0.17, y, bay, 0.28, 0.04, 2.41, oak, wood);
    for (let i = 0; i < 13; i++) {
      const d = bay - 1.09 + i * 0.181,
        col = wrappers[(Math.floor(i / 3) + row * 2) % 5];
      if (row === 0) {
        C(
          shop + 0.19,
          y + 0.153,
          d,
          0.114,
          0.264,
          0.114,
          i < 6 ? "#80bac8" : "#dc7928",
        );
        C(shop + 0.19, y + 0.167, d, 0.118, 0.093, 0.118, cream);
        C(
          shop + 0.19,
          y + 0.305,
          d,
          0.065,
          0.044,
          0.065,
          i < 6 ? "#256391" : sage,
        );
      } else {
        B(
          shop + 0.175,
          y + 0.163,
          d,
          0.084,
          0.27,
          0.155,
          col,
          undefined,
          0,
          0,
          -0.09,
        );

        B(shop + 0.184, y + 0.298, d, 0.048, 0.021, 0.158, col);
      }
    }
  }
  // Print both shelves on one transparent sheet, leaving gaps between packs.
  const packs = paint(1300, 400, (c) => {
    c.textAlign = "center";
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < 13; i++) {
        c.save();
        c.translate(50 + 100 * i, 100 + row * 200);
        c.rotate(-0.09);
        c.fillStyle = "#ffedc1";
        c.beginPath();
        c.ellipse(0, -12, 39, 18, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#493025";
        c.font = "italic bold 19px Arial";
        c.fillText(row ? "Crunch" : "Bites", 0, -6, 69);
        c.fillStyle = row ? "#ffd562" : "#d8964b";
        for (const k of [-1, 1]) {
          c.beginPath();
          c.ellipse(k * 8, 24 + 3 * k, 15, 11, k * 0.5, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
  });
  panel(shop + 0.235, 1.838, bay, 2.353, 0.78, packs, pi / 2);
  shopSign(0.1, 2.58, bay, 3.2, 0.3, "Snacks  •  Cold drinks", sage, cream);
  const snacks = ["Crisps", "Mango juice", "Biscuits", "Water"];
  let item = 0;
  actions.push({
    name: "Pick up a snack",
    i: 0,
    x: counter + 0.56,
    d: bay,
    r: 1.88,
    run() {
      return "Picked up " + snacks[item++ % snacks.length].toLowerCase();
    },
  });
  B(-22.855, 2.172, 8.631, 0.122, 1.992, 3.422, coal);
  panel(-22.784, 2.172, 8.631, 3.297, 1.865, hills(paint, true), pi / 2);
  // Counter along the rear wall, keeping the forecourt clear of the entry.
  for (let col = 0; col < 3; col++) {
    const u = -19 + 3.72 * col;
    prop("Servery", u, 0, 13.54);
    B(u, 1.205, 13.19, 3.36, 0.41, 0.013, "#acd6de", glass, 0, -0.292);
    B(u, 1.502, 13.363, 3.36, 0.283, 0.012, "#bdedef", glass, 0, -0.86);
    hit(u, 13.54, 3.63, 1.07, 0, 1.67);
    B(u, 0.475, 17.36, 3.709, 0.951, 0.94, "#a86037", wood);
    B(u, 0.988, 17.36, 3.73, 0.086, 1, coal);
    hit(u, 17.37, 3.72, 1.02, 0, 1.02);
    for (let i = -2; i <= 2; i++) {
      B(u + i * 0.713, 0.517, 16.89, 0.699, 0.803, 0.039, "#d49050", wood);
      B(u + i * 0.713, 0.79, 16.844, 0.259, 0.033, 0.048, "#bbbbb9", metal);
    }
    const boards = [
      ["Breakfast", ["Aloo paratha", "Omelette", "French toast"], "01"],
      [
        "Campus lunch",
        ["Chicken biryani", "Daal & rice", "Vegetable roll"],
        "02",
      ],
      ["Tea break", ["Doodh patti", "Kashmiri chai", "Fresh lime"], "03"],
    ];
    const [heading, dishes, num] = boards[col];
    const menu = paint(1024, 544, (c, w, h) => {
      c.fillStyle = "#123a37";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#c8bc8580";
      c.lineWidth = 4;
      c.strokeRect(16, 16, w - 32, h - 32);
      c.fillStyle = "#f2c779";
      c.font = "bold 89px Georgia, serif";
      c.fillText(heading, 70, 129, 795);
      c.font = "bold 47px Arial";
      c.fillText(num, 876, 117);
      c.fillRect(70, 177, w - 140, 3);
      c.fillStyle = "#faf5e9";
      c.font = "52px Arial";
      dishes.forEach((text, index) => {
        c.fillText(text, 72, 270 + index * 92);
        c.fillStyle = "#d9a956";
        c.fillRect(876, 251 + index * 92, 59, 6);
        c.fillStyle = "#faf5e9";
      });
    });
    B(u, 2.77, 17.76, 3.31, 1.81, 0.177, oak, wood);
    panel(u, 2.77, 17.666, 3.157, 1.684, menu);
  }
  prop("CoffeeMachine", -11.95, 1.03, 17.34);
  for (const u of [-17.81, -15.25, -13.1]) {
    for (let j = 0; j < 8; j++)
      C(u, 1.04 + 0.021 * j, 17.21, 0.325, 0.027, 0.325, cream);
  }
  for (let j = 0; j < 65; j++) {
    const x = -21.17 + j * 0.185;
    B(
      x,
      3.629,
      13.589,
      0.108,
      0.704,
      1.481,
      j % 3 === 0 ? "#915638" : oak,
      wood,
    );
  }
  B(-15.254, 3.565, 12.778, 12.14, 0.875, 0.176, sage);
  B(-15.254, 3.109, 12.778, 12.19, 0.046, 0.21, "#e7ad54", light);
  B(-15.254, 3.997, 12.778, 12.19, 0.035, 0.21, "#d1b47f", metal);
  label(-15.254, 3.572, 12.667, 6.29, 0.739, "NUTECH   CAFÉ", null, cream);
  for (const x of [-20.6, -18.78, -16.96, -15.14, -13.32, -11.5, -9.68]) {
    C(x, 2.907, 12.971, 0.019, 0.635, 0.019, coal);
    C(x, 2.542, 12.971, 0.244, 0.142, 0.244, burgundy);
    C(x, 2.469, 12.971, 0.192, 0.022, 0.192, "#ffd483", light);
  }

  for (const [x, d, turn] of [
    [-18.1, -3.02, pi],
    [-18.1, -0.38, 0],
    [-19.64, 2.19, pi],
    [-19.64, 5.05, 0],
    [-14.1, 2.19, pi],
    [-14.1, 5.05, 0],
  ]) {
    prop("PlumSofa", x, 0, d, turn);
    hit(x, d, 2.12, 0.88, 0, 1);
  }
  for (const [x, d] of [
    [-19.64, 3.61],
    [-14.1, 3.61],
    [-18.1, -1.7],
  ]) {
    prop("TeaTable", x, 0, d);
    hit(x, d, 1.49, 0.69, 0, 0.57);
  }
  for (let x of [-20.61, -17.44, -14.27]) {
    prop("DiningSet", x, 0, 8.48);
    hit(x, 8.48, 1.56, 1.85, 0, 0.964);
    occupy(0, x - 0.386, 8.48 + 0.657, pi, "dining");
    if (x !== -17.44) occupy(0, x + 0.386, 8.48 - 0.657, 0, "dining");
  }
  for (const [x, d] of [
    [-17.078, 3.65],
    [-11.77, 2.19],
    [-9.23, 11.46],
    [-21.76, 11.33],
  ]) {
    B(x, 2, d, 0.498, 4, 0.518, cream);
    B(x, 0.166, d, 0.548, 0.336, 0.568, coal);
    B(x, 3.855, d, 0.743, 0.372, 0.78, cream);
    hit(x, d, 0.55, 0.57);
  }
  for (let [x, d] of [
    [-21.87, 1.34],
    [-17.08, 4.49],
    [-11.78, 3.12],
    [-8.48, 8.8],
    [-21.88, 10.27],
    [-8.75, 15.84],
  ]) {
    prop("Areca", x, 0, d, 0, 1.1);
    hit(x, d, 0.58, 0.58, 0, 1.26);
  }
  // Coffered ceiling and the return air grilles visible above the seating.
  for (let x of [-21.7, -17.08, -11.77, -8.8])
    B(x, 3.91, 9, 0.382, 0.289, 17.85, cream);
  for (let d of [3.65, 6.67, 11.46])
    B(-15.24, 3.914, d, 15.14, 0.276, 0.355, cream);
  for (let x of [-19.33, -14.28]) {
    for (let d of [5.15, 9.01]) {
      B(x, 3.99, d, 1.39, 0.083, 1.39, "#bbb9b0");
      C(x, 3.937, d, 0.998, 0.036, 0.998, "#524d49");
      for (let i = 0; i < 10; i++)
        B(x, 3.906, d - 0.4 + i * 0.088, 0.877, 0.035, 0.041, cream);
    }
  }
  // The pass extends past the glass so the cup can be reached from the aisle.
  B(-9.74, 0.523, 13.1, 1.18, 1.046, 1.14, sage);
  B(-9.74, 1.031, 13.06, 1.23, 0.083, 1.29, oak, wood);
  B(-9.74, 0.916, 12.518, 1.18, 0.039, 0.026, "#e7ad54", metal);
  hit(-9.74, 13.06, 1.23, 1.29, 0, 1.08);
  B(-9.507, 1.344, 13.15, 0.69, 0.544, 0.073, sage);
  const card = label(-9.507, 1.396, 13.105, 0.68, 0.32, "Pick up", sage, cream);
  zone("pickup");
  prop("Chai", -9.643, 1.073, 12.744, 0.24, 1.33);
  let ready = false;
  const order = { x: -15.1, d: 12.21, r: 5.96, name: "Order chai" };
  const collect = { x: -9.643, d: 12.744, r: 2.35, name: "Collect chai" };
  actions.push({
    ...order,
    i: 0,
    run() {
      ready = !ready;
      card.material.color.set(ready ? "#ffcf53" : "#ffffff");
      Object.assign(this, ready ? collect : order);
      return ready
        ? "Chai is ready at the right end of the counter"
        : "Enjoy your chai";
    },
  });

  // The first-floor west bay is an informal lounge, with no library fixtures.
  zone("lounge");
  const a = level;
  B(-15, a + 1.88, 17.73, 13.441, 3.754, 0.24, "#a96840", wood);
  label(-15, a + 2.52, 17.59, 6.44, 0.777, "STUDENT  LOUNGE", sage, cream);
  for (const x of [-18.85, -13.21]) {
    for (const d of [3.56, 11.56]) {
      prop("PlumSofa", x, a, d - 1.15, pi);
      prop("PlumSofa", x, a, d + 1.15);
      prop("TeaTable", x, a, d);
      hit(x, d, 2.17, 3.27, 1, 1);
      occupy(1, x + 0.576, d + 1.07, pi, "lounge");
      prop("Areca", x - 1.78, a, d, 0, 1.16);
      hit(x - 1.78, d, 0.63, 0.63, 1, 1.26);
    }
  }
  return () => ready;
}
