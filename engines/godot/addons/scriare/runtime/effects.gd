class_name ScriareEffects
extends RefCounted
## Effects: what picking an option or saying a line does to a variable
## (docs/engine-format.md §5.3).
##
## A transliteration of src/shared/engine/effects.ts (the reference
## runtime), on the engine file's shape: `op`, a typed `value`, no `value`
## for `toggle`. No coercion: the exporter typed every value and dropped
## every effect on a deleted variable. Held to the same case matrix as the
## conditions (tests/unit/test_conditions.gd).


## The variable's next value. Pure.
static func apply_effect(current: Variant, variable: Dictionary, effect: Dictionary) -> Variant:
	var op: Variant = effect.get("op")
	var type: Variant = variable.get("type")
	if type == "number":
		var operand: Variant = effect.get("value")
		if op == "add":
			return current + operand
		if op == "subtract":
			return current - operand
		return operand
	if type == "boolean":
		if op == "toggle":
			return not current
		return effect.get("value")
	return effect.get("value")
