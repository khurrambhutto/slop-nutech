import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/inter/latin-600.css";
import { heights } from "./characters/proportions.js";
import "./styles/lineup.css";

export function showLineup(r, scene, camera, actors) {
  const el = (id) => document.getElementById(id);
  const panel = el("panel"),
    canvas = r.domElement;
  el("loading").remove();
  panel.prepend(canvas);
  canvas.setAttribute(
    "aria-label",
    "Six animated 3D students, shortest to tallest",
  );
  el("labels").replaceChildren(
    ...actors.map(({ root }) => {
      const row = document.createElement("div");
      const height = document.createElement("small");
      height.textContent = heights[root.name] + " cm";
      row.append(root.name, height);
      return row;
    }),
  );
  let speed = 0,
    close = false,
    yaw = -0.09,
    paused = matchMedia("(prefers-reduced-motion: reduce)").matches,
    time = 0,
    dirty = true;
  let w, h, half, drag;
  function size() {
    const dpr = Math.min(1.75, devicePixelRatio * 1.25);
    const sw = panel.clientWidth / 6,
      sh = panel.clientHeight;
    w = Math.round(sw * dpr);
    h = Math.round(sh * dpr);
    r.setSize(w * 6, h, false);
    r.setScissorTest(true);
    const height = close
      ? Math.max(0.44, (0.32 * h) / w)
      : Math.max(2.06, ((speed > 3 ? 1.37 : speed ? 1.1 : 0.845) * h) / w);
    half = height * 0.5;
    Object.assign(camera, {
      left: (-half * w) / h,
      right: (half * w) / h,
      top: half,
      bottom: -half,
    });
    camera.updateProjectionMatrix();
    dirty = true;
  }
  const range = el("orbit");
  const rotate = (a) => {
    yaw = a;
    range.value = Math.round((a * 180) / Math.PI);
    dirty = true;
  };
  range.oninput = () => {
    yaw = (Number(range.value) * Math.PI) / 180;
    dirty = true;
  };
  el("reset").onclick = () => rotate(0);
  canvas.onpointerdown = (e) => {
    if (
      e.pointerType === "touch" &&
      panel.clientWidth > el("scroll").clientWidth
    )
      return;
    drag = { x: e.clientX, a: yaw };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const a = drag.a + ((e.clientX - drag.x) * Math.PI) / 205;
    rotate(Math.atan2(Math.sin(a), Math.cos(a)));
  };
  function playback() {
    el("pause").textContent = paused ? "Resume" : "Pause";
    dirty = true;
  }
  playback();
  el("pause").onclick = () => {
    paused = !paused;
    playback();
  };
  for (const btn of document.querySelectorAll("[data-view]"))
    btn.onclick = () => {
      const view = btn.dataset.view;
      close = view === "faces";
      speed = view === "walk" ? 1.76 : view === "run" ? 5.32 : 0;
      rotate(speed ? -0.76 : -0.09);
      for (const other of document.querySelectorAll("[data-view]"))
        other.setAttribute("aria-pressed", String(btn === other));
      for (let j = 0; j < actors.length; j++)
        for (let f = 0; f < 60; f++) actors[j].animate(1 / 60, speed, false);
      size();
    };
  new ResizeObserver(size).observe(panel);
  size();
  for (const a of actors)
    for (let k = 0; k < 30; k++) a.animate(1 / 60, 0, false);
  if (new URLSearchParams(location.search).get("view") === "faces") {
    document.querySelector('[data-view="faces"]').click();
    rotate(0);
  }
  function frame(t) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.06, (t - time) / 1000);
    if (!dirty && (paused || dt < 0.03)) return;
    time = t;
    dirty = false;
    for (let j = 0; j < actors.length; j++) {
      const f = actors[j];
      for (const actor of actors) actor.root.visible = actor === f;
      f.root.rotation.y = Math.PI + yaw;
      if (!paused) f.animate(dt, speed, false);
      const center = close
        ? 1.645 * f.root.userData.bodyScale
        : Math.min(half - 0.084, 0.976);
      camera.position.set(0, center - (close ? 0.13 : 0), 3);
      camera.lookAt(0, center, 0);
      r.setScissor(j * w, 0, w, h);
      r.setViewport(j * w, 0, w, h);
      r.render(scene, camera);
    }
  }
  requestAnimationFrame(frame);
}
