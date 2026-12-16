@tool
class_name ScriareStoryResource
extends Resource
## A story exported from Scriare, as Godot keeps it once the editor has
## imported the .scriare-engine file (G3.1).
##
## You rarely make one yourself: drop a .scriare-engine file into the
## project and the Scriare plugin's importer turns it into one, again every
## time the file changes. Then load it like any resource and play it:
##
## [codeblock]
## const STORY: ScriareStoryResource = preload("res://story.scriare-engine")
## var story := ScriareStory.from_resource(STORY)
## var runner := ScriareRunner.new(story)
## [/codeblock]
##
## The data is exactly what ScriareStory.load_from_text reads from the file
## (whole numbers already ints), so a story from a resource plays the same
## transcripts as one from the file; the import test plays all 24
## conformance scripts both ways.
##
## A file that does not load or validate is imported too, as a resource
## with no data and the problem in [member error_code] and
## [member error_message]: ScriareStory.from_resource hands them on, so
## validate() refuses it with the same code and sentence the file gives.
## Godot never retries a failed import on its own, so failing the import
## would leave a fixed file stuck until a manual Reimport; this way the
## next export over it imports as usual.
##
## In an exported game this resource is what is packed, not the
## .scriare-engine text: read the story through load()/preload() and
## ScriareStory.from_resource, or ScriareStory.load_from_file, which falls
## back to the resource when the raw file is not there.

## The story's title, as the writer named it (shown in the inspector).
@export var title: String = ""

## The engine file's formatVersion (1 for every file this runtime plays;
## 0 when the file was refused).
@export var format_version: int = 0

## Empty when the file imported as a playable story; otherwise the code
## ScriareStory.validate() gives for it (docs/engine-format.md §6.6).
@export var error_code: String = ""

## The sentence naming the problem, when [member error_code] is set.
@export var error_message: String = ""

## The parsed engine file. Read-only by convention: Godot shares one loaded
## resource between everyone who loads it, so ScriareStory.from_resource
## gives each story its own copy.
@export_storage var data: Dictionary = {}
