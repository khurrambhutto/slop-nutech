import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { level } from "./floors";
import { hills } from "./prints";

// Everyday fixtures from photographs of the building: ceiling fans, green
// notice boards, hose reels, steel waiting chairs and the games corner.
export function fittings(kit) {
  const { B, C, R, label, hit, panel, paint, light, metal, wood, zone, section, occupy, actions } = kit;
  const pi = Math.PI,
    coal = "#272d35",
    steel = "#b4b9bd",
    ivory = "#f4f0e6",
    red = "#c4201c",
    baize = "#1d5a41";
  const poster = (draw, w = 256, h = 340) => paint(w, h, draw);
  const notices = paint(640, 400, (c, w, h) => {
    c.fillStyle = baize;
    c.fillRect(0, 0, w, h);
    const papers = [
      [40, 40, 120, 160, "MID TERM", "DATE SHEET"],
      [190, 30, 150, 110, "HACKATHON", "Register now"],
      [370, 46, 110, 150, "SPORTS", "GALA"],
      [505, 36, 100, 130, "LOST", "ID card"],
      [60, 230, 170, 120, "TIMETABLE", "CS · CE · EE"],
      [262, 180, 130, 170, "BLOOD", "DONATION"],
      [425, 226, 160, 120, "SEMINAR", "Auditorium"],
    ];
    for (const [i, [x, y, pw, ph, a, b]] of papers.entries()) {
      c.save();
      c.translate(x + pw / 2, y + ph / 2);
      c.rotate((((i * 7) % 5) - 2) * 0.012);
      c.fillStyle = ["#fffdf4", "#fff0b8", "#dff0ff", "#ffe1dc"][i % 4];
      c.fillRect(-pw / 2, -ph / 2, pw, ph);
      c.fillStyle = "#1b2c36";
      c.textAlign = "center";
      c.font = "bold 20px Arial";
      c.fillText(a, 0, -ph / 2 + 32, pw - 14);
      c.font = "15px Arial";
      c.fillText(b, 0, -ph / 2 + 54, pw - 14);
      c.fillStyle = "#1b2c3655";
      for (let j = 0; j < 6 && 70 + j * 13 < ph - 8; j++)
        c.fillRect(-pw / 2 + 14, -ph / 2 + 70 + j * 13, (pw - 28) * (j % 3 ? 1 : 0.7), 4);
      c.fillStyle = "#d13d34";
      c.beginPath();
      c.arc(0, -ph / 2 + 8, 5, 0, 2 * pi);
      c.fill();
      c.restore();
    }
  });
  // Wall fixtures take the wall plane, facing angle and outward normal.
  const facing = {
    east: { angle: pi / 2, n: [1, 0] }, // on a west wall, looking east
    west: { angle: -pi / 2, n: [-1, 0] },
    door: { angle: 0, n: [0, -1] }, // on the back wall, looking to the doors
  };
  function onWall(side, x, d, out, w, h, depth, y, color, mat) {
    const { n } = facing[side];
    const along = n[0] ? [depth, w] : [w, depth];
    B(x + n[0] * out, y, d + n[1] * out, along[0], h, along[1], color, mat);
  }
  function board(side, x, d, y, w = 1.7, h = 1.06) {
    onWall(side, x, d, 0.03, w + 0.1, h + 0.1, 0.05, y, "#a0683d", wood);
    const { n, angle } = facing[side];
    panel(x + n[0] * 0.062, y, d + n[1] * 0.062, w, h, notices, angle);
  }
  function hose(side, x, d, a) {
    onWall(side, x, d, 0.07, 0.72, 0.86, 0.14, a + 1.3, red);
    onWall(side, x, d, 0.143, 0.52, 0.6, 0.012, a + 1.3, "#e9b9b5");
    onWall(side, x, d, 0.15, 0.3, 0.3, 0.012, a + 1.3, "#7c1512");
    const { n, angle } = facing[side];
    label(x + n[0] * 0.09, a + 1.86, d + n[1] * 0.09, 0.68, 0.15, "FIRE HOSE", red, "#fff", angle);
  }
  // Perforated steel beam seating, four to a bench, with its back to a wall.
  function waiting(x, d, i) {
    const a = i * level;
    B(x, a + 0.36, d, 2.3, 0.06, 0.07, coal);
    for (const s of [-1, 1]) {
      B(x + s * 0.95, a + 0.19, d, 0.06, 0.36, 0.06, coal);
      B(x + s * 0.95, a + 0.03, d, 0.07, 0.05, 0.56, coal);
    }
    for (let j = 0; j < 4; j++) {
      const u = x + (j - 1.5) * 0.57;
      R(u, a + 0.42, d - 0.03, 0.52, 0.045, 0.47, "#4b4f58", metal);
      R(u, a + 0.7, d + 0.23, 0.52, 0.5, 0.045, "#4b4f58", metal);
    }
    for (let j = 0; j <= 4; j++) B(x + (j - 2) * 0.57, a + 0.6, d, 0.03, 0.03, 0.4, steel);
    hit(x, d, 2.34, 0.62, i, 1);
  }
  function standee(x, d, i, title, lines, color) {
    const a = i * level;
    const map = poster((c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#fffaf0";
      c.fillRect(14, 74, w - 28, h - 92);
      c.textAlign = "center";
      c.font = "bold 34px Arial";
      c.fillText(title, w / 2, 50, w - 24);
      c.fillStyle = color;
      c.font = "bold 23px Arial";
      lines.forEach((line, j) => c.fillText(line, w / 2, 134 + j * 42, w - 44));
    });
    B(x, a + 0.03, d, 0.8, 0.05, 0.32, steel);
    B(x, a + 0.98, d + 0.012, 0.74, 1.82, 0.012, "#ddd6c8");
    panel(x, a + 0.98, d - 0.002, 0.74, 1.82, map);
    hit(x, d, 0.8, 0.34, i, 1.9);
  }

  // Lift lobbies and the corridor behind the lifts on both public floors.
  zone("atrium");
  for (let i = 0; i < 2; i++) {
    const a = i * level;
    board("east", -7.37, 8.2, a + 1.72);
    hose("east", -7.37, 16.2, a);
    board("door", -1.7, 17.93, a + 1.72, 2);
    hose("door", 0.35, 17.93, a);
    waiting(-4.5, 17.55, i);
    if (i) waiting(2.6, 17.55, i);
    label(-1.7, a + 2.48, 17.9, 1.7, 0.2, "STUDENT NOTICES", "#005551", ivory);
  }
  standee(6.75, 6.98, 0, "ADMISSIONS", ["FALL 2027", "OPEN NOW", "13 PROGRAMMES", "APPLY ONLINE"], "#0a5f5b");

  // Classroom 201: presentation wall, lectern, art and fans.
  zone("classroom");
  const a = level;
  R(21.35, a + 0.57, 5.1, 0.62, 1.14, 0.78, "#6d3524", wood);
  B(21.3, a + 1.16, 5.1, 0.72, 0.045, 0.88, "#8d4a30", wood);
  B(21.36, a + 1.36, 5.1, 0.05, 0.34, 0.55, coal);
  B(21.38, a + 1.2, 5.1, 0.2, 0.02, 0.22, coal);
  hit(21.35, 5.1, 0.76, 0.92, 1, 1.4);
  for (let d of [6.6, 11.4]) {
    B(22.5, a + 3.2, d, 0.24, 0.46, 0.28, coal);
    C(22.36, a + 3.12, d, 0.17, 0.02, 0.17, "#59616a", undefined, 0, 0, pi / 2);
  }
  // Marker tray, duster and pens.
  for (const [k, color] of ["#c4201c", "#1457a8", "#1d5a41"].entries())
    B(22.56, a + 0.845, 7.2 + k * 0.17, 0.02, 0.02, 0.13, color);
  B(22.56, a + 0.855, 7.86, 0.06, 0.05, 0.16, "#4b4f58");
  const art = hills(paint);
  for (const [d, w] of [[2.0, 1.5], [15.2, 1.7]]) {
    B(7.66, a + 2.1, d, 0.05, w * 0.56 + 0.12, w + 0.12, "#3a2419", wood);
    panel(7.69, a + 2.1, d, w, w * 0.56, art, pi / 2);
  }
  board("east", 7.65, 9.4, a + 1.72, 2.1);
  hose("east", 7.65, 12.2, a);
  label(7.72, a + 2.5, 9.4, 1.5, 0.2, "CLASS NOTICES", "#005551", ivory, pi / 2);
  // Notebooks, bottles and backpacks beside the occupied seats.
  const students = [];
  for (let j = 0; j < 3; j++)
    for (const [r, d] of [2.47, 9.02, 15.5].entries())
      for (let k = -1; k <= 1; k++) {
        if ((j * 5 + r * 3 + k * 2 + 7) % 9 > 3 + (j === 2)) continue;
        students.push([12.3 + j * 3.19, d + k * 1.31]);
      }
  for (const [n, [x, d]] of students.slice(0, 13).entries()) {
    occupy(1, x - 0.74, d, -pi / 2, n % 3 ? "reading" : "exam");
    const color = ["#22405f", "#5c2230", "#2f4a3a", "#3b3b42"][n % 4];
    R(x - 0.74, a + 0.2, d + 0.42, 0.24, 0.4, 0.3, color);
    B(x - 0.6, a + 0.2, d + 0.42, 0.06, 0.2, 0.22, "#1b1e24");
    if (n % 2) {
      C(x + 0.18, a + 0.9, d - 0.3, 0.065, 0.2, 0.065, ["#5fa9c9", "#d86a4a"][n % 4 ? 1 : 0], metal);
      C(x + 0.18, a + 1.015, d - 0.3, 0.045, 0.035, 0.045, coal);
    }
  }

  // The games corner in the level 1 lounge.
  zone("lounge");
  const table = { x: -16.03, d: 7.55 };
  B(table.x, a + 0.745, table.d, 2.74, 0.04, 1.525, "#1d3f86");
  for (const s of [-1, 1]) {
    B(table.x, a + 0.768, table.d + s * 0.752, 2.74, 0.006, 0.02, "#fff");
    B(table.x + s * 1.36, a + 0.768, table.d, 0.02, 0.006, 1.525, "#fff");
    for (const u of [-1, 1]) {
      B(table.x + u * 0.95, a + 0.36, table.d + s * 0.58, 0.05, 0.73, 0.05, coal);
      B(table.x + u * 0.95, a + 0.06, table.d, 0.05, 0.05, 1.2, coal);
    }
  }
  B(table.x, a + 0.768, table.d, 2.74, 0.006, 0.012, "#fff");
  B(table.x, a + 0.845, table.d, 0.012, 0.15, 1.8, "#dce4ea");
  B(table.x, a + 0.92, table.d, 0.016, 0.014, 1.8, "#fff");
  hit(table.x, table.d, 2.8, 1.62, 1, 0.95);
  const foos = { x: -21.1, d: 7.6 };
  R(foos.x, a + 0.8, foos.d, 1.42, 0.27, 0.8, "#1457a8");
  B(foos.x, a + 0.925, foos.d, 1.2, 0.03, 0.62, "#3f9a45");
  B(foos.x, a + 0.942, foos.d, 0.012, 0.004, 0.62, "#fff");
  for (const s of [-1, 1]) {
    B(foos.x, a + 0.96, foos.d + s * 0.37, 1.42, 0.06, 0.07, "#0f3f7c");
    B(foos.x + s * 0.67, a + 0.96, foos.d, 0.08, 0.06, 0.8, "#0f3f7c");
    for (const u of [-1, 1]) B(foos.x + s * 0.58, a + 0.34, foos.d + u * 0.29, 0.09, 0.68, 0.09, coal);
  }
  for (let j = 0; j < 8; j++) {
    const x = foos.x + (j - 3.5) * 0.15;
    B(x, a + 1.02, foos.d, 0.016, 0.016, 1.24, steel);
    B(x, a + 1.02, foos.d + (j % 2 ? 0.66 : -0.66), 0.035, 0.035, 0.13, coal);
    for (let k = -1; k <= 1; k++)
      B(x, a + 0.985, foos.d + k * 0.18, 0.03, 0.1, 0.035, [1, 2, 4, 6].includes(j) ? red : "#f2f2f2");
  }
  hit(foos.x, foos.d, 1.5, 1.3, 1, 1.1);
  for (const [x, d, color] of [
    [-9.0, 15.6, "#1457a8"],
    [-8.5, 9.2, "#1d6a5c"],
    [-9.6, 9.9, "#d9a02c"],
  ]) {
    R(x, a + 0.2, d, 0.92, 0.42, 0.9, color);
    R(x + 0.08, a + 0.45, d + 0.1, 0.6, 0.4, 0.55, color);
    hit(x, d, 0.9, 0.88, 1, 0.7);
  }
  board("east", -22.88, 9, a + 1.72, 2.1);
  hose("east", -22.88, 15.4, a);
  for (let x of [-20, -12]) {
    B(x, a + 0.75, 0.45, 2.6, 0.05, 0.42, "#d8d2c4");
  }

  // Three-blade fans share one geometry and turn slowly in the open rooms.
  const blades = [];
  const colour = (g, hex) => {
    const c = new T.Color(hex),
      n = g.attributes.position.count,
      list = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(list, i * 3);
    g.setAttribute("color", new T.BufferAttribute(list, 3));
    return g;
  };
  for (let j = 0; j < 3; j++)
    blades.push(
      colour(
        new T.BoxGeometry(0.62, 0.012, 0.135)
          .rotateX(0.16)
          .translate(0.45, 0, 0)
          .rotateY((j * 2 * pi) / 3),
        "#e9e4d8",
      ),
    );
  blades.push(colour(new T.CylinderGeometry(0.13, 0.15, 0.11, 14), "#cfc8b8"));
  const fan = mergeGeometries(blades);
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  const fans = [];
  for (const [room, places] of [
    ["classroom", [[11.4, 5], [11.4, 13], [15.3, 9], [19.3, 5], [19.3, 13]]],
    ["lounge", [[-19, 7.6], [-13, 7.6]]],
  ]) {
    zone(room);
    for (const [x, d] of places) {
      C(x, a + 3.84, d, 0.035, 0.42, 0.035, steel);
      C(x, a + 4.0, d, 0.16, 0.07, 0.16, steel);
      const mesh = new T.Mesh(fan, material);
      mesh.position.set(x, a + 3.6, -d);
      mesh.rotation.y = x;
      section().add(mesh);
      fans.push([mesh, room]);
    }
  }
  // A light rally keeps the ball moving between the two players.
  const ball = new T.Mesh(
    new T.SphereGeometry(0.024, 10, 8),
    new T.MeshBasicMaterial({ color: 0xffa036 }),
  );
  zone("lounge");
  section().add(ball);
  let rally = 0,
    playing = true;
  actions.push({
    name: "Table tennis",
    x: table.x,
    d: table.d,
    i: 1,
    r: 2.5,
    run() {
      playing = !playing;
      return playing ? "Rally on!" : "Good game!";
    },
  });
  zone("atrium");
  return (dt, visible) => {
    for (const [mesh, room] of fans) if (visible[room]) mesh.rotation.y += dt * 5.2;
    ball.visible = playing;
    if (!visible.lounge || !playing) return;
    rally = (rally + dt / 0.62) % 2;
    const leg = rally % 1,
      dir = rally < 1 ? 1 : -1;
    // One bounce, two thirds of the way across.
    const h =
      leg < 0.66
        ? 0.17 + 0.34 * Math.sin((pi * (leg + 0.25)) / 0.91) - 0.17 * (leg / 0.66)
        : 0.26 * Math.sin((pi * (leg - 0.66)) / 0.5);
    ball.position.set(
      table.x + dir * (leg * 2.9 - 1.45),
      a + 0.79 + Math.max(0, h),
      -table.d - 0.22 * Math.sin(rally * pi + 0.6) * dir,
    );
  };
}
