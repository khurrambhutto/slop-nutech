import { hills } from "./prints";
import { level } from "./floors";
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
  actions,
  occupy,
}) {
  zone("cafe");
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
    [-19.64, 2.19, pi],
    [-19.64, 5.05, 0],
    [-14.69, 2.19, pi],
    [-14.69, 5.05, 0],
  ]) {
    prop("PlumSofa", x, 0, d, turn);
    hit(x, d, 2.12, 0.88, 0, 1);
  }
  for (let x of [-19.64, -14.69]) {
    prop("TeaTable", x, 0, 3.61);
    hit(x, 3.61, 1.49, 0.69, 0, 0.57);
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
