class_name ScriareRunner
extends RefCounted
## Plays a [ScriareStory]: lines, choices, conditions, effects and
## conversations, by the rules of docs/engine-format.md §6.
##
## [codeblock]
## var runner := ScriareRunner.new(story)
## runner.start()
## while runner.can_continue():
##     var line := runner.next()
##     print(line.name, ": ", line.text)
## for option in runner.options():
##     print(option.i, " ", option.text, " (locked)" if option.locked else "")
## runner.choose(0)
## [/codeblock]
##
## A transliteration of the reference runtime, src/shared/engine/runner.ts
## in the Scriare repo, which is the rule. Godot copies its SHAPE, not the
## exported page's: the walk goes down a scene once, asking each gate as it
## reaches it, and stops at the first conversation that holds. So every
## gate is asked once per walk by construction, and there is no memo to
## keep or save.
##
## THE MODEL, in the spec's words.
##   - Story state: the scene and every variable's value.
##   - Visit state, reset on entering a DIFFERENT scene: which dialogue
##     lines were said (by Key) and which conversations closed (by step
##     index). A choice back into the same scene keeps it (§6.1).
##   - Walk state, reset on every entry, a self-loop included: how far down
##     the scene the walk has got and the lines it has reached but not yet
##     handed out by [method next].
##
## SIGNALS are for a UI that would rather listen than poll. The methods
## return the same things, so a UI may use either. [signal options_ready]
## and [signal ended] are emitted once the last waiting line has been
## handed out (or straight away when none waits), in the order a
## transcript writes them: options first, then [code]ended("stuck")[/code]
## when nothing on offer can be picked; [code]ended("ending")[/code] alone.
##
## Errors do not raise: [method choose] returns a dictionary whose
## [code]error[/code] is empty on success, or one of [code]locked[/code],
## [code]no_option[/code], [code]not_started[/code]. [method load_state]
## returns [code]bad_state[/code] for a state it cannot restore.
##
## SAVING. [method save_state] returns a Dictionary of plain data (Strings,
## numbers, bools, Arrays), safe to write with [code]JSON.stringify[/code]
## or [code]var_to_str[/code]; [method load_state] puts it back into any
## runner made from the same story, a brand-new one included. The shape is
## the reference runtime's [code]SavedState[/code], field for field
## (conformance/README.md), versioned by [code]stateVersion[/code].

## A line the walk reached: {key, form, level?, number?, speaker, name, text}.
signal line_shown(line: Dictionary)
## What the reader may pick now, as [method options] returns it.
signal options_ready(options: Array[Dictionary])
## A variable changed: its id, and its new value.
signal effect_applied(variable_id: String, value: Variant)
## The walk entered a scene (a choice back into the same scene included).
signal scene_entered(scene: Dictionary)
## The story is over: [code]"ending"[/code], or [code]"stuck"[/code] when
## the reader can pick nothing.
signal ended(kind: String)

## The version of [method save_state]'s shape. Bumped when the shape changes.
const STATE_VERSION: int = 1
## Largest whole number a JavaScript number holds exactly (2^53): a saved
## number read back through JSON is a float, and becomes an int again when
## it holds a whole value within this range, as the loader does.
const _SAFE_INTEGER: float = 9007199254740992.0

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Conditions := preload("res://addons/scriare/runtime/conditions.gd")
const Effects := preload("res://addons/scriare/runtime/effects.gd")

var _story: Story
var _started: bool = false
var _scene: Dictionary = {}
var _values: Dictionary = {}
var _said: Dictionary = {}
var _closed: Dictionary = {}
## Index of the top-level step the walk stopped at (a holding conversation), or the step count.
var _at: int = 0
## Paths ("3", "3/0/1") of reached lines not yet handed out by next().
var _pending: Array[String] = []


func _init(story: Story) -> void:
	_story = story


# ── starting ──────────────────────────────────────────────────────────

