import { texture as load } from "../engine/resources";
import { landscape } from "./landscape";
import { courtyard } from "./courtyard";
import { academic } from "./academic";
import * as T from "three";
import { gateway } from "./gateway";
import { gate, groundHeight, buildings as footprint } from "./layout";
import { makeGround } from "./grounds";
import { modelBatch } from "../engine/models";
import { roadside } from "./roadside";
import { surroundings } from "./surroundings";
import { sway } from "../engine/wind";
export { places } from "./layout";

export const walls = [],
  buildings = [],
  trees = [];
let seed = 45;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rand() * a.length)];
const pi = Math.PI;
export function paint(w, h, fn) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  fn(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function createCampus(scene, receive) {
  const models = modelBatch(scene),
    place = models.place;
  let frame = null;
  const framePos = new T.Vector3();
  const attach = (m) => {
    if (frame) m.applyMatrix4(frame);
    scene.add(m);
  };
  const box = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    leaf = new T.DodecahedronGeometry(0.5),
    batches = new Map(),
    temp = new T.Object3D();
  const solid = new T.MeshLambertMaterial({ flatShading: true });
  const dark = "#263440",
    sand = "#e6d6ba",
    trim = "#7b6556",
    cream = "#ffedcc",
    white = "#fff8e9",
    glass = "#29465a";
  function add(
    geo,
    x,
    y,
    z,
    w,
    h,
    d,
    color,
    rx = 0,
    ry = 0,
    rz = 0,
    mat = solid,
  ) {
    if (mat === solid && glazing.has(color)) mat = windowMat;
    temp.position.set(x, y, z);
    temp.scale.set(w, h, d);
    temp.rotation.set(rx, ry, rz);
    temp.updateMatrix();
    if (frame) temp.matrix.premultiply(frame);
    framePos.setFromMatrixPosition(temp.matrix);
    const key = [
      geo.id,
      mat.id,
      Math.floor((framePos.x + 16) / 32),
      Math.floor((framePos.z + 16) / 32),
    ].join();
    if (!batches.has(key)) batches.set(key, { geo, mat, items: [] });
    batches.get(key).items.push([temp.matrix.clone(), new T.Color(color)]);
  }
  const B = (...args) => add(box, ...args),
    C = (...args) => add(cylinder, ...args),
    L = (...args) => add(leaf, ...args);
  function wall(x, z, w, d, building = false) {
    if (frame) {
      framePos.set(x, 0, z).applyMatrix4(frame);
      x = framePos.x;
      z = framePos.z;
      [w, d] = [d, w];
    }
    const r = [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
    walls.push(r);
    if (building) buildings.push(r);
  }
  const weather = load("asphalt_04.webp");
  const environment = load("reflection.jpg");
  const windowMat = new T.MeshLambertMaterial({
    envMap: environment,
    reflectivity: 0.18,
    combine: T.MixOperation,
  });
  const glazing = new Set(["#395367", "#243747", "#466479", glass, "#162837"]);
  windowMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 point; varying vec3 pane;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
    #include <project_vertex>
    point=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    pane=instanceMatrix[3].xyz;
    `,
      );
    shader.fragmentShader =
      "varying vec3 point; varying vec3 pane;\n" +
      shader.fragmentShader.replace(
        "#include <envmap_fragment>",
        `
    #include <envmap_fragment>
    vec3 face=normalize(cross(dFdx(point),dFdy(point)));
    vec3 ray=normalize(point-cameraPosition);
    float incidence=abs(dot(face,ray));
    float room=fract(dot(floor(pane*1.57),vec3(.127,.783,.352)));
    vec3 behind=point+ray*(.46/max(.23,incidence));
    float blind=step(.51,room)*smoothstep(.0,.026,behind.y-pane.y+1.55-2.54*room);
    float line=smoothstep(.58,.9,fract(behind.y*10.))*max(0.,1.-fwidth(behind.y)*9.);
    vec3 warm=mix(vec3(.036,.036,.03),vec3(.22,.147,.081),smoothstep(.72,.94,room));
    outgoingLight=outgoingLight*(.35+room*.32+.52*pow(1.-incidence,2.)) + blind*warm*(.8-.38*line);
    `,
      );
  };
  solid.onBeforeCompile = (shader) => {
    shader.uniforms.stone = { value: weather };
    shader.vertexShader =
      "varying vec3 wp;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
  #include <project_vertex>
  wp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
  `,
      );
    shader.fragmentShader =
      "varying vec3 wp; uniform sampler2D stone;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
  #include <color_fragment>
  vec3 normalW=abs(normalize(cross(dFdx(wp),dFdy(wp))));
  vec2 uvw=(normalW.y>.7?wp.xz:normalW.x>.7?wp.zy:wp.xy);
  float grain=texture2D(stone,uvw*.25).r;
  // Long mineral stains and reglets at the joints of the large cladding panels.
  if(normalW.y<.2 && wp.z< -92. && wp.y>.12){
    float patina=texture2D(stone,uvw*vec2(.41,.075)).r;
    vec2 panelUV=uvw/vec2(1.14,.67);
    vec2 edge=abs(fract(panelUV+.5)-.5);
    vec2 fw=max(fwidth(panelUV),vec2(.001));
    vec2 joint=vec2(1.)-smoothstep(vec2(.001),.007+fw*.5,edge);
    float seam=max(joint.x*min(.009/fw.x,1.),joint.y*min(.009/fw.y,1.));
    float tile=fract(dot(floor(panelUV),vec2(.371,.517)));
    diffuseColor.rgb*=clamp(.78+patina*.71,.73,1.17)*(.966+.062*tile-seam*.31);
    // Fade occlusion out towards the lip of each projecting balcony.
    if(wp.z< -125.9 && wp.x>.25 && wp.x<18.4){
      float bay=mod(wp.x-2.18+1.78,3.56);
      float e=min(bay,3.56-bay);
      float occl=smoothstep(.0,1.62,mod(6.-wp.y,4.25));
      diffuseColor.rgb*=mix(.48+.52*occl,1.,smoothstep(-127.61,-126.1,wp.z))*(.78+.22*smoothstep(.14,.67,e));
    }
  }
  diffuseColor.rgb*=clamp(.53+1.68*grain,.54,1.29)*(.56+.44*smoothstep(-.06,.54,wp.y));
  `,
      );
  };
  const contact = paint(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "#160d0ad9");
    grad.addColorStop(0.52, "#150c0a87");
    grad.addColorStop(1, "#12090700");
    c.fillStyle = grad;
    c.fillRect(0, 0, 128, 128);
  });
  const occlusion = new T.MeshBasicMaterial({
    map: contact,
    transparent: true,
    depthWrite: false,
  });
  const quad = new T.PlaneGeometry();
  function shade(x, z, w, d, y = 0.028) {
    add(quad, x, y, z, w, d, 1, "white", -pi / 2, 0, 0, occlusion);
  }
  receive(solid);
  makeGround(scene, load, receive);
  function sign(str, x, y, z, w, h, fg, bg, rot = 0) {
    const map = paint(1024, 128, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, 128);
      c.font = "bold 86px Arial";
      c.textAlign = "center";
      c.fillStyle = fg;
      c.fillText(str, 512, 94, 970);
    });
    panel(map, x, y, z, w, h, rot);
  }
  function panel(map, x, y, z, w, h, rot = 0) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    m.position.set(x, y, z);
    m.rotation.y = rot;
    attach(m);
  }
  const brick = load("brick_wall_003.webp"),
    brickN = load("brick_wall_003-n.jpg");
  // The gatehouse is faced in long, pale stone courses.
  const cladding = paint(512, 512, (c) => {
    c.fillStyle = "#efe3cd";
    c.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 8; row++)
      for (let k = -1; k < 3; k++) {
        const x = k * 256 + (row % 2) * 128,
          y = row * 64;
        c.fillStyle = ["#f3e8d4", "#e9dcc4", "#eee0c9", "#e4d6bd"][(row * 3 + k + 4) % 4];
        c.fillRect(x + 2, y + 3, 252, 59);
        c.fillStyle = "#fff8e855";
        c.fillRect(x + 2, y + 3, 252, 4);
        c.fillStyle = "#6f5b4a6e";
        c.fillRect(x, y, 256, 3);
        c.fillRect(x, y, 2, 64);
      }
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = i % 2 ? "#8c745a1c" : "#fffaf01c";
      c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 9, 1);
    }
  });
  cladding.wrapS = cladding.wrapT = T.RepeatWrapping;
  cladding.anisotropy = 8;
  function masonry(x, y, z, w, h, d, col, scale = 3.5, clad = false) {
    const geo = box.clone(),
      uv = geo.attributes.uv;
    for (let i = 0; i < 24; i++)
      uv.setXY(
        i,
        (uv.getX(i) * (i < 8 ? d : w)) / scale,
        (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / scale,
      );
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        map: clad ? cladding : brick,
        normalMap: clad ? null : brickN,
        normalScale: new T.Vector2(0.53, 0.53),
        color: new T.Color(col).lerp(new T.Color(0xffffff), clad ? 0 : 0.53),
      }),
    );
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    attach(m);
  }
  frame = new T.Matrix4()
    .makeRotationY(-pi / 2)
    .setPosition(gate.x, groundHeight(gate.x, gate.z), gate.z);
  gateway({
    B,
    C,
    wall,
    add,
    panel,
    masonry: (x, y, z, w, h, d, col, scale) =>
      masonry(x, y, z, w, h, d, col, scale, true),
    paint,
    rand,
    scene: { add: attach },
    glass,
    dark,
    trim,
    sand,
    white,
  });
  for (const s of [-1, 1]) shade(13 * s, 0, 13, 12);
  shade(0, 0, 7, 12);
  frame = null;
  for (const [x, z, w, d] of [
    [-7, -128, 62, 8],
    [-46, -105, 22, 9],
    [7, -93, 40, 7],
  ])
    shade(x, z, w, d);
  // Local facade coordinates allow the same window modules on each wing.
  function block(id, n, floors, dir, name, red = false) {
    const [x, z, w, l] = footprint[id],
      offset = groundHeight(x, z);
    const width = dir ? l : w,
      height = floors * 3.65,
      depth = dir ? w : l,
      cos = Math.cos(dir),
      sin = Math.sin(dir);
    const local = (a, y, b, w, h, d, col) =>
      B(
        x + a * cos + b * sin,
        y + offset,
        z - a * sin + b * cos,
        w,
        h,
        d,
        col,
        0,
        dir,
      );
    wall(x, z, dir ? depth : width, dir ? width : depth, true);
    const base = red ? "#ad5443" : "#f3e7cc",
      edge = red ? "#8f4a3b" : "#7f6b5d",
      band = red ? "#dcd6cb" : edge;
    local(
      0,
      height / 2 - 1.32,
      0,
      width - 0.1,
      height + 2.6,
      depth - 0.1,
      base,
    );
    if (red) masonry(x, offset + height / 2, z, w, height, l, "#a15037");
    for (let a of [-1, 1]) {
      local(a * (width / 2 - 0.97), height / 2, 0, 2, height + 0.9, 14.7, edge);
      local(a * 5.15, height / 2, 7.3, 0.9, height + 0.7, 0.8, edge);
    }
    for (let j = 0; j < floors; j++) {
      const y = 1.79 + j * 3.65;
      for (let i = 0; i < n; i++) {
        const a = (i - (n - 1) / 2) * 3.25;
        for (let s of [-1, 1]) {
          local(a, y, 7.04 * s, 2.52, 1.92, 0.16, edge);
          local(
            a,
            y,
            7.14 * s,
            2.34,
            1.75,
            0.07,
            pick(["#395367", "#243747", "#466479"]),
          );
          local(a, y, 7.2 * s, 0.07, 1.8, 0.08, dark);
          local(a, y + 0.48, 7.2 * s, 2.39, 0.06, 0.08, dark);
          local(a, y - 0.99, 7.2 * s, 2.7, 0.14, 0.52, cream);
        }
      }
      for (let s of [-1, 1])
        for (let b of [-4, 0, 4]) {
          local(s * (width / 2 + 0.02), y, b, 0.13, 2, 3, glass);
          local(s * (width / 2 + 0.1), y, b, 0.12, 2, 0.09, dark);
        }
      local(0, y + 1.72, 0, width + 0.45, 0.34, 15.1, band);
      local(0, y + 1.96, 0, width + 0.51, 0.13, 15.2, cream);
    }
    local(0, height + 0.34, 0, width + 0.8, 0.78, 15.5, edge);
    local(0, height + 0.8, 0, width + 1, 0.15, 15.75, cream);
    local(0, height / 2, 7.38, 8.45, height, 0.44, glass);
    for (let i = -4; i <= 4; i++)
      local(i, height / 2, 7.64, 0.074, height, 0.09, dark);
    for (let i = 0; i < floors * 2; i++)
      local(0, i * 1.82, 7.67, 8.55, 0.12, 0.1, dark);
    for (let a of [-4, 4]) local(a, 2, 9.5, 0.52, 4, 0.55, cream);
    local(0, 4, 8.6, 9.6, 0.85, 3.8, band);
    local(0, 4.48, 8.6, 9.85, 0.15, 4, cream);
    sign(
      name,
      x + 10.52 * sin,
      4 + offset,
      z + 10.52 * cos,
      8,
      0.82,
      white,
      edge,
      dir,
    );
    for (let a of [-1, 1]) local(a * 0.85, 1.51, 7.77, 1.62, 3, 0.1, "#162837");
  }

  block("training", 16, 3, -pi / 2, "CTTI", true);
  block("trainingWing", 8, 3, -pi / 2, "TRAINING INSTITUTE", true);
  block(
    "ctti",
    19,
    2,
    -pi / 2,
    "CONSTRUCTION TECHNOLOGY TRAINING INSTITUTE",
    true,
  );
  block("offices", 5, 2, 0, "NSDD");
  place("ClockTower", 61, 2.6, -62, -pi / 2, 1.13);
  wall(61, -62, 4.54, 4.54, true);
  sign("C T T I", 59.34, 17.1, -62, 2.4, 0.79, white, "transparent", -pi / 2);
  sign("NUTECH", 62.66, 17.1, -62, 2.66, 0.8, white, "transparent", pi / 2);
  shade(61, -62, 9, 9, 2.628);
  // Landscaping
  const greens = ["#48612b", "#7f8c36", "#506626", "#788439", "#284c28"];
  const plane = new T.PlaneGeometry();
  const sprig = new T.MeshLambertMaterial({
    map: load("leaves.webp"),
    alphaTest: 0.42,
    side: T.DoubleSide,
  });
  const bark = new T.MeshLambertMaterial({ map: load("bark.webp") });
  const frond = paint(512, 1024, (c) => {
    c.translate(256, 0);
    for (let i = 0; i < 106; i++) {
      let t = i / 106,
        b = t * 840 + 60,
        r = 220 * Math.sin(Math.pow(t, 0.75) * 3.08);
      for (let s of [-1, 1]) {
        c.fillStyle = pick([
          "#789441",
          "#789547",
          "#647b38",
          "#677a24",
          "#889342",
        ]);
        c.beginPath();
        c.moveTo(0, b);
        c.quadraticCurveTo(
          s * r * 0.62,
          b + 33,
          s * r * (0.85 + rand() * 0.15),
          b + 113 + rand() * 24,
        );
        c.quadraticCurveTo(s * r * 0.49, b + 42, 0, b + 13);
        c.fill();
      }
    }
    c.fillStyle = "#928348";
    c.fillRect(-3, 0, 6, 925);
  });
  const palmMat = new T.MeshLambertMaterial({
    map: frond,
    alphaTest: 0.35,
    side: T.DoubleSide,
  });
  const blade = new T.PlaneGeometry(1, 1, 4, 10),
    attr = blade.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const x = attr.getX(i),
      t = 0.5 - attr.getY(i);
    attr.setXYZ(i, x, t * 0.8 - t * t - Math.abs(x) * 0.15, t);
  }
  blade.computeVertexNormals();
  function leaves(x, y, z, size, n) {
    for (let j = 0; j < n; j++) {
      const a = j * 2.4,
        r = rand() * size * 0.44,
        h = rand() * size * 0.67;
      add(
        plane,
        x + Math.sin(a) * r,
        y + h - size * 0.3,
        z + Math.cos(a) * r,
        size * 0.85,
        size * 0.79,
        1,
        h < size * 0.25 ? "#a3bd84" : "#f2ffc4",
        rand() * pi,
        a,
        rand() * pi,
        sprig,
      );
    }
  }
  function tree(x, z, h) {
    trees.push([x, z, h * 0.31]);
    const y0 = groundHeight(x, z);
    wall(x, z, 0.58, 0.58);
    shade(x, z, 5, 5, y0 + 0.025);
    C(
      x,
      y0 + h * 0.28,
      z,
      h * 0.056,
      h * 0.63,
      h * 0.056,
      "#aa9e8a",
      0,
      0,
      0.04,
      bark,
    );
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4,
        r = h * (0.1 + rand() * 0.17),
        y = h * (0.69 + rand() * 0.26);
      const dx = Math.sin(a) * r,
        dz = Math.cos(a) * r;
      const v = new T.Vector3(dx, y - h * 0.37, dz),
        e = new T.Euler().setFromQuaternion(
          new T.Quaternion().setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            v.clone().normalize(),
          ),
        );
      C(
        x + dx / 2,
        y0 + (y + h * 0.37) / 2,
        z + dz / 2,
        h * 0.017,
        v.length(),
        h * 0.017,
        "#8d7961",
        e.x,
        e.y,
        e.z,
        bark,
      );
      leaves(x + dx, y0 + y, z + dz, h * 0.425, h > 8 ? 4 : 7);
    }
  }
  function palm(x, z, h) {
    trees.push([x, z, 1.92]);
    const y0 = groundHeight(x, z);
    wall(x, z, 0.45, 0.45);
    C(x, y0 + h / 2, z, 0.43, h, 0.43, "#c0a278", 0, 0, 0, bark);
    for (let i = 0; i < h * 5; i++)
      C(x, y0 + i / 5, z, 0.46, 0.044, 0.46, "#594430");
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        tilt = -0.88 + (i / 26) * 1.59;
      const e = new T.Euler().setFromRotationMatrix(
        new T.Matrix4()
          .makeRotationY(a)
          .multiply(new T.Matrix4().makeRotationX(tilt)),
      );
      add(
        blade,
        x,
        y0 + h,
        z,
        1.32,
        2.9,
        2.85 + rand() * 0.61,
        i > 20 ? "#c4a066" : "#e7efa5",
        e.x,
        e.y,
        e.z,
        palmMat,
      );
    }
  }
  const banner = paint(256, 512, (c) => {
    c.fillStyle = "#0b6361";
    c.fillRect(0, 0, 256, 512);
    c.fillStyle = "#ffca4a";
    c.fillRect(0, 476, 256, 36);
    c.translate(165, 447);
    c.rotate(-pi / 2);
    c.fillStyle = "white";
    c.font = "bold 93px Arial";
    c.fillText("NUTECH", 0, 0, 390);
  });
  function lamp(x, z) {
    const bx = x - 0.6,
      y0 = groundHeight(x, z);
    B(bx, y0 + 4.3, z, 1.05, 2.1, 0.052, "#0c605d");
    panel(banner, bx, y0 + 4.3, z + 0.032, 1.05, 2.1);
    for (let y of [3.21, 5.39]) B(bx, y0 + y, z, 1.35, 0.06, 0.1, dark);
    wall(x, z, 0.34, 0.34);
    C(x, y0 + 3.35, z, 0.14, 6.7, 0.14, "#b4babd");
    C(x, y0 + 0.42, z, 0.38, 0.84, 0.38, "#9aa1a5");
    for (let s of [-1, 1]) {
      B(x + s * 0.65, y0 + 6.8, z, 1.45, 0.085, 0.1, "#b4babd", 0, 0, s * 0.27);
      B(x + s * 1.51, y0 + 7, z, 0.97, 0.14, 0.36, dark);
      B(x + s * 1.51, y0 + 6.92, z, 0.86, 0.05, 0.3, white);
    }
  }
  const seal = load("seal.png");
  const light = new T.MeshBasicMaterial({ color: 0xffefd4 });
  const kit = {
    B,
    C,
    L,
    sign,
    wall,
    shade,
    leaves,
    glass,
    seal,
    panel,
    tree,
    palm,
    light,
    place,
  };
  buildings.push([-34, -146.2, 24, -128]);
  academic(kit);
  courtyard(kit);
  landscape({ ...kit, lamp, rand, pick, iron: dark });
  surroundings({ ...kit, scene, paint });
  roadside({ ...kit, paint, rand });
  sway(sprig, 0.075);
  sway(palmMat, 0.05);
  for (const { geo, mat, items } of batches.values()) {
    const mesh = new T.InstancedMesh(geo, mat, items.length);
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = mesh.receiveShadow = mat !== occlusion;
    scene.add(mesh);
  }
  return models.build();
}
