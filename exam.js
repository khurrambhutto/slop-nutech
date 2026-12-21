import * as T from "three";
import { level, besideCore, touchesCore } from "./floors";

const tau = 2 * Math.PI,
  right = -Math.PI / 2,
  a = level * 4;
const paper = "#f4efe4",
  slate = "#233337",
  pine = "#164c46",
  alloy = "#9faeb7",
  cable = "#161c26",
  blue = "#344f61";
export const stations = [];
for (const x of [11.42, 15.32, 19.22]) {
  for (const d of [3.13, 5.02, 6.91, 11.09, 12.98, 14.87])
    stations.push({ x, d });
}
// A loop with brief stops in the aisles to check both banks of screens.
const route = [
  [18.8, 9.09],
  [14.22, 9.09],
  [13.15, 9.09, 2.6, -1],
  [9, 9.09],
  [9, 1.285],
  [13.11, 1.285],
  [13.11, 5.04, 2.1, 1],
  [13.11, 8.87],
  [17.02, 8.87],
  [17.02, 12.91, 2.55, -1],
  [17.02, 16.66],
  [21.42, 16.66],
  [21.42, 9.09, 1.5, -1],
  [18.8, 9.09],
];
const path = route.slice(1).map(([x, d, wait = 0, side = 0], j) => {
  const [u, v] = route[j];
  const duration = Math.hypot(x - u, d - v) / 1.09;
  return { x, d, u, v, duration, wait, side };
});
const total = path.reduce((time, p) => time + p.duration + p.wait, 0);
export function patrol(time) {
  let t = (time + 3.23) % total;
  for (const { x, d, u, v, duration, wait, side } of path) {
    if (t <= duration + wait) {
      const fraction = Math.min(1, t / duration);
      const inspecting = t > duration;
      return {
        x: u + (x - u) * fraction,
        d: v + (d - v) * fraction,
        heading: inspecting ? side * right : Math.atan2(u - x, d - v),
        speed: inspecting ? 0 : 1.09,
      };
    }
    t -= duration + wait;
  }
}
function examScreen(paint) {
  return paint(768, 432, (c, w, h) => {
    c.fillStyle = "#eff2ed";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#123b41";
    c.fillRect(0, 0, w, 66);
    c.font = "bold 25px Arial";
    c.fillStyle = "white";
    c.fillText("NUTECH    /    Examination portal", 34, 43);
    c.fillStyle = "#ffda92";
    c.fillText("CS 204", 641, 42);
    c.fillStyle = "#c3d6d0";
    c.fillRect(555, 66, 213, 366);
    c.fillStyle = "#193b48";
    c.font = "bold 21px Arial";
    c.fillText("Question 04", 32, 110);
    c.fillText("Questions", 577, 111);
    c.font = "19px Arial";
    c.fillText(
      "Which data structure uses a first-in, first-out order?",
      32,
      152,
    );
    for (let i = 0; i < 4; i++) {
      c.lineWidth = 2;
      c.strokeStyle = "#42736e";
      c.beginPath();
      c.arc(51, 191 + i * 44, 9, 0, tau);
      c.stroke();
      c.fillText(["Stack", "Queue", "Tree", "Heap"][i], 83, 198 + i * 44);
    }
    for (let i = 0; i < 16; i++) {
      const x = 578 + (i % 4) * 43,
        y = 143 + 40 * Math.floor(i / 4);
      c.fillStyle = i < 3 ? "#17776e" : i === 3 ? "#f7bd5b" : "#fcfffc";
      c.fillRect(x, y, 35, 33);
      c.fillStyle = i < 3 ? "white" : "#234b46";
      c.fillText(String(i + 1), x + 6, y + 24);
    }
    c.fillStyle = "#115d57";
    c.fillRect(374, 360, 150, 46);
    c.fillStyle = "white";
    c.fillText("Save & next", 398, 389);
  });
}
export function exam({
  B,
  C,
  hit,
  label,
  panel,
  paint,
  light,
  wood,
  prop,
  zone,
  actions,
  section,
}) {
  zone("exam");
  function wall(x, d, w, l, color = paper) {
    B(x, a + 2.11, d, w, 4.22, l, color);
    B(x, a + 0.116, d, w + 0.043, 0.232, l + 0.043, slate);
    hit(x, d, w, l, 4);
  }
  for (const x of [-6.66, 22.96]) wall(x, 9, 0.22, 18);
  for (const d of [0.08, 17.92]) wall(8.15, d, 29.6, 0.22);
  wall(6.31, 3.594, 0.224, 7.19);
  wall(6.31, 14.4, 0.224, 7.2);
  B(6.31, a + 3.61, 9, 0.288, 1.28, 3.68, paper);
  for (const d of [7.2, 10.8]) B(6.31, a + 1.49, d, 0.31, 2.98, 0.112, slate);
  B(6.31, a + 2.957, 9, 0.309, 0.117, 3.69, slate);
  label(
    6.13,
    a + 3.331,
    9,
    3.379,
    0.492,
    "LAB 401   /   EXAM IN PROGRESS",
    pine,
    paper,
    right,
  );
  label(
    6.498,
    a + 3.331,
    9,
    2.076,
    0.39,
    "4    /    LIFTS",
    pine,
    paper,
    -right,
  );
  label(
    0,
    a + 3.64,
    9.71,
    4.33,
    0.39,
    "04    •    EXAMINATION FLOOR",
    pine,
    paper,
  );
  // The stair core beside the lifts takes the west side of the lobby.
  for (const x of [4.41]) {
    prop("Areca", x, a, 12.32, 0, 1.38);
    hit(x, 12.32, 0.74, 0.74, 4, 1.76);
  }
  for (const d of [4.21]) {
    prop("PlumSofa", -5.78, a, d, Math.PI / 2);
    hit(-5.78, d, 1.12, 2.15, 4, 0.92);
    B(-6.483, a + 2.1, d, 0.137, 1.682, 2.61, "#a05e32", wood);
    label(-6.38, a + 2.11, d, 2.49, 1.54, "04", pine, paper, Math.PI / 2);
  }
  for (const d of [2.12, 16.1]) {
    prop("Areca", 21.97, a, d, 0, 1.18);
    hit(21.97, d, 0.56, 0.56, 4, 1.6);
  }
  besideCore(8.12, 9, 29.61, 18, (x, d, w, l) =>
    B(x, a + 4.16, d, w, 0.201, l, paper),
  );
  for (let x = -6; x < 23; x += 1.2)
    besideCore(x, 9, 0.02, 18, (x, d, w, l) =>
      B(x, a + 4.05, d, w, 0.026, l, "#bbc1b9"),
    );
  for (let d = 0.6; d < 18; d += 1.2)
    besideCore(8.1, d, 29.48, 0.021, (x, d, w, l) =>
      B(x, a + 4.05, d, w, 0.024, l, "#bbc1b9"),
    );
  for (let x = -5.4; x <= 22; x += 3.6) {
    for (let d of [1.78, 5.4, 9, 12.6, 16.2]) {
      if (touchesCore(x, d, 1.12, 0.8)) continue;
      B(x, a + 4.015, d, 1.12, 0.059, 0.799, alloy);
      B(x, a + 3.975, d, 1.036, 0.039, 0.726, "#fff9ed", light);
      for (let j of [-1, 0, 1])
        B(x + j * 0.26, a + 3.948, d, 0.009, 0.037, 0.732, alloy);
    }
  }
  for (let x of [-3.7, 0.36, 4.24, 8.97, 12.92, 16.87, 20.82]) {
    B(x, a + 2.032, 0.202, 3.521, 2.49, 0.155, slate);
    B(x, a + 2.03, 0.291, 3.375, 2.366, 0.055, "#c3dced", light);
    for (let j of [-1, 0, 1])
      B(x + j * 0.842, a + 2.04, 0.34, 0.048, 2.392, 0.053, slate);
    for (let j = 0; j < 13; j++)
      B(
        x,
        a + 3.146 - j * 0.092,
        0.397,
        3.516,
        0.079,
        0.109,
        "#b2bfc0",
        undefined,
        0,
        0.32,
      );
    B(x, a + 0.767, 0.321, 3.677, 0.114, 0.432, alloy);
  }
  // Timber battens, acoustic panels and the invigilator's board at the front.
  for (let d of [2.86, 15.14]) {
    for (let j = -18; j <= 18; j++) {
      B(22.735, a + 2.019, d + j * 0.139, 0.122, 4.036, 0.094, "#ae774e", wood);
    }
    B(22.59, a + 3.15, d, 0.421, 0.766, 2.175, "#ececed");
    for (let j = -2; j <= 2; j++)
      B(22.374, a + 2.975 + 0.045 * j, d, 0.022, 0.025, 1.96, slate);
  }
  for (const x of [8.51, 12.66, 16.81, 20.96]) {
    B(x, a + 2.122, 17.762, 2.95, 2.771, 0.104, blue);
    for (let j = -5; j <= 5; j++)
      B(x + j * 0.247, a + 2.122, 17.674, 0.009, 2.771, 0.067, alloy);
  }
  B(22.672, a + 2.076, 9, 0.231, 2.512, 7.423, slate);
  const board = paint(2048, 676, (c, w, h) => {
    c.fillStyle = "#f6f5eb";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#0d4c50";
    c.fillRect(0, 0, w, 158);
    c.font = "bold 67px Arial";
    c.fillStyle = "white";
    c.fillText("NUTECH     /     COMPUTER SCIENCE", 90, 107);
    c.fillStyle = "#f4d486";
    c.fillText("LAB 401", 1671, 107);
    c.fillStyle = "#1e363b";
    c.font = "bold 94px Arial";
    c.fillText("Data Structures", 89, 309);
    c.font = "54px Arial";
    c.fillText("CS 204     •     Final examination", 92, 399);
    c.fillStyle = "#0d4c50";
    c.fillRect(0, 470, w, 4);
    c.font = "bold 57px Arial";
    c.fillText("Keep your student card on the desk.", 92, 595);
    c.fillStyle = "#af482e";
    c.font = "bold 86px Arial";
    c.fillText("90 min", 1640, 354);
  });
  panel(22.547, a + 2.079, 9, 7.31, 2.411, board, right);
  label(
    22.775,
    a + 3.661,
    9,
    4.78,
    0.415,
    "EXAM IN PROGRESS",
    pine,
    paper,
    right,
  );
  const face = examScreen(paint);
  const screens = new T.InstancedMesh(
    new T.PlaneGeometry(0.688, 0.388),
    new T.MeshBasicMaterial({ map: face }),
    stations.length,
  );
  const transform = new T.Object3D();
  section().add(screens);
  // The monitor, stand, keyboard, numbered card, mouse and cable channel
  // are repeated as material batches shared by the entire room.
  for (const [k, { x, d }] of stations.entries()) {
    const seat = x - 0.741;
    B(x, a + 0.759, d, 0.898, 0.074, 1.895, "#c8945c", wood);
    B(x - 0.45, a + 0.76, d, 0.012, 0.07, 1.884, "#704b31");
    B(x + 0.376, a + 0.49, d, 0.062, 0.46, 1.812, "#2e414b");
    for (const s of [-1, 1]) {
      B(x, a + 0.362, d + s * 0.873, 0.127, 0.724, 0.076, alloy);
      B(x, a + 0.044, d + s * 0.873, 0.739, 0.077, 0.081, slate);
    }
    hit(x, d, 0.9, 1.883, 4, 0.85);
    B(x + 0.142, a + 0.827, d, 0.35, 0.043, 0.298, cable);
    B(x + 0.171, a + 1.017, d, 0.072, 0.423, 0.084, slate);
    B(x + 0.096, a + 1.213, d, 0.074, 0.469, 0.753, cable);
    B(x + 0.055, a + 1.003, d, 0.01, 0.008, 0.063, alloy);
    B(x + 0.055, a + 1.003, d + 0.285, 0.012, 0.006, 0.023, "#7bffd2", light);
    transform.position.set(x + 0.053, a + 1.225, -d);
    transform.rotation.y = right;
    transform.updateMatrix();
    screens.setMatrixAt(k, transform.matrix);
    B(x - 0.225, a + 0.819, d, 0.195, 0.036, 0.524, cable);
    for (let j = -2; j <= 2; j++)
      B(x - 0.228 + j * 0.035, a + 0.839, d, 0.026, 0.008, 0.482, "#535963");
    B(x - 0.211, a + 0.809, d + 0.44, 0.294, 0.018, 0.241, slate);
    C(x - 0.184, a + 0.839, d + 0.441, 0.13, 0.045, 0.079, cable);
    B(x - 0.233, a + 0.803, d - 0.5, 0.199, 0.011, 0.287, "#faf9ef");
    B(x - 0.246, a + 0.811, d - 0.407, 0.112, 0.007, 0.037, pine);
    for (let j = -2; j <= 2; j++)
      B(x - 0.238 + 0.021 * j, a + 0.81, d - 0.532, 0.012, 0.005, 0.117, alloy);
    prop("StudyChair", seat, a, d, Math.PI / 2);
    hit(seat, d, 0.604, 0.612, 4, 1);
  }
  actions.push({
    name: "Read exam notice",
    x: 7.34,
    d: 9,
    r: 1.56,
    i: 4,
    run() {
      return "CS 204 · Exam in progress. Please keep quiet.";
    },
  });
}
