import { browserTest } from "./browser.mjs";
import assert from "node:assert/strict";
await browserTest(async (b, url) => {
  const p = await b.newPage({ viewport: { width: 1320, height: 830 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(new URL("lineup.html", url).href);
  await p.waitForSelector("#panel canvas", { timeout: 60000 });
  await p.waitForTimeout(400);
  assert.equal(await p.locator("#labels div").count(), 6);

  for (const mode of ["faces", "walk", "run", "idle"]) {
    await p.click('[data-view="' + mode + '"]');
    assert.equal(
      await p.locator("[aria-pressed=true]").getAttribute("data-view"),
      mode,
    );
  }
  await p.click("#pause");

  assert.equal(await p.locator("#pause").innerText(), "Resume");
  const rect = await p.locator("#panel canvas").boundingBox();
  await p.mouse.move(rect.x + 60, rect.y + 100);
  await p.mouse.down();
  await p.mouse.move(rect.x + 166, rect.y + 100);
  await p.mouse.up();
  assert(Number(await p.locator("#orbit").inputValue()) > 75);
  await p.click("#reset");
  assert.equal(await p.locator("#orbit").inputValue(), "0");
  const heights = await p.evaluate(() => window.inspectHeights());
  console.log(heights);
  for (let i = 1; i < heights.length; i++)
    assert(heights[i][2] > heights[i - 1][2]);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));

  await p.locator("#labels div").last().scrollIntoViewIfNeeded();
  assert(
    await p.evaluate(() => document.getElementById("scroll").scrollLeft > 0),
  );
  await p.click("[data-view=faces]");
  await p.locator("#orbit").press("Home");
  assert.equal(await p.locator("#orbit").inputValue(), "-180");
  await p.click("#pause");
  assert.equal(await p.locator("#pause").innerText(), "Pause");
  assert.deepEqual(errors, []);
  console.log(
    "All 4 modes, rotation, pause, height order and mobile viewport passed",
  );
});
