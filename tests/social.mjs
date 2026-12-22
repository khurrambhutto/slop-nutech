import assert from "node:assert/strict";
import { browserTest, gamePage } from "./browser.mjs";
import { round } from "../src/play/social.js";
import { friendlySpar } from "../src/play/punch.js";
import { Object3D, Vector3 } from "three";
import { companions } from "../src/characters/companions.js";

// All five friends should keep up with a sprint without snapping to the player.
for (const dt of [1 / 60, 0.052]) {
  const party = Array.from({ length: 5 }, () => ({
    root: new Object3D(),
    animate() {},
  }));
  const group = companions(
    () => true,
    () => 0,
    party,
  );
  const pos = new Vector3();
  for (const [i, f] of party.entries()) {
    f.root.position.set((i - 2) * 0.9, 0, 1.6);
    group.invite(f);
  }
  for (let t = 0; t < 10; t += dt) {
    const before = party.map((f) => f.root.position.clone());
    pos.z -= dt * 5.32;
    group.follow(dt, pos, 0, false);
    for (const [i, f] of party.entries()) {
      assert.ok(f.root.position.distanceTo(before[i]) <= 5.61 * dt);
      assert.ok(f.root.position.distanceTo(pos) < 6);
    }
  }
}

for (let i = 0; i < 3; i++) {
  assert.equal(round(i, i), 0);
  assert.equal(round(i, (i + 1) % 3), -1);
  assert.equal(round(i, (i + 2) % 3), 1);
}
const dummy = (z) => ({
  root: { position: { x: 0, y: 0, z }, rotation: { y: 0 }, visible: true },
  role: "walker",
  strike() {},
  react() {},
});
let tags = 0,
  clear = true;
const spar = friendlySpar(
  () => clear,
  { thump() {} },
  () => tags++,
);
const player = dummy(0),
  other = dummy(-0.85);
const sides = [];
other.strike = (_, side) => {
  if (sides.at(-1) !== side) sides.push(side);
};
function advance(n) {
  for (let i = 0; i < n; i++) spar.update(0.02, player);
}
for (const role of ["seated", "teacher", "speaker", "audience"]) {
  spar.answer({ ...other, role });
  advance(100);
}
spar.answer(other);
advance(43);
player.root.position.z = 0.5;
advance(1);
player.root.position.z = 0;
advance(75);
assert.equal(tags, 0);
spar.answer(other);
clear = false;
advance(10);
clear = true;
advance(60);
assert.equal(tags, 0);
spar.answer(other);
advance(60);
assert.equal(tags, 1);
spar.answer(other);
advance(150);
assert.equal(tags, 3);
assert.deepEqual(sides, [-1, 1, -1]);
player.root.position.z = 1;
advance(1);
assert.equal(other.countering, false);

