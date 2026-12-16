# The Scriare engine format

**`formatVersion` 1 · `featureLevel` 1.** Written in session E1 (16 Dec 2026),
before any exporter or runtime exists, so that every later piece is built
against one written contract rather than against each other. The schema
beside this file, `docs/engine-format.schema.json` (JSON Schema 2020-12), is
the machine-checkable half of it. `tools/conformance/validate.mjs <file>`
runs both the schema and the reference checks the schema cannot express.

This file is mirrored into the Scriare project as `engine/format.md`. When
the two disagree, this one (in the repo) wins, and whoever notices fixes the
other.

**Status markers.** Lines marked **(W-E1)** were settled by Volkan's
multiple-choice round in E1 (16 Dec 2026). He took the recommended answer
on all six questions:

| # | Question | Answer |
|---|---|---|
| 1 | File extension | `.scriare-engine` |
| 2 | Headings, list items, quotes, callouts | Each its own `line`, no prefix in `text`, a `form` hint beside it |
| 3 | Headings and code blocks have no Key; list/quote/callout paragraphs never reach the sheet | E2.1 keys them the way paragraphs are keyed, and widens the Spreadsheet export to every keyed string |
| 4 | Extras | Scene `group` path **and** the `characters` list. Notes, entity pages, summaries and tags never exported |
| 5 | Conditional text above an open conversation | **Shown is shown**: checked once, when reached. Play Mode and the exported page change to match in v0.92.0 |
| 6 | Conditionals nested in Conditionals, callouts or lists | **Every gate counts.** Play Mode and the exported page get the same fix in v0.92.0 |

Answers 5 and 6 are app changes as well as engine rules. The app's two
runtimes were brought to them in E3.1 (v0.92.0), before the exported page
became the conformance oracle.

---

## 1. What this file is, and what it is not

The Engine export is a **fourth export** beside the HTML page, the Script and
the Spreadsheet. It is a flat, versioned JSON file a game reads at run time.

- **It is not the `.scriare` file.** The `.scriare` file is the editor's
  document (ProseMirror trees, graph geometry, Choice Styles, dock layout)
  and changes almost every version. Only the exporter promises this format.
- **It carries no presentation.** Choice Styles, colours, fonts, the
  writer's stylesheet and the reading grounds never travel. A game draws its
  own text box and its own buttons.
- **Text is plain, forever.** `text` never contains markup. If formatting
  ever arrives, it arrives as an optional additive `rich` field beside
  `text` (session F, behind Gate F), and old runtimes keep working by
  ignoring it.
- **Conditions are data, never expressions.** There is no expression string
  anywhere in the app, and there is none here either.
- **Everything a runtime would otherwise have to re-derive is computed at
  export**: mention names, speaker attribution, lock sentences, the
  normalised comparator and operation, typed values. A runtime holds the
  rules, not the editor's lookup tables.

### Who reads what

| Reader | Reads |
|---|---|
| A runtime (Godot, Unity, the TS reference) | Everything in §3–§6 |
| A game's own UI | `text`, `speaker` (+ `characters`, `playerName`), `form`, option lock state and `lockReason` |
| A localisation pipeline | Every `key`, joined with the Spreadsheet export's Key column |

---

## 2. Source vocabulary (enumerated from the source, 16 Dec 2026)

Counted from `src/renderer/src/types/variables.ts`,
`utils/choiceBlocks.ts`, `utils/dialogueBlocks.ts`, `types/nodeTypes.ts`,
and the schema Tiptap actually builds from the editor's extension list in
`components/editor/SceneEditor.tsx` (enumerated by running `getSchema` over
that list, not by reading names off it). Every item below appears in this
spec.

| Vocabulary | Values | Count |
|---|---|---|
| Variable types | `number`, `boolean`, `string` | 3 |
| Comparators | `eq`, `neq`, `gt`, `gte`, `lt`, `lte` | 6 distinct; 10 type pairs (number 6, boolean 2, string 2) |
| Condition negation | `negate` → `not` | 1 flag |
| Operations | `set`, `add`, `subtract`, `toggle` | 4 distinct; 6 type pairs (number 3, boolean 2, string 1) |
| `whenUnmet` | `hide`, `lock` | 2 |
| Dialogue `after` | `stay`, `end`, `leave` | 3 |
| Dialogue `repeatable` | flag | 1 |
| Document nodes the editor can produce | `doc`, `paragraph`, `text`, `hardBreak`, `heading`, `blockquote`, `bulletList`, `orderedList`, `listItem`, `codeBlock`, `horizontalRule`, `callout`, `conditionalBlock`, `choiceBlock`, `choiceOption`, `dialogueBlock`, `dialogueLine`, `mention` | 18 |
| Marks the editor can produce | `bold`, `italic`, `underline`, `strike`, `code`, `highlight`, `textStyle` (attributes `color`, `fontFamily`, `fontSize`) | 7 marks, 9 kinds of formatting |
| Node formatting attributes | `textAlign` (paragraph, heading) | 1 |

