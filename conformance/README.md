# The Scriare conformance kit

How several copies of Scriare's story rules stay **one behaviour**. The
rules exist in Play Mode (React), the exported page (plain JavaScript), and
from E3.2 on in a TypeScript reference runtime, then Godot and Unity. Every
one of them is held to the same scripted playthroughs.

Written in session E3.1 (16 Dec 2026). The contract below is copied from
`engine/plan.md` §5 and must not drift from it; the format itself is
`docs/engine-format.md`.

## What is here

| Path | What | Written by |
|---|---|---|
| `stories/NN-name.scriare` | The test stories, as the editor saves them | `tools/conformance/make-stories.mjs` (never by hand) |
| `stories/NN-name.scriare-engine` | What the Engine export makes of each | the same generator, calling the app's own exporter |
| `scripts/NN-name[-x].json` | Scripted playthroughs | the same generator |
| `page/NN-name[-x].jsonl` | What a reader of the **exported page** saw, playing each script | `tests/conformance.spec.mjs` (E3.1b) |
| `golden/NN-name[-x].jsonl` | The expected transcripts every runtime must reproduce | the reference runtime (E3.2), only through `check.mjs --write-golden` |
| `reference-cli.mjs` | The reference runtime (`src/shared/engine/`) on the command line | E3.2 |
| `check.mjs` | Runs a runtime over every script and compares | E3.2 (Godot wired in G1.1) |
| `errors/*.scriare-engine`, `errors/expected.json` | Broken engine files every runtime must refuse, and the code and the words each refusal must give | `tools/conformance/make-errors.mjs` (G2), never by hand |
| `cases/evaluator.json` | The evaluator case matrix as an engine runtime meets it: each case's exported variable and conditions (or effects), with the app's answer | `tests/export-evaluator.spec.mjs` (G1.1), never by hand |
| `.build/` | Bundles the generator and the reference CLI compile into | gitignored |

Regenerate the stories with `node tools/conformance/make-stories.mjs`;
`--check` fails if anything on disk differs from what it makes. Two runs
are byte-identical: every id comes from a per-story counter and story 14
from a seeded generator (`make-stress-story.mjs`, seed `20261216`).

The engine files carry `generator: "Scriare"` with **no** app version, so
they do not change with every release.

## The oracle chain

```
 exported HTML page  ──Playwright plays each script──▶  visible transcript   (page/)
   (what a reader actually sees; the oracle)                │
                                                            │ must match on visible events
                                                            ▼
 src/shared/engine (TS reference runtime)  ──────────▶  full transcript (+ variable state)
                                                            │ committed as the goldens (golden/)
                                                            ▼
 Godot runtime, Unity C# core  ──────────────────────▶  must reproduce the goldens exactly
```

- **The exported page is the oracle** because it is what a reader sees.
- **The reference runtime** reads the engine file, not the HTML, so it
  tests the exporter too, and adds the variable state the page cannot show.
  Once it agrees with the page, its transcripts are the goldens.
- **Every engine runtime is judged only against the goldens.** Never
  against another engine, and never "close enough".

## Transcript protocol (JSONL, one event per line)

```
{"t":"scene","id":…,"title":…}
{"t":"line","key":…,"speaker":<entity id>|"@player"|null,"name":<string>|null,"text":…}
{"t":"options","list":[{"i":0,"key":…,"text":…,"kind":"choice"|"dialogue","locked":false,"reason":null}]}
{"t":"choose","i":n}
{"t":"reply","key":…,"speaker":…,"name":…,"text":…}
{"t":"vars","values":{…}}     reference and engine runtimes only; page-oracle transcripts omit it
{"t":"end","kind":"ending"|"stuck"}
{"t":"error","code":…}        scripted invalid actions, e.g. choosing a locked option
{"t":"error","code":…,"message":…}   a file the runtime refuses to load (G2)
```

**When each event is written** (settled here, so every runtime writes them
in the same order):

