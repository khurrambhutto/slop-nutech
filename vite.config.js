import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";

export default ({ mode }) => ({
  base: "./",
  build: {
    rolldownOptions: {
      input:
        mode === "portable" ? ["index.html"] : ["index.html", "lineup.html"],
    },
  },
  plugins: [
    {
      name: "pack-friends",
      apply: "build",
      async writeBundle({ dir }) {
        // Compress only Vite's output copies. Skip quantization and simplification
        // so the original skin weights, animations and vertex data are retained.
        await MeshoptEncoder.ready;
        const io = new NodeIO()
          .registerExtensions(ALL_EXTENSIONS)
          .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
        const folder = join(dir, "friends");
        for (const file of await readdir(folder)) {
          if (!file.endsWith(".glb")) continue;
          const path = join(folder, file);
          const doc = await io.read(path);
          doc.createExtension(EXTMeshoptCompression).setRequired(true);
          await io.write(path, doc);
        }
      },
    },
    {
      name: "gate-letters",
      // The gate signs only need eight glyphs. Preserve the typeface metadata and license.
      enforce: "pre",
      transform(source, id) {
        if (!id.endsWith("/gentilis.json")) return;
        const typeface = JSON.parse(source);
        typeface.glyphs = Object.fromEntries(
          Object.entries(typeface.glyphs).filter(([c]) =>
            "NUTECHI?".includes(c),
          ),
        );
        return { code: JSON.stringify(typeface), map: null };
      },
    },
  ],
});
