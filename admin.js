import * as T from "three";
import { modelBatch } from "./models";
import { paint } from "./campus";
import { terrace, buildings } from "./layout";
import { makeTheatre } from "./theatre";
import { lobby } from "./lobby";

// The auditorium occupies the terrace end of the Admin Block. The local right
// axis runs along +Z, depth runs along +X through the hall to the admin lobby.
const { z: axis, end: west, height } = terrace;
const east = buildings.admin[0] + buildings.admin[2] / 2;
const length = east - west;
export const adminPlaces = [
  ["Auditorium", west + 8.37, axis, -Math.PI / 2, 0.028],
  ["Stage", west + 22.79, axis + 0.21, Math.PI / 2, 0.018],
  ["Admin Lobby", east - 4.95, axis, Math.PI / 2, 0.003],
];
export const inAdmin = (x, z) =>
  x >= west && x <= east && Math.abs(z - axis) < 13.5;
export function adminLocation(x, z) {
  const d = x - west;
  if (d > 56.6) return "Admin Lobby";
  if (d > 28.45 || Math.abs(z - axis) > 11.49) return "Admin Gallery";
  if (d >= 22.12) return "Stage";
  return "Auditorium";
}
const westEntry = (u) => Math.abs(Math.abs(u) - 5.73) < 1.06;
const eastEntry = (u) => Math.abs(u) < 1.595;
function floor(u, d) {
  if (d >= 30) return 0;
  if (Math.abs(u) > 11.49)
    return -1.92 + 1.92 * T.MathUtils.clamp((d - 21.3) / 8.7, 0, 1);
  if (d >= 20.57)
    return -1.92 + 1.08 * T.MathUtils.clamp((d - 20.57) / 1.55, 0, 1);
  return -0.16 * T.MathUtils.clamp((d - 4.6) / 1.01, 0, 12);
}
export function adminHeight(x, z) {
  return height + floor(z - axis, x - west);
}
export function makeAdmin(scene) {
  const group = new T.Group();
  group.position.set(west, height, axis);
  group.rotation.y = -Math.PI / 2;
  group.name = "Admin Block";
  scene.add(group);
  const hall = new T.Group(),
    wing = new T.Group(),
    entry = new T.Group();
  group.add(hall, wing, entry);
  const loader = new T.TextureLoader();
  const timber = loader.load("/art/fine_grained_wood.jpg");
  timber.colorSpace = T.SRGBColorSpace;
  timber.wrapS = timber.wrapT = T.RepeatWrapping;
  timber.anisotropy = 4;
  const badge = loader.load("/seal.png");
  badge.colorSpace = T.SRGBColorSpace;
  const carpet = paint(1024, 1024, (c, w, h) => {
    let seed = 151;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    c.fillStyle = "#b9aa94";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        c.fillStyle = [
          "#968c85",
          "#b5a89b",
          "#cec0ae",
          "#c0b19a",
          "#d0bba5",
          "#b3a292",
        ][Math.floor(rand() * 6)];
        c.fillRect(i * 64, j * 64, 64, 64);
        c.fillStyle = rand() < 0.3 ? "#65686b82" : "#80706031";
        c.fillRect(i * 64 + 6, j * 64 + 6, 53, 4);
        c.fillRect(i * 64 + 6, j * 64 + 6, 4, 52);
        if (rand() < 0.1) c.fillRect(i * 64, j * 64, 64, 30);
      }
    for (let i = 0; i < 165000; i++) {
      c.fillStyle = rand() > 0.5 ? "#50392232" : "#e9e4e629";
      c.fillRect(rand() * 1024, rand() * 1024, 2, 4);
    }
  });
  carpet.wrapS = carpet.wrapT = T.RepeatWrapping;
  const light = new T.MeshBasicMaterial();
  const material = new Map();
  function finish(kind) {
    if (material.has(kind)) return material.get(kind);
    if (kind === "lamp") return light;
    const mat = new T.MeshBasicMaterial();
    material.set(kind, mat);
    mat.customProgramCacheKey = () => "admin-" + kind;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.grain = { value: timber };
      shader.uniforms.weave = { value: carpet };
      shader.vertexShader =
        "varying vec3 local,face;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        local=(instanceMatrix*vec4(position,1.)).xyz;
        face=normalize(mat3(instanceMatrix)*normal);
      `,
        );
      shader.fragmentShader =
        "uniform sampler2D grain,weave;varying vec3 local,face;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec3 n=normalize(face);
        float u=abs(local.x),y=local.y,d=-local.z;
        bool house=d<29.5;
        float bottom=house ? -.16*clamp((d-4.6)/1.01,0.,12.):0.;
        float top=house?10.84:4.47;
        float relief=house?11.43:(d>56.6?10.8:3.53);
        float height=y-bottom;
        vec2 uv=abs(n.y)>.65?local.xz:abs(n.x)>.65?local.zy:local.xy;
        float sp=house?3.65:3.3;
        vec2 lamp=mod(vec2(u-1.1,d-1.8)+sp*.5,sp)-sp*.5;
        float glow=exp(-dot(lamp,lamp)*.8)*smoothstep(top-1.8,top,y);
        float wash=pow(max(.0,cos((d-2.3)*1.72)),2.)*smoothstep(relief-2.,relief,u)*smoothstep(.1,top,y);
        float ambient=.88+.13*n.y+.066*n.z+.32*glow+.43*wash;
        ambient*=.74+.26*smoothstep(.0,.52,height);
        ambient*=.79+.21*smoothstep(0.,1.14,abs(relief-u));
        if(n.y>.92 && house && d>4.56 && d<16.79){
          float foot=1.-smoothstep(9.43,10.11,u);
          float between=smoothstep(.73,1.58,u);
          ambient*=1.-.54*foot*between;
        }
        vec3 key=house?vec3(1.18,1.023,.83):vec3(1.08,1.04,.98);
        vec3 glowScreen=vec3(.064,.088,.111)*smoothstep(14.,26.,d)*(1.-smoothstep(27.,30.,d));
        diffuseColor.rgb*=key*ambient+glowScreen;
        ${kind === "wood" ? "diffuseColor.rgb*=texture2D(grain,uv*vec2(.42,.24)).rgb*vec3(5.9,6.5,7.8);" : ""}
        ${kind === "carpet" ? "diffuseColor.rgb*=texture2D(weave,uv*.257).rgb*1.27;" : ""}
        ${kind === "plaster" ? "diffuseColor.rgb*=.94+texture2D(grain,uv*.5).r*.32;" : ""}
      `,
        );
    };
    return mat;
  }
  const box = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const unit = new T.Object3D(),
    blocks = [];
  function kit(parent) {
    const groups = new Map(),
      models = modelBatch(parent, true);
    const place = (name, u, y, d, turn = 0, scale = 1, tint) =>
      models.place(name, u, y, -d, turn, scale, tint);
    function shape(
      geo,
      u,
      y,
      d,
      w,
      h,
      l,
      color,
      kind = "plaster",
      ry = 0,
      rx = 0,
      rz = 0,
    ) {
      const key = geo.id + "/" + kind;
      if (!groups.has(key)) groups.set(key, { geo, kind, items: [] });
      unit.position.set(u, y, -d);
      unit.scale.set(w, h, l);
      unit.rotation.set(rx, ry, rz, "YXZ");
      unit.updateMatrix();
      groups.get(key).items.push([unit.matrix.clone(), new T.Color(color)]);
    }
    const B = (...args) => shape(box, ...args),
      C = (...args) => shape(round, ...args);
    const block = (u, d, w, l, h = 3) =>
      blocks.push([u - w / 2, d - l / 2, u + w / 2, d + l / 2, h]);
    function panel(u, y, d, w, h, map, turn = 0) {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.02 }),
      );
      mesh.position.set(u, y, -d);
      mesh.rotation.y = turn;
      parent.add(mesh);
      return mesh;
    }
    function sign(
      u,
      y,
      d,
      w,
      h,
      msg,
      bg = "#173e3f",
      ink = "#fff9ec",
      turn = 0,
    ) {
      const map = paint(
        Math.min(1536, Math.ceil((w * 160) / h)),
        160,
        (c, width) => {
          if (bg) {
            c.fillStyle = bg;
            c.fillRect(0, 0, width, 160);
          }
          c.fillStyle = ink;
          c.font = "bold 99px Arial";
          c.textAlign = "center";
          c.fillText(msg, width / 2, 115, width * 0.939);
        },
      );
      return panel(u, y, d, w, h, map, turn);
    }
    function build() {
      for (const { geo, kind, items } of groups.values()) {
        const m = new T.InstancedMesh(geo, finish(kind), items.length);
        items.forEach(([matrix, color], i) => {
          m.setMatrixAt(i, matrix);
          m.setColorAt(i, color);
        });
        parent.add(m);
      }
      groups.clear();
      return models.build();
    }
    return {
      B,
      C,
      block,
      place,
      panel,
      sign,
      paint,
      badge,
      build,
      parent,
      floor,
    };
  }
  const theatre = kit(hall),
    gallery = kit(wing),
    vestibule = kit(entry);
  const program = makeTheatre(theatre);
  lobby(gallery);
  const doors = [];
  const charcoal = "#302c2b";
  for (const [u, d, span] of [
    [-5.73, -0.244, 2.17],
    [5.73, -0.244, 2.17],
    [0, 69.253, 3.22],
  ]) {
    const g = new T.Group();
    g.position.set(u, 0, -d);
    group.add(g);
    const leaves = [];
    for (let s of [-1, 1]) {
      const leaf = new T.Group();
      g.add(leaf);
      const pane = new T.Mesh(
        box,
        new T.MeshBasicMaterial({
          color: 0x71a4b0,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        }),
      );
      pane.scale.set(span / 2, 2.97, 0.046);
      pane.position.y = 1.49;
      leaf.add(pane);
      for (const [x, y, w, h] of [
        [(s * span) / 4, 1.5, 0.068, 3],
        [(-s * span) / 4, 1.5, 0.068, 3],
        [0, 2.94, span / 2, 0.12],
        [0, 0.124, span / 2, 0.194],
        [-s * span * 0.186, 1.28, 0.043, 0.753],
      ]) {
        const frame = new T.Mesh(
          box,
          new T.MeshBasicMaterial({ color: charcoal }),
        );
        frame.position.set(x, y, 0);
        frame.scale.set(w, h, 0.071);
        leaf.add(frame);
      }
      leaf.position.x = (s * span) / 4;
      leaves.push({ leaf, s });
    }
    for (const s of [-1, 1])
      vestibule.B(
        u + s * (span / 2 + 0.066),
        1.516,
        d,
        0.121,
        3.032,
        0.43,
        charcoal,
      );
    vestibule.B(u, 3.103, d, span + 0.242, 0.184, 0.385, charcoal);
    const turn = d < 0 ? Math.PI : 0;
    vestibule.sign(
      u,
      2.816,
      d + (d < 0 ? 0.246 : -0.246),
      1.098,
      0.269,
      "←   EXIT",
      "#0e6446",
      "#fffdec",
      turn,
    );
    const shade = new T.Mesh(
      new T.PlaneGeometry(span + 0.074, 3.02),
      new T.MeshBasicMaterial({
        color: 0x28393f,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    );
    shade.position.set(u, 1.514, -d + (d < 0 ? -0.105 : 0.105));
    group.add(shade);
    doors.push({ u, d, span, g, leaves, shade, open: 0 });
  }
  const ready = Promise.all([
    theatre.build(),
    gallery.build(),
    vestibule.build(),
  ]);
  function update(dt, pos) {
    const u = pos.z - axis,
      d = pos.x - west;
    const inside = inAdmin(pos.x, pos.z);
    // Behind distant glazing an opaque backing replaces the interior.
    const front = d <= 0 && d > -13 && Math.abs(u) < 15;
    const back = d >= length && d < length + 13 && Math.abs(u) < 12;
    hall.visible = (inside && d < 30.01) || front;
    wing.visible = inside || front || back;
    entry.visible = !inside || d < 6 || d > 61;
    for (const door of doors) {
      const dist = Math.hypot(door.d - d, door.u - u);
      door.shade.visible = !inside && dist > 6;
      door.shade.material.opacity = T.MathUtils.smoothstep(dist, 6, 12);
      door.g.visible = dist < 35;
      if (!door.g.visible) continue;
      door.open = T.MathUtils.damp(door.open, dist < 3.08 ? 1 : 0, 12, dt);
      for (const { leaf, s } of door.leaves)
        leaf.position.x = s * door.span * (0.25 + 0.495 * door.open);
    }
    return hall.visible ? program.page : -1;
  }
  function pass(x, z, r, camera) {
    const d = x - west,
      u = z - axis;
    if (d < 0) return westEntry(u) && d > -5;
    if (d > length) return eastEntry(u) && d < length + 5;
    if (Math.abs(u) > 13.29 - r) return false;
    if (d < 0.42 + r && !westEntry(u)) return false;
    if (d > length - 0.46 - r && !eastEntry(u)) return false;
    if (
      d >= 20.57 &&
      d < 22.13 &&
      Math.abs(u) < 11.48 &&
      Math.abs(Math.abs(u) - 8.68) > 1.07 - r
    )
      return false;
    return !blocks.some(
      ([x1, d1, x2, d2, h]) =>
        (!camera || h > 1.34) &&
        u > x1 - r &&
        u < x2 + r &&
        d > d1 - r &&
        d < d2 + r,
    );
  }
  function interact(pos) {
    const d = pos.x - west,
      u = pos.z - axis;
    if (Math.abs(u) < 11.36 && d >= 3 && d < 27.5) {
      return { name: "Change projection", run: program.next };
    }
    return null;
  }
  return { ready, update, blocks, pass, interact };
}
