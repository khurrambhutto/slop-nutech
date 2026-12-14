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
  function restorePose() {
    for (const [j, q] of applied) j.quaternion.copy(q);
  }
  function seated(time, variant, pose = "exam") {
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
        aim(arm, elbow, 0.031 * sign, -0.29, 0.076 + 0.023 * shift);
        aim(elbow, hand, -0.119 * sign, -0.126, 0.239);
        if (fingers) aim(hand, fingers, -0.036 * sign, -0.041, 0.084);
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
  function fist(hand, sign, weight, extend) {
    hand.parent.getWorldQuaternion(parentQ);
    jointQ
      .copy(rootQ)
      .multiply(delta.setFromAxisAngle(axis.set(1, 0, 0), -0.45 * (1 - extend)))
      .multiply(
        delta.setFromAxisAngle(
          axis.set(0, 1, 0),
          -sign * (0.49 - 0.36 * extend),
        ),
      )
      .multiply(
        delta.setFromAxisAngle(axis.set(0, 0, 1), -sign * (1.24 - 1 * extend)),
      )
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
  function punch(t, which, first) {
    start();
    const ramp = T.MathUtils.smootherstep;
    const weight = ramp(t, 0, 0.113) * (1 - ramp(t, 0.352, 0.554));
    const reach = ramp(t, 0.082, 0.212) * (1 - ramp(t, 0.25, 0.423));
    const twist = which * (0.185 - 0.621 * reach) * weight;
    rotate(joints.Spine, 0.155 * reach * weight);
    rotate(joints.Spine1, twist * 0.64, 0, 1, 0);
    rotate(joints.Spine2, twist * 0.36, 0, 1, 0);
    rotate(joints.Neck, -twist * 0.71, 0, 1, 0);
    for (const { sign, arm, elbow, hand, fingers } of sides) {
      const extend = which === sign ? reach : 0;
      const lift = first ? 0.105 : 0.045;
      aim(
        arm,
        elbow,
        sign * (0.099 - 0.133 * extend),
        -0.218 + (0.185 + lift) * extend,
        0.084 + 0.234 * extend,
        weight,
      );
      aim(
        elbow,
        hand,
        -sign * (0.139 - 0.115 * extend),
        0.155 + lift - 0.194 * extend,
        0.159 + 0.146 * extend,
        weight,
      );
      if (fingers) fist(hand, sign, weight, extend);
    }
  }
  function flinch(t, angle, side, atDesk) {
    start();
    const amount =
      T.MathUtils.smoothstep(t, 0, 0.109) *
      (1 - T.MathUtils.smoothstep(t, 0.124, 0.662));
    const w = amount * (atDesk ? 0.71 : 1);
    rotate(joints.Spine, -0.31 * w * Math.cos(angle));
    rotate(joints.Spine1, 0.31 * w * Math.sin(angle), 0, 0, 1);
    rotate(joints.Spine2, side * 0.21 * w, 0, 1, 0);
    rotate(joints.Neck, -0.18 * w);
    rotate(joints.Head, side * 0.15 * w, 0, 0, 1);
    for (const { sign, arm, elbow, hand } of sides) {
      aim(arm, elbow, sign * 0.14, -0.21, 0.153, w);
      aim(elbow, hand, -sign * 0.14, 0.199, 0.121, w);
    }
  }
  return {
    seated,
    speak,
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
