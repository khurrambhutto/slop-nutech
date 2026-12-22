import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { browserTest, gamePage } from "./browser.mjs";

// Students react to hits and remember them. The bird's-eye camera flies alone.
const out = process.env.SHOTS;
if (out) mkdirSync(out, { recursive: true });
await browserTest(async (browser, url) => {
  const { page, key, fast, check } = await gamePage(browser, url, {
    hook: true,
    width: 1280,
    height: 720,
  });
  const shot = async (name) => {
    if (out) await page.screenshot({ path: out + "/" + name + ".jpg", quality: 92 });
  };
  await fast("Main Walkway", false);
  await page.waitForFunction(() =>
    document.querySelector("#discovery strong").textContent === "Main Walkway",
  );
  // Hit the closest walker until they give up and run.
  const name = await page.evaluate(() => {
    const { position } = game.player.root;
    window.victim = game.walkers.people
      .filter((p) => p.role === "walker" && p.root.visible)
      .sort(
        (a, b) =>
          a.root.position.distanceTo(position) - b.root.position.distanceTo(position),
      )[0];
    window.approach = () => {
      const p = victim.root.position;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const x = p.x + Math.sin(a) * 0.85,
          z = p.z + Math.cos(a) * 0.85;
        if (!game.clear(x, z, 0.35)) continue;
        position.set(x, p.y, z);
        return;
      }
    };
    return victim.root.name;
  });
  assert.ok(name);
  for (let hit = 1; hit <= 3; hit++) {
    await page.waitForTimeout(700);
    for (let i = 0; i < 8; i++) {
      await page.evaluate(() => approach());
      await key("x");
      const landed = await page
        .waitForFunction((n) => victim.grudge >= n, hit, { timeout: 900 })
        .catch(() => null);
      if (landed) break;
    }
    assert.ok((await page.evaluate(() => victim.grudge)) >= hit, "Missed hit " + hit);
    if (hit === 1) {
      await page.locator(".bubble.angry:not([hidden])").first().waitFor();
      await shot("life-hit");
    }
  }
  assert.equal(await page.evaluate(() => victim.fleeing), true);
  await page.evaluate(() => (window.spot = victim.root.position.clone()));
  await page.waitForFunction(() => victim.root.position.distanceTo(spot) > 1.8);
  await shot("life-flee");
  // They come back to where they left and carry on.
  await page.evaluate(() => (game.player.root.position.x += 3));
  await page.waitForFunction(() => !victim.fleeing && !victim.act, null, {
    timeout: 40000,
  });
  const moved = await page.evaluate(() => victim.root.position.distanceTo(spot));
  assert.ok(moved < 1.2, "Returned " + moved + " m from the route");

  // A friend remembers, and forgives.
  await page.evaluate(() => {
    const friend = game.walkers.people.find((p) => p.root.name === "Saqlain");
    friend.grudge = 1;
    game.player.root.position.copy(friend.home.position).z += 1.3;
  });
  await page.waitForFunction(() =>
    document.querySelector("#talk").innerText.includes("Saqlain"),
  );
  await key("t");
  // The panel stays below the face of the person talking.
  const panel = await page.locator("dialog").boundingBox();
  assert.ok(panel.y > 720 * 0.4, "Chat panel covers the speaker");
  await shot("life-chat");
  await page.getByRole("button", { name: "Sorry, yaar", exact: true }).click();
  assert.match(await page.locator("#chatLog").innerText(), /forgiven/);
  assert.equal(await page.getByRole("button", { name: "Sorry, yaar" }).count(), 0);
  await key("Escape");

  // Bird's-eye view leaves the player in place, indoors too.
  await fast("Library");
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => game.player.root.position.toArray());
  await key("b");
  await page.waitForFunction(() => game.camera.position.y > 60);
  await page.locator(".landmark:not(.you):not([hidden])").first().waitFor();
  const focus = await page.evaluate(() => game.camera.position.x);
  await page.keyboard.down("d");
  await page.waitForTimeout(600);
  await page.keyboard.up("d");
  assert.notEqual(await page.evaluate(() => game.camera.position.x), focus);
  const height = await page.evaluate(() => game.camera.position.y);
  await page.mouse.move(640, 400);
  for (let i = 0; i < 5; i++) await page.mouse.wheel(0, -200);
  await page.waitForFunction((y) => game.camera.position.y < y * 0.6, height);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 200);
  await page.mouse.down();
  await page.mouse.move(800, 420, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(700);
  await shot("life-sky");
  assert.deepEqual(
    await page.evaluate(() => game.player.root.position.toArray()),
    before,
  );
  assert.equal(await page.evaluate(() => !!document.pointerLockElement), false);
  await key("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);
  assert.equal(await page.locator("#location strong").innerText(), "Library");
  await key("b");
  await page.waitForTimeout(1600);
  await page.locator(".landmark").filter({ hasText: "Admin Block" }).click();
  await page.waitForFunction(
    () => document.querySelector("#location strong").textContent === "Admin Block",
  );
  assert.equal(await page.locator("body.aerial").count(), 0);
  check();
  console.log("Verified reactions, apology and bird’s-eye view.");
});
