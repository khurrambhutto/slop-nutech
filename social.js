// Local greetings rotate on repeat visits.
const lines = {
  Khurram: [
    "There you are! I saved you a spot on the steps.",
    "I came out for five minutes between labs. That was two lectures ago.",
    "Go left inside the Academic Block for chai. The courtyard door gets you back outside.",
  ],
  Saqlain: [
    "Oye, slow down! Walking to class or training for a marathon?",
    "I timed my run from the main gate. The last stretch uphill was a mistake.",
    "Try the Campus Viewpoint at sunset. You can see how far we walk for one cup of chai.",
  ],
  Ali: [
    "Shh, I’m guarding the good seats. Pull up a chair.",
    "I got here early to revise. So far I’ve organised my pens by colour.",
    "See the spiral stairs? They go straight to the reading room on level 7.",
  ],
  Anas: [
    "You found my favourite place on campus!",
    "I’m picking teams for cricket. We settle every close call with rock paper scissors.",
    "Try the auditorium. You can change the event and see who turns up.",
  ],
  Sami: [
    "You made it all the way up here! Keep it down, though.",
    "I promised myself one more chapter. That was the title page.",
    "Take the spiral stairs down to the library. Ali usually has a seat saved.",
  ],
  Saqib: [
    "Perfect timing! Settle something for me. Is chai a meal?",
    "I’m waiting for everyone to finish class. Everyone keeps saying ‘two minutes’ again.",
    "The café has a snack counter by the courtyard. Try the crisps with your chai.",
  ],
  Student: [
    "Hey! Got a minute before class?",
    "I’m trying to visit all 21 places on the map before exams start.",
    "The lift in the atrium goes up to the library on level 6. The view’s worth the trip.",
  ],
};
const moves = ["Rock", "Paper", "Scissors"];
const questions = [
  ["Which floor is the exam lab on?", ["Level 1", "Level 4", "Level 7"], 1],
  ["Where’s the spiral staircase?", ["Library", "Café", "Auditorium"], 0],
  [
    "Which room has a stage?",
    ["Computer Lab", "Reading Room", "Auditorium"],
    2,
  ],
  ["How many stops are on the campus map?", ["12", "21", "25"], 1],
];
export function round(move, rival) {
  if (move === rival) return 0;
  return (move + 2) % 3 === rival ? 1 : -1;
}

