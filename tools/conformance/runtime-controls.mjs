#!/usr/bin/env node
/**
 * Negative controls for the conformance runtimes (E3.2).
 *
 *   node tools/conformance/runtime-controls.mjs --runtime reference
 *   node tools/conformance/runtime-controls.mjs --runtime reference --restore
 *   NAME=spent node tools/conformance/runtime-controls.mjs --runtime reference
 *   node tools/conformance/runtime-controls.mjs --runtime godot
 *
 * The question every green check has to answer: would it have gone red?
 * Each control breaks ONE rule of docs/engine-format.md §6 in a runtime's
 * source, runs `node conformance/check.mjs --runtime <name>` against the
 * goldens, and reports whether it failed. A control the check survives is
 * a finding about the goldens (no script exercises that rule), and the
 * scripts are what get extended.
 *
 * The same shape as tests/negative-controls.mjs, which owns the app's
 * controls: a pre-flight that refuses to start while a previous run left
 * a sabotage in place (and `--restore` to put it back), the source put
 * back after every control, a crash included. G1.3 adds a `godot` table
 * and U1.2 a `unity-core` table here; one runner, one rule per row.
 *
 * The reference table is thirteen rows: E3.2's nine, and E3.3's four for
 * the rules stories 15–18 were written to see (NAME=e3.3 runs those).
 *
 * The godot table (G1.3) is the same thirteen rules, broken the same way in
 * engines/godot/addons/scriare/runtime/, plus five for save and load
 * (NAME=g1.3 runs those). For Godot "the check" is two runs, and a control
 * is red when either is: `check.mjs --runtime godot` (the goldens) and the
 * Godot unit tests (tests/unit/run_all.gd), whose save/load test plays
 * every script again with a save and a load into a fresh runner at every
 * point. Two save/load rules are only visible there: the goldens' one
 * scripted save (story 07) happens with no conversation closed and no line
 * waiting.
 *
 * G2 adds rows to both tables (NAME=g2 runs them): three for the errors
 * pass (check.mjs plays every fixture in conformance/errors/ before the
 * goldens, so a runtime that gives the wrong code, or a message that does
 * not name the problem, turns the same check red); four to the reference
 * for save and load, which the goldens see since G2 put saves into scripts
 * 08, 09 and 17; and one to Godot for the 16 ms budget (unit tests).
 *
 * G3.1 adds six Godot rows for the importer (NAME=g3.1 runs them), marked
 * `check: "import"`: the goldens and unit tests never load the importer,
 * so for these rows "the check" is engines/godot/tests/import/test_import.mjs
 * alone (a scratch project imported headless by Godot's own importer). The
 * baseline and the final check run all three parts.
 *
 * G3.2 adds ten Godot rows for the drop-in dialogue box and the sample
 * (NAME=g3.2 runs them), marked `check: "ui"`: judged by
 * engines/godot/tests/ui/test_dialogue_box.gd alone, which plays stories
 * 04, 07, 12, 13 and the sample through the box with key presses and
 * clicks. The baseline and the final check run it too.
 *
 * G4 adds seven Godot rows (NAME=g4 runs them) for W-G3's findings and the
 * release. `check: "lint"` rows are judged by
 * engines/godot/tests/lint/test_warnings.mjs (every GDScript warning an
 * error, in a scratch copy: headless Godot prints no warnings, which is how
 * W-G3's shadowed `name` got past every check); `check: "pack"` rows by
 * tools/engines/pack-godot.mjs (the release zips, unzipped and opened as a
 * user would); two more `check: "ui"` rows for a broken story, which used
 * to leave the player an empty box. The baseline and the final check run
 * both new parts too.
 *
 * Every `from` must occur EXACTLY ONCE in its file (G1.2's rule): a
 * pattern that matches twice would break the wrong place, or two places,
 * and still look like a control. Such a row is reported and not run.
 */
