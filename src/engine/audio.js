import { DefaultLoadingManager } from "three";
import { base as BASE, level as LEVEL, floorAt } from "../indoors/floors";
import { gate as entranceGate, groundHeight } from "../outdoors/layout";
import { stations } from "../indoors/exam";

// Recordings and procedural effects share the same room and occlusion buses.
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (v, a, b) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const white = () => Math.random() * 2 - 1;

// Interior coordinates use the same axes as the academic floor plans.
const world = (x, d, floor = 0, h = 1.2) => [
  x - 7,
  BASE + floor * LEVEL + h,
  -128 - d,
];

// ---------------------------------------------------------------- offline DSP
function filter(type, f, q, sr) {
  const w = (TAU * Math.min(f, sr * 0.45)) / sr,
    c = Math.cos(w),
    al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === "lp") ((b0 = (1 - c) / 2), (b1 = 1 - c), (b2 = b0));
  else if (type === "hp") ((b0 = (1 + c) / 2), (b1 = -(1 + c)), (b2 = b0));
  else ((b0 = al), (b1 = 0), (b2 = -al));
  const a0 = 1 + al,
    a1 = (-2 * c) / a0,
    a2 = (1 - al) / a0;
  ((b0 /= a0), (b1 /= a0), (b2 /= a0));
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    ((x2 = x1), (x1 = x), (y2 = y1), (y1 = y));
    return y;
  };
}
function normalise(b, peak = 1) {
  let m = 0;
  for (const v of b) m = Math.max(m, Math.abs(v));
  if (m > 0) for (let i = 0; i < b.length; i++) b[i] *= peak / m;
  return b;
}
function add(out, b, at, amp) {
  for (let i = 0; i < b.length && at + i < out.length; i++)
    out[at + i] += b[i] * amp;
}
function render(sr, seconds, fn) {
  const b = new Float32Array(Math.max(1, Math.floor(sr * seconds)));
  for (let i = 0; i < b.length; i++) b[i] = fn(i / sr, i);
  return b;
}
// Low body resonance of a foot landing: a falling sine.
function thump(sr, f0, decay) {
  let ph = 0;
  return render(sr, decay * 6, (t) => {
    ph += (TAU * f0 * (0.55 + 0.45 * Math.exp(-t / 0.018))) / sr;
    return Math.sin(ph) * Math.exp(-t / decay) * Math.min(1, t / 0.0015);
  });
}
function click(sr, f, q, decay) {
  const bp = filter("bp", f, q, sr);
  return normalise(
    render(
      sr,
      decay * 7,
      (t) => bp(white()) * Math.exp(-t / decay) * Math.min(1, t / 0.0006),
    ),
  );
}
// Inharmonic ring of a hard or hollow floor.
function ring(sr, f, decay) {
  return normalise(
    render(
      sr,
      decay * 6,
      (t) =>
        Math.min(1, t / 0.0005) *
        (Math.sin(TAU * f * t) * Math.exp(-t / decay) +
          0.5 * Math.sin(TAU * f * 1.52 * t) * Math.exp(-t / (decay * 0.6)) +
          0.25 * Math.sin(TAU * f * 2.31 * t) * Math.exp(-t / (decay * 0.4))),
    ),
  );
}
// Sand, grit and grass blades: sparse micro-impulses.
function grit(sr, rate, hp, len) {
  const h = filter("hp", hp, 0.7, sr),
    b = filter("bp", hp * 1.8, 0.9, sr);
  return normalise(
    render(sr, len * 1.3, (t) => {
      const env = Math.exp(-t / (len * 0.35));
      const imp = Math.random() < (rate / sr) * env * 3 ? white() : 0;
      return b(h(imp + white() * 0.04 * env));
    }),
  );
}
function scuff(sr, f, q, len) {
  const bp = filter("bp", f, q, sr);
  return normalise(
    render(sr, len, (t) => {
      const u = t / len;
      return bp(white()) * (u < 0.15 ? u / 0.15 : Math.exp(-(u - 0.15) * 4.5));
    }),
  );
}

// Footstep recipes. body [Hz, amp, decay], heel [Hz, Q, amp, decay],
// grit [impulses/s, Hz, amp, length], scuff [Hz, Q, amp, length], ring [Hz, amp, decay].
const SURFACES = {
  paving: {
    body: [88, 0.55, 0.05],
    heel: [2100, 0.9, 0.6, 0.011],
    grit: [700, 2600, 0.22, 0.1],
    scuff: [3000, 0.8, 0.14, 0.09],
    lp: 9500,
    gain: 0.5,
  },
  stone: {
    body: [100, 0.5, 0.04],
    heel: [2600, 1.2, 0.75, 0.008],
    grit: [420, 3200, 0.14, 0.07],
    scuff: [3600, 1, 0.1, 0.07],
    lp: 12000,
    gain: 0.5,
  },
  grass: {
    body: [68, 0.32, 0.07],
    heel: [1000, 0.6, 0.16, 0.03],
    grit: [3200, 1500, 0.5, 0.22],
    scuff: [1500, 0.6, 0.34, 0.2],
    lp: 6500,
    gain: 0.5,
  },
  tile: {
    body: [125, 0.42, 0.035],
    heel: [2900, 2.4, 0.95, 0.006],
    grit: [160, 4800, 0.05, 0.05],
    scuff: [4300, 1.4, 0.08, 0.05],
    ring: [1700, 0.1, 0.05],
    lp: 15000,
    gain: 0.42,
  },
  carpet: {
    body: [72, 0.75, 0.07],
    heel: [650, 0.7, 0.3, 0.03],
    scuff: [950, 0.5, 0.45, 0.14],
    lp: 1500,
    gain: 0.4,
  },
  stair: {
    body: [112, 0.85, 0.05],
    heel: [2500, 1.8, 0.85, 0.007],
    grit: [200, 4200, 0.06, 0.05],
    scuff: [3800, 1.2, 0.08, 0.05],
    ring: [780, 0.16, 0.08],
    lp: 13000,
    gain: 0.5,
  },
  metal: {
    body: [96, 0.7, 0.05],
    heel: [1500, 1.2, 0.55, 0.014],
    scuff: [2200, 1, 0.1, 0.06],
    ring: [540, 0.3, 0.13],
    lp: 7500,
    gain: 0.45,
  },
};
// Recorded footsteps in art/audio/steps.mp3, built from congusbongus's
// "Footsteps on different surfaces" pack. Each surface has five walk, five run
// and two landing takes in fixed slots, then rubber-sole squeaks. The recipes
// above only play if the file fails to load.
const STEP_SLOT = 0.3,
  STEP_ORDER = ["paving", "stone", "grass", "tile", "carpet", "stair", "metal"],
  STEP_TAKES = { walk: [0, 5], run: [5, 5], land: [10, 2] },
  STEP_SQUEAKS = [STEP_ORDER.length * 12, 3];
