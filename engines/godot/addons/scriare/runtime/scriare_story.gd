class_name ScriareStory
extends RefCounted
## A story exported from Scriare's Engine tab (a .scriare-engine file),
## loaded and checked.
##
## [codeblock]
## var story := ScriareStory.load_from_file("res://story.scriare-engine")
## var problem := story.validate()
## if problem.code != "":
##     push_error(problem.message)
## [/codeblock]
##
## A transliteration of the reference runtime's src/shared/engine/story.ts
## (Scriare repo), which is the rule: the same checks in the same order,
## with the same error codes (docs/engine-format.md §6.6). Godot and the
## reference are held to the same transcripts by conformance/check.mjs.
##
## NUMBERS. Godot's JSON parser returns every number as a float, so 3
## arrives as 3.0. JavaScript has one number type and the goldens print 3.
## On load, every float that holds a whole value becomes an int, so a
## variable's value, a heading level and formatVersion are ints the way a
## writer would expect. A number with a fraction stays a float.
## Arithmetic on an int and a float gives a float, as in JavaScript.

## The formatVersion this runtime reads, and the featureLevel it understands.
const READS_FORMAT_VERSION: int = 1
const READS_FEATURE_LEVEL: int = 1

const KNOWN_KINDS: PackedStringArray = ["line", "conditional", "choice", "dialogue"]

## Largest whole number a JavaScript number holds exactly (2^53).
const _SAFE_INTEGER: float = 9007199254740992.0

## The parsed document, numbers normalised. Empty when the file did not parse.
var data: Dictionary = {}
## Scene id → scene dictionary, in file order.
var scenes: Dictionary = {}
## Variable id → variable dictionary, in file order.
var variables: Dictionary = {}
## Character id → character dictionary.
var characters: Dictionary = {}

var _load_code: String = ""
var _load_message: String = ""
var _checked: bool = false
var _check_code: String = ""
var _check_message: String = ""


## Read and parse a file. Always returns a story; call [method validate]
## before playing it, which also reports a file that could not be read.
static func load_from_file(path: String) -> ScriareStory:
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		var missing := ScriareStory.new()
		missing._load_code = "empty"
		missing._load_message = "The file \"%s\" could not be opened (%s)." % [path, error_string(FileAccess.get_open_error())]
		return missing
	return load_from_text(file.get_as_text())


## Parse engine-file text. Always returns a story; call [method validate].
static func load_from_text(text: String) -> ScriareStory:
	var story := ScriareStory.new()
	if text.strip_edges() == "":
		story._load_code = "empty"
		story._load_message = "The file is empty."
		return story
	var json := JSON.new()
	if json.parse(text) != OK:
		story._load_code = "parse_error"
		story._load_message = "The file is not valid JSON: %s (line %d)." % [json.get_error_message(), json.get_error_line() + 1]
		return story
	var parsed: Variant = _whole_numbers(json.data)
	if parsed is Dictionary:
		story.data = parsed
	else:
		story._load_code = "bad_format"
		story._load_message = "This is not a Scriare engine file (it is not a JSON object)."
	return story


## Check the story can be played. Returns {"code": String, "message": String};
## [code]code[/code] is empty when the story is fine. The codes are
## [code]empty[/code], [code]parse_error[/code], [code]bad_format[/code],
## [code]unsupported_version[/code], [code]unknown_step[/code] and
## [code]missing_target[/code] (docs/engine-format.md §6.6).
func validate() -> Dictionary:
	if _load_code != "":
		return {"code": _load_code, "message": _load_message}
	if not _checked:
		_checked = true
		_check()
	return {"code": _check_code, "message": _check_message}


## True when [method validate] finds nothing wrong.
func is_valid() -> bool:
	return validate().code == ""


## The story's title, as the writer named it.
func get_title() -> String:
	return str(data.get("title", ""))


## The name to show for a speaker: a character's, the player's, or none.
func speaker_name(speaker: Variant) -> Variant:
	if speaker == null:
		return null
	if speaker == "@player":
		return data.get("playerName", "")
	var character: Variant = characters.get(speaker)
	if character is Dictionary:
		return (character as Dictionary).get("name")
	return null


# ── checking ──────────────────────────────────────────────────────────

func _fail(code: String, message: String) -> void:
	if _check_code == "":
		_check_code = code
		_check_message = message


