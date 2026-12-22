import assert from "node:assert/strict";
import { browserTest, gamePage } from "./browser.mjs";
import { adaptiveScale, pixelRatio } from "../src/engine/graphics.js";

const resize = adaptiveScale();
for (let i = 0; i < 400; i++) resize(0.05);
assert.equal(resize(0.01), 0.64);
for (let i = 0; i < 2000; i++) resize(0.0167);
assert.ok(resize(0.02) > 0.99);
for (const [w, h, dpr] of [
  [390, 844, 3],
  [1920, 1080, 1],
  [3840, 2160, 1],
  [5100, 1440, 2],
  [1400, 3800, 2],
  [3024, 1964, 2],
]) {
  for (let mode = 0; mode < 4; mode++) {
    const r = pixelRatio(w, h, dpr, mode);
    assert.ok(w * h * r * r <= 3840 * 2160 + 0.1);
    assert.ok(Math.max(w, h) * r <= 3840.01);
  }
}
assert.equal(pixelRatio(1920, 1080, 1, 3), 2);
assert.equal(pixelRatio(390, 844, 3, 2), 3);

await browserTest(async (browser, url) => {
  const { page, check, key, fast } = await gamePage(browser, url, {
    hook: true,
    width: 1280,
    height: 720,
  });
  const quality = page.locator("#quality");
  const waitForFrame = async () => {
    const status = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      return game.renderer.getContext().getError();
    });
    assert.equal(status, 0);
  };
  async function change(mode, dimensions, reload = false) {
    await key("p");
    await page.click("#options");
    await quality.click();
    assert.equal(await quality.textContent(), "Graphics · " + mode);
    assert.ok(
      (await page.locator("#qualityInfo").textContent()).includes(dimensions),
    );
    await key("Escape");
    await page.locator("#resume").click();
    await page.waitForTimeout(500);
    await waitForFrame();
    if (reload) {
      await page.reload();
      await page
        .locator("#loading")
        .waitFor({ state: "detached", timeout: 60000 });
      await page.locator("#play").click();
      assert.equal(await quality.textContent(), "Graphics · " + mode);
      await waitForFrame();
    }
    check();
  }
  await change("Performance", "1024 × 576", true);
  await change("High", "1280 × 720");
  await fast("Atrium");
  await change("Ultra", "2560 × 1440", true);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.waitForFunction(() => game.renderer.domElement.width === 3840);
  await page.waitForTimeout(700);
  assert.equal(await page.locator("#world").evaluate((c) => c.height), 2160);
  await change("Auto", "1920 × 1080");
  console.log(
    "Verified adaptive recovery, mode switching and persistence, and a 3840 × 2160 drawing buffer.",
  );
  check();
});