// Level per surface, and the low-pass that softens NPCs' lighter shoes.
const STEP_MIX = {
  paving: { gain: 0.5, npc: 3600 },
  stone: { gain: 0.47, npc: 4200 },
  grass: { gain: 0.42, npc: 5000 },
  tile: { gain: 0.44, npc: 4200 },
  carpet: { gain: 0.36, npc: 1800 },
  stair: { gain: 0.5, npc: 3800 },
  metal: { gain: 0.42, npc: 3400 },
};
function renderStep(sr, p, heavy) {
  const out = new Float32Array(Math.floor(sr * 0.4)),
    k = heavy ? 1.4 : 1;
  // Heel then toe, closer together and harder when running.
  const strikes = [
    [rnd(0.002, 0.006), 1],
    heavy
      ? [rnd(0.026, 0.042), rnd(0.55, 0.85)]
      : [rnd(0.05, 0.09), rnd(0.3, 0.55)],
  ];
  for (const [t0, a] of strikes) {
    const at = Math.floor(t0 * sr);
    add(
      out,
      thump(sr, p.body[0] * rnd(0.85, 1.15), p.body[2]),
      at,
      p.body[1] * a * k,
    );
    add(
      out,
      click(
        sr,
        p.heel[0] * rnd(0.8, 1.25),
        p.heel[1],
        p.heel[3] * rnd(0.8, 1.3),
      ),
      at,
      p.heel[2] * a * (heavy ? 1.2 : 1),
    );
    if (p.ring)
      add(
        out,
        ring(sr, p.ring[0] * rnd(0.92, 1.08), p.ring[2]),
        at,
        p.ring[1] * a * k,
      );
  }
  if (p.grit)
    add(
      out,
      grit(sr, p.grit[0] * (heavy ? 1.4 : 1), p.grit[1], p.grit[3]),
      Math.floor(sr * 0.004),
      p.grit[2] * k,
    );
  add(
    out,
    scuff(
      sr,
      p.scuff[0] * rnd(0.85, 1.2),
      p.scuff[1],
      p.scuff[3] * (heavy ? 0.8 : 1),
    ),
    Math.floor(sr * rnd(0.008, 0.02)),
    p.scuff[2] * (heavy ? 1.3 : 1),
  );
  const lp = filter("lp", p.lp, 0.7, sr);
  for (let i = 0; i < out.length; i++)
    out[i] = lp(out[i]) * Math.min(1, (out.length - i) / (sr * 0.02));
  return normalise(out, 0.9);
}
// Rubber sole squeak on polished terrazzo.
function renderSqueak(sr) {
  const len = rnd(0.06, 0.13),
    f0 = rnd(1700, 2500),
    wob = rnd(60, 110);
  let ph = 0;
  const hp = filter("hp", 900, 0.7, sr);
  return normalise(
    render(sr, len, (t) => {
      const u = t / len;
      ph += (TAU * f0 * (1 + 0.12 * Math.sin(TAU * 7 * t) + 0.25 * u)) / sr;
      const stick = 0.65 + 0.35 * Math.sign(Math.sin(TAU * wob * t));
      return (
        hp(Math.tanh(2.5 * Math.sin(ph)) * stick) * Math.sin(Math.PI * u) ** 0.5
      );
    }),
    0.8,
  );
}
// Clothing brushing between steps: soft swells of fabric swish with random
// crackle grains where folds rub, denser where the swish is loudest.
function renderCloth(sr, len = 0.28, grains = 110) {
  const body = filter("bp", rnd(800, 1500), 0.6, sr),
    fizz = filter("bp", rnd(2800, 4800), 0.9, sr),
    hp = filter("hp", 380, 0.7, sr),
    decay = Math.exp(-1 / (sr * rnd(0.002, 0.005)));
  const swells = [...Array(2 + Math.floor(Math.random() * 3))].map(() => [
    rnd(0.12, 0.75) * len,
    rnd(0.02, 0.08) * (len / 0.28),
    rnd(0.35, 1),
  ]);
  let grain = 0;
  return normalise(
    render(sr, len, (t) => {
      let env = 0;
      for (const [c, w, a] of swells)
        env += a * Math.exp(-(((t - c) / w) ** 2));
      if (Math.random() < (grains * env) / sr) grain = rnd(0.4, 1);
      grain *= decay;
      const x = white();
      return hp(body(x) * env * 0.7 + fizz(x) * grain * (0.3 + env));
    }),
  );
}
// Unvoiced breath: two randomised mouth formants, a little throat rasp and
// air hiss. Harder breaths are shorter, brighter and rougher.
function renderBreath(sr, inhale, effort = 0.5) {
  const len =
    (inhale ? rnd(0.34, 0.52) : rnd(0.26, 0.42)) * (1.15 - effort * 0.35);
  const f1 = inhale ? rnd(1100, 1600) : rnd(650, 1100),
    a = filter("bp", f1, rnd(1.4, 2.2), sr),
    b = filter("bp", f1 * rnd(1.9, 2.5), rnd(2, 3), sr),
    hiss = filter("hp", inhale ? 3800 : 2600, 0.7, sr),
    hp = filter("hp", 220, 0.7, sr),
    mouth = filter("lp", 4500 + effort * 3000, 0.7, sr),
    rasp = filter("lp", 35, 0.7, sr),
    tilt = rnd(1.1, 1.8);
  return normalise(
    render(sr, len, (t) => {
      const u = t / len;
      const env = inhale
        ? Math.sin(Math.PI * u ** 0.85) ** 1.3
        : u < 0.07
          ? u / 0.07
          : (1 - u) ** tilt;
      const x = white(),
        rough = 1 + clamp(rasp(white()) * 9 * (0.3 + effort), -0.7, 0.7);
      return (
        hp(mouth(a(x) + 0.55 * b(x) + (0.25 + effort * 0.2) * hiss(x))) *
        env *
        rough
      );
    }),
  );
}
function renderKey(sr, space) {
  const t1 = rnd(0.009, 0.016);
  const out = new Float32Array(Math.floor(sr * 0.06));
  add(out, click(sr, rnd(2600, 4200), 1.4, 0.0016), 0, 1);
  add(out, thump(sr, space ? 170 : rnd(240, 330), 0.008), 0, 0.5);
  add(
    out,
    click(sr, rnd(1800, 2600), 1.2, 0.002),
    Math.floor(t1 * sr),
    rnd(0.4, 0.8),
  );
  return normalise(out, 0.9);
}
function renderPage(sr) {
  const len = rnd(0.35, 0.55),
    f0 = rnd(600, 900);
  const lp = filter("lp", 7000, 0.7, sr);
  const crinkle = filter("hp", 2500, 0.7, sr);
  let bp = filter("bp", f0, 1.1, sr);
  return normalise(
    render(sr, len, (t, i) => {
      const u = t / len;
      if (i % 64 === 0) bp = filter("bp", f0 + 2400 * u, 1.1, sr);
      const env = Math.sin(Math.PI * u) ** 1.2;
      const crack = Math.random() < 0.004 * env ? white() * 4 : 0;
      return lp(bp(white()) * env + crinkle(crack));
    }),
  );
}
function renderBookSlide(sr) {
  const len = rnd(0.3, 0.45),
    bp = filter("bp", 650, 1.3, sr);
  return normalise(
    render(
      sr,
      len,
      (t) =>
        bp(white()) *
        (0.4 + 0.6 * Math.random() ** 3) *
        Math.sin(Math.PI * (t / len)) ** 0.8,
    ),
  );
}
// A chair creak: stick-slip impulses exciting two wooden resonances.
function renderCreak(sr) {
  const len = rnd(0.25, 0.55),
    r1 = filter("bp", rnd(450, 700), 14, sr),
    r2 = filter("bp", rnd(1100, 1500), 16, sr);
  let next = 0;
  return normalise(
    render(sr, len, (t) => {
      const u = t / len;
      let x = 0;
      if (t >= next) {
        x = 1;
        next = t + 1 / (25 + 45 * Math.sin(Math.PI * u) + rnd(-4, 4));
      }
      return (r1(x) + 0.6 * r2(x)) * Math.sin(Math.PI * u) ** 0.4;
    }),
  );
}
function renderTick(sr, tock) {
  const out = new Float32Array(Math.floor(sr * 0.08));
  add(out, click(sr, tock ? 2400 : 3100, 3, 0.002), 0, 1);
  add(out, ring(sr, tock ? 1250 : 1480, 0.012), 0, 0.25);
  return normalise(out, 0.8);
}

// Reverb impulse responses: decaying noise that darkens over time, plus early
// reflections. Each one-pole stage is level-compensated so only colour changes.
function impulse(
  ctx,
  { length, decay, bright, dark, pre, diffuse = 1, early = [] },
) {
  const sr = ctx.sampleRate,
    n = Math.floor(sr * length),
    buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const fall = Math.exp(-6.9 / decay / sr);
    let y = 0,
      level = diffuse,
      a = 0,
      comp = 1;
    for (let i = 0; i < n; i++) {
      if (i % 64 === 0) {
        // Filter colour changes slowly, so update it once per block.
        const t = i / sr,
          fc = bright * (dark / bright) ** (t / length);
        a = Math.exp((-TAU * fc) / sr);
        comp = Math.sqrt((1 + a) / (1 - a)) * ramp(t, pre, pre + 0.03);
      }
      y = (1 - a) * white() * level * comp + a * y;
      level *= fall;
      d[i] = y;
    }
    for (const [time, gain] of early) {
      const at = Math.floor((time * rnd(0.96, 1.04) + (ch ? 0.0023 : 0)) * sr);
      for (let j = 0; j < 40 && at + j < n; j++)
        d[at + j] += white() * gain * Math.exp(-j / 9);
    }
  }
  return buf;
}
function noiseBuffer(ctx, kind, seconds = 6) {
  const sr = ctx.sampleRate,
    fade = Math.floor(sr * 0.25),
    n = Math.floor(sr * seconds),
    buf = ctx.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = new Float32Array(n + fade);
    let b0 = 0,
      b1 = 0,
      b2 = 0,
      b3 = 0,
      b4 = 0,
      b5 = 0,
      b6 = 0,
      last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = white();
      if (kind === "pink") {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      } else if (kind === "brown") {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w * 0.5;
    }
    // Crossfade the overhang into the start so the loop point is seamless.
    for (let i = 0; i < fade; i++) {
      const g = i / fade;
      d[i] = d[i] * g + d[n + i] * (1 - g);
    }
    buf.getChannelData(ch).set(d.subarray(0, n));
  }
  return buf;
}

