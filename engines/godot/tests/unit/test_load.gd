extends RefCounted
## Loading broken files (G2).
##
## check.mjs's errors pass reads every fixture in conformance/errors/ through
## the conformance runner, that is through load_from_file. A game can also
## hand the story over as text (load_from_text, as G3.1's importer will), so
## this plays every fixture through load_from_text and needs the same answer
## expected.json gives: the same code, a message naming the same things, and
## a story that plays where the code is null.
##
## The byte-order mark is the case that needs this file: Godot's FileAccess
## already skips a BOM, so only the text path can show that load_from_text
## skips it too.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")


## {name, passed, failed, failures: PackedStringArray}
static func run() -> Dictionary:
	var failures: PackedStringArray = []
	var passed: int = 0
	var errors: String = ProjectSettings.globalize_path("res://").path_join("../../conformance/errors").simplify_path()
	var expected: Variant = JSON.parse_string(FileAccess.get_file_as_string(errors.path_join("expected.json")))
	if not (expected is Dictionary) or (expected as Dictionary).is_empty():
		failures.append("could not read %s" % errors.path_join("expected.json"))
		return {"name": "loading broken files (conformance/errors/)", "passed": 0, "failed": failures.size(), "failures": failures}

	for name: String in (expected as Dictionary).keys():
		var want: Dictionary = (expected as Dictionary)[name]
		var bytes: PackedByteArray = FileAccess.get_file_as_bytes(errors.path_join(name + ".scriare-engine"))
		# Bytes, because every Godot text reader (get_file_as_string,
		# get_string_from_utf8) skips a byte-order mark before load_from_text
		# would see it. A game that reads the file some other way, or gets the
		# text from elsewhere, can hand one over; keep it, as that game would.
		var has_bom: bool = bytes.size() >= 3 and bytes[0] == 0xEF and bytes[1] == 0xBB and bytes[2] == 0xBF
		var text: String = ("\uFEFF" + bytes.slice(3).get_string_from_utf8()) if has_bom else bytes.get_string_from_utf8()
		if name == "byte-order-mark" and not text.begins_with("\uFEFF"):
			failures.append("%s: the fixture's text does not start with a byte-order mark, so this test proves nothing" % name)
			continue
		var problem: Dictionary = Story.load_from_text(text).validate()
		var code: Variant = want.get("code")
		if code == null:
			if problem.code != "":
				failures.append("%s: should load, gave %s: %s" % [name, problem.code, problem.message])
				continue
		elif problem.code != code:
			failures.append("%s: should give %s, gave \"%s\"" % [name, code, problem.code])
			continue
		else:
			var absent: PackedStringArray = []
			for mention: Variant in want.get("mentions", []):
				if not (problem.message as String).contains(str(mention)):
					absent.append(str(mention))
			if not absent.is_empty():
				failures.append("%s: the message does not name %s: %s" % [name, ", ".join(absent), problem.message])
				continue
		passed += 1
	return {"name": "loading broken files through load_from_text (conformance/errors/)", "passed": passed, "failed": failures.size(), "failures": failures}
