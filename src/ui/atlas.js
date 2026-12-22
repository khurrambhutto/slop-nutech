import {
  bounds,
  paths,
  medians,
  places,
  terrace,
  buildings,
  gate,
  mapBearing,
} from "../outdoors/layout";

const pi = Math.PI;
function disk(ctx, x, y, r, fill, stroke, line = 1) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * pi);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}
function mark(ctx, x, y, text, font, color) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}
function rect(ctx, x, z, w, d, color, border, edge = 0.55) {
  ctx.fillStyle = color;
  ctx.fillRect(x - w / 2, z - d / 2, w, d);
  if (border) {
    ctx.lineWidth = edge;
    ctx.strokeStyle = border;
    ctx.strokeRect(x - w / 2, z - d / 2, w, d);
  }
}
function paper(trees) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 1920;
  const ctx = sheet.getContext("2d");
  ctx.translate(960, 960);
  ctx.scale(6, 6);
  ctx.translate(15, 57);
  rect(ctx, -15, -57, 360, 360, "#1b3638");
  for (let i = -240; i <= 220; i += 10) {
    rect(ctx, i, -57, 0.092, 340, "#315054");
    rect(ctx, -15, i, 340, 0.092, "#315054");
  }
  rect(
    ctx,
    (bounds.left + bounds.right) / 2,
    (bounds.back + bounds.front) / 2,
    bounds.right - bounds.left,
    bounds.front - bounds.back,
    "#456e5b",
    "#799685",
  );
  for (const tile of paths) rect(ctx, ...tile, "#9dada6", "#728e83", 1.15);
  for (const tile of paths) rect(ctx, ...tile, "#9dada6");
  rect(ctx, -109, -57, 14, 324, "#728482");
  for (let i = -210; i < 120; i += 5) rect(ctx, -109, i, 0.47, 2.16, "#ccd5cb");
  rect(ctx, -6, -35, 202, 1.18, "#c1c7bb");
  for (const tile of medians) rect(ctx, ...tile, "#365e53", "#526f57");
  for (let i = 0; i < 8; i++) {
    let a = (i * pi) / 4;
    ctx.save();
    ctx.translate(12, 6);
    ctx.rotate(a);
    rect(ctx, 0, 14, 2.6, 24, "#a5aca0");
    ctx.restore();
  }
  disk(ctx, 12, 6, 5.8, "#9bafa1");
  disk(ctx, 12, 6, 3.4, "#537650");
  for (const [x, z, r] of trees) {
    disk(ctx, x + 0.49, z + 0.67, r, "#234a40a0");
    disk(ctx, x, z, r, "#325845", "#64826a", 0.29);
    disk(ctx, x - r * 0.11, z - r * 0.19, r * 0.73, "#537959");
  }
  for (const [id, [x, z, w, d]] of Object.entries(buildings)) {
    const fill =
      id === "academic" ? "#f0ddae" : id === "labs" ? "#83afd1" : "#cccdc1";
    rect(ctx, x + 1.1, z + 1.66, w, d, "#20363691");
    rect(ctx, x, z, w, d, fill, "#26444a", 0.77);
    rect(ctx, x, z, w - 2.3, d - 2.3, fill, "#ffffffad", 0.36);
    for (let u = x - w / 2 + 3; u < x + w / 2 - 2; u += 3.6)
      rect(ctx, u, z, 0.22, d - 4, "#6273764f");
  }
  rect(ctx, gate.x, gate.z, 6, 37, "#d4c0a3", "#294249");
  rect(ctx, gate.x, gate.z, 5.7, 18, "#8a9897");
  rect(ctx, gate.x, gate.z, 6.6, 3.93, "#e9dfc8");
  rect(ctx, 61, -62, 4.4, 4.4, "#e5a674", "#804b3e");
  const { start, run, end, z, half } = terrace;
  rect(ctx, (start + end) / 2, z, end - start, 24.6, "#b5b39c", "#576865");
  rect(
    ctx,
    (start + end + run) / 2,
    z,
    end - start - run,
    24.2,
    "#efe9d8",
    "#627f7b",
  );
  for (let i = 0; i < 11; i++)
    rect(ctx, start + i * 0.49, z, 0.2, half * 2, "#374d4a");
  rect(ctx, -7, -125.7, 8.48, 5.3, "#dfd2b3", "#395456");
  for (let i = 0; i < 10; i++)
    rect(ctx, -7, -124 + i * 0.44, 5.35, 0.28, "#485756");
  return sheet;
}

