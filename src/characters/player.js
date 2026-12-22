import { expression } from "./expression";
import { fitStudent } from "./proportions";
import { makeAudience } from "./audience";
import { base, level } from "../indoors/floors";
import { stations, patrol } from "../indoors/exam";
import { fitInvigilator } from "../engine/models";
import { poseRig, firstPersonArms } from "./poses";
import { groundHeight } from "../outdoors/layout";
import { overlaps, walkingRoute } from "../engine/collision";
import { locomotion } from "./motion";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
// Production builds store the six friends with Meshopt compression.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  models = new Map();
export function model(name) {
  if (!models.has(name))
    models.set(
      name,
      loader.loadAsync(
        (name.startsWith("friends/") ? "/" : "/art/") + name + ".glb",
      ),
    );
  return models.get(name);
}
// The sculpted friends carry up to 280,000 triangles for the close-up picker.
// During play they swap to reduced copies that follow the same skeleton.
async function reducedMeshes(name, actor, level) {
  const file = "friends/lod/" + name.split("/").pop() + "-" + level;
  const { scene } = await model(file);
  const bones = {};
  actor.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
  });
  const sources = [];
  scene.traverse((o) => {
    if (o.isSkinnedMesh) sources.push(o);
  });
  return sources.map((source) => {
    const full = actor.getObjectByName(source.name);
    const mesh = new T.SkinnedMesh(source.geometry, full.material);
    mesh.name = source.name + "_" + level;
    // Quantized positions fold their scale into these inverse bind matrices.
    const { skeleton } = source;
    mesh.bind(
      new T.Skeleton(
        skeleton.bones.map((bone) => bones[bone.name]),
        skeleton.boneInverses,
      ),
      source.bindMatrix,
    );
    mesh.frustumCulled = mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.visible = false;
    full.parent.add(mesh);
    return mesh;
  });
}
export function createStudent(
  scene,
  name = "arjun",
  tint = 0xffffff,
  controlled = false,
  role = "walker",
) {
  const root = new T.Group();
  scene.add(root);
  let drive,
    rig,
    facial,
    showArms,
    reaction,
    mixer,
    idle,
    walk,
    stance = 1,
    moving = false,
    detail = "full",
    armsOnly = false;
  const levels = {};
  function showLevel() {
    for (const [name, meshes] of Object.entries(levels))
      for (const mesh of meshes) mesh.visible = !armsOnly && name === detail;
  }
  const ready = model(name).then(async (gltf) => {
    const actor = clone(gltf.scene);
    if (controlled) {
      root.name = name.split("/").pop();
      if (name.startsWith("friends/"))
        root.userData.bodyScale = fitStudent(actor, root.name);
    }
    actor.rotation.y = Math.PI;
    actor.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      o.castShadow = false;
      o.receiveShadow = true;
      if (o.name.includes("Outfit")) {
        o.material = o.material.clone();
        o.material.color.setHex(tint);
      }
      if (!controlled) o.material.roughness = 0.87;
    });
    root.add(actor);
    rig = poseRig(actor);
    if (role === "seated") return;
    if (role === "teacher") await fitInvigilator(actor);
    mixer = new T.AnimationMixer(actor);
    function action(name) {
      const clip = T.AnimationClip.findByName(gltf.animations, name).clone();
      clip.tracks = clip.tracks.filter(
        (t) =>
          t.name.endsWith(".quaternion") || t.name.endsWith("Hips.position"),
      );
      const hips = clip.tracks.find((t) => t.name.endsWith("Hips.position"));
      if (hips)
        for (let i = 0; i < hips.values.length; i += 3) {
          hips.values[i] = 0;
          hips.values[i + 2] = 0;
        }
      return mixer.clipAction(clip);
    }
    walk = action("Walk");
    if (name === "arjun" || controlled) {
      idle = action("Idle");
      idle.play();
      if (controlled && role !== "lineup")
        idle.time = (root.name.codePointAt(1) % 13) * 0.113;
      if (controlled) {
        facial = expression(actor, root.name);
        drive = locomotion(actor, mixer, idle, walk);
        showArms = firstPersonArms(actor);
        if (name.startsWith("friends/") && role === "friend") {
          levels.full = [];
          actor.traverse((o) => {
            if (o.isMesh && o.visible) levels.full.push(o);
          });
          [levels.near, levels.far] = await Promise.all(
            ["near", "far"].map((level) => reducedMeshes(name, actor, level)),
          );
          // One silhouette is enough for the character shadow pass.
          root.userData.shadowMeshes = levels.far;
          detail = "near";
          showLevel();
        }
      }
    } else {
      moving = true;
      walk.play();
    }
  });
  return {
    root,
    ready,
    role,
    countering: false,
    wave(t) {
      rig?.wave(t);
    },
    react(angle, side, kind) {
      reaction = { t: 0, angle, side, kind };
    },
    get reacting() {
      return !!reaction;
    },
    response(dt) {
      if (!reaction || !rig) return;
      reaction.t += dt;
      if (role === "seated" && root.visible) rig.restorePose();
      if (reaction.t >= 0.67 || !root.visible) {
        reaction = null;
        if (role !== "teacher" && role !== "seated") rig.forgetPose();
        return;
      }
      rig.flinch(
        reaction.t,
        reaction.angle - root.rotation.y,
        reaction.side,
        role === "seated",
        reaction.kind,
      );
    },
    armView(enabled) {
      armsOnly = enabled;
      showArms?.(enabled);
      showLevel();
    },
    // Camera distance picks the mesh. A little overlap prevents flicker.
    view(distance) {
      if (!levels.near) return;
      const next = distance > (detail === "far" ? 9 : 10) ? "far" : "near";
      if (next === detail) return;
      detail = next;
      showLevel();
    },
    strike(t, side, first, swing) {
      rig?.punch(t, side, first, swing, stance);
      this.armView(first);
      if (first) root.visible = true;
    },
    speak(time) {
      rig?.speak(time);
    },
    gesture(time) {
      rig?.savePose();
      rig?.interact(time);
    },
    study(time, index, pose, talking, gaze) {
      rig?.seated(time, index, pose, talking, gaze);
      rig?.savePose();
    },
    inspect(dt, looking, time) {
      rig?.inspect(dt, looking, time);
    },
    animate(dt, speed, jump, vy, turn, grade) {
      rig?.restorePose();
      if (drive) {
        stance = T.MathUtils.damp(stance, jump || speed > 0.35 ? 0 : 1, 14, dt);
        const contact = drive(dt, speed, jump, vy, turn, grade);
        facial(dt, speed);
        rig.savePose();
        return contact;
      }
      if (!mixer) return;
      const next = speed > 0.35;
      if (idle && next !== moving) {
        moving = next;
        const a = moving ? walk : idle,
          b = moving ? idle : walk;
        b.fadeOut(0.2);
        a.reset().fadeIn(0.2).play();
      }
      walk.timeScale = jump ? 0.4 : Math.min(2.1, speed / 1.48);
      mixer.update(dt);
      if (role === "teacher" || role === "speaker" || reaction || this.countering)
        rig.savePose();
    },
  };
}
// A reaction such as running away borrows the walker. The route's own clock
// waits meanwhile, so the walk resumes from the same spot.
function stride(walk, student, time, dt, pos) {
  const busy = student.countering || !!student.act;
  const speed = walk(time, dt, pos, student.root, busy);
  return student.act && !student.countering ? student.act(dt, pos) : speed;
}
export function pedestrians(scene, shadowTexture, seats, friends, clear) {
  const paths = [
    [-90, -40, 60, -40, 1.28],
    [-84, -39, 68, -39, 1.28],
    [59, -32, -89, -32, 1.21],
    [65, -100, 65, -24, 1.26],
    [66, -24, 66, -97, 1.41],
    [29, -31, -74, -31, 1.31],
    [-53, -42, -53, -96, 1.27],
    [-54, -92, -54, -37, 1.44],
    [-14, -32, 59, -32, 1.19],
    [-31, -104, 20, -104, 1.4],
    [-30, -105, 21, -105, 1.4],
    [9, -109, -25, -109, 1.25],
    [-4, -118, -4, -96, 1.28],
    [-13, -103, -13, -118, 1.4],
    [-24, -94, 34, -94, 1.22],
  ];
  const people = [];
  const students = paths.map((_, i) =>
    createStudent(
      scene,
      ["ethan", "priya", "carlos"][i % 3],
      [0xffffff, 0xfff2df, 0xb7d5ff, 0xdec3c1, 0x8aa3bb][i % 5],
    ),
  );
  const outdoors = (x, z) => groundHeight(x, z) + 0.02;
  const routes = paths.map((path) => walkingRoute(...path, outdoors, clear));
  // Quiet routes keep the centre of the foyer and both landings unobstructed.
  const locals = [
    [-4.43, 6.64, -4.43, 6.64, 0, "arjun", 0x84a4ab],
    [-20.74, 10.68, -12.04, 10.68, 0, "priya", 0xffdf92],
    [-19.76, 15.47, -11.31, 15.47, 0, "ethan", 0x8ec9c1],
    [-10.29, 14.69, -10.29, 14.69, 0, "arjun", 0xdaedd4],
    [-20.8, 15.62, -12.8, 15.62, 6, "ethan", 0xcceee3],
    [-15.3, 14.78, -9.02, 14.78, 7, "priya", 0xddf6fe],
    [-20.7, 14.91, -10.04, 14.91, 1, "ethan", 0xfffaff],
    [10.5, 11.99, 19.56, 11.99, 0, "carlos", 0x9fbbcc],
    [20.25, 5.33, 20.25, 10.91, 1, "arjun", 0xb8bfc6],
    [-6.14, 1.04, 5.8, 1.04, 1, "priya", 0xbda995],
    // Two players at the lounge table, facing each other across the net.
    [-17.93, 7.55, -17.93, 7.55, 1, "carlos", 0xd98f7c, -Math.PI / 2],
    [-14.13, 7.55, -14.13, 7.55, 1, "arjun", 0x8fc3a4, Math.PI / 2],
  ].map(([x, d, X, D, f, name, tint, yaw = Math.PI]) => {
    const model = createStudent(scene, name, tint);
    people.push(model);
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.25, 0.88),
      new T.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    scene.add(shadow);
    const walk = walkingRoute(
      x - 7, -128 - d, X - 7, -128 - D, 1.12,
      () => base + f * level + 0.03, clear,
    );
    if (x === X && d === D) model.root.rotation.y = yaw;
    return (time, dt, pos) => {
      const speed = stride(walk, model, time, dt, pos);
      if (x === X && d === D && !model.countering && !model.act)
        turnToward(model.root, yaw, dt);
      const p = model.root.position;
      model.root.visible = shadow.visible =
        pos.distanceToSquared(p) < 25 * 25 && Math.abs(p.y - pos.y) < 5;
      if (!model.root.visible) return;
      shadow.position.copy(p);
      model.animate(dt, speed, false);
    };
  });

  const invigilator = createStudent(scene, "priya", 0x396792, false, "teacher");
  // Only one floor needs active seating at a time. Reuse the lab's rigs for
  // the other rooms, including their existing animation and contact state.
  const layouts = {
    ...seats,
    4: stations.map(({ x, d }) => ({
      x: x - 0.741,
      d,
      yaw: -Math.PI / 2,
      pose: "exam",
    })),
  };
  const capacity = Math.max(...Object.values(layouts).map((row) => row.length));
  const sitting = Array.from({ length: capacity }, (_, k) =>
    createStudent(
      scene,
      ["carlos", "priya", "ethan", "arjun", "ethan", "priya", "arjun"][k % 7],
      [0xd2f2ff, 0xfac8bd, 0x8eabab, 0xf3efeb, 0xbaccec][k % 5],
      false,
      "seated",
    ),
  );
  const seatBounds = new T.Sphere(new T.Vector3(), 1.07);
  let occupied,
    lastPose = -1;
  function seatStudents(time, floor, frustum, reserved) {
    const layout = layouts[floor];
    const changed = layout !== occupied;
    if (changed) {
      occupied = layout;
      sitting.forEach((student, j) => {
        student.root.visible = false;
        if (student.reacting) student.response(1);
        const seat = layout?.[j];
        if (!seat) return;
        student.root.position.set(
          seat.x - 7,
          base + level * floor + 0.009,
          -128 - seat.d,
        );
        student.root.rotation.y = seat.yaw;
      });
    }
    if (!layout) return;
    const animate = changed || time - lastPose > (floor === 4 ? 0.061 : 0.11);
    for (let i = 0; i < layout.length; i++) {
      const student = sitting[i],
        root = student.root;
      const { room, pose } = layout[i];
      seatBounds.center.copy(root.position);
      seatBounds.center.y += 0.73;
      const visible = !(reserved && floor === 6 && pose === "lounge") && (
        !room ||
        (room.visible && (!frustum || frustum.intersectsSphere(seatBounds))));
      if (visible && (animate || !root.visible)) student.study(time, i, pose);
      root.visible = visible;
    }
    if (animate) lastPose = time;
  }
  const floor4 = base + level * 4;
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.23, 0.94),
    new T.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(shadow);
  shadow.rotation.x = -Math.PI / 2;
  let examTime = 0,
    active = false;
  function examine(dt, onFloor, pos) {
    if (!onFloor && active === false) return;
    const entering = onFloor && active !== true;
    active = onFloor;
    const teacher = invigilator.root;
    teacher.visible = shadow.visible = onFloor;
    if (!onFloor) return;
    const { x, d, heading, speed } = patrol(examTime + dt);
    const waiting = !entering && overlaps(x - 7, floor4, -128 - d, pos);
    if (!waiting) {
      examTime += dt;
      teacher.position.set(x - 7, floor4 + 0.012, -128 - d);
    }
    shadow.position.copy(teacher.position);
    const delta = heading - teacher.rotation.y;
    teacher.rotation.y +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) *
      (entering ? 1 : Math.min(1, dt * 7.4));
    invigilator.animate(dt, waiting ? 0 : speed, false);
    invigilator.inspect(dt, waiting || speed === 0 ? 1 : 0, examTime);
  }
  let initialized = false;
  people.push(...students);
  const names = [
    "Haris", "Ayesha", "Zain", "Bilal", "Talha", "Hira", "Daniyal", "Omar",
    "Hamza", "Noor", "Shayan", "Moiz", "Waleed", "Sana", "Faris", "Usman", "Zoya", "Hassan",
    "Ammar", "Maha", "Zubair", "Saad", "Maryam", "Adil", "Rayan", "Iqra", "Ahmad",
  ];
  people.forEach(({ root }, index) => { root.name = names[index] || "Student"; });
  people.push(invigilator, ...sitting);
  const speaker = createStudent(scene, "arjun", 0xb0c7d3, false, "speaker");
  speaker.root.position.set(2.261, 1.774, -82.67);
  speaker.root.rotation.y = Math.PI / 2;
  people.push(speaker);
  const audience = makeAudience(scene, model);
  const friendIndex = people.length;
  people.push(...friends.slice(1));
  const fixedCount = people.length;
  // Each non-player slot gets a contact shadow, including indoors and when
  // the separate outdoor shadow pass is disabled. The player has its own.
  const contactPlane = new T.PlaneGeometry(1.15, 0.82);
  const contactMaterial = new T.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const contacts = people.slice(friendIndex, fixedCount).map(() => {
    const contact = new T.Mesh(contactPlane, contactMaterial);
    contact.name = "Friend contact";
    contact.rotation.x = -Math.PI / 2;
    contact.visible = false;
    scene.add(contact);
    return contact;
  });
  function turnToward(root, yaw, dt) {
    const angle = yaw - root.rotation.y;
    root.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * Math.min(1, 7 * dt);
  }
  const body = new T.Sphere(new T.Vector3(), 2.1);
  const update = (
    time,
    dt,
    pos,
    floor,
    frustum,
    exterior = true,
    event = -1,
    reserved = false,
  ) => {
    if (!initialized) {
      for (const pupil of sitting) pupil.root.visible = false;
      invigilator.root.visible = shadow.visible = false;
      initialized = true;
    }
    speaker.root.visible = event >= 0;
    if (speaker.root.visible) {
      speaker.animate(dt, 0, false);
      speaker.speak(time);
    }
    // Each friend has exactly one rig. Only the five off duty are in people.
    for (let i = friendIndex; i < fixedCount; i++) {
      const friend = people[i],
        { root, home } = friend;
      const contact = contacts[i - friendIndex];
      if (friend.trail) {
        contact.visible = root.visible && !reserved;
        contact.position.copy(root.position);
        contact.position.y += 0.042;
        contact.rotation.z = root.rotation.y;
        continue;
      }
      root.position.copy(home.position);
      const distance = pos.distanceToSquared(root.position);
      root.visible =
        (home.level ? floor === home.level : exterior) &&
        distance < 48 ** 2;
      if (!root.visible || distance > 7 ** 2) friend.greeting = undefined;
      contact.visible = root.visible;
      if (root.visible) {
        contact.position.copy(root.position);
        contact.position.y += home.level ? 0.005 : 0.04;
        contact.rotation.z = home.yaw;
        friend.animate(dt, 0, false);
        if (!friend.countering && !friend.reacting) {
          const near = distance < 5.6 ** 2 && Math.abs(root.position.y - pos.y) < 1.6;
          const face = Math.atan2(root.position.x - pos.x, root.position.z - pos.z);
          turnToward(root, near ? face : home.yaw, dt);
          if (near && friend.greeting === undefined) friend.greeting = time;
          const since = time - friend.greeting;
          if (since < 1.38) friend.wave(since);
        }
      }
    }
    examine(dt, floor === 4, pos);
    seatStudents(time, floor, frustum, reserved);
    for (const update of locals) update(time, dt, pos);
    routes.forEach((walk, i) => {
      const student = students[i],
        root = student.root;
      const speed = stride(walk, student, time, dt, pos);
      body.center.copy(root.position);
      body.center.y += 0.91;
      const distance = root.position.distanceToSquared(pos);
      root.visible =
        exterior &&
        distance < 58 * 58 &&
        (distance < 18 * 18 || !frustum || frustum.intersectsSphere(body));
      if (!root.visible) return;
      student.animate(dt, speed, false);
    });
    for (let i = 0; i < fixedCount; i++)
      if (people[i].reacting) people[i].response(dt);
    audience.update(event, time, dt, pos, frustum, people, fixedCount);
  };
  // Positions the audio engine uses for nearby footsteps.
  update.replaceFriend = (incoming, outgoing) => {
    const index = people.indexOf(incoming, friendIndex);
    if (index < friendIndex || index >= fixedCount)
      throw Error("Invalid character switch");
    contacts[index - friendIndex].visible = false;
    outgoing.root.position.copy(outgoing.home.position);
    outgoing.root.rotation.y = outgoing.home.yaw;
    people[index] = outgoing;
  };
  update.people = people;
  update.ready = Promise.all([...people.map((p) => p.ready), audience.ready]);
  return update;
}
