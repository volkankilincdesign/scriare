extends SceneTree
## Smoke test for the drop-in dialogue box and the sample (G3.2).
##
##   godot --headless --no-header --path engines/godot --script res://tests/ui/test_dialogue_box.gd
##
## (Import the project once first on a fresh checkout:
## godot --headless --path engines/godot --import; check.mjs does it too.)
##
## Not in tests/unit/run_all.gd: those tests run synchronously in _init,
## and a box needs frames (layout, focus, input). So this is its own
## SceneTree script, driven the way a player drives the box: key presses
## and mouse clicks go through Input.parse_input_event, never by calling
## the box's methods, so a key binding that stops working turns it red.
##
## It reads conformance stories 04 (locked options, their reasons, a
## self-loop), 07 (a conversation: the picked line, then its reply), 12
## (speakers, narration, the player's name, kept lines) and 13 (Turkish
## text) and the sample scene, and checks what the labels and buttons say
## against the goldens. G4 adds a broken story (conformance/errors/malformed)
## and a box with no story: one plain line, story_failed, nothing to press.
## Green prints "N/N dialogue box checks passed" and
## exits 0.
##
## A WATCHDOG quits with exit 1 after 60 s. A SceneTree script that hits a
## script error before quit() leaves headless Godot running forever (G3.1),
## so a broken box must still end the run, red.

const BOX: PackedScene = preload("res://addons/scriare/ui/ScriareDialogueBox.tscn")
const SAMPLE: PackedScene = preload("res://sample/main.tscn")
const Story := preload("res://addons/scriare/runtime/scriare_story.gd")

var _passed: int = 0
var _failures: PackedStringArray = []
var _finished: Array[String] = []
var _failed: Array[String] = []


func _initialize() -> void:
	create_timer(60.0).timeout.connect(_timed_out)
	_run.call_deferred()


func _timed_out() -> void:
	print("✗ timed out after 60 s (%d passed before that)" % _passed)
	for failure: String in _failures:
		print("✗ " + failure)
	print("%d/%d dialogue box checks passed" % [_passed, _passed + _failures.size() + 1])
	quit(1)


func _run() -> void:
	# Headless Godot opens a 64×64 window: the box would lay itself out
	# above it and every click would miss (and a click that happens to land
	# would prove nothing). A game's window, then; set once the tree runs,
	# as the display server resets a size set any earlier.
	root.size = Vector2i(1280, 720)
	await process_frame
	if root.size != Vector2i(1280, 720):
		_failures.append("could not size the test window (%s), so no click can be trusted" % root.size)
	await _story_04()
	await _story_07()
	await _story_12()
	await _story_13()
	await _broken()
	await _sample()
	for failure: String in _failures:
		print("✗ " + failure)
	print("%d/%d dialogue box checks passed" % [_passed, _passed + _failures.size()])
	quit(0 if _failures.is_empty() else 1)


# ── the stories ────────────────────────────────────────────────────────

func _story_04() -> void:
	var box: ScriareDialogueBox = await _box("04-hide-vs-lock")
	_expect(_text(box) == "Four doors, and a key on a hook.", "04: the first line is drawn", _text(box))
	_expect(not _speaker_label(box).visible, "04: narration shows no speaker name")
	_expect(not _hint(box).visible, "04: no Continue hint when options follow the last line")
	_expect(_labels(box) == ["The locked door.", "The sealed door.", "The unnamed door.", "Take the key.", "Leave."], "04: the five options, the hidden one left out", str(_labels(box)))
	_expect(_locked(box) == [true, true, true, false, false], "04: the three locked options are disabled", str(_locked(box)))
	_expect(_reasons(box) == ["Requires The brass key", "The seal wants three tokens.", "Requires tokens", "", ""], "04: each locked option shows its reason underneath", str(_reasons(box)))
	_expect(_focused_label(box) == "Take the key.", "04: focus starts on the first option that can be picked", _focused_label(box))
	await _key(KEY_DOWN)
	_expect(_focused_label(box) == "Leave.", "04: the down arrow moves to the next option", _focused_label(box))
	await _key(KEY_UP)
	await _key(KEY_UP)
	_expect(_focused_label(box) == "Take the key.", "04: the up arrow skips the locked options", _focused_label(box))
	await _key(KEY_ENTER)
	_expect(_text(box) == "Four doors, and a key on a hook.", "04: Enter picks (a choice back into the same scene reads it again)", _text(box))
	_expect(_labels(box).size() == 6 and _locked(box) == [false, false, true, true, false, false], "04: the key opens the locked door and shows the hidden one", "%s %s" % [_labels(box), _locked(box)])
	_expect(_focused_label(box) == "A door you never see.", "04: focus moves to the first open option", _focused_label(box))
	await _click(_button(box, 5))
	_expect(_text(box) == "You leave the doors alone.", "04: a click on an option picks it", _text(box))
	_expect(_hint(box).visible and _labels(box).is_empty(), "04: the last line waits for a continue")
	_expect(_finished.is_empty(), "04: not finished before the last continue")
	await _key(KEY_SPACE)
	_expect(_finished == ["ending"], "04: Space on the last line ends the story (story_finished \"ending\")", str(_finished))
	_expect(not _hint(box).visible, "04: no Continue hint after the end")
	await _key(KEY_ENTER)
	await _click(box.get_node("Panel") as Control)
	_expect(_finished == ["ending"] and _text(box) == "You leave the doors alone.", "04: nothing happens after the end", str(_finished))
	box.queue_free()


