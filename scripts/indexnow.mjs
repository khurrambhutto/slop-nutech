// Tell Bing and the other IndexNow search engines about changed pages.
// Run this after a deploy: npm run indexnow
import { readFileSync } from "node:fs";

const key = "b68d217d42324821cabeb1e72316b708";
const sitemap = readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8");
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const { host, origin } = new URL(urlList[0]);
const keyLocation = origin + "/" + key + ".txt";
const live = await fetch(keyLocation);
if (!live.ok || (await live.text()).trim() !== key)
  throw new Error("Deploy first. The key is not online at " + keyLocation);
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key, keyLocation, urlList }),
});
console.log(response.status, response.statusText, urlList.join(" "));
if (!response.ok) process.exit(1);
