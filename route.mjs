import { browserTest, gamePage } from "./tests/browser.mjs";
import assert from "node:assert/strict";

await browserTest(async (browser, url) => {
  const { page, key, check } = await gamePage(browser, url, {
    hook: true,
    width: 1024,
    height: 640,
  });
  await page.evaluate(async () => {
    const raf = window.requestAnimationFrame.bind(window);
    let frame, now;
    window.requestAnimationFrame = (cb) => {
      if (cb.name === "tick") {
        frame = cb;
        return 1;
      }
      return raf(cb);
    };
    await new Promise((resolve) =>
      raf((t) => {
        now = t;
        resolve();
      }),
    );
    // Advance real controls, movement, collision, camera and interactions on
    // the same clock. Submit only the last frame in a burst to the GPU.
    const draw = game.renderer.render.bind(game.renderer);
    let render = true;
    game.renderer.render = (...args) => {
      if (render) draw(...args);
    };
    window.advance = (count, code, run = true) => {
      function emit(type, code) {
        if (code) window.dispatchEvent(new KeyboardEvent(type, { code }));
      }
      if (run && code) emit("keydown", "ShiftLeft");
      emit("keydown", code);
      for (let i = 0; i < count; i++) {
        render = i === count - 1;
        frame((now += 50));
      }
      emit("keyup", code);
      if (run && code) emit("keyup", "ShiftLeft");
    };
    window.report = () => {
      const p = game.player.root.position;
      return {
        x: +p.x.toFixed(2),
        z: +p.z.toFixed(2),
        u: +(p.x + 7).toFixed(2),
        d: +(-p.z - 128).toFixed(2),
        y: +game.floorY.toFixed(2),
        yaw: +game.yaw.toFixed(2),
        name: document.querySelector("#location strong").textContent,
        floor: document.getElementById("floorLabel").textContent,
        action:
          document.querySelector("#interact:not([hidden])")?.textContent || "",
      };
    };
  });
  async function step(code, count, run = true) {
    const state = await page.evaluate(
      ([code, count, run]) => {
        advance(count, code, run);
        advance(4);
        return report();
      },
      [code, count, run],
    );
    if (process.env.VERBOSE) console.log(code, count, JSON.stringify(state));
    return state;
  }
  async function go(name, selector = "#indoorPlaces") {
    await key("m");
    await page
      .locator(selector + " button")
      .filter({ hasText: name })
      .first()
      .click();
    return step("", 4);
  }
  async function moveTo(code, coordinate, goal) {
    const result = await page.evaluate(
      ([key, axis, target]) => {
        const read = () => game.player.root.position[axis];
        const dir = Math.sign(target - read());
        if (Math.abs(target - read()) > 0.04) {
          // Stay on walking speed for the last metre.
          for (let i = 0; i < 300; i++) {
            if ((target - read()) * dir < 0.063) break;
            const old = read();
            advance(1, key, Math.abs(target - read()) > 1.1);
            if (i > 8 && Math.abs(old - read()) < 0.00001) break;
          }
        }
        advance(6);
        return report();
      },
      [code, coordinate, goal],
    );
    if (process.env.VERBOSE) console.log(code, goal, JSON.stringify(result));
    assert.ok(
      Math.abs(result[coordinate] - goal) < 0.16,
      JSON.stringify(result) + " goal " + goal + " on " + coordinate,
    );
    return result;
  }
  const x = (key, to) => moveTo("Key" + key, "x", to);
  const z = (key, to) => moveTo("Key" + key, "z", to);
  await go("Atrium");
  // Exit through the café's courtyard door and return via the same steps.
  await z("W", -132.76);
  assert.equal((await x("A", -17.5)).name, "Café");
  await z("S", -129);
  await x("A", -23);
  await z("S", -123.58);
  await x("D", -17.5);
  assert.equal((await z("S", -121.36)).y, 2.5);
  const halfway = await x("D", -14.26);
  assert.ok(halfway.y > 1 && halfway.y < 1.5);
  assert.equal((await x("D", -10.7)).y, 0);
  assert.equal((await x("A", -17.5)).y, 2.5);
  await z("W", -123.58);
  const entrance = await x("A", -23);
  assert.equal(entrance.name, "Café");
  assert.equal(entrance.action, "");
  const shop = await x("A", -26.94);
  assert.equal(shop.name, "Café");
  assert.match(shop.action, /Pick up a snack/);
  await key("e");
  assert.equal(await page.locator("#toast").innerText(), "Picked up crisps");
  await x("D", -23);
  assert.equal((await z("W", -129)).name, "Café");
  await x("D", -17.5);
  await z("W", -132.76);
  assert.equal((await x("D", 3.09)).name, "Computer Lab");
  await x("A", -2.01);
  assert.equal((await z("W", -144.04)).name, "Upper Gallery");
  assert.equal((await z("S", -133.02)).name, "Atrium");
  await x("A", -5.71);
  assert.match((await z("W", -139.33)).action, /lift floor/);
  const ride = async (floor) => {
    await key("e");
    const opt = page.locator('#liftStops button[data-floor="' + floor + '"]');
    await opt.click({ timeout: 2400 });
    return step("", 98);
  };
  assert.match((await ride(4)).floor, /Level 4/);
  await z("W", -136.61);
  assert.equal((await x("A", 2.48)).name, "Exam Lab 401");
  await x("D", -5.71);
  await z("S", -139.35);
  assert.equal((await ride(6)).name, "Library");
  await z("W", -133.24);
  await x("D", -24.77);
  assert.match((await z("S", -137.14)).action, /level 7/);
  await key("e");
  assert.equal((await step("", 109)).name, "Reading Room");
  await key("e");
  assert.equal((await step("", 109)).name, "Library");
  await go("Atrium");
  await x("A", -8.29);
  await z("W", -139.24);
  assert.equal((await ride(7)).name, "Reading Room");
  assert.equal((await ride(1)).name, "Upper Gallery");
  assert.equal((await ride(0)).name, "Atrium");
  await z("W", -131.8);
  await x("A", -7);
  assert.equal((await z("W", -117.6)).name, "Academic Block");
  console.log(
    "Walked across the café, teaching lab, stairs, lifts, exam hall and both library levels.",
  );
  // Enter either way, try the stage, pass the gallery and leave on the main walk.
  await go("Auditorium Steps", "#places");
  await x("W", -29);
  await z("D", -71.27);
  assert.equal((await x("W", -19.12)).name, "Auditorium");
  await z("A", -77);
  await x("W", -2.01);
  await key("e");
  assert.equal(await page.locator("#toast").innerText(), "Annual convocation");
  await z("D", -68.32);
  assert.equal((await x("W", 1.45)).name, "Stage");
  await x("S", -2.04);
  await z("D", -64.56);
  assert.equal((await x("W", 9.54)).name, "Admin Gallery");
  await z("A", -77);
  assert.equal((await x("W", 40.62)).name, "Admin Lobby");
  assert.equal((await x("W", 54.79)).name, "Admin Block");
  check();
  console.log(
    "Walked through both Admin Block entrances, the hall, stage and gallery.",
  );
});
