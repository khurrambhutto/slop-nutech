import assert from "node:assert/strict";
import * as T from "three";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { locomotion } from "../src/characters/motion.js";
import { poseRig } from "../src/characters/poses.js";

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.decoder": MeshoptDecoder });

async function loadGLB(path) {
  const doc = await io.read(path);
  for (const tex of doc.getRoot().listTextures()) tex.dispose();
  for (const mat of doc.getRoot().listMaterials()) {
    mat.setBaseColorTexture(null);
    mat.setNormalTexture(null);
    mat.setMetallicRoughnessTexture(null);
    mat.setOcclusionTexture(null);
    mat.setEmissiveTexture(null);
  }
  const bin = await io.writeBinary(doc);
  const ab = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);
  return new Promise((res, rej) =>
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(ab, "", res, rej),
  );
}

const aliGltf = await loadGLB("public/friends/Ali.glb");
const arjunGltf = await loadGLB("public/art/arjun.glb");

function spawn(
  gltf,
  { name = "Ali", customOutfit = true, bodyScale = 1, yaw = 0 } = {},
) {
  const root = new T.Group();
  root.name = name;
  root.rotation.y = yaw;
  const actor = clone(gltf.scene);
  actor.rotation.y = Math.PI;
  actor.userData.customOutfit = customOutfit;
  if (bodyScale !== undefined) {
    actor.userData.bodyScale = bodyScale;
    actor.scale.setScalar(bodyScale);
  }
  root.add(actor);
  root.updateMatrixWorld(true);

  const rigHelper = poseRig(actor);
  const mixer = new T.AnimationMixer(actor);
  function makeAction(clipName) {
    const clip = T.AnimationClip.findByName(gltf.animations, clipName).clone();
    clip.tracks = clip.tracks.filter(
      (t) => t.name.endsWith(".quaternion") || t.name.endsWith("Hips.position"),
    );
    const hips = clip.tracks.find((t) => t.name.endsWith("Hips.position"));
    if (hips) {
      for (let i = 0; i < hips.values.length; i += 3) {
        hips.values[i] = 0;
        hips.values[i + 2] = 0;
      }
    }
    return mixer.clipAction(clip);
  }
  const walk = makeAction("Walk");
  const idle = makeAction("Idle");
  idle.play();
  const drive = locomotion(actor, mixer, idle, walk);

  const rig = {};
  actor.traverse((o) => {
    if (o.isBone) rig[o.name.replace("mixamorig", "")] = o;
  });

  const step = (dt, speed, jump = false, vy = 0, steer = 0, grade = 0) => {
    rigHelper.restorePose();
    const c = drive(dt, speed, jump, vy, steer, grade);
    rigHelper.savePose();
    root.updateMatrixWorld(true);
    return c;
  };

  const wpActor = (bone) => {
    const v = bone.getWorldPosition(new T.Vector3());
    return actor.worldToLocal(v);
  };
  const wpWorld = (bone) => bone.getWorldPosition(new T.Vector3());

  return { root, actor, rig, rigHelper, step, wpActor, wpWorld, mixer };
}

function jointFlexDeg(a, b, c) {
  const u = a.clone().sub(b).normalize();
  const v = c.clone().sub(b).normalize();
  return 180 - (Math.acos(T.MathUtils.clamp(u.dot(v), -1, 1)) * 180) / Math.PI;
}

function finiteCheck(rig, label) {
  for (const [k, b] of Object.entries(rig)) {
    assert.ok(
      Number.isFinite(b.quaternion.x) &&
        Number.isFinite(b.quaternion.y) &&
        Number.isFinite(b.quaternion.z) &&
        Number.isFinite(b.quaternion.w),
      `${label}: non-finite quat on ${k}`,
    );
    assert.ok(
      Number.isFinite(b.position.x) &&
        Number.isFinite(b.position.y) &&
        Number.isFinite(b.position.z),
      `${label}: non-finite pos on ${k}`,
    );
  }
}

// 1. Steady-state gait sweep across speeds and scales.
console.log("=== 1. STEADY-STATE GAIT SWEEP ===");
const dt = 1 / 60;
const cases = [
  ["idle", 0, 1.0],
  ["creep", 0.35, 1.0],
  ["slow", 1.2, 1.0],
  ["pace", 1.76, 1.0],
  ["walk", 2.3, 1.0],
  ["walk_small", 1.76, 0.904],
  ["walk_tall", 2.3, 1.05],
  ["jog", 3.6, 1.0],
  ["sprint", 5.32, 1.0],
  ["run", 5.8, 1.0],
  ["run_small", 5.32, 0.904],
  ["run_tall", 5.8, 1.05],
];

