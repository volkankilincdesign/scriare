# Changelog

Every released version of Scriare, newest first.

**Entries are long on purpose, and this note used to claim the opposite.**
It said "one or two sentences" while the file grew past a quarter of a
megabyte — because what is worth keeping about a release is rarely the
change itself but what the change turned out to be: the suspect that did not
reproduce, the control that refused to go red, the comment that had been
wrong since v0.73.0. Those paragraphs are the raw material
[CASE_STUDY.md](CASE_STUDY.md) is assembled from, so shortening them here
would mean writing them twice. Read the newest few; the rest is an
archive.

Versions are not dated — the project was built in a continuous run rather
than on a release schedule, and inventing dates would be worse than
omitting them.

---

## v0.92.8 — The Engine export goes public, with Scriare for Godot 0.1.0 (G4)

**This is the public release.** v0.92.0 to v0.92.7 were pushed but never
released: the Engine tab writes a file only a game engine can read, and
until now no engine could read it in public. This version ships together
with **Scriare for Godot 0.1.0** (its own GitHub release, `godot-v0.1.0`,
never marked Latest, so the Download button keeps serving the app) and a
browser-playable demo of the Godot sample. Release notes:
`engine/release-notes-v0.92.8.md` in the project docs (renumbered from
v0.92.2's, the "Tested in a real engine" line now a link). Nothing in the
app's own source changed in this session; what follows is the Godot side
and the release.

### What the editor check found

W-G3 ran the addon in Godot 4.8's editor on Windows, the first time
outside a headless test, through every item on its list. Nothing failed.
Five things were worth fixing before a release, all in `engines/godot/`:

- **A warning nobody's test could see.** The dialogue box had a local
  variable called `name`, which shadows every Node's own `name`; the
  editor's Debugger said so, every headless check had been silent. Not
  because the checks were lax: headless Godot never prints GDScript
  warnings, only errors. So a new test,
  `engines/godot/tests/lint/test_warnings.mjs`, makes every warning an
  error in a scratch copy of the project (it asks Godot which warnings
  exist, 38 in 4.8, rather than listing them) and loads every script.
  It found three more on its first run, in two test scripts and the
  import probe. All four are fixed.
- **A broken story showed an empty box.** The error was in the editor's
  Output, which a player never sees. The box now says *This story cannot
  be played.* and names the problem, in one plain line, and sends
  `story_failed(code, message)`.
- **Godot 4.8 renamed a setting and dropped every comment** from
  `project.godot`. The new key stays; the comments live in the addon's
  README now.
- **`*.import` was gitignored.** Godot's own version-control page lists
  only `.godot/` as cache, and the sample scene refers to the story's
  uid, which the `.import` holds. Checking what it had cost: nothing yet,
  since Godot 4.8 recovers a missing uid from the scene that names it.
  It is committed anyway, as Godot advises, and the release check makes
  sure the sample zip carries it.
- **Re-import happens when Godot's window regains focus.** That is the
  normal switch from Scriare back to Godot; the README now says so.

### The web demo, tried before it was handed over

`engines/godot/export_presets.cfg` has a **Web** preset with threads off.
A threaded Godot web build needs the page served with cross-origin
isolation headers, which ordinary static hosting does not send; a
single-threaded one needs nothing. The plan was to leave the export to
W-G4, since the export templates are a 1.35 GB download. Only the web
template was needed, though, so the session fetched just that file out of
the archive (HTTP range requests on the zip's own directory, about 10 MB),
exported the sample headless, served it with a plain static server and
played it in Chrome by mouse and keyboard. It ran single-threaded on
WebGL 2, with no special headers. That tested build is the demo: it sits
in `release/godot/web/` on his disk (his call: everything for the Godot
release in one folder), ready to upload, so the template download and
the export in his own editor became optional.

### Two zips, checked the way a user would meet them

`tools/engines/pack-godot.mjs` writes `release/godot/scriare-godot-0.1.0.zip`
(`addons/scriare/` with the licence inside, to unzip into a project) and
`scriare-godot-sample-0.1.0.zip` (a project that plays on F5). The version
comes from the addon's `plugin.cfg`, so the zip names, Godot's Plugins
list and the notes cannot disagree. Packing twice gives identical bytes.
After packing it opens what it wrote: the addon zip in an empty project
must import a story; the sample zip, opened as a fresh clone, must import
with nothing on stderr, keep the story's uid, carry a single-threaded Web
preset, and show the story's first line.

### The Godot Asset Store

The plan left open whether a listing on Godot's Asset Store would need a
mirror repository, since the old Asset Library downloaded a repository's
archive and this addon lives inside the app's repo. The new store (built
into the editor since 4.7) takes an uploaded file per version, so the
release zip is the submission and the monorepo stays as it is. The zip
already meets its rules: `addons/scriare/`, the licence with a copyright
line inside the download, no warnings, no git files. What is left is his:
an account, a 16:9 thumbnail (a screenshot of the box is in
`release/godot/`), and the AI-use disclosure the store makes mandatory
when AI was used, which it was.

### Proved by breaking it

Seven new sabotages, each turning its check red and the tree green again
after: W-G3's shadowed `name` put back, an unused variable in the runner
(the lint test); the broken-story line removed, `story_failed` never sent
(the box's smoke test, 55 checks now); the licence left out of the addon
zip, the `.import` left out of the sample, threads switched on in the Web
preset (the pack check). Forty-five Godot controls in all.

---

## v0.92.7 — A dialogue box for Godot, and a sample that plays on F5 (G3.2)

**Nothing in the app changed.** Pushed, not released: the Engine export's
public release waits for Scriare for Godot 0.1.0 (G4). Everything here is
in `engines/godot/` and the tools that build its sample.

### Drop it in, drag the story on, press Play

The Godot addon now ships its own dialogue box,
`addons/scriare/ui/ScriareDialogueBox.tscn`. Until now the addon was the
rules only: a game had to draw every line and button itself before it
could see a story play. The box draws them: one line at a time with the
speaker's name above it (none for narration), the options under the last
line once nothing is left to read, a locked option disabled with its
reason underneath, a picked conversation line and then its reply. Enter,
Space, a click or the gamepad's A go on; the arrows or the D-pad move
between options. It is the `ui_accept`/`ui_up`/`ui_down` Godot already
has, so a game's own key bindings apply.

The design came from two mockups, a bottom panel and a side column that
keeps the scene's earlier lines in view the way Scriare's own page does;
the bottom panel was picked. The side column was then kept as an option
that costs no code: `keep_lines` keeps that many earlier lines above the
current one, and where the box sits is only the panel's anchors, so the
README's "Make it a side column" is an anchor preset and one number. The
screenshot of that recipe was taken from the same scene file, unchanged.
Every colour and size lives in a theme file with four named styles (the
name, a locked reason, kept lines, the *Continue* hint); the script sets
none, so restyling never means editing code.

### A sample, written in Scriare

The Godot project's main scene is now a sample: **F5** plays *The Last
Train*, a placeholder short enough to read in a minute that still shows
everything the box draws: narration, a named guard, the player, a
conversation with a reply long enough to wrap, a locked option with a
written reason and one with the sentence Scriare builds, Turkish letters
on a station sign, three endings. It is not hand-written JSON. A new
`tools/engines/make-godot-sample.mjs` builds it as a Scriare project and
runs it through the app's own Engine export, the same way the conformance
stories are made, and writes both files: the `.scriare` beside the
`.scriare-engine`, so the sample can be opened in Scriare, changed and
exported back over itself. `--check` proves two runs are byte-identical.
His demo story replaces it with one export.

To make that possible without copying, the few lines that bundle the app's
exporter for Node moved out of `make-stories.mjs` into
`tools/conformance/app-bundle.mjs`, which both generators now import;
`make-stories.mjs --check` still matches all 60 of its files.

### The test plays it like a player

`engines/godot/tests/ui/test_dialogue_box.gd` drives the box only through
key presses and mouse clicks (`Input.parse_input_event`), never through
its methods, over conformance stories 04, 07, 12 and 13 and the sample,
and compares every label and button with the goldens: 47 checks, about a
second. Its first run failed every click, and the reason is worth
writing down: headless Godot opens a 64×64 window, so the box laid itself
out above the window and the clicks landed on nothing. One click that
happened to pass was landing by luck, which is the worse finding. The
test now sizes its window first and goes red if it cannot. It also quits
itself after 60 seconds, since a script error mid-test would otherwise
leave headless Godot running for ever (G3.1's lesson).

Ten sabotages in `tools/conformance/runtime-controls.mjs`, each turning it
red: a locked option's reason not drawn, Enter and Space not going on, a
click on the box not going on, a name shown on narration, no focus on the
options, a locked option enabled, the picked conversation line dropped,
`keep_lines` ignored, `story_finished` never sent, and the sample not the
project's main scene. 38 Godot controls in all; with everything restored,
the goldens, unit tests, import test and box test are all green.

Screenshots were rendered by Godot 4.8 itself (OpenGL on a virtual
display): Turkish letters, emoji, a 24-sentence line wrapping inside the
panel, and the side column. Whether the real editor on Windows agrees is
W-G3.

---

## v0.92.6 — Godot imports the story, and keeps up when it changes (G3.1)

**Nothing in the app changed.** Pushed, not released: the Engine export's
public release waits for Scriare for Godot 0.1.0 (G4). Everything here is
in `engines/godot/` and its tests.

### Drop the file in, export over it, play again

The Godot addon now has an importer. With the plugin enabled, a
`.scriare-engine` file anywhere in a Godot project is imported as a
`ScriareStoryResource`, the way Godot imports a PNG as a texture, and
imported again whenever the file changes on disk. For a writer that means
the loop the plan asked for: export from Scriare over the file, switch to
the Godot editor, press Play, and the new version plays, with no restart.
Scriare already writes the export to a hidden temporary file and renames it
into place (E2.2), so the editor never catches a half-written file.

A game makes a story from the resource with `ScriareStory.from_resource()`.
Each story gets its own copy of the data, because Godot hands every
`load()` of a path the same resource object, and one story changing what
it was given must not change another. A story from the resource plays
exactly as one read from the file: the new import test plays all 24
conformance scripts from imported resources and compares them with the
goldens byte for byte.

The plugin is enabled in the repo's own Godot project, so W-G3's "tick
Enabled" step will find it ticked already.

### The importer's first version failed broken files, and that was wrong

The plan said: validate on import, surface the error codes. The obvious
way is to fail the import, and the first version did. The headless test
then showed what that costs, and Godot's source confirmed it: **Godot
never retries an import that failed.** Its scanner skips a file marked
invalid "and lets the user attempt a manual reimport, to avoid a reimport
loop". So a file broken once (an export cut short, a hand edit) and then
fixed stays broken in the editor until someone finds the Reimport button.
Worse, when a good file is broken by a later save, Godot keeps the old
imported resource: the game would play the previous version of the story,
and nothing would say so.

So a broken file is now imported too, as a resource that holds its problem
(`error_code`, `error_message`) instead of a story. The editor's Output
still names it the moment it is imported, with the code and the runtime's
own sentence: *Scriare: res://story.scriare-engine will not play.
parse_error: The file is not valid JSON: Expected ',' (line 84).* The game
gets the same code and sentence from `validate()`, exactly as from the
file. And because the import succeeded, the next good export over it
imports as usual. W-G3 step 6 (break a copy by hand in Notepad and look at
the Output) would have hit this exact trap.

### Where an exported game keeps the story

Found while writing the README: a Godot export packs what the importer
made, not the file's text. So the README's own ten-line example,
`ScriareStory.load_from_file("res://story.scriare-engine")`, worked in the
editor and would have failed in every shipped game, the web demo G4 builds
included. `load_from_file` now falls back to the imported story when the
file's text is not there. The test removes the raw file the way an export
leaves it out and checks the story still loads.

### How it is tested

`engines/godot/tests/import/test_import.mjs` builds a scratch Godot
project the way a game would hold the addon (`addons/scriare/` copied in,
plugin enabled, as strict about typing as the repo's own project), adds
all 18 conformance stories and all 11 broken-file fixtures, and runs
Godot's own `--import`. Then `probe.gd`, run inside that project, loads the
results as a game would. Thirteen checks: everything imports through
Scriare's importer and is saved; the Output names each of the 10 broken
files with its code and the words `expected.json` lists, and nothing else;
each import loads as a `ScriareStoryResource`; the 24 scripts played from
resources equal the goldens; a broken file's resource refuses with the
file's code and sentence (the byte-order-mark file plays); two stories
from one resource share nothing; a second `--import` after changing three
files re-imports exactly those three, the re-exported story plays its new
version, the fixed file plays, and the newly broken one refuses; with the
raw file gone, `load_from_file` still reads the story; and the repo
project has the plugin enabled. About 12 seconds.

A scratch project, not `engines/godot/tests/import_fixture/` as the session
plan said: a broken fixture kept in the repo's own project would print a
red error every time anyone opened it (W-G3 included), and a scratch
project is closer to what a game that copies the addon actually does.

Two of the six new controls first went red the slow way: the probe hit a
script error in `_init`, never reached `quit()`, and headless Godot sat
there until the test's 240-second timeout killed it. Red, but a test that
hangs for four minutes when something breaks is a bad test. The probe now
guards every job, each Godot run is stopped after 90 seconds with a line
saying so, and a missing resource is reported as a failed check instead of
a crash. All six now go red in about 12 seconds.

### Checks

Godot: 11/11 error fixtures, 24/24 goldens, unit tests green (evaluator
1,059 cases, save/load 975 round trips, 11 fixtures through
`load_from_text`, the frame budget), import test 13/13. Reference: 24/24.
Controls `--runtime godot` 28/28 red (`NAME=g3.1` runs the six new ones,
judged by the import test alone, since the goldens never load the
importer), restored and green after. Story 14 loads from its imported
resource in about 75 ms (load, copy, validate), against 25–45 ms from the
text. The app suite was not run: no app file changed.

---

## v0.92.5 — Broken files are refused in a sentence, and Godot keeps to a frame (G2)

**Nothing in the app the writer sees changed.** Pushed, not released: the
Engine export's public release waits for Scriare for Godot 0.1.0 (G4).
The reference runtime (`src/shared/engine/story.ts`, the copy the app
carries for its tests) changed how it checks a file; the Godot runtime
changed the same way.

### Six codes, ten broken files

The format spec has named its load-time errors since E1 (`empty`,
`parse_error`, `bad_format`, `unsupported_version`, `unknown_step`,
`missing_target`), and both runtimes already returned them. Nothing
proved it. `tools/conformance/make-errors.mjs` now generates
`conformance/errors/`: story 02's real export with one thing broken in
each copy (cut short, another `format`, `formatVersion` 99, an option
leading to a deleted scene, a `portrait` step from a later feature level),
and `expected.json` says which code each must give and which words its
message must contain. `check.mjs` plays every one before the goldens, so
"refuses broken files readably" is part of the same check as "plays
stories right", for every runtime, Unity's included.

A refused file now carries its **message** in the transcript beside the
code: one sentence for whoever has to fix the file, naming what is wrong
and where ("An option in scene "The Fork" leads to "s-gone", which is not
in the file."). The code is the contract; the words may differ between
runtimes, but they must name the problem, and the errors pass checks that
they do. Several messages were rewritten in the process. A version given
as the string `"1"` used to read "This file is formatVersion 1; this
runtime reads 1", which is true and useless. It now prints the quotes.

### What probing found: the wrong shape crashed, and a byte-order mark split the runtimes

Before writing the fixtures I threw sixteen damaged files at both runtimes,
to see what a hand edit or another tool could do to them, not only the six
the plan listed.

- **Valid JSON of the wrong shape crashed both.** A `"variables"` that is
  a string, or `"scenes"` that is, threw a TypeError in the reference. In
  Godot four such files (a scene's `steps` a string, an option a number,
  an option's `when` a string, `variables` a string) raised a script error
  on a typed assignment, in the loader or in the runner after the loader
  had passed them. A game would have stopped on a file it should have
  refused. Both loaders now check the shape of everything the runner reads
  as a list or an object, in the same walk as the other checks and in the
  same order, so both report the same first problem, as `bad_format`,
  naming the place. Four of those files are fixtures now. Fields a runner
  only prints, such as a line's text, are deliberately not checked.
- **A byte-order mark split them.** Godot's file reader skips one, so
  Godot played the file; the reference's `JSON.parse` refused it as
  `parse_error`. Two runtimes disagreeing on whether a file loads is
  exactly what this kit exists to stop. The exporter never writes a mark,
  but an editor may add one when a writer saves the file by hand (W-G3's
  step 6 has him do that in Notepad). So both now ignore it, and the
  format spec says so (§3.1). The fixture `byte-order-mark` must *play*.
  Godot's `load_from_text` strips one too, for a game that hands the text
  over itself.

### Saves where they matter, in every runtime's playthroughs

Story 07 was the only script with a save in it, and it saves with nothing
closed. G1.3 covered the rest with a Godot-only test that saves before
every line; that left the reference (and Unity, later) with a blind spot.
A control breaking the reference's load so it forgot closed conversations
left all 24 goldens green. Three scripts now save and load where it
matters: mid-conversation with a line said, a locked line and the prose
below still waiting (09); between a closed conversation and an open one
(08); and after a conversation closed, just before a choice loops back
into the same scene (17), where a load that forgot it was closed offers it
again. The scripts come from the generator (`make-stories.mjs`), and the
page driver skips save and load steps, so the page recordings are
unchanged. The goldens were rewritten with `--write-golden` and **did not
change by one byte**, which is the point: a save is invisible. Four new
reference controls (the state ignored, the said Keys, the closed
conversations, the walk's stopping point) now each turn the goldens red.
One kind of break stays out of a script's reach: a line reached but not
yet read, because a transcript reads every line before it offers a pick.
Godot's every-line round trip covers that one, and U1.2 should copy it.

### One frame per call

A Godot unit test plays the 300-scene stress story through its test
script and then a 5,000-pick seeded random walk, timing every `start()`,
`next()`, `options()` and `choose()` on its own against 16 ms, one frame
at 60 fps. Headless on two cores: about 35,000–50,000 calls a second, 0.02–0.03
ms on average, the slowest single call under 1 ms. Loading and checking
the 740 KB file takes 25–45 ms, once, so it is reported but not budgeted.

The first runs showed single calls pausing for up to 6 ms when the OS
scheduled something else. A test that fails on one noisy call would
eventually fail for no reason, and loosening the budget would hide a real
slow call. The play is deterministic, so the test plays everything twice
and fails a call only when the same call is over budget both times (or as
soon as twenty calls in one play are, which is never noise). The first
control I wrote for it re-validated the whole story inside every
`next()`, and the test let it through. That was correct: checking story
14 costs 1–3 ms, not a frame, and most of the 25–45 ms load is the JSON
parse. The control that went in instead is a frame-long stall in `next()`.

### Checks

Reference: 11/11 error fixtures, 24/24 goldens, 24/24 against the page;
controls 20/20 red (13 rules, 3 errors, 4 save/load). Godot: 11/11, 24/24,
unit tests green (evaluator 1,059 cases, save/load 975 round trips, loading
11 fixtures through `load_from_text`, the frame budget); controls 22/22 red
(13 rules, 5 save/load, 3 errors, 1 speed). `make-errors.mjs --check` and
the generator's scripts match what is on disk. The app suite was not run:
no file it builds from changed apart from the reference loader, which the
suite reaches through `check.mjs`, run here directly.

---

## v0.92.4 — Godot can save, and every rule is proved by breaking it (G1.3)

**Nothing in the app changed.** Pushed, not released, like every version
since v0.91.1: the Engine export's public release waits for Scriare for
Godot 0.1.0 (G4). This one finishes the Godot runtime's core.

### Save and load, held to the same bytes

`ScriareRunner.save_state()` returns the state as plain data, and
`load_state()` puts it back into any runner made from the same story. The
shape is the reference runtime's, field for field (`stateVersion`, scene,
values, said Keys, closed conversations, how far the walk got, the lines
reached but not yet read), so a Unity save will be the same object.
`load_state()` checks the whole state before it changes anything: a state
that does not fit the story returns `bad_state` and leaves the runner as
it was.

Until now a `"save"` or `"load"` step in a script did nothing in Godot,
and story 07 passed anyway, because neither step writes an event (G1.1's
finding). The conformance runner now keeps the save as JSON text, as a
game would, and loads it into a **fresh** runner, so nothing can leak
through the old object and pass for a working load.

### Story 07 was not enough on its own

Breaking the load showed why. Story 07 saves with a conversation open but
none closed and no line waiting, so a load that forgot closed
conversations, or the lines still to be read, still matched every golden.
One more scripted save would only have moved the blind spot. So the new
Godot unit test plays every conformance script again with the runner saved
and replaced by a fresh one before **every** line and **every** pick
(about a thousand round trips, under half a second) and requires the
transcript to equal the golden byte for byte. If saving changes anything a
player would see, some golden goes red. The same test feeds twelve broken
states to `load_state()` and checks each is refused and changes nothing.

Doing it this way also caught the trap G1.2 had warned about: JSON gives
the closed step numbers back as floats, and the walk looks them up as
integers. The load converts them, and a control that skips the conversion
goes red.

### Thirteen rules, broken in Godot too

`tools/conformance/runtime-controls.mjs --runtime godot` breaks the same
thirteen rules the reference table breaks (E3.2's nine and E3.3's four),
the same way, in the GDScript, plus five for save and load. For Godot a
control counts as red when the goldens or the unit tests go red. 18 of 18
went red, and the runtime files were byte-identical afterwards. Every
row's before-text now has to occur exactly once in its file, or the row is
reported and not run, so a pattern that matches twice can never pass for a
control (the reference table still goes 13 of 13).

The plan named a separate `godot-controls.mjs`; E3.2 had already decided
that runtime controls live in one file, one table per runtime, so the
Godot table went there.

### The addon's README, first draft

`engines/godot/addons/scriare/README.md`: install, a ten-line example and
the loop a game runs, every method and signal, saving, how the story
plays, every error code. The example was run headless against three of
the test stories before it went in. `engines/godot/CHANGELOG.md` starts at
0.1.0-dev.

Checks: reference 24/24, Godot 24/24, Godot unit tests 1,059 + 39 (save
and load), reference controls 13/13, Godot controls 18/18.

---

## v0.92.3 — The five rules the goldens never saw, seen (E3.3)

**Nothing in the app changed**, and like every version since v0.91.1 this
one is pushed, not released. v0.92.2 ended on a finding about the tests,
not the runtimes: five dialogue rules that Godot and the reference both
keep, but that no golden transcript could see, so a runtime breaking any
of them would still have passed 20/20. This version closes that gap.

### Why it mattered before Godot goes further

The goldens are the only thing an engine runtime is held to. Godot is
about to get save and load (G1.3), then hardening, then a public release,
and Unity will be written against the same files. A rule the goldens
cannot see is a rule every one of those steps could break in silence. It
is cheaper to widen the kit now, while there is one runtime to check
against it, than after there are two.

### Four new stories, one rule each

The stories are generated, like the fourteen before them, and each one is
as small as its rule allows:

- **15, stay lines run out.** Two lines that both stay. Once both are said,
  the conversation has nothing left, so it closes and the line below it
  shows. A runtime that only closes on `end` would hold the page forever.
- **16, empty when reached.** The only line is hidden by its gate, so the
  conversation has nothing to offer the moment the walk arrives. It closes
  there, and the scene reads straight through to its end. A runtime that
  holds the page on an empty conversation would say "stuck".
- **17, closed stays closed.** An `end` line closes the conversation, then
  a choice loops back into the same scene, twice. That is a new walk but
  the same visit, so the conversation stays shut and only the choice is
  offered. A runtime that reopened it would offer the line never said.
- **18, effects before closing.** Saying a line sets a flag, and the flag
  hides the only other line. The conversation closes only if the effect
  lands before the runtime asks whether anything is left, and the
  Conditional below shows only if its gate is asked after the effect.

The exported page was asked first, because it is the oracle and had never
been asked about these rules. It agreed with the reference on all four,
event for event, so there was no app defect to fix. Only then were the
four goldens written, and only for the new scripts: the twenty older
goldens and page recordings are byte-identical. Godot reproduces all 24.

### Proved by breaking the reference

Four new rows in the reference's control table (now thirteen). Each one
breaks one rule in `src/shared/engine/runner.ts` and the goldens go red.
They were also run against the twenty older scripts alone: none went red
there, which is what G1.2 found and the reason these stories exist. The
run-out-stay break also catches story 18, fairly, since that conversation
closes by running out too.

### The fifth rule belongs to the exporter

A leaving line never shows its reply. No story can test that, because the
exporter never writes a reply on a leaving line, so no file the app makes
can carry one. The guarantee was already checked in `engine-export`, but
nothing had shown that check could fail. A new app control writes the
reply anyway, and the check goes red. The conformance README's rule table
says where each of the five now lives.

### Counted

- Conformance: 18 stories, 24 scripts, all played on the exported page;
  the spec's story and script counts moved with them (12/12).
- Reference and Godot: 24/24 goldens. Reference = page on 24/24.
- Reference controls: 13/13 red. App controls: `conformance` 6/6,
  the new `engine-export` one 1/1. `engine-export` 59/59.
- Godot unit tests 1059/1059. `make-stories.mjs --check`: all 60 files.

---

## v0.92.2 — Godot holds every golden; five rules the goldens never saw (G1.2)

**Nothing in the app changed.** v0.92.0's Engine export was held back
from a public release until a real engine had played the file. G1.2 was
that test, and it passed: Scriare for Godot reproduces all twenty
conformance transcripts byte for byte, and its evaluator agrees with the
app's on all 1,059 condition and effect cases. The public release still
waits, on purpose: an Engine tab whose file nothing public can read yet is
a thin launch, and the format stays free to change until it is out. So the
app goes public together with Scriare for Godot 0.1.0 and its web demo, as
whatever version is current then. Like every version since v0.91.1, this
one is pushed, not released.

### Starting green, so the session checked the check

G1.1 had already brought the whole walk across, so G1.2 began with 20/20
and had nothing left to build. A pass that arrives early proves less than
it looks, so the session asked the opposite question: **which wrong
runtimes would also pass?** It read `scriare_runner.gd` against the
reference `runner.ts` branch by branch (no difference in behaviour found),
then broke the runner on purpose, 24 times, one branch at a time, and ran
the goldens against each broken copy.

Nineteen of the 24 went red, most of them on several stories: said is
spent, repeatable, the page waits, a new visit forgets what was said,
locks against hides for options and lines, nested gates, structural
endings, stuck, choices held below an open conversation. **Five stayed
green.** The goldens could not see these rules at all:

- a conversation of `stay` lines that runs out closes, and the walk goes
  on below it (no story says every line of such a conversation);
- a conversation with nothing to offer **when it is reached** closes at
  once, instead of holding the page (no story reaches one empty);
- a conversation closed by an `end` line stays closed when a choice loops
  back into the same scene (no story loops back past a closed one);
- a line's effects apply **before** deciding whether its conversation
  closes and before the gates below it are asked (no story has a line
  whose effect changes either);
- a `leave` line never shows a reply, even if the file carries one (the
  exporter never writes one, so no story could).

The same four mutations in the TypeScript reference also stay green, so
this is a gap in the conformance kit, not a Godot problem. Both runtimes
implement the rules; nothing yet proves that either does.

### How Godot was cleared anyway

Five small probe stories, written by hand outside the repo, one per rule.
On each, Godot's transcript equals the reference's event for event, the
transcripts read correctly against the spec (§6.1, §6.4), and each probe
turns its own mutation red. That is enough to say Godot keeps the rules
today. It is not enough to keep them kept, which is why the probes are not
committed as goldens: a golden has to be checked against the exported page
first (the page is the oracle), and only the app's test suite can play the
page. That is a session of its own, **E3.3**, added to the plan, which
turns the five probes into generated stories, records what the page does,
and only then writes their goldens.

### Numbers

- Godot: 20/20 goldens, about 9.6 s for the whole check (one Godot start
  per script). Unit test 1059/1059.
- Story 14 (300 scenes, 1,105 events): 0.25 s per run, of which Godot's own
  start-up on a two-line story is 0.16 s. The plan's limit was 30 s.
- Reference: 20/20, unchanged.

---

## v0.92.1 — Scriare for Godot, first light (G1.1)

**The engine file now plays in a real engine.** `engines/godot/` holds the
start of Scriare for Godot: a typed GDScript loader (`ScriareStory`),
the rules (`ScriareRunner`, with `conditions.gd` and `effects.gd`), an
empty editor plugin for the importer to live in later, and a conformance
runner that plays the same scripted playthroughs as the TypeScript
reference and prints the same transcript. `node conformance/check.mjs
--runtime godot` now runs it and compares with the goldens byte for byte.
Stories 01 to 05, the session's target, match. So do the other fifteen
scripts, which is less of a triumph than it sounds (see below). Nothing in
the app changed. This version exists because every session that changes
files gets its own number, and none of it is a public release: v0.92.0's
public release still waits for G1.2.

### Written from the reference, not from the page

The runner is a transliteration of `src/shared/engine/runner.ts`, not of
the exported page. The page redraws the whole scene on every click and
needs a memo to keep "shown is shown". The reference walks each stretch of
a scene once, so every gate is asked once by construction and there is
nothing to remember or save. Godot copies that shape. It also means the
walk could not be split the way the session plan split it ("lines and
choices now, conversations in G1.2"): where the walk stops *is* the open
conversation. So the whole walk came across at once, and stories 06 to 14
pass too. G1.2 keeps its own done-when (all fourteen, story 14 timed) but
starts from green. Save and load are left for G1.3 as planned.

### What Godot does differently, and how it was caught

- **Numbers.** Godot's JSON parser reads every number as a float, so `3`
  comes back as `3.0`, and its own `JSON.stringify` prints `3.0` and sorts
  keys alphabetically. Either would fail every golden on a cosmetic
  difference. The loader turns whole floats back into ints (a game asking
  for a counter gets `3`), and the conformance runner writes JSON the way
  JavaScript does, with its own small writer. A sabotage that leaves the
  floats alone fails all twenty transcripts.
- **Class names need a cache.** Godot resolves `class_name ScriareStory`
  from a cache it builds when a project is opened or imported. A script
  run straight from the command line on a fresh checkout has none, so the
  runtime could not even name itself, and Godot then sat waiting forever
  rather than exiting. The check now imports the project first whenever
  the cache is missing or stale, and gives every run a timeout.
- **"Untyped is an error" was switched off where it mattered.** The project
  makes every untyped declaration an error, as the plan asks. The first
  sabotage (an untyped `var` in `effects.gd`) sailed through: Godot skips
  warnings for everything under `addons/` by default, which is exactly
  where the runtime lives. The project now turns that exclusion off. A
  game that copies the addon keeps its own settings, so this strictness
  never reaches anyone else's project.
- **Godot's exit code cannot be trusted.** With that sabotage in place,
  `--check-only` still exited 0, and a real run exited 0 and printed a full
  transcript in which `effects.gd` had failed to compile and every effect
  had quietly done nothing. That is the most dangerous kind of green: the
  check would have compared a story with no effects against the goldens
  and merely reported a difference, never the cause. So for Godot, any
  `SCRIPT ERROR` or `ERROR` on stderr now fails the run (and a compile
  pre-flight fails the whole check with Godot's own message) whatever the
  exit code and stdout say.

### The evaluator matrix, for engines that cannot run the app

`tests/export-evaluator.spec.mjs` holds the app's evaluator to every copy
of it over 966 condition and 93 effect cases, mistyped values included,
each passed through the real Engine exporter. Godot cannot run that spec,
so it now also writes the matrix out as an engine meets it,
`conformance/cases/evaluator.json`: each case's exported variable and
conditions (or effects) beside **the app's** answer. It is written once
and compared on every run (`WRITE_CASES=1` rewrites it), and Godot's unit
test (`tests/unit/run_all.gd`) checks all 1,059 cases. Two new negative
controls prove the comparison is real: a flipped answer in the committed
file, and the app's own `gte` moved off by one. Both go red. Unity's C#
core will read the same file.

### Two findings about the tests themselves

- **The matrix has no deleted-variable case.** A sabotage that applied
  `not` to a gate whose variable was deleted passed all 1,059 cases. The
  conformance stories do cover it (story 03's "a deleted variable,
  negated"), and the Godot check went red on two scripts, so the rule is
  held, by one of the two checks rather than both.
- **Save and load prove nothing yet.** A `"save"` or `"load"` step writes
  nothing to the transcript, so story 07 passes in Godot with both treated
  as no-ops (marked as such in the runner, not hidden). The step only
  becomes a test when a load goes into a **fresh** runner, which is G1.3's
  job. Written into the conformance README.

### Smaller things

- `check.mjs` gained a per-run timeout (120 s) for every runtime, so a
  runtime that hangs fails instead of stalling the suite.
- Story 14 (300 scenes, 195 steps) plays in about a quarter of a second in
  Godot, Godot's own start-up included.
- Godot's `.uid` files are committed beside each script, as Godot 4.4 and
  later expect. `.godot/` stays out of the repo.

---

## v0.92.0 — Engine export

**A story written in Scriare can now go into a game.** Export has a fourth
door, **Engine**, which writes a `.scriare-engine` file: the story's
scenes, lines, choices, conversations, conditions and effects as plain,
versioned data a game reads at run time. This version is six sessions of
the engine plan (E1 to E3.2). The five entries below this one, marked
*part*, are the first five; this entry is the last, plus the three reasons
the whole thing is built the way it is.

### Why a separate engine file, and not the `.scriare` file

The `.scriare` file is the editor's document: ProseMirror trees, graph
positions, Choice Styles, the dock layout. It changes almost every version,
and it should, because it serves the writer. A game needs the opposite: a
format that changes as rarely as possible and only on purpose. So the
engine file is a fourth export with its own written contract
(`docs/engine-format.md`, with a JSON Schema beside it): `formatVersion`
bumps only on a breaking change, `featureLevel` on an additive one, unknown
fields are ignored and an unknown step kind fails loudly. Everything a
runtime would otherwise have to re-derive from the editor is finished at
export: names, speakers, lock sentences, typed values. A game holds the
rules, not the editor's lookup tables. And it uses the Spreadsheet export's
Keys, so a translated CSV and the story data join on one ID inside the game.

### Why plain text

Formatting does not travel. Bold, italics, colour and the rest are dropped,
and **counted**: the Engine tab tells the writer how many pieces of
formatting the file leaves behind. Tags were weighed and turned down: every
engine speaks a different markup, translators would have to keep tags
intact, the Key join with the sheet would break, and a writer's literal `<`
becomes an escaping bug. The door stays open without any of that: `text` is
plain forever, and if formatting ever comes it arrives as an optional
`rich` field beside it, which old runtimes ignore. Whether it should come is
decided later, against a real story, not now against a guess.

### Why the exported page is the oracle

The story rules now exist in up to five places: Play Mode, the exported
page, a reference runtime, and soon Godot and Unity. Five copies of one
behaviour drift unless one of them is the judge, and the judge has to be
what a reader actually sees. So the exported page is played by script
(E3.1b) and read into transcripts; the reference runtime is held to those;
and the reference runtime's own transcripts, once they agree, become the
goldens every engine runtime must reproduce exactly. Nothing new is trusted
until it agrees with the page, and no engine is ever compared with another.

### This session (E3.2): the reference runtime and the goldens

`src/shared/engine/` is a TypeScript runtime with no DOM, no React and no
editor code: `loadStory` (with the load-time error codes), a `Runner`
(`start`, `canContinue`, `next`, `options`, `choose`, `ended`, `getVar`,
`setVar`, `saveState`, `loadState`), and the condition and effect rules on
the engine file's own shape. It reads engine files only, never `.scriare`,
so it tests the exporter as well as the rules. It is not shipped to games
and the app does not play stories with it: it is the yardstick between the
page and the engines, and Godot and Unity are written from it.

It needs no gate memo, which the page and Play Mode both do. They redraw the
whole scene on every click, so they have to remember what each gate said.
The runner walks each stretch of a scene once (down to the first
conversation that holds, then on from below it when it closes) and queues
the lines it reaches, so every gate is asked exactly once per walk by
construction. "Shown is shown" falls out of the shape instead of being
remembered, and there is nothing to save.

`conformance/reference-cli.mjs` is the runtime CLI contract (`<story>
<script>` to JSONL on stdout), and `conformance/check.mjs` runs any runtime
over all twenty scripts: against the goldens (every event, variables
included, exactly) or, with `--against-page`, against the page's
transcripts after the README's normalisation. The reference agreed with the
page on all twenty scripts on its first run, which is mostly a sign of how
tightly E3.1 and E3.1b had pinned the rules down. A first-time pass is also
exactly what a comparison that compares nothing looks like, so the controls
below exist to show it is real. Then the goldens were written
(`conformance/golden/`, twenty files) and copied to disk before anything
else was touched. They change only through `check.mjs --write-golden`, so a
change to them always shows up as a diff to review.

### Decided from the source, not asked

- **When `vars` is written.** Immediately before every `options` event and
  every `end` event: the state at each moment the reader is asked to pick,
  and at the end. Keyed by variable id, in the file's order. One rule,
  so Godot and Unity have one thing to match.
- **Refusals write no `choose`.** A refused pick writes only
  `{"t":"error","code":…}` and changes nothing; `locked` is the spec's,
  `no_option` (no such entry on offer) is new and in the spec now.
- **The saved state's shape** (`stateVersion` 1: scene, values, said Keys,
  closed conversations, how far the walk got, lines not yet handed out).
  Godot and Unity will match it field for field. A `load` step loads into a
  fresh runner, so state leaking through the old object cannot pass.
- **The page's speaker names, recomputed by the harness, not the runtime.**
  The page prints a name only when the speaker changes, decided once over
  the whole scene at export. `check.mjs` rebuilds that decision from the
  engine file the way `applySpeakerPrefixes` walks the document. Two breaks
  the file cannot show (a divider, and two quotes in a row) are written
  down in the harness; no story has either, and one that did would show as
  a name difference, never a silent pass.
- **The format's types moved, not copied**, from
  `renderer/src/export/engine/types.ts` to `src/shared/engine/format.ts`.
  The shared folder is type-checked with the main process, which cannot
  reach into the renderer; the renderer's file now re-exports everything,
  so nothing that imported it moved. The same move E2.2 made for the file
  extension.

### The evaluator's third column

`tests/export-evaluator.spec.mjs` has held the page's copy of the condition
and effect rules to the app's since v0.48.0, over 966 condition cases and
93 effect cases, mistyped values included. The reference runtime is now a
third column over the same matrix, reached the way a game reaches it: each
case is exported through the real Engine exporter (so its coercion of
mistyped values is under test too) and played by the runner. App and
runtime agree on every case.

### Controls

Nine rule sabotages in the runtime, each of which must turn
`check.mjs --runtime reference` red: said is spent, repeatable, the page
waits, a conversation remembered between visits, lock treated as hide, NOT
ignored, one comparator off by one, `add` applied as `set`, an ending not
detected. All nine go red. They live in
`tools/conformance/runtime-controls.mjs`, which needs no app build and is
where G1.3 and U1.2 add the Godot and Unity tables. Four more in
`tests/negative-controls.mjs` prove the app suite really runs the
reference: against the goldens, against the page (a page transcript edited
by one letter), and in each column of the evaluator matrix. All four go red.

### Suite

1338/1338 in the Linux workspace, full run: the 1334 E3.1b left, plus the
two reference checks in `conformance` and the two third-column checks in
`export-evaluator`. The three stale controls noted since E0 are unchanged.

**Not done here, on purpose:** the repo's `docs/` mirror of the project
documents is refreshed at the engine plan's close-out (X1), which rewrites
the positioning and the roadmap anyway. Only `docs/engine-format.md`
changed in this version, and it is current.

---

## v0.92.0, part (E3.1b) — The exported page, read as an oracle

**Part of v0.92.0, not a release of its own.** Session E3.1b of the engine plan, the second
half of E3.1. Folded into v0.92.0 "Engine export" with the entries below.

### What the driver does

`tests/conformance.spec.mjs` takes each of the fourteen conformance stories
off disk and does with it what the app does: `normalizeProject` (opening
the file), the Engine exporter, the Web Page export. Then it opens the page
**as a file**, in the second window the suite keeps for exported pages
(never the main one every spec shares), and plays every script by clicking
what the page shows, reading the page into a transcript after each click:
the scene, the lines in the order they appear, the options on offer (locked
ones with their sentence), the reply to a said line, and the end. Twenty
scripts, 20 transcripts in `conformance/page/`, the whole run in about ten
seconds, story 14's 195 steps included.

Those transcripts are what E3.2's reference runtime will be held to. They
were checked by eye against the stories before being committed (every
comparator in 03 flips the right way when the lever is pulled, every effect
in 05 lands in order, 06's gates read afresh on the self-loop while its
conversation stays closed), because the first recording is the one later
runs compare against.

### Two checks that were promised and are now kept

E3.1 said opening a conformance story in the app changes nothing, and that
the committed `.scriare-engine` beside it is what the app itself would
export. Both are now checked from the app, not from the generator: the
story read off disk and re-saved through `normalizeProject` gives back the
same bytes, and the exporter gives back the committed engine file byte for
byte, for all fourteen.

### Why it does not only compare against the recording

A driver that only compared would happily keep a recording made of a
broken page. So four rules are read off every transcript on their own,
and each is the thing its negative control has to turn red:

- **Said is spent:** within a visit, a said line that is not repeatable is
  never offered again.
- **The page waits:** a line said in a conversation that is still open
  brings no new text, and the text the stories keep below a conversation
  that never closes (or in a reply no one hears) never shows.
- **Lock is not hide:** whenever the page offers anything from a choice, it
  offers every `lock` option of that choice, available or locked.
- **Every choice enters a scene:** a choice, a self-loop included, is
  followed by a `scene` event.

Four controls, all red for their own rule: a spent line offered again,
prose drawn below an open conversation, a locked option left out, and the
page not counting its walks. The recording comparison goes red alongside
them. A missing recording is written; `WRITE_PAGE=1` rewrites them all,
for when the page changes on purpose (E3.2, if the reference proves the
page wrong).

### One more attribute on the page: `data-walk`

The driver must write a `scene` event on every entry, a choice back into
the same scene included, and the page gave it no way to tell that from a
redraw: the scene id doesn't change, and a self-loop keeps the
conversation. Rather than guess from what the click was, the page now
paints the walk's number on the scene (`data-walk`), and the fourth rule
above exists to keep that instrument honest. Behaviour never reads it.

### Conformance files stay LF on Windows

The byte checks compare files on disk, and the repo's `* text=auto` would
let a Windows checkout turn them CRLF and fail them. `.gitattributes` now
pins `conformance/**` and the format's worked examples to LF on every
system.

---

## v0.92.0, part (E3.1) — Play Mode and the page keep the spec's two rules, and the conformance stories exist

**Part of v0.92.0, not a release of its own.** Session E3.1 of the engine plan, first half
(E3.1b writes the page driver). Folded into v0.92.0 "Engine export" with
the entries below.

### Why the app changed before the kit was written

The exported page is about to become the oracle every engine runtime is
judged against. An oracle that disagrees with the written spec would teach
every runtime the disagreement, so the two places E1 found where the app
and the spec part ways were closed first, in both of the app's runtimes
(Play Mode in React, the page in its own plain script).

**Every gate counts.** A Conditional nested inside another Conditional, a
callout, a quote or a list used to reach the reader through the static HTML
pass, which draws a node's children and never reads its conditions, so its
text always showed. A writer who gated a line inside a callout was promised
something nothing kept. Play Mode now prunes the document before drawing it
(`runtime/gates.ts`); the page reads the conditions off the very div the
editor schema already draws for a nested Conditional and removes the ones
that fail. No export format change was needed for that: the conditions had
been in the page's HTML all along, unread.

**Shown is shown.** Saying a line redraws the scene, and the redraw used
to ask every gate again, so conditional text above an open conversation
could vanish, or appear, the moment a line changed a variable: text taken
back from a reader mid-scene. Each gate is now asked once per walk, when
the walk first reaches it, and keeps its answer. Gates below the
conversation are asked when it closes and the walk reaches them, with the
values the conversation left.

**The self-loop, settled from Play Mode.** The spec had guessed that a
choice back into the same scene is a new visit, and asked E3.1 to check.
Play Mode never reset anything on a self-loop (the store keeps the same
scene id), and the page agreed, so the spec now says what the writer has
always seen: the **visit** continues (what was said stays said, a closed
conversation stays closed) and a new **walk** starts (every gate is asked
again, against the values the choice just set). The second half is what
keeps a hub scene a reader returns to by a choice reading its conditional
text afresh, as it always did.

**A restart on the same scene is a new visit, on the page too.** Found
while lining the two up: Play Mode resets conversations on restart even
when the story starts in the scene the reader is already in (it keys the
reset on its play token, for exactly that reason), but the page kept them,
so restarting from the start scene left its conversation spent. Fixed.

`tests/runtime-gates.spec.mjs` plays one scene through four beats in Play
Mode and in the exported page and checks each rule in each runtime, then
that both show the same text at every beat: 23 checks. Eight negative
controls (four per runtime: re-asking a gate every render, leaving nested
gates unasked, no new walk on a choice, and for the page the restart)
all go red.

### The page now says what it is showing, for whoever reads it

Behaviour unchanged; four `data-` attributes for the conformance driver:
`data-scene` on the page, `data-key` on every option and dialogue line
button (locked ones included), and `data-said` / `data-reply-of` on the
conversation's transcript. A choice's Key had to be shipped to do it
(`ExportChoice.i`, its optionId): a title is not an identity, and a button
label is not a Key.

### Fourteen stories, generated

`tools/conformance/make-stories.mjs` writes the conformance stories into
`conformance/stories/`, each as a `.scriare` and the `.scriare-engine` the
exporter makes of it, and the scripted playthroughs into
`conformance/scripts/` (20 scripts). Never hand-written: every node is
built by `story-kit.mjs` in the shape the app saves, every id comes from a
per-story counter in the app's named shape, and each story goes through the
app's own `normalizeProject` before it is written, so opening one in the
app changes nothing. The engine files are made by the exporter itself,
bundled for Node with the esbuild vite already ships. `--check` regenerates
in memory and fails on any difference; two runs are byte-identical.

Story 14 is `make-stress-story.mjs` (E0 step 7, picked up here): 300
scenes in ten chapters from a seeded generator, gates, locks, hides and
effects of every kind on everything off the scripted path. The path is
known without evaluating a rule (no fifth copy of them): a conversation is
always first with an unconditioned closing line, and a choice's first
option is always unconditioned and leads forward, so the script is "0"
until an ending, 195 steps. `OUT=<path>` writes just the project, which is
also the Auto Layout STRESS fixture missing since the Blue Hour went.

The conformance engine files carry `generator: "Scriare"` with no version,
so they do not change with every release.

---

## v0.92.0, part (E2.2) — The Engine tab: a file for a game, and an honest count of what it leaves behind

**Part of v0.92.0, not a release of its own.** Session E2.2 of the engine plan. Export gains
a fourth door, **Engine**, which writes the `.scriare-engine` file E2.1's
builder makes. Folded into v0.92.0 "Engine export" with the E2.1 and E1
entries below.

### Why it looks like the Spreadsheet tab

Two designs were drawn before any panel code, on Daylight and Dark at the
dialog's real width. A mirrored the Spreadsheet tab: one paragraph, the
counts, the notice, one button. B added a line on how to use the file in
a game. He chose A. That line would have been a claim about runtimes that
don't exist yet (Godot and Unity follow in later sessions), and it would
have needed rewording at each of their releases. How to use the file
belongs in those runtimes' own READMEs, which can be true about their
versions.

### The notice is the point

The engine file is plain text by decision, and the cost of that decision
is that a writer's bold, italic and colour stay behind without anyone
saying so. So the tab says so, with the number: "8 pieces of formatting
are not carried into the engine file (bold, italic, colour…)". A second
line counts the blocks the file leaves out (dividers, and a Choice or
Dialogue placed inside another block, which Play Mode doesn't play
either). Both counts come from the file itself (`formattingDropped`,
`blocksDropped`), not from a second walk that could disagree with it.

It never holds the button, because plain text is the format's promise
rather than a fault in this story. And it is **absent** when both counts
are zero. "0 pieces of formatting" would be the app volunteering an
absence, and a box that is always there is a box a writer learns not to
read. A negative control draws it at zero and the spec goes red.

### Written the way every export is written

`src/main/ipc/engineHandlers.ts`, beside the sheet's. The renderer builds
and serialises the file, so the bytes are decided in the one place the
byte-identical test checks, and the main process only picks the path and
writes. It writes through `writeProjectFile`: a temp file, flushed, then
renamed over the target, with no `.bak`. That matters more here than for
the web page. A game project with an importer watching this file
re-imports it the moment it changes, and a half-written file would be
imported as a broken story. The spec watches the folder during the export
and sees the temp file appear before the target; a control that writes
straight to the target turns it red.

The same guard the page, the script and the sheet have: the dialog opens
beside the story, one click on `My Story.scriare` fills the name box with
it, and OK writes `My Story.scriare-engine` instead of replacing the story.
`.json` is never honoured either, since Godot and Unity both own `.json`
and neither would hand it to Scriare's importer.

**The extension moved, it wasn't copied.** The main process needs
`scriare-engine` for the dialog's filter, and E2.1 had put the constant in
renderer code. It now lives in `src/shared/engine/file.ts` with
`suggestedEngineName`, and `export/engine/types.ts` re-exports it, so a
filter that disagreed with the builder would be a change in one file, not
a drift between two.

The done screen offers **Show in Folder**, not "Open it". No operating
system has an application for `.scriare-engine`, so opening it would put
up a "choose an app" prompt. The writer's next step is dragging the file
into a game project, and that starts from the folder.

### How it is held

A second section in `tests/engine-export.spec.mjs` (59 checks now, from
45): the tab is the fourth, reachable by keyboard (three Tabs from the
first, then Enter); the tab row stays on one line at the launch window,
1280×800, measured on the real window; the notice shows the hand count and
is absent on a story with nothing to drop; the action is the one button
painted the accent and is shaped exactly like the Spreadsheet's primary;
the real button, through the real IPC path, writes a file that passes
`validate.mjs`, is byte-for-byte what the builder makes and carries the
app's version in `generator`; the dialog filters for `.scriare-engine` and
offers that name; the write is atomic and leaves nothing beside the file;
a re-export gives identical bytes; and the story itself is never
overwritten.

Four new controls, all red: the notice drawn at zero, a direct
`writeFile`, a hand-rolled button in place of the kit's, and the filter set
to `.json`. The themes spec's palette walk gains **Export · Engine** as a
surface of its own, because its counts box and notice are drawn nowhere
else and opening Export on its first tab never walked them.

## v0.92.0, part (E2.1) — The engine file's builder, and every string a reader sees gets a Key

**Part of v0.92.0, not a release of its own.** Session E2.1 of the engine plan. It adds
`buildEngineStory`, the pure function that turns a project into a
`.scriare-engine` file, and closes the gap E1 found in the Spreadsheet
export. Folded into v0.92.0 "Engine export" with the E1 entry below; the
Export dialog's Engine tab is E2.2.

### Translators are now sent strings they were never sent before

This is the one change a writer can notice today, and it reaches people
who are not the writer, so it comes first.

Until now the Spreadsheet export walked top-level paragraphs and
paragraphs directly inside a Conditional, and nothing else. A paragraph in
a bulleted or numbered list, in a quote, in a callout or in a Conditional
inside any of those was shown to every reader and never sent to a
translator. Headings had no Key at all, so they could not have been sent
even if the walk had reached them. W-E1 answer 3 asked for both to be
fixed, and they are:

- **Headings and code blocks carry a Key**, exactly as a paragraph does: a
  `t_` Key named once from their words, stamped when an older file is
  opened and while the writer types, and never renamed afterwards. It is
  the same `lineId` attribute in the same one namespace, so the paste,
  split and duplicate rules from v0.69.0 cover them with no new code.
- **The sheet walks every keyed string at any depth**, in document order,
  outside a Choice or Dialogue block. A string inside two Conditionals
  carries both gates in *Shown when*, joined with "; ", where it used to
  carry one or none.

**What a translator will see:** the first export after updating has more
Text rows than the last one, in the places listed above. Rows that already
existed keep their Keys and their Refs' meaning, though Text numbers
inside a scene (`3.T4`) can shift when a heading or list line now counts
before them, because the Ref is an address and the address of everything
after a new row moves. Keys never move.

A Choice or Dialogue block below the top level (inside a callout, say)
still gets no rows. No runtime makes one interactive, the Engine export
leaves it out and counts it, and a row for a string no reader can reach as
written would be a translation nobody uses.

### The builder

`src/renderer/src/export/engine/buildEngineStory.ts`, held to
`docs/engine-format.md` by a new spec. The rule it follows is the plan's:
**reuse, never re-derive.** Everything the app already decides somewhere is
asked of the code that decides it:

- **The Keys and the strings are the sheet's, by construction.** The
  sheet's private `flatten` and its inline Key rules were *moved*, not
  copied: the flatten to `export/engine/toPlainText.ts`, the Keys to
  `export/sheet/sheetKeys.ts`, and the sheet imports both back. A copy
  would have been identical on the day it was made and different the first
  time somebody fixed one of them, and that is the exact failure the engine
  plan exists to prevent. A negative control proves it would be caught: a
  reply Key derived locally with `_r` for `-r` turns the Key join red.
- **Scene order is shared with the Script export.** Its Content-tree walk
  became `storyOrder` in `utils/contentTree.ts`, and both exports call it.
  One thing was found doing it: the Script **prints** loose root scenes
  first, as an unnamed chapter, but **numbers** every scene in tree order,
  so a loose scene after a group prints first with a later number. That is
  how it has always behaved and it is left alone here; the engine file uses
  the numbering order, and the spec now says so rather than "the order the
  Script prints".
- Lock sentences come from `lockSentence`, the function that fills the
  page's `r`; names from `resolveMentions`; attributions from
  `speakerName`; choices and lines from `readChoiceBlockOptions` and
  `extractDialogueLines`; which blocks are runtime blocks from
  `splitDocumentIntoSegments`.

What it decides for itself is only what the format adds: the plain-text
`form` of each line, values coerced once at export (a NaN or Infinity,
which JSON cannot hold, becomes the 0 the app falls back to elsewhere), and
comparators and operations normalised to what the app's evaluator would do
with them anyway. No clock and no randomness: exporting an unchanged story
twice gives the same bytes.

Two small decisions, recorded in the spec: an option (or a leaving line)
whose destination scene was **deleted** is treated like one with no
destination, so a runtime never meets a dangling target; and formatting on
a **mention** counts towards `formattingDropped` like formatting on text,
because a bold name is emphasis lost all the same.

### How it is held

`tests/engine-export.spec.mjs`, over a purpose-built story, the
feature-tour fixture and the tour's practice story:

- **schema-valid** through `tools/conformance/validate.mjs`, the validator
  a runtime author uses (now importable: it only acts as a command when
  run as one);
- **the Key join** both ways: every Key in the engine file is a sheet row
  with the same string, and every sheet row a reader can reach is in the
  engine file. The rows no reader can reach (an option with nowhere to go,
  a leaving line's reply) are worked out from the source project, not from
  either export;
- **byte-identical** re-export; **rename reflected** (a renamed character
  is renamed in a paragraph, an option label and a dialogue line, and no
  entity id is ever printed); **lock reason equals the page's `r`**, both
  built from one project; **`formattingDropped` equals a hand count** of 8;
  scene order equals the Script's numbering.

Eight new negative controls, all red: the six the plan names (a local Key,
a timestamp, a mention as its id, a lock sentence built by hand, marks not
counted, scenes in id order), the sheet's walk cut back to its old reach,
and headings taken out of the Key table. Five older controls pointed at
code that moved (the gate carried down, the soft line break, the two
variable-name rules, the paste stripping Dialogue lines) and were
repointed, not weakened.

---

## v0.92.0, part (E1) — The engine format, written down before anything reads it

**Part of v0.92.0, not a release of its own.** Session E1 of the engine plan changes no app
code. It adds a specification, its schema, two worked examples and a
validator, and the `ajv` devDependency the validator needs. This entry is
folded into v0.92.0 "Engine export", which ships the exporter that keeps
the promise made here.

### Why a spec comes before the exporter

The engine work will put the story rules in up to five places: Play Mode,
the exported page, a TypeScript reference runtime, Godot and Unity. If the
exporter were written first, the format would be whatever it happened to
emit, and the three runtimes would be built against its accidents. So the
contract comes first: `docs/engine-format.md` (prose, normative) and
`docs/engine-format.schema.json` (JSON Schema 2020-12). Everything later,
the exporter included, is held to them.

The vocabulary was **enumerated from the source, not remembered**: the
schema Tiptap actually builds from the editor's extension list was printed
by running `getSchema` over it. Eighteen node types the editor can produce,
seven marks (nine kinds of formatting, counting `textStyle`'s colour, font
and size), six comparators over ten type pairs, four operations over six.
Each one has a row in the spec. The one mark left out, `speakerLabel`, is
added by the runtime and no writer can type it.

### What reading the source turned up

Writing the flattening table meant asking, for every node, which string the
Spreadsheet export writes for it, because the engine file has to carry
**the same string under the same Key** or a translated CSV cannot be joined
to it in a game. That question found three things nobody had asked before:

- **Headings and code blocks have no Key.** Only paragraphs (and choice and
  dialogue lines) carry one, so a heading a reader sees in every export has
  never had an identity a translation could hang on.
- **Paragraphs inside lists, quotes and callouts have a Key but no sheet
  row.** The sheet walks top-level paragraphs and paragraphs directly
  inside a Conditional, and nothing else. A translator has never been sent
  a bulleted line, although the exported page shows it.
- **The app's two runtimes ignore a Conditional's gate when it is nested**
  (in another Conditional, a callout, a quote or a list). Both draw nested
  content through a static HTML pass that never reads the conditions, so
  the text always shows. And both redraw the whole scene after every said
  Dialogue line, so a conditional paragraph *above* an open conversation
  can appear or disappear as the conversation changes a variable. A game's
  dialogue box cannot take back a line it has printed.

None of this is fixed here. Volkan decided each in the W-E1 round: headings
and code blocks get Keys and the sheet widens to every keyed string (E2.1);
"shown is shown" and "every gate counts" become the rule for engines, and
Play Mode and the page change to match in v0.92.0, before the page is used
as the conformance oracle. Better found by a table than by a translator.

### The validator, and the control that keeps it honest

`node tools/conformance/validate.mjs <file>` runs the schema and then the
checks a schema cannot express: every target, speaker and variable refers to
something in the file, every comparator and operation fits its variable's
type, every Key is unique. Problems are printed with the error codes the
runtimes will use (`bad_format`, `unsupported_version`, `unknown_step`,
`missing_target`, `parse_error`, `empty`), so the validator and the engines
speak one language.

`--self-test` validates both worked examples, then breaks them in memory in
nineteen ways (the missing `startScene` the plan asked for, an unknown step
kind, a reply on a leaving line, a choice smuggled inside a conditional, a
truncated file, and so on) and requires each to be rejected **with the
expected code**. With the reference checks switched off, eight of the
nineteen breaks went through, which is the proof that nearly half of what makes a
file wrong is invisible to the schema alone.

---

## v0.91.2 — What the Windows check found

**No public release**, like v0.91.1. This is the follow-up to Volkan's
Windows check of v0.91.1 (W-E0 in `engine/sessions.md`). It fixes two
things a writer would meet, the spellchecker and the empty Welcome screen,
and the three specs that missed them.

### The guess v0.91.1 made, and why it was wrong

v0.91.1 left four `window-fill` centring checks and the spellcheck en-US
check failing in the Linux workspace and put them down as artefacts of it
(xvfb window sizing, which dictionaries exist), to be judged on Windows
rather than "fixed" against an environment nobody writes in. That guess was
wrong. They failed on Windows in exactly the same way, and both had real
causes.

### What W-E0 found on a real machine

The Windows check failed eight checks across three specs. Every one of them
then reproduced in the Linux workspace, unchanged, so none of them was ever
about the platform. Two were app bugs, and the third spec was a test leaning
on the machine it ran on.

**An English story was checked in "en", not "en-US".** The resolver tried
an exact match first and only then picked a region. That ordering assumed
the dictionary list never offers a bare "en", and Electron's list does,
beside en-US, en-GB, en-AU and en-CA. So the exact match always won, and the
table entry saying English means en-US never ran. A bare tag with a
preferred region now goes to that region before anything else. A story that
names its own region ("en-GB") is untouched, and a bare tag with no
preferred region ("de") still takes its exact match. The spec now also asks
the resolver directly, with a list shaped like that one written into the
spec. The live check can only walk whatever list the machine running it
has, and the bug lived in a branch the original author's list never reached.

**The empty Welcome cut its cards off in a short window.** v0.90.0 moved
the shelf from `justify-center` to auto margins in a scroll container, so
its content stays reachable once it outgrows the window. The empty screen,
the one a first launch sees, kept `justify-center` and had no scroll
container at all. In a short window its `<main>` grew to the height of what
it held and ran off the bottom of the window, so the cards (New Project
among them) were cut off with nothing to scroll. It now centres the way the
shelf does, with symmetric padding so the centre stays where it was.

A first draft of this fix said the top was what got lost, because that is
how `justify-center` usually fails. The control written for it named the
"top is still reachable" check and came back "something failed, but not
that". The measurement showed the top was fine and the bottom was gone. The
spec gained the check that sees it (the scroll box has to end inside the
window), and the control now names that one.

The spec never saw this because it measured "the Welcome" and never said
which one. On any machine with stories in Recent Projects that meant the
shelf. Volkan's list was empty, so it looked for the shelf's column on the
empty screen and found nothing. The spec now puts the Welcome into each
state itself, says which state every number belongs to, and measures both.
Measuring the shelf properly turned up two mistakes in the spec itself. It
compared distances to the box edges while the shelf's padding is deliberately
uneven (28px top, 48px bottom), so a column centred to the pixel read as 20px
off. And one story never overflows a 380px window, so the overflow case was
measuring nothing. The spec now compares free space inside the padding,
works out the short window's height from the column it just measured, and
checks that the scroll box itself ends inside the window. "The top is still
reachable" is now measured from the scroll origin, as its own message
always claimed, rather than from the visible top. In one full-suite run the
browser had scrolled the shelf on its own as the window shrank, and a
correctly placed column read as -44px. And the spec resized "the first
window Electron lists", which, once the export specs have opened their
hidden window, is not the app. In a full run the app stayed at 800px and
four checks went red with nothing wrong. It now resizes the window its own
page is in, the way kit.spec.mjs already did. The source guard against `justify-center` had only ever read the first `<main>`
in the file, which is the shelf's, and so passed for two versions over the
one that clipped. It reads every `<main>` now.

**The boot spec never put its own story into Recent Projects.** It used
`recent:touch`, which by design updates a story already in the list and
never adds one. It passed only because the machine running it had other
stories there. On an empty list the empty Welcome was the right screen, and
four checks went red for doing the correct thing. It now adds the story the
way opening a file does, and the precondition asks for that story by path,
so somebody else's stories cannot satisfy it.

The same family probably explains the E0 note that a fresh profile fails
four `welcome` "Recent Projects" checks on its first run only. That spec is
not part of W-E0 and is not changed here.

Four more controls, all red on a sabotaged build: the bare "en" step
removed, the empty Welcome put back exactly as v0.91.0 shipped it,
`justify-center` on the empty screen's `<main>` alone, and the boot spec
seeding with `touch` again. The five older controls for `window-fill` and
`spellcheck-language` that touch the changed code were re-run and are still
caught.

### Version

v0.91.1 had already been committed when these fixes landed, so they are
their own version rather than being folded into it.

---

## v0.91.1 — The suite repaired, before the engine work

**No public release.** This is the first session of the engine plan
(`engine/plan.md`, session E0), and its job was to leave a suite that can be
trusted before anything new is built on it. A tests-only patch would get no
version at all. This one changes two app files, so it gets a version number,
but nothing a writer would download for.

### The number that was not a number

The roadmap said the suite stood at 1204/1213 with nine known failures. That
was true, but not the way it sounds. One of the nine,
`settings-navigation.spec`, did not fail: it **threw**, and the runner
stops at the first spec that throws. So a plain `npm test` reported about
800 checks and quietly never ran the last eighteen specs. The 1204/1213
figure could only be reproduced by running with a runner that records a
crash and carries on, which is how it was measured here (a scratch copy,
not committed). Fixing the crash is what makes the plain command honest
again.

### settings-navigation: an app bug the test tripped over

The back link at the top of Choice Styles shows an arrow and the words
"Project Settings". The arrow is `aria-hidden`, so to a screen reader or
voice control the link was "Project Settings, button", the same name the top
bar's gear carries. The spec's locator could not tell the two apart and
threw a strict-mode violation. That looked like a test bug, and narrowing the
locator would have made it pass. But the test was right to be confused: two
controls with one accessible name that do different things is the defect,
and anyone not looking at the screen meets it.

`DialogBackLink` now carries `aria-label="Back to <parent>"`. The visible
text is unchanged (the arrow already says "back" to a sighted writer), and
the accessible name still contains the visible text, so voice control that
says what it sees still finds it. The spec finds the link by role and exact
name, and a new check asserts there is exactly one control with that name.

### themes: a check that predated the file it was judging

"Every theme defines every token the default one does" read every `:root`
rule as belonging to the default theme. That was correct while `themes.css`
was the only file declaring tokens. v0.90.0 put the motion scale on `:root`
in `motion.css` deliberately, because motion varies by purpose and not by
theme, and from then on the check demanded that seven themes redefine six
tokens they must never redefine. The check now leaves bare `:root` blocks out
of the theme comparison.

That alone would have left motion unguarded. So a new check asks what the
reader actually cares about: is there any `var(--x)` in the app, with no
fallback, that comes out empty under some theme? It reads the live
stylesheet, so Tailwind's arbitrary values are included, and it reads
`cssText` rather than each property, because a shorthand holding a `var()`
reports its longhands as empty strings.

**It found something on its first run.** Tailwind reads comments as source.
A comment in `surfaces.ts` that explained the shadow-type-hint rule gave two
short examples as literal class names, and Tailwind had been compiling both
into the shipped stylesheet as real rules, one of them pointing at a token
called `--x` that exists nowhere. Harmless, since nothing used either class,
but dead CSS put there by a sentence. The comment now describes the rule
in words and says why. (Tailwind's own `--tw-*` plumbing is excluded from
the check by name: those are not tokens any theme owns.)

### Two checks that were wrong about the app

- **Variables row** expected "starts False". v0.90.0 lowercased booleans on
  purpose so the place a value is declared spells it the way Play Mode and
  the export do. The app was right and the check was stale.
- **"No default" readout** read `null`. The Play Mode variable table only
  renders while its panel is open, and open/closed is remembered in
  localStorage. The check had passed on machines where someone had once
  opened the panel, and failed on every fresh profile. It now opens the
  panel itself, puts the setting back, and reports a missing precondition
  as its own failure rather than as a puzzling `null`.

### Left alone, on purpose

The four `window-fill` centring checks and the spellcheck en-US check fail
in the Linux container and are believed to be artefacts of it (xvfb window
sizing, which dictionaries exist). They are judged on Windows (W-E0), not
"fixed" here against an environment nobody writes in.

### Controls

Five new negative controls, all red on a sabotaged build: the back link
losing its name, a motion token deleted from `:root`, a comment that Tailwind
compiles into a dangling rule, the Variables row capitalising booleans, and
the readout ignoring a request to open. The full control sets for
`settings-navigation` (5) and `themes` (5) were re-run too. Three of
settings-navigation's older controls had never been able to mean much,
because the spec crashed before reaching their checks. All ten were caught.
One older control ("a row's remove button borrowing the keyboard-selection
colour") is stale, neither its before nor its after text is in the source,
and was stale before this version. It is noted for a later session, not
silently rewritten.

### Toolchain

`tools/engines-setup.sh` installs Godot 4.8 (headless, into
`~/.local/godot`) and the .NET 8 SDK (from apt) in Claude's Linux workspace,
for the engine sessions that follow. It is idempotent: the second run
downloads nothing. It never touches nuget.org or dot.net, which the
workspace blocks. It is not for Windows and does nothing there.

## v0.91.0 — A tour after all

**This reverses v0.81.0, on evidence, which is the rule since 1 Oct.**
v0.81.0 argued there should be no tour: a tour teaches procedure to somebody
who does not yet know why, Arcweave and Twine both teach at the point of use,
and How Scriare works should be a place rather than an event. Most of the
regular testers then got stuck in all four places a tour covers: the first
screen, how a story branches, where things are, and what the app's nouns
mean. The prediction was wrong. The point-of-use teaching stays (the blocks
still explain themselves, and Help is still a place); what testers did not
have was the outline that teaching hangs off.

### The shape, chosen on a walkable mockup

Three ways of pointing were drawn over the real Daylight window and walked
stop by stop before any code: **A · Spotlight** (dim the room, cut one region
out), **B · Pin** (no dim, a ring and a card with an arrow), **C · Guide in
the corner** (a fixed card, the region glows). He chose **A**, the loudest,
which fits the finding: the testers were not missing hints, they were missing
a map.

**Six stops, one per region**, his brief being "fewer steps, for the
outlines": the page, the three block buttons, the Inspector, the Story Graph,
the Content panel, Play. Each is a sentence or two about what the region is
FOR. The branching stop's three lines are not written in the tour at all:
they are the registry's own descriptions, the same sentences the toolbar
tooltips use, because a tour that names something differently from the screen
is a second vocabulary, and vocabulary was one of the four complaints.

### The practice story

The tour points at a choice, a wire and a map, and a stranger on their first
minute has none. So **Start the tour** writes a three-scene story, *My first
story*, into the Scriare folder in Documents and opens it. It is the one
project the app makes **without a save dialog**, because asking a stranger
where to save a story they did not write, before the tour has said a word, is
the interruption the tour exists to remove. The welcome card says where it
goes. It is theirs to keep, write in or delete (the 30 Sep rule for the
example story), and **it is never written over anything**: taking the tour
twice gives *My first story 2*, never a replacement for what somebody wrote
in the first.

Replaying it from the **?** with a story open runs on that story instead.
"What is all this again" is clearest pointed at your own writing.

### When it appears

**Once per install**, by itself, on the empty Welcome screen, which is as
close to "a stranger" as the app can honestly tell. Finishing and skipping are
recorded separately (they are different answers) and both mean "do not start
on your own again". A writer updating with stories already on the shelf is not
interrupted. It comes back from **How Scriare works → Take the tour** and from
a **Take the tour** link under the empty shelf.

### How it is built

- **The hole is one box whose shadow is the dim**, in `--overlay`, the token
  every modal backdrop reads, so the tour interrupts exactly as loudly as a
  dialog. It travels between stops on `--d-considered`; the card fades in on
  `--d-settle`. Both collapse under reduced motion, from the v0.90.0 tokens,
  with nothing hand-written.
- **Measured every frame while open.** The panels it has just opened lay out
  on the next frame and the graph takes its share of a column that has only
  just been sized, so a ResizeObserver on the target would see it change
  size and miss it being pushed sideways.
- **The three block buttons are a union of three boxes**, because they have
  no wrapper and adding one would change how the toolbar wraps, the v0.33.1
  bug `toolbar.spec.mjs` still guards.
- **It opens any panel the writer had folded**, and leaves it open: folding
  it back would undo the layout the tour just spent a minute explaining.
- **Nothing behind it is reachable.** The dim takes the pointer without
  dismissing (a stranger clicking "to get rid of the grey" should not lose
  the tour), and the card takes the keyboard in the capture phase. One trap
  in that: stopping propagation at the window in the capture phase also stops
  the event reaching the button whose default action it is, so Enter on a
  focused button is let through and everything else is stopped.
- **Play, or closing the story, ends it**, rather than leaving a dim over
  the reader's page.

### Two things he saw on the first build

- **The ring ran off the app on Content and the Inspector.** It was drawn
  6px outside each region, and a panel against the window's edge has no
  6px to give, so the box was clamped to the window and the ring went over
  its edge. His rule replaces it: the ring sits **2px inside the region, on
  every stop**, which holds equally for a region in the middle of the window
  and one against its edge, and at 2px covers no text or control. I had
  proposed moving it inside only where a panel meets the edge, at the full
  6px. He pointed out that 6px inside can sit over a button, and one rule
  everywhere is easier to check than two.
- **One exception, his: the block buttons.** Their ring sits **2px
  outside** them (its inner edge 2px clear), because a ring drawn over three
  small filled buttons crowds them and the toolbar has room around them.
  It is a setting on the stop (`ring: "outside"`), not a special case in the
  overlay, and a check names it as the only stop that has it.
- **Stop 1 flew in from the window's top-left corner.** The hole was born
  with its slide switched on, and stop 1's region is still being laid out
  when it is first measured (the practice story has just opened and the
  panels are just unfolding). Sliding is now switched on only by a move
  between two stops. Arriving from the welcome card, the ring fades in
  where it is and the card fades in beside it. The fix is checked on what
  was painted: every frame's ring box from the moment Start is pressed,
  where a slide is ~25 different boxes and an arrival is one or two.

### Tests

`tests/tour.spec.mjs`, 28 checks. The one that matters most walks all six
stops on a real window and measures **the lit hole against the region the
stop names**, covering it and tight to it, because a hole the size of the
window also "covers" every target. Keys pressed mid-tour are measured
against the STORY (Delete, Ctrl+Z, typing), not against whether a listener
exists. The runner now points practice stories at a temp folder
(`SCRIARE_PRACTICE_DIR`, set by nothing in the app), states the tour as
already taken for every other spec (a fresh userData directory IS a first
launch), and removes the practice stories from Recent Projects afterwards,
since the test build shares that list with the writer's own copy.

**Two of the controls refused to go red at first, and both were the
fixture.** The key check pressed Delete and Ctrl+Z on a freshly opened
practice story, which has no undo history and nothing selected, so neither
key could have changed anything even if it got through. Armed with a scene
made and selected, it still passed with every key leaking, because Delete
that got through and Ctrl+Z that got through undo each other and the story
comes out exactly as it went in. It now compares after each key. On the way,
a focus trap was added to keep focus on the card and then **deleted**: its
own control would not go red because nothing in the app ever takes focus
from it, which makes it the second-mechanism-added-to-be-safe the roadmap
warns about.

Sixteen negative controls, all caught: the block buttons' ring back inside them, the overlay ignoring that setting, the ring back outside the region, the ring flush with it, the ring sliding into stop 1, sliding switched off between stops, a renamed anchor, a hole round only the first of the
three buttons, the shelf not offering, the offer ignoring the stored answer,
the practice story written over the last one, a replay making a new story
over an open one, folded panels left folded, the tour left over Play, keys
let through, and the block lines written in the tour's own words.

---

## v0.90.0 — Feel premium: a motion system, and four things I was wrong about

Five directions, in the order they were agreed: a motion system, the three
moments that carry the product, the empty window, resting-state consistency,
and a UX audit. **The most useful thing in this entry is the list of claims
that did not survive being measured**, because every one of them came from
reading a screenshot and every correction came from opening the app or the
source.

### 1 · A motion system

`themes.css` defined **384 colour tokens** and `index.css` spent **20
transitions across nine durations and four easings**, each written on the day
its feature shipped. Colour had been through a design system; motion never
had.

`styles/motion.css` is new: four durations (`--d-instant` 90ms, `--d-quick`
150ms, `--d-settle` 240ms, `--d-considered` 420ms) and two easings
(`--e-standard`, which is the toast's own curve promoted rather than replaced,
and `--e-exit`). **Three of the four steps are the clusters the nine durations
already formed**, named; the fourth is the press, which the app had no number
for because it had no press. 420ms is unchanged — the argument beside the
reveal still holds.

It is its own file rather than part of `themes.css` because motion is not a
theme: all eight tint the same room and none should move at a different speed.
It carries a written rule for adding to it, since the first question for a new
feature is "which of these four is it", not "what duration does this want".

**One guard where there were three.** Reduced motion was honoured beside the
splash, the toast and the reveal, and nowhere else — so the Play Mode scene
fade and every transform in the Story Graph, the two surfaces a writer looks at
most, were unguarded. One block redefining the four tokens covers everything,
including features nobody has written.

One literal survives in the whole stylesheet: the splash sweep's `1.15s`. It is
an infinite loader and a looping curve has to start and end at the same
velocity, which neither easing does. Documented beside itself.

### 2 · The three moments

**Nothing in Scriare responded to being held.** A row lit under the pointer and
then said nothing between mousedown and the click landing — the exact moment a
writer is most certain they have done something. There is a press now on all
three surfaces that draw a choice: the editor, Play Mode and the exported page.
A press on two of three would be worse than none, because then the app
disagrees with itself.

**Play Mode's choices were the flattest thing on screen** and they are the one
moment that IS the product. They lift on hover and settle on press — with
`transform` and `filter` only, never fill or border, because those belong to
the writer's Choice Style in an earlier cascade layer. No `box-shadow` either,
which is a change from the mockup: the only ground-correct raised shadow exists
on `[data-play-root]` and not in the export, and inventing a second would be a
colour decision in a codebase whose doctrine is that colour lives in
`themes.css`.

**The scene change gained six pixels of travel.** A pure opacity fade has no
direction, so two scenes in a row read as one page flickering rather than a new
one arriving.

**A second stylesheet the sweep could not see.** `export/pageStyles.ts` carried
its own `.14s` and its own `180ms ease` — a tenth duration and a fifth easing —
because it lives inside a TypeScript template string. The exported page now
declares the same six tokens in its own document, and the suite asserts the two
declarations agree.

**And a siblings-rule violation that was also a bug.** In Play Mode the Choice
block hovered with `brightness-110` and the Dialogue block with
`border-[var(--accent)]`: two drawings for two blocks that are meant to be one,
and the second was overwriting the writer's own Choice Style border on every
pointer cross. Both inherit one rule now.

### 3 · The empty window

Maximized, the Welcome screen put its whole composition against the top edge
and left a little over half the window black; Play Mode did the same with about
a third. Both centre their content while it fits and behave exactly as before
once it does not.

**Auto margins inside a flex column, not `justify-content: center`** — and that
is the whole safety of it: auto margins resolve to zero when there is no free
space, so a long scene scrolls from its first line. `justify-center` keeps
centring and pushes the first line above the scroll origin where no scrolling
reaches it. The spec resizes the real window and asserts the top is still
reachable.

### 4 · Resting-state consistency

**The top bar used the `Button` component once, for Play, and hand-wrote the
other six** — in an app whose Button carries a long argument about why a
variant belongs in the kit rather than at a call site. The copy had drifted:
the hand-rolled ones set `text-2` where `secondary` sets `text`, so six
controls were a shade dimmer than the same button everywhere else. All six are
the kit's now; `?` and the gear took the `ghost` intent; **Play ends the row**
rather than sitting between the gear and Export.

**Variables is `{x}`**, and it stays in the bar. It was `𝑥 Variables` — at 14px
beside a word, U+1D465 is a multiplication sign, and a × left of a label means
"remove this" everywhere. Measured against the app's own Inter, `{x}`'s ink
centre sits **0.5px below "Check"**, which is less deviation than "Export"
already has from its descender and below the whole-pixel threshold v0.68.0 set
— so no nudge. It is set in the bar's own face: a second typeface for one
glyph, in the pass about consistency, would be the same mistake in a new
costume.

**It cannot leave the bar.** `openVariableManager` has exactly two callers, and
the Inspector's only appears once a condition editor is already open. No
keyboard shortcut, no slash command. So that button is the only route to
variables for a writer who has not made one — which is precisely the writer who
needs it. The first draft of this bar dropped it.

**The chapter box rests at 1px** instead of 2px, so a container stops competing
with the scene cards inside it — and the drag and drop-target states put the
weight back, because those two have to be unmissable.

**Tailwind's `transition-colors` was a twentieth duration and a sixth easing**
— 150ms on `cubic-bezier(.4, 0, .2, 1)` — sitting in **forty class lists**,
including `Button`'s own, which is to say in every control the kit draws. A
grep over a stylesheet cannot see a utility class in TSX, and an inline style
object in `FlowPanel` was invisible for a third reason again. All of them are
converted now, to named `.scriare-colors` and `.scriare-fade`, and the spec
walks every `.tsx` in the renderer and insists none come back.

### 5 · The UX audit, and the four corrections

Asked to check everything — language, labels, workflow, buttons. **Step 5's own
two items were both wrong.** The one-scene thumbnail is correct and
`StoryMap.tsx` says why in its own comment ("a story with no shape yet is the
same drawing with the scenes left out, which is exactly what it is"). The
"focus ring" in Play Mode is a toggle's on-state.

That makes four claims overturned this version: the top bar's "two button
shapes" (one shape, hand-written six times), the graph's "three competing
textures" (the dots are quiet; a 2px line and forty invisible transitions were
not), and these two.

Fixed: **two spellings of an ellipsis** (`"Saving..."` and the Content search
placeholder, against `…` in seventeen other places); **two spellings of a
boolean** (the Variables dialog said `True`/`False` where Play Mode's readout
and the export say `true`/`false` — the two surfaces a writer moves between);
**a row that disagreed with the place it opens** ("Choice styles" vs "Choice
Styles"); and **copy that predated the last release** — the LANGUAGE helper
explained the export and screen readers and said nothing about the
spellchecker, which v0.89.0 made the most visible thing that field does.

**And one dialog now says what it does.** Project Settings needs Save, Export
needs Export, and Variables commits as you type with no Cancel — so the same
Escape that throws a change away in one keeps it in the other. The asymmetry is
defensible; its silence was not. It says so now.

### What is asserted, and what is not

Four specs — `motion-scale`, `window-fill`, `topbar-kit`, plus the existing
suite — and **twenty-five negative controls**, every anchor verified present and
unique before shipping.

**One check is not controlled and the spec says so beside it.** The
reachability assertion in `window-fill` cannot be made to fail by any
single-line sabotage, because clipping needs `justify-center` AND the auto
margin gone. The bug being hard to reintroduce is the design working; a check
nobody has watched go red is still worth less than one they have, so the same
concern is guarded from the source side too, where a control does fire.

**Three of my own tests were wrong and the checking caught all three**: a dead
negative control whose sabotage string no longer existed, a control that went
stale the moment a later step edited its anchor line, and a regex that asserted
two selectors shared a block and failed because it required a line start. Each
is noted where it lives.

---

## v0.89.0 — Every word in the story was underlined in red, and had been for a year

**The bug.** Electron's spellchecker defaults to ON, with the dictionary
taken from the app's locale — which on Windows is the Windows display
language. Scriare is built on a Turkish Windows. So an English story was
being checked against a Turkish dictionary, and every word in it came back
misspelled: "The", "tide", "had", a red line under all of them, in every
paragraph, in a writing application, since the first build. Not one typo
found in a year, and the first screenshot anybody took of the editor was
ruined by it.

**Why `<html lang="en">` made no difference.** The renderer has declared its
language since the first commit, and that was the reason this took so long
to believe. Chromium's spellchecker does not read the document's language.
It reads the SESSION's configured languages. The page can say what it is
written in as loudly as it likes; nothing is listening.

**Why the suite could never have caught it.** A squiggle is painted by
Chromium underneath the DOM. There is no element, no attribute, no computed
style — nothing to query, from the renderer or from Playwright. Eleven
hundred assertions and not one of them could see the single most visible
thing about the editor. It was found in a screenshot, which is now the third
time: v0.81.0's dead Help link, v0.87.0's blank folded graph, and this.

**The fix is not an off switch.** `spellcheck: false` in `webPreferences` is
one line and would have removed the red. It would also have cost a writing
app its spellchecker to fix a bug about the spellchecker being pointed at
the wrong dictionary. A `.scriare` has recorded which language the story is
written in since v0.75.0 — the writer picks it in Project Settings and it
travels with the file. That is the only honest source: the operating system
knows what language the writer's MENUS are in, which is a different question
and routinely a different answer.

So: `src/main/spellcheck.ts` decides, `ipc/spellcheckHandlers.ts` applies,
and `hooks/useSpellcheckLanguage.ts` watches the open story's language and
pushes it across. One subscription to one value rather than a call at each
of the five places a language can change, because a list of five call sites
is a list somebody will forget to add the sixth to.

**The table of language codes was written and then deleted.** The first
version of the resolver carried a hardcoded map from each of the nineteen
story languages to a Chromium code, written from memory — a guess about
another project's internals dressed up as a constant, and one that rots the
first time Electron's bundled dictionary set changes.
`session.availableSpellCheckerLanguages` is the real answer, read at
runtime. It is passed into the resolver as an argument, which keeps the
decision pure and lets it be tested against dictionary sets this machine
does not have.

**Off is a legitimate answer, and it is the answer three times.** Of the
nineteen languages Scriare offers, Chromium has no Hunspell dictionary for
Arabic, Chinese or Japanese. The choice there is between no spellchecker and
the wrong one, and the wrong one is what this version exists to remove. Off,
every time — and off is also what a closed story gets, so the last story's
dictionary is not still loaded on the Welcome screen.

**A constant that looked like coverage and was not.** `PREFERRED_REGION`
picks a region when a story names a bare language and Chromium offers
several: `en` has four dictionaries, and picking alphabetically hands an
English story `en-AU`, which flags "color" for most of the people writing in
it. The first draft of that table also had `zh: "zh-CN"`. Measuring it showed
Chromium ships no Chinese dictionary at all, so the line could never fire.
Removed rather than left in looking useful.

**What the new spec asserts, and what it deliberately does not.** It cannot
assert a squiggle, so it does not pretend to. Every check reads
`session.getSpellCheckerLanguages()` and `isSpellCheckerEnabled()` in the
main process — the real session, not the handler's own return value, because
a handler agreeing with itself proves nothing. The spine of it walks all
nineteen languages from the app's own list (through the test bridge, not a
copy in the spec) and states the invariant that was violated: **a story is
never checked against a different language's dictionary.** A further check
states that both halves of that rule were actually exercised by the run —
sixteen got a dictionary, three got none — because a rule about a set that
turned out to be empty is a rule nobody tested.

Every check drives the project store and never `window.api`, so the hook in
`App.tsx` is what is under test rather than the IPC behind it.

**Five negative controls, all of them red.** The nearest-dictionary
behaviour restored (the bug itself, in miniature: `ar`, `zh` and `ja` all
resolve to `af`); English resolved to whichever English sorts first; the
hook left unwired; a closed story leaving its dictionary loaded; and an
unsupported language that leaves the previous dictionary in force rather
than switching off.

**Why a minor rather than a patch.** It was written as v0.88.6 and
renumbered before release. A patch says a thing that was broken stopped being
broken, which is true from the writer's chair — but this added a file, an IPC
channel, a hook and a behaviour the app did not have, and semver calls added
functionality a minor. The number should agree with the sentence.

**If you are on a build before this one**, a shortcut to
`Scriare.exe --lang=en-US` points Chromium at an English dictionary without
a rebuild. It also happens to be how this diagnosis was confirmed.

---

## v0.88.5 — The fixture is a placeholder, and the swap found another disagreement

**The Blue Hour is out of the repository.** He broke his own copy editing it
and asked for it gone, so the fixture is now `feature-tour.scriare` — a
GENERATED placeholder whose entire job is to contain one of everything:
twelve scenes in three chapters, eight Choice Blocks across eighteen
options, a six-line conversation, two Conditional Blocks, three variables, a
set/add/toggle apiece, hide-when-unmet and lock-with-reason, a loop, a
merge, three endings, five entities, three Choice Styles, a stylesheet, an
author, a language and a named player. `tools/build-feature-tour.mjs`
produces it, so it can be regrown rather than repaired.

**Its prose is deliberately flat.** A placeholder that reads well is a
placeholder people keep, and this one exists to be replaced by his demo
story. Every scene says which feature it demonstrates, which makes opening
it a tour of the app rather than a read.

**And the swap immediately found two parts of the app disagreeing about the
same story.** The script export's cover page said FOUR endings; Check Story
said three. The script builder counted any scene without a Choice Block as
an ending — and a conversation can leave a scene, which Check Story has
known since v0.66.0 (*an option is an edge only if it leaves*). It stayed
invisible for twenty-four versions because every conversation in The Blue
Hour sat in a scene that ALSO had a Choice Block. The placeholder has one
that does not, and the two numbers disagreed on the first run. Fixed to
count what leaves, asserted so they cannot drift apart again, and
controlled.

**That is the second defect this fixture has surfaced in two versions**, after
v0.88.3's router check that had never measured what it said. Neither was
caused by the swap; both were revealed by it. A fixture that is one real
story is a fixture that only ever asks the questions that story happens to
raise.

**What the swap COST, stated rather than buried.** `graph-layout-quality`
existed to measure Auto Layout at the size it "started to shatter" — thirty
two scenes, five chapters, seventy options. Twelve scenes do not stress it,
so that spec now measures shape rather than scale: overlaps, escaped scenes,
stacked cards and idempotence are defects at any size and are still asserted,
but **nobody should read a green run there as "Auto Layout holds on a big
story" any more, because it no longer asks.** `graph-folded-size` lost the
same coverage. Nothing else in the suite picks it up. The honest fix is a
generated stress fixture, and it is not built.

**Everything else moved by content rather than by meaning.** `script-export`
had thirteen assertions written against The Blue Hour's own scenes, speakers
and gates; each was re-aimed at the placeholder's equivalents, and the three
thresholds that scaled with the story (shared pages, character cues, chapter
page breaks) were re-measured rather than guessed. The known-open list in
`demo-story-check` is now empty, which is the right state for a generated
fixture: a problem in it is a defect in the generator, and there is nothing
to excuse.

---

## v0.88.4 — Two triangles nobody had clicked, and a set shot on the wrong ground

**The app-wide UI sweep is closed.** The last residue was `GroupNode`'s fold
and unfold triangles — two raw buttons, one in each branch of the file,
carrying the same class string verbatim. They are one `FoldToggle` component
now, deliberately NOT a kit `Button`: `nodrag nopan` is React Flow's own
vocabulary for "a control, not a handle to drag the node by", and the kit
cannot express it. Fourth surface in this sweep where the kit was the wrong
answer, and the reason is recorded beside it.

**The tidy was the small half. Nothing had ever clicked them.** Every fold
test in the suite — here and in `groups.spec` — called
`toggleFolderCollapsed` on the store directly, which exercises the action and
says nothing about the control. The buttons could have been unrendered, wired
to the wrong folder, or swallowed by React Flow's drag handling, and all 1124
checks would have stayed green. That is the shape of the Welcome screen's
dead link in v0.81.0, which eight negative controls were green over: **a door
tested where it was convenient rather than where it was at risk.** Five
checks now click the real thing in both states, with a control that renders a
triangle which does nothing.

**And the screenshot set was photographing the wrong theme.** The whole point
of the v0.88.x retake was to show the app a stranger installs, and the first
picture of the new set came out on **Dark**, the default until v0.88.0. Two
causes, both fixed. The run inherited whatever theme the Electron profile had
stored, so it photographed a returning user's app rather than a new one; it
clears the stored key and asks the store for `DEFAULT_THEME` before the first
shot. And the light group's restore line said `theme("dark")` in so many
words — correct when written, silently wrong since v0.88.0 — so every group
after it was shot on a theme nobody lands on. It reads `DEFAULT_THEME` now,
so neither can go stale when the default moves again.

**This is the fourth time a picture has found what the suite could not**, and
the pattern is worth naming rather than celebrating: v0.81.0's dead link,
v0.87.0's blank folded graph and its photographs of a three-scene stub,
v0.88.1's nine-pixel reduction, and now a whole image set taken on the wrong
ground. None were things anybody thought to assert, because all of them are
about what is *there* rather than what was *specified*.

**One thing is reported and not fixed, because it is his call.** The folded
graph shot — the five chapter boxes the roadmap wants for the video — comes
out as a thin strip of specks in a mostly empty panel. v0.87.0's rule
re-frames the camera ONLY when a fold leaves nothing visible, and here the
blocks are technically visible in the top-left corner, so it holds. That rule
was right and its reasoning stands: a camera that re-framed on every fold
would be a worse fault, because it would happen constantly rather than
occasionally. But **visible and legible are not the same test**, and the shot
the video needs is currently not takeable without reaching for fit-view by
hand. Whether the rule should widen from *nothing visible* to *almost nothing
visible* is a design decision, not a defect, so it is written down rather
than acted on.

---

## v0.88.3 — The swap, and the check that had never measured what it said

**The fixture is now the story with the conversations in it.** One file,
`tests/fixtures/the-blue-hour.scriare`, carrying all three Dialogue blocks;
the separate conversations copy is gone. Every consumer — three specs, the
screenshot tool, three probes — names that path, so nothing needed
repointing. Until now every test and every screenshot ran against a story
missing the feature the whole positioning rests on.

**And it immediately failed a check, for a reason that took three
measurements to find.** `graph-layout-quality` reported 22 of 70 wires
falling back to curves and the router five times slower. **My first
explanation was wrong twice over.** Timing, I said: the budget is wall-clock
and the machine was loaded. A control refuted it — 22 exactly, three runs
running. Then the dialogue edges, I said, changing dagre's ranking. A probe
refuted that too: both the layout and the wire set are built from
`extractChoices` alone, so neither sees a dialogue exit, and routing the
laid-out geometry of either file takes ~60 ms with nothing failing.

**What it actually was:** the router block read the STORED project, which at
that point in the spec is the file's own saved scene positions crossed with
five deliberately overlapping 460×360 chapter boxes written a few lines
above — because `measure()` is the pure function and never writes a layout
back to the store. So a block headed *the cost that lands AFTER the layout*
measured a state that was neither the file as found nor the laid-out result,
and the assertion under it was not about this story: it was about wherever
the writer last left his cards, plus a synthetic mess. It passed for a year
and went red the moment the fixture changed — **not because the swap broke
it, but because the swap revealed it had never measured what it said.** It
routes the laid-out geometry now and passes at 62 ms, all 70 wires.

**A number in the roadmap moves with it.** v0.85.0 recorded the router at
86–92 ms against a 15–24 ms layout, and that figure came from the same
hybrid state. On the laid-out geometry it is 62 ms. The conclusion it
supported — the router is the larger half, and that is where an optimisation
would live — survives; only the magnitude was wrong.

**The control that failed was the most useful thing here.** The first
sabotage cut `budgetMs` to 1 and was NOT caught, which is a finding about
the mechanism: that budget bounds the rip-up passes, and the initial routing
pass runs before it is ever consulted. So a fallback curve is not "the
budget being spent" — a sentence both the spec and this project have carried
since v0.73.0 — it is A* failing to find a path within its expansion cap
after widening the fence twice. The comment is corrected and the control
starves the cap instead.

**Check Story's spec is one story now, with a known-open list.** The fixture
carries the one real defect the v0.88.2 run found: a dialogue line in *The
Big Table* marked `leave` with nowhere to go. Asserting zero problems would
hold the suite red over a line of his prose, which trains people to ignore
the runner; dropping the assertion loses the condition. So the assertion is
that the problem set is a **subset** of a list named in the spec, with the
scene in it — a new problem anywhere fails, the known one is reported loudly
every run, and when he fixes it the spec still passes because a shrinking
subset is still a subset. A second check demands every entry on that list
still be reported, because the failure mode of a subset assertion is that it
also passes when the detector dies. Both arms have controls, and both are
caught.

**A known-issue list is only honest while it is short, explicit and
shrinking.** One entry, named in code, with the reason. If it ever grows,
that is the signal to stop adding to it rather than to keep going.

---

## v0.88.2 — The condition nobody had run

**The demo story was scoped on 17 Sep with two conditions attached**, and the
second — a clean Check Story report — had never been run against it. The
story has been written since; the condition sat in `demo-story.md` unchecked
while fifteen versions shipped past it. A condition nobody runs is a wish.

**The fixture is clean. The file he is actually writing in is not.**
`the-blue-hour.scriare`, which the suite and the screenshot tool load,
reports **0 problems** across 32 scenes, 70 choices, 4 endings and 3299
words, every scene reachable from the start.
`the-blue-hour-conversations.scriare` — the same story plus the three
Dialogue blocks — reports **one problem**, and it is real: in *The Big
Table*, a dialogue line marked **leave** has no destination. Check Story's
own words: *this line leaves the scene but doesn't say where to.*

**One line out of fifteen, and the shape of the mistake is in the data.** Of
the fifteen dialogue lines in the story, three are marked `leave`; two name a
scene (*The Big Table* → s17, *Hikmet's Office* → s21) and one names nothing.
Its neighbours in the same conversation are `stay` and `end`. So the fix is
his and it is a choice rather than a repair: give the line a destination, or
mark it `stay` like the lines around it. **Nothing here guesses which**,
because inventing a destination in somebody else's story is not a bug fix.

**Two warnings that matter more than they look**, both the same kind. A
locked option tells the reader WHY it is locked, and when the variable has no
display name the reader is shown the variable's own name. *The Count Is
Called* shows `resolve`; *Hikmet's Office* shows `knows_roster`. The second
is the one that bites: **`knows_roster` sits in the shot the video script
plans for beat 7** — a locked choice with its reason on screen for three full
seconds. Display names are a minute of work and they are the difference
between that frame reading as a tool and reading as a debug build.

**What is asserted and what is only reported.** The launch condition is
asserted against the file the suite loads; the conversations file is reported
rather than asserted. A red suite over a line of his prose that nobody has
rewritten yet trains people to ignore the runner, which costs more than the
warning is worth — and when the fixture is swapped the assertion follows it.
Warnings are logged and never asserted, on `perf.spec`'s precedent: an
unreachable scene can be a mistake or a chapter not yet wired, and
`check(name, true)` beside a number nobody can interpret is a pass in a
costume.

**On the ending condition, which this does NOT verify.** Check Story counts
four endings and names them — *The Vote Carries*, *The Vote Fails*, *The Gate
At Four*, *The List* — and it cannot tell a written *End of Act One* from a
scene that ran out of choices, because both are scenes with no outgoing link.
The titles are logged for him to read and nothing claims the first condition
is met. Measuring what is measurable and naming which half is left beats
asserting the whole.

**The new check's failure arm was seen on real data rather than sabotaged.**
The problem count went red on the conversations file the first time it ran,
which is a better demonstration than a synthetic break. The control added
instead covers the other load-bearing arm — reachability — by stopping the
walk after the start scene, so the number is proved to come from the real
graph rather than from a constant that happens to match 32.

**And the run turned up two dead controls**, which is the finding nobody
asked for. `the graph allowed to take half the opening screen` and `the
opening height fixed again` both pointed at source that v0.88.0 and v0.88.1
changed underneath them — one at `OPENING_SHARE = 0.3` when the constant is
now `0.33`, the other at a `const wanted` line that had become a `return`.
Neither could ever have gone red. Both repaired, both now caught. **The
runner found them itself**, in the pre-flight of an unrelated control, which
is the whole reason it reports staleness as a failure rather than a skip.

---

## v0.88.1 — The bump that arrived as a reduction

**Retaking the screenshots after shipping is what caught it.** v0.88.0's
30% share produced a graph of 215px — nine pixels SMALLER than the fixed 224
it replaced — on the window the app actually opens at. Electron creates it
at 1280×800, which leaves a 716px column, and 30% of that is less than the
old fixed number. So "bump it a couple of pixels" had arrived as a
reduction for anyone who launches into the default window; the bump existed
only on a maximised screen.

**The check could not have caught it**, which is the more useful half. It
asked about columns of 996, 966 and 816 — the sizes with room to spare,
where 30% is comfortably a bump — and never about the one the app opens at.
The easy half again, in a check written the same hour as the fix it was
guarding.

**33% now, and every launch size gains:** 236 at the default window, 269 at
1440×900, 329 at 1920×1080. A small window still loses a little (210 at
1024×720) and that is the premise working rather than a miss — the editor
holds two thirds of the screen wherever it opens, which is what *write
stories, not syntax* means when it is a number.

**And the launch window is now a named case in the spec**, with a control
that puts 30% back. A property that only holds on the screens you thought to
ask about is not a property.

**Worth stating because it is easy to misread:** the share is decided on the
frame the app opens on and does not chase the window afterwards. Launch at
1280×800, maximise, and the graph stays sized for 1280×800 — deliberate, for
the reason the fold rule gives about cameras, and the reason the share had
to suit the default window rather than the biggest one.

---

## v0.88.0 — Four verdicts, and the one that was two numbers

His answers to the visual sweep. Two needed no code and are recorded as
decisions; two are in the app.

**The variable readout stays on camera.** It proves the conditions are real,
which is worth more than the tidier frame.

**The block buttons stay as they are**, and his reasoning is better than the
question: the contrast difference *is* the hierarchy, and an insert control
that is louder on a pale ground than on a dark one is the control telling
the writer what it is for. A thing I would have flattened, kept because the
difference was doing work I had read as drift.

**A stranger lands on Daylight.** The first time that has been decided
rather than inherited: the default was `"dark"` because dark was the only
theme the app had when the line was written, and it survived seven more. The
argument is the one the whole app rests on — the first thing a stranger
should see is prose on a page.

### The graph's opening height, which was backwards

**His rule is the premise rather than a number:** *write stories, not
syntax* — so the graph may not take more than 40% of the column on the frame
the app opens on. Measured against that, the fixed 224px it had was not
merely too small, it was inverted:

| Column | Graph | Share |
| --- | --- | --- |
| 996 (1920×1080) | 224 | 22% |
| 816 (1440×900) | 224 | 27% |
| 684 (1366×768) | 224 | 33% |
| 636 (1024×720) | 224 | 35% |

**The graph took its largest share of the screen exactly where space was
tightest** and its smallest where there was room to show a map. A share
fixes both halves at once: 30% of the column, so it opens larger on the
screens with room (299px at 1920×1080, up from 224) and smaller on the ones
without.

**The default only.** A writer who has dragged the splitter keeps exactly
what they dragged, including past 40% — v0.41.0 settled that and this does
not reopen it. The share applies on the opening frame and never re-applies
when a window is resized, because a panel that re-sizes itself whenever a
window moves is a panel with a mind of its own.

**And the floor had to yield to the ceiling.** The app sets no minimum
window height, so a column short enough for 30% to fall under the usable
minimum is reachable by dragging the window small. Clamping up there broke
the one rule actually stated — at a 180px column it opened the graph at 67%
— and a rule that bends on the hard case is a rule nobody can check. Below
about a 300px column neither panel is usable at any share, and the splitter
still drags.

**It shipped as two numbers and a control deleted one of them.** The first
version was a 30% share clamped to a 40% ceiling, and raising that ceiling
to 50% changed nothing anywhere — because at a 30% target the clamp never
fires. That is the pattern this project has deleted three times already
(v0.77.x: a second mechanism added to be safe is untestable by
construction), so the ceiling is gone, the share is the rule, and the check
asserts the 40% property — push the share past it and the check goes red.
A guard that cannot fire is not a guard.

---

## v0.87.0 — Fold the story and it was gone

Two bugs, both found by looking at a picture rather than by a test, and 1108
tests were green over the first of them. That is the second time the Story
Graph has given up something this way, and it is the standing argument for
the looking pass: a test asserts what somebody thought to assert, and a
screenshot shows what is there.

**Fold every chapter and the graph went blank.** The blocks were there the
whole time — five of them, with eleven bundled wires — drawn where their
chapters had been while the camera went on framing the area thirty-two scene
cards used to fill. A writer folds a story to see its shape and got an empty
canvas, and the shot the roadmap plans for the video (four chapter boxes,
then one unfolds) could not be taken without hunting with the fit-view
button first.

**The rule is deliberately narrow**, for the reason `straightenRuns` gives
about its own: the camera re-frames ONLY when the fold left nothing visible.
A camera that re-framed on every fold would yank the view away from a writer
who folded one distant chapter while working on another — which is a worse
fault than the one being fixed, because it would happen constantly rather
than occasionally.

**Two things the controls taught while fixing it.** The first version used
`requestAnimationFrame` and changed nothing, because React Flow replaces the
node set and then MEASURES it: a frame callback runs before that pass, so it
re-frames the nodes being replaced. And the comment then claimed the 120ms
timer was necessary — a control refused to go red at `0`, which proves the
number is slack and the mechanism is being a task rather than a frame. The
comment says that now, and the control points at the thing that matters
instead of at the thing that was easy to sabotage.

**The check asserts "on screen", not "exists".** Counting the nodes passes
on the broken build — they were all there. What was wrong is where the
camera was pointing, so the measurement is each node's rectangle against the
graph's own, in screen pixels. And it runs against the REAL story: on the
three-scene fixture folding moves the content a few dozen pixels, the camera
never loses sight of it, and the check passes on a broken build. The defect
needs a story with some width to it.

**And the screenshot tool was photographing a story that does not exist.**
`tools/shots.mjs` built its own three-scene fixture, also called The Blue
Hour, while the real one — 32 scenes, five chapters, 70 choices — sat in
`tests/fixtures` where the script-export spec has loaded it since v0.64.0.
Every screen it had ever produced was a picture of a story with two wires in
it, which is why the Story Graph looked fine in them.

It was also inserting an empty Choice, Dialogue and Conditional into
whichever scene was open, so the first Play Mode screenshot showed the
opening page with a fourth, blank option under the three the writer wrote —
**a defect that existed only in the photograph**, which is the worst kind to
hand somebody who is judging how the app looks. The tool now loads the real
story, falls back to its stub only if that file moves, injects nothing into
a story that already has blocks, and photographs the Story Graph, which in
fifteen screens it had never done.

**What this version does not decide.** Four things the sweep turned up are
judgements rather than defects and are recorded in
`claude/visual-sweep-findings.md` untouched: the graph's default height, the
block buttons inverting to the heaviest control in the toolbar on light
themes, whether the variable readout belongs on camera, and which theme a
stranger should land on. A measurement is not a mandate.

---

## v0.86.0 — The journal that wasn't worth building, and the hole next door

He asked for crash-recovery drafts — the autosave journal the save-safety
work deliberately left out in v0.47.0, carried on the roadmap ever since
with one sentence attached: *only worth it if something is ever lost to a
power cut that the atomic write could not catch.* That is a condition, and
nobody had measured it. So the first thing built was the measurement, and
the measurement said don't build the feature.

### What the exposure actually is

| | Measured |
| --- | --- |
| An ordinary edit, keystroke → on disk | **1.53 s** |
| A save the filesystem refuses | says so **once**, names the cause, keeps the work, leaves the last good file intact |
| The folder comes back | heals on the next keystroke, **1.4 s** |
| A conflict standing unanswered | status stays "unsaved", dialog focus-trapped |

**So a journal would have insured a window a second and a half wide.** And
for the commonest cause — a full disk — it could not have been written
either, because a journal in app data is on the same disk. It would have
cost a second copy of the file format, a restore dialog a newcomer meets at
the worst possible moment, and a week. Declined on the record rather than
dropped quietly, which is what the roadmap entry now says.

### The hole the measurement found instead

**Close the project after a save has failed, and the app cleared it without
asking** — while the notice still on screen read *"Your work is still open,
and the last saved version is intact."* The second half of that sentence
stays true. The first half becomes a lie at the moment the project closes.
Measured: four edits into a folder that had gone away, all four gone, no
crash involved at all.

**The existing behaviour was a decision, not an oversight**, and saying so
changes what the fix should be. `useCloseGuard` recorded it: *"a failed save
is not a reason to trap the writer in a window they asked to close — the
file on disk is still the last good version."* That is right about the
window. Quitting is a thing a person is entitled to do and a modal that
refuses is a trap. It was then applied to closing a PROJECT, where nobody is
trapped — the writer is still in the app, two clicks from carrying on — and
where a question costs nothing. The rule was sound and its reach was wrong.

**What it also got wrong was treating "do not trap them" as "say nothing".**
A question whose every answer is an exit traps no one.

### What shipped

**One question, three answers, modelled on the conflict dialog** — same
family, same question ("we cannot save; what happens to the work?"), so the
same shape: three full-width stacked choices, each a sentence about the work
rather than a verb, the destructive one last and drawn as destructive. *Save
it somewhere else* / *Keep writing* / *Close without saving*. No dismiss,
because dismissing is the one answer that leaves the writer exactly where
they were.

**The escape route already existed and was reachable from one dialog.**
`resolveConflictSaveCopy` returned on its first line unless a conflict was
set, so the app's only "write it somewhere that works" was bolted to the
conflict case. It is `saveCopyElsewhere` now, it takes whichever path there
is, and it returns whether anything was written — because a writer who
cancels the file picker has not chosen to lose their work, and closing anyway
would turn a misclick into exactly the loss this is for.

**The guard went into `closeProject`, not next to the close button**, and a
test is what moved it. Written at the call site first, a check that called
the action directly walked straight past it — and so does
`useOpenFromDisk`, which closes the current story to open another one. Two
of the three callers would have inherited the hole. One guard where the work
is actually thrown away covers all three.

**`lastSaveFailed` became `saveFailed` in the store.** It was a module-level
flag whose only job was stopping the notice repeating every 1.5 seconds;
something outside this file needs to read it now.

### Three mistakes in the measurement, each one load-bearing

**The first probe measured nothing and reported the app as broken.** It
reassigned `window.api.project.save` to throw, counted "0 save attempts",
and concluded the app never retries — because `contextBridge.exposeInMainWorld`
hands the page a FROZEN object. The assignment did nothing, every save
succeeded, and the check claimed they had all failed.

**The second made the folder read-only, and the saves went through** — the
suite runs as root, which bypasses permission bits. That is a fact about the
container, not the app, and it is exactly the kind of thing that otherwise
reads as "the guard doesn't work". The folder is removed now: root cannot
write into a directory that does not exist, and "the folder it lives in is
gone" is one of the four causes v0.47.0 names.

**And one in the fix.** The new flag was set before being read, so
`alreadyKnown` was always true and the notice the whole branch exists to
raise would never have appeared once. There is a control for it now,
because it is a one-line reordering that silences the app's single most
important message.

**One measurement was reported rather than asserted**, and the honesty is
the point: whether a writer can type behind the conflict dialog is a
question about focus, which v0.50.0's trap already owns. Calling the store
directly proves the store accepts a change; it proves nothing about a
person. The spec says so instead of pretending.

---

## v0.85.0 — One ✕, one menu row, and wires that stopped being redrawn

Three pieces, and the first two are the same discovery at two scales: a
control that exists in a dozen places, agreeing about the state nobody looks
at and disagreeing about the state that matters. The third is a measurement
that sent the optimisation somewhere other than where it was aimed.

### The ✕ that removes a row

**Thirteen copies of one button, in seven spellings** — the ✕ on a choice, a
dialogue line, a condition, an action, a variable, a chapter, an alias, and
"Remove block" in three block headers. All of them quiet at rest and red
under the pointer, and disagreeing about everything else:

| | padding | hover fill |
| --- | --- | --- |
| three block views | `px-1.5 py-0.5` | `--surface-2` |
| GroupNode | `px-1` | `--surface-2` |
| Inspector ×3 | `px-1.5` ±`py-1` | `--surface-2` |
| Dialogue panel | `px-1.5 py-1` | `--surface-2` |
| Variable Manager | `px-1.5 py-1` + transition | `--surface-2` |
| **a choice row's ✕** | `px-1` | **none** |
| **a dialogue line's ✕** | `px-1` | **`--surface-3`** |
| Choice Styles row | `px-1.5` | **none** |
| an entity's alias | none | **none** |

**The two in bold are each other's sibling**, which is what makes this worth
a version rather than a tidy-up. The ✕ on a choice row and the ✕ on a
dialogue line are the same control on the two blocks his standing rule binds
together — and one had no hover fill at all while the other used
`--surface-3`, the value this same version has just reserved for the row the
keyboard is on. So a pointer resting on a dialogue line's ✕ said what an
arrow key says, and the choice's said nothing.

**The size came from the one site that had an argument behind it.** The
Variable Manager grew its own ✕ at some point and wrote down why: *"a real
target, not a 12px glyph with no padding. This deletes a writer's work and it
was the smallest destructive control in the app."* That is true of all
thirteen, so the kit's new `icon` size is that site's spelling promoted
rather than a value invented here — and unifying on the existing `xs`
instead would have quietly shrunk the one button somebody had already thought
about.

**Not the filled `danger` intent.** That one is an action a writer chooses
deliberately, in a dialog, with a confirm behind it. This is a glyph beside a
row, and thirteen filled red squares down the side of a choice list would
make a list of choices read as a list of warnings.

**Twelve of the thirteen took the kit. One did not, and that is the third
time in this sweep.** An entity's alias ✕ lives inside a `rounded-full` pill
with its own border and padding, so the intent's hover fill would paint a
square inside a circle and its padding would stretch the pill around a
glyph. It takes the colour rule and nothing else. After GroupNode's rename
input and the Content Browser's search field, that is three surfaces this
sweep has found the kit to be wrong about — which is why "bring it onto the
kit" and "apply the kit's class" stay different instructions.

**Four findings about the checks, and the controls found all four.**

The first control went uncaught because **the fixture had a choice block in
it and no dialogue block** — so the one sibling pair this version is about
was never both on screen. Reverting the dialogue line's ✕ to `--surface-3`
changed nothing a test could see. That is the fixture-avoids-the-hard-case
failure in a check written specifically about two things disagreeing.

The second went uncaught for a reason worth keeping: **"they are all the same
shape" survives shrinking all of them.** Dropping the kit's glyph size left
every remover agreeing with every other, and the check stayed green while the
target got smaller. A uniformity assertion cannot guard a value, so the
argument — a real target — is asserted as a number now.

Then **the first floor was too generous**: 21px, against a shrunk button that
measures 22. Both numbers are measured rather than reasoned — `py-1` is 26px,
`py-0.5` is 22px — which is the only way a threshold is worth anything.

And the measurement itself was wrong before that. GroupNode's ✕ reported
**12px against its siblings' 26**, because the Story Graph draws its nodes
inside a CSS transform and `getBoundingClientRect` returns the size after
the canvas zoom. `offsetHeight` is the layout box, which is the thing the kit
controls; the zoom belongs to the writer.

Two selectors were also wrong on the way: matching a title beginning with
"remove" swept in the editor toolbar's "Remove highlight", a 16px formatting
control with nothing to do with a row, and matching every button wearing the
red-on-hover rule swept in the three headers' "Remove block" — which removes
a whole block, is a text button, and is allowed to be a different size.

### The menu row

**v0.82.0 counted the panels and left the rows alone.** One level down, the
same four menus had four spellings of a row — all `px-3 py-1.5 text-left`,
differing in the gap, in whether the row was a flex box at all, and in one
thing that is not cosmetic:

| | selected | hover |
| --- | --- | --- |
| Slash menu | `--surface-2` | — |
| Mention menu | `--surface-3` | — |
| Speaker menu | accent text | `--surface-3` |
| Content context menu | n/a | `--surface-2` |

**So "the row Enter takes" was two different colours**, and which one a
writer got depended on which menu was open — the slash menu and the mention
menu, which can both be opened on the same line within seconds of each
other. The speaker menu had it inverted: its HOVER used the value reserved
for selection, so a pointer resting anywhere in it looked like a choice
already made.

**The rule could be settled by argument rather than taste**, which is why
this did not need his eye. Hover and keyboard-selection can be on screen at
the same time — a pointer on row one while the arrows sit on row three — so
if they are painted alike nothing on screen says which row fires. They have
to be two steps of one ramp, and all eight themes define `--surface` →
`--surface-2` → `--surface-3` evenly spaced with the panel itself on
`--surface`. Hover is one step off the panel; selection is two, because it
is the one that acts on a key press and the one a writer navigating by
keyboard has to find without reaching for the mouse.

**Measured in all eight themes, because a ramp that separates in the dark
ones and collapses in Daylight is exactly the failure this would have.**
The theme list comes from the app rather than a copy kept in the test.

**And one finding about the new check.** It first asserted that an
unselected row is "the panel's colour" and went red in all eight themes — a
row that paints nothing computes as `rgba(0, 0, 0, 0)` and lets the panel
show through, so it looks like the panel and does not read like it.
Comparing the two would also have passed a row that hard-coded the panel's
own fill, which is precisely what four of this app's fields were doing wrong
one version ago.

### The wires

Nothing moves, nothing is drawn differently, and the story's map stops
being rebuilt when nobody has touched it. His instruction for this pass was
to optimise Auto Layout without changing any functionality, and the first
move was a measurement rather than a fix — which turned out to matter,
because the measurement pointed somewhere else entirely.

**The three suspects the roadmap had carried since September are not
there.** Merges dragged far right, loops placed as forward edges, chapter
boxes sized after their contents and overlapping their neighbours: measured
on The Blue Hour, 32 scenes and 70 wires, there are zero chapter-box
overlaps, zero scenes outside the chapter that owns them and zero stacked
cards. It is also idempotent — started from five hand-dragged overlapping
boxes, Auto Layout produces the identical result to the pixel. 14 of 70
wires run right to left, which is the loops, and a story that sends the
reader back has to be drawn somehow. So nothing was moved, which is what he
asked for; the numbers are in `claude/auto-layout-measurement.md` and in a
harness that reports them on every run.

**And the layout is not the slow part.** `computeGraphLayout` is 15–24 ms.
The button, with history and the grid snap and the store write, is about
20. v0.73.0's wire router on the result is **86–92 ms** — five times the
whole of Auto Layout, and nobody had ever put a number on it.

**The router's four rip-up passes are not waste, and that is why this
version is not about them.** Each pass re-routes the worst quarter of wires
by how much they run ALONGSIDE another wire, which is the distinction the
whole router exists to make — parallel lines that overlap read as one line,
which was his report in v0.73.0. Cutting passes buys speed by making the
picture worse. That is a functional change and it was off the table.

**What was wrong is how often it ran.** `FlowPanel`'s route memo was keyed
on `project`, and `project` is a new object after every store write — so
every letter of prose, every speaker, every condition re-routed every wire
in the story. The comment above it said it was "keyed on the COMMITTED
geometry", which is what it meant and not what it did. That is word for
word the comment v0.51.0 found on the nodes memo, one layer further out,
wrong in the same way for the same reason.

**A wire's geometry is a box's position and size and a link's two ends and
its ordinal.** Prose, titles, speakers, conditions, variables, notes and
the whole content tree are absent from that list, which is the point: they
are most of what a writer changes. `routeSignature` states it, and
v0.51.0's `reuseBySignature` hands back the previous wires when none of it
moved. The signature lives beside the router rather than beside the caller,
because it is a promise about what the router reads and a promise kept in
another file drifts.

**The claim could not be checked the obvious way, and the obvious way
passed.** The first version of the live check read the drawn wire's path
before and after a rename and asserted it was unchanged — which is true on
a BROKEN build as well, because re-routing unchanged geometry produces
byte-identical paths. That is the entire point of the fix, and it makes the
output useless as evidence. "The wires did not move" does not mean the
router did not run.

**So the router counts its own calls**, one integer, never read by the app
and deliberately not behind a build flag — a counter that exists only in
the test build can be true there and false in the one that ships. The spec
now reports **0 routes for a rename and 1 for a move**, which is a sentence
with the same answer on every machine. Reading the clock instead would have
made the guarantee depend on the container, which is exactly the mistake
v0.78.2 found in this project's own timing checks: on a loaded box the floor
is ten times the effect.

**Three controls, and the first is the one that earns its keep.** Calling
the router directly again — the state the file shipped in for twelve
versions — and the count check goes red while every wire on screen stays
identical. The second removes `ordinal` from the key, chosen over position
deliberately: moving a scene is the case anyone would think to test, and two
choices out of one scene swapping order is the case that would ship. The
third removes the sort, which is the cheap-reuse half rather than the
correctness half — the key stays right and starts missing hits when the
content tree is reordered without anything moving.

**Two findings about the measurement harness, both the same mistake.** It
reported three green chapter-box checks against a story with "0 drawn
chapters" — the count read the *stored* rectangle, while a folder is drawn
when it has one **or when it holds at least one scene**, with a box derived
from those scenes. All five chapters had been drawn the whole time and the
checks were measuring nothing. The pass written to fix that then drew
chapters that were already drawn and produced numbers identical to the first
pass to the pixel, which is what caught the first mistake. Every box check
states what it looked at now, so a vacuous pass is visible without reading
the fixture.

---

## v0.84.0 — The Inspector, counted

The UI sweep's first real panel. The method is v0.56.0's and has not
changed: count the spellings of a thing before deciding which one is
right, and change only what the count supports. It found more than the
panel it was pointed at, for the fourth version running.

**Seven fields, one of them with no fill.** The Inspector's field stack
was eleven hand-written class strings, ten on the page's ground colour and
one — a choice's destination picker — painted `--surface`, which is the
colour of the panel behind it. A field with no fill is not a subtle
defect; it had been there since the panel was built, in every theme,
because nobody counts the fields on a panel they are reading. The kit had
two field shapes and needed a third: `INPUT_CLASS` is a dialog's field and
`INPUT_CLASS_SM` a field inside a row card, correctly `--surface` because
those rows are `--bg`. Neither fits a control sitting straight on a panel
that IS `--surface`, so both panels had invented their own, which is why
one of them could be wrong without anything looking odd. Naming the third
context is what stops the next person guessing which of the other two to
copy.

**And the same defect in the Dialogue's half, unmeasured.** The two
controls a Choice and a Dialogue line share, and the Dialogue panel's own
field constant, were all on `--surface` — three more fields with no fill,
on the panel next door. The siblings rule found them: anything drawn for
one of those two blocks is drawn for both. What makes it worth recording
is that two fields further down that same file were already hand-spelled
on the correct colour and looked right, which is how the wrong answer
survived — the panel held both answers, side by side.

**Fourteen copies of one small button.** "+ Add Condition", "+ Add
Change", "Open Variable Manager", "Edit…", "+ Line", "+ Add Choice",
across five files. Thirteen were character-for-character identical. The
fourteenth gave a disabled button `opacity-40` where its two immediate
siblings wrote `50` — a difference nobody chose, in a button nobody
noticed, which is the definition of drift. They are `<Button
intent="accentGhost" size="xs">` now, and the kit's 50 is what the odd one
out gets.

**Then the count that was not asked for.** Twenty-one fields in the app
carry a placeholder; ten named a colour. v0.81.2 had fixed one stylesheet
box whose hint read as real content and left a comment calling `--text-3`
"the colour every other placeholder in the app uses" — and it was not
true of eleven of them. Measured, they were on `rgb(156, 163, 175)`:
Tailwind preflight's `gray-400`, which is the detail that makes it a
defect rather than a quibble. It is a fixed value. It does not move when
the theme does, so it is off-token in all eight themes and brighter than
the prose beside it in the dark ones. The colour belongs to the kit's
field shapes now, one declaration in three places instead of eleven
spellings — because "a hint is not content" is not a local property, and
the only way it stays true in a field added next year is for the field
shape to carry it.

**Two of the eleven were not on the kit at all**, and the difference
between them is the sweep's whole judgement. Project Settings had
`INPUT_CLASS` written out again, one declaration short — the borders, the
fill, the padding and the focus colour, and no placeholder colour, so "The
player is called" showed the word a blank field falls back to in Tailwind's
grey. That one is simply the kit's now. The Find panel's replace field was
the same story with a 6px radius where the app's panel fields use 4px. But
the empty alias pill in an entity's page is deliberately NOT a kit field —
a dashed outline the shape of its filled siblings is the entire affordance
— so it took the placeholder colour and nothing else. "Bring it onto the
kit" is not the same instruction as "apply the kit's class", and part of
this sweep's job is finding where the kit is the wrong answer.

**Two of the version's own checks were too easy, and one was a lie.** The
field check first ran with a scene selected, measured the single field the
Inspector shows there, and passed — the easy half. Pointed at a choice, it
measured zero, because every choice is a folded accordion and the field
stack lives inside it: a check that asserts "more than nothing" calls an
empty panel a pass, so it asserts a number now. The placeholder sweep
then reported five hints as app-wide coverage while the Variable Manager's
five fields sat inside a collapsed row it never opened — the same lesson,
one screen over, thirty lines later.

**And the third finding was the spec's own tidying, twice.** All three new
blocks were appended AFTER the reseed that used to close that file, so the
next spec inherited a choice block inserted into scene one and a variable
called Trust. Moving the handback to the end did not fix it, which was the
more useful half: the helper that spec calls `closeAll` closes five
dialogs of six, and the placeholder sweep is the first thing in the file
ever to open the sixth. A Stylesheet dialog then rode four specs down the
run and failed eight checks inside a spec that passes when run alone —
the shape of every cross-spec leak, and exactly as hard to trace as it
sounds. A helper whose name is a promise has to keep it.

**A fourth finding, from a control that passed.** The one meant to catch a
re-typed accent button deleted that call site's `intent` and `size` and
left the accent colour in its `className` — and the suite stayed green. The
reason is worth more than the control: **`className` cannot recolour a kit
`Button`**. The caller's classes are appended last, which reads like the
caller winning, and CSS does not decide that way — the intent's
`text-[var(--accent)]` and a caller's `text-[var(--text)]` are both single
classes of equal specificity, so whichever the stylesheet emits later wins.
In the shipped sheet that is `--text`, by 370 bytes. So the sabotaged
button came out in the body colour, dropped out of the set the check
selects *by* colour, and left three buttons that still agreed with each
other. The sabotage was wrong — it replaces the whole element now — but
what it exposed is a silent trap for anyone who tries to recolour a Button
from a call site, and it is written down in the component. No caller does;
all three `className`s passed anywhere in the app are layout only.

**`NAME=` takes a list now.** Watching the controls one version added is
three or four names with no shared substring, so it was either
`ONLY=<spec>` and a twenty-minute rebuild of every control that spec owns,
or four separate runs — which in practice meant it got done once. A comma
means any of these.

**The export dialog says what it ships.** Carried from the custom-CSS work
and unreleased until now: he wrote a stylesheet, opened Export looking for
the switch that turns it on, and found nothing, because there is no
switch — a stylesheet is part of the story, like the Choice Styles and the
prose, and it always ships. "What the reader gets" is the one panel whose
whole job is answering what it looks like, so it names the stylesheet.

**`Button` forwards a ref**, which is the kit catching up rather than the
kit growing: the Content Browser's "+ New ▾" anchors a menu to its own
element. Until something needed one, not having one was the right amount
of Button — the same rule that keeps a `lg` size out of it.

**A control was deleted rather than fixed.** The one for announcing a
stylesheet that does not exist crashes the render instead of failing an
assertion, because the guard and the value it reads are the same
expression: with no stylesheet there is nothing to split. That is the
third time a property has turned out to be enforced by the code's shape
rather than by a watchable failure, and the file records all three, since
a control that cannot exist is worth knowing about.

---

## v0.83.0 — A door is not a field

His complaint was that Project Settings reads as one undifferentiated
stack — the story's own facts, two places you can go, and one setting that
is not part of the story at all, all in a row. Two mockups, and he picked
the one that fixes the cause rather than the symptom.

**The cause was shape, not spacing.** A door and a text field were the
same object: full-width, bordered, rounded, left-aligned text. "Start
scene" and "Stylesheet" looked like the same kind of control, though one
edits a value here and the other closes this dialog and opens another. No
amount of space between identical rectangles makes them different kinds of
thing.

**So the doors stopped pretending.** Choice Styles, Stylesheet and
Appearance are a list at the foot now — a title, a subtitle, the current
value on the right, a chevron. The shape says you are leaving, so no
heading has to say it, and the dialog came out SHORTER than the version it
replaces: three help sentences became three subtitles, and the value moved
out of the control's own label. "2 styles — manage…" was a label doing a
value's job, and its text changed length with the data.

**One sentence was borrowed from the option we did not build.** What is
saved in the file and what is not was buried under Appearance, and it is
the only thing separating that door from the two above it. It is said once
now, over the list.

**The row component stays inside the dialog.** The kit's own history is
the argument for not extracting it: `Button` was pulled out because the
primary action already existed in nine spellings, and v0.82.0's floating
panel because four menus already disagreed. This shape exists in one file,
three times. A `common/` component with one caller is a decision made
ahead of the question.

**Two checks were found wanting, both by their own controls.** A
navigation spec clicked the Choice Styles door by the word "manage", which
no longer exists — a control found by its text is a control that moves
when the copy does, which is the same mistake the Export button check made
in v0.80.0. And the new check claimed each door "shows its current value
on the right" while only testing that a value element existed: a door
rebuilt as a stacked block still has one, and the control stayed green
saying so. It measures the geometry now — the value has to start after the
title ends, on the same line.

---

## v0.82.0 — One floating panel, and five shadows that were never there

Phase 2 of the UI sweep, unparked, starting with the small three —
the right-click menu, the slash menu and the graph's group box — so
something ships and is tested before the Inspector is touched.

**Found by counting, which is what v0.56.0 established.** Four floating
menus, three spellings:

    SpeakerMenu        rounded-lg  bg --surface  shadow-xl
    MentionMenu        rounded-lg  bg --surface  shadow-xl
    SlashCommandMenu   rounded-md  bg --bg       shadow-xl
    ContentContextMenu rounded-md  bg --bg       shadow-xl

All four are on one surface now. `--bg` is the ground the page itself is
painted on, so a menu wearing it reads as a hole cut in the page rather
than a card lying on it; `--surface` is what the Modal and two of the four
already used. The Mention and Speaker menus were not in "the small three"
and were changed anyway: a menu is a menu, and fixing two of four would
have replaced one inconsistency with a more confusing one.

**Then the part that was actually broken, and it is app-wide.** Every one
of those menus was shadowed with Tailwind's `shadow-xl` — a fixed black at
fixed opacities, identical in all eight themes. v0.46.0 had already
diagnosed exactly that, written it down in InspectorPanel ("on a light
ground a black shadow at that strength reads as dirt on paper, which is
the exact thing --shadow-floating exists to get right per theme"), defined
the token in every theme, and applied it in two places. The menus never
got the memo.

**And the five places that DID use the token were painting nothing.**
`shadow-[var(--shadow-floating)]` compiles to:

    --tw-shadow-color: var(--shadow-floating);
    --tw-shadow: var(--tw-shadow-colored);

Tailwind cannot tell an arbitrary shadow from a shadow COLOUR and guesses
colour. With no shape to colour, that is `box-shadow: none`. The toast,
both Welcome cards, the colour-on-grounds preview and Play Mode's variable
readout have cast no shadow since the day each was written — and nobody
noticed, because a missing shadow reads as a design decision. The two
places that worked, in InspectorPanel and DialoguePanel, set `boxShadow`
as an inline style and so never met the guess. All five use the
`shadow-[shadow:…]` type hint now, and a check asserts that the class
paints something, that it paints differently in a light theme than a dark
one, and that the unhinted spelling still paints nothing — the last so the
check retires itself if Tailwind ever starts reading it correctly.

None of this was in the plan for the sweep. It came out of a test written
to ask whether the panel's shadow matched the token's, and the answer was
"none".

**The third item in the sweep was reverted, and that is the most useful
thing in this version.** The group box's name is the section label typed
out by hand — 12px against the class's 10px, 0.025em tracking against
0.05em — so bringing it onto the kit looked like the easiest of the three.
Applying the class breaks renaming: a drag across the name selects
nothing, the caret jumps to the end, and the writer cannot grab the word
they meant to replace. That is the exact symptom a user reported and which
GroupNode's `nodrag` fix was written for. Caught on the first run by a
check that has guarded it for twenty-six versions.

It is not the font size — 10px on its own passes — and not the line
height, forced back to 16px and still broken. Which of the class's five
declarations does it was not worth more measuring, because the answer does
not change the decision: **the kit's label class describes how a LABEL
looks, and this is an editable control.** "Bring it onto the kit" is not
the same instruction as "apply the kit's class", and consistency does not
outrank a gesture somebody reported. The name keeps its own spelling, and
a negative control now puts the class back and watches the rename check go
red — so the reason is guarded rather than written in a comment nobody
reads, and the next sweep cannot quietly "fix" it.

Two of three surfaces took the kit cleanly. The third is the argument for
doing this a few surfaces at a time rather than in one pass.

**Three findings about the checks, and one is embarrassing.** The panel
shadow was compared for equality with the token and went red against a
panel painting correctly — a Tailwind shadow class carries two empty ring
layers the probe does not. `getComputedStyle` returns a LIVE object, and
reading it after removing the element gives an empty string that reads
exactly like a class which does not apply. And the group-name check ended
in `if (found) … else pass`, a skip implemented as a pass — the precise
thing v0.78.2 had to fix in the performance spec, written here three lines
under a comment quoting that lesson. Its negative control went green and
said so. It makes a group now.

---

## v0.81.3 — Every control watched to fail, in one pass

No code changed. What changed is that a claim the README has been making
carefully is now true plainly.

**309 of 309 negative controls, all caught, nothing found.** The first
complete sweep since v0.78.2 — each control breaks a specific line of the
shipped source and the run checks that a named assertion goes red, so the
whole thing is 309 production rebuilds and 309 spec runs, about two and a
half hours in groups.

**Finding nothing is the result.** Every previous look found something:
two controls reporting green in v0.78.2, four gone stale in v0.80.0, and
one of those turned out to be guarding a check that read the colour an
element is told to use rather than the one it paints. This time the suite
was exactly what it claims to be.

**One thing the sweep taught about itself.** The first attempt died
partway through when its background process was reaped, leaving
`history.ts` sabotaged — the failure mode the roadmap had written down in
advance. The `--restore` pre-flight caught it on the next run and said
which file. The rest ran detached, in groups of sixty, each group
confirmed before the next started.

---

## v0.81.2 — Two things a thousand tests could not see

A looking pass: twenty screenshots of the shipped build across the
dialogs, a light theme, a narrow window and Play Mode, read one at a
time. Both defects it found were invisible to 1031 passing tests, because
neither was a thing anybody had thought to assert.

**The Stylesheet box looked like it already had CSS in it.** Its example
lines are a placeholder, and nothing set a placeholder colour — so the
browser's own, under `color-scheme: dark`, came out close enough to body
text that two lines of example CSS read as a stylesheet the story already
had, directly above a footer saying *"Empty — the story ships with no
stylesheet"*. It is `--text-3` now, which is what every other placeholder
in the app uses.

The check for it went green on the first sabotage and that was a finding
about the check: it asserted the placeholder differed from body text, and
the browser's default differs from body text too — it was simply too
close. It resolves the app's own `--text-3` live and compares against
that instead, which is the property that was actually broken.

**Play Mode's variable readout said "undefined" at a writer.**
`normalizeProject` passes `variables` through untouched, so a variable
with no `defaultValue` — hand-edited, or written by a version before that
field existed — arrives at the readout as undefined. The number branch
printed the literal word, the string branch printed it in quotes, and the
boolean branch printed "false", which is the worst of the three because
it looks like an answer. All three fall back to the type's own zero now.
The check reads the HUD rather than calling the formatter, because the
formatter is where the bug was and the HUD is where a writer met it.

**`tools/shots.mjs` grew into the pass itself** — six groups it can run
alone, including two states a writer with their own stories cannot reach.
Neither of these was subtle once seen, which is the point: a test asserts
what somebody thought to assert, and a picture shows what is there.

---

## v0.81.1 — A dead link on the one screen built for newcomers

The Welcome screen's *How Scriare works* shipped opening nothing. App's
no-project branch renders the Welcome screen and two hosts and nothing
else, so the link set the flag and no panel was ever mounted.

**Eight negative controls were green over it.** Every one of them drove
the door in the top bar, which only exists once a story is open — so the
half of the feature that could not break was tested thoroughly and the
half built for the person it exists for was not tested at all. That is
not a gap in coverage so much as a habit: the door was tested where it
was convenient to test rather than where it was at risk.

**It was found by looking at a screenshot.** Taking pictures of the real
build for him to check later put the app into the empty-shelf state,
which is the one state the spec never reached, and the link was visibly
inert. The ninth control breaks it again, and the check now clears the
shelf *after* the Welcome screen mounts — `loadRecent()` reads the list
back off disk in an effect, so a list emptied before the mount is full
again by the time anything is on screen, and the empty branch never
renders. The first version of the check went red for exactly that reason.

`tools/shots.mjs` is new and is how the pictures were taken: it launches
the shipped build and screenshots five states, including two a writer
with their own stories cannot reach.

---

## v0.81.0 — What these three blocks are for

Scriare is not hard to operate. It is unfamiliar: three buttons sit in that
toolbar and two of them are things Twine structurally cannot do, so a
writer arriving from Twine has a prior for one and nothing for the other
two. That is a conceptual problem, not a procedural one — which is why
this is not a tour.

**Nobody in this genre has shipped the tour.** Arcweave opens a new account
onto a built-in example project and sends the rest to docs and YouTube.
Twine ships one line of text inside the default passage. Both teach at the
point of use and let an example carry the rest, and both are right: a tour
teaches procedure to somebody who does not yet know why, and it is the
shape most people dismiss unread.

**The app was telling a newcomer three different things about one block.**
The toolbar button said one sentence, the slash menu said another, and the
block's own header said a third — near enough that nobody noticed, far
enough that a writer met two descriptions and concluded there were two
things. The Conditional was "a passage that only appears sometimes" on the
button and "Prose that only appears when a condition holds" in the menu.
The Choice button said **"Insert a Choice Block"**: grammatical, accurate,
and useless to the one person who needs it. All four surfaces read from the
catalog now, so a block explaining itself differently in two places is not
a mistake this app can make.

**The Choice was missing things its siblings have had since the day they
were drawn.** The Dialogue's header has worn "— stays on this page" since
v0.66.0 and the Conditional's "— appears sometimes" since v0.78.0; the
Choice had no tagline and put its count in the wrong place. It reads
**"⤷ Choice — the page turns here"** now, and that line was written against
its sibling rather than on its own: *the page turns here* against *stays on
this page* teaches the difference between the two blocks in four words,
which is the thing a newcomer actually needs and which no amount of
documentation delivers as cheaply. It also had no `data-choice-block`
handle, so the oldest of the three blocks was the only one a test could not
point at — found by a check that could read its siblings' headers and not
its own. Both gaps were age, not behaviour, which the siblings rule does
not accept as a reason.

**"How Scriare works" is a place, not an event.** Nothing fires it on first
launch and nothing dismisses it forever, because the question is asked more
often in week three than in minute one. Three pictures and three sentences
first — built from the same glyph and the same tagline the real block wears,
so it cannot go stale the way a screenshot would — then fourteen questions
underneath, grouped in the order the work happens in. Two doors: a quiet ?
beside the three block buttons, which is where the question is actually
asked, and one on the Welcome screen, which is where a newcomer starts and
the last place they can reach once a story is open.

**And the cheapest teaching in the app is one line.** An empty scene now
reads *"Start writing this scene — or press / for a Choice, a Dialogue or a
Conditional."* Six extra words, on the first screen every writer sees,
where a tour would have to be opened and a panel found. It is the only part
of Twine's onboarding anyone has ever praised, and it costs nothing.

**The FAQ answers what the app does, not what it will do** — an FAQ
describing a plan is a promise nobody agreed to, and the first answer a
writer catches being wrong is the last one they read. It also leaves out
anything the screen already says: a question whose answer is a button
labelled with it teaches a writer that this list is where obvious things
live, and then they stop opening it. The prose is a first draft and the
voice is Volkan's; what the tests check is the one thing prose can be
mechanically wrong about, which is naming a surface that does not exist.

**Two things the app would not let me do, both fair.** The ? started
beside the three block buttons, which is exactly where the question gets
asked — and the editor's toolbar wrapped to a second row the moment a
caret entered a choice and the Choice group appeared beside it, so the
writer's own text moved down and back up while they typed. That is a bug a
user reported in v0.33.1 and there is a check that has guarded it ever
since; it is not worth re-introducing for a question mark, so the door is
in the top bar, one bar up and always visible. The Welcome screen's header
refused for a different reason: it holds exactly two actions, asserted by
name, and draws a frame that is checked to be identical across nought
stories, one, and a shelf. A newcomer meets the line under the empty shelf
instead, which is the branch that only renders for somebody with no
stories at all — closer to "a newcomer" than a button in that header could
have been.

**Eight negative controls**, each breaking the agreement in a different
place, because the failure this guards against is not "the help is missing"
— it is four surfaces quietly drifting apart, which is the state the app
was in for two years with nothing noticing. One did not go red first time:
the check for a tautological tooltip was matching `^Insert a…` against a
string that now begins with the block's name, so it tested a spelling
rather than the property. It asks whether the description survives having
its own block's name taken out of it now, which "Insert a Choice Block"
cannot and the shortest real one clears by two words.

---

## v0.80.0 — Your own CSS, and the cascade that makes it win

Find & Replace was the last thing a writer would have named as missing.
This is the one where the honest sentence was "Twine already does this":
your own stylesheet for your own story, kept in the `.scriare` file,
previewed in Play Mode, and shipped with the exported page.

**The whole feature is one promise: your rules win, and you never type
`!important`.** Everything below exists to make that true rather than
nearly true.

**Choice Styles had to stop being inline styles.** A choice's box — fill,
border, thickness, radius — was written onto the element with
`element.style.background`, and an inline declaration beats every
stylesheet there is. Measured first, in the spec, before anything was
built on it: for as long as that was how a choice was painted, no writer
CSS could ever have reached one. The box is now a generated CSS rule keyed
by a class derived from the box's own four values — one rule per LOOK
rather than one per choice, so four hundred choices in one style ship four
hundred short class names and a single rule. The class is a hash of the
values rather than a counter because the export and Play Mode collect
their boxes by different routes, and two counters walking a story in
slightly different orders is the classic pair that drifts.

**Then cascade layers, which is the part worth explaining.** The app's
stylesheet and those generated rules are inside `@layer`; your CSS is not.
An unlayered rule beats a layered one *whatever its specificity* — and
that, not source order, is what makes this work. The app writes
`.scriare-prose h2` where you write `h2`; on specificity alone you would
lose almost every argument you had with it. There is a check for exactly
that: a writer's plain `h2 { color: … }` beating the app's own
two-part selector, asserted against the real exported file by reading the
colour off the heading a reader sees.

**Tailwind's reset had to move too, and a test found it.** Preflight sets
`background-color: transparent` and `border-width: 0` on every button,
unlayered, so it outranked the generated box rules and a styled choice in
Play Mode came out with no fill and no border. The choice-styles spec went
red and said so. Putting preflight in the first layer puts a reset back
underneath everything, which is where everyone already assumed it was —
and it makes Play Mode and the exported page one arrangement rather than
two that resemble each other, which is the only version of this a
stylesheet can honestly be previewed in. The full suite was run against
that change specifically: 998 checks, nothing moved.

**The class contract had been telling a lie since v0.48.0.**
`docs/export.md` said these names are "the same in the editor, in Play
Mode and in the export". They were not: Play Mode carried
`.scriare-speaker`, `.scriare-mention` and a Dialogue line's
`.scriare-choice`, and nothing else — no `.scriare-prose`, no
`.scriare-choices`, no `.scriare-ending`, and a Choice Block's own buttons
had no contract class at all. For two years that claim cost nothing.
The moment it became load-bearing it was wrong, and your stylesheet would
have worked in the exported file and done nothing in the preview. The
names that could be added without changing how Play Mode looks were added.
Three remain export-only — `.scriare-page`, `.scriare-bar`,
`.scriare-resume` — and the editor says so in a column rather than leaving
you to wonder for an hour whether the feature works.

**Where it lives: a door out of Project Settings,** on the Choice Styles
pattern, with the way back that v0.55.0 established as the price of
closing Settings on the way open. It is a draft with a Save, where almost
everything else in this app commits as you type — because
`.scriare-choice { backgro` is not a smaller version of a rule, it is a
broken one, and applying it on every keystroke would mean a hundred broken
previews and a hundred entries on the undo stack. It does not format,
lint, autocomplete or colour your syntax; what it owes you is the two
things you cannot work out yourself, which are what you can target and
what your CSS will cost.

**Play Mode wears it, and has a switch to take it off.** Your CSS applies
there unscoped — scoping it would make `body` and `html` rules silently do
nothing in the preview and work in the export, which is the one thing a
preview must not do. The cost is that a stylesheet can make a mess of the
app while Play is open, and the switch is half the answer: Esc still
exits, because it is a keydown handler rather than something you have to
be able to see to click.

**Two things the export now says out loud.** A stylesheet that redefines
`--page` or `--text` has moved the values the readability check measures
against, so the dialog says its numbers describe the built-in grounds
rather than the page you are shipping — rather than printing figures it
can no longer stand behind. And a stylesheet that fetches anything —
`@import`, a webfont, an image on a CDN — breaks the one factual claim the
README makes about an exported story: one file, no requests, works
offline, nobody learns who read it. **That one holds the Export button**
until you have read the list and ticked it. Everywhere else this dialog
reports and exports anyway, because an unreadable colour can be the point
and a tool that refuses a deliberate effect has stopped being a tool. This
is different in kind: it is not a judgement about your story, it is the
app about to print something untrue about the file it just wrote.

**Found on the way, by tests that went red for the wrong reason.** The
stylesheet was being written into the exported file twice — once as the
`<style>` element and again inside `var STORY = …`, where nothing read it.
A check hunting for a spilled `</style>` found it sitting in the script
instead. And the first Export-button check passed while measuring the top
bar's Export button rather than the dialog's, which is the same mistake
the slash-menu controls made in v0.78.0: a check that reads every button
on screen is reading the wrong one.

**Ten new negative controls, and four old ones repaired.** Each half of
the cascade is broken on its own, because a control that only broke "the
whole arrangement" would pass while two of the three things were wrong.
Three of the ten did not go red the first time and each was a finding
about the control rather than the code: two named sabotages that do not
actually break the claim, and one — "the box class is derived from the
values rather than from a counter" — named a property that removes a
failure mode rather than one a test can watch fail, since both surfaces
call the same function. It was replaced with a sabotage that collapses two
different styles into one class, which is the thing that would actually
show. Four controls elsewhere had gone stale as the code under them
changed; repairing the wordmark's turned up a check that read the `color`
the mark is TOLD to use rather than the fill it actually paints, so a
hard-coded hex would have passed it. The runner also gained `NAME=`, so a
repaired control can be re-verified by name instead of by an index that
moves every time a control is added above it.

---

## v0.79.1 — The struck-out word is not an alarm

He looked at the Replace preview in his own story and asked whether the red
line through the old words was right. It was not, and the reason is one the
app already had written down: colour in Scriare is reserved for meaning the
writer assigned, and `--danger` is spoken everywhere else by things that
destroy something — the danger items in the content context menu, the
remove buttons in the Dialogue panel and the Inspector. Nothing in a
preview is dangerous. It is a sentence being read before a decision is
made, and the highlight on the new word is already the whole signal. The
strike is now the same grey as the text it crosses out.

He also asked whether the partial highlight over *The Blue Hour* was a bug
— his shot showed `THE BLUE H` marked rather than the full phrase. It is
not. Measured against the real search: a full query marks `"THE BLUE HOUR"`
and `"The Blue Hour"`, and the screenshot caught the panel mid-typing,
which is Find doing what it does on every keystroke.

---

## v0.79.0 — Find's other half

Find has had no Replace since v0.38.0, which meant renaming a term across
forty scenes was forty manual edits. It is the only thing left on the list
that a writer would have named as missing.

**A preview, then one button.** The panel already listed every hit, so it
shows what each one would become — the old words struck through, the new
ones in their place — with a tick per hit and a count on the button. His
call, over the classic Replace/Replace All pair: a replace-all across a
whole story is a destructive button, and it should not be pressed by
somebody who has not seen the result.

**Mentions are left alone, and the panel says what they are.** A mention
stores a character's id and renders whatever she is currently called, so
the letters that matched are a rendering rather than text in the document.
Writing over them would swap a live link for dead ones. His wording, and
he rejected the first draft of it for a precise reason: *"will not change"*
gives the wrong signal, because they **do** change — by renaming the
character, which is the only thing that changes a mention, and which
changes all of them at once. It reads *"3 are mentions, not text. They
follow the character's own name."* An entity's own name gets the same
treatment for the same reason.

**One undo step, across every document it touched**, and that needed a new
idea. The store's history is structural — undo carries the live prose
forward rather than reverting it, which is what stops a structural undo
eating paragraphs written since the snapshot (the v0.49.0 note in
`mergeLiveProse`). Replace is the first action whose whole purpose is the
prose, and for it that rule is exactly backwards: carrying the live prose
forward carries the replacement forward and makes undo a no-op. Measured
on the first build, which did. A history entry can declare that it
**owns its prose** now, and the flag travels with the step through undo
and redo rather than with the direction — the second build undid correctly
and would not redo, for that reason.

**Three things the measurements caught that reasoning had not.**

The first draft reimplemented ProseMirror's node-size arithmetic and got
the empty-paragraph case wrong — a node with no content is size 2 if it is
a paragraph and 1 if it is a divider, and the difference lives in the
schema rather than in the document, which is exactly what `findInStory`'s
own comment warns about. It imports that function now rather than copying
it; two copies is how the positions Find hands over start meaning
something else.

A match split across marks — `Ma` plain, `ra` bold — replaced correctly and
left `{text: "", marks: [bold]}` behind. ProseMirror's schema has no empty
text node, so the replacement was right and the document would not load
again.

And replacements are applied **from the end backwards**, because every one
of them moves the positions after it. That has a control, and the control
stayed green at first: the fixture unticked the second hit in a line,
leaving one replacement per line, which is precisely the shape in which
front-to-back looks correct.

---

## v0.78.2 — Three tests that were not tests

No feature. Housekeeping, and two of the three turned out to be the suite
lying to itself.

**The control that had never gone red was right all along.** "A + New that
cannot make everything the tree holds" has reported NOT CAUGHT since
v0.60.0, and it was flagged repeatedly as a test that needed rewriting.
Reproduced by hand: the sabotage applies cleanly, the spec fails, the
check catches it. What had drifted was the control's own **`expect`
string** — the check was worded "all four things the tree holds" and
rewritten in v0.60.0, when Notes made it five, to say "everything". The
control was still looking for the old sentence, so the runner searched the
failing lines, found nothing matching, and called it a miss. Eighteen
versions of a false alarm.

That is a fourth way for a control to be wrong, alongside the three in the
runner's header, and the only one that looked exactly like a real miss. So
the runner now tells **"nothing failed"** apart from **"something failed,
but not the thing you named"**, and prints the sentences that did fail. The
new message was proved by breaking an `expect` string on purpose.

**Two perf thresholds were passes dressed as skips.** `perf.spec` measures
a floor — one edit with both panels shut, two animation frames and nothing
else — and skips its timing assertions when the machine is too loaded to
judge. The skip was written `check(name, !quiet || cost < threshold)`,
which on a loaded machine is not a skip, it is a **pass**. This container's
floor measures around 480 ms against a `QUIET_FLOOR` of 45, so neither
threshold had ever asserted anything here, and the README counted them
both. A third, "the machine is quiet enough to measure on", asserted the
literal `true`.

They are logged rather than checked when the clock cannot resolve them.
The suite is three checks smaller and every remaining one means something.
The paired deltas say why a ratio could not rescue them either: a recent
run gave **−32.8, 14.6, 16.2 ms** for the same measurement. A negative cost
is not a slow machine, it is noise an order of magnitude above the signal.
Nothing was guarding a shipped fix — the Story Graph's is asserted by
mechanism, and the Content panel's suspect was measured and the fix
reverted in v0.51.0.

**And a second green control, found by looking rather than by being
told.** Running the sweep to verify the first fix turned up
*"a saveRun that resolves before the queued re-run"* — NOT CAUGHT since
v0.49.1, the release that exists because of two data-loss bugs found
inside v0.49.0's data-loss fixes. This one was real. The check read the
file after the fact, and a promise that settles too early cannot be caught
that way: the queued save still lands a moment later, and `readFile` is
itself an await, so by the time the test looks the right text is there.

The ordering is asserted on `saveStatus` now, captured in the same tick
the promise resolves. It is exact rather than approximate — `saveNow` sets
`"saved"` only when nothing is still queued — so there is no timing in it
and the answer is the same on any machine. Two false assurances in one
day, in a suite whose entire argument is that it does not give those.

**And the roadmap is current**, through v0.78.1 after ending at v0.68.0 —
eleven versions, including both new block-type decisions and the whole
spreadsheet run. It now records that there is no launch-blocking software
left on Claude's side, that the demo story and the example story are one
thing, and that images in scenes were stepped back from rather than
forgotten. The page-corner item from v0.40.0 is deleted: he confirmed it
was fixed by attrition, and an item nobody can define is not a task.

## v0.78.1 — The last place still using the old name

The slash-command menu said **Conditional Text** while the button, the
block's header and the Inspector all said **Conditional**. One string, and
the worst one to leave: the menu is where a writer meets the block for the
first time.

Counted before touching anything, because the note at the end of v0.78.0
called this a sweep and it is not one. The Story Graph never names the
block. The script export and the spreadsheet handle it by node type and
describe it by its **conditions** rather than by a block name, so neither
prints one anywhere. Everything else was comments.

**`text` kept as a keyword.** The menu matches on title as well as
keywords, so `/text` used to find this block. Renaming without that line
would have quietly broken a habit somebody may already have, with no error
to report — which is why it has a control of its own.

**The two mentions in `docs/` are left alone on purpose.** Both are dated
design records describing what was decided at the time; editing them to
match a later rename falsifies the record, for the same reason the
changelog is never rewritten.

**Three of the new controls would not go red, and every one was the test's
fault.** The slash-menu checks read every button on screen and filtered for
`/condition/i` — which always matched the toolbar's own Conditional button,
so they passed whatever the menu said. The menu has `data-slash-menu`,
`data-slash-item` and `data-slash-title` now, and the check reads the title
element rather than guessing at a line of `innerText`.

The third is the more interesting one. The caret-lands-inside control kept
passing because the fixture focused the editor first, and inserting at a
caret that is already in the prose puts the block in the right place by
itself. The bug only exists in the flow it was found in: open a scene,
reach for the button, having typed nothing. The fixture loads the document
and bounces scenes rather than focusing, and the control goes red.

## v0.78.0 — The third sibling

Conditional Text has existed since v0.30.0 and could only be made by typing
a slash command, so a writer had to already know it was there. Two block
types with buttons and a third without does not read as an oversight — it
reads as *the pair is the complete set*, which is worse than the third
being missing.

It is a button now, drawn as **exactly** the same control as the other two.
That is v0.67.4's rule stated a third time: making this one quieter would
say it is the lesser of three, which is the thing having no button at all
was already saying.

**The block had a beginning and no end.** It was drawn entirely in CSS — a
dashed left rule, a recessed ground, and the word `IF` in a `::before`.
Measured on three stacked: 18px between them, no closing edge, and a ground
at 20% alpha that does not register on screen. So **the gap between two
unrelated blocks was smaller than the gap between two paragraphs inside one
of them** — things that belong together looked further apart than things
that do not. A grouping failure, not a matter of taste, and the thing he
reported.

It has a real node view now, the same as its siblings: a header that names
it and counts its conditions, and a footer that closes it. A `::before`
cannot count anything, cannot say what the conditions are, and cannot end.

**Drawn as family, to the token — his call, overruling mine.** I drew it
lighter, with no fill, arguing that a Choice and a Dialogue are furniture
the reader meets while this is prose that happens to be gated. His answer
is the better one: the reason it was unreadable stacked is that it was
drawn as a *different kind of thing* from the two it sits beside, and
answering that with a third different weight keeps the same mistake in a
smaller size. What makes it the lightest is what it **does**, not what it
is painted. The mockup's lighter variants are parked, not cancelled.

**Where the difference does belong.** It offers no `+ Add` anything. A
Choice holds options and a Dialogue holds lines, so both offer a way to add
one; this holds prose, which you add to by typing. A "+ Add Condition" in
the footer would be a second door to the Inspector's own control, which is
exactly the growth he asked to stop.

**It is a place to write, and the first build of the button forgot that.**
Insert left the caret outside the block, so everything typed afterwards
went into the page *behind* the thing that had just been made — and nothing
said so. The caret lands inside now. One Conditional takes as many lines as
the writer wants; Enter makes another line inside it, and a double Enter at
the end gets back out.

**The Inspector stopped explaining.** Two rows saying "this passage appears
only when every condition below holds" existed because nothing else in the
app said what the block did. The block says it now, in its own footer, in
one line, naming the actual conditions — through the same `describeCondition`
phrasing Play Mode and the exported page use for a locked choice, so the
three cannot drift.

The label is **Conditional** in all three places: the button, the block's
header, and the panel. `IF` was the odd one out of `CHOICE` and `DIALOGUE`.

## v0.77.2 — As small as the finding

One unnamed variable on option 4 of a six-option Choice Block lit all six —
and sent the writer hunting inside the thing they had just been pointed at,
which is the same "somewhere over there" the reveal was built to end.

One field was answering two questions. The Inspector can only open on a
**block**; the mark should be as small as the fault. Those are different
ids, so they are different fields now: `blockId` for the panel, `anchorId`
for the mark. A choice finding anchors to its option, a Dialogue finding to
its line, a speaker finding to the paragraph that lost its name.

A finding that really is about the whole block — a conversation nothing can
close — leaves the anchor unset and the block is marked. That is not a gap.
There is no one line to blame, and pretending otherwise would point at an
innocent one.

**Two pieces of code deleted for doing nothing.** The first draft also
passed the anchor to the Inspector as a Dialogue `lineId`, so the panel
would open on the same line. Its negative control would not go red, and the
reason was that the reveal already puts the caret inside that line and
SceneEditor's ancestor walk sets the target with its id — the pass-through
changed nothing any test could see. Code that cannot be observed is code
that drifts, so it went, and the control was re-aimed at the walk that
actually does the work.

That is the third time this week a belt-and-braces line turned out to be
only braces: v0.77.0's `goTo` had one, and v0.77.1 found another. The
pattern is worth naming — a second mechanism added "to be safe" is
untestable by construction when the first one already works, and the only
way to find out is to try to break it.

Three controls, one of which had to be rewritten after it was caught being
unbreakable.

## v0.77.1 — A kind is not a place

Reported within the hour: clicking a finding inside a Dialogue lit the
conversation up in the editor and left the Inspector showing the scene.

v0.77.0 gave each finding an `inspect` field saying what its `blockId`
points at, and filled it from a table **keyed on the finding's kind**. That
works for every kind only one thing can raise. It is wrong for the four
that two things can: `unnamed-variable-shown`, `missing-variable-condition`,
`missing-variable-action` and `unlinked-choice` are raised from a choice
option **and** from a Dialogue line. The table filed them all as choices,
so a Dialogue's finding arrived at the Inspector claiming to be a choice
with a Dialogue block's id, `InspectorPanel` found no options on it, and
its v0.55.0 self-healing dropped back to Scene Properties. Everything
behaved exactly as written.

The kind cannot know; only the caller can. Every finding raised inside the
Dialogue pass now says so itself, and `reportUnnamed` takes it as an
argument rather than inferring it.

**The check that should have caught this was aimed one notch off.**
v0.77.0's test clicked a `dialogue-dead-gate` — a kind *only* a Dialogue
raises, so its kind alone was enough and the table was never asked the hard
question. It clicks an `unnamed-variable-shown` raised from a Dialogue line
now, which is the exact shape he hit. Same lesson as yesterday's speaker
anchor: a fixture that avoids the ambiguous case tests the easy half.

## v0.77.0 — Click a line to go there

The dialog has said that in its own subtitle since v0.36.0, and it has
never been true. It went as far as the **scene**, and in a two-hundred-word
scene with six choice blocks, "there" is a guess — so writers hovered the
rows instead, because hovering was cheaper than arriving somewhere vague.
The hover was never the design. It was the workaround people found.

**Reported as three things, and they were one thing.** A scene with a
single finding was drawn as a different component — no disclosure, no line
underneath, its sentence only in a `title` attribute. On The Blue Hour's
report that was nine scenes out of twelve, unreadable without a pointer.
The rule read like tidiness in v0.36.2 ("no disclosure to open for one
thing") and was a dead end. Every scene opens now.

**A row says what is wrong, in the writer's words.** It used to be the
thing's name and `what` on the right — *"And if it fails?" … unnamed
variable* — which is the app's vocabulary, not theirs, and says nothing
about what their **reader** will see. It reads *The reader is shown
"resolve"* now, under the name. Thirteen of these, one per kind, written to
be short and true in that order of difficulty.

**And `what` came off the row.** Drawn as a mockup first, three directions
against the real report, and the version with all three texts read as
crowded — because two of them were the same job. `what` still earns the
scene header, where it counts ("3 unnamed variable") instead of repeating.
The row number went the same way, replaced by a severity dot: a number said
only where a row sat among four, while inside a group mixing a problem with
two warnings the colour is what the width is worth.

**The arrival is the feature.** The editor scrolls to the line, centres it
and marks it for under two seconds. Find has selected its match since
v0.38.0 and this deliberately does not: a finding is something to look at
before deciding, and a whole Choice Block arriving selected means one
keystroke deletes it. So the caret lands collapsed and a decoration does
the pointing — a decoration rather than a class on the element, because
ProseMirror re-renders that element on the next keystroke and takes any
hand-added class with it.

**Two defects found by building on top of v0.76.0, both shipped yesterday.**

`speakerReferences` read each node's id from `attrs.id` — and **no node
type in this app stores it there**: a paragraph and a Dialogue line use
`lineId`, an option `optionId`, both block kinds `blockId`. So every anchor
was null in every real story, and the row that was supposed to point at the
first affected line pointed at the scene. Its test passed because the
fixture wrote `attrs.id` by hand: it was measuring itself. `contentIds.ts`
has held the mapping since v0.69.0 under a comment calling it "one
namespace for all five".

And `goTo` told the Inspector that everything carrying a blockId was a
choice, which was true until v0.76.0 started passing paragraph ids. Each
finding says what its own id refers to now.

**An honest note on that second one.** The first control written for it
would not go red, and the reason was the app rather than the test:
`InspectorPanel` has cleared a target whose choice block does not exist
since v0.55.0, so the wrong answer was being corrected a frame later and
nothing visible changed. The check was re-aimed at a **Dialogue** finding,
where the difference survives — told "choice", the panel finds no options
and falls back to the scene; told the truth, it opens the conversation.
The defect was real and less severe than first described.

Six controls, including the two that were wrong on the first attempt: one
sabotage stored a timer in a different variable and left it firing, so it
never reproduced the bug it was named after.

## v0.76.0 — Who said that

The last of the five gaps the v0.63.0 audit found, and the one that had
been hiding in plain sight: `storyCheck.ts` did not contain the word
"speaker".

`speakerName` returns null for an id that resolves to nobody, and a line
with no name in front of it **is** narration. So deleting a character does
not break the story — it rewrites it. A speech becomes the narrator's,
silently, in whatever scene it was in, and nothing anywhere says so. The
writer finds out by reading the whole story again.

**A speaker lives in four places, and nothing had ever counted them.** A
paragraph's attribute and a choice option's arrived in v0.37.0; a Dialogue
line's own and its **reply's** arrived in v0.66.0. The reply is the one
that gets missed, because it is a second speaker on a node that already
has one — a walk written per node rather than per slot finds three of the
four and looks entirely correct. There is now one list, `speakerReferences`,
and the negative control that matters most deletes exactly that line.

The siblings rule applies to what the app **knows**, not only to what it
draws: a check that finds a broken speaker in a choice and not in a
conversation is the same defect wearing a different coat.

**Two kinds, not one.** A deleted character and a Location set as a
speaker end the same way and are not the same mistake — "İstanbul was
deleted" is a lie about something still sitting in the Content panel. The
second is only reachable in a story written against the first build of
v0.37.0, before `canSpeak`, when every entity was offered.

**One row per speaker per scene,** his call: a character deleted mid-draft
is one mistake, not thirty. Counted in references rather than lines,
because a line whose reply is spoken by the same missing character loses
two names, and the report must not be tidier than the truth.

**And a warning at the moment it happens — in the toast, not a dialog.**
He asked for a delete-time warning; the app has had a written rule against
one since v0.26.0, in `confirmDialogStore`'s own note: a modal earns its
interruption only while the mistake is permanent, and deleting a character
has been undoable since v0.25.0. So the undo toast says what it cost
instead — *Deleted "Mara" — 12 lines in 3 scenes now read as narration* —
which is the part a writer cannot see, since an attribution is an id on a
paragraph rather than words on the page. Both delete paths carry it; the
file's own comment already said no way of deleting something should be
quieter than another.

Two things the first draft got wrong and the tests caught. The report said
*"1 line here **are** spoken by"*, because counting and conjugating were
written separately. And the row carried no `blockId` — which is not only
navigation: StoryCheckDialog reads that field to decide a row's **shape**,
so the row drew a 90-character sentence truncated at "It rea…" beside
neighbours showing a short name and a chip. It points at the first line
that lost its speaker now.

One check in the new spec looked up a character to attribute lines to and
skipped itself when the seeded project turned out to ship `entities: []` —
silently, which is the worst thing a check can do. It makes the cast now,
and asserts it exists.

## v0.75.2 — A dialog covers the window

Reported: open Project Settings or Preferences and the status bar along the
bottom stayed bright and clickable while the rest of the app went behind
frosted glass. Choice Styles had always dimmed it properly. "Show Story
Graph" sat there, lit, offering to do something to a canvas nobody could
see.

`z-index: 100` only outranks what shares a stacking context, and the app's
chrome makes several — the top bar and the status bar are both
`position: relative; z-index: 3`, the side panels `z-index: 2`, all of it
from the lift-and-shadow pass. Those two dialogs were written inside the
top bar's `<header>`, because that is where the button that opens them
lives. So their backdrop's 100 was spent **inside a box worth 3**, and the
status bar — worth the same 3, and later in the document — went on painting
over it. Every other dialog is mounted at the app's root and was fine.

**Measured before it was touched, and the obvious check would have missed
it.** The backdrop's rectangle *did* span the status bar, for all three
dialogs: a geometry test says everything is covered. What told the truth
was `elementFromPoint` over the button — which still returned the button.
Legible, clickable, behind glass.

**The fix is a portal, not two moved lines.** Moving those two mounts to
the app root fixes the two dialogs that exist and not the next one written
inside a panel. `Modal` now renders into `document.body` wherever its JSX
happens to sit, so where a dialog is written is a detail of who owns its
open flag and can no longer decide what the dialog is able to cover. React
events bubble through the React tree, not the DOM one, so nothing above a
dialog notices.

**One thing changed on purpose.** The stylesheet gives `.scriare-topbar`'s
selects and bordered controls a raised cast, meant for toolbar controls.
Project Settings' fields were collecting it by descent alone — measured,
a two-layer shadow no other dialog's fields carry. Out of the header they
are flat, like every field in every other dialog.

Two negative controls: one puts the dialog back inside the bar that opened
it, one keeps the rule for the two dialogs that were complained about and
lets the others drift. The check runs against every dialog, by hit test.

**A correction.** v0.75.1's README said 922 tests. A temporary spec had
been left in `tests/`, and its checks were counted. The real figure is 917,
and the temp files are gone. The control count is now stated as what it is:
253 that apply, 252 of them verified to catch their sabotage, one that does
not and is on the list.

## v0.75.1 — The way back, in one place

Preferences shipped with its "Back to Project Settings" drawn as a ghost
button in the footer, beside Done. Choice Styles — the only other dialog in
exactly that relationship, opened from Settings and told where it came from
— has drawn the same link as a line above its own heading since v0.55.0.
Two answers to one question, twenty versions after the question was
settled, with the component that settles it one import away.

The header is right on its own merits, not merely because it came first. A
footer holds a dialog's **commitments** — what becomes of what you changed
— and this is not one: a theme applies the instant you click a swatch, so
there is nothing to commit or cancel, and a third button in that row
invites you to weigh "go back" against "done" as though they were
alternatives. A breadcrumb is a statement of **where you are**, and that
has to be legible on arrival rather than after scrolling to the end —
Project Settings is 713px tall, so a footer link can be off-screen at
precisely the moment somebody looks for it. A title says what a dialog
*is*; a breadcrumb says what it is *part of*. `DialogHeader` takes both
because they are one sentence.

The real defect was that the rule had no enforcement point. It lived in a
comment, so it drifted the first time a new dialog was written. It is now
checked on **every** child dialog: the link exists, it sits above the
heading, no stray back-button hides among the footer's buttons, and that
footer holds exactly one. Two negative controls hold it there — one moves
the way out back among the buttons that commit, one keeps the rule for a
single dialog and lets the other drift.

## v0.75.0 — The story says what it is

Three of the five gaps the v0.63.0 audit found were one gap wearing three
hats. Project Settings held a theme, a start scene and a list of choice
styles, so there was nowhere to put a **title**, an **author**, a
**language** or the **protagonist's name** — and the two visible
consequences had each been living in a comment for a year.

**The player was hard-coded "You".** The constant's own note said a
project-level setting "is the obvious next step and deliberately isn't
here yet". It was the obvious next step for fifteen versions. A story can
name its protagonist now, and the name reaches every place the old label
did: the `@` menu, the speaker picker, the choice editor, the editor's own
decoration, Play Mode, the exported page, the script and the spreadsheet.
Blank still means "You", which is what a second-person story wants.

**The exported page shipped with no `lang` attribute,** and the comment
there was right about why: `lang="en"` on a Turkish story is worse than
nothing, because a screen reader reads the whole thing in English rather
than falling back to the reader's own setting. The fix was never a default,
it was a field. **A story that has not said still ships no `lang`** — that
has a negative control of its own, because the tempting mistake here is to
guess.

**The author reaches the page as metadata, not as furniture.** It belongs
to the file — a browser's Reader view, a bookmark, a share card — and
printing a byline over somebody's first paragraph is a decision about their
story that this app does not get to make.

**And Appearance moved out.** It had been in Project Settings since
v0.12.0 and was never a project setting: the theme is remembered in this
machine's storage and never written to the file, so a story opened on
another computer keeps its title and its author and loses its theme. Every
other setting in that dialog travels with the story and several of them
reach the reader. Filing the two together said they were the same kind of
thing — the same confusion between the writer's room and the reader's page
that the app has argued against since v0.48.0. There is a **Preferences**
dialog now, reached from a row at the foot of Project Settings, which is
where a writer will look for it out of habit; it remembers where it came
from and offers the way back, the arrangement Choice Styles has had since
v0.55.0.

Three small things that are only obvious once written down. An emptied
field is stored **absent, not as an empty string**, so no reader of these
fields ever has to know two spellings of "unset". A **title cannot be
emptied** — the other three are facts a story may simply not have, but the
title is what the top bar, the shelf and the page's `<title>` all print,
and "Untitled story" chosen by the app beats an empty bar chosen by a
stray Backspace. And opening the dialog and changing nothing **is not an
edit**: no step on the undo stack, no dirty file.

Two findings from the tests, both of them about the tests. A check that the
author is never printed over the first paragraph searched the whole page
body — which contains the story as embedded JSON, author included, so it
would have passed a build that printed a byline in 48-point type. It
measures the markup with the data stripped out now. And this spec passed
alone and failed in the full run, because specs share one application and
a dialog left open by the spec before renders its own scrim over this one;
it closes every dialog first and then checks that it did.

---

## v0.74.0 — The shelf draws the story you actually arranged

The Welcome screen carries a picture of every recent story, because a
writer with nine of them does not recognise one by its name. Two things
were wrong with that picture, and the first is worse than it sounds.

**It was not your story.** `buildStoryShape` capped at **twenty scenes**
and sampled them by walking out from the start. A thirty-two scene story
was therefore drawn with twelve scenes missing and whichever connections
went with them — not a less detailed picture of the story, a picture of a
different one. The comment defending that cap argued about legibility:
that forty scenes "reads as static". That was the wrong thing to optimise.
A shape that is not yours cannot do the one job the picture exists for,
however clean it looks.

**The cap is now fifty**, which for most stories means every scene and
every connection. Past fifty it stops being exact and becomes the opening
of the story — the walk still starts at your start scene, so a long story
shows the part it begins with, connected, rather than fifty scenes
scattered across the canvas.

**And the wires are routed now,** by the same obstacle-aware router the
Story Graph uses since v0.73.0, so the card is the picture the canvas
draws seen from further away rather than a picture of a graph the app no
longer produces.

**Where that cost is paid took measuring.** Routing in the card's own
pixels is the obvious thing and it is wrong twice over: a scene card there
is about **twenty pixels by six**, so the margin the router keeps around an
obstacle is three times the height of the obstacle. That costs 195ms a card
and cannot place a third of the wires at all. Routed in canvas coordinates
and multiplied by one number, the same router costs 32ms and places every
one — which is also the rule the map has followed since v0.53.2: it is a
scale model, not a diagram.

**The routes are cached at save time,** not worked out on the Welcome
screen. A fifty-scene map costs 64ms to route, and a shelf of eight would
have been half a second added to every launch for a picture that does not
change between launches. The story is already in memory at a save and the
app is already writing to disk; that is the moment to pay. A shape is now
around 5KB instead of 700 bytes, which is a file in userData read once per
launch and parsed in under a millisecond.

**Two things the drawing did not know about itself.** A routed wire that
goes around the outermost scene travels outside the box the cards sit in,
so a drawing measured by its cards clips that wire against the panel edge —
the extent now covers every corner of every route. And the drawing was
scaled to fill the panel exactly, which put the outermost card flush
against the border. Reported as *"it does not look premium"*, which is
exactly right.

The Welcome screen's own illustration — the story drawn on a first launch,
before there is anything on the shelf — used to be a hand-written shape
with its extent and card size worked out by hand. Its comment has claimed
since v0.53.0 that it is "drawn by exactly the code that draws a real
story"; that was true while a shape was only positions and would have
become a lie the moment shapes carried routes. It is now a real layout
handed to the real builder.

Every cached shape written before this is treated as no shape at all and
redrawn from the story file — the same migration the v2 format went
through, using the backfill that already exists for it.

---

## v0.73.1 — A wire follows the card you are holding

Reported within the hour of v0.73.0: picking a scene up turned its
connections back into curves until you let go.

That was deliberate and it was the wrong call. The reasoning had been that
the obstacle-aware router costs about a tenth of a second, which is fine
once per edit and impossible sixty times a second — both true — and the
conclusion drawn from it was "no router during a drag". The right
conclusion was "the cheap router during a drag": one turn, first free lane,
still refusing to cross a card, and only for the handful of wires whose ends
actually moved. Everything else keeps the path the real router already gave
it, because dragging one scene has never been a reason to redraw the other
sixty. **0.28ms a frame** for the wires of a busy card.

A wire the cheap router cannot place mid-drag gets a plain one-turn path
anyway — the only place in the file that draws a wire without checking what
is under it. Mid-drag the cards are being pulled over each other on purpose,
so "no legal route" is common and means nothing about the arrangement
anybody will keep; a line briefly crossing a card while you hold it is a far
smaller lie than the wire turning into a curve, and the real router redraws
it the moment the drag commits.

The check for this asserts that the wire's start point **moved with the
card**, not that it is not a curve — a stale path is a straight line too,
and just as wrong. Its negative control restores exactly the shipped bug and
that is what goes red.

---

## v0.73.0 — A wire that knows what is in its way

Reported as *"they overlap too much and it is almost impossible to read
which node is connected to which"*. Three separate facts turned up, and
only one of them was the layout.

**Every exit left from the same pixel.** One anchor in the middle of the
right edge, out, one in the middle of the left edge, in — so four choices
leaving a scene were, for their first stretch, the same line. Measured on
The Blue Hour: 66 pairs of wires shared a starting point and 104 shared a
finishing one. No routing separates two lines that begin at the same place,
so every choice gets its own slot, in the order it sits on the page.

**A chapter now runs DOWN the page.** Everything ran left to right at every
level, which made the story 7,352px wide and 314px tall — a ribbon
twenty-three times longer than it is deep, that you can never see at once
and so can never read as a shape. Stacked, with the chapters lined up along
the top like columns of a page, the same story is 2,952×1,082. Which
immediately exposed the second fact:

**A wire still left sideways to reach the scene directly below it,** swung
out into empty canvas, turned and came back — so for its first forty pixels
it pointed at the wrong scene. 64 of 72 wires were that shape. A wire now
leaves the side it is heading towards: down the page it leaves the bottom
and lands on the top, across it leaves the right, backwards it leaves the
left, because that is where it goes. *This is the part that was not a
matter of taste, and it was reported as one — "logically true but not
pleasing".*

**And the straightening pass only knew one direction.** It had pulled a
scene onto its feeders' line since v0.43.0, on the vertical axis, because
until now there was only one direction to pull on. Stacked, the axis across
the flow is the horizontal one, and without that a chapter is a staircase
sliding downhill rather than a spine.

**Then the third fact: sixty wires passed underneath cards they had nothing
to do with.** That is the worst of the three — a line crossing a scene
looks like it *ends* there. So the canvas is now a place with things in it:

- **A card is a hard obstacle.** Nothing routes through one, and there is no
  code path that can draw a wire without asking. The forbidden rectangle is
  the card *plus a pixel* — a line lying exactly along a border is legal by
  the geometry and wrong by the eye.
- **Another wire is a soft one,** and the two ways of meeting one are priced
  very differently. Crossing at a right angle is nearly free, because a plus
  sign is not ambiguous; running *along* the same line costs six times empty
  canvas, so a wire takes the next 18px track rather than share. Since every
  segment is axis-aligned, every crossing is exactly ninety degrees: two
  parallel lines that read as one line are not reduced here, they are
  impossible.
- **Then rip-up-and-retry.** The wire routed first takes the good track and
  can force a later one into a detour that makes no sense to look at, so the
  worst quarter is torn out and routed again with the rest of the picture in
  place, under a hard time budget — Auto Layout is one button press with an
  undo behind it, and has to feel instant rather than converge beautifully.

**It does not scale, and the limit is in the code rather than in a comment.**
Measured on generated stories: 111ms at 32 scenes, 355ms at 100, 589ms at
250 — and then 4.1 seconds at 500 and 39 at a thousand, because the grid
grows on both axes at once and the search window stops helping once one
chapter is bigger than the window. Past 300 boxes a cheap one-turn router
runs instead. A wire *neither* can place comes back as nothing and is drawn
the old way, which is the opposite of what the first attempt did: it had a
give-up path that drew the wire anyway, unchecked, and that is exactly how a
connection ended up running under two scenes.

**And the cheapest part, which is not geometry at all:** select a scene and
everything that is not it or one step from it fades to a quarter. Not to
nothing — the point is that the rest of the story is still *there*, out of
the way, so the lit path reads as a path through something.

Two of the nine new negative controls failed first time, and both were
findings about the control rather than the app. One asserted that spreading
slots at even fractions costs you the card's centre line; it does not, an
odd count owns the centre either way, and the comment in the source that
claimed otherwise has been corrected rather than quietly deleted. The other
aimed the straightening pass at the wrong axis and *collapsed* the chapter
instead of tilting it, so a different assertion went red and the control
reported nothing caught while having found a worse bug than it was looking
for.

---

## v0.72.0 — What a locked choice is allowed to say

A locked option is shown to the player on purpose. The runtime's own
comment has argued since v0.36.0 that a crossed-out row with no reason is
worse than no row at all — and that decision quietly made the variable's
name into prose. A player met this, in the middle of a story:

> Requires knows_roster is true

An internal identifier, an English comparator and a raw value, none of
which anybody wrote.

**A variable gains a display name.** Optional, because most variables are
never seen: only one gating an option whose `whenUnmet` is "lock" ever
surfaces. `resolve` becomes **Courage**, `knows_roster` becomes **The
Roster**.

**The value never reaches the reader.** "Requires Courage is at least 3"
hands a player an integer out of the design document; what they can act on
is which thing they lack, and the threshold only says how the machine is
built. Dropping it also rescues every boolean, which cannot be phrased with
its value at all.

**Which meant getting negatives right, or saying the opposite.** Drop the
comparator from `lamp_lit is false` and you get "Requires The Dark", which
is not clumsy, it is wrong. A boolean carries its polarity in its value as
well as its comparator, so `eq false` and `neq true` are both negative and
`negate` flips whatever the rest worked out to. Those read "Requires not
The Dark" — still not a sentence anybody would write, which is what the
next part is for.

**A choice can carry its own sentence,** and it replaces ours entirely with
no "Requires" bolted onto the front, because a sentence somebody wrote is a
whole sentence rather than the tail of one of ours. That also took the last
hard-coded English out of the exported page's runtime: the reason is
finished at export time now, so a writer's Turkish sentence never arrives
with an English word in front of it.

**Check Story reports the gap rather than the app hiding it.** A variable
with no display name still falls back to its internal name, exactly as
before, so nothing regresses — but every place a reader can see one is now
a findable warning, beside unreachable scenes and dead gates. It fires only
where it can actually be read: never on a hidden option, never on one whose
reason the writer has written.

**And the sheet gains two row types, no new column.** A `Variable` row per
display name, in a V block after the scenes because they belong to no
scene; a `Reason` row per written sentence, hanging off its option the way
a reply hangs off its line — `1.C3w`, keyed `c_force-the-lock-why`, so
deleting the choice takes the reason with it. An UNNAMED variable gets no
row at all: asking a translator to localise `hikmet_offer` is worse than
asking them nothing.

Both panels got the field, under the siblings rule — a locked dialogue line
reads to a player exactly as a locked choice does.

**Ten negative controls, one of them aimed at the wrong thing twice.** The
"an unnamed variable reaches a translator" sabotage kept passing, because
it attacked the label rather than the filter — and the filter is the whole
guard. Two existing specs had to change: the export spec asserted the old
phrasing verbatim, and the Variable Manager's "the four things a variable
is" is five things now.

## v0.71.2 — Nothing in the file fences its reader

**The dark rule between Ref and Where was a frozen-pane split.** v0.70.1
froze both axes so Key and Ref stayed in view while scrolling right to
Translation; a spreadsheet draws that split as a solid rule down the
sheet, and the file does not get to opt out of it. He measured it before I
did — a column of pixels a quarter darker than any gridline, running the
full height of the table. The header row is still frozen. The columns are
not. A rule through the middle of the table is a worse price than
scrolling.

**And every cell of the Lines sheet is writable, with nothing drawn to
suggest otherwise.** The last lock flags are gone, and so is the rule that
outlined the editable pair. His argument, and it is the right one: the
sheet says plainly which two columns are the ones to write in, and a
person who types over a generated column has only overwritten something
the next export puts back. A file that fences its own reader is solving a
problem it does not have.

What marks those two columns now is colour and only colour — two warm
columns in a sheet of white and pale grey — which was doing most of the
work from the start. The Read me stays protected: reference, not a
surface.

Three new controls, one for each thing that could come back: the vertical
split, a lock flag, a rule down a column's side.

## v0.71.1 — Unlocking the sheet everyone works on

**The Lines sheet shipped protected, and he could not type in his own
export.** The protection was there to guard a translator against the one
accident that silently ruins a localisation file — a sort that moves one
column and not the rest — and it was aimed at entirely the wrong person.
The writer owns the story. The Lines sheet is the working surface, for the
writer as much as for anyone it is sent to, and locking the surface people
work on is not a guard rail, it is a door with no handle. It was never
security either: Excel's sheet protection comes off in two clicks, so all
it really bought was friction for the one person guaranteed to hit it.

Lines is open. The **Read me stays protected**, which is his split and the
right one — it is reference text, the schema version and the fingerprint
and what each column is for, not a surface anyone works on.

The shading still says where to type, which was always doing most of the
work, and `locked="0"` stays on Translation and Notes so that a studio
protecting the sheet before sending it out gets the right two columns open
without setting it up.

**And one typeface.** The Key, the Scene ID and the hash were set in
Consolas, on the argument that a monospaced id makes a mistyped character
visible. That was true while a key was `xU40lTnJ8JVN16hgSPB2I`. It stopped
being true the moment a key became `t_indigo-does-not-look` — you do not
need a grid to read words — and what was left was three columns in a
different face for no reason anyone opening the file could see.

The typeface check had to be rewritten before it meant anything. Sampling
each column's font was a test nothing could fail, because with one family
declared there is no single edit that gives one column a different face;
the negative control said so by staying green. It asserts over the font
table now — the workbook declares one family — which is the property that
can actually break.

## v0.71.0 — A key is a name

Third attempt at column A, and the first two were wrong in the same way:
they kept asking what an id should LOOK like instead of who reads it.

**What the audit actually established was narrower than what it
concluded.** `docs/spreadsheet-export.md` argues that identity and address
pull apart — "is this the same line I sent you last week" must never
change, "scene 15, dialogue 2" must change the moment the story does — and
from that concludes the Key is opaque. But it weighed only the translator.
Column A is also the CSV's RowName, which is the `FName` an engine looks a
row up by and the string shown in a DataTable's row list; gibberish there
is gibberish in the editor and in every reference to a specific line. The
requirement is only this:

> a key must never change, and must not be positional

`t_indigo-does-not-look` satisfies both. Opacity was never the
requirement — it was what the only stable option happened to look like.

**So a key is named once and frozen.** A line is born empty and takes a
provisional random id; the first time it has words it takes its name, and
after that nothing renames it — not a rewrite, not a move, not a
reordering. `s_the-blue-hour`, `t_indigo-does-not-look`,
`c_go-and-find-nesrin`, `d_why-did-you-wait`. The cost, which is the whole
cost: a key can outlive its words. Rewrite the line and the key still says
what it used to say. That is correct — the columns beside it carry the
current truth — but the name is a birthmark, not a description.

**Ordinary English repeats, and that was the hard part.** The sweep walks
the mounted document and nothing else, which was fine while keys were
random — two nanoids do not collide — and stopped being fine the moment a
key was made of words. "Keep working." opens a line in two different scenes
and both claimed `c_keep-working`. Measured on The Blue Hour: **eleven
collisions in two hundred and fifty-two rows**, every one a row an engine
drops on import. Naming now asks the project what is already spoken for,
through a provider the app installs at startup, and the second line becomes
`c_keep-working-2`. Ten rows in The Blue Hour take a suffix; none collide.

**A scene's title row carries its own stored key.** Deriving it from the
title would rename it whenever the scene was renamed — precisely the
failure the design document warns about one level up, where an engine
grouping by title decides a rename created a new scene full of new lines.

**Two bugs found by the tests rather than by me.** A scene's own keys were
counted against it while it was being processed, so every key came back as
`-2` the second time a project was opened — caught by the idempotency
check in the choice schema, which exists for exactly that. And the live
sweep was reshaping legacy ids mid-session, which renamed an option out
from under the Inspector that was editing it; reshaping belongs to the
open-time pass, where the whole project is in view and it happens once.

**Five negative controls started green, and three were weak assertions.**
The strongest lesson: a key's SHAPE proves nothing. `t_tr9tmhw8` is lower
case, prefixed and hyphen-free, so it satisfies every pattern a name does —
emptying the slug function left the suite green. The check is now "the key
is made of THESE words", computed by the spec's own slug so the app cannot
blind it. One control had to be retired outright and said so in the file:
since the rule now lives in a two-pass walk, every single-line inversion
makes the sweep fault one position twice, which kills the spec instead of
reddening it, and a control that crashes proves nothing.

## v0.70.1 — Two things he saw the moment he opened the file

**The Keys looked like ciphertext.** `xU40lTnJ8JVN16hgSPB2I`, down the
whole of column A. That was `nanoid()` — twenty-one characters of mixed
case with dashes and underscores — and it had never been a decision. It was
the library's default, taken in the first hour of the project and never
revisited, because for sixty-nine versions nothing outside the app ever
read an id. The design document had been writing the Key as `ln-1q` the
whole time, which is what somebody imagines an id looks like when they have
not looked at one.

A content id is now `t_g99y4z6p` — a letter for its kind, then eight
characters from an alphabet with no `0`/`o` and no `1`/`l`/`i`, because a
key gets retyped and every removed character is a class of mistake that can
no longer be made. `t_` a paragraph, `d_` a spoken line, `c_` a choice,
`b_` a block, so column A says what the row is before the Type column
repeats it. Twelve characters at the longest, against twenty-one.

**Opening a project rewrites the ids it is carrying**, once, in the same
pass that already repairs a missing or repeated one. That breaks the
attachment between any sheet already exported and the story it came from —
which is free exactly now, and never again.

**Scene ids, entity ids and variable ids are deliberately untouched.** His
call and the right one: they are pointed at by choices, by every mention,
by every condition and by the content tree, so reshaping them is a
project-wide remap for a column nobody objected to. A scene title's Key is
still its scene's own id, so in a story whose scenes are `s01` it reads
`s01:title` and in one whose scenes came from the app it will still be
long. That is a separate decision, not an oversight.

**The headings could not be read.** Bold on a near-black fill, with no font
colour, so they inherited black and the header band was black on black. The
spec asserted the band existed and that it was frozen. It never asserted
that anybody could read it — which is the only thing the band is for, and
is now measured as a contrast ratio between the ink and the ground rather
than as the presence of a fill.

**And the rest of the formatting, while the file was open.** Rows are
banded, because seventeen columns is wider than a screen and following one
row past the edge of the window and back is what stripes have always been
for. The two columns a translator types into keep one constant colour
through that banding, which is what makes them read as a block rather than
as two more stripes. The freeze is on both axes now — the columns needed in
view while typing into Translation are Key and Ref, and they are the two
furthest from it. Chars is centred, the Read me has real headings, and the
column widths follow the shorter keys.

**Verified by opening the file rather than by reading the XML.** The
workbook was converted with LibreOffice and photographed: it opens with no
repair prompt, the header is white on slate at 14.8:1, and the Translation
column is the one warm stripe down the page.

Four tests had to change, and all four were encoding the old behaviour: two
in the choice schema that asserted a legacy id survived a migration, and
two in the id spec whose fixtures used ids no real project would now hold.
One of them came back stronger — "loading an already-current document
changes nothing" now proves the reshaping SETTLES, rather than rolling
round again on every open.

## v0.70.0 — The third door: every string a reader sees

Export has a third tab. A page to play, a script to read, and now a
spreadsheet to work from — the one the Script panel deferred on purpose
two versions ago, with its own comment saying why: a Word table of nine
hundred rows is a worse spreadsheet than a spreadsheet.

**Every string, not only the spoken ones.** Scene titles, prose, choices,
dialogue and replies, one row each. A sheet without prose cannot localise a
story, and adding prose later would renumber rows a translator has already
worked in. The Blue Hour comes out as 252 rows: 32 titles, 122 paragraphs,
70 choices, 15 dialogue lines, 13 replies.

**Three identifiers, because an id does two jobs that pull apart.**
Identity — "this is the same line I sent you last week" — requires it never
to change. Address — "scene 15, dialogue 2" — requires it to change the
moment the story does. So the Key is the app's own opaque id, the Ref is
`15.D2` and is recomputed on every export, and neither pretends to be the
other. Changing the Start Scene renumbers the whole sheet, and it should:
the initial passage really is the initial passage.

**Scene numbers come from reachability**, outward from the start along the
choices in the order a reader meets them. A scene nothing leads to gets a
U block — `U1`, `U2` — after the numbered ones, because Check Story already
reports those scenes and the sheet must not quietly imply an orphan is part
of the flow. It is still translated.

**Two files, from one save dialog, side by side.** The workbook is the
translator's document: seventeen columns, header frozen, filters on, a live
`LEN` formula so a character budget can be watched while it is spent, and
everything locked except Translation and Notes. That locking is not
security — it is removable in two clicks and meant to be — it is a guard
rail against the one accident that silently ruins a whole file, which is a
sort that shifts one column out of step with the rest.

**The CSV is written by hand, and that is the whole point of it.** On a
Turkish Windows, "Save As CSV" gives semicolons and CP1254: Unreal reads
commas and UTF-8, and the İ and the ş arrive as mojibake in a file that
opens perfectly in the application that broke it. This one is
comma-delimited, quoted, UTF-8, with no byte order mark — Unreal takes a
BOM as part of the first column's name — and newlines escaped as `\n`,
because a DataTable row cannot span lines. Six columns rather than
seventeen: every column is a struct field somebody has to declare.

**An .xlsx is a zip of XML, and this writes the XML.** A spreadsheet
library would have brought a megabyte of code and its own opinions about
types and dates to produce two sheets and one formula. The risk it trades
for is real and is the one the tests are pointed at: a hand-written
workbook does not fail by putting a wrong number in a cell, it fails by
Excel refusing to open the file — and the commonest cause is one unescaped
ampersand in a story that mentions Dogs & Daughters.

**Exporting the same story twice gives the same bytes**, so a writer can
tell a stale sheet by comparing it rather than by remembering.

**Found on the way: dialogs ran off the top of a short window.** Every one
of them is centred, so a dialog taller than the window overflows at both
ends and nothing scrolls — at a 620px window the Export dialog's own frame
started at −9px and its buttons could not be reached. Fixed on the Modal
rather than on the panel that exposed it: every dialog in the app was one
long panel away from the same fault, and none of them can see the window's
height.

**Fifteen negative controls, and three of them started out not catching
their sabotage.** Removing the XML escaping left the suite green, because
the test fixture contained no ampersand — a fixture with nothing hostile in
it cannot notice that hostility stopped being handled. Replacing the fixed
zip timestamp with `new Date()` left it green too, and that one was more
interesting: two exports a second apart match byte for byte anyway, because
a zip stores DOS time at two-second resolution. The identical-bytes check
was true and silent about the guarantee; the assertion moved to where the
guarantee lives, which is the date on the entries. And capping the dialog's
height pinned Playwright's viewport, which stopped the Welcome spec's
window resize from doing anything two specs later — a trap whose own
comment, written a dozen versions ago, warns about exactly that.

Known and unchanged: a locked choice still prints `Requires ` plus the
variable's internal name, so an identifier can reach a reader. Variables
gain an optional display name in their own small version, and the sheet
then grows a row type rather than a column.

## v0.69.0 — The ids under column A

The spreadsheet export makes a line's id the CSV's RowName. Before writing
the exporter, the id was audited against every way a writer can disturb a
line — and it did not hold. **Pressing Enter in the middle of a sentence
gave both halves the same id.** Measured with a real keypress: two
paragraphs, one id, permanently.

**`keepOnSplit: false` was declared on the attribute and had been doing
half a job for two versions.** Tiptap consults the flag in the one branch
of `splitBlock` that passes node types to `tr.split`, which is the branch
where the caret is at the END of the block. Split anywhere else and
ProseMirror's own default copies every attribute to both halves. So Enter
at the end of a paragraph was correct and Enter mid-sentence was not, which
is the worse of the two possible failures: the common case looked fine.

**Underneath it, one reason all of this survived.** Three separate pieces
of code looked after ids — an open-time pass, a live sweep, and the
reissue that runs when a scene is copied — and every one of them only ever
filled in a MISSING id. None could see a repeated one. So copy-and-paste
cloned all five id-bearing kinds, because each round-trips through a
`data-*` attribute that `parseHTML` reads straight back; and duplicating a
scene reissued the choices while leaving the prose and the Dialogue
carrying the original's. The three pieces are now one file that can see all
five kinds at once, and it repairs a repeat as well as a blank.

**Which copy keeps the id is decided by document order,** so splitting a
sentence leaves the id on the half that starts it, and an existing
translation stays attached to the opening clause rather than being
orphaned by an ordinary edit.

**A pasted line is a new line.** Ids are cleared at the paste boundary,
which is the only moment the editor can tell an arriving node from the one
it was copied from — afterwards nothing can. The cost is that cutting a
line and pasting it elsewhere reissues its id, because ProseMirror cannot
distinguish a move from a copy. That was chosen deliberately: a duplicate
id is fatal, and a moved line costs a translation memory one fuzzy match
on its own text, which is what those tools do anyway.

**None of this appeared in any test story,** because the test stories were
generated by a script rather than typed. Both real copies of The Blue Hour
were checked — 122 paragraphs, 15 dialogue lines, 70 options, not one
repeat. The file on disk was clean because nobody had written in it.

**Seven negative controls, and three of them started out not catching
their sabotage.** Two were findings about the tests. The first: breaking
the paste strip entirely left the suite green, because the live sweep
repairs a duplicate wherever it came from — so no paste inside one scene
can tell the two designs apart. What the sweep cannot do is look at a scene
that is not open; it makes a document internally consistent and says
nothing about the project. Copy a line out of scene 3, open scene 20,
paste, and two scenes claim one id forever. That is the case the strip
exists for, and it is the case now asserted. The second: the spec asked the
app's own table which attributes to look at, so deleting a row from that
table made the code stop stamping a node type and the test stop looking at
it, both at once. The spec carries its own table now — a test that asks the
code under test what to check cannot catch the code forgetting something.

Nothing about the file format changed. Opening a project written by an
earlier version heals any duplicates it is carrying, keeping the id on the
first of each pair.

## v0.68.0 — The mark takes the theme

The logo in the top bar was the one coloured object in the app that could
not follow the palette: two baked SVG files, chosen by whether the theme's
ground was light or dark. It is drawn inline now and filled with
`currentColor`, so it takes the accent the way every other coloured thing
does — and a ninth theme would cost nothing rather than a ninth decision.

**The letterform is a hole, not a shape in a second colour.** Cut with a
mask, so whatever is behind the mark shows through it: the bar's surface,
the Welcome screen's page, anything later. Painting the letter would be a
guess about what is behind it, and it would be wrong on exactly the
surfaces it was not guessed for.

**It sat 2.5px low, measured.** A 24px disc beside an 11px cap band cannot
be centred as boxes and look level — the row was aligned on boxes, so the
mark's box centre met the text's line-box centre instead of the letters.
It is on the cap band now, 0.5px out.

**And the thing he actually saw: "the top and bottom look cut off."** The
artwork inscribes its circle exactly in a 900×900 box, so the disc was
tangent to the edge of its own element. At 24px the top row of that circle
is a flat run about 6px wide, pressed against the boundary — and a tangent
reads as a cut. The viewBox carries 6% of air now; the same flat row reads
as curvature. **The nudge is a whole pixel for the same reason:** −2.5px
lands the disc on a half-pixel grid and smears it across two rows at 100%
zoom, which is the thing the nudge was supposed to fix.

**The assertions are the three complaints, not the three fixes:** the
mark's pixels are the accent in all eight themes; its optical centre is on
the cap band; and the disc does not reach the edge of its element. All
three controls caught.

**One test was rewritten rather than repaired.** v0.53.0's welcome-screen
check asked *which file* the mark loaded, and there is no file now. It
asks whether the mark moves with the palette at all, measured on its
pixels — eight themes, eight colours.

---

## v0.67.4 — The two toolbar buttons are one button

The Dialogue shipped in v0.66.1 as the outlined half of the pair, on a
"one primary per bar" argument. That is a rule about bars in general and
not about these two: they insert the two block types, a writer reaches for
them equally, and drawing one as the lesser control said the same thing
about the Dialogue that having no button at all had said.

Every value is the Choice button's now — the accent fill, the text colour
on it, the height, the radius, the padding, the type, the gap. The icon
and the word are the difference, and they are the only difference.

The parity spec reads both buttons' computed styles in all eight themes
and compares them field by field, which is the same shape as the rows and
the panels: not "this is the right colour" but "these two are the same
thing, whatever the theme makes of it."

---

## v0.67.3 — The Inspector follows a click into a reply

Reported with a screenshot: editing line 2's reply while the Inspector sat
open on line 3.

**The Inspector follows the ProseMirror caret**, and three quarters of a
Dialogue line is not content. The reply is a flat attribute — the
compromise argued in the block's own notes — so the node view draws it as a
textarea inside `contentEditable={false}`, and the after-mark, the ✕ and
the destination label are chrome. Clicking any of them moves DOM focus and
leaves the PM selection exactly where it was, so no selection event fires
and the panel goes on showing whichever line the caret was last really in.
Nothing failed to notice; nothing was asked to.

**One `pointerdown` on the line's node view** aims the Inspector at that
line, which covers all four. `pointerdown` rather than `focus` because
three of the four are not focusable, and the block id is read by resolving
the node's own position rather than passed down, the way the row's number
already is.

**The guard is not an optimisation.** Without it, every click inside an
already-targeted reply writes a new object to the store and the panel
re-renders under the writer's hands while they are typing in the field it
is re-rendering. The spec clicks the same reply three times and asserts
**zero** store writes; the control that removes the guard turns that red.

The block level never had this problem: `ChoiceBlockView` and
`DialogueBlockView` have carried a header handler for the same reason since
v0.34.1. The per-line chrome is what never got one.

---

## v0.67.2 — The whole panel, compared corner to corner

v0.67.0 matched the editor's rows. v0.67.1 matched the Inspector's rows.
Both times he found the next difference within the hour, because both
times I fixed what he pointed at instead of comparing the component. This
one went through the panel end to end first and fixed everything the
comparison turned up.

**The header.** `Dialogue` in mixed case at text weight, with a line count
where the choices panel keeps its add button, and **+ Add Line** parked at
the foot of the list. Three differences in a header of two elements. It is
the section label now, the add button sits beside it, and the count is
gone — a conversation's size is already on the block in the editor and on
its badge in the graph, and the choices panel does not count itself.

**Two controls that had been copied by hand.** The speaker select and the
appearance control were written for the choice panel and then written
again, slightly differently, inside the Dialogue's. That is how two panels
meant to be one component drift: not in a decision, but in a `<select>`
copied with a different class string. They are one component each now,
in `choiceControls.tsx`, and neither takes a choice or a line — only the
value it edits, because neither ever needed more.

**Things the Dialogue simply did not have**, all of which the choice had:
a **Style** row (a line has carried a style since v0.66.0 and both the
editor and Play Mode paint it — the panel was the one place a writer could
not reach it), **+ Create New Scene** in the destination select (a line
that leaves usually leaves for a scene that does not exist yet), and the
disabled state on **+ Add Condition / + Add Action** when the story has no
variables.

**And one thing it had twice.** An open line offered two ways to remove
itself — the ✕ in the header and a "Remove line" button at the foot. The
choice offers one.

**Two fixes that touch the Choice panel**, which the sibling rule allows
when the choice is the one that is wrong: the dragged card's ring and
shadow traced a 6px silhouette around an 8px card, and the Dialogue's
landing zone was 6px against its own 8px row. Both are 8 now.

**The spec compares the panels rather than a list of colours.** Header
metrics, the open card's padding, rule, heading style and label column,
how many remove controls a row has, and that both panels contain the same
two shared controls — asked of each panel in turn, because the Inspector
only ever shows one at a time. Three new controls, all caught: put the
mixed-case title back, change the open row's padding, take the Style row
out.

---

## v0.67.1 — The Inspector's rows, which is where he was looking

v0.67.0 made the two blocks match **inside the scene editor** and left the
Inspector alone. The Inspector is the panel he was pointing at, and there
the Dialogue row was not a choice row with different words in it — it was a
different component: a 6px card with **no fill of its own** and a filled
strip across its top, beside the choice's 8px card filled with `--bg`.
Seven differences, in eight themes.

**The missing fill was also the "transparency" during a drag.** A card
with no background has nothing to hide what is behind it; against the
panel that nearly passes, and the moment the row lifts out of flow it is
obviously see-through. Nothing about the gesture was wrong — the gesture
was the part that worked.

**The row is now the choice row**, value for value rather than by
resemblance: the card's fill, the 8px radius, the 14px title, the handle's
padding, the ✕ in the header. Its second line carries what a choice's
carries in the same slot — a choice says where it goes, a line says what
happens after it: *Stays in the conversation*, *Ends the conversation*,
*↪ The Tea Runs Out* in the accent when it leads somewhere. The row number
went with it; a choice does not number itself either, and that number was
half of what made the two lists look unrelated.

**The after-mark stays in the header**, in the place a choice leaves empty,
because it is the one fact a conversation has and a choice does not.

**The mockup came before the code**, which is the rule for anything
contested in this project and was skipped last time. Three columns — the
choice row as shipped, the Dialogue row as it was, the Dialogue row as
proposed — in all eight themes, switchable, with the drag state as its own
view. He picked the third column and the build followed it.

**The parity spec now asks the same question one panel to the right**, in
all eight themes, and separately that a row has a fill of its own — the
complaint stated as an assertion rather than the fix stated as one.

---

## v0.67.0 — The Dialogue and the Choice are siblings

Volkan's rule, in his words: the two blocks are related, like brothers.
Same palette, same principles, and only the behaviour is allowed to
differ. Three things followed from it.

**The row is the same box now.** v0.66.0 drew a Dialogue line on
hard-coded `--surface` and `--border-soft` while a choice row painted the
writer's own **Choice Style** — so the two blocks disagreed in every one of
the eight themes, and worse, a writer who restyled their choices found
their conversations had not moved with them. The line already carried a
`style` attribute and Play Mode had always honoured it; the editor simply
was not asking. It asks now, through exactly the call a choice row makes.

**The test for it does not name a colour.** A colour is a thing a theme
decides and a writer can override, so `dialogue-parity.spec` walks all
eight themes and asserts only that the two rows ARE THE SAME — fill,
border, width, radius, padding — whatever that same happens to be. Then it
restyles the choices and checks the conversation moved with them. A
hard-coded expectation would have passed on the day it was written and
said nothing afterwards.

**Lines can be dragged into order.** The gesture is not a second
implementation: the Choices panel's own drag — the one rebuilt around
"the list's layout does not change while a drag is in progress", with its
frozen geometry, its landing zone and its drop glide — moved into
`useReorderableList` and both panels use it. That is the sibling rule
applied to behaviour: if the two lists drag differently, one of them is
wrong. `reorderDialogueLines` is the twin of `reorderChoiceOptions`, down
to the safeguard that a reorder which cannot return every line it started
with does nothing at all.

**That gesture had never had a test.** It was covered at the document
level — `reorderChoiceOptions` with an array — and by eye above that. A
shared implementation with no test is one that breaks both lists at once,
so `reorder.spec` now performs a real drag with real pointer events, in
both panels, and asks the DOCUMENT what happened rather than the panel,
which is a picture of the document and could agree with itself while being
wrong.

**The replies stopped reserving a line they do not use.** His third
report, and the measurement is the whole story: a reply's height is
written in pixels, which is an answer to "how many lines does this wrap
to", and that answer expires the moment the column changes width.
Collapse a dock or widen the window and a reply that now fits on one line
kept two lines' worth of height — **33px drawn against 17px needed**. A
ResizeObserver re-measures it; a window listener would not have, because
the editor column changes width when the docks move and the window never
hears about it.

**One bug of my own, found by the suite.** The reorder hook went in below
Dialogue Properties' early return, which makes it a hook that runs on some
renders and not others — so the first time the block went away, which is
every time the writer presses Play, React tore the whole tree down and the
app went blank with no error in the console. The Dialogue's own spec
caught it one file later: `isPlaying: true`, and `#root` empty. Hooks
above the return, and a note saying why.

---

## v0.66.1 — Where a speaker's name sits, and a button for the Dialogue

Two things Volkan found within an hour of opening v0.66.0, plus one the
fix for them turned up.

**The Dialogue had no button.** It was a slash command and nothing else,
sitting next to a Choice Block that has had a filled button on the toolbar
since v0.33.0 — which said, to anyone who had not read the changelog, that
one of them was a real feature and the other was a trick. It is beside the
Choice now, outlined rather than filled: one primary per bar, and the
Choice is still what most scenes end with. The icon is a speech shape with
the lines left inside it, because a branch says *the scene splits* and this
block's whole claim is the opposite.

**The speaker chip was hung off the baseline.** His word was
"misalignment" and he was right, but the code was not obviously wrong: the
chip's own text was exactly on the line's baseline, to the pixel. That is
the correct answer to the wrong question. **A pill is not a word.** What
the eye lines up is the box against the band the letters occupy — cap
height down to baseline — and a box whose *text* is baselined hangs below
the line by its descender space and its padding. Measured at 16px prose:
the pill fell **5.8px below the baseline** and its centre sat **1.63px
under** the centre of the cap band.

`vertical-align: middle` does not fix this, which is worth recording
because it is the obvious thing to try: measured, it moved the pill
**0.05px**, since it aligns to the parent's x-height midpoint rather than
to any optical centre. The fix is a shorter box and a nudge in `em` so it
scales with whatever the writer sets the prose to. Now **0.24px** off
centre, and it dips 3px rather than 5.8.

**The reply's name was on a hand-picked padding** — `pt-[3px]`, chosen by
eye at one font size — so it sat below the words it introduces. It cannot
be fixed with `align-items: baseline` either: a textarea reports its
*bottom edge* as its baseline, so a two-line reply would drag the name
down with it. Both sides get the same line box instead, and the smaller
type centres itself in it. 0.5px apart now.

**And while photographing that fix: a reply that could not be seen.** The
textarea grows to its content, and the code that grew it was a ref
callback — which is the one place it cannot work, because ProseMirror
builds a node view's DOM *before* putting it in the document. The callback
measured `scrollHeight` on a detached element, got 0, wrote `height: 0px`,
and nothing ever recomputed it. The reply was in the file and in the
field's value the whole time. Measured height on a freshly built block:
**zero**. It is a layout effect now, re-run when the reply changes, and it
refuses to write a height of nought.

**Five new negative controls**, and one of them had to be rewritten twice
before it caught anything — removing the auto-grow effect still left the
field tall enough to pass, because the assertion had been written as "not
zero" and a CSS floor satisfies that. The reply in the spec is long enough
to wrap now, and the assertion is that you can read all of it.

---

## v0.66.0 — The Dialogue

A conversation that happens on the page instead of turning it. Four
drawings were made (board M); M2 won, and what shipped is M2 with one
question answered that the drawings did not cover.

**What was missing:** a choice block is a door. Every option leads
somewhere, and asking a bartender three things in a row meant three scenes
that exist only to be left. Writers were making scenes as a workaround for
not having a conversation, and the Story Graph filled with nodes that
weren't places.

**Three rules, and they are the whole feature:**

1. **Said is spent.** A line said leaves the list, unless it is marked as
   one that can be asked again. This is what makes a conversation feel like
   one: the list shortens as you talk.
2. **Every line has an after** — *stay*, *end*, or *leave*. Stay is the
   default and the point. End closes the conversation where it stands.
   Leave is the old behaviour, a door, and it is the only one of the three
   that draws a wire in the Story Graph, because it is the only one that
   goes anywhere.
3. **The page waits.** Anything written below an open conversation is not
   drawn until the conversation closes. This is the rule his question was
   about — *what if the writer wants the rest of the text to render after?*
   — and the answer is that they always do, so it isn't a setting. Prose
   after a Dialogue reads as what happens once you stop talking, which is
   what a writer means by putting it there.

**A conversation is not remembered between visits, on purpose.** Leaving
the scene and coming back starts it fresh. The alternative — topics
exhausted for the rest of the story — is already available with a variable
and a condition, which is what this block is sugar for; making it the
default would mean persisting a set of line ids in the save file to buy a
behaviour half of all conversations don't want.

**Rule 3 cannot live in the block.** A block cannot decide what is drawn
after it. So it lives in the runtime — twice, because there are two
runtimes: React in the app, and plain JavaScript in the exported page,
which has no framework and no network. **That second implementation is the
honest risk in this feature,** and it's why most of the new negative
controls break the *export* rather than the app. A control that only broke
the app would have left the riskier half untested while looking thorough.

**The spec found two bugs, both of them the same bug in different
clothes** — state that survived when it shouldn't and state that died when
it shouldn't:

- *Restart left the conversation exhausted.* The reset effect was keyed on
  the scene id, and restarting a story that begins in that scene doesn't
  change the scene id. There is now a `playToken` that a restart bumps, so
  "the same scene again" and "this scene, again from the top" are
  distinguishable.
- *The exported page wiped the conversation it had just added to.* The
  reset ran inside the scene render, which in a single-page export runs on
  every click. Guarded on the scene actually having changed.

**One control came back green and that was a finding about the test.** The
sabotage aimed at "a line is an edge only if it leaves" — and nothing
asserted on the Story Graph badge, so nothing noticed. The badge now has
its own assertion (`◆ 4 in-page · 1 exit`) rather than the control being
retired, which is the third time this project has chosen that way round.

**Also:** Check Story gained two warnings — a conversation nothing can end
(the reader would be held there forever) and a line whose condition can
never be met. Script Export prints a conversation as its own third kind of
block, beside prose and choices, and says in words what happens after a
line that ends one. Every paragraph now carries a stable id, stamped in
while this schema change was open — that is what unblocks the spreadsheet
export, which is the next thing.

---

## v0.65.0 — The choice editor says what a choice does

I2, finally applied where it was always meant to go, plus the page-density
fix v0.64.0 earned by being looked at.

**What was there:** six labelled fields at one weight — Display Text, Who
Says It, Appearance, Destination, Conditions, Actions — stacked in a 320px
column, inside an accordion, inside a list of accordions. The scene panel
got its headings in v0.59.0; this did not.

**Three groupings were drawn first** (board L, at the panel's real width,
with real choices out of The Blue Hour), and the one chosen is not the
most explicit. **The grouping was never the problem.** The problem was
that a choice with nothing set looked exactly as complicated as a choice
with a locked condition and two effects — and most choices have nothing
set. Four headings would have made that worse by adding a heading and a
divider to sections that are empty.

**So an unset rule is a sentence.** *Shown always.* *Changes nothing.*
One grey line with the way to change it beside it, instead of a heading
over an empty control. Those are facts about the choice, and they are
exactly the two facts a writer would otherwise open two sections to
confirm. It is the rule the status bar already follows when it counts
notes only if there are notes.

**Three headings, his words:** **The Line**, **Shown**, **Changes** — and
a heading only appears once it has something under it. Inside The Line the
labels moved beside their controls rather than above them: three stacked
label-over-control pairs cost six rows of height to say three words, in a
panel whose whole problem was height.

**The closed row keeps its chips**, his call. They are the only way to
read a block of six choices without opening six.

**And the script stopped starting a new page for almost every scene.**
v0.64.0 kept any scene of seven blocks or fewer whole, which in practice
meant nearly all of them — so 3,300 words printed as 29 pages, most of
them half empty. The threshold is three now: it catches only what it was
for, a scene of two lines and a choice block that would look absurd split.
The same story is 22 pages, and **13 of them carry two scenes or more**,
which is the assertion that replaced counting pages — a page count is
brittle, and "do scenes share a page" is the thing that actually changed.

The finer rules do the work his request was about and are untouched: a
heading is never last on a page, a cue is never parted from its line, a
choice block is never split.

**Two things the tests found about themselves.** The spec first built its
choice block straight into the store — but the Inspector patches a choice
through the mounted editor, so every read passed and every write silently
did nothing. And `[data-option-id]` matches the option's node view in the
editor as well as its row in the Inspector, so the unscoped selector
handed back the editor's copy, whose first button is the one that DELETES
the option: the spec removed the choice it was about to read. Both now
state themselves — the spec checks the editor is holding the block before
it asserts anything, and every query is scoped to the panel.

Six negative controls, all caught; one new spec (17 checks). 704 tests.

---

## v0.64.0 — The story, on paper

A script is linear. A branching story is not. This is the first of the two
honest ways to print one — the second, a proper spreadsheet for
localisation and VO, is a separate feature with a separate file type and is
committed to rather than cut.

**Two layouts, two formats, drawn before any of it was written** (board K,
rendered from the real fixture rather than from lorem ipsum, because the
question was about where conditions and locked choices land on a page and
lorem ipsum never locks a choice). **Screenplay** — slug lines, centred
cues, indented dialogue — for handing to a reader. **Production script** —
every line numbered `22.3`, `26.C1`, speakers in their own column,
conditions on their own rows — for handing to anyone who has to do
something with it. Each writes **PDF or .docx**.

**One model, two renderers.** The project is walked into a
`ScriptDocument` once and nothing downstream looks at a Tiptap document
again. Four ways to get the same story onto a page is four chances for
them to disagree, and a PDF and a Word file that differ by one line is the
kind of bug nobody finds until somebody records the wrong take. Even the
*wording* of a condition is shared: "locked unless resolve is at least 3"
is composed in one place, so the two files cannot phrase it differently.

**The order is the Content tree**, his call — chapters top to bottom, each
starting a fresh page. A walk of the graph reads closer to play order right
up until the first loop, and a story with loops has no correct linear
order, only a rule. The tree is a rule the writer can see and change, and
it has the property a script needs most: export twice, get the same
document. Scenes the tree does not mention are printed at the end under
their own heading rather than dropped.

**The page rules are the feature.** His words asking for it: *"some
branches could go off the page, make it seem organized regarding the pages,
don't wanna see it clutter in the page ends."* So a chapter always starts a
page; a scene short enough to fit is never split; a heading or a cue can
never be the last thing on a page; a choice block and a gated passage are
atomic. Word has no `break-inside`, so every one of those had to be rebuilt
out of `keepNext` and `keepLines` — which is why "is this scene short
enough to keep whole" is decided in the model rather than in the CSS: the
renderer that cannot express the rule still has to obey it.

**The PDF is printed, not generated.** An offscreen window loads the page
and Chromium's own paged-media engine decides the breaks. Writing a PDF by
hand with a library would mean re-implementing pagination, badly, in the
one place the writer will notice it.

**Hidden choices print.** A locked choice is shown to the player, so it
obviously prints. A hidden one the player never sees — but a translator
still has to translate it and an actor still has to record it, and leaving
lines out of a script is how lines go unrecorded. It prints marked.

### Three false greens, and what they cost to find

**The page-end assertions could not fail.** `pdftotext` returns the running
footer like any other text, so "the last line on the page" was always
"Blue screenplay full   7". Four assertions about what a page may end on
were describing the rules rather than testing them, and the two negative
controls aimed at them came back green.

**The real story was too well behaved to test the rules.** Every scene in
the fixture is short enough that the whole scene is wrapped as one
unbreakable block, which quietly subsumes the finer rules. A 40-scene
stress script had to be built inside the spec, with scenes deliberately
past that threshold.

**And the rules are now measured against a control**, the way a drug is:
the same script is printed twice, once with the page rules and once with
them neutered, and the difference is the assertion. The control render
states its own precondition — without the rules it splits seventeen choice
blocks, and if it ever splits none the spec says so rather than passing.

One control was **retired with its measurement**: printed through this same
path, a 17-page document of 40 headings strands one without
`break-after: avoid` and none with it, so the rule is real — but one in
seventeen pages is too rare for a suite to see reliably. A control that
comes back green because the event is rare is worse than no control,
because it reads as proof.

**And a bug the stress script found:** `break-after: avoid` keeps a heading
with what follows it and says nothing about a break *inside* it, so a page
could end between a slug line and its scene number — two halves of one
heading, split across a page.

Six negative controls, all caught; one new spec (29 checks). 686 tests.

---

## v0.63.0 — The installer wears the badge, and the app admits its version

Small things, all of them found by looking at the shipped product rather
than at the code.

**The setup wizard's sidebar is the badge now.** The finish page and the
whole uninstaller were still showing NSIS's stock blue graphic, which is
the last thing a stranger sees on the way in and on the way out.
`installerSidebar.bmp` and `uninstallerSidebar.bmp`, 164×314, straight
from the badge artwork — a separate image from the app icon, which is why
the wizard's header already looked right while its sidebar did not.

**The "who is this for?" page is gone.** Scriare installs per-user and
cannot do anything else, so that page offered a greyed-out option beside
the only real one — a page whose every control is already decided costs a
click to agree with itself. It also carried a wart nothing else could fix:
electron-builder appends the words "(must run as admin)" to the disabled
option with a literal `SendMessage` rather than through a translated
string, so on a Turkish Windows the page read as Turkish with one English
fragment inside it. Skipping the page removes the fragment along with the
page, through electron-builder's own `customInstallMode` hook rather than
a patch of its template.

**The app will now tell you which build it is.** Until now the answer
lived in the setup wizard, in Apps & features and in `package.json` —
three places a writer does not look — which is fine right up until
somebody says "the graph jumps when I drag a node" and the only useful
reply is "which version?". It sits beside the wordmark on the Welcome
screen, at the size of a footnote. Not in the status bar: that bar carries
the three things a writer glances down for *while writing*, and a build
number is something you go and look up once, on purpose.

**It copies more than it shows.** The visible tag is the number, because
that is what a writer can read; clicking it puts `Scriare 0.63.0 · win32
x64 · Electron … · Chromium …` on the clipboard, because that is what a
bug report wants and nobody is going to type it out. The line is composed
and copied in the main process — a renderer channel that can put arbitrary
text on somebody's clipboard is a wider door than this needs.

**Asked for, not baked in.** The number comes from `app.getVersion()` over
IPC rather than a constant compiled into the renderer, for the same reason
the boot timings live in `shared/`: two copies of a number are two
numbers, and the one the app prints has to be the one electron-builder
stamped on the file. The spec proves it by making the main process answer
`1.2.3-probe` and demanding the screen follow.

**Which immediately caught something.** Written the obvious way, the test
compared what the screen said against what the app said and passed — while
both were `"0.0"`. The suite launched Electron by handing it
`out/main/index.js`, a file, and an app started from a file has no
`package.json` to read, so `app.getVersion()` had been quietly answering
Electron's own default for twelve versions. Nothing noticed because
nothing asked. The suite now starts the app from the project directory,
the way dev and the packaged app both do, and there is an assertion that a
version has to *look* like one — a screen faithfully printing a fallback
is the exact failure a version display exists to prevent.

**And one blind spot in the negative controls.** Some controls wrap a line
rather than replace it, which leaves the original text in place — so the
pre-flight's "the source still contains that line, fine" said fine about a
file that was currently sabotaged. Two interrupted runs had left an
off-palette background in `ToastHost.tsx`, the pre-flight cleared it
twice, and the next full suite failed in `themes.spec` with a colour
nobody had written. A wrapping control is now recognised by its `to`, and
`--restore` peels off every layer instead of one.

Also: one stale control re-aimed at where its behaviour moved in v0.58.1,
and the About panel's copyright matched to `package.json`.

Five negative controls, all caught; one new spec (9 checks).

---

## v0.62.0 — The app opens on the screen you are going to

Reported with two screenshots: opening a `.scriare` flashed the empty
"no stories yet" Welcome before the story appeared, and so did an ordinary
launch before the shelf of stories arrived.

**One bug, twice.** The renderer painted its default state while the
answers were still coming over IPC — is a story waiting from a
double-click, and what is in Recent Projects — and the default state is
the one screen that tells a returning writer they have nothing.

**So the app works out what to draw before it draws anything.** A boot
phase, in one place instead of three components: ask for a pending story
and open it, or load the recent list, and only then let the shell render.
Until that finishes it shows a splash — the app's own ground, the
wordmark, and a line that travels rather than a spinner, because the app
has no other spinner and one control that spins would be the only thing in
Scriare that does.

**Most launches will never show it.** The window is held back for 350ms
while the renderer decides, so a fast boot arrives already showing the
story or the shelf and the splash is never seen. If the boot outlasts the
grace the window appears with the splash in it — because an app that does
nothing visible for half a second reads as an app that failed — and the
splash then stays at least 220ms, or a boot finishing at 360ms would flash
for ten milliseconds, which is the same bug in a different costume. **The
grace is also the fallback:** the window is shown when it elapses whether
or not the renderer reported, so a renderer that never reports cannot
leave an invisible app behind. Both numbers live in `shared/boot.ts`,
because a disagreement between the two sides is exactly the flicker this
removes.

**The launch path has one asker now.** The main process clears the pending
story as it hands it over, so `useOpenFromDisk` gave that route up and
keeps only the running-app one. Two askers would mean one of them gets a
story and the other gets null, and which one is a race.

**A flash cannot be tested by looking afterwards** — by then the wrong
screen has been and gone. The spec installs a recorder before the page's
own scripts run, watches every mutation, and asks what the app SHOWED:
`["booting", "welcome:stories"]` on an ordinary launch, `["booting",
"editor"]` when a story is waiting. The first version of that recorder
observed `document.documentElement`, which is null at document-start, so
`observe()` threw and it recorded nothing at all — it watches `document`.

**And the machine was too fast to catch its own bug.** The control for
"a boot that does not wait for the recent list" came back green, because
the list returns in about a millisecond here and the race never happened.
The spec now wraps the real handler in a 400ms delay — a large recent file
on a synced disk — and runs the whole boot again against it. The control
is caught, and the app is checked on the machine it will actually be slow
on rather than the one it was written on.

Four more negative controls, all caught; one new spec (9 checks).

---

## v0.61.0 — Double-clicking a story

The installer, and the half of it that is not configuration.

**Packaging.** electron-builder, a Windows NSIS installer and a portable
`.exe` beside it, built from the badge artwork into a proper multi-size
`.ico` (16 through 256). **Per-user, assisted, no elevation** — checked
against the rival first: Twine's own documentation says its installer
"will put Twine in your Program Files folder", which means a UAC prompt.
The reasoning for going the other way is that Twine is a decade old with a
known name and this is an unsigned executable from a stranger: machine-wide
would show a first-time reader *two* frightening dialogs instead of one,
and per-user installs on a locked-down work or university machine, which is
exactly where a studio lead might try it. Arcweave sidesteps the question
entirely by being a website.

**An association nobody answers is a lie.** Registering `.scriare` changes
the icon; what makes it worth anything is that the app then opens the file.
Windows launches the app with the path on its command line, and when a copy
is already running it launches a SECOND copy with that path rather than
telling the first. Both are handled now: a single-instance lock, a
`second-instance` listener that brings the window forward and hands over
the path, the macOS `open-file` event registered before `whenReady` where
it has to be, and a launch-time path the renderer asks for once when it is
ready to act on it.

**The rule that reads a command line lives in `shared/`** and is a pure
function, because both the main process and the spec need the same answer
and a second copy would be a second set of rules. It scans from the END
(a portable build sits in a folder that may hold a story of its own),
skips anything starting with `-` (Chromium passes switches, and one of them
will eventually end in something that looks like a path), and never
considers `argv[0]`, whatever the executable is called.

**The story already open is closed the way every close closes it** —
`closeProject()`, which flushes what autosave had not written yet. Not a
new path but the same one, because a second way to put a project down is a
second way to lose the last second and a half of it (v0.49.0). One request
is refused: an unanswered save conflict, where flushing is impossible by
definition and closing would discard everything written since. The writer
is told why, because they just double-clicked something and nothing
happened.

**The suite caught a real bug in this, and it was the same bug as v0.53.1.**
The handler took `BrowserWindow.getAllWindows()[0]`, which is correct
whenever one window exists — and the export spec opens a second window to
read an exported story, so from then on index 0 was the wrong one and the
double-click went to a page with no renderer to hear it. It reads the
window the app itself made. **The spec now opens a second window on
purpose**, so it fails on its own rather than depending on the order the
suite runs in.

**What could not be tested here:** the installer itself. Building a Windows
target needs Windows or wine; on this machine electron-builder packages the
app and then stops at the signing step. So the argv rule, the lock, the
handler and the renderer's side are covered by the spec, and the artifact —
that it installs, that the Start-menu entry works, that double-clicking a
`.scriare` really does open it, and exactly what SmartScreen says — is
verified by hand on Windows.

Eight more negative controls, all caught; one new spec (13 checks).

---

## v0.60.1 — The documents catch up

No code. The four documents a stranger actually reads had drifted, and one
of them was selling the app short.

**The README was thirteen versions stale.** It said *"Not yet built:
Export (the button is visible and disabled on purpose)"* — Export shipped
in v0.48.0 — and *"344 automated tests"*, which is now 626 plus 131
negative controls. The front door of a portfolio piece was telling visitors
the app could not do the thing that is its front door.

It now also describes what it gained since v0.47.0: the export and its two
reading grounds, Play Mode on those grounds, Notes, and the pick-time
colour reading. The **negative controls get a paragraph of their own**,
including the part worth admitting — twice in the last week a control
failed to catch its sabotage, and each time that was a finding about the
test rather than the app.

**The tagline is settled.** The Welcome screen has said *"Write stories,
not syntax."* since v0.53.0 and the README never carried the line at all.
It leads with it now, and the project brief does too.

**The case study's "what's unresolved" list was lying in the app's
favour.** It opened with "Export doesn't exist". That item is gone;
the installer and the empty-colour-band finding took its place — the latter
being the honest limit of v0.58.0: no colour clears 4.5:1 on both grounds,
the best any single literal colour manages is about 4.16:1, and the app can
turn that surprise into a decision but cannot offer a colour that works.

**`docs/architecture-plan.md` is frozen rather than rewritten.** It carries
a header saying so. It was the Sprint 1–8 planning document; its module
boundaries and its "Known pitfalls" section are still cited by code
comments, and its "next candidates" list still proposes Variables, an
entities editor and electron-builder as future work — two of which shipped
long ago. Rewriting nine hundred lines of superseded planning would produce
a fourth document worse than the three that replaced it: the roadmap for
what is next, the changelog for what each release decided, the case study
for what the build taught.

The per-version reports in `docs/` are left exactly as they are. They are
records of what was true in v0.48, v0.50, v0.51 and v0.53, and a record
that gets updated is not a record.

---

## v0.60.0 — Notes

A note is the writer's own page: **it can mention the story, and the story
can never mention it.** That one asymmetry is the whole definition, and
everything else about a note — its page, its rename, its drag, its search,
its backlinks — is what being an entity has meant since v0.35.0.

**Which is why this is small.** `ContentCategory` has included `"notes"`
since the file format was written, and `entities.ts` said in its own
header that Notes were expected to arrive as a further KIND rather than a
new system. Five of the six exclusions were already true before a line was
written: a note cannot be a speaker (`canSpeak` has been character-only
since v0.37.1), cannot reach the export (built from scenes; no entity page
ships), cannot touch the word count or Check Story (both walk scenes), and
is found by search (which already walked entity pages — deliberately: a
note you cannot find again is a note you stop writing).

**The one exclusion that needed writing is the `@` menu.** It filters on
`isMentionable(entity)` rather than on `kind !== "note"` at the call site,
because the next kind will have to answer the same question and a rule
spelled out twice is a rule remembered once. The filter sits at the
SOURCE list, so nothing downstream — matching, best-name, the menu's
keyboard handling — can offer one by accident.

**"Appears in" turns around into "Points at".** A character's page lists
where she is mentioned. A note is never mentioned, so that list would be
empty for as long as the note existed, and a permanently empty section is
worse than none. It shows what the note points AT instead: the same walk
read backwards, counted once per thing named rather than once per mention,
because a note that says "Yseide" four times has one relationship with
Yseide. It also makes a note a place you navigate FROM.

**And a note has no aliases.** An alias exists for exactly one job —
matching what a writer types after an `@`. On a note it is a control for
something that cannot happen, and a field that does nothing teaches a
writer to distrust the ones that do.

**The placeholder mechanism is deleted, not extended.** Assets was cut in
v0.59.0 and Notes was the only thing left using it, so the Content Browser
ends up with LESS machinery than it had: three kinds, one list, one shape.
The status bar counts notes only when there are any — the same restraint
as "goes nowhere" in the scene panel: a writer who keeps no notes should
not be told twice a day that they have none.

**One conditional was a bug waiting for a third kind.** `kind ===
"character" ? "character" : "location"` appeared in two places, and every
note would have been drawn with a location's pin. There is one
`ENTITY_ICON` table now. The `@` menu keeps its two-way version, with a
comment saying why it is correct by construction: a note can never appear
in that menu.

**Two tests were re-aimed rather than deleted.** v0.59.0 checked that
+ New could make "all four things the tree holds" — it is five now, and the
claim is that ONE menu makes everything the tree holds, so the check grows
with the tree. And the placeholder's "says what it is for, not when it is
coming" moved to the category's own empty state, which is where that rule
now lives; its negative control moved with it.

**A spec crash, found by a control.** The check for "+ New can make a
note" clicked the menu item without checking it existed, so sabotaging the
item CRASHED the spec instead of failing it — and a crash tells a negative
control nothing. It reports now.

Seven more negative controls, all caught; one new spec (16 checks).

---

## v0.59.0 — The panel you are actually looking at

Two surfaces the v0.56.0 kit never reached, measured before anything was
drawn: `InspectorPanel.tsx` is 1,999 lines — the largest file in the app —
with nine distinct radius-plus-padding spellings, five spellings of a
label and **zero imports from the kit written for exactly this**.

**But the drift was not the finding.** All 1,999 of those lines went into
the state a writer is in for a few seconds at a time — a Choice Block
selected. The state they are in for HOURS is a scene selected, and it
showed a checkbox, a read-only list of the choices already visible in the
document three inches to the left, and a sentence explaining that the
panel does something else when you click elsewhere.

**So the scene panel now names the scene and says three things about it.**
Words, choices, and how many of those choices go nowhere. None of it is
new data: words is the status bar's own count, choices is the list below
it, and "goes nowhere" is what Check Story would tell you — if you thought
to run it. Naming the scene also settles a quieter problem: the panel
never said which of its two states you were looking at, and "Choices" and
"Outgoing Choices" are not two different enough words for a full editor
and a read-only list.

**There were two word counts.** `StatusBar.tsx` walked text nodes;
`storyCheck.ts` counts mention labels too, because a mention has no text
of its own. So a scene with three characters mentioned in it was reported
three words short in the status bar and correctly in Check Story — same
scene, same screen. One implementation now, exported and read by both, and
the spec asserts the two agree. Same rule as the reading grounds in
v0.57.0 and the contrast check in v0.58.0.

**A deleted destination is no longer called one nobody linked.** "Not
linked yet" used to cover both, and they are different repairs — Check
Story has named them `unlinked-choice` and `broken-link` since v0.36.0.
The unlinked case keeps the words the Choice Block in the document already
uses rather than inventing a fresh phrase for the same state, and both are
painted in `--warning` rather than told by wording alone, which is
v0.50.0's rule arriving somewhere new.

**One place to make a new thing.** It was two: "+ Scene" and "+ Group" in
the header, and a "+" that appeared on the Characters and Locations rows —
so where the button was depended on what you were making, and the header
grew a button per content type as the app gained them. One **+ New** menu
now offers all four, built from the same component the right-click menu
uses, and it opens the section a new character lands in, which the old "+"
did on its way.

**Assets is cut. Notes stays.** A section for a feature that will not be
built is furniture a stranger opens and finds empty — the north star
counts that as a defect rather than a gap. Notes is work not yet written
rather than work that will never be, so it keeps its place and now says
what it is FOR instead of "Coming soon.", which tells a writer when it
arrives and nothing about whether they want it.

**And one test was re-aimed rather than deleted.** v0.45.0's elevation
check watched "+ Scene" to prove a ghost button stays flat; its
replacement draws the border token, and index.css is explicit that
anything drawing that border is a made object and gets the lift — so the
button rising is the rule working, not the bug returning. The check now
probes one control of each kind against the real stylesheet, which is what
it was always claiming.

**Not done, on purpose:** the choice editor's own layout. It is drawn
(I2 on the design canvas, four headings — Text, Destination, Conditions,
Actions) and it is still the wrong thing to build before the installer:
the largest file in the app, rewritten for no new capability, before
anyone outside the project has judged it.

Eight more negative controls, all caught; one new spec (13 checks).

---

## v0.58.1 — The reading moves to the bottom of the page

v0.58.0 drew it directly under the colour control, which is the obvious
place and the one wrong place: that is where the browser opens the colour
picker. So the reading sat **behind the picker** for the whole of the
pick and only came out once the writer had already chosen — which is the
"reports instead of prevents" failure the feature exists to avoid.
Reported with a screenshot of the picker sitting on top of it.

**It is now drawn in the writing pane's bottom corner** — out of the
picker's way wherever the picker opens, and the corner the app already
uses for a floating instrument (the Variable Readout sits in the same one
during Play). Visible the whole time the writer is dragging.

**Which meant the pane has to draw it, not the toolbar** — a child cannot
render into its parent's corner — so the subject travels through
`uiStore`, which exists for exactly this shape of problem.

**And that exposed a second bug.** The subject was being captured inside
the colour input's own event handler, where it is always one frame stale,
because every commit on this bar is throttled to one a frame. On the FIRST
event of a pick that value is the colour the writer had *before* they
started — so the panel opened every pick by reporting "follows it" and
"Reads on both grounds" about a colour nobody had chosen yet. It is read
from the editor on each render now. Both have controls.

The placement is asserted rather than described: the spec measures that
the panel is not inside the control, is in the bottom half of the pane and
is pinned to its bottom edge. Nothing here can measure a browser popup, so
what is checked is the design, at whatever window size the suite runs.

Two more negative controls, both caught.

---

## v0.58.0 — How it reads, at the moment you pick

A colour is chosen while looking at one page — whichever of the eight
themes the writer works in — and lands on one of two, chosen by the
reader. Nothing in the app said so until the export dialog, which may be
weeks later.

**The measurement that decided what the fix could be.** `#7a1f1f`, a dark
red picked on a light theme, is 9.54:1 on Paper and **1.82:1 on Night**.
`#bcd6f0`, a pale blue picked in Dark, is 12.46:1 on Night and **1.39:1
on Paper**. And the set of colours that clear 4.5:1 on *both* grounds is
**empty**: the best any single literal colour can manage is about 4.16:1,
just under the line. So "warn them and let them choose a safer colour" is
advice that sometimes has no answer, and this panel does not pretend
otherwise. What it does is turn a surprise at export time into a decision
at pick time.

**The native colour dialog is untouched.** Drawn three ways first. Owning
the picker would have bought a swatch list and cost the eyedropper, the OS
palette and every colour the writer used in every other app that week —
so `<input type="color">` stays exactly as it was, first press still opens
Windows' own dialog, no extra click, and the reading appears underneath
it. That input fires on every pixel of a drag and the toolbar has thrown
those events into a one-per-frame throttle since v0.33.0, so the readings
follow the drag for free. The panel stays after the dialog closes, because
it cannot depend on being seen during it: Windows places that dialog where
it likes and may sit over the toolbar.

**Three controls, one component.** Text colour, highlight and a choice's
fill are all "a colour that has to survive two grounds", so they share
one panel rather than three near-copies — v0.56.0's lesson about the
button. What each one is measured against differs and the differences are
the point: ink is measured on the page, a highlight is measured as the
ground's own text ON it, and a choice's fill is measured as the thing its
label has to be legible against. The border is deliberately left
unmeasured: it carries no text and the export enforces no threshold on
it, and inventing one here would be a second rule to disagree with the
first.

**The numbers come from the export's own function.** `readColorOnGrounds`
lives beside `checkStoryContrast` and shares its parsing, compositing and
threshold, so the number in the picker and the number in the export
warning cannot disagree. The spec does not ask the app what the ratio is:
the three expected values were computed independently and written down,
because a test that reads a number out of the app and checks the app
printed it is a test of nothing.

**It says what the number means.** "1.8:1" is nothing to a narrative
designer; "Nearly invisible on Night" is everything. Graded rather than
binary, because 4.4:1 and 1.1:1 are not the same news.

**And it does not replace the notice it sits beside.** Picking a colour on
a Choice Style that still follows the theme has raised an undoable notice
since v0.55.0. The panel answers a different question — how it reads on
each ground — and a control asserts the notice still fires, because a new
thing quietly swallowing an old one is how a fix becomes a regression.

The previews are marked `data-content-colour`: Night must look like Night
in all eight themes, so those are literal values, and the palette audit
skips them the way it skips the toolbar's own swatch.

Eight more negative controls, all caught; one new spec (14 checks).

---

## v0.57.0 — Play Mode reads on the reader's ground

Since v0.48.0 the export has refused to ship the writer's theme, on a
stated principle: **a theme is chrome and a reading ground is content.**
Eight themes tune a room full of panels and borders; the two reading
grounds tune one column of prose for a stranger on a phone. Play Mode
shipped in v0.8.0 and did the thing the export refuses to do — it wore
whichever theme the writer happened to be in. Nobody decided that; the
two features were written twenty versions apart and never met.

**Measured before it was fixed.** With the app in Phosphor, Play painted
`--page` at `oklch(15% 0.016 150)` — the theme's own value, terminal
green — and `--accent` at `oklch(82% 0.17 145)`. A writer rehearsed their
story in green and then exported something they had never seen.

**Play now reads on Night or Paper, with the same switch the reader
gets.** One button in the Play bar, labelled with the ground you would
move to, with the same accessible name the exported page's bar uses. The
choice is remembered on this machine, exactly as the reader's choice is
remembered in their browser: press Play tomorrow and you are on the
ground you were reading on.

**This breaks a promise on purpose.** Play Mode has said since v0.6.2
that it reads the way you wrote it — same column, same typography. That
was right when there was no export and wrong the day there was one. Play
answers *what will my reader see*, not *what does my draft look like*.
The column and the typography are unchanged; only the ground is.

**One table, two renderers.** The grounds are generated from
`GROUND_TOKENS` — the same constant the exported stylesheet is built from
— rather than copied into the app's CSS, because two implementations of
one look is the pair that always drifts, and the only defence is that
there is one table and both read it. The spec asserts token for token
against that table, read out of the running app rather than restated in
the test.

**Five tokens a reading ground has no opinion about.** An exported page
has no raised panel and no hover state, so a ground defines neither.
Play has both, so `--surface`, `--surface-translucent`, `--shadow-raised`,
`--accent-text-on` and `--accent-hover` are derived from the ground
rather than left to fall through to the theme — which would have been the
same leak through a back door, visible as the Restart button's label in a
dark theme's ink on a Paper page. `--accent-text-on: var(--page)` is not
a guess: it is what the exported page already paints on an accent fill.

**And a highlight is no longer the browser's yellow.** Tiptap's Highlight
mark renders in the user agent's own colour unless something says
otherwise. The export says otherwise; Play did not, so a highlighted line
was the one piece of a story that looked different in the rehearsal and
in the finished file.

**The ground stays inside Play.** The editor and graph are only CSS-hidden
underneath while playing, so a ground scoped one selector too wide would
repaint the room behind the page. That is asserted while Play is on
screen — the only moment an escaped ground is visible, since the style
block leaves with the runtime — and the negative control that widens the
selector is caught there.

**The audit found one more thing on its first run.** The themes walk now
measures the Play surface against the GROUND rather than against the
theme — a stronger check than before, since the ground is deliberately
not in any theme's palette — and it immediately reported five elements
per theme still painted in the writer's ink. Redefining `--text` on the
Play surface does not change the `color` that `body` already resolved
from it, so every container inside Play was inheriting the editor's text
colour. Nothing visible was wrong today, because each piece of text
happens to set its own colour; that is the kind of luck that stops
holding the next time someone adds a line.

Nine more negative controls, all caught; one new spec (14 checks).

---

## v0.56.0 — The button that was never written

The app's oldest visuals were found by measuring rather than by looking:
every component's own comments record the version its visuals were last
revised in, and six mention none at all. What that turned up was not a
taste problem.

**`common/` held a Modal, a toast host, a dialog back-link and a whole
icon set — and no button.** So every dialog re-typed its own Done and its
own Cancel from memory, and the primary action existed in nine spellings:
`px-3 py-1.5 text-sm` six times, `px-3.5 py-1.5` twice, plus `px-3 py-2`,
`px-4 py-2`, `px-5 py-3`, and one at `text-xs`. Nobody can name a
two-pixel disagreement when they look at an app, and it is most of why
the older dialogs felt unsettled beside the newer ones. Downstream of the
same absence: 19 distinct rounded-class strings in the Inspector, 10 in
the Content Browser, 9 in the Variable Manager.

**The dialog title was written four ways.** The serif italic in five
dialogs, `text-base font-semibold` in three, and `text-sm font-semibold`
in exactly one — New Project, the first dialog a new writer ever sees.
That file's own comment gives it away: Sprint 8D moved it onto the shared
`<Modal>` because it had a hand-rolled backdrop, and never looked at its
type.

**`Button`, `Field` and `DialogHeader` now exist, and they invent
nothing.** The default size is `px-3 py-1.5 text-sm` — the spelling six
places already used. Every colour is the token that was already there.
This is the language v0.40.0 and v0.44.0 chose, written down once instead
of retyped forty times. `intent` says what a button MEANS rather than what
it looks like, which is what makes "danger" survive a palette change when
`text-red-500` would not — the mistake v0.46.0 had to go and find in Check
Story.

**Two variants drawn in the mockups are not in the code.** An outlined
danger button, because the confirm dialog's filled one was already right
and nothing needed the other; and an `lg` size, drawn for the Welcome
hero's Continue, which turned out to be a `<span>` inside a larger button
— a button inside a button is invalid markup, so the size had no caller.
A variant nothing uses is a decision made in advance of the question.

**The Variable Manager was the oldest surface anyone will actually see.**
No version note, no section labels (the only manager without them), a
delete drawn as a bare ✕ at `text-xs`, and the word "Default" repeated on
every row; three of six variables fitted the dialog. It has its sibling's
shape now — Choice Styles has done the same job since v0.34.0 — chosen
from three mockups against a real story's variables. The collapsed row
answers the question you actually have: what it is called, what kind it
is, what it starts as. The type is spelled out rather than drawn as a
glyph, because a chip reading "01" is a thing a writer has to be taught
and this dialog is where most people meet the type system.

**Move To was checked and left alone.** Clicking a folder moves
immediately with no confirm step, which looks like a gap and is the app's
own rule — the action happens, the way out is Ctrl+Z, and `toastStore`'s
header argues the case at length. Only its title and its Cancel changed.

**And the claim is measured, not asserted.** `kit.spec.mjs` opens five
dialogs for real, finds each one's primary action by the colour it is
painted, and reads the computed padding, size and radius back off the
element — because a test that checks the source imports `Button` would
pass the day someone imports it and overrides its padding, which is
exactly how the drift happened the first time.

Eight more negative controls, all caught; two new specs.

---

## v0.55.0 — Three things a stranger can walk into

No new features. Three defects with nothing in common except that each one
is reachable by someone who has never been told anything.

**Settings opened Choice Styles by closing itself, and left no way back.**
The swap is deliberate — two dimmed backdrops stacked over each other is
how a settings screen starts feeling like a maze, and the styles manager
is a place you go rather than a detail of the dialog you left. But it
meant changing the Start Scene after looking at a style required
dismissing the manager and reopening Settings from the top bar. The
relationship is drawn instead of stacked now: one line at the top of the
child dialog naming the parent. Project Settings moved out of TopBar's own
`useState` into the UI store to make it possible at all — which is exactly
the limitation that store's own header describes.

Escape still closes everything rather than stepping back one level.
Stepping back is the other defensible rule, and it was considered: it is
what a nested settings screen does elsewhere. But Escape and the backdrop
are the same gesture in this app — "I am done here" — and turning that
into "up one level" would land a writer who clicks well outside the card
in a dialog they did not ask for. The way back is visible; nobody has to
guess it from a key.

**"Where you left off" took you somewhere else.** The hero names a scene,
a character or a location, and `Continue` opened the story at its start
scene — a promise broken on the action every session begins with. The
resume record now carries the page's id, and the id is checked against the
story that actually loaded rather than trusted: a page can be deleted
between two launches, and landing on nothing is worse than landing on the
start scene. Opening a story from its **card** still lands on the start
scene, and the distinction is the point — a card says "open this story",
the hero says "go back to this page".

**The colour picker pinned a theme colour without a word.** Opening it on
a style whose fill is `var(--surface-2-translucent)` and moving the
pointer at all writes a hex into the story file, permanently; the style
stops following light and dark for good. The "Theme" button beside it has
always been the way back, but an affordance nobody knows they need is not
a way back. The app now says so at the moment it happens, once — not once
a frame, which is what a native colour input would otherwise produce — and
the notice carries an Undo that restores the variable. The swatch also
borders itself in the accent while a fixed colour is set. Raising the
notice correctly meant committing that one edit outside the per-frame
throttle: a toast can only carry the history step that already exists when
it is raised.

**And one line of dead code, found the way this project finds them.** The
"came in another door" control passed: clearing the dialog's origin on
close could not matter, because the open path already sets it every time.
The line went, not the control — which now sabotages the open path and is
caught.

Six more negative controls; a new `settings-navigation` spec.

---

## v0.54.0 — Where you left off, whatever you were working on

The hero read `selectedSceneId` and nothing else. So an afternoon spent
on a character or a location ended with a Welcome screen that had no
"where you left off" at all — the app quietly deciding those hours were
not work. A Character and a Location are the same object as a Scene with
a different `kind`, each with a page written in the same editor, so there
was nothing to build for them but the decision to look. Only one of the
two ids is ever set, because selecting a scene clears the entity and vice
versa, so "what was open" is a question the store could already answer.

**Which forces the hero to say what it is naming.** "Yseide" on its own
could be a scene called Yseide. The kind now sits on its own line between
the title and the prose, a small icon and a word.

Beside the name was the other candidate and lost on two counts. A
bordered chip is a component that exists nowhere else in Scriare, and the
app already has a way of saying what a thing is — the small uppercase
label, on its own line, used throughout the Inspector and the panels.
And setting a rectangular uppercase box against a 25px serif italic — the
one place on that screen where the type is doing the work — reads as
pinned on however well it is drawn. Under the name also leaves the
title's line to the title, which matters when a name is long.

**Resumes written by v0.53.x are read, not discarded.** They have
`sceneTitle` and `groupName` and no `kind`, and they described a scene,
because a scene was the only thing they could describe. Unlike the cached
story shape, nothing about the old fields is *wrong* — only narrower — so
they are read as scenes and the next save writes the current shape over
them.

Four more negative controls, all caught.

---

## v0.53.3 — The shelf is the whole shelf

The story you were last in was cut out of the grid, because it was
already in the hero above it. So the one story you could not see on a
screen headed "your stories" was the one you had worked on most recently,
under a heading that had to apologise for the omission — "your **other**
stories".

The hero and the card are not two listings of the same thing: the hero is
a shortcut back to a scene, the card is that story taking its place on the
shelf. Both belong. One heading now, saying what is under it.

---

## v0.53.2 — The map is a scale model now

Held a thumbnail up against the graph it claimed to be a picture of, and
they were not the same graph. Neither v0.53.0 nor v0.53.1 drew a story's
shape; both drew a different story's shape, confidently, and every test
in the suite passed while they did — because every test asked whether
something had been *drawn* and none asked whether it had been drawn in
the right *place*.

**Each axis was stretched to fill the card.** Normalising x and y
independently into the unit square is the obvious thing to do and it
quietly destroys the drawing. A story laid out left to right is wide and
flat: a real 13-scene project measures about 1108 × 148 canvas units, or
7.5:1, and the card it is drawn in is 2.3:1. Fitting each axis
separately multiplies every vertical distance by 3.2 relative to every
horizontal one, so a tidy spine with two short branches arrives as a
vertical scatter of blobs.

Both axes now divide by one number — the longer side of the story's own
bounding box — and the scene cards divide by it too. What is cached is a
scale model: every distance, every angle, and the cards themselves in the
proportions the writer laid out. The renderer multiplies by one number
and centres the result.

**The cost is honest empty space,** and it is drawn as what it is. A 7.5:1
story fills the card's width and about a third of its height; the rest is
canvas, so the panel draws the graph's own dot field at the graph's own
18px spacing behind every map. A story whose shape is not known yet is
then the same picture with the scenes left out, rather than a special
case.

**Old cached shapes are not migrated.** A shape written by v0.53.0 has
these very field names and different meanings, which is the worst kind of
incompatibility — it draws, and it draws the wrong picture. Shapes now
carry a format version, an unrecognised one reads as no shape at all, and
the backfill redraws it from the story. That is one file read, once, and
it is also why the backfill now asks whether a shape is *usable* rather
than whether one is *there*.

**And the test that should have existed from the start.** A faithful
miniature is a similarity transform, so the ratio between drawn distance
and source distance must be the same for every pair of scenes. It is now
measured across every pair, off the rendered SVG, against a fixture with
a real story's proportions — currently agreeing to within 0.5%. Under the
old code the horizontal and vertical pairs disagree by that 3.2×, which
no tolerance hides. The drawn scene card is checked against the graph's
own 180 × 56 as well.

Four more negative controls, all caught; two retired because the code
they sabotaged no longer exists. 525 tests.

---

## v0.53.1 — The Welcome screen, actually fitting the window

Three visual bugs in v0.53.0, two of them the same bug wearing different
clothes, plus the piece of the feature that only arrived after you no
longer needed it.

**A `<button>` centres its children.** The UA stylesheet sets
`align-items: center` on `button`, so a block child of a flex button is
sized to its *content* instead of being stretched. The map panel
therefore measured 0px wide, the `<svg>` fell back to its own 372×104
viewBox, and every story map was drawn at a fixed size inside a card that
was a different size — a stripe of drawing with the rest of the card
empty, worse the wider the window. The same line is why the resume
hero's accent rail was invisible: a 4px-wide flex child with no height is
nothing at all. One `items-stretch` on each, and a test that measures the
drawing against the card, then resizes the window and measures again,
because a map that looks right at one width is exactly what shipped.

**The map is measured, not scaled.** It now lays itself out at the real
pixel size of the element it is in, with the scene cards staying the size
they are meant to be — the same thing the Story Graph does when its panel
is resized. Letting the browser fit a fixed viewBox either letterboxes
the drawing or smears every scene card, and this screen had the first.

**The shelf has a column.** Content — the frame's contents included —
sits in a centred 1240px column, and the cards fill the row with
`auto-fill` rather than three fixed thirds. On a 1900px monitor the old
layout pinned the header to the window's edges, stretched the hero from
one side to the other, and left a single card marooned at the left: two
unrelated screens stacked. Cards are also lifted now with the Story
Graph's own `--lift-node` and lit top edge, and respond to the pointer,
because a card here is a picture of a scene card there.

**Maps arrive without opening the story.** v0.53.0 wrote a story's shape
on save and only on save, so the first launch after updating showed the
dot field on every card, and a map appeared only once you had opened that
story and saved it — the picture that exists to help you *find* a story
turning up after you had found it. The screen now fills them in itself:
one story at a time, after the first paint, yielding between each, never
twice for the same file, and without moving anything in Recent Projects.
Once per story, ever.

**Two paragraphs are no longer welded into one word.** The excerpt
concatenated every text node it found, so a three-paragraph scene read
"...But I know... We're in scene 2We are sooo in scene 3" on the most
prominent line of the screen. Block boundaries are a space; only inline
runs join with nothing.

**And one finding from the suite itself.** The new resize check drove
`BrowserWindow.getAllWindows()[0]`, which is the app window when that
spec runs alone and the export spec's hidden window when the whole suite
runs — so it resized a window nobody was looking at and then compared two
measurements of an app window that had never moved. It passed. It now
takes the window from the page it is showing, and throws if the window
did not actually resize.

Six more negative controls, all caught; 520 tests.

---

## v0.53.0 — The Welcome screen

The first screen anyone sees was the last one nobody had looked at. A
448px column dead centre in a 1280×800 window, about 85% of it flat
`--bg`, using none of the app's own vocabulary — no sheet, no elevation,
and the loudest thing in each recent row was a file path. A stranger's
first thirty seconds ended at "No recent projects yet.", which is a dead
end on the one screen where *write stories, not syntax* applies most
directly. (That line also stopped saying *build*.)

**One screen in three states, not three screens.** The frame — wordmark,
search, Open Project…, New Project — is identical whether you have nought
stories or ninety, and only the area below it changes. What changes is
what the hero slot *means*: on an empty shelf the next thing is "see what
this is"; after that it is "keep writing". A test measures the header's
box in all three states, because that claim is the design.

**The cards carry maps.** A writer with nine stories does not recognise
one by its name — they recognise it by whether it fans out early, runs as
a spine, or loops. Drawing that needs scene positions and edges without
opening the project, and parsing every `.scriare` on this screen is the
obvious answer and the wrong one: a 300-scene story is megabytes. So the
recent-projects entry gains a cached shape, written at a moment the app
is already writing to disk. Up to twenty node positions normalised into
the unit square plus their edges as index pairs — 579 bytes for a
30-scene story, and no titles, no prose, no ids, which matters because
that file lives in userData, where a writer has no reason to expect their
words to be.

**The sample is breadth-first from the start scene, not the first twenty
scenes in the array.** That difference is the whole value of the picture.
Creation order is not story order: on a forty-scene story where the
writer left nineteen scenes unwired, a slice gives twenty boxes with
nothing between them — a map that says the story has no shape. A story
last saved by an earlier version has no cached shape at all, and shows
the graph's own dot field: an empty canvas rather than a grey box, filled
in the first time the story is saved.

**"Where you left off" names the scene, not the file.** Every editor
worth the comparison opens on the thing you were doing. Scriare already
knew which scene was selected when it last saved, so the hero shows it,
with the opening line of its prose, and it is where the keyboard lands —
launch, Enter, back in the scene. The excerpt is deliberately the scene's
OPENING rather than the sentence you stopped in the middle of: the
opening is what identifies a scene a week later, and it does not change
while you type, so the cached snapshot does not churn on every save.

**Nothing is dimmed.** When a search splits the shelf, the first draft
faded the non-matching stories to 50% opacity. That was wrong twice over:
it taxed the contrast of a third of the screen for every reader, and it
said "less important" about stories that are only "not what you typed".
They differ by form instead — a rule-separated row, no map, no card, no
shadow — at full text contrast. The same rule settles the story whose
file has moved: an icon and its own words, never colour alone.

**Two bugs found on the way.** Re-opening a story erased the map it had
cached, because moving an entry to the front of Recent Projects replaced
it wholesale — the app forgetting the picture of the story you just
opened, which is the one moment it most obviously knows it. And the logo
swapped on `theme === "light"`, so daylight and overcast — two light
grounds — were handed the mark drawn for dark rooms, pale on pale. Each
theme now records its ground, because `overcast` is exactly the case a
guess gets wrong.

Fifteen negative controls, all caught.

---

## v0.52.0 — Tidying up

No behaviour changed. The audit's tier 5, plus the repository itself.

**The dead code that was actually dead.** `stripChoiceBlocks` was the only
fully dead export in the codebase — grepped across source, tests and docs,
its definition line was the sole occurrence. Gone.

**`26` was written four times, in three files, for two quantities.** How
much air a group keeps around its contents, and how tall its title bar is,
existed as `FOLDER_PADDING`, `DERIVED_PADDING`, `DERIVED_HEADER` and
`GROUP_HEADER_HEIGHT` — in the module whose own header says these values
all have to agree. Two names now, in that module, imported by the other
two files. Changing the padding in the obvious place used to silently
disagree with the layout engine and with the derived-rect maths.

**`CHOICE_OPTION_TYPE` was declared twice.** `types/nodeTypes.ts` exists to
stop node names drifting, and says so — and the literal was written a
second time in `ChoiceOption.ts`. The extension re-exports the name now
instead of minting its own.

**Snapping was implemented twice, and each comment denied the other.** The
layout algorithm snapped its output to the grid; `projectStore` snapped
again at the end, under a comment stating flatly that snapping happens
"here rather than inside the layout algorithm". Both were true and the
comment was not. The inner one was also doing nothing — groups are resized
and their contents re-based afterwards by offsets that are not whole cells,
so its output was overwritten before anything saw it. **Verified rather
than assumed**: removed, and graph-auto-layout's 17 checks and graph-grid's
16 all stay green, which is the claim that the last snap is the one that
decides.

**Two tree walkers could hang the renderer.** `isDescendant` and
`ancestorsOf` follow `parentId` upward with no cycle guard, and
`ancestorsOf` grows an array while it does it. Not reachable from the UI —
`isDescendant` IS the guard that prevents the cycle — but a corrupt or
hand-edited project file is an input this app treats as untrusted
everywhere else, and every other tree walker here already had one.

**Two comments that sent readers the wrong way.** `autoLayout.ts` described
Frames and pointed at `projectStore.autoLayoutScenes` for the collapsing;
Frames were replaced by content-tree groups in v0.28.0 and the collapsing
moved to `autoLayoutGraph.ts`, so the file whose whole job is layout
explained itself in terms of a concept the app no longer has.
`choiceBlocks.ts` opened with "`conditions` is intentionally NOT a field
yet" fourteen lines above the field, with the correction underneath —
a reader met the stale claim first and the truth second. Both reordered so
the current fact leads.

Two items from the audit's tier 5 turned out not to exist: the claim that
`textFold.ts` says "ß lowercases to two" is not in the file, and the
Inspector colour input reported in tier 3 was already corrected in v0.51.0.

**The repository carries its own history now.** The fifteen design
documents lived only in the project workspace; they are mirrored into
`docs/` with an index, so a reader who clones this gets the reasoning as
well as the result. `README.md` and `CHANGELOG.md` stay at the root where
every convention expects them, and `CHANGELOG.md` is the narrative
companion to `docs/` rather than a duplicate of it. A prototype page and a
mockup folder left over from earlier work are gone.

473 tests, 55 negative controls.

---

## v0.51.0 — Where the time actually goes

The audit's tier 3. Measured first, and the measurement is most of what
this release is worth: **two of the three items it named do not cost what
it said, and the thing that does cost was not on the list.**

One edit on a 300-scene story, timed to paint, median of repeated runs:

```
everything open .................... 80.6 ms
Content panel collapsed ............ 66.8 ms   panel:      13.8
+ Inspector collapsed .............. 66.5 ms   inspector:  ~0
+ Story Graph collapsed ............ 33.3 ms   graph:      50.2
```

33 ms is the floor — two animation frames, which the measurement has to
wait for. So **the Story Graph was about 50 ms of an 80 ms keystroke**,
more than everything else put together, and nothing in the audit pointed
at it.

**The graph rebuilt every node and edge on every edit.** FlowPanel's memos
are keyed on `project`, and React Flow diffs by reference — so renaming one
scene handed it 300 new node objects and, on a story with choices, several
hundred new edge objects, every one of them reconciled. Unchanged nodes and
edges keep their identity now, decided by a signature built from the
primitives each one draws. On a story with 450 choices in it the graph went
from 81.9 ms to 58.3, with the node half worth about another 11.

**Item #22 does not exist.** The audit reported an unthrottled
`<input type="color">` in the Inspector. There is no colour input in the
Inspector: it uses the shared `BoxControls`, and that component was already
rAF-throttled in v0.49.0 — so fixing the Choice Styles half fixed this half
too, and the note in `claude/audit-v0.48-outcome.md` saying otherwise was
wrong.

**Item #24 costs nothing measurable.** Sixteen choice options on screen
were reported as 4,800 scan steps per keystroke. Measured as a delta
against the same scene without them: **−3.0 ms**, which is noise. The
related claim that walking every scene's choices costs 24.8 ms at 300
scenes does not reproduce either — it is **0.2 ms** for 300 scenes and 450
real choices.

**Item #23 is real, and the fix for it was aimed at the wrong half.** The
Content panel does cost about 16 ms of a keystroke. The audit blamed each
folder row filtering and sorting the whole node list, so that was replaced
with a prepared index — and the cost did not move: 16.5 ms with the index,
16.7 ms without. The filter was never where the time went; 300 rows
re-rendering is. The index was reverted rather than shipped as a fix for
something it does not fix. **Memoizing the context and the rows is the real
fix and it is a bigger refactor — it is not done, and it is the one tier-3
item still open.**

**Three findings about measuring.**

*The harness lied twice before it told the truth.* The first version
measured everything-open, then collapsed a panel and measured again. Across
runs the same build gave −7.9 ms and then +17.2 for the same difference:
±25 ms of drift on an effect worth 14. Alternating the two and taking the
median of paired differences cancels drift that is slow compared to one
pair, and the numbers went from that spread to ±1 ms.

*A toggle that silently misses makes everything after it meaningless.* The
expand controls are titled "Expand …", not "Show …". The clicks found
nothing, returned false into a variable nobody checked, and every later
measurement was taken with the panel still shut — reporting a tidy 0.1 ms
for a panel that had never been reopened. It throws now.

*Some things cannot be guarded by a clock.* The graph resolves to about
±10 ms over three paired runs, and the fixes are worth 24 and 11, so no
threshold separates them: tight enough to catch the regression is tight
enough to fire on a busy box. The timings stay as documentation and as a
gross-regression check — and they say so out loud when the machine is too
loaded to judge, because a red build meaning "CI was busy" teaches people
to ignore red builds. What the fix actually *does* — hand back the same
object when nothing changed — is asserted directly instead, and that has
the same answer on any machine.

473 tests, 55 negative controls.

---

## v0.50.0 — Getting around without a mouse

The v0.48.0 audit's tier 4. Every claim in it was reproduced against the
running app before anything was touched, and two of them turned out to be
worse than reported.

**The Content panel answers to a keyboard now.** The "Story" header, both
category headers and every character row were bare `<div onClick>` — no
role, no tab stop, no key handling. Measured: `{"tag":"DIV","tabIndex":-1,
"role":null}`. A writer navigating by keyboard could collapse "Story" and
then **never reopen it**, and could never open a character page at all.
That is a dead end rather than a rough edge, which is why this went before
the remaining performance work.

They stay divs, because they are drag handles and a native `<button>`
inside a draggable ancestor can swallow the mousedown Chromium needs to
recognise a drag. What was missing was everything else, and it is one
shared helper now rather than four hand-rolled copies.

**The focus ring was being drawn in transparent.** Tailwind's
`focus:outline-none` compiles to a 2px outline coloured `transparent` at
specificity (0,2,0); the app's global `:focus-visible` rule is (0,1,0). So
both matched and the invisible one won. Measured on a focused tree row:
matches `:focus-visible`, `outline-width: 2px`, `outline-color: rgba(0, 0,
0, 0)`. A ring, at full width, in nothing.

Removing the class was not the fix, and the test said so: a real click then
painted a ring on every row. `:focus-visible` settles this by itself for
native controls, but Chromium keeps matching it after a pointer click on a
`div[tabindex="0"]` — so the app had been choosing between a ring on every
click and no ring at all, and had chosen none. The modality is tracked
instead, which is what was always meant: pointer in use, no rings; a key
that moves focus, rings.

**Dialogs are dialogs.** `role="dialog"`, `aria-modal`, an accessible name,
focus moved in on open, Tab kept inside, and focus returned to whatever
opened it on close. Before this, opening a dialog left focus on the button
underneath the backdrop and Tab walked the application behind the scrim —
every control reachable, none of them visible.

**The Inspector agrees with the canvas about who is in the scene.** A
mention stores the label that was TYPED, and every reader is supposed to
resolve it through the entity list. Two in the Inspector did not, so a
renamed character kept her old name there while the graph, Check Story and
the export all showed the new one. The audit named one of them; measuring
that one found the second.

**Section labels settled on one spelling.** There were three type ramps
doing the same job across 33 headers, with the weight drifting between
semibold, medium and unset. They are one class now, at 10px with wider
tracking — chosen on the argument that a section label is not content, and
at 12px it is the same size as the values underneath it and competes with
them. Four inline tags that sit BESIDE text rather than above a group were
deliberately left alone, as were the vertical rail labels and the canvas
group-name input.

**The palette walk covers thirteen surfaces, up from four.** Export,
Project Settings, entity pages, Find results, the context menu, toasts, the
conflict dialog, Play Mode and the Welcome screen had never been looked at
by the audit that exists to look at them — which is why the `--overlay`
misuse on the writing surface survived four versions. Two things came out
of switching it on: the theme picker and the export's ground swatches are
now marked as content colour, because painting colours that are not the
current palette is precisely their job; and the walk learned that a palette
token at reduced opacity is still that token.

**Three findings about the tests, all of them mine.**

The walk's first attempt at "this colour without its transparency" painted
the colour over itself forty times and let it converge. Every pass
quantises to 8 bits, the error accumulates, and it settled two to four
units off per channel — nine units of distance against a tolerance of
eight. It passed on six themes, because their accent is near-white and sat
within tolerance of `--text`, and failed only on the two themes whose
accent is a distinctive colour. **A check that agrees with you except where
it is actually being tested is worse than no check.** It solves the alpha
from two composites now, with no accumulated rounding.

The two Inspector checks called the shared utility directly and passed the
resolver themselves — testing that the resolver works, which was never in
doubt, and saying nothing about whether the Inspector passes one. Both
negative controls went uncaught. They read the rendered panel now.

The section-label check queried the class it had just applied, so the
control that stripped the class from one header simply removed it from the
sample and the survivors still agreed. **A drift detector that only looks
at things which have not drifted cannot detect drift.** It measures every
uppercase micro-label on screen.

And one about how specs share an application: this one collapses sections,
and the Content Browser remembers which are open. Leaving them open made
the next spec — which clicks to open its own — close them instead and
report no cast. It hands the panel back the way it found it.

Two more controls were removed for passing honestly: the starting value of
the pointer-modality flag is a sensible default rather than a guarantee,
and both comments were reworded to stop claiming more than the tests show.

464 tests, 53 negative controls.

---

## v0.49.1 — The fix that didn't

Two data-loss bugs, both of them shipped **inside v0.49.0's fixes for data
loss**. Neither was found by the suite; both were found by reading the code
back afterwards and then measuring what it actually did.

**Closing the project did not flush what was pending.** v0.49.0 added
`await saveNow()` to `closeProject`, which reads exactly like a flush. But
`saveNow` begins with "a save is already on its way — queue and return",
and that branch returns an already-resolved promise having written nothing.
So the `await` waited for nothing; `closeProject` then cleared `saveQueued`
— the flag that call had just set — and nulled `filePath`; and the real
save landed afterwards, found the path had changed, and dropped the queue
too. Measured against a real file: save V2 in flight, type V3, close, and
the file holds **V2** while the store reports **"saved"**.

The window is ordinary, not exotic. Autosave fires 1.5 seconds after a
change, a write to a synced folder is not instant, and typing during that
second is what typing is.

The fix is `saveRun`: the promise of the save on its way *including* the
re-run it queues for anything typed while it was in flight. Returning that
from the early branch is what makes `await saveNow()` mean "the disk is
current" — which is what closing, quitting and Ctrl+S all assumed it
already meant, and what nothing had ever guaranteed.

**The close handshake gave the writer four seconds to answer a question.**
The main process destroyed the window four seconds after asking the
renderer to get ready. That clock was racing two things it had no business
racing. The one question this app asks — *"Close without saving?"*, about
an hour of work — resolves when the writer clicks it, so **reading it
carefully was the failure mode**. And a flush on a synced folder can exceed
four seconds by itself; v0.47.0 added EPERM/EBUSY retries precisely because
sync clients and scanners hold files open.

The timer is a liveness check now, not a deadline. The renderer sends a
pulse while it is working and the timer restarts on each one, so what it
measures is what it was always for: a renderer that has stopped responding
cannot make the window unclosable. A renderer that is busy, or waiting on a
person, is not that. The listeners are also removed by name rather than
left registered when the timer wins a race.

**What this says about v0.49.0**, which is the part worth keeping: that
release fixed six ways to lose work and added a regression test for each,
and two new ones went out in the same diff. Tests written alongside a fix
tend to test the shape the fix has, not the shape the bug had — v0.49.0's
save tests exercised the *stamp* during a save in flight, and never the
*close*. Reading the diff back, cold, found both of these in an afternoon.

**And three findings about the tests.** One negative control passed because
its sabotage was overwritten a line later, which meant the ordering it was
defending in `closeProject` is not the mechanism — `saveRun` is — so the
control is gone and the comment that claimed otherwise is corrected. And
the new close spec's own fixture spread a *closed* project's `null` into a
new one, leaving a project with no scenes: the checks still passed, because
saving nonsense is still saving, while the app rendered over something that
could not exist. That fixture made a whole half of the spec unreachable —
zero heartbeats, no error — and broke every spec that ran after it, since
specs share one application. A spec that leaves the app in a bad state
doesn't fail; the next one does, somewhere else, for reasons that look
nothing like it.

449 tests, 39 negative controls.

---

## v0.49.0 — A pass with the lights on

No new features. Five agents read the whole app looking for things that
were wrong, every extraordinary claim was checked by measurement before it
was believed, and the confirmed ones were fixed. The findings are in
`claude/audit-v0.48.md` in full; what follows is the part a writer would
notice.

**Six ways the app could lose work.** They share a shape, which is why
they survived seventeen versions: each one is a correct-looking line whose
failure needs two ordinary things to happen in the wrong order.

Switching scenes used Tiptap's `setContent`, which is a *transaction* on
the editor — so the swap went into ProseMirror's undo stack, and Ctrl+Z
after clicking a scene rebased the previous document's steps through the
new one. The fix replaces the whole `EditorState` rather than editing the
one that is there (`utils/loadDocument.ts`), which is the only operation
that has no history to rebase. The same effect reached the load itself:
the effect was keyed on `scene.id`, so a conflict reload that replaced
every scene in place left the open editor showing the old prose and the
next keystroke wrote it back over the file that had just been recovered.
It is now keyed on `${documentToken}:${scene.id}`, and the token moves on
every open, new, close and reload.

Structural undo restored `scenes` but not `entities`, so undoing a scene
delete also discarded everything typed on a Character page since. A late
save stamped whichever project was open when it *finished* rather than
the one it was written for, so switching projects during a save left the
new project holding the old one's file stamp — and the next save's
conflict check compared against a stranger. Closing a project cancelled
its pending write outright: 1.5 seconds of typing, gone, silently, at the
one moment a writer has most reason to assume everything is on disk.
`closeProject` now flushes first.

**The backup is a rotation, not a single file.** The one that mattered
most: "overwrite it with my version" wrote its backup to the same single
`.bak` that the routine five-minute cadence uses, *and* reset the cadence
clock — so the next autosave, triggered by nothing but continued typing,
copied the writer's own file over the other machine's work. The one undo
of last resort deleted itself on a timer. Three slots now (`.bak.1` newest),
so a version has to be pushed out by three later ones rather than replaced
by the next.

**Export can no longer land on the project file.** The export dialog opens
in the project's own folder, so the `.scriare` is right there in the list,
and clicking a file in a native Save dialog fills the name box with it.
Any extension was honoured verbatim, with no conflict check and no backup;
the story was replaced by a web page, atomically and completely, and the
app's next act was to offer "Open it". A project extension is never
honoured now, and anything that is not already a web page gains `.html` —
which also fixes `My Story v1.2`, whose `path.extname` is `".2"`, saving
with no extension at all under the old guard.

**Ten things that did not work.** Closing the window discarded unsaved
work with no prompt at all — there was a handler, but `beforeunload` in
the renderer is not what Electron asks; it is a main-process `close` event,
and the main process was not listening. Delete and Ctrl+Z reached the
story behind an open dialog. Creating, duplicating, pasting or deleting a
scene while a Character page was open left both selections set, and the
tree switched to the new scene while everything typed still went into the
character. Find could not match a query containing a space, because the
folding that makes search accent- and case-insensitive trimmed each
character individually and deleted the space between words. A folded
chapter only hid the scenes inside it if its box had been dragged by hand.
Escape did not close the slash-command or mention menus. Toasts rendered
*behind* modals. Opening Export twice showed the previous export's success
screen, one click away from opening a stale file.

**Eight measured performance findings, four taken.** The graph rebuilt
every edge on every selection change and did a linear scan per scene to
find its group — both now derive from one memo over the project. The
minimap re-rendered on every React Flow store tick because its selector
returned a fresh object literal. Dragging a choice's padding slider
re-serialised the document on every pointer event; it is throttled to a
frame now. The rest are in the audit doc with their measurements, deferred
rather than forgotten.

**What this version deliberately did not do** is change any behaviour a
writer chose. Every fix above restores something the app already claimed
to do. Tiers 3 to 5 of the audit — the remaining performance work, the
keyboard and screen-reader gaps, and the dead code — are recorded and
untouched.

**And a finding about the tests.** Three of the new negative controls did
not turn anything red. One sabotage was a no-op, one assertion was still
looking for the old single `.bak` name that the rotation no longer writes
under any circumstances, and one spec threw instead of failing when the
file it read was missing. All three were the test's fault, not the app's,
and all three were rewritten. The negative-control runner also now checks,
before it sabotages anything, that no earlier interrupted run left the
source broken — which had happened, and which nothing would otherwise have
noticed.

---

## v0.48.0 — The story as a page anyone can read

Export. One HTML file, playable in any browser, carrying everything the
writer formatted — and, first, a project file that finally says whose it is.

**Projects are `.scriare` now.** `.json` was honest about the format and
wrong about everything else: it sorts with config files, Explorer draws it
as a generic text document, and nothing about it says "this is my story".
The format has not changed and is not hidden — a `.scriare` file is still
JSON and still opens in any text editor. `.scri` was the shorter candidate
and lost on the argument that three letters save nothing anyone ever types:
the name is typed once, in a save dialog, and read a thousand times in a
file list. Every existing `.json` project still opens, permanently, and a
new story is offered a folder of its own in Documents — because a story is
not one file, it is the project, its `.bak`, and now the page exported
beside it.

**The export inherits the rich text editor's changes**, and that is not a
feature so much as a consequence of refusing to build a second renderer.
Prose goes through the same `resolveMentions` → speaker pass → Tiptap
pipeline Play Mode uses, so bold, italic, underline, headings, lists,
quotes, alignment, font family and size, hand-picked colour, highlight,
callouts, mentions resolved to their current names and speaker attributions
all arrive because it IS the renderer the writer was looking at. Choices
carry their styles, their conditions, their actions and their locked
reasons — the last of those written by the app's own `describeCondition`.

**Two reading grounds, not the app's eight themes.** A theme in Scriare is
chrome: forty-seven tokens tuned for a room with panels, borders and a
docked graph — "a theme tints the room, not the content". An exported page
has no room, and most of those tokens have nothing to refer to in it.
Shipping the writer's editor theme would publish whatever they found restful
at 2am to a stranger reading on a phone at lunchtime. So the export gets
**Paper** and **Night**, built for reading rather than for sitting beside
panels: Paper is a warm off-white rather than the Light theme's near-white
sheet, which only needs to out-bright a desk; Night is lifted well off black
because white on near-black at 15:1 halates on an OLED phone, and its body
text sits at 11.4:1, a long-read number rather than a specification-sheet
one. The reader switches between them and their choice is remembered; before
they have an opinion, the story opens on Night.

Every pair was measured before it shipped, and the first pass failed: Night's
tertiary text came in at 4.37:1 against a choice's fill — which is the text
carrying a locked choice's *reason*, the one thing a locked choice exists to
say. The whole ramp was lifted rather than that token nudged over the line,
because a value chosen to just pass a threshold fails the moment anything
around it moves.

**Colours the writer picked are content, so they travel unchanged — and the
export says so rather than fixing it.** A pale blue chosen in the Dark theme
lands on Paper as pale blue on off-white. The export dialog lists what may
not read, on which ground, with the measured ratio, and exports anyway: an
unreadable colour can be the point, and a tool that refuses to export a
deliberate effect has stopped being a tool. A choice style that was never
given a colour is written in theme variables, so it follows whichever ground
the reader chose and is never flagged.

**The reader gets Back, Restart, and their place kept.** Back undoes what a
choice did to the variables, not only where it went — otherwise you walk
back through a door keeping the key you picked up on the way out. A returning
reader is *offered* their place rather than dropped into it, because someone
reopening the file may have wanted to show a friend the opening.

**One file, no requests.** No font link, no stylesheet, no script, no image
host. It works offline, from a folder or a USB stick, and nobody learns who
read it. The cost is a system reading face instead of the app's Manrope —
the honest trade, since a webfont link would make an exported story's
typography depend on the network, which is the exact bug the app fixed in
itself by bundling its fonts.

Two things could not reuse the app's code, because a save dialog cannot ship
TypeScript to a browser: deciding whether a condition passes, and applying a
variable action. Those are transliterated by hand, and hand-transliterated
logic drifts into the worst failure this app has — a door that opens in Play
Mode and stays shut in the export, with nothing on screen to say so. They are
held to the originals by enumeration rather than by care: 966 condition cases
and 93 action cases, every type, every comparator, both polarities of
`negate`, every operation and a spread of wrong-typed values, run through
both implementations and required to agree. The exported file is written to
disk and opened in a real browser window to answer them, because the first
version ran it in a frame inside the app, where the app's own CSP blocked the
inline script and every assertion passed against a page whose behaviour did
not exist.

Three things review caught that the tests did not:

- **Export reused the project save path and brought the backup with it**, so
  exporting twice would have left a `My Story.html.bak` in the folder — a
  backup of a file that is itself a derivative.
- **The injection test was guarding a door that was never open.** It put
  `</script>` in a paragraph, where Tiptap had already escaped the `<`. The
  real hole is a scene *title*, which is copied into the embedded story data
  exactly as typed. Removing the escaping broke nothing until the test looked
  where it mattered.
- **A scene title with `</script>` in it, and two spellings of the same
  colour.** Each ground's page and text colour exists twice — as `oklch` in
  the stylesheet and as sRGB for the contrast check — so both are now painted
  onto a canvas and compared pixel to pixel rather than trusted to stay in
  step.

411 checks, and nineteen deliberate sabotages — a comparator off by one, an
action that subtracts, a Back that keeps the key, a ground switch that
changes the attribute and nothing else — each confirmed to turn the right
check red.

---

## v0.47.0 — Saving a project without destroying it

The save was one line: `fs.writeFile(filePath, json)`. That opens the
writer's real file, truncates it, and then writes — so from the first byte
until the last, what is on disk is neither the old version nor the new one.
Anything that interrupts it costs the file. Reproduced before touching
anything, on a filesystem with no room left:

```
before:  16719 bytes, parses: true
write failed: ENOSPC
after:  409600 bytes, parses: false
```

A 16KB story became 400KB of half-written JSON, and the last good version
was already gone. A full disk, a quota, a synced folder out of room, a
laptop losing power, a process killed mid-save — the same accident wearing
different clothes.

**A project file is now replaced, never written into.** The new version goes
to a temp file beside it, is flushed to the platter, and is renamed over the
target. A rename inside one directory is atomic: readers see the old file or
the new one, and a failure at any earlier step leaves the old one exactly as
it was.

**The version being replaced is kept**, as `<project>.bak` — but on a
cadence, not on every save. Autosave fires 1.5 seconds after every change,
and a backup from 1.5 seconds ago is the same mistake you just made; every
five minutes gives you a version from before the thing you regret. The one
exception is overwriting a conflict, which always keeps what it destroys.

**A file that changed underneath us is not overwritten.** The app remembers
which version it opened and asks before replacing anything else: reload,
save yours as a copy, or overwrite deliberately. Nothing is written while
the question stands, and no save is even attempted behind the dialog.

Three more defects turned up while reviewing this work, none of them in the
original plan:

- **Two saves could run at once** — Ctrl+S while autosave was in flight —
  and they collided. Both generated the same temp filename (same process,
  same millisecond), so one rename took the file and the other failed with
  ENOENT; the save the writer asked for was the one that lost. Temp names are
  now unique per write, and saves are serialised, with a single re-run queued
  if anything changed while one was in flight. Without that, the older save
  could also land last and quietly put back a chapter you had just cut.
- **A failed save said nothing.** The status stopped at "Saving…" and stayed
  there — the one moment a writer most needs to be told something, told
  silently. It now names what happened ("there is no room left on the disk")
  and says plainly that the work is still open and the last saved version is
  intact. Once, not once per autosave.
- The fallback file size counted characters rather than bytes, which is
  wrong the moment a story contains a single Turkish character.

28 tests, every one of them confirmed to fail on a build with the old
behaviour put back — including three assertions that had to be rewritten
because they passed against the bug they were written for. The first watched
a save in flight and asserted it never saw a half-written file; what it was
actually measuring was how long the JSON takes to cross the IPC bridge.

---

## v0.46.0 — A theme audit, and the four things it found

No new features. The app was walked in all eight themes, on every surface it
can open, looking for colours it paints that do not come from the palette —
because a hardcoded colour is theme-blind by definition: it looks deliberate
in whichever theme it was written against and wrong in the other seven.

**Check Story's warnings were Tailwind's amber**, a literal colour with no
relation to the palette. On a dark ground it reads; on the four light and mid
grounds it is nearly invisible — so on half the themes the app's own "look at
this" mark was the hardest thing on screen to see. There is now a `--warning`
token, the third of the meaning colours beside `--danger` and `--success`,
tuned per ground the way those are.

**The ending card in Play Mode was painted with `--overlay`** — the scrim
drawn *behind* a dialog, used as a surface. On the dark themes that passes for
a slightly darker panel; on the light ones it is a heavy grey slab across the
page. An ending is a panel on the page, and panels are surfaces.

**Two controls outlined themselves in black** regardless of theme — the
toolbar's colour chip and the theme swatches in Settings — and **a drag
preview in the Inspector carried the dark theme's shadow written out by
hand**, which on a light ground reads as dirt on paper. All three now use the
tokens that exist for exactly this.

Also removed: opacity modifiers on `var()` colours (`border-[var(--danger)]/50`
and friends), which Tailwind cannot compute and silently discarded — a fade
that was never on screen in the first place.

**The audit is now a test**, run on every surface in every theme, with the
two things that are legitimately off-palette marked as such: the toolbar's
colour and highlight bars, which *are* the colour they show. Confirmed by
putting the amber back — all eight themes report it.

One thing deliberately not fixed: the Story Graph's connection handles are
drawn by React Flow in its own navy-and-white, but they are `opacity: 0` in
this app — nobody drags a wire here, connections come from the writing — so
theming something invisible would have been a fix for nothing.

---

## v0.45.0 — One control for folding a panel away

**The dock toggles are the same control now, in all eight themes.** Reported,
and it was two faults wearing one symptom. The three dockable panels —
Content, Inspector, Story Graph — had each grown their own version of the
same button: three different glyphs at three different sizes, one of them
baked into a header label that was itself the button. On top of that, the
Content panel's ghost buttons were being drawn as raised boxes while the
identical control one panel over stayed flat text, so the two did not even
look like the same KIND of thing.

That second half was a CSS bug from v0.40.0's elevation pass. The rule that
lifts a selected row matched the Tailwind class that paints it — and a
Tailwind variant's class name contains the base name, so
`hover:bg-[var(--surface-2)]` matched too, and every ghost button in that
panel that merely lit up on hover was permanently drawn as a raised object.
The rule now keys on a class the row sets for the purpose.

The toggle itself is one component: a real bordered button, 22px square, same
radius, border and fill everywhere, with the chevron DRAWN rather than typed
— a glyph like ◂ is a font's opinion, and its weight and baseline differ
between the faces the app falls back to, which was half of why the three
never matched. A collapsed strip shows the same box, because the control you
click to fold a panel away and the one you click to bring it back should be
recognisably the same control.

**And it has room.** The Content toggle was the third item in a row of three,
hard against "+ Group"; it now sits apart from them, because folding a panel
is a different kind of act from making a scene. The Story Graph's sat
directly under the splitter, all but touching the editor above it, and now
has a proper margin.

The tests measure the three against EACH OTHER, in every one of the eight
themes, rather than against numbers written into the test — so this cannot be
satisfied by three controls that happen to match on the day they were
written.

---

## v0.44.0 — Eight themes, and a page that behaves like paper

**Six new themes.** Daylight (paper and sepia ink, the lightest), Overcast
(a mid slate, where the page is the only bright thing in the window),
Lamplight (dark and warm, amber), Deep Water (dark and cold, cyan), Nocturne
(violet and rose) and Phosphor (terminal green). Colour lives in the ground,
not in the content: a theme tints the room, and the accent — which only ever
marks selection, focus and the primary action — is the one piece of chrome
that carries a hue of its own. The picker in Settings shows all eight at
once, each swatch drawn in its own theme's tokens, because a theme is chosen
by looking and a list you scroll turns that into a memory test.

**Dark and Light are polished rather than replaced.** Dark gets a deeper
floor (9.5%, from 11%) so panels and the page have something to sit above;
its --border-soft now sits above --surface-2 instead of below it, so a soft
border actually divides rather than disappearing into what it divides; and
the warmth the theme has always claimed in its own comments is finally
perceptible rather than a rounding error away from pure grey. Light's desk
steps back so the page can be the brightest thing on screen.

**The page is a sheet on a desk again.** It was drawn in --surface, which on
a light theme is DARKER than the ground it lies on — so the paper was dimmer
than the desk, backwards for the one metaphor the whole elevation pass is
built on. Every theme now sets --page, a step from --bg toward the light.

**Captions got legible.** Measuring the palettes rather than looking at them
turned up that --text-3 — the status bar, every hint and caption, at eleven
pixels — was under 4.5:1 in the shipping Light theme and in five of the six
new ones. All eight now clear it where they are read, and the suite measures
the real ratios from what the browser paints rather than trusting the
numbers in the stylesheet.

The eight themes and their contrast floors are covered by tests: every theme
must define every token the default one does (a missing one silently
inherits and nothing says so), must paint a different ground, must keep its
page lighter than its desk, and must keep its borders far enough from what
they divide to be visible at all.

---

## v0.43.0 — A map that reads left to right

**Auto Layout arranges the story, not the diagram.** Reported as "it tidies
up the space but seems like not enough", and the cause was the ranking: dagre
minimises total connection length, which is right for a flowchart and wrong
for a story. Given a scene with three choices it was free to put each option
in a different column so the long branch and the short one met neatly at the
merge — three options from one moment marching down and to the right, with
not one of their connections horizontal.

A scene now sits one column past the scene that leads to it, so every choice
out of a scene lands in the same column: the trunk runs straight across, a
branch is a vertical fan at the moment it happens, and a column means
something you can read — how far into the story this is. On top of that, a
scene whose feeders all sit on one line joins that line, which is what turns
a spine of four scenes from a gentle zig-zag into one straight row. A merge
point is deliberately left where it is, between the branches it merges,
because a merge that snaps onto one branch lies about the others.

Columns and rows are also closer together — 108px and 36px, both whole cells
of the canvas grid.

**A connection says which choice it is.** Every wire now carries "Choice 1",
always, instead of a bare ordinal that turned into the choice's full sentence
under the pointer or on a selected scene. The sentence is one double-click
away in the scene itself, and a label that rewrites itself as the pointer
moves is a label you have to chase. Pulled far enough out that the text would
be a smear along the wires, it is left off entirely.

**Folding a chapter no longer resizes it.** Reported: fold a group, move it,
unfold it, and the box came back the size of the little folded block with its
own scenes sitting outside it. A box's drag was writing the size it was DRAWN
at, and a folded box is drawn as a fixed small block while still owning the
dimensions it will unfold to. A drag moves a box; only a resize resizes one.

**And a box no longer shrinks by a pixel or two every time it is moved.** The
grid snapped every rectangle by its corners, which is right for a resize and
wrong for a move: the origin and the far edge round independently, so sliding
a 620x300 chapter sideways quietly made it 612x306. Whichever gesture is
happening decides the rule.

---

## v0.42.0 — The canvas has lines

**The Story Graph is grid-based.** Movement, landing and resizing all obey
an 18px lattice — the same spacing as the canvas's fine dot field, so a
card comes to rest on a dot rather than on an invisible rule. A story laid
out by hand now lines up the way one laid out by Auto Layout does, without
anyone nudging anything by a pixel.

Four routes reach the canvas and all four had to agree, or the grid would
read as a rendering bug rather than a rule: a dragged card (which steps
from cell to cell while the mouse is still down, not on release), a resized
box, Auto Layout's output, and any position written straight to the store —
which is how a pasted scene or a project file from before the grid arrives.
A box is snapped by its corners rather than by its origin and size, so the
edge you dragged lands on the line nearest where you left it.

**Holding Alt suspends it**, for the one thing a grid cannot do: put a card
exactly where the grid has no line.

**Also fixed:** a scene that left the canvas — deleted from the Content
Browser, or carried off with a project that was closed — stayed selected,
with nothing on screen saying so and Delete still pointed at it. Found while
testing the grid; what is selected is now always a subset of what exists.

---

## v0.41.0 — A bar at the bottom, a floor under the graph

Five things, all reported while using v0.40.0, and none of them changes how
anything behaves.

**The window closes the way it opens.** The top of the three columns is a
single unbroken line; the bottom was three different edges at three
different heights, because each column ran out of content wherever it
happened to. There is now one bar across all three. It carries what a
writer glances down for: how big the story is, which scene is open and how
long it is, and whether the map is showing. The word count is the open
scene only — a project-wide count would mean walking every document on
every keystroke.

**The Story Graph has a floor.** Two dot fields instead of one flat grid: a
fine one that gives the canvas a surface, and a coarser, brighter one that
gives it a scale. Reported as "the graph feels infinite and hard to read",
which is exactly what a canvas with no measurable spacing feels like —
without the second field, panning reads as texture sliding past rather than
as movement over something.

**The Story Graph can take the whole column.** The splitter's ceiling was a
hard-coded 640px, so the map stopped at roughly two thirds of the window.
It is now the column's own height, measured at drag time: drag all the way
up and the editor retracts completely.

**More lift.** Every elevation token is heavier and two-layer, controls went
up a step — they were the half still reading as flat — and a selected row
or the active scene card now catches a faint ring of the accent as well as
casting a shadow. The page gained a third shadow layer and a lit top edge,
so the sheet has a rim rather than sitting on a dark rectangle.

**The side panels separate by light, not by shadow.** They now carry a
single lit pixel down their inner edge instead of casting into the editor —
the same reason the inward cast was removed in v0.40.0, applied as a
replacement rather than an absence.

## v0.40.0 — Lifted

A finish pass, chosen from four mockups. Nothing moves, nothing is added,
nothing behaves differently: every change is a shadow, a lit edge, or the
padding of the new page.

**The writing surface is a page.** A sheet with its own edge and shadow,
sitting on the desk, rather than text lying directly on the background. Its
width is the reading column plus exactly the margin it adds, so the line
length a writer sees is unchanged — and on a narrow window the margin
narrows rather than shortening the lines.

**Controls read as made objects.** Anything that already drew a border —
the font and size pickers, the Choice group, the top bar's buttons, the
Inspector's fields — gets a single lit pixel along its top edge and a
shadow beneath. Ghost icon buttons stay flat on purpose: that contrast is
what makes the difference legible.

**Selected things rise.** A selected row in the Content Browser lifts
instead of only brightening, and a scene on the graph is a card on a table.
Group boxes stay flat — a container that casts a shadow looks like it is
sitting *on* what it is supposed to hold.

Elevation is a token set with separate values per theme, because a
dark-theme black shadow on a light-theme page reads as dirt.

One thing was tried and removed: the side panels casting inward onto the
editor. It was worth about two levels of grey, and it dimmed the first
thirty pixels of the toolbar's bottom border, so the border stopped
visibly short of the Content Browser's edge and that corner read as
unfinished. Reported, measured (3/255 against 5/255 across the rest of the
line), and deleted. A wall is defined by its line, not by its shadow.

## v0.39.2 — The third group on the canvas stopped eating clicks

Reported: the scenes inside the **Endings** group couldn't be opened — a
click selected the group instead — while the other two groups and
everything in them behaved.

Nothing about that group was special. A group's stacking order was its
place in the parents-first group list, so that a box nested inside another
paints above the one that owns it; a scene's was the literal 1. The first
box (0) sat behind its scenes, the second (1) tied and lost to them, and
the **third (2) and everything after it** was drawn over its own contents
and swallowed every click. A box is a container, so it now always sits
behind what it contains, whatever order it was made in.

Four tests, two of them measuring the reported sentence directly: what is
under the pointer at a scene's centre, and which object a real click
selects. Both come back naming the group on a build with the fix removed.

## v0.39.1 — The Story Graph's connections are visible again

Every connection printed its choice's full sentence across the curve. On a
thirteen-scene story that made the map unreadable: the sentences overlapped
each other and sat on top of the wires they belonged to, so the one thing
the graph exists to answer — which scene leads where — was the one thing
you couldn't trace.

A wire now carries its choice's **number** instead, a small bead on the
cable, numbered by the option's place on the page — so an unlinked option
keeps its number rather than silently renumbering the rest. The text
appears where you are already looking: **point at a wire** and that one
choice is named, at any zoom, drawn at a fixed size on screen so it is
readable even when the whole story is on the canvas; **select a scene** and
its own wires carry their text, once the camera is close enough for an
11px label to be legible. Nothing was removed; it just stopped all being
shown at once. Bundled connections between folded groups read `×3` at rest
and `3 links` when pointed at.

Also: the test runner now resets the editor/graph splitter along with the
panel layout. The graph fits its camera to the panel it is given, so a
splitter position left over from writing decided the zoom, and the zoom
decided how many screen pixels a node occupied — which quietly changed what
the Group-rename drag test was measuring. Same leak as the seven
one-machine failures in v0.38.1, one key further along.

## v0.39.0 — Deleting, renaming, and a Group name you can select

Three things found by using the app. All the same shape: something built
and then not connected to the way a person actually reaches it.

**Characters and Locations can be deleted.** Right-click a row for Rename
and Delete, with the same undo toast a deleted scene raises. `deleteEntity`
had been in the store since v0.35.0, correct and undoable — its row simply
had no menu, so nothing in the interface ever called it. Deleting someone
still leaves every mention of her in the prose: the words stay as written,
the app just stops claiming they point anywhere.

**F2 renames.** A scene, a group, a character or a location — whichever the
Content Browser has selected. Focus decides whether the key is yours or the
text field's, the same rule Ctrl+Z and Ctrl+C already follow, so F2 with
the caret in a sentence does nothing. Delete now removes a selected
character too, and the panel holds one selection at a time rather than
leaving a scene lit up while a character row is the one you're acting on.

Renaming a character renames her *everywhere*, and there is no second
option, because there is nothing for one to mean: no sentence ever stored
her name. If she should be called something else in one place, that is an
alias, which the app has had since v0.35.0.

**A Group's name on the Story Graph can be selected with the mouse.**
Dragging across it moved the whole group. The field guarded `mousedown`;
React Flow drags from `pointerdown`, so the guard never saw the gesture —
and a plain click worked fine, which is what made it look like a
text-selection quirk rather than a drag. It uses React Flow's own `nodrag`
opt-out now, which checks the whole target chain.

Sixteen new tests. Two of them are the interesting ones. The first version
of the drag test dispatched its own PointerEvents, and both the assertion
and its control reported "nothing moved" — the drag had never started, so
the test passed for the wrong reason; it now uses a real mouse. The second
version then landed on a scene node sitting over the group, which looked
exactly like the bug, so the test now asserts what is under the pointer
before it presses. A hand-written `pointerdown` guard added along the way
was deleted when the control showed `nodrag` alone was doing the work.
244 tests.

## v0.38.1 — Fixed: the test suite measured the writer's own workspace

Seven tests failed on one machine and passed on every other. The cause
wasn't in the app: Electron gives an app one `userData` directory per app
name, so the test build and a real installed copy of Scriare share the
localStorage key that remembers which panels you collapsed. A writer who
had folded away the Inspector and the Story Graph to write ran a suite in
which seven assertions measured panels that were not on screen.

The runner now states the layout instead of inheriting it, before the app
mounts. But the seven failures were the *smaller* half of this. Three other
assertions had been passing **because** the panels were missing —
`.every()` over an empty list is true, so "every row is still" and "the
open row has its controls" were both satisfied by an Inspector that wasn't
rendered, and "a story that fits has no minimap" was satisfied by there
being no graph. Those now assert their own preconditions: four rows, one
open row, a visible graph.

A test that cannot tell "correct" from "absent" is worse than a missing
test, because it reports success. 228 tests.

## v0.38.0 — Find

Searching the Content panel now searches the writing: every line of prose,
every choice label, and every character and location page, grouped as
**In the story** and **On pages**. Clicking a result opens that scene with
the matched words selected. Turkish-aware matching, shared with the `@`
menu so the two can't disagree.

## v0.37.2 — Fixed: attributing a line you've already written

`@` at the head of a line now sets the speaker even when the line already
has words in it. The old rule required an empty line, which got the
commonest order of work backwards — you write the line, then say who said
it. Shift on confirm still writes the name into the line instead.

## v0.37.1 — Fixed: places were offered as speakers

A Location could be set as a line's speaker. Only a Character can speak
now, asked through one function (`canSpeak`) at every door. The `@` menu
still offers a place at the head of a line, marked as a mention.

## v0.37.0 — Speaker attribution

A line can know who is saying it: `@` at the head of a line attributes it,
Enter carries the speaker forward, Backspace drops it, clicking the name
changes it. Play Mode prints the name when the speaker changes. Choices can
carry a speaker too. Also fixed: a character mentioned inside a choice
label was invisible to the Story Graph, Check Story and the Inspector.

## v0.36.2 — Check Story, grouped by scene

Findings are grouped by the scene they're repaired in, with counts as
colour chips rather than prose. Unwritten choices are named by position
("choice 3") instead of repeating the editor's own placeholder.

## v0.36.1 — The minimap knows when to leave

The Story Graph's minimap now appears only when part of the graph is off
screen, and sits at a low opacity until the pointer reaches it.

## v0.36.0 — Check Story

A report of the story from the outside: unreachable scenes, choices that go
nowhere, links to deleted scenes, gates on deleted variables, endings,
route lengths and word count. Every line is a button that opens the scene
with the Inspector already pointed at what needs fixing.

## v0.35.1 — Fixed: the cursor giving away where the characters are

Mentions carried an unscoped text cursor, so the pointer changed as it
crossed a name in Play Mode. Every hint a mention gives is now scoped to
the editor; in Play Mode it inherits whatever surrounds it.

## v0.35.0 — Characters and Locations

Both are one object with two kinds: a name, the other names it answers to,
and a page written in the same editor as a scene. `@` mentions them by any
of their names, offers to create one that doesn't exist yet, and stores the
id — so renaming reaches every sentence, including in Play Mode. Matching
handles Turkish properly. Also: Play Mode's duplicate Exit button removed.

## v0.34.1 — Fixed: the Inspector closing while you use it

Reordering a choice threw the Inspector back to Scene Properties on mouse
release. A selection inside a choice now always opens it; a selection in
nothing only closes the panel when the writer moved it there themselves.
The same wrong assumption was also making a header click open and shut the
panel within one click.

## v0.34.0 — Choice Styles

Named styles — fill, border, thickness, radius — defined once in Project
Settings and worn by any choice, with per-choice overrides and a reset.
Choices are drawn in their style while writing, not only in Play Mode. A
colour set back to "Theme" follows light and dark mode.

## v0.33.2 — Fixed: choices flying in from the bottom of the Inspector

Opening choices top-down animated each one racing up the panel. The
animation now distinguishes a row that moved because something else resized
from a row that merely opened or closed.

## v0.33.1 — The panel follows the caret

The toolbar no longer grows six pixels when the caret enters a choice, and
the Inspector opens on the choice being typed in — on the option the caret
is in, not a list of summaries. A stale captured scene id in the selection
handler was the cause of the second half.

## v0.33.0 — The toolbar learns the language

Nineteen toolbar controls redrawn in the app's own icon set on the same
grid as the rest of the UI. B/I/U stay as letterforms; the colour controls
wear the colour they'd apply; a Choice group appends when the caret is
inside a choice. Nothing moved and nothing was removed.

## v0.32.0 — Choices are written, not configured

A choice's label became real inline content in the document rather than a
string in a hidden property, so the toolbar, undo, find and Play Mode all
reach it with no new code. Old projects convert on load, across two
generations of the previous shape.

## v0.31.1 — Folded means folded

A folded group no longer catches scenes dropped in the empty space it used
to occupy — hit-testing uses the rectangle actually drawn. Folding a group
now hides its sub-groups too.

## v0.31.0 — One word, both ways

A group created in the Content Browser now appears on the graph once it
holds a scene, and follows its scenes until first moved. "Folder" is called
"Group" everywhere a person can read it.

## v0.30.0 — Conditions

A choice can require a variable's state — variable, comparator, value, all
of which must hold, with a NOT toggle and no expression field. A failed
condition can hide the choice or lock it with the reason shown. Adds
Conditional Text for gating prose, and a read-only variable readout in Play
Mode.

## v0.29.0 — Auto Layout, all the way down

Auto Layout now arranges the inside of every group and resizes each one to
fit, running innermost-first so a nested chapter lands inside its parent.
One Ctrl+Z puts every position and box size back.

## v0.28.0 — One hierarchy

Frames were removed; a folder now owns its box on the graph. Renaming,
deleting, dragging and dropping on the canvas all reorganise the tree,
because they are the same object. Groups fold, bundling crossing links into
one labelled edge, and nest to any depth. Old projects convert on open.

## v0.27.0 — Keys that work everywhere

Ctrl+C / X / V and Delete work on scenes and folders, routed by focus the
same way Ctrl+Z is. The panel touched last owns the keyboard. Copying
linked scenes gives you the branch — the copies link to each other, while
links out of the copied set still point where they did.

## v0.26.0 — Undo, out loud

All five delete confirmations replaced by an undo toast, since a modal
earns its interruption only while the mistake is permanent. The toast drops
its button the moment its history step stops being the one undo would
reverse. Tests became a first-class part of the project (`npm test`).

## v0.25.0 — Undo

Project-wide undo/redo for every structural action, snapshot-based and
cheap because the store never mutates in place. Undo never rolls back
prose: structure and words have separate stacks, routed by focus. One
gesture is one step.

## v0.24.0 — A quieter, better-built monochrome

Three causes behind "it feels dull", two of them bugs: the Content Security
Policy had been silently blocking Google Fonts and the logo in every build,
and the greys were chroma-0 with a tonal ramp too even to read as
hierarchy. Also: emoji removed from the chrome, minimap muted, light
theme's editor made readable.

## v0.23.4 — Fixed: measurements taken mid-animation

In-flight animations are settled before measuring; mid-transition reads
were producing negative spacing and wrong drops.

## v0.23.3 — Fixed: choices sliding behind the landing zone

Paint order corrected so choices always render above the landing
placeholder.

## v0.23.2 — The dragged choice looks as lifted as it is

A border and layered shadows on the floating card.

## v0.23.1 — Fixed: the jolt at the moment of release

A stale baseline made a dropped choice replay an animation of a move that
had already happened.

## v0.23.0 — Drag reordering rebuilt on a layout that doesn't move

The list is frozen for the whole gesture and choices move by transform, so
the geometry a swap decision reads can no longer be changed by that
decision. Threshold tuning replaced by nearest-landing-zone matching.

## v0.22.12 — Fixed: downward-drag overshoot

Overshoot fixed by comparing cursor edges; a visible landing zone and a
commit delay added.

## v0.22.11 — Fixed: reorder dead zones

Dead zones fixed by comparing near edges; sibling positions frozen at
drag-start to stop oscillation.

## v0.22.10 — Removed the drop catch-up animation *(superseded)*

An unconfirmed guess at a reported collapsing-choices bug. The bug survived
the release.

## v0.22.9 — Scroll-anchoring disabled *(superseded)*

Browser scroll-anchoring was blamed for sliding choices. The premise was
wrong and the fix did nothing.

## v0.22.8 — Choice spacing made structural *(superseded)*

Margins replaced by flex gap — a real structural improvement that didn't
touch the reported symptom.

## v0.22.7 — Content-aware drag bounds *(superseded)*

Fixed clearance replaced by one derived from live sibling edges. Fixed that
issue, not the one reported next.

## v0.22.6 — Fixed: last slot unreachable when dragging

A full-card-height clearance replaced by a small fixed one, so every slot
can be reached.

## v0.22.5 — Smooth drop and bounded drag

A stale-state jolt on drop fixed with refs; dragging clamped to the panel's
bounds.

## v0.22.4 — Top-edge drag reordering

The reorder trigger compares top edges rather than card centres, so the
swap point stops shifting with what's expanded.

## v0.22.3 — Fixed: stuck gaps between choices

Transforms reset before measuring; drag cleanup hardened against
interrupted gestures.

## v0.22.1 — Choice Block Inspector refinement

Drag overlay made purely cursor-based, inline "Create Scene / Variable"
added, choice creation restored to the block editor.

## v0.22.0 — Choice Block Inspector refactor

Every choice edit, from the Inspector or the editor, now goes through one
real ProseMirror transaction — the previous path wrote to the saved project
without the live editor seeing it.

## v0.21.0 — Runtime foundation and variables

Typed variables and an Inspector-driven Actions system, so a choice can set
or toggle a variable with no syntax anywhere. Scene Details became the
adaptive Inspector.

## v0.20.3 — Bold and code no longer hide text colour

Tailwind Typography's hardcoded colours forced to inherit.

## v0.20.2 — Text-colour reset inside lists

Resetting colour inside a list no longer strips font and size with it.

## v0.20.1 — Toolbar selection-loss fix

Toolbar clicks were stealing the editor's selection, so controls read a
stale, collapsed cursor.

## v0.20.0 — Styled list markers

Bullets and numbers take the list item's colour, font and size.

## v0.19.2 — Reset text colour and highlight

Reset buttons beside each picker, so either can be cleared without Clear
Formatting.

## v0.19.1 — Colour picker drag performance

Per-pixel change events coalesced into one editor update per frame.

## v0.19.0 — Existing features evaluation

The New Project dialog rebuilt on the shared Modal shell; fifteen other
systems evaluated and deliberately left unchanged.

## v0.18.0 — Desktop identity

Electron's default menu and branding removed, the app's real name set, and
destructive-button colours matched to the theme token.

## v0.17.0 — Story Graph interaction feel

Eased drag lift, a crosshair over empty canvas, hover on resize handles,
and selection-driven edge highlighting.

## v0.16.0 — Frames in Auto Layout

Frames participate in Auto Layout as their own node, moving as a unit while
their contents keep their arrangement.

## v0.15.1 — Story Graph interaction fixes

Multi-selected nodes move together; a redundant bounding box removed;
laggy top and left resize handles fixed.

## v0.15.0 — Story Graph interaction polish

Right-drag to pan, left-click to select, box-select — the scheme node
editors use. Live frame resizing, and a selection ring distinct from
opening a scene.

## v0.14.2 — Frame selection fix

Frames lost selection on every redraw; selection became explicit app state.
Connectors switched to bezier curves.

## v0.14.0 — Graph interaction evaluation

Frames given the lift, selection border and hover feedback scenes already
had; edges highlight with the selected scene.

## v0.13.0 — Real logo

The typographic placeholder replaced by the finished mark — theme-aware in
the app, fixed dark for the OS taskbar.

## v0.12.1 — Lighter light mode

Light mode's background and surfaces shifted from near-white to a light
grey, with every contrast step unchanged.

## v0.12.0 — Minimal

Four colourful themes replaced by black/white/grey Dark and Light, with
colour reserved for meaning. UI font switched to Inter.

## v0.11.2 — Dockable panels polish

Collapsed-strip labels unified with the Story Graph's styling.

## v0.11.1 — Dockable panels polish

The collapsed bar clickable anywhere, collapse icons unified, Scene
Details' toggle moved beside the page.

## v0.11.0 — Dockable panels

All three panels collapse to thin strips, and the layout is remembered
across relaunches.

## v0.10.6 — Minimap refresh fix, part 2

v0.10.5's fix had a missing dependency, so the counter never forced the
recompute it existed for.

## v0.10.5 — Minimap refresh fix

The minimap showed colourless boxes until something was dragged.

## v0.10.4 — Drag freeze fix

Each node's measured size is cached, so it survives being rebuilt as a new
object every frame.

## v0.10.3 — Drag performance fix

Choice counts and edges memoized on content alone, making per-frame drag
updates pure arithmetic.

## v0.10.2 — Drag fix, part 2

Scenes follow the cursor via a live drag offset, the mechanism frame
dragging already used.

## v0.10.1 — Drag fix

Drag lift and drop-target highlights moved to CSS classes, so dragging a
scene no longer snapped back to its start.

## v0.10.0 — Graph interaction polish

A drop preview and lift state while dragging, eased hover and select
transitions, smoothed edge and camera-fit animations.

## v0.9.1 — Brand mark

The logo image replaced by a rendered letterform, so the mark re-themes
with the accent colour instantly.

## v0.9.0 — Premium redesign

Theming rebuilt on oklch CSS custom properties instead of hardcoded colour
classes, so a theme changes in one file. Newsreader paired with Manrope.

## v0.8.3 — Drag and drop fix

A `preventDefault` on nested buttons had been breaking Content Browser drag
and drop since v0.6.1.

## v0.8.2 — Regression audit

v0.8.0/v0.8.1 traced across drag and drop, selection, favourites, search
and graph sync. No functional regressions — though the audit traced code
rather than gestures, and missed the drag bug fixed in v0.8.3.

## v0.8.1 — Start Scene management

The Start Scene can be set from the Content Browser and the Inspector, with
exactly one kept in sync everywhere.

## v0.8.0 — Runtime polish

A settable Start Scene, an ending screen, Escape to exit, scene fades, and
Play Mode split into its own runtime layer with a per-block registry.

## v0.7.0 — Narrative blocks

Multi-option Choice Blocks, slash commands, and a Callout block — all
typed straight through, so paragraphs are still paragraphs. Play Mode
renders every block in document order.

## v0.6.2 — Play Mode reading-width fix

Play Mode shares the editor's reading-column definition, so text width,
wrap and typography match between writing and playing.

## v0.6.1 — Selection and layout fixes

A stray focus highlight on Shift+Click removed; scene connection points
moved to left and right so Auto Layout's edges route straight.

## v0.6.0 — Multi-selection and confirm dialogs

Ctrl/Shift multi-selection, multi-item drag and bulk actions in the Content
Browser, and in-app confirmation dialogs.

## v0.5.0 — Content Browser

A hierarchical drag-and-drop Story tree with folders, favourites and
search, built on a generic `ContentNode` so future content types need no
changes to the tree.

---

## Before v0.5.0

The project's written history begins at v0.5.0. Earlier versions are known
from references elsewhere in the notes rather than from entries of their
own: **v0.4.0** brought the writing toolbar and the resizable editor/graph
split, and **v0.3.0** brought Play Mode. They are listed here for
completeness rather than reconstructed in detail.
