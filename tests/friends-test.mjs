import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { browserTest } from "./browser.mjs";
import assert from "node:assert/strict";
import { NodeIO } from "@gltf-transform/core";
const names = ["Khurram", "Saqlain", "Ali", "Anas", "Sami", "Saqib"];
for (const name of names) {
  const doc = await new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .read("public/friends/" + name + ".glb");
  const r = doc.getRoot();
  assert(
    r
      .listTextures()
      .every((t) => /^(m025_|Procedural|Fabric|Cloth)/i.test(t.getName())),
  );
  assert.equal(r.listSkins().length, 1);
  const jointCount = r.listSkins()[0].listJoints().length;
  for (const m of r.listMeshes())
    for (const p of m.listPrimitives()) {
      for (const a of p.listAttributes())
        assert(a.getArray().every(Number.isFinite));

      assert(
        p
          .getAttribute("JOINTS_0")
          .getArray()
          .every((k) => k < jointCount),
      );
      const n = p.getAttribute("POSITION").getCount();
      assert(p.listAttributes().every((attr) => attr.getCount() === n));
      assert(
        p
          .getIndices()
          .getArray()
          .every((k) => k < n),
      );
      const w = p.getAttribute("WEIGHTS_0");
      const weights = w.getArray();
      const sum = w.getNormalized() ? 65535 : 1;
      for (let i = 0; i < weights.length; i += 4)
        assert(
          Math.abs(
            weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3] - sum,
          ) < 0.001,
        );
    }
  console.log(
    name,
    r
      .listMeshes()
      .reduce(
        (n, m) =>
          n +
          m
            .listPrimitives()
            .reduce((a, p) => a + p.getIndices().getCount() / 3, 0),
        0,
      ),
    "triangles, game and procedural materials",
  );
}
await browserTest(async (browser, url) => {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 720 },
  });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.stack));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 300));
  });
  await page.route(/\/main.js(?:\?.*)?$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        "\nwindow.check={get player(){return player},friends,walkers,teleport,interior,clear,scene,terrain,move,openPicker,keys,get first(){return first}}",
    });
  });
  await page.goto(url);
  await page.locator("#changeCharacter").click({timeout:60000});
  await page.waitForSelector("#playAs", { timeout: 60000 });
  assert.equal(
    await page.locator("#roster [aria-pressed=true] b").textContent(),
    names[0],
  );
  assert.equal(
    await page.locator("#lineupLink").getAttribute("href"),
    "./lineup.html",
  );
  for (const label of ["Run", "Idle", "Walk"]) {
    await page.click("#gait");
    assert.equal(await page.locator("#gait").textContent(), label);
    assert.equal(await page.locator("#zoomActor").textContent(), "Close-up");
  }
  await page.click("#zoomActor");
  const checks = await page.evaluate(() =>
    check.friends.map((f) => {
      let {
        position: { x, y, z },
        level,
      } = f.home;
      return [
        f.root.name,
        level
          ? check.interior.pass(x + 7, -128 - z, y, 0.28)
          : check.clear(x, z, 0.28),
        x,
        y,
        z,
      ];
    }),
  );
  console.log(checks);
  for (const [i, name] of names.entries()) {
    if (i) await page.keyboard.press("c");
    await page.locator("#roster button").nth(i).click();
    const start = await page.evaluate(() =>
      check.player.root.position.toArray(),
    );
    await page.click("#playAs");
    await page.waitForFunction(
      (n) => check.player.root.name === n && check.player.root.visible,
      name,
    );
    const result = await page.evaluate(() => {
      const { player, walkers, friends, scene, keys, move } = check;
      const npcs = walkers.people.filter((o) => friends.includes(o));
      const { x, y, z } = player.root.position;
      keys.add("KeyW");
      for (let i = 0; i < 8; i++) move(1 / 60);
      keys.delete("KeyW");
      return {
        npcs: npcs.map((n) => n.root.name),
        start: [x, y, z],
        distance: Math.hypot(
          player.root.position.x - x,
          player.root.position.z - z,
        ),
        inScene: scene.children.filter((o) => friends.some((f) => f.root === o))
          .length,
        atHome: npcs.every(
          (f) => f.root.position.distanceTo(f.home.position) < 0.01,
        ),
      };
    });
    assert.equal(result.inScene, 6);
    assert.equal(result.npcs.length, 5);
    assert.deepEqual(
      result.npcs.sort(),
      names.filter((n) => n !== name).sort(),
    );
    assert(result.distance > 0.01);
    assert(result.atHome);
    assert(Math.hypot(...start.map((v, i) => v - result.start[i])) < 0.1);
    console.log(name, "can walk, 5 unique NPCs at home");
  }
  await page.keyboard.press("v");
  assert(await page.evaluate(() => check.first));
  await page.click("#character");
  await page.locator("#roster button").nth(0).click();
  await page.click("#playAs");
  assert(
    await page.evaluate(
      () =>
        check.first &&
        check.player.root.name === "Khurram" &&
        !check.player.root.visible,
    ),
  );
  await page.keyboard.press("v");
  await page.click("#pause");
  await page.click("#changeCharacter");
  await page.locator("#roster button").nth(5).click();
  await page.click("#playAs");
  for (const [idx, name] of [
    [16, "Ali"],
    [17, "Sami"],
    [8, "Anas"],
    [1, "Saqlain"],
    [3, "Khurram"],
  ]) {
    await page.evaluate((i) => check.teleport(i), idx);
    await page.waitForFunction(
      (n) => check.friends.find((f) => f.root.name === n).root.visible,
      name,
      { timeout: 8000 },
    );
    await page.waitForFunction(
      (n) => {
        const { scene, friends } = check;
        const spot = friends.find((f) => f.root.name === n).home.position;
        const contacts = scene.children.filter(
          (o) => o.name === "Friend contact",
        );
        return (
          contacts.length === 5 &&
          contacts.some((o) => o.visible && o.position.distanceTo(spot) < 0.06)
        );
      },
      name,
      { timeout: 8000 },
    );
    console.log(name, "visible after travel with contact shadow");
  }
  console.log("errors", errors.slice(0, 3));
  assert.equal(errors.length, 0);
  assert(checks.every((c) => c[1]));
  // Sprint directly at Khurram from two metres away, aligned to the
  // Academic Block camera. Use the actual movement and wall checks.
  const gap = await page.evaluate(() => {
    const { player, friends, keys, move, teleport, walkers } = check;
    teleport(3);
    const p = player.root.position;
    const home = friends[0].home.position;
    const yaw = player.root.rotation.y;
    p.set(home.x + 2 * Math.sin(yaw), home.y, home.z + 2 * Math.cos(yaw));
    walkers(0, 0, p, null);
    keys.add("KeyW");
    keys.add("ShiftLeft");
    for (let i = 0; i < 14; i++) move(0.052);
    keys.clear();
    return (p.x - home.x) * Math.sin(yaw) + (p.z - home.z) * Math.cos(yaw);
  });
  assert.ok(gap > 0.63 && gap < 0.65, "Sprinting must stop at a friend");
});
