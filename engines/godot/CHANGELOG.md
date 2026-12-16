# Scriare for Godot — changelog

The Godot addon's own versions (tags `godot-vX.Y.Z`), separate from the
Scriare app's. A runtime release is never marked Latest on GitHub: the
app's download link is built on Latest.

## 0.1.0-dev (unreleased)

Built in the engine sessions G1.1–G2, inside the Scriare repo (app
v0.92.1–v0.92.5). Nothing is published yet: 0.1.0 ships at G4, with a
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

**Broken files fail readably (G2).** A file that cannot be played is
refused before it starts, with one of six codes and a sentence that names
the problem and where it is ("An option in scene "The Fork" leads to
"s-gone", which is not in the file."). Ten broken copies of a real export,
generated in the repo's `conformance/errors/`, are refused with the right
code in this runtime and the reference alike, both through the file and
through `load_from_text`. Hardening found two real faults on the way:

- *A file of the wrong shape stopped the game.* Valid JSON with a list
  where the format has an object (or the reverse), the kind of thing a
  hand edit or another tool leaves behind, hit a typed assignment and
  raised a script error in four places. The loader now checks the shape of
  everything the runner reads as a list or an object, in the same walk as
  the other checks, and refuses it as `bad_format` with the place named.
  The reference runtime crashed on two of the same files and was fixed the
  same way, so both name the same first problem.
- *A byte-order mark split the two runtimes.* Godot's file reader skips
  one, the reference refused the file. Some editors add one when a file is
  saved by hand, so both now ignore it (`load_from_text` included).

**Save in the middle of a conversation (G2).** Three test playthroughs now
save and load where it matters: mid-conversation with a line said and a
locked one waiting (story 09), between a closed conversation and an open
one (08), and after a conversation closed, just before a choice loops back
into the same scene (17). Those saves are in the playthroughs every
runtime is held to, Unity's included, not only in this addon's own tests.

**Proved by breaking it.** Twenty-two sabotages, each applied to the
GDScript in turn, every one turning the checks red
(`node tools/conformance/runtime-controls.mjs --runtime godot`): one per
rule (said is spent, repeatable lines, the page waits, conversations not
remembered between visits, locked is not hidden, NOT, comparators,
effects, endings, the four conversation rules E3.3 added), five for save
and load, three for broken files (a wrong code, a byte-order mark, a shape
left unchecked) and one for speed.

**Speed (G2).** On the 300-scene stress story, headless on two cores,
about 35,000–50,000 calls a second, 0.02–0.03 ms on average, the slowest
single call under 1 ms. A unit test holds every `start()`, `next()`,
`options()` and `choose()` to one frame (16 ms) over the story's test
script and a 5,000-pick random walk. It plays everything twice and fails
only when the same call is over budget both times, so a pause from the OS
cannot fail it and a slow call cannot pass it. Loading that 740 KB file
takes 25–45 ms, once.
