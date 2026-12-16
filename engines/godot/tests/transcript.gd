extends RefCounted
## Plays a conformance script against a story and returns the transcript,
## one JSON event per line, by README → "When each event is written". The
## reference reading of that rule is src/shared/engine/transcript.ts; this
## file mirrors it step for step. Test-side only, never part of the addon.
##
## Two callers:
##   - tests/conformance_runner.gd, the runtime CLI contract, plays the
##     script as written (`check.mjs --runtime godot` compares it with the
##     goldens);
##   - tests/unit/test_save_load.gd plays the same scripts with
##     [code]round_trip[/code] on: before every line is read and every step
##     is taken, the runner is saved through JSON text and replaced by a
##     FRESH runner loaded from it. Saving is meant to be invisible, so the
##     transcript must still equal the golden byte for byte (G1.3).

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Runner := preload("res://addons/scriare/runtime/scriare_runner.gd")
const JsJson := preload("res://tests/js_json.gd")

var _story: Story
var _runner: Runner
var _round_trip: bool = false
var _out: PackedStringArray = []
## The last scripted "save", as text: what a game would keep. Empty until one.
var _saved: String = ""
## Set when a load is refused. The reference throws there, so the caller
## ends the run as a crash would (exit 1), not as a transcript.
var crashed: bool = false
## How many times round_trip replaced the runner.
var round_trips: int = 0


## {lines: PackedStringArray, crashed: bool, round_trips: int}
static func play(story: Story, steps: Array, round_trip: bool = false) -> Dictionary:
	var t: RefCounted = load("res://tests/transcript.gd").new()
	t._story = story
	t._round_trip = round_trip
	t._play(steps)
	return {"lines": t._out, "crashed": t.crashed, "round_trips": t.round_trips}


func _play(steps: Array) -> void:
	var problem: Dictionary = _story.validate()
	if problem.code != "":
		# The message is the runtime's own sentence (G2); check.mjs's errors
		# pass holds the code exactly and the message to naming the problem.
		_write({"t": "error", "code": problem.code, "message": problem.message})
		return
	_runner = Runner.new(_story)
	_scene_event(_runner.start())
	_settle()
	if crashed:
		return

	for step: Variant in steps:
		if step is String and step == "save":
			# Through text, as a game would keep it, so nothing but plain
			# data survives the round trip (and numbers come back as floats).
			_saved = JsJson.stringify(_runner.save_state())
			continue
		if step is String and step == "load":
			if _saved == "":
				_write({"t": "error", "code": "no_save"})
				continue
			# Into a FRESH runner: state that leaked through the old object
			# could otherwise pass for a working load (G1.1's finding).
			if not _load_fresh(_saved):
				return
			continue
		if not _swap():
			return
		if step is int or step is float:
			_choose(int(step))
		elif step is Dictionary:
			# A scripted refusal: the runtime must refuse, with this code, and
			# change nothing. Accepting it plays on (and the transcript says so).
			_choose(int((step as Dictionary).get("choose", -1)))
		if crashed:
			return


## After entering a scene or saying a line: the lines reached, then what
## the reader may do.
func _settle() -> void:
	while true:
		if not _swap():
			return
		if not _runner.can_continue():
			break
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


## In round_trip mode: save, and go on in a fresh runner loaded from it.
func _swap() -> bool:
	if not _round_trip:
		return true
	round_trips += 1
	return _load_fresh(JsJson.stringify(_runner.save_state()))


func _load_fresh(text: String) -> bool:
	_runner = Runner.new(_story)
	if _runner.load_state(JSON.parse_string(text)) != "":
		printerr("load_state refused the runner's own save_state: " + text.left(200))
		crashed = true
		return false
	return true


func _scene_event(scene: Dictionary) -> void:
	_write({"t": "scene", "id": scene.get("id"), "title": scene.get("title")})


func _write(event: Dictionary) -> void:
	_out.append(JsJson.stringify(event))
