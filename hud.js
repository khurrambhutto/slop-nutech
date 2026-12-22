// Everything drawn over the world while playing: compass, key hints, the
// discovery banner and the player card. Text only changes when it needs to.
const $ = (id) => document.getElementById(id);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function text(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

// A settings row. Assistive technology reads "Label · Value".
export function setting(button, label, value) {
  const parts = [label, " · ", value].map((part, i) => {
    const node = document.createElement(i === 2 ? "b" : "span");
    node.textContent = part;
    if (i === 1) node.className = "dot";
    return node;
  });
  button.replaceChildren(...parts);
}

// An action prompt with its key on a cap.
export function prompt(button, key, label) {
  if (button.dataset.label === label) return;
  button.dataset.label = label;
  const cap = document.createElement("kbd"),
    name = document.createElement("span");
  cap.textContent = key;
  name.textContent = label;
  button.replaceChildren(cap, name);
}

const hints = {
  walk: [
    ["WASD", "Move"],
    ["Shift", "Sprint"],
    ["Space", "Jump"],
    ["X", "Punch"],
    ["B", "Bird’s-eye"],
    ["M", "Map"],
    ["Esc", "Pause"],
  ],
  aerial: [
    ["WASD", "Fly"],
    ["Drag", "Turn"],
    ["Scroll", "Zoom"],
    ["Shift", "Faster"],
    ["M", "Map"],
    ["B", "Land"],
  ],
  seated: [
    ["T", "Talk"],
    ["E", "Stand up"],
    ["M", "Map"],
    ["Esc", "Pause"],
  ],
  ride: [["Esc", "Pause"]],
};

export function makeHud({ places, north }) {
  const compass = $("compass"),
    ctx = compass.getContext("2d");
  const bar = document.querySelector("aside");
  const width = 460,
    height = 52,
    span = 2.1;
  let drawn = "",
    hinted = "",
    bannerTimer;
  const cardinals = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

  function drawCompass(yaw, pos, landmarks) {
    const key = [yaw.toFixed(3), pos.x.toFixed(1), pos.z.toFixed(1), landmarks].join();
    if (key === drawn) return;
    drawn = key;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (compass.width !== width * dpr) {
      compass.width = width * dpr;
      compass.height = height * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const at = (angle) => {
      const a = wrap(yaw - angle);
      return Math.abs(a) > span / 2 ? null : a / span;
    };
    const fade = (u) => Math.min(1, (0.5 - Math.abs(u)) * 6);
    for (let i = 0; i < 72; i++) {
      const u = at(north - (i * Math.PI) / 36);
      if (u === null) continue;
      const x = width * (0.5 + u);
      ctx.globalAlpha = fade(u);
      if (i % 9 === 0) {
        const main = i % 18 === 0;
        ctx.fillStyle = i ? "#fffaf0" : "#ffda79";
        ctx.font = (main ? "700 20px" : "600 13px") + ' "Barlow Condensed", sans-serif';
        ctx.fillText(cardinals[i / 9], x, 13);
      } else {
        ctx.fillStyle = "#ffffff80";
        ctx.fillRect(x - 0.5, i % 3 ? 11 : 9, 1, i % 3 ? 4 : 8);
      }
    }
    if (landmarks) {
      let nearest = null;
      for (const [name, , , , px, pz] of places) {
        const dx = px - pos.x,
          dz = pz - pos.z,
          distance = Math.hypot(dx, dz);
        if (distance < 9) continue;
        const u = at(Math.atan2(-dx, -dz));
        if (u === null) continue;
        const x = width * (0.5 + u),
          r = distance < 70 ? 4.5 : 3.4;
        ctx.globalAlpha = fade(u) * (distance < 120 ? 1 : 0.6);
        ctx.fillStyle = "#ffda79";
        ctx.beginPath();
        ctx.moveTo(x, 28 - r);
        ctx.lineTo(x + r, 28);
        ctx.lineTo(x, 28 + r);
        ctx.lineTo(x - r, 28);
        ctx.fill();
        if (Math.abs(u) < 0.09 && (!nearest || Math.abs(u) < Math.abs(nearest.u)))
          nearest = { u, x, name, distance };
      }
      if (nearest) {
        ctx.globalAlpha = 1;
        ctx.font = "600 12px Inter, sans-serif";
        ctx.shadowColor = "#04131d";
        ctx.shadowBlur = 5;
        ctx.fillStyle = "#fffaf0";
        ctx.fillText(
          nearest.name + "  " + Math.round(nearest.distance) + " m",
          width / 2,
          44,
        );
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffda79";
    ctx.beginPath();
    ctx.moveTo(width / 2 - 5, 0);
    ctx.lineTo(width / 2 + 5, 0);
    ctx.lineTo(width / 2, 5);
    ctx.fill();
  }
  function showHints(mode) {
    if (mode === hinted) return;
    hinted = mode;
    bar.replaceChildren(
      ...hints[mode].map(([key, label]) => {
        const item = document.createElement("div"),
          cap = document.createElement("kbd");
        cap.textContent = key;
        item.append(cap, label);
        return item;
      }),
    );
  }
  function discover(name, count, total) {
    const banner = $("discovery");
    banner.querySelector("strong").textContent = name;
    banner.querySelector("span").textContent = count + " of " + total + " places";
    banner.classList.remove("show");
    void banner.offsetWidth;
    banner.classList.add("show");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => banner.classList.remove("show"), 3600);
  }
  function stars(count) {
    text($("cupStars"), "★".repeat(count) + "☆".repeat(6 - count));
  }
  function status(entries) {
    for (const [id, value] of Object.entries(entries)) text($(id), String(value));
  }
  return { compass: drawCompass, hints: showHints, discover, stars, status };
}
