const modes = ["Auto", "Performance", "High", "Ultra"];
const details = [
  "Adaptive resolution",
  "Reduced effects",
  "Native resolution and reflections",
  "Supersampling up to 4K",
];
const key = "nutech-graphics";

// Leave headroom for depth, shadow and colour attachments. The same pixel
// budget applies in portrait orientation and on high-density screens.
export function pixelRatio(width, height, dpr, mode, factor = 1) {
  const cap = Math.min(
    3840 / Math.max(width, height),
    Math.sqrt((3840 * 2160) / (width * height)),
  );
  const normal = Math.min(dpr, cap);
  if (mode === 3) return Math.min(cap, Math.max(2, dpr * 1.4));
  if (mode === 2) return normal;
  if (mode === 1) return Math.min(normal, 0.8, 1440 / Math.max(width, height));
  return Math.min(normal, 1.5, 2560 / Math.max(width, height)) * factor;
}

// Average over real, unpaused frames. Recover detail more cautiously than we
// drop it to avoid flicker when a room sits near the target frame rate.
export function adaptiveScale() {
  let frames = 0,
    seconds = 0,
    scale = 1,
    fast = 0;
  return (dt) => {
    if (dt <= 0 || dt > 0.18) return scale;
    seconds += dt;
    frames++;
    if (seconds < 2) return scale;
    const fps = frames / seconds;
    fast = fps >= 51 ? fast + 1 : 0;
    if (fps < 33) scale = Math.max(0.64, scale - (fps < 24 ? 0.18 : 0.09));
    if (fast >= 3) {
      scale = Math.min(1, scale + 0.09);
      fast = 0;
    }
    seconds = frames = 0;
    return scale;
  };
}

export function graphics(renderer, camera, sun) {
  const button = document.getElementById("quality");
  const info = document.getElementById("qualityInfo");
  let mode = 0,
    factor = 1,
    adjust = adaptiveScale();
  try {
    mode = Math.max(0, modes.indexOf(localStorage.getItem(key)));
  } catch {}
  function resize() {
    const width = Math.max(1, innerWidth);
    const height = Math.max(1, innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const ratio = pixelRatio(width, height, devicePixelRatio, mode, factor);
    renderer.setDrawingBufferSize(width, height, ratio);
    const canvas = renderer.domElement;
    info.textContent =
      canvas.width + " × " + canvas.height + " · " + details[mode];
  }
  function apply() {
    factor = 1;
    adjust = adaptiveScale();
    button.textContent = "Graphics · " + modes[mode];
    renderer.shadowMap.enabled = mode !== 1;
    sun.shadow.needsUpdate = true;
    resize();
  }
  button.onclick = () => {
    mode = (mode + 1) % modes.length;
    try {
      localStorage.setItem(key, modes[mode]);
    } catch {}
    apply();
  };
  addEventListener("resize", apply);
  apply();
  return {
    get mode() {
      return mode;
    },
    get effects() {
      return mode >= 2 || (mode === 0 && factor > 0.73);
    },
    sample(dt) {
      if (mode !== 0) return;
      const next = adjust(dt);
      if (Math.abs(next - factor) > 0.001) {
        factor = next;
        resize();
      }
    },
  };
}
