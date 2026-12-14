import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import { statSync } from "node:fs";

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    "meshopt.encoder": MeshoptEncoder,
    "meshopt.decoder": MeshoptDecoder,
  });
const source = "assets/build/campus.glb";
const output = "public/art/campus/models.glb";
const doc = await io.read(source);
for (const mesh of doc.getRoot().listMeshes()) {
  if (
    mesh.listPrimitives().length !== 1 ||
    !mesh.listPrimitives()[0].getAttribute("COLOR_0")
  )
    throw Error(
      mesh.getName() + " must export as one baked, vertex-coloured mesh.",
    );
}
await doc.transform(
  weld(),
  dedup(),
  prune(),
  meshopt({
    encoder: MeshoptEncoder,
    level: "medium",
    quantizePosition: 16,
    quantizeNormal: 10,
  }),
);
await io.write(output, doc);
const check = await io.read(output);
console.log(
  check
    .getRoot()
    .listNodes()
    .map((n) => n.getName())
    .join(" / "),
);
console.log(
  "Meshopt",
  statSync(source).size,
  "→",
  statSync(output).size,
  "bytes",
);
