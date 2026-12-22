import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { browserTest, gamePage } from "./browser.mjs";

const out = process.env.SHOTS;
if (out) mkdirSync(out, { recursive: true });
await browserTest(async (browser, url) => {
  // The display never overlaps itself, from phones to desktop.
  for (const [width, height, touch] of [
    [1920, 1080, false],
    [1024, 700, false],
    [844, 390, true],
    [390, 844, true],
  ]) {
    const { page, check } = await gamePage(browser, url, { width, height, touch });
    await page.waitForTimeout(400);
    const boxes = await page.evaluate(() =>
      ["#profile", "#compass", "nav", "#radar", "aside", "#pad", "#touch"]
        .map((id) => [id, document.querySelector(id)])
        .filter(([, el]) => el.getClientRects().length)
        .map(([id, el]) => {
          const r = el.getBoundingClientRect();
          return [id, r.left, r.top, r.right, r.bottom];
        }),
    );
    for (const [i, a] of boxes.entries()) {
      assert.ok(
        a[1] >= 0 && a[2] >= 0 && a[3] <= width && a[4] <= height,
        a[0] + " leaves a " + width + " px screen",
      );
      for (const b of boxes.slice(i + 1))
        assert.ok(
          a[3] <= b[1] || b[3] <= a[1] || a[4] <= b[2] || b[4] <= a[2],
          a[0] + " overlaps " + b[0] + " at " + width,
        );
    }
    if (out) await page.screenshot({ path: out + "/hud-" + width + ".jpg" });
    check();
    await page.close();
  }
  console.log("Verified display layout.");
});