func _story_07() -> void:
	var box: ScriareDialogueBox = await _box("07-dialogue-spent-repeatable")
	_expect(_text(box) == "She waits for you to speak.", "07: the line above the conversation", _text(box))
	_expect(_labels(box) == ["Who are you?", "Again, who?", "Tell me the truth.", "Goodbye."], "07: the conversation's lines are the options", str(_labels(box)))
	await _key(KEY_ENTER)
	_expect(_speaker(box) == "You" and _text(box) == "Who are you?", "07: the picked line is drawn first, as the player's", "%s: %s" % [_speaker(box), _text(box)])
	_expect(_hint(box).visible, "07: … and waits for a continue")
	await _key(KEY_ENTER)
	_expect(_speaker(box) == "Ada Brooks" and _text(box) == "A friend.", "07: then the reply, with its speaker", "%s: %s" % [_speaker(box), _text(box)])
	_expect(_labels(box) == ["Again, who?", "Tell me the truth.", "Goodbye."], "07: a said line is not offered again", str(_labels(box)))
	box.queue_free()


func _story_12() -> void:
	var box: ScriareDialogueBox = await _box("12-speakers-player-name", 2)
	_expect(_text(box) == "The ship rocks." and not _speaker_label(box).visible, "12: narration, no name", _text(box))
	_expect(_hint(box).visible and _labels(box).is_empty(), "12: a line with more to read shows the Continue hint and no options")
	await _key(KEY_ENTER)
	_expect(_speaker_label(box).visible and _speaker(box) == "Ada Brooks" and _text(box) == "We are late.", "12: Enter goes on; a character line shows the name", "%s: %s" % [_speaker(box), _text(box)])
	await _click(box.get_node("Panel") as Control)
	_expect(_text(box) == "Very late.", "12: a click on the box goes on", _text(box))
	_expect(_kept(box) == ["The ship rocks.", "Ada Brooks — We are late."], "12: keep_lines 2 keeps the two lines before", str(_kept(box)))
	await _key(KEY_KP_ENTER)
	_expect(_text(box) == "Tom Hale waves from The Harbour.", "12: keypad Enter goes on too", _text(box))
	_expect(_kept(box) == ["Ada Brooks — We are late.", "Ada Brooks — Very late."], "12: never more than keep_lines kept", str(_kept(box)))
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	_expect(_speaker(box) == "Captain" and _text(box) == "Hold the rope.", "12: the player's lines carry the player's name", "%s: %s" % [_speaker(box), _text(box)])
	await _key(KEY_ENTER)
	_expect(_text(box) == "A line from someone deleted." and not _speaker_label(box).visible, "12: a deleted speaker reads as narration", _text(box))
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	_expect(_text(box) == "North it is." and _labels(box) == ["Sail."], "12: through the conversation to the choice", "%s %s" % [_text(box), _labels(box)])
	await _key(KEY_ENTER)
	_expect(_text(box) == "Nothing but water." and _kept(box).is_empty(), "12: entering a scene clears the kept lines", str(_kept(box)))
	box.queue_free()


