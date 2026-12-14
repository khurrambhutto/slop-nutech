import { browserTest, gamePage } from "./browser.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

await browserTest(async (browser, url) => {
  const { page, key, fast, check } = await gamePage(browser, url, {
    hook: true,
    width: 1600,
    height: 900,
  });
  // Sample every walking route past its furthest endpoint. No drawing is
  // needed to check the capsules against the world and furniture bounds.
  const collisions = await page.evaluate(() => {
    const { walkers, player, interior, clear, terrain } = game;
    const blocked = new Set();
    for (let i = 0; i < 840; i++) {
      walkers(i * 0.18, 0, player.root.position, null, undefined, false);
      walkers.people.forEach(({ root, role }, index) => {
        if (role !== "walker") return;
        const { x, y, z } = root.position;
        const pass =
          z < -128
            ? interior.pass(x + 7, -128 - z, y, 0.215)
            : clear(x, z, 0.215) && Math.abs(terrain(x, z) - y) < 0.12;
        if (!pass) blocked.add(index);
      });
    }
    return [...blocked];
  });
  assert.deepEqual(
    collisions,
    [],
    "Pedestrians must clear scenery and furniture",
  );
  const blocked = await page.evaluate(() => {
    const { teleport, clear, player } = game;
    const blocked = [];
    const count = document.querySelectorAll(
      "#places button,#indoorPlaces button,#adminPlaces button",
    ).length;
    for (let i = 0; i < count; i++) {
      teleport(i);
      const { x, z } = player.root.position;
      if (!clear(x, z, 0.32)) blocked.push(i);
    }
    return { count, blocked };
  });
  assert.deepEqual(blocked, { count: 21, blocked: [] });

  const sit = async (place, floor, expected) => {
    await fast(place);
    await page.waitForFunction(
      ([y, count]) => {
        const active = game.walkers.people.filter(
          (p) => p.role === "seated" && p.root.visible,
        );
        return (
          active.length >= count &&
          active.every((p) => Math.abs(p.root.position.y - y) < 0.1)
        );
      },
      [2.5 + floor * 4.25, expected],
      { timeout: 5000 },
    );
  };
  const move = async (x, d) => {
    const clear = await page.evaluate(
      ([x, d]) => {
        game.player.root.position.set(x - 7, 2.5, -128 - d);
        return game.clear(x - 7, -128 - d, 0.32);
      },
      [x, d],
    );
    assert.ok(clear, "Café counter must be reachable");
  };
  const cup = async (visible) =>
    page.waitForFunction(
      (expected) =>
        game.scene.getObjectByName("Chai").parent.visible === expected,
      visible,
      { timeout: 4000 },
    );
  await sit("Café", 0, 4);
  await cup(false);
  await move(-16, 11.4);
  await key("e");
  await cup(true);
  assert.ok(
    (await page.locator("#toast").innerText()).includes("Chai is ready"),
  );
  // The collection prompt only becomes available near the cup.
  await key("e");
  await sit("Library", 6, 2);
  await cup(false);
  await sit("Reading Room", 7, 2);
  await sit("Exam Lab", 4, 18);
  await sit("Café", 0, 4);
  await cup(true);
  await key("v");
  await move(-10.86, 11.39);
  await page.waitForFunction(() =>
    document.querySelector("#interact").innerText.includes("Collect chai"),
  );
  if (process.env.SHOTS) {
    mkdirSync(process.env.SHOTS, { recursive: true });
    await page.waitForTimeout(450);
    await page.screenshot({
      path: process.env.SHOTS + "/counter.jpg",
      quality: 96,
    });
  }
  await key("e");
  await cup(false);
  assert.equal(await page.locator("#toast").innerText(), "Enjoy your chai");
  await move(-16, 11.4);
  await key("e");
  await cup(true);
  check();
  console.log(
    "All 21 spawns are clear. Verified seating, café orders, collection and repeat visits.",
  );
});
