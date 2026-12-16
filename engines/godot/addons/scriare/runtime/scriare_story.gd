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
## with the same error codes (docs/engine-format.md §6.6), each held by a
## fixture in conformance/errors/ (G2). Godot and the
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

## What the importer makes of a .scriare-engine file (G3.1). Preloaded, not
## named by class, so this script works before Godot's class cache exists.
const StoryResource := preload("res://addons/scriare/runtime/scriare_story_resource.gd")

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
##
## In an exported game the .scriare-engine text is not packed, only what
## the importer made of it (G3.1). So when the file cannot be opened but a
## resource exists at [param path], the story is read from that resource:
## the same call works in the editor and in the exported game.
static func load_from_file(path: String) -> ScriareStory:
	var file := FileAccess.open(path, FileAccess.READ)
	if file == null:
		var open_error: Error = FileAccess.get_open_error()
		if ResourceLoader.exists(path):
			var imported: Resource = ResourceLoader.load(path)
			if imported != null and imported.get_script() == StoryResource:
				return from_resource(imported)
		var missing := ScriareStory.new()
		missing._load_code = "empty"
		missing._load_message = "The file \"%s\" could not be opened (%s)." % [path, error_string(open_error)]
		return missing
	return load_from_text(file.get_as_text())


## The story an imported .scriare-engine file holds (a
## [ScriareStoryResource], from load() or preload()). Always returns a
## story; call [method validate] as for a file. A file the importer found
## broken gives the same code and message here that the file itself gives.
##
## Each story gets its own copy of the data: Godot shares one loaded
## resource between everyone who loads it, and a game that changes the
## dictionaries a story hands out must not change another story's.
static func from_resource(resource: StoryResource) -> ScriareStory:
	var story := ScriareStory.new()
	if resource == null:
		story._load_code = "empty"
		story._load_message = "No story resource was given."
		return story
	if resource.error_code != "":
		story._load_code = resource.error_code
		story._load_message = resource.error_message
		return story
	story.data = resource.data.duplicate(true)
	return story


## Parse engine-file text. Always returns a story; call [method validate].
static func load_from_text(text: String) -> ScriareStory:
	var story := ScriareStory.new()
	# A byte-order mark is not part of the format (the exporter never writes
	# one), but an editor may add one when a writer saves the file by hand.
	# FileAccess already skips it; a string handed in directly may not have.
	if text.begins_with("\uFEFF"):
		text = text.substr(1)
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
#
# One walk, in file order, and the first problem wins (G2): the document's
# shape (a list where the format has a list, a dictionary where it has an
# object: bad_format), unknown step kinds (unknown_step) and dangling
# references (missing_target), each checked where the walk meets it. The
# reference's fromData walks the same way, so both name the same first
# problem. The shape is checked so that a hand-edited file is refused with a
# sentence instead of stopping the game on a typed assignment; fields the
# runner only prints (a line's text) are not. Every check returns as soon
# as one fails: nothing after it may read a value of the wrong type.

func _fail(code: String, message: String) -> void:
	if _check_code == "":
		_check_code = code
		_check_message = message


func _check() -> void:
	var format: Variant = data.get("format")
	if format != "scriare-engine":
		if format is String:
			_fail("bad_format", "This is not a Scriare engine file (its \"format\" is \"%s\", not \"scriare-engine\")." % format)
		else:
			_fail("bad_format", "This is not a Scriare engine file (it has no \"format\" of \"scriare-engine\").")
		return
	var version: Variant = data.get("formatVersion")
	if not (version is int and version == READS_FORMAT_VERSION):
		var newer: bool = (version is int or version is float) and float(version) > READS_FORMAT_VERSION
		_fail("unsupported_version", "This file is formatVersion %s; this runtime reads %d.%s" % [
			_described(version), READS_FORMAT_VERSION,
			" A newer version of the runtime is needed to play it." if newer else ""])
		return

	if not _objects(data.get("variables"), "\"variables\""):
		return
	if not _objects(data.get("characters"), "\"characters\""):
		return
	if not _objects(data.get("scenes"), "\"scenes\""):
		return
	for variable: Dictionary in data.variables:
		variables[variable.get("id")] = variable
	for character: Dictionary in data.characters:
		characters[character.get("id")] = character
	for scene: Dictionary in data.scenes:
		scenes[scene.get("id")] = scene

	if data.get("startScene") == null:
		_fail("missing_target", "The file names no start scene (\"startScene\").")
		return
	if not scenes.has(data.get("startScene")):
		_fail("missing_target", "The start scene \"%s\" is not in the file." % _shown(data.get("startScene")))
		return

	for scene: Dictionary in scenes.values():
		if not _check_steps(scene.get("steps"), "scene \"%s\"" % _shown(scene.get("title"))):
			return


