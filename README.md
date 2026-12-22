# Palmada

**Clap in your classroom. See which desks can't hear the teacher clearly. Fix it.**

*Palmada* means "clap" in Spanish. Built for Cosmo Hacks 2026, theme *Tech for
Student & Community Life*, Middle/High School division.

## The problem

Many classrooms are bare concrete boxes. Every word bounces around and covers
the next one, so students "hear" the teacher but don't understand. It is worst
for students with hearing loss and for those still learning the language.
The ANSI/ASA S12.60 school standard recommends an echo of 0.6 s or less in an
empty classroom of up to 283 m³, but a school rarely has a way to check.

## What it does

| Screen | What you get |
|---|---|
| **Measure** | Echo time from four claps, through the microphone or a recording |
| **Result** | Verdict with margin of error, diagnosis (echo or noise?), six frequency bands, EDT, T30, C50, D50, Ts, and a spectrogram |
| **Room** | 3D classroom with moving sound, clarity at every desk, movable teacher, seated students, best desk for someone who hears less well |
| **Plan** | Eight materials with your local prices; finds the plan with least material or least cost, within a budget |
| **Listen** | The voice from any desk, before and after the plan, plus a 12-sentence listening test |
| **Noise** | Traffic light for group work, compared with the silence of that room |
| **School** | All measured rooms ranked, before/after checks that respect the margin of error, CSV and backup |
| **Report** | Printable technical report and a letter to the principal |

Spanish and English. Works offline after the first visit. Audio never leaves the phone.

Other apps already measure echo from claps (ClapReverb, for example). Palmada
is about what comes next: which desks suffer, what to buy and how to ask for it.

## Try it

```bash
python3 -m http.server 8000     # then open http://localhost:8000
```

No installation and no dependencies. Phones only allow the microphone on
`https://` or `localhost`, so host it (GitHub Pages works) to use it on a phone.
The app opens with an example that runs the full analysis on a simulated recording.

## The story page

`historia/` tells the project as a scroll story (in Spanish), in twelve chapters: a classroom
modelled in Blender, a photographed walk from the board to the last row, one clap in slow motion, the trip of a word from the board to the last row,
six paper characters who play the voice as it reaches their seat, a before/after slider,
the real app inside a phone, a mini-game (fix the echo with eight blocks) and a 3D room that
answers when touched, where you can sit at any desk, look around and change the time of day. The group, the slider and the game use the app's own engine
(`js/room.js`, `js/audio.js`). The fixed numbers come from `node tools/story_data.mjs`, then
`node tools/story_prefill.mjs`. The desktop cover photo joins two renders of the same camera, so
the paper banners don't cross the title.
`historia/js/salon3d.js` is built from `historia/fuente/salon3d.src.js`:
`npm i --no-save esbuild three@0.188.0 && npx esbuild historia/fuente/salon3d.src.js --bundle --minify --format=esm --outfile=historia/js/salon3d.js`.
The Blender scripts are in `historia/fuente/blender/` (`pip install bpy opencv-python pillow playwright`; run `papel.py` first). The page does not need them. Test: `python tools/story_test.py`.
After editing texts in `js/i18n.js`, run `node tools/prefill.mjs` to refresh `index.html`.

## How it works

| File | Job |
|---|---|
| `js/dsp.js` | Finds the claps, splits the sound into six octave bands, measures each decay, spectrogram |
| `js/room.js` | Sabine's formula, simplified Speech Transmission Index, diagnosis, best plan |
| `js/scene.js` | 3D classroom drawn on a plain canvas |
| `js/audio.js` | Raw microphone, files, convolution for "hear it from this desk" |
| `js/charts.js`, `js/map.js`, `js/report.js` | Charts, floor plan, report and letter |
| `js/app.js`, `js/i18n.js`, `js/words.js`, `js/materials.js` | Screens, texts and data |

- **Echo time.** Each band is integrated backwards (Schroeder), background
  noise is subtracted, and a line is fitted from −5 to −25 dB (T20). The result
  is the median of the claps. If noise hides the echo, the app refuses to answer.
- **Desk map.** For each desk it adds direct voice, echo and noise, and
  calculates how much of the rise and fall of speech survives (Houtgast,
  Steeneken & Plomp, 1980).
- **Material.** Sabine: `RT = 0.161 · V / A`. It solves for the missing absorption
  `A`, then picks materials by efficiency (absorption per m² or per peso): the fractional knapsack problem.

## Does it really work?

```bash
npm test                          # 38 unit tests, no installation needed
python tools/validate_rooms.py    # compares with rooms simulated by another library
python tools/browser_test.py      # uses the real app in Chromium with a fake microphone
```

In five rooms simulated with pyroomacoustics the echo error was
under 2 % and the clarity (C50) error under 1 dB ([table](docs/validation.md)). Those are simulations. Measurements in real
classrooms are still pending.

## Limits

- A phone and claps don't replace a professional measurement.
- The map assumes a rectangular room and a teacher speaking up at the front.
- Phones aren't calibrated sound meters, so you choose the noise level instead of the app guessing it.
- Sabine's formula is an estimate; add a little material, then measure again.
- The standard is from the United States and is used here as a reference.

## Similar work

Measuring a room with claps is not a new idea. [Echo Check+](https://github.com/KnigguKniggu-droid/echo-check),
by William and Kartikeya (STEMergent Hacks 2026), also uses four claps in a browser and the same
ANSI/ASA S12.60 standard, and it is careful never to give a false pass. Palmada goes on to estimate
each desk, plan the repair with local prices and let you listen to the change.

## Credits

Absorption values: [pyroomacoustics](https://github.com/LCAV/pyroomacoustics) materials
database (MIT). Fonts: Bodoni Moda and
Hanken Grotesk (licences in `fonts/`). Example voices:
generated with meSpeak.js / eSpeak. Story page: GSAP (GreenSock standard licence),
Three.js (MIT), sky HDRI from Poly Haven via @pmndrs/assets (CC0), Gochi Hand font (OFL); classroom, paper characters
and textures made for this project. AI use: [AI_USE.md](AI_USE.md). Code: MIT.
