import { level } from "./floors";

const pi = Math.PI,
  lime = "#9ccc3c",
  yellow = "#f2d21b",
  navy = "#1f3f73",
  coal = "#272d35",
  white = "#f7f6f0",
  steel = "#b4b9bd";

// Coloured rooms and corners seen on the campus walking tour. The library is
// lime, yellow and navy over charcoal carpet, the café has a snooker table,
// and the corridors carry standees and paper lanterns.
export function colour({ B, C, R, label, hit, panel, paint, wood, metal, light, zone }) {
  const lower = 6 * level,
    upper = 7 * level;

  // Low foam sofa made of separate cubes. The back follows side s along d.
  function sofa(x, d, floor, n, turn, backs = ["#e8cf2a", "#d9c528"], seats = ["#a9c23a", "#97b832"]) {
    const a = floor * level,
      across = turn === 0 || turn === pi,
      out = turn === 0 || turn === pi / 2 ? 1 : -1;
    for (let j = 0; j < n; j++) {
      const u = (j - (n - 1) / 2) * 0.72,
        px = across ? x + u : x,
        pd = across ? d : d + u,
        bx = across ? 0 : -out * 0.31,
        bd = across ? out * 0.31 : 0;
      R(px, a + 0.23, pd, 0.7, 0.44, 0.7, seats[j % 2]);
      R(px + bx, a + 0.66, pd + bd, across ? 0.7 : 0.17, 0.5, across ? 0.17 : 0.7, backs[j % 2]);
    }
    hit(x, d, across ? n * 0.72 : 0.82, across ? 0.82 : n * 0.72, floor, 0.95);
  }

  zone("library");
  // Lime wall behind the desk with the tree of books and the big lettering.
  const mural = paint(1240, 540, (c, w, h) => {
    c.fillStyle = lime;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#16301b";
    c.beginPath();
    c.moveTo(188, h);
    c.quadraticCurveTo(226, 330, 206, 190);
    c.lineTo(236, 190);
    c.quadraticCurveTo(232, 330, 272, h);
    c.fill();
    c.strokeStyle = "#16301b";
    c.lineCap = "round";
    for (let i = 0; i < 13; i++) {
      const angle = -pi + (i * pi) / 12,
        ex = 221 + Math.cos(angle) * 158,
        ey = 212 + Math.sin(angle) * 158;
      c.lineWidth = 9;
      c.beginPath();
      c.moveTo(221, 250);
      c.quadraticCurveTo(221 + Math.cos(angle) * 40, 160, ex, ey);
      c.stroke();
      for (let k = 0; k < 5; k++) {
        c.beginPath();
        c.ellipse(
          ex + Math.cos(k * 1.3) * 22, ey + Math.sin(k * 1.3) * 22, 17, 9, angle + k, 0, 2 * pi,
        );
        c.fill();
      }
    }
    c.textAlign = "left";
    c.fillStyle = "#fdfef2";
    c.font = "bold 80px Arial";
    c.fillText("WELCOME TO THE", 460, 150);
    c.fillStyle = "#b3202c";
    c.font = "bold 220px Georgia";
    c.fillText("Library", 450, 350);
    c.fillStyle = "#16301b";
    c.font = "italic 58px Georgia";
    c.fillText("Success is a journey", 460, 450);
  });
  panel(-6.81, lower + 2.35, 10.02, 6.05, 2.64, mural, -pi / 2);

  // Circulation desk: white front with words, and stacked colour bands.
  const words = paint(1536, 340, (c, w, h) => {
    c.fillStyle = "#fbfaf4";
    c.fillRect(0, 0, w, h);
    for (const [text, x, y, size, col, face] of [
      ["READ", 40, 170, 170, "#57a534", "Arial"],
      ["Hope", 530, 130, 120, "#2f3437", "Georgia"],
      ["EXPLORE", 60, 300, 104, "#1576b8", "Arial"],
      ["DREAM", 860, 170, 150, "#e0b400", "Arial"],
      ["Learn", 640, 300, 130, "#7a3f98", "Georgia"],
      ["DISCOVER", 1000, 300, 90, "#d0452f", "Arial"],
    ]) {
      c.fillStyle = col;
      c.font = "bold " + size + "px " + face;
      c.fillText(text, x, y);
    }
  });
  panel(-9.715, lower + 0.62, 10.99, 4.76, 0.92, words, -pi / 2);
  for (const [h, col] of [[1.05, yellow], [1.1, "#5b2a72"], [1.15, "#6fae35"]])
    B(-9.088, lower + h, 10.99, 1.27, 0.052, 4.81, col);

  // Reading lounge sofas and the serpentine bench by the window.
  sofa(-19.9, 3.86, 6, 3, pi / 2);
  sofa(-15.23, 9.43, 6, 3, 0);
  sofa(-15.23, 6.45, 6, 3, pi);
  for (let j = 0; j < 7; j++) {
    const a = -0.9 + j * 0.3;
    R(-9.35 + Math.sin(a) * 1.5, lower + 0.22, 2.75 - Math.cos(a) * 1.5, 0.52, 0.44, 0.52, j % 2 ? yellow : "#e4c019", undefined, a);
  }
  hit(-9.35, 1.42, 2.6, 0.8, 6, 0.5);

  // Computer carrels with blue dividers, facing the glazing.
  for (let j = 0; j < 5; j++) {
    const x = -16.6 + j * 1.06;
    B(x, lower + 0.74, 0.86, 1.06, 0.04, 0.62, white);
    for (const s of j ? [1] : [-1, 1])
      B(x + s * 0.53, lower + 0.7, 0.82, 0.04, 1.4, 0.7, "#1f5fa8");
    B(x, lower + 1.08, 0.53, 1.02, 0.66, 0.035, "#1f5fa8");
    R(x, lower + 1.08, 0.7, 0.58, 0.36, 0.05, coal);
    B(x, lower + 1.08, 0.73, 0.52, 0.3, 0.01, "#1c6f86", light);
    B(x, lower + 0.84, 0.7, 0.06, 0.2, 0.05, coal);
    B(x, lower + 0.77, 0.99, 0.42, 0.02, 0.14, coal);
    // Stools tucked under the counter.
    R(x, lower + 0.46, 1.32, 0.42, 0.07, 0.4, navy);
    C(x, lower + 0.23, 1.32, 0.06, 0.44, 0.06, steel);
    C(x, lower + 0.02, 1.32, 0.4, 0.03, 0.4, steel);
  }
  hit(-14.48, 0.98, 5.4, 0.95, 6, 1.4);

  // Study wing: navy felt boards, a striped team room and small stools.
  const team = paint(1024, 512, (c, w, h) => {
    c.fillStyle = "#fbfbf4";
    c.fillRect(0, 0, w, h);
    ["#e9e01f", "#15191d", "#e9e01f", "#15191d", "#e9e01f"].forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, 352 + i * 32);
      c.lineTo(w, 312 + i * 40);
      c.lineTo(w, 352 + i * 40);
      c.lineTo(0, 384 + i * 32);
      c.fill();
    });
    [["T", "#e8c51c"], ["E", "#28a5c9"], ["A", "#5fb145"], ["M", "#d63c36"]].forEach(([t, col], i) => {
      c.save();
      c.translate(150 + i * 150, 220 - i * 32);
      c.rotate(-0.21);
      c.fillStyle = col;
      c.fillRect(-62, -62, 124, 124);
      c.fillStyle = "#fff";
      c.textAlign = "center";
      c.font = "bold 104px Arial";
      c.fillText(t, 0, 38);
      c.restore();
    });
    c.fillStyle = "#1d2f63";
    c.textAlign = "center";
    c.font = "bold 190px Arial";
    c.fillText("3", 860, 190);
    c.font = "bold 58px Arial";
    c.fillText("Team room", 846, 262);
  });
  for (const floor of [6, 7]) {
    const a = floor * level;
    zone("study" + floor);
    panel(6.8, a + 1.94, 9.95, 5.7, 2.85, team, pi / 2);
    for (const d of [5.1, 11.2]) {
      B(22.83, a + 2.05, d, 0.06, 1.7, 4.3, "#b9bdc0");
      B(22.79, a + 2.05, d, 0.06, 1.58, 4.18, navy);
    }
    for (const [x, d] of [[8.05, 9.4], [8.05, 10.3], [8.95, 9.85]]) {
      R(x, a + 0.36, d, 0.5, 0.2, 0.5, navy);
      for (const u of [-1, 1]) for (const v of [-1, 1]) B(x + u * 0.18, a + 0.13, d + v * 0.18, 0.05, 0.26, 0.05, white);
      hit(x, d, 0.5, 0.5, floor, 0.46);
    }
    B(8.4, a + 4.0, 12, 3.3, 0.08, 11.6, lime);
  }
  zone("reading");
  sofa(-19.95, 1.62, 7, 3, pi, ["#2c4c86", navy], ["#e8cf2a", "#d9c528"]);
  B(-22.79, upper + 2.05, 9.4, 0.06, 1.6, 4.2, navy);

  // Full-size snooker table with its lamp in the open end of the café.
  zone("cafe");
  const x = -10.75,
    d = 8.75,
    w = 1.75,
    l = 3.1,
    cloth = "#0f9a4b";
  B(x, 0.82, d, w, 0.1, l, cloth);
  for (const s of [-1, 1]) {
    B(x + s * (w / 2 + 0.06), 0.86, d, 0.14, 0.14, l + 0.26, "#a3613a", wood);
    B(x, 0.86, d + s * (l / 2 + 0.06), w + 0.26, 0.14, 0.14, "#a3613a", wood);
    B(x + s * (w / 2 - 0.02), 0.885, d, 0.05, 0.05, l - 0.2, "#0b7d3b");
    B(x, 0.885, d + s * (l / 2 - 0.02), w - 0.2, 0.05, 0.05, "#0b7d3b");
    B(x + s * (w / 2 - 0.04), 0.7, d, 0.1, 0.22, l, "#8a5230", wood);
    B(x, 0.7, d + s * (l / 2 - 0.04), w, 0.22, 0.1, "#8a5230", wood);
    for (const v of [-1, 0, 1]) {
      C(x + s * (w / 2 - 0.16), 0.33, d + v * (l / 2 - 0.18), 0.17, 0.62, 0.17, "#a3613a", wood);
      C(x + s * (w / 2 - 0.16), 0.05, d + v * (l / 2 - 0.18), 0.22, 0.1, 0.22, "#5a2c14", wood);
      C(x + s * (w / 2 + 0.01), 0.905, d + v * (l / 2 + 0.01), 0.13, 0.055, 0.13, "#15110f");
    }
  }
  B(x, 0.872, d - 0.85, w - 0.1, 0.004, 0.012, "#e9f3e5");
  const spot = (u, v, col) => C(x + u, 0.898, d + v, 0.052, 0.052, 0.052, col);
  for (let row = 0; row < 5; row++)
    for (let k = 0; k <= row; k++) spot((k - row / 2) * 0.056, 0.72 + row * 0.05, "#c81f22");
  for (const [u, v, col] of [
    [0, -0.85, "#7a4a22"], [-0.22, -0.85, "#e8c51c"], [0.22, -0.85, "#116b3a"],
    [0, 0, "#1d59b5"], [0, 0.66, "#ec8fae"], [0, 1.2, "#15171a"], [0.3, -1.1, "#fffdf2"],
    [-0.45, 0.35, "#c81f22"],
  ])
    spot(u, v, col);
  B(x + 0.42, 0.945, d - 1.1, 0.02, 0.02, 1.3, "#d6a35c", wood, 0.25);
  hit(x, d, w + 0.3, l + 0.3, 0, 0.98);
  B(x, 2.62, d, 0.52, 0.16, 2.1, "#17513a");
  B(x, 2.53, d, 0.44, 0.03, 2.0, "#fff3cf", light);
  for (const s of [-1, 1]) B(x, 3.28, d + s * 0.8, 0.02, 1.2, 0.02, coal);

  // Orange slats around the foot of the café columns.
  for (const [cx, cd] of [[-17.078, 3.65], [-11.77, 2.19], [-9.23, 11.46], [-21.76, 11.33]])
    for (const s of [-1, 1])
      for (let j = -2; j <= 2; j++) {
        B(cx + s * 0.29, 0.86, cd + j * 0.118, 0.045, 1.05, 0.085, j % 2 ? "#e39a3d" : "#d07e2b", wood);
        B(cx + j * 0.114, 0.86, cd + s * 0.3, 0.083, 1.05, 0.045, j % 2 ? "#e39a3d" : "#d07e2b", wood);
      }

  // Corridor behind the lifts: banners, extinguishers and lanterns.
  zone("atrium");
  const banner = (title, lines, bg, ban) =>
    paint(256, 640, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 256, 640);
      c.fillStyle = "#fff7ec";
      c.textAlign = "center";
      c.font = "bold 44px Arial";
      title.forEach((t, i) => c.fillText(t, 128, 92 + i * 52, 226));
      if (ban) {
        c.strokeStyle = "#c21d1d";
        c.lineWidth = 20;
        c.fillStyle = "#fff7ec";
        c.beginPath();
        c.arc(128, 350, 82, 0, 2 * pi);
        c.fill();
        c.fillStyle = "#38424a";
        c.fillRect(82, 338, 92, 18);
        c.beginPath();
        c.arc(128, 350, 82, 0, 2 * pi);
        c.moveTo(70, 292);
        c.lineTo(186, 408);
        c.stroke();
      }
      c.fillStyle = "#fff7ec";
      c.font = "bold 25px Arial";
      lines.forEach((t, i) => c.fillText(t, 128, (ban ? 500 : 300) + i * 40, 226));
    });
  for (const [bx, bd, i, map, turn] of [
    [-7.0, 6.95, 1, banner(["Say NO", "to Drugs"], ["Student Affairs", "NUTECH"], "#e2641f", true), pi / 2],
    [7.0, 7.1, 1, banner(["Career", "Fair 2027"], ["Bring your CV", "Meet employers", "Atrium, 10 AM"], "#14467c"), -pi / 2],
    [-7.0, 2.4, 0, banner(["Counselling", "& Mentoring"], ["Walk in any day", "Level 1", "Ask for a slot"], "#6a2c84"), pi / 2],
  ]) {
    const a = i * level,
      out = Math.sign(-bx) * 0.02;
    B(bx, a + 0.03, bd, 0.3, 0.05, 0.84, steel);
    B(bx - out, a + 1.03, bd, 0.014, 1.95, 0.78, "#ddd6c8");
    panel(bx + out, a + 1.03, bd, 0.78, 1.95, map, turn);
    hit(bx, bd, 0.3, 0.82, i, 1.9);
  }
  for (const [lx, ld] of [[-6.4, 1.3], [6.4, 1.3]]) {
    const top = level + 3.55;
    C(lx, top + 0.2, ld, 0.014, 0.6, 0.014, coal);
    for (const [h, r] of [[-0.16, 0.34], [-0.08, 0.48], [0, 0.54], [0.08, 0.48], [0.16, 0.34]])
      C(lx, top - 0.3 + h, ld, r, 0.09, r, "#c81d24");
    for (const h of [-0.225, 0.225]) C(lx, top - 0.3 + h, ld, 0.24, 0.045, 0.24, "#e2b13a", metal);
    C(lx, top - 0.68, ld, 0.05, 0.3, 0.05, "#d8262c");
  }
}