## Begin at the start scene with every variable at its default. Returns the
## scene, or an empty dictionary if the story does not validate.
func start() -> Dictionary:
	var problem: Dictionary = _story.validate()
	if problem.code != "":
		push_error("Scriare: the story cannot be played (%s): %s" % [problem.code, problem.message])
		return {}
	_values = {}
	for variable: Dictionary in _story.data.get("variables", []):
		_values[variable.get("id")] = variable.get("default")
	_started = true
	_said = {}
	_closed = {}
	_scene = {}
	var scene: Dictionary = _enter(str(_story.data.get("startScene")), true)
	_announce_if_settled()
	return scene


# ── reading ───────────────────────────────────────────────────────────

## Is there a line waiting to be read?
func can_continue() -> bool:
	return not _pending.is_empty()


## The next line, top to bottom: {key, form, level?, number?, speaker,
## name, text}. Empty when none waits; check [method can_continue] first.
func next() -> Dictionary:
	if _pending.is_empty():
		push_error("Scriare: there is no line waiting; check can_continue() first.")
		return {}
	var path: String = _pending.pop_front()
	var step: Dictionary = _step_at(_scene, path)
	var shown: Dictionary = {
		"key": step.get("key"),
		"form": step.get("form"),
	}
	if step.has("level"):
		shown["level"] = step.get("level")
	if step.has("number"):
		shown["number"] = step.get("number")
	shown["speaker"] = step.get("speaker")
	shown["name"] = _story.speaker_name(step.get("speaker"))
	shown["text"] = step.get("text")
	line_shown.emit(shown)
	_announce_if_settled()
	return shown


## The scene the reader is in (empty before [method start]).
func current_scene() -> Dictionary:
	return _scene


# ── choosing ──────────────────────────────────────────────────────────

## Everything the reader may pick right now, in page order: every option of
## every choice the walk has shown (available, or locked when its gate
## fails and it locks), then the open conversation's offered lines. Each is
## {i, key, text, kind ("choice" or "dialogue"), locked, reason, speaker,
## name}. Asked afresh on every call: these are controls, not text (§6.2).
func options() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for ref: Dictionary in _offer_refs():
		out.append(ref.offer)
	return out


## How the story stands: [code]"ending"[/code], [code]"stuck"[/code], or
## [code]""[/code] while there is something to read or pick.
func end_kind() -> String:
	if not _started or not _pending.is_empty():
		return ""
	var steps: Array = _scene.get("steps", [])
	var waiting: bool = _at < steps.size()
	# Structural, as in the app: a scene with no choice step at all is an
	# ending once nothing holds the page (§6.5).
	if not waiting:
		var has_choice: bool = false
		for step: Dictionary in steps:
			if step.get("kind") == "choice":
				has_choice = true
				break
		if not has_choice:
			return "ending"
	for offer: Dictionary in options():
		if not offer.locked:
			return ""
	return "stuck"


## Pick entry [param i] of [method options]. Effects apply first, in order;
## then a choice enters its target (a new walk; a new visit unless it is
## this scene), and a dialogue line is spent and does what its
## [code]after[/code] says. Lines the walk had queued and not handed out are
## dropped: the reader moved on past them.
##
## Returns {error, message, entered, reply}: [code]error[/code] is empty on
## success; [code]entered[/code] is the scene entered (or null);
## [code]reply[/code] is {key, speaker, name, text} (or null).
func choose(i: int) -> Dictionary:
	if not _started:
		return _refused("not_started", "Call start() first.")
	var refs: Array[Dictionary] = _offer_refs()
	if i < 0 or i >= refs.size():
		return _refused("no_option", "There is no option %d on offer." % i)
	var ref: Dictionary = refs[i]
	if ref.offer.locked:
		return _refused("locked", ("Option %d is locked: %s" % [i, str(ref.offer.reason) if ref.offer.reason != null else ""]).strip_edges())
	_pending.clear()
	var steps: Array = _scene.get("steps", [])

	if ref.has("option"):
		var option: Dictionary = (steps[ref.step] as Dictionary).options[ref.option]
		_apply_effects(option.get("effects", []))
		var entered: Dictionary = _enter(str(option.get("target")), false)
		_announce_if_settled()
		return {"error": "", "message": "", "entered": entered, "reply": null}

	var line: Dictionary = ref.line
	_apply_effects(line.get("effects", []))
	_said[line.get("key")] = true

	var after: Variant = line.get("after")
	if after == "leave" and line.get("target") != null:
		var left_to: Dictionary = _enter(str(line.get("target")), false)
		_announce_if_settled()
		return {"error": "", "message": "", "entered": left_to, "reply": null}

	var reply: Variant = null
	var source: Variant = line.get("reply")
	if after != "leave" and source is Dictionary:
		var r: Dictionary = source
		reply = {
			"key": r.get("key"),
			"speaker": r.get("speaker"),
			"name": _story.speaker_name(r.get("speaker")),
			"text": r.get("text"),
		}

	# `end`, and `leave` with nowhere to go, close the conversation; so
	# does having nothing left to offer. Then the walk goes on below it.
	var dialogue: Dictionary = steps[ref.step]
	if after != "stay" or _offered(dialogue).is_empty():
		_closed[ref.step] = true
		_walk_from(int(ref.step) + 1)
	_announce_if_settled()
	return {"error": "", "message": "", "entered": null, "reply": reply}