for (const [label, spd, scale] of cases) {
  const s = spawn(aliGltf, { bodyScale: scale });
  for (let k = 0; k < 120; k++) s.step(dt, spd);

  let contacts = 0;
  let minHY = 9,
    maxHY = -9,
    minHX = 9,
    maxHX = -9;
  let minLFy = 9,
    maxLFy = -9,
    minRFy = 9,
    minSoleY = 9;
  let minKnee = 999,
    maxKnee = 0;
  let minElb = 999,
    maxElb = 0;
  let minLHz = 9,
    maxLHz = -9,
    minLHx = 9,
    maxLHx = -9;
  let slipSum = 0,
    slipMax = 0,
    slipN = 0;
  let prevWorldZ = null;
  let maxFootJump = 0;
  let prevLF = null;
  let contactHeights = [];

  for (let k = 0; k < 180; k++) {
    const c = s.step(dt, spd);
    finiteCheck(s.rig, label);
    const lf = s.wpActor(s.rig.LeftFoot);
    const lt = s.wpActor(s.rig.LeftToeBase);
    const rf = s.wpActor(s.rig.RightFoot);
    const lk = s.wpActor(s.rig.LeftLeg);
    const lu = s.wpActor(s.rig.LeftUpLeg);
    const rk = s.wpActor(s.rig.RightLeg);
    const ru = s.wpActor(s.rig.RightUpLeg);
    const lh = s.wpActor(s.rig.LeftHand);
    const le = s.wpActor(s.rig.LeftForeArm);
    const la = s.wpActor(s.rig.LeftArm);
    const hy = s.rig.Hips.position.y;
    const hx = s.rig.Hips.position.x;

    minHY = Math.min(minHY, hy);
    maxHY = Math.max(maxHY, hy);
    minHX = Math.min(minHX, hx);
    maxHX = Math.max(maxHX, hx);
    minLFy = Math.min(minLFy, lf.y);
    maxLFy = Math.max(maxLFy, lf.y);
    minRFy = Math.min(minRFy, rf.y);

    // Estimate lowest point of flat/pitched shoe sole (heel, ball, rigid toe tip).
    const fv = lt.clone().sub(lf);
    const pitch =
      Math.atan2(fv.y, Math.hypot(fv.x, fv.z)) -
      Math.atan2(-0.0992, Math.hypot(0.0341, 0.1338));
    const yHeel = lf.y - 0.1016 * Math.cos(pitch) - 0.08 * Math.sin(pitch);
    const yBall = lf.y - 0.1016 * Math.cos(pitch) + 0.134 * Math.sin(pitch);
    const yTip = lf.y - 0.1016 * Math.cos(pitch) + 0.198 * Math.sin(pitch);
    minSoleY = Math.min(minSoleY, yHeel, yBall, yTip);

    minKnee = Math.min(
      minKnee,
      jointFlexDeg(lu, lk, lf),
      jointFlexDeg(ru, rk, rf),
    );
    maxKnee = Math.max(
      maxKnee,
      jointFlexDeg(lu, lk, lf),
      jointFlexDeg(ru, rk, rf),
    );
    minElb = Math.min(minElb, jointFlexDeg(la, le, lh));
    maxElb = Math.max(maxElb, jointFlexDeg(la, le, lh));
    minLHz = Math.min(minLHz, lh.z);
    maxLHz = Math.max(maxLHz, lh.z);
    minLHx = Math.min(minLHx, lh.x);
    maxLHx = Math.max(maxLHx, lh.x);

    if (prevLF) maxFootJump = Math.max(maxFootJump, lf.distanceTo(prevLF));
    prevLF = lf.clone();

    if (c) {
      contacts++;
      contactHeights.push(Math.min(lf.y, rf.y));
    }

    // Measure world-space flat-stance slip (when sole is flat and grounded).
    // actor.rotation.y = PI, so actor +Z is world -Z; moving forward at +spd
    // along world -Z means planted foot moves +spd along world +Z.
    const wLF = s.wpWorld(s.rig.LeftFoot);
    const flat = Math.abs(pitch) < 0.015 && Math.abs(lf.y - 0.1016) < 0.004;
    if (prevWorldZ !== null && flat) {
      const slip = Math.abs((wLF.z - prevWorldZ) / dt - spd);
      slipSum += slip;
      slipMax = Math.max(slipMax, slip);
      slipN++;
    }
    prevWorldZ = flat ? wLF.z : null;
  }

  const slipAvg = slipN ? slipSum / slipN : 0;
  console.log(
    `${label.padEnd(10)} s=${scale.toFixed(2)} c=${String(contacts).padStart(2)}/3s ` +
      `hipY=[${minHY.toFixed(3)},${maxHY.toFixed(3)}] sway=[${minHX.toFixed(3)},${maxHX.toFixed(3)}] ` +
      `LFy=[${minLFy.toFixed(3)},${maxLFy.toFixed(3)}] RFmin=${minRFy.toFixed(3)} soleMin=${minSoleY.toFixed(4)} ` +
      `knee=[${minKnee.toFixed(1)},${maxKnee.toFixed(1)}] elb=[${minElb.toFixed(1)},${maxElb.toFixed(1)}] ` +
      `LHx=[${minLHx.toFixed(3)},${maxLHx.toFixed(3)}] LHz=[${minLHz.toFixed(3)},${maxLHz.toFixed(3)}] ` +
      `slip=${slipAvg.toFixed(3)}/${slipMax.toFixed(3)}(n=${slipN}) dF=${maxFootJump.toFixed(3)}`,
  );

  // Core invariants.
  assert.ok(
    minSoleY >= -0.015,
    `${label}: sole penetrated floor (${minSoleY.toFixed(4)})`,
  );
  assert.ok(
    minLFy >= 0.095 && minRFy >= 0.095,
    `${label}: ankle dipped too low`,
  );
  assert.ok(
    minKnee >= 6.5,
    `${label}: knee locked/hyperextended (${minKnee.toFixed(1)} deg)`,
  );
  assert.ok(
    maxFootJump < (spd > 4 ? 0.24 : 0.14),
    `${label}: foot pop detected (${maxFootJump.toFixed(3)})`,
  );
  if (spd === 0) {
    assert.equal(contacts, 0, "idle should emit zero footstep contacts");
    assert.ok(
      Math.abs(minLFy - 0.1016) < 0.006,
      `idle LF not grounded: ${minLFy}`,
    );
    assert.ok(
      Math.abs(minRFy - 0.1016) < 0.006,
      `idle RF not grounded: ${minRFy}`,
    );
  }
  if (spd > 0.5) {
    assert.ok(
      contacts >= 3,
      `${label}: too few footstep contacts (${contacts})`,
    );
    assert.ok(
      slipAvg < 0.08,
      `${label}: excessive flat-stance foot slip (${slipAvg.toFixed(3)} m/s)`,
    );
    assert.ok(
      slipMax < 0.22,
      `${label}: spike in flat-stance foot slip (${slipMax.toFixed(3)} m/s)`,
    );
    const avgContactH =
      contactHeights.reduce((a, b) => a + b, 0) / contactHeights.length;
    assert.ok(
      avgContactH < 0.145,
      `${label}: contact sound fired while foot airborne (${avgContactH.toFixed(3)})`,
    );
  }
  if (label === "walk") {
    assert.ok(
      maxLHz - minLHz > 0.4,
      `walk arm swing too small (${(maxLHz - minLHz).toFixed(3)})`,
    );
    assert.ok(
      maxLHx - minLHx > 0.02,
      `walk arm lacks inward cross-body motion`,
    );
  }
  if (label === "run") {
    assert.ok(
      maxElb - minElb > 22,
      `run elbow too rigid (${(maxElb - minElb).toFixed(1)} deg)`,
    );
    assert.ok(
      minLHz < -0.16,
      `run arm barely pulls back (${minLHz.toFixed(3)})`,
    );
    assert.ok(
      minLHx < 0.185 && minLHx > 0.08,
      `run hand lateral clearance off (${minLHx.toFixed(3)})`,
    );
    assert.ok(
      maxHY - minHY > 0.075,
      `run hip bob too flat (${(maxHY - minHY).toFixed(3)})`,
    );
    assert.ok(
      maxLFy > 0.42,
      `run heel recovery too low (${maxLFy.toFixed(3)})`,
    );
  }
}

