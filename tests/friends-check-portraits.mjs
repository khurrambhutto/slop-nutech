import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";

const dir = process.env.STAGE_FRIENDS
  ? "test-results/candidates"
  : "public/friends";
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function attachments(path) {
  const doc = await io.read(path + ".glb");
  const primitive = doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .find(
      (p) =>
        p.getMaterial().getBaseColorTexture()?.getName() ===
        "Procedural hair fibres",
    );
  return primitive.getAttribute("POSITION").getArray();
}

// anas-beard.mjs emits the volume and curls, followed by a sideburn
// and moustache on each side. The moustache follows the reshaped lips.
function beard(vertices) {
  const body = 81 * 37 + 1100 * 44;
  const side = 145 * 40;
  const lip = 135 * 32;
  const start = vertices.length - 3 * (body + 2 * (side + lip));
  return [
    vertices.subarray(start, start + 3 * (body + side)),
    vertices.subarray(-3 * (side + lip), -3 * lip),
  ];
}
const hash = createHash("sha256");
for (const part of beard(await attachments(dir + "/Anas"))) hash.update(part);
assert.equal(
  hash.digest("hex"),
  "e10909aa0d0ffa848fcd9d9fa61331c96d4b0e113dd4fbf09882828dabda63ba",
  "Anas beard shape changed",
);
console.log("Anas beard, curls and sideburns match the approved mesh.");

// Each elastic is a tube with 57 cross-sections, followed by two
// attachment studs and the side seam. Work in millimetres.
const mask = await attachments(dir + "/Sami");
const point = (i) =>
  Array.from(mask.subarray(3 * i, 3 * i + 3), (v) => v * 1000);
const distance = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
const tube = 57 * 9,
  stud = 13 * 9,
  seam = 15 * 8;
for (const sign of [-1, 1]) {
  const start =
    mask.length / 3 - (sign === 1 ? 1 : 2) * (tube + 2 * stud + seam);
  const centers = Array.from({ length: 57 }, (_, k) => {
    const a = point(start + 9 * k),
      b = point(start + 9 * k + 4);
    return a.map((v, j) => (v + b[j]) / 2);
  });
  // refitBindPose drops the head by 15 mm about y=1660 and scales it by 1.039.
  const helix = 1660 - 15 + (1679 - 1660) * 1.039;
  assert(
    centers.some((p) => p[1] > helix) && centers.some((p) => p[2] < -12),
    "Loop must pass over and behind ear",
  );
  assert(
    centers.every(
      (p, k) => sign * p[0] > 67 && (!k || distance(p, centers[k - 1]) < 6),
    ),
    "Broken ear loop",
  );
  for (const [j, end] of [centers[0], centers.at(-1)].entries()) {
    const base = start + tube + j * stud;
    const a = point(base),
      b = point(base + 104);
    assert(
      distance(
        end,
        a.map((v, k) => (v + b[k]) / 2),
      ) < 0.01,
      "Detached elastic",
    );
  }
}
console.log("Both Sami mask loops pass behind the ears and meet the mask.");
