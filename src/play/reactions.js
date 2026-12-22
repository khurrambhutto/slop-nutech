import { Vector3, MathUtils } from "three";
import { overlaps } from "../engine/collision.js";

// What people say and do when someone lands a hit, and small greetings as the
// player walks past. Movement stays on clear ground and always ends where the
// person started, so their usual route carries on without a jump.
const lines = {
  first: ["Oye! What was that for?", "Ouch! Watch it, yaar!", "Arey! Easy!", "Hey, my glasses!"],
  again: ["Bas karo, yaar!", "Okay, that one hurt.", "I’m telling the HOD!", "You want to go? Let’s go!"],
  flee: ["Bachao! Somebody!", "I’m out of here!", "Guard! Guard sahab!", "Not worth it, bhai!"],
  back: ["Are you done?", "I’m only here for my bag.", "Let’s pretend that never happened."],
  friend: ["Really? After all that chai?", "I’m keeping score, you know.", "My turn!", "Bro, warm up first!"],
  truce: ["Truce! Samosas are on you.", "Bas, bas! You win this one."],
  seated: ["Shh! I’m trying to work!", "Do you mind?", "Careful, my notes!", "I just sat down!"],
  exam: ["Ma’am! Did you see that?", "I lost my place!", "Not during the exam!"],
  teacher: ["Ten marks deducted!", "Your ID card. Now.", "One more and it’s the discipline committee."],
  speaker: ["Security to the stage, please."],
  crowd: ["Uff! Did you see that?", "Fight! Fight!", "Someone film this!", "Chill, guys.", "Bas karo, let it go!"],
  passing: ["Salam!", "All good?", "Late for class!", "See you at the café.", "Is the lift working today?", "Chai later?"],
};
const memory = 45;

export function makeReactions({ people, clear, terrain, bubbles }) {
  const states = new WeakMap();
  let clock = 0,
    nextGreeting = 4;
  const picks = {};
  function pick(kind) {
    const list = lines[kind];
    picks[kind] = ((picks[kind] ?? Math.floor(Math.random() * list.length)) + 1) % list.length;
    return list[picks[kind]];
  }
  function state(person) {
    if (!states.has(person)) states.set(person, { hits: 0, last: -Infinity, spoke: -Infinity });
    return states.get(person);
  }
  function hit(person, yaw, kind) {
    const s = state(person);
    if (clock - s.last > memory) s.hits = 0;
    s.hits++;
    s.last = s.spoke = clock;
    person.grudge = s.hits;
    bubbles.burst(person, kind);
    const { role } = person;
    const floor = person.root.position.y;
    if (role === "walker") {
      if (person.fleeing) bubbles.say(person, pick("flee"), "angry");
      else if (s.hits >= 3) flee(person, yaw);
      else bubbles.say(person, pick(s.hits > 1 ? "again" : "first"), "angry");
    } else if (role === "friend")
      bubbles.say(person, pick(s.hits > 3 ? "truce" : s.hits > 1 ? "again" : "friend"), "angry");
    else if (role === "teacher") bubbles.say(person, pick("teacher"), "angry");
    else if (role === "speaker") bubbles.say(person, pick("speaker"), "angry");
    else bubbles.say(person, pick(Math.abs(floor - 19.5) < 1 ? "exam" : "seated"), "angry");
    if (s.hits > 1 || role === "teacher") witness(person);
  }
  // One or two people nearby stop, turn and comment.
  function witness(victim) {
    const p = victim.root.position;
    const near = people
      .filter(
        (o) =>
          o !== victim &&
          o.root.visible &&
          !o.trail &&
          Math.abs(o.root.position.y - p.y) < 1 &&
          o.root.position.distanceToSquared(p) < 8.5 ** 2 &&
          clock - state(o).spoke > 7,
      )
      .slice(0, 2);
    for (const [i, person] of near.entries()) {
      state(person).spoke = clock;
      bubbles.say(person, pick("crowd"), "", 0.35 + i * 0.7);
      if (person.role === "walker" && !person.act) {
        let time = 0;
        person.act = (dt) => {
          time += dt;
          face(person.root, p, dt);
          if (time > 3.4) person.act = null;
          return 0;
        };
      }
    }
  }
  function face(root, at, dt) {
    turn(root, Math.atan2(root.position.x - at.x, root.position.z - at.z), dt, 8);
  }
  function turn(root, yaw, dt, rate) {
    const a = yaw - root.rotation.y;
    root.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * rate);
  }
  function flee(person, yaw) {
    const { root } = person,
      p = root.position,
      start = p.clone(),
      trail = [p.clone()];
    let heading = yaw,
      time = 0,
      phase = "run";
    bubbles.say(person, pick("flee"), "angry");
    person.fleeing = true;
    const stop = () => {
      p.copy(start);
      person.act = null;
      person.fleeing = false;
      return 0;
    };
    const open = (x, z, pos) =>
      clear(x, z, 0.26, false, p.y) &&
      Math.abs(terrain(x, z, p.y) - p.y) < 0.35 &&
      !overlaps(x, p.y, z, pos) &&
      !people.some((o) => o !== person && o.root.visible && overlaps(x, p.y, z, o.root.position));
    function step(dt, pos, angle, speed) {
      const x = p.x - Math.sin(angle) * speed * dt,
        z = p.z - Math.cos(angle) * speed * dt;
      if (!open(x, z, pos)) return false;
      p.set(x, terrain(x, z, p.y) + (start.y - terrain(start.x, start.z, start.y)), z);
      return true;
    }
    person.act = (dt, pos) => {
      time += dt;
      // Clearance is only known around the player. Finish off screen.
      if (Math.abs(pos.y - p.y) > 3 || p.distanceTo(pos) > 45 || time > 30) {
        return stop();
      }
      if (phase === "run") {
        for (const swerve of [0, 0.5, -0.5, 1.05, -1.05, 1.6, -1.6])
          if (step(dt, pos, heading + swerve, 3.3)) {
            heading += swerve * Math.min(1, dt * 6);
            turn(root, heading + swerve, dt, 12);
            if (p.distanceTo(trail.at(-1)) > 0.35) trail.push(p.clone());
            if (time > 2.4) {
              phase = "wait";
              time = 0;
            }
            return 3.3;
          }
        phase = "wait";
        time = 0;
      }
      if (phase === "wait") {
        face(root, pos, dt);
        if (time > 2.6) {
          phase = "return";
          time = 0;
        }
        return 0;
      }
      const goal = trail.at(-1);
      if (Math.hypot(goal.x - p.x, goal.z - p.z) < 0.12) {
        trail.pop();
        if (!trail.length) {
          if (start.distanceTo(pos) < 7) bubbles.say(person, pick("back"));
          return stop();
        }
        return 1.3;
      }
      const angle = Math.atan2(p.x - goal.x, p.z - goal.z);
      turn(root, angle, dt, 9);
      const far = Math.hypot(goal.x - p.x, goal.z - p.z);
      return step(dt, pos, angle, Math.min(1.3, far / Math.max(dt, 0.001))) ? 1.3 : 0;
    };
  }
  function forgive(person) {
    state(person).hits = 0;
    person.grudge = 0;
  }
  function update(dt, pos, quiet) {
    clock += dt;
    bubbles.update(dt);
    if (quiet || clock < nextGreeting) return;
    nextGreeting = clock + 1;
    const person = people.find(
      (o) =>
        o.role === "walker" &&
        o.root.visible &&
        !o.act &&
        !o.countering &&
        Math.abs(o.root.position.y - pos.y) < 1 &&
        o.root.position.distanceToSquared(pos) < 3.4 ** 2 &&
        clock - state(o).spoke > 40,
    );
    if (!person) return;
    state(person).spoke = clock;
    nextGreeting = clock + 11;
    bubbles.say(person, pick("passing"));
  }
  return { hit, forgive, update };
}

