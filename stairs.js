import { level, core, coreInner, flight } from "./floors";

const ivory = "#f1ede2",
  coal = "#272d35",
  stone = "#77716b",
  teal = "#005551",
  rail = "#a6784a",
  half = level / 2,
  steps = 12;

// Walls, landings and flights of the stair core that serves every level.
export function stairCore({ B, hit, label, light, zone }) {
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
  B(
    spine,
    height / 2,
    (flight.start + flight.end) / 2,
    0.1,
    height,
    run,
    ivory,
  );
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
        B(x, y - 0.105, d, lane, 0.21, run / steps + 0.01, stone);
        B(
          x,
          y,
          d - (up * run) / steps / 2 + up * 0.02,
          lane,
          0.02,
          0.04,
          ivory,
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
      for (const side of [-1, 1])
        B(
          x + side * (lane / 2 - 0.05),
          mid + 0.95,
          (flight.start + flight.end) / 2,
          0.05,
          0.05,
          length,
          rail,
          undefined,
          0,
          slope,
        );
    });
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
