import sharp from "sharp";
import { readdirSync, statSync } from "node:fs";

// Keep source maps available to artists. Publish the same resolution at a
// smaller transfer size. The high-frequency brick normal stays in 4:4:4 JPEG.
const source = "assets/materials/";
let before = 0,
  after = 0;
for (const file of readdirSync(source).filter((f) => f.endsWith(".jpg"))) {
  const input = source + file;
  const output = "public/art/" + file.replace(/\.jpg$/, ".webp");
  const original = sharp(input);
  const { width, height } = await original.metadata();
  const encoded = await original
    .webp({
      quality: file.endsWith("-n.jpg") ? 94 : 92,
      effort: 5,
      smartSubsample: true,
    })
    .toFile(output);
  if (encoded.width !== width || encoded.height !== height)
    throw Error("Texture size mismatch: " + file);
  before += statSync(input).size;
  after += encoded.size;
}
console.log("Material bytes", before, "→", after);