await browserTest(async (browser, url) => {
  const { page, key, check, fast } = await gamePage(browser, url, {
    hook: true,
    width: 1152,
    height: 720,
  });
  page.on("pageerror", console.error);
  const shot = async (name) => {
    if (!process.env.SHOTS) return;
    await page.waitForTimeout(600);
    await page.screenshot({
      path: "screenshots/social-" + name + ".jpg",
      quality: 90,
    });
  };
  const choose = (name) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 5000 });
  const approach = async (name) => {
    await page.evaluate((name) => {
      const friend = game.walkers.people.find((f) => f.root.name === name);
      const p = game.player.root.position;
      p.copy(friend.home.position);
      p.z += 1.35;
    }, name);
    await page.waitForFunction(
      (name) =>
        !document.querySelector("#talk").hidden &&
        document.querySelector("#talk").innerText.includes(name),
      name,
      { timeout: 6000 },
    );
  };
  await approach("Saqib");
  await page.evaluate(() => {
    game.player.root.position.z -= 0.45;
  });
  await key("x");
  await page.waitForFunction(() =>
    game.walkers.people.some((f) => f.root.name === "Saqib" && f.countering),
  );
  await page.waitForFunction(() =>
    document.querySelector("#toast").textContent.includes("tagged you back"),
  );
  await page.waitForFunction(() => !game.player.reacting);
  await key("t");
  await page.locator("#chat").waitFor();
  await shot("opening");
  assert.equal(await page.locator("#chat input, #chat textarea").count(), 0);
  await choose("Find a friend");
  await choose("Ali");
  assert.match(await page.locator("#chatLog").innerText(), /Library/);
  await choose("Play a game");
  await page.evaluate(() => {
    const save = Math.random;
    Math.random = () => 0;
    const paper = document.querySelectorAll("#replies button")[1];
    paper.click();
    paper.click();
    Math.random = save;
  });
  assert.match(await page.locator("#cup").innerText(), /1\/6/);
  await choose("Back to actions");
  await choose("Follow me");
  await fast("Main Walkway", false);
  await page.waitForFunction(() =>
    game.walkers.people.some(
      (f) =>
        f.root.name === "Saqib" &&
        f.root.position.distanceTo(game.player.root.position) < 3,
    ),
  );
  await approach("Saqlain");
  await page.locator("#talk").click();
  await choose("Let’s get chai");
  await page.waitForFunction(
    () => document.querySelector("#location strong").textContent === "Café",
  );
  await shot("tea");
  const group = await page.evaluate(() => {
    const members = game.walkers.people.filter((p) => p.trail);
    return members.map(({ root }) => [
      root.name,
      root
        .getObjectByName("mixamorigHead")
        .getWorldPosition(root.position.clone()).y - root.position.y,
      root.visible,
    ]);
  });
  assert.deepEqual(group.map(([n]) => n).sort(), ["Saqib", "Saqlain"]);
  assert.ok(
    group.every(
      ([, height, visible]) => visible && height > 0.95 && height < 1.46,
    ),
  );
  await choose("Tea break");
  await choose("Let’s split it");
  await choose("Switch speaker");
  await choose("Saqib");
  assert.equal(await page.locator("#chatTitle").innerText(), "Saqib");
  await choose("Let’s go to the library");
  await page.waitForFunction(
    () => document.querySelector("#location strong").textContent === "Library",
  );
  await shot("library");
  await choose("Quiz me");
  await choose("Level 4");
  assert.match(await page.locator("#chatLog").innerText(), /You got it/);
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("portrait");
  assert.ok(
    await page
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  );
  await key("Escape");
  await shot("view");
  await key("e");
  await page.waitForFunction(() =>
    game.clear(game.player.root.position.x, game.player.root.position.z, 0.32),
  );
  await page.setViewportSize({ width: 1152, height: 720 });
  await key("g");
  await choose("Saqib · Stop following");
  const followers = () =>
    page.evaluate(() =>
      game.walkers.people.filter((p) => p.trail).map((p) => p.root.name),
    );
  assert.deepEqual(await followers(), ["Saqlain"]);
  await key("p");
  await choose("Main menu");
  await shot("home");
  await choose("Scenes");
  await shot("selector");
  await page.locator("#sceneList button").first().click();
  await page.waitForFunction(
    () =>
      game.walkers.people.filter((f) => f.trail && f.root.visible).length === 5,
  );
  await shot("project");
  assert.equal((await followers()).length, 5);
  assert.ok(
    await page.evaluate(() => game.scene.getObjectByName("laptop")?.visible),
  );
  await choose("Next");
  await choose("Next");
  await choose("Build a campus map");
  assert.match(await page.locator("#chatLog").innerText(), /pins/);
  for (let i = 0; i < 3; i++) await choose("Next");
  await choose("Replay");
  await key("Escape");
  assert.ok(await page.evaluate(() => !game.scene.getObjectByName("laptop")));
  assert.deepEqual(await followers(), ["Saqlain"]);
  await approach("Saqib");
  await key("t");
  await choose("Follow me");
  await page.locator("#followers").click();
  await choose("Stop everyone following");
  assert.deepEqual(await followers(), []);
  await key("p");
  await choose("Scenes");
  await page.locator("#sceneList button").last().click();
  await choose("Next");
  await choose("Exam lab");
  await choose("End scene");
  assert.deepEqual(await followers(), []);
  await key("c");
  await page.locator("#cast").waitFor();
  assert.equal(await page.locator(".cupWin").count(), 1);
  check();
  await page.close();
  const mobile = await gamePage(browser, url, {
    width: 844,
    height: 390,
    touch: true,
    hook: true,
  });
  const phone = mobile.page;
  await phone.evaluate(() => {
    const friend = game.walkers.people.find((p) => p.root.name === "Saqib");
    game.player.root.position.copy(friend.home.position);
    game.player.root.position.z += 1.4;
  });
  await phone.locator("#talk").tap();
  await phone.getByRole("button", { name: "Let’s get chai" }).tap();
  await phone.waitForFunction(
    () => document.querySelector("#location strong").textContent === "Café",
  );
  if (process.env.SHOTS)
    await phone.screenshot({ path: "screenshots/social-touch.jpg" });
  await phone.getByRole("button", { name: "Stand up", exact: true }).tap();
  await phone.waitForFunction(() => !document.querySelector("dialog").open);
  await phone.locator("#pause").tap();
  await phone.locator("#selectScene").tap();
  await phone.locator("#sceneList button").nth(1).tap();
  await phone.waitForFunction(
    () =>
      game.walkers.people.filter((f) => f.trail && f.root.visible).length === 5,
  );
  assert.ok(
    await phone.evaluate(() => game.scene.getObjectByName("cups")?.visible),
  );
  await phone.waitForTimeout(600);
  if (process.env.SHOTS)
    await phone.screenshot({ path: "screenshots/social-scene-touch.jpg" });
  await phone.getByRole("button", { name: "End scene" }).tap();
  mobile.check();
  console.log(
    "Student actions, Cup, followers, sparring and all three scenes passed.",
  );
});
