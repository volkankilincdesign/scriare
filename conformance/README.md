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
| `golden/NN-name[-x].jsonl` | The expected transcripts every runtime must reproduce | the reference runtime, once it equals the page (E3.2) |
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
  state is unchanged and the next step goes on.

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
| `reference` | the TS reference runtime in Node (E3.2) |
| `godot` | `godot --headless --path engines/godot --script res://tests/conformance_runner.gd -- <story> <script>` |
| `unity-core` | the net8.0 console runner in `engines/unity/dotnet/Scriare.Conformance/` |

`node conformance/check.mjs --runtime <name>` (E3.2) runs every script and
diffs the output against `golden/*.jsonl` **byte for byte, after
normalisation**.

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
| Save and load mid-conversation | 07 | steps 4–5 (runtimes only) |
| 300 scenes, end to end | 14 · `14-stress-300` | 195 steps |
