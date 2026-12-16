// Approximate diffuse sky visibility on the rest mesh using orthographic
// depth buffers from evenly spaced directions. Bake it into vertex colors.
export function occlusion(primitives) {
  const size = 896;
  const depth = new Float32Array(size ** 2);
  const all = primitives.map((p) => {
    const attr = (key) => p.getAttribute(key).getArray();
    const pos = attr("POSITION"),
      n = pos.length / 3;
    return {
      pos,
      n,
      norm: attr("NORMAL"),
      color: attr("COLOR_0"),
      indices: p.getIndices().getArray(),
      X: new Float32Array(n),
      Y: new Float32Array(n),
      Z: new Float32Array(n),
      total: new Float32Array(n),
      occ: new Float32Array(n),
    };
  });
  for (let j = 0; j < 72; j++) {
    const y = (j + 0.5) / 36 - 1,
      r = Math.sqrt(1 - y * y);
    const a = j * 2.3999632,
      c = Math.cos(a),
      s = Math.sin(a);
    for (const { X, Y, Z, n, pos } of all)
      for (let i = 0; i < n; i++) {
        const u = pos[3 * i],
          v = pos[3 * i + 1] - 1,
          w = pos[3 * i + 2];
        X[i] = size * (0.5 + 0.45 * (u * c - w * s));
        Y[i] = size * (0.5 + 0.45 * (v * r - y * (u * s + w * c)));
        Z[i] = r * (u * s + w * c) + v * y;
      }
    depth.fill(-10);
    for (const { X, Y, Z, indices } of all) {
      for (let p = 0; p < indices.length; p += 3) {
        const A = indices[p],
          B = indices[p + 1],
          C = indices[p + 2];
        const x = X[A],
          y = Y[A],
          z = Z[A],
          dx = X[B] - x,
          dy = Y[B] - y,
          dz = Z[B] - z,
          ex = X[C] - x,
          ey = Y[C] - y,
          ez = Z[C] - z;
        const det = dx * ey - dy * ex;
        if (Math.abs(det) < 0.001) continue;
        const x0 = Math.ceil(Math.min(x, X[B], X[C])),
          x1 = Math.floor(Math.max(x, X[B], X[C]));
        const y0 = Math.ceil(Math.min(y, Y[B], Y[C])),
          y1 = Math.floor(Math.max(y, Y[B], Y[C]));
        for (let h = y0; h <= y1; h++)
          for (let k = x0; k <= x1; k++) {
            const u = ((k - x) * ey - (h - y) * ex) / det,
              v = ((h - y) * dx - (k - x) * dy) / det;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const idx = h * size + k;
            depth[idx] = Math.max(depth[idx], z + u * dz + v * ez);
          }
      }
    }
    for (const { X, Y, Z, n, norm, total, occ } of all)
      for (let k = 0; k < n; k++) {
        const weight =
          (norm[k * 3] * s + norm[k * 3 + 2] * c) * r + norm[k * 3 + 1] * y;
        if (weight <= 0) continue;
        const delta = depth[Math.round(Y[k]) * size + Math.round(X[k])] - Z[k];
        total[k] += weight;
        if (delta > 0.0024 / weight) occ[k] += weight / (1 + delta * delta * 8);
      }
  }
  for (const { n, color, total, occ } of all)
    for (let i = 0; i < n; i++) {
      const ao = 1 - 0.74 * Math.min(1, occ[i] / Math.max(0.1, total[i]));
      for (let k = 0; k < 3; k++) color[3 * i + k] *= ao;
    }
}
