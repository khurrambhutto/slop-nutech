import { loadResources, texture } from "./engine/resources";
import { characterShadows } from "./engine/shadows";
import { graphics } from "./engine/graphics";
import { directory } from "./ui/navigation";
import {
  makeAdmin,
  adminPlaces,
  inAdmin,
  adminLocation,
  adminHeight,
} from "./outdoors/admin";
import { contact, friendlySpar, isStudent, makePunch } from "./play/punch";
import { campusActions } from "./play/social";
import { scenes } from "./play/scenes";
import { companions } from "./characters/companions";
import { bounds, groundHeight, outdoorLocation, paved } from "./outdoors/layout";
import { floorAt, stops, cafeEntry } from "./indoors/floors";
import { stairwell } from "./indoors/library";
import { makeAtlas } from "./ui/atlas";
import { createFinish } from "./engine/light";
import { terraceHeight } from "./outdoors/courtyard";
import {
  makeInterior,
  base,
  level,
  destinations,
  location as roomAt,
} from "./indoors/interior";
import { wind } from "./engine/wind";
import * as T from "three";
import { createCampus, paint, places, walls, trees } from "./outdoors/campus";
import { pedestrians } from "./characters/player";
import { slidePastPeople } from "./engine/collision";
import { createFriends, characterPicker } from "./characters/friends";
import { createAudio } from "./engine/audio";
import { makeHud, prompt, setting } from "./ui/hud";
import { makeReactions, speechBubbles } from "./play/reactions";
import { birdsEye } from "./ui/aerial";
import { mapBearing } from "./outdoors/layout";
loadResources();
const $ = (id) => document.getElementById(id);
const canvas = $("world"),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(70, 1, 0.045, 370);
const renderer = new T.WebGLRenderer({
  canvas,
  // createFinish renders every frame through its own multisampled target.
  antialias: false,
  powerPreference: "high-performance",
});
// Draw near surfaces first so the depth test skips hidden facades, grass and
// foliage behind them. The sky fills only what is left.
renderer.setOpaqueSort(
  (a, b) =>
    a.groupOrder - b.groupOrder ||
    a.renderOrder - b.renderOrder ||
    a.z - b.z ||
    a.id - b.id,
);
const drawScene = createFinish(renderer, camera);
// Chromium can drop the WebGL context when the GPU runs out of memory or its
// process restarts. Three.js restores its state; refresh the cached shadows
// and offer a reload if the browser does not hand the context back.
const graphicsNotice = document.createElement("div");
graphicsNotice.id = "graphicsLost";
graphicsNotice.hidden = true;
graphicsNotice.innerHTML =
  "<strong>Restoring graphics…</strong><button>Reload</button>";
