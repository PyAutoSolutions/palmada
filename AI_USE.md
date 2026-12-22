# How AI was used

Cosmo Hacks allows AI tools if their use is disclosed. This is the disclosure.

**Tool:** Claude (Anthropic, model Claude Opus 5.6), used through the Claude app.

**What Claude did (22 December 2026):**

- proposed the problem, the idea and the name, after Gabriel asked it to choose;
- wrote the first version of all the code, the tests, the design and this documentation;
- looked up the classroom standard and the absorption values;
- ran the tests and the comparison with simulated rooms;
- after Gabriel asked for more features and a more formal design, wrote version 2 and the story page (`historia/`), including the 3D classroom, the paper characters, the mini-game and all its images, the same day.

**What Gabriel did:** set the goal and the requirements (a real problem in school life,
a demo that truly works, no fake data, code he can explain), reviewed each version and
asked for several rounds of changes.

**How the work was saved.** The first versions were committed on 22 December 2026, inside
the build period, with the line `Co-Authored-By: Claude`:

1. the echo engine, the room model and their tests;
2. the first app: measure, desk map, plan, listening and letter;
3. version 2 of the app (3D classroom, acoustic analysis, plan, listening test, noise light, ranking, report);
4. the story page, modelled in Blender;
5. characters, mini-game, before/after and phone; faster loading;
6. walk to the last row, seats, light, night and sound waves.

If the repository was created from a copy of the files, those commits do not appear in its history.

**No AI inside the app.** Palmada does not call any AI service. Every number comes from
the formulas in `js/dsp.js` and `js/room.js`. The example voices are synthetic (meSpeak.js / eSpeak).

**Images.** The classroom, the paper characters and the props were modelled with Blender scripts
written by Claude and rendered with Cycles. No image generator was used.

## Credits

- GSAP and ScrollTrigger: GreenSock standard no-charge licence.
- Three.js: MIT.
- Sky light: Poly Haven HDRI, through @pmndrs/assets, CC0.
- Fonts: Bodoni Moda, Hanken Grotesk and Gochi Hand, SIL Open Font Licence.
- Absorption values: pyroomacoustics materials database, MIT.
- Example voices: meSpeak.js / eSpeak.

PYTLI (Meta AI assistant) on 22 Dec 2026 removed the pending "afterwards" paragraph (Gabriel had not yet done real-room measurements or the video), fixed the story page width on phones (overflow-x:clip on html) and bumped the service worker cache version. PYTLI did not write the project code.

The demo video was also made with AI: its narration is a disclosed computer voice, not Gabriel's voice. The submitted video is https://youtu.be/NIz_ALiSduA (unlisted).
