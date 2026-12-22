// Interior depths increase away from the glazing at the main doors.
// Floor numbers are the physical levels, even when the lift skips a stop.
export const base = 2.5,
  level = 4.25;
// Local Academic Block coordinates. The stair climbs west, then the balcony
// leads to a recessed side entrance around the corner.
export const cafeEntry = {
  turn: -14.74,
  doorLeft: -23,
  doorRight: -14.9,
  left: -11.6,
  right: -9.4,
  foot: -5.06,
  inner: 5.69,
  outer: 7.58,
};
export function besideCafe(left, right, build) {
  for (const [a, b] of [
    [left, cafeEntry.doorLeft],
    [cafeEntry.doorRight, right],
  ])
    if (b > a) build((a + b) / 2, b - a);
}
export const stops = [
  { floor: 0, label: "Ground floor", rooms: "Café, atrium and computer lab" },
  { floor: 1, label: "Level 1", rooms: "Upper gallery and classroom" },
  { floor: 4, label: "Level 4", rooms: "Exam Lab 401 and lift lobby" },
  { floor: 6, label: "Level 6", rooms: "Library and circulation desk" },
  { floor: 7, label: "Level 7", rooms: "Library and quiet reading room" },
];
export const destinations = [
  ["Atrium", 0, 3.56, 0, 0],
  ["Computer Lab", 10.45, 5.66, 0, -Math.PI * 0.425],
  ["Café", -10.85, 5.42, 0, 0.671],
  ["Upper Gallery", 0, 1.19, 1, 0],
  ["Classroom", 10.45, 5.66, 1, -Math.PI * 0.425],
  ["Exam Lab 401", 9.46, 9.76, 4, -Math.PI * 0.479],
  ["Library", -12.18, 4.34, 6, 0.652],
  ["Reading Room", -10.16, 4.73, 7, 0.987],
];
// The enclosed stair core beside the lifts climbs from G to level 7. Each
// storey has two flights: up the east lane to a half landing at the back,
// then up the west lane to the next floor's landing by the door.
export const core = {
  west: -5.86,
  east: -2.86,
  front: 8.7,
  back: 15.06,
  wall: 0.15,
  spine: -4.36,
  landing: 1.25,
  door: [-4.85, -3.25],
  doors: [0, 1, 4, 6, 7],
  top: 7,
};
export const coreInner = {
  west: core.west + core.wall,
  east: core.east - core.wall,
  front: core.front + core.wall,
  back: core.back - core.wall,
};
export const flight = {
  start: coreInner.front + core.landing,
  end: coreInner.back - core.landing,
};
export function inCore(x, d) {
  return (
    (x > coreInner.west &&
      x < coreInner.east &&
      d > coreInner.front &&
      d < coreInner.back) ||
    (x > core.door[0] &&
      x < core.door[1] &&
      d >= core.front &&
      d <= coreInner.front)
  );
}
// Height above G of the core surface at (x, d) that is closest to h.
export function coreHeight(x, d, h) {
  const half = level / 2;
  let offset = half,
    top = core.top - 1;
  if (d <= flight.start) {
    offset = 0;
    top = core.top;
  } else if (d < flight.end) {
    const t = (d - flight.start) / (flight.end - flight.start);
    offset = x > core.spine ? t * half : half + (1 - t) * half;
  }
  const k = Math.min(top, Math.max(0, Math.round((h - offset) / level)));
  return k * level + offset;
}
export function corePass(x, d, y, r, camera = false) {
  const h = y - base,
    ground = coreHeight(x, d, h);
  if (Math.abs(ground - h) > (camera ? 1.9 : 0.32)) return false;
  const { west, east, front, back } = coreInner;
  if (x - r < west || x + r > east || d + r > back) return false;
  if (
    d + r > flight.start &&
    d - r < flight.end &&
    Math.abs(x - core.spine) < 0.05 + r
  )
    return false;
  if (d - r < front) {
    const k = Math.round(ground / level);
    if (!core.doors.includes(k) || Math.abs(ground - k * level) > 0.01)
      return false;
    if (x - r < core.door[0] || x + r > core.door[1]) return false;
  }
  return true;
}
// Calls build(x, d, w, l) for the parts of a rectangle outside the core.
export function besideCore(x, d, w, l, build) {
  const x0 = x - w / 2,
    x1 = x + w / 2,
    d0 = d - l / 2,
    d1 = d + l / 2;
  const { west, east, front, back } = core;
  if (x1 <= west || x0 >= east || d1 <= front || d0 >= back)
    return build(x, d, w, l);
  const part = (a, b, c, e) => {
    if (b - a > 0.001 && e - c > 0.001)
      build((a + b) / 2, (c + e) / 2, b - a, e - c);
  };
  const a = Math.max(x0, west),
    b = Math.min(x1, east);
  part(x0, a, d0, d1);
  part(b, x1, d0, d1);
  part(a, b, d0, Math.max(d0, front));
  part(a, b, Math.min(d1, back), d1);
}
export function touchesCore(x, d, w, l) {
  return (
    x + w / 2 > core.west &&
    x - w / 2 < core.east &&
    d + l / 2 > core.front &&
    d - l / 2 < core.back
  );
}
// The served floor nearest to a height, for what can be seen from the stairs.
export function nearestStop(y) {
  return stops.reduce((a, b) =>
    Math.abs(base + b.floor * level - y) < Math.abs(base + a.floor * level - y)
      ? b
      : a,
  ).floor;
}
export function floorAt(y) {
  return y >= base + 7 * level - 0.16
    ? 7
    : y >= base + 6 * level - 0.16
      ? 6
      : y >= base + 4 * level - 0.16
        ? 4
        : y >= base + level - 0.16
          ? 1
          : 0;
}
export function location(x, d, y) {
  if (
    y === base &&
    d < 0 &&
    d > -5.4 &&
    x >= cafeEntry.doorLeft &&
    x < cafeEntry.turn
  )
    return "Café";
  if (d < 0 || d > 18 || Math.abs(x) > 23) return null;
  if (inCore(x, d)) return "Stairwell";
  const floor = floorAt(y);
  if (floor >= 6) return floor === 7 ? "Reading Room" : "Library";
  if (floor === 4) return x > 6.31 ? "Exam Lab 401" : "Exam Lobby";
  if (x < -7.5) return floor ? "Student Lounge" : "Café";
  if (x > 7.5) return floor ? "Classroom" : "Computer Lab";
  return floor ? "Upper Gallery" : "Atrium";
}
