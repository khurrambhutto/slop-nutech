import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { damp, lerp, smoothstep, clamp } = T.MathUtils;
const tau = 2 * Math.PI;

// The bag follows the upper spine. Its attachments share one draw call.
function backpack(chest) {
  const parts = [];
  function add(geo, color, x = 0, y = 0, z = 0) {
    if (geo.index) geo = geo.toNonIndexed();
    const count = geo.attributes.position.count;
    const array = new Float32Array(count * 3),
      tint = new T.Color(color);
    for (let i = 0; i < count; i++) tint.toArray(array, 3 * i);
    geo.setAttribute("color", new T.BufferAttribute(array, 3));
    geo.translate(x, y, z);
    parts.push(geo);
  }
  function pad(x, y, z, w, h, d, r, col) {
    add(new RoundedBoxGeometry(w, h, d, 2, r), col, x, y, z);
  }
  function trim(path, r, c) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    add(new T.TubeGeometry(curve, 22, r, 6), c);
  }
  const dark = "#151a22",
    canvas = "#323c42",
    tape = "#222729",
    zip = "#889097";
  pad(0, 0, 0, 0.356, 0.49, 0.18, 0.069, canvas);
  pad(0, 0, -0.04, 0.347, 0.485, 0.138, 0.058, dark);
  pad(0, -0.012, -0.074, 0.325, 0.445, 0.12, 0.048, canvas);
  pad(0, -0.107, -0.124, 0.308, 0.205, 0.082, 0.036, tape);
  pad(0, -0.125, -0.145, 0.302, 0.155, 0.051, 0.024, canvas);
  pad(0, -0.065, -0.174, 0.274, 0.008, 0.008, 0.003, zip);
  pad(0.116, -0.084, -0.18, 0.014, 0.043, 0.008, 0.003, "#b7814c");
  pad(0, 0.118, -0.139, 0.087, 0.049, 0.008, 0.004, "#b78753");
  for (let i = 0; i < 4; i++)
    pad(0, 0.109 + i * 0.006, -0.145, 0.051, 0.002, 0.003, 0.001, dark);
  trim(
    [
      [-0.06, 0.219, 0.037],
      [-0.05, 0.267, 0.037],
      [0.05, 0.267, 0.037],
      [0.06, 0.219, 0.037],
    ],
    0.011,
    dark,
  );
  for (const s of [-1, 1]) {
    trim(
      [
        [s * 0.134, -0.15, 0.005],
        [s * 0.165, 0.125, 0.023],
        [s * 0.133, 0.255, 0.153],
        [s * 0.138, 0.244, 0.255],
        [s * 0.155, 0.08, 0.36],
        [s * 0.184, -0.065, 0.297],
        [s * 0.154, -0.15, 0.07],
      ],
      0.022,
      tape,
    );
    trim(
      [
        [s * 0.162, -0.015, -0.068],
        [s * 0.159, 0.14, -0.064],
        [s * 0.125, 0.209, -0.063],
        [0, 0.223, -0.063],
      ],
      0.005,
      zip,
    );
    pad(s * 0.166, -0.112, -0.01, 0.07, 0.166, 0.14, 0.027, tape);
    pad(s * 0.172, -0.044, -0.01, 0.066, 0.015, 0.145, 0.005, "#566064");
    pad(s * 0.133, -0.204, -0.124, 0.032, 0.068, 0.022, 0.008, dark);
  }
  const pack = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
  );
  // The rig uses +X up and +Y forward.
  pack.quaternion.set(-0.5, -0.5, -0.5, 0.5);
  pack.position.set(-0.064, -0.206, 0);
  pack.receiveShadow = true;
  chest.add(pack);
  return pack;
}

