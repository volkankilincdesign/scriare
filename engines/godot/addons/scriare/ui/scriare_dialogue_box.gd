class_name ScriareDialogueBox
extends Control
## A plain dialogue box that plays a Scriare story on day one (G3.2).
##
## Drop [code]ScriareDialogueBox.tscn[/code] into a scene, drag an imported
## [code].scriare-engine[/code] file onto [member story], press Play. It
## reads one line at a time (click the box, Enter, Space or the gamepad's
## A to go on), then shows what the reader may pick: arrow keys or the
## D-pad move between options, Enter picks, a click picks. A locked option
## is shown disabled with its reason underneath.
##
## EVERYTHING YOU SEE IS IN THE SCENE AND THE THEME, not in this script.
## Colours, fonts, sizes and the panel's look live in
## [code]scriare_theme.tres[/code] (type variations [code]ScriareSpeaker[/code],
## [code]ScriareReason[/code], [code]ScriareKept[/code], [code]ScriareHint[/code]);
## where the box sits is the [code]Panel[/code] node's anchors (bottom-wide
## by default: anchor it right-wide and give it a width for a side column).
## Set [member keep_lines] to keep the scene's last lines above the current
## one. The README has both recipes.
##
## The rules are the runtime's: this script only draws what
## [ScriareRunner] hands it. Reach the runner with [method get_runner] for
## variables and saves.
##
## A story that cannot be played (a broken or unfinished file) is never an
## empty box: the box shows one plain line naming the problem, the Output
## gets the code and the same sentence, and [signal story_failed] fires.

## The story finished: [code]"ending"[/code], or [code]"stuck"[/code] when
## every option on offer is locked.
signal story_finished(kind: String)

## The story could not be played. [param code] and [param message] are what
## [method ScriareStory.validate] says ([code]"parse_error"[/code],
## [code]"bad_format"[/code] …; [code]"no_story"[/code] when the box has
## none). The box shows the message in one plain line.
signal story_failed(code: String, message: String)

## The story to play: drag an imported .scriare-engine file here.
@export var story: ScriareStoryResource
## Start playing [member story] as soon as the box is ready.
@export var autostart: bool = true
## How many of the scene's earlier lines stay visible above the current
## one. 0 shows one line at a time; the kept lines clear on entering a scene.
@export_range(0, 20) var keep_lines: int = 0

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Runner := preload("res://addons/scriare/runtime/scriare_runner.gd")

enum State { IDLE, READING, CHOOSING, FINISHED }

@onready var _panel: PanelContainer = $Panel
@onready var _kept: VBoxContainer = %Kept
@onready var _speaker: Label = %Speaker
@onready var _text: Label = %Text
@onready var _hint: Label = %Hint
@onready var _options: VBoxContainer = %Options

var _runner: Runner
var _state: State = State.IDLE
## Lines waiting to be drawn that the runner does not queue: the line the
## reader picked in a conversation, and its reply.
var _queue: Array[Dictionary] = []
## The last line has been read and the story ends on the next continue.
var _ending: bool = false
var _shown: Dictionary = {}


func _ready() -> void:
	_panel.gui_input.connect(_on_panel_input)
	_clear()
	if autostart and story != null:
		play()


## Play [param resource] (or [member story]) from the start. Returns false,
## with the problem in the Output, when the story cannot be played.
func play(resource: ScriareStoryResource = null) -> bool:
	if resource != null:
		story = resource
	if story == null:
		_fail("no_story", "The dialogue box has no story to play: set its Story first.")
		return false
	return play_story(Story.from_resource(story))


## Play a story you loaded yourself (ScriareStory.load_from_file, or
## load_from_text). Returns false when it cannot be played.
func play_story(loaded: Story) -> bool:
	var problem: Dictionary = loaded.validate()
	if problem.code != "":
		_fail(problem.code, problem.message)
		return false
	_runner = Runner.new(loaded)
	_queue.clear()
	_ending = false
	_state = State.IDLE
	_clear()
	if _runner.start().is_empty():
		return false
	_advance()
	return true


## The runner playing the story (null before [method play]): for
## [code]get_var[/code], [code]set_var[/code], [code]save_state[/code] and the
## runner's signals.
func get_runner() -> Runner:
	return _runner


## Go on: the next line, or the options once nothing is left to read, or
## the end. What a click on the box, Enter and Space do while reading.
func advance() -> void:
	if _state == State.READING:
		_advance()


