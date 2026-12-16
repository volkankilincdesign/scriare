# Scriare for Godot

*Scriare for Godot 0.1.0.*

Plays stories written in [Scriare](https://github.com/volkankilincdesign/scriare)
inside a Godot game: lines, choices, conditions, effects and
conversations, with the same rules the app plays them by.

You write the story in Scriare, export it from **Export ▸ Engine** as a
`.scriare-engine` file, and this addon reads that file. The addon is the
**rules**: it tells your game what to show and what the player may pick.
To see a story play on day one it also ships a plain **dialogue box** you
can drop into a scene and restyle (*The dialogue box*, below); a game
with its own UI ignores the box and calls the runner directly (*Ten
lines*).

- **Godot 4.8**, standard build. Plain GDScript, statically typed; no C#,
  so it exports to the web.
- **Engine file `formatVersion` 1.** A file from a newer format is refused
  with a readable error, never half-played.
- **Held to the app.** This runtime must reproduce, byte for byte, the
  transcripts Scriare's own exported page produces for 24 test
  playthroughs (the repo's `conformance/` folder), and refuse 10 broken
  files with the right error. It is not "close enough": it is checked.
- MIT licence, like Scriare.

## Install

1. Copy `addons/scriare/` into your project's `addons/` folder.
2. **Project ▸ Project Settings ▸ Plugins**, tick *Scriare*. The plugin
   adds the importer: every `.scriare-engine` file in the project is
   imported as a story, and imported again whenever you export over it
   from Scriare (see *Importing*).
3. Put your exported `.scriare-engine` file anywhere under `res://`.

## The dialogue box

`addons/scriare/ui/ScriareDialogueBox.tscn` plays a story with no code:

1. Drop `ScriareDialogueBox.tscn` into a scene (it fills its parent and
   draws a panel along the bottom).
2. Drag your imported `.scriare-engine` file onto its **Story** slot in
   the Inspector.
3. Press Play.

It shows one line at a time, with the speaker's name above it (none for
narration). When nothing is left to read it shows what the player may
pick, under the last line. A locked option is drawn disabled, with its
reason underneath. Picking a line in a conversation shows that line, then
the reply.

| To | Mouse | Keyboard | Gamepad |
|---|---|---|---|
| Go on to the next line | click the box | Enter, Space | A |
| Move between options | | ↑ ↓ | D-pad |
| Pick an option | click it | Enter, Space | A |

These are Godot's own `ui_accept`, `ui_up` and `ui_down` actions, so
rebinding them in **Project Settings ▸ Input Map** rebinds the box too.

**In the Inspector:** `story`; `autostart` (on: play as soon as the box is
ready; off: call `play()` yourself); `keep_lines` (0: one line at a time;
more: that many of the scene's earlier lines stay above the current one,
dimmed, and clear when a new scene starts).

**From code:** `play(resource = null)` starts (again) from the beginning;
`play_story(story)` plays a `ScriareStory` you loaded yourself;
`advance()` and `choose(i)` do what a press does; `get_runner()` returns
the `ScriareRunner` for `get_var`, `set_var`, `save_state` and its
signals. The box's own signals are `story_finished(kind)`, with
`"ending"`, or `"stuck"` when every option on offer is locked; and
`story_failed(code, message)` when the story cannot be played.

**A story that cannot be played** (a broken or unfinished export, or no
story in the slot) never leaves an empty box: the box shows one plain
line, *This story cannot be played.* and the sentence naming the problem,
the Output gets the same with its code, and `story_failed` fires
(`"no_story"` when the slot is empty, otherwise a code from *Error
codes*). Nothing on the box responds until a story that plays is given to
`play()`.

### Restyling it

Nothing about the look is in the script. Colours, fonts, sizes and the
panel and button frames are in `ui/scriare_theme.tres`: open it in the
Theme editor, or give the box (or any parent) your own theme. The box's
labels use four type variations you can style separately:
`ScriareSpeaker` (the name), `ScriareReason` (a locked option's reason),
`ScriareKept` (lines kept by `keep_lines`) and `ScriareHint` (the small
*Continue*). Where the box sits is the **Panel** node's anchors; its
nodes (`Panel/Body/Speaker`, `Text`, `Hint`, `Options`, `Kept`) can be
moved, restyled or given fonts like any Control. Make the scene local
(right-click it ▸ *Editable Children*, or duplicate the `.tscn`) before
changing nodes, so an addon update does not overwrite your changes.

### Make it a side column

The look of a conversation that stays on the page (Disco Elysium, Narrat)
is two changes, no code:

1. Select the box's **Panel** node. In the toolbar, **Anchor preset ▸
   Right Wide**, then set **Offset Left** to minus the width you want (for
   example `-480`) and leave a margin on the other sides.
2. Select the box itself and set **Keep Lines** to, say, `4`.

The scene's earlier lines now stay above the current one in the column,
dimmed (style them with `ScriareKept`).

### The sample

`sample/main.tscn` is the project's main scene: **F5** plays
`sample/stories/sample.scriare-engine` in the box, full window, and Enter
plays it again at the end. Export any story from Scriare over that file
and press F5 again to play yours (the importer picks it up, no restart).
`sample.scriare` beside it is the same story as a Scriare project: open
it in Scriare to see how it was written. Both are generated by
`tools/engines/make-godot-sample.mjs` in the Scriare repo, with the app's
own exporter.

**Settings this project uses** (Godot 4.8 drops comments from
`project.godot` when it saves it, so they are here instead):

- `gdscript/warnings/untyped_declaration=2`: an untyped declaration is an
  error, so the addon stays statically typed.
- `gdscript/warnings/directory_rules={"res://addons": 1}`: Godot skips
  warnings in `addons/` by default; this includes them, or the rule above
  would not cover the addon at all. (Godot 4.7 and older wrote this as
  `exclude_addons=false`; 4.8 converts it on opening the project.)
- In the Scriare repo, `engines/godot/tests/lint/test_warnings.mjs` goes
  further: in a scratch copy of the project it turns **every** GDScript
  warning into an error and loads every script, so a warning the editor
  would show cannot slip in unnoticed. (Headless Godot prints no
  warnings, only errors.)
- The `.import` file beside each imported story is committed with it, as
  Godot's documentation advises (commit `*.import`, ignore only
  `.godot/`): it keeps the story's uid, which `main.tscn` refers to, and
  its import settings. Do the same in your own project.

**Fonts.** The box uses Godot's default font, which covers Turkish and
the other Latin scripts, and falls back to the system's fonts for emoji
and for scripts it lacks. To ship one font everywhere, set it in the
theme (`default_font`).

## Ten lines

```gdscript
var story := ScriareStory.load_from_file("res://story.scriare-engine")
var problem := story.validate()
if problem.code != "":
    push_error(problem.message)
    return
var runner := ScriareRunner.new(story)
runner.start()
while runner.can_continue():
    var line := runner.next()
    print(line.text if line.name == null else "%s: %s" % [line.name, line.text])
```

`load_from_file` works in the editor and in an exported game alike: an
export packs the imported story, not the file's text, and
`load_from_file` reads the imported story when the text is not there.

Then show `runner.options()` as buttons, and when the player picks one,
call `runner.choose(option.i)` and read on with `can_continue()` /
`next()` again. When `runner.end_kind()` is `"ending"` (or `"stuck"`),
the story is over.

The loop a game runs, in full:

```gdscript
func show_what_is_next() -> void:
    while runner.can_continue():
        show_line(runner.next())          # your UI
    if runner.end_kind() != "":
        story_over(runner.end_kind())     # "ending" or "stuck"
        return
    show_options(runner.options())        # your UI; calls pick(i) on a press

func pick(i: int) -> void:
    var result := runner.choose(i)
    if result.error != "":
        return                            # "locked": the button should have been disabled
    if result.reply != null:
        show_line(result.reply)           # a conversation's answer
    show_what_is_next()
```

## Importing

With the plugin enabled, Godot imports each `.scriare-engine` file as a
`ScriareStoryResource`, the way it imports a PNG as a texture. Load it
like any resource and make a story from it:

```gdscript
const STORY := preload("res://story.scriare-engine")
var story := ScriareStory.from_resource(STORY)
```

- **Export again, play again.** Export from Scriare over the same file
  and switch back to Godot: the editor notices the file changed and
  imports it again, so the next run plays the new version. No restart.
  (Scriare writes the export to a hidden temporary file and renames it,
  so Godot never sees a half-written file.)
- **Godot looks when its window comes back into focus.** The editor scans
  for changed files when you switch back to it, which is exactly the
  Scriare-to-Godot switch above. A file changed while Godot stays in
  front (written by a script or a sync tool, say) is not seen until you
  click away and back, or use **Project ▸ Reload Current Project**.
- **A broken file says so at once.** If a file cannot be played, the
  editor's **Output** shows its error code and a sentence naming the
  problem when it is imported, for example *Scriare:
  res://story.scriare-engine will not play. parse_error: The file is not
  valid JSON: Expected ',' (line 84).* The game gets the same code and
  sentence from `validate()`; it never plays the old version instead.
- **Fixing it is enough.** Godot does not retry an import that failed, so
  the importer never fails one: a broken file is imported as a resource
  holding its problem. Fix the file, or export it again, and it is
  imported again on its own, with no manual *Reimport*.
- **Same story either way.** A story from an imported resource plays
  exactly as one read from the file: the tests play every conformance
  script both ways and compare them byte for byte.

## API

### `ScriareStory` (RefCounted)

| Member | What it does |
|---|---|
| `ScriareStory.load_from_file(path)` | Reads and parses a file. Always returns a story; check it with `validate()`. |
| `ScriareStory.load_from_text(text)` | The same, from a String. A leading byte-order mark is ignored. |
| `ScriareStory.from_resource(resource)` | The story an imported file holds (a `ScriareStoryResource` from `load()` or `preload()`), with its own copy of the data. Check it with `validate()`; a file the importer found broken gives its code and message here. |
| `validate() -> Dictionary` | `{code, message}`; `code` is `""` when the story can be played. See *Error codes*. |
| `is_valid() -> bool` | `validate().code == ""`. |
| `get_title() -> String` | The story's title. |
| `speaker_name(speaker) -> Variant` | The name to show for a speaker id: a character's, the player's name for `"@player"`, or `null` for narration. |
| `data` | The parsed file, for anything the API does not cover. Treat it as read only. |

### `ScriareStoryResource` (Resource)

What the importer makes of a `.scriare-engine` file. You rarely touch its
fields: pass it to `ScriareStory.from_resource`.

| Member | What it holds |
|---|---|
| `title` | The story's title. |
| `format_version` | The file's `formatVersion` (`0` for a broken file). |
| `error_code`, `error_message` | Empty for a playable story; otherwise the code and sentence `validate()` gives. |
| `data` | The parsed file (stored, not shown in the inspector). |

### `ScriareRunner` (RefCounted)

| Member | What it does |
|---|---|
| `ScriareRunner.new(story)` | A runner for one playthrough. |
| `start() -> Dictionary` | Begins at the start scene, every variable at its default. Returns the scene `{id, title, …}`. |
| `can_continue() -> bool` | Is a line waiting to be read? |
| `next() -> Dictionary` | The next line: `{key, form, speaker, name, text}` (plus `level` for headings, `number` for numbered list items). |
| `options() -> Array[Dictionary]` | What the player may pick now, in page order: `{i, key, text, kind, locked, reason, speaker, name}`. `kind` is `"choice"` or `"dialogue"`. A locked option is shown, disabled, with `reason` (a whole sentence, written by the app). A hidden one is simply not in the list. |
| `choose(i) -> Dictionary` | Picks entry `i` of `options()`. Returns `{error, message, entered, reply}`: `error` is `""` on success; `entered` is the scene a choice went to (or `null`); `reply` is a conversation's answer `{key, speaker, name, text}` (or `null`). |
| `end_kind() -> String` | `"ending"`, `"stuck"` (nothing on offer can be picked), or `""` while the story goes on. |
| `current_scene() -> Dictionary` | The scene the player is in. |
| `get_var(name_or_id)` | A variable's value, by its name in Scriare or its id. |
| `set_var(name_or_id, value) -> String` | Sets a variable from your game. The value must be of the variable's type. Returns `""` or `"bad_value"`. |
| `all_values() -> Dictionary` | Every variable's value, keyed by id. |
| `save_state() -> Dictionary` | Everything needed to carry on later from exactly here. See *Saving*. |
| `load_state(state) -> String` | Restores a saved state. Returns `""` or `"bad_state"`. |

`key` on every line and option is the same Key as Scriare's spreadsheet
export, so a translated CSV joins the story on it.

Errors never raise: `choose`, `set_var` and `load_state` return a code,
and `validate` returns `{code, message}`.

### Signals

For a UI that would rather listen than poll. The methods return the same
things, so use either.

| Signal | When |
|---|---|
| `line_shown(line)` | `next()` handed out a line. |
| `options_ready(options)` | Nothing waits to be read and the player has something to pick. |
| `effect_applied(variable_id, value)` | A choice or a conversation line changed a variable. |
| `scene_entered(scene)` | The story entered a scene (a choice back into the same scene included). |
| `ended(kind)` | `"ending"`, or `"stuck"` (emitted after `options_ready`). |

`load_state()` emits nothing: after a load, read on with `can_continue()`,
`next()` and `options()`, as after `start()`.

## Saving

```gdscript
var text := JSON.stringify(runner.save_state())   # keep it anywhere: a file, a save slot

# later, in a new runner made from the same story:
var again := ScriareRunner.new(story)
if again.load_state(JSON.parse_string(text)) != "":
    push_error("This save does not fit the story.")
```

- **Save at any moment**: between two lines, with a conversation open,
  with options on offer. After a load the player sees exactly what they
  would have seen. (Checked: every test playthrough is played again with a
  save and a load into a fresh runner before every line and every pick,
  and must not change by one byte.)
- The state is plain data (`stateVersion`, `scene`, `values`, `said`,
  `closed`, `at`, `pending`): Strings, numbers, bools, Arrays. It goes
  through `JSON.stringify` / `JSON.parse_string` or `var_to_str` as is;
  numbers coming back as floats are fine.
- `load_state` checks the whole state before changing anything. A state
  that does not fit the story returns `"bad_state"` and leaves the runner
  as it was.
- **Not in 0.1: saves across story edits.** A save made with one export
  of a story is for that export. After you edit and re-export, an old save
  may be refused (a scene was deleted) or resume somewhere that has
  changed. Keep saves and story versions together while developing.

## How the story plays

The same rules as Scriare's Play Mode and exported page, from the format
spec (`docs/engine-format.md` §6 in the Scriare repo):

- **Conditional text is decided when the walk reaches it**, and stays as
  shown; every nested gate counts.
- **The page waits**: lines below an open conversation are not shown
  until it closes.
- **Said is spent**: a conversation line, once said, is not offered again
  (unless it is repeatable). A conversation with nothing left to offer
  closes, and the story reads on below it.
- **A choice back into the same scene** carries on the same visit (said
  stays said, closed stays closed); entering any other scene starts a new
  one.
- **Locked is not hidden**: an option whose condition fails is either
  hidden or shown locked with its reason, as the writer chose.
- A scene with no choice in it is an **ending**, once nothing holds the
  page.

## Error codes

A story that cannot be played is refused whole, before it starts, never
half-played. `validate()` gives the code, for your game to act on, and a
`message`: one plain sentence that names the problem and where it is,
written for the person who has to fix the file. Show it in a debug
overlay, or `push_error` it, as the ten lines above do.

| Code | From | Meaning | Example message |
|---|---|---|---|
| `empty` | `validate()` | The file is empty, or could not be opened. | The file is empty. |
| `parse_error` | `validate()` | The file is not valid JSON (cut off, or edited by hand). | The file is not valid JSON: Expected ',' (line 84). |
| `bad_format` | `validate()` | Not a Scriare engine file, or part of it has the wrong shape: a list where the format has an object, or the other way round. | "steps" in scene "The Fork" is missing or is not a list. |
| `unsupported_version` | `validate()` | A `formatVersion` this runtime does not read. | This file is formatVersion 99; this runtime reads 1. A newer version of the runtime is needed to play it. |
| `unknown_step` | `validate()` | A step kind from a newer Scriare, named with the feature level that reads it. Never skipped silently. | Step kind "portrait" in scene "The Fork" needs a runtime that reads feature level 2; this one reads 1. |
| `missing_target` | `validate()` | The start scene, a choice or a conversation line points at a scene that is not in the file; or a speaker, condition or effect names a character or variable that is not. | An option in scene "The Fork" leads to "s-gone", which is not in the file. |
| `locked` | `choose()` | The option is locked. | |
| `no_option` | `choose()` | There is no such option on offer (or the story has ended). | |
| `not_started` | `choose()` | `start()` or `load_state()` was not called. | |
| `bad_value` | `set_var()` | No such variable, or a value of the wrong type. | |
| `bad_state` | `load_state()` | The saved state does not fit this story. | |

The six load codes are held by fixtures in the Scriare repo
(`conformance/errors/`): ten broken copies of a real export, each refused
with its code and a message that names the problem, in this runtime and
in the reference. A byte-order mark at the start of the file (some
editors add one when you save by hand) is ignored, not an error.

## Performance

Each call is meant to fit in a frame. On the 300-scene stress story (a
740 KB file), played headless on a 2-core Linux machine:

- **About 35,000 to 50,000 calls a second**; a call takes 0.02–0.03 ms on
  average, and the slowest single `start()`, `next()`, `options()` or
  `choose()` seen was under 1 ms.
- **Checked against a 16 ms budget** (one frame at 60 fps): the unit tests
  play that story through its test script and a 5,000-pick random walk,
  twice, and fail if any one call takes 16 ms or more both times.
- **Loading is not per frame**: reading and checking that file takes
  about 25–45 ms, or about 75 ms from the imported resource (loading it
  and copying its data). Load a story once, at a loading screen or when
  the scene opens, not inside `_process`.

## Versions

| Scriare for Godot | Reads `formatVersion` | Tested with | Godot |
|---|---|---|---|
| 0.1.0 | 1 | Scriare 0.92.8 | 4.8 |

Changes: `engines/godot/CHANGELOG.md`.
