import { browserTest, gamePage } from "./browser.mjs";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const out = process.env.SHOTS;
if (out) mkdirSync(out, { recursive: true });
async function shot(page, name) {
  if (!out) return;
  await page.waitForTimeout(430);
  await page.screenshot({ path: out + "/" + name + ".jpg", quality: 96 });
}
async function fits(page) {
  const metrics = await page.evaluate(() => {
    const dialog = document.querySelector("dialog");
    return [
      dialog.scrollWidth - dialog.clientWidth,
      dialog.scrollHeight - dialog.clientHeight,
      document.documentElement.scrollWidth - innerWidth,
    ];
  });
  console.log("Overflow", metrics);
  assert.ok(metrics[0] <= 1 && metrics[2] <= 1);
}
await browserTest(async (browser, url) => {
  const { page, fast, check, key } = await gamePage(browser, url, {
    hook: true,
    width: 1920,
    height: 1080,
  });
  assert.equal(await page.evaluate(() => game.player.root.name), "Khurram");
  await fast("Café");
  await fast("Exam Lab");
  await fast("Atrium");
  await page.evaluate(() => {
    const p = window.game.player.root.position;
    p.set(-5.71, 2.5, -136.55);
  });
  await page.waitForTimeout(500);
  await page.keyboard.down("w");
  await page.locator("#interact:not([hidden])").waitFor({ timeout: 4000 });
  await page.keyboard.up("w");
  await key("e");
  await page.locator("#lift h1").waitFor({ timeout: 3000 });
  await fits(page);
  await shot(page, "ui-lift");
  await key("6");
  await page.waitForFunction(() => game.interior.riding());
  await page.waitForTimeout(1200);
  await shot(page, "ui-ride");
  await page.waitForFunction(() => !game.interior.riding());
  await page.waitForTimeout(700);
  await shot(page, "ui-arrival");
  await fast("Reading Room");
  await key("m");
  await fits(page);
  await shot(page, "ui-map");
  await key("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);
  await key("Escape");
  assert.equal(await page.locator("#menu").isVisible(), true);
  await key("Escape");
  assert.equal(await page.locator("dialog").isVisible(), false);
  await page.mouse.click(960, 540);
  await page.waitForFunction(() => !!document.pointerLockElement);
  await page.evaluate(() => document.exitPointerLock());
  await page.locator("#menu").waitFor();
  await page.locator("#resume").click();
  await key("p");
  await shot(page, "ui-pause");
  await page.click("#options");
  await page.locator("#volume").press("ArrowLeft");
  assert.equal(await page.locator("#volume").inputValue(), "95");
  await key("Escape");
  assert.ok(await page.locator("#resume").isVisible());
  await page.click("#travel");
  await key("Escape");
  assert.ok(await page.locator("#resume").isVisible());
  await page.click("#returnHome");
  assert.equal(await page.locator("#play").innerText(), "Continue");
  await key("Escape");
  assert.ok(await page.locator("#play").isVisible());
  await key("ArrowDown");
  await key("Enter");
  await page.locator("#cast").waitFor({ timeout: 5000 });
  await key("Escape");
  await page.click("#play");
  assert.equal(
    await page.locator("#location strong").innerText(),
    "Reading Room",
  );
  check();
  await page.close();
  const second = await gamePage(browser, url, {
    width: 884,
    height: 408,
    hook: true,
    touch: true,
  });
  const mobile = second.page;
  await shot(mobile, "ui-mobile");
  await mobile.locator("#map").tap();
  await fits(mobile);
  await shot(mobile, "ui-smallmap");
  await mobile.locator("#adminPlaces button").first().tap();
  await mobile.waitForFunction(
    () => document.querySelector("#location strong").innerText === "Auditorium",
  );
  await shot(mobile, "ui-mobilehall");
  await mobile.setViewportSize({ width: 390, height: 844 });
  await shot(mobile, "ui-portrait");
  await mobile.locator("#map").tap();
  await fits(mobile);
  await shot(mobile, "ui-map-portrait");
  await mobile
    .locator("#indoorPlaces button")
    .filter({ hasText: "Exam Lab" })
    .tap();
  await mobile.waitForFunction(
    () =>
      document.querySelector("#location strong").innerText === "Exam Lab 401",
  );
  await shot(mobile, "ui-exam-portrait");
  await mobile.locator("#pause").tap();
  await fits(mobile);
  await shot(mobile, "ui-pause-portrait");
  second.check();
});
