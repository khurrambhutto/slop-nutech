import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { seats } from "../indoors/theatre";
import { terrace } from "../outdoors/layout";
import { poseRig } from "./poses";
import indices from "../../assets/Audience.json";

// Bake one relaxed seated pose per actor. All instances then share the same
// buffers, including the normal and UV data used by the distant version.
function bake(mesh) {
  const source = mesh.geometry;
  const g = new T.BufferGeometry();
  const n = source.attributes.position.count;
  const pos = new T.BufferAttribute(new Float32Array(3 * n), 3);
  const normals = new T.BufferAttribute(new Float32Array(3 * n), 3);
  const p = new T.Vector3(),
    q = new T.Vector3();
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(source.attributes.position, i);
    q.fromBufferAttribute(source.attributes.normal, i).add(p);
    mesh.applyBoneTransform(i, p).applyMatrix4(mesh.matrixWorld);
    mesh
      .applyBoneTransform(i, q)
      .applyMatrix4(mesh.matrixWorld)
      .sub(p)
      .normalize();
    pos.setXYZ(i, p.x, p.y, p.z);
    normals.setXYZ(i, q.x, q.y, q.z);
  }
  g.setAttribute("position", pos);
  g.setAttribute("normal", normals);
  g.setAttribute("uv", source.attributes.uv);
  g.setIndex(source.index);
  return g;
}
const tones = [
  0xe2e3eb, 0xe0ced4, 0x9b9da8, 0x92b1c9, 0x393a4d, 0xf3f3ef, 0x823139,
  0x5a8577, 0x506082, 0xfff4db, 0x283847, 0xb89a74, 0x344460, 0xcedae9,
  0x9dc4cb, 0xf4fbff,
];
const names = Object.keys(indices);
export function makeAudience(scene, model) {
  const group = new T.Group();
  group.name = "Auditorium audience";
  group.visible = false;
  scene.add(group);
  let seed = 96331;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sofas = [];
  for (const side of [-1, 1])
    for (const centre of [2.57, 5.198, 7.826])
      for (const offset of [-0.51, 0.51])
        sofas.push({
          u: side * centre + offset,
          d: 17.674,
          y: -1.885,
          row: 12,
        });
  const visitors = [...seats, ...sofas].map(({ u, d, y, row, balcony }) => {
    const root = new T.Object3D();
    root.position.set(terrace.end + d, terrace.height + y, terrace.z + u);
    root.rotation.y =
      Math.PI / 2 + Math.atan2(-u, 26 - d) * 0.36 + rand() * 0.074 - 0.037;
    root.scale.set(0.935 + rand() * 0.105, 0.937 + rand() * 0.126, 1);
    root.updateMatrix();
    const name = names[Math.floor(rand() * names.length)];
    const tint = new T.Color(tones[Math.floor(rand() * tones.length)]);
    const attendance = rand() + (balcony ? 0.19 : row < 3 ? 0.149 : 0);
    let impact = 0.8,
      angle = 0,
      twist = 0;
    return {
      root,
      name,
      tint,
      attendance,
      role: "audience",
      react(yaw, side, kind) {
        impact = 0;
        angle = yaw - root.rotation.y;
        twist = side * (kind === "hook" ? 0.34 : 0.12);
      },
      get reacting() {
        return impact < 0.68;
      },
      motion(out, dt, time) {
        const amount =
          T.MathUtils.smoothstep(impact, 0, 0.103) *
          (1 - T.MathUtils.smoothstep(impact, 0.118, 0.68));
        impact += dt;
        const t = time + u * 4.68 + d * 5.72;
        out.set(
          0.01 * Math.sin(0.73 * t) - 0.238 * amount * Math.sin(angle),
          0.014 * Math.sin(0.85 * t) - 0.267 * amount * Math.cos(angle),
          twist * amount +
            0.147 * Math.sin(t * 0.47) * Math.max(0, Math.sin(t * 0.31)),
        );
      },
    };
  });
  const batches = [];
  const ready = Promise.all(
    names.map(async (name, index) => {
      const actor = clone((await model(name)).scene);
      poseRig(actor).seated(0, index, "lecture");
      actor.updateMatrixWorld(true);
      const parts = [];
      actor.traverse((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        const full = bake(mesh);
        const mat = new T.MeshLambertMaterial({ map: mesh.material.map });
        const clothes = mesh.name.startsWith("Outfit");
        mat.customProgramCacheKey = () =>
          clothes ? "audience-shirt" : "audience";
        mat.onBeforeCompile = (shader) => {
          if (clothes)
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <map_fragment>",
              `
          #include <map_fragment>
          float fabric=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(fabric*1.2),.951);
        `,
            );
          shader.vertexShader =
            "attribute vec3 movement;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              `
          #include <begin_vertex>
          float turn=movement.z*smoothstep(1.10,1.26,position.y);
          transformed.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*position.xz;
          transformed.xz+=movement.xy*max(0.,position.y-.62);
        `,
            );
        };
        parts.push({ full, mat, mesh: mesh.name });
      });
      const capacity = visitors.filter((v) => v.name === name).length;
      const levels = [0, 1].map((detail) => {
        const movement = new T.InstancedBufferAttribute(
          new Float32Array(capacity * 3),
          3,
        );
        movement.setUsage(T.DynamicDrawUsage);
        const partsForLevel = parts.map(({ full, mat, mesh }) => {
          const geo = new T.BufferGeometry();
          for (const [k, a] of Object.entries(full.attributes))
            geo.setAttribute(k, a);
          geo.setAttribute("movement", movement);
          geo.setIndex(detail ? full.index : indices[name][mesh]);
          const batch = new T.InstancedMesh(geo, mat, capacity);
          batch.frustumCulled = false;
          batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
          group.add(batch);
          return { batch, shirt: mesh.startsWith("Outfit") };
        });
        const level = { parts: partsForLevel, movement, count: 0 };
        batches.push(level);
        return level;
      });
      for (const guest of visitors)
        if (guest.name === name) guest.levels = levels;
    }),
  );
  let page = -1;
  const drawn = [],
    motion = new T.Vector3(),
    sphere = new T.Sphere(new T.Vector3(), 0.86);
  function update(event, time, dt, pos, frustum, people, fixedCount) {
    if (event !== page) {
      page = event;
      group.visible = page >= 0;
      people.length = fixedCount;
      drawn.length = 0;
      if (group.visible)
        for (const guest of visitors) {
          if (guest.attendance < [0.38, 0.815, 0.289][page]) {
            drawn.push(guest);
            people.push(guest);
          }
        }
    }
    if (!group.visible) return;
    for (const level of batches) level.count = 0;
    for (const guest of drawn) {
      const { root, tint } = guest;
      const distance = root.position.distanceToSquared(pos);
      sphere.center.copy(root.position);
      sphere.center.y += 0.84;
      root.visible = distance < 4 || frustum.intersectsSphere(sphere);
      guest.motion(motion, dt, time);
      if (!root.visible) continue;
      const level = guest.levels[+(distance < 3.4 * 3.4)];
      const i = level.count++;
      level.movement.setXYZ(i, motion.x, motion.y, motion.z);
      for (const { batch, shirt } of level.parts) {
        batch.setMatrixAt(i, root.matrix);
        if (shirt) batch.setColorAt(i, tint);
      }
    }
    for (const { movement, parts, count } of batches) {
      movement.needsUpdate = true;
      for (const { batch } of parts) {
        batch.visible = count > 0;
        batch.count = count;
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      }
    }
  }
  return { ready, update };
}