Not counted, on purpose: `speakerLabel` is a mark registered only in the
runtime schema, where `applySpeakerPrefixes` adds it. Nothing a writer types
can produce it, and the engine format never prints a speaker into the text,
so the exporter never sees it.

Writer-only data that is **never exported**: Notes (entities of kind
`note`), every entity's own page, character aliases, a scene's summary, tags
and colour, Choice Styles, the stylesheet, graph positions, group boxes,
favourites, variable descriptions, the project's `createdAt`/`updatedAt`.
**(W-E1: Notes confirmed never exported.)**

---

## 3. The file

### 3.1 Bytes

- UTF-8, no byte-order mark, LF line ends, ending with one newline.
  *(G2)* A runtime **ignores** a byte-order mark at the start of a file
  rather than refusing it: the exporter never writes one, but an editor may
  add one when a writer saves the file by hand (fixture
  `conformance/errors/byte-order-mark`).
- Written as `JSON.stringify(story, null, 2)` with object keys in **the
  order this document lists them**. No timestamps anywhere. Exporting an
  unchanged story twice gives byte-identical files.
- **Extension: `.scriare-engine`** **(W-E1)**. Never `.json`: Unity's
  `ScriptedImporter` and Godot's `EditorImportPlugin` both pick files by
  extension, and claiming `.json` would capture every JSON file in a game
  project.
