import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const { damp, lerp, smoothstep, smootherstep, clamp } = T.MathUtils;
const tau = 2 * Math.PI;
const deg = Math.PI / 180;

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

// Shoe sole offsets in actor-local rest space (flat sole sits at y = 0).
const FOOT_H = 0.1016;
const HEEL_BACK = 0.08;
const BALL_FWD = 0.134;
const TIP_FWD = 0.198;
const FLAT_FOOT_PITCH = Math.atan2(-0.0992, 0.1338);
const WALK_PHASE_OFFSET = 0.675; // Aligns Walk clip left heel strike with phase = 0.

const FINGER_CASCADE = [
  ["Index", 0.78, [0, 0.62, 0.78, 0.46]],
  ["Middle", 0.94, [0, 0.66, 0.84, 0.5]],
  ["Ring", 1.08, [0, 0.68, 0.88, 0.52]],
  ["Pinky", 1.22, [0, 0.7, 0.9, 0.54]],
  ["Thumb", 0.56, [0, 0.34, 0.4, 0.24]],
];

function hermite(p0, p1, m0, m1, u) {
  const u2 = u * u,
    u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * p0 +
    (u3 - 2 * u2 + u) * m0 +
    (-2 * u3 + 3 * u2) * p1 +
    (u3 - u2) * m1
  );
}

function softCap(x, soft, hard) {
  if (x <= soft) return x;
  const span = hard - soft;
  return soft + span * Math.tanh((x - soft) / span);
}

function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function seedFrom(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++)
    h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

// Subtle, biomechanically grounded movement signatures per friend.
// Every offset stays within natural human variation while preserving exact
// zero-slip ground contact and deterministic behavior.
const NEUTRAL_PROFILE = {
  strideBias: 1.0,
  postureLean: 0.0,
  headPitch: 0.0,
  armSwing: 1.0,
  elbowBias: 0.0,
  armWidth: 0.0,
  armCross: 1.0,
  twistGain: 1.0,
  swayGain: 1.0,
  bobGain: 1.0,
  stepWidth: 0.0,
  breathPace: 1.0,
  idleSway: 1.0,
  shoulderDrop: 0.0,
};

const FRIEND_PROFILES = {
  Anas: {
    strideBias: 0.965,
    postureLean: -0.01,
    headPitch: -0.018,
    armSwing: 1.05,
    elbowBias: 4.5,
    armWidth: 0.3,
    armCross: 1.08,
    twistGain: 1.11,
    swayGain: 0.98,
    bobGain: 1.07,
    stepWidth: -0.003,
    breathPace: 1.08,
    idleSway: 1.12,
    shoulderDrop: -0.01,
  },
  Saqlain: {
    strideBias: 1.02,
    postureLean: 0.012,
    headPitch: 0.006,
    armSwing: 1.07,
    elbowBias: -2.0,
    armWidth: 0.4,
    armCross: 0.95,
    twistGain: 1.04,
    swayGain: 1.09,
    bobGain: 1.01,
    stepWidth: 0.004,
    breathPace: 0.96,
    idleSway: 1.08,
    shoulderDrop: 0.012,
  },
  Saqib: {
    strideBias: 1.005,
    postureLean: -0.016,
    headPitch: -0.022,
    armSwing: 0.93,
    elbowBias: 1.0,
    armWidth: -0.3,
    armCross: 0.9,
    twistGain: 0.91,
    swayGain: 0.91,
    bobGain: 0.91,
    stepWidth: -0.005,
    breathPace: 0.92,
    idleSway: 0.84,
    shoulderDrop: -0.014,
  },
  Khurram: {
    strideBias: 0.985,
    postureLean: 0.024,
    headPitch: 0.016,
    armSwing: 0.91,
    elbowBias: 5.5,
    armWidth: -0.5,
    armCross: 1.06,
    twistGain: 0.89,
    swayGain: 0.96,
    bobGain: 0.94,
    stepWidth: 0.002,
    breathPace: 0.94,
    idleSway: 0.95,
    shoulderDrop: 0.018,
  },
  Ali: {
    strideBias: 1.045,
    postureLean: 0.004,
    headPitch: -0.006,
    armSwing: 1.02,
    elbowBias: -1.5,
    armWidth: 1.2,
    armCross: 0.92,
    twistGain: 1.06,
    swayGain: 1.11,
    bobGain: 0.96,
    stepWidth: 0.007,
    breathPace: 0.91,
    idleSway: 1.04,
    shoulderDrop: 0.006,
  },
  Sami: {
    strideBias: 1.03,
    postureLean: 0.016,
    headPitch: -0.01,
    armSwing: 1.09,
    elbowBias: 3.0,
    armWidth: -0.5,
    armCross: 1.05,
    twistGain: 1.12,
    swayGain: 0.93,
    bobGain: 1.06,
    stepWidth: -0.004,
    breathPace: 1.05,
    idleSway: 0.9,
    shoulderDrop: -0.008,
  },
};

function actorIdentity(actor) {
  const parentName = (actor.parent?.name || "").trim();
  if (parentName && parentName !== "Scene" && parentName !== "RootNode")
    return parentName;
  const userName = (actor.userData?.friendName || "").trim();
  if (userName) return userName;
  const selfName = (actor.name || "").trim();
  if (selfName && selfName !== "Scene" && selfName !== "RootNode")
    return selfName;
  if (actor.userData?.customOutfit) {
    let sig = 2166136261;
    actor.traverse((o) => {
      if (o.isMesh && o.geometry?.attributes?.position)
        sig = Math.imul(sig ^ o.geometry.attributes.position.count, 16777619);
    });
    return `mesh_${sig >>> 0}`;
  }
  return "";
}

function resolveProfile(id) {
  if (FRIEND_PROFILES[id]) return FRIEND_PROFILES[id];
  if (!id || !id.startsWith("mesh_")) return NEUTRAL_PROFILE;
  const u = (tag) => seedFrom(`${id}:${tag}`) * 2 - 1;
  return {
    strideBias: 1 + u("stride") * 0.035,
    postureLean: u("posture") * 0.018,
    headPitch: u("head") * 0.016,
    armSwing: 1 + u("arm") * 0.09,
    elbowBias: u("elbow") * 4.0,
    armWidth: u("width") * 1.4,
    armCross: 1 + u("cross") * 0.09,
    twistGain: 1 + u("twist") * 0.1,
    swayGain: 1 + u("sway") * 0.09,
    bobGain: 1 + u("bob") * 0.07,
    stepWidth: u("step") * 0.005,
    breathPace: 1 + u("breath") * 0.08,
    idleSway: 1 + u("idle") * 0.12,
    shoulderDrop: u("sh") * 0.014,
  };
}

