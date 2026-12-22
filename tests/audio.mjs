import assert from "node:assert/strict";
import { browserTest } from "./browser.mjs";

await browserTest(async (browser, url) => {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (["warning", "error"].includes(message.type()))
      errors.push(message.text());
  });
  // Exercise the actual game mix without WebGL or NPCs masking the sounds.
  await page.route(url, (route) =>
    route.fulfill({ contentType: "text/html", body: "<button>Start</button>" }),
  );
  await page.goto(url);
  await page.evaluate(async () => {
    const { createAudio } = await import("/src/engine/audio.js");
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dest, ...args) {
      if (dest === this.context.destination) {
        window.meter = this.context.createAnalyser();
        meter.fftSize = 8192;
        connect.call(this, meter);
      }
      return connect.call(this, dest, ...args);
    };
    const start = AudioBufferSourceNode.prototype.start;
    window.shots = 0;
    window.slots = [];
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop) shots++;
      if (!this.loop && args.length === 3) {
        slots.push({
          offset: args[1],
          duration: args[2],
          length: this.buffer.duration,
        });
      }
      return start.apply(this, args);
    };
    window.sound = createAudio();
    document.querySelector("button").onclick = () => sound.setMuted(false);
  });
  await page.click("button");
  const levels = await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const data = new Float32Array(meter.fftSize);
    async function peak(ms) {
      let max = 0;
      do {
        await wait(50);
        meter.getFloatTimeDomainData(data);
        for (const sample of data) max = Math.max(max, Math.abs(sample));
        ms -= 50;
      } while (ms > 0);
      return max;
    }
    // The audio graph is built incrementally. Wait for a playable effect.
    for (let i = 0; i < 100 && !shots; i++) {
      sound.click();
      await wait(100);
    }
    if (!shots) throw new Error("Audio failed to initialize");
    await wait(1200);
    const result = {};
    // Each material has five walk takes, five runs and two landings.
    function checkTake(action, first, count, width) {
      slots.length = 0;
      action();
      const slot = slots[0];
      if (
        !slot ||
        slot.offset < first * width - 0.001 ||
        slot.offset >= (first + count) * width - 0.001 ||
        slot.offset + slot.duration > slot.length ||
        Math.abs(slot.duration - (width - 0.01)) > 0.001
      ) {
        throw new Error(
          "Wrong recording for slot group " +
            first +
            " " +
            JSON.stringify(slot),
        );
      }
    }
    const materials = [
      "paving",
      "stone",
      "grass",
      "tile",
      "carpet",
      "stair",
      "metal",
    ];
    for (const [index, surface] of materials.entries()) {
      const first = index * 12;
      checkTake(() => sound.step(surface, 2.3, false), first, 5, 0.3);
      result[surface] = await peak(400);
      checkTake(() => sound.step(surface, 5.8, false), first + 5, 5, 0.3);
      result[surface + " sprint"] = await peak(400);
      checkTake(() => sound.land(surface, 6), first + 10, 2, 0.3);
      result[surface + " landing"] = await peak(450);
    }
    checkTake(() => sound.jump("grass"), 29, 5, 0.3);
    result.jump = await peak(450);
    for (const kind of ["jab", "cross", "hook", "uppercut"]) {
      sound.swing(kind, -1);
      await wait(90);
      const first = kind === "jab" ? 0 : kind === "cross" ? 4 : 8;
      checkTake(() => sound.thump(kind, -1), first, 4, 0.5);
      result[kind] = await peak(450);
    }
    sound.setMuted(true);
    await wait(500);
    result.suspended = meter.context.state === "suspended";
    sound.setMuted(false);
    await wait(600);
    result.resumed = meter.context.state === "running";
    return result;
  });
  console.log(levels);
  assert.deepEqual(errors, []);
  assert.ok(levels.suspended && levels.resumed);
  for (const [name, peak] of Object.entries(levels)) {
    if (typeof peak === "number")
      assert.ok(peak > 0.025 && peak < 1, name + " peak " + peak);
  }
});