- `scene` on every entry into a scene, a choice back into the same scene
  included (that is a new walk, engine format §6.1).
- `line` for every line the walk shows, top to bottom, as it reaches them:
  on entry down to the first conversation that holds, and when that
  conversation closes, the lines below it. A line already shown in this
  walk is never written twice ("shown is shown").
- `options` whenever the reader is asked to pick: every available or
  locked option of every choice the walk has shown, then the open
  conversation's lines, in page order. `i` counts from 0 over that list.
- `choose` for the script's pick, then (for a dialogue line) `reply` if
  the line has one and does not leave.
- `end` when nothing is left to pick: `ending` if the scene is an ending
  (no conversation holds and the scene has no choice at all), otherwise
  `stuck`, written after the `options` event that showed nothing
  available (its list may be empty).
- `error` for a scripted `expectError` step the runtime refused; the
  state is unchanged and the next step goes on. No `choose` is written for
  a refused pick. Codes at play time: `locked` (the entry is locked) and
  `no_option` (no such entry is on offer, or the story has ended). A file
  the runtime refuses to load is a one-line transcript: its load-time
  code (`bad_format`, `unsupported_version`, `unknown_step`,
  `missing_target`, `parse_error`, `empty`), format §6.6, and since G2 a
  `message`, the runtime's own sentence naming the problem. No golden holds
  one; the errors pass (*Running the check*) reads them.
- `vars` (reference and engine runtimes only) **immediately before every
  `options` event and every `end` event**: the state at each moment the
  reader is asked to pick, and at the end. `values` is keyed by variable
  id, in the order of the file's `variables`, every variable every time
  (`{}` when the story has none), printed as JSON prints them: a number
  that holds a whole value is `3`, never `3.0` (*settled in E3.2*).
- A `"save"` or `"load"` step writes nothing; a `"load"` with no save
  before it writes `{"t":"error","code":"no_save"}`.

Every event is one line of `JSON.stringify` output: keys in the order the
protocol lists them, no spaces, non-ASCII written as itself (not `\u`
escapes), LF line ends. Engine runtimes are compared with the goldens
**byte for byte**, so this is part of the contract, not a style.

## Script format

```json
{"story":"07-dialogue-spent-repeatable",
 "steps":[0, 1, "save", "load", {"choose":2, "expectError":"locked"}]}
```

A number chooses that option from the last `options` list. `"save"` and
`"load"` round-trip the runner's state mid-story (load into a **fresh**
runner). An object with `expectError` asserts that the runtime refuses the
action and reports that error code. The page driver skips `"save"`,
`"load"` and `expectError` steps: they are for runtimes.

## Runtime CLI contract

```
<cmd> <story-file> <script-file>   →   JSONL on stdout, exit code 0
```

| `--runtime` | Command |
|---|---|
| `reference` | `node conformance/reference-cli.mjs <story> <script>`: the TS reference runtime (`src/shared/engine/`), bundled on first use into `.build/` |
| `godot` | `godot --headless --no-header --path engines/godot --script res://tests/conformance_runner.gd -- <story> <script>` (G1.1). `--no-header` keeps Godot's version banner off stdout. `GODOT` names the binary when `godot` is not on PATH |
| `unity-core` | the net8.0 console runner in `engines/unity/dotnet/Scriare.Conformance/` |

`node conformance/check.mjs --runtime <name>` runs every script and
diffs the output against `golden/*.jsonl` **byte for byte**. See *Running
the check* below.

## Comparison and normalisation

- **Page vs reference:** compared on **visible events only**, with text
  whitespace-normalised. `vars` events are not compared, because the page
  cannot show them.
- **What a page transcript can carry.** The page shows names, not ids: its
  `line` and `reply` events carry `key`, `name` and `text` but no
  `speaker`, and its `scene` events carry the `id` the page now paints as
  `data-scene`. Keys come off the page's own `data-line-id`, `data-key`
  and `data-reply-of` attributes (v0.92.0). How each field is read is
  below, under *How the page is read*.
