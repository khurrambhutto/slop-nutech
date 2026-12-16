import assert from "node:assert/strict";
import { browserTest, gamePage } from "./browser.mjs";
const file = new URL("../dist/Slop-NUTECH.html", import.meta.url);
await browserTest(async (browser, url) => {
  const { page, fast, key, check } = await gamePage(browser, url);
  const checkFrame = async () => {
    const stats = await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => {
            const view = document.getElementById("world");
            const c = document.createElement("canvas");
            c.width = 48;
            c.height = 30;
            const context = c.getContext("2d");
            context.drawImage(view, 0, 0, 48, 30);
            const buffer = context.getImageData(0, 0, 48, 30);
            const colors = new Set(new Uint32Array(buffer.data.buffer)).size;
            resolve([
              colors,
              view.getContext("webgl2").getError(),
              document.querySelector("#seal").naturalWidth,
            ]);
          }),
        ),
    );
    assert.ok(stats[0] > 150, "Empty game view");
    assert.equal(stats[1], 0);
    assert.ok(stats[2] > 0, "Missing seal");
  };
  await checkFrame();
  for (const room of ["Café", "Exam Lab", "Library", "Reading Room"]) {
    await fast(room);
    await checkFrame();
  }
  await key("m");
  await page.locator("#adminPlaces button").first().click();
  await checkFrame();
  await key("e");
  assert.equal(await page.locator("#toast").innerText(), "Annual convocation");
  check();
  console.log("Offline file passed visual, network and gameplay checks.");
}, file.href);