// 2. Scale cadence check: shorter actor at same speed MUST take more contacts than taller actor.
{
  const count = (scale, spd) => {
    const s = spawn(aliGltf, { bodyScale: scale });
    for (let k = 0; k < 60; k++) s.step(dt, spd);
    let c = 0;
    for (let k = 0; k < 600; k++) if (s.step(dt, spd)) c++;
    return c;
  };
  const cSmall = count(0.91, 2.3),
    cTall = count(1.05, 2.3);
  const rSmall = count(0.91, 5.8),
    rTall = count(1.05, 5.8);
  console.log(
    `\n=== 2. SCALE CADENCE (10s) === walk(${cSmall} vs ${cTall}), run(${rSmall} vs ${rTall})`,
  );
  assert.ok(
    cSmall > cTall,
    `expected shorter actor higher walk cadence (${cSmall} vs ${cTall})`,
  );
  assert.ok(
    rSmall > rTall,
    `expected shorter actor higher run cadence (${rSmall} vs ${rTall})`,
  );
}

// 3. Standing jump & landing (no mid-air split, no floor penetration, symmetric squat).
{
  console.log("\n=== 3. STANDING JUMP & LANDING ===");
  const s = spawn(aliGltf);
  for (let k = 0; k < 50; k++) s.step(dt, 0.6); // randomize phase
  for (let k = 0; k < 90; k++) s.step(dt, 0); // settle idle
  let vy = 6.1,
    y = 0,
    maxSplit = 0,
    minLandLFy = 9,
    minLandRFy = 9,
    minLandHipY = 9,
    maxLandSplit = 0;
  let airborne = true;
  for (let k = 0; k < 90; k++) {
    if (airborne) {
      vy -= 16 * dt;
      y += vy * dt;
      if (y <= 0) {
        y = 0;
        vy = 0;
        airborne = false;
      }
    }
    s.step(dt, 0, airborne, vy);
    const lf = s.wpActor(s.rig.LeftFoot);
    const rf = s.wpActor(s.rig.RightFoot);
    if (airborne) {
      maxSplit = Math.max(maxSplit, Math.abs(lf.z - rf.z));
    } else {
      minLandLFy = Math.min(minLandLFy, lf.y);
      minLandRFy = Math.min(minLandRFy, rf.y);
      minLandHipY = Math.min(minLandHipY, s.rig.Hips.position.y);
      maxLandSplit = Math.max(maxLandSplit, Math.abs(lf.z - rf.z));
    }
  }
  console.log({
    maxAirSplit: +maxSplit.toFixed(3),
    minLandLFy: +minLandLFy.toFixed(3),
    minLandRFy: +minLandRFy.toFixed(3),
    minLandHipY: +minLandHipY.toFixed(3),
    maxLandSplit: +maxLandSplit.toFixed(3),
  });
  assert.ok(
    maxSplit < 0.16,
    `standing jump should stay symmetric, got split ${maxSplit}`,
  );
  assert.ok(
    minLandLFy >= 0.095 && minLandRFy >= 0.095,
    `standing land foot sank (${minLandLFy}, ${minLandRFy})`,
  );
  assert.ok(
    minLandHipY < 0.8,
    `standing land lacks visible knee compression (${minLandHipY})`,
  );
  assert.ok(
    maxLandSplit < 0.12,
    `standing land scissored legs (${maxLandSplit})`,
  );
}

// 4. Running jump & landing (clear lead/trail separation, smooth fall compression).
{
  console.log("\n=== 4. RUNNING JUMP & LANDING ===");
  const s = spawn(aliGltf);
  for (let k = 0; k < 100; k++) s.step(dt, 5.8);
  let vy = 6.1,
    y = 0,
    maxSplit = 0,
    minLandLFy = 9,
    minLandRFy = 9,
    minLandHipY = 9,
    airContacts = 0;
  let airborne = true;
  for (let k = 0; k < 100; k++) {
    if (airborne) {
      vy -= 16 * dt;
      y += vy * dt;
      if (y <= 0) {
        y = 0;
        vy = 0;
        airborne = false;
      }
    }
    const c = s.step(dt, 5.8, airborne, vy);
    if (airborne && c) airContacts++;
    const lf = s.wpActor(s.rig.LeftFoot);
    const rf = s.wpActor(s.rig.RightFoot);
    if (airborne) maxSplit = Math.max(maxSplit, Math.abs(lf.z - rf.z));
    else {
      minLandLFy = Math.min(minLandLFy, lf.y);
      minLandRFy = Math.min(minLandRFy, rf.y);
      minLandHipY = Math.min(minLandHipY, s.rig.Hips.position.y);
    }
  }
  console.log({
    maxAirSplit: +maxSplit.toFixed(3),
    minLandLFy: +minLandLFy.toFixed(3),
    minLandRFy: +minLandRFy.toFixed(3),
    minLandHipY: +minLandHipY.toFixed(3),
    airContacts,
  });
  assert.equal(airContacts, 0, "no footstep sounds while airborne");
  assert.ok(
    maxSplit > 0.45,
    `running jump lacks athletic stride (${maxSplit})`,
  );
  assert.ok(
    minLandLFy >= 0.092 && minLandRFy >= 0.092,
    `running land foot sank (${minLandLFy}, ${minLandRFy})`,
  );
  assert.ok(
    minLandHipY < 0.78,
    `running land lacks absorption (${minLandHipY})`,
  );
}

