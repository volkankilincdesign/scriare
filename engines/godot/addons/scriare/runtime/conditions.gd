class_name ScriareConditions
extends RefCounted
## Conditions: whether a gate holds (docs/engine-format.md §5.2).
##
## A transliteration of src/shared/engine/conditions.ts (the reference
## runtime), case for case and in the same order. That file is itself held
## to the app's own evaluator by tests/export-evaluator.spec.mjs; this one
## is held to the same case matrix by tests/unit/test_conditions.gd, which
## reads conformance/cases/evaluator.json. A difference is a bug here.
##
## No coercion: the exporter typed every value (§5.1). Values are compared
## strictly, as JavaScript's === does: a value of another type never
## equals, and never raises an error.


## One condition. [param variables] maps id → variable dictionary;
## [param values] maps id → current value.
static func evaluate_condition(condition: Dictionary, variables: Dictionary, values: Dictionary) -> bool:
	# A gate whose question can no longer be asked stays shut, and `not` is
	# NOT applied to that answer (§5.2 step 1).
	var id: Variant = condition.get("variable")
	if id == null:
		return false
	var variable: Variant = variables.get(id)
	if not (variable is Dictionary):
		return false

	var a: Variant = values.get(id)
	var b: Variant = condition.get("value")
	var compare: Variant = condition.get("compare")
	var result: bool

	if (variable as Dictionary).get("type") == "number":
		if not (_is_number(a) and _is_number(b)):
			result = false
		elif compare == "neq":
			result = a != b
		elif compare == "gt":
			result = a > b
		elif compare == "gte":
			result = a >= b
		elif compare == "lt":
			result = a < b
		elif compare == "lte":
			result = a <= b
		else:
			result = a == b
	else:
		# Booleans and strings take only eq and neq; strings compare exactly.
		result = not _same(a, b) if compare == "neq" else _same(a, b)

	return not result if condition.get("not") == true else result


## A list holds when every condition holds. An empty list holds.
static func evaluate_conditions(conditions: Array, variables: Dictionary, values: Dictionary) -> bool:
	for condition: Dictionary in conditions:
		if not evaluate_condition(condition, variables, values):
			return false
	return true


static func _is_number(value: Variant) -> bool:
	return value is int or value is float


## JavaScript's ===: the same type and the same value. An int and a float
## are one type here, as both are a JavaScript number.
static func _same(a: Variant, b: Variant) -> bool:
	if _is_number(a) and _is_number(b):
		return a == b
	return typeof(a) == typeof(b) and a == b
