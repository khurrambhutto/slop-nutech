// Small details from the campus outfits. Work in torso angle and metric
// height so the seams and ink share the garment's actual skin weights.
export function finishGarment({
  i,
  grid,
  outfit,
  outerLayer,
  follow,
  panel3D,
  ball,
  sweep,
  shade,
  coat,
  spineAt,

  edgeLine,
}) {
  const surface = (a, y, lift) =>
    outfit(a, y, outerLayer + lift, { outer: true });
  function mark(color, x, y, w, h, lift, n = 2) {
    grid(
      n,
      n,
      color,
      (_, v, u) => surface(x + w * u, y - h * v, lift),
      false,
      false,
    );
  }
  if (i === 1) {
    // Roll the front lip of the hood from the nape into two crossing
    // folds at the throat. Both ends tuck under the drawstring eyelets.
    for (const side of [-1, 1]) {
      grid(
        42,
        15,
        coat,
        (_, v, u) => {
          const theta = side * (-0.16 + u * 2.34);
          const f = Math.max(0, Math.cos(theta));
          const y =
            1.549 -
            0.056 * f * f -
            0.039 * v +
            0.008 * Math.sin(u * 6 + side * 0.55) * f;
          const roll = Math.sin(v * Math.PI);
          const depth = 0.003 + 0.011 * roll + 0.003 * side * f;
          const pt = surface(theta, y, depth);
          const k = Math.min(1, Math.max(0, (y - 1.457) / 0.094));
          pt[3] = { Neck: k * 0.38, Spine2: 1 - k * 0.38 };
          return [
            ...pt,
            shade(
              coat,
              0.83 + 0.2 * roll - 0.21 * v + 0.07 * Math.cos(5 * u + side),
            ),
          ];
        },
        side < 0,
        false,
      );
    }
    // Two overlapping print blocks and a muted disk on Khurram's hoodie.
    grid(
      48,
      10,
      0x92938c,
      (a, v) =>
        surface(
          0.018 + v * 0.318 * Math.cos(a),
          1.255 + v * 0.062 * Math.sin(a),
          0.0018,
        ),
      true,
      true,
    );
    mark(0x766e62, -0.315, 1.338, 0.212, 0.044, 0.0027, 6);
    mark(0x766e62, -0.315, 1.288, 0.212, 0.006, 0.0027);
    mark(0x594f46, 0.008, 1.355, 0.295, 0.131, 0.0032, 12);
    const font = {
      C: [7, 4, 4, 4, 7],
      R: [6, 5, 6, 5, 5],
      E: [7, 4, 6, 4, 7],
      A: [2, 5, 7, 5, 5],
      T: [7, 2, 2, 2, 2],
      I: [7, 2, 2, 2, 7],
      V: [5, 5, 5, 5, 2],
      "-": [0, 0, 7, 0, 0],
    };
    function line(word, y) {
      for (let k = 0; k < word.length; k++)
        font[word[k]].forEach((bits, row) => {
          for (let c = 0; c < 3; c++)
            if (bits & (4 >> c))
              mark(
                0xf4ecdc,
                0.035 + 0.046 * k + 0.0115 * c,
                y - 0.0039 * row,
                0.01165,
                0.00395,
                0.0042,
                1,
              );
        });
    }
    line("CREA-", 1.274);
    line("TIVE", 1.249);
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < [8, 4, 9][row]; k++)
        mark(
          0xddd5be,
          0.034 + k * 0.027,
          1.341 - 0.009 * row,
          0.019,
          0.004,
          0.0043,
          1,
        );
  }
  if (i === 0) {
    for (const side of [-1, 1]) {
      for (const d of [0, 0.005]) {
        const pts = Array.from({ length: 17 }, (_, n) => {
          const t = n / 16;
          return follow(
            side * (0.53 + t * 0.96),
            1.465 - 0.093 * t + 0.012 * Math.sin(Math.PI * t) + d,
            outerLayer + 0.0018,
          );
        });
        sweep(shade(coat, d ? 1.18 : 0.57), pts, 0.0013, spineAt, 22, 6);
      }
    }
    panel3D(
      shade(coat, 0.93),
      [
        [0.405, 1.433],
        [0.58, 1.441],
        [0.633, 1.372],
        [0.464, 1.365],
      ],
      outerLayer + 0.002,
      0.004,
      { stitch: true },
    );
    ball(
      0x382e28,
      follow(0.538, 1.388, outerLayer + 0.008),
      [0.008, 0.008, 0.004],
      [0, 0.4, 0],
      "Spine2",
      10,
    );
  }
  if (i === 2) {
    // Small stitched chest emblem.
    for (let k = 0; k < 3; k++)
      mark(
        0x8d969c,
        0.548 + k * 0.023,
        1.338 - k * 0.003,
        0.014,
        0.012,
        0.0029,
      );
    mark(0x8d969c, 0.63, 1.334, 0.092, 0.004, 0.0029, 5);
  }
  if (i === 4) {
    panel3D(
      shade(coat, 0.72),
      [
        [0.495, 1.361],
        [1.044, 1.377],
        [1.044, 1.351],
        [0.495, 1.335],
      ],
      outerLayer + 0.002,
      0.004,
      { stitch: true },
    );
    const pts = Array.from({ length: 16 }, (_, j) =>
      follow(
        0.5 + (0.54 * j) / 15,
        1.348 + (0.016 * j) / 15,
        outerLayer + 0.007,
      ),
    );
    sweep(0x18181d, pts, 0.003, spineAt, 18, 6);
    edgeLine(
      (y) => 0.52 + (1.348 - y) * 0.57,
      1.348,
      1.309,
      0x707078,
      0.0024,
      outerLayer + 0.008,
    );
  }
}