// 5. Transitions (Idle -> Walk -> Run -> Turn -> Idle) continuity & no floor penetration.
{
  console.log("\n=== 5. TRANSITIONS & TURNS ===");
  const s = spawn(aliGltf);
  let maxStepLF = 0,
    maxStepHip = 0,
    minLFy = 9,
    prevLF = null,
    prevHip = null;
  let walkBank = 0,
    runBank = 0;
  let spd = 0;
  for (let k = 0; k < 420; k++) {
    const t = k * dt;
    const target =
      t < 0.5 ? 0 : t < 2.0 ? 2.3 : t < 4.0 ? 5.8 : t < 5.5 ? 2.3 : 0;
    const steer = t > 1.0 && t < 1.8 ? 1.5 : t > 2.6 && t < 3.4 ? -1.5 : 0;
    spd = T.MathUtils.damp(spd, target, 10, dt);
    s.step(dt, spd, false, 0, steer, 0);
    finiteCheck(s.rig, "transition");
    const lf = s.wpActor(s.rig.LeftFoot);
    const hip = s.rig.Hips.position.clone();
    minLFy = Math.min(minLFy, lf.y);
    if (prevLF) maxStepLF = Math.max(maxStepLF, lf.distanceTo(prevLF));
    if (prevHip) maxStepHip = Math.max(maxStepHip, hip.distanceTo(prevHip));
    prevLF = lf;
    prevHip = hip;
    const sp2 = s.wpActor(s.rig.Spine2);
    if (Math.abs(t - 1.5) < 0.02) walkBank = sp2.x;
    if (Math.abs(t - 3.1) < 0.02) runBank = sp2.x;
  }
  console.log({
    maxStepLF: +maxStepLF.toFixed(3),
    maxStepHip: +maxStepHip.toFixed(3),
    minLFy: +minLFy.toFixed(3),
    walkBankX: +walkBank.toFixed(3),
    runBankX: +runBank.toFixed(3),
  });
  assert.ok(minLFy >= 0.095, `transition foot sank (${minLFy})`);
  assert.ok(maxStepLF < 0.25, `transition foot pop (${maxStepLF})`);
  assert.ok(maxStepHip < 0.05, `transition hip pop (${maxStepHip})`);
  assert.ok(
    walkBank > 0.015,
    `expected left lean while turning left in walk (${walkBank})`,
  );
  assert.ok(
    runBank < -0.04,
    `expected right lean while turning right in run (${runBank})`,
  );
}

// 6. Slopes & stairs (uphill +0.612, downhill -0.612) stay grounded & finite.
{
  console.log("\n=== 6. SLOPES / STAIRS ===");
  for (const grade of [0.612, -0.612]) {
    const s = spawn(aliGltf);
    for (let k = 0; k < 90; k++) s.step(dt, 2.3, false, 0, 0, grade);
    let minClear = 9,
      minKnee = 999;
    for (let k = 0; k < 120; k++) {
      s.step(dt, 2.3, false, 0, 0, grade);
      finiteCheck(s.rig, `grade_${grade}`);
      const lf = s.wpActor(s.rig.LeftFoot);
      const lk = s.wpActor(s.rig.LeftLeg);
      const lu = s.wpActor(s.rig.LeftUpLeg);
      minClear = Math.min(
        minClear,
        lf.y - grade * lf.z - 0.1016 / Math.cos(Math.atan(grade)),
      );
      minKnee = Math.min(minKnee, jointFlexDeg(lu, lk, lf));
    }
    console.log({
      grade,
      minClear: +minClear.toFixed(4),
      minKnee: +minKnee.toFixed(1),
    });
    assert.ok(
      minClear >= -0.015 && minClear <= 0.03,
      `slope ${grade} foot grounding off (${minClear})`,
    );
    assert.ok(minKnee >= 6, `slope ${grade} knee locked (${minKnee})`);
  }
}

// 7. Finger dynamics (progressive curl from idle -> walk -> run, non-frozen in walk).
{
  console.log("\n=== 7. FINGER DYNAMICS ===");
  const sampleCurl = (spd) => {
    const s = spawn(aliGltf);
    for (let k = 0; k < 90; k++) s.step(dt, spd);
    let minB = 999,
      maxB = 0;
    for (let k = 0; k < 90; k++) {
      s.step(dt, spd);
      const b = jointFlexDeg(
        s.wpActor(s.rig.LeftHand),
        s.wpActor(s.rig.LeftHandMiddle1),
        s.wpActor(s.rig.LeftHandMiddle2),
      );
      minB = Math.min(minB, b);
      maxB = Math.max(maxB, b);
    }
    return [minB, maxB];
  };
  const fi = sampleCurl(0),
    fw = sampleCurl(2.3),
    fr = sampleCurl(5.8);
  console.log({
    idle: fi.map((n) => +n.toFixed(1)),
    walk: fw.map((n) => +n.toFixed(1)),
    run: fr.map((n) => +n.toFixed(1)),
  });
  assert.ok(fw[1] - fw[0] > 1.5, `walk fingers should animate subtly (${fw})`);
  assert.ok(
    fr[0] > fw[0] + 10,
    `run fingers should curl more than walk (${fr} vs ${fw})`,
  );
}

// 8. Zero-dt / repeated paused calls must NEVER accumulate drift (including Shoulder/Hips/Toe).
{
  console.log(
    "\n=== 8. ZERO-DT DRIFT & NON-CUSTOM ARJUN (BACKPACK + TOES) ===",
  );
  const s = spawn(arjunGltf, {
    name: "arjun",
    customOutfit: false,
    bodyScale: 1,
  });
  s.step(dt, 2.3);
  const snap = () => ({
    hip: s.rig.Hips.quaternion.clone(),
    hipP: s.rig.Hips.position.clone(),
    sh: s.rig.LeftShoulder.quaternion.clone(),
    toe: s.rig.LeftToeBase.quaternion.clone(),
    f1: s.rig.LeftHandMiddle1.quaternion.clone(),
  });
  const a = snap();
  for (let k = 0; k < 30; k++) s.step(0, 2.3);
  const b = snap();
  const qd = (p, q) => 2 * Math.acos(Math.min(1, Math.abs(p.dot(q))));
  console.log({
    hipDrift: +qd(a.hip, b.hip).toExponential(2),
    hipPDrift: +a.hipP.distanceTo(b.hipP).toExponential(2),
    shDrift: +qd(a.sh, b.sh).toExponential(2),
    toeDrift: +qd(a.toe, b.toe).toExponential(2),
    fingerDrift: +qd(a.f1, b.f1).toExponential(2),
    hasPack: s.rig.Spine2.children.some((c) => c.isMesh),
  });
  assert.ok(qd(a.hip, b.hip) < 1e-4, "hip drifted on dt=0");
  assert.ok(qd(a.sh, b.sh) < 1e-4, "shoulder drifted on dt=0");
  assert.ok(qd(a.toe, b.toe) < 1e-4, "toe drifted on dt=0");
  assert.ok(qd(a.f1, b.f1) < 1e-4, "finger drifted on dt=0");
  assert.ok(
    s.rig.Spine2.children.some((c) => c.isMesh),
    "arjun should have backpack",
  );

  // Also test punch overlay compatibility (mirrors tests/punch.mjs).
  const p = spawn(aliGltf);
  for (let k = 0; k < 30; k++) p.step(dt, 0);
  p.rigHelper.punch(0.18, -1, false,
    { kind: "jab", hit: 0.165, duration: 0.41, pitch: 0 }, 1);
  p.root.updateMatrixWorld(true);
  const hand = p.wpWorld(p.rig.RightHand);
  console.log({ punchHandWorld: hand.toArray().map((n) => +n.toFixed(3)) });
  assert.ok(hand.z < -0.45, `punch reach regressed (${hand.z})`);
}

