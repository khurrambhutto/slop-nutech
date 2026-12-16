// Radial basis deformations in the shared head rig. The precomputed weights
// let the model generator run without the reference images or landmark files.
import fs from "node:fs";
const { centers, weights } = JSON.parse(
  fs.readFileSync(new URL("./warps.json", import.meta.url)),
);
const kernel = (a, b) =>
  Math.exp(
    -((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + 0.38 * (a[2] - b[2]) ** 2) /
      715,
  );
export function displacement(i, x, y, z) {
  const p = [x, y, z],
    d = [0, 0, 0];
  if (y > 1777 || y < 1536 || z < 8) return d;
  for (let k = 0; k < centers.length; k++) {
    const g = kernel(p, centers[k]),
      weight = weights[i][k];
    for (let j = 0; j < 3; j++) d[j] += g * weight[j];
  }
  return d;
}
