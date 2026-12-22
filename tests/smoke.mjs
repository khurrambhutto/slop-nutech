import { browserTest, gamePage } from "./browser.mjs";
import assert from "node:assert/strict";
import { destinations } from "../src/indoors/floors.js";
import { places } from "../src/outdoors/layout.js";

await browserTest(async (browser, url) => {
  const { page, key, fast, check } = await gamePage(browser, url, {
    width: 1440,
    height: 900,
  });
  const here = (name) =>
    page.waitForFunction(
      (expected) =>
        document.querySelector("#location strong").textContent === expected,
      name,
      { timeout: 20000 },
    );
  await here("Academic Block");
  await key("v");
  await key("v");
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await here("Atrium");
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await page.keyboard.down("s");
  await here("Academic Block");
  await page.keyboard.up("s");
  for (const [i, [name, , , floor]] of destinations.entries()) {
    await fast(i);
    await here(name);
    assert.ok(
      (await page.locator("#floorLabel").innerText()).startsWith(
        floor ? "Level " + floor : "Ground floor",
      ),
    );
    if (name === "Computer Lab") {
      await key("e");
      assert.equal(await page.locator("#toast").innerText(), "Lab screens off");
      await key("e");
    }
  }
  for (const [i, [name]] of places.entries()) {
    await fast(i, false);
    await here(name);
  }
  for (const name of ["Auditorium", "Stage", "Admin Lobby"]) {
    await key("m");
    await page.locator("#adminPlaces button").filter({ hasText: name }).click();
    await here(name);
  }
  await key("m");
  assert.equal(await page.locator("#visits").innerText(), "21 / 21 visited");
  await key("Escape");
  await key("p");
  await page.click("#options");
  await page.locator("#quality").click();
  await key("Escape");
  await page.locator("#resume").click();
  check();
  console.log(
    "Entrance, all 21 destinations, lab screens, visit tracking and controls passed.",
  );
});
