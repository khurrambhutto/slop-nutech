import {
  Vector3,
  MathUtils,
  BoxGeometry,
  CylinderGeometry,
  TorusGeometry,
  Mesh,
  MeshStandardMaterial,
  Color,
  Float32BufferAttribute,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { base, level } from "../indoors/floors.js";
import { overlaps } from "../engine/collision.js";

// Centres of the two facing sofas and the table between them, in room coordinates.
const tables = {
  Café: { x: -14.1, d: 3.61, depth: 1.34, floor: 0 },
  Library: { x: -15.23, d: 7.943, depth: 1.41, floor: 6 },
};

// Build each tabletop addition once, on demand, as a single draw call.
function tableProp(kind) {
  const parts = [];
  function add(shape, color, x, y, z) {
    const rgb = new Color(color);
    const colors = new Float32Array(shape.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    shape.setAttribute("color", new Float32BufferAttribute(colors, 3));
    parts.push(shape.translate(x, y, z));
  }
  if (kind === "laptop") {
    const box = (w, h, d) => new BoxGeometry(w, h, d);
    add(box(0.266, 0.015, 0.368), 0x88959d, 0.078, 0.008, 0);
    add(box(0.128, 0.003, 0.329), 0x263444, 0.052, 0.017, 0);
    add(box(0.06, 0.003, 0.097), 0x555e67, 0.16, 0.017, 0);
    add(box(0.014, 0.23, 0.368).rotateZ(0.22), 0x172537, -0.066, 0.121, 0);
    add(box(0.004, 0.204, 0.344).rotateZ(0.22), 0xd6ebe6, -0.056, 0.123, 0);
    add(box(0.002, 0.043, 0.344).rotateZ(0.22), 0x196672, -0.07, 0.202, 0);
  } else {
    // The café model already includes two cups in the middle.
    for (const x of [-0.54, 0.54])
      for (const z of [-0.19, 0.19]) {
        add(
          new CylinderGeometry(0.094, 0.076, 0.016, 20),
          0xe9e4cf,
          x,
          0.009,
          z,
        );
        add(
          new CylinderGeometry(0.054, 0.032, 0.09, 20),
          0xfff7ea,
          x,
          0.062,
          z,
        );
        add(
          new CylinderGeometry(0.047, 0.047, 0.003, 20),
          0x91491f,
          x,
          0.107,
          z,
        );
        add(
          new TorusGeometry(0.03, 0.006, 6, 14),
          0xfff7ea,
          x + 0.052,
          0.065,
          z,
        );
      }
  }
  const prop = new Mesh(
    mergeGeometries(parts),
    new MeshStandardMaterial({ vertexColors: true }),
  );
  prop.name = kind;
  return prop;
}

export function companions(clear, terrain, people) {
  const props = new Map();
  const members = [];
  const gestures = new WeakMap();
  let place = null,
    speaker;
  function invite(friend) {
    if (members.includes(friend)) return;
    members.push(friend);
    friend.trail = [];
  }
  function dismiss(friend) {
    const index = members.indexOf(friend);
    if (index < 0) return;
    members.splice(index, 1);
    friend.trail = null;
    friend.root.position.copy(friend.home.position);
    friend.root.rotation.y = friend.home.yaw;
    friend.greeting = undefined;
  }
  function travel() {
    place = null;
    speaker = null;
    for (const prop of props.values()) prop.removeFromParent();
    for (const friend of members) friend.root.visible = false;
  }
  function sit(where, friend) {
    invite(friend);
    place = where;
    speaker = friend;
  }
  function setTable(scene, kind) {
    if (!kind) return;
    if (!props.has(kind)) props.set(kind, tableProp(kind));
    const table = tables[place];
    const prop = props.get(kind);
    prop.position.set(
      table.x - 7,
      base + table.floor * level + 0.464,
      -128 - table.d,
    );
    scene.add(prop);
  }
  function seated(player, camera, time, dt, active) {
    const table = tables[place];
    const x = table.x - 7,
      y = base + table.floor * level,
      z = -128 - table.d;
    const group = [player, speaker, ...members.filter((f) => f !== speaker)];
    const speaking = active || group[Math.floor(time / 3) % group.length];
    const speakerIndex = group.indexOf(speaking);
    for (const [i, friend] of group.entries()) {
      const side = i % 2 ? -1 : 1;
      const count = Math.ceil((group.length - (i % 2)) / 2);
      const seat = (Math.floor(i / 2) - (count - 1) / 2) * 0.59;
      const root = friend.root;
      root.visible = true;
      root.position.set(x + seat, y + 0.009, z + side * table.depth);
      root.rotation.y = side === 1 ? 0 : Math.PI;
      friend.animate(dt, 0, false);
      const pose = gestures.get(friend) || { weight: 0, gaze: 0 };
      const offset = Math.floor(speakerIndex / 2) - Math.floor(i / 2);
      const gaze =
        speakerIndex % 2 === i % 2 ? 0.55 * Math.sign(offset) : offset * 0.18;
      pose.weight = MathUtils.damp(
        pose.weight,
        friend === speaking ? 1 : 0,
        7,
        dt,
      );
      pose.gaze = MathUtils.damp(pose.gaze, -side * gaze, 6, dt);
      gestures.set(friend, pose);
      friend.study(time, i, "lounge", pose.weight, pose.gaze);
    }
    // Stay on the table side of the café plants even on a narrow screen.
    const distance = place === "Café" ? 1.88 : 3.02;
    camera.position.set(x + distance, y + 0.9 + 0.32 * distance, z - 0.12);
    camera.lookAt(x, y + 0.89, z);
    camera.zoom = (Math.min(1, camera.aspect) * distance) / 3.2;
    camera.updateProjectionMatrix();
  }
  function conversation(player, other, camera, time, dt) {
    const p = player.root.position,
      q = other.root.position;
    const angle = Math.atan2(p.x - q.x, p.z - q.z);
    const s = Math.sin(angle),
      c = Math.cos(angle);
    player.root.rotation.y = angle;
    other.root.rotation.y = angle + Math.PI;
    other.animate(dt, 0, false);
    other.gesture(time);
    // Try either shoulder, shortening the shot near a wall.
    let side = 0;
    for (const sign of [1, -1]) {
      for (let i = 0.15; i <= 1.95; i += 0.15) {
        if (!clear(p.x + c * i * sign, p.z - s * i * sign, 0.15, true)) break;
        if (i > Math.abs(side)) side = sign * i;
      }
    }
    player.root.visible = Math.abs(side) > 0.8;
    camera.position.set(p.x + c * side, p.y + 1.56, p.z - s * side);
    const mix = player.root.visible ? 0.6 : 1;
    camera.lookAt(p.x + (q.x - p.x) * mix, q.y + 1.28, p.z + (q.z - p.z) * mix);
    camera.zoom = Math.min(1, camera.aspect * 1.08);
  }
  function free(friend, x, y, z, pos) {
    return (
      !overlaps(x, y, z, pos) &&
      clear(x, z, 0.27, false, y) &&
      !people.some(
        (p) =>
          p !== friend && p.root.visible && overlaps(x, y, z, p.root.position),
      )
    );
  }
  function join(friend, pos, yaw) {
    const p = friend.root.position;
    friend.trail.length = 0;
    for (const radius of [1.28, 2.05, 2.8]) {
      for (let i = 0; i < 16; i++) {
        const a = yaw + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 8;
        const x = pos.x + radius * Math.sin(a),
          z = pos.z + radius * Math.cos(a);
        const y = terrain(x, z);
        if (Math.abs(y - pos.y) > 0.55 || !free(friend, x, y, z, pos)) continue;
        if (!clear((x + pos.x) / 2, (z + pos.z) / 2, 0.22)) continue;
        p.set(x, y, z);
        return true;
      }
    }
    return false;
  }
  // Record the route the player actually walked so followers turn at doors
  // and take the stairs instead of steering straight through the building.
  function follow(dt, pos, yaw, riding) {
    if (place || !members.length) return;
    // Whoever is nearest moves first. A change of direction shouldn't
    // force a friend at the back to cut through the rest of the group.
    const ordered = members
      .slice()
      .sort(
        (a, b) =>
          a.root.position.distanceToSquared(pos) -
          b.root.position.distanceToSquared(pos),
      );
    for (const [index, friend] of ordered.entries()) {
      const { root, trail } = friend,
        p = root.position;
      if (riding) {
        root.visible = false;
        continue;
      }
      if (!root.visible || p.distanceToSquared(pos) > 12 ** 2) {
        root.visible = join(friend, pos, yaw);
        if (!root.visible) continue;
      }
      const last = trail.at(-1);
      if (!last || Math.hypot(pos.x - last.x, pos.z - last.z) > 0.13)
        trail.push(new Vector3(pos.x, pos.y, pos.z));
      if (trail.length > 85) trail.shift();
      let target = trail[0];
      while (
        trail.length > 1 &&
        Math.hypot(target.x - p.x, target.z - p.z) < 0.31
      ) {
        trail.shift();
        target = trail[0];
      }
      const dx = target.x - p.x,
        dz = target.z - p.z;
      const dist = Math.hypot(dx, dz);
      // Count height too, or a friend one flight down thinks they've arrived.
      const gap = p.distanceTo(pos);
      const pace = MathUtils.clamp((gap - 1.05 - index * 0.78) * 5, 0, 5.6);
      const step = Math.min(dist, pace * dt);
      let speed = 0;
      if (step && !friend.countering) {
        const x = p.x + (dx * step) / dist,
          z = p.z + (dz * step) / dist;
        const y = terrain(x, z, p.y);
        if (free(friend, x, y, z, pos)) {
          p.set(x, y, z);
          speed = step / dt;
        }
      }
      if (!friend.countering) {
        const heading =
          speed > 0
            ? Math.atan2(-dx, -dz)
            : Math.atan2(p.x - pos.x, p.z - pos.z);
        const turn = heading - root.rotation.y;
        root.rotation.y += MathUtils.clamp(
          Math.atan2(Math.sin(turn), Math.cos(turn)),
          -dt * 8,
          dt * 8,
        );
      }
      friend.animate(dt, speed, false);
    }
  }
  return {
    members,
    invite,
    dismiss,
    sit,
    setTable,
    travel,
    follow,
    seated,
    conversation,
    get place() {
      return place;
    },
    get speaker() {
      return speaker;
    },
  };
}
