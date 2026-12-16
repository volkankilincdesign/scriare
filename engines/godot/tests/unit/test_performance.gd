extends RefCounted
## One frame per call (G2).
##
## Story 14 is the 300-scene stress story (tools/conformance/
## make-stress-story.mjs: groups, choices, conditions, conversations,
## nested conditionals). A game calls the runner from _process or an input
## handler, so no single call may take a frame at 60 fps: 16 ms. This plays
## story 14 in two parts:
##
##   1. its conformance script, start to ending (the golden's 195 picks);
##   2. a seeded walk of WALK_PICKS picks, each a pseudo-random open offer,
##      starting again whenever the story ends or gets stuck, so every kind
##      of call is timed thousands of times, not once.
##
## Every start(), next(), options() and choose() is timed on its own with
## Time.get_ticks_usec().
##
## NOISE. A headless run shares its cores with everything else, and the OS
## can pause any one call for a few milliseconds (6 ms was seen on the
## 2-core workspace). The play is deterministic, so it is played TWICE and
## a call fails the budget only when the same call (same place in the
## play) is over 16 ms both times: a slow call is slow every time, a pause
## is not. A play with OVERRUN_LIMIT calls over budget stops at once and
## fails: that many is never noise.
##
## Loading and validating the file is timed and reported, not budgeted: a
## game loads a story once, behind a loading screen or at import (G3.1),
## not inside a frame.
##
## The note it prints (calls per second, mean, slowest) is the README's
## performance note, from the first play.

const Story := preload("res://addons/scriare/runtime/scriare_story.gd")
const Runner := preload("res://addons/scriare/runtime/scriare_runner.gd")

## One frame at 60 fps, in microseconds.
const BUDGET_USEC: int = 16_000
## Picks in the seeded walk.
const WALK_PICKS: int = 5_000
## Calls over budget in one play that stop it at once.
const OVERRUN_LIMIT: int = 20


## {name, passed, failed, failures: PackedStringArray, note}
static func run() -> Dictionary:
	var failures: PackedStringArray = []
	var passed: int = 0
	var conformance: String = ProjectSettings.globalize_path("res://").path_join("../../conformance").simplify_path()
	var name: String = "one frame per call (story 14, 16 ms each)"

	var loading: int = Time.get_ticks_usec()
	var story: Story = Story.load_from_file(conformance.path_join("stories/14-stress-300.scriare-engine"))
	var problem: Dictionary = story.validate()
	loading = Time.get_ticks_usec() - loading
	if problem.code != "":
		failures.append("story 14 does not load: %s" % problem.message)
		return {"name": name, "passed": 0, "failed": failures.size(), "failures": failures, "note": ""}
	var script: Variant = JSON.parse_string(FileAccess.get_file_as_string(conformance.path_join("scripts/14-stress-300.json")))
	var picks: Array = (script as Dictionary).get("steps", []) if script is Dictionary else []

	var first: _Play = _Play.new(story, picks)
	var second: _Play = _Play.new(story, picks)
	for play: _Play in [first, second]:
		for failure: String in play.failures:
			if not failures.has(failure):
				failures.append(failure)
	if failures.is_empty():
		passed += 1

	# The same call over budget in both plays (or a play stopped for too many).
	var confirmed: PackedStringArray = []
	for play: _Play in [first, second]:
		if play.stopped:
			confirmed.append("%d calls went over 16 ms in one play (stopped there); the first was %s" % [OVERRUN_LIMIT, play.overruns[0]])
	if confirmed.is_empty():
		for index: int in first.over.keys():
			if second.over.has(index):
				confirmed.append("call %d, %s, took %.1f ms and %.1f ms in two plays" % [index, first.kinds[index], int(first.over[index]) / 1000.0, int(second.over[index]) / 1000.0])
	if confirmed.is_empty():
		passed += 1
	else:
		for k: int in mini(confirmed.size(), 5):
			failures.append("over the 16 ms budget: " + confirmed[k])

	var note: String = "story 14 (300 scenes, %d KB): load + validate %.0f ms; %d calls (%s) in %.0f ms, %.0f calls/s; mean %.3f ms; slowest %s; %d restarts in the walk; calls over 16 ms: %d and %d in two plays, %d the same" % [
		FileAccess.get_file_as_bytes(conformance.path_join("stories/14-stress-300.scriare-engine")).size() >> 10,
		loading / 1000.0, first.calls, first.counts(), first.total / 1000.0,
		first.calls / maxf(first.total / 1_000_000.0, 0.000001), first.total / 1000.0 / maxi(first.calls, 1),
		first.slowest_text(), first.restarts, first.over.size(), second.over.size(),
		confirmed.size()]
	return {"name": name, "passed": passed, "failed": failures.size(), "failures": failures, "note": note}


