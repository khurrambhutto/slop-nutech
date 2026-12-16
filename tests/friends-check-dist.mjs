import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--enable-gpu", "--enable-unsafe-swiftshader"],
});
const site = await preview({
  preview: { host: "127.0.0.1", port: 0, open: false },
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1340, height: 820 },
    reducedMotion: "reduce",
  });

  const errors = [];
  ctx.on("page", (page) =>
    page.on("pageerror", (err) => errors.push(err.message)),
  );
  ctx.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const p = await ctx.newPage();
  await p.goto(site.resolvedUrls.local[0]);
  await p.locator("#changeCharacter").click({timeout:60000});
  await p.locator("#playAs").waitFor({ timeout: 60000 });
  assert.equal(await p.locator("#playAs").textContent(), "Play as Khurram");
  await p.screenshot({ path: "screenshots/picker.png" });
  const [tab] = await Promise.all([
    ctx.waitForEvent("page"),
    p.click("#lineupLink"),
  ]);
  await tab.locator("#panel canvas").waitFor({ timeout: 60000 });
  assert.equal(await tab.locator("#labels div").count(), 6);
  assert.equal(await tab.locator("#pause").textContent(), "Resume");
  await tab.click('[data-view="faces"]');
  await tab.waitForTimeout(350);
  await tab.screenshot({ path: "screenshots/compare-faces.png" });
  await tab.goto(site.resolvedUrls.local[0] + "lineup.html?view=faces");
  await tab.waitForSelector('[data-view="faces"][aria-pressed="true"]');
  assert.equal(await tab.locator("#orbit").inputValue(), "0");
  await tab.close();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(420);
  await p.screenshot({ path: "screenshots/mobile.png" });
  assert(await p.locator("#playAs").isVisible());
  assert.deepEqual(errors, []);
  console.log(
    "Production picker, lineup link, reduced motion, mobile and asset loading passed.",
  );
} finally {
  await browser.close();
  await site.close();
}