// Speed-dependent stride length (actor-local m/cycle) and stance duty factor.
function gaitParams(localSpeed, strideBias = 1) {
  const v = Math.max(0, localSpeed);
  const runMix = smoothstep(v, 2.55, 4.55);
  const walkStride = lerp(0.58, 1.48, Math.pow(clamp(v / 2.3, 0, 1.22), 0.72));
  const runStride = lerp(1.92, 2.94, clamp((v - 2.75) / 3.05, 0, 1.1));
  const strideLen = lerp(walkStride, runStride, runMix) * strideBias;
  const walkDuty = lerp(0.66, 0.5, smoothstep(v, 0.25, 2.35));
  const runDuty = lerp(0.32, 0.225, smoothstep(v, 3.1, 6.2));
  const duty = lerp(walkDuty, runDuty, smoothstep(v, 2.35, 4.45));
  return { strideLen, duty };
}

// Lowest actor-local ankle height keeping heel, ball, and (optionally) toe tip
// above the local ground plane for sagittal foot pitch alpha (+ = toe up).
function minAnkleY(alpha, rigidShoe) {
  const c = Math.cos(alpha),
    s = Math.sin(alpha);
  const heel = FOOT_H * c + HEEL_BACK * s;
  const ball = FOOT_H * c - BALL_FWD * s;
  if (!rigidShoe) return Math.max(heel, ball);
  const tip = FOOT_H * c - TIP_FWD * s - 0.002;
  return Math.max(heel, ball, tip);
}

// Analytical heel-ball-toe rocker during stance with C1 Hermite swing arc.
// During stance [0, duty], the active contact point moves at exact -strideLen
// per unit phase so planted feet do not slip at any speed or bodyScale.
function evalFoot(out, t, strideLen, duty, run, walkAmp, grade, rigidShoe) {
  const uFlat = lerp(0.18, 0.09, run);
  const uLift = lerp(0.76, 0.56, run);
  const tFlat = duty * uFlat;
  const tLift = duty * uLift;
  const strikeAng = lerp(0.24 * lerp(0.55, 1, walkAmp), 0.08, run);
  const pushAng = lerp(rigidShoe ? 0.28 : 0.34, rigidShoe ? 0.38 : 0.44, run);
  const rPivot = lerp(-HEEL_BACK, 0.02, run);
  const rBall = rigidShoe ? BALL_FWD + 0.036 : BALL_FWD;
  const zLiftRel = -strideLen * (tLift - tFlat);

  // Ankle (z, y, alpha) at stance boundaries relative to zFlat = 0.
  const zAt0 =
    rPivot +
    strideLen * tFlat -
    rPivot * Math.cos(strikeAng) -
    FOOT_H * Math.sin(strikeAng);
  const yAt0 = FOOT_H * Math.cos(strikeAng) - rPivot * Math.sin(strikeAng);

  const zAt1 =
    zLiftRel +
    rBall -
    strideLen * (duty - tLift) -
    rBall * Math.cos(-pushAng) -
    FOOT_H * Math.sin(-pushAng);
  const yAt1 = FOOT_H * Math.cos(-pushAng) - rBall * Math.sin(-pushAng);

  // Center the ankle sweep slightly behind the hip for natural reach balance.
  const zCenter = lerp(-0.015, -0.045, run);
  const zShift = zCenter - 0.5 * (zAt0 + zAt1);

  const dAlpha0 = -strikeAng * (1.5 / Math.max(tFlat, 0.001));
  const dAlpha1 = -pushAng * (1.5 / Math.max(duty - tLift, 0.001));
  const vz0 =
    -strideLen +
    (rPivot * Math.sin(strikeAng) - FOOT_H * Math.cos(strikeAng)) * dAlpha0;
  const vz1 =
    -strideLen +
    (rBall * Math.sin(-pushAng) - FOOT_H * Math.cos(-pushAng)) * dAlpha1;

  let z, y, alpha, contact, toeBend;
  if (t <= duty) {
    contact = 1;
    if (t < tFlat) {
      const u = t / Math.max(tFlat, 1e-4);
      const ease = u * u * (3 - 2 * u);
      alpha = strikeAng * (1 - ease);
      const zPiv = zShift + rPivot - strideLen * (t - tFlat);
      z = zPiv - rPivot * Math.cos(alpha) - FOOT_H * Math.sin(alpha);
      y = FOOT_H * Math.cos(alpha) - rPivot * Math.sin(alpha);
      toeBend = 0;
    } else if (t <= tLift) {
      alpha = 0;
      z = zShift - strideLen * (t - tFlat);
      y = FOOT_H;
      toeBend = 0;
    } else {
      const w = (t - tLift) / Math.max(duty - tLift, 1e-4);
      const ease = w * w * (3 - 2 * w);
      alpha = -pushAng * ease;
      const zB = zShift + zLiftRel + rBall - strideLen * (t - tLift);
      z = zB - rBall * Math.cos(alpha) - FOOT_H * Math.sin(alpha);
      y = FOOT_H * Math.cos(alpha) - rBall * Math.sin(alpha);
      toeBend = -alpha;
    }
  } else {
    const ds = Math.max(1 - duty, 1e-4);
    const s = (t - duty) / ds;
    contact = 0;
    // Cubic Hermite gives smooth post-toe-off follow-through and late-swing pawback.
    const zStart = zAt1 + zShift;
    const zEnd = zAt0 + zShift;
    const m0 = clamp(vz1 * ds * 0.55, -0.55, 0);
    const m1 = clamp(vz0 * ds * 0.6, -0.65, 0);
    z = hermite(zStart, zEnd, m0, m1, s);

    // Two-segment swing height curve: low effortless walk arc (peaking early
    // under the hip, avoiding high-knee marching) and high run heel recovery.
    const sPeak = lerp(0.28, 0.34, run);
    const basePeak = lerp(lerp(0.148, 0.192, walkAmp), 0.49, run);
    const yPeak = basePeak + 0.065 * Math.abs(grade);
    const vy0 = lerp(0.24, 1.35, run);
    const vy1 = lerp(-0.14, -0.65, run);
    if (s <= sPeak) {
      const u = s / sPeak;
      y = hermite(yAt1, yPeak, vy0 * sPeak, 0, u);
    } else {
      const u = (s - sPeak) / (1 - sPeak);
      y = hermite(yPeak, yAt0, 0, vy1 * (1 - sPeak), u);
    }

    // Ankle plantarflexes slightly right after toe-off, dorsiflexes to clear ground.
    const dip = -pushAng - lerp(0.05, 0.14, run);
    const mid = lerp(0.14, 0.04, run);
    if (s < 0.18) {
      alpha = lerp(-pushAng, dip, smootherstep(s, 0, 0.18));
    } else if (s < 0.62) {
      alpha = lerp(dip, mid, smootherstep(s, 0.18, 0.62));
    } else {
      alpha = lerp(mid, strikeAng, smootherstep(s, 0.62, 1));
    }
    toeBend = pushAng * (1 - smootherstep(s, 0, 0.22));
    // Maintain safe ground clearance through mid-swing.
    const clear = lerp(0.014, 0.032, run) * Math.sin(Math.PI * s);
    y = Math.max(y, minAnkleY(alpha, rigidShoe) + clear);
  }

  // Conform foot pitch and elevation to local slope/stairs using the sloped plane y = grade * z.
  const slopeAng = Math.atan(grade);
  const cosSlope = Math.cos(slopeAng);
  const slopeBlend = contact
    ? 1
    : 0.45 + 0.55 * Math.abs(2 * ((t - duty) / Math.max(1 - duty, 1e-4)) - 1);
  alpha += slopeAng * slopeBlend;
  y = y / cosSlope + grade * z;

  out.z = z;
  out.y = Math.max(
    y,
    minAnkleY(alpha - slopeAng, rigidShoe) / cosSlope + grade * z,
  );
  out.alpha = alpha;
  out.contact = contact;
  out.toeBend = clamp(toeBend, 0, 0.45);
}

