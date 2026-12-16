import { identity, complexionShade } from "./identity.mjs";
import { anasBeard } from "./anas-beard.mjs";
import { groom, styleHair } from "./groom.mjs";
import { complexion } from "./complexion.mjs";
import { displacement } from "./fit.mjs";
import * as T from "three";
import sharp from "sharp";

// Distances in mm in the Rocketbox bind pose. Parameters control individual
// facial proportions, rather than scaling the whole head with the body.
const profiles = [
  // temple jaw chin eye spacing nose width bridge depth smile lip width brow tint
  [1.0, 0.977, 1.003, 1.013, 1.083, 1, 1.95, 1.16, 0.5, [1.053, 1.047, 1.052]],
  [1.012, 1.029, 0.999, 0.982, 1.053, 5, 1.2, 0.86, 0.94, [0.909, 0.899, 0.87]],
  [
    1.027,
    1.04,
    0.982,
    1.032,
    1.095,
    3,
    1.25,
    1.023,
    0.45,
    [0.902, 0.861, 0.85],
  ],
  [1.025, 1.088, 0.951, 1.013, 1.173, 4.8, 3.65, 1.22, 1.1, [1, 0.932, 0.927]],
  [1.025, 1.044, 1.014, 1.039, 0.941, 1, 2, 0.92, -0.22, [0.96, 0.901, 0.875]],
  [
    0.996,
    0.963,
    1.012,
    0.98,
    1.011,
    4.25,
    2.75,
    1.126,
    0.2,
    [1.05, 0.983, 0.942],
  ],
];
const { sin, cos, abs, exp, PI, max, min, sqrt } = Math;
const gauss = (t) => exp(-t * t);
const clamp = (x) => max(0, min(1, x));
function smooth(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const mix = (a, b, t) => a + (b - a) * t;
function warp(i, x, y, z) {
  const [temple, jaw, chin, eyes, nose, bridge, smile, lips, brow] =
    profiles[i];
  const u = abs(x),
    s = Math.sign(x);
  const f = smooth((z - 31) / 59),
    lower = smooth((1676 - y) / 94),
    neck = smooth((y - 1518) / 50);
  const eye = gauss((y - 1686) / 20) * gauss((u - 32) / 24);
  const cheek = gauss((y - 1654) / 24) * gauss((u - 46) / 21);
  const mouth = gauss((y - 1613) / 22) * gauss(x / 39);
  const noseZone = gauss((y - 1645) / 22) * gauss(x / 18);
  const corner = gauss((y - 1612) / 26) * gauss((u - 27) / 18);
  const width = mix(temple, jaw, lower) * neck + (1 - neck) * 0.91;
  let X = x * width;
  X +=
    f *
    (x * (nose - 1) * noseZone +
      x * (lips - width) * mouth +
      s * (eyes - temple) * 31 * eye);
  X += s * f * cheek * [0.7, -1.6, 0.25, 2.3, 2.2, 2.95][i];
  let Y = y + (y - 1678) * (chin - 1) * lower * neck;
  Y +=
    f *
    (smile * corner +
      (0.6 + 0.83 * smile) * cheek * 0.49 +
      brow * gauss((y - 1705) / 12) * gauss((u - 29) / 23));
  Y += f * (y - 1685) * eye * [0.056, 0.067, -0.006, 0.042, 0.043, 0.051][i];
  Y -= f * noseZone * [0.4, 1.1, 0.8, -0.3, 0, 2][i];
  let Z =
    z +
    f *
      (bridge * gauss((y - 1656) / 30) * gauss(x / 12) +
        cheek * [0.45, -1, 0.3, 1.8, 1, 1][i] +
        lower * gauss(x / 32) * [-2, 0.6, 0.3, 3, -2, 1][i] -
        corner * smile * 0.36);
  // Narrow the area below the jaw and make the neck enter the collar.
  if (y < 1560) {
    let t = smooth((1560 - y) / 49);
    X *= 1 - 0.05 * t;
    Z -= t * 4;
    Y -= t * 21;
  }
  // Soften the lower eyelids and raise the cheeks with the smile.
  const lid = gauss((u - 31) / 16) * gauss((y - 1676) / 6) * f;
  Y += lid * smile * 0.21;
  if (i === 5 || i === 2) {
    const length = i === 5 ? 6 : 1;
    const d = smooth((1616 - y) / 51) * smooth((z - 18) / 46);
    Y -= length * d;
    Z += length * 0.4 * d;
  }
  // Blend the regularised 3D fit with the hand-shaped profile and jaw.
  const d = displacement(i, x, y, z);
  const side = displacement(i, -x, y, z);
  const w = f * (1 - 0.38 * lower);
  // Suppress horizontal drift from off-centre photos, keeping some asymmetry.
  const widthFit = mix(
    w,
    smooth((z - 10) / 49) * (1 - 0.2 * lower),
    i === 4 ? 0.1 : 0.23,
  );
  X += widthFit * (d[0] * 0.581 - side[0] * 0.454);
  Y += w * (d[1] * 0.82 + side[1] * 0.21);
  Z += w * d[2] * 1.1;
  // Extend the open edge at the nape inside the shirt.
  Y +=
    f * gauss((y - 1614) / 11) * gauss(x / 29) * [1.4, 1, 2.7, 0.1, 0, 1.3][i];
  X +=
    s *
    f *
    gauss((y - 1645) / 13) *
    gauss((u - 16) / 9) *
    [1.08, 0.32, 0.64, 2.41, 0.08, 1.12][i];
  Z -= f * gauss((y - 1644) / 19) * gauss(x / 11) * [3, 1.4, 4.2, 5.4, 1, 2][i];
  const nape = smooth((1584 - y) / 37) * smooth((58 - z) / 64);
  Y -= nape * 67;
  Z += nape * 7;

  const scalp = smooth((-z - 24) / 54) * smooth((y - 1620) / 70);
  Z += scalp * [4.4, 7.5, 3.9, 5.2, 0, 2.3][i];
  const upperFace = f * gauss((y - 1709) / 41) * gauss(x / 64);
  Y += upperFace * [-0.85, 1.6, 0.95, -1.12, 1.4, 0.42][i];
  Z +=
    upperFace *
    smooth((y - 1688) / 47) *
    [-1.3, 1.64, -0.4, 1.2, 1.75, -2.15][i];
  // Forehead, cheekbone, mandibular angle and chin in profile.
  const malar = gauss((u - 49) / 19) * gauss((y - 1659) / 30);
  const mandible =
    gauss((y - 1592) / 34) * smooth((u - 13) / 32) * smooth((z - 12) / 56);
  X +=
    s *
    (malar * [1.7, -1.5, 1, 3, 2, 3][i] +
      mandible * [1, 2.3, 1.7, 3.2, 1.8, 1.2][i]);
  Y += f * gauss((y - 1566) / 24) * gauss(x / 28) * [2, 3, 2, 2, 0, 1][i];
  Z += f * gauss((y - 1578) / 28) * gauss(x / 27) * [-1, -1, 0.5, 1, 0, 3][i];
  const lidFold = gauss((u - 34) / 18) * gauss((y - 1687) / 11);
  Y +=
    f * lidFold * (y - 1685) * [-0.083, -0.15, -0.06, 0.045, -0.057, -0.03][i];
  Y +=
    f *
    gauss((u - 41) / 22) *
    gauss((y - 1686) / 15) *
    (u - 30) *
    [0.032, 0.008, 0.007, -0.023, 0.055, 0.051][i];
  // Preserve the slight one-sided smile and brow lift in the references.
  Y +=
    s *
    f *
    (corner * [0.85, -0.35, 0.24, 1.1, 0.15, -1.55][i] +
      gauss((y - 1704) / 15) *
        gauss((u - 32) / 22) *
        [-0.77, 0.46, 1.05, -1.22, -1.64, 0.93][i]);
  Z +=
    f *
    gauss((y - 1699) / 11) *
    gauss((u - 31) / 28) *
    [1.1, 1.7, 2.1, 0.2, 2.8, 0.45][i];

  if (y < 1600 && z < 60) X *= 1 - 0.07 * smooth((1600 - y) / 60);

  // Independent lower-face length and silhouette. Preserve movement of the
  // lips and cheeks by deforming their full cross-sections together.
  const chinPad = gauss((y - 1580) / 29) * smooth((z - 29) / 42);
  const orbital = gauss((y - 1685) / 17) * gauss((u - 32) / 24) * f;
  const outerJaw =
    gauss((y - 1605) / 42) * smooth((z - 9) / 54) * smooth(u / 34);
  X +=
    s *
    (outerJaw * [3.6, 3.9, 1.4, 1.4, 1.5, -1.3][i] +
      chinPad * smooth(u / 24) * [2.6, 1.3, 2.3, 1, 1, 0.8][i]);
  Y += chinPad * [1.8, -1.5, 2.4, 0, 1, -1.8][i];
  Y +=
    orbital *
    ((y - 1685) * [-0.005, -0.02, 0.16, 0.08, 0.02, 0.085][i] +
      (u - 30) * [-0.047, 0.022, 0.023, -0.045, 0.031, -0.025][i]);
  const upperLip = gauss((y - 1620) / 17) * gauss(x / 37) * f;
  Y += upperLip * [0.4, 2.4, -1.3, 1.5, 0, -0.7][i];
  Z += upperLip * [0.5, 2.6, 1.1, 1, 0, -0.5][i];
  Z +=
    f *
    gauss((y - 1651) / 14) *
    gauss(x / 18) *
    [-1.4, 1.7, 1.1, -2, 0, 2.1][i];
  X += s * cheek * f * [1.5, 0.8, 1, 1.7, 0.9, -0.9][i];
  return identity(i, x, y, z, X, Y, Z);
}
function facialHair(i, x, y, z) {
  const u = abs(x);
  const lip =
    gauss((y - (1626.5 - 0.013 * u * u)) / [3.1, 3.7, 4.8, 6, 4.4, 4.3][i]) *
    smooth((36 - u) / 9) *
    smooth((z - 98) / 12);
  const border =
    1597 +
    u * 0.723 +
    0.002 * u * u +
    14 * smooth((u - 56) / 14) -
    7 * gauss((u - 18) / 14);
  const edge =
    smooth((border - y) / 16) *
    smooth((z - 15) / 22) *
    smooth((y - 1545) / 20) *
    smooth((y - 1520 - (115 - z) * 0.93) / 15);
  const soul = gauss(x / 13) * gauss((y - 1595) / 6);
  return clamp(
    edge * [0.425, 0.55, 0.91, 0.98, 0.76, 1.0][i] +
      lip * [0.76, 0.77, 0.94, 0.982, 0.9, 0.928][i] +
      soul * 0.76,
  );
}

// Keep the native mouth cavity, eye globes, skin detail and facial joints.
// Subdivide the lower face for per-vertex stubble and smooth cheek transitions.
function reshape({ i, base, doc, buffer, random }) {
  const src = (key) => base.getAttribute(key);
  const idx = base.getIndices().getArray();
  const cache = new Map(),
    out = [],
    index = [];
  function add(k) {
    if (cache.has(k)) return cache.get(k);
    const vec = (key) => src(key).getElement(k, []);
    const v = {
      p: vec("POSITION").map((n) => n * 1000),
      n: vec("NORMAL"),
      uv: vec("TEXCOORD_0"),
      j: vec("JOINTS_0"),
      w: vec("WEIGHTS_0"),
    };
    out.push(v);
    cache.set(k, out.length - 1);
    return out.length - 1;
  }
  function middle(a, b) {
    const key = min(a, b) + ":" + max(a, b);
    if (cache.has(key)) return cache.get(key);
    let A = out[a],
      B = out[b];
    const avg = (k) => A[k].map((v, j) => (v + B[k][j]) / 2);
    const weights = new Map();
    for (const v of [A, B])
      v.j.forEach((j, k) =>
        weights.set(j, (weights.get(j) || 0) + v.w[k] * 0.5),
      );
    let pairs = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
    while (pairs.length < 4) pairs.push([0, 0]);
    const sum = pairs.reduce((t, p) => t + p[1], 0);
    const n = new T.Vector3(...avg("n")).normalize().toArray();
    out.push({
      p: avg("p"),
      uv: avg("uv"),
      n,
      j: pairs.map((p) => p[0]),
      w: pairs.map((p) => p[1] / sum),
    });
    cache.set(key, out.length - 1);
    return out.length - 1;
  }
  function split(a, b, c, level) {
    if (!level) {
      index.push(a, b, c);
      return;
    }
    const e = middle(a, b),
      f = middle(b, c),
      g = middle(c, a);
    split(a, e, g, level - 1);
    split(e, b, f, level - 1);
    split(f, c, g, level - 1);
    split(e, f, g, level - 1);
  }
  for (let k = 0; k < idx.length; k += 3) {
    const ids = [idx[k], idx[k + 1], idx[k + 2]].map(add);
    const [x, y, z] = out[ids[0]].p;
    split(...ids, 1);
  }
  const tone = profiles[i][9];
  for (let v of out) {
    let [x, y, z] = v.p;
    const isSkin = v.uv[1] < 0.75;
    const beard = isSkin ? facialHair(i, x, y, z) : 0;
    const t = beard * (0.326 + 0.063 * random());
    const lips =
      gauss((y - 1613) / 8.9) * gauss(x / 26) * smooth((z - 103) / 16);
    const blush = gauss((y - 1650) / 18) * gauss((abs(x) - 42) / 21);
    const eye = gauss((y - 1685) / 16) * gauss((abs(x) - 32) / 19);
    const soft = gauss((y - 1647) / 43) * gauss(x / 48);
    const skin = tone.map(
      (c, q) =>
        c *
        (1 +
          blush * [0.057, -0.034, -0.04][q] +
          soft * 0.046 -
          eye * 0.026 -
          lips * [0.05, 0.128, 0.08][q]),
    );
    v.col = isSkin
      ? skin.map((c, q) => mix(c, [0.052, 0.053, 0.067][q], t))
      : [1.02, 1, 1];

    if (z < 0 && y > 1600 && i !== 4) {
      const hairline =
        smooth((y - 1600 - abs(x) * 0.69) / 28) * smooth((-z - 22) / 42);
      v.col = v.col.map((c, k) => c * (1 - hairline * [0.54, 0.49, 0.4][k]));
    }

    if (isSkin) {
      const toneAdjust = complexionShade(i, x, y, z);
      v.col = v.col.map((c, k) => c * toneAdjust[k]);
    }
    v.bind = v.p;
    v.p = warp(i, x, y, z).map((a) => a * 0.001);
  }

  // Transform shading normals with the surface. Keep the authored soft
  // normal across UV seams by applying the rotation of the local triangles.
  const before = out.map(() => new T.Vector3()),
    after = out.map(() => new T.Vector3());
  for (let k = 0; k < index.length; k += 3) {
    const ids = index.slice(k, k + 3);
    const face = (key) => {
      const [a, b, c] = ids.map((j) => new T.Vector3(...out[j][key]));
      return b.sub(a).cross(c.sub(a));
    };
    const n = face("bind"),
      changed = face("p");
    for (const j of ids) {
      before[j].add(n);
      after[j].add(changed);
    }
  }
  out.forEach((v, j) => {
    const delta = new T.Quaternion().setFromUnitVectors(
      before[j].normalize(),
      after[j].normalize(),
    );
    if (delta.w > 0.92)
      v.n = new T.Vector3(...v.n).applyQuaternion(delta).normalize().toArray();
  });
  const acc = (type, arr) =>
    doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  for (const [attr, key, type] of [
    ["POSITION", "p", "VEC3"],
    ["NORMAL", "n", "VEC3"],
    ["TEXCOORD_0", "uv", "VEC2"],
    ["COLOR_0", "col", "VEC3"],
    ["WEIGHTS_0", "w", "VEC4"],
    ["JOINTS_0", "j", "VEC4"],
  ]) {
    const ArrayType = key === "j" ? Uint8Array : Float32Array;
    base.setAttribute(
      attr,
      acc(type, new ArrayType(out.flatMap((v) => v[key]))),
    );
  }
  base.setIndices(acc("SCALAR", new Uint16Array(index)));
  return { out, index };
}

export async function sculptHead({
  i,
  base,
  doc,
  buffer,
  grid,
  shade,
  sweep,
  ball,
  vertexCount,
}) {
  // Generate strand colour in the orientation of the swept locks. The
  // untextured region of the swatch is shared by eyewear, mask and neck.
  const uv = [];
  function strandUV(start, cols, rows, repeat, offset = 0) {
    while (uv.length < start * 2) uv.push(0.5, 0.97);
    for (let row = 0; row <= rows; row++)
      for (let col = 0; col <= cols; col++)
        uv.push(offset + (repeat * col) / cols, 0.02 + (0.86 * row) / rows);
  }
  let seed = 595 + i;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  await complexion(base, i);
  const { out, index } = reshape({ i, base, doc, buffer, random });
  const xyz = (p) => p.map((n) => n * 0.001);
  const tube = (points, r, c, n = 14, sides = 7) =>
    sweep(
      c,
      points.map(xyz),
      typeof r === "function" ? (v) => r(v) / 1000 : r / 1000,
      "Head",
      n,
      sides,
    );
  const sphere = (p, dim, c, rot) => ball(c, xyz(p), xyz(dim), rot, "Head", 12);
  const hair = [0x423734, 0x363133, 0x343035, 0x352e2e, 0x352e2c, 0x332e30][i];
  const width = profiles[i][0];
  // Overlapping tapered sections with a broken edge, a soft specular ridge
  // and independent fine flyaways. The root-to-tip paths follow each part.
  function tuft(points, r, depth, style = 0) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
    );
    const n = 12,
      frame = curve.computeFrenetFrames(n, false);
    let axis = new T.Vector3(...points[1])
      .sub(new T.Vector3(0, 1706, 6))
      .normalize();
    const start = frame.tangents[0];
    axis.addScaledVector(start, -axis.dot(start)).normalize();
    const theta = Math.atan2(
      axis.dot(frame.binormals[0]),
      axis.dot(frame.normals[0]),
    );
    const phase = random() * PI * 2,
      k = 0.91 + random() * 0.22;
    const radius = (t) =>
      0.023 + Math.pow(max(0, sin(t * PI)), 0.57) * (0.95 + 0.17 * cos(t * PI));
    function point(t, a, scale = 1) {
      const j = Math.round(t * n),
        normal = frame.normals[j],
        bin = frame.binormals[j];
      const w = a + 0.31 * sin(5 * t + phase);
      let A = cos(w) * depth * radius(t) * scale,
        B = sin(w) * r * radius(t) * scale;
      const p = curve
        .getPointAt(t)
        .addScaledVector(normal, A * cos(theta) - B * sin(theta))
        .addScaledVector(bin, A * sin(theta) + B * cos(theta));
      return p.toArray();
    }
    strandUV(vertexCount(), 12, n, 0.215, random());
    grid(
      12,
      n,
      hair,
      (a, t) => {
        const groove = 0.972 + 0.028 * cos(a * 6 + phase + t * 2.6);
        return [
          ...xyz(point(t, a, groove)),
          "Head",
          shade(
            hair,
            k *
              (0.51 + 0.6 * groove) *
              (0.81 + 0.17 * sin(PI * t)) *
              (1 + 0.15 * cos(a * 5 + phase)),
          ),
        ];
      },
      true,
    );
    if (style > 0)
      for (let h = 0; h < style + 1; h++) {
        const angle = -1.74 + 3.48 * random(),
          fiber = [];
        for (let j = 0; j <= n; j++) {
          const t = j / n;
          fiber.push(
            point(
              t,
              angle + 0.14 * sin(t * 4 + phase),
              1.07 + random() * 0.164,
            ),
          );
        }
        tube(
          fiber,
          (t) => (0.27 + style * 0.052) * sin(t * PI) ** 0.55,
          shade(hair, (0.9 + random() * 1.4) * k),
          11,
          4,
        );
      }
  }
  const long = i === 0 || i === 5;
  const lift = [11, 3, 8, 5, -13, 9][i];
  // Fill the interior of volume at the crown, with a natural temple line.
  const thick = [1.004, 0.988, 1.004, 0.998, 0.947, 1.01][i];
  strandUV(vertexCount(), 64, 24, 4);
  grid(64, 24, hair, (a, v) => {
    const front = cos(a),
      s = sin(a),
      f = max(0, front),
      back = max(0, -front);
    const edge =
      1704 +
      64 * smooth((f - 0.29) / 0.61) -
      34 * back -
      16 * back ** 4 +
      (long ? -8 : 0) +
      3 * sin(a * 6 + 0.8) -
      (i === 4 ? 15 : 0) * f;
    const high = 1808 + lift * 0.68 + (i === 4 ? 6 : 0);
    const t = 0.5 * PI * v;
    const r =
      sin(t) ** 0.79 * (1 - (0.127 + 0.18 * back) * smooth((v - 0.7) / 0.3));
    const y = high + (edge - high) * (1 - cos(t)) + 2 * sin(6 * a + 7 * v) * r;
    const x = 90 * width * s * r * thick;
    const z =
      6 + front * 108 * r * thick + f ** 3 * (i === 4 ? 16 : 12) * sin(PI * v);
    return [[x, y, z].map((k) => k * 0.001), "Head"].flat();
  });
  // Crown and occipital volume. The lower fade on Sami stays cropped.
  for (let k = -7; k <= 7; k++) {
    const q = k / 7,
      a = q * 1.25,
      x = sin(a) * width,
      z = cos(a);
    if (i === 4) continue;
    const top = 1810 + lift - 66 * (1 - z),
      drop = long ? 32 : 7;
    const h = (random() - 0.5) * 7;
    tuft(
      [
        [x * 56, 1767, 78],
        [x * 76, top - 12, 46],
        [x * 83, top - 8 + h, -8],
        [x * 89 + 7 * sin(9 * q), top - 38 + h, -76 * z],
        [x * 86 + 11 * sin(5 * q), 1700 + h, -98 * z],
        [x * 67 + 11, 1650 - drop + 22 * abs(q) + h, -78 * z],
      ],
      14 + 4 * z,
      5.1 + lift * 0.25,
      2,
    );
  }
  for (const s of [-1, 1]) {
    const len = long ? 20 : 4;
    for (let k = 0; k < 6; k++) {
      const u = k / 5;
      if (i === 4 && k > 1) continue;
      const x = s * width;
      const y = 1766 - 65 * u + random() * 5;
      tuft(
        [
          [x * 60, y + 19, 66 - u * 18],
          [x * (83 + 2 * u), y + 17, 41],
          [x * (89 + len * 0.21 - u * 5), y - 7, -7],
          [x * (84 - u * 6), y - 32, -51],
          [x * 41, y - 57 - len, -78],
        ],
        14.7,
        i === 4 ? 2.6 : 5 + len * 0.23,
        2,
      );
    }
  }
  if (i === 0 || i === 5) {
    // Centre-parted loose curtains versus Saqib's offset, high wave.
    const part = i === 0 ? 10 : 34;
    for (let s of [-1, 1])
      for (let k = 0; k < 9; k++) {
        const u = k / 8,
          d = s === -1 ? 1 : 0.92;
        const high =
          1814 + 5 * d + 7 * cos(PI * u) + (i === 5 && s === -1 ? 6 : 0);
        const p = part + s * u * 5;
        const end = s * (82 + u * 9) * width;
        tuft(
          [
            [p, 1751 + 30 * u, 92 - 60 * u],
            [p + s * 18, high - 49, 110 - 72 * u],
            [s * (49 + u * 7), high - 24 - u * 6, 96 - u * 76],
            [s * (79 + 5 * u), high - 48, 68 - 57 * u],
            [end + 3 * s, 1734 + 9 * u, 52 - 67 * u],
            [end * 0.977, 1680 + 29 * u, 31 - u * 65],
          ],
          15 + 4 * u,
          12 + 3 * u,
          3,
        );
      }
    for (let k = 0; k < 5; k++) {
      const a = k * 4;
      if (i === 0)
        tuft(
          [
            [10 - a * 0.32, 1780, 101],
            [-19 - a, 1797 - a * 0.3, 121],
            [-45 - a, 1771 + a * 0.4, 112 - a * 0.45],
            [-58 - a, 1744, 102 - a],
            [-48 - a, 1719 + a, 108 - a * 0.76],
          ],
          6.4,
          4.2,
          3,
        );
      else
        tuft(
          [
            [38, 1782 + a, 98 - a],
            [10, 1786 + a, 121 - a],
            [-22, 1765 + a, 121 - a * 0.38],
            [-57, 1764 + a * 1.25, 100 - a * 0.35],
            [-72, 1783 + a * 0.5, 49],
          ],
          7,
          5,
          3,
        );
    }
  } else {
    const s = i === 4 ? -1 : 1;
    const height = [0, -6, 4, 8, -25, 0][i];
    for (let k = 0; k < (i === 4 ? 0 : 12); k++) {
      const u = k / 11;
      const p = -s * (51 - 36 * u);
      const y = 1811 + height + 6 * sin(PI * u) + random() * 4;
      tuft(
        [
          [p, 1756 + 23 * u, 91 - 49 * u],
          [p + s * 13, y - 42, 102 - u * 73],
          [s * (1 + 24 * u), y - 12, 92 - 76 * u],
          [s * (46 + 20 * u), y - 10, 84 - 83 * u],
          [s * 82, 1770 + 4 * u, 52 - 80 * u],
          [s * 80, 1725 + 12 * u, 1 - 72 * u],
        ],
        17,
        14,
        3,
      );
    }
    for (let k = 0; k < (i === 4 ? 0 : 6); k++) {
      const u = k / 5;
      tuft(
        [
          [-s * 37, 1762 + u * 34, 96 - 53 * u],
          [-s * 66, 1785 + u * 12, 90 - 66 * u],
          [-s * 84, 1761 + 11 * u, 57 - u * 55],
          [-s * 89, 1714, 17 - u * 62],
        ],
        10,
        8,
        2,
      );
    }
    if (i === 3)
      for (let k = 0; k < 7; k++) {
        const a = k * 4.4;
        tuft(
          [
            [-36 + a, 1758, 90],
            [-29 + a, 1792, 119],
            [-25 + a, 1836, 102],
            [-5 + a, 1832, 59],
            [12 + a, 1801, 34],
          ],
          7.3,
          6.5,
          2,
        );
      }
    if (i === 2)
      for (let k = 0; k < 5; k++)
        tuft(
          [
            [-51, 1756 + k * 6, 76],
            [-28, 1784 + k * 3, 105],
            [-4, 1783 + k * 5, 106],
            [24, 1798 + k * 4, 96],
            [57, 1792 + k * 2, 79],
          ],
          8.5,
          6,
          3,
        );
  }

  // Place stubble on the actual face triangles, following the local normals.
  // Directional wisps break up the silhouette and soften the transition
  // between the native scalp and the longer sections.
  const tone = 0x241d1c;
  if (i === 0) {
    for (let j = 0; j < 13; j++) {
      const u = j / 12,
        dx = 12 * random();
      tuft(
        [
          [5 + dx, 1788, 93],
          [-18 - 9 * u, 1790 + 17 * u, 117],
          [-41 - 22 * u, 1773 + 14 * u, 113 - 11 * u],
          [-55 - 20 * u, 1745 + 6 * u, 101 - 20 * u],
          [-50 - 26 * u, 1701 + 34 * u + dx, 103 - 29 * u],
        ],
        4.3,
        3.2,
        1,
      );
    }
    for (let s of [-1, 1])
      for (let k = 0; k < 8; k++) {
        const u = k / 7;
        tuft(
          [
            [s * 10, 1768 + 12 * u, 89],
            [s * 24, 1809 + u * 6, 92],
            [s * 47, 1816 - 5 * u, 66 - u * 48],
            [s * 71, 1792, 30 - u * 59],
            [s * 88, 1751, 7 - u * 58],
          ],
          6,
          4.1,
          1,
        );
      }
  } else if (i === 1 || i === 2) {
    for (let j = 0; j < 14; j++) {
      const q = j / 13,
        k = i === 1 ? 1 : -1,
        r = random() * 7;
      tuft(
        [
          [-53 * k, 1752 + 8 * q, 81],
          [-28 * k, 1764 + r + 12 * q, 106],
          [6 * k, 1768 + 24 * q, 114 - 13 * q],
          [35 * k, 1782 + 20 * q, 101 - 20 * q],
          [62 * k, 1780 + r, 60 - 23 * q],
        ],
        7,
        5,
        1,
      );
    }
  } else if (i === 5) {
    for (let j = 0; j < 11; j++) {
      const q = j / 10;
      tuft(
        [
          [39, 1772, 89],
          [17, 1778 + q * 13, 108],
          [-21, 1755 + 10 * q, 117],
          [-49, 1760 + 14 * q, 103],
          [-69, 1731 + 28 * q, 74],
        ],
        5,
        4,
        1,
      );
    }
  } else if (i === 3) {
    for (let j = 0; j < 14; j++) {
      const u = j / 13;
      tuft(
        [
          [-41 + u * 36, 1761, 95],
          [-30 + 40 * u, 1780, 119],
          [-23 + 36 * u, 1826 + 5 * u, 123],
          [6 + 45 * u, 1835 - 12 * u, 81],
          [55, 1792, 42],
        ],
        6,
        6,
        1,
      );
    }
  }

  groom({ i, random, tuft, tube, shade, hair });
  if (i === 0) {
    // Loose, off-centre fringe and the larger wave over the right temple.
    for (let n = 0; n < 15; n++) {
      const t = n / 14;
      tuft(
        [
          [9, 1769, 90],
          [23 + 13 * t, 1794, 116 - 15 * t],
          [55 + 7 * t, 1786, 108 - 16 * t],
          [70 + 13 * t, 1756, 82 - 20 * t],
          [78 + 9 * t, 1711, 58 - 8 * t],
        ],
        5.3,
        4.6,
        1,
      );
      const x = -50 - 13 * t;
      tube(
        [
          [7, 1778, 100],
          [-22, 1785 + 9 * t, 122],
          [x + 9, 1756 + 6 * t, 119],
          [x, 1721 + 12 * t, 111 - 8 * t],
          [x - 5, 1699 + 15 * t + 7 * random(), 107 - 6 * t],
        ],
        (t) => 0.25 * sin(t * PI) ** 0.6,
        shade(hair, 0.68 + random()),
        14,
        5,
      );
    }
  }

  // Continue the crown into the occipital curve. Each path follows skull
  // cross-sections and tapers into the cropped nape at a different height.
  if (i !== 4)
    for (let j = 0; j < 33; j++) {
      const t = j / 32,
        angle = (t - 0.5) * 2.58,
        shift = [0.12, 0.18, -0.08, 0.11, 0, -0.13][i];
      const fullness = long ? 1.065 : 1.005;
      const waves = i === 2 || i === 5;
      const nape =
        [1588, 1624, 1572, 1632, 1640, 1557][i] +
        (waves ? 9 * abs(angle) + 26 * angle ** 2 : 31 * abs(angle)) +
        random() * (waves ? 10 : 19);
      const ring = (y, xr, zr, offset) => {
        const a = angle + offset + 0.04 * (random() - 0.5);
        return [
          xr * sin(a) * fullness,
          y + 4 * sin(angle * 6) + random() * 6,
          -zr * cos(a) * fullness,
        ];
      };
      tuft(
        [
          ring(1790 - 44 * abs(angle), 69, 48, shift),
          ring(1754 - 23 * abs(angle), 86, 90, shift * 0.82),
          ring(1720 - 15 * abs(angle), 91, 105, shift * 0.6),
          ring(
            1685,
            91,
            106,
            shift * 0.32 + (waves ? 0.12 * cos(4 * angle) : 0),
          ),
          ring(1656 + abs(angle) * 13, 85, 94, 0.033 * sin(angle * 9)),
          ...(waves
            ? [
                ring(1613 + abs(angle) * 22, 78, 95, -0.063 * sin(angle * 5)),
                ring(nape + 21, 70, 85, 0.095 * sin(angle * 6)),
                ring(nape, 67, 79, -0.119 * sin(angle * 5)),
              ]
            : [ring(nape, 66, long ? 68 : 71, -0.06 * sin(angle * 5))]),
        ],
        8 + random() * 5,
        4.3 + random() * 2,
        1,
      );
    }
  // Short and medium hairs blend the temples into the side part.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 14; k++) {
      const v = k / 13,
        h = random() * 9;
      if (i === 4) continue;
      const reach = [39, 15, 11, 0, 0, 14][i];
      const w = [95, 91, 89, 85, 83, 91][i];
      tuft(
        [
          [side * 64, 1748 + h, 67 - v * 30],
          [side * (w - 9), 1742 + h, 54 - 36 * v],
          [side * w, 1715 + h, 35 - 47 * v],
          [side * (w - 4), 1687 + h - reach * 0.4, 28 - 54 * v],
          [side * (79 + random() * 5), 1679 + h - reach + 16 * v, 30 - 57 * v],
        ],
        4 + random() * 2.1,
        2.8,
        1,
      );
    }
  }
  const hairEnd = vertexCount();
  const facePt = (x, y, z) => warp(i, x, y, z);
  for (let k = 0; k < index.length; k += 3) {
    const a = out[index[k]],
      b = out[index[k + 1]],
      c = out[index[k + 2]];
    if (a.uv[1] > 0.708 || a.p[1] > 1.676 || a.p[1] < 1.542 || a.p[2] < 0.021)
      continue;
    const A = new T.Vector3(...a.p),
      B = new T.Vector3(...b.p),
      C = new T.Vector3(...c.p);
    const area = B.clone().sub(A).cross(C.clone().sub(A)).length() * 500000;
    const count = Math.floor(
      area * [0.26, 0.36, 0.39, 0.27, 0.27, 0.5][i] + random(),
    );
    for (let j = 0; j < count; j++) {
      const u = random(),
        v = (1 - u) * random(),
        w = 1 - u - v;
      const p = a.p.map((q, l) => (q * w + b.p[l] * u + c.p[l] * v) * 1000);
      // Sample the growth pattern on the original skin, then place each
      // follicle on the deformed triangle. Otherwise moving the lips down
      // makes stubble grow across the lower lip and the corners of the mouth.
      const [x, y, z] = p;
      const [bx, by, bz] = a.bind.map(
        (q, l) => q * w + b.bind[l] * u + c.bind[l] * v,
      );
      const beard = facialHair(i, bx, by, bz);
      if (
        random() > beard ||
        beard < 0.19 ||
        y < 1543 + (98 - z) * 0.72 ||
        (abs(bx) < 31 && by > 1599 && by < 1624)
      )
        continue;
      const n = a.n.map((q, l) => q * w + b.n[l] * u + c.n[l] * v);
      const len =
        (0.47 + 0.58 * random()) * [0.85, 1.4, 2.08, 5.2, 2.3, 3.76][i];
      const color = shade(
        tone,
        (0.64 + random() * 1.03) * (i === 3 ? 1 : 1.27),
      );
      const fade = i === 3 ? 1 : 1 - 0.68 * smooth((y - 1607) / 40);
      const r = (0.019 + beard * 0.055) * min(1, len * 0.62) * fade;
      const drift = (random() - 0.5) * len * 0.51;
      grid(3, 1, color, (ang, t) => {
        const lateral = cos(ang) * r * (1 - t * 0.971);
        return [
          ...xyz([
            x + n[0] * (0.3 + len * 0.4 * t) + lateral + t * drift,
            y - len * t,
            z + n[2] * (0.3 + len * 0.4 * t) + sin(ang) * r * (1 - t * 0.97),
          ]),
          "Head",
        ];
      });
    }
  }
  for (let s of [-1, 1]) {
    const h = [0.8, 1.24, 2.9, 5.13, 3.8, 1.27][i];
    const lipZ = [134.43, 134.59, 135.04, 135.9, 135, 134.5][i];
    if (i !== 4 && i !== 3) {
      for (let k = 0; k < (i === 0 ? 61 : 88); k++) {
        const u = random(),
          x = [1, 2, 0.4, 0.15, 1, 2][i] + u * [27, 24, 29, 31, 26, 24][i];
        const y = 1631.7 - u * u * [7, 11, 9.4, 9, 8, 6][i] + random() * 2.6;
        const z = lipZ - 0.013 * x * x - 2.2;
        const end = s * (x + 3.4 + random() * 3);
        const length = (4.4 + 1.4 * h + u * u * 4.5) * (0.65 + random() * 0.55);
        tube(
          [
            facePt(s * x, y, z - 1.9),
            facePt(s * (x + 1.4), y - length * 0.62, z + 0.75 + h * 0.53),
            facePt(end, y - length, z - 1 - u),
          ],
          (t) => (0.044 + 0.042 * h) * (1 - 0.9 * t),
          shade(tone, 1.08 + random() * 0.67),
          4,
          3,
        );
      }
    }
  }
  if (i === 3) {
    // Preserve the approved curls independently of the number of scalp hairs.
    seed = 4081258854;
    anasBeard({
      grid,
      xyz,
      shade,
      random,
      tube,
      facePt,
      strandUV,
      vertexCount,
    });
  }
  if (i === 5) {
    // Short, softly rounded beard with a slightly longer, narrower chin.
    const beard = (u, v) => {
      const a = u * 1.38,
        c = cos(a),
        s = sin(a);
      const rootY = 1597 + 34 * s * s,
        endY = 1544 + 49 * abs(s) ** 1.7 + 1.12 * cos(a * 12);
      return facePt(
        s * (57 + 4 * sin(v * PI) - 17 * v * v),
        mix(rootY, endY, v),
        30 + 90 * c + 10 * sin(v * PI) - 25 * v ** 3,
      );
    };
    strandUV(vertexCount(), 48, 14, 1.5);
    grid(
      48,
      14,
      tone,
      (a, v, u) => [
        ...xyz(beard(u * 2 - 1, v)),
        "Head",
        shade(0x3a2b28, 1.07 + 0.14 * sin(a * 33 + v * 3) + 0.24 * random()),
      ],
      false,
      false,
    );
    for (let k = -72; k <= 72; k++) {
      const u = k / 73;
      const path = [0, 0.28, 0.58, 0.88, 1].map((v) => {
        const p = beard(u + 0.042 * sin(k + v * 7), v);
        p[1] += random() * 9 - 4;
        p[2] += random() * 5.2;
        return p;
      });
      tube(
        path,
        (t) => (0.21 + 0.14 * cos(k * 4) ** 2) * sin(PI * t) ** 0.61,
        shade(hair, 0.9 + 0.65 * random()),
        6,
        3,
      );
    }
  }
  if (i === 1) {
    const frame = 0x171822;
    for (const s of [-1, 1]) {
      const path = [];
      for (let j = 0; j <= 48; j++) {
        const a = (2 * PI * j) / 48;
        const x = s * (35.6 + 32.1 * Math.sign(cos(a)) * abs(cos(a)) ** 0.52);
        const y = 1684 + 17.7 * Math.sign(sin(a)) * abs(sin(a)) ** 0.64;
        path.push([x, y, 132 - x * x * 0.0035]);
      }
      tube(path, (t) => 1.58 + 1.18 * max(0, sin(2 * PI * t)), frame, 48, 9);
      tube(
        [
          [s * 66, 1692, 117],
          [s * 71, 1693, 111],
          [s * 77, 1695, 82],
          [s * 84, 1687, 4],
          [s * 82, 1676, -9],
        ],
        2.05,
        frame,
      );
      sphere([s * 66, 1693, 118.8], [1.35, 1, 0.75], 0xaaafb2);
      // The bridge sits higher than the support points on the nose.
      tube(
        [
          [s * 4, 1684, 132],
          [s * 6, 1683, 129],
          [s * 7, 1680, 126],
        ],
        1.52,
        frame,
      );
      sphere([s * 7, 1680, 126], [1.8, 4.6, 2.1], 0x51443c, [0.55, 0, 0]);
    }
    tube(
      [
        [-6, 1691, 132],
        [0, 1694, 134],
        [6, 1691, 132],
      ],
      2.12,
      frame,
    );
  }
  if (i === 4) {
    // Project the upper hem onto the actual nose and cheek triangles in
    // bind space so the edge stays in contact across each change in slope.
    const triangles = [];
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = index.slice(k, k + 3).map((n) => out[n].bind);
      if (
        Math.max(a[2], b[2], c[2]) < 46 ||
        Math.max(a[1], b[1], c[1]) < 1630 ||
        Math.min(a[1], b[1], c[1]) > 1690
      )
        continue;
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        ex = c[0] - a[0],
        ey = c[1] - a[1];
      const det = dx * ey - ex * dy;
      if (Math.abs(det) > 0.00001)
        triangles.push({ a, b, c, dx, dy, ex, ey, det });
    }
    function surface(x, y) {
      let z = 0;
      for (const { a, b, c, dx, dy, ex, ey, det } of triangles) {
        const u = ((x - a[0]) * ey - (y - a[1]) * ex) / det;
        if (u < 0 || u > 1) continue;
        const w = ((y - a[1]) * dx - (x - a[0]) * dy) / det;
        if (w >= 0 && w + u <= 1)
          z = max(z, a[2] * (1 - u - w) + b[2] * u + c[2] * w);
      }
      return z;
    }
    function fabric(t, v) {
      const x = (74 - 3 * v) * t;
      const y =
        1671 -
        118 * v -
        20 * abs(t) * (1 - v) +
        44 * t * t * v +
        13 * gauss(t / 0.31) * (1 - v);
      const z =
        151 -
        (1 - t * t) *
          (17 * exp(-14 * v) + 5.0 * gauss(t / 0.34) * exp(-8 * v)) -
        52 * t * t -
        25 * t ** 4 +
        9 * sin(PI * v) -
        (36 - 22 * t * t) * v ** 4 +
        (1 - t * t) *
          (3.7 * sin(7 * PI * v + 1.1 * t * t) +
            1.45 * sin(14 * PI * v + 0.9 * t * t) +
            1.2 * sin(10 * t + 4 * v));
      const nose = 156.5 - 0.011 * x * x - 0.022 * (y - 1650) ** 2;

      const fitted = 0.5 * (z + nose + Math.hypot(z - nose, 2.8));
      // Turn the upper binding back toward the bridge and follow the cheeks.

      let depth = fitted;
      if (v < 0.25) {
        const skin = surface(x, y);
        const bridge = max(126 - 52 * t * t, skin + 2.1);
        depth = max(skin + 2.1, mix(bridge, fitted, smooth(v / 0.2)));
      }
      return facePt(x, y, depth);
    }
    grid(
      46,
      38,
      0x79b3c8,
      (a, v, u) => [
        ...xyz(fabric(2 * u - 1, v)),
        "Head",
        shade(0x92bfd3, 0.93 + 0.083 * sin(7 * PI * v)),
      ],
      false,
      false,
    );
    for (const v of [0, 0.061, 0.25, 0.528, 0.8, 0.95, 1])
      tube(
        Array.from({ length: 47 }, (_, k) => fabric(k / 23 - 1, v)),
        v === 0 || v === 1 ? 1.49 : 0.825,
        v == 0 || v == 1 ? 0xe3f0ef : 0xb0dce7,
        52,
      );
    for (const s of [-1, 1]) {
      // One continuous elastic per side. The rear run seats in the groove
      // behind the helix, then returns below the lobe to the lower seam.
      const loop = [
        fabric(s, 0.032),
        [s * 81, 1666, 52],
        [s * 84, 1678, 32],
        [s * 85, 1682, 17],
        [s * 85, 1683, 4],
        [s * 85, 1679, -8],
        [s * 83, 1671, -13],
        [s * 80, 1660, -14],
        [s * 78, 1646, -11],
        [s * 75, 1632, -6],
        [s * 74.8, 1622, 3],
        [s * 74, 1618, 16],
        [s * 75.5, 1613, 31],
        [s * 76, 1606, 47],
        fabric(s, 0.968),
      ];
      tube(
        loop,
        (t) => 1.33 + 0.4 * Math.cos(t * 2 * PI) ** 8,
        0xe3edeb,
        56,
        8,
      );
      for (const v of [0.032, 0.968])
        sphere(fabric(s, v), [1.9, 2.9, 2.2], 0xf4f9f6);
      tube(
        Array.from({ length: 7 }, (_, k) => fabric(s, k / 6)),
        1.2,
        0xcfe7ed,
      );
    }
  }

  while (uv.length < vertexCount() * 2) uv.push(0.5, 0.97);
  const dim = 256,
    map = Buffer.alloc(dim * dim * 3, 255);
  const strands = Array.from({ length: dim }, () => 0.43 + random() * 0.56);
  for (let row = 0; row < 235; row++) {
    const t = row / dim;
    for (let col = 0; col < dim; col++) {
      const n =
        (col +
          dim +
          Math.round(
            3 * sin(t * 7 + col * 0.08) + 1.8 * cos(16 * t - col * 0.153),
          )) %
        dim;
      const c = clamp(
        strands[n] + (random() - 0.5) * 0.15 + 0.05 * cos(t * 35 + n * 0.21),
      );
      const offset = (row * dim + col) * 3;
      map[offset] = 255 * c;
      map[offset + 1] = 249 * c;
      map[offset + 2] = 244 * c;
    }
  }
  const data = await sharp(map, {
    raw: { width: dim, height: dim, channels: 3 },
  })
    .png()
    .toBuffer();
  return (p) => {
    // Blend the normals of neighbouring locks toward the head envelope.
    // This keeps the part and individual tips visible without hard tubes.

    const normal = p.getAttribute("NORMAL"),
      pos = p.getAttribute("POSITION");
    for (let j = 0; j < hairEnd; j++) {
      let [x, y, z] = pos.getElement(j, []);
      // Vary the part height and taper the tips around the occipital bone.
      const back = smooth((-z - 0.018) / 0.06) * smooth((1.74 - y) / 0.063);
      const forehead =
        smooth((z - 0.055) / 0.042) * smooth((1.813 - y) / 0.046);
      const fade = smooth((1.78 - y) / 0.086);
      x *= 1 - 0.089 * back;
      z += 0.008 * back;
      if (i === 0) {
        x *= 1 + 0.069 * smooth((Math.abs(x) - 0.028) / 0.055);
        y += 0.011 * forehead * gauss(x / 0.036);
        y -= 0.004 * forehead * smooth((-x - 0.035) / 0.018);
        z += 0.002 * forehead;
      }
      if (i === 1) y += forehead * (0.006 - 0.009 * gauss((x + 0.053) / 0.028));
      if (i === 3 || i === 4) {
        x *= 1 - (i === 3 ? 0.06 : 0.043) * fade;
        y +=
          forehead * (0.007 + 0.004 * sin(x * 73 + 1.2) + 0.002 * sin(x * 193));
        z -= forehead * 0.006;
      }
      if (i === 2) y += forehead * (0.006 - 0.008 * gauss((x + 0.046) / 0.025));
      if (i === 5) y += forehead * (0.006 - 0.011 * gauss((x + 0.048) / 0.033));
      const shaped = styleHair(i, x * 1000, y * 1000, z * 1000);
      const weight = [0.79, 0.91, 0.79, 0.81, 0.88, 0.76][i];
      x = mix(x, shaped[0] * 0.001, weight);
      y = mix(y, shaped[1] * 0.001, weight);
      z = mix(z, shaped[2] * 0.001, weight);
      // Curve the tips back along the forehead instead of leaving a vertical fringe.
      const frontTip =
        smooth((z - 0.077) / 0.035) * smooth((1.798 - y) / 0.068);
      z -= frontTip * [0.018, 0.003, 0.005, 0.005, 0.005, 0.004][i];
      if (i === 0) {
        // Pull the loose curtain tips in towards the temple.
        z -=
          0.017 *
          smooth((z - 0.073) / 0.028) *
          smooth((1.8 - y) / 0.056) *
          smooth((-x - 0.022) / 0.021);
      }
      if (i === 5) {
        // Keep the sweep continuous above the part and taper the crown.
        const arc = smooth((z - 0.06) / 0.04) * smooth((y - 1.74) / 0.044);
        y += 0.006 * gauss((x + 0.031) / 0.027) * arc;
        z -= 0.006 * arc;
      }
      if (i === 3) {
        const tuft = smooth((y - 1.788) / 0.048) * smooth((z - 0.014) / 0.068);
        x -= 0.009 * tuft;
        y -= 0.008 * tuft;
        z -= 0.01 * tuft;
      }
      if (i === 0) y -= 0.006 * smooth((y - 1.795) / 0.045);
      if (i === 1) {
        const wave = smooth((y - 1.764) / 0.04);
        y += 0.003 * wave * sin(149 * x + 58 * z);
        z += 0.003 * wave * cos(160 * x + 100 * y);
      }
      pos.setElement(j, [x, y, z]);
      const envelope = new T.Vector3(
        x * 1.28,
        (y - 1.709) * 1.11,
        z - 0.009,
      ).normalize();
      const strand = new T.Vector3(...normal.getElement(j, []));
      const dot = strand.dot(envelope);
      if (dot > -0.77)
        normal.setElement(j, strand.lerp(envelope, 0.74).normalize().toArray());
    }
    const tex = doc
      .createTexture("Procedural hair fibres")
      .setMimeType("image/png")
      .setImage(data);
    p.getMaterial().setBaseColorTexture(tex);
    p.setAttribute(
      "TEXCOORD_0",
      doc
        .createAccessor()
        .setArray(new Float32Array(uv))
        .setType("VEC2")
        .setBuffer(buffer),
    );
  };
}
