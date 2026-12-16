// Curly beard in head-local millimetres. The lower volume hangs forward
// of the shirt, with a narrower root, a rounded underside and loose tips.
export function anasBeard({
  grid,
  xyz,
  shade,
  random,
  tube,
  facePt,
  strandUV,
  vertexCount,
}) {
  const { sin, cos, PI, abs, max, min, pow } = Math;
  const noise = () => 2 * random() - 1,
    tau = PI * 2;
  const mix = (x, y, t) => x + (y - x) * t;
  const sat = (n) => min(1, max(0, n));
  const smooth = (t) => sat(t) ** 2 * (3 - 2 * sat(t));
  // height, half-width, forward edge, rear edge
  const rings = [
    [1603, 61, 115, 27],
    [1587, 67, 128, 27],
    [1572, 68, 135, 32],
    [1554, 68, 146, 41],
    [1538, 73, 157, 53],
    [1525, 70, 161, 60],
    [1516, 60, 154, 72],
    [1510, 40, 143, 87],
    [1508, 0, 111, 111],
  ];
  function volume(a, v, extra = 0) {
    const t = sat(v) * (rings.length - 1),
      k = min(rings.length - 2, Math.floor(t));
    const [y, r, f, b] = rings[k].map((q, j) => mix(q, rings[k + 1][j], t - k));
    const s = sin(a),
      c = cos(a),
      shoulder = smooth((0.57 - v) / 0.57);
    const ripple =
      2.1 * sin(8 * a + 7 * v) +
      1.35 * sin(17 * a - 11 * v) +
      0.74 * sin(38 * a + 17 * v);
    const rad = extra + ripple * (1 - v ** 8);
    const lift =
      shoulder * (38 * s * s - 11 * max(0, -c)) +
      7 * s * s * v +
      3.2 * sin(7 * a + 1.3) * v;
    return [
      s * (r + rad) + sin(PI * v) * 1.6,
      y + lift + 1.8 * sin(5 * a + v * 8) * (1 - v ** 6) - extra * v * v,
      mix(b, f, 0.5 + 0.5 * c) +
        c * rad +
        3 * sin(3 * a + v * 7) * (1 - v ** 6),
    ];
  }
  strandUV(vertexCount(), 80, 36, 1.55);
  grid(80, 36, 0x342f32, (a, v) => [
    ...xyz(volume(a, v)),
    "Head",
    shade(
      0x39343a,
      0.93 +
        0.13 * sin(23 * a + 9 * v) +
        0.1 * cos(11 * a - 16 * v) +
        0.17 * noise(),
    ),
  ]);
  // Ribbons bend and curl independently. Two-sided facets keep the fine
  // strands visible without using transparent cards or painted outlines.
  function curl(a, begin, end, loose, light) {
    const phase = random() * tau,
      f = 1.9 + random() * 2.7;
    const pitch = noise() * 0.39,
      radius = 1.65 + 3.3 * random();
    const width = (light ? 0.24 : 0.46) + 0.45 * random();
    const base = light
      ? random() < 0.35
        ? 0x938d8a
        : 0x706b6b
      : [0x30272a, 0x251f22, 0x42393b, 0x352e30][Math.floor(random() * 4)];
    const count = 21;
    grid(
      1,
      count,
      base,
      (_, t, u) => {
        const p = phase + t * tau * f,
          angle =
            a + pitch * t + sin(p) * radius * 0.018 + cos(p * 0.58) * 0.022;
        const w = (u - 0.5) * width * (0.22 + 0.88 * sin(PI * t) ** 0.45);
        const v = mix(begin, end, t) + 0.032 * cos(p + 0.5);
        const over =
          loose * (0.23 + 0.77 * sin(PI * t)) + radius * 0.75 * cos(p) + 1.25;
        const q = volume(angle, v, over);
        q[0] += w * cos(angle) + radius * 0.57 * cos(1.28 * p);
        q[1] += 2.6 * sin(p * 0.85) + min(0, 1 - v) * 116;
        q[2] += -w * sin(angle) + radius * 0.5 * sin(1.4 * p);
        return [
          ...xyz(q),
          "Head",
          shade(base, 1.04 + 0.24 * cos(p + 0.3) + 0.07 * noise()),
        ];
      },
      false,
      false,
    );
  }
  for (let k = 0; k < 1100; k++) {
    const a = noise() * (k % 5 ? 1.88 : PI);
    const begin = 0.72 * random() ** 1.45;
    const end = min(0.89 + random() * 0.19, begin + 0.23 + 0.35 * random());
    curl(a, begin, end, 2 + random() ** 2 * 11, random() < 0.14);
  }
  // Sideburns and the transition into the beard, with fine lighter hairs.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 145; k++) {
      const u = random(),
        q = random(),
        start = 1661 + 14 * q - u * 48;
      const z = 28 + u * 70;
      const x = 74 - 13 * u ** 2;
      const color = random() < 0.13 ? 0x918789 : 0x393032;
      const pts = [];
      for (let j = 0; j <= 8; j++) {
        const v = j / 8;
        pts.push([
          side * (x + 4.5 * sin(v * PI) + noise() * 2.4),
          mix(start, 1578 - 22 * random(), v),
          z + v * 15 + 2.5 * noise(),
        ]);
      }
      tube(
        pts,
        (t) => (0.22 + 0.12 * q) * sin(PI * t) ** 0.55,
        shade(color, 0.75 + random() * 0.66),
        9,
        3,
      );
    }
    // Moustache fans over the lip and continues below each corner.
    for (let j = 0; j < 135; j++) {
      const u = random(),
        h = noise();
      const x = 1.8 + u * 28,
        z = 134 - 0.014 * x * x;
      const pts = [
        [x, 1634 - 7 * u + h * 2, z - 3],
        [x + 4, 1629 - 8 * u + h * 2, z + 4],
        [x + 9, 1624 - 10 * u * u + h * 3, z + 4 - 6 * u],
        [x + 11, 1619 - 23 * u ** 3 + h * 3, z - 1 - 7 * u],
      ];
      tube(
        pts.map(([x, y, z]) => facePt(side * x, y, z)),
        (t) => (0.31 + 0.13 * h) * (1 - 0.85 * t),
        shade(random() < 0.095 ? 0xa39993 : 0x302728, 1 + 0.35 * noise()),
        7,
        3,
      );
    }
  }
}