func _story_13() -> void:
	var box: ScriareDialogueBox = await _box("13-unicode")
	_expect(_text(box) == "İstanbul'da ılık bir sabah: şeker, dağ, üzüm, göl, çay.", "13: Turkish text reaches the label unchanged", _text(box))
	box.queue_free()


func _broken() -> void:
	# W-G3 finding b: a broken story used to leave the player an empty box.
	var conformance: String = ProjectSettings.globalize_path("res://").path_join("../../conformance").simplify_path()
	var box: ScriareDialogueBox = BOX.instantiate() as ScriareDialogueBox
	box.autostart = false
	_finished.clear()
	_failed.clear()
	box.story_finished.connect(func(kind: String) -> void: _finished.append(kind))
	box.story_failed.connect(func(code: String, _message: String) -> void: _failed.append(code))
	root.add_child(box)
	await process_frame
	var played: bool = box.play_story(Story.load_from_file(conformance.path_join("errors/malformed.scriare-engine")))
	await process_frame
	_expect(not played, "broken: play_story says it could not play a broken file")
	_expect(_text(box).begins_with("This story cannot be played.") and _text(box).contains("not valid JSON"), "broken: the box shows one plain line naming the problem", _text(box))
	_expect(_text_label(box).is_visible_in_tree(), "broken: … and the line is on screen, not an empty box")
	_expect(not _speaker_label(box).visible and not _hint(box).visible and _labels(box).is_empty(), "broken: no speaker, no Continue hint, no options")
	_expect(_failed == ["parse_error"] and _finished.is_empty(), "broken: story_failed(\"parse_error\"), not story_finished", "%s %s" % [_failed, _finished])
	await _key(KEY_ENTER)
	await _click(box.get_node("Panel") as Control)
	_expect(_text(box).begins_with("This story cannot be played."), "broken: Enter and a click do nothing", _text(box))
	var good: bool = box.play_story(Story.load_from_file(conformance.path_join("stories/13-unicode.scriare-engine")))
	await process_frame
	_expect(good and _text(box).begins_with("İstanbul"), "broken: a good story plays in the same box afterwards", _text(box))
	box.story = null
	_failed.clear()
	_expect(not box.play() and _failed == ["no_story"] and _text(box).contains("no story to play"), "broken: a box with no story says so (story_failed \"no_story\")", "%s %s" % [_failed, _text(box)])
	box.queue_free()


func _sample() -> void:
	var main: Control = SAMPLE.instantiate() as Control
	root.add_child(main)
	await process_frame
	await process_frame
	var box: ScriareDialogueBox = main.get_node("ScriareDialogueBox") as ScriareDialogueBox
	var end: Label = main.get_node("End") as Label
	_expect(ProjectSettings.get_setting("application/run/main_scene") == "res://sample/main.tscn", "sample: it is the project's main scene")
	_expect(box.story != null and box.get_runner() != null, "sample: the box plays the imported sample story on its own")
	_expect(_text(box).begins_with("The last train left an hour ago."), "sample: the story starts", _text(box))
	# To the night train with the keyboard alone: ask about trains, take
	# your leave, wait for it.
	await _key(KEY_ENTER)
	_expect(_text(box).contains("İyi yolculuklar"), "sample: the sign's Turkish letters", _text(box))
	await _key(KEY_ENTER)
	_expect(_speaker(box) == "Mara" and _labels(box).size() == 3, "sample: Mara speaks, and the conversation is on offer", "%s %s" % [_speaker(box), _labels(box)])
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	_expect(_text(box).length() > 150 and _text_label(box).autowrap_mode != TextServer.AUTOWRAP_OFF, "sample: the long reply is drawn whole, wrapping", str(_text(box).length()))
	await _key(KEY_DOWN)
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	_expect(_text(box) == "She goes back to her lamp.", "sample: closing the conversation lets the page go on", _text(box))
	_expect(_labels(box) == ["Wait for the night train", "Show Mara your ticket", "Check your coat pockets", "Walk into town"], "sample: the platform's choices", str(_labels(box)))
	_expect(_locked(box) == [false, true, false, false] and _reasons(box)[1] != "", "sample: the ticket option is locked, with a reason", "%s %s" % [_locked(box), _reasons(box)])
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	await _key(KEY_ENTER)
	_expect(end.visible, "sample: the end shows the sample's end line")
	await _key(KEY_ENTER)
	_expect(not end.visible and _text(box).begins_with("The last train left an hour ago."), "sample: Enter plays it again", _text(box))
	main.queue_free()


