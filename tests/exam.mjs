import { browserTest, gamePage } from "./browser.mjs";
import assert from "node:assert/strict";

await browserTest(async (browser, url) => {
  const { page, fast, check } = await gamePage(browser, url, { hook: true });
  await fast("Exam Lab");
  await page.waitForFunction(() =>
    window.game?.walkers.people.some(
      (p) => p.role === "teacher" && p.root.visible,
    ),
  );
  const results = await page.evaluate(() => {
    const { walkers, player, interior } = window.game;
    const teacher = walkers.people.find((p) => p.role === "teacher").root;
    const head = teacher.getObjectByName("mixamorigHead");
    const up = head.position.clone();
    const seats = walkers.people.filter(
      (p) => p.role === "seated" && p.root.visible,
    );
    let min = 10,
      max = 0,
      pauses = 0,
      still = false;
    const blocked = [];
    const previous = teacher.position.clone();
    for (let i = 0; i < 1560; i++) {
      walkers(i / 20, 0.05, player.root.position, 4);
      const stopped = previous.distanceTo(teacher.position) < 0.001;
      if (stopped && !still) pauses++;
      still = stopped;
      previous.copy(teacher.position);
      const h = head.getWorldPosition(up).y - teacher.position.y;
      min = Math.min(h, min);
      max = Math.max(h, max);
      const { x, y, z } = teacher.position;
      if (!interior.pass(x + 7, -128 - z, y, 0.225))
        blocked.push([x + 7, -128 - z]);
    }
    return {
      min,
      max,
      pauses,
      seats: seats.length,
      garment: !!teacher.getObjectByName("Hijab and abaya"),
      blocked: blocked.slice(0, 2),
    };
  });
  console.log(results);
  assert.equal(results.garment, true);
  assert.ok(results.min > 1.35 && results.max < 1.8);
  assert.equal(results.seats, 18);
  assert.ok(results.pauses >= 4);
  assert.deepEqual(results.blocked, []);
  await fast("Atrium");
  await page.waitForFunction(() =>
    game.walkers.people.every(
      (p) => !["teacher", "seated"].includes(p.role) || !p.root.visible,
    ),
  );
  check();
});