# ── variables ─────────────────────────────────────────────────────────

## A variable's value, by id or by name. Null when there is no such variable.
func get_var(name_or_id: String) -> Variant:
	var variable: Dictionary = _variable(name_or_id)
	if variable.is_empty():
		push_error("Scriare: there is no variable \"%s\"." % name_or_id)
		return null
	return _values.get(variable.get("id"))


## Set a variable from outside the story. The value must be of its type
## (a number, a bool or a String). Returns an error code, empty on success.
func set_var(name_or_id: String, value: Variant) -> String:
	var variable: Dictionary = _variable(name_or_id)
	if variable.is_empty():
		push_error("Scriare: there is no variable \"%s\"." % name_or_id)
		return "bad_value"
	var type: Variant = variable.get("type")
	var fits: bool = (type == "number" and (value is int or value is float)) \
		or (type == "boolean" and value is bool) \
		or (type == "string" and value is String)
	if not fits:
		push_error("Scriare: \"%s\" is a %s; got %s." % [str(variable.get("name")), str(type), type_string(typeof(value))])
		return "bad_value"
	_values[variable.get("id")] = value
	return ""


## Every variable's value, keyed by id, in the file's order.
func all_values() -> Dictionary:
	var out: Dictionary = {}
	for variable: Dictionary in _story.data.get("variables", []):
		out[variable.get("id")] = _values.get(variable.get("id"))
	return out


# ── saving ────────────────────────────────────────────────────────────

## Everything needed to carry on later from exactly here: {stateVersion,
## scene, values, said, closed, at, pending}. Plain data only. Empty (and an
## error pushed) before [method start] or [method load_state].
##
## [codeblock]
## var text := JSON.stringify(runner.save_state())
## # ... later, in a new runner made from the same story:
## var again := ScriareRunner.new(story)
## if again.load_state(JSON.parse_string(text)) == "":
##     pass # read on with can_continue() / next() / options()
## [/codeblock]
func save_state() -> Dictionary:
	if not _started:
		push_error("Scriare: there is nothing to save; call start() or load_state() first.")
		return {}
	var said: Array = []
	for key: Variant in _said.keys():
		said.append(key)
	var closed: Array = []
	for index: Variant in _closed.keys():
		closed.append(index)
	closed.sort()
	var pending: Array = []
	for path: String in _pending:
		pending.append(path)
	return {
		"stateVersion": STATE_VERSION,
		"scene": _scene.get("id"),
		"values": all_values(),
		"said": said,
		"closed": closed,
		"at": _at,
		"pending": pending,
	}


