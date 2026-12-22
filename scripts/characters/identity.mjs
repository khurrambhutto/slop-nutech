// Feature controls in the unposed rig's millimetre space. Use smooth volumes
// that include the eye globes, eyelids, mouth cavity and lip hairs together.
const { abs, exp, sign, min, max } = Math;
const bell = (t) => exp(-t * t);
const sat = (x) => max(0, min(1, x));
const ramp = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
const profiles = [
  // temple, cheek, jaw angle, chin width, chin length, chin projection
  [-1.6, 0.24, -1.8, 1.3, 5.4, 0.9], // Saqlain
  [-1.8, 0.32, -1.2, 2.1, 1.6, 4.1], // Khurram
  [1.1, 0.5, 1.65, 2.1, 2.2, 0.8], // Ali
  [-3, 1.6, -1, 0, 0, 0], // Anas
  [2.8, 2.6, 0, 0, 0, 0], // Sami
  [-1.8, -1.3, -2.2, 0, 1, 0.7], // Saqib
];
const eyes = [
  // half-spacing, width, opening, tilt, socket depth, brow height, arch
  [2.8, 1.13, 0.85, -0.025, 1.2, 2.1, 0.36],
  [-1.8, 1.01, 1.025, 0.013, -1.45, -0.2, -0.38],
  [1.8, 1.07, 0.92, -0.012, -1.3, -1.4, -0.34],
  [-0.3, 1.125, 1.02, -0.035, 1, 1.2, 0.35],
  [2.1, 1.04, 0.93, 0.036, -0.8, 1.3, 0.3],
  [-1.2, 1.12, 1.035, -0.012, -0.8, 0, 0],
];
const nose = [
  // alar width, tip projection, tip height, nasal bridge, tip roundness
  [-0.3, -3.3, 1.6, -2.4, 0.42],
  [0.3, 0.9, 1, 0.5, 2.85],
  [0.27, 1.1, -1.2, 4.2, 0.9],
  [0.66, 1.35, -1, 0.9, 2.73],
  [0, 0, 0, 0, 0],
  [0.15, 1.95, -1.6, 1.5, 1.3],
];
const mouth = [
  // width multiplier, vertical fullness, centre, corner lift, projection
  [1.106, 0.88, -0.5, 1, 1.3],
  [0.96, 0.92, 1.2, 0.66, 1.2],
  [0.95, 1.08, -0.4, -0.18, 0.5],
  [1.055, 1.15, 0.25, 2.05, 1.6],
  [1, 1, 0, 0, 0],
  [1.14, 0.97, 1, 0.8, -0.8],
];
export function identity(i, x, y, z, X, Y, Z) {
  if (y < 1540 || y > 1788 || z < -15) return [X, Y, Z];
  const original = [X, Y, Z];
  const u = abs(x),
    s = sign(x),
    f = ramp((z - 50) / 53);
  const lateral = ramp((z + 15) / 64) * ramp((u - 4) / 41);
  const [temple, cheek, jaw, chin, length, project] = profiles[i];
  const chinZone =
    bell((y - 1577) / 31) * ramp((y - 1540) / 23) * ramp((z - 59) / 51);
  const cheekZone = bell((y - 1651) / 30) * bell((u - 48) / 24);
  X +=
    s *
    (lateral * (temple * bell((y - 1710) / 47) + jaw * bell((y - 1605) / 40)) +
      cheekZone * cheek * ramp((z - 34) / 56) +
      chin * chinZone * ramp(u / 24));
  Y -= length * chinZone * (1 - 0.36 * ramp((u - 18) / 30));
  Z += project * chinZone;
  // Structure is independent of the lower-weight expression controls.
  const structure = [0.6, 0.51, 0.54, 0.48, 0.58, 0.57][i];
  const orbitalStrength = [0.39, 0.36, 0.29, 0.28, 0.34, 0.32][i];
  const expression = 0.21;
  const skull = [X, Y, Z];
  const [sep, w, h, tilt, deep, up, arch] = eyes[i];
  const eyeZone =
    bell((y - 1685) / 18) * bell(((u - 32) / 24) ** 2) * ramp((z - 53) / 40);
  const brow = bell((y - 1706) / 15) * bell((u - 32) / 26) * f;
  X += eyeZone * s * (sep + (u - 32) * (w - 1));
  Y += eyeZone * ((y - 1685) * (h - 1) + tilt * (u - 32));
  Y +=
    (expression / orbitalStrength) *
    brow *
    (up + arch * (1 - ((u - 34) / 16) ** 2));
  Z += eyeZone * deep + brow * [0.4, 1.3, 2.6, 0.6, 1.5, 3][i];
  const orbitEnd = [X, Y, Z];
  const [flare, tip, level, bridge, round] = nose[i];
  const base = f * bell((y - 1645) / 14);
  const wing = bell((u - 16) / 9) * base;
  const bulb = bell(x / 12) * base;
  X += s * flare * wing + s * bulb * ramp(u / 8) * round * 0.54;
  Y += level * bulb + wing * [0.6, 1.4, -0.5, -1.7, 0, 0.8][i];
  Z += tip * bulb + bridge * bell((y - 1667) / 19) * bell(x / 10) * f;
  Z += round * base * bell((u - 10) / 7) + wing * 0.33 * flare;
  const noseEnd = [X, Y, Z];
  const [mw, mh, height, lift, lip] = mouth[i];
  const lips = f * bell((y - 1613) / 16) * bell((x / 33) ** 4);
  const corner = f * bell((u - 26) / 12) * bell((y - 1613) / 14);
  X += x * (mw - 1) * lips;
  Y += ((y - 1613) * (mh - 1) + height) * lips + lift * corner;
  Z += lip * lips - (1.4 * corner * max(0, lift)) / 4;
  const features = [X, Y, Z].map(
    (v, k) =>
      original[k] +
      structure * (skull[k] - original[k] + noseEnd[k] - orbitEnd[k]) +
      orbitalStrength * (orbitEnd[k] - skull[k]) +
      expression * (v - noseEnd[k]),
  );
  return proportions(i, x, y, z, ...features);
}

