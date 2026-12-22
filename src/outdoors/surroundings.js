import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { groundHeight } from "./layout";
import { wind } from "../engine/wind";

// Everything here follows public campus photographs: the flower medallion on
// the lawn, the ringed paving by the Admin Block, the flags on the mound, the
// neighbourhood of sector I-12 and the Margalla Hills to the north.
export function surroundings({ scene, L, B, C, paint, sign, wall, leaves }) {
  const pi = Math.PI;
  let seed = 7919;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  hills(scene);
  town(scene, rand);
  medallion();
  paving();
  roads();
  flags();
  boards();

  function medallion() {
    const cx = 7,
      cz = -52.4;
    const flower = (r, a, color, size) => {
      const x = cx + Math.sin(a) * r,
        z = cz + Math.cos(a) * r * 0.86;
      L(
        x,
        groundHeight(x, z) + size * 0.45,
        z,
        size,
        size * 0.8,
        size,
        color,
        0,
        a * 3,
      );
    };
    const ring = (r, color, size, gaps = 0) => {
      const count = Math.round((2 * pi * r) / (size * 0.86));
      for (let i = 0; i < count; i++) {
        const a = (i / count) * 2 * pi;
        if (gaps && Math.sin(a * gaps) > 0.82) continue;
        flower(r + (rand() - 0.5) * 0.1, a, color, size * (0.85 + rand() * 0.3));
      }
    };
    ring(4.2, "#d61f4c", 0.36);
    ring(3.86, "#ef3d5f", 0.34);
    ring(3.3, "#4d2a86", 0.36, 8);
    ring(2.96, "#5e379c", 0.34, 8);
    ring(2.35, "#fff3e2", 0.32);
    ring(1.8, "#ffc62e", 0.34);
    ring(1.45, "#ff9d24", 0.32);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 5; j++)
        flower(1.95 + j * 0.42, (i * pi) / 4, "#e8386a", 0.28);
    const y = groundHeight(cx, cz);
    C(cx, y + 0.18, cz, 1.7, 0.5, 1.7, "#d8c9ad");
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      leaves(cx + Math.sin(a) * 0.35, y + 0.75, cz + Math.cos(a) * 0.35, 0.95, 5);
    }
    wall(cx, cz, 1.8, 1.8);
  }

  // Interlocking white rings laid into the grey paving at the Admin entrance.
  function paving() {
    const map = paint(512, 512, (c) => {
      c.strokeStyle = "#f7f1e4";
      for (const [x, y] of [
        [0, 0],
        [512, 0],
        [0, 512],
        [512, 512],
        [256, 256],
      ])
        for (let r = 34; r < 190; r += 44) {
          c.lineWidth = 11;
          c.beginPath();
          c.arc(x, y, r, 0, 2 * pi);
          c.stroke();
        }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(2, 5);
    map.anisotropy = 8;
    const rings = new T.Mesh(
      new T.PlaneGeometry(13.2, 33),
      new T.MeshLambertMaterial({
        map,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    rings.rotation.x = -pi / 2;
    rings.position.set(63, 2.612, -77);
    rings.receiveShadow = true;
    scene.add(rings);
  }

  function roads() {
    // Lane dashes and a zebra crossing on the service road by the gate.
    const paintWhite = "#e9e4d6",
      paintYellow = "#e3b53b";
    const y = (x, z) => groundHeight(x, z) + 0.004;
    for (let z = -150; z < 44; z += 6) {
      if (z > -48 && z < -22) continue;
      B(-111.5, y(-111.5, z), z, 0.16, 0.012, 2.6, paintWhite);
    }
    for (const x of [-122.6, -100.6])
      for (let z = -150; z < 44; z += 4) {
        if (z > -56 && z < -14) continue;
        B(x, y(x, z), z, 0.12, 0.012, 4, paintYellow);
      }
    for (let i = 0; i < 9; i++)
      B(-107.4 + i * 0.95, y(-107, -22), -22, 0.52, 0.014, 3.2, paintWhite);
    // Parking bays beside the Labs Block.
    for (let i = 0; i <= 5; i++) B(-61.4, 0.006, -146 + i * 2.9, 5.2, 0.012, 0.1, paintWhite);
  }

  function flags() {
    // Pakistan's national flag: white at the hoist, crescent and star on green.
    const green = "#01602c";
    const map = paint(384, 256, (c, w = 384, h = 256) => {
      const cx = w * 0.625,
        cy = h / 2;
      c.fillStyle = "#fff";
      c.fillRect(0, 0, w, h);
      c.fillStyle = green;
      c.fillRect(w / 4, 0, w, h);
      for (const [x, y, r, fill] of [
        [cx, cy, h * 0.3, "#fff"],
        [cx + h * 0.075, cy - h * 0.066, h * 0.275, green],
      ]) {
        c.fillStyle = fill;
        c.beginPath();
        c.arc(x, y, r, 0, 2 * pi);
        c.fill();
      }
      c.fillStyle = "#fff";
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = h * (i % 2 ? 0.038 : 0.1),
          a = (i * pi) / 5 + 0.72;
        c.lineTo(cx + h * 0.13 + Math.sin(a) * r, cy - h * 0.12 - Math.cos(a) * r);
      }
      c.fill();
    });
    const cloth = new T.PlaneGeometry(2.7, 1.72, 18, 6).translate(1.35, 0, 0);
    for (let i = 0; i < 5; i++) {
      const material = new T.MeshLambertMaterial({
        map,
        side: T.DoubleSide,
      });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.windClock = wind;
        shader.vertexShader =
          "uniform float windClock;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `
            #include <begin_vertex>
            float free=position.x*.37;
            transformed.z+=free*.3*sin(position.x*2.9-windClock*5.2+${(i * 1.7).toFixed(1)});
            transformed.y-=free*free*.16;
          `,
          );
      };
      const flag = new T.Mesh(cloth, material);
      const x = -30 + (i - 2) * 3.1,
        z = -51.63;
      flag.position.set(x + 0.04, groundHeight(x, z) + 7.8, z);
      scene.add(flag);
    }
  }

  // The blue direction boards on the main walk.
  function boards() {
    for (const [x, z, text] of [
      [-57.2, -46.6, "Academic Block"],
      [54.6, -46.6, "Admin Block"],
      [-57.2, -23.6, "CTTI"],
    ]) {
      const y = groundHeight(x, z);
      for (const s of [-1, 1]) C(x + s * 0.72, y + 1.3, z, 0.08, 2.6, 0.08, "#8d9499");
      B(x, y + 2.35, z, 1.9, 1.25, 0.07, "#1457a8");
      sign("NUTECH", x, y + 2.68, z + 0.05, 1.6, 0.3, "#ffffff", "transparent");
      sign(text + "  ↑", x, y + 2.17, z + 0.05, 1.75, 0.34, "#ffffff", "transparent");
      wall(x, z, 1.7, 0.2);
    }
  }
}

// Overlapping ridge lines, hazier with distance. One draw call.
function hills(scene) {
  const parts = [];
  const noise = (a, k) =>
    Math.sin(a * 5 + k) * 0.5 +
    Math.sin(a * 11 + k * 2.3) * 0.27 +
    Math.sin(a * 23 + k * 3.1) * 0.14 +
    Math.sin(a * 53 + k) * 0.06 +
    Math.sin(a * 97 + k * 5) * 0.03;
  // North sits towards +x/-z in local coordinates. The range is tallest there.
  const north = (-125.3 * Math.PI) / 180;
  for (const [layer, [radius, height, low, high]] of [
    [286, 74, "#a9c2cb", "#86a9b8"],
    [270, 50, "#93b0ab", "#769c98"],
    [252, 26, "#7f9b80", "#64866a"],
  ].entries()) {
    const count = 260,
      pos = [],
      col = [],
      index = [];
    const a0 = new T.Color(low),
      a1 = new T.Color(high),
      tone = new T.Color();
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * Math.PI * 2;
      const facing = 0.5 + 0.5 * Math.cos(a - north);
      const top =
        height * (0.28 + 0.9 * facing) * (0.78 + 0.34 * noise(a, layer * 2.1));
      for (const [k, y] of [
        [0, -14],
        [1, top * 0.55],
        [2, top],
      ]) {
        const r = radius + k * 5;
        pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
        tone.copy(a0).lerp(a1, k / 2);
        tone.multiplyScalar(1 + 0.07 * noise(a * 3, layer + 4) * k);
        col.push(tone.r, tone.g, tone.b);
      }
      if (i < count)
        for (const k of [0, 1]) {
          const s = i * 3 + k;
          index.push(s, s + 1, s + 3, s + 3, s + 1, s + 4);
        }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(index);
    parts.push(g);
  }
  const range = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      fog: false,
    }),
  );
  range.name = "Margalla Hills";
  // Follows the viewer like the sky, so it stays out of reach.
  range.onBeforeRender = (_, __, camera) => {
    range.position.set(camera.position.x, 0, camera.position.z);
    range.updateMatrixWorld();
    range.modelViewMatrix.multiplyMatrices(
      camera.matrixWorldInverse,
      range.matrixWorld,
    );
  };
  range.frustumCulled = false;
  range.renderOrder = 9;
  scene.add(range);
}

// Low houses and trees beyond the boundary wall. Two instanced draw calls.
function town(scene, rand) {
  const houses = [],
    canopies = [];
  const t = new T.Object3D();
  const walls = ["#e8dcc6", "#d9c8ad", "#efe8da", "#c9b299", "#b98f74", "#dfd9cf"];
  for (let i = 0; i < 1500 && houses.length < 520; i++) {
    const x = -250 + rand() * 480,
      z = -300 + rand() * 480;
    // Keep clear of the campus and the road along its gate.
    if (x > -132 && x < 101 && z > -167 && z < 54) continue;
    if (x > -150 && x < -96) continue;
    if (Math.hypot(x + 15, z + 57) > 246) continue;
    const gx = Math.round(x / 13) * 13,
      gz = Math.round(z / 15) * 15;
    const h = 3.4 * (1 + Math.floor(rand() * 2.7));
    if (rand() < 0.3) {
      t.position.set(gx + rand() * 6, 2.4, gz + rand() * 6);
      t.scale.setScalar(4.5 + rand() * 4);
      t.scale.y *= 0.85;
      t.rotation.set(0, rand() * 6, 0);
      t.updateMatrix();
      canopies.push([t.matrix.clone(), new T.Color(["#55713e", "#47643a", "#6b8246"][i % 3])]);
      continue;
    }
    if (houses.some(([, , a, b]) => a === gx && b === gz)) continue;
    t.position.set(gx, h / 2, gz);
    t.scale.set(8 + rand() * 3, h, 9 + rand() * 4);
    t.rotation.set(0, 0, 0);
    t.updateMatrix();
    houses.push([t.matrix.clone(), new T.Color(walls[Math.floor(rand() * walls.length)]), gx, gz]);
  }
  const facade = new T.MeshLambertMaterial();
  facade.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 wp;varying vec3 wn;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;wn=normal;`,
      );
    s.fragmentShader =
      "varying vec3 wp;varying vec3 wn;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        if(abs(wn.y)<.5){
          float u=abs(wn.x)>.5?wp.z:wp.x;
          vec2 cell=fract(vec2(u/2.6,wp.y/3.4));
          float pane=step(.3,cell.x)*step(cell.x,.7)*step(.35,cell.y)*step(cell.y,.75);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.2),pane*.8);
          diffuseColor.rgb*=.8+.2*step(.05,cell.y);
        }else diffuseColor.rgb*=.86;`,
      );
  };
  for (const [items, geo, material, name] of [
    [houses, new T.BoxGeometry(), facade, "Neighbourhood"],
    [
      canopies,
      new T.IcosahedronGeometry(0.62, 1),
      new T.MeshLambertMaterial({ flatShading: true }),
      "Neighbourhood trees",
    ],
  ]) {
    const mesh = new T.InstancedMesh(geo, material, items.length);
    mesh.name = name;
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    scene.add(mesh);
  }
}
