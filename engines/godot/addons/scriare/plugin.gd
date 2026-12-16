@tool
extends EditorPlugin
## Scriare for Godot's editor plugin.
##
## Registers the importer (G3.1): with the plugin enabled, a .scriare-engine
## file in the project is imported as a ScriareStoryResource, and imported
## again whenever Scriare exports over it, without restarting the editor.
## The runtime in runtime/ needs no plugin: a game can also read the file
## itself with ScriareStory.load_from_file.

const ImportPlugin := preload("res://addons/scriare/import/scriare_import_plugin.gd")

var _importer: EditorImportPlugin


func _enter_tree() -> void:
	_importer = ImportPlugin.new()
	add_import_plugin(_importer)


func _exit_tree() -> void:
	remove_import_plugin(_importer)
	_importer = null
