extends RefCounted
## The evaluator case matrix, in GDScript (G1.1).
##
## conformance/cases/evaluator.json is written by the app's own
## tests/export-evaluator.spec.mjs: every variable type × comparator ×
## NOT × a spread of starting values and operands (mistyped ones included),
## each passed through the real Engine exporter, beside the APP'S answer.
## The same spec proves the TypeScript reference agrees on every case. Here
## Godot's conditions.gd and effects.gd must agree too: a difference is a
## bug in the GDScript, never in the fixture.
##
## Numbers go through the story loader's own normalisation first, so the
## cases meet the evaluator exactly as a loaded story would.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Conditions := preload("res://addons/scriare/runtime/conditions.gd")
const Effects := preload("res://addons/scriare/runtime/effects.gd")

## {name, passed, failed, failures: PackedStringArray}
static func run() -> Dictionary:
	var failures: PackedStringArray = []
	var path: String = ProjectSettings.globalize_path("res://").path_join("../../conformance/cases/evaluator.json").simplify_path()
	var text: String = FileAccess.get_file_as_string(path)
	var json := JSON.new()
	if text == "" or json.parse(text) != OK:
		failures.append("could not read %s" % path)
		return {"name": "conditions and effects (evaluator.json)", "passed": 0, "failed": 1, "failures": failures}
	# The loader's normalisation, as a story file gets it (3.0 → 3).
	var data: Dictionary = Story._whole_numbers(json.data)

	var passed: int = 0
	var conditions: Array = data.get("conditions", [])
	for k: int in conditions.size():
		var c: Dictionary = conditions[k]
		var variable: Dictionary = c.variable
		var variables: Dictionary = {variable.id: variable}
		var values: Dictionary = {variable.id: variable.get("default")}
		var got: bool = Conditions.evaluate_conditions(c.when, variables, values)
		if got == c.holds:
			passed += 1
		else:
			failures.append("condition %d: %s on %s=%s → %s, the app says %s" % [k, JSON.stringify(c.when), variable.type, str(variable.get("default")), got, c.holds])

	var effects: Array = data.get("effects", [])
	for k: int in effects.size():
		var e: Dictionary = effects[k]
		var variable: Dictionary = e.variable
		var value: Variant = variable.get("default")
		for effect: Dictionary in e.effects:
			value = Effects.apply_effect(value, variable, effect)
		if _same(value, e.value, str(e.type)):
			passed += 1
		else:
			failures.append("effect %d: %s from %s=%s → %s (%s), the app says %s (%s)" % [k, JSON.stringify(e.effects), variable.type, str(variable.get("default")), str(value), type_string(typeof(value)), str(e.value), e.type])

	if conditions.size() < 500 or effects.size() < 40:
		failures.append("the matrix is too small to be evidence (%d conditions, %d effects)" % [conditions.size(), effects.size()])

	return {
		"name": "conditions and effects (evaluator.json: %d + %d cases)" % [conditions.size(), effects.size()],
		"passed": passed,
		"failed": failures.size(),
		"failures": failures,
	}

## The same value AND the same JavaScript type: a boolean operation that
## started returning a number must fail, as in the app's spec.
static func _same(got: Variant, want: Variant, type: String) -> bool:
	match type:
		"number":
			return (got is int or got is float) and (want is int or want is float) and got == want
		"boolean":
			return got is bool and want is bool and got == want
		"string":
			return got is String and want is String and got == want
	return got == null and want == null
