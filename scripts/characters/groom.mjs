// Secondary guide curves and per-character silhouette shaping.
// Units are millimetres in the shared Rocketbox bind space.
const { sin, cos, abs, exp, PI, max, min, sign } = Math;

const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v));
const smooth = (t) => {
  const c = clamp(t);
  return c * c * (3 - 2 * c);
};
const gauss = (t) => exp(-t * t);
const mix = (a, b, t) => a + (b - a) * t;

// Smoothly compress excess beyond `floor` while leaving values <= `floor`
// untouched so hair never crosses inside the skull surface.
function compressAbove(v, floor, keep) {
  const e = v - floor;
  return e > 0 ? v - (1 - keep) * e * smooth(e / 12) : v;
}

export function styleHair(i, x, y, z) {
  let X = x,
    Y = y,
    Z = z;
  const ax = abs(x),
    sx = sign(x);
  // Safe upper-cranium envelope (mm), strictly outside the warped skull mesh.
  const domeY = 1813 - 0.0036 * x * x - 0.0016 * (z - 12) ** 2;
  const top = smooth((y - 1758) / 30);
  const upperFront = smooth((y - 1752) / 28);

  if (i === 0) {
    // Saqlain: untidy, airy, high off-centre parted curtains with soft layered sides.
    const frontCrown = smooth((z + 40) / 85);
    const leftWing = gauss((x + 38) / 36);
    const rightWing = gauss((x - 42) / 34);
    const partNotch = gauss((x - 7) / 14) * smooth((z - 22) / 55);
    const airyTip =
      smooth((y - 1810) / 28) *
      (3.0 * sin(x * 0.13 + 0.6) + 2.2 * cos(z * 0.09 - x * 0.05));

    Y +=
      top * frontCrown * (7 * leftWing + 5 * rightWing - 3 * partNotch) +
      airyTip;
    // Keep the parted valley safely above the scalp dome and cap extreme tips.
    Y = max(Y, min(y, domeY + 4));
    Y = compressAbove(Y, 1858, 0.38);
    Z += top * smooth((z - 38) / 58) * (leftWing + rightWing) * 3.2;
    Z = mix(Z, compressAbove(Z, 115, 0.5), upperFront);

    // Lift the heavy low-hanging viewer's-left fringe off the brow into an airy curtain.
    const droop =
      smooth((-x - 16) / 26) *
      smooth((z - 70) / 36) *
      smooth((1786 - y) / 48) *
      smooth((y - 1672) / 30);
    Y += 15 * droop;
    X -= 3.5 * droop;
    Z -= 7 * droop;

    // Trim excessive lower-side ballooning while keeping full airy upper curtain wings.
    const sideKeep = mix(0.42, 0.65, smooth((y - 1755) / 45));
    const rFloor = mix(93, 88, smooth((y - 1755) / 48));
    X = sx * compressAbove(abs(X), rFloor, sideKeep);

    // Full layered back rounding gently inward toward the lower nape.
    const midBack = smooth((-z - 25) / 55) * gauss((y - 1720) / 58);
    Z -= 4.5 * midBack;
    const lowNape = smooth((1665 - y) / 45) * smooth((-z - 35) / 45);
    X *= 1 - 0.05 * lowNape;
    Z += 4 * lowNape;
  } else if (i === 1) {
    // Khurram: thick, softly domed wavy medium-short hair, no flat boxy corners.
    const dome = gauss((x - 10) / 54) * smooth((z + 75) / 85);
    Y += top * 10 * dome;
    Y = compressAbove(Y, 1838, 0.35);

    // Round off the boxy upper corners into a natural thick silhouette.
    const rFloor = 92 - 14 * smooth((y - 1752) / 42);
    X = sx * compressAbove(ax, rFloor, 0.44);
    const corner = smooth((ax - 50) / 26) * smooth((y - 1766) / 28);
    Y = mix(Y, compressAbove(Y, domeY + 6, 0.52), corner);

    // Soften the forward visor-like forehead shelf in side profile.
    Z = mix(Z, compressAbove(Z, 105, 0.56), upperFront);

    // Keep soft, thick, rounded occipital fullness down toward the collar.
    const backFull =
      smooth((-z - 24) / 55) * gauss((y - 1715) / 64) * gauss(x / 70);
    Z -= 7.5 * backFull;
    Y -= 13 * smooth((-z - 40) / 38) * smooth((1698 - y) / 72);
  } else if (i === 2) {
    // Ali: lush brushed-back pompadour with sleeker sides and flowing medium-long back.
    const pomp = gauss(x / 48) * smooth((z + 25) / 75);
    const fillNotch =
      smooth((z - 52) / 42) *
      smooth((1815 - y) / 45) *
      smooth((y - 1742) / 24) *
      gauss((x + 44) / 24);
    Y += top * 11 * pomp + 9 * fillNotch;
    Y = compressAbove(Y, 1854, 0.35);

    // Smooth brushed-back rake at the front crest instead of a forward shelf.
    Z = mix(Z, compressAbove(Z, 107, 0.54), smooth((y - 1764) / 28));
    Z -= 4.5 * smooth((y - 1802) / 36) * smooth((z - 32) / 65);

    // Sleek brushed-back sides tapering cleanly below the elevated pompadour.
    const rFloor = 94 - 16 * smooth((y - 1748) / 44);
    X = sx * compressAbove(ax, rFloor, 0.38);
    const corner = smooth((ax - 50) / 24) * smooth((y - 1768) / 26);
    Y = mix(Y, compressAbove(Y, domeY + 6, 0.48), corner);

    // Full medium-long wavy back flowing cleanly down the nape.
    const backFlow =
      smooth((-z - 20) / 52) *
      smooth((1805 - y) / 42) *
      smooth((y - 1605) / 35) *
      gauss(x / 72);
    Z -= 8.5 * backFlow;
    Y -= 6 * smooth((-z - 42) / 45) * smooth((1695 - y) / 50);
  } else if (i === 3) {
    // Anas: pronounced upswept centre quiff with tight, close-tapered sides and neat back.
    const quiffX = gauss((x + 7) / 31);
    const quiffZ = smooth((z - 12) / 54) * gauss((z - 90) / 58);
    const quiff = top * quiffX * quiffZ;

    // Bold upward surge in the front-centre quiff, curled cleanly up-and-back.
    Y += 14 * quiff;
    X -= 6 * quiff;
    Y = compressAbove(Y, 1869, 0.32);
    Z = mix(Z, compressAbove(Z, 108, 0.42), smooth((y - 1760) / 28));
    Z -= 6.5 * smooth((y - 1815) / 35) * quiffX * smooth((z - 45) / 52);

    // Lower, sleeker mid-crown behind the quiff so the front crest dominates in profile.
    const midBack = smooth((34 - z) / 54) * smooth((z + 82) / 44);
    Y = mix(Y, compressAbove(Y, domeY + 5, 0.4), midBack);

    // Subtle natural crown cowlick at upper-back top.
    const crownTuft =
      gauss((z + 70) / 26) * gauss(x / 38) * smooth((y - 1775) / 26);
    Y += 4 * crownTuft;
    Z -= 3 * crownTuft;

    // Close tapered sides hugging the skull cleanly without exposing scalp.
    const rSide = 91.5 - 15.5 * smooth((y - 1742) / 46);
    const sideKeep = mix(0.22, 0.44, quiffX * smooth((y - 1795) / 32));
    X = sx * compressAbove(ax, rSide, sideKeep);

    // Drop outer top corners cleanly into the tight vertical side taper.
    const sideTop = smooth((ax - 34) / 24) * smooth((y - 1762) / 26);
    Y = mix(Y, compressAbove(Y, domeY + 2, 0.28), sideTop);

    // Cleanly tapered short lower back.
    const lowBack = smooth((1758 - y) / 48) * smooth((-z - 45) / 42);
    Z = mix(Z, -compressAbove(-Z, 100, 0.42), lowBack);
  } else if (i === 4) {
    // Sami: crisp high-fade sides with a compact, softly rounded short textured crop.
    const crop = gauss(x / 44) * smooth((z + 45) / 75);
    Y += top * (2.5 * crop + 1.5 * crop * smooth((z - 38) / 45));
    Y = compressAbove(Y, 1825, 0.3);

    // Eliminate boxy corner horns and keep the high-fade sides tight.
    const rSide = 92 - 15 * smooth((y - 1745) / 42);
    X = sx * compressAbove(ax, rSide, 0.24);
    const sideTop = smooth((ax - 44) / 24) * smooth((y - 1762) / 24);
    Y = mix(Y, compressAbove(Y, domeY + 2, 0.32), sideTop);

    // Keep the front edge compact and lightly textured rather than shelf-like.
    Z = mix(Z, compressAbove(Z, 106, 0.62), smooth((y - 1762) / 26));
  } else if (i === 5) {
    // Saqib: smooth, controlled dark wave across the front into medium-long wavy back ends.
    // Tame the heavy forward overhanging bulge over the forehead.
    Z = mix(Z, compressAbove(Z, 105, 0.44), smooth((y - 1746) / 28));

    // Counter the sharp viewer's-left forehead notch and shape a smooth arching wave.
    const fillWave =
      smooth((z - 50) / 44) *
      smooth((1815 - y) / 46) *
      smooth((y - 1742) / 24) *
      gauss((x + 46) / 30);
    const waveArch = gauss((x + 18) / 48) * smooth((z + 20) / 70);
    Y += 18 * fillWave + top * 6.5 * waveArch;

    // Keep the upper crown smooth and controlled without stray high spikes.
    Y = compressAbove(Y, 1837, 0.42);

    // Sleek, controlled upper temples sweeping back above the ears.
    const rUpper = 93 - 13 * smooth((y - 1742) / 46);
    const upperSide = smooth((y - 1720) / 32);
    X = mix(X, sx * compressAbove(ax, rUpper, 0.44), upperSide);

    // Medium-long wavy back flow with subtle outward curl behind the ears and at the nape.
    const napeZone =
      smooth((1735 - y) / 48) * smooth((y - 1595) / 32) * smooth((-z - 8) / 42);
    Z -= 7.5 * napeZone * (0.76 + 0.24 * cos(y * 0.09));
    X += sx * 4.5 * napeZone * smooth((ax - 38) / 32) * smooth((1705 - y) / 35);
    Y -= 17 * napeZone * smooth((1685 - y) / 45);
    X += sx * 5 * gauss((y - 1741) / 28) * smooth((ax - 50) / 25);
  }

  return [X, Y, Z];
}