// Groups of students along the main walk, from the entrance out across the plaza.
const OUTDOOR_TALK = [
  [-4, 1.5, -104],
  [6, 1.5, -108.5],
  [-9, 1.5, -31],
  [3, 1.5, 14],
].map(([x, y, z]) => [x, y + groundHeight(x, z), z]);
// Indoor chatter on the ground floor and the first-floor gallery.
const INDOOR_TALK = [
  world(-4.85, 6.73, 0, 1.55),
  world(-13.8, 8, 0, 1.4),
  world(-3, 1.6, 1, 1.55),
];
const LAB = world(15.5, 9, 0, 1);
const CLASSROOM_PROJECTOR = world(19, 9, 1, 2.6);
const CLOCK = world(-22.5, 9, 7, 2.7);
const ENTRANCE = world(0, 0, 0, 1.4);

export function createAudio() {
  let ctx = null,
    built = false,
    muted = true,
    paused = false;
  let master, muffle, dry, foley, outdoorBus, occlusion, occlusionLP, indoorBus;
  const verbs = {},
    sends = {},
    banks = {},
    buffers = {},
    beds = {};
  const listener = { x: 0, y: 0, z: 0 };
  let lastStep = {},
    side = 1,
    stamina = 0,
    nextBreath = 0,
    inhale = true;
  const timers = {
    bird: 2,
    car: 3,
    plane: 70,
    typing: 1,
    library: 5,
    tick: 0,
    slow: 0,
    gust: 0,
  };
  const memory = {
    door: 0,
    doorDir: 0,
    lifts: [],
    ride: null,
    rideTravel: 0,
    screens: true,
    projector: true,
  };
  const walkers = new Map();
  let env = "outdoor";

  async function loadRecording(name) {
    const url = DefaultLoadingManager.resolveURL("/art/audio/" + name);
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load " + name);
    return ctx.decodeAudioData(await response.arrayBuffer());
  }

  let output,
    volume = 1;
  let impacts,
    lastImpact = -1;
  // ------------------------------------------------------------- set up graph
  function init() {
    ctx = new AudioContext({ latencyHint: "interactive" });
    loadRecording("impacts.mp3")
      .then((audio) => (impacts = audio))
      .catch((error) => console.warn("Using fallback impact sound", error));
    loadRecording("steps.mp3")
      .then((audio) => (steps = audio))
      .catch((error) => console.warn("Using synthesised footsteps", error));
    const sr = ctx.sampleRate;
    master = new GainNode(ctx, { gain: 0 });
    muffle = new BiquadFilterNode(ctx, {
      type: "lowpass",
      frequency: 20000,
      Q: 0.5,
    });
    const glue = new DynamicsCompressorNode(ctx, {
      threshold: -20,
      knee: 12,
      ratio: 2.5,
      attack: 0.01,
      release: 0.25,
    });
    const limiter = new DynamicsCompressorNode(ctx, {
      threshold: -3,
      knee: 0,
      ratio: 20,
      attack: 0.001,
      release: 0.1,
    });
    output = new GainNode(ctx, { gain: volume });
    master
      .connect(muffle)
      .connect(glue)
      .connect(limiter)
      .connect(output)
      .connect(ctx.destination);
    dry = new GainNode(ctx);
    dry.connect(master);
    foley = new GainNode(ctx, { gain: 1 });
    foley.connect(dry);
    occlusionLP = new BiquadFilterNode(ctx, {
      type: "lowpass",
      frequency: 20000,
      Q: 0.4,
    });
    occlusion = new GainNode(ctx);
    occlusionLP.connect(occlusion).connect(master);
    outdoorBus = new GainNode(ctx);
    outdoorBus.connect(occlusionLP);
    indoorBus = new GainNode(ctx, { gain: 0 });
    indoorBus.connect(dry);

    const rooms = {
      // Sparse slap-back from the buildings around the plaza.
      outdoor: {
        length: 1.4,
        decay: 0.9,
        bright: 6000,
        dark: 1200,
        pre: 0.02,
        diffuse: 0.22,
        early: [
          [0.038, 0.5],
          [0.071, 0.35],
          [0.112, 0.4],
          [0.168, 0.3],
          [0.236, 0.22],
          [0.33, 0.16],
          [0.47, 0.1],
        ],
      },
      // Atrium and gallery: marble, glass and a double-height void.
      hall: {
        length: 3.4,
        decay: 2.7,
        bright: 9000,
        dark: 1400,
        pre: 0.018,
        early: [
          [0.011, 0.6],
          [0.019, 0.5],
          [0.027, 0.45],
          [0.041, 0.4],
          [0.056, 0.3],
          [0.083, 0.2],
        ],
      },
      room: {
        length: 1.2,
        decay: 0.75,
        bright: 7000,
        dark: 1800,
        pre: 0.006,
        early: [
          [0.005, 0.6],
          [0.009, 0.5],
          [0.014, 0.4],
          [0.021, 0.3],
        ],
      },
      // Library and reading room: carpet and books soak everything up.
      soft: {
        length: 0.8,
        decay: 0.42,
        bright: 3500,
        dark: 900,
        pre: 0.004,
        early: [
          [0.004, 0.4],
          [0.008, 0.3],
        ],
      },
    };
    // Synthesis runs in short slices so turning sound on never stalls a frame.
    const jobs = [];
    for (const kind of ["white", "pink", "brown"])
      jobs.push(() => (buffers[kind] = noiseBuffer(ctx, kind)));
    for (const [name, spec] of Object.entries(rooms))
      jobs.push(() => {
        verbs[name] = new ConvolverNode(ctx, { buffer: impulse(ctx, spec) });
        sends[name] = new GainNode(ctx, { gain: 0 });
        dry.connect(sends[name]).connect(verbs[name]);
        verbs[name].connect(name === "outdoor" ? occlusionLP : master);
      });
    jobs.push(() =>
      outdoorBus
        .connect(new GainNode(ctx, { gain: 0.3 }))
        .connect(verbs.outdoor),
    );
    for (const [name, p] of Object.entries(SURFACES)) {
      banks[name] = { walk: [], heavy: [] };
      for (let i = 0; i < 11; i++)
        jobs.push(() =>
          banks[name][i < 6 ? "walk" : "heavy"].push(
            toBuffer(renderStep(sr, p, i >= 6)),
          ),
        );
    }
    const many = (key, n, fn) => {
      buffers[key] = [];
      for (let i = 0; i < n; i++)
        jobs.push(() => buffers[key].push(toBuffer(fn(i))));
    };
    many("squeak", 4, () => renderSqueak(sr));
    many("cloth", 8, () => renderCloth(sr));
    many("whoosh", 3, () => renderCloth(sr, 0.45, 60));
    many("inhale", 5, (i) => renderBreath(sr, true, i / 4));
    many("exhale", 5, (i) => renderBreath(sr, false, i / 4));
    many("key", 6, () => renderKey(sr, false));
    many("space", 2, () => renderKey(sr, true));
    many("page", 4, () => renderPage(sr));
    many("book", 3, () => renderBookSlide(sr));
    many("creak", 4, () => renderCreak(sr));
    many("tick", 2, (i) => renderTick(sr, i === 1));
    jobs.push(() => {
      buildBeds();
      built = true;
      if (!muted) fadeIn();
    });
    const pump = () => {
      const end = performance.now() + 5;
      while (jobs.length && performance.now() < end) jobs.shift()();
      if (jobs.length) setTimeout(pump, 10);
    };
    pump();
    document.addEventListener("visibilitychange", () => {
      if (!ctx || muted) return;
      document.hidden ? ctx.suspend() : ctx.resume();
    });
  }
  function toBuffer(data) {
    const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
    b.getChannelData(0).set(data);
    return b;
  }

  // ------------------------------------------------------------- node helpers
  const now = () => ctx.currentTime;
  function loop(buffer, dest, gain = 1, rate = 1) {
    const s = new AudioBufferSourceNode(ctx, {
      buffer,
      loop: true,
      playbackRate: rate,
    });
    const g = new GainNode(ctx, { gain });
    s.connect(g).connect(dest);
    s.start(0, Math.random() * buffer.duration * 0.9);
    g.source = s;
    return g;
  }
  function chain(...nodes) {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[0];
  }
  const lowpass = (frequency, Q = 0.7) =>
    new BiquadFilterNode(ctx, { type: "lowpass", frequency, Q });
  const bandpass = (frequency, Q = 1) =>
    new BiquadFilterNode(ctx, { type: "bandpass", frequency, Q });
  const highpass = (frequency, Q = 0.7) =>
    new BiquadFilterNode(ctx, { type: "highpass", frequency, Q });
  const gainNode = (gain = 1) => new GainNode(ctx, { gain });
  function setPos(node, x, y, z) {
    if (node.positionX) {
      node.positionX.value = x;
      node.positionY.value = y;
      node.positionZ.value = z;
    } else node.setPosition(x, y, z);
  }
  // A positioned input with distance-based air absorption. Returns the node to connect into.
  function spot(
    [x, y, z],
    dest = dry,
    { ref = 1.5, roll = 1, hrtf = true, air = true } = {},
  ) {
    const d = Math.hypot(x - listener.x, y - listener.y, z - listener.z);
    const p = new PannerNode(ctx, {
      panningModel: hrtf ? "HRTF" : "equalpower",
      distanceModel: "inverse",
      refDistance: ref,
      rolloffFactor: roll,
      maxDistance: 1000,
    });
    setPos(p, x, y, z);
    if (air)
      p.connect(
        lowpass(clamp(20000 * Math.exp(-d / 45), 900, 20000), 0.5),
      ).connect(dest);
    else p.connect(dest);
    return p;
  }
  function play(buffer, dest, { gain = 1, rate = 1, at = now() } = {}) {
    const s = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
    const g = gainNode(gain);
    s.connect(g).connect(dest);
    s.start(at);
    s.onended = () => g.disconnect();
    return s;
  }
  // A shaped oscillator note: frequency and level follow curves over the note.
  function note(
    dest,
    t,
    dur,
    freq,
    amp,
    { harm = 0.12, type = "sine", fm = 0, fmRate = 30, shape = 0.6 } = {},
  ) {
    const N = 48,
      f = new Float32Array(N),
      g = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      f[i] = typeof freq === "function" ? freq(u) : freq;
      g[i] = amp * Math.sin(Math.PI * u) ** shape;
    }
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.setValueCurveAtTime(g, t, dur);
    env.connect(dest);
    const oscs = [];
    const o = new OscillatorNode(ctx, { type });
    o.frequency.setValueCurveAtTime(f, t, dur);
    o.connect(env);
    oscs.push(o);
    if (harm) {
      const o2 = new OscillatorNode(ctx, { type: "sine" });
      o2.frequency.setValueCurveAtTime(
        f.map((v) => v * 2),
        t,
        dur,
      );
      o2.connect(gainNode(harm)).connect(env);
      oscs.push(o2);
    }
    if (fm) {
      const m = new OscillatorNode(ctx, { frequency: fmRate }),
        depth = gainNode(fm);
      m.connect(depth);
      for (const osc of oscs) depth.connect(osc.frequency);
      oscs.push(m);
    }
    for (const osc of oscs) {
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
    o.onended = () => env.disconnect();
  }
  function noiseBurst(
    dest,
    t,
    dur,
    { kind = "white", gain = 1, attack = 0.005, release } = {},
  ) {
    const s = new AudioBufferSourceNode(ctx, { buffer: buffers[kind] });
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setTargetAtTime(
      0,
      t + dur - (release ?? dur * 0.4),
      (release ?? dur * 0.4) / 3,
    );
    s.connect(g).connect(dest);
    s.start(t, Math.random() * 5);
    s.stop(t + dur + 0.3);
    s.onended = () => g.disconnect();
    return g;
  }
  // Struck bell with inharmonic partials, for the lift chime.
  function bell(dest, t, f, amp) {
    const partials = [
      [1, 1, 1.6],
      [2, 0.42, 1.1],
      [2.76, 0.3, 0.7],
      [4.07, 0.14, 0.45],
      [5.4, 0.07, 0.3],
    ];
    for (const [ratio, a, decay] of partials) {
      const o = new OscillatorNode(ctx, { frequency: f * ratio });
      const g = new GainNode(ctx, { gain: 0 });
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(amp * a, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, decay / 3);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + decay * 2.5);
      o.onended = () => g.disconnect();
    }
  }

  // ---------------------------------------------------------- ambience beds
  // Starts a recorded loop at a random offset and fades it in once decoded.
  function recording(name, connect) {
    loadRecording(name)
      .then((buffer) => buffer && connect(buffer))
      .catch((error) => console.warn("Ambience unavailable: " + name, error));
  }
  function bedLoop(buffer, dest, gain, rate = 1) {
    const g = loop(buffer, dest, 0, rate);
    g.gain.setTargetAtTime(gain, now(), 1.2);
    return g;
  }
  function buildBeds() {
    // Wind through the plaza, with a low buffet and leaf rustle that rise in gusts.
    beds.windBand = bandpass(450, 0.7);
    beds.wind = gainNode(0.0);
    loop(buffers.pink, beds.windBand, 0.5);
    chain(beds.windBand, beds.wind, outdoorBus);
    beds.buffet = gainNode(0);
    loop(buffers.brown, chain(lowpass(110), beds.buffet, outdoorBus), 0.5);
    beds.leaves = gainNode(0);
    beds.leafLevel = 0.02;
    loop(
      buffers.white,
      chain(highpass(1800), bandpass(5200, 0.6), beds.leaves, outdoorBus),
      0.4,
    );
    // Distant city: road rumble beyond the gate and a broad tyre hiss.
    beds.traffic = gainNode(0.02);
    loop(buffers.brown, chain(lowpass(240), beds.traffic, outdoorBus), 0.8);
    beds.hiss = gainNode(0.004);
    loop(buffers.pink, chain(bandpass(750, 0.45), beds.hiss, outdoorBus), 0.7);

    // Building room tone: air handling, low rumble and faint 50 Hz mains hum.
    loop(buffers.brown, chain(lowpass(140), indoorBus), 0.06);
    loop(buffers.pink, chain(bandpass(380, 0.6), indoorBus), 0.016);
    for (const [f, g] of [
      [100, 0.0011],
      [200, 0.0005],
      [300, 0.0002],
    ]) {
      const o = new OscillatorNode(ctx, { frequency: f });
      o.connect(gainNode(g)).connect(indoorBus);
      o.start();
    }
    // Lab computers: fan noise and soft blade tones.
    beds.lab = gainNode(0);
    const lab = spot(LAB, indoorBus, { ref: 4, hrtf: false, air: false });
    beds.lab.connect(lab);
    beds.labPosition = lab;
    loop(buffers.pink, chain(bandpass(1150, 1.6), beds.lab), 0.075);
    loop(buffers.white, chain(highpass(6000), beds.lab), 0.005);
    for (const [f, g] of [
      [147, 0.006],
      [294, 0.0025],
      [441, 0.001],
    ]) {
      const o = new OscillatorNode(ctx, {
        type: "triangle",
        frequency: f * rnd(0.98, 1.02),
      });
      o.connect(gainNode(g)).connect(beds.lab);
      o.start();
    }
    // Ceiling projector fan in the classroom.
    beds.projector = gainNode(0);
    beds.projector.connect(
      spot(CLASSROOM_PROJECTOR, indoorBus, {
        ref: 2.5,
        hrtf: false,
        air: false,
      }),
    );
    loop(buffers.pink, chain(bandpass(680, 1.2), beds.projector), 0.09);
    const whine = new OscillatorNode(ctx, { frequency: 233 });
    whine.connect(gainNode(0.0025)).connect(beds.projector);
    whine.start();

    // Recorded birdsong: a wide canopy bed with the traffic rumble and wind
    // filtered out, plus short excerpts placed in nearby trees.
    beds.birds = gainNode(1);
    const canopy = highpass(420);
    chain(canopy, lowpass(9500, 0.5), beds.birds, outdoorBus);
    recording("birds.mp3", (buffer) => {
      beds.birdBuffer = buffer;
      bedLoop(buffer, canopy, 0.1);
    });

    // Recorded crowds keep their words blurred by distance and reverb. Each
    // gathering point plays the loop from a different place so it never phases.
    beds.talkIn = gainNode(0);
    beds.talkIn.connect(indoorBus);
    beds.talkOut = gainNode(0);
    chain(beds.talkOut, highpass(160), lowpass(3800, 0.5), outdoorBus);
    const crowd = (name, points, dest, gain, ref) =>
      recording(name, (buffer) => {
        for (const p of points)
          bedLoop(
            buffer,
            spot(p, dest, { ref, roll: 1.1, hrtf: false, air: false }),
            gain,
            rnd(0.97, 1.03),
          );
      });
    crowd("crowd-plaza.mp3", OUTDOOR_TALK, beds.talkOut, 0.11, 5);
    beds.hallTone = lowpass(2600, 0.5);
    beds.hallTone.connect(beds.talkIn);
    crowd("crowd-hall.mp3", INDOOR_TALK, beds.hallTone, 0.1, 4);
  }

  // ------------------------------------------------------------------ birds
  function birdSpot(near, far, dest = outdoorBus) {
    const a = rnd(0, TAU),
      r = rnd(near, far);
    return spot(
      [listener.x + Math.cos(a) * r, rnd(4, 11), listener.z + Math.sin(a) * r],
      dest,
      { ref: 3 },
    );
  }
  // A few seconds of the recording, thinned to the calls, from one tree.
  function birdsong(inside) {
    const buffer = beds.birdBuffer;
    if (!buffer) return;
    const t = now() + 0.05,
      dur = rnd(2.5, 5.5),
      g = new GainNode(ctx, { gain: 0 }),
      level = inside ? 0.06 : rnd(0.08, 0.16);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.6);
    g.gain.setValueAtTime(level, t + dur - 0.8);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const out = birdSpot(6, 30);
    chain(g, highpass(1600, 0.6), out);
    const s = new AudioBufferSourceNode(ctx, {
      buffer,
      playbackRate: rnd(0.97, 1.03),
    });
    s.connect(g);
    s.start(t, rnd(0, buffer.duration - dur - 0.5), dur + 0.05);
    s.onended = () => (g.disconnect(), out.disconnect());
  }

  // -------------------------------------------------------- distant traffic
  function vehicle() {
    const dir = Math.random() < 0.5 ? 1 : -1,
      bike = Math.random() < 0.3,
      speed = rnd(11, bike ? 16 : 21),
      x = entranceGate.x - rnd(9, 18),
      span = 300,
      dur = span / speed,
      z0 = entranceGate.z - dir * span * 0.5,
      t = now() + 0.05;
    const p = new PannerNode(ctx, {
      panningModel: "HRTF",
      distanceModel: "inverse",
      refDistance: 7,
      rolloffFactor: 1.1,
      maxDistance: 1000,
    });
    if (p.positionX) {
      p.positionZ.setValueAtTime(z0, t);
      p.positionZ.linearRampToValueAtTime(z0 + dir * span, t + dur);
      p.positionY.value = groundHeight(x, entranceGate.z) + 0.8;
      p.positionX.value = x;
    } else p.setPosition(x, 0.8, z0);
    const N = 96,
      doppler = new Float32Array(N),
      air = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const z = z0 + (dir * span * i) / (N - 1),
        dx = x - listener.x,
        dz = z - listener.z,
        d = Math.hypot(dx, dz) || 1;
      doppler[i] = 343 / (343 + (dz * dir * speed) / d);
      air[i] = clamp(18000 * Math.exp(-d / 32), 350, 16000);
    }
    const bus = new GainNode(ctx, { gain: 0 });
    bus.gain.setValueAtTime(0, t);
    bus.gain.linearRampToValueAtTime(bike ? 0.4 : 0.32, t + 2);
    bus.gain.setValueAtTime(bike ? 0.4 : 0.32, t + dur - 2);
    bus.gain.linearRampToValueAtTime(0, t + dur);
    const tone = lowpass(1000, 0.6);
    tone.frequency.setValueCurveAtTime(air, t, dur);
    bus.connect(tone).connect(p).connect(outdoorBus);
    const engine = new OscillatorNode(ctx, { type: "sawtooth" });
    const base = bike ? rnd(150, 210) : rnd(65, 105);
    engine.frequency.setValueCurveAtTime(
      doppler.map((v) => v * base),
      t,
      dur,
    );
    const engineTone = lowpass(bike ? 900 : 320, 1.5),
      throttle = gainNode(bike ? 0.16 : 0.3);
    engine.connect(engineTone).connect(throttle).connect(bus);
    if (bike) {
      // Two-stroke putter.
      const putt = new OscillatorNode(ctx, {
        type: "square",
        frequency: rnd(28, 38),
      });
      putt.connect(gainNode(0.1)).connect(throttle.gain);
      putt.start(t);
      putt.stop(t + dur);
    }
    const tyres = new AudioBufferSourceNode(ctx, {
      buffer: buffers.pink,
      loop: true,
    });
    tyres
      .connect(bandpass(bike ? 1400 : 850, 0.6))
      .connect(gainNode(bike ? 0.4 : 0.9))
      .connect(bus);
    engine.start(t);
    engine.stop(t + dur);
    tyres.start(t, rnd(0, 5));
    tyres.stop(t + dur);
    if (Math.random() < 0.08) {
      const h = t + dur * rnd(0.3, 0.7),
        horn = lowpass(2200, 1);
      horn.connect(gainNode(0.12)).connect(bus);
      for (let i = 0; i < (Math.random() < 0.5 ? 2 : 1); i++)
        for (const f of [412, 518])
          note(horn, h + i * 0.26, rnd(0.16, 0.24), f, 1, {
            type: "square",
            harm: 0,
            shape: 0.08,
          });
    }
    engine.onended = () => bus.disconnect();
  }
  function aircraft() {
    const t = now() + 0.1,
      dur = rnd(24, 34),
      pan = new StereoPannerNode(ctx, { pan: -0.8 });
    pan.pan.setValueAtTime(-0.8, t);
    pan.pan.linearRampToValueAtTime(0.8, t + dur);
    const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueCurveAtTime(
      Float32Array.from(
        { length: 32 },
        (_, i) => 0.22 * Math.sin((Math.PI * i) / 31) ** 2,
      ),
      t,
      dur,
    );
    const tone = lowpass(220, 0.5);
    tone.frequency.setValueAtTime(220, t);
    tone.frequency.linearRampToValueAtTime(420, t + dur * 0.5);
    tone.frequency.linearRampToValueAtTime(180, t + dur);
    const src = new AudioBufferSourceNode(ctx, {
      buffer: buffers.brown,
      loop: true,
    });
    src.connect(tone).connect(g).connect(pan).connect(outdoorBus);
    const whine = new OscillatorNode(ctx, { frequency: 1900 });
    whine.frequency.setValueAtTime(1900, t);
    whine.frequency.linearRampToValueAtTime(1700, t + dur);
    whine.connect(gainNode(0.012)).connect(g);
    for (const s of [src, whine]) {
      s.start(t);
      s.stop(t + dur);
    }
    src.onended = () => pan.disconnect();
  }

  // --------------------------------------------------------- building sounds
  // Automatic sliding door: motor, toothed belt, rollers, and a rubber seal thud.
  function slide(position, dur, closing, size = 1) {
    const t = now(),
      out = spot(position, dry, { ref: 2.2 });
    const motor = new OscillatorNode(ctx, {
      type: "sawtooth",
      frequency: 70 * size,
    });
    motor.frequency.setValueAtTime(70 * size, t);
    motor.frequency.linearRampToValueAtTime(115 * size, t + dur * 0.4);
    motor.frequency.linearRampToValueAtTime(80 * size, t + dur);
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.14, t + 0.08);
    env.gain.setValueAtTime(0.14, t + dur * 0.7);
    env.gain.linearRampToValueAtTime(0, t + dur);
    motor.connect(lowpass(420, 1.5)).connect(env).connect(out);
    motor.start(t);
    motor.stop(t + dur + 0.05);
    noiseBurst(chain(bandpass(1200, 1.1), out), t, dur, {
      kind: "pink",
      gain: 0.12 * size,
      attack: 0.1,
    });
    noiseBurst(chain(lowpass(190), out), t, dur, {
      kind: "brown",
      gain: 0.35,
      attack: 0.15,
    });
    const end = t + dur;
    if (closing) {
      note(out, end, 0.12, (u) => 85 * (1 - 0.4 * u), 0.5, {
        harm: 0,
        shape: 0.25,
      });
      noiseBurst(chain(lowpass(900), out), end, 0.06, {
        gain: 0.35,
        attack: 0.002,
      });
    } else
      noiseBurst(chain(lowpass(500), out), end, 0.08, {
        gain: 0.2,
        attack: 0.002,
      });
  }
  function relay(dest = dry, gain = 0.4, at = now()) {
    noiseBurst(chain(bandpass(2800, 1.2), dest), at, 0.012, {
      gain,
      attack: 0.0005,
    });
    note(dest, at, 0.03, 180, gain * 0.6, { harm: 0, shape: 0.2 });
  }
  function beep(dest, at, f = 1050, dur = 0.12, gain = 0.06) {
    note(dest, at, dur, f, gain, { harm: 0.05, shape: 0.15 });
  }
  let liftHum = null;
  function liftStart() {
    const t = now(),
      out = gainNode(1);
    out.connect(foley);
    const rumble = loop(buffers.brown, chain(lowpass(140), out), 0);
    const hum = new OscillatorNode(ctx, { frequency: 100 }),
      humGain = gainNode(0);
    hum.connect(humGain).connect(out);
    const whine = new OscillatorNode(ctx, { frequency: 150 }),
      whineGain = gainNode(0);
    whine.connect(whineGain).connect(out);
    hum.start();
    whine.start();
    // Brake release as the car begins to move.
    relay(out, 0.3, t + 0.55);
    note(out, t + 0.6, 0.18, 62, 0.3, { harm: 0, shape: 0.3 });
    liftHum = {
      out,
      rumble,
      hum,
      humGain,
      whine,
      whineGain,
      creak: t + rnd(0.9, 1.6),
    };
  }
  function liftUpdate({ travel, duration }) {
    if (!liftHum) return;
    const t = now(),
      u = clamp((travel - 0.61) / (duration - 0.77), 0, 1),
      v = (30 * u * u * (1 - u) * (1 - u)) / 1.875;
    liftHum.rumble.gain.setTargetAtTime(
      travel > 0.5 ? 0.22 + 0.5 * v : 0.05,
      t,
      0.08,
    );
    liftHum.humGain.gain.setTargetAtTime(0.008 + 0.012 * v, t, 0.1);
    liftHum.whine.frequency.setTargetAtTime(150 + 380 * v, t, 0.1);
    liftHum.whineGain.gain.setTargetAtTime(
      travel > 0.5 ? 0.004 + 0.018 * v : 0,
      t,
      0.1,
    );
    if (t > liftHum.creak && v > 0.2) {
      play(pick(buffers.creak), liftHum.out, {
        gain: 0.05,
        rate: rnd(0.6, 0.9),
      });
      liftHum.creak = t + rnd(0.6, 1.4);
    }
  }
  function liftStop(arrived) {
    if (!liftHum) return;
    const { out, hum, whine, rumble } = liftHum,
      t = now();
    out.gain.setTargetAtTime(0, t, 0.12);
    for (const node of [hum, whine, rumble.source]) node.stop(t + 1);
    setTimeout(() => out.disconnect(), 1300);
    liftHum = null;
    if (arrived) {
      note(foley, t, 0.16, 58, 0.35, { harm: 0, shape: 0.25 });
      bell(foley, t + 0.15, 1318.5, 0.05);
    }
  }

  // ---------------------------------------------------------------- foley
  let steps;
  const lastTake = {};
  function stepBuffer(surface, heavy) {
    const list = banks[surface][heavy ? "heavy" : "walk"];
    let i = Math.floor(Math.random() * list.length);
    if (i === lastStep[surface]) i = (i + 1) % list.length;
    lastStep[surface] = i;
    return list[i];
  }
  // A take from a group of sprite slots, never the same one twice running.
  function stepTake(key, first, count) {
    let i = Math.floor(Math.random() * count);
    if (i === lastTake[key]) i = (i + 1) % count;
    lastTake[key] = i;
    return first + i;
  }
  // Play one sprite slot through a random tilt so no two steps sound alike.
  function slot(
    index,
    dest,
    { gain = 1, rate = 1, at = now(), tone = 0, lp = 0 },
  ) {
    const source = new AudioBufferSourceNode(ctx, {
        buffer: steps,
        playbackRate: rate,
      }),
      shelf = new BiquadFilterNode(ctx, {
        type: "highshelf",
        frequency: 3200,
        gain: tone + rnd(-2.5, 1.5),
      }),
      nodes = [source, gainNode(gain), shelf];
    if (lp) nodes.push(lowpass(lp, 0.5));
    chain(...nodes, dest);
    source.start(at, index * STEP_SLOT, STEP_SLOT - 0.01);
    source.onended = () => nodes.forEach((node) => node.disconnect());
  }
  // One footfall: walk, run or land. Falls back to the synthesised banks.
  function footfall(surface, gait, dest, options = {}) {
    const { gain = 1, rate = 1, at = now() } = options;
    if (!steps) {
      play(stepBuffer(surface, gait !== "walk"), dest, {
        gain: gain * SURFACES[surface].gain,
        rate,
        at,
      });
      return;
    }
    const [first, count] = STEP_TAKES[gait],
      base = STEP_ORDER.indexOf(surface) * 12 + first;
    slot(stepTake(surface + gait, base, count), dest, {
      ...options,
      gain: gain * STEP_MIX[surface].gain * rnd(0.86, 1.08),
    });
  }
  function squeak(dest, at) {
    if (steps)
      slot(stepTake("squeak", ...STEP_SQUEAKS), dest, {
        gain: rnd(0.05, 0.11),
        rate: rnd(0.9, 1.12),
        at,
      });
    else
      play(pick(buffers.squeak), dest, {
        gain: rnd(0.04, 0.09),
        rate: rnd(0.9, 1.15),
        at,
      });
  }
  function rustle(gain, at = now(), rate = rnd(0.85, 1.2)) {
    play(pick(buffers.cloth), foley, { gain: gain * rnd(0.7, 1.2), rate, at });
  }
  // A breath matched to how hard the player is working (0 to 1).
  function breath(inhaling, effort, gain, at = now(), rate = rnd(0.93, 1.06)) {
    const list = buffers[inhaling ? "inhale" : "exhale"],
      i = clamp(
        Math.round(effort * (list.length - 1) + rnd(-1, 1)),
        0,
        list.length - 1,
      );
    play(list[i], foley, { gain, rate, at });
  }
  function stereo(pan) {
    const node = new StereoPannerNode(ctx, { pan });
    node.connect(foley);
    setTimeout(() => node.disconnect(), 1200);
    return node;
  }
  function playerStep(surface, speed, turning) {
    if (!ready()) return;
    const run = speed > 3.6,
      t = now();
    side = -side;
    const pan = stereo(side * rnd(0.05, 0.1));
    footfall(surface, run ? "run" : "walk", pan, {
      gain: run
        ? clamp(0.85 + (speed - 3.6) * 0.06, 0.85, 1.05)
        : clamp(0.5 + speed * 0.12, 0.58, 0.85),
      rate: run ? rnd(0.95, 1.06) : rnd(0.94, 1.05),
      tone: run ? 0.5 : -0.5,
    });
    // Trousers and jacket brush on every stride, harder when running.
    rustle(
      run ? 0.05 : 0.022,
      t + rnd(0.01, 0.07),
      run ? rnd(1, 1.3) : rnd(0.85, 1.1),
    );
    if (
      (surface === "tile" || surface === "stair") &&
      Math.random() < 0.035 + (turning ? 0.14 : 0) + (run ? 0.04 : 0)
    )
      squeak(pan, t + rnd(0.03, 0.06));
  }
  function npcStep(x, y, z, surface) {
    const out = spot([x, y + 0.05, z], dry, { ref: 1.1, roll: 1.4 });
    footfall(surface, "walk", out, {
      gain: rnd(0.32, 0.5),
      rate: rnd(0.92, 1.08),
      tone: -3,
      lp: STEP_MIX[surface].npc * rnd(0.8, 1.25),
    });
    setTimeout(() => out.disconnect(), 900);
  }
  function breathe(dt, sprinting, firstPerson) {
    stamina = clamp(stamina + (sprinting ? dt / 7 : -dt / 10), 0, 1);
    const t = now();
    if (stamina < 0.25 || t < nextBreath) return;
    const effort = (stamina - 0.25) / 0.75,
      level = (0.35 + effort) * (firstPerson ? 1 : 0.65);
    breath(inhale, effort, (inhale ? 0.03 : 0.05) * level * rnd(0.8, 1.15));
    // Quicker and less regular as the player tires.
    nextBreath =
      t +
      (inhale ? rnd(0.36, 0.5) : rnd(0.22, 0.34)) * (1.6 - effort * 0.65) +
      (Math.random() < 0.15 ? rnd(0.05, 0.15) : 0);
    inhale = !inhale;
  }
  function playerJump(surface) {
    if (!ready()) return;
    const t = now(),
      pan = stereo(side * 0.05);
    // Push-off: the toe digging in, a pull of fabric and a short effort breath.
    footfall(surface, "run", pan, {
      gain: 0.62,
      rate: rnd(1.02, 1.1),
      tone: 1.5,
    });
    rustle(0.07, t + 0.015, rnd(1.1, 1.35));
    play(pick(buffers.whoosh), foley, {
      gain: 0.05,
      rate: rnd(0.85, 1.05),
      at: t + 0.04,
    });
    breath(false, 0.8, 0.03 + stamina * 0.02, t + 0.02, rnd(1.12, 1.28));
  }
  function playerLand(surface, impact) {
    if (!ready()) return;
    const t = now(),
      hard = clamp((impact - 3) / 8, 0, 1);
    // Both feet arrive a few hundredths apart, the leading one heavier.
    footfall(surface, "land", stereo(side * 0.08), {
      gain: 0.75 + hard * 0.55,
      rate: rnd(0.92, 1.02) - hard * 0.04,
    });
    footfall(surface, "run", stereo(-side * 0.08), {
      gain: 0.4 + hard * 0.25,
      rate: rnd(0.95, 1.05),
      at: t + rnd(0.035, 0.08),
    });
    rustle(0.05 + hard * 0.05, t + rnd(0, 0.03), rnd(0.9, 1.1));
    if (hard > 0.4) breath(false, hard, 0.03 * hard, t + 0.05, rnd(0.95, 1.1));
  }

  // --------------------------------------------------------------- per frame
  function ready() {
    return built && !muted;
  }
  function fadeIn() {
    const t = now();
    muffle.frequency.setTargetAtTime(paused ? 650 : 20000, t, 0.08);
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.setTargetAtTime(paused ? 0.55 : 1, t, 0.5);
  }
  function setEnv(name, weights) {
    env = name;
    const t = now(),
      level = { outdoor: 0.45, hall: 0.5, room: 0.3, soft: 0.22 };
    for (const k in sends)
      sends[k].gain.setTargetAtTime((weights[k] ?? 0) * level[k], t, 0.25);
  }
  function update(dt, camera, s) {
    if (!ready()) return;
    const t = now();
    // Listener sits between the camera and the character's head in third person.
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements,
      c = camera.position,
      head = s.firstPerson ? 0 : 0.45;
    listener.x = c.x + (s.pos.x - c.x) * head;
    listener.y = c.y + (s.pos.y + 1.6 - c.y) * head;
    listener.z = c.z + (s.pos.z - c.z) * head;
    const L = ctx.listener;
    if (L.positionX) {
      L.positionX.setTargetAtTime(listener.x, t, 0.02);
      L.positionY.setTargetAtTime(listener.y, t, 0.02);
      L.positionZ.setTargetAtTime(listener.z, t, 0.02);
      L.forwardX.setTargetAtTime(-e[8], t, 0.02);
      L.forwardY.setTargetAtTime(-e[9], t, 0.02);
      L.forwardZ.setTargetAtTime(-e[10], t, 0.02);
      L.upX.setTargetAtTime(e[4], t, 0.02);
      L.upY.setTargetAtTime(e[5], t, 0.02);
      L.upZ.setTargetAtTime(e[6], t, 0.02);
    } else {
      L.setPosition(listener.x, listener.y, listener.z);
      L.setOrientation(-e[8], -e[9], -e[10], e[4], e[5], e[6]);
    }

    const lx = s.pos.x + 7,
      ld = -s.pos.z - 128,
      floor = floorAt(s.floor),
      upper = floor > 0,
      exam = s.area === "Exam Lab 401",
      library = floor >= 6 && ld >= 0 && !s.inLift,
      inside = !!s.area,
      st = s.interior;
    breathe(dt, s.sprinting, s.firstPerson);
    foley.gain.setTargetAtTime(s.firstPerson ? 1 : 0.85, t, 0.2);

    // Doors and lifts.
    const dd = st.entrance - memory.door;
    if (dd > 0.003 && memory.doorDir !== 1) {
      memory.doorDir = 1;
      slide(ENTRANCE, 0.9, false);
    } else if (dd < -0.003 && memory.doorDir !== -1 && st.entrance > 0.05) {
      memory.doorDir = -1;
      slide(ENTRANCE, 1.0, true);
    } else if (
      Math.abs(dd) < 0.0005 &&
      (st.entrance < 0.01 || st.entrance > 0.99)
    )
      memory.doorDir = 0;
    memory.door = st.entrance;
    st.lifts.forEach((lift, i) => {
      const m = (memory.lifts[i] ??= { open: 0, dir: 0 }),
        delta = lift.open - m.open,
        at = world(lift.x, 9.8, lift.at, 1.3);
      if (delta > 0.003 && m.dir !== 1) {
        m.dir = 1;
        bell(spot(at, dry, { ref: 2 }), t, 1318.5, 0.045);
        slide(at, 0.75, false, 0.8);
      } else if (delta < -0.003 && m.dir !== -1 && lift.open > 0.05) {
        m.dir = -1;
        slide(at, 0.8, true, 0.8);
      } else if (Math.abs(delta) < 0.0005) m.dir = 0;
      m.open = lift.open;
    });
    if (st.ride && !memory.ride) liftStart();
    if (st.ride) {
      liftUpdate(st.ride);
      memory.rideTravel = st.ride.travel;
    } else if (memory.ride)
      liftStop(memory.rideTravel >= memory.ride.duration - 0.08);
    memory.ride = st.ride ? { ...st.ride } : null;
    if (st.screens !== memory.screens) {
      // A ripple of monitor power switches across the room.
      for (let i = 0; i < 10; i++)
        relay(
          spot(world(rnd(11.5, 19.5), rnd(1.5, 16.5), 0, 0.85), indoorBus, {
            ref: 1,
            hrtf: false,
          }),
          0.25,
          t + rnd(0, 0.7),
        );
      memory.screens = st.screens;
    }
    if (st.projector !== memory.projector) {
      const out = spot(CLASSROOM_PROJECTOR, dry, { ref: 2 });
      relay(out, 0.5);
      if (st.projector) beep(out, t + 0.35, 1180, 0.1, 0.07);
      memory.projector = st.projector;
    }

    // NPC footsteps within earshot.
    for (const person of s.people) {
      if (person.role === "audience" || person.role === "seated") continue;
      const p = person.root.position;
      let w = walkers.get(person);
      if (!w) walkers.set(person, (w = { x: p.x, z: p.z, acc: rnd(0, 0.7) }));
      const moved = Math.hypot(p.x - w.x, p.z - w.z);
      w.x = p.x;
      w.z = p.z;
      if (!person.root.visible || moved > 1.5) continue;
      w.acc += moved;
      if (w.acc < 0.72) continue;
      w.acc -= 0.72;
      const d2 = (p.x - s.pos.x) ** 2 + (p.z - s.pos.z) ** 2;
      if (d2 > 15 * 15 || Math.abs(p.y - s.pos.y) > 4) continue;
      npcStep(p.x, p.y, p.z, s.surfaceAt(p.x, p.y, p.z));
    }

    // Everything below changes slowly; run it ten times a second.
    timers.slow -= dt;
    if (timers.slow > 0) return;
    timers.slow = 0.1;

    // Reverb and occlusion.
    const nearDoor =
      !inside && ld > -9 && Math.abs(lx) < 6 ? (1 - ld / -9) * st.entrance : 0;
    let name = "outdoor",
      weights = { outdoor: 1, hall: nearDoor * 0.4 };
    if (s.inLift) ((name = "lift"), (weights = { room: 0.45 }));
    else if (s.area === "Auditorium" || s.area === "Stage") {
      name = "auditorium";
      weights = { hall: 1.38, soft: 0.19 };
    } else if (
      [
        "Atrium",
        "Upper Gallery",
        "Admin Lobby",
        "Admin Gallery",
        "Exam Lobby",
      ].includes(s.area)
    )
      ((name = "hall"), (weights = { hall: 1 }));
    else if (
      exam ||
      s.area === "Computer Lab" ||
      s.area === "Classroom" ||
      s.area === "Café"
    )
      ((name = "room"), (weights = { room: 1, hall: 0.2 }));
    else if (s.area) ((name = "soft"), (weights = { soft: 1, hall: 0.12 }));
    if (name !== env || name === "outdoor") setEnv(name, weights);
    const exposure =
      s.area === "Atrium" && !upper ? st.entrance * (1 - ramp(ld, 0, 7)) : 0;
    occlusion.gain.setTargetAtTime(
      inside ? (upper ? 0.16 : 0.22) + 0.55 * exposure : 1,
      t,
      0.3,
    );
    occlusionLP.frequency.setTargetAtTime(
      inside ? 360 + 7000 * exposure ** 1.5 : 20000,
      t,
      0.3,
    );
    indoorBus.gain.setTargetAtTime(inside ? 1 : 0.35 * nearDoor, t, 0.3);
    const labNear = s.area === "Computer Lab" || s.area === "Atrium";
    if (beds.exam !== exam) {
      setPos(beds.labPosition, ...(exam ? world(15.32, 9, 4, 1) : LAB));
      beds.exam = exam;
    }
    beds.lab.gain.setTargetAtTime(
      exam ? 0.68 : labNear ? (st.screens ? 1 : 0.25) : 0,
      t,
      0.5,
    );
    beds.projector.gain.setTargetAtTime(
      floor === 1 && st.projector ? 1 : 0,
      t,
      st.projector ? 0.9 : 1.6,
    );

    // Wind gusts drive wind, buffet and leaves together.
    timers.gust -= 0.1;
    if (timers.gust <= 0) {
      timers.gust = rnd(0.6, 2.2);
      const gust = Math.random() ** 1.6,
        open = 1 - ramp(Math.abs(s.pos.x), 30, 60) * 0.3;
      beds.wind.gain.setTargetAtTime(
        (0.05 + 0.13 * gust) * open,
        t,
        timers.gust * 0.5,
      );
      beds.windBand.frequency.setTargetAtTime(
        320 + 650 * gust,
        t,
        timers.gust * 0.5,
      );
      beds.buffet.gain.setTargetAtTime(0.02 + 0.08 * gust * gust, t, 0.4);
      beds.leafLevel = 0.012 + 0.05 * gust;
      // The canopy swells and settles as birds join in and fall quiet.
      beds.birds.gain.setTargetAtTime(rnd(0.7, 1.1), t, 2.5);
    }
    beds.leaves.gain.setTargetAtTime(beds.leafLevel * rnd(0.6, 1.4), t, 0.06);
    const gate = 1 - ramp(s.pos.x - entranceGate.x, -4, 91);
    beds.traffic.gain.setTargetAtTime(0.018 + 0.06 * gate, t, 0.5);
    beds.hiss.gain.setTargetAtTime(0.003 + 0.008 * gate, t, 0.5);

    // Recorded crowds where people gather; the indoor walla stays downstairs.
    beds.talkOut.gain.setTargetAtTime(1, t, 0.8);
    beds.talkIn.gain.setTargetAtTime(
      inside ? (floor >= 4 || ld < 0 || s.inLift ? 0 : 1) : 0.6,
      t,
      0.4,
    );

    // Scheduled one-shots.
    timers.bird -= 0.1;
    if (timers.bird <= 0) {
      timers.bird = inside ? rnd(9, 20) : rnd(3, 8);
      birdsong(inside);
    }
    timers.car -= 0.1;
    if (timers.car <= 0) {
      timers.car = rnd(4, 13) / (0.4 + gate);
      vehicle();
    }
    timers.plane -= 0.1;
    if (timers.plane <= 0) {
      timers.plane = rnd(140, 280);
      aircraft();
    }
    if (inside) {
      timers.typing -= 0.1;
      if (timers.typing <= 0 && (exam || (labNear && st.screens && lx > 0))) {
        // A burst of typing at one of the lab desks.
        const station = pick(stations);
        const desk = exam
          ? world(station.x, station.d, 4, 0.8)
          : world(
              pick([12.3, 15.49, 18.68]) + 0.2,
              pick([2.47, 9.02, 15.5]) + rnd(-1.3, 1.3),
              0,
              0.8,
            );
        const out = spot(desk, indoorBus, { ref: 1, roll: 1.2 });
        let k = t + 0.05;
        const keys = Math.floor(rnd(5, 32));
        for (let i = 0; i < keys; i++) {
          const space = Math.random() < 0.15;
          play(pick(buffers[space ? "space" : "key"]), out, {
            gain: rnd(0.07, 0.14),
            rate: rnd(0.9, 1.1),
            at: k,
          });
          k += rnd(0.06, 0.2) + (Math.random() < 0.08 ? rnd(0.3, 0.8) : 0);
        }
        if (Math.random() < 0.5)
          for (let i = 0; i < (Math.random() < 0.4 ? 2 : 1); i++)
            play(buffers.key[0], out, {
              gain: 0.06,
              rate: 1.6,
              at: k + 0.3 + i * 0.12,
            });
        setTimeout(() => out.disconnect(), (k - t + 1.5) * 1000);
        timers.typing = k - t + rnd(0.5, 4);
      }
      timers.library -= 0.1;
      if (library && timers.library <= 0) {
        timers.library = rnd(5, 14);
        const out = spot(
          world(lx > 6 ? rnd(9, 20) : rnd(-21, -9), rnd(3, 15), floor, 0.8),
          indoorBus,
          { ref: 1.2 },
        );
        if (Math.random() < 0.65)
          play(pick(buffers.page), out, {
            gain: rnd(0.05, 0.09),
            rate: rnd(0.9, 1.1),
          });
        else
          play(pick(buffers.creak), out, {
            gain: rnd(0.05, 0.08),
            rate: rnd(0.8, 1.1),
          });
        setTimeout(() => out.disconnect(), 1500);
      }
      // Wall clock in the reading room.
      if (library && floor === 7 && lx < -3 && t >= timers.tick) {
        const at = Math.max(t + 0.05, Math.ceil(t));
        play(
          buffers.tick[Math.round(at) % 2],
          spot(CLOCK, indoorBus, { ref: 1 }),
          { gain: 0.09, at },
        );
        timers.tick = at + 0.5;
      }
    }
  }

  // ---------------------------------------------------------------- public
  return {
    setVolume(value) {
      volume = clamp(value, 0, 1);
      output?.gain.setTargetAtTime(volume, now(), 0.02);
    },
    get muted() {
      return muted;
    },
    setMuted(value) {
      if (!value && !ctx) init();
      if (!ctx) return muted;
      muted = value;
      const t = now();
      if (muted) {
        master.gain.setTargetAtTime(0, t, 0.06);
        setTimeout(() => muted && ctx.suspend(), 300);
      } else {
        ctx.resume();
        if (built) fadeIn();
      }
      return muted;
    },
    // Some mobile browsers only unlock audio on particular gestures; retry on each.
    resume() {
      if (ctx && !muted && ctx.state !== "running") ctx.resume();
    },
    update,
    step(surface, speed, turning) {
      playerStep(surface, speed, turning);
    },
    land(surface, impact) {
      playerLand(surface, impact);
    },
    swing(kind, side = 1) {
      if (!ready()) return;
      const t = now();
      const pan = new StereoPannerNode(ctx, { pan: -side * 0.32 });
      pan.pan.setValueAtTime(-side * 0.32, t);
      pan.pan.linearRampToValueAtTime(
        side * (kind === "hook" ? 0.23 : 0.03),
        t + 0.14,
      );
      const filter = bandpass(kind === "uppercut" ? 460 : 700, 0.72);
      chain(filter, pan, foley);
      noiseBurst(filter, t, 0.19, {
        kind: "pink",
        gain: kind === "jab" ? 0.24 : 0.38,
        attack: 0.078,
        release: 0.105,
      });
      play(pick(buffers.cloth), pan, { gain: 0.055, rate: rnd(1.25, 1.48) });
    },
    thump(kind, side = 1) {
      if (!ready()) return;
      const pan = new StereoPannerNode(ctx, { pan: -side * 0.08 });
      pan.connect(foley);
      if (!impacts) {
        play(pick(buffers.space), pan, { gain: 0.34, rate: 0.46 });
        return;
      }
      // Four takes per weight class, spaced half a second apart.
      const weight = kind === "jab" ? 0 : kind === "cross" ? 1 : 2;
      let take = Math.floor(Math.random() * 4);
      if (take === lastImpact) take = (take + 1) % 4;
      lastImpact = take;
      const source = new AudioBufferSourceNode(ctx, {
        buffer: impacts,
        playbackRate: rnd(0.96, 1.04) * (kind === "uppercut" ? 0.93 : 1),
      });
      source.connect(gainNode(0.55 + 0.09 * weight)).connect(pan);
      source.start(now(), (weight * 4 + take) * 0.5, 0.49);
    },
    jump(surface) {
      playerJump(surface);
    },
    // Called with the text an interaction returns.
    action(message) {
      if (!ready()) return;
      const t = now();
      if (message === "Lift in motion")
        (beep(foley, t, 880, 0.09, 0.05), relay(foley, 0.2));
      else if (message.includes("chai") || message.startsWith("Chai")) {
        bell(foley, t, 1494, 0.031);
        bell(foley, t + 0.109, 1824, 0.023);
        if (message.startsWith("Chai"))
          noiseBurst(chain(bandpass(2100, 0.73), foley), t + 0.17, 0.62, {
            kind: "pink",
            attack: 0.12,
            release: 0.29,
            gain: 0.09,
          });
      } else if (
        [
          "Student orientation",
          "Annual convocation",
          "Engineering showcase",
        ].includes(message)
      ) {
        relay(foley, 0.19, t);
        play(pick(buffers.key), dry, { gain: 0.09, rate: 1.16, at: t + 0.024 });
      } else if (
        message.startsWith("On the shelf") ||
        message.startsWith("Study notes")
      ) {
        play(pick(buffers.book), dry, { gain: 0.16, rate: rnd(0.9, 1.1) });
        for (let i = 0; i < 3; i++)
          play(pick(buffers.page), dry, {
            gain: 0.1,
            rate: rnd(1.3, 1.7),
            at: t + 0.35 + i * 0.12,
          });
      }
    },
    whoosh() {
      if (!ready()) return;
      const t = now(),
        band = bandpass(300, 1.3),
        pan = new StereoPannerNode(ctx, { pan: -0.6 });
      band.frequency.setValueAtTime(300, t);
      pan.pan.setValueAtTime(-0.6, t);
      band.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
      band.frequency.exponentialRampToValueAtTime(500, t + 1.1);
      pan.pan.linearRampToValueAtTime(0.6, t + 1.1);
      band.connect(pan).connect(dry);
      noiseBurst(band, t, 1.1, {
        kind: "pink",
        gain: 0.23,
        attack: 0.35,
        release: 0.6,
      });
      note(dry, t, 0.9, (u) => 45 + 20 * u, 0.045, { harm: 0, shape: 1 });
      setTimeout(() => pan.disconnect(), 1600);
    },
    // Muffle the world behind menus, like a pause screen.
    pause(value) {
      paused = value;
      if (!ready()) return;
      const t = now();
      muffle.frequency.setTargetAtTime(
        value ? 650 : 20000,
        t,
        value ? 0.08 : 0.2,
      );
      master.gain.setTargetAtTime(value ? 0.55 : 1, t, 0.15);
      play(pick(buffers.space), dry, { gain: 0.08, rate: value ? 0.72 : 0.97 });
    },
    click() {
      if (!ready()) return;
      play(pick(buffers.key), dry, { gain: 0.065, rate: rnd(0.84, 0.95) });
    },
  };
}
