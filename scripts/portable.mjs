// Make a self-contained, double-clickable copy of the production game.
// Loading GLBs from a file: origin normally fails browser origin checks.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { extname, posix, sep } from "node:path";

const build = new URL("../dist/", import.meta.url);
const read = (path) => readFileSync(new URL(path, build));
const types = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
function asset(path) {
  const type = types[extname(path)];
  if (!type) throw new Error("Unknown resource " + path);
  return [type, read(path).toString("base64")];
}
const art = { "/seal.png": asset("seal.png") };
for (const folder of ["art/", "friends/"])
  for (const file of readdirSync(new URL(folder, build), {
    recursive: true,
  }).sort()) {
    if (!types[extname(file)]) continue;
    const path = folder + file.split(sep).join("/");
    art["/" + path] = asset(path);
  }
const notices = [
  "art/credits.md",
  "../node_modules/three/LICENSE",
  "../node_modules/@fontsource/inter/LICENSE",
  "../node_modules/@fontsource/barlow-condensed/LICENSE",
]
  .map((file) => read(file).toString())
  .join("\n\n");
const script = /<script type="module"[^>]* src="([^"]+)"><\/script>/;
const styles = /<link rel="stylesheet"[^>]* href="([^"]+)"\s*\/?>/;
let html = read("index.html").toString();
const jsPath = html.match(script)?.[1],
  cssPath = html.match(styles)?.[1];
if (!jsPath || !cssPath) throw new Error("Build the game with Vite first");
const css = read(cssPath)
  .toString()
  .replace(/url\(["']?([^)"']+)["']?\)/g, (_, url) => {
    if (url.startsWith("data:")) return _;
    const [type, encoded] = asset(posix.join(posix.dirname(cssPath), url));
    return 'url("data:' + type + ";base64," + encoded + '")';
  });
const js = read(jsPath)
  .toString()
  .replace(/<\/script/gi, "<\\/script");
html = html
  .replace(/<!-- web only -->[\s\S]*?<!-- \/web only -->/g, "")
  .replace(/<a id="guideLink"[^>]*>[^<]*<\/a>/, "")
  .replace(/<a id="lineupLink"[^>]*>[^<]*<\/a>/, "")
  .replace(/(?:src|href)="\.\/seal\.png"/g, "data-seal")
  .replace(styles, () => "<style>" + css + "</style>")
  .replace(script, () =>
    [
      '<script id="offline-art" type="application/json">' +
        JSON.stringify(art) +
        "</script>",
      '<script type="text/plain" id="notices">' + notices + "</script>",
      '<script type="module">' + js + "</script>",
    ].join("\n"),
  );
if (/<(?:script|img|link) [^>]*(?:src|href)="/i.test(html))
  throw new Error("Unexpected external resource");
writeFileSync(new URL("Slop-NUTECH.html", build), html);
console.log(
  "Wrote dist/Slop-NUTECH.html (" +
    (Buffer.byteLength(html) / 1048576).toFixed(1) +
    " MiB)",
);
