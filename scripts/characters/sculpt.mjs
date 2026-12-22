import { finishGarment } from "./garments.mjs";
import { pack } from "./weave.mjs";
import { tailorCloth, wardrobe } from "./drape.mjs";
import { cuts, refitBindPose } from "./tailor.mjs";
import { sculptHead } from "./portrait.mjs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
import * as T from "three";
import { occlusion } from "./occlusion.mjs";
import fs from "node:fs";
// The six silhouettes use one shared bind pose. All dimensions below are
// in metres except the face, which uses a separate scale per axis.
const names = ["Saqlain", "Khurram", "Ali", "Anas", "Sami", "Saqib"];
const clothes = [
  { width: 1.04, shoe: 0x84705c, sole: 0xcfc3ae },
  { width: 0.99, shoe: 0x202023, sole: 0xd2c6b0 },
  { width: 1.03, shoe: 0x222225, sole: 0x17171a },
  { width: 1.015, shoe: 0x202023, sole: 0xc9c7c2 },
  { width: 1.07, shoe: 1512985, sole: 4801597 },
  { width: 0.94, shoe: 5460826, sole: 12498855 },
];

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const { sin, cos, abs, max, min, pow, PI, exp, sqrt } = Math;
const clamp = (x, l = 0, h = 1) => max(l, min(h, x)),
  mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const bell = (x) => exp(-x * x);
const power = (v, p) => Math.sign(v) * pow(abs(v), p);
function at(rows, h) {
  let i = 1;
  while (i < rows.length - 1 && h < rows[i][0]) i++;
  const a = rows[i - 1],
    b = rows[i];
  return blend(a, b, clamp((a[0] - h) / (a[0] - b[0]))).slice(1);
}
function weight(b, c, t) {
  t = clamp(t);
  return { [b]: 1 - t, [c]: t };
}
const spine = (y) =>
  y > 1.35
    ? weight("Spine2", "Neck", (y - 1.45) * 6)
    : y > 1.16
      ? weight("Spine1", "Spine2", (y - 1.16) / 0.19)
      : y > 1
        ? weight("Spine", "Spine1", (y - 1) / 0.16)
        : weight("Hips", "Spine", (y - 0.9) * 10);

