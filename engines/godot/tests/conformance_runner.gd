extends SceneTree
## Scriare for Godot on the runtime CLI contract (conformance/README.md):
##
##   godot --headless --no-header --path engines/godot \
##     --script res://tests/conformance_runner.gd -- <story> <script>
##     → one JSON event per line on stdout, exit code 0
##
## Plays a conformance script against a story and prints the transcript.
## `node conformance/check.mjs --runtime godot` runs this for every script
## and compares it with the goldens, byte for byte. The events, their order
## and their fields follow README → "When each event is written"; the
## reference reading of that rule is src/shared/engine/transcript.ts, and
## this file mirrors it step for step.
##
## `--no-header` keeps Godot's version banner off stdout, which is the
## transcript. Godot's own errors go to stderr, which the check shows only
## when a run fails.
##
## A file the runtime refuses to load is a transcript too: one
## {"t":"error","code":…} line, exit code 0. Only a crash exits non-zero.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Runner := preload("res://addons/scriare/runtime/scriare_runner.gd")
const JsJson := preload("res://tests/js_json.gd")

var _out: PackedStringArray = []
var _runner: Runner


func _init() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.size() < 2:
		printerr("usage: godot --headless --no-header --path engines/godot --script res://tests/conformance_runner.gd -- <story.scriare-engine> <script.json>")
		quit(2)
		return
	var script_text: String = FileAccess.get_file_as_string(args[1])
	var script: Variant = JSON.parse_string(script_text)
	if not (script is Dictionary):
		printerr("The script \"%s\" is not a JSON object." % args[1])
		quit(2)
		return

	var story: Story = Story.load_from_file(args[0])
	var problem: Dictionary = story.validate()
	if problem.code != "":
		_write({"t": "error", "code": problem.code})
		_flush()
		quit(0)
		return

	_play(story, (script as Dictionary).get("steps", []))
	_flush()
	quit(0)


func _play(story: Story, steps: Array) -> void:
	_runner = Runner.new(story)
	_scene_event(_runner.start())
	_settle()

	for step: Variant in steps:
		if step is String and (step == "save" or step == "load"):
			# NOT YET (G1.3): save_state()/load_state() and loading into a
			# FRESH runner land in G1.3. Until then a save or a load writes
			# nothing and play goes on in the same runner, so only story 07
			# (the one script with them) can pass without testing them.
			# G1.3 replaces this branch; it is not a pass.
			continue
		if step is int or step is float:
			_choose(int(step))
		elif step is Dictionary:
			# A scripted refusal: the runtime must refuse, with this code, and
			# change nothing. Accepting it plays on (and the transcript says so).
			_choose(int((step as Dictionary).get("choose", -1)))


## After entering a scene or saying a line: the lines reached, then what
## the reader may do.
func _settle() -> void:
	while _runner.can_continue():
		var line: Dictionary = _runner.next()
		_write({"t": "line", "key": line.key, "speaker": line.speaker, "name": line.name, "text": line.text})
	var end: String = _runner.end_kind()
	_write({"t": "vars", "values": _runner.all_values()})
	if end == "ending":
		_write({"t": "end", "kind": "ending"})
		return
	var list: Array = []
	for offer: Dictionary in _runner.options():
		list.append({
			"i": offer.i,
			"key": offer.key,
			"text": offer.text,
			"kind": offer.kind,
			"locked": offer.locked,
			"reason": offer.reason,
		})
	_write({"t": "options", "list": list})
	if end == "stuck":
		_write({"t": "end", "kind": "stuck"})


func _choose(i: int) -> void:
	var result: Dictionary = _runner.choose(i)
	if result.error != "":
		_write({"t": "error", "code": result.error})
		return
	_write({"t": "choose", "i": i})
	if result.entered is Dictionary:
		_scene_event(result.entered)
	if result.reply is Dictionary:
		var r: Dictionary = result.reply
		_write({"t": "reply", "key": r.key, "speaker": r.speaker, "name": r.name, "text": r.text})
	_settle()


func _scene_event(scene: Dictionary) -> void:
	_write({"t": "scene", "id": scene.get("id"), "title": scene.get("title")})


func _write(event: Dictionary) -> void:
	_out.append(JsJson.stringify(event))


## One write at the end: print() per line is slow on a 2,000-event story.
func _flush() -> void:
	if not _out.is_empty():
		print("\n".join(_out))
