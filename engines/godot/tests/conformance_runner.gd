extends SceneTree
## Scriare for Godot on the runtime CLI contract (conformance/README.md):
##
##   godot --headless --no-header --path engines/godot \
##     --script res://tests/conformance_runner.gd -- <story> <script>
##     → one JSON event per line on stdout, exit code 0
##
## Plays a conformance script against a story and prints the transcript.
## `node conformance/check.mjs --runtime godot` runs this for every script
## and compares it with the goldens, byte for byte. The playing itself is
## tests/transcript.gd (shared with the save/load unit test, G1.3), which
## follows README → "When each event is written" step for step.
##
## A "save" step keeps the runner's state as JSON text; a "load" step loads
## it into a FRESH runner, so state leaking through the old object cannot
## pass for a working load (G1.3).
##
## `--no-header` keeps Godot's version banner off stdout, which is the
## transcript. Godot's own errors go to stderr, which the check shows only
## when a run fails.
##
## A file the runtime refuses to load is a transcript too: one
## {"t":"error","code":…,"message":…} line, exit code 0. Only a crash exits non-zero
## (a load_state that refuses the runner's own save is one).

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Transcript := preload("res://tests/transcript.gd")


func _init() -> void:
	var args: PackedStringArray = OS.get_cmdline_user_args()
	if args.size() < 2:
		printerr("usage: godot --headless --no-header --path engines/godot --script res://tests/conformance_runner.gd -- <story.scriare-engine> <script.json>")
		quit(2)
		return
	var script_text: String = FileAccess.get_file_as_string(args[1])
	var script: Variant = JSON.parse_string(script_text)
	if not (script is Dictionary):
		printerr("The script \"%s\" is not a JSON object." % args[1])
		quit(2)
		return

	var story: Story = Story.load_from_file(args[0])
	var result: Dictionary = Transcript.play(story, (script as Dictionary).get("steps", []))
	var lines: PackedStringArray = result.lines
	# One write at the end: print() per line is slow on a 2,000-event story.
	if not lines.is_empty():
		print("\n".join(lines))
	quit(1 if result.crashed else 0)
