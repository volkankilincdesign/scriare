extends SceneTree
## The game side of the import test (G3.1). test_import.mjs builds a
## scratch project, runs Godot's importer over it, then runs this script in
## that project to see what a game would get:
##
##   godot --headless --no-header --path <scratch> \
##     --script res://tests/import/probe.gd -- <jobs.json>
##
## jobs.json (written by test_import.mjs):
##   loads:    [res path]  load() it; report the resource's class, title,
##                         and what from_resource(...).validate() says
##   plays:    [{name, path, steps}]  play a conformance script through
##                         from_resource(load(path)), as transcript lines
##   files:    [res path]  ScriareStory.load_from_file(path): what a game
##                         calling the file API gets (the exported-game
##                         fallback when the raw file is gone)
##   shared:   res path    two stories from one resource must not share data
##
## Prints one JSON object on the last line of stdout. Test-side only.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const StoryResource := preload("res://addons/scriare/runtime/scriare_story_resource.gd")
const Transcript := preload("res://tests/transcript.gd")


func _init() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	var jobs: Variant = JSON.parse_string(FileAccess.get_file_as_string(args[0])) if args.size() > 0 else null
	if not (jobs is Dictionary):
		printerr("usage: … --script res://tests/import/probe.gd -- <jobs.json>")
		quit(2)
		return
	var j: Dictionary = jobs
	var out: Dictionary = {"loads": {}, "plays": {}, "files": {}, "shared": null}

	for path: String in j.get("loads", []):
		var started: int = Time.get_ticks_usec()
		var resource: Resource = ResourceLoader.load(path, "", ResourceLoader.CACHE_MODE_IGNORE)
		var entry: Dictionary = {"loaded": resource != null}
		if resource != null:
			var script: Script = resource.get_script()
			entry["class"] = String(script.get_global_name()) if script != null else ""
			entry["story_resource"] = script == StoryResource
			if script == StoryResource:
				var story: Story = Story.from_resource(resource)
				var problem: Dictionary = story.validate()
				entry["title"] = resource.get("title")
				entry["code"] = problem.code
				entry["message"] = problem.message
		entry["ms"] = (Time.get_ticks_usec() - started) / 1000.0
		(out.loads as Dictionary)[path] = entry

	for play: Dictionary in j.get("plays", []):
		var resource: Resource = ResourceLoader.load(str(play.path))
		if resource == null or resource.get_script() != StoryResource:
			(out.plays as Dictionary)[play.name] = null
			continue
		var result: Dictionary = Transcript.play(Story.from_resource(resource), play.steps)
		(out.plays as Dictionary)[play.name] = Array(result.lines as PackedStringArray)

	for path: String in j.get("files", []):
		var story: Story = Story.load_from_file(path)
		var problem: Dictionary = story.validate()
		(out.files as Dictionary)[path] = {"code": problem.code, "message": problem.message, "title": story.get_title()}

	# Every job guards what it reads: a script error in _init never reaches
	# quit(), and headless Godot then runs forever (found by a control).
	var shared_resource: Resource = ResourceLoader.load(str(j.shared)) if j.get("shared") is String else null
	if shared_resource != null and shared_resource.get_script() == StoryResource and not (shared_resource.get("data") as Dictionary).is_empty():
		var resource: Resource = shared_resource
		var a: Story = Story.from_resource(resource)
		var b: Story = Story.from_resource(resource)
		a.data["title"] = "changed through one story"
		(a.data.scenes as Array)[0]["title"] = "changed through one story"
		out.shared = {
			"b_title": b.get_title(),
			"b_scene": str((b.data.scenes as Array)[0].get("title")),
			"resource_title": str(resource.get("data").get("title")),
		}

	print(JSON.stringify(out))
	quit(0)