// 9. Verify foot-roll flatness, torso symmetry, head stabilization, and velocity-scaled landing.
{
  console.log("\n=== 9. FOOT ROLL, SYMMETRY & HEAD STABILIZATION ===");
  const invA = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(0, 1, 0),
    -Math.PI,
  );
  for (const spd of [2.3, 5.8]) {
    const s = spawn(aliGltf);
    const restQ = {};
    for (const [k, b] of Object.entries(s.rig))
      restQ[k] = b.getWorldQuaternion(new T.Quaternion()).premultiply(invA);
    const restFootLat = new T.Vector3(-1, 0, 0)
      .applyQuaternion(restQ.LeftFoot.clone().invert())
      .normalize();
    for (let k = 0; k < 120; k++) s.step(dt, spd);
    let maxRoll = 0,
      hySum = 0,
      sySum = 0,
      hdyMin = 99,
      hdyMax = -99,
      syMin = 99,
      syMax = -99,
      hyMin = 99,
      hyMax = -99;
    const N = 120;
    const yawDeg = (k) => {
      const q = s.rig[k]
        .getWorldQuaternion(new T.Quaternion())
        .premultiply(invA)
        .multiply(restQ[k].clone().invert());
      return (new T.Euler().setFromQuaternion(q, "YXZ").y * 180) / Math.PI;
    };
    for (let k = 0; k < N; k++) {
      s.step(dt, spd);
      const hy = yawDeg("Hips"),
        sy = yawDeg("Spine2"),
        hdy = yawDeg("Head");
      hySum += hy;
      sySum += sy;
      hyMin = Math.min(hyMin, hy);
      hyMax = Math.max(hyMax, hy);
      syMin = Math.min(syMin, sy);
      syMax = Math.max(syMax, sy);
      hdyMin = Math.min(hdyMin, hdy);
      hdyMax = Math.max(hdyMax, hdy);
      const lf = s.wpActor(s.rig.LeftFoot);
      if (lf.y < 0.112) {
        const fq = s.rig.LeftFoot.getWorldQuaternion(
          new T.Quaternion(),
        ).premultiply(invA);
        const lat = restFootLat.clone().applyQuaternion(fq);
        maxRoll = Math.max(
          maxRoll,
          (Math.abs(Math.asin(T.MathUtils.clamp(lat.y, -1, 1))) * 180) /
            Math.PI,
        );
      }
    }
    console.log(
      `spd=${spd} rollMax=${maxRoll.toFixed(1)}deg hipsYaw=[${hyMin.toFixed(1)},${hyMax.toFixed(1)}] ` +
        `spine2Yaw=[${syMin.toFixed(1)},${syMax.toFixed(1)}] headYaw=[${hdyMin.toFixed(1)},${hdyMax.toFixed(1)}]`,
    );
    assert.ok(
      maxRoll < 5,
      `spd=${spd}: foot rolled during flat stance (${maxRoll.toFixed(1)} deg)`,
    );
    assert.ok(
      Math.abs(hySum / N) < 2,
      `spd=${spd}: hips yaw biased (${(hySum / N).toFixed(1)} deg)`,
    );
    assert.ok(
      Math.abs(sySum / N) < 2.2,
      `spd=${spd}: spine2 yaw biased (${(sySum / N).toFixed(1)} deg)`,
    );
    assert.ok(
      hdyMax - hdyMin < 5,
      `spd=${spd}: head yaw not stabilized (${(hdyMax - hdyMin).toFixed(1)} deg)`,
    );
  }
  const landMin = (vy0, y0 = 0.05) => {
    const s = spawn(aliGltf);
    for (let k = 0; k < 60; k++) s.step(dt, 0);
    let vy = vy0,
      y = y0,
      air = true,
      minH = 9;
    for (let k = 0; k < 90; k++) {
      if (air) {
        vy -= 16 * dt;
        y += vy * dt;
        if (y <= 0) {
          y = 0;
          vy = 0;
          air = false;
        }
      }
      s.step(dt, 0, air, vy);
      if (!air) minH = Math.min(minH, s.rig.Hips.position.y);
    }
    return minH;
  };
  const hSmall = landMin(-1.0, 0.25),
    hFull = landMin(6.1, 0);
  console.log({
    smallDropHipMin: +hSmall.toFixed(3),
    fullJumpHipMin: +hFull.toFixed(3),
  });
  assert.ok(
    hFull < hSmall - 0.04,
    `full jump landing should compress more than small drop (${hFull} vs ${hSmall})`,
  );
}

// 10. Verify rotated root yaw & all 6 friends' GLBs initialize and run cleanly.
const friendNames = ["Anas", "Saqlain", "Saqib", "Khurram", "Ali", "Sami"];
const friendGltfs = {};
{
  console.log("\n=== 10. ROTATED ROOT & ALL 6 FRIENDS ===");
  const scales = [0.91, 0.95, 0.98, 1.0, 1.02, 1.05];
  for (let i = 0; i < friendNames.length; i++) {
    const name = friendNames[i];
    const g =
      name === "Ali" ? aliGltf : await loadGLB(`public/friends/${name}.glb`);
    friendGltfs[name] = g;
    const s = spawn(g, {
      name,
      bodyScale: scales[i],
      yaw: i * 1.1,
    });
    for (let k = 0; k < 60; k++) s.step(dt, 2.3 + i * 0.5, false, 0, 0.4, 0.1);
    finiteCheck(s.rig, name);
    const lf = s.wpActor(s.rig.LeftFoot);
    assert.ok(lf.y > 0.04, `${name} foot anomaly (${lf.y})`);
  }
  console.log("All 6 friends OK.");
}