export function locomotion(actor, mixer, idle, walk) {
  const rig = {};
  actor.traverse((o) => {
    if (o.isBone) rig[o.name.replace("mixamorig", "")] = o;
  });
  const hip = rig.Hips;
  const rigidShoe = !!actor.userData.customOutfit;
  const pack = rigidShoe ? null : rig.Spine2 ? backpack(rig.Spine2) : null;

  const legs = ["Left", "Right"].map((side, i) => {
    const s = i ? -1 : 1;
    const thigh = rig[side + "UpLeg"];
    const shin = rig[side + "Leg"];
    const foot = rig[side + "Foot"];
    const toe = rig[side + "ToeBase"];
    const fingers = [];
    for (const [digit, mult, weights] of FINGER_CASCADE) {
      for (let k = 1; k <= 3; k++) {
        const bone = rig[side + "Hand" + digit + k];
        if (bone) fingers.push({ bone, gain: mult * weights[k] });
      }
    }
    return {
      s,
      thigh,
      shin,
      foot,
      toe,
      shoulder: rig[side + "Shoulder"],
      arm: rig[side + "Arm"],
      elbow: rig[side + "ForeArm"],
      hand: rig[side + "Hand"],
      fingers,
      l1: shin ? shin.position.length() : 0.399,
      l2: foot ? foot.position.length() : 0.3967,
      idleFoot: new T.Vector3(),
      target: new T.Vector3(),
      footEval: { z: 0, y: FOOT_H, alpha: 0, contact: 1, toeBend: 0 },
    };
  });

  // Track every bone we mutate so paused/dt=0 calls can never accumulate deltas,
  // even for joints (Hips, Shoulders, ToeBase) excluded from poses.js savePose.
  const tracked = [
    hip,
    rig.Spine,
    rig.Spine1,
    rig.Spine2,
    rig.Neck,
    rig.Head,
    ...legs.flatMap((l) => [
      l.thigh,
      l.shin,
      l.foot,
      l.toe,
      l.shoulder,
      l.arm,
      l.elbow,
      l.hand,
      ...l.fingers.map((f) => f.bone),
    ]),
  ].filter(Boolean);
  const baseQuats = tracked.map((b) => b.quaternion.clone());
  const baseHipPos = hip ? hip.position.clone() : new T.Vector3(0, 0.895, 0);

  // Measure the foot's horizontal lateral axis in actor space at rest for leveling.
  actor.updateMatrixWorld(true);
  const initInvQ = actor.getWorldQuaternion(new T.Quaternion()).invert();
  const footRightLocal = legs.map((l) => {
    if (!l.foot) return new T.Vector3(1, 0, 0);
    const fq = l.foot
      .getWorldQuaternion(new T.Quaternion())
      .premultiply(initInvQ);
    return new T.Vector3(-l.s, 0, 0).applyQuaternion(fq.invert()).normalize();
  });
  // Measure actual rig flat-foot sagittal pitch if toe bone exists.
  const flatPitch = legs.map((l) => {
    if (!l.foot || !l.toe) return FLAT_FOOT_PITCH;
    const fq = l.foot
      .getWorldQuaternion(new T.Quaternion())
      .premultiply(initInvQ);
    const dir = l.toe.position.clone().applyQuaternion(fq);
    return Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
  });

  // Deterministic subtle breathing/weight-shift offset and personal gait signature.
  const id = actorIdentity(actor);
  const profile = resolveProfile(id);
  const seed = seedFrom(id);
  let hasBase = false,
    prevWalkTime = -1;
  let phase = 0,
    move = 0,
    run = 0,
    vSmooth = 0,
    prevSpeed = 0,
    accel = 0,
    gradeSmooth = 0,
    turnLean = 0,
    turnLook = 0,
    air = 0,
    takeoff = 0,
    wasAir = false,
    lead = 1,
    jumpRun = 0,
    peakFall = 0,
    landComp = 0,
    landVel = 0,
    landPunch = 0,
    breathTime = seed * tau * 3,
    idleTime = seed * 19.3;

  // Scratch math objects (zero per-frame heap allocations).
  const actorQ = new T.Quaternion();
  const invActorQ = new T.Quaternion();
  const invActorM = new T.Matrix4();
  const parentQ = new T.Quaternion();
  const jointQ = new T.Quaternion();
  const deltaQ = new T.Quaternion();
  const idQ = new T.Quaternion();
  const axis = new T.Vector3();
  const vA = new T.Vector3();
  const vB = new T.Vector3();
  const vC = new T.Vector3();
  const vD = new T.Vector3();
  const vE = new T.Vector3();
  const hipJointPos = new T.Vector3();
  const kneePos = new T.Vector3();
  const poleVec = new T.Vector3();

  function refreshActorFrame() {
    actor.updateMatrixWorld(true);
    actor.getWorldQuaternion(actorQ);
    invActorQ.copy(actorQ).invert();
    invActorM.copy(actor.matrixWorld).invert();
  }

  function worldPosInActor(obj, out) {
    obj.getWorldPosition(out);
    return out.applyMatrix4(invActorM);
  }

  function rotate(joint, radians, x = 1, y = 0, z = 0) {
    if (!joint || Math.abs(radians) < 1e-6) return;
    joint.parent.getWorldQuaternion(parentQ);
    axis.set(x, y, z).applyQuaternion(actorQ).applyQuaternion(parentQ.invert());
    joint.quaternion.premultiply(deltaQ.setFromAxisAngle(axis, radians));
  }

  function aim3D(joint, child, targetDir, weight = 1) {
    if (!joint || !child || weight < 1e-4) return;
    joint.getWorldQuaternion(jointQ);
    vA.copy(child.position)
      .normalize()
      .applyQuaternion(jointQ)
      .applyQuaternion(invActorQ);
    vB.copy(targetDir).normalize();
    const dot = clamp(vA.dot(vB), -1, 1);
    if (dot > 0.999999) return;
    if (dot < -0.999999) {
      deltaQ.setFromAxisAngle(axis.set(1, 0, 0), Math.PI);
    } else {
      deltaQ.setFromUnitVectors(vA, vB);
    }
    if (weight < 0.999) deltaQ.slerp(idQ, 1 - weight);
    joint.parent.getWorldQuaternion(parentQ);
    jointQ
      .premultiply(invActorQ)
      .premultiply(deltaQ)
      .premultiply(actorQ)
      .premultiply(parentQ.invert());
    joint.quaternion.copy(jointQ);
  }

  // Exact 3D law-of-cosines two-bone IK with soft extension cap (no knee pop).
  function solveLegIK(
    leg,
    legIndex,
    targetPos,
    targetAlpha,
    levelWeight,
    toeBend,
  ) {
    const { thigh, shin, foot, toe, l1, l2, s } = leg;
    if (!thigh || !shin || !foot) return;

    worldPosInActor(thigh, hipJointPos);
    vC.copy(targetPos).sub(hipJointPos);
    const rawDist = vC.length();
    if (rawDist < 1e-4) return;
    vC.multiplyScalar(1 / rawDist); // Unit hip -> target.

    const maxLen = l1 + l2;
    const minLen = Math.abs(l1 - l2) + 0.06;
    const dist = clamp(
      softCap(rawDist, maxLen * 0.984, maxLen * 0.9975),
      minLen,
      maxLen * 0.998,
    );

    const cosHip = clamp(
      (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist),
      -1,
      1,
    );
    const sinHip = Math.sqrt(Math.max(0, 1 - cosHip * cosHip));

    // Forward pole with subtle natural outward turnout to avoid knock-knees.
    poleVec.set(s * 0.14, 0.04, 1);
    poleVec.addScaledVector(vC, -poleVec.dot(vC));
    if (poleVec.lengthSq() < 1e-6) poleVec.set(0, 0, 1);
    poleVec.normalize();

    kneePos
      .copy(hipJointPos)
      .addScaledVector(vC, cosHip * l1)
      .addScaledVector(poleVec, sinHip * l1);

    vD.copy(kneePos).sub(hipJointPos);
    aim3D(thigh, shin, vD, 1);

    // Update ankle world position target after soft-cap.
    vE.copy(hipJointPos).addScaledVector(vC, dist).sub(kneePos);
    aim3D(shin, foot, vE, 1);

    // Pitch foot relative to flat rest angle while preserving natural mocap yaw.
    if (toe) {
      foot.getWorldQuaternion(jointQ).premultiply(invActorQ);
      vA.copy(toe.position).applyQuaternion(jointQ);
      const curPitch = Math.atan2(
        vA.y,
        Math.max(0.01, Math.hypot(vA.x, vA.z) * Math.sign(vA.z || 1)),
      );
      const goalPitch = flatPitch[legIndex] + targetAlpha;
      const horizLen = Math.hypot(vA.x, vA.z);
      // Pitch around the foot's own horizontal lateral axis so yaw stays untouched.
      const fx = horizLen > 1e-4 ? vA.x / horizLen : 0;
      const fz = horizLen > 1e-4 ? vA.z / horizLen : 1;
      // Lateral left axis = up x forward = (fz, 0, -fx).
      rotate(foot, wrapAngle(curPitch - goalPitch), fz, 0, -fx);

      // Level sole laterally during ground contact so ankles don't roll into the floor.
      if (levelWeight > 0.01) {
        foot.getWorldQuaternion(jointQ).premultiply(invActorQ);
        vB.copy(footRightLocal[legIndex]).applyQuaternion(jointQ);
        // Rotating around forward axis (fx, 0, fz) tilts the lateral vector vertically.
        const rollErr = Math.asin(clamp(vB.y, -0.7, 0.7)) * s;
        rotate(foot, rollErr * levelWeight, fx, 0, fz);
      }

      if (toeBend > 1e-4) {
        rotate(toe, -toeBend, fz, 0, -fx);
      }
    }
  }

  walk.play();
  walk.paused = true;
  const walkClip = walk.getClip();
  const walkDuration = walkClip ? walkClip.duration || 1.2 : 1.2;

  return (dt, speed, jumping, vy = 0, steering = 0, grade = 0) => {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    const safeSpeed = Number.isFinite(speed) && speed > 0 ? speed : 0;
    const safeVy = Number.isFinite(vy) ? vy : 0;
    const safeSteer = Number.isFinite(steering) ? steering : 0;
    const safeGrade = Number.isFinite(grade) ? clamp(grade, -0.65, 0.65) : 0;
    const isAir = !!jumping;

    // Account for uniform actor scale set by parent (0.91-1.05) so world foot speed matches ground.
    const rawScale = actor.userData.bodyScale;
    const bodyScale =
      Number.isFinite(rawScale) && rawScale > 0.2
        ? rawScale
        : actor.scale.y > 0.2
          ? actor.scale.y
          : 1;
    const localSpeed = safeSpeed / bodyScale;

    // Takeoff and landing state transitions.
    if (isAir && !wasAir) {
      jumpRun = smoothstep(vSmooth, 0.45, 3.6);
      lead = phase < 0.5 ? -1 : 1;
      peakFall = 0;
      takeoff = 1;
    }
    if (!isAir && wasAir) {
      const fallStrength = clamp(peakFall / 6.1, 0.22, 1.35);
      landVel += fallStrength * 3.85;
      landPunch = Math.min(1.25, landPunch + fallStrength * 0.95);
      // On a running landing, align cycle to the descending lead leg.
      if (jumpRun > 0.35) phase = lead === 1 ? 0.02 : 0.52;
      peakFall = 0;
    }
    wasAir = isAir;
    if (isAir) peakFall = Math.max(peakFall, -safeVy);

    // Damped continuous locomotion states.
    const moveTarget = smoothstep(localSpeed, 0.04, 0.28);
    if (safeDt > 0) {
      move = damp(move, moveTarget, moveTarget > move ? 11.5 : 8.5, safeDt);
      vSmooth = damp(
        vSmooth,
        localSpeed,
        localSpeed > vSmooth ? 10 : 8,
        safeDt,
      );
      const rawAccel = (localSpeed - prevSpeed) / safeDt;
      accel = damp(accel, clamp(rawAccel, -6, 6), 8, safeDt);
      prevSpeed = localSpeed;
      const runTarget = smoothstep(vSmooth, 2.45, 4.55);
      run = damp(run, runTarget, 8.5, safeDt);
      gradeSmooth = damp(gradeSmooth, safeGrade, 13, safeDt);

      const steerClamped = clamp(safeSteer, -2.5, 2.5);
      const steerNorm = clamp(safeSteer, -1, 1);
      turnLean = damp(
        turnLean,
        steerNorm * smoothstep(vSmooth, 0.2, 4.4),
        8.5,
        safeDt,
      );
      turnLook = damp(
        turnLook,
        clamp(steerClamped * 0.55, -1, 1) * smoothstep(vSmooth, 0.06, 1.4),
        7.5,
        safeDt,
      );

      air = damp(air, isAir ? 1 : 0, isAir ? 16 : 15, safeDt);
      takeoff = damp(takeoff, 0, 14, safeDt);
      landPunch = damp(landPunch, 0, 7.5, safeDt);

      // Critically damped spring for weighted landing compression & elastic rebound.
      const k = 70,
        c = 15.2;
      const force = -k * landComp - c * landVel;
      landVel += force * safeDt;
      landComp = clamp(landComp + landVel * safeDt, -0.01, 0.19);

      const breathRate =
        (lerp(1.42, 3.6, run) + landPunch * 0.8) * profile.breathPace;
      breathTime = (breathTime + safeDt * breathRate) % (tau * 100);
      idleTime = (idleTime + safeDt) % 10000;
    }

    // Advance gait phase from actual distance travelled (scaled by bodyScale).
    // Smooth gait speed avoids stride-length slope kinks during sudden starts/stops.
    const vGait = lerp(vSmooth, localSpeed, 0.25);
    const { strideLen, duty } = gaitParams(vGait, profile.strideBias);
    const oldPhase = phase;
    if (safeDt > 0) {
      if (localSpeed > 0.01) {
        phase =
          (phase + ((safeDt * localSpeed) / strideLen) * (1 - air * 0.88)) % 1;
      } else if (move > 0.12 && !isAir) {
        // Gently settle an open stride toward the nearest double-support phase.
        const dist0 = phase < 0.5 ? phase : phase - 1;
        const dist5 = phase - 0.5;
        const err = Math.abs(dist0) < Math.abs(dist5) ? -dist0 : -dist5;
        phase = (phase + err * (1 - Math.exp(-safeDt * 4.5)) + 1) % 1;
      }
    }

    // Restore clean mixer pose before stepping mixer so unchanged tracks never drift.
    if (hasBase) {
      for (let i = 0; i < tracked.length; i++)
        tracked[i].quaternion.copy(baseQuats[i]);
      if (hip) hip.position.copy(baseHipPos);
    }

    const walkTime = ((phase + WALK_PHASE_OFFSET) % 1) * walkDuration;
    walk.time = walkTime;
    walk.setEffectiveWeight(move);
    idle.setEffectiveWeight(1 - move);
    if (!hasBase || safeDt > 0 || Math.abs(walkTime - prevWalkTime) > 1e-6) {
      mixer.update(safeDt);
      prevWalkTime = walkTime;
      for (let i = 0; i < tracked.length; i++)
        baseQuats[i].copy(tracked[i].quaternion);
      if (hip) baseHipPos.copy(hip.position);
      hasBase = true;
    }

    refreshActorFrame();
    if (!hip) {
      return (
        !isAir &&
        safeSpeed > 0.5 &&
        (phase < oldPhase || (oldPhase < 0.5 && phase >= 0.5))
      );
    }

    // Capture blended clip foot positions/orientations before procedural overlays
    // so Idle stance and stationary landings keep both feet naturally planted.
    const idleSlopeCos = Math.cos(Math.atan(gradeSmooth));
    for (const leg of legs) {
      if (!leg.foot) continue;
      worldPosInActor(leg.foot, leg.idleFoot);
      leg.idleFoot.y = FOOT_H / idleSlopeCos + gradeSmooth * leg.idleFoot.z;
    }

    const walkAmp = smoothstep(vSmooth, 0.2, 2.25);
    const brisk = smoothstep(vSmooth, 1.0, 2.65);
    const breath =
      Math.sin(breathTime) + 0.24 * Math.sin(breathTime * 2 - 0.65);
    const breathAmp = lerp(1, 1.45, run);
    const up = smoothstep(safeVy, -5.8, 3.6);
    const runAir = air * jumpRun;
    const standAir = air * (1 - jumpRun);
    const press = Math.max(0, landComp) * (1 - air * 0.35);
    const groundWeight = 1 - smoothstep(air, 0.04, 0.42);
    const isMoving = move * (1 - air * 0.9);

    // Subtle organic idle weight shift (non-periodic feel via incommensurate waves).
    const idleWeight = (1 - move) * (1 - air);
    const idleShift =
      idleWeight *
      profile.idleSway *
      (Math.sin(idleTime * 0.67) * 0.0095 +
        Math.sin(idleTime * 0.29 + 1.1) * 0.0055);
    const idlePostureWave =
      idleWeight *
      profile.idleSway *
      Math.sin(idleTime * 0.43 + seed * tau) *
      0.011;

    // Smoothly shift vertical bob from inverted pendulum (walk) to spring-mass (run)
    // without cancelling to zero through the jog transition.
    const bobPeakPhase = lerp(0.28, 0.39, run);
    const bobWave = Math.cos(2 * tau * (phase - bobPeakPhase));
    const bobLag = Math.cos(2 * tau * (phase - bobPeakPhase - 0.095));
    const walkBobAmp = lerp(0.008, 0.023, walkAmp);
    const runBobAmp = lerp(0.032, 0.052, run);
    const bobAmp = lerp(walkBobAmp, runBobAmp, run) * profile.bobGain;
    const walkHipBase = lerp(0.888, 0.866, walkAmp);
    const runHipBase = lerp(0.862, 0.858, run);
    const slopeDip = 0.048 * Math.abs(gradeSmooth) * (1 - air * 0.8);
    const locoHipY = lerp(walkHipBase, runHipBase, run) + bobAmp * bobWave;
    const airHipOffset = (0.035 * up - 0.02 * (1 - up) + 0.02 * takeoff) * air;

    const targetHipY =
      lerp(
        hip.position.y - 0.004 * idleWeight,
        locoHipY,
        move * (1 - air * 0.4),
      ) -
      press -
      slopeDip +
      airHipOffset;

    // Lateral weight transfer: COM shifts over the supporting stance leg.
    const swayAmp =
      lerp(lerp(0.028, 0.021, walkAmp), 0.011, run) * profile.swayGain;
    const locoSway = isMoving * swayAmp * Math.sin(tau * (phase - 0.02));
    const turnSway = 0.028 * turnLean * (1 - air * 0.5);

    hip.position.y = targetHipY;
    hip.position.x = locoSway + idleShift + turnSway;

    // Evaluate desired 3D foot targets for locomotion, blended with Idle and Air poses.
    for (const leg of legs) {
      const { s, footEval, target } = leg;
      const t = (phase + (s === 1 ? 0 : 0.5)) % 1;
      evalFoot(
        footEval,
        t,
        strideLen,
        duty,
        run,
        walkAmp,
        gradeSmooth,
        rigidShoe,
      );

      // Step width narrows from slow walk -> brisk walk -> sprint; slight swing clearance.
      const baseFootX =
        s *
        Math.max(
          0.044,
          lerp(lerp(0.104, 0.082, walkAmp), 0.052, run) + profile.stepWidth,
        );
      const swingOut = footEval.contact
        ? 0
        : s *
          0.009 *
          Math.sin(Math.PI * ((t - duty) / Math.max(1 - duty, 1e-4)));
      const locoX = baseFootX + swingOut;

      // Ground pose smoothly blends from planted Idle stance into active gait.
      const gx = lerp(leg.idleFoot.x, locoX, move);
      const gy = lerp(leg.idleFoot.y, footEval.y, move);
      const gz = lerp(leg.idleFoot.z, footEval.z, move);

      if (air > 0.001) {
        const isLead = s === lead;
        // Standing jump: balanced athletic tuck rising, reaching down to land.
        const apex = Math.sin(clamp(up, 0, 1) * Math.PI);
        const standZ =
          lerp(0.03, -0.05, up) - 0.05 * apex + (isLead ? 0.025 : -0.025);
        const standY =
          lerp(0.16, 0.27, up) + 0.09 * apex + (isLead ? 0.015 : -0.01);
        const standX = s * (0.11 + 0.02 * apex);

        // Running jump: lead-leg forward drive, trail-leg tuck, opening before landing.
        const runZ = isLead
          ? lerp(0.24, 0.31, up) + 0.05 * apex
          : lerp(-0.18, -0.35, up) - 0.04 * apex;
        const runY = isLead
          ? lerp(0.17, 0.37, up) + 0.06 * apex
          : lerp(0.22, 0.39, up) + 0.08 * apex;
        const runX = s * (isLead ? 0.075 : 0.09);

        const ax = lerp(standX, runX, jumpRun);
        const ay = lerp(standY, runY, jumpRun);
        const az = lerp(standZ, runZ, jumpRun);

        target.set(lerp(gx, ax, air), lerp(gy, ay, air), lerp(gz, az, air));
      } else {
        target.set(gx, gy, gz);
      }
    }

    // Pelvis dynamics: counter-bias Walk clip's slight -2.2 deg yaw & +0.9 deg roll offsets,
    // add symmetric axial yaw, Trendelenburg roll, athletic forward tilt, and turn bank.
    const pelvisYawBias = 0.034 * move;
    const pelvisYaw =
      pelvisYawBias -
      isMoving *
        lerp(0.048 * walkAmp, 0.112, run) *
        profile.twistGain *
        Math.cos(tau * phase) -
      runAir * lead * 0.1 * up;
    const pelvisRollBias = -0.015 * move;
    const pelvisRoll =
      pelvisRollBias +
      isMoving *
        lerp(0.032 * walkAmp, 0.056, run) *
        profile.swayGain *
        Math.sin(tau * (phase + 0.035)) +
      idleShift * 2.2 -
      turnLean * 0.052;
    const pelvisPitch =
      isMoving *
        lerp(0.014 * walkAmp, 0.026, run) *
        Math.cos(2 * tau * (phase - 0.04)) +
      lerp(0.014 * walkAmp, 0.082, run) * move * (1 - air * 0.4) +
      0.135 * landPunch +
      clamp(accel * 0.01, -0.035, 0.045) * isMoving;

    rotate(hip, pelvisYaw, 0, 1, 0);
    rotate(hip, pelvisRoll, 0, 0, 1);
    rotate(hip, pelvisPitch, 1, 0, 0);

    // Anti-pop / anti-float pelvis safety dip: ensure grounded stance feet stay
    // within comfortable two-bone leg reach on long strides, slopes, and stairs.
    if (groundWeight > 0.05) {
      let deficit = 0;
      for (const leg of legs) {
        const isStance = move < 0.05 || leg.footEval.contact > 0.5;
        if (!isStance) continue;
        worldPosInActor(leg.thigh, hipJointPos);
        const maxReach = (leg.l1 + leg.l2) * 0.992;
        const dx = leg.target.x - hipJointPos.x;
        const dz = leg.target.z - hipJointPos.z;
        const dy = hipJointPos.y - leg.target.y;
        const horizSq = dx * dx + dz * dz;
        if (horizSq + dy * dy > maxReach * maxReach) {
          const allowedDy = Math.sqrt(
            Math.max(0.04, maxReach * maxReach - horizSq),
          );
          deficit = Math.max(deficit, dy - allowedDy);
        }
      }
      if (deficit > 0) {
        hip.position.y -= Math.min(0.14, deficit) * groundWeight;
      }
    }

    // Distributed supple spine kinematics: forward poise (cancelling Walk clip's
    // backward lumbar sway), step-impact thoracic compliance, progressive traveling
    // counter-rotation wave, S-curve lateral roll, and realistic breathing.
    const accelLean = clamp(accel * 0.022, -0.07, 0.105) * isMoving;
    const gradeLean =
      (gradeSmooth > 0 ? gradeSmooth * 0.25 : gradeSmooth * 0.09) *
      (1 - air * 0.7);
    const walkLean = 0.078 + 0.046 * walkAmp + 0.018 * brisk;
    const runLean = 0.285;
    const speedLean = lerp(walkLean, runLean, run) * move;
    const postureLean =
      profile.postureLean * lerp(0.85, 1.0, move) * (1 - air * 0.5);
    const impactFlex =
      -bobLag * isMoving * lerp(0.014 * walkAmp, 0.036, run) * profile.bobGain;
    const airLean =
      air * (lerp(0.1, 0.19, jumpRun) + 0.09 * (1 - up) - 0.06 * takeoff);
    const landLean = 0.27 * landPunch;
    const torsoPitch =
      speedLean +
      postureLean +
      accelLean +
      gradeLean +
      airLean +
      landLean +
      idlePostureWave;

    // Progressive upward axial wave counter-rotating chest against pelvis.
    // Removes Walk clip's slight +1.4 deg Spine2 yaw bias plus pelvis offset.
    const spineYawBias = -0.056 * move;
    const twistAmp =
      isMoving *
      lerp(0.068 * walkAmp + 0.022 * brisk, 0.2, run) *
      profile.twistGain;
    const wLumbar = Math.cos(tau * (phase - 0.015));
    const wMid = Math.cos(tau * (phase - 0.04));
    const wUpper = Math.cos(tau * (phase - 0.065));
    const airTwist = runAir * lead * 0.14 * up;

    const spineYaw0 =
      spineYawBias * 0.24 + twistAmp * 0.22 * wLumbar + airTwist * 0.24;
    const spineYaw1 =
      spineYawBias * 0.38 + twistAmp * 0.4 * wMid + airTwist * 0.4;
    const spineYaw2 =
      spineYawBias * 0.38 + twistAmp * 0.38 * wUpper + airTwist * 0.36;
    const chestYaw = spineYaw0 + spineYaw1 + spineYaw2;

    // Gentle S-curve lateral roll: lower spine absorbs pelvic tilt, upper chest levels with lag.
    const rollLag =
      isMoving *
      lerp(0.018 * walkAmp, 0.03, run) *
      profile.swayGain *
      Math.sin(tau * (phase - 0.02));
    const turnRoll = -turnLean * lerp(0.085, 0.185, run);
    const spineRoll0 =
      -pelvisRoll * 0.34 + turnRoll * 0.36 + idleShift * -0.5;
    const spineRoll1 =
      -pelvisRoll * 0.28 - rollLag * 0.55 + turnRoll * 0.38 + idleShift * -0.55;
    const spineRoll2 =
      -pelvisRoll * 0.18 + rollLag * 0.35 + turnRoll * 0.26 + idleShift * -0.35;
    const torsoRoll = spineRoll0 + spineRoll1 + spineRoll2;

    const chestTurnYaw = turnLook * lerp(0.11, 0.18, run);
    const breathPitch = -0.015 * breath * breathAmp;

    rotate(
      rig.Spine,
      torsoPitch * 0.42 + impactFlex * 0.18 + breathPitch * 0.16,
      1,
      0,
      0,
    );
    rotate(
      rig.Spine1,
      torsoPitch * 0.35 + impactFlex * 0.4 + breathPitch * 0.38,
      1,
      0,
      0,
    );
    rotate(
      rig.Spine2,
      torsoPitch * 0.23 + impactFlex * 0.42 + breathPitch * 0.46,
      1,
      0,
      0,
    );

    rotate(rig.Spine, spineYaw0, 0, 1, 0);
    rotate(rig.Spine1, spineYaw1 + chestTurnYaw * 0.35, 0, 1, 0);
    rotate(rig.Spine2, spineYaw2 + chestTurnYaw * 0.65, 0, 1, 0);

    rotate(rig.Spine, spineRoll0, 0, 0, 1);
    rotate(rig.Spine1, spineRoll1, 0, 0, 1);
    rotate(rig.Spine2, spineRoll2, 0, 0, 1);

    // Vestibular head stabilization: keep gaze level, softly suspended, looking into turns.
    const totalPitch = pelvisPitch + torsoPitch + impactFlex;
    const totalYaw = pelvisYaw + chestYaw;
    const totalRoll = pelvisRoll + torsoRoll;
    const airGaze = air * (0.14 * (1 - up) - 0.07 * up);
    const headBob =
      0.009 * bobLag * isMoving * lerp(walkAmp, 1, run) * profile.bobGain;
    const headPitch =
      -totalPitch * 0.82 +
      profile.headPitch * (1 - air * 0.5) +
      headBob +
      airGaze +
      0.01 * breath;
    const headYaw =
      -totalYaw * 0.85 + 0.022 * move + turnLook * 0.24 - idleShift * 1.4;
    const headRoll = -totalRoll * 0.74;

    rotate(rig.Neck, headPitch * 0.54, 1, 0, 0);
    rotate(rig.Head, headPitch * 0.46, 1, 0, 0);
    rotate(rig.Neck, headYaw * 0.48, 0, 1, 0);
    rotate(rig.Head, headYaw * 0.52, 0, 1, 0);
    rotate(rig.Neck, headRoll * 0.5, 0, 0, 1);
    rotate(rig.Head, headRoll * 0.5, 0, 0, 1);

    // Subtle secondary bounce for the standard student backpack.
    if (pack) {
      const lagBob = Math.cos(2 * tau * (phase - bobPeakPhase - 0.08));
      pack.position.y =
        -0.204 - 0.013 * run * (1 - lagBob) * 0.5 - air * 0.012 - press * 0.05;
      pack.position.x =
        -0.064 + 0.014 * run * lagBob + air * 0.016 - landPunch * 0.012;
    }

    // Solve legs (exact 3D two-bone IK) and articulated clavicles, arms, wrists, fingers.
    // Smoothly engage procedural arms as soon as walking begins so there is no
    // mid-walk blend hitch and normal walk speeds (1.2-1.76 m/s) get natural pendulum motion.
    const armLocoWeight =
      smoothstep(vSmooth, 0.14, 0.95) * smoothstep(move, 0.05, 0.85);
    const armBlend = clamp(
      Math.max(armLocoWeight, air, landPunch * 0.45),
      0,
      1,
    );
    const walkSwingScale =
      lerp(0.28, 1.0, smoothstep(vSmooth, 0.18, 2.2)) * profile.armSwing;

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const { s, footEval, target, shoulder, arm, elbow, hand, fingers } = leg;
      const isLead = s === lead;

      // Blend foot pitch between flat Idle stance, locomotion rocker, and airborne pose.
      const groundAlpha = lerp(
        Math.atan(gradeSmooth) * 0.65,
        footEval.alpha,
        move,
      );
      const standAirAlpha = lerp(-0.18, -0.28, up);
      const runAirAlpha = isLead
        ? lerp(0.12, 0.24, up)
        : lerp(-0.26, -0.44, up);
      const airAlpha = lerp(standAirAlpha, runAirAlpha, jumpRun);
      const footAlpha = lerp(groundAlpha, airAlpha, air);

      // Keep the sole leveled laterally on the ground and bend toes during push-off.
      const levelWeight =
        (move < 0.05 ? 0.85 : footEval.contact ? 0.88 : 0.2) * groundWeight;
      const toeBend = footEval.toeBend * move * groundWeight;
      solveLegIK(leg, i, target, footAlpha, levelWeight, toeBend);

      // Mirror-symmetric contralateral arm phase (+1 = forward when opposite leg strikes).
      const armPhase = (phase + (s === 1 ? 0 : 0.5)) % 1;
      const uArm = tau * (armPhase + 0.025);
      // Subtle 2nd harmonic adds gravity-assisted pendulum ease at swing turnarounds.
      const swing = -Math.cos(uArm) - 0.065 * Math.sin(2 * uArm);
      const swingLag = -Math.cos(tau * (armPhase - 0.055));
      // Keep the wrists closer to the forearm when sprinting.
      const wristWave = -Math.cos(tau * (armPhase - lerp(0.115, 0.078, run)));
      const fwd = 0.5 + 0.5 * swingLag;

      // Clavicle protraction/retraction, Mixamo left-shoulder bias removal, and loose vertical flow.
      if (shoulder) {
        const leftYawFix = s === 1 ? -0.265 * move : 0;
        const leftRollFix = s === 1 ? 0.018 * move : 0;
        const protract =
          leftYawFix -
          s *
            (isMoving *
              lerp(0.044 * walkAmp, 0.11, run) *
              profile.armSwing *
              swing +
              runAir * (isLead ? -0.08 : 0.09) * up);
        const stepBounce =
          -bobLag * isMoving * lerp(0.012 * walkAmp, 0.036, run) * profile.bobGain;
        const looseSway =
          isMoving * 0.014 * walkAmp * (1 - run * 0.6) * Math.sin(tau * phase);
        const elevate =
          leftRollFix +
          s *
            (-profile.shoulderDrop +
              0.011 * breath * breathAmp +
              stepBounce +
              0.055 * standAir * (0.4 + 0.6 * up) +
              0.03 * runAir +
              0.065 * landPunch -
              0.018 * turnLean * s) +
          looseSway;
        rotate(shoulder, protract, 0, 1, 0);
        rotate(shoulder, elevate, 0, 0, 1);
      }

      if (armBlend > 0.001 && arm && elbow && hand) {
        // Walk: relaxed pendulum with soft lag-coupled elbow bend (never straight-rod stiff).
        // Run: compact hip-to-cheek athletic drive (balanced around forward-leaning torso).
        const walkPitch = -7.5 + 24.5 * walkSwingScale * swing;
        const runPitch = -26.5 + 39.0 * profile.armSwing * swing;

        const walkAbduct =
          4.2 +
          profile.armWidth +
          1.3 * Math.max(0, -swing) +
          0.6 * Math.abs(swing);
        const runAbduct =
          4.8 +
          profile.armWidth -
          1.8 * Math.max(0, swing) +
          2.2 * Math.max(0, -swing);

        const walkFlex =
          17.5 +
          profile.elbowBias +
          (19 + 7 * brisk) * fwd * lerp(0.45, 1.0, walkAmp) +
          2.0 * -bobLag * walkAmp;
        const runFlex =
          69 +
          profile.elbowBias * 0.65 +
          40 * fwd +
          4.0 * -bobLag;

        const walkCross =
          (0.09 + 0.14 * Math.max(0, swingLag)) * profile.armCross;
        const runCross =
          (0.17 + 0.25 * Math.max(0, swingLag)) * profile.armCross;

        let pitch = lerp(walkPitch, runPitch, run);
        let abduct = lerp(walkAbduct, runAbduct, run);
        let flex = lerp(walkFlex, runFlex, run);
        let cross = lerp(walkCross, runCross, run);

        // Landing reflex: arms flare slightly outward and bend for balance.
        if (landPunch > 0.01) {
          const lw = landPunch * (1 - air);
          const standLand = 1 - move;
          pitch = lerp(pitch, 14, lw * standLand * 0.7);
          abduct += 14 * lw;
          flex = lerp(flex, 48, lw * standLand * 0.75);
          cross = lerp(cross, 0.02, lw * 0.5);
        }

        // Blend airborne arm pose (symmetric lift on standing jump, stride on running jump).
        if (air > 0.001) {
          const sPitch = lerp(12, 36, up) + 12 * takeoff;
          const sAbduct = 22 + 12 * Math.sin(clamp(up, 0, 1) * Math.PI);
          const sFlex = lerp(38, 62, up);
          const rPitch = isLead ? lerp(-18, -40, up) : lerp(22, 44, up);
          const rAbduct = 13 + 6 * (1 - up);
          const rFlex = isLead ? lerp(58, 74, up) : lerp(80, 98, up);
          const rCross = isLead ? 0.06 : 0.22;

          pitch = lerp(pitch, lerp(sPitch, rPitch, jumpRun), air);
          abduct = lerp(abduct, lerp(sAbduct, rAbduct, jumpRun), air);
          flex = lerp(flex, lerp(sFlex, rFlex, jumpRun), air);
          cross = lerp(cross, lerp(-0.04, rCross, jumpRun), air);
        }

        // Convert articulated angles into 3D actor-local upper-arm and forearm vectors.
        const pr = pitch * deg;
        const ar = clamp(abduct, 2.5, 42) * deg;
        const fr = clamp(flex, 10, 122) * deg;
        const ux = s * Math.sin(ar);
        const uy = -Math.cos(pr) * Math.cos(ar);
        const uz = Math.sin(pr) * Math.cos(ar);
        vD.set(ux, uy, uz).normalize();
        aim3D(arm, elbow, vD, armBlend);

        // Forearm bends forward in the elbow plane and sweeps gently inward across torso.
        const fxBase = ux * Math.cos(fr);
        const fyBase = -Math.cos(pr + fr) * Math.cos(ar * 0.72);
        const fzBase = Math.sin(pr + fr) * Math.cos(ar * 0.72);
        vE.set(
          fxBase - s * cross * Math.max(0.25, Math.sin(fr)),
          fyBase,
          fzBase,
        ).normalize();
        aim3D(elbow, hand, vE, armBlend);
      }

      // Soft wrist follow-through and slight inward pronation during brisk walk/run.
      if (hand) {
        const wristFlex =
          isMoving * lerp(0.11 * walkAmp, 0.041, run) * wristWave +
          0.016 * breath * idleWeight -
          0.08 * standAir * (1 - up);
        rotate(hand, wristFlex, 1, 0, 0);
        const wristIn =
          s * isMoving * (0.06 * run + 0.04 * brisk + 0.038 * wristWave);
        rotate(hand, wristIn, 0, 0, 1);
      }

      // Progressive relaxed finger cascade (Walk clip's fingers are otherwise frozen flat).
      if (fingers.length) {
        const relaxOffset = clamp(profile.elbowBias * 0.008, -0.04, 0.05);
        const idleCurl = 0.22 + relaxOffset + 0.03 * breath;
        const walkCurl = 0.27 + relaxOffset + 0.055 * (1 + wristWave);
        const runCurl = 0.60 + relaxOffset * 0.6 + 0.062 * (1 + wristWave);
        let curl = lerp(idleCurl, lerp(walkCurl, runCurl, run), move);
        const airCurl = lerp(0.16, 0.5, jumpRun);
        curl = lerp(curl, airCurl, air) + 0.14 * landPunch * (1 - air);
        axis.set(0, 0, 1);
        for (let k = 0; k < fingers.length; k++) {
          const { bone, gain } = fingers[k];
          deltaQ.setFromAxisAngle(axis, curl * gain);
          bone.quaternion.multiply(deltaQ);
        }
      }
    }

    return (
      !isAir &&
      safeSpeed > 0.5 &&
      (phase < oldPhase || (oldPhase < 0.5 && phase >= 0.5))
    );
  };
}