const key = "nutech-rps-wins";
export function campusActions(friends, picker, close, group, outing, toast, forgive) {
  const el = (id) => document.getElementById(id);
  const log = el("chatLog"),
    options = el("replies");
  const wins = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const name of Object.keys(lines))
      if (name !== "Student" && Array.isArray(saved) && saved.includes(name))
        wins.add(name);
  } catch {}
  const visits = new WeakMap();
  let person,
    player,
    name,
    you,
    them,
    quiz = 0,
    scene,
    advance,
    remaining;
  function say(text) {
    log.textContent = text;
  }
  function choices(items) {
    const focus = options.contains(document.activeElement);
    options.replaceChildren();
    for (const [label, select] of items) {
      const button = document.createElement("button");
      button.textContent = label;
      button.onclick = select;
      options.append(button);
    }
    if (focus) options.firstChild.focus({ preventScroll: true });
  }
  function report() {
    el("cup").textContent =
      wins.size === friends.length
        ? "Campus champion · 6/6"
        : "Campus Cup · " + wins.size + "/6 stars";
  }
  function showPerson(other) {
    person = other;
    name = person.root.name || "Student";
    el("chatTitle").textContent = name;
    el("chatFace").hidden = !person.home;
    el("studentIcon").toggleAttribute("hidden", !!person.home);
    if (person.home) {
      const ctx = el("chatFace").getContext("2d");
      ctx.clearRect(0, 0, 160, 160);
      ctx.drawImage(picker.portrait(person), 40, 0, 240, 240, 0, 0, 160, 160);
    }
  }
  function open(other, current) {
    player = current;
    showPerson(other);
    const voice = lines[name] || lines.Student;
    const count = visits.get(other) || 0;
    visits.set(other, count + 1);
    if (person.grudge) apology();
    else actions(voice[count % voice.length]);
  }
  // Someone you hit remembers it until you make peace.
  function apology() {
    actions(
      person.grudge > 2
        ? "Oh, now you want to talk? My shoulder still hurts."
        : "You owe me an apology for that punch.",
    );
    const sorry = document.createElement("button");
    sorry.textContent = "Sorry, yaar";
    sorry.onclick = () => {
      forgive(person);
      actions("Chalo, forgiven. But the next chai is on you.");
      options.firstChild.focus({ preventScroll: true });
    };
    options.prepend(sorry);
  }
  function toggleFollow() {
    const leave = !!person.trail;
    if (leave) group.dismiss(person);
    else group.invite(person);
    close();
    toast(
      name +
        (leave ? " went back to " + person.home.label : " is following you"),
    );
  }
  function visit(where) {
    outing(person, where);
    actions(
      where === "Café"
        ? "Chai’s here. Who wants the last samosa?"
        : "We’ve got the quiet corner. Ready for a quick quiz?",
    );
  }
  function actions(message = "Choose an activity.") {
    el("score").hidden = el("leaveGame").hidden = true;
    report();
    say(message);
    const items = [];
    if (person.home) {
      if (!group.place)
        items.push([
          person.trail ? "Stop following" : "Follow me",
          toggleFollow,
        ]);
      if (group.place === "Library") items.push(["Quiz me", question]);
      if (group.place === "Café") items.push(["Tea break", tea]);
      if (group.place !== "Café")
        items.push(["Let’s get chai", () => visit("Café")]);
      if (group.place !== "Library")
        items.push(["Let’s go to the library", () => visit("Library")]);
    }
    items.push(["Play a game", play]);
    if (!group.place) items.push(["Find a friend", () => pickFriend(false)]);
    else {
      if (group.members.length > 1)
        items.push(["Switch speaker", () => pickFriend(true)]);
      items.push(["Stand up", () => outing(null, group.place, false)]);
    }
    choices(items);
  }
  const back = ["Back to actions", () => actions()];
  function pickFriend(seated) {
    say(
      seated ? "Choose a friend at the table." : "Whose location do you need?",
    );
    const others = (seated ? group.members : friends).filter(
      (f) => f !== player && f !== person,
    );
    choices([
      ...others.map((friend) => [
        friend.root.name,
        () => {
          if (seated) return open(friend, player);
          actions(
            friend.root.name +
              (friend.trail
                ? " is already with us!"
                : " is at " +
                  friend.home.label +
                  ". Pick that stop on the campus map."),
          );
        },
      ]),
      back,
    ]);
  }
  function question() {
    const [prompt, answers, correct] = questions[quiz++ % questions.length];
    say(prompt);
    choices([
      ...answers.map((answer, i) => [
        answer,
        () =>
          actions(
            i === correct
              ? "You got it!"
              : "Almost! The answer is " + answers[correct] + ".",
          ),
      ]),
      back,
    ]);
  }
  function tea() {
    say("One samosa left. Shall we play rock paper scissors for it?");
    choices([
      ["You’re on!", play],
      [
        "Let’s split it",
        () => actions("Half each. You get the crispy corner."),
      ],
      back,
    ]);
  }
  function score() {
    el("score").textContent = "You  " + you + "  –  " + them + "  " + name;
  }
  function play() {
    you = them = 0;
    el("leaveGame").hidden = el("score").hidden = false;
    score();
    say(
      "Rock, paper, scissors! First to two points. " +
        (person.home
          ? "Beat all six friends to win the Campus Cup."
          : "Let’s practise before you challenge the six friends."),
    );
    choices(
      moves.map((label, move) => [
        label,
        () => {
          const rival = Math.floor(Math.random() * 3);
          const result = round(move, rival);
          if (result > 0) you++;
          if (result < 0) them++;
          score();
          let outcome =
            result === 0 ? "Draw!" : result > 0 ? "Your point!" : "My point!";
          if (you === 2 || them === 2) {
            outcome =
              you === 2 ? "You win! Well played." : "I win! Want a rematch?";
            if (you === 2 && person.home && !wins.has(name)) {
              wins.add(name);
              try {
                localStorage.setItem(key, JSON.stringify([...wins]));
              } catch {}
              report();
              outcome +=
                wins.size === friends.length
                  ? " You’ve won the Campus Cup!"
                  : " You earned my star!";
            }
            choices([["Rematch", play], back]);
            el("leaveGame").hidden = true;
          }
          say("I picked " + moves[rival].toLowerCase() + ". " + outcome);
        },
      ]),
    );
  }
  el("leaveGame").onclick = back[1];

  // Advance on the game clock so leaving the scene or hiding the tab pauses it.
  function startScene(script) {
    scene = script;
    el("score").hidden = el("leaveGame").hidden = true;
    el("chat").classList.add("scene");
    el("cup").textContent = scene.title + " · " + scene.place;
    const end = ["End scene", close];
    function show(lines, index, intro) {
      const [speaker, text] = lines[index];
      showPerson(friends.find((f) => f.root.name === speaker));
      say(text);
      advance = null;
      if (index < lines.length - 1) {
        remaining = 2 + text.length / 17;
        advance = () => show(lines, index + 1, intro);
        choices([["Next", advance], end]);
      } else if (intro) {
        choices([
          ...scene.routes.map(([label, route]) => [
            label,
            () => show(route, 0, false),
          ]),
          end,
        ]);
      } else {
        choices([
          ["Back to campus", close],
          ["Replay", () => startScene(script)],
        ]);
      }
    }
    show(scene.intro, 0, true);
  }
  function finishScene() {
    scene = advance = null;
    el("chat").classList.remove("scene");
  }
  return {
    open,
    wins,
    startScene,
    finishScene,
    update(dt) {
      if (advance && (remaining -= dt) <= 0) advance();
    },
    get person() {
      return person;
    },
  };
}
