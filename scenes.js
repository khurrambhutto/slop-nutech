// Each choice changes the rest of the scene. Every speaker is a playable friend.
export const scenes = [
  {
    title: "Group project",
    prop: "laptop",
    place: "Library",
    description: "Pick a project and divide the work.",
    intro: [
      [
        "Khurram",
        "The demo is tomorrow. We’ve got six people, one laptop and a completely blank first slide.",
      ],
      [
        "Saqlain",
        "Let’s solve a campus problem. Yesterday I got lost finding the lab.",
      ],
      [
        "Saqib",
        "I found the café just fine. Then I spent the entire break in the queue. Which problem do we tackle?",
      ],
    ],
    routes: [
      [
        "Build a campus map",
        [
          [
            "Ali",
            "I’ll draw the floors. The library and the reading room need separate pins.",
          ],
          [
            "Sami",
            "Anas, try my route from the gate to this table. No asking for directions!",
          ],
          [
            "Anas",
            "Made it. It even shows the spiral stairs. Saqlain, you’re doing the live demo.",
          ],
          [
            "Khurram",
            "Slide one is sorted. ‘How Saqlain finally got to class on time.’",
          ],
        ],
      ],
      [
        "Design a chai tracker",
        [
          [
            "Sami",
            "Two buttons for the counter staff. Order in, order ready. I’ll code that part.",
          ],
          [
            "Anas",
            "I’ll time the queue. For accuracy, I may need to order several samosas.",
          ],
          [
            "Ali",
            "I’ve made the first screen. Six cups ahead of us, three minutes to go.",
          ],
          [
            "Saqlain",
            "Great. Saqib just ordered six cups, so we’ve got our first test case.",
          ],
        ],
      ],
    ],
  },
  {
    title: "Chai break",
    prop: "cups",
    place: "Café",
    description: "Six cups of chai and a plate of samosas.",
    intro: [
      [
        "Saqib",
        "Two without sugar, four with. Nobody move your cup until I remember which is which.",
      ],
      ["Anas", "More importantly, who gets the extra samosa?"],
      [
        "Sami",
        "We could split it six ways. Or settle this with a campus riddle.",
      ],
    ],
    routes: [
      [
        "Split it six ways",
        [
          [
            "Khurram",
            "I’ve measured six equal pieces. The chutney is going to be a problem.",
          ],
          ["Ali", "Saqlain, why have you got two corners?"],
          [
            "Saqlain",
            "One’s for the person who paid for the chai. That would also be me.",
          ],
        ],
      ],
      [
        "Try the riddle",
        [
          [
            "Ali",
            "I have seven levels above ground, two lifts and a staircase that curls like a spring. What am I?",
          ],
          [
            "Saqlain",
            "The Academic Block! I ran up all those stairs on Monday.",
          ],
          ["Khurram", "Correct. Take the samosa. You’ve earned it."],
        ],
      ],
    ],
  },
  {
    title: "Exam prep",
    place: "Library",
    description: "Test your memory before the next paper.",
    intro: [
      ["Sami", "Put the notes away for a minute. Quick practice question."],
      [
        "Ali",
        "A lift starts at the café, goes up six levels, then down two. Where does it stop?",
      ],
    ],
    routes: [
      [
        "Exam lab",
        [
          [
            "Saqlain",
            "Exactly. Level four. That’s where we’re supposed to be in ten minutes.",
          ],
          ["Anas", "Good thing we practised the route as well as the maths."],
          ["Saqib", "Pens, cards, calculator. Everyone ready?"],
          [
            "Khurram",
            "Almost. Someone wake up the guy who wrote the question.",
          ],
        ],
      ],
      [
        "Reading room",
        [
          [
            "Khurram",
            "The reading room’s on seven. Six minus two puts us on four, at the exam lab.",
          ],
          ["Anas", "That explains why I was the only one revising upstairs."],
          ["Saqib", "Grab your pens. The lift’s here."],
          ["Saqlain", "I’ll press the button this time."],
        ],
      ],
    ],
  },
];
