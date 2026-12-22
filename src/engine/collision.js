// Feet are in world metres. A jump still overlaps a standing torso.
const gap = 0.64,
  height = 1.55;
export function overlaps(x, y, z, other) {
  return (
    Math.abs(y - other.y) < height &&
    (x - other.x) ** 2 + (z - other.z) ** 2 < gap * gap - 1e-9
  );
}

// Project the attempted step onto the edge of a body. Keep the sideways
// component so the player can brush past someone without sticking to them.
export function slidePastPeople(pos, oldX, oldZ, people, clear) {
  for (const { root } of people) {
    const p = root.position;
    if (!root.visible || !overlaps(pos.x, pos.y, pos.z, p)) continue;
    const dx = pos.x - p.x,
      dz = pos.z - p.z;
    const distance = Math.hypot(dx, dz);
    const x = p.x + (distance ? dx / distance : 1) * gap;
    const z = p.z + (distance ? dz / distance : 0) * gap;
    // Don't get squeezed through a wall or back into an adjacent body.
    if (
      !clear(x, z, 0.32) ||
      people.some(
        ({ root: other }) =>
          other !== root &&
          other.visible &&
          overlaps(x, pos.y, z, other.position),
      )
    ) {
      pos.x = oldX;
      pos.z = oldZ;
      return;
    }
    pos.x = x;
    pos.z = z;
    return;
  }
}

// Follow a straight route in both directions. If there is space, ease
// sideways and rejoin the path after passing. Otherwise pause this walker's
// clock so it resumes from the same spot when the player moves away.
export function walkingRoute(x, z, endX, endZ, speed, floor, clear) {
  const length = Math.hypot(endX - x, endZ - z);
  const ux = length ? (endX - x) / length : 0;
  const uz = length ? (endZ - z) / length : 0;
  let delay = 0,
    offset = 0;
  return (time, dt, pos, root, waiting = false) => {
    if (waiting) {
      delay += dt;
      return 0;
    }
    const p = root.position;
    const t = length ? (((time - delay) * speed) / length) % 2 : 0;
    const along = length * (1 - Math.abs(1 - t));
    const cx = x + ux * along,
      cz = z + uz * along;
    const y = floor(cx, cz);
    if (!length) {
      p.set(x, y, z);
      return 0;
    }
    const dx = pos.x - cx,
      dz = pos.z - cz;
    const ahead = Math.abs(dx * ux + dz * uz);
    const side = dz * ux - dx * uz;
    let target = 0;
    // World clearance is evaluated on the player's floor. A route on a
    // different storey needs no detour after fast travel.
    if (Math.abs(pos.y - y) > 3) offset = 0;
    if (Math.abs(pos.y - y) < height && ahead < 2 && Math.abs(side) < 0.83) {
      const sign = Math.sign(offset) || (side > 0 ? -1 : 1);
      target =
        sign *
        Math.min(0.83, 0.83 + sign * side) *
        Math.min(1, (2 - ahead) / 1.45);
    }
    let next = offset + Math.max(-dt, Math.min(dt, target - offset));
    if (next && !clear(cx - uz * next, cz + ux * next, 0.24)) {
      // At a corner, return to the centre line before advancing.
      const step = Math.sign(offset) * Math.min(dt, Math.abs(offset));
      if (step) {
        delay += dt;
        const rx = p.x + uz * step,
          rz = p.z - ux * step;
        if (!clear(rx, rz, 0.24) || overlaps(rx, p.y, rz, pos)) return 0;
        offset -= step;
        p.set(rx, floor(rx, rz), rz);
        return Math.abs(step) / dt;
      }
      next = 0;
    }
    const nx = cx - uz * next,
      nz = cz + ux * next;
    if (overlaps(nx, y, nz, pos)) {
      delay += dt;
      return 0;
    }
    const drift = dt ? (next - offset) / dt : 0;
    offset = next;
    p.set(nx, floor(nx, nz), nz);
    const forward = t > 1 ? -speed : speed;
    const heading = Math.atan2(
      uz * drift - ux * forward,
      -ux * drift - uz * forward,
    );
    const turn = heading - root.rotation.y;
    root.rotation.y +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
    return Math.hypot(speed, drift);
  };
}
