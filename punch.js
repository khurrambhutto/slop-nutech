// Each swing samples the scene at contact and affects at most one nearby actor.
// Height and occlusion are tested before the nearest candidate is chosen.
export function contact(people, position, yaw, clear) {
  const fx = -Math.sin(yaw),
    fz = -Math.cos(yaw);
  let candidate = null,
    best = Infinity;
  for (const person of people) {
    const { root } = person;
    if (!root.visible) continue;
    const dx = root.position.x - position.x,
      dz = root.position.z - position.z;
    const h = root.position.y - position.y;
    if (Math.abs(h) > 0.73) continue;
    const forward = fx * dx + fz * dz;
    const lateral = Math.abs(dx * fz - dz * fx);
    const distance = Math.hypot(dx, dz);
    if (distance > 1.35 || forward < 0.04 || lateral > 0.29 + forward * 0.37)
      continue;
    const score = distance + 0.5 * lateral;
    if (score >= best) continue;
    let open = true;
    const probes = Math.ceil(distance / 0.069);
    for (let i = 1; i < probes; i++) {
      if (
        !clear(
          position.x + (dx * i) / probes,
          position.z + (dz * i) / probes,
          0.038,
          true,
        )
      ) {
        open = false;
        break;
      }
    }
    if (open) {
      best = score;
      candidate = person;
    }
  }
  return candidate;
}

export function makePunch(player, people, sound, clear) {
  let swing = null,
    side = 1;
  function start(yaw) {
    if (swing) return false;
    side = -side;
    swing = { elapsed: 0, side, yaw, contact: false };
    sound.swing();
    return true;
  }
  function update(dt, first) {
    if (!swing) return;
    swing.elapsed += dt;
    const { elapsed, side, yaw } = swing;
    player.strike(elapsed, side, first);
    if (!swing.contact && elapsed >= 0.198) {
      swing.contact = true;
      const person = contact(people, player.root.position, yaw, clear);
      if (person) {
        person.react(yaw, side);
        sound.thump();
      }
    }
    if (elapsed >= 0.56) cancel();
  }
  function cancel() {
    swing = null;
    player.armView(false);
  }
  return {
    start,
    update,
    cancel,
    get active() {
      return Boolean(swing);
    },
    get yaw() {
      return swing?.yaw;
    },
  };
}
