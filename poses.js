import * as T from "three";
const { clamp, damp } = T.MathUtils;

// Rig-space targets work for each body size, without assuming a particular
// direction for the limb's local axes in the source character.
export function poseRig(actor) {
  const joints = {},
    rest = new Map();
  actor.traverse((o) => {
    if (o.isBone) {
      joints[o.name.replace("mixamorig", "")] = o;
      rest.set(o, o.quaternion.clone());
    }
  });
  const v = new T.Vector3(),
    target = new T.Vector3();
  const delta = new T.Quaternion(),
    jointQ = new T.Quaternion(),
    rootQ = new T.Quaternion(),
    parentQ = new T.Quaternion(),
    inverse = new T.Quaternion();
  function start() {
    actor.getWorldQuaternion(rootQ);
    inverse.copy(rootQ).invert();
  }
  function aim(joint, child, x, y, z, strength = 1) {
    joint.getWorldQuaternion(jointQ);
    v.copy(child.position)
      .normalize()
      .applyQuaternion(jointQ)
      .applyQuaternion(inverse);
    target.set(x, y, z).normalize();
    delta.setFromUnitVectors(v, target);
    joint.parent.getWorldQuaternion(parentQ);
    jointQ
      .premultiply(inverse)
      .premultiply(delta)
      .premultiply(rootQ)
      .premultiply(parentQ.invert());
    joint.quaternion.slerp(jointQ, strength);
  }
  function rotate(joint, angle, x = 1, y = 0, z = 0) {
    joint.parent.getWorldQuaternion(parentQ);
    v.set(x, y, z).applyQuaternion(rootQ).applyQuaternion(parentQ.invert());
    joint.quaternion.premultiply(delta.setFromAxisAngle(v, angle));
  }
  const sides = ["Right", "Left"].map((prefix, i) => ({
    sign: i ? 1 : -1,
    thigh: joints[prefix + "UpLeg"],
    knee: joints[prefix + "Leg"],
    ankle: joints[prefix + "Foot"],
    toe: joints[prefix + "ToeBase"],
    arm: joints[prefix + "Arm"],
    elbow: joints[prefix + "ForeArm"],
    hand: joints[prefix + "Hand"],
    fingers: joints[prefix + "HandMiddle1"],
  }));
  const sitting = [
    joints.Spine,
    joints.Spine1,
    joints.Spine2,
    joints.Neck,
    joints.Head,
    ...sides.flatMap((s) => [s.thigh, s.knee, s.ankle, s.arm, s.elbow, s.hand]),
  ];
  // Three skips unchanged tracks when a clip is paused. Restore its pose before
  // overlaying another procedural gesture so rotations cannot accumulate.
  const applied = new Map();
  const overlay = sitting.concat(
    Object.values(joints).filter((j) => /Hand.*[123]$/.test(j.name)),
  );
  function savePose() {
    for (const joint of overlay) {
      if (!applied.has(joint)) applied.set(joint, new T.Quaternion());
      applied.get(joint).copy(joint.quaternion);
    }
  }
  const hipPosition = new T.Vector3();
  let shifted = false;
  function restorePose() {
    if (shifted) {
      joints.Hips.position.copy(hipPosition);
      shifted = false;
    }
    for (const [j, q] of applied) j.quaternion.copy(q);
  }
  // The shoulder leads the wrist. Let one hand settle before the other rises.
  function gesture(limb, t, weight, seated) {
    const { sign, arm, elbow, hand, fingers } = limb;
    const phase = 1.65 * t + sign * Math.PI / 2;
    const pulse = (0.5 + 0.5 * Math.sin(phase)) ** 2;
    const lift = weight * pulse * (0.82 + 0.18 * Math.sin(t * 5));
    const sweep = weight * Math.cos(phase) * pulse;
    aim(arm, elbow, sign * (0.033 + 0.058 * lift), -0.29, (seated ? 0.09 : 0.015) + 0.105 * lift);
    aim(elbow, hand, sign * (-0.102 + 0.13 * sweep),
      (seated ? -0.12 : -0.23) + (seated ? 0.32 : 0.43) * lift,
      (seated ? 0.24 : 0.105) + (seated ? 0 : 0.115) * lift);
    if (fingers) aim(hand, fingers, sign * (-0.036 + 0.06 * sweep),
      (seated ? -0.044 : -0.088) + (seated ? 0.093 : 0.14) * lift, seated ? 0.084 : 0.05 + 0.045 * lift);
  }
  function interact(time) {
    start();
    rotate(joints.Head, 0.043 * Math.sin(time * 4.2));
    rotate(joints.Spine, 0.048 * Math.sin(time * 1.65), 0, 1, 0);
    for (const limb of sides) gesture(limb, time, 1, false);
  }
  function seated(time, variant, pose = "exam", talking = 0, gaze = 0) {
    const relaxed = pose === "lecture" || pose === "lounge";
    const reading = pose === "reading";
    const dining = pose === "dining";
    start();
    for (const j of sitting) j.quaternion.copy(rest.get(j));
    const t = time + variant * 4.152;
    const shift = 0.5 + 0.5 * Math.sin(t * 0.78);
    const thinking = clamp(Math.sin(0.55 * t) * 2 - 0.82, 0, 1);
    joints.Hips.position.set(
      0,
      relaxed ? 0.568 : dining ? 0.57 : 0.587,
      relaxed ? 0.046 : -0.053,
    );
    rotate(joints.Spine, relaxed ? 0.025 * shift - 0.05 : 0.07 + 0.105 * shift);
    rotate(joints.Spine1, 0.038 * thinking, 0, 0, 1);
    if (pose === "lounge") {
      rotate(joints.Head, gaze, 0, 1, 0);
      rotate(joints.Head, talking * 0.065 * Math.sin(t * 4.6));
      rotate(joints.Spine, talking * (0.095 + 0.025 * Math.cos(t * 3)));
    }
    rotate(
      joints.Neck,
      relaxed
        ? -0.081
        : reading
          ? 0.32 + 0.08 * shift
          : 0.057 + 0.11 * thinking,
    );
    rotate(
      joints.Head,
      dining ? 0.19 * Math.sin(t * 0.73) : 0.052 * shift + 0.12 * thinking,
      0,
      1,
      0,
    );
    for (const {
      sign,
      thigh,
      knee,
      ankle,
      toe,
      arm,
      elbow,
      hand,
      fingers,
    } of sides) {
      aim(thigh, knee, 0.042 * sign, -0.047, 0.4);
      aim(
        knee,
        ankle,
        -0.025 * sign,
        -0.4,
        0.044 + 0.072 * Math.sin(sign + variant * 3),
      );
      aim(ankle, toe, 0.023 * sign, -0.098, 0.167);
      if (relaxed) {
        gesture(sign < 0 ? sides[0] : sides[1], t, talking, true);
        continue;
      }
      const key =
        pose === "exam" ? Math.sin(t * 14 + sign * 3.9) * (1 - thinking) : 0;
      aim(arm, elbow, sign * 0.048, -0.277, 0.128 - 0.031 * shift);
      aim(
        elbow,
        hand,
        sign * (-0.092 + 0.03 * shift),
        0.014 + 0.013 * key,
        0.261,
      );
      if (fingers)
        aim(hand, fingers, -sign * 0.024, -0.029 + 0.019 * key, 0.091);
    }
  }
  function wave(t) {
    start();
    const { arm, elbow, hand, fingers } = sides[0];
    const weight = T.MathUtils.smoothstep(t, 0, 0.28) *
      (1 - T.MathUtils.smoothstep(t, 1.04, 1.38));
    const sway = Math.sin(12 * t);
    aim(arm, elbow, -0.26, -0.058 + 0.02 * sway, 0.155, weight);
    aim(elbow, hand, -0.05 + 0.09 * sway, 0.32, 0.06, weight);
    if (fingers) aim(hand, fingers, 0.074 * Math.sin(12 * t - 0.52), 0.14, 0.01, weight);
    rotate(joints.Head, -0.09 * weight, 0, 0, 1);
  }
  function speak(time) {
    start();
    rotate(joints.Head, 0.29 * Math.sin(0.63 * time), 0, 1, 0);
    rotate(joints.Neck, 0.12 * Math.sin(0.81 * time) + 0.042);
    rotate(joints.Spine, 0.045);
    const emphasis = Math.max(0, Math.sin(time * 1.43)) ** 2;
    for (const { sign, arm, elbow, hand, fingers } of sides) {
      const gesture = sign < 0 ? emphasis : 0;
      aim(arm, elbow, 0.054 * sign, -0.184, 0.25);
      aim(
        elbow,
        hand,
        -0.059 * sign,
        0.123 + gesture * 0.227,
        0.239 - 0.138 * gesture,
      );
      if (fingers)
        aim(hand, fingers, -0.026 * sign, -0.009 + 0.052 * gesture, 0.089);
    }
  }
  let look = 0;
  function inspect(dt, height, phase) {
    start();
    look = damp(look, height, 4, dt);
    rotate(joints.Neck, look * 0.093 + 0.005);
    rotate(joints.Head, 0.14 * Math.sin(phase * 0.91), 0, 1, 0);
    rotate(joints.Spine, look * 0.035);
    for (const { sign, arm, elbow, hand } of sides) {
      aim(arm, elbow, sign * 0.07, -0.279, 0.022, 0.57 + 0.42 * look);
      aim(elbow, hand, -sign * 0.168, -0.055, 0.181, 0.14 + 0.86 * look);
    }
  }
  // Both Rocketbox hands use local X along the fingers and +Y into the palm.
  // Align the wrist independently of the arm swing in the current walk cycle.
  const wrist = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(
      new T.Vector3(0, 0, 1),
      new T.Vector3(0, -1, 0),
      new T.Vector3(1, 0, 0),
    ),
  );
  const axis = new T.Vector3();
  function fist(hand, sign, weight, direction, roll) {
    hand.parent.getWorldQuaternion(parentQ);
    jointQ
      .copy(rootQ)
      .multiply(delta.setFromUnitVectors(axis.set(0, 0, 1), direction))
      .multiply(delta.setFromAxisAngle(axis.set(0, 0, 1), -sign * roll))
      .multiply(wrist)
      .premultiply(parentQ.invert());
    hand.quaternion.slerp(jointQ, weight);
    const prefix = sign === 1 ? "LeftHand" : "RightHand";
    for (const digit of ["Index", "Middle", "Ring", "Pinky", "Thumb"]) {
      for (let k = 1; k <= 3; k++) {
        const finger = joints[prefix + digit + k];
        if (!finger) continue;
        const amount =
          digit === "Thumb"
            ? [0, 0.44, 0.53, 0.32][k]
            : [0, 1.07, 1.41, 0.86][k];
        jointQ
          .copy(rest.get(finger))
          .multiply(delta.setFromAxisAngle(axis.set(0, 0, 1), amount));
        finger.quaternion.slerp(jointQ, weight);
      }
    }
  }
  // Intersect the two limb lengths in the plane set by the bend direction.
  const origin = new T.Vector3(),
    line = new T.Vector3(),
    pole = new T.Vector3(),
    upper = new T.Vector3(),
    lower = new T.Vector3();
  function solveLimb(root, hinge, end, weight, extraLength = 0) {
    actor.worldToLocal(root.getWorldPosition(origin));
    line.sub(origin);
    const a = hinge.position.length(),
      b = end.position.length() + extraLength,
      d = clamp(line.length(), Math.abs(a - b) + 0.02, a + b - 0.004),
      along = (d * d + a * a - b * b) / (2 * d);
    line.normalize();
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    upper
      .copy(line)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    lower.copy(line).multiplyScalar(d).sub(upper).normalize();
    aim(root, hinge, upper.x, upper.y, upper.z, weight);
    aim(hinge, end, lower.x, lower.y, lower.z, weight);
  }
  // Solve to the knuckles so the wrist follows the forearm through the arc.
  function reachFist(limb, x, y, z, flare, roll, weight) {
    const { sign, arm, elbow, hand, fingers } = limb;
    line.set(x, y, z);
    pole.set(sign * flare, flare - 1, -0.24);
    solveLimb(arm, elbow, hand, weight, fingers.position.length());
    fist(hand, sign, weight, lower, roll);
  }
  const shift = new T.Vector3(),
    footQ = new T.Quaternion();
  function plantFeet(weight, forward, drop, lateral) {
    if (weight < 0.001) return;
    hipPosition.copy(joints.Hips.position);
    shifted = true;
    shift.set(lateral, -drop, forward).multiplyScalar(weight);
    joints.Hips.position.add(shift);
    for (const { sign, thigh, knee, ankle } of sides) {
      actor.worldToLocal(ankle.getWorldPosition(line)).sub(shift);
      ankle.getWorldQuaternion(footQ);
      pole.set(sign * 0.33, 0, 1);
      solveLimb(thigh, knee, ankle, T.MathUtils.smoothstep(weight, 0, 0.3));
      knee.getWorldQuaternion(parentQ);
      ankle.quaternion.copy(parentQ.invert()).multiply(footQ);
    }
  }
  function punch(t, which, first, swing, stance) {
    start();
    const { hit, duration, kind, pitch, chained, queued } = swing;
    const hook = kind === "hook",
      rising = kind === "uppercut";
    const ramp = T.MathUtils.smoothstep;
    const u = t / hit,
      r = (t - hit) / (duration - hit);
    const weight =
      (chained ? 1 : ramp(u, 0, 0.59)) * (queued ? 1 : 1 - ramp(r, 0.58, 1));
    // The trunk leads the hand. Recover to the same guard on both sides
    // before chaining, so switching hands doesn't snap the shoulders.
    const load = ramp(u, 0, 0.38) * (1 - ramp(u, 0.38, 0.84));
    const drive = ramp(u, 0.34, 1.02) * (1 - ramp(r, 0.09, 0.77));
    const reach = ramp(u, 0.39, 1.05) * (1 - ramp(r, 0.05, 0.63));
    const arc = Math.sin(Math.PI * ramp(u, 0.31, 1.07));
    const across = hook ? ramp(u, 0.83, 1.24) * (1 - ramp(r, 0.19, 0.52)) : 0;
    const power = hook ? 0.84 : kind === "jab" ? 0.44 : 0.64;
    const twist =
      which * ((hook ? 0.36 : 0.18) * load - power * drive) * weight;
    const lean =
      weight *
      (0.08 + (rising ? 0.19 * load : 0.14 * drive) - pitch * drive * 0.39);
    plantFeet(
      weight * stance,
      0.13 * drive - 0.034 * load,
      0.024 + (rising ? 0.08 : 0.029) * load,
      which * (0.043 * load - 0.035 * drive),
    );
    rotate(joints.Spine, lean);
    rotate(joints.Spine, twist * 0.28, 0, 1, 0);
    rotate(joints.Spine1, twist * 0.42, 0, 1, 0);
    rotate(joints.Spine2, twist * 0.3, 0, 1, 0);
    rotate(
      joints.Spine1,
      which * weight * (0.08 * drive - (rising ? 0.21 : 0.07) * load),
      0,
      0,
      1,
    );
    rotate(joints.Neck, -twist * 0.79, 0, 1, 0);
    rotate(joints.Neck, 0.11 * weight - lean * 0.77);
    const guardY = first ? 1.575 : 1.56;
    for (const limb of sides) {
      const { sign } = limb;
      if (sign !== which) {
        reachFist(
          limb,
          sign * (0.17 - 0.04 * drive),
          guardY + (first ? 0.079 : 0.046) * drive,
          0.32 - 0.095 * drive,
          0.25,
          1.2,
          weight,
        );
        continue;
      }
      const travel = (hook ? 0.385 : rising ? 0.35 : 0.63) * reach;
      const lateral =
        0.17 -
        0.14 * reach +
        (hook ? 0.32 * arc - 0.21 * across : 0.056 * load);
      const height =
        guardY +
        (rising ? -0.33 * arc + 0.095 * reach : -0.057 * reach - 0.036 * load);
      reachFist(
        limb,
        sign * lateral,
        height + Math.sin(pitch) * 0.75 * reach,
        0.32 + Math.cos(pitch) * travel - 0.073 * load,
        0.25 + (hook ? 0.72 * drive : rising ? -0.17 * drive : 0.19 * drive),
        1.2 + (rising ? 1.23 : hook ? -0.51 : -1.08) * reach,
        weight,
      );
    }
  }
  function flinch(t, angle, side, atDesk, kind) {
    start();
    const ramp = T.MathUtils.smoothstep;
    const recoil = ramp(t, 0, 0.105) * (1 - ramp(t, 0.105, 0.49));
    const settle = ramp(t, 0.19, 0.46) * (1 - ramp(t, 0.46, 0.66));
    const w = (recoil - 0.15 * settle) * (atDesk ? 0.71 : 1);
    const snap = ramp(t, 0.028, 0.147) * (1 - ramp(t, 0.147, 0.53));
    const guard = ramp(t, 0.05, 0.24) * (1 - ramp(t, 0.28, 0.66));
    rotate(joints.Spine, 0.29 * w * Math.cos(angle));
    rotate(joints.Spine1, -0.32 * w * Math.sin(angle), 0, 0, 1);
    rotate(joints.Spine2, side * (kind === "hook" ? 0.39 : 0.18) * w, 0, 1, 0);
    rotate(
      joints.Neck,
      snap * (kind === "uppercut" ? -0.31 : 0.14 * Math.cos(angle)),
    );
    rotate(joints.Head, side * 0.16 * snap, 0, 0, 1);
    for (const { sign, arm, elbow, hand } of sides) {
      aim(arm, elbow, sign * 0.14, -0.21, 0.153, guard);
      aim(elbow, hand, -sign * 0.14, 0.199, 0.121, guard);
    }
  }
  return {
    seated,
    wave,
    speak,
    interact,
    inspect,
    savePose,
    restorePose,
    punch,
    flinch,
    forgetPose() {
      applied.clear();
    },
  };
}

