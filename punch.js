const strikes = [
  { kind: "jab", side: -1, hit: 0.165, duration: 0.41, reach: 1.11 },
  { kind: "cross", side: 1, hit: 0.205, duration: 0.49, reach: 1.13 },
  { kind: "hook", side: -1, hit: 0.218, duration: 0.53, reach: 0.97 },
  { kind: "uppercut", side: 1, hit: 0.23, duration: 0.54, reach: 0.94 },
];
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

function elevation(person, position, distance) {
  const seated = person.role === "seated" || person.role === "audience";
  const dy = person.root.position.y - position.y - (seated ? 0.34 : 0);
  return Math.atan2(dy, Math.max(0.65, distance));
}

// A wide search can guide a pivot, but the actual impact must line up
// with the player's body and be in reach on the contact frame.
export function contact(
  people,
  position,
  yaw,
  clear,
  { arc = 0.45, reach = 1.2, pitch = 0, accept } = {},
) {
  let candidate = null,
    best = Infinity;
  for (const person of people) {
    const { root } = person;
    if (!root.visible || (accept && !accept(person))) continue;
    const dx = root.position.x - position.x,
      dz = root.position.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.04 || distance > reach) continue;
    const diff = Math.abs(angle(Math.atan2(-dx, -dz) - yaw));
    if (diff > arc || Math.abs(root.position.y - position.y) > 0.73) continue;
    const vertical = Math.abs(elevation(person, position, distance) - pitch);
    if (vertical > 0.58) continue;
    const score = distance + 0.48 * diff + 0.24 * vertical;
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

export function isStudent(person) {
  return person.role === "friend" || person.role === "walker";
}

// Alternate light jabs in place. Another hit must not restart the wind-up.
// Leaving reach at any point ends the exchange, even if the player comes back.
export function friendlySpar(clear, sound, onTag) {
  const jab = { kind: "jab", hit: 0.22, duration: 0.51, pitch: -0.21 };
  let partner, time, tagged, side;
  function cancel() {
    if (partner) partner.countering = false;
    partner = null;
  }
  function answer(person) {
    if (!isStudent(person) || person === partner) return;
    cancel();
    partner = person;
    partner.countering = true;
    side = -1;
    time = -0.74;
    tagged = false;
  }
  function update(dt, player) {
    if (!partner) return;
    const { position, rotation } = partner.root;
    const pos = player.root.position;
    const facing = Math.atan2(position.x - pos.x, position.z - pos.z);
    if (!contact([partner], pos, facing + Math.PI, clear, { reach: 1.16 }))
      return cancel();
    const turn = angle(facing - rotation.y);
    rotation.y += clamp(turn, -dt * 7, dt * 7);
    time += dt;
    if (time <= 0) return;
    if (time >= jab.duration) {
      time -= jab.duration + 0.85;
      tagged = false;
      side = -side;
      return;
    }
    partner.strike(time, side, false, jab);
    if (!tagged && time >= jab.hit) {
      tagged = true;
      if (Math.abs(turn) < 0.5) {
        player.react(rotation.y, side, "jab");
        sound.thump("jab", side);
        onTag(partner);
      }
    }
  }
  return { answer, update, cancel };
}

export function makePunch(player, people, sound, clear, direction, onHit) {
  let swing = null,
    next = 0,
    idle = 0;
  const { position, rotation } = player.root;

  function begin(chained) {
    const { yaw, pitch, first, directed } = direction();
    const spec = strikes[next];
    next = (next + 1) % strikes.length;
    const target = contact(people, position, yaw, clear, {
      arc: first ? 0.46 : directed ? 0.85 : Math.PI,
      reach: spec.reach,
      pitch: first ? pitch : 0,
    });
    swing = {
      ...spec,
      target,
      yaw,
      pitch,
      chained,
      elapsed: 0,
      queued: false,
      sounded: false,
      contact: false,
    };
    if (target) aim(target);
  }

  function aim(person) {
    const { x, z } = person.root.position;
    const dx = x - position.x,
      dz = z - position.z;
    swing.yaw = Math.atan2(-dx, -dz);
    swing.pitch = clamp(
      elevation(person, position, Math.hypot(dx, dz)),
      -0.55,
      0.5,
    );
  }

  function start() {
    if (swing) {
      // Accept one follow-up during recovery. Ignore key bounce in the wind-up.
      if (!swing.contact || swing.queued) return false;
      swing.queued = true;
    } else begin(false);
    return true;
  }

  function update(dt, first) {
    if (!swing) {
      idle += dt;
      if (idle > 0.9) next = 0;
      return;
    }
    // Track a walking target only during preparation, then commit to the arc.
    if (!swing.sounded && swing.target?.root.visible) aim(swing.target);
    const gap = angle(swing.yaw - rotation.y);
    rotation.y += clamp(gap * (1 - Math.exp(-dt * 32)), -dt * 15, dt * 15);
    if (Math.abs(gap) > 1 && swing.elapsed === 0) return;
    swing.elapsed += dt;
    const { elapsed, side, hit, kind, duration } = swing;
    if (!swing.sounded && elapsed >= hit - 0.09) {
      swing.sounded = true;
      sound.swing(kind, side);
    }
    player.strike(elapsed, side, first, swing);
    if (!swing.contact && elapsed >= hit) {
      swing.contact = true;
      const person = contact(people, position, rotation.y, clear, {
        reach: swing.reach,
        arc: kind === "hook" ? 0.62 : 0.39,
        pitch: swing.pitch,
      });
      if (person) {
        person.react(rotation.y, side, kind);
        sound.thump(kind, side);
        onHit?.(person, rotation.y, kind);
      }
    }
    if (elapsed >= duration) {
      if (swing.queued) begin(true);
      else {
        idle = 0;
        swing = null;
        player.armView(false);
        if (first) player.root.visible = false;
      }
    }
  }
  function cancel() {
    swing = null;
    next = 0;
    player.armView(false);
  }
  return {
    start,
    update,
    cancel,
    get active() {
      return Boolean(swing);
    },
  };
}
