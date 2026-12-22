import * as T from "three";

// Small eye and expression changes on the original facial skeleton. All offsets
// use the neutral bind pose, so pausing or switching cannot accumulate edits.
export function expression(actor, name) {
  const bones = {};
  actor.traverse((b) => {
    if (b.isBone) bones[b.name.replace(/[ :_]/g, "")] = b;
  });
  const rootQ = actor.getWorldQuaternion(new T.Quaternion());
  function shift(key, x, y, z) {
    const joint = bones[key];
    if (!joint) return () => {};
    const offset = new T.Vector3(x, y, z)
      .multiplyScalar(actor.scale.y)
      .applyQuaternion(rootQ)
      .applyQuaternion(
        joint.parent.getWorldQuaternion(new T.Quaternion()).invert(),
      )
      .divide(joint.parent.getWorldScale(new T.Vector3()));
    const rest = joint.position.clone();
    return (amount) =>
      joint.position.copy(rest).addScaledVector(offset, amount);
  }
  let seed =
    Array.from(name).reduce((a, b) => a * 33 + b.codePointAt(0), 17) >>> 0;
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const pair = ["L", "R"].map((s, i) => {
    const key = "Bip01" + s;
    const blinkTop = shift(key + "EyeBlinkTop", 0, -0.0135, 0.0025);
    const blinkBottom = shift(key + "EyeBlinkBottom", 0, 0.009, 0.002);
    const temple = shift(key + "OuterEyebrow", 0, 0.0017, 0);
    const cheek = shift(key + "Cheek", 0, 0.0018, 0.0007);
    const smile = shift(
      key + "MouthCorner",
      i ? -0.002 : 0.002,
      0.0022,
      -0.0007,
    );
    const eye = shift(
      "mixamorig" + (i ? "Right" : "Left") + "Eye",
      0.002,
      0,
      0,
    );
    return (close, focus, warmth, raise) => {
      blinkTop(close);
      blinkBottom(close);
      eye(focus);
      cheek(warmth);
      smile(warmth);
      temple(raise * (i ? 0.57 : 1));
    };
  });
  let clock = random() * 7,
    nextBlink = clock + 1.4 + random() * 3.2,
    look = 0,
    goal = 0,
    nextLook = clock + 1 + random() * 1.8;
  return (dt, speed) => {
    clock += dt;
    if (clock > nextBlink + 0.208) nextBlink = clock + 2.75 + random() * 3.9;
    if (clock > nextLook) {
      goal = (random() - 0.5) * 1.4;
      nextLook = clock + 0.85 + 1.95 * random();
    }
    const t = clock - nextBlink;
    const close =
      T.MathUtils.smoothstep(t, 0, 0.068) *
      (1 - T.MathUtils.smoothstep(t, 0.083, 0.201));
    const calm = 1 - T.MathUtils.smoothstep(speed, 0.3, 3);
    look = T.MathUtils.damp(look, goal * calm, 29, dt);
    const warmth =
      calm *
      (0.31 + 0.51 * Math.sin(clock * 0.84) + 0.18 * Math.cos(clock * 2.05));
    for (const apply of pair)
      apply(close, look, warmth, calm * Math.sin(clock * 1.46));
  };
}