// Corrections from photo and neutral-pose measurements after the first fit.
// Use the outer eye line as the origin. The central face follows a gentle
// vertical stretch down through the mouth, with the neck held at rest.
// The beard can obscure the chin landmark. Keep it fixed on Anas, and
// skip lower-face fitting for Sami, whose mask covers those landmarks.
function proportions(i, x, y, z, X, Y, Z) {
  const u = abs(x),
    s = sign(x);
  const front = ramp((z - 34) / 62);
  const orbit = bell(((u - 32) / 24) ** 2) * bell((y - 1685) / 18) * front;
  const side = ramp((u - 20) / 36) * ramp((z + 12) / 56);
  const lower = ramp((1665 - y) / 59) * ramp((y - 1530) / 38);
  const chin = bell((y - 1580) / 38) * ramp(u / 21) * front;
  const face =
    ramp((1686 - y) / 88) * ramp((y - 1532) / 33) * ramp((z - 4) / 70);
  // Millimetres at the lip and chin, from this character's residual.
  Y -= face * [5.9, 11.5, 8.45, 10.75, 0, 3.05][i];
  // Change the distance from lower lip to chin without dragging the mouth.
  const jawBase = ramp((1611 - y) / 39) * ramp((y - 1539) / 23) * front;
  Y -= jawBase * [3.65, 4.8, 1.6, 0, 0, 3.8][i];
  Y -=
    front *
    bell((y - 1644) / 18) *
    bell(x / 22) *
    [-0.7, 0.75, -0.35, 2.1, 0, 3.5][i];
  X +=
    s *
    side *
    (lower * [-3.5, -5.7, 1.75, 0.7, 0, 2.25][i] +
      bell((y - 1662) / 42) * [-1.5, -1.75, -0.3, 1.4, 2.9, -1.5][i]);
  X += s * chin * [-0.8, -0.75, 1.6, 0, 0, 0.4][i];
  X += s * side * bell((y - 1629) / 24) * [0, 1.4, 0, 0, 0, 0][i];
  X +=
    s *
    orbit *
    ([0.52, 3.5, -0.8, -0.42, -2.02, -0.12][i] +
      (u - 32) * [-0.097, 0.025, 0, -0.047, -0.139, 0][i]);
  Y -= orbit * (y - 1685) * [0.195, 0.036, 0.185, 0.204, 0.144, 0.14][i];
  if (i === 0) Y += orbit * 0.069 * (u - 32);
  if (i === 2) Z -= 1.3 * orbit;
  X +=
    s *
    front *
    bell((u - 16) / 9) *
    bell((y - 1646) / 15) *
    [-1.77, 1.69, -1.14, 0.44, 0, 1.93][i];
  X +=
    x *
    front *
    bell((x / 35) ** 4) *
    bell((y - 1612) / 18) *
    [-0.108, 0.059, 0.055, -0.132, 0, 0.024][i];
  // Settle the inner brow and lift its tail for a relaxed, friendly look.
  Y +=
    front *
    bell((y - 1706) / 13) *
    ramp((62 - u) / 12) *
    min(1, max(-0.75, (u - 28) / 20)) *
    [2.4, 2.6, 1.2, 2.8, 1.6, 2][i];
  // The smiling references lift the corners and the front of the cheeks
  // together. Give the nose and centre of the upper lip separate anchors.
  const corner = front * bell((u - 28) / 15) * bell((y - 1614) / 14);
  const cheek = front * bell((u - 40) / 21) * bell((y - 1651) / 23);
  const smile = [2.9, 2.3, 2.2, 4.4, 0, 4][i];
  Y += smile * (corner + 0.55 * cheek);
  Z += smile * (0.65 * cheek - 0.48 * corner);
  // Match the side views along the bridge and the round of the tip.
  Z +=
    front *
    (bell(x / 11) *
      bell((y - 1663) / 24) *
      [-1.9, -1.45, 0.9, 0.55, 0, 1.3][i] +
      bell(x / 14) *
        bell((y - 1646) / 12) *
        [-1.15, -0.82, 1, 1.38, 0, 2.26][i]);
  return [X, Y, Z];
}