import { readFile, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const engine = (p) => join(root, "src/shared/engine", p);
const godot = (p) => join(root, "engines/godot/addons/scriare/runtime", p);
const addon = (p) => join(root, "engines/godot/addons/scriare", p);
const godotBinary = process.env.GODOT ?? "godot";

const TABLES = {
  reference: [
    {
      name: "said is spent: a said line offered again",
      file: engine("runner.ts"),
      from: "      if (this.said.has(line.key) && !line.repeatable) continue;\n",
      to: "      if (false) continue;\n",
    },
    {
      name: "repeatable ignored: a repeatable line spent like any other",
      file: engine("runner.ts"),
      from: "      if (this.said.has(line.key) && !line.repeatable) continue;\n",
      to: "      if (this.said.has(line.key)) continue;\n",
    },
    {
      name: "the page waits: lines below an open conversation shown",
      file: engine("runner.ts"),
      from: "        this.at = i;\n        return;\n",
      to: "        this.at = i;\n        for (let k = i + 1; k < steps.length; k++) if (steps[k].kind === \"line\") this.pending.push(String(k));\n        return;\n",
    },
    {
      name: "a conversation remembered between visits",
      file: engine("runner.ts"),
      from: "    if (fresh || !this.scene || scene.id !== this.scene.id) {\n",
      to: "    if (fresh || !this.scene) {\n",
    },
    {
      name: "lock treated as hide",
      file: engine("runner.ts"),
      from: "          if (!passes && option.whenUnmet !== \"lock\") return; // HIDE\n",
      to: "          if (!passes) return; // HIDE\n",
    },
    {
      name: "NOT ignored",
      file: engine("conditions.ts"),
      from: "  return condition.not ? !result : result;\n",
      to: "  return result;\n",
    },
    {
      name: "one comparator off by one (gte as gt)",
      file: engine("conditions.ts"),
      from: "      case \"gte\": result = x >= y; break;\n",
      to: "      case \"gte\": result = x > y; break;\n",
    },
    {
      name: "add applied as set",
      file: engine("effects.ts"),
      from: "    if (effect.op === \"add\") return now + operand;\n",
      to: "    if (effect.op === \"add\") return operand;\n",
    },
    {
      name: "an ending not detected",
      file: engine("runner.ts"),
      from: "    if (!waiting && !this.scene.steps.some((s) => s.kind === \"choice\")) return \"ending\";\n",
      to: "    if (false) return \"ending\";\n",
    },

    // ── E3.3: four rules no golden saw before stories 15–18 ──────────
    // G1.2 found each of these green on the 20 goldens of E3.2, in Godot
    // and here alike. Each is now held by one new story; NAME=e3.3 runs
    // just these four.
    {
      name: "E3.3 A: a run-out stay conversation never closes (story 15)",
      file: engine("runner.ts"),
      from: "    if (line.after !== \"stay\" || this.offered(dialogue).length === 0) {\n",
      to: "    if (line.after !== \"stay\") {\n",
    },
    {
      name: "E3.3 B: a conversation empty when reached holds the page (story 16)",
      file: engine("runner.ts"),
      from: "        if (this.offered(step).length === 0) {\n          this.closed.add(i);\n          continue;\n        }\n",
      to: "",
    },
    {
      name: "E3.3 C: a closed conversation re-offered after a self-loop (story 17)",
      file: engine("runner.ts"),
      from: "      this.said = new Set();\n      this.closed = new Set();\n    }\n    this.scene = scene;\n",
      to: "      this.said = new Set();\n    }\n    this.closed = new Set();\n    this.scene = scene;\n",
    },
    {
      // Moved, not dropped: a leaving line with a target still applies its
      // effects before entering, so only the close and the walk below see
      // the old values.
      name: "E3.3 D: a line's effects applied after the close check and the walk below (story 18)",
      file: engine("runner.ts"),
      from: "    const line = ref.line as EngineDialogueLine;\n    this.applyEffects(line.effects);\n    this.said.add(line.key);\n\n    if (line.after === \"leave\" && line.target !== null) {\n      return { entered: this.enter(line.target, false), reply: null };\n    }\n\n    const reply: Reply | null =\n      line.after !== \"leave\" && line.reply\n        ? {\n            key: line.reply.key,\n            speaker: line.reply.speaker,\n            name: speakerName(this.story, line.reply.speaker),\n            text: line.reply.text,\n          }\n        : null;\n\n    // `end`, and `leave` with nowhere to go, close the conversation; so\n    // does having nothing left to offer. Then the walk goes on below it.\n    const dialogue = this.scene.steps[ref.step] as EngineDialogueStep;\n    if (line.after !== \"stay\" || this.offered(dialogue).length === 0) {\n      this.closed.add(ref.step);\n      this.walkFrom(ref.step + 1);\n    }\n    return { entered: null, reply };\n",
      to: "    const line = ref.line as EngineDialogueLine;\n    this.said.add(line.key);\n\n    if (line.after === \"leave\" && line.target !== null) {\n      this.applyEffects(line.effects);\n      return { entered: this.enter(line.target, false), reply: null };\n    }\n\n    const reply: Reply | null =\n      line.after !== \"leave\" && line.reply\n        ? {\n            key: line.reply.key,\n            speaker: line.reply.speaker,\n            name: speakerName(this.story, line.reply.speaker),\n            text: line.reply.text,\n          }\n        : null;\n\n    // `end`, and `leave` with nowhere to go, close the conversation; so\n    // does having nothing left to offer. Then the walk goes on below it.\n    const dialogue = this.scene.steps[ref.step] as EngineDialogueStep;\n    if (line.after !== \"stay\" || this.offered(dialogue).length === 0) {\n      this.closed.add(ref.step);\n      this.walkFrom(ref.step + 1);\n    }\n    this.applyEffects(line.effects);\n    return { entered: null, reply };\n",
    },
    {
      name: "G2 errors: unsupported_version reported as bad_format",
      file: engine("story.ts"),
      from: "    throw new StoryError(\n      \"unsupported_version\",\n",
      to: "    throw new StoryError(\n      \"bad_format\",\n",
    },
    {
      name: "G2 errors: a byte-order mark not ignored",
      file: engine("story.ts"),
      from: "  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);\n",
      to: "  // (control: a byte-order mark not ignored)\n",
    },
    {
      name: "G2 errors: a scene's steps not checked to be a list",
      file: engine("story.ts"),
      from: "    if (!Array.isArray(steps)) bad(`\"steps\" in ${where} is missing or is not a list.`);\n",
      to: "    // (control: steps not checked to be a list)\n",
    },
    {
      name: "G2 save/load: loadState ignores the state",
      file: engine("runner.ts"),
      from: "    this.scene = scene;\n    this.values = values;\n    this.said = new Set(state.said ?? []);\n    this.closed = new Set(state.closed ?? []);\n    this.at = state.at;\n    this.pending = [...(state.pending ?? [])];\n    this.started = true;\n",
      to: "    this.started = true;\n",
    },
    {
      name: "G2 save/load: the said Keys not restored",
      file: engine("runner.ts"),
      from: "    this.said = new Set(state.said ?? []);\n",
      to: "    this.said = new Set();\n",
    },
    {
      name: "G2 save/load: closed conversations not restored",
      file: engine("runner.ts"),
      from: "    this.closed = new Set(state.closed ?? []);\n",
      to: "    this.closed = new Set();\n",
    },
    {
      name: "G2 save/load: the walk's stopping point not restored",
      file: engine("runner.ts"),
      from: "    this.at = state.at;\n",
      to: "    this.at = scene.steps.length;\n",
    },
  ],

  // Scriare for Godot (G1.3). Rows 1–13 are the reference table's rules,
  // in the same order; D is a moved span cut from the file by script (the
  // whole dialogue branch of choose(), effects moved after the close and
  // the walk, kept before entering for a leaving line with a target), as
  // in the reference row.
  godot: [
    {
      name: "said is spent: a said line offered again",
      file: godot("scriare_runner.gd"),
      from: "\t\tif _said.has(line.get(\"key\")) and line.get(\"repeatable\") != true:\n\t\t\tcontinue\n",
      to: "\t\tif false:\n\t\t\tcontinue\n",
    },
    {
      name: "repeatable ignored: a repeatable line spent like any other",
      file: godot("scriare_runner.gd"),
      from: "\t\tif _said.has(line.get(\"key\")) and line.get(\"repeatable\") != true:\n\t\t\tcontinue\n",
      to: "\t\tif _said.has(line.get(\"key\")):\n\t\t\tcontinue\n",
    },
    {
      name: "the page waits: lines below an open conversation shown",
      file: godot("scriare_runner.gd"),
      from: "\t\t\t_at = i\n\t\t\treturn\n",
      to: "\t\t\t_at = i\n\t\t\tfor k: int in range(i + 1, steps.size()):\n\t\t\t\tif (steps[k] as Dictionary).get(\"kind\") == \"line\":\n\t\t\t\t\t_pending.append(str(k))\n\t\t\treturn\n",
    },
    {
      name: "a conversation remembered between visits",
      file: godot("scriare_runner.gd"),
      from: "\tif fresh or _scene.is_empty() or scene.get(\"id\") != _scene.get(\"id\"):\n",
      to: "\tif fresh or _scene.is_empty():\n",
    },
    {
      name: "lock treated as hide",
      file: godot("scriare_runner.gd"),
      from: "\t\t\t\tif not passes and option.get(\"whenUnmet\") != \"lock\":\n",
      to: "\t\t\t\tif not passes:\n",
    },
    {
      name: "NOT ignored",
      file: godot("conditions.gd"),
      from: "\treturn not result if condition.get(\"not\") == true else result\n",
      to: "\treturn result\n",
    },
    {
      name: "one comparator off by one (gte as gt)",
      file: godot("conditions.gd"),
      from: "\t\telif compare == \"gte\":\n\t\t\tresult = a >= b\n",
      to: "\t\telif compare == \"gte\":\n\t\t\tresult = a > b\n",
    },
    {
      name: "add applied as set",
      file: godot("effects.gd"),
      from: "\t\tif op == \"add\":\n\t\t\treturn current + operand\n",
      to: "\t\tif op == \"add\":\n\t\t\treturn operand\n",
    },
    {
      name: "an ending not detected",
      file: godot("scriare_runner.gd"),
      from: "\t\tif not has_choice:\n\t\t\treturn \"ending\"\n",
      to: "\t\tif false:\n\t\t\treturn \"ending\"\n",
    },
    {
      name: "E3.3 A: a run-out stay conversation never closes (story 15)",
      file: godot("scriare_runner.gd"),
      from: "\tif after != \"stay\" or _offered(dialogue).is_empty():\n",
      to: "\tif after != \"stay\":\n",
    },
    {
      name: "E3.3 B: a conversation empty when reached holds the page (story 16)",
      file: godot("scriare_runner.gd"),
      from: "\t\t\tif _offered(step).is_empty():\n\t\t\t\t_closed[i] = true\n\t\t\t\tcontinue\n",
      to: "",
    },
    {
      name: "E3.3 C: a closed conversation re-offered after a self-loop (story 17)",
      file: godot("scriare_runner.gd"),
      from: "\t\t_said = {}\n\t\t_closed = {}\n\t_scene = scene\n",
      to: "\t\t_said = {}\n\t_closed = {}\n\t_scene = scene\n",
    },
    {
      name: "E3.3 D: a line's effects applied after the close check and the walk below (story 18)",
      file: godot("scriare_runner.gd"),
      from: "\tvar line: Dictionary = ref.line\n\t_apply_effects(line.get(\"effects\", []))\n\t_said[line.get(\"key\")] = true\n\n\tvar after: Variant = line.get(\"after\")\n\tif after == \"leave\" and line.get(\"target\") != null:\n\t\tvar left_to: Dictionary = _enter(str(line.get(\"target\")), false)\n\t\t_announce_if_settled()\n\t\treturn {\"error\": \"\", \"message\": \"\", \"entered\": left_to, \"reply\": null}\n\n\tvar reply: Variant = null\n\tvar source: Variant = line.get(\"reply\")\n\tif after != \"leave\" and source is Dictionary:\n\t\tvar r: Dictionary = source\n\t\treply = {\n\t\t\t\"key\": r.get(\"key\"),\n\t\t\t\"speaker\": r.get(\"speaker\"),\n\t\t\t\"name\": _story.speaker_name(r.get(\"speaker\")),\n\t\t\t\"text\": r.get(\"text\"),\n\t\t}\n\n\t# `end`, and `leave` with nowhere to go, close the conversation; so\n\t# does having nothing left to offer. Then the walk goes on below it.\n\tvar dialogue: Dictionary = steps[ref.step]\n\tif after != \"stay\" or _offered(dialogue).is_empty():\n\t\t_closed[ref.step] = true\n\t\t_walk_from(int(ref.step) + 1)\n\t_announce_if_settled()\n\treturn {\"error\": \"\", \"message\": \"\", \"entered\": null, \"reply\": reply}\n",
      to: "\tvar line: Dictionary = ref.line\n\t_said[line.get(\"key\")] = true\n\n\tvar after: Variant = line.get(\"after\")\n\tif after == \"leave\" and line.get(\"target\") != null:\n\t\t_apply_effects(line.get(\"effects\", []))\n\t\tvar left_to: Dictionary = _enter(str(line.get(\"target\")), false)\n\t\t_announce_if_settled()\n\t\treturn {\"error\": \"\", \"message\": \"\", \"entered\": left_to, \"reply\": null}\n\n\tvar reply: Variant = null\n\tvar source: Variant = line.get(\"reply\")\n\tif after != \"leave\" and source is Dictionary:\n\t\tvar r: Dictionary = source\n\t\treply = {\n\t\t\t\"key\": r.get(\"key\"),\n\t\t\t\"speaker\": r.get(\"speaker\"),\n\t\t\t\"name\": _story.speaker_name(r.get(\"speaker\")),\n\t\t\t\"text\": r.get(\"text\"),\n\t\t}\n\n\t# `end`, and `leave` with nowhere to go, close the conversation; so\n\t# does having nothing left to offer. Then the walk goes on below it.\n\tvar dialogue: Dictionary = steps[ref.step]\n\tif after != \"stay\" or _offered(dialogue).is_empty():\n\t\t_closed[ref.step] = true\n\t\t_walk_from(int(ref.step) + 1)\n\t_apply_effects(line.get(\"effects\", []))\n\t_announce_if_settled()\n\treturn {\"error\": \"\", \"message\": \"\", \"entered\": null, \"reply\": reply}\n",
    },
    {
      name: "G1.3 save/load: load_state ignores the state (story 07)",
      file: godot("scriare_runner.gd"),
      from: "\t_scene = scene\n\t_values = values\n\t_said = said\n\t_closed = closed\n\t_at = at\n\t_pending = pending\n\t_started = true\n\treturn \"\"\n",
      to: "\treturn \"\"\n",
    },
    {
      name: "G1.3 save/load: the said Keys not restored",
      file: godot("scriare_runner.gd"),
      from: "\t_said = said\n\t_closed = closed\n",
      to: "\t_said = {}\n\t_closed = closed\n",
    },
    {
      name: "G1.3 save/load: closed conversations not restored (unit: round trip)",
      file: godot("scriare_runner.gd"),
      from: "\t_said = said\n\t_closed = closed\n",
      to: "\t_said = said\n\t_closed = {}\n",
    },
    {
      name: "G1.3 save/load: lines reached but not yet read dropped (unit: round trip)",
      file: godot("scriare_runner.gd"),
      from: "\t_pending = pending\n\t_started = true\n",
      to: "\t_pending = pending.slice(0, 0)\n\t_started = true\n",
    },
    {
      name: "G1.3 save/load: closed steps kept as JSON's floats",
      file: godot("scriare_runner.gd"),
      from: "\t\tvar index: Variant = _whole(raw)\n",
      to: "\t\tvar index: Variant = raw\n",
    },
    {
      name: "G2 errors: unsupported_version reported as bad_format",
      file: godot("scriare_story.gd"),
      from: "\t\t_fail(\"unsupported_version\", ",
      to: "\t\t_fail(\"bad_format\", ",
    },
    {
      name: "G2 errors: a byte-order mark not ignored by load_from_text (unit)",
      file: godot("scriare_story.gd"),
      from: "\tif text.begins_with(\"\\uFEFF\"):\n\t\ttext = text.substr(1)\n",
      to: "\t# (control: a byte-order mark not ignored)\n",
    },
    {
      name: "G2 errors: a scene's steps not checked to be a list",
      file: godot("scriare_story.gd"),
      from: "\tif not (steps is Array):\n\t\t_fail(\"bad_format\", \"\\\"steps\\\" in %s is missing or is not a list.\" % where)\n\t\treturn false\n",
      to: "\t# (control: steps not checked to be a list)\n",
    },
    {
      // A frame's worth of work inside next(). (Re-validating story 14 on
      // every call was tried first: it costs 1-3 ms, not a frame, and the
      // budget rightly let it through.)
      name: "G2 perf: next() takes a frame (unit: 16 ms)",
      file: godot("scriare_runner.gd"),
      from: "func next() -> Dictionary:\n\tif _pending.is_empty():\n",
      to: "func next() -> Dictionary:\n\tOS.delay_usec(17_000)\n\tif _pending.is_empty():\n",
    },
    // G3.1: the importer. Judged by the import test alone (see the header).
    {
      name: "G3.1 import: the plugin registers no importer",
      check: "import",
      file: addon("plugin.gd"),
      from: "\tadd_import_plugin(_importer)\n",
      to: "\tpass # (control: no importer registered)\n",
    },
    {
      name: "G3.1 import: the importer returns OK without saving",
      check: "import",
      file: addon("import/scriare_import_plugin.gd"),
      from: "\treturn ResourceSaver.save(resource, \"%s.%s\" % [save_path, _get_save_extension()])\n",
      to: "\treturn OK\n",
    },
    {
      name: "G3.1 import: a broken file imported as a story, its problem dropped",
      check: "import",
      file: addon("import/scriare_import_plugin.gd"),
      from: "\tif problem.code == \"\":\n",
      to: "\tif true:\n",
    },
    {
      name: "G3.1 import: a broken file's import fails (stuck until a manual Reimport)",
      check: "import",
      file: addon("import/scriare_import_plugin.gd"),
      from: "\t\tresource.error_code = problem.code\n",
      to: "\t\tpush_error(\"Scriare: %s will not play. %s: %s\" % [source_file, problem.code, problem.message])\n\t\treturn ERR_PARSE_ERROR\n",
    },
    {
      name: "G3.1 import: from_resource shares the resource's data",
      check: "import",
      file: godot("scriare_story.gd"),
      from: "\tstory.data = resource.data.duplicate(true)\n",
      to: "\tstory.data = resource.data\n",
    },
    {
      name: "G3.1 import: load_from_file without the imported-resource fallback",
      check: "import",
      file: godot("scriare_story.gd"),
      from: "\t\tif ResourceLoader.exists(path):\n",
      to: "\t\tif false:\n",
    },
    // G3.2: the drop-in dialogue box and the sample. Judged by the box's
    // smoke test alone (see the header).
    {
      name: "G3.2 ui: a locked option's reason is not drawn",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t\t\trow.add_child(reason)\n",
      to: "\t\t\treason.queue_free() # (control: reason not drawn)\n",
    },
    {
      name: "G3.2 ui: Enter and Space do not go on",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\tif _state == State.READING and event.is_action_pressed(\"ui_accept\"):\n",
      to: "\tif false:\n",
    },
    {
      name: "G3.2 ui: a click on the box does not go on",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t\taccept_event()\n\t\t_advance()\n",
      to: "\t\taccept_event()\n",
    },
    {
      name: "G3.2 ui: narration shows a (blank) speaker name",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t_speaker.visible = speaker != \"\"\n",
      to: "\t_speaker.visible = true\n",
    },
    {
      name: "G3.2 ui: options appear with nothing focused",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t\t\tbutton.grab_focus()\n",
      to: "\t\t\tpass # (control: no focus)\n",
    },
    {
      name: "G3.2 ui: a locked option is drawn enabled",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t\tbutton.disabled = option.locked\n",
      to: "\t\tbutton.disabled = false\n",
    },
    {
      name: "G3.2 ui: the line picked in a conversation is not drawn",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t\t_queue.append({\"name\": picked.name, \"text\": picked.text})\n",
      to: "\t\tpass # (control: picked line dropped)\n",
    },
    {
      name: "G3.2 ui: keep_lines ignored",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\tif keep_lines > 0 and not _shown.is_empty():\n",
      to: "\tif false:\n",
    },
    {
      name: "G3.2 ui: story_finished never emitted",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\tstory_finished.emit(kind)\n",
      to: "\tpass # (control: never finished)\n",
    },
    {
      name: "G3.2 sample: not the project's main scene",
      check: "ui",
      file: join(root, "engines/godot/project.godot"),
      from: "run/main_scene=\"res://sample/main.tscn\"\n",
      to: "",
    },
    // G4: W-G3's findings and the release.
    {
      name: "G4 lint: W-G3's warning put back (a local `name` shadowing Node's)",
      check: "lint",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "func _said(line: Dictionary) -> String:\n",
      to: "func _said(line: Dictionary) -> String:\n\tvar name: String = \"\"\n\tif name != \"\":\n\t\treturn name\n",
    },
    {
      name: "G4 lint: an unused variable in the runner",
      check: "lint",
      file: godot("scriare_runner.gd"),
      from: "func start() -> Dictionary:\n",
      to: "func start() -> Dictionary:\n\tvar unused: int = 0\n",
    },
    {
      name: "G4 ui: a broken story leaves the box empty",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\t_text.text = \"This story cannot be played. %s\" % message\n",
      to: "",
    },
    {
      name: "G4 ui: story_failed never emitted",
      check: "ui",
      file: addon("ui/scriare_dialogue_box.gd"),
      from: "\tstory_failed.emit(code, message)\n",
      to: "\tpass # (control: never failed)\n",
    },
    {
      name: "G4 pack: the licence left out of the addon zip",
      check: "pack",
      file: join(root, "tools/engines/pack-godot.mjs"),
      from: "  entries.push({ name: \"addons/scriare/LICENSE\", data: license });\n",
      to: "",
    },
    {
      name: "G4 pack: the story's .import left out of the sample (W-G3 finding d)",
      check: "pack",
      file: join(root, "tools/engines/pack-godot.mjs"),
      from: "const SKIP = /^(\\.godot\\/|build\\/|tests\\/)/;\n",
      to: "const SKIP = /^(\\.godot\\/|build\\/|tests\\/)|\\.import$/;\n",
    },
    {
      name: "G4 pack: the Web preset with threads (needs COOP/COEP headers to run)",
      check: "pack",
      file: join(root, "engines/godot/export_presets.cfg"),
      from: "variant/thread_support=false\n",
      to: "variant/thread_support=true\n",
    },
  ],
};

const argv = process.argv.slice(2);
const at = argv.indexOf("--runtime");
const runtime = at >= 0 ? argv[at + 1] : "reference";
const CONTROLS = TABLES[runtime];
if (!CONTROLS) {
  console.error(`No controls for --runtime ${runtime}. Tables: ${Object.keys(TABLES).join(", ")}.`);
  process.exit(2);
}
const named = process.env.NAME?.toLowerCase()
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const selected = CONTROLS.filter((c) => !named?.length || named.some((n) => c.name.toLowerCase().includes(n)));

async function rebuild() {
  if (runtime !== "reference") return;
  const cli = await import(pathToFileURL(join(root, "conformance/reference-cli.mjs")).href);
  await cli.ensureReference({ force: true });
}

function run(command, args) {
  return new Promise((resolve) => {
    execFile(command, args, { cwd: root, maxBuffer: 64 * 1024 * 1024, timeout: 300_000 }, (error, stdout, stderr) =>
      resolve({ error, stdout: String(stdout), stderr: String(stderr) }),
    );
  });
}

/**
 * The conformance check against the goldens; for Godot, its unit tests too,
 * and the import test (G3.1). Red when any part is. `kind` "import" runs
 * the import test alone (rows marked `check: "import"`); "all" runs every
 * part (the baseline and the final check).
 */
async function check(kind = "conformance") {
  if (kind === "import") return importTest();
  if (kind === "ui") return uiTest();
  if (kind === "lint") return lintTest();
  if (kind === "pack") return packTest();
  const golden = await run(process.execPath, [join(root, "conformance/check.mjs"), "--runtime", runtime, "--quiet"]);
  // The errors pass (G2) prints its own summary before the goldens'.
  const lines = golden.stdout.trim().split("\n");
  const errorsLine = lines.find((l) => / error fixtures answered /.test(l));
  const parts = [{ red: Boolean(golden.error), out: [errorsLine, lines.pop()].filter(Boolean).join(" · ") }];
  if (runtime === "godot") {
    // Godot's exit code is not trusted (G1.1): a script that fails to
    // compile can still exit 0. Green only when the runner says so.
    const unit = await run(godotBinary, [
      "--headless", "--no-header", "--path", join(root, "engines/godot"),
      "--script", "res://tests/unit/run_all.gd",
    ]);
    const passed = !unit.error && /^all unit tests$/m.test(unit.stdout) && !/SCRIPT ERROR|Parse Error/.test(unit.stderr);
    const failing = unit.stdout.split("\n").filter((l) => l.startsWith("✗")).map((l) => l.replace(/^✗ /, ""));
    parts.push({ red: !passed, out: passed ? "unit tests green" : `unit tests RED${failing.length ? `: ${failing.join("; ")}` : ""}` });
  }
  if (kind === "all" && CONTROLS.some((c) => c.check === "import")) parts.push(await importTest());
  if (kind === "all" && CONTROLS.some((c) => c.check === "ui")) parts.push(await uiTest());
  if (kind === "all" && CONTROLS.some((c) => c.check === "lint")) parts.push(await lintTest());
  if (kind === "all" && CONTROLS.some((c) => c.check === "pack")) parts.push(await packTest());
  return { red: parts.some((p) => p.red), out: parts.map((p) => p.out).join(" | ") };
}

/** engines/godot/tests/import/test_import.mjs: green only on its own "N/N" with N = N. */
async function importTest() {
  const r = await run(process.execPath, [join(root, "engines/godot/tests/import/test_import.mjs")]);
  const summary = r.stdout.match(/^(\d+)\/(\d+) import checks passed$/m);
  const green = !r.error && summary !== null && summary[1] === summary[2];
  const failing = r.stdout.split("\n").filter((l) => l.startsWith("✗")).map((l) => l.replace(/^✗ /, "").replace(/ — .*/, ""));
  return { red: !green, out: green ? `import ${summary[0].split(" ")[0]}` : `import RED${failing.length ? `: ${failing.join("; ")}` : ""}` };
}

/**
 * engines/godot/tests/ui/test_dialogue_box.gd (G3.2): green only on its own
 * "N/N" with N = N, exit 0 and no script error (Godot's exit code alone is
 * not trusted, G1.1). The test quits itself after 60 s if it hangs.
 */
async function uiTest() {
  const r = await run(godotBinary, [
    "--headless", "--no-header", "--path", join(root, "engines/godot"),
    "--script", "res://tests/ui/test_dialogue_box.gd",
  ]);
  const summary = r.stdout.match(/^(\d+)\/(\d+) dialogue box checks passed$/m);
  const green = !r.error && summary !== null && summary[1] === summary[2] && !/SCRIPT ERROR|Parse Error/.test(r.stderr);
  const failing = r.stdout.split("\n").filter((l) => l.startsWith("✗")).map((l) => l.replace(/^✗ /, "").replace(/ — .*/, ""));
  return { red: !green, out: green ? `ui ${summary[1]}/${summary[2]}` : `ui RED${failing.length ? `: ${failing.slice(0, 3).join("; ")}${failing.length > 3 ? ` (+${failing.length - 3})` : ""}` : summary ? "" : " (no summary: script error or hang)"}` };
}

/** engines/godot/tests/lint/test_warnings.mjs (G4): green only on its own "N/N" with N = N. */
async function lintTest() {
  const r = await run(process.execPath, [join(root, "engines/godot/tests/lint/test_warnings.mjs")]);
  const summary = r.stdout.match(/^(\d+)\/(\d+) scripts load with every warning an error$/m);
  const green = !r.error && summary !== null && summary[1] === summary[2];
  const first = r.stdout.split("\n").find((l) => l.startsWith("  res://"))?.trim();
  return { red: !green, out: green ? `lint ${summary[1]}/${summary[2]}` : `lint RED${first ? `: ${first}` : ""}` };
}

/** tools/engines/pack-godot.mjs (G4): green only on its own "N/N" with N = N. */
async function packTest() {
  const r = await run(process.execPath, [join(root, "tools/engines/pack-godot.mjs")]);
  const summary = r.stdout.match(/^(\d+)\/(\d+) pack checks passed$/m);
  const green = !r.error && summary !== null && summary[1] === summary[2];
  const failing = r.stdout.split("\n").filter((l) => l.startsWith("✗")).map((l) => l.replace(/^✗ /, "").replace(/ — .*/, ""));
  return { red: !green, out: green ? `pack ${summary[1]}/${summary[2]}` : `pack RED${failing.length ? `: ${failing.join("; ")}` : ""}` };
}

const occurrences = (text, from) => (from === "" ? 0 : text.split(from).length - 1);

/* ── pre-flight: never start on a source a previous run left broken ── */

{
  const sabotaged = [];
  for (const c of CONTROLS) {
    const text = await readFile(c.file, "utf8");
    if (!text.includes(c.from) && text.includes(c.to)) sabotaged.push(c);
    else if (!text.includes(c.from)) console.log(`?  stale control (neither its before nor its after is there): ${c.name}`);
  }
  if (argv.includes("--restore")) {
    for (const c of sabotaged) {
      await writeFile(c.file, (await readFile(c.file, "utf8")).replace(c.to, c.from), "utf8");
      console.log(`↺  restored: ${c.name}`);
    }
    await rebuild();
    console.log(sabotaged.length ? `${sabotaged.length} restored.` : "Nothing was left sabotaged.");
    process.exit(0);
  }
  if (sabotaged.length) {
    for (const c of sabotaged) console.log(`!  STILL SABOTAGED: ${c.name}`);
    console.log(`Run \`node tools/conformance/runtime-controls.mjs --runtime ${runtime} --restore\` first.`);
    process.exit(2);
  }
}

const baseline = await check("all");
if (baseline.red) {
  console.log(`The check is red before any sabotage (${baseline.out}); fix that first.`);
  process.exit(2);
}

let caught = 0;
for (const c of selected) {
  const original = await readFile(c.file, "utf8");
  const count = occurrences(original, c.from);
  if (count !== 1) {
    console.log(`?  COULD NOT APPLY (its before-text occurs ${count} times, not once): ${c.name}`);
    continue;
  }
  let result;
  try {
    await writeFile(c.file, original.replace(c.from, c.to), "utf8");
    await rebuild();
    result = await check(c.check);
  } finally {
    await writeFile(c.file, original, "utf8");
  }
  if (result.red) caught++;
  console.log(`${result.red ? "✓ CAUGHT    " : "✗ NOT CAUGHT"}  ${c.name}  — ${result.out}`);
}
await rebuild();

const after = await check("all");
console.log(`\n${caught}/${selected.length} controls went red; restored, the check is ${after.red ? "RED (!)" : "green again"}.`);
process.exit(caught === selected.length && !after.red ? 0 : 1);
