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
  const floor = floorAt(y);
  if (floor >= 6) return floor === 7 ? "Reading Room" : "Library";
  if (floor === 4) return x > 6.31 ? "Exam Lab 401" : "Exam Lobby";
  if (x < -7.5) return floor ? "Student Lounge" : "Café";
  if (x > 7.5) return floor ? "Classroom" : "Computer Lab";
  return floor ? "Upper Gallery" : "Atrium";
}
