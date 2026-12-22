import { texture } from "../engine/resources";
import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { paint } from "../outdoors/campus";

import {
  base,
  level,
  stops,
  floorAt,
  besideCafe,
  cafeEntry,
  inCore,
  coreHeight,
  corePass,
  besideCore,
  touchesCore,
  nearestStop,
} from "./floors";
import { stairCore } from "./stairs";
import { fittings } from "./fittings";
import { colour } from "./colour";
import { exam } from "./exam";
import { cafe } from "./cafe";
import { library, stairwell } from "./library";
import { modelBatch } from "../engine/models";
export { base, level, destinations, location } from "./floors";

export function makeInterior(scene) {
  const building = new T.Group();
  building.position.set(-7, base, -128);
  scene.add(building);
  const ivory = "#f4f0e6",
    silver = "#a7acaf",
    coal = "#272d35",
    ink = "#162630",
    teal = "#005551",
    gold = "#e8b853",
    red = "#ba1a30",
    leaf = "#687d41";
  const batches = new Map(),
    box = new T.BoxGeometry(),
    rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.13),
    cyl = new T.CylinderGeometry(0.5, 0.5, 1, 16),
    ball = new T.SphereGeometry(0.5, 8, 6);
  const t = new T.Object3D();
  const byFloor = () =>
    Object.fromEntries(stops.map(({ floor }) => [floor, []]));
  const blocks = byFloor(),
    shades = byFloor(),
    actions = [];
  let seed = 479;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const woodMap = texture("fine_grained_wood.webp"),
    tileMap = texture("marble_01.webp"),
    speckle = texture("terrazzo_tiles.webp");
  // Light falloff, cove lighting and contact darkening in local building coordinates.
  function finish(kind) {
    const mat = new T.MeshBasicMaterial();
    mat.customProgramCacheKey = () => kind;
    mat.onBeforeCompile = (s) => {
      s.uniforms.timber = { value: woodMap };
      s.uniforms.stone = { value: tileMap };
      s.uniforms.grain = { value: speckle };
      s.vertexShader =
        "varying vec3 P; varying vec3 N;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
    #include <begin_vertex>
    P=(instanceMatrix*vec4(position,1.)).xyz;
    N=normalize(mat3(instanceMatrix)*normal);
   `,
        );
      s.fragmentShader =
        "uniform sampler2D timber,stone,grain; varying vec3 P;varying vec3 N;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    vec3 n=normalize(N);
    vec2 coord=abs(n.y)>.64?P.xz:abs(n.x)>.64?P.zy:P.xy;
    float y=mod(P.y+.016,4.25);

    float lamp=length(mod(P.xz+vec2(1.5,0.),3.)-1.5);
    float pool=exp(-lamp*lamp*.91)*smoothstep(1.5,4.2,y);
    float edge=min(abs(abs(P.x)-7.5),min(abs(18.+P.z),abs(P.z)));
    float ao=(.74+.26*smoothstep(.0,.56,y))*(.79+.21*smoothstep(0.,.46,4.25-y));
    vec3 light=vec3(1.09,1.02,.95)*(.84+.17*n.y+.095*n.z-.06*n.x+.34*pool);
    light+=vec3(.18,.24,.31)*exp(-abs(P.z)*.48);
    float edgeShadow=smoothstep(.0,1.2,min(abs(abs(P.x)-7.5),min(abs(P.z),abs(P.z+18.))));
    light*=.78+.13*edgeShadow;
    light*=.83+.17*smoothstep(.02,.8,abs(y-4.14));
    light*=.77+.23*smoothstep(.02,.66,min(abs(abs(P.x)-22.98),abs(P.z+17.94)));
    light+=vec3(1.,.85,.61)*.19*smoothstep(.6,1.,sin(P.x*1.6))*exp(-abs(P.z)*.32);

    light*=mix(ao,1.,abs(n.y)*.84)*(.79+.21*smoothstep(0.,.35,edge)+.13*(1.-abs(n.y)));
    float g=texture2D(grain,coord*.43).r;
    diffuseColor.rgb*=light*(.94+g*.33);
    ${kind === "wood" ? "diffuseColor.rgb*=texture2D(timber,coord*vec2(.43,.82)).rgb*vec3(5.9,6.6,7.8);" : ""}
    ${kind === "tile" ? "diffuseColor.rgb*=texture2D(stone,coord*.27).rgb*vec3(1.67,1.96,2.47);" : ""}
    ${kind === "metal" ? "diffuseColor.rgb*=.8+.23*sin(coord.x*5.)+.16*cos(coord.x*13.)+.12*sin(coord.y*3.);" : ""}
   `,
        );
    };
    return mat;
  }
  const standard = finish("paint"),
    wood = finish("wood"),
    marble = finish("tile"),
    metal = finish("metal");
  const light = new T.MeshBasicMaterial({ color: 0xffffff }),
    glass = new T.MeshBasicMaterial({
      color: 0xa8ddf9,
      transparent: true,
      opacity: 0.135,
      depthWrite: false,
    });
  let zone = "atrium";
  const zones = new Map();
  const extras = new Map();
  function section(name = zone) {
    if (!zones.has(name)) {
      const group = new T.Group();
      group.name = name;
      building.add(group);
      zones.set(name, group);
    }
    return zones.get(name);
  }
  function prop(name, x, y, d, rotation = 0, scale = 1, tint) {
    if (!extras.has(zone)) extras.set(zone, modelBatch(section(), true));
    extras.get(zone).place(name, x, y, -d, rotation, scale, tint);
  }
  function piece(
    geo,
    x,
    y,
    d,
    w,
    h,
    l,
    col,
    mat = standard,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    t.position.set(x, y, -d);
    t.scale.set(w, h, l);
    t.rotation.set(rx, ry, rz, "YXZ");
    t.updateMatrix();
    const key = [zone, geo.id, mat.id].join("/");
    if (!batches.has(key)) batches.set(key, { geo, mat, items: [], zone });
    batches.get(key).items.push([t.matrix.clone(), new T.Color(col)]);
  }
  const B = (...args) => piece(box, ...args),
    C = (...args) => piece(cyl, ...args),
    R = (...args) => piece(rounded, ...args);
  function hit(x, d, w, l, i = 0, h = 3, shadow = true) {
    blocks[i].push([x - w / 2, d - l / 2, x + w / 2, d + l / 2, h]);
    if (shadow) shades[i].push([x, d, w, l]);
  }
  function panel(x, y, d, w, h, map, angle = 0) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    m.position.set(x, y, -d);
    m.rotation.y = angle;
    section().add(m);
    return m;
  }
  const label = (x, y, d, w, h, str, bg = teal, fg = ivory, rot = 0) => {
    const map = paint(
      Math.min(1024, Math.round((112 * w) / h)),
      112,
      (c, W) => {
        if (bg) {
          c.fillStyle = bg;
          c.fillRect(0, 0, W, 112);
        }
        c.font = "bold 71px Arial";
        c.textAlign = "center";
        c.fillStyle = fg;
        c.fillText(str, W / 2, 82, W * 0.92);
      },
    );
    return panel(x, y, d, w, h, map, rot);
  };
  const badge = texture("seal.png");
  function pot(x, d, i = 0, s = 1) {
    const a = level * i;
    hit(x, d, 0.55 * s, 0.55 * s, i, 1.3);
    C(x, a + 0.3 * s, d, 0.5 * s, 0.6 * s, 0.5 * s, ivory);
    C(x, a + 0.6 * s, d, 0.54 * s, 0.07 * s, 0.54 * s, silver);
    C(x, a + 0.64 * s, d, 0.46 * s, 0.015, 0.46 * s, "#45372b");
    for (let j = 0; j < 20; j++) {
      const phi = j * 2.4,
        r = (0.09 + rand() * 0.26) * s;
      piece(
        ball,
        x + Math.sin(phi) * r,
        a + s * (0.87 + rand() * 0.45),
        d - Math.cos(phi) * r,
        0.18 * s,
        (0.64 + rand() * 0.41) * s,
        0.044 * s,
        [leaf, "#2a6135", "#4d7134", "#90a04e"][j % 4],
        standard,
        phi,
        r * 2,
      );
    }
  }
  const halo = paint(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#fff5d3dc");
    grad.addColorStop(0.23, "#fff2c544");
    grad.addColorStop(1, "#fff4e000");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  const glow = new T.SpriteMaterial({
    map: halo,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.64,
  });
  function downlight(x, y, d) {
    if (touchesCore(x, d, 0.3, 0.3)) return;
    C(x, y, d, 0.235, 0.035, 0.235, silver);
    C(x, y - 0.024, d, 0.19, 0.028, 0.19, "#fff8e4", light);
    if (Math.abs(x) < 7.5 && y < 10) {
      const shine = new T.Sprite(glow);
      shine.position.set(x, y - 0.07, -d);
      shine.scale.setScalar(1.2);
      section().add(shine);
    }
  }
  // Structure, doorway reveals, ceiling grids and raised gallery
  for (let i = 0; i < 2; i++) {
    const a = i * level;
    for (const s of [-1, 1]) {
      for (const [d, l] of [
        [1.75, 3.5],
        [12.25, 11.5],
      ]) {
        B(s * 7.5, a + 2.1, d, 0.26, 4.2, l, ivory);
        B(s * 7.5, a + 0.1, d, 0.31, 0.2, l, coal);
        hit(s * 7.5, d, 0.26, l, i);
      }
      B(s * 7.5, a + 3.58, 5, 0.3, 1.39, 3.04, ivory);
      for (const d of [3.5, 6.5])
        B(s * 7.5, a + 1.47, d, 0.37, 2.94, 0.13, coal);
      B(s * 7.5, a + 2.91, 5, 0.37, 0.12, 3.15, coal);
      label(
        s * 7.3,
        a + 3.28,
        5,
        2.96,
        0.44,
        s < 0
          ? i
            ? "Student lounge"
            : "Café"
          : i
            ? "Classroom"
            : "Computer Lab",
        teal,
        ivory,
        (-s * Math.PI) / 2,
      );
      B(23.05 * s, a + 2.1, 9, 0.22, 4.3, 18, ivory);
      B(23 * s, a + 0.1, 9, 0.28, 0.2, 18, coal);
      if (!i && s < 0) {
        B(-11.2, 2.1, 0.08, 7.4, 4.25, 0.19, ivory);
      } else {
        B(s * 13, a + 2.1, 0.08, 10.95, 4.25, 0.19, ivory);
        B(s * 20.5, a + 2.1, 0.08, 5, 4.25, 0.19, ivory);
      }
      B(5.66 * s, a + 2.1, 0.12, 3.7, 4.25, 0.26, ivory);
      B(15.3 * s, a + 4.15, 9, 15.6, 0.19, 18, ivory);
      for (let x = 9; x <= 22; x += 3)
        for (let d = 1.5; d < 18; d += 3) downlight(s * x, a + 4.03, d);
      for (let d = 1; d <= 17; d += 1.2)
        B(15.25 * s, a + 4.046, d, 15.4, 0.019, 0.015, "#bebeb8");
      for (let x = 8; x <= 22; x += 1.2)
        B(x * s, a + 4.046, 9, 0.016, 0.019, 18, "#bebeb8");
      for (let x of [12, 18])
        for (let d of [6, 12]) {
          B(s * x, a + 4.02, d, 0.95, 0.08, 0.95, ivory);
          for (let j = 0; j < 9; j++)
            B(
              s * x,
              a + 3.971,
              d + (j - 4) * 0.08,
              0.72,
              0.021,
              0.039,
              "#585c5c",
            );
        }
    }
    B(0, a + 2.13, 18.07, 46.4, 4.3, 0.24, ivory);
    B(0, a + 0.1, 17.94, 46, 0.2, 0.08, coal);
    hit(0, 18.08, 46.3, 0.26, i);
    for (const s of [-1, 1]) {
      hit(s * 23.06, 9, 0.2, 18, i);
      if (!i && s < 0)
        besideCafe(-23.03, -1.61, (x, w) => hit(x, 0.055, w, 0.2));
      else hit(s * 12.32, 0.055, 21.42, 0.2, i);
    }
    if (i) hit(0, 0.08, 3.6, 0.2, 1);
  }

  // The roof, beams and gallery stop at the stair core walls.
  besideCore(0, 9, 15.4, 18, (x, d, w, l) => B(x, 8.54, d, w, 0.25, l, ivory));
  for (let x = -6; x <= 6; x += 3)
    for (let d = 1.5; d <= 17; d += 3) downlight(x, 8.39, d);
  for (let d of [3, 7.6, 14.9])
    besideCore(0, d, 15, 0.33, (x, d, w, l) => B(x, 8.28, d, w, 0.3, l, ivory));
  function slab(x, d, w, l) {
    besideCore(x, d, w, l, (x, d, w, l) => {
      B(x, 4.11, d, w, 0.27, l, ivory);
      B(x, 3.944, d, w, 0.074, l, "#dfd5bf");
    });
  }
  slab(0, 1.26, 15, 2.52);
  slab(0, 16.5, 15, 3);
  slab(-2, 8.65, 11, 2.3);
  slab(-5.18, 12.4, 4.64, 5.2);
  slab(3.18, 12.4, 0.64, 5.2);
  slab(0, 13.74, 5.72, 2.52);
  slab(7, 11.25, 1, 7.5);
  for (let s of [-1, 1]) slab(6.16 * s, 5.01, 2.68, 5);
  function fence(x, d, len, side = false) {
    const dir = side ? 1 : 0;
    hit(x, d, side ? 0.085 : len, side ? len : 0.085, 1, 1, false);
    for (let i = 0; i <= Math.ceil(len / 1.25); i++) {
      const off = (len * i) / Math.ceil(len / 1.25) - len / 2;
      B(x + (1 - dir) * off, 4.8, d + dir * off, 0.058, 1.1, 0.058, coal);
    }
    for (let j = 0; j < 5; j++)
      B(
        x,
        4.41 + j * 0.225,
        d,
        side ? 0.054 : len,
        j === 4 ? 0.084 : 0.033,
        side ? len : 0.054,
        j === 4 ? "#a6784a" : coal,
      );
  }
  fence(0, 2.55, 9.7);
  fence(-0.65, 7.53, 8.5);
  for (const s of [-1, 1]) fence(4.85 * s, 5, 5, true);
  fence(3.55, 11.25, 7.5, true);
  fence(6.46, 11.25, 7.5, true);
  B(-4.83, 2, 7.53, 0.32, 4, 0.32, ivory);
  hit(-4.83, 7.53, 0.32, 0.32);
  // Staircase with continuous walk surface between treads
  for (let n = 0; n < 24; n++) {
    const d = 7.5 + ((n + 0.5) * 7.5) / 24,
      top = ((n + 1) * level) / 24;
    B(5, top - 0.105, d, 2.85, 0.21, 0.322, "#77716b", marble);
    B(5, top, d - 0.14, 2.85, 0.02, 0.041, ivory);
    if (n % 3 === 0)
      for (let x of [3.59, 6.41]) B(x, top + 0.48, d, 0.049, 0.97, 0.049, coal);
  }
  for (const x of [3.59, 6.41]) {
    for (let h of [0.47, 1.02])
      B(
        x,
        level / 2 + h,
        11.25,
        0.067,
        0.073,
        8.62,
        coal,
        standard,
        0,
        Math.atan(level / 7.5),
      );
    hit(x, 11.25, 0.08, 7.55, 0, 1);
  }
  hit(5, 15.03, 3, 0.05, 0);
  B(
    5,
    2.02,
    11.25,
    2.82,
    0.19,
    8.62,
    ivory,
    standard,
    0,
    Math.atan(level / 7.5),
  );
  label(5, 6.34, 17.91, 2.48, 0.48, "01   Upper gallery");
  // Lift landings are constructed only on the accessible floors.
  for (const { floor: i } of stops) {
    zone = i < 2 ? "atrium" : "lift" + i;
    const a = i * level;
    B(0, a + 1.97, 13.75, 5.7, 3.91, 2.62, "#cfb797", marble);
    for (let x of [-2.59, 0, 2.59])
      B(x, a + 1.97, 11.2, 0.52, 3.91, 2.64, "#cfb797", marble);
    B(0, a + 3.44, 11.2, 5.69, 1.22, 2.67, "#cfb797", marble);
    hit(0, 12.52, 5.72, 5.08, i);
    for (let s of [-1, 1]) {
      label(
        s * 1.29,
        a + 3.09,
        9.77,
        0.54,
        0.21,
        i === 0 ? "▲  G" : "▼  " + i,
        "#161e21",
        "#ff985b",
      );
    }
    // Polished brown granite around both doorways.
    for (const s of [-1, 1]) {
      for (const u of [-0.96, 0.96])
        B(s * 1.29 + u, a + 1.45, 9.83, 0.2, 2.9, 0.06, "#4a372c");
      B(s * 1.29, a + 2.93, 9.83, 2.12, 0.17, 0.06, "#4a372c");
    }
    B(0, a + 1.23, 9.78, 0.22, 0.46, 0.08, coal);
    for (let y of [1.15, 1.3])
      C(0, a + y, 9.73, 0.073, 0.032, 0.073, gold, light, 0, Math.PI / 2);
    for (let x of [-2.47, 0, 2.47]) downlight(x, a + 3.87, 8.56);
  }
  zone = "atrium";
  const history = paint(2048, 256, (c, W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#0a334a");
    g.addColorStop(1, "#276c82");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.strokeStyle = "#70cece66";
    c.lineWidth = 2;
    for (let i = 0; i < 32; i++) {
      c.beginPath();
      c.moveTo(0, 20 + i * 4);
      c.bezierCurveTo(710, 400 - i * 10, 1220, -90 + i * 12, W, i * 6);
      c.stroke();
    }
    c.textAlign = "center";
    c.fillStyle = "#fff8e5";
    c.font = "bold 79px Arial";
    c.fillText("NATIONAL UNIVERSITY OF TECHNOLOGY", 1024, 123);
    c.fillStyle = "#f5d99c";
    c.font = "40px Arial";
    c.fillText("U N I V E R S I T Y   F O R   I N D U S T R Y", 1024, 194);
  });
  B(-0.6, 4.18, 7.5, 8.28, 1.28, 0.37, "#bf9271", wood);
  panel(-0.6, 4.18, 7.298, 7.95, 1.05, history);
  for (let h of [3.52, 4.84]) B(-0.6, h, 7.3, 8.28, 0.052, 0.053, gold, light);
  label(
    -0.67,
    3.16,
    7.426,
    6.3,
    0.41,
    "←  Café           Lifts  ↑           Computer Lab  →",
    ink,
    ivory,
  );
  pot(3.04, 9.12, 0, 1.16);
  for (let x of [-6.85, 6.85]) pot(x, 0.73, 1);
  label(
    0,
    3.619,
    9.783,
    4.437,
    0.286,
    "Library     •     Levels 6 & 7",
    ink,
    ivory,
  );
  label(
    0,
    level + 3.619,
    9.783,
    4.437,
    0.286,
    "Library     •     Levels 6 & 7",
    ink,
    ivory,
  );
  for (const side of [-1, 1]) {
    for (let j = -1; j <= 1; j++)
      prop(
        "Screen",
        side * 4.84,
        level + 0.12,
        5 + j * 1.64,
        Math.PI / 2,
        0.68,
      );
  }
  // Animated lift doors and two enclosed cars. Both cars are available on demand.

  const brushed = paint(256, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (const [u, col] of [
      [0, "#807e7d"],
      [0.24, "#b4b0af"],
      [0.45, "#ccc8c6"],
      [0.86, "#a39e99"],
      [1, "#8d8782"],
    ])
      g.addColorStop(u, col);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3500; i++) {
      c.fillStyle = i % 2 ? "#fff1" : "#1111";
      c.fillRect(rand() * w, rand() * h, 1, rand() * 24);
    }
  });
  const brushedMaterial = new T.MeshBasicMaterial({ map: brushed });
  function lift(s) {
    const x = s * 1.29;
    const car = new T.Group(),
      panels = [],
      innerDoors = [];
    building.add(car);
    car.position.set(x, 0, -9.8);
    function boxPart(parent, x, y, z, w, h, d, color) {
      const m = new T.Mesh(box, new T.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      m.scale.set(w, h, d);
      parent.add(m);
      return m;
    }
    for (const { floor: i } of stops) {
      zone = i < 2 ? "atrium" : "lift" + i;
      const a = i * level;
      for (let side of [-1, 1]) {
        B(x + side * 1.014, a + 1.396, 9.86, 0.11, 2.795, 0.17, coal);
        const door = new T.Group();
        section().add(door);
        door.position.set(x + side * 0.48, a, -9.806);
        const leaf = new T.Mesh(box, brushedMaterial);
        leaf.position.y = 1.35;
        leaf.scale.set(0.956, 2.699, 0.075);
        door.add(leaf);
        panels.push({ door, side, i });
      }
      B(x, a + 2.783, 9.86, 2.12, 0.167, 0.18, coal);
    }
    zone = "atrium";
    for (let side of [-1, 1]) {
      const sliding = boxPart(
        car,
        side * 0.48,
        1.35,
        -0.116,
        0.96,
        2.702,
        0.058,
        silver,
      );
      sliding.material.dispose();
      sliding.material = brushedMaterial;
      innerDoors.push({ sliding, side });
      boxPart(car, side * 0.984, 1.37, -1.22, 0.06, 2.74, 2.41, "#8c8780");
      boxPart(car, side * 0.89, 1.04, -1.29, 0.055, 0.065, 1.69, "#c2c5c7");
      boxPart(car, side * 0.939, 1.46, -0.52, 0.029, 0.59, 0.14, ink);
      for (let i = 0; i < stops.length; i++)
        boxPart(
          car,
          side * 0.916,
          1.211 + 0.119 * i,
          -0.52,
          0.02,
          0.08,
          0.08,
          gold,
        );
    }
    boxPart(car, 0, 1.37, -2.38, 2, 2.74, 0.09, "#887461");
    boxPart(car, 0, 1.4, -2.32, 1.69, 2.29, 0.05, "#b7ada1");
    boxPart(car, 0, 0.99, -2.23, 1.78, 0.063, 0.063, silver);
    boxPart(car, 0, 2.72, -1.22, 2, 0.08, 2.46, coal);
    boxPart(car, 0, 2.67, -1.22, 1.66, 0.04, 1.97, "#ffffef");
    boxPart(car, 0, -0.04, -1.22, 2, 0.11, 2.46, "#635e55");
    const display = new T.Mesh(
      new T.PlaneGeometry(0.441, 0.156),
      new T.MeshBasicMaterial({ map: readout(0) }),
    );
    display.position.set(0, 2.342, -0.198);
    display.rotation.y = Math.PI;
    car.add(display);
    return { x, car, panels, display, innerDoors, open: 0, at: 0, travel: 0 };
  }
  const indicators = new Map();
  function readout(i, arrow = "") {
    const text = arrow + " " + (i || "G");
    if (!indicators.has(text))
      indicators.set(
        text,
        paint(320, 112, (c, w, h) => {
          c.fillStyle = "#132025";
          c.fillRect(0, 0, w, h);
          c.fillStyle = "#ffb34c";
          c.font = "bold 86px monospace";
          c.textAlign = "center";
          c.fillText(text.trim(), w / 2, 83);
        }),
      );
    return indicators.get(text);
  }
  const elevator = [lift(-1), lift(1)];
  let ride = null;
  function selectFloor(x, d, y, to) {
    const lift = elevator[+(x > 0)];
    if (
      ride ||
      !stops.some((s) => s.floor === to) ||
      to === floorAt(y) ||
      lift.open < 0.73 ||
      d < 10.27 ||
      d > 12.22 ||
      Math.abs(x - lift.x) > 0.77
    )
      return false;
    ride = lift;
    ride.to = to;
    ride.duration = 2.1 + Math.sqrt(Math.abs(ride.at - to)) * 0.72;
    ride.travel = 0;
    return true;
  }
  function tickLifts(dt, x, d, y) {
    if (ride) {
      ride.travel += dt;
      const t = T.MathUtils.smootherstep(
        ride.travel,
        0.61,
        ride.duration - 0.16,
      );
      ride.car.position.y = level * T.MathUtils.lerp(ride.at, ride.to, t);
      if (ride.travel >= ride.duration) {
        ride.at = ride.to;
        ride.car.position.y = ride.at * level;
        ride.travel = 0;
        ride.display.material.map = readout(ride.at);
        const end = base + ride.at * level;
        ride = null;
        return end;
      }
    }
    for (const lift of elevator) {
      const nearby = Math.abs(lift.x - x) < 1.28 && d > 7.71 && d < 12.38;
      if (!ride && nearby) {
        lift.display.material.map = readout(floorAt(y));
        lift.at = floorAt(y);
        lift.car.position.y = lift.at * level;
      }
      lift.open = T.MathUtils.damp(lift.open, nearby && !ride ? 1 : 0, 10, dt);
      lift.display.visible = lift.open < 0.04;
      if (lift === ride)
        lift.display.material.map = readout(
          Math.round(lift.car.position.y / level),
          lift.to > lift.at ? "↑" : "↓",
        );
      for (const { sliding, side } of lift.innerDoors)
        sliding.position.x = side * (0.48 + lift.open * 0.973);
      for (const { door, side, i } of lift.panels)
        door.position.x =
          lift.x + side * (0.48 + (lift.at === i ? 0.973 * lift.open : 0));
    }
    return ride ? base + ride.car.position.y : null;
  }

  // Sliding entrance, visible from both the courtyard and the lobby
  const doors = [];
  const entry = new T.Group();
  entry.position.copy(building.position);
  scene.add(entry);
  const reflectedSky = texture("reflection.jpg");
  const backing = new T.Mesh(
    new T.PlaneGeometry(7.64, 2.93),
    new T.MeshBasicMaterial({
      color: 0x0c151b,
      envMap: reflectedSky,
      combine: T.MixOperation,
      reflectivity: 0.148,
      transparent: true,
      depthWrite: false,
    }),
  );
  backing.position.set(0, 1.415, -0.165);
  entry.add(backing);
  function pane(x, w, moving) {
    const group = new T.Group();
    entry.add(group);
    group.position.set(x, 0, moving ? 0.03 : -0.08);
    function part(x, y, z, w, h, l, color) {
      const m = new T.Mesh(
        box,
        color === glass
          ? glass
          : new T.MeshStandardMaterial({
              color,
              roughness: 0.34,
              metalness: 0.32,
            }),
      );
      m.position.set(x, y, z);
      m.scale.set(w, h, l);
      group.add(m);
    }
    part(0, 1.42, 0, w, 2.84, 0.036, glass);
    for (let s of [-1, 1]) {
      part(s * (w / 2 - 0.023), 1.42, 0, 0.048, 2.84, 0.07, coal);
      part(0, 1.42 + 1.37 * s, 0, w, 0.095, 0.07, silver);
    }
    for (const h of [0.72, 0.78]) part(0, h, 0.037, w, 0.023, 0.016, silver);
    part(0, 2.43, 0.027, w, 0.052, 0.046, coal);
    if (moving) {
      const seal = new T.Mesh(
        new T.PlaneGeometry(0.41, 0.41),
        new T.MeshBasicMaterial({
          map: badge,
          transparent: true,
          side: T.DoubleSide,
        }),
      );
      seal.position.set(0, 1.66, 0.038);
      group.add(seal);
      part(-Math.sign(x) * 0.58, 1.29, 0.1, 0.027, 0.58, 0.048, silver);
      part(-Math.sign(x) * 0.58, 1.29, 0.135, 0.053, 0.69, 0.052, silver);
      for (const h of [1.02, 1.56])
        part(-Math.sign(x) * 0.58, h, 0.079, 0.052, 0.056, 0.136, coal);
      doors.push(group);
    }
  }
  for (let s of [-1, 1]) {
    pane(s * 2.71, 2.16, false);
    pane(s * 0.81, 1.62, true);
  }
  B(0, 2.85, 0, 7.7, 0.17, 0.32, coal);
  B(0, 3.58, 0.11, 7.76, 1.39, 0.2, ivory);
  B(0, 6.35, 0.14, 7.68, 4.25, 0.22, ivory);
  label(0, 3.16, 0.235, 2.1, 0.4, "EXIT    ↓", teal, ivory, Math.PI);
  // Student facilitation counter and the display case
  B(-5.14, 1.67, 7.27, 3.96, 3.34, 0.37, ivory, marble);
  B(-5.14, 1.96, 7.03, 3.24, 1.31, 0.17, "#bb8c60", wood);
  B(-5.14, 1.96, 6.93, 2.9, 1.11, 0.06, ivory);
  label(-5.14, 2.05, 6.89, 2.39, 0.61, "NUtech", null, teal);
  label(-5.14, 1.67, 6.89, 2.51, 0.19, "University for Industry", null, ink);
  hit(-5.14, 7.27, 3.96, 0.37);
  B(-4.63, 0.48, 6.06, 3.65, 0.96, 0.47, "#d39961", wood);
  B(-4.63, 0.62, 5.8, 3.61, 0.57, 0.1, red);
  B(-4.63, 0.99, 6.05, 3.78, 0.089, 0.64, coal);
  B(-4.63, 0.14, 5.81, 3.69, 0.05, 0.04, gold, light);
  hit(-4.63, 6.05, 3.78, 0.64, 0, 1.2);
  panel(-5.84, 0.61, 5.73, 0.42, 0.42, badge);
  label(-4.21, 0.61, 5.73, 2.45, 0.22, "STUDENT FACILITATION", null, ivory);
  B(-5.57, 1.28, 6.12, 0.082, 0.51, 0.07, coal);
  B(-5.57, 1.47, 6.11, 0.73, 0.41, 0.063, coal);
  C(-5.57, 1.052, 6.11, 0.29, 0.035, 0.29, coal);
  B(5.45, 1.5, 1.05, 3.51, 3, 0.4, ivory);
  B(5.45, 1.41, 1.47, 3.54, 2.8, 0.05, glass);
  for (let j = 0; j < 4; j++)
    B(3.7 + 1.17 * j, 1.42, 1.49, 0.045, 2.84, 0.05, silver);
  for (let j = 0; j < 3; j++) {
    B(5.45, 0.23 + j * 0.76, 1.24, 3.54, 0.047, 0.54, silver);
    for (let k = 0; k < 8; k++) {
      const x = 3.98 + k * 0.414,
        y = 0.26 + j * 0.76;
      B(x, y + 0.07, 1.29, 0.23, 0.14, 0.22, coal);
      C(x, y + 0.26, 1.29, 0.063, 0.29, 0.07, gold);
      piece(
        ball,
        x,
        y + 0.44,
        1.29,
        0.22,
        0.23,
        0.22,
        k % 3 ? gold : silver,
        metal,
      );
    }
  }
  label(
    5.45,
    2.66,
    1.52,
    3.48,
    0.32,
    "DISPLAY / SALE POINT",
    ivory,
    ink,
    Math.PI,
  );
  hit(5.45, 1.26, 3.6, 0.62);
  pot(-3, 1.3);
  pot(3.05, 1.23);
  // Furniture is built from individual instanced parts so the aisles remain navigable.
  function chair(x, d, i, side, col = "#384456") {
    const a = i * level;
    R(x, a + 0.47, d, 0.49, 0.096, 0.53, col);
    R(
      x + 0.23 * side,
      a + 0.76,
      d,
      0.078,
      0.48,
      0.51,
      col,
      standard,
      0,
      0,
      -side * 0.115,
    );
    for (const u of [-1, 1])
      for (const v of [-1, 1])
        B(x + u * 0.189, a + 0.228, d + v * 0.211, 0.036, 0.46, 0.037, silver);
    hit(x, d, 0.51, 0.54, i, 0.98);
  }
  function desk(x, d, i, len, top) {
    const a = i * level;
    R(x, a + 0.763, d, 0.79, 0.068, len, top, top === "#f1f0ec" ? standard : wood);
    B(x - 0.39, a + 0.75, d, 0.018, 0.081, len, silver);
    for (let s of [-1, 1]) {
      B(x, a + 0.36, d + s * (len / 2 - 0.12), 0.07, 0.74, 0.07, coal);
      B(x, a + 0.046, d + s * (len / 2 - 0.12), 0.7, 0.067, 0.077, coal);
    }
    hit(x, d, 0.82, len, i, 0.85);
  }
  const screenMap = paint(512, 300, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#07203f");
    g.addColorStop(1, "#088888");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#6fd6ca";
    c.font = "bold 41px Arial";
    c.fillText("NUTECH", 35, 128);
    c.fillStyle = "#fff";
    c.font = "22px Arial";
    c.fillText("Computing Laboratory", 35, 164);
    for (let j = 0; j < 8; j++) {
      c.strokeStyle = "#ffffff48";
      c.strokeRect(340 + j * 16, 56 + j * 16, 145, 145);
    }
  });
  const monitor = new T.MeshBasicMaterial({ map: screenMap });
  const monitors = [];
  let activeScreens = true;
  for (let i = 0; i < 2; i++) {
    const a = i * level;
    zone = i ? "classroom" : "lab";
    const title = i ? "CLASSROOM  201" : "COMPUTER LAB  01";
    B(22.79, a + 1.95, 9, 0.17, 2.4, 6.7, coal);
    B(22.692, a + 1.95, 9, 0.039, 2.23, 6.51, "#edf1ee");
    label(22.763, a + 3.47, 9, 4.78, 0.37, title, ink, ivory, -Math.PI / 2);
    B(22.58, a + 0.81, 9, 0.26, 0.04, 6.59, silver);
    for (let d of [3, 15]) {
      B(22.56, a + 1.64, d, 0.61, 3.25, 1.35, "#a87550", wood);
      for (let n = 0; n < 12; n++)
        B(22.23, a + 0.23 + n * 0.25, d, 0.046, 0.028, 1.34, coal);
    }
    for (let j = 0; j < 3; j++) {
      const x = 12.3 + j * 3.19;
      for (let d of [2.47, 9.02, 15.5]) {
        desk(x, d, i, 4.04, i ? "#f1f0ec" : "#efdcc3");
        B(x + 0.25, a + 0.51, d, 0.071, 0.45, 3.8, i ? "#35414a" : "#e4e0cf");
        for (let k = -1; k <= 1; k++) {
          const z = d + k * 1.31;
          chair(x - 0.81, z, i, -1, i ? "#571a2c" : "#576675");
          if (!i) {
            B(x + 0.15, 1.103, z, 0.053, 0.39, 0.078, coal);
            R(x + 0.15, 0.838, z, 0.37, 0.04, 0.33, coal);
            R(x + 0.15, 1.24, z, 0.072, 0.462, 0.776, ink);
            const m = new T.Mesh(new T.PlaneGeometry(0.727, 0.402), monitor);
            m.position.set(x + 0.109, 1.24, -z);
            m.rotation.y = -Math.PI / 2;
            section().add(m);
            monitors.push(m);
            B(x - 0.211, 0.82, z, 0.21, 0.033, 0.54, coal);
            for (let r = 0; r < 5; r++)
              B(x - 0.29 + r * 0.04, 0.84, z, 0.024, 0.008, 0.48, "#53616c");
            piece(ball, x - 0.21, 0.85, z + 0.41, 0.115, 0.067, 0.088, coal);
            B(x + 0.2, 0.41, z + 0.49, 0.43, 0.61, 0.24, ink);
            B(x - 0.018, 0.58, z + 0.49, 0.018, 0.025, 0.105, "#66e9f5", light);
            B(x, 1.08, z + 0.64, 0.77, 0.55, 0.034, "#dedacc");
          } else {
            B(
              x - 0.061,
              a + 0.812,
              z,
              0.32,
              0.019,
              0.25,
              k === 1 ? "#617567" : "#ece7db",
              standard,
              0.11 * k,
            );
            B(
              x - 0.061,
              a + 0.828,
              z + 0.19,
              0.179,
              0.012,
              0.014,
              ink,
              standard,
              0.17,
            );
          }
        }
      }
    }
    desk(20.73, 13.2, i, 2.2, "#e7a467");
    chair(21.55, 13.2, i, 1);
    B(18.1, a + 3.78, 9, 0.053, 0.65, 0.062, coal);
    R(18.1, a + 3.45, 9, 0.42, 0.2, 0.52, ivory);
    C(18.325, a + 3.44, 9, 0.152, 0.061, 0.15, ink, metal, 0, 0, Math.PI / 2);
    pot(8.64, 16.66, i);
    for (let x of [11, 15, 19]) {
      B(x, a + 2.19, 17.87, 3.21, 2.53, 0.099, "#8f8371");
      B(x, a + 2.3, 17.8, 3.12, 2.3, 0.02, "#b9ab93");
      B(x, a + 1.14, 17.8, 3.12, 0.05, 0.05, "#d8cdb8");
      C(x, a + 3.47, 17.79, 0.1, 3.16, 0.1, "#d8cdb8", standard, 0, 0, Math.PI / 2);
    }
  }
  zone = "classroom";
  const slide = paint(1024, 512, (c, w, h) => {
    c.fillStyle = "#092f43";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#68ded2";
    c.font = "bold 35px Arial";
    c.fillText("NUTECH    /    COMPUTER SCIENCE", 65, 81);
    c.font = "bold 64px Arial";
    c.fillStyle = "#f7f9f8";
    c.fillText("Computer graphics", 65, 190);
    c.lineWidth = 3;
    c.strokeStyle = "#46bcba";
    for (let j = 0; j < 24; j++) {
      c.beginPath();
      for (let k = 0; k < 115; k++)
        c.lineTo(
          65 + k * 7.8,
          339 + Math.sin(k * 0.082 + j * 0.17) * 61 + j * 2.5,
        );
      c.stroke();
    }
  });
  const projector = panel(
    22.66,
    level + 1.97,
    9,
    4.16,
    2.08,
    slide,
    -Math.PI / 2,
  );
  actions.push({
    name: "Toggle projector",
    x: 19,
    d: 9,
    i: 1,
    r: 5,
    run() {
      projector.visible = !projector.visible;
      return projector.visible ? "Projector on" : "Projector off";
    },
  });
  actions.push({
    name: "Toggle lab screens",
    x: 15.5,
    d: 9,
    i: 0,
    r: 10.8,
    run() {
      activeScreens = !activeScreens;
      return activeScreens ? "Lab screens on" : "Lab screens off";
    },
  });
  const seats = byFloor();
  const kit = {
    section,
    B,
    C,
    label,
    hit,
    panel,
    paint,
    downlight,
    metal,
    marble,
    light,
    glass,
    wood,
    prop,
    R,
    actions,
    occupy(floor, x, d, yaw, pose) {
      seats[floor].push({ x, d, yaw, pose, room: section() });
    },
    zone: (name) => {
      zone = name;
    },
  };
  const chaiReady = cafe(kit);
  exam(kit);
  library(kit);
  stairCore(kit);
  colour(kit);
  const animateFittings = fittings(kit);
  const ready = Promise.all([...extras.values()].map((batch) => batch.build()));
  zone = "atrium";
  // Recessed daylight bays, suspended acoustic fins and door numbers.
  for (let i = 0; i < 2; i++) {
    const a = level * i;
    for (let s of [-1, 1]) {
      for (let x of [11.2, 15.25, 19.3]) {
        if (i === 0 && s < 0 && x > 14) continue;
        B(s * x, a + 2.05, 0.23, 3.51, 2.46, 0.13, coal);
        B(s * x, a + 2.05, 0.311, 3.32, 2.28, 0.045, "#bad3e1", light);
        for (let j = -1; j <= 1; j++)
          B(s * x + j * 0.83, a + 2.05, 0.352, 0.055, 2.28, 0.064, coal);
        for (let j = 0; j < 11; j++)
          B(
            s * x,
            a + 3.21 - j * 0.11,
            0.391,
            3.47,
            0.088,
            0.1,
            "#c1bcab",
            standard,
            0,
            -0.52,
          );
        B(s * x, a + 0.84, 0.375, 3.72, 0.077, 0.48, ivory, marble);
      }
      for (let d of [3.37, 6.61]) {
        B(7.32 * s, a + 1.44, d, 0.085, 2.89, 0.12, "#96592f", wood);
        B(7.33 * s, a + 1.12, d, 0.105, 0.32, 0.19, silver);
      }
      const names =
        s < 0 ? ["CAFÉ", "STUDENT LOUNGE"] : ["COMPUTER LAB", "CLASSROOM"];
      label(
        7.319 * s,
        a + 1.64,
        2.57,
        0.89,
        0.81,
        i ? "201" : "G01",
        ink,
        ivory,
        (-s * Math.PI) / 2,
      );
      label(
        7.318 * s,
        a + 1.15,
        2.57,
        0.89,
        0.16,
        names[i],
        teal,
        ivory,
        (-s * Math.PI) / 2,
      );
      for (let j = 0; j < 14; j++)
        B(
          7.31 * s,
          a + 2.08,
          10.3 + j * 0.23,
          0.095,
          3.78,
          0.138,
          "#c49769",
          wood,
        );
      label(
        7.237 * s,
        a + 2.07,
        11.77,
        2.66,
        0.51,
        i ? "01   /   UPPER" : "G   /   ATRIUM",
        ink,
        ivory,
        (-s * Math.PI) / 2,
      );
    }
    for (let x of [10.5, 14.7, 18.9]) {
      B(x, a + 2.24, 17.72, 0.065, 2.68, 0.07, coal);
    }
    // Analog clock on the teaching wall.
    const timepiece = paint(256, 256, (c) => {
      c.fillStyle = "#fffef5";
      c.beginPath();
      c.arc(128, 128, 128, 0, Math.PI * 2);
      c.fill();
      c.translate(128, 128);
      c.fillStyle = "#252e35";
      for (let j = 0; j < 12; j++) {
        c.fillRect(-3, 91, 6, 23);
        c.rotate(Math.PI / 6);
      }
      c.rotate(-0.52);
      c.fillRect(-5, 0, 10, 62);
      c.rotate(-0.52);
      c.fillRect(-3, 0, 6, 87);
    });
    C(
      22.8,
      a + 2.86,
      4.66,
      0.604,
      0.1,
      0.604,
      coal,
      standard,
      0,
      0,
      Math.PI / 2,
    );
    panel(22.734, a + 2.86, 4.66, 0.54, 0.54, timepiece, -Math.PI / 2);
    if (i) continue;
    // Freestanding floor information table
    B(-2.28, a + 0.58, 1.42, 0.052, 1.15, 0.052, silver);
    C(-2.28, a + 0.047, 1.42, 0.52, 0.08, 0.52, ink);
    R(-2.28, a + 1.31, 1.42, 1.05, 0.68, 0.077, coal);
    label(-2.28, a + 1.54, 1.368, 0.994, 0.148, "ACADEMIC BLOCK", teal, ivory);
    label(-2.28, a + 1.337, 1.368, 0.994, 0.16, "←   Café", ivory, ink);
    label(
      -2.28,
      a + 1.14,
      1.368,
      0.994,
      0.16,
      "Library    6 • 7    ↑",
      ivory,
      ink,
    );
    hit(-2.28, 1.42, 1.01, 0.32, i, 1.65);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++)
      besideCore(s * (6.96 - i * 0.27), 9, 0.089, 16.74, (x, d, w, l) =>
        B(x, 8.23, d, w, 0.265, l, "#be8864", wood),
      );
  }

  // Soft contact and light pools are baked once. Polished lobby tiles also reflect
  // the moving player and opening doors at a reduced resolution.
  for (const { floor: i } of stops) {
    zone =
      i < 2 ? "atrium" : i === 4 ? "exam" : i === 6 ? "library" : "reading";
    const carpet = i >= 6;
    const extension = i === 0 ? 270 : 0;
    const atlas = paint(2300, 900 + extension, (c) => {
      c.translate(0, extension);
      c.fillStyle = "#e8e4da";
      c.fillRect(0, -extension, 2300, 900 + extension);
      if (carpet) {
        c.fillStyle = i === 6 ? "#4d565e" : "#454f5c";
        c.fillRect(0, 0, 2300, 900);
      }
      for (let u = 0; u < 2300; u += 30)
        for (let v = -extension; v < 900; v += 30) {
          c.fillStyle = "rgba(57,49,39," + rand() * 0.094 + ")";
          c.fillRect(u, v, 30, 30);
          c.strokeStyle = carpet ? "#28374738" : "#80797172";
          c.lineWidth = 0.85;
          c.strokeRect(u, v, 30, 30);
        }
      if (!carpet) {
        c.fillStyle = "#776f64";
        for (let v of [100, 365, 790]) c.fillRect(0, v, 1520, 12);
        for (let u of [102, 521, 904, 1385]) c.fillRect(u, 0, 13, 900);
        // Pairs of dark tiles scattered through the open halls.
        for (let u = 60; u < 1500; u += 180)
          for (let v = 30; v < 900; v += 180) {
            c.fillStyle = "#7c776fcc";
            c.fillRect(u, v, 60, 60);
            c.fillStyle = "#a39d92b0";
            c.fillRect(u + 60, v + 60, 60, 60);
          }
      } else {
        for (let u = 0; u < 2300; u += 30)
          for (let v = 0; v < 900; v += 30) {
            const turn = rand() > 0.5;
            for (let j = 0; j < 9; j++) {
              c.fillStyle = rand() > 0.5 ? "#ad987646" : "#1c24354d";
              const x = rand() * 23,
                y = rand() * 16;
              c.fillRect(u + x, v + y, turn ? 6 : 1.3, turn ? 1.3 : 14);
            }
          }
      }
      for (let x = -21; x <= 21; x += 3)
        for (let d = 1.5; d <= 17; d += 3) {
          const u = 1150 + x * 50,
            v = d * 50;
          const g = c.createRadialGradient(u, v, 0, u, v, 105);
          g.addColorStop(0, "#fff4d950");
          g.addColorStop(1, "#fff4d900");
          c.fillStyle = g;
          c.fillRect(u - 105, v - 105, 210, 210);
        }
      for (let j = 0; j < 7; j++) {
        c.fillStyle = "rgba(255,231,177," + (0.28 - j * 0.032) + ")";
        for (let x of [147, 346, 554, 1820, 2023, 2224]) {
          c.beginPath();
          c.moveTo(x - 84 + j * 31, j * 42);
          c.lineTo(x + 63 + j * 31, j * 42);
          c.lineTo(x + 91 + j * 31, j * 42 + 38);
          c.lineTo(x - 56 + j * 31, j * 42 + 38);
          c.fill();
        }
      }
      // Blur a single contact mask so table and chair footprints have soft edges.
      const mask = document.createElement("canvas");
      mask.width = 2300;
      mask.height = 900 + extension;
      const pen = mask.getContext("2d");
      pen.translate(0, extension);
      pen.fillStyle = "#140f17";
      for (const [x, d, w, l] of shades[i]) {
        pen.beginPath();
        pen.roundRect(
          1150 + (x - w * 0.46) * 50,
          (d - l * 0.46) * 50,
          w * 46,
          l * 46,
          Math.min(w, l) * 16,
        );
        pen.fill();
      }
      c.save();
      for (const blur of [17, 5]) {
        c.filter = "blur(" + blur + "px)";
        c.globalAlpha = blur === 17 ? 0.35 : 0.22;
        c.drawImage(mask, 0, -extension);
      }
      c.restore();
    });
    const floorMat = new T.MeshBasicMaterial({ map: atlas });
    floorMat.customProgramCacheKey = () => (carpet ? "woven" : "porcelain");
    floorMat.onBeforeCompile = (shader) => {
      shader.uniforms.grain = { value: speckle };
      shader.fragmentShader =
        "uniform sampler2D grain;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
   #include <map_fragment>
   float n=texture2D(grain,vMapUv*vec2(13.,5.)).r;
   diffuseColor.rgb*=vec3(.94,.94,.95)*(.79+n*.78);
   ${
     carpet
       ? `
   vec2 texel=vMapUv*vec2(1640.,645.);
   float rib=sin(texel.x*6.)*sin(texel.y*1.3);
   diffuseColor.rgb*=1.+.16*rib*(1.-smoothstep(.11,.7,length(fwidth(texel))));
   `
       : ""
   }`,
        );
    };
    function floor(x, d, w, l) {
      if (i) return besideCore(x, d, w, l, plane);
      plane(x, d, w, l);
    }
    function plane(x, d, w, l) {
      const g = new T.PlaneGeometry(w, l),
        uv = g.attributes.uv;
      for (let k = 0; k < 4; k++)
        uv.setXY(
          k,
          (x + (uv.getX(k) - 0.5) * w + 23) / 46,
          (18 - d - (uv.getY(k) - 0.5) * l) / (18 + extension / 50),
        );
      const m = new T.Mesh(g, floorMat);
      m.position.set(x, level * i + 0.003, -d);
      m.rotation.x = -Math.PI / 2;
      section().add(m);
    }
    if (i === 0) floor(-18.87, -2.7, 8.26, 5.4);
    if (i === 0 || i === 6) floor(0, 9, 46, 18);
    else if (i === 4) floor(8.18, 9, 29.64, 18);
    else if (i === 7) {
      const { near, far, west, east } = stairwell;
      floor(0, near / 2, 46, near);
      floor(0, (18 + far) / 2, 46, 18 - far);
      floor((-23 + west) / 2, (near + far) / 2, 23 + west, far - near);
      floor((23 + east) / 2, (near + far) / 2, 23 - east, far - near);
    } else {
      floor(0, 1.25, 46, 2.5);
      floor(0, 16.5, 46, 3);
      floor(-9.75, 8.65, 26.5, 2.3);
      floor(-12.93, 12.4, 20.14, 5.2);
      floor(3.18, 12.4, 0.64, 5.2);
      floor(0, 13.74, 5.72, 2.52);
      floor(14.75, 11.25, 16.5, 7.5);
      for (let s of [-1, 1]) floor(s * 13.91, 5, 18.18, 5);
    }
  }
  const mirror = new Reflector(new T.PlaneGeometry(14.9, 17.9), {
    textureWidth: 320,
    textureHeight: 192,
    multisample: 0,
    clipBias: 0.002,
    color: 0xbebebe,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0.011, -9);
  mirror.material.transparent = true;
  mirror.material.depthWrite = false;
  mirror.material.fragmentShader = mirror.material.fragmentShader.replace(
    "#include <colorspace_fragment>",
    "#include <colorspace_fragment>\n gl_FragColor.a=.15;",
  );
  // The polished tile reflection is subtle. Reuse it for stationary views
  // except when people move through it, without lag when looking around.
  const reflect = mirror.onBeforeRender;
  const reflectedFrom = new T.Matrix4();
  let reflectedAt = -Infinity;
  mirror.onBeforeRender = function (renderer, scene, camera, ...args) {
    const now = performance.now();
    if (now - reflectedAt < 85 && reflectedFrom.equals(camera.matrixWorld))
      return;
    reflectedFrom.copy(camera.matrixWorld);
    reflectedAt = now;
    reflect.call(this, renderer, scene, camera, ...args);
  };
  building.add(mirror);

  for (const { geo, mat, items, zone } of batches.values()) {
    const m = new T.InstancedMesh(geo, mat, items.length);
    items.forEach(([matrix, color], i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, color);
    });
    section(zone).add(m);
  }
  // The lobby stairs connect G and 1. The stair core beside the lifts climbs
  // to every level, and the library also has a spiral between 6 and 7.
  const stair = (x, d) => x > 3.5 && x < 6.5 && d >= 7.5 && d <= 15;
  function elevation(x, d, y) {
    if (inCore(x, d)) return base + coreHeight(x, d, y - base);
    if (floorAt(y) >= 4) return base + level * floorAt(y);
    if (stair(x, d)) return base + ((d - 7.5) * level) / 7.5;
    return base + (y >= base + level - 0.33 ? level : 0);
  }
  function pass(x, d, y, r, camera = false) {
    if (d < 0 && (x > cafeEntry.turn || d < -5.4)) return true;
    if (Math.abs(x) > 22.92 - r || d > 17.91 - r) return false;
    if (inCore(x, d)) return corePass(x, d, y, r, camera);
    const floor = floorAt(y);
    if (d > 9.52 && d < 12.39 && Math.abs(x) < 2.6) {
      const lift = elevator[+(x > 0)];
      return (
        d < 9.65 - r ||
        (lift.at === floor &&
          lift.open > 0.77 &&
          Math.abs(lift.x - x) < 0.96 - r &&
          d < 12.1 - r)
      );
    }
    if (floor < 4) {
      if (stair(x, d)) {
        if (x < 3.58 + r || x > 6.42 - r) return false;
        return Math.abs(elevation(x, d, y) - y) < (camera ? 1.9 : 0.32);
      }
      if (floor === 1 && d > 2.48 && d < 7.5 && Math.abs(x) < 4.86)
        return false;
      if (
        floor === 0 &&
        d > 14.95 &&
        x > 3.5 &&
        x < 6.5 &&
        y < base + level - 0.35
      )
        return false;
    }
    return !blocks[floor].some(
      ([a, b, c, e, h]) =>
        (!camera || h > 1.36) &&
        x > a - r &&
        x < c + r &&
        d > b - r &&
        d < e + r,
    );
  }
  let opened = 0;
  // Only the open doorways expose adjacent rooms. The walls, trim and
  // the ceiling stay in the common shell so they can never disappear.
  function opening(x, d, w, l, i = 0) {
    return new T.Box3(
      new T.Vector3(x - 7 - w / 2, base + i * level - 0.1, -128 - d - l / 2),
      new T.Vector3(x - 7 + w / 2, base + i * level + 3.13, -128 - d + l / 2),
    );
  }
  const entrance = opening(0, 0, 7.98, 0.42);
  const cafeExit = opening(cafeEntry.turn, -4.425, 0.5, 1.9);
  const portal = {
    cafe: opening(-7.5, 5, 0.47, 3.26),
    lab: opening(7.5, 5, 0.47, 3.26),
    lounge: opening(-7.5, 5, 0.47, 3.26, 1),
    classroom: opening(7.5, 5, 0.47, 3.26, 1),
    study6: opening(6.61, 4.33, 0.57, 3.72, 6),
    study7: opening(6.61, 4.33, 0.57, 3.72, 7),
  };
  function update(dt, pos, quality, floorY, camera, frustum) {
    const x = pos.x + 7,
      d = -pos.z - 128,
      floor = inCore(x, d) ? nearestStop(floorY) : floorAt(floorY);
    const distance = Math.hypot(x, Math.min(0, d));
    backing.material.opacity = T.MathUtils.smoothstep(distance, 5, 15);
    backing.visible = d < 0 && backing.material.opacity > 0.001;
    building.visible =
      (distance < 16 || d >= 0 || (x < -14 && x > -23 && d > -6)) &&
      d <= 18.2 &&
      Math.abs(x) < 26;
    const cx = camera.position.x + 7;
    const outside =
      d < 0 ||
      camera.position.z > -128.2 ||
      (!floor && x < -7.15 && frustum.intersectsBox(cafeExit)) ||
      (floor <= 1 &&
        frustum.intersectsBox(entrance) &&
        (Math.abs(cx) < 7.55 ||
          frustum.intersectsBox(cx < 0 ? portal.cafe : portal.lab)));
    entry.visible = outside && !ride;
    if (!building.visible) {
      opened = 0;
      doors.forEach((m, i) => (m.position.x = (i ? 1 : -1) * 0.81));
      return true;
    }
    opened = T.MathUtils.damp(
      opened,
      floor === 0 && Math.abs(x) < 3 && Math.abs(d) < 3.55 ? 1 : 0,
      10,
      dt,
    );
    doors.forEach(
      (m, i) => (m.position.x = (i ? 1 : -1) * (0.81 + opened * 1.52)),
    );
    mirror.visible =
      d > 0.01 &&
      d < 9.61 &&
      Math.abs(x) < 7.55 &&
      quality >= 2 &&
      !floor &&
      !ride;
    const teaching = floor < 4;
    for (const lift of elevator)
      lift.car.visible = ride
        ? lift === ride
        : lift.at === floor && lift.open > 0.001;
    const visible = {
      core: true,
      atrium: teaching,
      lab:
        teaching &&
        ((cx > 7.15 && floor === 0) || frustum.intersectsBox(portal.lab)),
      classroom:
        teaching &&
        ((cx > 7.15 && floor === 1) || frustum.intersectsBox(portal.classroom)),
      cafe:
        teaching &&
        (((cx < -7.15 || (d < 0 && x < -8)) && floor === 0) ||
          frustum.intersectsBox(portal.cafe)),
      lounge:
        teaching &&
        ((cx < -7.15 && floor === 1) || frustum.intersectsBox(portal.lounge)),
      exam: floor === 4,
      lift4: floor === 4,
      library: floor >= 6,
      reading: floor >= 6,
      study6:
        floor === 6 && (cx > 6.19 || frustum.intersectsBox(portal.study6)),
      study7:
        floor === 7 && (cx > 6.19 || frustum.intersectsBox(portal.study7)),
      lift6: floor === 6,
      lift7: floor === 7,
    };
    const closed = ride && ride.open < 0.003;
    visible.pickup = visible.cafe && chaiReady();
    for (const [key, section] of zones)
      section.visible = !!visible[key] && !closed;
    animateFittings(dt, visible);
    for (const m of monitors) m.visible = activeScreens;
    return outside && !closed;
  }
  function interact(x, d, y) {
    if (ride) return null;
    const i = floorAt(y);
    if (
      d > 10.28 &&
      d < 12.22 &&
      Math.abs(x) < 2.4 &&
      elevator[+(x > 0)].open > 0.73
    )
      return { name: "Choose lift floor", kind: "lift" };
    if (
      i >= 6 &&
      Math.abs(x - (stairwell.x + stairwell.r)) < 1.52 &&
      Math.abs(d - (i === 6 ? 9.19 : 14.3)) < 1.32
    )
      return {
        kind: "spiral",
        name: i === 6 ? "Climb to level 7" : "Descend to level 6",
      };
    return actions.find(
      (a) =>
        a.i === i &&
        Math.hypot(a.x - x, a.d - d) < a.r &&
        Math.sign(a.x) === Math.sign(x) &&
        Math.abs(x) > (i === 4 ? 6.31 : i >= 6 ? 6.7 : 7.5),
    );
  }
  return {
    ready,
    seats,
    update,
    elevation,
    pass,
    interact,
    blocks,
    stair,
    inCore,
    tickLifts,
    selectFloor,
    riding: () => !!ride,
    destination: () => ride?.to,
    sound: () => ({
      entrance: opened,
      lifts: elevator,
      ride: ride && {
        travel: ride.travel,
        at: ride.at,
        duration: ride.duration,
      },
      screens: activeScreens,
      projector: projector.visible,
    }),
    cancel: () => {
      ride = null;
      for (const lift of elevator) {
        lift.travel = lift.open = 0;
        lift.car.position.y = lift.at * level;
        for (const { sliding, side } of lift.innerDoors)
          sliding.position.x = side * 0.48;
        for (const { door, side } of lift.panels)
          door.position.x = lift.x + side * 0.48;
      }
    },
  };
}