async function build(i) {
  const name = names[i],
    fit = clothes[i];
  const doc = await io.read("public/art/arjun.glb"),
    root = doc.getRoot(),
    buffer = root.listBuffers()[0];
  const node = (n) => root.listNodes().find((o) => o.getName() === n);
  const joints = node("Body")
    .getSkin()
    .listJoints()
    .map((b) => b.getName().replace("mixamorig:", ""));
  let positions = [],
    colors = [],
    bones = [],
    weights = [],
    triangles = [],
    seams = [],
    grids = [],
    swatch = "outer";
  // Bright zips, snaps and studs share one polished swatch.
  const metal = new Set([
    0x5c6678, 0x9496a3, 0xb8bcc7, 0x8a8d9a, 0x7c7a88, 0x707078, 0xa6aab5,
  ]);
  function grid(cols, rows, pigment, fn, flip = false, wrap = true, tag) {
    let first = positions.length / 3;
    grids.push({
      first,
      cols,
      rows,
      tag: tag ? { ...tag, wrap } : metal.has(pigment) ? "metal" : swatch,
    });
    for (let r = 0; r <= rows; r++) {
      if (wrap)
        seams.push([first + r * (cols + 1), first + r * (cols + 1) + cols]);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols,
          v = r / rows,
          a = (2 * u - 1) * PI;
        const [x, y, z, skin, custom] = fn(a, v, u);
        positions.push(x, y, z);
        colors.push(
          ...linear(
            custom ?? (typeof pigment === "function" ? pigment(a, v) : pigment),
          ),
        );
        const b = typeof skin === "string" ? { [skin]: 1 } : skin;
        const pair = Object.entries(b).map(([key, val]) => [
          joints.indexOf(key),
          val,
        ]);
        if (pair.some(([k]) => k < 0)) throw Error(JSON.stringify(b));
        while (pair.length < 4) pair.push([0, 0]);
        bones.push(...pair.map((p) => p[0]));
        weights.push(...pair.map((p) => p[1]));
        if (r && c) {
          let d = first + r * (cols + 1) + c,
            l = d - 1,
            b = d - cols - 1,
            h = b - 1;
          triangles.push(...(flip ? [h, b, l, b, d, l] : [h, l, b, b, l, d]));
        }
      }
    }
  }
  async function save(target, mat, cloth) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(triangles);
    geo.computeVertexNormals();
    const normal = geo.attributes.normal;
    for (let [a, b] of seams) {
      const n = new T.Vector3()
        .fromBufferAttribute(normal, a)
        .add(new T.Vector3().fromBufferAttribute(normal, b))
        .normalize();
      normal.setXYZ(a, ...n);
      normal.setXYZ(b, ...n);
    }
    const acc = (type, array) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    const maps =
      cloth &&
      (await tailorCloth({
        i,
        grids,
        positions,
        normals: normal.array,
        colors,
      }));
    const p = doc
      .createPrimitive()
      .setMaterial(mat)
      .setAttribute("POSITION", acc("VEC3", new Float32Array(positions)))
      .setAttribute("NORMAL", acc("VEC3", normal.array))
      .setAttribute("COLOR_0", acc("VEC3", new Float32Array(colors)))
      .setAttribute("JOINTS_0", acc("VEC4", new Uint8Array(bones)))
      .setAttribute("WEIGHTS_0", acc("VEC4", new Float32Array(weights)))
      .setIndices(acc("SCALAR", geo.index.array));
    target.setMesh(doc.createMesh(target.getName()).addPrimitive(p));
    if (maps) {
      p.setAttribute("TEXCOORD_0", acc("VEC2", maps.uv));
      const texture = (name, data) =>
        doc.createTexture(name).setMimeType("image/webp").setImage(data);
      doc.createExtension(EXTTextureWebP).setRequired(true);
      mat
        .setBaseColorTexture(texture("Fabric colour", maps.colour))
        .setNormalTexture(texture("Fabric creases", maps.normal))
        .setMetallicRoughnessTexture(texture("Fabric surface", maps.surface))
        .setRoughnessFactor(1)
        .setMetallicFactor(1);
    }
    positions = [];
    colors = [];
    weights = [];
    bones = [];
    triangles = [];
    seams = [];
    grids = [];
  }

  const colorMap = new Map();
  function linear(c) {
    if (Array.isArray(c)) return c;
    if (!colorMap.has(c)) colorMap.set(c, new T.Color(c).toArray());
    return colorMap.get(c);
  }
  const shade = (c, f) => linear(c).map((x) => x * f);
  const tint = (a, b, t) => blend(linear(a), linear(b), t);
  const mat = doc
    .createMaterial(name + " • sculpt")
    .setDoubleSided(true)
    .setMetallicFactor(0)
    .setRoughnessFactor(0.76);
  const Skin = [0xc28b70, 0x9e715d, 0xb68166, 0xc18b6d, 0xb0806a, 0xc88a70][i];
  function place(x, y, z, b = "Head", col) {
    return [x, y, z, b, col];
  }
  function ball(c, p, size, ang = [0, 0, 0], bone = "Head", n = 20) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(...ang));
    grid(n, Math.max(8, n / 2), c, (a, v) => {
      const t = PI * v,
        r = sin(t);
      let vec = new T.Vector3(
        size[0] * sin(a) * r,
        size[1] * cos(t),
        size[2] * cos(a) * r,
      ).applyQuaternion(q);
      return place(p[0] + vec.x, p[1] + vec.y, p[2] + vec.z, bone);
    });
  }
  // Smooth sweeps let individual hair locks and eyebrows taper and curl.
  function sweep(c, pts, radius, b = "Head", segments = 14, sides = 9) {
    let path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
    const frame = path.computeFrenetFrames(segments, false);
    grid(
      sides,
      segments,
      c,
      (a, v) => {
        const j = Math.round(v * segments),
          r = typeof radius === "function" ? radius(v) : radius;
        const p = path
          .getPointAt(v)
          .addScaledVector(frame.normals[j], r * cos(a))
          .addScaledVector(frame.binormals[j], r * sin(a));
        return place(...p, typeof b === "function" ? b(p) : b);
      },
      true,
    );
  }

  const base = node("Body").getMesh().listPrimitives()[0];
  const strandMap = await sculptHead({
    i,
    base,
    doc,
    buffer,
    grid,
    shade,
    sweep,
    ball,
    vertexCount: () => positions.length / 3,
  });
  // Hair catches a little more light than cloth.
  await save(node("Body"), mat.clone().setRoughnessFactor(0.6));
  strandMap(node("Body").getMesh().listPrimitives()[0]);
  node("Body").getMesh().addPrimitive(base);
  const coat = wardrobe[i].outer[1],
    shirt = wardrobe[i].inner[1],
    pants = wardrobe[i].pants[1];
  const trim = shade(coat, 0.62),
    seam = shade(coat, 1.2);
  const hem = [0.874, 0.855, 0.832, 0.868, 0.876, 0.632][i];
  const underHem = [0.858, 0.925, 0.542, 0.848, 0.812, 0.845][i];

  // Normalized multi-bone skinning helper (clamped to top 4 positive weights).
  function normW(map) {
    const entries = Object.entries(map)
      .filter(([, v]) => v > 0.001)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    const sum = entries.reduce((s, [, v]) => s + v, 0) || 1;
    const out = {};
    for (const [k, v] of entries) out[k] = v / sum;
    return out;
  }
  function blendW(wA, wB, t) {
    t = clamp(t);
    const out = {};
    for (const [k, v] of Object.entries(wA))
      out[k] = (out[k] || 0) + v * (1 - t);
    for (const [k, v] of Object.entries(wB)) out[k] = (out[k] || 0) + v * t;
    return normW(out);
  }
  const cut = cuts[i],
    wScale = cut.chest,
    dScale = cut.depth;
  // Subtle natural build variation (Sami slightly fuller, Saqib leaner).
  const bellyEase = [0.002, 0.003, 0.004, 0.0, 0.008, -0.005][i];

  // Realistic anatomical torso profile inspired by Rocketbox student proportions
  // (chin 1.56m): [y, halfW, dFront, dBack, zCenter].
  const torsoRows = [
    [1.548, 0.072, 0.066, 0.068, -0.008],
    [1.522, 0.112, 0.075, 0.078, -0.011],
    [1.494, 0.153, 0.085, 0.091, -0.014],
    [1.466, 0.179, 0.096, 0.102, -0.014],
    [1.434, 0.187, 0.108, 0.111, -0.011],
    [1.375, 0.189, 0.12, 0.119, -0.004],
    [1.305, 0.183, 0.123, 0.119, 0.002],
    [1.215, 0.173, 0.118, 0.11, 0.008],
    [1.125, 0.166, 0.115 + bellyEase, 0.103, 0.014],
    [1.03, 0.172, 0.119 + bellyEase, 0.108, 0.016],
    [0.94, 0.179, 0.119 + bellyEase * 0.6, 0.116, 0.01],
    [0.85, 0.183, 0.12, 0.119, 0.006],
    [0.72, 0.187, 0.121, 0.119, 0.005],
    [0.54, 0.192, 0.122, 0.119, 0.004],
  ];

  // Natural sloped neck opening: higher at back nape, lower at front throat
  // so realistic head (chin 1.56m) shows a clean neck above every collar.
  const neckDip = cut.dip;
  function neckTop(a, extraDip = 0) {
    const f = max(0, cos(a));
    const bk = max(0, -cos(a));
    return 1.533 + 0.011 * bk - (neckDip + extraDip) * pow(f, 1.35);
  }

  // Subtle deterministic fabric texture / fold shading for Rocketbox-like richness.
  function weave(a, y, amp = 0.024, freqA = 18, freqY = 55) {
    return (
      amp *
      (0.55 * sin(freqA * a + freqY * y) +
        0.45 * cos(freqA * 1.7 * a - freqY * 1.3 * y))
    );
  }

  // Spine + shoulder + lower-skirt leg-tracking weights for zero poke-through
  // in Idle, Walk, AND Seated (90-deg hip bend) poses.
  function torsoSkin(x, y, a, skirtLegTrack = false) {
    let b = spine(y);
    // Smooth shoulder + armscye blending at outer upper torso to match sleeve root
    // cleanly across bind-pose refit, Idle, Walk, and Run without pinching or steps.
    if (y > 1.3 && abs(x) > 0.115) {
      const side = x >= 0 ? "Left" : "Right";
      const shW =
        smooth((abs(x) - 0.115) / 0.085) *
        smooth((y - 1.3) / 0.11) *
        (1 - 0.42 * smooth((y - 1.475) / 0.055)) *
        0.56;
      const armW =
        smooth((abs(x) - 0.15) / 0.055) * bell((y - 1.405) / 0.068) * 0.22;
      if (shW > 0.001) b = blendW(b, { [side + "Shoulder"]: 1 }, shW);
      if (armW > 0.001) b = blendW(b, { [side + "Arm"]: 1 }, armW);
    }
    if (y < 0.92) {
      if (skirtLegTrack) {
        // Ramp cleanly from Hips (y=0.92) to 100% thigh-tracking by y=0.73 so
        // Ali's kurta and Saqib's long overcoat follow thighs with ZERO poke-through
        // even in 90-degree seated pose!
        const legT = smooth((0.92 - y) / 0.19);
        const sideBlend = clamp(0.5 + x / 0.09);
        const wL = legT * sideBlend;
        const wR = legT * (1 - sideBlend);
        const wH = max(0, 1 - legT);
        b = normW({ Hips: wH, LeftUpLeg: wL, RightUpLeg: wR });
      } else {
        const legT = smooth((0.91 - y) / 0.28);
        const side = x >= 0 ? "Left" : "Right";
        const w = legT * smooth(abs(sin(a)) * 1.9) * 0.45;
        if (w > 0.001) b = blendW({ Hips: 1 }, { [side + "UpLeg"]: 1 }, w);
      }
    }
    return normW(b);
  }

  // Evaluate anatomical torso point at angle a (0=front +Z, PI/2=left +X, PI=back -Z).
  function outfit(a, y, layer = 0, opts = {}) {
    const [w0, dF0, dB0, zc] = at(torsoRows, y);
    const s = sin(a),
      c = cos(a);
    const isOuter = opts.outer ?? layer >= -0.002;
    const isSkirt = opts.skirt ?? false;

    // Anatomical surface relief: subtle pectorals, shoulder blades, spine groove, waist drape.
    const chestBand = bell((y - 1.345) / 0.085);
    const pec =
      max(0, c) *
      chestBand *
      (0.0065 * bell((abs(s) - 0.52) / 0.36) - 0.003 * bell(s / 0.22));
    const scap =
      max(0, -c) *
      bell((y - 1.36) / 0.095) *
      (0.0055 * bell((abs(s) - 0.54) / 0.34) - 0.0045 * bell(s / 0.24));
    const lumbar =
      max(0, -c) * bell((y - 1.12) / 0.1) * -0.0045 * (isOuter ? 0.55 : 0.9);
    // Natural vertical/diagonal cloth drape folds (subtle, organic, non-noisy).
    const foldAmp = opts.foldAmp ?? (isOuter ? 0.0024 : 0.0018);
    const drape =
      foldAmp *
      smooth((1.44 - y) / 0.16) *
      (0.6 * sin(4 * a + 2.2 * (1.3 - y)) +
        0.4 * cos(7 * a - 3.5 * (1.2 - y)) * smooth((1.22 - y) / 0.25));
    // Puffer horizontal quilted baffles for Ali (i === 2), fading smoothly across
    // the upper shoulder yoke so shoulders stay tailored instead of bulbous.
    let pufferBump = 0;
    if (i === 2 && isOuter && y > 0.832 && y < 1.47) {
      const pitch = 0.0755;
      const ph = ((y - 0.832) / pitch) % 1;
      const pillow = pow(max(0, sin(ph * PI)), 0.65);
      const yokeFade = smooth((1.455 - y) / 0.065) * smooth((y - 0.832) / 0.02);
      pufferBump = (0.0085 * pillow - 0.0018) * yokeFade;
    }
    // Ribbed cinch waistband on Khurram's hoodie (i === 1) & Sami's bomber (i === 4).
    let ribCinch = 0;
    if ((i === 1 || i === 4) && isOuter) {
      const bandTop = i === 1 ? 0.919 : 0.938;
      const blousing = 0.007 * bell((y - (bandTop + 0.032)) / 0.042);
      const cinch = 0.014 * smooth((bandTop - y) / 0.03);
      const ribFlute = 0.0011 * cos(58 * a) * smooth((bandTop - y) / 0.014);
      ribCinch = blousing - cinch + ribFlute;
    }
    // Oatmeal fine horizontal knit ridges for Anas (i === 3), with subtle ribbed bottom hem.
    const sweaterRib =
      i === 3 && !isOuter && y < 1.48
        ? -0.003 * smooth((0.905 - y) / 0.022)
        : 0;
    // Straight-cut tailored drape on Ali's kameez & Saqib's wool overcoat below hips
    // with just enough natural ease over thighs for Walk/Run/Seated clearance (no bell-skirt flare!).
    const skirtFlare =
      isSkirt && y < 0.92
        ? (i === 2 ? 0.011 : 0.008) * smooth((0.92 - y) / 0.34)
        : 0;

    const pinch =
      bell((y - 0.99) / 0.095) + 0.68 * bell((y - 1.27) / 0.086) * abs(s);
    const tension =
      0.0016 *
        pinch *
        (sin(66 * y + 3 * a + sin(5 * a)) + 0.47 * cos(103 * y - 5 * a)) +
      0.0008 * sin(15 * a + sin(y * 12)) * smooth((1.48 - y) / 0.24);
    const rExtra =
      tension +
      layer +
      pufferBump +
      ribCinch +
      sweaterRib +
      skirtFlare +
      // Untucked hems hang clear of the hips.
      (!isOuter && !isSkirt ? 0.009 * smooth((0.96 - y) / 0.07) : 0) +
      drape +
      (opts.extra ? opts.extra(a, y) : 0);

    // Superellipse exponent slightly squarer at shoulders/hips, rounder at neck/waist.
    const sq = mix(0.97, 0.93, bell((y - 1.36) / 0.16));
    const waist = bell((y - 1.115) / 0.19);
    const hemEase = smooth((1.04 - y) / 0.14);
    const torsoScale = mix(
      mix(wScale, cut.waist, waist),
      i === 5 ? 0.951 : 1,
      hemEase,
    );
    const halfW = w0 * torsoScale + rExtra;
    const dF = dF0 * dScale + rExtra + pec;
    const dB = dB0 * dScale + rExtra + scap + lumbar;
    const d = c >= 0 ? dF : dB;

    const x = power(s, sq) * halfW;
    const z = zc + power(c, sq) * (d + 0.012 * hemEase);
    const taper = smooth((y - 1.438) / 0.112);
    const ease = 1 - 0.095 * taper;

    const b = torsoSkin(x, y, a, isSkirt && y < 0.92);
    return [x * ease, y, z, b];
  }

  // Open front jacket angle gap(y) (0 for pullover hoodie Khurram).
  const gap = (y) => {
    if (i === 1) return 0;
    const baseGap = [0.22, 0, 0.27, 0.31, 0.35, 0.25][i];
    const chestOpen = [0.16, 0, 0.12, 0.14, 0.12, 0.18][i];
    const lowerSpread = [0.05, 0, 0.06, 0.04, 0.05, 0.08][i];
    return (
      baseGap +
      chestOpen * smooth((y - 1.27) / 0.2) +
      lowerSpread * smooth((1.05 - y) / 0.32)
    );
  };

  // Panel record for the crease atlas: size in metres and its own coordinates.
  const clothPanel = (opts, W, H, at, share = 1) => ({
    part: opts.outer ? "outer" : "inner",
    dye: opts.outer ? "outer" : "inner",
    kind: wardrobe[i][opts.outer ? "outer" : "inner"][0],
    hem: opts.outer ? hem : underHem,
    // The printed hoodie needs sharper lettering than plain cloth.
    share: share * (opts.outer ? (i === 1 ? 1.45 : 1) : 0.8),
    W,
    H,
    at,
  });
  // Build a tailored garment shell with sloped anatomical neckline, smooth bevelled
  // front edges, inner facing, curved shirttail hem, and clean turned hem.
  function shell(y0, y1, colorFn, layer = 0, opening = 0, opts = {}) {
    const uCols = opts.cols ?? 60;
    const vRows = opts.rows ?? 56;
    const thick = opts.thick ?? 0.0085;
    const useNeckSlope = opts.neckSlope ?? true;
    const backVentY = opts.backVentY ?? 0;
    const sideSlitY = opts.sideSlitY ?? 0;
    const shirttailCurve = opts.shirttailCurve ?? 0;
    const isOuter = opts.outer ?? layer >= -0.002;
    const isSkirt = opts.skirt ?? y1 < 0.78;
    const oOpts = { outer: isOuter, skirt: isSkirt, foldAmp: opts.foldAmp };

    const topAt = (a) =>
      useNeckSlope ? min(y0, neckTop(a, opts.neckDip ?? 0)) : y0;
    const botAt = (a) => y1 + shirttailCurve * pow(abs(sin(a)), 1.8);
    const colOf = (a, y, v, u) =>
      typeof colorFn === "function" ? colorFn(a, y, v, u) : colorFn;

    // For garments with side slits (Ali's kurta) or back vent (Saqib's coat),
    // split angular spans seamlessly below the slit/vent height with continuous normals!
    if (sideSlitY > y1 + 0.02) {
      // Upper continuous body down to sideSlitY (overlaps 2mm so zero gap)
      shell(y0, sideSlitY - 0.002, colorFn, layer, opening, {
        ...opts,
        sideSlitY: 0,
        rows: Math.round(vRows * 0.65),
        capBottom: false,
      });
      // Front and back lower kurta panels with crisp real side slits (chaak)!
      for (const panel of [
        [-PI * 0.485, PI * 0.485],
        [PI * 0.515, PI * 1.485],
      ]) {
        const [a0, a1] = panel;
        const pCols = 30,
          pRows = 22;
        const pt = (u, v, l = layer) => {
          // Subtle side-slit ease + authentic Pakistani rounded hem corners (gol daman)
          const slitT = smooth((v - 0.03) / 0.3);
          const a = mix(a0 + 0.016 * slitT, a1 - 0.016 * slitT, u);
          const cornerMask = smooth((0.26 - min(u, 1 - u)) / 0.26);
          const cornerRise = 0.036 * pow(cornerMask, 1.75);
          const y = mix(sideSlitY, y1 + cornerRise, v);
          const pleat =
            0.0024 * sin(5 * (a - (a0 + a1) * 0.5)) * smooth((v - 0.1) / 0.55);
          const p = outfit(a, y, l + pleat, oOpts);
          const edgeShadow =
            1 -
            0.1 * smooth((0.06 - min(u, 1 - u)) / 0.06) * slitT -
            0.09 * smooth((v - 0.93) / 0.07);
          return [...p, shade(colOf(a, y, v, u), edgeShadow)];
        };
        grid(
          pCols,
          pRows,
          0xffffff,
          (a, v, u) => pt(u, v),
          false,
          false,
          clothPanel(opts, 0.5, sideSlitY - y1, (u, v) => ({
            a: mix(a0, a1, u),
            y: mix(sideSlitY, y1, v),
          })),
        );
        grid(
          pCols,
          pRows,
          0xffffff,
          (a, v, u) => {
            const p = pt(u, v, layer - 0.0055);
            p[4] = shade(
              colOf(mix(a0, a1, u), mix(sideSlitY, y1, v), v, u),
              0.72,
            );
            return p;
          },
          true,
          false,
        );
        for (const e of [0, 1]) {
          grid(
            2,
            pRows,
            0xffffff,
            (a, v, u) => {
              const p = pt(e, v, mix(layer, layer - 0.0055, u));
              p[4] = shade(
                colOf(e ? a1 : a0, mix(sideSlitY, y1, v), v, e),
                0.8,
              );
              return p;
            },
            e === 0,
            false,
          );
        }
        grid(
          pCols,
          2,
          0xffffff,
          (a, v, u) => {
            const p = pt(u, 1, mix(layer, layer - 0.0055, v));
            p[4] = shade(colOf(mix(a0, a1, u), y1, 1, u), 0.76);
            return p;
          },
          true,
          false,
        );
      }
      return;
    }

    if (backVentY > y1 + 0.02 && opening) {
      // Upper coat down to backVentY (2mm overlap for seamless transition)
      shell(y0, backVentY - 0.002, colorFn, layer, opening, {
        ...opts,
        backVentY: 0,
        rows: Math.round(vRows * 0.65),
        capBottom: false,
      });
      // Left and right lower coat panels split at front opening AND center back walking vent!
      for (const s of [-1, 1]) {
        const pCols = 26,
          pRows = 22;
        const pt = (u, v, l = layer) => {
          const y = mix(backVentY, y1, v);
          const g = typeof opening === "function" ? opening(y) : opening;
          const ventGap = 0.01 * smooth((v - 0.05) / 0.35);
          const a =
            s === 1
              ? mix(g, PI - ventGap, u)
              : mix(PI + ventGap, 2 * PI - g, u);
          const p = outfit(a, y, l, oOpts);
          const hemShade = 1 - 0.1 * smooth((v - 0.93) / 0.07);
          return [...p, shade(colOf(a, y, v, u), hemShade)];
        };
        grid(
          pCols,
          pRows,
          0xffffff,
          (a, v, u) => pt(u, v),
          false,
          false,
          clothPanel(opts, 0.5, backVentY - y1, (u, v) => {
            const y = mix(backVentY, y1, v),
              g = typeof opening === "function" ? opening(y) : opening;
            return { a: s === 1 ? mix(g, PI, u) : mix(PI, 2 * PI - g, u), y };
          }),
        );
        grid(
          pCols,
          pRows,
          0xffffff,
          (a, v, u) => {
            const p = pt(u, v, layer - thick);
            p[4] = shade(p[4], 0.62);
            return p;
          },
          true,
          false,
        );
        for (const e of [0, 1]) {
          grid(
            3,
            pRows,
            0xffffff,
            (a, v, u) => {
              const p = pt(e, v, mix(layer, layer - thick, u));
              p[4] = shade(p[4], mix(0.95, 0.72, u));
              return p;
            },
            e === 0,
            false,
          );
        }
        grid(
          pCols,
          2,
          0xffffff,
          (a, v, u) => {
            const p = pt(u, 1, mix(layer, layer - thick, v));
            p[4] = shade(p[4], 0.72);
            return p;
          },
          true,
          false,
        );
      }
      return;
    }

    const point = (u, v, l = layer, aShift = 0) => {
      const aBase = opening ? mix(0.2, 2 * PI - 0.2, u) : u * 2 * PI;
      const yTop = topAt(aBase);
      const yBot = botAt(aBase);
      const y = mix(yTop, yBot, v);
      const g = typeof opening === "function" ? opening(y) : opening;
      const a = (opening ? mix(g, 2 * PI - g, u) : u * 2 * PI) + aShift;
      const p = outfit(a, y, l, oOpts);
      return [...p, colOf(a, y, v, u)];
    };

    // Main outer surface
    grid(
      uCols,
      vRows,
      0xffffff,
      (a, v, u) => point(u, v),
      false,
      !opening,
      clothPanel(opts, 1.1, y0 - y1, (u, v) => {
        const base = opening ? mix(0.2, 2 * PI - 0.2, u) : u * 2 * PI;
        const y = mix(topAt(base), botAt(base), v),
          g = typeof opening === "function" ? opening(y) : opening;
        const a = opening ? mix(g, 2 * PI - g, u) : u * 2 * PI;
        // Closed garments start at the front, so report the short way round.
        return { a: !opening && a > PI ? a - 2 * PI : a, y };
      }),
    );

    // Neckline inner cuff/collar turn-in (prevents seeing hollow neck gap!)
    if (opts.capTop !== false) {
      grid(
        uCols,
        3,
        0xffffff,
        (a, v, u) => {
          const p = point(
            u,
            v * 0.03,
            mix(layer, layer - thick * 1.4, smooth(v)),
          );
          p[4] = shade(p[4], mix(0.9, 0.56, v));
          return p;
        },
        true,
        !opening,
      );
    }

    // Bottom hem turn-in (clean tucked hem lip)
    if (opts.capBottom !== false) {
      grid(
        uCols,
        3,
        0xffffff,
        (a, v, u) => {
          const p = point(u, 1 - 0.015 * v, mix(layer, layer - thick * 1.6, v));
          p[4] = shade(p[4], mix(0.88, 0.55, v));
          return p;
        },
        true,
        !opening,
      );
    }

    // Crisp rounded open-front edge + tailored inner facing strip
    if (opening) {
      for (const edge of [0, 1]) {
        const dir = edge === 0 ? 1 : -1;
        grid(
          5,
          vRows,
          0xffffff,
          (a, v, u) => {
            const l =
              u < 0.4
                ? mix(layer, layer - thick, sin((u / 0.4) * (PI / 2)))
                : layer - thick;
            const sh =
              u < 0.4
                ? dir * 0.004 * sin((u / 0.4) * PI)
                : dir * 0.14 * ((u - 0.4) / 0.6);
            const p = point(edge, v, l, sh);
            p[4] = shade(p[4], u < 0.4 ? mix(0.98, 0.78, u / 0.4) : 0.66);
            return p;
          },
          edge === 0,
          false,
        );
      }
    }
  }

  // Surface-clinging trim, seam, ribbon, and 3D beveled patch helpers.
  const spineAt = (p) => torsoSkin(p.x, p.y, Math.atan2(p.x, p.z));
  const skirtAt = (p) => torsoSkin(p.x, p.y, Math.atan2(p.x, p.z), true);
  const follow = (a, y, layer = 0.004, opts = {}) =>
    outfit(a, y, layer, opts).slice(0, 3);

  function edgeLine(angle, h1, h2, c, r, extra = 0.003, opts = {}) {
    const pts = Array.from({ length: 20 }, (_, k) => {
      const y = mix(h1, h2, k / 19);
      return follow(
        typeof angle === "function" ? angle(y) : angle,
        y,
        extra,
        opts,
      );
    });
    sweep(c, pts, r, opts.skirt ? skirtAt : spineAt, 28, 7);
  }
  function ring(y, extra, c, r, start = 0, end = 2 * PI, opts = {}) {
    const pts = Array.from({ length: 37 }, (_, k) =>
      follow(mix(start, end, k / 36), y, extra, opts),
    );
    sweep(c, pts, r, opts.skirt ? skirtAt : spineAt, 44, 7);
  }

  // 3D beveled cloth pocket/panel resting flush on the torso contour (never hovering!).
  function panel3D(c, quad, baseLayer, thickness = 0.006, opts = {}) {
    const [p0, p1, p2, p3] = quad;
    const cols = opts.cols ?? 12,
      rows = opts.rows ?? 10;
    const oOpts = { outer: true, ...(opts.oOpts || {}) };
    const evalQ = (u, v) => blend(blend(p0, p1, u), blend(p3, p2, u), v);
    const flip = p0[0] > p1[0];
    grid(
      cols,
      rows,
      0xffffff,
      (a, v, u) => {
        const [ang, y] = evalQ(u, v);
        const edge = min(u, 1 - u, v, 1 - v);
        const bevel = smooth(edge / 0.14);
        const lift = baseLayer + thickness * (0.3 + 0.7 * bevel);
        const pt = outfit(ang, y, lift, oOpts);
        const stitch = opts.stitch && edge > 0.05 && edge < 0.12 ? 0.86 : 1;
        const botShadow = opts.flapShadow
          ? 1 - 0.22 * smooth((v - 0.84) / 0.16)
          : 1;
        const topLift = opts.topHighlight
          ? 1 + 0.12 * smooth((0.16 - v) / 0.16)
          : 1;
        const baseC = typeof c === "function" ? c(u, v) : c;
        return [
          ...pt,
          shade(baseC, stitch * botShadow * topLift * (0.94 + 0.07 * bevel)),
        ];
      },
      flip,
      false,
    );
    const edges = [
      (t) => evalQ(t, 0),
      (t) => evalQ(1, t),
      (t) => evalQ(1 - t, 1),
      (t) => evalQ(0, 1 - t),
    ];
    for (const ef of edges) {
      grid(
        10,
        2,
        shade(typeof c === "function" ? c(0.5, 0.5) : c, 0.65),
        (a, v, u) => {
          const [ang, y] = ef(u);
          return outfit(
            ang,
            y,
            mix(baseLayer + thickness * 0.3, baseLayer - 0.002, v),
            oOpts,
          );
        },
        !flip,
        false,
      );
    }
  }

  // Real 3D wrap-around tailored collar: snug rounded stand around neck + smooth
  // flat-lying fold onto the back yoke, shoulders, and upper chest (zero back shelf!).
  function buildWrapCollar(col, spec) {
    const {
      baseLayer = 0.005,
      standH = 0.026,
      fallW = 0.048,
      backFall = fallW * 0.56,
      frontA = 0.32,
      frontDrop = 0.022,
      thickness = 0.0045,
      tipPoint = 0.016,
      tipSpread = 0.08,
      rollAmt = 0.0055,
      frontLift = 0.0045,
      outerTint = 1.0,
      innerTint = 0.72,
      isInnerShirt = false,
    } = spec;
    const uCols = 48,
      vRows = 16;
    const oOpts = { outer: !isInnerShirt };
    const minStandX = isInnerShirt ? 0.068 : 0.075;
    const minStandZB = isInnerShirt ? 0.072 : 0.081;
    const minStandZF = isInnerShirt ? 0.068 : 0.076;

    function collarPt(u, v, thickOff = 0) {
      const edgeProx = min(u, 1 - u);
      const tipMask = smooth((0.18 - edgeProx) / 0.18);
      const sharpTip = smooth((0.12 - edgeProx) / 0.11);
      const foldT = v <= 0.36 ? 0 : (v - 0.36) / 0.64;
      const sideSign = u < 0.5 ? 1 : -1;
      const spreadShift =
        sideSign *
        tipSpread *
        pow(foldT, 1.15) *
        smooth((0.28 - edgeProx) / 0.26);
      const a = mix(frontA, 2 * PI - frontA, u) + spreadShift;
      const s = sin(a),
        c = cos(a);
      const bk = 0.5 * (1 - c); // 0 at front, 1 at back nape
      const fr = 1 - bk;
      const yBase = neckTop(a, isInnerShirt ? 0.004 : 0) - 0.007;
      const crestH = standH * mix(0.68, 1.0, bk);

      let y, radOff, standBlend;
      if (v <= 0.36) {
        const t = v / 0.36;
        y = yBase + crestH * sin(t * PI * 0.5);
        const crestRoll = rollAmt * 0.55 * pow(t, 2.2);
        radOff = baseLayer + 0.001 + crestRoll + thickOff;
        standBlend = 1;
      } else {
        const t = foldT;
        // Shorten the fold across the shoulder while retaining the pointed front.
        const dropTarget =
          crestH +
          mix(fallW, backFall, pow(bk, 0.75)) *
            (1 - (isInnerShirt ? 0.08 : 0.34) * s * s) +
          (tipPoint * tipMask + frontDrop * sharpTip) * fr;
        const rollCrest = 0.0038 * sin(t * PI) * (1 - 0.35 * t);
        y = yBase + crestH - dropTarget * pow(t, 1.08) + rollCrest;
        const rollOut =
          rollAmt * (0.55 * (1 - t) + 0.72 * sin(t * PI)) +
          (0.003 + frontLift * fr * (0.4 + 0.6 * tipMask)) * smooth(t / 0.55);
        radOff = baseLayer + 0.003 + rollOut + thickOff;
        standBlend = 1 - smooth(t / 0.42);
      }

      const p = outfit(a, y, radOff, oOpts);
      // Keep collar stand cleanly outside the neck cylinder on slim builds
      if (standBlend > 0.001) {
        const zcNeck = -0.008;
        const sx = s * (minStandX + thickOff + (1 - standBlend) * 0.006);
        const sz =
          zcNeck +
          c *
            ((c >= 0 ? minStandZF : minStandZB) +
              thickOff +
              (1 - standBlend) * 0.006);
        const rCur = Math.hypot(p[0], p[2] - zcNeck);
        const rMin = Math.hypot(sx, sz - zcNeck);
        if (rCur < rMin) {
          const push = mix(1, rMin / max(0.001, rCur), standBlend);
          p[0] *= push;
          p[2] = zcNeck + (p[2] - zcNeck) * push;
        }
      }

      // Stand follows Neck cleanly; outer collar leaves stay anchored on Spine2/chest
      const neckW =
        standBlend * (0.32 + 0.24 * bk) +
        (1 - standBlend) * smooth((y - 1.495) / 0.06) * (0.06 + 0.14 * bk);
      p[3] = blendW(p[3], { Neck: 1 }, clamp(neckW, 0, 0.58));
      const crestHi = bell((v - 0.38) / 0.14) * 0.06;
      const shadeF =
        v <= 0.36
          ? mix(innerTint * 0.92, outerTint * 0.98, v / 0.36)
          : mix(outerTint * 1.04, outerTint * 0.91, foldT) + crestHi;
      return [...p, shade(col, shadeF)];
    }

    grid(uCols, vRows, 0xffffff, (a, v, u) => collarPt(u, v, 0), false, false);
    grid(
      uCols,
      vRows,
      0xffffff,
      (a, v, u) => {
        const p = collarPt(u, v, -thickness);
        p[4] = shade(col, innerTint * 0.85);
        return p;
      },
      true,
      false,
    );
    grid(
      uCols,
      2,
      shade(col, outerTint * 0.78),
      (a, v, u) => collarPt(u, 1, mix(0, -thickness, v)),
      true,
      false,
    );
    for (const e of [0, 1]) {
      grid(
        2,
        vRows,
        shade(col, outerTint * 0.8),
        (a, v, u) => collarPt(e, v, mix(0, -thickness, u)),
        e === 0,
        false,
      );
    }
  }

  // A shirt collar: a stand around the neck and two pointed leaves that open
  // from the top button and lie on the chest.
  function shirtCollar(tint) {
    const point = (side, u, v, lift = 0) => {
      // u runs from the front opening to the centre back, v over the fold.
      const a = 0.1 + (PI - 0.1) * u;
      const front = smooth((0.3 - u) / 0.3);
      const base = neckTop(a, 0.004) - 0.006;
      const crest = base + mix(0.027, 0.02, front);
      if (v < 0.35) {
        const t = v / 0.35;
        const r = 0.0775 + 0.002 * t + lift;
        const p = outfit(side * a, base, 0.002 + lift, { outer: false });
        const rim = [side * sin(a) * r, 0, -0.006 + cos(a) * (r + 0.004)];
        const k = smooth(t * 1.4);
        return [
          mix(p[0], rim[0], k),
          mix(base - 0.004, crest, t),
          mix(p[2], rim[2], k),
          blendW(p[3], { Neck: 1 }, 0.4),
        ];
      }
      const t = (v - 0.35) / 0.65;
      const drop = mix(0.04, 0.074, front) * t;
      const spread = a + 0.42 * front * t ** 0.8;
      const y = crest - drop + 0.004 * sin(t * PI);
      const p = outfit(side * spread, y, 0.0075 + 0.005 * sin(t * PI) + lift, {
        outer: false,
      });
      const r = 0.0815 + lift;
      const rim = [side * sin(a) * r, 0, -0.006 + cos(a) * (r + 0.004)];
      const k = smooth(t / 0.4);
      return [
        mix(rim[0], p[0], k),
        y,
        mix(rim[2], p[2], k),
        blendW(p[3], { Neck: 1 }, 0.4 * (1 - k)),
      ];
    };
    for (const side of [-1, 1]) {
      const paint = (u, v) =>
        shade(
          shirt,
          tint * (v < 0.35 ? 0.8 : 1 - 0.14 * smooth((v - 0.95) / 0.05)),
        );
      grid(
        34,
        18,
        0xffffff,
        (_, v, u) => [...point(side, u, v), paint(u, v)],
        side < 0,
        false,
      );
      grid(
        34,
        18,
        0xffffff,
        (_, v, u) => [...point(side, u, v, -0.0022), shade(shirt, tint * 0.7)],
        side > 0,
        false,
      );
      grid(
        34,
        1,
        0xffffff,
        (_, v, u) => [
          ...point(side, u, 1, -0.0022 * v),
          shade(shirt, tint * 0.82),
        ],
        side < 0,
        false,
      );
      grid(
        1,
        18,
        0xffffff,
        (_, v, u) => [
          ...point(side, 0, v, -0.0022 * u),
          shade(shirt, tint * 0.82),
        ],
        side > 0,
        false,
      );
    }
  }

  // Real 3D draped hood resting naturally down along the upper back (clean front throat!).
  function buildDrapedHood(col, liningCol, spec) {
    const {
      frontA = 0.16,
      depthZ = 0.068,
      dropY = 0.142,
      puff = 0.014,
      layer = 0.008,
      frontWrap = 0,
      innerShade = [0.76, 0.9],
    } = spec;
    const uCols = 44,
      vRows = 22;

    function hoodPt(u, v, inner = false) {
      const a = mix(frontA, 2 * PI - frontA, u);
      const bk = 0.5 * (1 - cos(a)); // 1 at center back, 0 at front throat
      const s = sin(a),
        c = cos(a);
      const yNeck = neckTop(a, 0.004) - 0.008;
      const basePt = outfit(a, yNeck, layer + 0.004, { outer: true });
      const backScale = pow(bk, 0.85);
      const rimRoll = sin(v * PI);
      const foldWave = 0.004 * sin(3 * a) * rimRoll * backScale;

      const xExpand =
        (0.038 * sin(v * PI * 0.85) + 0.008 * (1 - bk)) * backScale;
      const x =
        basePt[0] +
        Math.sign(s || 1) * abs(s) * xExpand * (inner ? 0.86 : 1) +
        (inner ? -0.004 * s * (1 - bk) : 0);
      // Gravity drape: rises softly around the collar rim, then folds smoothly down the upper back
      const frontRollY =
        (0.015 + frontWrap * 0.007) * sin(v * PI * 0.65) -
        (0.02 + frontWrap * 0.006) * pow(v, 1.25);
      const y =
        yNeck +
        0.018 * sin(v * PI * 0.5) * (0.45 + 0.55 * bk) -
        dropY * pow(v, 1.18) * backScale +
        frontRollY * (1 - bk) +
        (inner ? 0.005 * rimRoll * backScale : 0);
      // Natural back projection hugging upper back; clean soft collar roll at front throat
      const zProj =
        -(depthZ * sin(pow(v, 0.74) * PI * 0.88) + puff * rimRoll) * backScale +
        (0.012 + frontWrap * 0.008) * sin(v * PI * 0.78) * max(0, c);
      const z =
        basePt[2] +
        zProj +
        (inner
          ? 0.015 * pow(v, 0.6) * backScale - 0.004 * (1 - bk) * max(0, c)
          : 0) +
        foldWave;

      const b = normW({
        Spine2: 0.84 + 0.14 * v,
        Neck: 0.16 * (1 - v) * (0.5 + 0.5 * bk),
      });
      const shadeVal = inner
        ? shade(liningCol, mix(innerShade[0], innerShade[1], v))
        : shade(col, 0.91 + 0.1 * rimRoll - 0.05 * smooth((v - 0.72) / 0.28));
      return [x, y, z, b, shadeVal];
    }

    grid(
      uCols,
      vRows,
      0xffffff,
      (a, v, u) => hoodPt(u, v, false),
      false,
      false,
    );
    grid(uCols, vRows, 0xffffff, (a, v, u) => hoodPt(u, v, true), true, false);
    grid(
      uCols,
      5,
      0xffffff,
      (a, v, u) => {
        const pO = hoodPt(u, 1, false);
        const pI = hoodPt(u, 1, true);
        const t = v;
        const swell = sin(t * PI) * 0.007;
        return [
          mix(pO[0], pI[0], t),
          mix(pO[1], pI[1], t) + swell * 0.4,
          mix(pO[2], pI[2], t) - swell,
          pO[3],
          shade(col, mix(0.96, 0.74, t)),
        ];
      },
      false,
      false,
    );
  }

  // =========================================================================
  // 1. INNER SHIRTS / SWEATER / KURTA
  // =========================================================================
  swatch = "inner";
  const shirtColorFn = (a, y) => {
    let f = 1 + weave(a, y, 0.02, 20, 60);
    if (i === 3) {
      // Anas: crisp vertical oatmeal knit ribbing (26 ribs cleanly resolved by 76 cols!)
      f *= 0.92 + 0.1 * cos(26 * a);
    } else if (i === 2) {
      // Ali: soft subtle taupe cotton kurta weave & gentle vertical pleat shading
      f *= 0.97 + 0.03 * cos(6 * a) * smooth((0.85 - y) / 0.25);
    } else if (i === 0) {
      // Saqlain: warm mustard cotton tee with soft chest light
      f *= 0.97 + 0.04 * bell((y - 1.32) / 0.2);
    }
    return shade(shirt, f);
  };

  if (i !== 1) {
    // Khurram wears a closed pullover hoodie; all others have visible layered inner tops.
    shell(1.54, underHem, shirtColorFn, -0.002, 0, {
      outer: false,
      skirt: i === 2,
      sideSlitY: i === 2 ? 0.785 : 0,
      shirttailCurve: i === 4 ? 0.026 : 0, // Sami: authentic curved untucked shirttail!
      thick: i === 2 ? 0.006 : 0.005,
      cols: i === 3 ? 76 : 60,
      neckDip: i === 0 || i === 3 ? 0.012 : 0,
      foldAmp: i === 2 ? 0.0028 : 0.0018,
    });
  }

  // Continuous inset under the neckline and around the trapezius.
  grid(64, 10, 0xffffff, (a, v) => {
    const y = neckTop(a, i === 0 || i === 3 ? 0.012 : 0);
    const p = outfit(a, y, i === 1 ? 0.015 : -0.002, { outer: i === 1 });
    const fill = i === 1 ? coat : shirt;
    return [
      mix(p[0], 0.046 * sin(a), v),
      y + 0.009 * sin(v * PI) - 0.012 * v,
      mix(p[2], 0.046 * cos(a), v),
      p[3],
      shade(fill, (0.92 - 0.44 * v) * (0.74 + 0.26 * max(0, cos(a)))),
    ];
  });
  // Inner collars, plackets & buttons
  if (i === 0 || i === 3) {
    // Crisp ribbed crew-neck collar band on Saqlain's mustard tee & Anas's oatmeal sweater
    const neckCol = shade(shirt, i === 3 ? 0.91 : 0.88);
    const pts = Array.from({ length: 41 }, (_, k) => {
      const a = (k / 40 - 0.5) * (i === 3 ? 0.93 : 0.82);
      return follow(a, neckTop(a, 0.012) - 0.004, 0.002, { outer: false });
    });
    sweep(neckCol, pts, i === 3 ? 0.005 : 0.006, spineAt, 48, 8);
  }
  if (i === 2) {
    // Ali: soft pointed kurta collar over a button placket
    shirtCollar(1);
    panel3D(
      shade(shirt, 1.0),
      [
        [-0.082, 1.465],
        [0.082, 1.465],
        [0.072, 1.245],
        [-0.072, 1.245],
      ],
      -0.001,
      0.0035,
      { cols: 6, rows: 14, stitch: true, oOpts: { outer: false } },
    );
    for (const h of [1.428, 1.368, 1.308, 1.265]) {
      ball(
        0xf0e0c4,
        follow(0.0, h, 0.004, { outer: false }),
        [0.0055, 0.0055, 0.003],
        undefined,
        spine(h),
        10,
      );
    }
  }
  if (i === 4 || i === 5) {
    // Sami & Saqib: dark button-down shirt collar, placket & buttons
    shirtCollar(1.06);
    panel3D(
      shade(shirt, 1.04),
      [
        [-0.068, 1.462],
        [0.068, 1.462],
        [0.064, underHem + 0.02],
        [-0.064, underHem + 0.02],
      ],
      -0.001,
      0.003,
      { cols: 5, rows: 20, oOpts: { outer: false } },
    );
    for (const h of [1.41, 1.34, 1.27, 1.2, 1.13, 1.06, 0.99, 0.92, 0.855]) {
      if (h < underHem + 0.035) break;
      ball(
        i === 4 ? 0x524f5a : 0x454654,
        follow(0.0, h, 0.0035, { outer: false }),
        [0.005, 0.005, 0.0028],
        undefined,
        spine(h),
        10,
      );
    }
  }

  // =========================================================================
  // 2. OUTER GARMENT (JACKET / HOODIE / PUFFER / LEATHER / BOMBER / OVERCOAT)
  // =========================================================================
  swatch = "outer";
  const outerLayer = [0.013, 0.016, 0.015, 0.012, 0.014, 0.015][i];
  const outerColorFn = (a, y) => {
    let f = 1 + weave(a, y, i === 5 ? 0.03 : 0.02, 22, 65);
    if (i === 0) {
      // Saqlain: subtle tailored back yoke seam on beige cotton-twill jacket
      const yoke = bell((y - 1.415) / 0.007) * smooth((-cos(a) - 0.1) / 0.3);
      f *= 1 - 0.1 * yoke;
    } else if (i === 1) {
      // Khurram: ivory fleece hoodie with ribbed hem band (chest logo built as razor-sharp flush geometry below!)
      const ribBand = smooth((0.918 - y) / 0.012);
      f *= 1 - 0.07 * ribBand + 0.05 * ribBand * cos(58 * a);
    } else if (i === 2) {
      // Ali: navy quilted puffer baffle highlight + crisp dark stitch trough
      const ph = ((y - 0.832) / 0.082) % 1;
      const groove = bell(min(ph, 1 - ph) / 0.09);
      const pillowHi = sin(ph * PI);
      f *= 0.9 + 0.14 * pillowHi - 0.26 * groove;
    } else if (i === 3) {
      // Anas: sleek black leather jacket with crisp shoulder/yoke seams & supple sheen lift
      const curveLift = 0.09 * bell((abs(sin(a)) - 0.62) / 0.28);
      const yokeSeam = bell((y - 1.385) / 0.006);
      const waistBand = smooth((0.91 - y) / 0.008);
      f *= 0.96 + curveLift - 0.16 * yokeSeam - 0.06 * waistBand;
    } else if (i === 4) {
      // Sami: charcoal bomber with darker ribbed knit waistband
      const ribBand = smooth((0.936 - y) / 0.01);
      f *= 1 - 0.26 * ribBand + 0.06 * ribBand * cos(58 * a);
    } else if (i === 5) {
      // Saqib: heathered charcoal wool overcoat with crisp vertical tailoring dart shading
      const dart =
        bell((abs(sin(a)) - 0.56) / 0.035) * smooth((1.32 - y) / 0.15);
      f *= 1 - 0.08 * dart;
    }
    return shade(coat, f);
  };

  shell(1.535, hem, outerColorFn, outerLayer, i === 1 ? 0 : gap, {
    outer: true,
    skirt: i === 5,
    backVentY: i === 5 ? 0.835 : 0,
    thick: i === 2 ? 0.013 : i === 5 ? 0.0095 : 0.008,
    cols: 64,
    rows: i === 2 ? 72 : 60,
    foldAmp: i === 2 ? 0.001 : i === 5 ? 0.0026 : 0.002,
  });

  // =========================================================================
  if (i === 1) {
    // Cream ribbed mock neck beneath Khurram's hoodie.
    grid(70, 18, shirt, (a, v) => {
      const r =
        0.079 +
        0.008 * sin(PI * v) +
        0.002 * cos(43 * a) +
        0.003 * sin(v * 12 + 2 * a);
      return [
        sin(a) * r,
        1.56 - 0.066 * v - 0.008 * cos(a),
        -0.001 + cos(a) * (r + 0.004),
        weight("Neck", "Spine2", v * 0.74),
        shade(shirt, 0.96 + 0.04 * cos(a * 43) - 0.22 * v),
      ];
    });
  }
  finishGarment({
    i,
    grid,
    outfit,
    outerLayer,
    follow,
    panel3D,
    ball,
    sweep,
    shade,
    coat,
    spineAt,
    edgeLine,
  });
  // 3. BESPOKE COLLARS, LAPELS, HOODS, POCKETS, ZIPPERS & HARDWARE
  // =========================================================================

  // --- SAQLAIN (i === 0): Flat-lying brown contrast collar, button placket, chest flap pocket & welt hand pockets ---
  if (i === 0) {
    const brownCollar = 0x635747;
    buildWrapCollar(brownCollar, {
      baseLayer: outerLayer + 0.002,
      standH: 0.024,
      fallW: 0.033,
      frontA: gap(1.44) + 0.015,
      frontDrop: 0.032,
      thickness: 0.0045,
      tipPoint: 0.022,
      rollAmt: 0.0055,
      frontLift: 0.005,
      outerTint: 1.0,
      innerTint: 0.72,
    });
    for (const s of [-1, 1]) {
      edgeLine(
        (y) => s * (gap(y) + 0.015),
        1.44,
        hem + 0.012,
        shade(coat, 0.76),
        0.0026,
        outerLayer + 0.002,
      );
      edgeLine(
        (y) => s * (gap(y) + 0.095),
        1.42,
        hem + 0.014,
        shade(coat, 1.12),
        0.0016,
        outerLayer + 0.0015,
      );
      // Lower angled welt hand pockets
      panel3D(
        shade(coat, 0.82),
        [
          [s * 0.44, 1.07],
          [s * 0.86, 1.092],
          [s * 0.84, 1.062],
          [s * 0.42, 1.04],
        ],
        outerLayer + 0.001,
        0.0048,
        { stitch: true, flapShadow: true },
      );
    }
    for (const h of [1.31, 1.195, 1.08, 0.965]) {
      ball(
        0x3b2f28,
        follow(gap(h) + 0.056, h, outerLayer + 0.006),
        [0.01, 0.01, 0.0045],
        [0, 0.3, 0],
        spine(h),
        12,
      );
      ball(
        0x9c7c58,
        follow(gap(h) + 0.056, h, outerLayer + 0.0095),
        [0.0045, 0.0045, 0.0025],
        [0, 0.3, 0],
        spine(h),
        10,
      );
    }
    // Left chest buttoned flap pocket positioned clearly on upper chest
    panel3D(
      shade(coat, 0.93),
      [
        [0.37, 1.352],
        [0.71, 1.358],
        [0.695, 1.274],
        [0.36, 1.268],
      ],
      outerLayer + 0.001,
      0.0045,
      { stitch: true },
    );
    panel3D(
      shade(coat, 1.04),
      [
        [0.355, 1.362],
        [0.725, 1.368],
        [0.71, 1.334],
        [0.365, 1.328],
      ],
      outerLayer + 0.0045,
      0.0042,
      { stitch: true, flapShadow: true },
    );
    ball(
      0x4a3b30,
      follow(0.54, 1.344, outerLayer + 0.0095),
      [0.0065, 0.0065, 0.0038],
      undefined,
      "Spine2",
      10,
    );
  }

  // --- KHURRAM (i === 1): Draped hood, crossover throat, natural drawstrings, kangaroo pocket, razor-sharp printed chest logo ---
  if (i === 1) {
    buildDrapedHood(coat, shade(coat, 0.84), {
      frontA: 1.12,
      depthZ: 0.08,
      dropY: 0.168,
      puff: 0.016,
      layer: outerLayer,
      frontWrap: 1,
    });
    ring(0.919, outerLayer + 0.001, shade(coat, 0.82), 0.0022);
    // Smooth sculpted kangaroo pouch pocket with crisp shaded hand entries
    panel3D(
      (u, v) => shade(coat, 0.97 - 0.04 * smooth((v - 0.82) / 0.18)),
      [
        [-0.39, 1.115],
        [0.39, 1.115],
        [0.62, 0.972],
        [-0.62, 0.972],
      ],
      outerLayer + 0.001,
      0.009,
      { cols: 16, rows: 12, stitch: true },
    );
    for (const s of [-1, 1]) {
      edgeLine(
        (y) => s * mix(0.6, 0.4, (y - 0.985) / 0.12),
        0.985,
        1.105,
        shade(coat, 0.56),
        0.0036,
        outerLayer + 0.0058,
      );
      // Grommet eyelet & natural hanging cotton drawstring (clear of chest logo!)
      ball(
        0x9a8d7e,
        follow(s * 0.11, 1.455, outerLayer + 0.007),
        [0.0055, 0.0055, 0.0032],
        undefined,
        "Spine2",
        10,
      );
      const cordPts = Array.from({ length: 14 }, (_, k) => {
        const t = k / 13;
        const y = mix(1.453, 1.325, t);
        const ang = s * (0.11 + 0.032 * sin(t * PI * 0.85) + 0.025 * t);
        return follow(ang, y, outerLayer + 0.006 + 0.0018 * sin(t * PI));
      });
      sweep(0xfaf3e0, cordPts, 0.0032, spineAt, 18, 7);
      const tipPos = cordPts[cordPts.length - 1];
      ball(
        0x928374,
        [tipPos[0], tipPos[1] - 0.006, tipPos[2]],
        [0.0038, 0.01, 0.0038],
        undefined,
        "Spine2",
        10,
      );
    }
  }

  // --- ALI (i === 2): Navy quilted puffer hood, insulated stand collar, baffle seams, front zipper & side zip pockets ---
  if (i === 2) {
    buildDrapedHood(coat, shade(coat, 0.72), {
      frontA: gap(1.46) - 0.03,
      depthZ: 0.078,
      dropY: 0.148,
      puff: 0.024,
      layer: outerLayer + 0.004,
    });
    for (let y = 0.9075; y < 1.44; y += 0.0755) {
      ring(
        y,
        outerLayer - 0.001,
        shade(coat, 0.56),
        0.0022,
        gap(y) + 0.01,
        2 * PI - gap(y) - 0.01,
      );
    }
    for (const s of [-1, 1]) {
      edgeLine(
        (y) => s * (gap(y) + 0.005),
        1.45,
        hem + 0.008,
        0x182133,
        0.0036,
        outerLayer + 0.006,
      );
      edgeLine(
        (y) => s * (gap(y) + 0.018),
        1.44,
        hem + 0.012,
        0x5c6678,
        0.0016,
        outerLayer + 0.0075,
      );
      edgeLine(
        (y) => s * mix(0.68, 0.88, (y - 0.915) / 0.13),
        0.915,
        1.045,
        0x151e2e,
        0.0032,
        outerLayer + 0.014,
      );
    }
  }

  // --- ANAS (i === 3): Black leather jacket crisp collar, signature twin flap chest pockets with metal snaps, silver zipper ---
  if (i === 3) {
    buildWrapCollar(shade(coat, 1.1), {
      baseLayer: outerLayer + 0.002,
      standH: 0.025,
      fallW: 0.029,
      frontA: gap(1.44) + 0.012,
      frontDrop: 0.026,
      thickness: 0.0045,
      tipPoint: 0.016,
      rollAmt: 0.005,
      frontLift: 0.004,
      outerTint: 1.08,
      innerTint: 0.7,
    });
    for (const s of [-1, 1]) {
      edgeLine(
        (y) => s * (gap(y) + 0.008),
        1.43,
        hem + 0.01,
        0x151419,
        0.0034,
        outerLayer + 0.002,
      );
      edgeLine(
        (y) => s * (gap(y) + 0.022),
        1.42,
        hem + 0.014,
        0x9496a3,
        0.0019,
        outerLayer + 0.0035,
      );
      // Signature twin structured flap chest pockets (positioned clearly on front chest with crisp contrast & snaps!)
      panel3D(
        shade(coat, 1.12),
        [
          [s * 0.37, 1.356],
          [s * 0.74, 1.362],
          [s * 0.72, 1.258],
          [s * 0.36, 1.252],
        ],
        outerLayer + 0.001,
        0.0055,
        { stitch: true },
      );
      // Crisp pocket flap overlapping top of pocket with top leather highlight + bottom shadow lip
      panel3D(
        shade(coat, 1.28),
        [
          [s * 0.355, 1.366],
          [s * 0.755, 1.372],
          [s * 0.735, 1.325],
          [s * 0.365, 1.32],
        ],
        outerLayer + 0.0055,
        0.005,
        { stitch: true, flapShadow: true, topHighlight: true },
      );
      // Crisp recessed dark shadow seam right underneath each flap
      edgeLine(
        (y) => s * mix(0.365, 0.735, (y - 1.318) / 0.007),
        1.318,
        1.324,
        0x0d0c10,
        0.0024,
        outerLayer + 0.007,
      );
      ball(
        0xb8bcc7,
        follow(s * 0.555, 1.34, outerLayer + 0.0115),
        [0.0062, 0.0062, 0.0035],
        undefined,
        "Spine2",
        10,
      );
      // Lower angled zip welt hand-warmer pockets
      edgeLine(
        (y) => s * mix(0.58, 0.9, (y - 0.93) / 0.12),
        0.93,
        1.05,
        0x121116,
        0.0032,
        outerLayer + 0.0035,
      );
      edgeLine(
        (y) => s * mix(0.6, 0.92, (y - 0.93) / 0.12),
        0.93,
        1.05,
        0x8a8d9a,
        0.0016,
        outerLayer + 0.0046,
      );
    }
    ring(
      0.912,
      outerLayer + 0.001,
      0x151419,
      0.0022,
      gap(0.912),
      2 * PI - gap(0.912),
    );
  }

  // --- SAMI (i === 4): Classic low dark-ribbed bomber collar, ribbed waistband, crisp front zip & angled welt pockets ---
  if (i === 4) {
    const bomberRib = shade(coat, 0.62);
    const ribCols = 42,
      ribRows = 8;
    grid(
      ribCols,
      ribRows,
      0xffffff,
      (a, v, u) => {
        const ang = mix(gap(1.48) - 0.01, 2 * PI - gap(1.48) + 0.01, u);
        const y0 = neckTop(ang, 0.004) - 0.01;
        const y = y0 + 0.025 * (1 - v);
        const flute = 0.0011 * cos(62 * ang);
        const rad = outerLayer + 0.003 + 0.0025 * sin(v * PI) + flute;
        const p = outfit(ang, y, rad, { outer: true });
        p[3] = blendW(p[3], { Neck: 1 }, 0.28 * (1 - v));
        return [...p, shade(bomberRib, 0.92 + 0.1 * cos(62 * ang))];
      },
      false,
      false,
    );
    ring(
      0.936,
      outerLayer + 0.001,
      shade(coat, 0.56),
      0.0024,
      gap(0.936),
      2 * PI - gap(0.936),
    );
    for (const s of [-1, 1]) {
      edgeLine(
        (y) => s * (gap(y) + 0.008),
        1.45,
        hem + 0.01,
        0x1e1c24,
        0.0035,
        outerLayer + 0.002,
      );
      edgeLine(
        (y) => s * (gap(y) + 0.02),
        1.44,
        hem + 0.014,
        0x7c7a88,
        0.0017,
        outerLayer + 0.0034,
      );
      panel3D(
        shade(coat, 0.86),
        [
          [s * 0.5, 1.072],
          [s * 0.88, 1.094],
          [s * 0.85, 1.064],
          [s * 0.47, 1.04],
        ],
        outerLayer + 0.001,
        0.0045,
        { stitch: true, flapShadow: true },
      );
    }
  }

  // --- SAQIB (i === 5): Long charcoal wool overcoat with razor-sharp notched lapels, chest welt, flap pockets & horn buttons ---
  if (i === 5) {
    // Sleek tailored wool upper collar stopping cleanly at the lapel gorge/notch
    buildWrapCollar(shade(coat, 1.04), {
      baseLayer: outerLayer + 0.002,
      standH: 0.026,
      fallW: 0.024,
      frontA: gap(1.45) + 0.06,
      frontDrop: 0.016,
      thickness: 0.0045,
      tipPoint: 0.006,
      rollAmt: 0.005,
      frontLift: 0.004,
      outerTint: 1.04,
      innerTint: 0.7,
    });
    // Crisp sculpted notched coat lapels sweeping smoothly from gorge notch to top horn button
    for (const s of [-1, 1]) {
      panel3D(
        shade(coat, 1.11),
        [
          [s * (gap(1.425) + 0.01), 1.425],
          [s * 0.65, 1.385],
          [s * 0.62, 1.33],
          [s * (gap(1.18) + 0.01), 1.175],
        ],
        outerLayer + 0.002,
        0.0052,
        { cols: 14, rows: 16, stitch: true, topHighlight: true },
      );
      edgeLine(
        (y) => s * (gap(y) + 0.012),
        1.42,
        hem + 0.018,
        shade(coat, 0.76),
        0.0026,
        outerLayer + 0.002,
        {
          skirt: true,
        },
      );
      // Lower tailored overcoat flap pockets
      panel3D(
        shade(coat, 0.94),
        [
          [s * 0.45, 1.015],
          [s * 0.92, 1.022],
          [s * 0.91, 0.972],
          [s * 0.44, 0.965],
        ],
        outerLayer + 0.001,
        0.0052,
        { stitch: true, flapShadow: true },
      );
    }
    // Left chest besom welt pocket
    panel3D(
      shade(coat, 1.1),
      [
        [0.44, 1.348],
        [0.78, 1.36],
        [0.775, 1.338],
        [0.435, 1.326],
      ],
      outerLayer + 0.0015,
      0.0042,
    );
    // 3 dark horn overcoat buttons
    for (const h of [1.18, 1.045, 0.91]) {
      ball(
        0x222026,
        follow(gap(h) + 0.064, h, outerLayer + 0.006),
        [0.011, 0.011, 0.0046],
        [0, 0.3, 0],
        spine(h),
        12,
      );
      ball(
        0x5a5662,
        follow(gap(h) + 0.064, h, outerLayer + 0.0092),
        [0.0045, 0.0045, 0.0022],
        [0, 0.3, 0],
        spine(h),
        10,
      );
    }
  }

  // Subtle hem topstitch trim on short jackets/hoodie (skip on Saqib's split-vent long overcoat!)
  if (i !== 5) {
    ring(
      hem + 0.008,
      outerLayer + 0.001,
      shade(coat, 0.78),
      0.002,
      gap(hem),
      2 * PI - gap(hem),
    );
  }

  // =========================================================================
  // 4. ANATOMICAL SHOULDERS & TAILORED SLEEVES (SMOOTH BISHOP FRAME + ARMSCYE)
  // =========================================================================
  // Arm centerline follows Arjun's exact Shoulder -> Arm -> ForeArm -> Hand trajectory,
  // ending cleanly around Skin_original's wrist (0.588, 1.043, 0.085 -> 0.608, 1.036, 0.091).
  const armPathPts = [
    new T.Vector3(0.114, 1.428, -0.02), // nestled cleanly inside shoulder
    new T.Vector3(0.162, 1.418, -0.021), // armscye seam center (flush with trapezius!)
    new T.Vector3(0.211, 1.388, -0.022), // smooth deltoid curve
    new T.Vector3(0.301, 1.316, -0.023), // mid bicep
    new T.Vector3(0.416, 1.23, -0.017), // elbow (LeftForeArm)
    new T.Vector3(0.495, 1.146, 0.023), // mid forearm
    new T.Vector3(0.562, 1.072, 0.068), // lower forearm
    new T.Vector3(0.588, 1.044, 0.084), // wrist (aligned with Skin_original wrist)
    new T.Vector3(0.603, 1.028, 0.0932), // outer cuff edge covering wrist cleanly
  ];
  const armCurve = new T.CatmullRomCurve3(armPathPts);
  const armSamples = 64;
  const armPts = [],
    armT = [],
    armU = [],
    armF = [];
  for (let k = 0; k <= armSamples; k++) {
    const t = k / armSamples;
    const p = armCurve.getPointAt(t);
    const tan = armCurve.getTangentAt(t).normalize();
    armPts.push(p);
    armT.push(tan);
    if (k === 0) {
      const f0 = new T.Vector3(0, 0, 1)
        .addScaledVector(tan, -tan.z)
        .normalize();
      const u0 = new T.Vector3().crossVectors(f0, tan).normalize();
      armF.push(f0);
      armU.push(u0);
    } else {
      const f = armF[k - 1]
        .clone()
        .addScaledVector(tan, -armF[k - 1].dot(tan))
        .normalize();
      const u = new T.Vector3().crossVectors(f, tan).normalize();
      armF.push(f);
      armU.push(u);
    }
  }

  // Sleeve anatomical radius profile: [v, rUp, rFB] (generous wrist clearance so skin never clips cuff!)
  const sleeveEase = [1.1, 1.12, 1.17, 1.06, 1.12, 0.98][i] * cut.sleeve;
  const sleeveProfile = [
    [1.0, 0.046, 0.046], // v=0 (inside shoulder)
    [0.92, 0.057, 0.055], // v=0.08 (armhole seam — silky smooth into trapezius!)
    [0.84, 0.056, 0.055], // v=0.16 (deltoid cap)
    [0.7, 0.055, 0.055], // v=0.30 (bicep)
    [0.52, 0.051, 0.051], // v=0.48 (elbow)
    [0.32, 0.049, 0.048], // v=0.68 (forearm)
    [0.14, 0.045, 0.044], // v=0.86 (above cuff)
    [0.06, 0.044, 0.043], // v=0.94 (cuff start)
    [0.0, 0.043, 0.042], // v=1.00 (cuff outer edge — cleanly wraps wrist!)
  ];

  for (const s of [-1, 1]) {
    const side = s === 1 ? "Left" : "Right";

    function sleevePt(a, v, cuffTurn = 0) {
      const vf = clamp(v);
      const idxF = vf * armSamples;
      const k0 = min(armSamples - 1, Math.floor(idxF));
      const frac = idxF - k0;
      const center = armPts[k0].clone().lerp(armPts[k0 + 1], frac);
      const U = armU[k0]
        .clone()
        .lerp(armU[k0 + 1], frac)
        .normalize();
      const F = armF[k0]
        .clone()
        .lerp(armF[k0 + 1], frac)
        .normalize();
      const Tdir = armT[k0]
        .clone()
        .lerp(armT[k0 + 1], frac)
        .normalize();

      let [rU, rF] = at(sleeveProfile, 1 - vf);
      rU *= sleeveEase;
      rF *= sleeveEase;

      // Cuffs keep clear of the wrist on the slimmer builds.
      const wrist = 0.0435 * smooth((vf - 0.8) / 0.12);
      rU = max(rU, wrist);
      rF = max(rF, wrist);

      const elbowMask = bell((vf - 0.49) / 0.11);
      const innerElbow = max(0, cos(a));
      const fold =
        (0.0047 *
          sin(62 * vf + 2 * a + 0.8 * cos(a * 3)) *
          (0.35 + 0.65 * elbowMask) +
          0.0036 * sin(38 * vf) * elbowMask * innerElbow) *
        0.25 *
        smooth(vf / 0.15) *
        smooth((1 - vf) / 0.1);

      let extraR = 0;
      let colMul = 1 + weave(a, vf * 0.6, 0.022, 16, 50);
      if (i === 2) {
        const bph = (vf * 8.2) % 1;
        const bMask = smooth((vf - 0.06) / 0.05) * smooth((0.95 - vf) / 0.04);
        const pil = pow(max(0, sin(max(0, bph) * PI)), 0.55);
        const grv = bell(min(abs(bph), abs(1 - bph)) / 0.09);
        extraR += (0.0095 * pil - 0.002) * bMask;
        colMul *= 0.92 + 0.12 * pil - 0.24 * grv * bMask;
      }
      if (i === 1 || i === 4) {
        // Soft sleeve blousing above ribbed knit cuff (kept >= 0.041 radius so wrist skin never clips!)
        const blouse = 0.0045 * bell((vf - 0.87) / 0.055);
        const rib = smooth((vf - 0.91) / 0.018);
        extraR += blouse - 0.0028 * rib + 0.0009 * cos(36 * a) * rib;
        colMul *= 1 - (i === 4 ? 0.26 : 0.08) * rib + 0.06 * rib * cos(36 * a);
      } else if (i === 0) {
        const cuffBand = smooth((vf - 0.915) / 0.012);
        extraR += 0.0015 * cuffBand;
        colMul *= 1 - 0.06 * bell((vf - 0.915) / 0.008);
      } else if (i === 2) {
        const storm = smooth((vf - 0.935) / 0.015);
        extraR -= 0.0025 * storm;
        colMul *= 1 - 0.25 * storm;
      } else if (i === 3) {
        colMul *=
          0.96 + 0.09 * max(0, sin(a)) - 0.12 * bell((vf - 0.92) / 0.007);
      } else if (i === 5) {
        colMul *= 1 - 0.07 * bell((vf - 0.915) / 0.007);
      }
      colMul *=
        1 - 0.09 * elbowMask * innerElbow - 0.06 * bell((vf - 0.09) / 0.02);

      // Gentle upper deltoid taper so armscye flows smoothly into torso trapezius
      const upDir = sin(a);
      const topTaper =
        upDir > 0 ? 1 - 0.1 * upDir * smooth((0.36 - vf) / 0.3) : 1;
      const radU = max(
        0.022,
        (rU * topTaper + extraR + fold) * (1 - 0.16 * cuffTurn),
      );
      const radF = max(0.022, (rF + extraR + fold) * (1 - 0.16 * cuffTurn));

      const p = center
        .clone()
        .addScaledVector(U, sin(a) * radU)
        .addScaledVector(F, cos(a) * radF)
        .addScaledVector(Tdir, -0.013 * cuffTurn);

      // Smooth 3-bone shoulder skinning so upper deltoid drapes naturally when arm drops to Idle
      const crownLag = 0.065 * max(0, upDir) * smooth((0.3 - vf) / 0.16);
      const vEff = clamp(vf - crownLag);
      let b;
      if (vEff < 0.28) {
        const wSpine = (1 - smooth(vEff / 0.12)) * 0.44;
        const wArm = smooth((vEff - 0.05) / 0.21);
        const wSh = max(0, 1 - wSpine - wArm);
        b = normW({
          Spine2: wSpine,
          [side + "Shoulder"]: wSh,
          [side + "Arm"]: wArm,
        });
      } else if (vf < 0.78) {
        b = weight(side + "Arm", side + "ForeArm", smooth((vf - 0.38) / 0.22));
      } else {
        b = weight(
          side + "ForeArm",
          side + "Hand",
          smooth((vf - 0.88) / 0.12) * 0.42,
        );
      }
      return [s * p.x, p.y, p.z, b, shade(coat, cuffTurn > 0 ? 0.52 : colMul)];
    }

    swatch = "outer";
    grid(34, 72, 0xffffff, (a, v) => sleevePt(a, v, 0), s < 0, true, {
      part: "sleeve",
      dye: "outer",
      kind: wardrobe[i].outer[0],
      side: s,
      shape: i === 2 ? 0.8 : 1,
      W: 0.34,
      H: 0.66,
    });
    grid(34, 3, 0xffffff, (a, v) => sleevePt(a, 1 - 0.01 * v, v), s < 0, true);

    if (i === 0 || i === 3 || i === 5) {
      const btnVs = i === 5 ? [0.955, 0.925, 0.895] : [0.945];
      for (const bv of btnVs) {
        const bp = sleevePt(-0.6, bv, 0);
        ball(
          i === 3 ? 0xa6aab5 : i === 0 ? 0x4b3c30 : 0x26252d,
          [bp[0], bp[1], bp[2] - 0.003],
          [0.0055, 0.0055, 0.004],
          undefined,
          side + "ForeArm",
          10,
        );
      }
    }
    if (i === 4 && s === 1) {
      grid(
        10,
        12,
        shade(coat, 0.86),
        (a, v, u) => {
          const ang = mix(-0.48, 0.48, u);
          const sv = mix(0.22, 0.41, v);
          const p = sleevePt(ang, sv, 0);
          const edge = smooth(min(u, 1 - u, v, 1 - v) / 0.18);
          p[0] += 0.0045 * edge;
          p[1] += 0.002 * edge;
          return p;
        },
        false,
        false,
      );
    }

    // =========================================================================
    // 5. TAILORED TROUSER LEGS (SEAMLESS HIP BLEND + ANATOMICAL THIGH/KNEE/CALF)
    // =========================================================================
    // Fullness at the thigh, knee and hem relative to the leg underneath.
    const legCuts = [
      [1.0, 1.02, 0.98], // slim straight denim
      [1.04, 1.13, 1.12], // straight chinos
      [0.92, 1.2, 0.98], // shalwar
      [1.08, 1.24, 1.3], // loose washed jeans
      [1.06, 1.17, 1.12], // relaxed trousers
      [0.96, 0.98, 0.95], // slim jeans
    ];
    const legRows = [
      [0.905, 0.082, 0.004, 0.086, 0.101], // blends seamlessly inside pelvis hip!
      [0.82, 0.088, 0.002, 0.085, 0.099], // upper thigh
      [0.7, 0.095, 0.005, 0.078, 0.09], // mid thigh
      [0.58, 0.104, 0.012, 0.068, 0.078], // above knee
      [0.495, 0.109, 0.015, 0.064, 0.072], // knee
      [0.41, 0.111, 0.004, 0.064, 0.074], // upper calf
      [0.32, 0.114, -0.01, 0.064, 0.075], // calf fullness
      [0.19, 0.116, -0.016, 0.057, 0.064], // lower shin
      [0.125, 0.117, -0.014, 0.059, 0.065], // ankle fabric break over shoe
      [0.092, 0.117, -0.012, 0.057, 0.064], // trouser hem
      [0.076, 0.117, -0.013, 0.05, 0.056], // hem bottom edge
    ];

    function legPt(a, v, turnIn = 0) {
      const y = mix(0.905, 0.076, v);
      let [xc, zc, rx, rz] = at(legRows, y);
      const [thigh, knee, cuff] = legCuts[i];
      let k =
        y > 0.5
          ? mix(knee, thigh, smooth((y - 0.5) / 0.26))
          : mix(cuff, knee, smooth((y - 0.12) / 0.36));
      // The shalwar gathers into a narrow band at the ankle.
      if (i === 2) k += 0.2 * bell((y - 0.24) / 0.11);
      // Smooth top taper inside trouser pelvis so upper leg tube never pokes through seat or untucked shirt hem
      const topTuck = smooth((y - 0.78) / 0.11);
      k *= mix(1, 0.86, topTuck);

      const sa = sin(a),
        ca = cos(a);
      const kneeBack = bell((y - 0.495) / 0.07) * max(0, -ca);
      const ankleBreak = bell((y - 0.13) / 0.045) * (0.4 + 0.6 * max(0, ca));
      const fold =
        (0.003 * sin(64 * y + 3 * a) + 0.002 * cos(92 * y - 2 * a)) *
          0.2 *
          (0.38 +
            1.19 * kneeBack +
            1.41 * ankleBreak +
            0.54 * bell((y - 0.49) / 0.077)) +
        (i === 2 ? 0.0035 * sin(5 * a + 4 * y) * smooth((y - 0.14) / 0.3) : 0);

      let lx = xc + sa * (rx * k + fold) * (1 - 0.35 * turnIn);
      lx = max(0.004, lx);
      const lz = zc + ca * (rz * k + fold) * (1 - 0.35 * turnIn);
      const ly = y + 0.012 * turnIn;

      let b;
      if (y > 0.73) {
        b = weight("Hips", side + "UpLeg", smooth((0.92 - y) / 0.19));
      } else if (y > 0.24) {
        b = weight(side + "UpLeg", side + "Leg", smooth((0.58 - y) / 0.17));
      } else {
        b = weight(
          side + "Leg",
          side + "Foot",
          smooth((0.155 - y) / 0.1) * 0.38,
        );
      }

      let colF = 1 + weave(a, y, 0.022, 16, 48);
      if (i === 0 || i === 3 || i === 5) {
        const frontFade =
          max(0, ca) * bell((y - 0.56) / 0.22) * (i === 3 ? 0.14 : 0.09);
        colF *= 1 + frontFade;
      }
      if (i === 1 || i === 4) {
        colF *= 1 + 0.03 * bell(sa / 0.12) * max(0, ca);
      }
      const outerSeam = bell((sa - 1) / 0.06);
      colF *=
        1 - 0.1 * outerSeam - 0.1 * kneeBack - 0.12 * bell((y - 0.092) / 0.01);

      return [s * lx, ly, lz, b, shade(pants, turnIn > 0 ? 0.48 : colF)];
    }

    swatch = "pants";
    grid(38, 78, 0xffffff, (a, v) => legPt(a, v, 0), s < 0, true, {
      part: "leg",
      dye: "pants",
      kind: wardrobe[i].pants[0],
      side: s,
      shape: 1,
      W: 0.46,
      H: 0.83,
    });
    grid(34, 3, 0xffffff, (a, v) => legPt(a, 1, v), s > 0, true);

    // =========================================================================
    // 6. SCULPTED REALISTIC FOOTWEAR (CRISP LACES, EYESTAYS, MIDSOLE + TOE FLEX)
    // =========================================================================
    swatch = "shoe";
    const shoeCol = fit.shoe,
      soleCol = fit.sole;
    const isBootDerby = i === 0; // Saqlain: tan lace-up derbies/casual boots
    const isTrainer = i === 5; // Saqib: grey athletic trainers
    const isDressLoafer = i === 2; // Ali: sleek dark leather casual shoes
    const isSneaker = i === 1 || i === 3 || i === 4; // Khurram, Anas, Sami: low-top sneakers

    function footPt(x, y, z, col) {
      const wx = s * 0.117 + x * 0.98 + s * 0.195 * z;
      const wz = z * 0.98 - s * x * 0.195;
      const toeT = smooth((z - 0.088) / 0.072);
      const b =
        toeT > 0.005
          ? weight(side + "Foot", side + "ToeBase", toeT)
          : side + "Foot";
      return [wx, y, wz, b, col];
    }

    const soleH = isTrainer ? 0.032 : isBootDerby ? 0.028 : 0.025;
    const collarH = isBootDerby ? 0.128 : 0.11;
    const lastRows = [
      [collarH, 0.044, -0.056, 0.036],
      [0.094, 0.049, -0.068, 0.064],
      [0.07, 0.053, -0.076, 0.114],
      [0.049, 0.057, -0.081, 0.164],
      [soleH + 0.005, 0.06, -0.083, 0.188],
      [soleH, 0.061, -0.084, 0.191],
      [0.008, 0.062, -0.084, 0.192],
      [0.0, 0.057, -0.079, 0.184],
    ];

    function shoeCross(a, y, isSole = false) {
      const [hw, zB, zF] = at(lastRows, y);
      const sa = sin(a),
        ca = cos(a);
      const zMid = 0.5 * (zB + zF);
      const zRad = 0.5 * (zF - zB);
      let z = zMid + zRad * power(ca, 0.88);
      const tLen = clamp((z - zB) / max(0.01, zF - zB));
      const archPinch =
        1 - 0.12 * bell((tLen - 0.42) / 0.18) * (sa * s < 0 ? 1 : 0.35);
      const heelNarrow = mix(0.78, 1.0, smooth(tLen / 0.32));
      const toeTaper = mix(
        1.0,
        isDressLoafer ? 0.72 : 0.82,
        smooth((tLen - 0.72) / 0.28),
      );
      let yMod = y;
      if (!isSole && y > 0.075) {
        const sideDip =
          0.014 * smooth((y - 0.075) / 0.04) * abs(sa) * (1 - 0.4 * max(0, ca));
        yMod -= sideDip;
      }
      const toeSpring =
        isSole && y < 0.015 ? 0.005 * smooth((tLen - 0.78) / 0.22) : 0;
      const x =
        power(sa, 0.86) *
        hw *
        archPinch *
        heelNarrow *
        toeTaper *
        (isSole ? 1.035 : 1.0);
      return [x, yMod + toeSpring, z, tLen];
    }

    // Shoe upper shell with realistic panel overlays, eyestay quarters & collar contrast
    grid(
      40,
      20,
      0xffffff,
      (a, v) => {
        const y = mix(collarH, soleH, v);
        const [x, ym, z, tLen] = shoeCross(a, y, false);
        let col = linear(shoeCol);
        if (isTrainer) {
          // Saqib: multi-panel grey athletic trainers (suede toe cap, dark heel counter, light side accent!)
          if (tLen > 0.72 && y < 0.062) col = shade(shoeCol, 0.84);
          else if (tLen < 0.28 && y < 0.088) col = shade(shoeCol, 0.74);
          else if (
            tLen > 0.34 &&
            tLen < 0.68 &&
            abs(sin(a)) > 0.74 &&
            y > 0.042 &&
            y < 0.078
          )
            col = shade(shoeCol, 1.32);
          else if (tLen > 0.4 && tLen < 0.72 && cos(a) > 0.65)
            col = shade(shoeCol, 0.9);
        } else if (isBootDerby) {
          // Saqlain: warm tan leather derbies with burnished toe/heel & vamp seam contrast
          const burnish =
            1 -
            0.16 * smooth((tLen - 0.75) / 0.25) -
            0.1 * smooth((0.2 - tLen) / 0.2);
          const qSeam = bell((tLen - 0.48) / 0.03) * smooth((0.08 - y) / 0.03);
          col = shade(shoeCol, burnish * (1 - 0.12 * qSeam));
        } else if (isSneaker) {
          // Khurram, Anas, Sami: sleek sneaker upper with contrast heel tab & padded collar
          const collarPad = smooth((y - 0.086) / 0.02);
          const heelTab =
            bell((tLen - 0.08) / 0.08) *
            max(0, -cos(a)) *
            smooth((y - 0.055) / 0.02);
          col = shade(shoeCol, 1 - 0.1 * collarPad + 0.22 * heelTab);
        } else {
          col = shade(
            shoeCol,
            0.96 + 0.08 * max(0, cos(a)) * smooth((y - 0.04) / 0.04),
          );
        }
        col = shade(col, 1 - 0.2 * smooth((v - 0.88) / 0.12));
        return footPt(x, ym, z, col);
      },
      false,
      true,
    );

    swatch = "rubber";
    // Sculpted outsole + midsole + welt/foxing stripe + athletic heel wedge on trainers
    grid(
      40,
      10,
      0xffffff,
      (a, v) => {
        const y = mix(soleH + 0.002, 0.0, v);
        const [x, ym, z, tLen] = shoeCross(a, y, true);
        let col = linear(soleCol);
        if (v < 0.16) {
          col = isBootDerby ? linear(0x4a3526) : shade(soleCol, 0.76);
        } else if (v > 0.78) {
          col = isTrainer
            ? linear(0x282a32)
            : isBootDerby
              ? linear(0x3f2f23)
              : shade(soleCol, 0.82);
        }
        const heelBlock =
          (isBootDerby || isDressLoafer) &&
          tLen > 0.28 &&
          tLen < 0.48 &&
          v > 0.75
            ? 0.005
            : 0;
        return footPt(x, ym + heelBlock, z, col);
      },
      false,
      true,
    );

    // Close sole bottom cleanly
    grid(
      24,
      2,
      shade(soleCol, 0.55),
      (a, v) => {
        const [x, , z] = shoeCross(a, 0, true);
        return footPt(
          x * (1 - v),
          0.001,
          mix(z, 0.05, v),
          shade(soleCol, 0.55),
        );
      },
      false,
      true,
    );

    swatch = "shoe";
    // Raised sculpted tongue, eyestay strips, and CLEARLY VISIBLE crisscrossed flat laces!
    if (!isDressLoafer && i !== 3) {
      // Exact instep ridge height along center of upper vamp so tongue & laces sit cleanly ON TOP!
      const vampY = (z) => {
        const t = clamp((z - 0.04) / 0.1);
        return mix(0.102, 0.056, pow(t, 0.92));
      };
      const tongueCol = shade(shoeCol, isTrainer ? 0.86 : 0.9);
      grid(
        10,
        10,
        tongueCol,
        (a, v, u) => {
          const lx = (2 * u - 1) * 0.024;
          const z = mix(0.038, 0.122, v);
          const y = vampY(z) + 0.004 + 0.005 * sin(u * PI);
          return footPt(lx, y, z, shade(tongueCol, 0.9 + 0.12 * sin(u * PI)));
        },
        false,
        false,
      );
      // Raised eyestay strips flanking the laces + clean crisscrossed laces resting visibly over tongue
      const laceCol =
        i === 0
          ? 0x4b3525
          : i === 1
            ? 0xe0d8c8
            : i === 5
              ? 0xd6d9e0
              : i === 3
                ? 0x46464f
                : 0x35353d;
      for (const es of [-1, 1]) {
        const eyestayPts = Array.from({ length: 10 }, (_, k) => {
          const z = mix(0.044, 0.12, k / 9);
          return footPt(es * 0.027, vampY(z) + 0.002, z, shoeCol).slice(0, 3);
        });
        sweep(shade(shoeCol, 1.12), eyestayPts, 0.0045, side + "Foot", 12, 6);
      }
      for (let k = 0; k < 4; k++) {
        const z0 = 0.048 + 0.0175 * k;
        const z1 = z0 + 0.016;
        const y0 = vampY(z0) + 0.0055;
        const y1 = vampY(z1) + 0.0055;
        const wL = 0.025 + 0.0012 * k;
        for (const d of [-1, 1]) {
          const pts = [
            [-d * wL, y0 - 0.002, z0],
            [0, 0.5 * (y0 + y1) + 0.0045, 0.5 * (z0 + z1)],
            [d * wL, y1 - 0.002, z1],
          ].map((p) => footPt(p[0], p[1], p[2], laceCol).slice(0, 3));
          sweep(laceCol, pts, 0.0027, side + "Foot", 10, 6);
        }
      }
    } else if (isDressLoafer) {
      swatch = "metal";
      // The metal bit across the vamp.
      for (const z of [0.079, 0.089])
        sweep(
          0xb9b2a0,
          [-0.021, -0.012, 0, 0.012, 0.021].map((x) =>
            footPt(
              x,
              0.0815 - 11 * x * x - 0.35 * (z - 0.079),
              z,
              soleCol,
            ).slice(0, 3),
          ),
          0.0019,
          side + "Foot",
          10,
          6,
        );
      swatch = "shoe";
      // Ali: sleek stitched moc-toe apron curve on dark leather casual shoes
      const apronPts = Array.from({ length: 17 }, (_, k) => {
        const t = (k / 16 - 0.5) * PI;
        return footPt(
          0.036 * sin(t),
          0.068 - 0.014 * cos(t),
          0.082 + 0.068 * cos(t),
          shade(shoeCol, 0.7),
        ).slice(0, 3);
      });
      sweep(shade(shoeCol, 0.65), apronPts, 0.0022, side + "Foot", 20, 6);
    }
  }

  // =========================================================================
  // 7. CONTINUOUS TROUSER PELVIS / WAISTBAND / BELT / BACK POCKETS / CROTCH
  // =========================================================================
  {
    swatch = "pants";
    const pelvRows = [
      [1.032, 0.159, 0.109, 0.098, 0.015], // waistband top
      [0.985, 0.163, 0.111, 0.102, 0.013], // upper hip
      [0.915, 0.165, 0.109, 0.104, 0.008], // hip / seat (tucked cleanly inside untucked shirts!)
      [0.855, 0.16, 0.1, 0.099, 0.004], // lower pelvis smoothly tucking into thighs
      [0.795, 0.143, 0.086, 0.088, 0.002], // crotch saddle base
    ];
    grid(
      48,
      20,
      0xffffff,
      (a, v) => {
        const y =
          mix(1.032, 0.795, v) +
          0.024 * smooth((v - 0.68) / 0.32) * abs(sin(a));
        const [hw, dF, dB, zc] = at(pelvRows, y);
        const sa = sin(a),
          ca = cos(a);
        const glute =
          max(0, -ca) *
          bell((y - 0.895) / 0.06) *
          0.005 *
          bell((abs(sa) - 0.5) / 0.35);
        const saddlePinch = smooth((0.84 - y) / 0.045) * (1 - abs(sa));
        const x = power(sa, 0.92) * hw * wScale;
        const d =
          (ca >= 0 ? dF : dB + glute) * dScale * (1 - 0.48 * saddlePinch);
        const z = zc + power(ca, 0.92) * d;

        let b = { Hips: 1 };
        if (y < 0.895) {
          const legT =
            smooth((0.895 - y) / 0.11) * smooth((abs(x) - 0.015) / 0.09) * 0.58;
          if (legT > 0.005)
            b = weight("Hips", (x >= 0 ? "Left" : "Right") + "UpLeg", legT);
        } else if (y > 0.98) {
          b = weight("Hips", "Spine", smooth((y - 0.98) / 0.06) * 0.35);
        }

        let col = shade(pants, 0.98 + weave(a, y, 0.02, 18, 50));
        // Dark leather belt & subtle metal buckle at waistband (except Ali's shalwar)
        if (i !== 2 && y > 0.996 && y < 1.028) {
          col =
            ca > 0.97 && abs(sa) < 0.14
              ? linear(0x8c8a92)
              : linear(i === 1 ? 0x4c3728 : 0x222026);
        } else if (
          i !== 2 &&
          ca > 0.9 &&
          abs(sa) < 0.06 &&
          y < 0.99 &&
          y > 0.84
        ) {
          col = shade(pants, 0.84);
        } else if (
          i !== 2 &&
          ca < -0.55 &&
          abs(sa) > 0.18 &&
          abs(sa) < 0.62 &&
          y > 0.86 &&
          y < 0.95
        ) {
          // Subtle tailored back pocket outline on jeans & chinos (like Rocketbox Arjun!)
          const topWelt = bell((y - 0.945) / 0.006);
          const sideEdge =
            bell((abs(sa) - 0.19) / 0.025) + bell((abs(sa) - 0.6) / 0.025);
          col = shade(pants, 0.97 - 0.12 * topWelt - 0.05 * min(1, sideEdge));
        }
        return [x, y, z, b, col];
      },
      false,
      true,
    );
    grid(
      14,
      10,
      shade(pants, 0.72),
      (a, v, u) => {
        const x = mix(-0.072, 0.072, u);
        const z = mix(-0.057, 0.059, v);
        const arch = 0.018 * (1 - (2 * u - 1) ** 2) * (1 - (2 * v - 1) ** 2);
        const y = 0.807 + arch;
        const b =
          abs(x) < 0.015
            ? "Hips"
            : weight(
                "Hips",
                (x > 0 ? "Left" : "Right") + "UpLeg",
                smooth((abs(x) - 0.015) / 0.06) * 0.45,
              );
        return [x, y, z, b];
      },
      true,
      false,
    );
  }
  await save(node("Outfit_original"), mat, true);
  // Slim the hidden end of each wrist so it never shows through the cuff.
  {
    const p = node("Skin_original").getMesh().listPrimitives()[0],
      pos = p.getAttribute("POSITION");
    const from = new T.Vector3(0.562, 1.072, 0.068),
      axis = new T.Vector3(0.041, -0.044, 0.0252).normalize();
    for (let k = 0; k < pos.getCount(); k++) {
      const v = new T.Vector3(...pos.getElement(k, [])),
        side = Math.sign(v.x);
      v.x *= side;
      const t = v.clone().sub(from).dot(axis);
      const centre = from.clone().addScaledVector(axis, t);
      v.lerp(centre, 0.3 * (1 - smooth((t - 0.058) / 0.022)));
      v.x *= side;
      pos.setElement(k, v.toArray());
    }
  }
  refitBindPose(node, cut);
  if (!process.env.QUICK)
    occlusion(
      ["Body", "Outfit_original"].map(
        (n) => node(n).getMesh().listPrimitives()[0],
      ),
    );
  const hand = node("Skin_original").getMesh().listPrimitives()[0];
  const handColor = new T.Color(Skin);
  // Subtle wrist-cuff ambient shading & sculpted dorsal/palm depth on hands.
  const handPos = hand.getAttribute("POSITION")?.getArray();
  const handNorm = hand.getAttribute("NORMAL")?.getArray();
  const handColAttr = hand.getAttribute("COLOR_0");
  if (handPos && handNorm && handColAttr) {
    const arr = handColAttr.getArray();
    const isByte = arr instanceof Uint8Array;
    const stride = handColAttr.getElementSize();
    const scale = isByte ? 255 : 1;
    for (let k = 0; k < handPos.length / 3; k++) {
      const ax = abs(handPos[3 * k]);
      const ny = handNorm[3 * k + 1];
      const wristShadow = 0.72 + 0.28 * smooth((ax - 0.58) / 0.036);
      const palmSoft = 0.93 + 0.07 * clamp(0.5 + 0.5 * ny);
      const f = clamp(wristShadow * palmSoft, 0.65, 1.0);
      arr[stride * k] = isByte ? Math.round(f * scale) : f;
      arr[stride * k + 1] = isByte ? Math.round(f * 0.985 * scale) : f * 0.985;
      arr[stride * k + 2] = isByte ? Math.round(f * 0.97 * scale) : f * 0.97;
      if (stride === 4) arr[stride * k + 3] = scale;
    }
  }
  hand.setMaterial(
    doc
      .createMaterial("Hands")
      .setMetallicFactor(0)
      .setRoughnessFactor(0.74)
      .setBaseColorFactor([...handColor, 1]),
  );
  await doc.transform(prune({ keepLeaves: true }));

  for (const m of root.listMeshes())
    for (const p of m.listPrimitives()) pack(p);
  await io.write(outputDir + "/" + name + ".glb", doc);
  console.log(name, "ready");
}
const outputDir = process.env.STAGE_FRIENDS
  ? "test-results/candidates"
  : "public/friends";
fs.mkdirSync(outputDir, { recursive: true });
for (let i = 0; i < names.length; i++)
  if (!process.argv[2] || process.argv.includes(names[i])) await build(i);
