import { browserTest, gamePage } from "./browser.mjs";
import { contact, makePunch } from "../src/play/punch.js";
import assert from "node:assert/strict";
const npc = (x, y, z, visible = true) => ({
  root: { visible, position: { x, y, z } },
});
const forward = npc(0.15, 0, -1),
  behind = npc(0, 0, 0.3);
const from = { x: 0, y: 0, z: 0 };
const foes = [
  behind,
  npc(0, 4.25, -1),
  npc(0.1, 0, -3),
  npc(-0.85, 0, -0.24),
  npc(0, 0, -0.5, false),
];
assert.equal(
  contact(foes, from, 0, () => true),
  null,
);
assert.equal(
  contact([...foes, forward], from, 0, () => true),
  forward,
);
assert.equal(
  contact([forward], from, 0, (x, z) => z > -0.4),
  null,
);
assert.equal(
  contact([forward, behind], from, Math.PI, () => true),
  behind,
);
const nearer = npc(0, 0, -0.45);
assert.equal(
  contact([forward, nearer], from, 0, () => true),
  nearer,
);

// A pivot may acquire from any bearing, but neither the hit nor the impact
// sound fires until the attacker's torso has turned through the target.
for (let i = 0; i < 8; i++) {
  const bearing = (i * Math.PI) / 4;
  const target = npc(-0.9 * Math.sin(bearing), 0, -0.9 * Math.cos(bearing));
  const hits = [],
    sounds = [];
  target.react = (yaw, side, kind) => {
    assert.ok(Math.cos(yaw - bearing) > 0.99);
    hits.push(kind);
  };
  const player = {
    root: { position: from, rotation: { y: 0 } },
    strike() {},
    armView() {},
  };
  let blocked = false;
  const combo = makePunch(
    player,
    [target],
    {
      swing(kind) {
        sounds.push("swing " + kind);
      },
      thump(kind) {
        sounds.push("contact " + kind);
      },
    },
    () => !blocked,
    () => ({ yaw: 0, pitch: 0, first: false, directed: false }),
  );
  combo.start();
  assert.equal(combo.start(), false);
  for (let j = 0; j < 180 && combo.active; j++) {
    combo.update(0.02, false);
    if (hits.length && hits.length < 4) combo.start();
  }
  assert.deepEqual(hits, ["jab", "cross", "hook", "uppercut"]);
  assert.deepEqual(
    sounds,
    hits.flatMap((kind) => ["swing " + kind, "contact " + kind]),
  );
  assert.equal(combo.active, false);
  combo.start();
  blocked = true;
  for (let j = 0; j < 40; j++) combo.update(0.02, false);
  assert.equal(hits.length, 4);
}

await browserTest(async (browser, url) => {
  const { page, fast, key, check } = await gamePage(browser, url, {
    hook: true,
    width: 1440,
    height: 900,
  });
  await fast("Exam Lab");
  await page.waitForFunction(() =>
    game.walkers.people.some((p) => p.role === "seated" && p.root.visible),
  );
  // Freeze the animation clock and move in fixed 20 ms increments for contact tests.
  await page.evaluate(async () => {
    const raf = window.requestAnimationFrame.bind(window);
    let next, now;
    window.requestAnimationFrame = (cb) => {
      if (cb.name === "tick") {
        next = cb;
        return 1;
      }
      return raf(cb);
    };
    await new Promise((resolve) =>
      raf((t) => {
        now = t;
        resolve();
      }),
    );
    window.step = (frames) => {
      for (let j = 0; j < frames; j++) next((now += 20));
    };
    window.pupil = game.walkers.people.filter((p) => p.role === "seated")[2];
    game.player.root.position.copy(pupil.root.position);
    game.player.root.position.x -= 1.08;
    window.contacts = 0;
    window.variants = [];
    const react = pupil.react;
    pupil.react = (...args) => {
      contacts++;
      variants.push(args[2]);
      react(...args);
    };
    step(4);
  });
  async function tick(n, shot) {
    const s = await page.evaluate((n) => {
      step(n);
      const { root } = game.player;
      const hand = root.getObjectByName("mixamorigRightHand");
      const p = hand.getWorldPosition(root.position.clone()).sub(root.position);
      return [p.toArray(), pupil.reacting, contacts];
    }, n);
    if (shot && process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/" + shot + ".jpg",
        quality: 96,
      });
    return s;
  }
  await key("x");
  assert.equal((await tick(5))[1], false);
  await key("x");
  const [hand, reacting, count] = await tick(6, "swing");
  console.log("Third person", hand, reacting, count);
  assert.ok(hand[0] > 0.39);
  assert.ok(reacting);
  assert.equal(count, 1);
  await tick(5, "recoil");
  assert.deepEqual((await tick(42)).slice(1), [false, 1]);
  await key("v");
  await key("x");
  await tick(11, "first");
  assert.deepEqual((await tick(39)).slice(1), [false, 2]);
  await key("q");
  await key("x");
  assert.equal((await tick(30))[2], 2);
  // Keep the camera facing away. Third-person targeting can turn the body
  // independently and must still land each buffered strike exactly once.
  await key("v");
  await page.evaluate(() => {
    game.player.root.position.x = pupil.root.position.x - 0.9;
  });
  await tick(56);
  for (let hit = 3; hit <= 6; hit++) {
    await key("x");
    const total = await page.evaluate((expected) => {
      for (let j = 0; j < 40 && contacts < expected; j++) step(1);
      return contacts;
    }, hit);
    assert.equal(total, hit);
  }
  assert.deepEqual(await page.evaluate(() => variants.slice(2)), [
    "jab",
    "cross",
    "hook",
    "uppercut",
  ]);
  check();
  await page.close();
  const mobile = await gamePage(browser, url, {
    width: 830,
    height: 420,
    touch: true,
    hook: true,
  });
  assert.ok(await mobile.page.locator("#punch").isVisible());
  await mobile.page.locator("#punch").tap();
  await mobile.page.waitForFunction(
    () => {
      const { root } = game.player;
      const hand = root.getObjectByName("mixamorigRightHand");
      const p = hand.getWorldPosition(root.position.clone()).sub(root.position);
      return p.z < -0.41;
    },
    null,
    { timeout: 3500 },
  );
  mobile.check();
  console.log(
    "Verified nearest target, obstruction, recovery, third and first person, touch.",
  );
});
