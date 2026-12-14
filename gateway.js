import * as T from "three";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import fontData from "./gentilis.json";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
const pi = Math.PI;
export function gateway({
  B,
  C,
  wall,
  panel,
  masonry,
  add,
  paint,
  rand,
  scene,
  glass,
  dark,
  trim,
  sand,
  white,
}) {
  // Gatehouse and the two vehicle portals
  const font = new FontLoader().parse(fontData);
  for (let s of [-1, 1]) {
    masonry(13 * s, 3.55, 0, 6, 7.1, 6, "#e1b08c");
    masonry(17 * s, 2.9, 0, 3, 5.8, 5, "#e1b08c");
    wall(14.25 * s, 0, 8.5, 6, true);
    for (let y of [1.65, 5.35]) {
      for (let x of [11.45, 16.75]) {
        B(s * x, y, 3.03, 2.18, 1.67, 0.21, trim);
        for (let a of [-0.49, 0.49])
          B(s * x + a, y, 3.15, 0.91, 1.44, 0.05, glass);
        B(s * x, y - 0.86, 3.18, 2.32, 0.12, 0.36, dark);
      }
      for (let z of [-1.5, 0, 1.5]) B(s * 9.95, y, z, 0.14, 1.55, 1.36, glass);
    }
    B(s * 16.35, 6.56, 0, 4.5, 1.5, 6, sand);
    B(s * 16.35, 7.35, 0, 4.7, 0.16, 6.35, trim);
    B(s * 14.35, 3.05, 3.04, 0.14, 6.1, 0.2, trim);
    B(s * 10, 3.45, 3.06, 0.16, 6.9, 0.22, trim);
    B(s * 11.9, 7.98, 3.14, 1.95, 1.95, 0.18, trim);
    const seal = new T.TextureLoader().load("/seal.png");
    seal.colorSpace = T.SRGBColorSpace;
    const badge =
      s < 0
        ? seal
        : paint(256, 256, (c) => {
            for (const [r, col] of [
              [127, "#f2d479"],
              [120, "#2b4c75"],
              [95, "#9fc6c5"],
              [72, "#246085"],
            ]) {
              c.fillStyle = col;
              c.beginPath();
              c.arc(128, 128, r, 0, pi * 2);
              c.fill();
            }
            c.font = "bold 46px Arial";
            c.textAlign = "center";
            c.fillStyle = "white";
            c.fillText("CTTI", 128, 146);
          });
    panel(badge, s * 11.9, 7.98, 3.25, 1.83, 1.83);
    const letters = new TextGeometry(s < 0 ? "NUTECH" : "CTTI", {
      font,
      size: 1.03,
      depth: 0.13,
      curveSegments: 4,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 1,
    });
    letters.center();
    const mesh = new T.Mesh(
      letters,
      new T.MeshLambertMaterial({ color: white }),
    );
    mesh.position.set(s * 5.96, 7.98, 3.22);
    mesh.castShadow = true;
    scene.add(mesh);
    for (let x of [3.4, 6, 8.6])
      for (let z of [-2, 0, 2]) C(s * x, 6.69, z, 0.36, 0.07, 0.36, "#ffeead");
    for (let x = 19; x < (s < 0 ? 126 : 84); x += 3) {
      B(s * x, 1.5, 0, 0.38, 3, 0.4, trim);
      for (let i = 1; i < 12; i++)
        B(s * (x + i / 4), 1.3, 0, 0.055, 2.6, 0.07, dark);
      for (let y of [0.28, 2.36]) B(s * (x + 1.5), y, 0, 3, 0.09, 0.1, dark);
    }
    const length = s < 0 ? 109 : 66;
    wall(s * (18.5 + length / 2), 0, length, 1);
    for (let i = 0; i < 22; i++)
      B(s * (8.15 + i * 0.08), 1.23, -2, 0.045, 2.46, 0.08, dark);
    for (let y of [0.1, 1, 2.38]) B(s * 9, y, -2, 1.82, 0.09, 0.11, dark);
    wall(s * 9, -2, 1.8, 0.12);
  }
  masonry(0, 7.9, 0, 28.8, 2.35, 6, "#e3b895");
  for (let y of [6.74, 9.1]) B(0, y, 0, 29, 0.14, 6.26, trim);
  B(0, 9.22, 0, 29.18, 0.12, 6.42, "#b78560");
  masonry(0, 3.5, 0, 3.85, 7, 6, "#d9ac89");
  masonry(0, 2.45, 2.5, 4.25, 4.9, 1.65, "#987052", 2);
  B(0, 2.39, 3.35, 2.85, 3.98, 0.12, "#643d36");
  for (let i = 0; i < 16; i++)
    B(0, 0.5 + i * 0.25, 3.42, 2.78, 0.021, 0.02, "#85554a");
  wall(0, 0, 4.25, 6.7, true);
  const flag = paint(450, 300, (c) => {
    c.fillStyle = "white";
    c.fillRect(0, 0, 450, 300);
    c.fillStyle = "#006044";
    c.fillRect(110, 0, 340, 300);
    for (let [x, y, r, color] of [
      [278, 150, 90, "white"],
      [302, 128, 81, "#006044"],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, pi * 2);
      c.fillStyle = color;
      c.fill();
    }
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      let a = (pi * i) / 5 - 0.85,
        r = i % 2 ? 14 : 35;
      c.lineTo(315 + Math.cos(a) * r, 119 + Math.sin(a) * r);
    }
    c.fillStyle = "white";
    c.fill();
  });
  B(0, 6.16, 3.1, 2.88, 1.95, 0.14, trim);
  panel(flag, 0, 6.16, 3.18, 2.74, 1.82);
  const barrierPaint = paint(1024, 256, (c) => {
    c.fillStyle = "#28292a";
    c.fillRect(0, 0, 1024, 256);
    for (let i = -1; i < 5; i++) {
      c.fillStyle = "#e8ac28";
      c.beginPath();
      c.moveTo(i * 256, 0);
      c.lineTo(i * 256 + 125, 0);
      c.lineTo(i * 256 + 236, 256);
      c.lineTo(i * 256 + 111, 256);
      c.fill();
    }
    for (let i = 0; i < 43000; i++) {
      c.fillStyle = rand() > 0.5 ? "#170e0b3b" : "#fff8e325";
      c.fillRect(rand() * 1024, rand() * 256, rand() * 4, 1 + rand() * 2);
    }
    for (let i = 0; i < 92; i++) {
      c.fillStyle = "#736e62";
      c.fillRect(rand() * 1024, rand() * 256, rand() * 18, rand() * 3);
    }
  });
  const barrierMat = new T.MeshLambertMaterial({ map: barrierPaint });
  const shape = new T.Shape();
  shape.moveTo(-0.44, 0);
  shape.lineTo(0.44, 0);
  shape.lineTo(0.44, 0.21);
  shape.lineTo(0.2, 0.51);
  shape.lineTo(0.16, 1.02);
  shape.lineTo(-0.16, 1.02);
  shape.lineTo(-0.2, 0.51);
  shape.lineTo(-0.44, 0.21);
  shape.closePath();
  const divider = new T.ExtrudeGeometry(shape, {
    depth: 2.88,
    bevelThickness: 0.023,
    bevelSize: 0.024,
    bevelSegments: 2,
  });
  const points = divider.attributes.position;
  for (let i = 0; i < points.count; i++)
    divider.attributes.uv.setXY(
      i,
      (points.getZ(i) + points.getX(i) * 0.9 + 0.48) / 3.85,
      points.getY(i),
    );
  for (let z of [5, 8, 11, -6, -9, -12]) {
    add(divider, 0, 0.025, z - 1.44, 1, 1, 1, "white", 0, 0, 0, barrierMat);
    for (let s of [-1, 1]) {
      B(s * 0.188, 0.85, z + 0.99, 0.041, 0.125, 0.23, "#eae5cb");
      B(s * 0.214, 0.85, z + 0.99, 0.02, 0.09, 0.19, "#cc351f");
    }
  }
  wall(0, 8, 0.8, 9);
  wall(0, -9, 0.8, 9);
}
