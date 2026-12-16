extends Control
## Scriare for Godot's sample (G3.2): the dialogue box playing
## sample/stories/sample.scriare-engine, full window. F5 in the editor runs it.
##
## Export any story from Scriare's Engine tab over that file and press F5
## again: the plugin re-imports it, no restart needed. When the story ends,
## Enter (or a click) plays it again.

@onready var _box: ScriareDialogueBox = $ScriareDialogueBox
@onready var _end: Label = $End


func _ready() -> void:
	_end.visible = false
	_box.story_finished.connect(_on_finished)


func _on_finished(_kind: String) -> void:
	_end.visible = true


func _unhandled_input(event: InputEvent) -> void:
	if not _end.visible:
		return
	var click: InputEventMouseButton = event as InputEventMouseButton
	if event.is_action_pressed("ui_accept") or (click != null and click.pressed):
		get_viewport().set_input_as_handled()
		_end.visible = false
		_box.play()