## One play of story 14: its script, then the seeded walk, every call timed.
class _Play:
	extends RefCounted
	var calls: int = 0
	var total: int = 0
	var restarts: int = 0
	## call index → microseconds, for every call over budget.
	var over: Dictionary = {}
	## call index → kind, for the report.
	var kinds: Dictionary = {}
	var overruns: PackedStringArray = []
	var stopped: bool = false
	var failures: PackedStringArray = []
	var _slowest: Dictionary = {}
	var _count: Dictionary = {}

	func _init(story: Story, picks: Array) -> void:
		# ── 1. the conformance script ────────────────────────────────
		var runner: Runner = Runner.new(story)
		_time("start", func() -> Variant: return runner.start())
		_drain(runner)
		for pick: Variant in picks:
			if stopped:
				return
			var result: Dictionary = _time("choose", func() -> Variant: return runner.choose(int(pick)))
			if result.error != "":
				failures.append("story 14's script: pick %s refused (%s)" % [str(pick), result.error])
				return
			_drain(runner)
		if runner.end_kind() != "ending":
			failures.append("story 14's script did not reach its ending (end_kind \"%s\")" % runner.end_kind())
			return

		# ── 2. a seeded walk ─────────────────────────────────────────
		var rng := RandomNumberGenerator.new()
		rng.seed = 14
		runner = Runner.new(story)
		_time("start", func() -> Variant: return runner.start())
		_drain(runner)
		for k: int in WALK_PICKS:
			if stopped:
				return
			var offers: Array[Dictionary] = _time("options", func() -> Variant: return runner.options())
			var open: Array[int] = []
			for offer: Dictionary in offers:
				if not offer.locked:
					open.append(int(offer.i))
			if runner.end_kind() != "" or open.is_empty():
				restarts += 1
				runner = Runner.new(story)
				_time("start", func() -> Variant: return runner.start())
				_drain(runner)
				continue
			var chosen: int = open[rng.randi_range(0, open.size() - 1)]
			var result: Dictionary = _time("choose", func() -> Variant: return runner.choose(chosen))
			if result.error != "":
				failures.append("the walk: an open offer was refused (%s)" % result.error)
				return
			_drain(runner)

	## Read every line waiting, as a UI would, each next() timed.
	func _drain(runner: Runner) -> void:
		while runner.can_continue() and not stopped:
			_time("next", func() -> Variant: return runner.next())

	func _time(kind: String, timed: Callable) -> Variant:
		var began: int = Time.get_ticks_usec()
		var result: Variant = timed.call()
		var spent: int = Time.get_ticks_usec() - began
		var index: int = calls
		calls += 1
		total += spent
		_count[kind] = int(_count.get(kind, 0)) + 1
		if spent > int(_slowest.get(kind, 0)):
			_slowest[kind] = spent
		if spent >= BUDGET_USEC:
			over[index] = spent
			kinds[index] = kind
			overruns.append("call %d, %s, %.1f ms" % [index, kind, spent / 1000.0])
			if overruns.size() >= OVERRUN_LIMIT:
				stopped = true
		return result

	func counts() -> String:
		var parts: PackedStringArray = []
		for kind: String in _count.keys():
			parts.append("%d %s" % [int(_count[kind]), kind])
		return ", ".join(parts)

	func slowest_text() -> String:
		var parts: PackedStringArray = []
		for kind: String in _slowest.keys():
			parts.append("%s %.2f ms" % [kind, int(_slowest[kind]) / 1000.0])
		return ", ".join(parts)
