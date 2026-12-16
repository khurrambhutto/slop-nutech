import * as T from "three";
// Per-person pattern measurements in bind space. Only overall height is
// applied at runtime, so it cannot change the skeleton's relative proportions.
export const cuts = [
  // shoulder spacing, chest, depth, waist, sleeve radius, jeans, head width, collar
  [0.916, 0.927, 0.92, 0.925, 0.925, 1.0, 1.054, 0.03], // Saqlain
  [0.896, 0.918, 0.946, 0.938, 0.935, 0.97, 1.084, 0.016], // Khurram
  [0.928, 0.927, 0.936, 0.924, 0.925, 1.08, 1.043, 0.028], // Ali
  [0.962, 0.982, 0.985, 0.978, 0.99, 1.08, 1.099, 0.034], // Anas
  [0.942, 0.962, 0.952, 0.978, 0.942, 1.012, 1.052, 0.03], // Sami
  [0.868, 0.884, 0.9, 0.858, 0.885, 0.941, 1.074, 0.028], // Saqib
].map(([arm, chest, depth, waist, sleeve, leg, head, dip]) => ({
  arm,
  chest,
  depth,
  waist,
  sleeve,
  leg,
  head,
  dip,
}));

export function refitBindPose(node, cut) {
  const skin = node("Body").getSkin(),
    joints = skin.listJoints(),
    bind = skin.getInverseBindMatrices();
  const offsets = joints.map(() => new T.Vector3());
  for (const side of ["Left", "Right"]) {
    const joint = node("mixamorig:" + side + "Arm");
    const before = new T.Vector3(...joint.getWorldTranslation());
    const tr = joint.getTranslation().slice();
    tr[0] *= cut.arm;
    joint.setTranslation(tr);
    const d = new T.Vector3(...joint.getWorldTranslation()).sub(before);
    function move(j) {
      const k = joints.indexOf(j);
      if (k >= 0) {
        offsets[k] = d;
        const m = new T.Matrix4().fromArray(bind.getElement(k, []));
        m.multiply(new T.Matrix4().makeTranslation(-d.x, -d.y, -d.z));
        bind.setElement(k, m.toArray());
      }
      j.listChildren().forEach(move);
    }
    move(joint);
  }
  for (const obj of ["Body", "Outfit_original", "Skin_original"])
    for (const p of node(obj).getMesh().listPrimitives()) {
      const pos = p.getAttribute("POSITION").getArray();
      const indices = p.getAttribute("JOINTS_0"),
        weights = p.getAttribute("WEIGHTS_0");
      for (let k = 0; k < pos.length / 3; k++) {
        const j = k * 3;
        if (obj === "Body") {
          const h = T.MathUtils.smoothstep(pos[j + 1], 1.495, 1.574);
          pos[j] *= 1 + (cut.head - 1) * h;
          pos[j + 1] += h * ((pos[j + 1] - 1.66) * 0.039 - 0.015);
          pos[j + 2] *= 1 + 0.032 * h;
        } else {
          const ids = indices.getElement(k, []),
            w = weights.getElement(k, []);
          for (let l = 0; l < 4; l++)
            if (w[l]) {
              const d = offsets[ids[l]];
              pos[j] += d.x * w[l];
              pos[j + 1] += d.y * w[l];
              pos[j + 2] += d.z * w[l];
            }
        }
      }
    }
}