- **The page prints a speaker's name only when the speaker changes**, but
  every reference transcript records the name on every line. The harness
  applies the same rule (`speakerRun` in `utils/speakerLines.ts`: a run is
  broken by narration, a heading, a divider or a choice) before comparing,
  rather than teaching any runtime a presentation rule.
- **An empty option label** is `""` in the engine file and "Continue" on
  the page (story 01). The harness treats the two as equal.
- **A choice option with a speaker** wears the name on the page
  ("Ada Brooks: Go."); the harness adds it to the runtime's text before
  comparing. (No conformance story has one yet.)
- **How the harness decides where the page prints a name.** The page
  decides once, at export, over the whole scene (`applySpeakerPrefixes`),
  whatever the gates later say. `check.mjs` rebuilds that decision from
  the engine file: a name shows when the speaker changes, and a run is
  broken by narration, a heading, a code block, entering a conditional, a
  list item, entering a quote or callout, a choice and a conversation. Two
  breaks the engine file cannot show, so the harness cannot apply them: a
  divider (`horizontalRule` is dropped) and two quotes or callouts in a
  row (they read as one). No story has either; one that did would show up
  as a name difference, never as a silent pass.
- **Engine runtimes vs goldens:** every event, `vars` included, exactly.
- **A negative control that stays green is a finding about the test**, as
  everywhere else in the project.

## How the page is read (`tests/conformance.spec.mjs`, E3.1b)

`SPEC=conformance npm test` (Windows PowerShell:
`$env:SPEC="conformance"; npm test; Remove-Item Env:SPEC`). For each story
it reads the `.scriare` off disk, runs it through the app's own
`normalizeProject`, Engine exporter and Web Page export, opens the page as
a **file** in the suite's second window, and plays each script by clicking.
Everything is read off attributes the page paints for this purpose;
behaviour never reads them.

