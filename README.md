# Slop NUTECH

Slop NUTECH is a free NUTECH virtual tour. Walk around a 3D interpretation of the National University of Technology in Islamabad, outdoors and inside the main buildings. It is an unofficial student project. The game runs in a WebGL 2 browser with local Three.js assets. The editable asset pipeline uses C++17 and Blender 4.3.

![Slop NUTECH main menu overlooking the Academic Block](docs/slop-nutech.jpg)

[Play on Cloudflare Pages](https://nutech-campus-roam.pages.dev/) or read the [NUTECH campus tour guide](https://nutech-campus-roam.pages.dev/nutech-campus-tour/).

## Run locally

Use a recent Node.js release supported by Vite 8, such as Node 22.12 or newer.

```sh
npm ci
npm start
```

Open the URL printed by Vite. Build the static site with `npm run build`. The files in `dist/` are ready for a web server. Hardware acceleration is recommended.

Web and portable builds use Meshopt to compress the six playable models. The development server uses the original files in `public/friends/`. If a campus asset fails to load, choose **Try again** to reload the game.

Run `npm run portable` to create `dist/Slop-NUTECH.html`. Open that one file directly in Chrome or Edge to play offline. It includes the models, fonts, textures and game code. A normal site build clears this file, so run the portable command last.

Choose **Play** to enter the campus directly, or **Characters** to pick a friend first. Use the arrow keys and Enter to navigate. Escape takes you back or pauses play. Returning to the main menu preserves your position until you reload.

Open **Settings** from the main or pause menu to adjust sound, volume, camera, look sensitivity, control hints, fullscreen and graphics. Auto adjusts resolution in both directions as the load changes. Performance simplifies lighting, High uses the native screen resolution up to 4K, and Ultra supersamples lower resolution displays up to 3840 × 2160. The menu shows the actual rendering resolution. The game saves this preference in the browser.

## Playable characters

![The six playable friends side by side](docs/friends.jpg)

You start as Khurram. You can also play as Saqlain, Ali, Anas, Sami or Saqib. Drag the preview to rotate, switch between close-up and full body, or cycle through walking and running. Press **C** or use the pause menu to change characters at your current location. The other five appear on the main walkway, near the Academic Block, in Friendship Park or on the library floors.

On the web, **Compare all six** opens `lineup.html` in a new tab. Heights are estimates. The single-file offline game includes the picker and all six playable models. The separate lineup page needs the web build.

## Hanging out with friends

Open **Scenes** from the title screen or pause menu. **Group project** and **Exam prep** bring all six friends to the library. **Chai break** takes them to the café. Lines advance automatically or with **Next**. Pick an action to decide how the scene ends. **Escape** leaves the scene with your original followers.

While exploring, approach a student and press **T** or tap **Interact**. Pick an action from the panel. All activities work offline.

- **Follow me** adds a named friend to your group. All five other playable characters can join. Friends walk with you and regroup after fast travel, lifts and the spiral stairs. Tap **Followers** or press **G** to send one friend or the entire group back, even if they’re out of sight. Managing followers at a table also stands the group up.
- **Let’s get chai** and **Let’s go to the library** take the group straight to a table. Switch speakers, share a samosa or try a campus quiz. Escape closes the actions while you stay seated. Press **T** to reopen them or **E** to stand up.
- **Play a game** starts rock paper scissors. First to two wins. Practise with passing students and earn one Campus Cup star for each of the six friends you beat. Switch characters to challenge your starting character. Stars are saved in this browser and appear in the character picker.

## Around campus

The game starts in front of the Academic Block. Hold W to climb the steps and enter through the automatic doors. Use either lift in the atrium, then press E to choose a floor. The map also has shortcuts to rooms and numbered outdoor landmarks.

Students step around you on open paths and wait when an aisle is blocked. Steer slightly to either side to slide past someone standing in your way.

| Building | Level             | Destinations                                                                           |
| -------- | ----------------- | -------------------------------------------------------------------------------------- |
| Academic | Ground            | Atrium, café to the left, computer lab to the right                                    |
| Academic | 1                 | Upper gallery, student lounge and classroom                                            |
| Academic | 4                 | Computer lab with an exam in progress, 18 seated students and a patrolling invigilator |
| Academic | 6                 | Library, circulation desk, book stacks and lounge                                      |
| Academic | 7                 | Library reading room, quiet study tables and upper gallery                             |
| Admin    | Terrace and lobby | Auditorium, stage, gallery and lobby                                                   |

Enter the café through the atrium or climb the side stairs to the left of the Academic Block entrance. From the balcony door, walk past the sofas to the tuck shop at the far end and press E to pick up a snack. Press E near the main food counter to order chai. Pick up the cup at the right end of the counter with E. On levels 6 and 7, walk up to a landing of the spiral staircase to move between the library and reading room.

The large auditorium has two side stairways to the stage. Its side exits lead to the Admin Block lobby. Use E inside the hall to cycle through orientation, convocation and the engineering showcase. Each event has its own projection and audience.

![Auditorium in the Admin Block](docs/auditorium.jpg)

| Control                            | Action                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------ |
| WASD or arrow keys                 | Walk                                                                           |
| Shift, Space                       | Sprint, jump                                                                   |
| Drag or move the captured mouse    | Look around                                                                    |
| Click, Esc                         | Capture or release the mouse                                                   |
| J and L, Q                         | Look left and right, turn around                                               |
| E                                  | Use the lift, order chai, toggle a projector or interact with the current room |
| T                                  | Choose a student action                                                        |
| G                                  | Manage followers                                                               |
| X or click with the mouse captured | Punch, then press again during recovery to chain strikes                        |
| C                                  | Choose a character                                                             |
| V                                  | Switch first and third person                                                  |
| M                                  | Open the map and fast travel                                                   |
| B                                  | Rise to the bird’s-eye view, or land again                                     |
| Esc / P                            | Pause and change graphics                                                      |
| H, F                               | Hide the display, toggle fullscreen                                            |

In third person, use the movement keys or stick to aim a punch in any direction. With no movement input, the character turns toward a nearby target in reach. In first person, aim with the camera. Repeated presses chain a jab, cross, hook and uppercut. Step closer for the hook and uppercut.

Everyone reacts to a hit. Standing students complain and trade playful jabs, and passers-by turn to watch. Keep going and a walking student runs off, then returns to their route. Seated students, the invigilator and the speaker have their own replies. People remember it until you press **T** and choose **Sorry, yaar**. Step out of reach or open student actions to end an exchange. There is no blood or health loss.

## Bird’s-eye view

Press **B**, or use the button beside the clock, to rise above the campus. Move with WASD, hold Shift to go faster, drag to turn and scroll or pinch to zoom. Choose a landmark label to land there, or press **B** or Escape to return to where you were standing.

On touchscreens, move with the left stick and drag to look around. Tap the map, camera and action buttons. Audio starts on the first input. The speaker toggles sound. The strip at the top is a compass with the outdoor landmarks. Visits and sound preferences are stored locally.

## Project structure

```text
index.html, lineup.html   The game and the character lineup page
nutech-campus-tour/       The campus tour guide, a plain page for readers and search engines
src/
  main.js                 Starts the game and runs the frame loop
  lineup.js               Character lineup page
  engine/                 Loading, graphics quality, lighting, shadows, audio, collision
  outdoors/               Campus layout, grounds, gate, block exteriors, Admin Block
  indoors/                Floors, rooms, stairs, library, café, exam lab, auditorium
  characters/             Players, friends, movement, poses, faces, heights
  play/                   Punches, reactions, friend activities, scenes
  ui/                     Heads-up display, map, directory, bird’s-eye view
  styles/                 Stylesheets
public/                   Models, textures, sound, guide pictures, robots.txt, sitemap.xml, llms.txt
assets/                   Blender scene, source textures and the asset pipeline
scripts/                  Character generator, model compression, offline build
tests/                    Browser tests, walking routes and the benchmark
docs/                     README images
```

To move a building or path, start with [layout.js](src/outdoors/layout.js). Rooms and lift stops are in [floors.js](src/indoors/floors.js). [Play Campus.cmd](Play%20Campus.cmd) installs the packages and starts the game with a double-click on Windows.

## Search

The game page and the tour guide carry titles, descriptions, share pictures and structured data. `npm run test:search` reads the production build the way a crawler does. If you add a page, list it in [sitemap.xml](public/sitemap.xml) and [vite.config.js](vite.config.js). If the site moves to another address, replace `nutech-campus-roam.pages.dev` in both pages, `sitemap.xml`, `robots.txt`, `llms.txt` and the search test. After a deploy, `npm run indexnow` tells Bing and other IndexNow search engines about the pages. Google needs the sitemap added once in Search Console.

## Assets and tools

The game includes the generated `public/art/campus/models.glb`. The editable showroom is in [assets/Campus.blend](assets/Campus.blend). To rebuild, install a C++17 compiler and [uv](https://docs.astral.sh/uv/), then run `npm run assets` after installing npm packages. You can also set `BLENDER_PYTHON` to the path of a Python 3.11 interpreter with `bpy==4.3.0` and `numpy==1.26.4`.

1. [campus.cpp](assets/source/campus.cpp) generates metric models including the canopy, bookcases, spiral staircase and ornamental screens.
2. [build.py](assets/source/build.py) brings the geometry into Blender, builds the furniture, clothing and exterior props, bakes vertex colours and saves the editable scene.
3. [pack.mjs](assets/source/pack.mjs) validates, quantizes and compresses the GLB using Meshopt. Repeated objects share geometry at runtime.
4. [audience.mjs](assets/source/audience.mjs) creates smaller index buffers for distant audience members. They share the original character textures and vertex data.
5. [materials.mjs](assets/source/materials.mjs) converts the [source textures](assets/materials) to WebP at their original dimensions. The brick normal map stays in JPEG format to preserve fine surface detail.

The six rigged models in `public/friends/` use the existing Rocketbox skeleton and animation clips. [The generator](scripts/characters/sculpt.mjs) uses the local base model, procedural clothing and precomputed rig deformations. [drape.mjs](scripts/characters/drape.mjs) holds the wardrobe. It draws the creases, seams, knit, quilting and denim wash for each outfit into one colour, normal and surface texture set, so the lighter meshes keep the same detail. To change a fabric or colour, edit its `wardrobe` table. Run `npm run friends:build` to rebuild and recalibrate standing height. This needs Chrome for the calibration step. Run `npm run friends:lods` afterwards to refresh the lighter meshes in `public/friends/lod/`, which the game uses for shadows and for friends seen from a distance. Edit [proportions.js](src/characters/proportions.js) to adjust estimated heights. The reference photos and raw face landmarks are not required. The sources stay at full precision. `npm run build` runs [pack-friends.mjs](scripts/pack-friends.mjs), which compresses the copies in `dist/friends` with Meshopt and 16-bit positions, from 67 MB to 19 MB.

## Verification

The tests use Chrome with Playwright. They start and stop a development server automatically.

```sh
npm run build
npm run test:search
npm run test:all
npm run friends:test
node tests/friends-check-dist.mjs
npm run benchmark
npm run portable
npm run test:portable
```

The test suite covers all map destinations, connected walking routes, both lifts, the spiral staircase, the exam patrol, punch interactions, audio output and muting, audience changes, touch controls and graphics modes. `npm run test:life` checks reactions, the bird’s-eye view and the display at four screen sizes. The portable test disables networking and checks rendered frames. Set `WIDTH`, `HEIGHT` and `QUALITY` for benchmarks. `BASE_URL` can point the smoke test and benchmark at an existing server. The movement and character tests use a local Vite module probe.

## Deployment

Cloudflare Pages builds `main` from [khurrambhutto/slop-nutech](https://github.com/khurrambhutto/slop-nutech). The project is `nutech-campus-roam`. The build runs `npm run build` at the repository root and serves `dist`. All production models are checked in, so the host does not need Blender or a C++ compiler.

## Reconstruction and credits

This is an artistic reconstruction, with approximate footprints, heights, paths and interiors. The Admin Block and Academic Block are enterable. Other buildings are exterior landmarks. The lift stops represent the playable levels. Exam content, projections, furniture placement and connecting corridors are illustrative.

- We used the [360° tour of NUTECH](https://razee4315.github.io/nutech-tour/) by the startup **Viylsa** to recreate the campus layout and architecture. The tour also supplied the outdoor window reflection.
- [Google Maps satellite view](https://www.google.com/maps/@33.626035,73.01164,221m/data=!3m1!1e3) and [NUTECH orientation slides, page 73](https://nutech.edu.pk/wp-content/uploads/2023/10/NUTECH-Orientation-27-9-2023.pdf#page=73) informed the relative positions of buildings and walkways. The in-game map is drawn from local layout coordinates. The café, library floors, exam and auditorium reflect the supplied corrections and reference images.
- [NUTECH Islamabad](https://nutech.edu.pk/) supplied the university seal, and its public campus photos and tour video guided the stairs, classrooms, student lounge, flower beds and paving. The [university prospectus](https://nutech.edu.pk/files/Prospectus.pdf#page=92) provided library references. The game contains no panoramic room viewer. Check permissions for institutional photography and marks before public redistribution.
- [Avatar Studio by Rohit Biradar](https://github.com/memoriesrohit/avatar-studio) provided the Blender-converted Microsoft Rocketbox characters and motion capture. The models are trimmed for local gameplay. See public/art/credits.md for the MIT notice.
- [Poly Haven](https://polyhaven.com/) CC0 assets include Asphalt 02 and 04, Brick Wall 003, Herringbone Pavement 03, Jacaranda Tree foliage and bark, Leafy Grass, Kloppenheim 06 Pure Sky, Fine Grained Wood, Marble 01 and Terrazzo Tiles.
- See [recording credits](public/art/credits.md#sound-recordings) for audio sources and licenses.
- Three.js, Inter and Barlow Condensed via npm. Gentilis Bold from the [Three.js example fonts](https://github.com/mrdoob/three.js/tree/r170/examples/fonts) includes license metadata in the typeface file.
