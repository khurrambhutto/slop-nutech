import { expression } from "./expression";
import { fitStudent } from "./proportions";
import { locomotion } from "./motion";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import * as T from "three";
import { createStudent, model } from "./player";
import { groundHeight } from "../outdoors/layout";
import { base, level } from "../indoors/floors";

// World positions for outdoor arrivals and local coordinates inside the library.
const homes = [
  ["Khurram", "Academic Block", -10.85, -99.2, -2.68],
  ["Saqlain", "Main Walkway", -60.5, -39.5, 1.8],
  ["Ali", "Library · 6", -14.8, 4.28, -2.05, 6],
  ["Anas", "Friendship Park", 16.7, -18.6, 0.2],
  ["Sami", "Reading Room · 7", -12.65, 5.34, -1.96, 7],
  ["Saqib", "Academic Block", -6.32, -99.8, 2.58],
];
export function createFriends(scene) {
  return homes.map(([name, label, x, z, yaw, floor]) => {
    const actor = createStudent(scene, "friends/" + name, 0xffffff, true, "friend");
    actor.root.visible = false;
    actor.home = {
      label,
      yaw,
      level: floor,
      position: floor
        ? new T.Vector3(x - 7, base + level * floor + 0.012, -128 - z)
        : new T.Vector3(x, groundHeight(x, z) + 0.014, z),
    };
    actor.root.position.copy(actor.home.position);
    actor.root.rotation.y = yaw;
    return actor;
  });
}

