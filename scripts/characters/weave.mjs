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