// 11. Natural arm mechanics, shoulder symmetry, and supple torso kinematics.
{
  console.log("\n=== 11. ARMS, SHOULDER SYMMETRY & TORSO KINEMATICS ===");
  const measureUpper = (spd) => {
    const s = spawn(aliGltf, { name: "Ali", bodyScale: 1.0 });
    for (let k = 0; k < 120; k++) s.step(dt, spd);
    let tpSum = 0,
      tpMin = 99,
      tpMax = -99;
    let sySum = 0,
      syMin = 99,
      syMax = -99;
    let lhzMin = 9,
      lhzMax = -9,
      rhzMin = 9,
      rhzMax = -9;
    let leMin = 999,
      leMax = 0,
      reMin = 999,
      reMax = 0;
    let maxArmAbd = 0;
    const N = 120;
    for (let k = 0; k < N; k++) {
      s.step(dt, spd);
      const h = s.wpActor(s.rig.Hips);
      const sp2 = s.wpActor(s.rig.Spine2);
      const tv = sp2.clone().sub(h);
      const tp = (Math.atan2(tv.z, tv.y) * 180) / Math.PI;
      tpSum += tp;
      tpMin = Math.min(tpMin, tp);
      tpMax = Math.max(tpMax, tp);

      const ls = s.wpActor(s.rig.LeftArm);
      const rs = s.wpActor(s.rig.RightArm);
      const sy = (Math.atan2(ls.z - rs.z, ls.x - rs.x) * 180) / Math.PI;
      sySum += sy;
      syMin = Math.min(syMin, sy);
      syMax = Math.max(syMax, sy);

      const lf = s.wpActor(s.rig.LeftForeArm);
      const lh = s.wpActor(s.rig.LeftHand);
      const rf = s.wpActor(s.rig.RightForeArm);
      const rh = s.wpActor(s.rig.RightHand);
      lhzMin = Math.min(lhzMin, lh.z);
      lhzMax = Math.max(lhzMax, lh.z);
      rhzMin = Math.min(rhzMin, rh.z);
      rhzMax = Math.max(rhzMax, rh.z);

      const la = jointFlexDeg(ls, lf, lh);
      const ra = jointFlexDeg(rs, rf, rh);
      leMin = Math.min(leMin, la);
      leMax = Math.max(leMax, la);
      reMin = Math.min(reMin, ra);
      reMax = Math.max(reMax, ra);

      const ud = lf.clone().sub(ls).normalize();
      maxArmAbd = Math.max(
        maxArmAbd,
        (Math.asin(T.MathUtils.clamp(ud.x, -1, 1)) * 180) / Math.PI,
      );
    }
    return {
      tpAvg: tpSum / N,
      tpRange: tpMax - tpMin,
      syMean: sySum / N,
      syRange: syMax - syMin,
      lhz: [lhzMin, lhzMax],
      rhz: [rhzMin, rhzMax],
      le: [leMin, leMax],
      re: [reMin, reMax],
      maxArmAbd,
    };
  };

  const paceM = measureUpper(1.76);
  const runM = measureUpper(5.32);
  console.log("pace(1.76):", {
    tpAvg: +paceM.tpAvg.toFixed(1),
    tpRange: +paceM.tpRange.toFixed(1),
    syMean: +paceM.syMean.toFixed(2),
    syRange: +paceM.syRange.toFixed(1),
    le: paceM.le.map((n) => +n.toFixed(1)),
    lhz: paceM.lhz.map((n) => +n.toFixed(3)),
    maxArmAbd: +paceM.maxArmAbd.toFixed(1),
  });
  console.log("sprint(5.32):", {
    tpAvg: +runM.tpAvg.toFixed(1),
    tpRange: +runM.tpRange.toFixed(1),
    syMean: +runM.syMean.toFixed(2),
    syRange: +runM.syRange.toFixed(1),
    le: runM.le.map((n) => +n.toFixed(1)),
    lhz: runM.lhz.map((n) => +n.toFixed(3)),
    maxArmAbd: +runM.maxArmAbd.toFixed(1),
  });

  // Shoulder symmetry (no Mixamo left-shoulder retraction bias).
  assert.ok(
    Math.abs(paceM.syMean) < 1.5,
    `walk shoulder yaw biased (${paceM.syMean.toFixed(2)} deg)`,
  );
  assert.ok(
    Math.abs(runM.syMean) < 1.5,
    `run shoulder yaw biased (${runM.syMean.toFixed(2)} deg)`,
  );
  assert.ok(
    paceM.syRange > 8,
    `walk shoulders too rigid (${paceM.syRange.toFixed(1)} deg)`,
  );
  assert.ok(
    runM.syRange > 15,
    `run shoulders too rigid (${runM.syRange.toFixed(1)} deg)`,
  );

  // Supple torso lean & compliance (not bolt-upright or leaning backward).
  assert.ok(
    paceM.tpAvg > 0.0 && paceM.tpAvg < 5.0,
    `walk torso poise off (${paceM.tpAvg.toFixed(1)} deg)`,
  );
  assert.ok(
    runM.tpAvg > paceM.tpAvg + 6.0 && runM.tpAvg < 14.0,
    `run torso forward lean off (${runM.tpAvg.toFixed(1)} vs ${paceM.tpAvg.toFixed(1)} deg)`,
  );
  assert.ok(
    paceM.tpRange > 1.5 && runM.tpRange > 2.0 && runM.tpRange < 7.0,
    `torso pitch compliance out of natural range (walk=${paceM.tpRange.toFixed(1)}, run=${runM.tpRange.toFixed(1)})`,
  );

  // Natural relaxed walk arms & compact athletic run arms + left/right symmetry.
  assert.ok(
    paceM.le[0] >= 14 && paceM.le[1] >= 34 && paceM.le[1] - paceM.le[0] >= 15,
    `walk elbow too stiff (${paceM.le.map((n) => n.toFixed(1))})`,
  );
  assert.ok(
    paceM.lhz[0] < -0.14 && paceM.lhz[1] > 0.28,
    `walk arm swing unbalanced (${paceM.lhz.map((n) => n.toFixed(3))})`,
  );
  assert.ok(
    runM.le[0] >= 60 && runM.le[1] >= 100 && runM.le[1] - runM.le[0] >= 28,
    `run elbow range off (${runM.le.map((n) => n.toFixed(1))})`,
  );
  assert.ok(
    runM.lhz[0] < -0.16 && runM.lhz[1] < 0.46,
    `run arm reach unbalanced (${runM.lhz.map((n) => n.toFixed(3))})`,
  );
  assert.ok(
    runM.maxArmAbd < 11.5,
    `run arm flares too wide (${runM.maxArmAbd.toFixed(1)} deg)`,
  );
  assert.ok(
    Math.abs(paceM.lhz[1] - paceM.lhz[0] - (paceM.rhz[1] - paceM.rhz[0])) <
      0.03,
    "walk L/R arm swing asymmetric",
  );
  assert.ok(
    Math.abs(runM.lhz[1] - runM.lhz[0] - (runM.rhz[1] - runM.rhz[0])) < 0.03,
    "run L/R arm swing asymmetric",
  );
  assert.ok(
    Math.abs(paceM.le[1] - paceM.re[1]) < 2.0 &&
      Math.abs(runM.le[1] - runM.re[1]) < 2.0,
    "L/R elbow flexion asymmetric",
  );
}

