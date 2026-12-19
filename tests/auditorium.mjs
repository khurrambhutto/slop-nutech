import { browserTest, gamePage } from "./browser.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const output = process.env.SHOTS;
if (output) mkdirSync(output, { recursive: true });
await browserTest(async (browser, url) => {
  const { page, key, fast, check } = await gamePage(browser, url, {
    hook: true,
    width: 1920,
    height: 1080,
  });
  async function visit(place) {
    await key("m");
    await page
      .locator("#adminPlaces button")
      .filter({ hasText: place })
      .click();
    await page.waitForFunction(
      (place) =>
        document.querySelector("#location strong").textContent === place,
      place,
    );
  }
  const people = () =>
    page.evaluate(
      () => game.walkers.people.filter((p) => p.role === "audience").length,
    );
  const photo = async (name) => {
    if (!output) return;
    await page.waitForTimeout(620);
    await page.screenshot({ path: output + "/" + name + ".jpg", quality: 96 });
  };
  await visit("Auditorium");
  const regular = await people();
  assert.ok(regular > 80);
  await photo("aud-welcome");
  await key("e");
  await page.waitForFunction(
    () => document.querySelector("#toast").textContent === "Annual convocation",
  );
  await page.waitForFunction(
    (count) => game.walkers.people.filter((p) => p.role === "audience").length > count,
    regular,
  );
  const capacity = await people();
  assert.ok(capacity > regular);
  await photo("aud-graduation");
  await visit("Stage");
  await key("v");
  await photo("aud-seats");
  // Behind the lectern, the speaker is within reach of the player.
  await page.evaluate(() => {
    const { root } = game.walkers.people.find((a) => a.role === "speaker");
    game.player.root.position.copy(root.position);
    game.player.root.position.x += 0.87;
  });
  await page.waitForTimeout(240);
  await key("x");
  await page.waitForFunction(
    () => game.walkers.people.some((a) => a.role === "speaker" && a.reacting),
    null,
    { timeout: 3000 },
  );
  await page.waitForFunction(
    () => !game.walkers.people.some((p) => p.role === "speaker" && p.reacting),
  );
  await key("e");
  await page.waitForFunction(
    (count) => game.walkers.people.filter((p) => p.role === "audience").length < count,
    regular,
  );
  const show = await people();
  assert.ok(show < regular);
  await visit("Auditorium");
  await photo("aud-showcase");
  // At the back of the hall a front-facing punch can reach a student
  // in the first occupied seat, while other rows remain unaffected.
  await page.evaluate(() => {
    const nearest = game.walkers.people.find(
      (p) =>
        p.role === "audience" &&
        p.root.position.x < -16.8 &&
        p.root.position.y < 3,
    );
    if (!nearest) throw new Error("Expected a visitor in the back row");
    game.player.root.position.copy(nearest.root.position);
    game.player.root.position.x -= 1.01;
  });
  await page.waitForTimeout(210);
  await key("x");
  await page.waitForFunction(
    () => game.walkers.people.some((p) => p.role === "audience" && p.reacting),
    null,
    { timeout: 2700 },
  );
  assert.equal(
    await page.evaluate(
      () => game.walkers.people.filter((p) => p.reacting).length,
    ),
    1,
  );
  await fast("Library");
  await page.waitForFunction(
    () => !game.walkers.people.some((p) => p.role === "audience"),
  );
  assert.equal(await people(), 0);
  assert.ok(
    await page.evaluate(
      () => !game.scene.getObjectByName("Auditorium audience").visible,
    ),
  );
  check();
  console.log(
    "Orientation, convocation, showcase",
    regular,
    capacity,
    show,
    "Verified reactions and unloading.",
  );
});
