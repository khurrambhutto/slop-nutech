import { base, cafeEntry, besideCafe } from "../indoors/floors";
// Coordinates are relative to the centre of the main doors, facing the plaza.
export function academic({
  B,
  C,
  sign,
  wall,
  shade,
  leaves,
  glass,
  seal,
  panel,
  tree,
  palm,
  light,
}) {
  const ivory = "#fbf1da",
    stone = "#8a7a6e",
    charcoal = "#514744",
    aluminum = "#302e31",
    steel = "#444244",
    slate = "#595755";
  const part = (x, y, z, w, h, d, col, ...rest) =>
    B(x - 7, y, z - 128, w, h, d, col, ...rest);
  const column = (x, z, w, d, h, col) => part(x, h / 2, z, w, h, d, col);
  function rail(x, y, z, w) {
    for (let j = 0; j < 5; j++)
      part(
        x,
        y + 0.14 + j * 0.204,
        z,
        w,
        j === 4 ? 0.065 : 0.035,
        0.054,
        steel,
      );
    const count = Math.ceil(w / 1.43);
    for (let i = 0; i <= count; i++)
      part(x - w / 2 + (i * w) / count, y + 0.48, z, 0.07, 0.97, 0.075, steel);
  }
  function glazing(x, y, z, w, h, cols, rows) {
    // Shadow reveal, powder-coated frame, sill cap and a flashing above the glass.
    part(x, y, z, w + 0.24, h + 0.23, 0.096, "#64584a");
    part(x, y, z + 0.054, w + 0.122, h + 0.116, 0.119, aluminum);
    part(x, y, z + 0.117, w, h, 0.048, glass);
    for (const s of [-1, 1])
      part(
        x + s * (w * 0.5 + 0.052),
        y,
        z + 0.144,
        0.065,
        h + 0.134,
        0.117,
        steel,
      );
    part(x, y - h * 0.5 - 0.095, z + 0.107, w + 0.31, 0.078, 0.341, "#b7ad98");
    part(x, y - h * 0.5 - 0.15, z + 0.043, w + 0.24, 0.052, 0.184, "#524844");
    part(x, y + h * 0.5 + 0.077, z + 0.09, w + 0.22, 0.071, 0.23, "#8e806f");
    for (let i = 1; i < cols; i++)
      part(x - w / 2 + (i * w) / cols, y, z + 0.174, 0.052, h, 0.065, aluminum);
    for (let i = 1; i < rows; i++)
      part(x, y - h / 2 + (i * h) / rows, z + 0.174, w, 0.062, 0.065, aluminum);
  }
  function soffit(x, y, z, w, d) {
    part(x, y - 0.02, z, w, 0.074, d, "#c7b59c");
    part(x, y - 0.075, z + d / 2 - 0.077, w, 0.11, 0.13, "#56483e");
    const bays = Math.ceil(w / 2.99);
    for (let i = 0; i < bays; i++) {
      const a = x - w / 2 + ((i + 0.5) * w) / bays;
      part(a, y - 0.083, z + 0.144, 0.279, 0.072, 0.279, aluminum);
      part(
        a,
        y - 0.126,
        z + 0.144,
        0.192,
        0.026,
        0.192,
        "#ffeed5",
        0,
        0,
        0,
        light,
      );
      if (i > 0) part(a - w / bays / 2, y - 0.068, z, 0.034, 0.038, d, steel);
    }
  }
  // Wrapped limestone corners, weep joints and granite skirting.
  function facing(x, z, w, h, stoneTone, joint) {
    let cols = Math.round(w / 1.5),
      rows = Math.ceil(h / 1.08);
    for (let r = 0; r < rows; r++) {
      part(x, ((r + 0.5) * h) / rows, z, w, 0.017, 0.028, joint);
    }
    for (let c = 1; c < cols; c++)
      part(x - w / 2 + (c * w) / cols, h / 2, z, 0.021, h, 0.028, joint);
    part(x, 0.68, z + 0.054, w, 1.36, 0.134, stoneTone);
    part(x, 1.4, z + 0.11, w, 0.1, 0.18, "#938a7f");
    for (let k = 0; k < 5; k++)
      part(x, 0.27 * k + 0.07, z + 0.126, w, 0.022, 0.031, joint);
    for (let i = 1; i < cols * 2; i++)
      part(
        x - w / 2 + (i * w) / (2 * cols),
        0.68,
        z + 0.126,
        0.019,
        1.36,
        0.031,
        joint,
      );
  }
  // Two library storeys cap the teaching floors. The top slab is set
  // back slightly from the stone parapet on the west stair core.
  const roof = 36.5;
  part(2, (11.36 + roof) / 2, -9.1, 58, roof - 11.36, 18.2, ivory);
  part(2, 1.24, -9.1, 58, 2.48, 18.2, stone);
  for (const s of [-1, 1]) {
    const w = s < 0 ? 23.2 : 27.2;
    if (s < 0) {
      besideCafe(-27, -3.8, (x, width) =>
        column(x, -0.01, width, 0.08, 11.4, ivory),
      );
      besideCafe(-27, -1.64, (x, width) => wall(x - 7, -128, width, 0.23));
    } else {
      column(3.8 + w / 2, -0.01, w, 0.08, 11.4, ivory);
      wall(-7 + 1.64 + (w + 2.16) / 2, -128, w + 2.16, 0.23);
    }
    wall(-7 + s * 2.95, -126.18, 1.04, 3.39);
    column(s * (s < 0 ? 25.1 : 27), -9.1, s < 0 ? 4 : 8, 18.2, 11.4, stone);
  }
  wall(-5, -146.24, 58, 0.24);
  wall(-34, -137, 0.25, 18);
  wall(24, -137, 0.25, 18);
  part(0, 1.23, 0, 7.6, 2.46, 0.16, stone);
  part(0, 8.48, 0, 7.6, 6.07, 0.09, ivory);
  // Outer piers, parapets and rooftop solar arrays.
  column(28.5, -6, 6, 17, 37.45, "#7c685b");
  column(5.48, 1.18, 3.65, 2.34, 36.6, "#6d5b50");
  column(-25, 1.95, 4, 3.6, 36.97, "#7c6a5e");
  part(1.7, 36.8, 0.74, 59.7, 1.16, 3.5, stone);
  part(2, 37.43, 0.74, 59.8, 0.17, 3.59, charcoal);
  for (let x of [-13, 4]) part(x, 38.23, -1, 3, 2.3, 4, stone);
  for (let i = 0; i < 10; i++) {
    part(10 + i * 1.46, 38.4, 2.37, 1.38, 0.085, 2.46, "#273949", 0.41);
    part(10 + i * 1.46, 37.93, 1.78, 0.06, 1.09, 0.06, steel);
  }
  for (let i = 0; i < 8; i++) {
    const y = 2.15 + i * 4.25;
    for (let j = 0; j < 5; j++) {
      let x = 9.18 + j * 3.56;
      glazing(x, y + 1.9, 0.02, 2.14, 1.57, 2, 1);
      part(x + 1.78, y + 1.88, 0.065, 0.56, 4.19, 0.25, ivory);
      if (i === 0) glazing(x, 0.88, 0.03, 2.15, 1.09, 3, 1);
    }
    if (i > 0) {
      part(16.49, y, 0.87, 18.48, 0.76, 2.02, stone);
      soffit(16.49, y - 0.38, 0.99, 18.48, 1.78);
      for (let j = 1; j < 10; j++)
        part(7.26 + j * 1.846, y, 1.887, 0.017, 0.74, 0.032, "#5a534c");
      part(16.49, y + 0.39, 0.88, 18.53, 0.085, 2.1, "#aea19a");
      part(16.49, y - 0.39, 1.75, 18.48, 0.07, 0.2, charcoal);
    }
  }
  for (let i = 0; i < 189; i++)
    part(25.2, 0.45 + i * 0.19, 0.48, 0.69, 0.07, 0.94, charcoal);
  facing(28.5, 2.505, 6, 37.45, "#524844", "#533d32");
  facing(5.48, 2.355, 3.65, 36.6, "#4e4a44", "#372f2a");
  facing(-21.18, 5.5, 8.16, 17.24, "#555352", "#615e59");
  // Roof edge brackets, solar panel frames and service enclosures.
  for (let i = 0; i < 11; i++) {
    let x = 9.27 + i * 1.46;
    part(x, 38.42, 2.37, 0.037, 0.112, 2.5, "#b6bdba", 0.41);
    part(x, 37.77, 3.3, 0.048, 0.92, 0.054, steel, -0.68);
  }
  for (const x of [-24, -21, -18]) {
    part(x, 38.2, 1.4, 2.72, 1.5, 1.95, "#b9aea2");
    for (let j = 0; j < 9; j++)
      part(x, 37.66 + j * 0.132, 2.398, 2.31, 0.067, 0.098, "#514e49");
    for (let s of [-1, 1])
      part(x + s * 1.23, 38.21, 2.407, 0.077, 1.3, 0.136, steel);
  }
  // Double height curtain wall, recessed lobby and upper galleries.
  glazing(-0.32, 13.96, 0.05, 7.69, 7.57, 9, 5);
  glazing(-0.32, 7.42, 0.07, 7.49, 2.36, 8, 2);

  for (const y of [10.03, 18.93, 23.18, 27.43, 31.68]) {
    part(-0.32, y, 1.7, 8.94, 0.76, 3.74, stone);
    soffit(-0.32, y - 0.38, 1.96, 8.94, 3.23);
    rail(-0.32, y + 0.39, 3.53, 8.84);
    if (y > 16) glazing(-0.35, y + 1.88, 0.06, 7.72, 2.45, 8, 2);
  }
  for (let s of [-1, 1]) {
    part(s * 4.09, 5.85, 1.23, 0.43, 8.42, 2.97, ivory);
    part(s * 3.36, 2.12, 1.71, 1.76, 0.83, 3.84, ivory);
    rail(s * 3.36, 2.52, 3.59, 1.76);
    if (s === 1) part(0, 2.32, 1.74, 5.2, 0.36, 3.85, slate);
  }
  part(0, 5.75, 1.29, 8.02, 0.96, 2.84, ivory);
  soffit(0, 5.27, 1.35, 7.83, 2.67);
  part(0, 5.225, 2.71, 8.12, 0.047, 0.113, steel);
  sign("NUTECH", -6.974, 5.704, -125.258, 6.04, 0.97, "#88735e", "transparent");
  sign("NUTECH", -7, 5.74, -125.244, 6.04, 0.97, "#241f1d", "transparent");
  // Automatic header track, glazing transoms, and pair of illuminated wall sconces.
  part(0, 5.066, 0.23, 7.66, 0.203, 0.28, steel);
  part(0, 5.019, 0.351, 0.61, 0.172, 0.184, aluminum);
  part(0, 5.01, 0.451, 0.094, 0.053, 0.018, "#7fffab", 0, 0, 0, light);
  for (const side of [-1, 1]) {
    part(side * 3.99, 4.14, 2.77, 0.238, 0.897, 0.14, aluminum);
    part(
      side * 3.99,
      4.14,
      2.861,
      0.132,
      0.68,
      0.068,
      "#ffe1b0",
      0,
      0,
      0,
      light,
    );
    for (let h of [3.4, 3.51, 4.78])
      part(side * 2.69, h, 0.249, 2.16, 0.04, 0.076, steel);
    for (let h of [0.157, 0.38, 0.608, 0.832]) {
      part(side * 2.51, 1.35 + h, 5.69, 0.038, 0.038, 4.81, "#88847a", 0.549);
    }
  }
  for (const x of [-4.94, 5.13]) {
    C(x - 7, 0.33, -123.71, 0.66, 0.61, 0.66, "#716863");
    C(x - 7, 0.641, -123.71, 0.74, 0.11, 0.74, "#bdb5a4");
    C(x - 7, 0.692, -123.71, 0.62, 0.03, 0.62, "#453424");
    C(x - 7, 1.031, -123.71, 0.096, 0.697, 0.096, "#654631");
    leaves(x - 7, 1.44, -123.71, 1.24, 29);
    leaves(x - 7, 1.91, -123.71, 0.93, 21);
    wall(x - 7, -123.71, 0.64, 0.64);
    shade(x - 7, -123.71, 2.8, 2.3);
  }
  // Twelve stone steps, nosings and sloped metal handrails.
  for (let i = 0; i < 12; i++) {
    const z = 7.56 - i * 0.34,
      y = (i + 1) * 0.208;
    column(0, z, 5.05, 0.35, y, slate);
    part(0, y, z + 0.16, 5.1, 0.041, 0.08, "#acaaa4");
    if (i % 2 === 0)
      for (let s of [-1, 1])
        part(2.51 * s, y + 0.44, z, 0.067, 0.93, 0.067, steel);
  }
  for (const s of [-1, 1]) {
    for (let h of [0.42, 0.87])
      part(s * 2.51, 1.35 + h, 5.69, 0.074, 0.079, 4.81, steel, 0.549);
    wall(-7 + s * 2.54, -122.4, 0.12, 4.5);
  }

  wall(-1.52, -126.85, 3.65, 2.51);
  wall(21.5, -126.8, 6, 2.67);
  // Recessed end-wall windows are visible from the overlook and parking lane.
  for (const s of [-1, 1]) {
    const u = s < 0 ? -27 : 31;
    for (let k = 0; k < 8; k++) {
      const y = 4.06 + k * 4.25;
      for (let d of [-16, -12, -8, -4]) {
        part(u + 0.14 * s, y, d, 0.43, 2.21, 2.86, aluminum);
        part(u + 0.39 * s, y, d, 0.08, 2, 2.7, glass);
        part(u + 0.45 * s, y, d, 0.08, 2, 0.066, steel);
        part(u + 0.45 * s, y + 0.43, d, 0.08, 0.066, 2.7, steel);
        part(u + 0.24 * s, y - 1.16, d, 0.74, 0.13, 3.07, stone);
      }
      part(u + 0.09 * s, y + 2, -9.1, 0.95, 0.47, 17.63, stone);
    }
  }
  // Projecting west wing and second stair.
  const { left, right, foot, inner, outer } = cafeEntry;
  const landing = (left + right) / 2,
    width = right - left;
  // The courtyard wing is open to the dining room at ground level.
  const { doorLeft, turn: end } = cafeEntry;
  const span = end - doorLeft,
    center = (doorLeft + end) / 2;
  column(-9.6075, 1.74, 10.585, 3.46, 36.5, ivory);
  wall(-16.6075, -126.26, 10.585, 3.46);
  column(-24.13, 2.7, 2.26, 5.4, 36.5, ivory);
  wall(-31.13, -125.3, 2.26, 5.4);
  column(center, 2.7, span, 5.4, base, slate);
  part(center, 21.6, 2.7, span, 29.8, 5.4, ivory);
  // Brown surround with the tall grey panel, under a cream upper storey.
  part(-20, 11.9, 5.42, 10.6, 10.8, 0.05, stone);
  part(center + 0.1, 11.7, 5.46, span - 0.7, 10.4, 0.06, "#8b929c");
  for (const y of [28.9, 33.15])
    for (const x of [-23.1, -20.1, -17.1]) glazing(x, y, 5.4, 2.1, 1.4, 2, 1);
  part(-20, 31, 5.44, 10.6, 0.5, 0.1, stone);
  part(center, base + 2.1, 5.4, span, 4.2, 0.14, "#8b929c");
  wall(center - 7, 5.4 - 128, span, 0.14);
  part(end, base + 3.52, 4.425, 0.12, 1.4, 1.9, ivory);
  for (const z of [3.54, 5.31])
    part(end, base + 1.42, z, 0.16, 2.85, 0.12, aluminum);
  part(end, base + 2.83, 4.425, 0.16, 0.14, 1.89, aluminum);
  part(end, base + 3.16, 4.425, 0.16, 0.52, 1.89, "#123a37");
  sign(
    "CAFÉ",
    end - 7 + 0.09,
    base + 3.16,
    4.425 - 128,
    1.77,
    0.44,
    "#fff1ca",
    "transparent",
    Math.PI / 2,
  );
  part(-14.67, 18.31, 4.89, 21.9, 2.04, 2.17, stone);
  sign(
    "Academic Block",
    -27,
    22.6,
    -122.52,
    7.9,
    1.08,
    "#36343a",
    "transparent",
  );
  for (const y of [
    base - 0.4625,
    6.83,
    11.08,
    15.33,
    19.58,
    23.83,
    28.08,
    32.33,
  ]) {
    if (y < base) {
      for (const x of [-12.28, -7.33]) glazing(x, 4.07, 3.49, 4.23, 2.82, 4, 2);
    } else
      for (let x of [-12.28, -7.33])
        glazing(x, y + 1.72, 3.49, 4.23, 2.99, 4, 2);
    part(-9.92, y, 4.46, 11.14, 0.82, 2.37, stone);
    soffit(-9.92, y - 0.41, 4.58, 11.14, 2.12);
    if (y < base) {
      rail(-13.2, base, inner, 3.2);
      rail(-6.9, base, inner, 5);
    } else rail(-9.92, y + 0.41, 5.64, 11.04);
    part(-9.92, y + 0.427, 4.56, 11.23, 0.071, 2.28, "#b4aa9e");
    for (let i = 1; i < 7; i++)
      part(-15.49 + i * 1.59, y, 5.647, 0.019, 0.814, 0.022, "#564e47");
    for (let j = 0; j < 5; j++)
      part(-4.398, y + 0.56 + j * 0.204, 4.56, 0.061, 0.043, 2.14, steel);
    part(-4.398, y + 0.91, 3.58, 0.076, 0.979, 0.076, steel);
    part(-4.23, y + 1.94, 2.27, 0.1, 2.73, 2.39, glass);
    for (let i = 0; i < 4; i++)
      part(-4.14, y + 1.94, 1.13 + i * 0.76, 0.05, 2.73, 0.067, steel);
  }
  // Roof fascia and lettering facing the courtyard.
  part(-3.4, 37.01, 4.73, 44.6, 1.51, 0.76, "#5f5048");
  sign(
    "NATIONAL UNIVERSITY OF TECHNOLOGY",
    -10.41,
    37.02,
    -122.863,
    31.13,
    1.15,
    "#fff9e5",
    "transparent",
  );
  panel(seal, -27.38, 37.02, -122.86, 1.23, 1.23);
  // Connect the top tread to a full-depth turn behind the guardrail.
  const run = foot - right,
    count = 13,
    mid = (inner + outer) / 2;
  part(landing, base - 0.18, mid, width, 0.36, 2.02, slate);
  rail(landing, base, outer, width);
  for (let j = 0; j < 5; j++)
    part(left, base + 0.14 + j * 0.204, mid, 0.06, 0.05, outer - inner, steel);
  for (let i = 0; i < count; i++) {
    const x = foot - ((i + 0.5) * run) / count,
      y = (base * (i + 1)) / count;
    part(x, y - 0.12, mid, run / count + 0.01, 0.24, 2.01, slate);
    if (i % 3 === 0)
      for (const z of [inner, outer])
        part(x, y + 0.48, z, 0.06, 0.98, 0.06, steel);
  }
  for (const z of [inner, outer]) {
    wall((foot + right) / 2 - 7, z - 128, run, 0.09);
    for (const h of [-0.22, 0.42, 0.69, 0.96])
      part(
        (foot + right) / 2,
        base / 2 + h + 0.08,
        z,
        Math.hypot(run, base),
        h < 0 ? 0.32 : 0.066,
        0.12,
        h < 0 ? stone : steel,
        0,
        0,
        -Math.atan2(base, run),
      );
  }
  wall(landing - 7, outer - 128, width, 0.09);
  wall(left - 7, mid - 128, 0.09, outer - inner);
  wall(-20.2, inner - 128, 3.2, 0.09);
  wall(-13.9, inner - 128, 5, 0.09);
  wall(-11.4, -123.42, 0.09, 2.22);

  // Red campus fire point under the gallery.
  for (const x of [-17.94, -14.87]) {
    part(x, 0.818, 5.79, 0.069, 1.63, 0.079, "#902720");
    part(x, 0.083, 5.79, 0.37, 0.166, 0.4, steel);
  }
  part(-16.4, 1.56, 5.93, 3.24, 0.1, 0.97, "#a3271d", 0.23);
  part(-16.4, 1.38, 6.4, 3.24, 0.19, 0.07, "#ad281f");
  sign(
    "FIRE   POINT",
    -23.4,
    1.383,
    -121.552,
    1.48,
    0.191,
    "#fff8e5",
    "transparent",
  );
  part(-16.4, 0.93, 5.81, 3.11, 0.07, 0.084, "#94231b");
  for (let i = 0; i < 5; i++) {
    let x = -24.54 + i * 0.57;
    C(x, 0.476, -122.01, 0.255, 0.75, 0.255, "#c12a1b");
    C(x, 0.55, -122.01, 0.261, 0.196, 0.261, "#eee0be");
    C(x, 0.883, -122.01, 0.104, 0.116, 0.104, steel);
    B(x, 0.964, -122.01, 0.194, 0.061, 0.056, aluminum);
    B(x + 0.159, 0.694, -122.01, 0.047, 0.518, 0.052, aluminum, 0, 0, 0.23);
  }
  wall(-23.4, -122.04, 3.22, 0.91);
  shade(-23.4, -122, 5.6, 2.81);
  for (const x of [6.4, 7.9]) {
    C(x - 7, 0.49, -124.94, 0.56, 0.94, 0.56, "#166559");
    C(x - 7, 0.99, -124.94, 0.63, 0.1, 0.63, steel);
  }
  for (let z of [-121]) {
    shade(-7, z, 14, 3);
  }
  // Plaza drainage channels and planted edges.
  for (let z of [-112, -99]) {
    B(-3, 0.022, z, 60, 0.03, 0.19, "#312f2c");
    for (let i = 0; i < 250; i++)
      B(-33 + i * 0.24, 0.044, z, 0.028, 0.02, 0.21, "#aaa399");
    B(-7, 0.039, z, 4.15, 0.028, 0.47, "#393530");
    for (let i = 0; i < 38; i++)
      B(-9 + i * 0.108, 0.061, z, 0.043, 0.027, 0.47, "#a59e95");
  }
  for (const [x, z, w] of [
    [-23, -115, 11],
    [14, -119, 6.8],
  ]) {
    B(x, 0.11, z, w, 0.21, 2.7, stone);
    B(x, 0.225, z, w - 0.4, 0.08, 2.37, "#776544");
    wall(x, z, w, 2.7);
    shade(x, z, w * 1.47, 5);
    if (x < 0) tree(x + 4, z, 7.46);
    else palm(x, z, 2.7);
    for (let i = 0; i < 22; i++)
      leaves(x - w * 0.42 + i * w * 0.04, 0.46, z, 0.72, 4);
  }
}
