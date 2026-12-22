// Build the reduced meshes drawn during play. The sculpted sources in
// public/friends stay untouched for the character picker, and share their
// skeleton, textures and animation with these index-and-vertex-only copies.
// Run `npm run friends:lods` after rebuilding a character.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, prune, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import { mkdirSync, readdirSync, statSync } from "node:fs";

await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.encoder": MeshoptEncoder,
  "meshopt.decoder": MeshoptDecoder,
});
const dir = "public/friends/";
const only = process.argv[2];
const levels = [
  // name, share of the source triangles, error relative to the mesh size
  ["near", 0.12, 0.004],
  ["far", 0.025, 0.02],
];
mkdirSync(dir + "lod", { recursive: true });
const triangles = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
for (const file of readdirSync(dir).filter((f) => f.endsWith(".glb"))) {
  const name = file.slice(0, -4);
  if (only && only !== name) continue;
  const report = [];
  for (const [level, ratio, error] of levels) {
    const doc = await io.read(dir + file);
    const root = doc.getRoot();
    if (!report.length) report.push(triangles(doc));
    for (const item of [
      ...root.listAnimations(),
      ...root.listMaterials(),
      ...root.listTextures(),
    ])
      item.dispose();
    await doc.transform(
      weld(),
      simplify({ simplifier: MeshoptSimplifier, ratio, error, lockBorder: false }),
      prune({ keepLeaves: true, keepAttributes: true }),
      meshopt({
        encoder: MeshoptEncoder,
        level: "medium",
        quantizationVolume: "scene",
        quantizePosition: 14,
        quantizeNormal: 10,
        quantizeTexcoord: 14,
      }),
    );
    const path = dir + "lod/" + name + "-" + level + ".glb";
    await io.write(path, doc);
    report.push(level, triangles(doc), (statSync(path).size / 1e3).toFixed(0) + " kB");
  }
  console.log(name, ...report);
}
