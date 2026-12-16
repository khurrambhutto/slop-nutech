import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

// The tests can target a running URL or start Vite for a single run.
export async function browserTest(run, url = process.env.BASE_URL) {
  let server, browser;
  try {
    if (!url) {
      server = await createServer({
        server: { host: "127.0.0.1", port: 0, hmr: false },
      });
      await server.listen();
    }
    browser = await chromium.launch({
      channel: process.env.CHROME_CHANNEL || "chrome",
      args: ["--enable-gpu", "--enable-unsafe-swiftshader"],
    });
    await run(browser, url || server.resolvedUrls.local[0]);
  } finally {
    await browser?.close();
    await server?.close();
  }
}

export async function gamePage(
  browser,
  url,
  { width = 1280, height = 800, touch = false, hook = false } = {},
) {
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (item) => {
    if (item.type() === "error") errors.push(item.text().slice(0, 600));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  if (url.startsWith("file:")) {
    await page.context().setOffline(true);
    page.on("request", (r) => {
      if (/^https?:/.test(r.url()))
        errors.push("Unexpected network request " + r.url().slice(0, 140));
    });
  }
  if (hook) {
    // Only test runs against Vite add scene probes. Production exposes no API.
    await page.route(/\/main.js(?:\?.*)?$/, async (route) => {
      const response = await route.fetch();
      const source = await response.text();
      await route.fulfill({
        response,
        body:
          source +
          "\nwindow.game={camera,get player(){return player},scene,renderer,interior,walkers,teleport,clear,terrain,get floorY(){return floorY},get yaw(){return yaw}};",
      });
    });
  }
  await page.goto(url);
  await page.locator("#loading").waitFor({ state: "detached", timeout: 60000 });
  assert.ok(await page.locator("#play").isVisible());
  assert.equal(await page.locator("#cast").isVisible(), false);
  await page.locator("#play").click();
  await page.waitForFunction(() => !document.querySelector("dialog").open);
  const key = (k) => page.keyboard.press(k);
  const fast = async (place, indoor = true) => {
    await key("m");
    const target = page.locator(
      indoor ? "#indoorPlaces button" : "#places button",
    );
    const button =
      typeof place === "number"
        ? target.nth(place)
        : target.filter({ hasText: place }).first();
    await button.click({ timeout: 4000 });
    await page.waitForFunction(() => !document.querySelector("dialog").open);
  };
  const check = () => assert.deepEqual(errors, []);
  return { page, key, fast, check, errors };
}
