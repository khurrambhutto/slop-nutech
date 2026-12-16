import { browserTest, gamePage } from "./tests/browser.mjs";

await browserTest(async (browser, url) => {
  const { page, key, fast, check } = await gamePage(browser, url, {
    width: Number(process.env.WIDTH || 1280),
    height: Number(process.env.HEIGHT || 800),
    hook: !process.env.BASE_URL,
  });
  await key("p");
  await page.click("#options");
  const desired = process.env.QUALITY || "High";
  const quality = page.locator("#quality");
  for (
    let i = 0;
    i < 4 && !(await quality.textContent()).includes(desired);
    i++
  )
    await quality.click();
  console.log(await quality.textContent());
  await key("Escape");
  await page.locator("#resume").click();
  const results = [];
  for (const [selector, name] of [
    ["places", "Academic Block"],
    ["indoorPlaces", "Atrium"],
    ["indoorPlaces", "Computer Lab"],
    ["indoorPlaces", "Library"],
    ["indoorPlaces", "Reading Room"],
    ["indoorPlaces", "Café"],
    ["places", "Auditorium Steps"],
    ["places", "Main Entrance"],
    ["indoorPlaces", "Exam Lab"],
    ["adminPlaces", "Auditorium"],
  ]) {
    await key("m");
    await page
      .locator("#" + selector + " button")
      .filter({ hasText: name })
      .first()
      .click();
    await page.waitForTimeout(1400);
    results.push(
      await page.evaluate(async () => {
        const start = performance.now(),
          canvas = document.getElementById("world");
        let frames = 0;
        while (performance.now() - start < 3200) {
          await new Promise(requestAnimationFrame);
          frames++;
        }
        return {
          place: document.querySelector("#location strong").textContent,
          resolution: canvas.width + " × " + canvas.height,
          fps: Math.round((frames * 1000) / (performance.now() - start)),
        };
      }),
    );
  }
  console.table(results);
  check();
});
