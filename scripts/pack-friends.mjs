// Compress the six playable characters in the production build only. The
// sources in public/friends stay full precision for the character tests.
// 16-bit positions over the shared character volume keep every vertex within
// 0.03 mm of the source, and one quantization volume keeps the single skin.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, resample } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { readdirSync, statSync } from "node:fs";

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
const dir = "dist/friends/";
let before = 0,
  after = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith(".glb"))) {
  const path = dir + file;
  const doc = await io.read(path);
  if (
    doc
      .getRoot()
      .listExtensionsUsed()
      .some((e) => e.extensionName === "EXT_meshopt_compression")
  )
    continue;
  before += statSync(path).size;
  await doc.transform(
    resample({ tolerance: 1e-5 }),
    meshopt({
      encoder: MeshoptEncoder,
      level: "medium",
      quantizationVolume: "scene",
      quantizePosition: 16,
      quantizeNormal: 12,
      quantizeTexcoord: 14,
    }),
  );
  if (doc.getRoot().listSkins().length !== 1)
    throw new Error(file + " must keep one skin after packing.");
  await io.write(path, doc);
  after += statSync(path).size;
}
console.log(
  "Packed friends",
  (before / 1e6).toFixed(1),
  "MB →",
  (after / 1e6).toFixed(1),
  "MB",
);