| Event | Read from |
|---|---|
| `scene` | `article.scriare-scene`: `data-scene` and the title. Written whenever `data-walk` changes: the page counts its walks, so a choice back into the same scene (a new walk, the same visit) is told apart from a redraw. |
| `line` | Each `[data-line-id]` inside `.scriare-prose`, in page order, the first time it shows in this walk. `name` is the printed `.scriare-speaker` without its `: ` (so only on a change of speaker); `text` is the rest, `<br>` as `\n`, trimmed. A keyed element with no visible text is not a line (the engine file has no step for it either, format §4.1). |
| `options` | Every `button.scriare-choice` in the scene, in page order. `kind` is `dialogue` inside `.scriare-dialogue`; `locked` is `.is-locked`; `reason` is `.scriare-lock-why`; a locked button's `text` is its label only (not the ✕ or the reason). An empty label reads "Continue". |
| `choose` | The script's number, clicked. Asking for a locked or missing option fails the run. |
| `reply` | After saying a line, the newest `[data-reply-of]` for it, if the click added one. Its `key` is the app's own `replyKey` of the line's Key (the sheet's `-r`), asked of the app rather than spelled in the driver. |
| `end` | `ending` when `.scriare-ending` is drawn; `stuck` after an `options` event with nothing available. |

What the spec asserts, besides playing every script to the end it should
reach (11's three dead gates are `stuck`, the rest `ending`) with every
step used:

- re-saving each story through `normalizeProject` gives back its bytes,
  and the exporter gives back the committed `.scriare-engine`, byte for byte;
- four rules read off each transcript on its own, so a broken page goes red
  for its reason and not only because it differs from a recording: **said
  is spent**, **the page waits**, **lock is not hide**, **every choice
  enters a scene** (which keeps `data-walk` honest). Four negative controls
  in `tests/negative-controls.mjs` (`ONLY=conformance`) break the page each
  way and must go red;
- each transcript equals the committed one in `page/`. A missing file is
  written; `WRITE_PAGE=1` rewrites them all, for when the page changes on
  purpose. Review the diff before committing it: the first recording is
  what every later run compares against.

Files here are pinned to LF in `.gitattributes`, so these byte checks
hold on a Windows checkout too.

## Which script checks which rule

Every rule in `engine/integration.md` → *The rules every runtime has to
keep*, and every rule of `docs/engine-format.md` §6, is exercised by at
least one script step.

| Rule | Story · script | The step that checks it |
|---|---|---|
| Plain lines, headings, a linear walk to an ending | 01 · `01-linear` | both steps; the end card |
| An empty option label | 01 · `01-linear` | step 2 |
| Branching | 02 · `02-branch-left`, `-right` | step 1 of each |
| Every comparator × type, NOT, exact strings, AND, a deleted variable | 03 · `03-conditions-comparators` | the options event before and after the lever |
| Choosing a locked option is refused (`locked`) | 03, 04, 07, 09 | each `expectError` step |
| `eq` passes on the defaults | 03 · `-eq` | step 1 |
| Hide vs lock; built lock sentence (display name, and name fallback); the writer's own sentence | 04 · `04-hide-vs-lock` | the first options event; step 3 after the key appears |
| Effects: set, add, subtract, toggle (number, boolean, string), several in order | 05 · `05-effects` | each self-loop's gated lines; `vars` in goldens |
| Effects apply before the target scene's gates are asked | 05, 06 | the self-loops |
| Conditional text, nested in a Conditional, callout, quote and list (every gate counts) | 06 | the first walk |
| Shown is shown above an open conversation | 06 | step 1 ("Be brave." sets the gate's variable) |
| A gate below a conversation is asked when the walk reaches it | 06 | step 2 (the conversation closes) |
| Self-loop: a new walk, the same visit | 06 · step 3; 10 · step 2 | gates flip; the spent line stays spent |
| Said is spent; repeatable; a hidden line appearing; a locked line opening | 07 | steps 2–8 |
| `after`: stay, end, leave with a target, leave with none | 08 | steps 1–6 |
| Leaving lines show no reply | 08 | steps 3 and 6 |
| The page waits; a choice above an open conversation stays on offer; locked lines alone hold the page | 09 | steps 1–3 |
| A conversation is not remembered between visits | 10 | step 5 (back in: the line is on offer again) |
| Endings; stuck on a locked gate, on hidden gates, on a locked-only conversation | 11 · four scripts | each script's end |
| Speakers, the player's name, a deleted and a blank speaker (narration), mentions with stale labels, group paths | 12 | the first walk |
| Unicode (Turkish letters, emoji), a hard break, a very long line, exact string compare | 13 | the first walk |
| Save and load mid-conversation | 07 · 08 · 09 · 17 | the `"save"`, `"load"` steps (runtimes only; the page driver skips them, so the page recordings are unchanged). A save or load writes nothing, so it is a test only because each runtime's conformance runner loads into a FRESH runner (found in G1.1; reference E3.2, Godot G1.3), and the play after it must still equal the golden. 07: a line said twice, a locked line, the conversation open. G2 added 09 (a line said, a locked one, the choice above it, the prose below still waiting), 08 (the first conversation closed, the next one open) and 17 (the conversation closed just before a choice loops back into the scene: a load that forgets it was closed re-offers it). The goldens did not change by a byte: saving is invisible. **What no script can see:** a line reached but not yet read. A transcript reads every line before it writes `options`, so at a scripted save none is waiting. Godot's save/load unit test (a save before every line) is what covers it (below) |
| 300 scenes, end to end | 14 · `14-stress-300` | 195 steps |
| A conversation of `stay` lines that runs out closes, and the walk goes on below it *(E3.3, case A)* | 15 · `15-stay-runs-out` | step 2: the reply, then the line below, then the end |
| A conversation with nothing to offer when the walk reaches it closes there and never holds the page *(E3.3, B)* | 16 · `16-empty-when-reached` | no steps: both lines, then the end, no `options` |
| A conversation closed by an `end` line stays closed when a choice loops back into the same scene *(E3.3, C)* | 17 · `17-closed-stays-closed` | steps 2 and 3: after each loop only the choice is offered |
| A line's effects apply before the runtime asks whether its conversation is spent, and before the gates below it are asked *(E3.3, D)* | 18 · `18-effects-before-close` | step 1: the effect hides the other line, so the conversation closes and the gated text shows |
| A leaving line shows no reply *(E3.3, E)* | none: **guaranteed by the exporter** | The exporter never writes a reply on a `leave` line (format §4.4: `reply` is null), so no file a runtime is given can carry one. `tests/engine-export.spec.mjs` checks it ("a leaving line has no reply and its target"), and an app negative control writing the reply anyway turns that check red. A runtime should still not show one, for a file written by hand |

## Running the check (E3.2)

```
node conformance/check.mjs --runtime reference                  # broken files, then goldens: every event, vars included, exactly
node conformance/check.mjs --runtime reference --against-page   # the page's transcripts, visible events
node conformance/check.mjs --runtime godot --only 01,02         # a prefix filter on script names
node conformance/check.mjs --runtime godot --errors-only        # only the broken files
node conformance/check.mjs --runtime reference --write-golden   # the only way the goldens change
```

One line per script, a diff (`-` expected, `+` the runtime) for every
mismatch, and the exit code: 0 when every script equals, 1 on any
difference, 2 for a runtime that cannot run yet. `unity-core` says "not
built yet" until U1.1 replaces its stub.

**The errors pass (G2).** Before the transcripts, every file in
`errors/` is played with no steps (`errors/no-steps.json`). The runtime
must answer with exactly one event, `{"t":"error","code":…,"message":…}`:
the code `expected.json` names, and a message that contains each of its
`mentions` (the message is the runtime's own sentence, so another runtime
may word it differently, but it must name the problem: the scene, the
missing target, the version, the step kind). A fixture whose code is
`null` must load and play instead. The pass is skipped with `--only`,
`--against-page` and `--write-golden`, and prints its summary **before**
the transcripts': the app suite reads the last line as "N/N".

| Fixture | Code | What is broken (story 02's engine file, one thing changed) |
|---|---|---|
| `empty` | `empty` | nothing in the file |
| `malformed` | `parse_error` | the last 20 characters cut off |
| `bad-format` | `bad_format` | `"format": "scriare-project"` |
| `version-99` | `unsupported_version` | `"formatVersion": 99` |
| `missing-target` | `missing_target` | an option leads to `s-gone` |
| `unknown-step` | `unknown_step` | a `portrait` step that `requires` feature level 2 |
| `shape-variables` | `bad_format` | `"variables"` is a string |
| `shape-steps` | `bad_format` | a scene's `"steps"` is a string |
| `shape-option` | `bad_format` | a choice's option is a number |
| `shape-when` | `bad_format` | an option's `"when"` is a string |
| `byte-order-mark` | plays | a UTF-8 byte-order mark before the file: ignored |

The `shape-` fixtures and the byte-order mark are G2's findings. Valid JSON
of the wrong shape crashed the reference on two such files and Godot on
four, and the byte-order mark was refused by one runtime and played by the
other. Regenerate with `node tools/conformance/make-errors.mjs`
(`--check` fails if anything differs).

**Godot (G1.1).** Before the first run, `check.mjs` imports the project
when Godot's class cache (`engines/godot/.godot/`, gitignored) is missing
or older than a script: on a fresh checkout `class_name`s such as
`ScriareStory` do not resolve until it exists. It then compiles the runner
once (`--check-only`), so a script that does not compile fails at once
with Godot's own message instead of hanging every run. **Godot's exit code
is not trusted:** `--check-only` exits 0 on a parse error, and a run whose
runtime failed to compile can still exit 0 and print a transcript (with
the broken script's functions quietly doing nothing). So for Godot any
`SCRIPT ERROR`/`ERROR` on stderr fails the run, whatever stdout says.
Every run also has a 120 s timeout.

Godot's JSON parser reads every number as a float, and its own
`JSON.stringify` prints `3.0` and sorts keys. The runtime turns whole
floats back into ints on load (`scriare_story.gd`), and the conformance
runner writes JSON exactly as JavaScript does (`tests/js_json.gd`).

**The evaluator matrix for engine runtimes (G1.1).** The 966 condition
and 93 effect cases of `tests/export-evaluator.spec.mjs` need the app, so
that spec also writes them out as `cases/evaluator.json`: each case's
exported variable (its default is the case's starting value) and exported
conditions or effects, beside the app's answer. It is written when
missing and compared on every run (`WRITE_CASES=1` rewrites it, for a
deliberate change only). Godot's unit tests read it:
`godot --headless --no-header --path engines/godot --script res://tests/unit/run_all.gd`.

**The goldens are the reference runtime's own transcripts**, written only
by `--write-golden`, so a rewrite always shows as a diff to review. Both
checks run inside the app suite (`SPEC=conformance`): the goldens, and the
page. A change to the reference that the goldens were rewritten to bless
still goes red against the page.

**Controls.** `node tools/conformance/runtime-controls.mjs --runtime
reference` breaks one rule at a time in `src/shared/engine/` and checks
each turns the goldens red; `--restore` puts back anything an interrupted
run left. Thirteen rules: E3.2's nine (said is spent, repeatable, the page
waits, a conversation remembered between visits, lock treated as hide, NOT
ignored, a comparator off by one, `add` as `set`, an ending not detected)
and E3.3's four (a run-out `stay` conversation never closing, an empty
conversation holding the page, a closed conversation re-offered after a
self-loop, a line's effects applied after the close; `NAME=e3.3` runs just
these). G2 added seven (`NAME=g2`): three for the errors pass
(`unsupported_version` reported as `bad_format`, a byte-order mark not
ignored, a scene's steps not checked to be a list) and four for save and
load, which the goldens see since G2 put saves into scripts 08, 09 and 17
(the state ignored, the said Keys, the closed conversations, the walk's
stopping point). Before G2, "closed conversations not restored" left all
24 goldens green in the reference. U1.2 adds a `unity-core` table to the
same file, with the same rules. Every row's before-text must occur exactly once in its
file, or the row is reported and not run.

**Godot's controls (G1.3)** are `--runtime godot`: the same thirteen rules
broken the same way in `engines/godot/addons/scriare/runtime/`, plus five
for save and load (`NAME=g1.3`): the state ignored on load, the said Keys,
the closed conversations or the waiting lines not restored, and closed
step numbers kept as the floats JSON hands back. For Godot a control is
red when the goldens go red **or** the Godot unit tests do. The unit
tests include `tests/unit/test_save_load.gd`, which plays every script
again with the runner saved through JSON text and replaced by a fresh one
before every line and every pick (about 1,000 round trips), and needs the
transcript to equal the golden byte for byte. That is what sees the two
save/load rule no scripted save can (a line reached but not yet read),
and, before G2, the closed conversations too. It also checks that a bad
state is refused whole. G2 added three Godot rows for the errors pass
(the same breaks as the reference's; the byte-order mark one is seen by
`tests/unit/test_load.gd`, which reads every fixture through
`load_from_text`, because Godot's file reader already skips the mark) and
one for speed: `tests/unit/test_performance.gd` holds every `start()`,
`next()`, `options()` and `choose()` on story 14 to one frame (16 ms),
over its script and a 5,000-pick seeded walk, played twice; a call fails
only if it is over budget both times. 22 rows in all.

**Why E3.3's four exist.** G1.2 broke the Godot runner 24 times, one branch
at a time, and five of the breaks left all twenty goldens green, in the
reference too: no story reached those rules. Stories 15–18 each reach one.
Each of the four mutations turns its own story red and none of the twenty
older scripts (checked when they were added), which is the proof the older
goldens could not see them. The fifth rule, a leaving line's reply, cannot
be reached through a file the app writes (the last row of the table above).