// Speech is plain DOM text, placed over the speaker each frame.
export function speechBubbles(layer, camera) {
  const active = new Map();
  const point = new Vector3();
  function project(person, lift) {
    point.copy(person.root.position);
    point.y += lift;
    const distance = point.distanceTo(camera.position);
    point.project(camera);
    if (point.z > 1 || distance > 26 || !person.root.visible) return null;
    return {
      x: (point.x * 0.5 + 0.5) * innerWidth,
      y: (0.5 - point.y * 0.5) * innerHeight,
      scale: MathUtils.clamp(5 / distance, 0.62, 1),
    };
  }
  function say(person, text, mood = "", delay = 0) {
    const old = active.get(person);
    old?.node.remove();
    const node = document.createElement("div");
    node.className = "bubble " + mood;
    node.textContent = text;
    node.hidden = true;
    layer.append(node);
    active.set(person, { node, wait: delay, left: 1.9 + text.length * 0.045 });
  }
  function burst(person, kind) {
    const seated = person.role === "seated" || person.role === "audience";
    const at = project(person, seated ? 1.15 : kind === "uppercut" ? 1.62 : 1.5);
    if (!at) return;
    const node = document.createElement("i");
    node.className = "impact";
    node.style.left = at.x + "px";
    node.style.top = at.y + "px";
    node.addEventListener("animationend", () => node.remove());
    layer.append(node);
    setTimeout(() => node.remove(), 600);
  }
  function update(dt) {
    for (const [person, item] of active) {
      if ((item.wait -= dt) > 0) continue;
      item.left -= dt;
      if (item.left <= 0) {
        item.node.remove();
        active.delete(person);
        continue;
      }
      const seated = person.role === "seated" || person.role === "audience";
      const at = project(person, seated ? 1.5 : 1.98);
      item.node.hidden = !at;
      if (at)
        item.node.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-100%) scale(${at.scale.toFixed(2)})`;
    }
  }
  function clearAll() {
    for (const { node } of active.values()) node.remove();
    active.clear();
  }
  return { say, burst, update, clear: clearAll };
}