// Local value changes for the same sculpted planes in diffuse light.
export function complexionShade(i, x, y, z) {
  const u = abs(x),
    f = ramp((z - 53) / 50);
  const fold =
    bell((u - (24 + (1641 - y) * 0.47)) / 3.8) * bell((y - 1628) / 22);
  const cheek = bell((u - 47) / 21) * bell((y - 1654) / 21);
  const eye =
    bell((u - 32) / 20) * bell((y - 1673 + 0.008 * (u - 32) ** 2) / 3.8);
  const socket = bell((u - 33) / 24) * bell((y - 1684) / 14);
  const tip = bell(x / 11) * bell((y - 1653) / 10);
  const nose = bell((u - 12) / 5.4) * bell((y - 1641) / 4.6);
  const smile = [0.18, 0.06, 0.14, 0.69, 0, 0.51][i];
  const dark =
    1 +
    f *
      (smile * (0.115 * cheek - 0.25 * fold - 0.23 * eye) -
        0.34 * nose +
        0.093 * tip -
        [0.06, 0.14, 0.11, 0.052, 0.17, 0.089][i] * socket);
  const tone = [
    [1.083, 1.14, 1.142],
    [1.01, 1.035, 1.06],
    [0.98, 1.035, 1.045],
    [1.008, 1.075, 1.052],
    [1.045, 1.075, 1.07],
    [0.95, 0.989, 0.969],
  ][i];
  return tone.map((c) => c * (1 + 0.5 * (dark - 1)));
}
