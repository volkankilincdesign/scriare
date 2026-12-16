# Scriare for Godot — changelog

The Godot addon's own versions (tags `godot-vX.Y.Z`), separate from the
Scriare app's. A runtime release is never marked Latest on GitHub: the
app's download link is built on Latest.

## 0.1.0-dev (unreleased)

Built in the engine sessions G1.1–G1.3, inside the Scriare repo (app
v0.92.1–v0.92.4). Nothing is published yet: 0.1.0 ships at G4, with a
playable web demo and the app's own public release.

**What it does.** Reads a `.scriare-engine` file (format version 1) and
plays it: lines, choices, conditional text, effects, conversations,
endings. `ScriareStory` loads and validates; `ScriareRunner` plays, with
methods for a game that polls and signals for one that listens. Plain,
statically typed GDScript, so it exports to the web (Godot's C# could not,
as of 4.7). Every untyped declaration is an error in this project.

**How it is held to the app.** It is a transliteration of the reference
runtime in the app's repo (`src/shared/engine/`), and it must reproduce
the reference's transcripts byte for byte on all 24 conformance scripts.
Those transcripts were first checked against what Scriare's own exported
page shows a reader, so "Godot agrees with the goldens" means "Godot plays
the story the way the writer saw it play". Godot's JSON reads every
number as a float; the loader turns whole ones back into integers, so a
counter that is 3 in Scriare is 3 here, not 3.0.

**Save and load (G1.3).** `save_state()` gives plain data, the reference
runtime's shape field for field; `load_state()` checks it whole and puts
it back into any runner made from the same story, or refuses with
`bad_state` and changes nothing. Saving is checked to be invisible: every
conformance script is replayed with a save and a load into a fresh runner
before every line and every pick, and must not change by one byte. Saves
are for the export they were made with: carrying a save across story edits
is not in 0.1.

**Proved by breaking it.** Eighteen sabotages, one rule each (said is
spent, repeatable lines, the page waits, conversations not remembered
between visits, locked is not hidden, NOT, comparators, effects, endings,
the four conversation rules E3.3 added, and five save/load rules), each
applied to the GDScript in turn; every one turns the checks red
(`node tools/conformance/runtime-controls.mjs --runtime godot`).

**Speed.** Story 14 (300 scenes, 195 picks) plays in about a quarter of a
second headless, most of it Godot starting up.