- Numbers are JSON numbers (IEEE-754 doubles). A runtime that parses every
  number as a float (Godot's `JSON.parse_string` does) must keep the
  variable's type: a `number` variable holding `3` is printed `3`, not
  `3.0`. That is a transcript concern (conformance), noted here because it
  is the first thing a port gets wrong.

### 3.2 Top level

| Field | Type | Meaning |
|---|---|---|
| `format` | `"scriare-engine"` | Fixed. Anything else: refuse to load (`bad_format`). |
| `formatVersion` | integer, `1` | Bumped **only** for a breaking change. A runtime refuses any value it does not know (`unsupported_version`). |
| `featureLevel` | integer ≥ 1 | Bumped for each **additive** feature (a new step kind, a new optional field that matters). A runtime loads any level; it fails only on a step kind it does not know (§3.6). |
| `generator` | string | The app that wrote it, e.g. `"Scriare 0.92.0"`. Informational. |
| `title` | string | The story's name as the writer typed it. May be empty. |
| `author` | string \| null | Null when the story names no author. |
| `language` | string \| null | BCP-47 tag of the language the story is written in, or null. |
| `playerName` | string | What the player is called when their lines are attributed: the story's own setting, or `"You"` when it has none. Already resolved, so no runtime needs a default. |
| `startScene` | string | Id of the scene a reader begins in. Always present and always a scene in `scenes`: the exporter uses the declared start scene, or the first scene in Content-tree order when the declared one is missing. |
| `formattingDropped` | integer ≥ 0 | How many pieces of formatting the plain text left behind (§4.3). The Export dialog's notice reads this number. |
| `blocksDropped` | integer ≥ 0 | How many blocks had no place in the file at all (§4.4). |
| `variables` | array of Variable | §3.3, in the project's own order. |
| `characters` | array of Character | §3.4 **(W-E1)**. |
| `scenes` | array of Scene, at least one | §3.5, in Content-tree order: depth first, each level as the Content panel shows it, scenes the tree does not mention last. The order the Script export **numbers** its scenes (it prints loose root scenes first, as an unnamed chapter, but numbers them in this order); both exports call one function, `storyOrder`. |

### 3.3 Variable

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Opaque. Conditions and effects refer to it. |
| `name` | string | The writer's identifier (`knows_roster`). Never meant for a reader; a game's debug overlay may show it. |
| `displayName` | string \| null | What a reader is told it is called, trimmed, or null. |
| `displayKey` | string \| null | The Spreadsheet's Key for the display name (its `Variable` row), or null when there is no display name. |
| `type` | `"number"` \| `"boolean"` \| `"string"` | |
| `default` | number \| boolean \| string | The starting value, **already coerced to the type** (§5.1). |

### 3.4 Character

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Opaque. `speaker` fields refer to it. |
| `name` | string | The character's current name, trimmed, never empty. |

Only entities of kind `character` with a non-blank name are listed.
Locations and Notes are not: they cannot speak, and mentions of them are
already resolved into the text.

### 3.5 Scene

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Opaque. Targets refer to it. |
| `key` | string | The Spreadsheet's Key for the scene's title row (the stored `titleKey`). |
| `title` | string | The title, or `"Untitled scene"` when blank (what the page and the sheet both print). |
| `group` | array of string | The names of the groups (Content Browser folders) the scene sits in, outermost first. Empty at the root. **(W-E1)** Informational: no rule depends on it. |
| `steps` | array of Step | The scene, top to bottom (§3.6). May be empty. |

### 3.6 Steps

Every step is an object whose first field is `kind`. Version 1 has four
kinds. A scene's `steps` may hold any of them; a `conditional`'s `steps` may
hold only `line` and `conditional` (§4.4 says why).

**Unknown kinds fail loudly.** A runtime that meets a `kind` it does not
know must refuse the whole file **at load**, with the error code
`unknown_step`, naming the kind and the step's `requires` value. Every kind
added after featureLevel 1 carries `"requires": <featureLevel>`, the level
that introduced it, so the message can say *"step kind 'portrait' needs a
runtime that reads feature level 2; this one reads 1"*. A runtime must never
skip part of a story silently.

**Unknown fields are ignored.** Additive changes never break a runtime.

#### `line`

| Field | Type | Meaning |
|---|---|---|
| `kind` | `"line"` | |
| `key` | string | The Spreadsheet's Key for this string. |
| `form` | string | What the line was in the editor: `paragraph`, `heading`, `bullet`, `number`, `quote`, `callout` or `code` **(W-E1)**. A hint a UI may use or ignore; no rule depends on it. |
| `level` | integer 1–6 | Only when `form` is `heading`. |
| `number` | integer | Only when `form` is `number`: the item's number as the editor shows it (the list's `start` plus the item's position). |
| `speaker` | string \| null | A character id, `"@player"`, or null for narration (§3.7). |
| `text` | string | Plain text, never empty (§4). |

#### `conditional`

| Field | Type | Meaning |
|---|---|---|
| `kind` | `"conditional"` | |
| `when` | array of Condition | Every one must hold (§5.2). Never empty in an export: a Conditional with no conditions is exported as its plain steps. |
| `steps` | array of Step | Only `line` and `conditional`. Never empty. |

#### `choice`

| Field | Type | Meaning |
|---|---|---|
| `kind` | `"choice"` | |
| `options` | array of Option, at least one | In the order written. |

Option:

| Field | Type | Meaning |
|---|---|---|
| `key` | string | The Spreadsheet's Key (`optionId`). |
| `text` | string | The label, plain. **May be empty**: the writer left it blank. A UI supplies its own word; the exported page prints "Continue". |
| `speaker` | string \| null | Who says it, when the writer attributed it. Informational: the page does not print it. |
| `target` | string | The scene it leads to. Always a scene in `scenes`: an option with no destination, or whose destination scene was deleted, is not exported (§4.4). |
| `when` | array of Condition | Empty means always available. |
| `whenUnmet` | `"hide"` \| `"lock"` | What a reader sees while `when` fails. |
| `lockReason` | LockReason \| null | Present only when `whenUnmet` is `lock` and there is a sentence to show. |
| `effects` | array of Effect | Applied, in order, when the option is chosen. |

#### `dialogue`

| Field | Type | Meaning |
|---|---|---|
| `kind` | `"dialogue"` | |
| `id` | string | The block's id from the editor. Informational; may be empty. A runtime keys a conversation's state by its position, not this. |
| `lines` | array of DialogueLine, at least one | In the order written. |

DialogueLine:

| Field | Type | Meaning |
|---|---|---|
| `key` | string | The Spreadsheet's Key (`lineId`). |
| `text` | string | What is said, plain. May be empty (as an option's may). |
| `speaker` | string \| null | Who says it, usually `"@player"`. |
| `reply` | Reply \| null | What comes back. Null when there is no reply **or** when `after` is `leave` (the page never shows a leaving line's reply). |
| `after` | `"stay"` \| `"end"` \| `"leave"` | §6.4. |
| `target` | string \| null | Only for `leave`: the scene it goes to, or null when the writer has not linked one yet (or linked a scene since deleted). Null for `stay` and `end`. |
| `repeatable` | boolean | Does not become spent when said. |
| `when` | array of Condition | As an option's. |
| `whenUnmet` | `"hide"` \| `"lock"` | As an option's. |
| `lockReason` | LockReason \| null | As an option's. |
| `effects` | array of Effect | Applied, in order, when the line is said. |

Reply:

| Field | Type | Meaning |
|---|---|---|
| `key` | string | The line's key with `-r` (the Spreadsheet's `Reply` row). |
| `speaker` | string \| null | Who replies. |
| `text` | string | Plain, never empty. |

LockReason:

| Field | Type | Meaning |
|---|---|---|
| `key` | string \| null | The Spreadsheet's Key (`<owner key>-why`) when the **writer** wrote the sentence; null when the app built it. |
| `text` | string | The whole sentence a locked option shows, verbatim: exactly what `lockSentence` returns, which is what the exported page's `r` carries. Never empty. |

A built sentence ("Requires The Roster, and not Courage") has no Key of its
own because it is assembled from variable display names, which do
(`displayKey`). Translating built sentences is a known limit of v1, shared
with the Spreadsheet export.

### 3.7 Speakers

`speaker` is a character id from `characters`, the string `"@player"`, or
null. The exporter **normalises** before writing: a speaker that points at a
deleted entity, at a non-character, or at a character whose name is blank
becomes null (narration), which is what `speakerName` does in the app. So a
runtime never meets a dangling id: the name to show is
`characters[id].name`, `playerName` for `"@player"`, and nothing for null.

The speaker is **never** written into `text`. The page's "Mara: …" prefix,
and printing a name only when the speaker changes, are presentation, and
belong to the UI.

---

## 4. Plain text

### 4.1 Where every node goes (the flattening table)

| Editor node | Engine output |
|---|---|
| `doc` | The scene's `steps`. |
| `paragraph` | One `line` step, `form: "paragraph"`, Key = its `lineId`, speaker from its `speaker` attribute. A paragraph whose text is empty after trimming produces **no step** (the sheet skips it too). |
| `heading` | One `line` step, `form: "heading"`, `level` 1–6 **(W-E1)**. Key: see §4.5. |
| `bulletList` / `orderedList` | Nothing of its own; its items become lines. |
| `listItem` | Each paragraph inside it becomes a `line` with `form: "bullet"` or `"number"` (with `number`). **No bullet or number is written into `text`** **(W-E1)**: `text` must equal the Spreadsheet's string for the same Key, and the sheet has no prefix. Nested lists take the innermost list's form. |
| `blockquote` | Each paragraph inside → a `line` with `form: "quote"` **(W-E1)**. |
| `callout` | Each paragraph inside → a `line` with `form: "callout"` **(W-E1)**. |
| `codeBlock` | One `line`, `form: "code"`, its text verbatim (newlines kept). Key: see §4.5. |
| `horizontalRule` | Nothing. Counted in `blocksDropped`. |
| `hardBreak` (Shift+Enter) | `\n` inside the text, as the sheet flattens it. |
| `text` | Its characters. Marks dropped and counted (§4.3). |
| `mention` | The entity's **current** name, resolved at export with `mentionLabel` (an alias the writer chose stays that alias while it is still one of the entity's names). Never the id. |
| `conditionalBlock` | A `conditional` step whose `steps` are its content, flattened by this same table. Nested conditionals nest **and are evaluated** **(W-E1)**. |
| `choiceBlock` | A `choice` step (top level only, §4.4). |
| `choiceOption` | An Option. Its inline content is its `text`. |
| `dialogueBlock` | A `dialogue` step (top level only, §4.4). |
| `dialogueLine` | A DialogueLine. Its inline content is its `text`; its `reply` attribute is the Reply. |

When a container sits inside another (a list in a callout, a quote in a
list), the **innermost** container names the form.

### 4.2 Text rules

- `text` is the **same string the Spreadsheet export writes for the same
  Key**, byte for byte, by construction: the exporter calls the same flatten
  the sheet calls rather than a second one. That includes trimming leading
  and trailing whitespace. (E2.1's Key-join test holds the two exports to
  this.)
- Never HTML, never markup, never a speaker prefix.
- Any Unicode is allowed and kept as written (Turkish İ ı ş ğ ü ö ç,
  emoji). JSON escaping is the serializer's; nothing else is escaped.

### 4.3 What is dropped, and how it is counted

Formatting does not travel. It is **counted**, so the writer is told what
was lost and Gate F can decide whether it mattered.

`formattingDropped` is the number of these, over every string the file
carries (lines, option labels, dialogue lines):

- each mark on each text or mention node: `bold`, `italic`, `underline`, `strike`,
  `code`, `highlight`;
- each **set** attribute of a `textStyle` mark: `color`, `fontFamily`,
  `fontSize` (a `textStyle` with all three empty counts zero);
- each paragraph or heading whose `textAlign` is set to anything other than
  left.

ProseMirror merges neighbouring text with identical marks into one node, so
"a **bold** word" counts one, and a word both **bold** and *italic* counts
two. Formatting in text that is not exported (a hidden Note, an empty
paragraph) is not counted.

### 4.4 What has no place in the file

Counted in `blocksDropped`, one per block:

- `horizontalRule`;
- a `choiceBlock` or `dialogueBlock` that is **not** at the scene's top
  level (inside a Conditional, a callout, a quote or a list). Every existing
  runtime (Play Mode and the exported page) only makes top-level blocks
  interactive; nested ones are drawn as inert text. Rather than invent a
  behaviour neither has, v1 leaves them out and says so. *(Check Story
  should warn about these; that is an app change for later, not E1.)*

Not exported and **not** counted, because a reader can never reach them
either:

- a choice option with no destination, or whose destination was deleted
  (the page skips the first as a dead button, and Check Story reports
  both);
- a `choiceBlock` left with no options after that, or a `dialogueBlock`
  with no lines;
- a Conditional with no content;
- empty paragraphs.

### 4.5 Ids and Keys

Two different things, never mixed:

- **Ids** (`scenes[].id`, `variables[].id`, `characters[].id`, `target`,
  `startScene`, `speaker`, `condition.variable`, `effect.variable`) are
  opaque references inside the file. A runtime compares them and never
  shows them.
- **Keys** (`key`, `displayKey`, `reply.key`, `lockReason.key`) name a
  **string a reader sees**, and are **the Spreadsheet export's Keys**: the
  same function produces both, so a translated CSV and this file join on
  one ID inside the game. Keys are unique across the file.

Where each Key comes from:

| String | Key | Sheet row type |
|---|---|---|
| Scene title | `titleKey` | Scene |
| Paragraph at any depth (top level, in a Conditional, list, quote or callout) | its `lineId` | Text |
| Heading, code block | **(W-E1)**, see below | Text |
| Choice option | its `optionId` | Choice |
| Dialogue line | its `lineId` | Dialogue |
| Reply | the line's `lineId` + `-r` | Reply |
| A locked option's own sentence | the owner's Key + `-why` | Reason |
| Variable display name | `v_` + slug of the name (collisions suffixed) | Variable |

**A gap found in E1, closed in E2.1 (W-E1).** Until E2.1 only paragraphs
carried a `lineId`, and the Spreadsheet export walked only top-level
paragraphs and paragraphs directly inside a Conditional. So headings and
code blocks had no Key at all, and paragraphs inside lists, quotes and
callouts had a Key but **no sheet row**: a translator was never sent them,
although every reader saw them. Since E2.1 headings and code blocks get a
Key the same way a paragraph does (`t_`, named once from their words,
stamped on open and while typing, never renamed), and the sheet walks every
keyed string at any depth outside a Choice or Dialogue block, in document
order, carrying the gates of every Conditional around it. Both exports now
cover every string a reader sees, and `tests/engine-export.spec.mjs` joins
them Key by Key on every fixture.

**Where this is built.** `src/renderer/src/export/engine/buildEngineStory.ts`
(the builder), `toPlainText.ts` beside it (the one flatten both exports
use, and the formatting count), and `export/sheet/sheetKeys.ts` (the Keys,
moved out of the sheet builder so both exports import them).

**Save compatibility across story edits is out of scope for 0.1**: Keys
survive rewording and moving, but a save made against one export and loaded
against a re-export of an edited story is not promised to resume.

---

## 5. Conditions and effects

### 5.1 Values are typed at export

The app coerces mismatched values at the moment it reads them
(`Number(x) || 0`, `Boolean(x)`, `String(x ?? "")`). Because that coercion
depends only on the variable's type, the exporter applies it once, at
export, to every `default`, every condition `value` and every effect
`value`. A runtime can therefore trust every value to match its variable's
type and needs no coercion of its own. The result is identical to the app's
behaviour on every input, including hand-edited files.

### 5.2 Condition

| Field | Type | Meaning |
|---|---|---|
| `variable` | string \| null | The variable tested. **Null when the variable was deleted.** |
| `compare` | `eq` \| `neq` \| `gt` \| `gte` \| `lt` \| `lte` | Already valid for the type: numbers take all six, booleans and strings only `eq` and `neq`. |
| `value` | number \| boolean \| string | Of the variable's type. |
| `not` | boolean | Flips the result. |

Evaluation, exactly as `evaluateCondition` in `types/variables.ts`:

1. `variable` is null → **false**, and `not` is **not** applied. (A gate
   whose question can no longer be asked stays shut.)
2. Compare the variable's current value `a` with `value` `b`: `eq` a = b,
   `neq` a ≠ b, `gt` a > b, `gte` a ≥ b, `lt` a < b, `lte` a ≤ b. Strings
   compare exactly (case- and accent-sensitive, no locale).
3. If `not`, flip the result.

A list holds when **every** condition holds. An empty list holds. There is
no OR and no grouping.

**Normalised at export, so runtimes never see them:** an unknown comparator
becomes `eq` (the app's fallback), and a comparator that is not offered for
the type (`gt` on a boolean) becomes `eq` (the app treats it as `eq`).

### 5.3 Effect

| Field | Type | Meaning |
|---|---|---|
| `variable` | string | The variable changed. Always declared. |
| `op` | `set` \| `add` \| `subtract` \| `toggle` | Already valid for the type: number `set`/`add`/`subtract`, boolean `set`/`toggle`, string `set`. |
| `value` | number \| boolean \| string | Of the variable's type. **Absent for `toggle`.** |

`set` replaces, `add` and `subtract` do arithmetic on numbers, `toggle`
flips a boolean.

**Normalised at export:** an unknown operation becomes `set` (the app's
fallback), and an effect on a deleted variable is **not exported** (the app
ignores it).

---

## 6. How a story plays (normative)

This is the behaviour every runtime keeps, stated against the exported
page's script (`export/pageRuntime.ts`) and Play Mode, which agree. The
conformance kit (E3) checks each rule with a scripted playthrough.

**This section in code** is the reference runtime, `src/shared/engine/`
(E3.2): `runner.ts` for §6.1–§6.5, `conditions.ts` and `effects.ts` for §5,
`story.ts` for the load-time codes in §6.6. Its transcripts equal the
exported page's on every conformance script, and are the goldens
(`conformance/golden/`) Godot and Unity must reproduce. A port reads that
code beside this text; where the two ever disagree, the page decides which
is wrong.

### 6.1 State

- **Story state:** the current scene, and every variable's value (starting
  at `default`).
- **Visit state**, reset every time a scene is entered: which Dialogue
  lines have been said, and which conversations are closed. A conversation
  is **not remembered between visits**; a writer who wants a topic gone for
  good uses a variable.
- **Walk state**, reset every time a scene is entered **or re-entered**:
  the answer each `conditional` gave when the walk reached it (§6.2,
  "shown is shown").
- **A choice (or a leaving line) that leads back into the same scene
  continues the visit and starts a new walk** *(settled in E3.1, from Play
  Mode, 16 Dec 2026)*: what was said stays said and a closed conversation
  stays closed, while every gate is asked again against the values the
  choice just set, so a hub scene a reader returns to reads its
  conditional text afresh. Play Mode and the exported page both behave
  this way. A restart is always a new visit, even onto the scene the
  reader is in.

### 6.2 The page and what is visible

A scene is read top to bottom. Walking its steps in order:

- a `line` is shown;
- a `conditional` shows its steps if its `when` holds (and so on, inside);
- a `choice` shows its options (§6.3) and **does not stop the walk**: text
  after a choice is shown too, and the choice stays available;
- a `dialogue` shows its conversation (§6.4). If it **holds**, the walk
  stops there: **the page waits**, and nothing below it is shown until the
  conversation closes.

**Shown is shown (W-E1).** A step's conditions are evaluated **when the
walk reaches it**. Text already shown is never taken back, and text above
an open conversation is not re-checked when a line changes a variable. The
choices and dialogue lines on offer, on the other hand, are re-evaluated
every time the reader is asked to pick, because they are controls rather
than text.

*Until v0.92.0 the app differed here:* Play Mode and the exported page
redrew the whole scene after every said line, so conditional text above an
open conversation could appear or vanish. Both keep this rule since v0.92.0
(E3.1), checked by `tests/runtime-gates.spec.mjs` in both runtimes.

**Every gate counts (W-E1).** A `conditional` inside a `conditional` is
evaluated in its turn, so its steps show only when every gate around them
holds. *Until v0.92.0 the app differed here too:* a Conditional nested in
another Conditional, a callout, a quote or a list was drawn by a static
HTML pass that never read its conditions, so its text always showed. Both
runtimes ask every nested gate since v0.92.0 (E3.1).

### 6.3 Choices

An option is **available** when its `when` holds. When it does not, a
`hide` option is not offered at all and a `lock` option is offered
**locked**: shown, with its `lockReason`, but it cannot be chosen
(`error: locked`). Choosing an available option applies its `effects` in
order, **then** enters `target`, so the new scene sees the updated values.

### 6.4 Dialogue: the three rules

1. **Said is spent.** A line that has been said this visit is not offered
   again, unless it is `repeatable`.
2. **Every line has an after.** Saying a line applies its `effects`, then:
   - `stay`: its reply (if any) follows, and the conversation goes on;
   - `end`: its reply (if any) follows, and the conversation **closes**;
   - `leave` with a `target`: the scene turns to `target` at once (no
     reply);
   - `leave` with no `target`: the conversation closes (no reply). The
     reader is never left on a dead button.
3. **The page waits.** While the conversation is open and holds, nothing
   below it is shown.

A line is **offered** when it is not spent and either its `when` holds or
it is `whenUnmet: lock` (then it is offered locked). The conversation
**holds** while it is open and offers at least one line, locked or not. It
**closes** when an `end` line (or a `leave` line with no target) is said,
or as soon as it has nothing left to offer. A closed conversation stays
closed for the rest of the visit. Locked lines alone are enough to hold the
page: that is the page's behaviour and the runtimes keep it.

While a conversation is open, the reader is offered **every available or
locked option of every choice shown above it**, as well as its lines: on
the page, a choice above an open conversation can still be clicked.

### 6.5 Endings and getting stuck

- A scene is an **ending** when the walk finished (no conversation holds)
  and the scene has **no `choice` step at all**. This is structural, as in
  the app: a scene whose choices are all hidden right now is not an ending.
  An ending is a normal end of the story, not an error.
- A reader is **stuck** when the scene is not an ending and nothing can be
  chosen: every option and every offered line is hidden or locked. The page
  shows the locked options and no ending card; a runtime reports
  `end: stuck`, so a game can offer its own way out. Check Story's "dead
  gate" warning is about exactly this.

### 6.6 Errors

| Code | When |
|---|---|
| `bad_format` | `format` is not `"scriare-engine"`, the file is not a JSON object, or part of it has the wrong shape: a list the format names (`variables`, `characters`, `scenes`, `steps`, `options`, `lines`, `when`, `effects`) is missing or is not a list of objects, a step is not an object, or a `reply` is neither an object nor null. *(Shape added in G2.)* |
| `unsupported_version` | `formatVersion` is not one the runtime reads. |
| `unknown_step` | A step `kind` the runtime does not know (message names the kind, its scene and its `requires`). |
| `missing_target` | `startScene`, a `target`, a `speaker` or a condition/effect `variable` refers to something not in the file. |
| `parse_error` | Not valid JSON. |
| `empty` | Empty file. |
| `locked` | At play time: choosing a locked option or line. |
| `no_option` | At play time: choosing an entry that is not on offer (out of range, or after the story ended). *(Added in E3.2.)* |

**Final since G2.** Each load-time code is held by a fixture in
`conformance/errors/` (ten broken copies of a real export, generated by
`tools/conformance/make-errors.mjs`), which every runtime must refuse with
that code. A runtime checks the file in one walk, in file order, and
reports the **first** problem it meets, so two runtimes name the same one.
Beside the code it gives a **message**: one plain sentence naming the
problem and where it is, for the person who has to fix the file. The code
is the contract; the words are each runtime's own, but they must name
what `conformance/errors/expected.json` lists for the fixture (the
version, the scene, the missing target, the step kind). The shape check
covers what a runtime reads as a list or an object, so a hand-edited file
is refused with a sentence instead of stopping the game; a field the
runtime only prints (a line's `text`) is not checked.

---

## 7. Compatibility

- **Unknown fields are ignored.** Adding an optional field never breaks a
  runtime.
- **Unknown step kinds fail loudly, at load** (§3.6).
- **`formatVersion` changes only on a breaking change**: removing or
  renaming a field, changing a field's meaning, or putting markup into
  `text`. Every runtime then refuses the new files until it is updated, so
  this is a last resort.
- **`featureLevel` changes on every additive feature** that matters to a
  runtime (a new step kind). New fields a runtime can ignore do not need it.
- **The standing rule (plan §4.5):** a new block kind in the app ships with
  an entry here and a conformance story, before release.

### Compatibility matrix

| Runtime | Reads formatVersion | Reads featureLevel | Tested against app | Tested engine |
|---|---|---|---|---|
| TS reference (`src/shared/engine`) | 1 | 1 | v0.92.0 | Node 22 |
| Scriare for Godot 0.1.0 (`godot-v0.1.0`) | 1 | 1 | v0.92.8 | Godot 4.8 (desktop and Web, single-threaded) |
| Scriare for Unity 0.1.0 | 1 | 1 | planned | Unity 6.3 LTS |

---

## 8. Worked examples

Both are complete files in `docs/engine-format-examples/` and pass
`node tools/conformance/validate.mjs`. `node tools/conformance/validate.mjs
--self-test` also breaks them on purpose (a missing `startScene`, an unknown
step kind, a target to a scene that is not there) and checks that every
break is rejected.

### 8.1 A three-scene branch with one locked option

The `.scriare` side (an excerpt: scene `content` and the variable, other
fields omitted):

```json
{
  "variables": [
    { "id": "v1", "name": "has_key", "displayName": "the brass key",
      "type": "boolean", "defaultValue": false }
  ],
  "scenes": [
    { "id": "sc1", "title": "The Door", "titleKey": "s_the-door",
      "content": { "type": "doc", "content": [
        { "type": "paragraph", "attrs": { "lineId": "t_the-door-is-shut" },
          "content": [ { "type": "text", "text": "The door is " },
                       { "type": "text", "text": "shut", "marks": [{ "type": "italic" }] },
                       { "type": "text", "text": "." } ] },
        { "type": "choiceBlock", "attrs": { "blockId": "b_door" }, "content": [
          { "type": "choiceOption",
            "attrs": { "optionId": "c_unlock-it", "targetSceneId": "sc2",
                       "conditions": [{ "id": "q1", "variableId": "v1", "comparator": "eq", "value": true }],
                       "whenUnmet": "lock", "lockReason": "", "actions": [] },
            "content": [{ "type": "text", "text": "Unlock it" }] },
          { "type": "choiceOption",
            "attrs": { "optionId": "c_walk-away", "targetSceneId": "sc3",
                       "conditions": [], "whenUnmet": "hide", "actions": [] },
            "content": [{ "type": "text", "text": "Walk away" }] } ] } ] } },
    { "id": "sc2", "title": "Inside", "...": "one paragraph, no choices" },
    { "id": "sc3", "title": "The Road", "...": "one paragraph, no choices" }
  ]
}
```

The engine file (`docs/engine-format-examples/branch.scriare-engine`):

```json
{
  "format": "scriare-engine",
  "formatVersion": 1,
  "featureLevel": 1,
  "generator": "Scriare 0.92.0",
  "title": "The Door",
  "author": null,
  "language": "en",
  "playerName": "You",
  "startScene": "sc1",
  "formattingDropped": 1,
  "blocksDropped": 0,
  "variables": [
    { "id": "v1", "name": "has_key", "displayName": "the brass key",
      "displayKey": "v_the_brass_key", "type": "boolean", "default": false }
  ],
  "characters": [],
  "scenes": [
    { "id": "sc1", "key": "s_the-door", "title": "The Door", "group": [],
      "steps": [
        { "kind": "line", "key": "t_the-door-is-shut", "form": "paragraph",
          "speaker": null, "text": "The door is shut." },
        { "kind": "choice", "options": [
          { "key": "c_unlock-it", "text": "Unlock it", "speaker": null, "target": "sc2",
            "when": [ { "variable": "v1", "compare": "eq", "value": true, "not": false } ],
            "whenUnmet": "lock",
            "lockReason": { "key": null, "text": "Requires the brass key" },
            "effects": [] },
          { "key": "c_walk-away", "text": "Walk away", "speaker": null, "target": "sc3",
            "when": [], "whenUnmet": "hide", "lockReason": null, "effects": [] } ] } ] },
    { "...": "sc2 and sc3: one line each, no choice step, so both are endings" }
  ]
}
```

What to notice: the italic on "shut" is gone and counted
(`formattingDropped: 1`); the lock sentence is finished at export
(`lockSentence` with an empty written reason builds it from the display
name) and carries no Key because the writer did not write it; `sc2` and
`sc3` have no `choice` step, so each is an ending.

### 8.2 A Dialogue with a repeatable line

The `.scriare` side (one scene's content):

```json
{ "type": "doc", "content": [
  { "type": "paragraph", "attrs": { "lineId": "t_mara-looks-up", "speaker": null },
    "content": [ { "type": "mention", "attrs": { "entityId": "ch1", "label": "Mara" } },
                 { "type": "text", "text": " looks up from the map." } ] },
  { "type": "dialogueBlock", "attrs": { "blockId": "b_map" }, "content": [
    { "type": "dialogueLine",
      "attrs": { "lineId": "d_where-are-we", "speaker": "@player",
                 "reply": "Two days from the coast.", "replySpeaker": "ch1",
                 "after": "stay", "repeatable": true, "targetSceneId": null,
                 "conditions": [], "actions": [], "whenUnmet": "hide", "lockReason": "" },
      "content": [{ "type": "text", "text": "Where are we?" }] },
    { "type": "dialogueLine",
      "attrs": { "lineId": "d_lets-go", "speaker": "@player",
                 "reply": "Then we leave at dawn.", "replySpeaker": "ch1",
                 "after": "end", "repeatable": false, "targetSceneId": null,
                 "conditions": [], "actions": [ { "id": "a1", "variableId": "v1", "operation": "add", "value": 1 } ],
                 "whenUnmet": "hide", "lockReason": "" },
      "content": [{ "type": "text", "text": "Let's go." }] } ] },
  { "type": "paragraph", "attrs": { "lineId": "t_she-folds-the-map" },
    "content": [{ "type": "text", "text": "She folds the map." }] }
] }
```

The engine file's scene (full file:
`docs/engine-format-examples/dialogue.scriare-engine`):

```json
{ "id": "sc1", "key": "s_the-map", "title": "The Map", "group": ["Act One"],
  "steps": [
    { "kind": "line", "key": "t_mara-looks-up", "form": "paragraph",
      "speaker": null, "text": "Mara looks up from the map." },
    { "kind": "dialogue", "id": "b_map", "lines": [
      { "key": "d_where-are-we", "text": "Where are we?", "speaker": "@player",
        "reply": { "key": "d_where-are-we-r", "speaker": "ch1", "text": "Two days from the coast." },
        "after": "stay", "target": null, "repeatable": true,
        "when": [], "whenUnmet": "hide", "lockReason": null, "effects": [] },
      { "key": "d_lets-go", "text": "Let's go.", "speaker": "@player",
        "reply": { "key": "d_lets-go-r", "speaker": "ch1", "text": "Then we leave at dawn." },
        "after": "end", "target": null, "repeatable": false,
        "when": [], "whenUnmet": "hide", "lockReason": null,
        "effects": [ { "variable": "v1", "op": "add", "value": 1 } ] } ] },
    { "kind": "line", "key": "t_she-folds-the-map", "form": "paragraph",
      "speaker": null, "text": "She folds the map." } ] }
```

How it plays: the reader sees Mara's line and the conversation, and **not**
"She folds the map." (the page waits). "Where are we?" can be asked any
number of times (repeatable, `stay`). "Let's go." adds 1, shows the reply
and closes the conversation; only then does "She folds the map." appear.
The scene has no `choice` step, so once the conversation closes it is an
ending. The mention resolved to Mara's current name; the speaker never
entered the text.