// 12. Multi-speed transition continuity for hands, torso, and grounded feet.
{
  console.log("\n=== 12. MULTI-SPEED TRANSITION CONTINUITY ===");
  const s = spawn(aliGltf, { name: "Ali", bodyScale: 1.0 });
  let spd = 0,
    prevLH = null,
    prevRH = null,
    prevSp2 = null,
    prevLF = null;
  let maxStartH = 0,
    maxStopH = 0,
    maxTransH = 0,
    maxSp2 = 0,
    maxLF = 0,
    minFy = 9;
  for (let k = 0; k < 540; k++) {
    const t = k * dt;
    const target =
      t < 0.5
        ? 0
        : t < 1.5
          ? 1.2
          : t < 2.8
            ? 1.76
            : t < 4.0
              ? 2.3
              : t < 5.5
                ? 5.32
                : t < 7.0
                  ? 1.76
                  : 0;
    spd = T.MathUtils.damp(spd, target, 10, dt);
    s.step(dt, spd);
    finiteCheck(s.rig, "multi_transition");
    const lh = s.wpActor(s.rig.LeftHand);
    const rh = s.wpActor(s.rig.RightHand);
    const sp2 = s.wpActor(s.rig.Spine2);
    const lf = s.wpActor(s.rig.LeftFoot);
    const rf = s.wpActor(s.rig.RightFoot);
    minFy = Math.min(minFy, lf.y, rf.y);
    if (prevLH) {
      const dh = Math.max(lh.distanceTo(prevLH), rh.distanceTo(prevRH));
      maxTransH = Math.max(maxTransH, dh);
      if (t >= 0.5 && t < 1.5) maxStartH = Math.max(maxStartH, dh);
      if (t >= 7.0) maxStopH = Math.max(maxStopH, dh);
      maxSp2 = Math.max(maxSp2, sp2.distanceTo(prevSp2));
      maxLF = Math.max(maxLF, lf.distanceTo(prevLF));
    }
    prevLH = lh;
    prevRH = rh;
    prevSp2 = sp2;
    prevLF = lf;
  }
  console.log({
    maxStartHand: +maxStartH.toFixed(4),
    maxStopHand: +maxStopH.toFixed(4),
    maxAllHand: +maxTransH.toFixed(4),
    maxSpine2: +maxSp2.toFixed(4),
    maxLF: +maxLF.toFixed(4),
    minFy: +minFy.toFixed(3),
  });
  assert.ok(maxStartH < 0.05, `idle->walk hand pop (${maxStartH.toFixed(4)})`);
  assert.ok(maxStopH < 0.06, `walk->idle hand pop (${maxStopH.toFixed(4)})`);
  assert.ok(maxTransH < 0.13, `walk<->run hand pop (${maxTransH.toFixed(4)})`);
  assert.ok(maxSp2 < 0.045, `transition torso pop (${maxSp2.toFixed(4)})`);
  assert.ok(maxLF < 0.14, `transition foot pop (${maxLF.toFixed(4)})`);
  assert.ok(minFy >= 0.095, `transition foot sank (${minFy.toFixed(3)})`);
}

