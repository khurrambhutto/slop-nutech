import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier } from "meshoptimizer";
import { writeFileSync } from "node:fs";

// Distant audience members keep the original UVs, positions and materials.
// Only their index lists change, so they share all of the loaded character art.
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const indices = {};
for (const name of ["arjun", "priya", "carlos", "ethan"]) {
  const doc = await io.read("public/art/" + name + ".glb");
  indices[name] = {};
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const p = mesh.listPrimitives()[0];
    const position = p.getAttribute("POSITION").getArray();
    const full = p.getIndices().getArray();
    const [data, error] = MeshoptSimplifier.simplify(
      full,
      position,
      3,
      Math.round((full.length / 3) * 0.17) * 3,
      0.025,
      ["Prune", "Permissive"],
    );
    if (!data.length || error > 0.03)
      throw new Error("Invalid audience geometry");
    indices[name][node.getName()] = Array.from(data);
  }
}
writeFileSync("assets/Audience.json", JSON.stringify(indices) + "\n");