// Periodic cubic interpolation of ankle paths in metres relative to the hip.
// The support phase travels backwards at ground speed to avoid sliding.
const sprint = [
  [0.345, 0.142, 69],
  [0.09, 0.103, 57],
  [-0.17, 0.11, 48],
  [-0.417, 0.177, 23],
  [-0.552, 0.324, -6],
  [-0.522, 0.483, -21],
  [-0.348, 0.583, -20],
  [-0.095, 0.518, -4],
  [0.154, 0.391, 21],
  [0.362, 0.275, 50],
  [0.491, 0.224, 68],
  [0.483, 0.178, 75],
];
const stride = [
  [0.324, 0.131, 72],
  [0.199, 0.1, 57],
  [0.07, 0.1, 57],
  [-0.061, 0.102, 57],
  [-0.19, 0.104, 55],
  [-0.31, 0.134, 41],
  [-0.375, 0.192, 18],
  [-0.31, 0.24, 13],
  [-0.114, 0.213, 26],
  [0.121, 0.169, 46],
  [0.299, 0.155, 64],
  [0.4, 0.15, 74],
];
function sample(path, t, k) {
  const f = t * 12,
    i = Math.floor(f),
    u = f - i;
  const a = path[(i + 11) % 12][k],
    b = path[i % 12][k],
    c = path[(i + 1) % 12][k],
    d = path[(i + 2) % 12][k];
  return (
    b +
    0.5 *
      u *
      (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * b - 3 * c + d - a)))
  );
}
export function locomotion(actor, mixer, idle, walk) {
  const rig = {};
  actor.traverse((o) => {
    if (o.isBone) rig[o.name.replace("mixamorig", "")] = o;
  });
  const hip = rig.Hips,
    pack = backpack(rig.Spine2);
  const legs = ["Left", "Right"].map((side, i) => ({
    s: i ? -1 : 1,
    thigh: rig[side + "UpLeg"],
    shin: rig[side + "Leg"],
    foot: rig[side + "Foot"],
    toe: rig[side + "ToeBase"],
    arm: rig[side + "Arm"],
    elbow: rig[side + "ForeArm"],
    hand: rig[side + "Hand"],
  }));
  let phase = 0,
    move = 0,
    run = 0,
    air = 0,
    impact = 0,
    bank = 0,
    wasAir = false,
    lead = 1;
  const q = new T.Quaternion(),
    delta = new T.Quaternion(),
    v = new T.Vector3(),
    axis = new T.Vector3(),
    parent = new T.Quaternion();
  // Apply pitch in actor space, keeping the capture's twist and lateral articulation.
  function rotate(joint, radians, x = 1, y = 0, z = 0) {
    joint.parent.getWorldQuaternion(parent);
    axis
      .set(x, y, z)
      .applyQuaternion(actor.getWorldQuaternion(q))
      .applyQuaternion(parent.invert());
    joint.quaternion.premultiply(delta.setFromAxisAngle(axis, radians));
  }
  function aim(joint, child, degrees, weight) {
    joint.getWorldQuaternion(q);
    v.copy(child.position)
      .applyQuaternion(q)
      .applyQuaternion(actor.getWorldQuaternion(q).invert());
    const angle = Math.atan2(v.z, -v.y) - (degrees * Math.PI) / 180;
    rotate(joint, Math.atan2(Math.sin(angle), Math.cos(angle)) * weight);
  }
  walk.play();
  walk.paused = true;
  return (dt, speed, jumping, vy = 0, steering = 0, grade = 0) => {
    if (jumping && !wasAir) lead = phase < 0.5 ? -1 : 1;
    if (!jumping && wasAir) impact = 1;
    wasAir = jumping;
    move = damp(move, speed > 0.08 ? 1 : 0, 16, dt);
    run = damp(run, smoothstep(speed, 2.35, 4.9), 13, dt);
    bank = damp(bank, clamp(steering, -1, 1) * run, 9, dt);
    air = damp(air, jumping ? 1 : 0, jumping ? 18 : 17, dt);
    impact = damp(impact, 0, 8, dt);
    const old = phase;
    phase =
      (phase + ((dt * speed) / lerp(1.55, 3.14, run)) * (1 - air * 0.9)) % 1;
    walk.time = ((phase + 0.72) % 1) * walk.getClip().duration;
    walk.setEffectiveWeight(move);
    idle.setEffectiveWeight(1 - move);
    mixer.update(dt);
    const cycle = Math.sin(tau * (phase + 0.1)),
      vertical = Math.cos(2 * tau * (phase - 0.121));
    const press = impact * 0.129;
    const up = smoothstep(vy, -5.4, 2.8);
    hip.position.y =
      lerp(
        hip.position.y,
        lerp(0.865 + 0.023 * vertical, 0.856 - 0.055 * vertical, run),
        move,
      ) - press;
    hip.position.x += move * (1 - run) * Math.sin(phase * tau) * 0.021;
    rotate(
      rig.Spine,
      0.058 * move +
        0.2 * run +
        0.2 * air +
        0.36 * impact +
        Math.max(0, grade) * 0.18,
    );
    rotate(rig.Neck, -0.12 * run - 0.11 * air);
    rotate(rig.Spine1, -0.154 * bank, 0, 0, 1);
    rotate(rig.Spine2, 0.134 * run * cycle + 0.09 * bank, 0, 1, 0);
    pack.position.y = -0.203 - 0.012 * run * (1 - vertical) - air * 0.012;
    pack.position.x = -0.064 + 0.015 * run * vertical + air * 0.018;
    for (const { s, thigh, shin, foot, toe, arm, elbow, hand } of legs) {
      const t = (phase + (s === 1 ? 0 : 0.5)) % 1;
      const at = (k) => lerp(sample(stride, t, k), sample(sprint, t, k), run);
      const reach = at(0),
        step = grade * reach;
      const drop =
        hip.position.y -
        at(1) -
        step -
        0.065 * Math.abs(grade) * Math.max(0, -Math.sin(t * tau));
      const bend =
        (Math.acos(clamp(Math.hypot(reach, drop) / 0.796, 0, 0.999)) * 180) /
        Math.PI;
      const rotation = (Math.atan2(reach, drop) * 180) / Math.PI;
      const leadLeg = s === lead;
      const w = Math.max(move, air, impact);
      const angle = (normal, pose) => lerp(normal, pose, air);
      aim(
        thigh,
        shin,
        angle(rotation + bend, leadLeg ? 29 + 44 * up : 4 - 17 * up),
        w,
      );
      aim(
        shin,
        foot,
        angle(rotation - bend, leadLeg ? -19 + 20 * up : -38 - 31 * up),
        w,
      );
      aim(foot, toe, angle(at(2), leadLeg ? 48 : 16), w);
      const swing = -s * Math.cos(tau * (phase + 0.06));
      const weight = Math.max(run, air, impact);
      if (weight > 0.001) {
        aim(
          arm,
          elbow,
          angle(-13 + 47 * swing, leadLeg ? -42 : 27 + 19 * up),
          weight,
        );
        aim(elbow, hand, angle(60 + 49 * swing, leadLeg ? 9 : 99), weight);
        rotate(arm, s * (air * 0.24 + impact * 0.22), 0, 0, 1);
      }
    }
    return (
      !jumping && speed > 0.5 && (phase < old || (old < 0.5 && phase >= 0.5))
    );
  };
}