## Pick entry [param i] of what is on offer, as a click or Enter on it does.
func choose(i: int) -> void:
	if _state != State.CHOOSING:
		return
	var offered: Array[Dictionary] = _runner.options()
	if i < 0 or i >= offered.size():
		return
	var picked: Dictionary = offered[i]
	var result: Dictionary = _runner.choose(i)
	if result.error != "":
		return
	if result.entered != null:
		_clear()
	if picked.kind == "dialogue":
		_queue.append({"name": picked.name, "text": picked.text})
		if result.reply != null:
			_queue.append(result.reply)
	_advance()


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and (event as InputEventKey).echo:
		return
	if _state == State.READING and event.is_action_pressed("ui_accept"):
		get_viewport().set_input_as_handled()
		_advance()
	elif _state == State.CHOOSING and _focused_option() == null:
		# Focus was lost (a click elsewhere): the first key brings it back.
		for action: String in ["ui_up", "ui_down", "ui_accept"]:
			if event.is_action_pressed(action):
				get_viewport().set_input_as_handled()
				_focus_first()
				return


func _on_panel_input(event: InputEvent) -> void:
	var click: InputEventMouseButton = event as InputEventMouseButton
	if click != null and click.pressed and click.button_index == MOUSE_BUTTON_LEFT and _state == State.READING:
		accept_event()
		_advance()


func _advance() -> void:
	if _state == State.FINISHED:
		return
	if _ending:
		_finish("ending")
		return
	if not _queue.is_empty():
		_show_line(_queue.pop_front())
	elif _runner.can_continue():
		_show_line(_runner.next())
	elif _runner.end_kind() == "ending":
		_finish("ending")
	else:
		_show_options()


func _show_line(line: Dictionary) -> void:
	if keep_lines > 0 and not _shown.is_empty():
		var kept: Label = Label.new()
		kept.theme_type_variation = &"ScriareKept"
		kept.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		kept.text = _said(_shown)
		_kept.add_child(kept)
		while _kept.get_child_count() > keep_lines:
			var oldest: Node = _kept.get_child(0)
			_kept.remove_child(oldest)
			oldest.queue_free()
		_kept.visible = true
	_shown = line
	var speaker: String = str(line.get("name")) if line.get("name") != null else ""
	_speaker.text = speaker
	_speaker.visible = speaker != ""
	_text.text = str(line.get("text", ""))
	_clear_options()
	if not _queue.is_empty() or _runner.can_continue():
		_reading()
	elif _runner.end_kind() == "ending":
		_ending = true
		_reading()
	else:
		_show_options()


func _show_options() -> void:
	_clear_options()
	_hint.visible = false
	_state = State.CHOOSING
	var open: int = 0
	for option: Dictionary in _runner.options():
		var row: VBoxContainer = VBoxContainer.new()
		row.add_theme_constant_override(&"separation", 2)
		var button: Button = Button.new()
		button.text = str(option.text) if str(option.text) != "" else "Continue"
		button.alignment = HORIZONTAL_ALIGNMENT_LEFT
		button.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		button.disabled = option.locked
		button.focus_mode = Control.FOCUS_NONE if option.locked else Control.FOCUS_ALL
		button.pressed.connect(choose.bind(int(option.i)))
		row.add_child(button)
		if option.locked and option.reason != null and str(option.reason) != "":
			var reason: Label = Label.new()
			reason.theme_type_variation = &"ScriareReason"
			reason.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			reason.text = str(option.reason)
			row.add_child(reason)
		_options.add_child(row)
		if not option.locked:
			open += 1
	_options.visible = true
	if open == 0:
		_finish("stuck")
	else:
		_focus_first()


func _reading() -> void:
	_state = State.READING
	_hint.visible = true


func _finish(kind: String) -> void:
	_state = State.FINISHED
	_ending = false
	_hint.visible = false
	story_finished.emit(kind)


## One plain line in place of the story, the same in the Output with its
## code, and nothing to press: a writer testing an export sees what is
## wrong in the game window, not an empty box (W-G3 finding b).
func _fail(code: String, message: String) -> void:
	push_error("Scriare: the dialogue box cannot play this story (%s): %s" % [code, message])
	_runner = null
	_queue.clear()
	_ending = false
	_state = State.IDLE
	_clear()
	_text.text = "This story cannot be played. %s" % message
	_state = State.FINISHED
	story_failed.emit(code, message)


func _focus_first() -> void:
	for row: Node in _options.get_children():
		var button: Button = row.get_child(0) as Button
		if button != null and not button.disabled:
			button.grab_focus()
			return


func _focused_option() -> Control:
	var focused: Control = get_viewport().gui_get_focus_owner()
	return focused if focused != null and _options.is_ancestor_of(focused) else null


func _said(line: Dictionary) -> String:
	var speaker: String = str(line.get("name")) if line.get("name") != null else ""
	var text: String = str(line.get("text", ""))
	return "%s — %s" % [speaker, text] if speaker != "" else text


func _clear() -> void:
	_shown = {}
	for child: Node in _kept.get_children():
		_kept.remove_child(child)
		child.queue_free()
	_kept.visible = false
	_speaker.text = ""
	_speaker.visible = false
	_text.text = ""
	_hint.visible = false
	_clear_options()
	if _state != State.FINISHED:
		_state = State.IDLE


func _clear_options() -> void:
	for child: Node in _options.get_children():
		_options.remove_child(child)
		child.queue_free()
	_options.visible = false