## [param value] must be an Array whose every entry is a Dictionary.
func _objects(value: Variant, what: String) -> bool:
	if not (value is Array):
		_fail("bad_format", "%s is missing or is not a list." % what)
		return false
	for entry: Variant in value:
		if not (entry is Dictionary):
			_fail("bad_format", "%s has an entry that is not an object." % what)
			return false
	return true


func _check_steps(steps: Variant, where: String) -> bool:
	if not (steps is Array):
		_fail("bad_format", "\"steps\" in %s is missing or is not a list." % where)
		return false
	for step: Variant in steps:
		if not (step is Dictionary):
			_fail("bad_format", "A step in %s is not an object." % where)
			return false
		var s: Dictionary = step
		var kind: Variant = s.get("kind")
		if not (kind is String and KNOWN_KINDS.has(kind)):
			_fail("unknown_step", "Step kind \"%s\" in %s needs a runtime that reads feature level %s; this one reads %d." % [
				_shown(kind), where, _shown(s.get("requires", "?")), READS_FEATURE_LEVEL])
			return false
		if kind == "line":
			if not _check_speaker(s.get("speaker"), "A line in " + where):
				return false
		elif kind == "conditional":
			if not _check_when(s.get("when"), "A conditional in " + where):
				return false
			if not _check_steps(s.get("steps"), where):
				return false
		elif kind == "choice":
			if not _objects(s.get("options"), "\"options\" in a choice in " + where):
				return false
			for option: Dictionary in s.options:
				var at: String = "An option in " + where
				if not scenes.has(option.get("target")):
					_fail("missing_target", "%s leads to \"%s\", which is not in the file." % [at, _shown(option.get("target"))])
					return false
				if not (_check_speaker(option.get("speaker"), at) and _check_when(option.get("when"), at) and _check_effects(option.get("effects"), at)):
					return false
		elif kind == "dialogue":
			if not _objects(s.get("lines"), "\"lines\" in a dialogue in " + where):
				return false
			for line: Dictionary in s.lines:
				var at: String = "A dialogue line in " + where
				if line.get("target") != null and not scenes.has(line.get("target")):
					_fail("missing_target", "%s leads to \"%s\", which is not in the file." % [at, _shown(line.get("target"))])
					return false
				if not _check_speaker(line.get("speaker"), at):
					return false
				var reply: Variant = line.get("reply")
				if reply != null:
					if not (reply is Dictionary):
						_fail("bad_format", "\"reply\" in %s is not an object." % _lower(at))
						return false
					if not _check_speaker((reply as Dictionary).get("speaker"), "A reply in " + where):
						return false
				if not (_check_when(line.get("when"), at) and _check_effects(line.get("effects"), at)):
					return false
	return true


func _check_speaker(speaker: Variant, where: String) -> bool:
	if speaker != null and speaker != "@player" and not characters.has(speaker):
		_fail("missing_target", "%s names a speaker \"%s\" that is not in the file." % [where, _shown(speaker)])
		return false
	return true


func _check_when(when: Variant, where: String) -> bool:
	if not _objects(when, "\"when\" in " + _lower(where)):
		return false
	for condition: Dictionary in when:
		var id: Variant = condition.get("variable")
		if id != null and not variables.has(id):
			_fail("missing_target", "%s tests a variable \"%s\" that is not in the file." % [where, _shown(id)])
			return false
	return true


func _check_effects(effects: Variant, where: String) -> bool:
	if not _objects(effects, "\"effects\" in " + _lower(where)):
		return false
	for effect: Dictionary in effects:
		if not variables.has(effect.get("variable")):
			_fail("missing_target", "%s changes a variable \"%s\" that is not in the file." % [where, _shown(effect.get("variable"))])
			return false
	return true


## "A line in …" → "a line in …", for a message that names it mid-sentence.
static func _lower(where: String) -> String:
	return where.left(1).to_lower() + where.substr(1)


## A value in a message: a string in quotes, a missing one as "missing".
static func _described(value: Variant) -> String:
	if value is String:
		return "\"%s\"" % value
	if value == null:
		return "missing"
	return str(value)


## A value in a message: as str() shows it, and null (or a missing field) as "null".
static func _shown(value: Variant) -> String:
	if value == null:
		return "null"
	return str(value)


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