## Restore a state from [method save_state] into this runner, replacing
## whatever it held; it need not have been started. The state is checked
## whole before anything changes: returns [code]""[/code] on success, or
## [code]"bad_state"[/code] (with the reason pushed as an error) and the
## runner untouched. Accepts the state as it comes back from
## [code]JSON.parse_string[/code], floats for numbers included.
##
## Emits nothing: after a load, read on with [method can_continue],
## [method next] and [method options], as after [method start].
func load_state(state: Variant) -> String:
	if not (state is Dictionary):
		return _bad_state("A saved state must be a Dictionary.")
	var saved: Dictionary = state
	var version: Variant = _whole(saved.get("stateVersion"))
	if not (version is int) or version != STATE_VERSION:
		return _bad_state("stateVersion %s is not %d." % [str(saved.get("stateVersion")), STATE_VERSION])
	var scene_id: Variant = saved.get("scene")
	var scene: Variant = _story.scenes.get(scene_id) if scene_id is String else null
	if not (scene is Dictionary):
		return _bad_state("The saved scene \"%s\" is not in this story." % str(scene_id))
	var steps: Array = (scene as Dictionary).get("steps", [])

	var saved_values: Variant = saved.get("values")
	if not (saved_values is Dictionary):
		return _bad_state("The saved values must be a Dictionary.")
	var values: Dictionary = {}
	for variable: Dictionary in _story.data.get("variables", []):
		var value: Variant = _whole((saved_values as Dictionary).get(variable.get("id")))
		var type: Variant = variable.get("type")
		var fits: bool = (type == "number" and (value is int or value is float)) \
			or (type == "boolean" and value is bool) \
			or (type == "string" and value is String)
		if not fits:
			return _bad_state("The saved value of \"%s\" is not a %s." % [str(variable.get("name")), str(type)])
		values[variable.get("id")] = value

	var said: Dictionary = {}
	for key: Variant in _list(saved.get("said")):
		if not (key is String):
			return _bad_state("A saved said Key is not a String.")
		said[key] = true
	var closed: Dictionary = {}
	for raw: Variant in _list(saved.get("closed")):
		# JSON hands back 3.0: the walk keys closed steps by int.
		var index: Variant = _whole(raw)
		if not (index is int) or index < 0 or index >= steps.size():
			return _bad_state("A saved closed step is out of range.")
		closed[index] = true
	var at: Variant = _whole(saved.get("at"))
	if not (at is int) or at < 0 or at > steps.size():
		return _bad_state("The saved walk is out of range.")
	var pending: Array[String] = []
	for path: Variant in _list(saved.get("pending")):
		if not (path is String) or not _is_path(path) or _step_at(scene, path).get("kind") != "line":
			return _bad_state("The saved line \"%s\" is not a line." % str(path))
		pending.append(path)

	_scene = scene
	_values = values
	_said = said
	_closed = closed
	_at = at
	_pending = pending
	_started = true
	return ""


func _bad_state(why: String) -> String:
	push_error("Scriare: cannot load this state: " + why)
	return "bad_state"


static func _list(value: Variant) -> Array:
	return value if value is Array else []


## A float holding a whole value (within JavaScript's exact range) as an int.
static func _whole(value: Variant) -> Variant:
	if value is float:
		var f: float = value
		if is_finite(f) and f == floorf(f) and absf(f) <= _SAFE_INTEGER:
			return int(f)
	return value


static func _is_path(path: String) -> bool:
	for part: String in path.split("/"):
		if not part.is_valid_int():
			return false
	return true


# ── the walk ──────────────────────────────────────────────────────────

func _enter(scene_id: String, fresh: bool) -> Dictionary:
	var scene: Dictionary = _story.scenes.get(scene_id, {})
	# A new visit unless this is a choice back into the same scene (§6.1).
	if fresh or _scene.is_empty() or scene.get("id") != _scene.get("id"):
		_said = {}
		_closed = {}
	_scene = scene
	_pending.clear()
	_walk_from(0)
	scene_entered.emit(scene)
	return scene


## Walk down the scene from step [param from], asking each gate as it is
## reached, queueing every line it shows, until a conversation holds (THE
## PAGE WAITS) or the scene runs out.
func _walk_from(from: int) -> void:
	var steps: Array = _scene.get("steps", [])
	for i: int in range(from, steps.size()):
		var step: Dictionary = steps[i]
		var kind: Variant = step.get("kind")
		if kind == "line":
			_pending.append(str(i))
		elif kind == "conditional":
			_walk_conditional(step.get("steps", []), step.get("when", []), str(i))
		elif kind == "dialogue":
			if _closed.has(i):
				continue
			# A conversation with nothing to offer closes as it is reached,
			# and stays closed for the visit, as on the page.
			if _offered(step).is_empty():
				_closed[i] = true
				continue
			_at = i
			return
		# A choice does not stop the walk: options() offers it from now on.
	_at = steps.size()