export function groom({ i, random, tuft, tube, shade, hair }) {
  const noise = () => random() * 2 - 1;
  // Tapered wisps track a broader guide but break the top and side contours.
  function lock(path, r, d, loose = 2) {
    loose = Math.min(loose, 1);
    const free = path.map(([x, y, z]) => [
      x + noise() * 2.7,
      y + noise() * 3.8,
      z + noise() * 3.4,
    ]);
    tuft(free, r, d, 0);
    for (let j = 0; j < loose; j++) {
      const offset = noise() * r,
        lift = (0.2 + 0.5 * random()) * d;
      const pts = free.map(([x, y, z]) => [
        x + offset + noise() * 2,
        y + lift + noise() * 1.7,
        z + lift + noise() * 2.6,
      ]);
      tube(
        pts,
        (t) => (0.21 + 0.11 * sin(j + 1)) * sin(t * PI) ** 0.52,
        shade(hair, 0.8 + random() * 0.55),
        12,
        3,
      );
    }
  }

  // Crown base sweep tailored per individual span and height.
  const crownSpan = [1.14, 1.12, 1.06, 0.86, 0.92, 1.08][i];
  const crownY = [1832, 1815, 1827, 1818, 1803, 1822][i];
  const crownShift = [4, 15, 3, -5, 3, -14][i];
  const midDrop = i === 3 ? 14 : 7;
  for (let n = 0; n < 26; n++) {
    const u = n / 25,
      x = u * 2 - 1,
      h = noise() * (i === 4 ? 4.5 : 6.5);
    const a = crownSpan * x,
      c = cos(a),
      s = sin(a);
    const Y = crownY + h;
    const front = Y - 9 - (1 - c) * 64;
    const high = Y - (1 - c) * 76;
    const p = s * (i === 3 || i === 4 ? 66 : 72);
    lock(
      [
        [p * 0.9, 1756 + 5 * c, 90 * c],
        [p + crownShift * 0.45, front - 10, 92 * c],
        [p + crownShift * 0.76, high, 50 * c],
        [p + crownShift, high - midDrop, 6],
        [p + crownShift * 0.57, high - 24, -56 * c],
        [p, high - 64, -88 * c],
      ],
      i === 4 ? 5.6 : i === 3 ? 7.2 : 8.4,
      i === 4 ? 4.0 : i === 3 ? 5.2 : 6.2,
    );
  }

  if (i === 0) {
    // Saqlain: untidy, airy, high off-centre parted curtains.
    for (const side of [-1, 1]) {
      for (let n = 0; n < 19; n++) {
        const t = n / 18,
          s = side,
          x = 7 - 12 * t,
          y = 1829 + sin(t * PI) * 11 + 8 * noise();
        lock(
          [
            [x, 1762, 92 - 14 * t],
            [x + 17 * s, 1802 + 5 * sin(t * PI), 109 - 19 * t],
            [x + 44 * s, y - 6, 93 - 48 * t],
            [64 * s, y - 22, 65 - 56 * t],
            [80 * s, 1770 + noise() * 11, 50 - 70 * t],
            [84 * s, 1724 + noise() * 14, 28 - t * 76],
          ],
          5.5,
          4.7,
          4,
        );
      }
    }
    // Airy, messy lifting wisps along both parted curtain crests.
    for (let j = 0; j < 3; j++) {
      const side = j % 3 === 0 ? 1 : -1;
      const x = 7 + side * (8 + random() * 18),
        y = 1838 + noise() * 12;
      tube(
        [
          [7 + noise() * 5, 1776, 91],
          [x + noise() * 8, 1818 + random() * 8, 100],
          [x + 24 * side, y, 70 + noise() * 14],
          [x + 50 * side, y - 16, 48],
          [76 * side, 1778, 24],
        ],
        (t) => (0.36 + 0.15 * sin(j)) * sin(PI * t) ** 0.55,
        shade(hair, 0.85 + 0.4 * random()),
        15,
        4,
      );
    }
  } else if (i === 1) {
    // Khurram: thick, softly domed wavy locks sweeping subtly from left to right.
    for (let n = 0; n < 26; n++) {
      const u = n / 25,
        x = u * 108 - 54;
      const top = 1818 - 0.0052 * (x - 10) ** 2 + noise() * 5.5;
      const z = 100 - 0.0046 * x * x;
      lock(
        [
          [x, 1750 + noise() * 6, z - 20],
          [x + 7, 1776 + noise() * 6, z - 1],
          [x + 28, top - 6, z - 4],
          [x + 17, top + 1, z - 36],
          [x + 4, top - 16, z - 82],
        ],
        5.8,
        5.2,
        3,
      );
    }
  } else if (i === 2) {
    // Ali: brushed-back pompadour wave sweeping smoothly up and back into a full nape.
    for (let n = 0; n < 28; n++) {
      const u = n / 27,
        x = u * 106 - 53;
      const top = 1823 - 0.0045 * x * x + noise() * 5.5;
      const z = 102 - 0.0048 * x * x;
      const wave = 4 * sin(u * PI * 2);
      lock(
        [
          [x, 1752 + noise() * 6, z - 16],
          [x * 0.98 + wave * 0.4, 1785 + noise() * 6, z + 1],
          [x * 1.1 + wave - 16, top - 4, z - 22],
          [x * 1.03 + wave * 0.5 - 15, top - 5, z - 54],
          [x * 0.85, top - 34, z - 102],
        ],
        5.8,
        5.4,
        3,
      );
    }
  } else if (i === 3) {
    // Anas: pronounced upswept centre quiff rising steeply above close tapered sides.
    for (let n = 0; n < 24; n++) {
      const u = n / 23,
        x = -36 + u * 62;
      const peak = 1832 - abs(x + 6) * 0.48 + noise() * 6;
      lock(
        [
          [x, 1756, 84],
          [x + 2, 1792, 105],
          [x - 7, peak, 89],
          [x + 7, peak - 6, 65],
          [x + 11, 1810, 22],
        ],
        6.5,
        6.5,
        3,
      );
    }
    // Fine upswept crest wisps for a natural organic quiff contour.
    for (let j = 0; j < 7; j++) {
      const x = -28 + (j / 13) * 44 + noise() * 4;
      const peak = 1837 - abs(x + 6) * 0.5 + random() * 6;
      tube(
        [
          [x, 1772, 91],
          [x + noise() * 4, 1812, 106],
          [x + noise() * 6, peak, 94],
          [x + 6, peak - 10, 58],
          [x + 10, 1814, 22],
        ],
        (t) => (0.34 + 0.12 * sin(j)) * sin(PI * t) ** 0.55,
        shade(hair, 0.85 + 0.4 * random()),
        14,
        4,
      );
    }
  } else if (i === 4) {
    // Sami: neat, compact short textured crop with rounded corners and no flare.
    for (let k = 0; k < 20; k++) {
      const x = (k / 19 - 0.5) * 116;
      const y = 1803 - 0.0048 * x * x;
      tuft(
        [
          [x, 1748, 70],
          [x - 2, y - 14, 88 - 0.004 * x * x],
          [x + 2, y, 58],
          [x + 4, y - 10, 18],
        ],
        8.2,
        6.4,
      );
    }
    for (let n = 0; n < 30; n++) {
      const x = (n / 29 - 0.5) * 122,
        z = 100 - 0.006 * x * x;
      const h = 1806 - 0.0046 * x * x + noise() * 4.5;
      lock(
        [
          [x * 0.86, 1744 + noise() * 6, z - 20],
          [x * 0.92 - 2, 1768 + noise() * 5, z - 2],
          [x * 1.04 - 9, h - 7, z - 8],
          [x * 1.09 - 5, h + noise() * 3.5, z - 36],
          [x * 0.94 + 3, h - 16, z - 70],
        ],
        4.4,
        3.8,
        3,
      );
    }
  } else if (i === 5) {
    // Saqib: sleek, controlled dark wave sweeping from the offset part back behind the ears.
    for (let j = 0; j < 22; j++) {
      const u = j / 21;
      lock(
        [
          [34 - u * 8, 1766 + u * 6, 88 - u * 14],
          [4 - u * 6, 1796 + u * 16, 106 - u * 22],
          [-26 - u * 8, 1810 + u * 14, 104 - 30 * u],
          [-56 - u * 6, 1788 + u * 10, 82 - 34 * u],
          [-78, 1756 + u * 8, 34 - 44 * u],
          [-74 - u * 4, 1696 + u * 18, -36 - u * 38],
        ],
        5.6,
        4.5,
        3,
      );
    }
    // Matching controlled wavy sweep along the viewer's-right (+X) side into the wavy back.
    for (let j = 0; j < 10; j++) {
      const u = j / 9;
      lock(
        [
          [34 + u * 12, 1768 + u * 8, 86 - u * 18],
          [60 + u * 8, 1782 + u * 6, 68 - u * 26],
          [78, 1756 + u * 6, 22 - u * 38],
          [75 + u * 4, 1694 + u * 16, -42 - u * 34],
        ],
        5.4,
        4.3,
        2,
      );
    }
  }

  // Side locks: tight and short for Anas & Sami, sleek swept-back for Ali & Saqib,
  // natural medium-layered for Saqlain & Khurram.
  const sideW = [94, 91, 90, 84, 82, 91][i];
  const sideMax = [13, 12, 12, 6, 8, 13][i];
  const sideDepth = i === 3 || i === 4 ? 2.2 : 3.6;
  for (const s of [-1, 1]) {
    for (let j = 0; j < sideMax; j++) {
      const v = j / 12,
        y = 1784 - 67 * v,
        z = 49 - 16 * v;
      const tailFlare = i === 5 && j >= 7 ? (j - 6) * 2.2 : 0;
      const tailZ = i === 2 || i === 5 ? z - 122 : z - 114;
      lock(
        [
          [s * 55, y + 4, z + 18],
          [s * (sideW - 10), y + 12, z + 14],
          [s * sideW, y - 10, z - 26],
          [s * (sideW - 6), y - 40, z - 84],
          [s * (sideW - 26 + tailFlare), y - 68, tailZ],
        ],
        (i === 3 || i === 4 ? 4.8 : 5.8) + random() * 1.8,
        sideDepth,
        i === 3 || i === 4 ? 1 : 2,
      );
    }
  }
}
