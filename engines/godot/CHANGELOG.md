# Scriare for Godot — changelog

The Godot addon's own versions (tags `godot-vX.Y.Z`), separate from the
Scriare app's. A runtime release is never marked Latest on GitHub: the
app's download link is built on Latest.

## 0.1.0 (unreleased)

Built in the engine sessions G1.1–G3.2, inside the Scriare repo (app
v0.92.1–v0.92.7). Nothing is published yet: 0.1.0 ships at G4, with a
playable web demo and the app's own public release. G3.2 finished the
feature list, so the version is 0.1.0 now; only W-G3's findings and the
release itself are left.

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

**Proved by breaking it.** Twenty-two sabotages (G1.3–G2), each applied to the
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

**The importer (G3.1).** With the plugin enabled, a `.scriare-engine` file
in the project is imported as a `ScriareStoryResource`, and imported again
whenever Scriare exports over it: switch back to the editor and the next
run plays the new version, with no restart. `ScriareStory.from_resource()`
makes a story from it (each story with its own copy of the data, since
Godot shares one loaded resource between everyone who loads it). A story
from the resource plays exactly as one from the file: the import test plays
all 24 conformance scripts from imported resources and compares them with
the goldens byte for byte.

A broken file names itself in the editor's Output as it is imported, with
its code and the runtime's sentence (*Scriare: res://story.scriare-engine
will not play. parse_error: The file is not valid JSON: Expected ','
(line 84).*). It is **still imported**, as a resource that holds the
problem instead of a story, and that is deliberate. Godot never retries an
import that failed (its scanner skips a file marked invalid, "to avoid a
reimport loop", until someone presses Reimport by hand). The first version
of the importer failed the import, and the headless test showed what that
costs: a file broken once and then fixed was never imported again, and a
good file broken by a re-export kept its old resource, so the game would
have played the previous version of the story without a word. Now the game
gets the same code and sentence from `validate()` as from the file, and
the next good export over it imports as usual.

`load_from_file` also learned where an exported game keeps the story. An
export packs what the importer made, not the file's text, so reading the
text from `res://` works in the editor and fails in the shipped game. When
the file cannot be opened but an imported story is there, `load_from_file`
reads that, so the README's ten lines work in both.

Six more sabotages (twenty-eight in all), each turning the import test red:
no importer registered, the importer returning OK without saving, a broken
file imported as a story, a broken file failing its import, two stories
sharing one resource's data, and `load_from_file` without the fallback.

**The dialogue box and the sample (G3.2).** `ui/ScriareDialogueBox.tscn`
plays a story with no code: drop it into a scene, drag the imported file
onto its Story slot, press Play. One line at a time with the speaker's
name above it (none for narration); the options under the last line when
nothing is left to read; a locked option disabled, with its reason
underneath; a line picked in a conversation shown, then its reply. Enter,
Space, a click on the box or the gamepad's A go on; the arrows or the
D-pad move between options, and focus starts on the first one that can
be picked. All of it through Godot's own `ui_accept`, `ui_up` and
`ui_down`, so a game's rebinding applies.

Picked from two mockups: a bottom panel (chosen) and a side column that
keeps the scene's earlier lines, like a conversation that stays on the
page. The side column costs no code: `keep_lines` keeps that many earlier
lines above the current one, and the panel's anchors decide where the box
sits, so the README's recipe is an anchor preset and one number. The look
is all in `ui/scriare_theme.tres` (four type variations for the name, the
reason, the kept lines and the *Continue* hint); the script sets no
colour or size.

`sample/main.tscn` is now the project's main scene, so **F5** plays
`sample/stories/sample.scriare-engine`: a short placeholder story (a
platform, a guard called Mara, a conversation, a locked option with a
written reason and one with the sentence Scriare builds, three endings,
Turkish letters on a sign). It is generated with the app's own exporter
by `tools/engines/make-godot-sample.mjs`, with the `.scriare` project
beside it, so it can be opened in Scriare, changed, and exported back.

`tests/ui/test_dialogue_box.gd` plays conformance stories 04, 07, 12 and
13 and the sample through the box the way a player does (key presses and
clicks through `Input.parse_input_event`, never the box's methods) and
checks every label and button against the goldens: 47 checks. It sizes
its window first: headless Godot opens a 64×64 window, the box laid
itself out above it, and the first run's clicks all missed. Ten
sabotages, each turning it red: the reason not drawn, Enter and Space not
going on, a click on the box not going on, a name on narration, no focus
on the options, a locked option enabled, the picked line dropped,
`keep_lines` ignored, `story_finished` never sent, and the sample not the
main scene (thirty-eight Godot controls in all).

