import { MathUtils, Vector3 } from "three";
import { bounds, groundHeight, places } from "../outdoors/layout";

const { clamp, damp, smootherstep, lerp } = MathUtils;
// Label heights sit just above each landmark's roof or canopy.
const heights = [13, 8, 19, 42, 20, 19, 16, 26, 14, 8];

// A drone camera over the campus. It pans and orbits independently of the
// player, who stays put. Selecting a landmark travels there.
export function birdsEye({ camera, layer, travel }) {
  const focus = new Vector3(),
    from = new Vector3(),
    target = new Vector3(),
    goal = new Vector3(),
    point = new Vector3();
  let active = false,
    rise = 0,
    yaw = 0,
    pitch = 0.9,
    distance = 122,
    zoom = 122;
  const fromQuaternion = camera.quaternion.clone(),
    aim = camera.quaternion.clone();
  const pins = places.map(([name, , , , x, z], i) => {
    const button = document.createElement("button");
    button.className = "landmark";
    button.innerHTML = `<b>${i + 1}</b><span></span>`;
    button.lastChild.textContent = name;
    button.setAttribute("aria-label", "Travel to " + name);
    button.onclick = () => travel(i);
    layer.append(button);
    return { node: button, x, y: heights[i], z };
  });
  const you = document.createElement("div");
  you.className = "landmark you";
  you.innerHTML = "<span>You</span>";
  layer.append(you);
  pins.push({ node: you, you: true });

  function start(position, heading) {
    active = true;
    rise = 0;
    yaw = heading;
    pitch = 0.86;
    distance = zoom = 122;
    from.copy(camera.position);
    fromQuaternion.copy(camera.quaternion);
    // Open on the player, nudged towards the middle of the campus.
    focus.set(lerp(position.x, -12, 0.35), 0, lerp(position.z, -62, 0.35));
    focus.y = groundHeight(focus.x, focus.z);
    layer.hidden = false;
  }
  function stop() {
    active = false;
    layer.hidden = true;
  }
  function look(dx, dy) {
    yaw -= dx * 0.005;
    pitch = clamp(pitch + dy * 0.004, 0.3, 1.5);
  }
  function scale(amount) {
    zoom = clamp(zoom * amount, 28, 175);
  }
  function place(node, x, y, z, below = false) {
    point.set(x, y, z).project(camera);
    const hidden =
      point.z > 1 || Math.abs(point.x) > 1.02 || point.y > 0.8 || point.y < (point.x < -0.4 ? -0.55 : -0.8) || rise < 0.8;
    node.hidden = hidden;
    if (!hidden)
      node.style.transform = `translate(${((point.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((0.5 - point.y * 0.5) * innerHeight).toFixed(1)}px) translate(-50%,${below ? 16 : -100}${below ? "px" : "%"})`;
  }
  function update(dt, input, spin, player) {
    rise = Math.min(1, rise + dt / 1.15);
    yaw += spin * dt * 1.4;
    distance = damp(distance, zoom, 9, dt);
    const speed = distance * 0.75 * dt,
      s = Math.sin(yaw),
      c = Math.cos(yaw);
    focus.x = clamp(focus.x + (c * input.x + s * input.z) * speed, bounds.left, bounds.right);
    focus.z = clamp(focus.z + (c * input.z - s * input.x) * speed, bounds.back, bounds.front);
    focus.y = groundHeight(focus.x, focus.z);
    const flat = Math.cos(pitch) * distance;
    goal.set(focus.x + s * flat, focus.y + Math.sin(pitch) * distance, focus.z + c * flat);
    const t = smootherstep(rise, 0, 1);
    camera.position.lerpVectors(from, goal, t);
    // Climb before drifting sideways, clear of nearby roofs.
    camera.position.y = lerp(from.y, goal.y, Math.min(1, t * 1.35));
    target.copy(focus);
    aim.copy(camera.quaternion);
    camera.lookAt(target);
    if (t < 1) {
      aim.copy(camera.quaternion);
      camera.quaternion.copy(fromQuaternion).slerp(aim, t);
    }
    camera.updateMatrixWorld();
    for (const pin of pins)
      if (pin.you) place(pin.node, player.x, player.y, player.z, true);
      else place(pin.node, pin.x, pin.y, pin.z);
  }
  return {
    start,
    stop,
    update,
    look,
    scale,
    focus,
    get active() {
      return active;
    },
    get yaw() {
      return yaw;
    },
  };
}