func _check() -> void:
	if data.get("format") != "scriare-engine":
		_fail("bad_format", "This is not a Scriare engine file (its \"format\" is not \"scriare-engine\").")
		return
	var version: Variant = data.get("formatVersion")
	if not (version is int and version == READS_FORMAT_VERSION):
		_fail("unsupported_version", "This file is formatVersion %s; this runtime reads %d." % [str(version), READS_FORMAT_VERSION])
		return

	for variable: Variant in _list(data.get("variables")):
		if variable is Dictionary:
			variables[(variable as Dictionary).get("id")] = variable
	for character: Variant in _list(data.get("characters")):
		if character is Dictionary:
			characters[(character as Dictionary).get("id")] = character
	for scene: Variant in _list(data.get("scenes")):
		if scene is Dictionary:
			scenes[(scene as Dictionary).get("id")] = scene

	if not scenes.has(data.get("startScene")):
		_fail("missing_target", "The start scene \"%s\" is not in the file." % str(data.get("startScene")))
		return

	for scene: Dictionary in scenes.values():
		_check_steps(_list(scene.get("steps")), "scene \"%s\"" % str(scene.get("title")))
		if _check_code != "":
			return


func _check_steps(steps: Array, where: String) -> void:
	for step: Variant in steps:
		if _check_code != "":
			return
		var s: Dictionary = step if step is Dictionary else {}
		var kind: String = str(s.get("kind"))
		if not KNOWN_KINDS.has(kind):
			_fail("unknown_step", "Step kind \"%s\" needs a runtime that reads feature level %s; this one reads %d." % [kind, str(s.get("requires", "?")), READS_FEATURE_LEVEL])
			return
		if kind == "line":
			_check_speaker(s.get("speaker"), "A line in " + where)
		elif kind == "conditional":
			_check_when(_list(s.get("when")), "A conditional in " + where)
			_check_steps(_list(s.get("steps")), where)
		elif kind == "choice":
			for option: Dictionary in _list(s.get("options")):
				if not scenes.has(option.get("target")):
					_fail("missing_target", "An option in %s leads to \"%s\", which is not in the file." % [where, str(option.get("target"))])
				_check_speaker(option.get("speaker"), "An option in " + where)
				_check_when(_list(option.get("when")), "An option in " + where)
				_check_effects(_list(option.get("effects")), "An option in " + where)
		elif kind == "dialogue":
			for line: Dictionary in _list(s.get("lines")):
				if line.get("target") != null and not scenes.has(line.get("target")):
					_fail("missing_target", "A dialogue line in %s leads to \"%s\", which is not in the file." % [where, str(line.get("target"))])
				_check_speaker(line.get("speaker"), "A dialogue line in " + where)
				var reply: Variant = line.get("reply")
				if reply is Dictionary:
					_check_speaker((reply as Dictionary).get("speaker"), "A reply in " + where)
				_check_when(_list(line.get("when")), "A dialogue line in " + where)
				_check_effects(_list(line.get("effects")), "A dialogue line in " + where)


func _check_speaker(speaker: Variant, where: String) -> void:
	if speaker != null and speaker != "@player" and not characters.has(speaker):
		_fail("missing_target", "%s names a speaker \"%s\" that is not in the file." % [where, str(speaker)])


func _check_when(when: Array, where: String) -> void:
	for condition: Dictionary in when:
		var id: Variant = condition.get("variable")
		if id != null and not variables.has(id):
			_fail("missing_target", "%s tests a variable \"%s\" that is not in the file." % [where, str(id)])


func _check_effects(effects: Array, where: String) -> void:
	for effect: Dictionary in effects:
		if not variables.has(effect.get("variable")):
			_fail("missing_target", "%s changes a variable \"%s\" that is not in the file." % [where, str(effect.get("variable"))])


static func _list(value: Variant) -> Array:
	return value if value is Array else []


## Every float holding a whole value (within JavaScript's exact range) as an int.
static func _whole_numbers(value: Variant) -> Variant:
	if value is float:
		var f: float = value
		if is_finite(f) and f == floorf(f) and absf(f) <= _SAFE_INTEGER:
			return int(f)
		return f
	if value is Dictionary:
		var d: Dictionary = value
		for key: Variant in d.keys():
			d[key] = _whole_numbers(d[key])
		return d
	if value is Array:
		var a: Array = value
		for k: int in a.size():
			a[k] = _whole_numbers(a[k])
		return a
	return value
