// Local metric grid. +X follows the main walk to the north-west, +Z points
// out of the Academic Block towards the main walk. North is up on the atlas.
export const mapBearing = (-125.3 * Math.PI) / 180;
export const bounds = { left: -124, right: 94, back: -160, front: 47 };
export const gate = { x: -99, z: -35 };
export const terrace = {
  start: -47,
  run: 5.44,
  height: 2.6,
  z: -77,
  half: 7.4,
  end: -22,
};
export const places = [
  // Arrival points are on public paths. The last pair is the landmark centre.
  ["Main Entrance", -118, -40, -1.81, -99, -35],
  ["Main Walkway", -64, -39, -1.48, -54, -35],
  ["Admin Block", 69, -77, Math.PI / 2, 27, -77],
  ["Academic Block", -9, -95.4, -0.061, -6, -135],
  ["Auditorium Steps", -58, -77, -Math.PI / 2, -9, -77],
  ["Labs Block", -51.8, -92.1, -0.332, -46, -124],
  ["Training Institute", -47, -22.9, -Math.PI * 0.81, -34, 14],
  ["Clock Tower", 49.8, -46.8, -0.656, 61, -61],
  ["Friendship Park", 17, -21, 2.83, 13, 5],
  ["Campus Viewpoint", 47, -108, Math.PI / 2, 44, -108],
];
export const buildings = {
  academic: [-5, -137.1, 58, 18.2],
  labs: [-46.7, -124.2, 15, 38],
  auditorium: [-8, -77, 28, 27],
  admin: [26.5, -77, 41, 27],
  training: [-37, 13, 14, 58],
  trainingWing: [-52, 18, 14, 32],
  ctti: [82, 1, 14, 69],
  offices: [36, -139, 19, 14],
};

export const lawns = [
  [7, -54, 97, 15.2],
  [13, 6, 73, 53],
  [-76, -75, 32, 78],
  [-77, 9, 34, 66],
];
// x, z, width, depth. Used by terrain, minimap and the audio surface lookup.
export const paths = [
  [-111.5, -54, 24, 231], // service road
  [-6, -35, 206, 18], // main walk
  [-52, -59, 14, 111], // turn into campus
  [-8, -102, 118, 19],
  [-3, -115, 117, 43],
  [-5, -151, 114, 14],
  [-61, -119, 11, 71],
  [63, -80, 14, 165], // admin walk
  [52, -77, 13, 15],
  [39, -113, 36, 34],
  [11, -22, 115, 6],
  [12, 34, 122, 7],
  [52, 8, 8, 57],
];
export const medians = [
  [-79, -35, 10, 1.6],
  [-27, -35, 22, 1.6],
  [6, -35, 24, 1.6],
  [39, -35, 18, 1.6],
  [80, -35, 14, 1.6],
];
export function within(x, z, [a, b, w, h]) {
  return Math.abs(x - a) < w / 2 && Math.abs(z - b) < h / 2;
}
export function paved(x, z) {
  return paths.some((path) => within(x, z, path));
}
function ramp(v) {
  return Math.max(0, Math.min(1, v));
}
export function groundHeight(x, z) {
  // The main walk overlooks the sunken plaza on its south-west side.
  return 2.6 * Math.max(ramp((z + 66) / 18), ramp((x - 29) / 18));
}
export function terraceHeight(x, z) {
  const { start, run, height, z: mid, half, end } = terrace;
  if (x >= start && x <= end && Math.abs(z - mid) <= half)
    return height * ramp((x - start) / run);
  return groundHeight(x, z);
}
export function outdoorLocation(x, z) {
  if (x < -88) return 0;
  if (z > -24) return x < -25 || x > 68 ? 6 : 8;
  if (x > 39 && z < -94) return 9;
  if (x > 48 && z < -46 && z >= -67) return 7;
  if (x >= 6 && z <= -56 && z > -94) return 2;
  if (x < -33 && z <= -87.9) return 5;
  if (z <= -94 && x >= -33) return 3;
  if (x < 6 && z <= -58) return 4;
  return 1;
}