export function characterPicker(friends, choose) {
  const el = (id) => document.getElementById(id);
  const canvas = el("turntable"),
    roster = el("roster"),
    play = el("playAs");
  const stage = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  const key = new T.DirectionalLight(0xfff3e8, 2.14),
    rim = new T.DirectionalLight(0xe2f5ff, 3.13);
  key.position.set(-2.9, 4.7, 4.35);
  key.target.position.set(0, 1.03, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -1.15,
    right: 1.15,
    top: 1.15,
    bottom: -1.15,
    near: 3,
    far: 10,
  });
  key.shadow.normalBias = 0.003;
  key.shadow.bias = -0.00028;
  key.shadow.radius = 2.4;
  stage.add(key.target);
  rim.position.set(2, 2, -3);
  stage.add(key, rim, new T.HemisphereLight(0xf7fbff, 0xffe9d8, 1.92));
  const disc = document.createElement("canvas");
  disc.width = disc.height = 128;
  const ctx = disc.getContext("2d");
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(10,46,43,.31)");
  grad.addColorStop(0.46, "rgba(10,46,43,.16)");
  grad.addColorStop(1, "rgba(10,46,43,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const contact = new T.Mesh(
    new T.PlaneGeometry(1.07, 0.114),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(disc),
      transparent: true,
      depthWrite: false,
    }),
  );
  contact.position.set(0, 0.003, -0.42);
  stage.add(contact);
  let renderer,
    selected = 0,
    yaw = -0.1,
    full = false,
    gait = 0,
    dragging;
  const portraits = [],
    models = [],
    poses = [];
  // Keep separate turntable skeletons while sharing the in-game movement driver.
  const ready = Promise.all(
    homes.map(async ([name], index) => {
      const gltf = await model("friends/" + name);

      const obj = clone(gltf.scene);
      fitStudent(obj, name);
      obj.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          o.castShadow = o.receiveShadow = true;
        }
      });
      const mixer = new T.AnimationMixer(obj);
      const clip = (label) => {
        const anim = T.AnimationClip.findByName(gltf.animations, label).clone();
        anim.tracks = anim.tracks.filter(
          (t) =>
            t.name.endsWith(".quaternion") || t.name.endsWith("Hips.position"),
        );
        const hips = anim.tracks.find((t) => t.name.endsWith("Hips.position"));
        if (hips)
          for (let j = 0; j < hips.values.length; j += 3)
            hips.values[j] = hips.values[j + 2] = 0;
        return mixer.clipAction(anim);
      };
      const rest = clip("Idle").play();
      rest.time = 0.44;
      const face = expression(obj, name),
        move = locomotion(obj, mixer, rest, clip("Walk"));
      poses[index] = (dt, speed, jumping) => {
        move(dt, speed, jumping);
        face(dt, speed);
      };
      poses[index](1 / 60, 0, false);
      obj.visible = false;
      stage.add(obj);
      models[index] = obj;
    }),
  );
  function draw(thumb = false) {
    if (!renderer || (!canvas.clientWidth && !thumb)) return;
    const width = thumb
      ? 320
      : Math.round(canvas.clientWidth * Math.min(devicePixelRatio * 1.4, 2));
    const height = thumb
      ? 240
      : Math.round(canvas.clientHeight * Math.min(devicePixelRatio * 1.4, 2));
    const aspect = width / height;
    if (canvas.width !== width || canvas.height !== height)
      renderer.setSize(width, height, false);
    const factor = models[selected].scale.y;
    const size = thumb
      ? 0.49 * factor
      : full
        ? Math.max(2.33, (gait ? 1.42 : 0.91) / aspect)
        : factor * Math.max(0.739, 0.449 / aspect);
    const center = thumb ? 1.62 * factor : full ? 0.825 : 1.546 * factor;
    contact.visible = full && !thumb;
    camera.position.set(0, center - (full && !thumb ? 0 : 0.235), 3);
    camera.lookAt(0, center, 0);
    Object.assign(camera, {
      top: size / 2,
      bottom: -size / 2,
      left: (-size * aspect) / 2,
      right: (size * aspect) / 2,
    });
    camera.updateProjectionMatrix();
    models.forEach((obj, i) => {
      obj.visible = i === selected;
    });
    models[selected].rotation.y = yaw;
    renderer.render(stage, camera);
  }
  function select(index) {
    selected = index;
    if (!full) yaw = -0.155;
    for (const [i, button] of [...roster.children].entries())
      button.setAttribute("aria-pressed", String(i === index));
    play.textContent = "Play as " + homes[index][0];
    draw();
  }
  function badge(i) {
    const button = el("character"),
      icon = button.querySelector("canvas");
    const ctx = icon.getContext("2d");
    ctx.clearRect(0, 0, icon.width, icon.height);
    ctx.drawImage(portraits[i], 40, 0, 240, 240, 0, 0, icon.width, icon.height);
    button.querySelector("span").textContent = homes[i][0];
    button.setAttribute(
      "aria-label",
      "Choose character. Playing as " + homes[i][0],
    );
  }
  // Keep the live preview isolated from the paused game. Do no work
  // when another dialog is visible or the player prefers reduced motion.
  let loop = 0,
    lastFrame = 0;
  function idle(now) {
    loop = 0;
    if (
      !canvas.clientWidth ||
      document.hidden ||
      (!gait && matchMedia("(prefers-reduced-motion: reduce)").matches)
    )
      return;
    if (now - lastFrame >= 1000 / 60 - 1 && dragging == null) {
      poses[selected](
        Math.min(0.05, (now - lastFrame) / 1000),
        [0, 1.76, 5.32][gait],
        false,
      );
      lastFrame = now;
      draw();
    }
    loop = requestAnimationFrame(idle);
  }
  function animate() {
    if (!loop && renderer && canvas.clientWidth)
      loop = requestAnimationFrame(idle);
  }
  document.addEventListener("visibilitychange", animate);
  const rotate = (amount) => {
    yaw += amount;
    draw();
  };
  el("turnLeft").onclick = () => rotate(-Math.PI / 2);
  el("turnRight").onclick = () => rotate(Math.PI / 2);
  el("gait").onclick = () => {
    gait = (gait + 1) % 3;
    el("gait").textContent = ["Walk", "Run", "Idle"][gait];
    if (gait) {
      full = true;
      el("zoomActor").textContent = "Close-up";
      if (Math.abs(yaw) < 0.25) yaw = -0.73;
    }
    animate();
    draw();
  };
  el("zoomActor").onclick = () => {
    full = !full;
    if (!full) {
      gait = 0;
      el("gait").textContent = "Walk";
    }
    el("zoomActor").textContent = full ? "Close-up" : "Full body";
    draw();
  };
  canvas.onpointerdown = (e) => {
    dragging = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (dragging == null) return;
    rotate(((e.clientX - dragging) * Math.PI * 2) / canvas.clientWidth);
    dragging = e.clientX;
  };
  canvas.onlostpointercapture = () => (dragging = null);
  canvas.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      rotate(e.key === "ArrowLeft" ? -0.22 : 0.22);
    }
  };
  play.onclick = () => {
    badge(selected);
    choose(friends[selected]);
  };
  function portrait(i) {
    selected = i;
    draw(true);
    const img = document.createElement("canvas");
    img.width = 320;
    img.height = 240;
    img.getContext("2d").drawImage(canvas, 0, 0);
    portraits[i] = img;
    return img;
  }
  return {
    ready: false,
    loaded: ready,
    portrait(friend) {
      const i = friends.indexOf(friend);
      return portraits[i];
    },
    init() {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      // Draw every portrait now, while the context is alive.
      for (let i = 0; i < homes.length; i++) portrait(i);
      badge(0);
      new ResizeObserver(() => draw()).observe(canvas);
      // The portraits are drawn now. Release this second WebGL context and
      // its copies of all six characters until the picker is visible again,
      // which keeps GPU memory low on phones. Three.js restores it on demand.
      const section = canvas.closest("section");
      let asleep = false;
      const sleep = () => {
        const hidden = section.hidden || !section.closest("dialog")?.open;
        if (hidden === asleep) return;
        asleep = hidden;
        if (hidden) {
          cancelAnimationFrame(loop);
          loop = 0;
          renderer.forceContextLoss();
        } else renderer.forceContextRestore();
      };
      canvas.addEventListener("webglcontextrestored", () => {
        renderer.shadowMap.needsUpdate = true;
        draw();
        animate();
      });
      const watch = new MutationObserver(sleep);
      watch.observe(section, { attributes: true, attributeFilter: ["hidden"] });
      watch.observe(section.closest("dialog"), {
        attributes: true,
        attributeFilter: ["open"],
      });
      sleep();
      this.ready = true;
    },
    open(player, wins) {
      if (!roster.children.length) {
        for (const [i, [name]] of homes.entries()) {
          const button = document.createElement("button");
          const title = document.createElement("b");
          title.textContent = name;
          button.append(portraits[i], title, document.createElement("span"));
          button.onclick = () => select(i);
          roster.append(button);
        }
      }
      gait = 0;
      full = false;
      el("zoomActor").textContent = "Full body";
      el("gait").textContent = "Walk";
      const index = friends.indexOf(player);
      for (let i = 0; i < homes.length; i++) {
        const won = wins.has(homes[i][0]);
        roster.children[i].classList.toggle("cupWin", won);
        roster.children[i].title = won ? "Campus Cup match won" : "";
        roster.children[i].lastChild.textContent =
          i === index ? "Playing now" : friends[i].trail ? "With you" : homes[i][1];
      }
      select(index);
      animate();
      roster.children[index].focus({ preventScroll: true });
    },
  };
}
