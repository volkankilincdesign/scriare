extends RefCounted
## Save and load (G1.3).
##
## 1. SAVE ANYWHERE IS INVISIBLE. Every conformance script is played again
##    with the runner saved through JSON text and replaced by a FRESH runner
##    before every line is read and every step is taken (tests/transcript.gd,
##    round_trip on). The transcript must still equal the golden, byte for
##    byte. The goldens' one scripted save/load (story 07) catches a load
##    that drops the values, the said Keys or the walk; this catches the
##    rest: conversations closed earlier in the visit (stories 08, 15–18)
##    and lines reached but not yet read (every scene with prose).
## 2. A BAD STATE IS REFUSED WHOLE: load_state() returns "bad_state" and the
##    runner is left exactly as it was.
## 3. The state is plain data, and survives JSON text unchanged.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Runner := preload("res://addons/scriare/runtime/scriare_runner.gd")
const Transcript := preload("res://tests/transcript.gd")
const JsJson := preload("res://tests/js_json.gd")


## {name, passed, failed, failures: PackedStringArray}
static func run() -> Dictionary:
	var failures: PackedStringArray = []
	var passed: int = 0
	var conformance: String = ProjectSettings.globalize_path("res://").path_join("../../conformance").simplify_path()

	# ── 1. every golden, with a round trip at every point ────────────
	var scripts: PackedStringArray = DirAccess.get_files_at(conformance.path_join("scripts"))
	var round_trips: int = 0
	var played: int = 0
	for file: String in scripts:
		if not file.ends_with(".json"):
			continue
		var name: String = file.get_basename()
		var script: Variant = JSON.parse_string(FileAccess.get_file_as_string(conformance.path_join("scripts").path_join(file)))
		if not (script is Dictionary):
			failures.append("%s: the script is not a JSON object" % name)
			continue
		var story: Story = Story.load_from_file(conformance.path_join("stories").path_join(str((script as Dictionary).get("story")) + ".scriare-engine"))
		var golden: String = FileAccess.get_file_as_string(conformance.path_join("golden").path_join(name + ".jsonl"))
		var result: Dictionary = Transcript.play(story, (script as Dictionary).get("steps", []), true)
		var got: String = "\n".join(result.lines as PackedStringArray) + "\n"
		played += 1
		round_trips += int(result.round_trips)
		if result.crashed:
			failures.append("%s: load_state refused a state save_state wrote" % name)
		elif got != golden:
			failures.append("%s: with a save/load at every point, the transcript differs from the golden at line %d" % [name, _first_difference(golden, got)])
		else:
			passed += 1
	if played == 0:
		failures.append("no conformance scripts found in %s" % conformance)

	# ── 2. bad states are refused whole ──────────────────────────────
	var story07: Story = Story.load_from_file(conformance.path_join("stories/07-dialogue-spent-repeatable.scriare-engine"))
	var runner: Runner = Runner.new(story07)
	runner.start()
	while runner.can_continue():
		runner.next()
	runner.choose(0)
	var good: Dictionary = runner.save_state()
	var good_text: String = JsJson.stringify(good)
	var bad: Array[Array] = [
		["not a Dictionary", "a string"],
		["stateVersion 2", _with(good, "stateVersion", 2)],
		["stateVersion missing", _without(good, "stateVersion")],
		["an unknown scene", _with(good, "scene", "no-such-scene")],
		["values missing", _without(good, "values")],
		["a number variable holding text", _with(good, "values", _with(good.values, good.values.keys()[0], "three"))],
		["a said Key that is not text", _with(good, "said", [7])],
		["a closed step past the scene", _with(good, "closed", [999])],
		["a closed step of 1.5", _with(good, "closed", [1.5])],
		["a walk past the scene", _with(good, "at", 999)],
		["a pending path that is not a line", _with(good, "pending", ["1"])],
		["a pending path that is not a path", _with(good, "pending", ["x"])],
	]
	for case: Array in bad:
		var fresh: Runner = Runner.new(story07)
		var code: String = fresh.load_state(case[1])
		if code != "bad_state":
			failures.append("load_state accepted %s (returned \"%s\")" % [case[0], code])
		elif fresh.can_continue() or not fresh.options().is_empty():
			failures.append("load_state refused %s but changed the runner" % case[0])
		else:
			passed += 1
	# A refused load leaves a playing runner as it was.
	var before: String = JsJson.stringify(runner.save_state())
	runner.load_state(_with(good, "scene", "no-such-scene"))
	if JsJson.stringify(runner.save_state()) == before:
		passed += 1
	else:
		failures.append("a refused load_state changed a runner that was playing")

	# ── 3. plain data, unchanged through JSON text ───────────────────
	var again: Runner = Runner.new(story07)
	if again.load_state(JSON.parse_string(good_text)) == "" and JsJson.stringify(again.save_state()) == good_text:
		passed += 1
	else:
		failures.append("save → JSON → load → save is not the same state")
	if _plain(good):
		passed += 1
	else:
		failures.append("save_state holds something other than plain data: %s" % good_text)

	return {
		"name": "save and load (%d scripts, %d round trips)" % [played, round_trips],
		"passed": passed,
		"failed": failures.size(),
		"failures": failures,
	}


static func _with(d: Dictionary, key: Variant, value: Variant) -> Dictionary:
	var copy: Dictionary = d.duplicate(true)
	copy[key] = value
	return copy


static func _without(d: Dictionary, key: Variant) -> Dictionary:
	var copy: Dictionary = d.duplicate(true)
	copy.erase(key)
	return copy


static func _plain(value: Variant) -> bool:
	if value == null or value is bool or value is int or value is float or value is String:
		return true
	if value is Array:
		for item: Variant in value:
			if not _plain(item):
				return false
		return true
	if value is Dictionary:
		for key: Variant in (value as Dictionary).keys():
			if not (key is String) or not _plain((value as Dictionary)[key]):
				return false
		return true
	return false


static func _first_difference(want: String, got: String) -> int:
	var a: PackedStringArray = want.split("\n")
	var b: PackedStringArray = got.split("\n")
	for k: int in mini(a.size(), b.size()):
		if a[k] != b[k]:
			return k + 1
	return mini(a.size(), b.size()) + 1