## EVERY GATE COUNTS: a conditional's steps, nested ones asked in their turn.
func _walk_conditional(steps: Array, when: Array, path: String) -> void:
	if not Conditions.evaluate_conditions(when, _story.variables, _values):
		return
	for j: int in steps.size():
		var step: Dictionary = steps[j]
		var here: String = "%s/%d" % [path, j]
		if step.get("kind") == "line":
			_pending.append(here)
		elif step.get("kind") == "conditional":
			_walk_conditional(step.get("steps", []), step.get("when", []), here)


## SAID IS SPENT: lines not yet said (or repeatable) whose gate holds, or
## that lock. Each entry is {line, passes}.
func _offered(dialogue: Dictionary) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for line: Dictionary in dialogue.get("lines", []):
		if _said.has(line.get("key")) and line.get("repeatable") != true:
			continue
		var passes: bool = Conditions.evaluate_conditions(line.get("when", []), _story.variables, _values)
		if passes or line.get("whenUnmet") == "lock":
			out.append({"line": line, "passes": passes})
	return out


func _offer_refs() -> Array[Dictionary]:
	var refs: Array[Dictionary] = []
	if not _started:
		return refs
	var steps: Array = _scene.get("steps", [])
	var last: int = mini(_at, steps.size() - 1)
	for s: int in range(0, last + 1):
		var step: Dictionary = steps[s]
		if step.get("kind") == "choice":
			var choice_options: Array = step.get("options", [])
			for o: int in choice_options.size():
				var option: Dictionary = choice_options[o]
				var passes: bool = Conditions.evaluate_conditions(option.get("when", []), _story.variables, _values)
				if not passes and option.get("whenUnmet") != "lock":
					continue # HIDE
				refs.append({
					"step": s,
					"option": o,
					"offer": _offer(refs.size(), option, "choice", not passes),
				})
		elif step.get("kind") == "dialogue" and s == _at:
			for entry: Dictionary in _offered(step):
				refs.append({
					"step": s,
					"line": entry.line,
					"offer": _offer(refs.size(), entry.line, "dialogue", not entry.passes),
				})
	return refs


func _offer(i: int, source: Dictionary, kind: String, locked: bool) -> Dictionary:
	var reason: Variant = null
	var lock_reason: Variant = source.get("lockReason")
	if locked and lock_reason is Dictionary:
		reason = (lock_reason as Dictionary).get("text")
	return {
		"i": i,
		"key": source.get("key"),
		"text": source.get("text"),
		"kind": kind,
		"locked": locked,
		"reason": reason,
		"speaker": source.get("speaker"),
		"name": _story.speaker_name(source.get("speaker")),
	}


func _apply_effects(effects: Array) -> void:
	for effect: Dictionary in effects:
		var variable: Variant = _story.variables.get(effect.get("variable"))
		if not (variable is Dictionary):
			continue
		var id: Variant = (variable as Dictionary).get("id")
		_values[id] = Effects.apply_effect(_values.get(id), variable, effect)
		effect_applied.emit(str(id), _values[id])


func _variable(name_or_id: String) -> Dictionary:
	var by_id: Variant = _story.variables.get(name_or_id)
	if by_id is Dictionary:
		return by_id
	for variable: Dictionary in _story.data.get("variables", []):
		if variable.get("name") == name_or_id:
			return variable
	return {}


func _step_at(scene: Dictionary, path: String) -> Dictionary:
	var steps: Array = scene.get("steps", [])
	var step: Dictionary = {}
	for part: String in path.split("/"):
		var index: int = part.to_int()
		if index < 0 or index >= steps.size():
			return {}
		step = steps[index]
		steps = step.get("steps", []) if step.get("kind") == "conditional" else []
	return step


func _refused(code: String, message: String) -> Dictionary:
	return {"error": code, "message": message, "entered": null, "reply": null}


## Once nothing waits to be read: what may be picked, then how it ended.
func _announce_if_settled() -> void:
	if not _started or not _pending.is_empty():
		return
	var kind: String = end_kind()
	if kind == "ending":
		ended.emit("ending")
		return
	options_ready.emit(options())
	if kind == "stuck":
		ended.emit("stuck")
