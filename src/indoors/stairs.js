import { level, core, coreInner, flight } from "./floors";

const ivory = "#f1ede2",
  coal = "#272d35",
  granite = "#5d5f63",
  stone = "#6d6e71",
  skirting = "#3b3d42",
  teal = "#005551",
  rail = "#8a5a34",
  steel = "#9aa0a5",
  half = level / 2,
  steps = 12;

// Walls, landings and flights of the stair core that serves every level.
export function stairCore({ B, C, hit, label, light, marble, panel, paint, zone }) {
  zone("core");
  const { west, east, front, back, wall, spine, door, doors, top } = core;
  const inner = coreInner;
  const height = top * level + 4.07;
  const middle = (front + back) / 2,
    width = east - west,
    run = flight.end - flight.start,
    lanes = [
      // East lane climbs away from the door, the west lane climbs back.
      { x: (spine + 0.05 + inner.east) / 2, up: 1 },
      { x: (inner.west + spine - 0.05) / 2, up: -1 },
    ],
    lane = inner.east - spine - 0.05;
  B(west + wall / 2, height / 2, middle, wall, height, back - front, ivory);
  B(east - wall / 2, height / 2, middle, wall, height, back - front, ivory);
  B((west + east) / 2, height / 2, back - wall / 2, width, height, wall, ivory);
  const doorTop = 2.4,
    face = front + wall / 2;
  for (let k = 0; k <= top; k++) {
    const a = k * level,
      storey = k === top ? height - a : level;
    if (!doors.includes(k)) {
      B((west + east) / 2, a + storey / 2, face, width, storey, wall, ivory);
      // A locked service door on the floors without a public landing.
      B(
        (door[0] + door[1]) / 2,
        a + 1.15,
        inner.front + 0.01,
        1.3,
        2.3,
        0.03,
        "#69747b",
      );
      B(door[1] - 0.25, a + 1.05, inner.front + 0.04, 0.03, 0.03, 0.14, coal);
    } else {
      B(
        (west + door[0]) / 2,
        a + storey / 2,
        face,
        door[0] - west,
        storey,
        wall,
        ivory,
      );
      B(
        (door[1] + east) / 2,
        a + storey / 2,
        face,
        east - door[1],
        storey,
        wall,
        ivory,
      );
      B(
        (door[0] + door[1]) / 2,
        a + (doorTop + storey) / 2,
        face,
        door[1] - door[0],
        storey - doorTop,
        wall,
        ivory,
      );
      for (const x of door)
        B(x, a + doorTop / 2, face, 0.07, doorTop, wall + 0.04, coal);
      B(
        (door[0] + door[1]) / 2,
        a + doorTop + 0.03,
        face,
        door[1] - door[0] + 0.07,
        0.07,
        wall + 0.04,
        coal,
      );
      label(
        (door[0] + door[1]) / 2,
        a + 2.78,
        front - 0.01,
        1.5,
        0.3,
        k ? "STAIRS   ·   " + k : "STAIRS   ·   G",
        teal,
        "#fffaf0",
      );
    }
    label(
      inner.west + 0.01,
      a + 1.85,
      (inner.front + flight.start) / 2,
      0.9,
      0.62,
      k ? String(k).padStart(2, "0") : "G",
      teal,
      "#fffaf0",
      Math.PI / 2,
    );
    landingDetails(k, a);
    // Door landing, and the light under the landing above it.
    if (k)
      B(
        (inner.west + inner.east) / 2,
        a - 0.1,
        (inner.front + flight.start) / 2,
        inner.east - inner.west,
        0.2,
        core.landing,
        stone,
      );
    const ceiling = k === top ? height - 0.01 : a + level - 0.21;
    B(
      (inner.west + inner.east) / 2,
      ceiling,
      (inner.front + flight.start) / 2,
      1.5,
      0.02,
      0.42,
      "#fff8e4",
      light,
    );
    if (k === top) {
      // Guard the open well beside the top landing.
      const x = lanes[0].x;
      B(x, a + 1.02, flight.start + 0.03, lane, 0.06, 0.06, rail);
      B(x, a + 0.55, flight.start + 0.03, lane, 0.9, 0.02, "#bfdfef");
      for (const u of [-0.6, 0, 0.6])
        B(x + u, a + 0.5, flight.start + 0.03, 0.04, 1, 0.04, coal);
      continue;
    }
    B(
      (inner.west + inner.east) / 2,
      a + half - 0.1,
      (flight.end + inner.back) / 2,
      inner.east - inner.west,
      0.2,
      core.landing,
      stone,
    );
    B(
      (inner.west + inner.east) / 2,
      k === top - 1 ? height - 0.01 : a + level + half - 0.21,
      (flight.end + inner.back) / 2,
      1.5,
      0.02,
      0.42,
      "#fff8e4",
      light,
    );
    lanes.forEach(({ x, up }, j) => {
      const start = a + j * half,
        slope = Math.atan(half / run) * up;
      for (let n = 0; n < steps; n++) {
        const d =
            up > 0
              ? flight.start + ((n + 0.5) * run) / steps
              : flight.end - ((n + 0.5) * run) / steps,
          y = start + ((n + 1) * half) / steps;
        B(x, y - 0.105, d, lane, 0.21, run / steps + 0.01, granite, marble);
        // A stepped skirting follows the wall and closes the edge of the well.
        const wallSide = j ? inner.west + 0.012 : inner.east - 0.012;
        B(wallSide, y - 0.01, d, 0.024, 0.26, run / steps + 0.012, skirting);
        const well = x + (j ? 1 : -1) * (lane / 2 + 0.012);
        B(well, y - 0.13, d, 0.05, 0.36, run / steps + 0.012, stone);
        for (const step of [-0.25, 0.25])
          B(well, y + 0.44, d + (step * run) / steps, 0.018, 0.9, 0.018, steel);
        // The first flight has a closed stringer down to the floor.
        if (!k && !j) B(spine, y / 2, d, 0.09, y, run / steps + 0.004, ivory);
        B(
          x,
          y,
          d - (up * run) / steps / 2 + up * 0.02,
          lane,
          0.02,
          0.045,
          "#d9b65a",
        );
      }
      const mid = start + half / 2,
        length = Math.hypot(run, half);
      B(
        x,
        mid - 0.32,
        (flight.start + flight.end) / 2,
        lane,
        0.16,
        length,
        ivory,
        undefined,
        0,
        slope,
      );
      // Brackets carry the timber rail off the wall.
      const wallRail = x + (j ? -1 : 1) * (lane / 2 - 0.05);
      for (const t of [0.12, 0.5, 0.88]) {
        const d = flight.start + run * t,
          y = start + half * (up > 0 ? t : 1 - t);
        B(wallRail + (j ? -0.03 : 0.03), y + 0.9, d, 0.07, 0.02, 0.02, steel);
      }
      for (const side of [-1, 1])
        B(
          x + side * (lane / 2 - 0.05),
          mid + 0.95,
          (flight.start + flight.end) / 2,
          0.06,
          0.055,
          length,
          rail,
          undefined,
          0,
          slope,
        );
    });
  }
  function landingDetails(k, a) {
    const back = inner.back - 0.02,
      front = inner.front;
    // Skirting around the door landing.
    for (const x of [inner.west + 0.012, inner.east - 0.012])
      B(x, a + 0.075, (front + flight.start) / 2, 0.024, 0.15, core.landing, skirting);
    // Extinguisher and its sign, tucked behind the open door side.
    const ex = inner.west + 0.11,
      ed = front + 0.17;
    C(ex, a + 0.62, ed, 0.13, 0.42, 0.13, "#c4201c");
    C(ex, a + 0.86, ed, 0.06, 0.08, 0.06, coal);
    B(ex + 0.05, a + 0.88, ed, 0.09, 0.02, 0.025, coal);
    label(inner.west + 0.012, a + 1.2, ed + 0.02, 0.2, 0.13, "FIRE", "#c4201c", "#fff", Math.PI / 2);
    // Which rooms are up and down from here.
    const rooms = { 0: "ATRIUM · CAFÉ", 1: "GALLERY · CLASSROOM", 4: "EXAM LAB 401", 6: "LIBRARY", 7: "READING ROOM" };
    const text = rooms[k] || "OFFICES";
    label(inner.east - 0.012, a + 1.72, (front + flight.start) / 2, 1.02, 0.17, text, teal, "#fffaf0", -Math.PI / 2);
    if (k < top)
      label(inner.east - 0.012, a + 1.5, (front + flight.start) / 2, 1.02, 0.14, "KEEP LEFT  ·  UP  ↑", coal, "#ffe08a", -Math.PI / 2);
    if (k === top) return;
    // A tall window lights each half landing.
    const y = a + half + 1.42,
      x = (inner.west + inner.east) / 2;
    B(x, y, back, 1.7, 1.56, 0.05, coal);
    B(x, y, back - 0.018, 1.58, 1.44, 0.04, "#cfe6f2", light);
    B(x, y - 0.45, back - 0.03, 1.58, 0.42, 0.03, "#9fb894", light);
    for (const u of [-0.4, 0.4]) B(x + u, y, back - 0.045, 0.045, 1.44, 0.04, coal);
    B(x, y + 0.36, back - 0.045, 1.58, 0.04, 0.04, coal);
    B(x, y - 0.8, back - 0.07, 1.84, 0.05, 0.18, "#d8d2c4", marble);
    B(x, a + half + 0.075, back, inner.east - inner.west, 0.15, 0.024, skirting);
    for (const side of [inner.west + 0.012, inner.east - 0.012])
      B(side, a + half + 0.075, (flight.end + inner.back) / 2, 0.024, 0.15, core.landing, skirting);
    // Short return rail around the end of the well.
    for (const [d, h] of [[flight.end + 0.03, a + half], [flight.start - 0.03, a + level]])
      B(spine, h + 0.95, d, 0.24, 0.055, 0.06, rail);
  }
  // The space under the first flight is closed off on G.
  B(
    lanes[1].x,
    (level - 0.4) / 2,
    flight.start + 0.05,
    lane,
    level - 0.4,
    0.1,
    ivory,
  );
  // Close the gap between the core and the lobby walls on the upper floors.
  for (const [k, edge] of [
    [4, -6.55],
    [6, -6.43],
    [7, -6.43],
  ]) {
    B((edge + west) / 2, k * level + 2.1, face, west - edge, 4.2, wall, ivory);
    hit((edge + west) / 2, face, west - edge, wall, k);
  }
  for (const k of doors) {
    hit(west + wall / 2, middle, wall, back - front, k);
    hit(east - wall / 2, middle, wall, back - front, k);
    hit((west + east) / 2, back - wall / 2, width, wall, k);
    hit((west + door[0]) / 2, face, door[0] - west, wall, k);
    hit((door[1] + east) / 2, face, east - door[1], wall, k);
    hit(spine, (flight.start + flight.end) / 2, 0.1, run, k, 3, false);
  }
}