export function makeAtlas(trees) {
  const chart = paper(trees);
  const targets = [];
  function draw(el, big, pos, yaw, room, blocks, office, floor, highlight) {
    const ctx = el.getContext("2d"),
      w = el.width,
      h = el.height;
    const local = room && !big;
    const zoom = big ? Math.min(w / 278, h / 268) : local ? 16 : 4.45;
    const cx = big ? -14 : pos.x,
      cz = big ? -58 : pos.z;
    const angle = big ? mapBearing : yaw;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const xy = (x, z) => [
      w / 2 + ((x - cx) * c - (z - cz) * s) * zoom,
      h / 2 + ((x - cx) * s + (z - cz) * c) * zoom,
    ];
    ctx.fillStyle = "#1b3638";
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(angle);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cz);
    ctx.drawImage(chart, -175, -217, 320, 320);
    if (local && office) {
      rect(ctx, 12.5, -77, 69, 27, "#e2d7b9", "#283e3e");
      rect(ctx, -9.5, -77, 24, 22.9, "#a5b2a6");
      rect(ctx, 3, -77, 5.75, 22.9, "#b39065");
      for (const [a, b, c, d, h] of blocks)
        rect(
          ctx,
          -22 + (b + d) / 2,
          -77 + (a + c) / 2,
          d - b,
          c - a,
          h === 1.1 ? "#6a3835" : "#44585a",
        );
    } else if (local) {
      rect(ctx, -7, -137, 46, 18, "#dcd6ba", "#283e3e");
      if (floor === 0) {
        rect(ctx, -25.87, -125.25, 8.26, 5.7, "#dcd6ba");
        rect(ctx, -19.12, -123.54, 5.24, 1.86, "#b6ab91");
        rect(ctx, -17.5, -121.49, 2.2, 2.24, "#b6ab91");
        rect(ctx, -14.23, -121.36, 4.34, 1.89, "#977248");
        for (let i = 0; i < 13; i++)
          rect(ctx, -16.23 + i * 0.334, -121.36, 0.06, 1.89, "#f6d9a6");
      }
      rect(ctx, -7, -137, 15, 18, "#a5b2a6");
      for (const [a, b, c, d] of blocks)
        rect(ctx, (a + c) / 2 - 7, -128 - (b + d) / 2, c - a, d - b, "#44585a");
      rect(ctx, -7, -139, 4.92, 2.23, "#c09549");
      if (floor < 4) rect(ctx, -2, -139.25, 2.8, 7.5, "#977248");
      if (floor < 4)
        for (let i = 0; i < 11; i++)
          rect(ctx, -2, -143 + i * 0.66, 2.81, 0.097, "#f6d9a6");
    }
    ctx.restore();
    if (!local) {
      if (big) targets.length = 0;
      places.forEach(([, , , , x, z], i) => {
        let [u, v] = xy(x, z);
        if (big) {
          if (Math.hypot(x - pos.x, z - pos.z) < 10) {
            ctx.strokeStyle = "#173438";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(u, v);
            ctx.lineTo((u += 39), (v -= 38));
            ctx.stroke();
          }
          targets.push([u, v, i]);
        }
        if (!big && Math.hypot(x - pos.x, z - pos.z) < 6) return;
        const over = big && i === highlight;
        if (over) disk(ctx, u, v, 35, "#ffffda5a", "#faf4e2", 2);
        disk(
          ctx,
          u,
          v,
          big ? 24 : 8,
          over ? "#ffda7c" : big ? "#123238" : "#ffda7c",
          big ? "#f8e6b8" : "#254b4c",
          big ? 3 : 2,
        );
        if (big)
          mark(
            ctx,
            u,
            v + 1,
            String(i + 1),
            "bold 24px Inter, sans-serif",
            over ? "#122e32" : "#ffdf95",
          );
      });
    }
    const [u, v] = xy(pos.x, pos.z);
    ctx.save();
    ctx.translate(u, v);
    ctx.rotate(angle - yaw);
    if (big) ctx.scale(1.06, 1.06);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, big ? 65 : 110, -2.14, -1.001);
    ctx.closePath();
    const beam = ctx.createRadialGradient(0, 0, 13, 0, 0, 108);
    beam.addColorStop(0, "#fff2b9ba");
    beam.addColorStop(1, "#fff2b900");
    ctx.fillStyle = beam;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(18, 19);
    ctx.lineTo(0, 11);
    ctx.lineTo(-18, 19);
    ctx.closePath();
    ctx.fillStyle = "#ffd65e";
    ctx.fill();
    ctx.strokeStyle = "#152e2e";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
    if (big) {
      const len = zoom * 20;
      ctx.strokeStyle = "#f6ebc8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(41, h - 44);
      ctx.lineTo(41, h - 35);
      ctx.lineTo(41 + len, h - 35);
      ctx.lineTo(41 + len, h - 44);
      ctx.stroke();
      mark(
        ctx,
        41 + len * 0.5,
        h - 63,
        "20 m",
        "bold 22px Inter, sans-serif",
        "#f0eacb",
      );
    }
    let nx = w - 56,
      ny = 56;
    if (!big) {
      for (let j = 0; j < 36; j++) {
        const a = (j * pi) / 18 + angle - mapBearing;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, w / 2 - 6, a - 0.004, a + 0.004);
        ctx.lineWidth = j % 9 ? 5 : 14;
        ctx.strokeStyle = j % 9 ? "#ffffffab" : "white";
        ctx.stroke();
      }
      const north = angle - mapBearing;
      nx = w / 2 + Math.sin(north) * (w / 2 - 31);
      ny = h / 2 - Math.cos(north) * (w / 2 - 31);
    }
    disk(ctx, nx, ny, big ? 29 : 23, "#142f35", "#ffffff66", 2);
    mark(ctx, nx, ny + 1, "N", "bold 26px Inter, sans-serif", "#fff6db");
  }
  return { draw, targets };
}
