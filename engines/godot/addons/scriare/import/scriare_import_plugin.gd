@tool
extends EditorImportPlugin
## Imports .scriare-engine files (Scriare's Engine export) as
## ScriareStoryResource (G3.1).
##
## Godot re-imports a file whenever it changes on disk, so exporting from
## Scriare over a file already in the project updates the game on the next
## run, with no editor restart: the editor notices when its window gets
## focus again. Scriare writes the export atomically (a hidden temporary
## file, then a rename), so the editor never sees a half-written file.
##
## The file is read with ScriareStory.load_from_text and validated on
## import. A file that does not load or validate shows its error code
## (docs/engine-format.md §6.6) and the runtime's sentence naming the
## problem in the editor's Output, the same ones a game gets from
## validate(). It is still imported, as a resource holding the problem
## rather than a story, so a broken re-export never plays as the old story,
## and the fixed file is imported again on its own (Godot does not retry an
## import that failed).
##
## Runtime scripts are preloaded rather than named by class, so the importer
## works before Godot's class cache exists (a fresh checkout, a headless
## --import), as everywhere else in the addon.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const StoryResource := preload("res://addons/scriare/runtime/scriare_story_resource.gd")


func _get_importer_name() -> String:
	return "scriare.engine"


func _get_visible_name() -> String:
	return "Scriare Story"


func _get_recognized_extensions() -> PackedStringArray:
	return PackedStringArray(["scriare-engine"])


func _get_save_extension() -> String:
	return "res"


func _get_resource_type() -> String:
	return "Resource"


func _get_preset_count() -> int:
	return 1


func _get_preset_name(_preset_index: int) -> String:
	return "Default"


func _get_import_options(_path: String, _preset_index: int) -> Array[Dictionary]:
	return []


func _get_option_visibility(_path: String, _option_name: StringName, _options: Dictionary) -> bool:
	return true


func _get_priority() -> float:
	return 1.0


func _get_import_order() -> int:
	return 0


## GDScript importers run on the main thread.
func _can_import_threaded() -> bool:
	return false


func _import(source_file: String, save_path: String, _options: Dictionary, _platform_variants: Array[String], _gen_files: Array[String]) -> Error:
	var file := FileAccess.open(source_file, FileAccess.READ)
	if file == null:
		var open_error: Error = FileAccess.get_open_error()
		push_error("Scriare: %s was not imported: it could not be opened (%s)." % [source_file, error_string(open_error)])
		return open_error
	var story: Story = Story.load_from_text(file.get_as_text())
	file.close()

	var resource: StoryResource = StoryResource.new()
	var problem: Dictionary = story.validate()
	if problem.code == "":
		resource.title = story.get_title()
		resource.format_version = int(story.data.get("formatVersion"))
		resource.data = story.data
	else:
		# Imported anyway, carrying the problem instead of a story: Godot
		# never retries a FAILED import by itself ("let user attempt manual
		# reimport", editor_file_system.cpp), so a failed import would stay
		# stuck after the writer fixes the file. This one is replaced by the
		# next export, and validate() refuses it meanwhile.
		resource.error_code = problem.code
		resource.error_message = problem.message
		push_error("Scriare: %s will not play. %s: %s Fix the file, or export it again from Scriare, and it is imported again on its own." % [
			source_file, problem.code, problem.message])
	return ResourceSaver.save(resource, "%s.%s" % [save_path, _get_save_extension()])
