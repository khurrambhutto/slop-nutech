import sharp from "sharp";
// A repeating twill with a coarser mottled dye layer. Bind-space coordinates
// keep the fibres attached when the elbows, knees and lapels move.
export async function fabric(doc, buffer, p, i) {
  const pos = p.getAttribute("POSITION").getArray(),
    uv = [];
  const pitch = [0.31, 0.32, 0.36, 0.33, 0.36, 0.28][i];
  for (let j = 0; j < pos.length; j += 3) {
    const x = pos[j],
      y = pos[j + 1],
      z = pos[j + 2];
    uv.push((x + 0.61 * z) / pitch, (y + 0.24 * z - 0.19 * x) / pitch);
  }

  // Shade compressed fabric and fold ridges in bind space. The pleats follow
  // the bent knee and ankle, and stop before the shoes and long coat hems.
  const rgb = p.getAttribute("COLOR_0").getArray();
  const bell = (x) => Math.exp(-x * x);
  const fold = (d, width) =>
    0.075 * bell((d - width) / width) - 0.138 * bell(d / width);
  for (let j = 0; j < pos.length; j += 3) {
    const x = pos[j],
      y = pos[j + 1],
      z = pos[j + 2],
      a = Math.abs(x),
      side = Math.sign(x);
    let value = 1;
    if (y > 0.113 && y < 0.815 && a < 0.205 && z < 0.118) {
      const lateral = a - 0.11;
      const knee = bell((y - 0.492) / 0.105),
        shin = bell((y - 0.158) / 0.065);
      const rear = z < 0 ? 1 : 0.64;
      const k = 0.48 + 0.012 * side + 0.48 * lateral;
      const hem = 0.156 + 0.015 * side - 0.36 * lateral;
      value +=
        rear *
          knee *
          (fold(y - k, 0.014) + fold(y - k + 0.043 + 0.6 * lateral, 0.011)) +
        shin *
          (fold(y - hem, 0.012) +
            fold(y - hem - 0.038 - 0.73 * lateral, 0.012));
      value -= 0.056 * bell((a - 0.179) / 0.007);
    } else if (y > 0.94 && y < 1.4 && a < 0.19) {
      const outer = bell((a - 0.138) / 0.065);
      const slant = 0.94 + 0.47 * a + 0.018 * side;
      value +=
        outer *
        (i === 2 ? 0.25 : 1) *
        (fold(y - slant, 0.016) +
          fold(y - slant - 0.077 + 0.26 * a, 0.014) +
          fold(y - 1.38 + 0.72 * a, 0.021));
    }
    for (let c = 0; c < 3; c++) rgb[j + c] *= value;
  }
  const n = 256,
    buf = Buffer.alloc(n * n * 3);
  let seed = 5933434;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const a = (2 * Math.PI * x) / n,
        b = (2 * Math.PI * y) / n;
      const weave =
        Math.sin((x + y) * Math.PI * 0.5) * Math.cos(y * Math.PI) +
        0.4 * Math.sin(x * Math.PI * 0.5);
      const dye =
        Math.sin(a * 4 + 2 * Math.sin(3 * b)) * Math.sin(b * 2) +
        0.63 * Math.cos(b * 19 + 2 * Math.cos(a * 7));
      const noise =
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296 -
        0.5;
      const v = Math.min(
        255,
        Math.floor(243 + weave * 5.7 + dye * 4.4 + noise * 29),
      );
      buf.fill(v, (y * n + x) * 3, (y * n + x + 1) * 3);
    }
  const tex = doc
    .createTexture("Fabric twill")
    .setMimeType("image/png")
    .setImage(
      await sharp(buf, { raw: { width: n, height: n, channels: 3 } })
        .greyscale()
        .png()
        .toBuffer(),
    );
  p.setAttribute(
    "TEXCOORD_0",
    doc
      .createAccessor()
      .setType("VEC2")
      .setArray(new Float32Array(uv))
      .setBuffer(buffer),
  );
  p.getMaterial()
    .setBaseColorTexture(tex)
    .setRoughnessFactor([0.83, 0.97, 0.65, 0.57, 0.72, 0.96][i]);
}
// Compact the dense strand and cloth attributes with normalized 16-bit
// values. A residual on the largest joint preserves exact unit sums.
export function pack(p) {
  for (const attr of ["COLOR_0", "WEIGHTS_0"]) {
    const a = p.getAttribute(attr);
    if (!(a?.getArray() instanceof Float32Array)) continue;
    const array = Uint16Array.from(a.getArray(), (x) =>
      Math.max(0, Math.min(65535, Math.round(x * 65535))),
    );
    if (attr === "WEIGHTS_0")
      for (let k = 0; k < array.length; k += 4) {
        let m = k,
          remain = 65535;
        for (let j = k; j < k + 4; j++) {
          if (array[j] > array[m]) m = j;
          remain -= array[j];
        }
        array[m] += remain;
      }
    a.setArray(array).setNormalized(true);
  }
}