// A pair of small index buffers reuses the player's animated arms. A first-
// person camera can then see the sleeves without seeing inside the head.
export function firstPersonArms(actor) {
  const full = [],
    arms = [];
  actor.traverse((obj) => {
    if (obj.isMesh) full.push(obj);
  });
  for (const mesh of full) {
    if (!mesh.isSkinnedMesh || mesh.name === "Body") continue;
    const g = mesh.geometry;
    const weights = g.attributes.skinWeight,
      bones = g.attributes.skinIndex;
    const onArm = mesh.skeleton.bones.map((b) =>
      /(?:ForeArm|Hand)/.test(b.name),
    );
    const selected = new Uint8Array(weights.count);
    for (let i = 0; i < weights.count; i++) {
      let sum = 0;
      for (let j = 0; j < 4; j++)
        if (onArm[bones.getComponent(i, j)]) sum += weights.getComponent(i, j);
      selected[i] = sum > 0.06;
    }
    const indices = [];
    for (let i = 0; i < g.index.count; i += 3) {
      const a = g.index.getX(i),
        b = g.index.getX(i + 1),
        c = g.index.getX(i + 2);
      if (selected[a] || selected[b] || selected[c]) indices.push(a, b, c);
    }
    if (!indices.length) continue;
    const geo = new T.BufferGeometry();
    for (const [key, value] of Object.entries(g.attributes))
      geo.setAttribute(key, value);
    geo.setIndex(indices);
    const arm = new T.SkinnedMesh(geo, mesh.material);
    arm.bind(mesh.skeleton, mesh.bindMatrix);
    arm.frustumCulled = false;
    arm.visible = false;
    mesh.parent.add(arm);
    arms.push(arm);
  }
  return function showArms(enabled) {
    for (const mesh of full) mesh.visible = !enabled;
    for (const mesh of arms) mesh.visible = enabled;
  };
}
