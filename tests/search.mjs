// Read the production build as a crawler would, without running the game.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { browserTest } from "./browser.mjs";
import { preview } from "vite";

const dist = new URL("../dist/", import.meta.url);
const read = (path) => readFileSync(new URL(path, dist), "utf8");
const origin = "https://nutech-campus-roam.pages.dev/";
const pages = [...read("sitemap.xml").matchAll(/<loc>([^<]+)</g)].map((m) => m[1]);
assert.deepEqual(pages, [origin, origin + "nutech-campus-tour/"]);
assert.ok(read("robots.txt").includes("Sitemap: " + origin + "sitemap.xml"));
assert.ok(/name="robots" content="noindex/.test(read("404.html")));
assert.ok(/name="robots" content="noindex/.test(read("lineup.html")));
for (const link of read("llms.txt").matchAll(/\((https:\/\/nutech-campus[^)]+)\)/g))
  assert.ok(pages.includes(link[1]), link[1]);

const site = await preview({ preview: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
try {
  const local = site.resolvedUrls.local[0];
  await browserTest(async (browser) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const titles = new Set();
    for (const url of pages) {
      const page = await context.newPage();
      const missing = [];
      page.on("response", (r) => r.status() >= 400 && missing.push(r.url()));
      await page.goto(url.replace(origin, local));
      const title = await page.title();
      titles.add(title);
      assert.ok(/NUTECH/.test(title) && title.length <= 70, title);
      const meta = (name) => page.locator(`meta[${name}]`).getAttribute("content");
      const description = await meta('name="description"');
      assert.ok(description.length >= 110 && description.length <= 160, description.length + " " + description);
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), url);
      const share = await meta('property="og:image"');
      assert.ok(existsSync(new URL(share.replace(origin, ""), dist)), share);
      const data = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
      assert.equal(data["@context"], "https://schema.org");
      const text = await page.locator("body").innerText();
      assert.ok(/virtual tour|campus tour/i.test(text), "Readable without scripts");
      // Answers in the structured data must be the ones people can read.
      for (const node of data["@graph"].filter((n) => n["@type"] === "FAQPage"))
        for (const { name, acceptedAnswer } of node.mainEntity) {
          assert.ok(text.includes(name), name);
          assert.ok(text.includes(acceptedAnswer.text), acceptedAnswer.text);
        }
      for (const image of await page.locator("main img").all()) {
        assert.ok((await image.getAttribute("alt")).length > 15);
        await image.scrollIntoViewIfNeeded();
      }
      for (const href of await page.locator("a[href]").evaluateAll((all) => all.map((a) => a.href)))
        if (href.startsWith(local)) assert.equal((await context.request.get(href)).status(), 200, href);
      assert.deepEqual(missing, []);
      await page.close();
    }
    assert.equal(titles.size, pages.length);
    if (process.env.SHOTS)
      for (const [name, width] of [["wide", 1440], ["phone", 390]]) {
        const page = await browser.newPage({ viewport: { width, height: 850 } });
        await page.goto(local + "nutech-campus-tour/");
        for (const image of await page.locator("img").all()) await image.scrollIntoViewIfNeeded();
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: `${process.env.SHOTS}/${name}.jpg`, fullPage: true, type: "jpeg", quality: 80 });
      }
  }, local);
} finally {
  await site.close();
}
console.log("Search pages, structured answers, pictures and links are ready.");