// 13. Unique subtle personal movement per friend + determinism + grounding + picker fallback.
{
  console.log("\n=== 13. PER-FRIEND PERSONAL MOVEMENT & DETERMINISM ===");
  const sampleFriend = (name, { detached = false } = {}) => {
    const g = friendGltfs[name];
    // When detached, root.name is "" and actor.name is "Scene" before locomotion(),
    // mirroring characterPicker's standalone actor clones.
    const s = spawn(g, {
      name: detached ? "" : name,
      bodyScale: 1.0,
    });
    const measure = (spd) => {
      for (let k = 0; k < 120; k++) s.step(dt, spd);
      let contacts = 0,
        tpSum = 0,
        hyMin = 9,
        hyMax = -9,
        hxMax = 0,
        lhzMin = 9,
        lhzMax = -9,
        lhxMax = -9,
        elbSum = 0,
        minFy = 9,
        minSoleY = 9,
        minKnee = 999,
        slipSum = 0,
        slipN = 0,
        prevWZ = null;
      const N = 180;
      for (let k = 0; k < N; k++) {
        if (s.step(dt, spd)) contacts++;
        finiteCheck(s.rig, `${name}_${spd}`);
        const h = s.wpActor(s.rig.Hips);
        const sp2 = s.wpActor(s.rig.Spine2);
        const tv = sp2.clone().sub(h);
        tpSum += (Math.atan2(tv.z, tv.y) * 180) / Math.PI;
        hyMin = Math.min(hyMin, s.rig.Hips.position.y);
        hyMax = Math.max(hyMax, s.rig.Hips.position.y);
        hxMax = Math.max(hxMax, Math.abs(s.rig.Hips.position.x));

        const ls = s.wpActor(s.rig.LeftArm);
        const le = s.wpActor(s.rig.LeftForeArm);
        const lh = s.wpActor(s.rig.LeftHand);
        elbSum += jointFlexDeg(ls, le, lh);
        lhzMin = Math.min(lhzMin, lh.z);
        lhzMax = Math.max(lhzMax, lh.z);
        lhxMax = Math.max(lhxMax, lh.x);

        const lf = s.wpActor(s.rig.LeftFoot);
        const lt = s.wpActor(s.rig.LeftToeBase);
        const rf = s.wpActor(s.rig.RightFoot);
        const lk = s.wpActor(s.rig.LeftLeg);
        const lu = s.wpActor(s.rig.LeftUpLeg);
        minFy = Math.min(minFy, lf.y, rf.y);
        minKnee = Math.min(minKnee, jointFlexDeg(lu, lk, lf));

        const fv = lt.clone().sub(lf);
        const pitch =
          Math.atan2(fv.y, Math.hypot(fv.x, fv.z)) -
          Math.atan2(-0.0992, Math.hypot(0.0341, 0.1338));
        const yHeel = lf.y - 0.1016 * Math.cos(pitch) - 0.08 * Math.sin(pitch);
        const yBall = lf.y - 0.1016 * Math.cos(pitch) + 0.134 * Math.sin(pitch);
        const yTip = lf.y - 0.1016 * Math.cos(pitch) + 0.198 * Math.sin(pitch);
        minSoleY = Math.min(minSoleY, yHeel, yBall, yTip);

        const wLF = s.wpWorld(s.rig.LeftFoot);
        const flat = Math.abs(pitch) < 0.015 && Math.abs(lf.y - 0.1016) < 0.004;
        if (spd > 0 && prevWZ !== null && flat) {
          slipSum += Math.abs((wLF.z - prevWZ) / dt - spd);
          slipN++;
        }
        prevWZ = flat ? wLF.z : null;
      }
      return {
        contacts,
        tpAvg: tpSum / N,
        bob: hyMax - hyMin,
        sway: hxMax,
        elbAvg: elbSum / N,
        armSpan: lhzMax - lhzMin,
        lhxMax,
        minFy,
        minSoleY,
        minKnee,
        slipAvg: slipN ? slipSum / slipN : 0,
        endHand: s.wpActor(s.rig.LeftHand).toArray(),
      };
    };

    const idle = measure(0);
    const walk = measure(1.76);
    const run = measure(5.32);
    return { name, idle, walk, run };
  };

  const results = friendNames.map((n) => sampleFriend(n));
  for (const r of results) {
    console.log(
      `${r.name.padEnd(8)} walk(tp=${r.walk.tpAvg.toFixed(1)} elb=${r.walk.elbAvg.toFixed(1)} ` +
        `span=${r.walk.armSpan.toFixed(3)} sway=${(r.walk.sway * 1000).toFixed(1)}mm bob=${(r.walk.bob * 1000).toFixed(1)}mm ` +
        `slip=${r.walk.slipAvg.toFixed(3)}) run(tp=${r.run.tpAvg.toFixed(1)} elb=${r.run.elbAvg.toFixed(1)} bob=${(r.run.bob * 1000).toFixed(1)}mm)`,
    );
    for (const [mode, m] of [
      ["idle", r.idle],
      ["walk", r.walk],
      ["run", r.run],
    ]) {
      assert.ok(
        m.minSoleY >= -0.015,
        `${r.name} ${mode}: sole penetrated (${m.minSoleY.toFixed(4)})`,
      );
      assert.ok(
        m.minFy >= 0.095,
        `${r.name} ${mode}: ankle dipped (${m.minFy.toFixed(3)})`,
      );
      assert.ok(
        m.minKnee >= 6.5,
        `${r.name} ${mode}: knee locked (${m.minKnee.toFixed(1)})`,
      );
      if (mode !== "idle") {
        assert.ok(
          m.slipAvg < 0.08,
          `${r.name} ${mode}: excessive slip (${m.slipAvg.toFixed(3)})`,
        );
      }
    }
  }

  // Pairwise uniqueness: every pair of friends must have a distinct movement signature.
  const feat = (r) => [
    r.walk.tpAvg / 1.5,
    r.walk.elbAvg / 5.0,
    r.walk.armSpan / 0.06,
    r.walk.sway / 0.004,
    r.walk.bob / 0.008,
    r.walk.lhxMax / 0.02,
    r.run.bob / 0.015,
  ];
  let minPairDist = Infinity;
  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const a = feat(results[i]),
        b = feat(results[j]);
      const d = Math.hypot(...a.map((v, k) => v - b[k]));
      minPairDist = Math.min(minPairDist, d);
      assert.ok(
        d > 0.35,
        `friends ${results[i].name} and ${results[j].name} too similar (dist=${d.toFixed(3)})`,
      );
    }
  }

  // Subtlety bounds: differences stay realistic and non-caricatured.
  const spread = (arr) => Math.max(...arr) - Math.min(...arr);
  const tpSpread = spread(results.map((r) => r.walk.tpAvg));
  const elbSpread = spread(results.map((r) => r.walk.elbAvg));
  const swaySpread = spread(results.map((r) => r.walk.sway));
  console.log({
    minPairDist: +minPairDist.toFixed(3),
    walkTpSpreadDeg: +tpSpread.toFixed(2),
    walkElbSpreadDeg: +elbSpread.toFixed(2),
    walkSwaySpreadMm: +(swaySpread * 1000).toFixed(1),
  });
  assert.ok(
    tpSpread > 0.5 && tpSpread < 3.5,
    `posture spread out of subtle bounds (${tpSpread.toFixed(2)} deg)`,
  );
  assert.ok(
    elbSpread > 3.5 && elbSpread < 12.0,
    `elbow spread out of subtle bounds (${elbSpread.toFixed(2)} deg)`,
  );
  assert.ok(
    swaySpread > 0.002 && swaySpread < 0.01,
    `sway spread out of subtle bounds (${(swaySpread * 1000).toFixed(1)} mm)`,
  );

  // Strict determinism: repeated identical runs match to machine tolerance.
  const a1 = sampleFriend("Khurram");
  const a2 = sampleFriend("Khurram");
  const detErr = Math.hypot(
    a1.walk.endHand[0] - a2.walk.endHand[0],
    a1.walk.endHand[1] - a2.walk.endHand[1],
    a1.walk.endHand[2] - a2.walk.endHand[2],
  );
  assert.ok(detErr < 1e-6, `non-deterministic gait (${detErr})`);

  // Detached (characterPicker) fallback still differentiates friends cleanly.
  const pAnas = sampleFriend("Anas", { detached: true });
  const pSami = sampleFriend("Sami", { detached: true });
  const detachedDiff = Math.hypot(
    ...feat(pAnas).map((v, k) => v - feat(pSami)[k]),
  );
  assert.ok(
    detachedDiff > 0.15,
    `detached picker friends failed to differentiate (${detachedDiff.toFixed(3)})`,
  );
}

console.log("\nALL GAIT TESTS PASSED.");
