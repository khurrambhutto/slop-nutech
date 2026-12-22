import assert from "node:assert/strict";
import { Object3D, Vector3 } from "three";
import { walkingRoute, slidePastPeople } from "../src/engine/collision.js";

const open = () => true;
const flat = () => 0;
const root = new Object3D();
const pos = new Vector3();
const people = [{ root }];

// Test the game's longest frame while sprinting and jumping straight at a friend.
pos.set(0, 1.16, 2);
for (let i = 0; i < 20; i++) {
  const z = pos.z;
  pos.z -= 5.32 * 0.052;
  slidePastPeople(pos, 0, z, people, open);
  assert.ok(pos.z >= 0.6399);
}
assert.ok(pos.z < 0.65);
pos.set(0.19, 0, 0.5);
slidePastPeople(pos, 0, 0.64, people, open);
assert.ok(pos.x > 0.19 && pos.z < 0.64);
assert.ok(Math.hypot(pos.x, pos.z) >= 0.6399);
pos.set(0.19, 0, 0.5);
slidePastPeople(pos, 0, 0.64, people, (x) => x <= 0.2);
assert.deepEqual(pos.toArray(), [0, 0, 0.64]);
pos.set(0, 4.25, 0);
slidePastPeople(pos, 0, 0.1, people, open);
assert.equal(pos.z, 0);
root.visible = false;
pos.y = 0;
slidePastPeople(pos, 0, 0.1, people, open);
assert.equal(pos.z, 0);

for (const dt of [1 / 60, 0.052]) {
  for (const narrow of [false, true]) {
    const walker = new Object3D();
    const p = walker.position;
    const clear = narrow ? (x) => Math.abs(x) < 0.01 : open;
    const walk = walkingRoute(0, -4, 0, 4, 1.4, flat, clear);
    pos.set(0, 0, 0);
    let t = 0;
    walk(t, dt, pos, walker);
    while (t < 5) {
      const before = p.clone();
      const speed = walk((t += dt), dt, pos, walker);
      assert.ok(p.distanceTo(pos) >= 0.6399);
      assert.ok(p.distanceTo(before) <= 1.8 * dt);
      if (narrow && t > 3) assert.equal(speed, 0);
    }
    if (narrow) {
      assert.ok(p.z < 0);
      pos.x = 3;
      const stopped = p.z;
      walk((t += dt), dt, pos, walker);
      assert.ok(Math.abs(p.z - stopped - 1.4 * dt) < 1e-6);
    } else {
      assert.ok(p.z > 2 && Math.abs(p.x) < 0.01);
    }
  }
}
console.log("Player contact, wall clearance, passing and waiting passed.");
