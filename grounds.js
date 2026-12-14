import * as T from "three";
import { paths, groundHeight, within } from "./layout";

// Split the terrain once along path and grade boundaries. This keeps the
// paving flush with the grass and removes layers of overlapping planes.
export function makeGround(scene, load, receive) {
  const axes = [0, 1].map((axis) => {
    const edges =
      axis === 0
        ? [29, 47, -100, -57, -44, 46]
        : [-66, -48, -94, -136, -24, -47];
    for (const p of paths)
      edges.push(p[axis] - p[axis + 2] / 2, p[axis] + p[axis + 2] / 2);
    for (let i = -18; i <= 18; i++) edges.push(i * 14);
    for (let i = 0; i <= 9; i++) edges.push((axis === 0 ? 29 : -66) + i * 2);
    return [...new Set(edges)].sort((a, b) => a - b);
  });
  const [xs, zs] = axes;
  const buffers = Array.from({ length: 4 }, () => ({
    pos: [],
    uv: [],
    index: [],
  }));
  for (let i = 1; i < xs.length; i++)
    for (let j = 1; j < zs.length; j++) {
      const a = xs[i - 1],
        b = xs[i],
        c = zs[j - 1],
        d = zs[j],
        x = (a + b) / 2,
        z = (c + d) / 2;
      const index = paths.findIndex((p) => within(x, z, p));
      const type =
        index < 0
          ? 0
          : index === 0
            ? 1
            : z < -94 && x > -57 && z > -136
              ? 2
              : 3;
      const cell = buffers[type],
        start = cell.pos.length / 3;
      const scale = [4.9, 5.4, 3.55, 3.92][type];
      for (const [u, v] of [
        [a, c],
        [a, d],
        [b, d],
        [b, c],
      ]) {
        cell.pos.push(u, groundHeight(u, v) - 0.012, v);
        cell.uv.push(u / scale, -v / scale);
      }
      cell.index.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  const grass = load("leafy_grassDiffuse.jpg"),
    asphalt = load("asphalt_04.jpg"),
    paving = load("court.jpg");
  const wear = load("asphalt_02Diffuse.jpg"),
    normal = load("court-n.jpg", true);
  for (const [type, cell] of buffers.entries()) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(cell.pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(cell.uv, 2));
    geo.setIndex(cell.index);
    geo.computeVertexNormals();
    const mat = new T.MeshLambertMaterial({
      map: [grass, asphalt, paving, paving][type],
    });
    if (type > 1) {
      mat.normalMap = normal;
      mat.normalScale.set(0.63, 0.63);
      mat.color.setRGB(
        type === 2 ? 6.4 : 5.8,
        type === 2 ? 6.24 : 5.7,
        type === 2 ? 6.08 : 5.41,
      );
    } else if (type === 1) {
      mat.normalMap = load("asphalt_04-n.jpg", true);
      mat.normalScale.set(0.4, 0.4);
    } else mat.color.setRGB(0.68, 0.81, 0.48);
    mat.customProgramCacheKey = () => "surface" + type;
    mat.onBeforeCompile = (s) => {
      s.uniforms.weather = { value: wear };
      s.fragmentShader =
        "uniform sampler2D weather;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        vec2 world = vMapUv * vec2(${[4.9, 5.4, 3.55, 3.92][type]},-${[4.9, 5.4, 3.55, 3.92][type]});
        float age=texture2D(weather,world*.08).r;
        diffuseColor.rgb*=.79 + clamp(age*1.6,.02,.42);
        ${
          type === 2
            ? `
          float u = abs(world.x+7.);
          float band=min(abs(u-6.2),min(abs(world.y+104.6),abs(world.y+116.5)));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.34,.26),1.-smoothstep(.69,.735,band));
          float border = min(abs(world.x+37.),abs(world.y+94.8));
          diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.39,.28),1.-smoothstep(.61,.63,border));
        `
            : type === 0
              ? `
          vec3 grain=texture2D(weather,world*.027).rgb;
          diffuseColor.rgb*=.74 + grain*1.56;
        `
              : type === 3
                ? `
          float stripe=min(abs(world.y+44.8),abs(world.y+25.2));
          diffuseColor.rgb*=mix(vec3(.77,.48,.42),vec3(1.),smoothstep(.13,.16,stripe));
        `
                : ""
        }
      `,
        );
    };
    receive(mat);
    const surface = new T.Mesh(geo, mat);
    surface.receiveShadow = true;
    scene.add(surface);
  }
}
