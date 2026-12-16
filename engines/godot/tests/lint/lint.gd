extends SceneTree
## Scriare for Godot: the lint probe (G4). Run by test_warnings.mjs inside
## its scratch project, never on its own.
##
##   godot --headless --no-header --path <scratch> --script res://tests/lint/lint.gd -- list
##       prints every GDScript warning setting at "Warn" (1), one per line
##   godot --headless --no-header --path <scratch> --script res://tests/lint/lint.gd -- load
##       loads every .gd under res:// (addons, sample, tests) and prints
##       "loaded <path>" or "FAILED <path>", then "N scripts"
##
## In the scratch project every one of those warnings is an error, so a
## warning the editor would show (W-G3 finding a: a local `name` shadowing
## Node's property) is a parse error here, printed on stderr, and the
## script fails to load. Headless Godot prints no warnings at all, which
## is why this is done with errors.

const PREFIX := "debug/gdscript/warnings/"


func _init() -> void:
	var mode: String = ""
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.size() > 0:
		mode = args[0]
	if mode == "list":
		for property: Dictionary in ProjectSettings.get_property_list():
			var setting: String = property.name
			if setting.begins_with(PREFIX) and typeof(ProjectSettings.get_setting(setting)) == TYPE_INT \
					and int(ProjectSettings.get_setting(setting)) == 1:
				print(setting.trim_prefix(PREFIX))
	elif mode == "load":
		var paths: PackedStringArray = []
		_collect("res://", paths)
		for path: String in paths:
			var script: GDScript = load(path) as GDScript
			if script != null and script.can_instantiate():
				print("loaded ", path)
			else:
				print("FAILED ", path)
		print("%d scripts" % paths.size())
	else:
		printerr("lint.gd: say list or load")
	quit()


func _collect(dir_path: String, into: PackedStringArray) -> void:
	for sub: String in DirAccess.get_directories_at(dir_path):
		if not sub.begins_with("."):
			_collect(dir_path.path_join(sub), into)
	for file: String in DirAccess.get_files_at(dir_path):
		if file.get_extension() == "gd":
			into.append(dir_path.path_join(file))