# ── driving the box as a player would ─────────────────────────────────

func _box(story_name: String, keep: int = 0) -> ScriareDialogueBox:
	_finished.clear()
	var box: ScriareDialogueBox = BOX.instantiate() as ScriareDialogueBox
	box.autostart = false
	box.keep_lines = keep
	box.story_finished.connect(func(kind: String) -> void: _finished.append(kind))
	root.add_child(box)
	await process_frame
	var path: String = ProjectSettings.globalize_path("res://").path_join("../../conformance/stories/%s.scriare-engine" % story_name).simplify_path()
	if not box.play_story(Story.load_from_file(path)):
		_failures.append("%s: the box would not play %s" % [story_name, path])
	await process_frame
	return box


func _key(keycode: Key) -> void:
	for pressed: bool in [true, false]:
		var event: InputEventKey = InputEventKey.new()
		event.keycode = keycode
		event.physical_keycode = keycode
		event.pressed = pressed
		Input.parse_input_event(event)
		await process_frame
	await process_frame


func _click(control: Control) -> void:
	if control == null:
		_failures.append("tried to click something that is not there")
		return
	var at: Vector2 = control.get_global_rect().get_center()
	var move: InputEventMouseMotion = InputEventMouseMotion.new()
	move.position = at
	move.global_position = at
	Input.parse_input_event(move)
	await process_frame
	for pressed: bool in [true, false]:
		var event: InputEventMouseButton = InputEventMouseButton.new()
		event.button_index = MOUSE_BUTTON_LEFT
		event.pressed = pressed
		event.position = at
		event.global_position = at
		Input.parse_input_event(event)
		await process_frame
	await process_frame


# ── reading what is drawn ─────────────────────────────────────────────

func _text_label(box: ScriareDialogueBox) -> Label:
	return box.get_node("%Text") as Label


func _text(box: ScriareDialogueBox) -> String:
	return _text_label(box).text


func _speaker_label(box: ScriareDialogueBox) -> Label:
	return box.get_node("%Speaker") as Label


func _speaker(box: ScriareDialogueBox) -> String:
	return _speaker_label(box).text if _speaker_label(box).visible else ""


func _hint(box: ScriareDialogueBox) -> Label:
	return box.get_node("%Hint") as Label


func _rows(box: ScriareDialogueBox) -> Array[Node]:
	var options: Control = box.get_node("%Options") as Control
	return options.get_children() if options.visible else []


func _button(box: ScriareDialogueBox, i: int) -> Button:
	var rows: Array[Node] = _rows(box)
	return rows[i].get_child(0) as Button if i < rows.size() else null


func _labels(box: ScriareDialogueBox) -> Array[String]:
	var out: Array[String] = []
	for row: Node in _rows(box):
		out.append((row.get_child(0) as Button).text)
	return out


func _locked(box: ScriareDialogueBox) -> Array[bool]:
	var out: Array[bool] = []
	for row: Node in _rows(box):
		out.append((row.get_child(0) as Button).disabled)
	return out


func _reasons(box: ScriareDialogueBox) -> Array[String]:
	var out: Array[String] = []
	for row: Node in _rows(box):
		var reason: Label = row.get_child(1) as Label if row.get_child_count() > 1 else null
		out.append(reason.text if reason != null and reason.visible else "")
	return out


func _focused_label(box: ScriareDialogueBox) -> String:
	var focused: Control = box.get_viewport().gui_get_focus_owner()
	return (focused as Button).text if focused is Button else "(nothing focused)"


func _kept(box: ScriareDialogueBox) -> Array[String]:
	var kept: Control = box.get_node("%Kept") as Control
	var out: Array[String] = []
	if kept.visible:
		for line: Node in kept.get_children():
			out.append((line as Label).text)
	return out


func _expect(ok: bool, what: String, got: String = "") -> void:
	if ok:
		_passed += 1
	else:
		_failures.append(what + ((" — got " + got) if got != "" else ""))