graphicsNotice.querySelector("button").onclick = () => location.reload();
document.body.append(graphicsNotice);
let restoreTimer;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  graphicsNotice.hidden = false;
  graphicsNotice.querySelector("button").hidden = true;
  clearTimeout(restoreTimer);
  restoreTimer = setTimeout(() => {
    graphicsNotice.querySelector("strong").textContent =
      "The browser stopped the 3D view.";
    graphicsNotice.querySelector("button").hidden = false;
  }, 4000);
});
canvas.addEventListener("webglcontextrestored", () => {
  clearTimeout(restoreTimer);
  graphicsNotice.hidden = true;
  graphicsNotice.querySelector("strong").textContent = "Restoring graphics…";
  renderer.shadowMap.needsUpdate = true;
  sun.shadow.needsUpdate = true;
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = T.PCFShadowMap;
scene.fog = new T.FogExp2(0xdbe6ea, 0.0032);
const sun = new T.DirectionalLight(0xfff7e8, 3.7);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -46,
  right: 46,
  top: 46,
  bottom: -46,
  near: 1,
  far: 180,
});
sun.shadow.normalBias = 0.036;
sun.shadow.bias = -0.00024;
scene.add(sun, sun.target, new T.HemisphereLight(0xdfeeff, 0xf1ead8, 2.05));
const skyMap = texture("dusk.jpg");
const skyMaterial = new T.MeshBasicMaterial({
  map: skyMap,
  side: T.BackSide,
  fog: false,
});
// The panorama supplies the clouds. Grade it to a hazy late morning.
skyMaterial.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #include <map_fragment>
    vec3 raw = diffuseColor.rgb;
    float height = clamp((vMapUv.y - .5) * 2.6, 0., 1.);
    float cloud = smoothstep(.36, .95, raw.r / max(raw.b, .02));
    vec3 clear = mix(vec3(.70, .82, .90), vec3(.19, .43, .74), pow(height, .8));
    vec3 white = vec3(.93, .95, .96) * mix(.86, 1.02, smoothstep(.12, .6, raw.g));
    diffuseColor.rgb = mix(clear, white, cloud * mix(.55, .9, smoothstep(0., .25, height)));
    `,
  );
};
const sky = new T.Mesh(new T.SphereGeometry(300, 64, 32), skyMaterial);
sky.renderOrder = 10;
sky.scale.x = -1;
sky.rotation.y = -1.02;
scene.add(sky);
const exterior = new T.Group();
scene.add(exterior);
const shadows = characterShadows(renderer);
const outsideReady = createCampus(exterior, shadows.receive);
const atlas = makeAtlas(trees);
const interior = makeInterior(scene);
const admin = makeAdmin(scene);
const friends = createFriends(scene);
let player = friends[0],
  pos = player.root.position;
const shadowTexture = paint(64, 64, (c) => {
  let g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#15112699");
  g.addColorStop(1, "#15112600");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
});
const walkers = pedestrians(scene, shadowTexture, interior.seats, friends, clear);
const group = companions(clear, terrain, walkers.people);
const sound = createAudio();
const spar = friendlySpar(clear, sound, (other) => {
  toast((other.root.name || "A student") + " tagged you back!");
});
const bubbles = speechBubbles($("speech"), camera);
const reactions = makeReactions({ people: walkers.people, clear, terrain, bubbles });
function struck(person, yaw, kind) {
  reactions.hit(person, yaw, kind);
  // Someone running away is done sparring.
  if (person.fleeing) spar.cancel();
  else spar.answer(person);
}
function playerPunch() {
  return makePunch(player, walkers.people, sound, clear, strikeDirection, struck);
}
let punch = playerPunch();
const blob = new T.Mesh(
  new T.PlaneGeometry(1.36, 1),
  new T.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
  }),
);
blob.rotation.x = -Math.PI / 2;
scene.add(blob);
const dialog = document.querySelector("dialog"),
  keys = new Set(),
  pi = Math.PI;
let yaw = 0,
  pitch = 0.038,
  first = false,
  vertical = 0,
  velocityX = 0,
  velocityZ = 0,
  stickX = 0,
  stickZ = 0,
  run = false,
  drag = null,
  toastId,
  cameraLength = 5;
const clamp = T.MathUtils.clamp;
const quality = graphics(renderer, camera, sun);
const hud = makeHud({ places, north: mapBearing });
const aerial = birdsEye({ camera, layer: $("landmarks"), travel: teleport });
// Indoor rooms and hall programmes see this spot while the camera is up high.
const outdoors = new T.Vector3(-60, 0, -35),
  overhead = new T.Vector3();
function fly() {
  if (aerial.active) return land();
  if (!lastFrame || dialog.open) return;
  if (climb || interior.riding()) return toast("Wait until you’ve arrived");
  if (group.place) return toast("Stand up to look around campus");
  punch.cancel();
  spar.cancel();
  reset();
  player.armView(false);
  aerial.start(pos, yaw);
  if (document.pointerLockElement) document.exitPointerLock();
  player.root.visible = true;
  document.body.classList.add("aerial");
  $("overview").ariaPressed = true;
  // One shadow map covers the whole campus from up here.
  frameShadows(125, 1.9);
  sun.target.position.set(-12, 0, -58);
  sun.position.copy(sun.target.position).add(new T.Vector3(-53, 64, 47).multiplyScalar(1.9));
  sound.whoosh();
}
function frameShadows(size, reach) {
  Object.assign(sun.shadow.camera, {
    left: -size, right: size, top: size, bottom: -size, far: 180 * reach,
  });
  sun.shadow.normalBias = size > 60 ? 0.12 : 0.036;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.needsUpdate = true;
}
function land() {
  if (!aerial.active) return;
  aerial.stop();
  reset();
  document.body.classList.remove("aerial");
  $("overview").ariaPressed = false;
  scene.fog.density = 0.0032;
  frameShadows(46, 1);
  // Moving the sun back to the origin makes the next step outside recentre it.
  sun.position.set(0, 0, 0);
  cameraLength = 5;
  updateMapSoon();
  sound.whoosh();
}
function soar(dt) {
  const { x, z } = movementInput();
  const speed = run || down("ShiftLeft", "ShiftRight") ? 2 : 1;
  const len = Math.max(1, Math.hypot(x, z)) / speed;
  aerial.update(dt, { x: x / len, z: z / len }, down("KeyJ") - down("KeyL"), pos);
  player.animate(dt, 0, false);
  scene.fog.density = T.MathUtils.damp(scene.fog.density, 0.0011, 3, dt);
  if (Math.abs(camera.fov - 52) > 0.02) {
    camera.fov = T.MathUtils.damp(camera.fov, 52, 4, dt);
    camera.updateProjectionMatrix();
  }
  sky.position.copy(camera.position);
  overhead.copy(aerial.focus).y += 5;
}
function toast(message) {
  $("toast").textContent = message;
  $("toast").style.opacity = 1;
  clearTimeout(toastId);
  toastId = setTimeout(() => ($("toast").style.opacity = 0), 1700);
}
let climb = null,
  floorY = 0,
  action = null,
  area = null;
function movementInput() {
  const x = down("KeyD", "ArrowRight") - down("KeyA", "ArrowLeft") + stickX,
    z = down("KeyS", "ArrowDown") - down("KeyW", "ArrowUp") + stickZ;
  return { x, z };
}
function strikeDirection() {
  const { x, z } = movementInput();
  const directed = !first && Math.hypot(x, z) > 0.2;
  return {
    yaw: directed ? yaw + Math.atan2(-x, -z) : yaw,
    pitch,
    first,
    directed,
  };
}
function strike() {
  if (!lastFrame || dialog.open || aerial.active || inLift || climb || interior.riding() || group.place) return;
  punch.start();
}
$("punch").onpointerdown = strike;
function nearbyStudent() {
  if (group.place) return group.speaker;
  if (aerial.active) return null;
  if (inLift || climb || interior.riding() || punch.active) return null;
  return contact(walkers.people, pos, yaw, clear, {
    arc: first ? 1.25 : Math.PI,
    reach: 2.5,
    accept: isStudent,
  });
}
function talk() {
  const other = nearbyStudent();
  if (!other) return toast("Move closer to a student to interact");
  spar.cancel();
  chat.open(other, player);
  menu("chat");
}
$("talk").onclick = talk;
function use() {
  if (aerial.active) return;
  if (group.place) return outing(null, group.place, false);
  if (punch.active) return;
  const action = inAdmin(pos.x, pos.z)
    ? admin.interact(pos)
    : area
      ? interior.interact(pos.x + 7, -pos.z - 128, floorY)
      : null;
  if (!action && nearbyStudent()) return talk();
  if (action && !climb && !interior.riding()) {
    spar.cancel();
    if (action.kind === "lift") return menu("lift");
    if (action.kind === "spiral") {
      climb = {
        time: 0,
        up: floorAt(floorY) === 6,
        x: pos.x,
        d: -pos.z - 128,
        yaw,
      };
      reset();
      return;
    }
    const message = action.run();
    toast(message);
    sound.action(message);
  }
}
$("interact").onclick = use;
function localRoom() {
  if (inAdmin(pos.x, pos.z)) return adminLocation(pos.x, pos.z);
  return floorY >= base ? roomAt(pos.x + 7, -pos.z - 128, floorY) : null;
}
function eyeLevel() {
  return 1.676 * (player.root.userData.bodyScale || 1);
}
function reset() {
  keys.clear();
  drag = null;
  stickX = stickZ = velocityX = velocityZ = 0;
  run = false;
  $("pad").firstChild.style.transform = "";
}
let lastFrame = false;
function teleport(i, keepChat = false) {
  land();
  bubbles.clear();
  group.travel();
  interior.cancel();
  punch.cancel();
  spar.cancel();
  player.response(1);
  $("talk").hidden = true;
  climb = null;
  player.root.visible = !first;
  const office = i >= places.length + destinations.length;
  const indoors = i >= places.length && !office;
  const [, x, z, f, a0] = office
    ? adminPlaces[i - places.length - destinations.length]
    : indoors
      ? destinations[i - places.length]
      : places[i];
  const a = indoors ? a0 : f;
  floorY = indoors ? base + level * f : terrain(x, z);
  pos.set(indoors ? x - 7 : x, floorY, indoors ? -128 - z : z);
  area = localRoom();
  action = null;
  updateMapSoon();
  $("toast").style.opacity = 0;

  yaw = a;
  pitch = office
    ? a0
    : indoors
      ? f === 6
        ? 0.012
        : -0.035
      : i === 3
        ? 0.309
        : i === 4
          ? 0.146
          : i === 5
            ? 0.203
            : i === 7
              ? 0.29
              : i === 2
                ? 0.108
                : i
                  ? 0.055
                  : 0.063;
  vertical = velocityX = velocityZ = 0;
  player.root.rotation.y = a;
  if (!keepChat) dialog.close();
  reset();
  cameraLength = 5;
  if (lastFrame) sound.whoosh();
}
teleport(3);
function updateMapSoon() {
  if (lastFrame) update = -500;
}
const travel = directory(atlas, teleport, (i) => drawMap(true, i), hud.discover);
function chooseFloor(to) {
  if (!interior.selectFloor(pos.x + 7, -pos.z - 128, floorY, to)) return;
  dialog.close();
  reset();
  yaw = pi;
  pitch = 0;
  sound.action("Lift in motion");
  toast("Going to " + (to ? "level " + to : "the ground floor"));
}
for (const { floor, label, rooms } of stops.toReversed()) {
  const button = document.createElement("button");
  button.dataset.floor = floor;
  button.innerHTML =
    "<b>" +
    (floor || "G") +
    "</b><span>" +
    label +
    "<small>" +
    rooms +
    "</small></span>";
  button.onclick = () => chooseFloor(floor);
  $("liftStops").append(button);
}
function chooseFriend(friend) {
  if (group.place) outing(null, group.place, false);
  if (friend !== player) {
    punch.cancel();
    spar.cancel();
    player.response(1);
    group.dismiss(friend);
    friend.response(1);
    friend.armView(false);
    friend.root.position.copy(pos);
    friend.root.rotation.y = player.root.rotation.y;
    walkers.replaceFriend(friend, player);
    friend.root.visible = !first;
    player.root.visible = false;
    player = friend;
    pos = player.root.position;
    punch = playerPunch();
  }
  enterGame();
  toast("Playing as " + player.root.name);
}
const picker = characterPicker(friends, chooseFriend);
function outing(friend, where, keepChat = true) {
  const index = destinations.findIndex(([name]) => name === where);
  teleport(places.length + index, keepChat);
  if (friend) {
    group.sit(where, friend);
    blob.visible = false;
    inLift = sprinting = false;
    sound.action(where === "Café" ? "Enjoy your chai" : "Study notes");
  }
}
const chat = campusActions(friends, picker, back, group, outing, toast, reactions.forgive);
let sceneGuests = null;
function startScene(script) {
  enterGame();
  sceneGuests = friends.filter(f => f !== player && !f.trail);
  for (const friend of sceneGuests) group.invite(friend);
  const lead = friends.find(f => f.root.name === script.intro[0][0] && f !== player);
  outing(lead || group.members[0], script.place);
  group.setTable(scene, script.prop);
  chat.startScene(script);
  menu("chat");
}
for (const [i, script] of scenes.entries()) {
  const button = document.createElement("button");
  button.dataset.place = script.place;
  button.dataset.scene = i + 1;
  button.innerHTML = `<span><small>${script.place} · 6 friends</small>
    <strong>${script.title}</strong>${script.description}</span>`;
  button.onclick = () => startScene(script);
  $("sceneList").append(button);
}
$("selectScene").onclick = () => menu("scenes");

function sendHome(members) {
  spar.cancel();
  if (group.place) outing(null, group.place, false);
  for (const friend of members) group.dismiss(friend);
  dialog.close();
  updateMapSoon();
  toast(members.length === 1 ? members[0].root.name + " stopped following" : "Everyone stopped following");
}
function showFollowers() {
  if (!group.members.length) return toast("Nobody is following you");
  $("partyList").replaceChildren();
  for (const friend of group.members) {
    const button = document.createElement("button");
    button.textContent = friend.root.name + " · Stop following";
    button.onclick = () => sendHome([friend]);
    $("partyList").append(button);
  }
  $("stopAll").hidden = group.members.length < 2;
  menu("party");
}
$("followers").onclick = showFollowers;
$("stopAll").onclick = () => sendHome(group.members.slice());
let started = false,
  parentMenu = null;
function enterGame() {
  started = true;
  document.body.classList.remove("front");
  dialog.close();
  canvas.focus({ preventScroll: true });
}
function openPicker() {
  if (!picker.ready || climb || interior.riding()) return;
  menu("cast");
  picker.open(player, chat.wins);
}
function menu(mode = "menu", focus) {
  reset();
  if (document.pointerLockElement) document.exitPointerLock();
  const home = mode === "home",
    root = home || mode === "menu";
  parentMenu =
    !root && dialog.open
      ? { mode: dialog.dataset.mode, focus: document.activeElement }
      : null;
  dialog.dataset.mode = mode;
  for (const section of dialog.querySelectorAll(":scope > section"))
    section.hidden = section.id !== (root ? "menu" : mode);
  $("close").hidden = home;
  dialog.setAttribute(
    "aria-labelledby",
    home
      ? "menuTitle"
      : mode === "menu"
        ? "pausedTitle"
        : mode === "atlas"
          ? "mapTitle"
          : mode + "Title",
  );
  if (root) {
    document.body.classList.toggle("front", home);
    document.querySelector(".lockup").hidden = !home;
    $("pausedTitle").hidden = home;
    $("play").hidden = !home;
    $("play").querySelector("span").textContent = started ? "Continue" : "Play";
    for (const id of ["resume", "travel", "fly", "returnHome", "status"])
      $(id).hidden = home;
    $("fly").disabled = !!climb || !!interior.riding() || !!group.place;
    if (!home) showStatus();
    $("changeCharacter").disabled = !!climb || !!interior.riding();
    $("menuLocation").textContent = home
      ? "Islamabad, Pakistan"
      : $("location").querySelector("strong").textContent;
  }
  if (mode === "lift")
    for (const button of $("liftStops").children)
      button.disabled = Number(button.dataset.floor) === floorAt(floorY);
  if (mode === "atlas") {
    travel.reset();
    drawMap(true);
  }
  if (mode === "settings") refreshSettings();
  if (!dialog.open) {
    dialog.showModal();
    sound.pause(true);
  }
  dialog.scrollTop = 0;
  (
    focus ||
    dialog.querySelector(
      "section:not([hidden]) button:not([disabled]):not([hidden])",
    )
  )?.focus({ preventScroll: true });
}
function showStatus() {
  hud.status({
    statusPlace: $("location").querySelector("strong").textContent,
    statusName: player.root.name,
    statusVisits: travel.visited + " / " + travel.total,
    statusCup: chat.wins.size + " / 6 stars",
    statusFriends: group.members.length || "None",
  });
}
function back() {
  if (sceneGuests) {
    chat.finishScene();
    outing(null, group.place, false);
    for (const friend of sceneGuests) group.dismiss(friend);
    sceneGuests = null;
    return;
  }
  if (parentMenu) menu(parentMenu.mode, parentMenu.focus);
  else if (dialog.dataset.mode !== "home") dialog.close();
}
dialog.oncancel = (e) => {
  e.preventDefault();
  back();
};
dialog.addEventListener("close", () => {
  if (!dialog.open) sound.pause(false);
});
dialog.addEventListener("click", (e) => {
  if (e.target.closest("button")) sound.click();
});
$("character").onclick = $("changeCharacter").onclick = openPicker;
$("map").onclick = $("travel").onclick = () => menu("atlas");
$("pause").onclick = () => menu();
$("overview").onclick = fly;
$("fly").onclick = () => {
  enterGame();
  if (!aerial.active) fly();
};
$("options").onclick = () => menu("settings");
$("instructions").onclick = () => menu("controls");
$("returnHome").onclick = () => menu("home");
$("close").onclick = back;
for (const button of document.querySelectorAll(".back")) button.onclick = back;
$("play").onclick = $("resume").onclick = enterGame;
document.querySelector(".menuList").onpointermove = (e) => {
  if (e.pointerType === "mouse")
    e.target.closest("button")?.focus({ preventScroll: true });
};
canvas.tabIndex = -1;
function cameraMode() {
  if (group.place) return toast("Stand up to switch cameras");
  if (aerial.active) land();
  first = !first;
  document.body.classList.toggle("first", first);
  player.root.visible = !first;
  player.armView(false);
  if (!dialog.open) toast(first ? "First person" : "Third person");
  refreshSettings();
}
$("camera").onclick = $("view").onclick = cameraMode;
function toggleFullscreen() {
  const toggle = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen?.();
  toggle?.catch(() => {
    $("fullscreen").textContent = "Fullscreen unavailable";
    toast("Fullscreen unavailable");
  });
}
function preference(key, fallback) {
  try {
    return localStorage.getItem("nutech-" + key) ?? fallback;
  } catch {
    return fallback;
  }
}
function saveSetting(key, value) {
  try {
    localStorage.setItem("nutech-" + key, value);
  } catch {}
}
function refreshSettings() {
  $("fullscreen").hidden = !document.fullscreenEnabled;
  setting($("fullscreen"), "Fullscreen", document.fullscreenElement ? "On" : "Off");
  setting($("view"), "Camera", first ? "First person" : "Third person");
  setting(
    $("hints"),
    "Control hints",
    document.body.classList.contains("noHints") ? "Off" : "On",
  );
  setting($("mute"), "Sound", sound.muted ? "Off" : "On");
}
document.addEventListener("fullscreenchange", refreshSettings);
$("fullscreen").onclick = toggleFullscreen;
document.body.classList.toggle("noHints", preference("hints", "on") === "off");
$("hints").onclick = () => {
  saveSetting(
    "hints",
    document.body.classList.toggle("noHints") ? "off" : "on",
  );
  refreshSettings();
};
let sensitivity = 1;
for (const id of ["volume", "sensitivity"]) {
  const input = $(id);
  input.value = preference(id, "100");
  function apply() {
    const fraction = Number(input.value) / 100;
    input.previousElementSibling.value = input.value + "%";
    if (id === "volume") sound.setVolume(fraction);
    else sensitivity = fraction;
  }
  input.oninput = () => {
    apply();
    saveSetting(id, input.value);
  };
  apply();
}
function jump() {
  if (climb || group.place || aerial.active) return;
  if (
    area &&
    (interior.riding() || (-pos.z - 128 > 9.4 && Math.abs(pos.x + 7) < 2.45))
  )
    return;
  if (pos.y <= terrain(pos.x, pos.z) + 0.01) {
    vertical = 6.1;
    sound.jump(surface());
  }
}
// Browsers can consume Escape when releasing the captured mouse.
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement && !dialog.open && !aerial.active) menu();
});
onkeydown = (e) => {
  if (e.code === "Escape") e.preventDefault();
  if (e.repeat && !(dialog.open && ["ArrowDown", "ArrowUp"].includes(e.code)))
    return;
  if (!picker.ready) return;
  if (dialog.open) {
    const mode = dialog.dataset.mode;
    if (
      e.code === "Escape" ||
      (e.code === "KeyP" && mode === "menu") ||
      (e.code === "KeyM" && mode === "atlas") ||
      (e.code === "KeyC" && mode === "cast")
    )
      return back();
    if (mode === "home" || mode === "menu") {
      if (e.code === "KeyC") return openPicker();
      if (e.code === "KeyM" && mode === "menu") return menu("atlas");
    }
    if (
      e.target.closest?.("#roster") &&
      ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"].includes(e.code)
    ) {
      e.preventDefault();
      const choices = [...$("roster").children];
      const shift = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 3, ArrowUp: -3 }[
        e.code
      ];
      const next =
        choices[
          (choices.indexOf(e.target) + shift + choices.length) % choices.length
        ];
      next.focus();
      next.click();
      return;
    }
    if (
      ["ArrowDown", "ArrowUp"].includes(e.code) &&
      e.target.tagName !== "CANVAS"
    ) {
      const items = [
        ...dialog.querySelectorAll(
          "section button:not(:disabled), section input, section a",
        ),
      ].filter((el) => el.getClientRects().length);
      const index = items.indexOf(document.activeElement);
      e.preventDefault();
      items[
        (index + (e.code === "ArrowUp" ? -1 : 1) + items.length) % items.length
      ]?.focus();
      return;
    }
    if (!$("lift").hidden && /^[01467gG]$/.test(e.key))
      chooseFloor(Number(e.key) || 0);
    return;
  }
  if (e.code === "KeyC") return openPicker();
  if (e.code === "KeyB" || (e.code === "Escape" && aerial.active)) return fly();
  if (["KeyP", "KeyM", "Escape"].includes(e.code))
    return menu(e.code === "KeyM" ? "atlas" : "menu");
  if (climb || interior.riding()) return;
  if (e.code === "Space") {
    e.preventDefault();
    jump();
  }
  if (e.code === "KeyF") toggleFullscreen();
  if (e.code === "KeyV") cameraMode();
  if (e.code === "KeyE") use();
  if (e.code === "KeyT") return talk();
  if (e.code === "KeyG") return showFollowers();
  if (e.code === "KeyX") strike();
  if (e.code === "KeyQ" && !aerial.active) yaw += Math.PI;
  if (e.code === "KeyH") document.body.classList.toggle("cinematic");
  keys.add(e.code);
};
onkeyup = (e) => keys.delete(e.code);
onblur = reset;
document.addEventListener("visibilitychange", () => {
  if (document.hidden && started && !dialog.open) menu();
});
canvas.onpointerdown = (e) => {
  if (group.place) return;
  if (
    e.pointerType === "mouse" &&
    e.button === 0 &&
    document.pointerLockElement === canvas
  ) {
    strike();
    return;
  }
  if (aerial.active) touches.set(e.pointerId, e);
  drag = e;
  canvas.setPointerCapture(e.pointerId);
};
// Two fingers on the bird's-eye view zoom it.
const touches = new Map();
function pinch(e) {
  if (!touches.has(e.pointerId) || touches.size < 2) return false;
  const gap = () => {
    const [a, b] = touches.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  const before = gap();
  touches.set(e.pointerId, e);
  aerial.scale(before / Math.max(1, gap()));
  return true;
}
canvas.onwheel = (e) => {
  if (!aerial.active) return;
  e.preventDefault();
  const pixels = e.deltaY * (e.deltaMode === 1 ? 20 : 1);
  aerial.scale(Math.exp(clamp(pixels, -240, 240) * 0.0012));
};
canvas.onpointermove = (e) => {
  if (aerial.active && pinch(e)) return;
  if (document.pointerLockElement !== canvas && drag?.pointerId !== e.pointerId)
    return;
  let dx = drag ? e.clientX - drag.clientX : e.movementX,
    dy = drag ? e.clientY - drag.clientY : e.movementY;
  if (drag) drag = e;
  if (document.pointerLockElement) {
    dx = e.movementX;
    dy = e.movementY;
  }
  if (aerial.active) {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, e);
    return aerial.look(dx * sensitivity, dy * sensitivity);
  }
  yaw -= dx * 0.0036 * sensitivity;
  pitch = clamp(pitch - dy * 0.003 * sensitivity, -1.12, first ? 1.18 : 0.37);
};
canvas.onpointerup = canvas.onpointercancel = (e) => {
  touches.delete(e.pointerId);
  drag = null;
};
canvas.onclick = (e) => {
  if (!group.place && !aerial.active && e.pointerType === "mouse" && !document.pointerLockElement)
    canvas.requestPointerLock?.()?.catch(() => toast("Drag to look around"));
};
$("jump").onpointerdown = jump;
$("run").onpointerdown = (e) => {
  run = true;
  e.target.setPointerCapture(e.pointerId);
};
$("run").onlostpointercapture = () => (run = false);
const pad = $("pad");
pad.onpointerdown = (e) => {
  pad.setPointerCapture(e.pointerId);
  pad.onpointermove(e);
};
pad.onpointermove = (e) => {
  if (!pad.hasPointerCapture(e.pointerId)) return;
  const r = pad.getBoundingClientRect(),
    x = e.clientX - r.x - 54,
    z = e.clientY - r.y - 54,
    d = Math.max(36, Math.hypot(x, z));
  stickX = x / d;
  stickZ = z / d;
  pad.firstChild.style.transform =
    "translate(" + stickX * 36 + "px," + stickZ * 36 + "px)";
};
pad.onlostpointercapture = () => {
  stickX = stickZ = 0;
  pad.firstChild.style.transform = "";
};
function clear(x, z, r, camera = false, y = floorY) {
  // Test the doorway on both sides of the shell before exterior wall padding.
  if (inAdmin(x, z) || inAdmin(pos.x, pos.z))
    return admin.pass(x, z, r, camera);
  if (
    Math.abs(z + 77) < 13.5 &&
    ((x >= -22 - r && x < -22) || (x > 47 && x <= 47 + r))
  )
    return admin.pass(x, z, r, camera);
  const d = -z - 128,
    u = x + 7;
  if (d >= 0 && Math.abs(u) < 27 && d <= 18.2) {
    if (y < base - 0.3) return false;
    return interior.pass(u, d, y, r, camera);
  }
  if (
    camera &&
    u >= cafeEntry.left &&
    u <= cafeEntry.foot &&
    -d >= cafeEntry.outer - 0.3 &&
    pos.z <= cafeEntry.outer - 128
  )
    return true;
  if (
    u >= cafeEntry.doorLeft &&
    u <= cafeEntry.turn &&
    d >= -5.4 &&
    !interior.pass(u, d, base, r, camera)
  )
    return false;
  const cafeExit =
    u > cafeEntry.doorLeft + r &&
    (u < cafeEntry.doorRight - r || (pos.z > -124.53 && -d > 3.47));
  if (
    area &&
    (d > 0 || y > base + 0.1 || (Math.abs(u) > 2.53 && !cafeExit))
  )
    return false;

  return (
    x > bounds.left + r &&
    x < bounds.right - r &&
    z < bounds.front - r &&
    z > bounds.back + r &&
    !walls.some(
      ([a, b, c, d]) => x > a - r && x < c + r && z > b - r && z < d + r,
    )
  );
}
const down = (...codes) => +codes.some((c) => keys.has(c));
let headPhase = 0,
  bounce = 0,
  tilt = 0;
function terrain(x, z, y = floorY) {
  if (inAdmin(x, z)) return adminHeight(x, z);

  if (z <= -128 && z >= -146.2 && Math.abs(x + 7) < 23 && y >= base - 0.3)
    return interior.elevation(x + 7, -z - 128, y);
  const u = x + 7,
    v = z + 128;
  const { left, right, foot, inner, outer } = cafeEntry;
  if (v >= 0 && v <= inner && u >= cafeEntry.doorLeft && u <= -4.4) return base;
  if (v >= inner && v <= outer && u >= left && u <= foot)
    return base * Math.min(1, (foot - u) / (foot - right));
  if (Math.abs(x + 7) > 2.53 || z < -128 || z > -120.25)
    return terraceHeight(x, z);
  return clamp((-120.25 - z) * 0.612, 0, 2.5);
}
let inLift = false,
  sprinting = false;
function climbStairs(dt) {
  const { x, d, r } = stairwell;
  const { lerp, smootherstep } = T.MathUtils;
  const c = climb;
  c.time += dt;
  const enter = smootherstep(c.time, 0, 0.86),
    exit = smootherstep(c.time, 4.26, 5.2);
  const phase = clamp((c.time - 0.86) / 3.4, 0, 1);
  const u = c.up ? phase : 1 - phase;
  const turn = u * 2 * pi;
  floorY = base + (6 + u) * level;
  const px = lerp(c.x, x - 7 + r * Math.cos(turn), enter);
  const depth = lerp(
    lerp(c.d, d + r * Math.sin(turn), enter),
    c.up ? 14.3 : 9.19,
    exit,
  );
  pos.set(px, floorY, -128 - depth);
  const heading = c.up ? 0 : pi;
  const diff = c.yaw - heading;
  yaw =
    heading + Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - enter) + turn;
  pitch = c.up ? 0.07 : -0.34;
  camera.position.copy(pos);
  camera.position.y += eyeLevel();
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  player.root.rotation.y = yaw;
  player.root.visible = blob.visible = false;
  inLift = sprinting = false;
  vertical = velocityX = velocityZ = 0;
  area = localRoom();
  if (
    Math.floor(phase * 24) >
    Math.floor(clamp((c.time - dt - 0.86) / 3.4, 0, 1) * 24)
  )
    sound.step("stair", 2.2, false);
  if (exit === 1) {
    pitch = 0;
    cameraLength = 0;
    climb = null;
    toast(c.up ? "Level 7 · Reading Room" : "Level 6 · Library");
  }
}
function move(dt) {
  if (climb) return climbStairs(dt);
  inLift =
    area &&
    -pos.z - 128 > 9.54 &&
    -pos.z - 128 < 12.23 &&
    Math.abs(pos.x + 7) < 2.48;
  const liftY = interior.tickLifts(dt, pos.x + 7, -pos.z - 128, floorY);
  if (liftY !== null) {
    floorY = liftY;
    pos.y = liftY;
    vertical = 0;
    velocityX = velocityZ = 0;
    player.root.visible = false;
    player.root.rotation.y = yaw;
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    camera.position.copy(pos);
    camera.position.y += eyeLevel();
    blob.visible = false;
    inLift = true;
    sprinting = false;
    if (!interior.riding()) {
      area = localRoom();
      toast(area);
    }
    return;
  }
  blob.visible = true;
  yaw += dt * 1.95 * (down("KeyJ") - down("KeyL"));

  const { x, z } = movementInput();
  const len = Math.hypot(x, z),
    s = Math.sin(yaw),
    c = Math.cos(yaw),
    dx = (c * x + s * z) / Math.max(1, len),
    dz = (c * z - s * x) / Math.max(1, len);

  // Work in world velocity so changing direction or letting go still has a
  // short braking phase. Keep airborne momentum, including on direction changes.
  const grounded = pos.y <= terrain(pos.x, pos.z) + 0.01 && vertical <= 0;
  const beforeX = pos.x,
    beforeZ = pos.z;
  const sprint = run || down("ShiftLeft", "ShiftRight");
  const pace = punch.active ? 1.15 : sprint ? 5.32 : 1.76;
  const reversing = dx * velocityX + dz * velocityZ < -0.1;
  const response = grounded
    ? !len
      ? 14
      : reversing
        ? 12
        : sprint
          ? 6.4
          : 10.8
    : len
      ? 2.8
      : 0.48;
  const blend = -Math.expm1(-response * dt);
  velocityX += (dx * pace - velocityX) * blend;
  velocityZ += (dz * pace - velocityZ) * blend;
  if (!len && Math.hypot(velocityX, velocityZ) < 0.035)
    velocityX = velocityZ = 0;
  let nx = pos.x + velocityX * dt,
    nz = pos.z + velocityZ * dt;
  if (clear(nx, pos.z, 0.32)) pos.x = nx;
  else velocityX = 0;
  if (clear(pos.x, nz, 0.32)) pos.z = nz;
  else velocityZ = 0;
  slidePastPeople(pos, beforeX, beforeZ, walkers.people, clear);
  const previousFloor = floorY,
    fall = vertical;
  const floor = terrain(pos.x, pos.z);
  floorY = floor;
  const next = localRoom();
  if (next !== area) {
    if (next && area === null) pitch = 0;
    area = next;
  }
  if (
    next &&
    floorY < base + level - 0.1 &&
    !interior.stair(pos.x + 7, -pos.z - 128) &&
    pos.y > floor + 1.26
  )
    vertical = Math.min(0, vertical);

  vertical -= 16 * dt;
  pos.y = grounded ? floor : Math.max(floor, pos.y + vertical * dt);
  if (pos.y <= floor) vertical = 0;
  const walking =
    Math.abs(pos.x - beforeX) + Math.abs(pos.z - beforeZ) > 0.0001;
  const travelled = Math.hypot(pos.x - beforeX, pos.z - beforeZ);
  const actualSpeed = travelled / Math.max(dt, 0.001);
  const grade = T.MathUtils.clamp(
    (floor - previousFloor) / Math.max(0.02, travelled),
    -0.62,
    0.62,
  );
  let steering = 0;
  if (!punch.active && walking) {
    let a =
      Math.atan2(beforeX - pos.x, beforeZ - pos.z) - player.root.rotation.y;
    const turn = Math.atan2(Math.sin(a), Math.cos(a));
    steering = turn * 2;
    player.root.rotation.y += T.MathUtils.clamp(
      turn * (1 - Math.exp(-dt * (grounded ? 12 : 6))),
      -dt * (grounded ? 10 : 4),
      dt * (grounded ? 10 : 4),
    );
  }
  const contact = player.animate(
    dt,
    actualSpeed,
    pos.y > floor,
    vertical,
    steering,
    grade,
  );
  sprinting = walking && grounded && actualSpeed > 4;
  if (fall < -2 && pos.y <= floor) {
    bounce = 0.095;
    sound.land(surface(), -fall);
  } else if (contact)
    sound.step(surface(), actualSpeed, Math.abs(steering) > 1.2);
  bounce = T.MathUtils.damp(bounce, 0, 10, dt);
  tilt = T.MathUtils.damp(
    tilt,
    walking && pos.y <= floor ? actualSpeed : 0,
    10,
    dt,
  );
  headPhase +=
    (dt * tilt * 2 * Math.PI) /
    (1.55 + 1.59 * T.MathUtils.smoothstep(tilt, 2.35, 4.9));
  blob.position.set(pos.x, floor + 0.068, pos.z);
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  camera.position.copy(pos);
  camera.position.y +=
    (first ? eyeLevel() : eyeLevel() - 0.045) -
    bounce +
    tilt * (first ? 0.006 : 0.0025) * Math.sin(headPhase * 2);
  if (!first && !inLift) {
    let dist = 0;
    const max = area
      ? 3.62
      : Math.min(5.6, 4.98 + tilt * 0.105 + Math.max(0, 1.45 - camera.aspect));
    for (let i = 0.16; i <= max; i += 0.16) {
      if (!clear(pos.x + i * s, pos.z + i * c, 0.15, true)) break;
      dist = i;
    }
    cameraLength = Math.min(dist, T.MathUtils.damp(cameraLength, dist, 8, dt));
    dist = cameraLength;
    const shoulder = area ? 0.24 : 0.57;
    if (
      clear(
        pos.x + c * shoulder + s * dist,
        pos.z - s * shoulder + c * dist,
        0.2,
        true,
      )
    ) {
      camera.position.x += c * shoulder;
      camera.position.z -= s * shoulder;
    }
    camera.position.x += s * dist;
    camera.position.z += c * dist;
    camera.position.y += dist * (0.145 - pitch * 0.94);
    camera.position.y = Math.max(
      terrain(camera.position.x, camera.position.z) + 0.3,
      camera.position.y,
    );
    if (area) camera.position.y = Math.min(camera.position.y, floor + 3.4);
    if (floor <= base && Math.abs(pos.x + 7) < 3 && Math.abs(pos.z + 128) < 4)
      camera.position.y = Math.min(camera.position.y, base + 2.37);
    player.root.visible = dist > 1.05;
  }
  if (inLift || first) player.root.visible = false;
  const targetFov =
    (area ? 74 : 70) + T.MathUtils.smoothstep(tilt, 2.5, 5.5) * 5;
  if (Math.abs(targetFov - camera.fov) > 0.02) {
    camera.fov = T.MathUtils.damp(camera.fov, targetFov, 6, dt);
    camera.updateProjectionMatrix();
  }
  sky.position.copy(camera.position);
  if (
    !area &&
    (sun.position.length() < 10 || sun.target.position.distanceTo(pos) > 14)
  ) {
    sun.shadow.needsUpdate = true;
    sun.target.position.copy(pos);
    sun.position.copy(pos).add(new T.Vector3(-53, 64, 47));
  }
}
// Ground under a point, for footstep sounds.
function surface(x = pos.x, y = pos.y, z = pos.z) {
  if (inAdmin(x, z)) return x < 0.12 ? "carpet" : x < 6 ? "stone" : "tile";
  const u = x + 7,
    d = -z - 128;
  if (
    y >= base - 0.3 &&
    u >= cafeEntry.doorLeft &&
    u < cafeEntry.turn &&
    d < 0 &&
    d > -5.4
  )
    return "tile";
  if (y >= base - 0.3 && d >= 0 && Math.abs(u) < 23) {
    if (d > 9.6 && d < 12.4 && Math.abs(u) < 2.5) return "metal";
    if (interior.inCore(u, d)) return "stair";
    if (floorAt(y) >= 6) return "carpet";
    if (floorAt(y) < 4 && interior.stair(u, d)) return "stair";
    return "tile";
  }
  if (
    u <= cafeEntry.foot &&
    u >= cafeEntry.right &&
    -d >= cafeEntry.inner &&
    -d <= cafeEntry.outer
  )
    return "stair";
  if (
    u >= cafeEntry.doorLeft &&
    u <= cafeEntry.right &&
    -d >= 0 &&
    -d <= cafeEntry.inner
  )
    return "stone";
  if (Math.abs(u) < 2.53 && z <= -120.25 && z >= -128.5) return "stone";
  if (terraceHeight(x, z) > groundHeight(x, z) + 0.04) return "stone";
  return paved(x, z) ? (z < -94 ? "paving" : "stone") : "grass";
}
// Sound starts with the first click or key press unless the player muted it before.
let soundChosen = false;
const soundPreference = (() => {
  try {
    return localStorage.getItem("nutech-sound");
  } catch {
    return null;
  }
})();
function showSound() {
  $("sound").ariaLabel = sound.muted ? "Turn sound on" : "Mute sound";
  $("waves").setAttribute(
    "d",
    sound.muted ? "m16 10 5 5m0-5-5 5" : "M16 9q3 3 0 6m3-9q6 6 0 12",
  );
}
$("mute").onclick = $("sound").onclick = () => {
  soundChosen = true;
  sound.setMuted(!sound.muted);
  try {
    localStorage.setItem("nutech-sound", sound.muted ? "off" : "on");
  } catch {}
  showSound();
  refreshSettings();
};
function wake(e) {
  if (soundChosen || e.target?.closest?.("#sound")) return;
  soundChosen = true;
  if (soundPreference !== "off") {
    sound.setMuted(false);
    showSound();
  }
}
addEventListener("pointerdown", wake, true);
addEventListener("keydown", wake, true);
for (const type of ["pointerup", "touchend", "click"])
  addEventListener(type, () => sound.resume(), true);
function drawMap(big = false, highlight = -1) {
  const office = inAdmin(pos.x, pos.z);
  atlas.draw(
    $(big ? "big" : "mini"),
    big,
    pos,
    yaw,
    area,
    office ? admin.blocks : interior.blocks[floorAt(floorY)],
    office,
    floorAt(floorY),
    highlight,
  );
  if (!big) {
    if (!climb && !interior.riding()) travel.track(pos, area);
    const stop = stops.find((s) => s.floor === floorAt(floorY)),
      storey = Math.floor((floorY - base) / level + 0.05);
    $("floorLabel").textContent = interior.riding()
      ? "Academic Block"
      : office
        ? "Admin Block"
        : area
          ? area === "Stairwell"
            ? storey
              ? "Level " + storey
              : "Ground floor"
            : stop.label + (stop.floor === 7 ? " · Library" : "")
          : "Campus";
    document.querySelector("#location strong").textContent = interior.riding()
      ? "Lift · " + (interior.destination() || "G")
      : climb
        ? "Spiral staircase"
        : area || places[outdoorLocation(pos.x, pos.z)][0];
  }
}
let last = 0,
  update = -500,
  elapsed = 0;
const frustum = new T.Frustum(),
  projection = new T.Matrix4();
function tick(now) {
  const frameTime = (now - last) * 0.001;
  const dt = Math.min(0.052, frameTime);
  last = now;
  requestAnimationFrame(tick);
  const chatting = dialog.open && dialog.dataset.mode === "chat";
  if ((dialog.open && !chatting) || document.hidden) return;
  lastFrame = true;
  if (chatting) chat.update(dt);
  if (group.place) group.seated(player, camera, elapsed, dt, chatting ? chat.person : null);
  else if (chatting) group.conversation(player, chat.person, camera, now / 1000, dt);
  else if (aerial.active) soar(dt);
  else {
    if (camera.zoom !== 1) {
      camera.zoom = 1;
      camera.updateProjectionMatrix();
    }
    move(dt);
  }
  if (chatting) {
    const side = innerHeight <= 540 && innerWidth >= 740;
    if (side) camera.zoom *= Math.min(1, camera.aspect * 0.45);
    camera.setViewOffset(innerWidth, innerHeight, side ? innerWidth * 0.245 : 0,
      side ? 0 : innerHeight * 0.265, innerWidth, innerHeight);
    if (!group.place) {
      drawScene(scene, quality.effects, quality.mode);
      return;
    }
  } else if (camera.view?.enabled) camera.clearViewOffset();
  const above = aerial.active;
  sound.update(dt, camera, {
    pos,
    area: above ? null : area,
    floor: floorY,
    firstPerson: first,
    inLift: inLift && !above,
    sprinting,
    interior: interior.sound(),
    people: walkers.people,
    surfaceAt: surface,
  });
  elapsed += dt;
  wind.value = elapsed;
  const office = !above && inAdmin(pos.x, pos.z);
  const event = admin.update(dt, above ? outdoors : pos);
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(
    projection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ),
  );
  const throughEntrance = interior.update(
    dt,
    above ? outdoors : pos,
    quality.mode,
    above ? 0 : floorY,
    camera,
    frustum,
  );
  exterior.visible = office
    ? pos.x < -18.5 || pos.x > 43.5
    : above || !area || throughEntrance;
  group.follow(dt, pos, yaw, climb || interior.riding());
  walkers(
    elapsed,
    dt,
    above ? overhead : pos,
    office ? -1 : area && !above ? floorAt(floorY) : null,
    frustum,
    exterior.visible,
    event,
    !!group.place,
  );
  if (inLift || climb) {
    if (punch.active) punch.cancel();
    spar.cancel();
  }
  punch.update(dt, first);
  spar.update(dt, player);
  if (player.reacting) player.response(dt);
  reactions.update(dt, pos, above || !!group.place || punch.active);
  hud.compass(above ? aerial.yaw : yaw, above ? aerial.focus : pos, above || !area);

  if (now - update > 100) {
    action = above ? null : group.place ? { name: "Stand up" } : office
      ? admin.interact(pos)
      : area && !climb
        ? interior.interact(pos.x + 7, -pos.z - 128, floorY)
        : null;
    $("interact").hidden = !action;
    if (action) prompt($("interact"), "E", action.name);
    const count = group.members.length;
    $("followers").hidden = !count || !!climb || !!interior.riding();
    if (count) prompt($("followers"), "G", "Followers (" + count + ")");
    const other = nearbyStudent();
    $("talk").hidden = !other;
    if (other)
      prompt($("talk"), "T", "Interact with " + (other.root.name || "student"));
    hud.stars(chat.wins.size);
    hud.hints(
      above
        ? "aerial"
        : group.place
          ? "seated"
          : climb || interior.riding()
            ? "ride"
            : "walk",
    );

    drawMap();
    update = now;
    let minutes = 665 + Math.floor(elapsed / 5);
    document.querySelector("#clock b").textContent =
      (Math.floor(minutes / 60) % 12 || 12) +
      ":" +
      String(minutes % 60).padStart(2, "0") +
      (minutes % 1440 >= 720 ? " PM" : " AM");
  }
  player.view(camera.position.distanceTo(pos));
  for (const friend of friends)
    if (friend !== player && friend.root.visible)
      friend.view(camera.position.distanceTo(friend.root.position));
  shadows.render(player, walkers.people, (above || !area) && quality.mode !== 1);
  if (
    renderer.shadowMap.enabled &&
    (sun.shadow.map === null || sun.shadow.needsUpdate)
  ) {
    renderer.shadowMap.needsUpdate = true;
  }
  drawScene(scene, quality.effects, quality.mode);
  if (elapsed > 2) quality.sample(frameTime);
}
menu("home");
const manager = T.DefaultLoadingManager;
const loading = $("loading"),
  statusText = loading.querySelector("strong"),
  progress = loading.querySelector("progress");
manager.onProgress = (_, loaded, total) => {
  // GLTF files may register embedded textures after the first requests finish.
  progress.value = Math.max(progress.value, loaded / total);
};
const downloads = new Promise((resolve, reject) => {
  manager.onLoad = resolve;
  manager.onError = () => reject(Error("Campus asset failed to load"));
});
async function startCampus() {
  try {
    await Promise.all([
      downloads,
      outsideReady,
      interior.ready,
      admin.ready,
      player.ready,
      walkers.ready,
      picker.loaded,
    ]);
    statusText.textContent = "Preparing characters";
    progress.removeAttribute("value");
    // Parallel shader compilation keeps the page responsive on first entry.
    try {
      await drawScene.compile(scene);
    } catch (error) {
      console.warn(error);
    }
    await new Promise(requestAnimationFrame);
    picker.init();
    loading.remove();
    document.querySelector(".menuList").hidden = false;
    $("play").focus({ preventScroll: true });
    requestAnimationFrame(tick);
  } catch (error) {
    console.error(error);
    statusText.textContent = "Couldn’t load the campus.";
    progress.hidden = true;
    $("retry").hidden = false;
    $("retry").onclick = () => location.reload();
    $("retry").focus({ preventScroll: true });
  } finally {
    manager.onLoad = manager.onProgress = manager.onError = undefined;
  }
}
startCampus();
