extends SceneTree
## Scriare for Godot's unit tests.
##
##   godot --headless --no-header --path engines/godot --script res://tests/unit/run_all.gd
##
## Each test file is a RefCounted with a static run() that returns
## {name, passed, failed, failures} (and a `note` to print, if it has one). Exit code 0 only when every file passes,
## so a shell or CI can rely on it. (The conformance transcripts are a
## separate check: node conformance/check.mjs --runtime godot. The save/load
## test reads the same scripts and goldens, played with a save at every
## point; the loading test reads conformance/errors/, G2. The dialogue
## box has its own test, tests/ui/test_dialogue_box.gd, G3.2: it needs
## frames, and these run synchronously.)

const TESTS: Array[Script] = [
	preload("res://tests/unit/test_conditions.gd"),
	preload("res://tests/unit/test_save_load.gd"),
	preload("res://tests/unit/test_load.gd"),
	preload("res://tests/unit/test_performance.gd"),
]


func _init() -> void:
	var failed: int = 0
	for test: Script in TESTS:
		var result: Dictionary = test.call("run")
		var mark: String = "✓" if result.failed == 0 else "✗"
		print("%s %s — %d passed, %d failed" % [mark, result.name, result.passed, result.failed])
		if result.has("note"):
			print("    " + str(result.note))
		var failures: PackedStringArray = result.failures
		for k: int in mini(failures.size(), 10):
			print("    " + failures[k])
		if failures.size() > 10:
			print("    … and %d more" % (failures.size() - 10))
		failed += int(result.failed)
	print("%s unit tests" % ("all" if failed == 0 else "FAILED:"))
	quit(0 if failed == 0 else 1)
