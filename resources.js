import {
  DefaultLoadingManager,
  TextureLoader,
  RepeatWrapping,
  SRGBColorSpace,
  EquirectangularReflectionMapping,
} from "three";

// The same timber, university badge and environment are used in multiple
// buildings. Share the GPU textures, including the derived reflection cube.
const maps = new Map(),
  loader = new TextureLoader();
export function texture(file) {
  if (maps.has(file)) return maps.get(file);
  const map = loader.load(file === "seal.png" ? "/seal.png" : "/art/" + file);
  if (!file.includes("-n.")) map.colorSpace = SRGBColorSpace;
  if (file === "reflection.jpg") map.mapping = EquirectangularReflectionMapping;
  else if (file !== "dusk.jpg" && file !== "seal.png") {
    map.wrapS = map.wrapT = RepeatWrapping;
    map.anisotropy = /wood|marble|terrazzo/.test(file) ? 4 : 8;
  }
  maps.set(file, map);
  return map;
}

// Static builds can be hosted at any subpath. The optional portable build
// stores exactly the same files in the document, keyed by their public path.
export function loadResources() {
  const data = document.getElementById("offline-art");
  const packed = data ? JSON.parse(data.textContent) : null;
  data?.remove();
  const objects = new Map();
  function resolve(url) {
    if (
      !url.startsWith("/art/") &&
      !url.startsWith("/friends/") &&
      url !== "/seal.png"
    )
      return url;
    if (!packed) return new URL(url.slice(1), document.baseURI).href;
    if (!objects.has(url)) {
      const [type, encoded] = packed[url];
      const raw = atob(encoded);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
      objects.set(url, URL.createObjectURL(new Blob([bytes], { type })));
      delete packed[url];
    }
    return objects.get(url);
  }
  DefaultLoadingManager.setURLModifier(resolve);
  if (packed)
    for (const badge of document.querySelectorAll("[data-seal]"))
      badge.setAttribute(
        badge.tagName === "LINK" ? "href" : "src",
        resolve("/seal.png"),
      );
}
