/**
 * The Engine export, the builder half (E2.1).
 *
 * `buildEngineStory` turns a project into the file a game reads. The
 * contract is `docs/engine-format.md`; this spec holds the builder to it
 * on a purpose-built story, on the feature-tour fixture and on the tour's
 * own practice story. Five properties, each with a negative control in
 * `tests/negative-controls.mjs` that proves it can go red:
 *
 *   SCHEMA-VALID — every file passes `tools/conformance/validate.mjs`
 *     (schema + reference checks), the same validator a runtime author uses.
 *   KEY JOIN — every Key in the engine file is in the Spreadsheet export of
 *     the same project with the SAME string, and every sheet row a reader
 *     can reach is in the engine file. The two exports join on one ID in a
 *     game; this is the assertion that keeps that true.
 *   BYTE-IDENTICAL — exporting an unchanged story twice gives the same
 *     bytes. No clock, no randomness.
 *   RENAME REFLECTED — a renamed character is renamed everywhere a mention
 *     put her, and no entity id is ever printed.
 *   LOCK REASON — every locked option's sentence is exactly the page's `r`,
 *     both built from one project.
 *
 * ...plus `formattingDropped` against a hand count, and the scene order
 * against the Script export's. The E2.2 tab adds a second section here.
 */
import { readFile } from "node:fs/promises";
import { validate } from "../tools/conformance/validate.mjs";

// ── the purpose-built story, written as a file would be ────────────────
// Hand-written JSON rather than built with the app's node builders, so the
// fixture says exactly what a saved file says. Keys are left null: the
// project goes through normalizeProject, which names them from their words
// the way opening a file does.
const text = (t, marks) => (marks ? { type: "text", text: t, marks } : { type: "text", text: t });
const para = (content, attrs = {}) => ({ type: "paragraph", attrs: { lineId: null, ...attrs }, content });
const words = (t, attrs) => para([text(t)], attrs);
const mention = (entityId, label) => ({ type: "mention", attrs: { entityId, label } });
const gate = (id, variableId, comparator, value, negate = false) => ({ id, variableId, comparator, value, negate });
const option = (attrs, content) => ({
  type: "choiceOption",
  attrs: {
    optionId: null,
    targetSceneId: null,
    actions: [],
    conditions: [],
    whenUnmet: "hide",
    lockReason: "",
    style: null,
    speaker: null,
    ...attrs,
  },
  content,
});
const said = (attrs, content) => ({
  type: "dialogueLine",
  attrs: {
    lineId: null,
    speaker: "@player",
    reply: "",
    replySpeaker: null,
    after: "stay",
    targetSceneId: null,
    repeatable: false,
    conditions: [],
    actions: [],
    whenUnmet: "hide",
    lockReason: "",
    style: null,
    ...attrs,
  },
  content,
});
const scene = (id, title, content) => ({
  id,
  title,
  content: { type: "doc", content },
  position: { x: 0, y: 0 },
  frameId: null,
  order: 0,
});
const folder = (id, name, parentId, order) => ({ id, kind: "folder", category: "story", parentId, order, name });
const leaf = (id, parentId, order) => ({ id, kind: "leaf", category: "story", parentId, order, refType: "scene" });

const FIXTURE = {
  name: "Engine Fixture",
  author: "Test Author",
  language: "en",
  playerName: "",
  createdAt: "2026-12-16T00:00:00.000Z",
  updatedAt: "2026-12-16T00:00:00.000Z",
  startSceneId: "zeta",
  favorites: [],
  variables: [
    { id: "v1", name: "resolve", displayName: "Courage", type: "number", defaultValue: 2 },
    { id: "v2", name: "has_key", displayName: "the brass key", type: "boolean", defaultValue: false },
    { id: "v3", name: "mood", type: "string", defaultValue: "calm" },
    // The same display name twice: the second one's Key has to be the
    // sheet's suffixed one, or the join breaks on exactly this variable.
    { id: "v4", name: "grit", displayName: "Courage", type: "number", defaultValue: 0 },
  ],
  entities: [
    { id: "e1", kind: "character", name: "Mara", aliases: [], content: null },
    { id: "e2", kind: "location", name: "The Yard", aliases: [], content: null },
    { id: "e3", kind: "note", name: "Plot note", aliases: [], content: null },
  ],
  scenes: [
    // Scene ids chosen so that id order and tree order disagree: the
    // tree says zeta, alpha, inter, mid; sorting by id says otherwise.
    scene("zeta", "The Door", [
      // 5 pieces of formatting: bold, italic, colour, font size, highlight.
      para([
        text("The door is "),
        text("shut", [{ type: "bold" }, { type: "italic" }]),
        text(" and "),
        text("red", [{ type: "textStyle", attrs: { color: "#cc0000", fontSize: "20px", fontFamily: null } }]),
        text(" and "),
        text("loud", [{ type: "highlight", attrs: { color: null } }]),
        text("."),
      ]),
      para([mention("e1", "Mara"), text(" waits by it.")]),
      // 1 more: an alignment.
      words("Centred words.", { textAlign: "center" }),
      { type: "heading", attrs: { level: 2, lineId: null }, content: [text("A Heading Here")] },
      {
        type: "bulletList",
        content: [
          { type: "listItem", content: [words("First bullet")] },
          { type: "listItem", content: [words("Second bullet")] },
        ],
      },
      {
        type: "orderedList",
        attrs: { start: 3 },
        content: [
          { type: "listItem", content: [words("Third item")] },
          { type: "listItem", content: [words("Fourth item")] },
        ],
      },
      { type: "blockquote", content: [words("Quoted words")] },
      {
        type: "callout",
        content: [
          words("Callout words"),
          {
            type: "conditionalBlock",
            attrs: { blockId: null, conditions: [gate("q1", "v1", "gte", 1)] },
            content: [words("Gated in a callout")],
          },
          // Not at the top level: no runtime makes it interactive, so the
          // file leaves it out and counts it (blocksDropped 1 of 2).
          {
            type: "choiceBlock",
            attrs: { blockId: null },
            content: [option({ targetSceneId: "alpha" }, [text("Inert option")])],
          },
        ],
      },
      // blocksDropped 2 of 2.
      { type: "horizontalRule" },
      {
        type: "conditionalBlock",
        attrs: { blockId: null, conditions: [gate("q2", "v1", "gte", 2)] },
        content: [
          words("Once gated"),
          {
            type: "conditionalBlock",
            attrs: { blockId: null, conditions: [gate("q3", "v2", "eq", true)] },
            content: [words("Twice gated")],
          },
        ],
      },
      {
        type: "conditionalBlock",
        attrs: { blockId: null, conditions: [] },
        content: [words("Ungated in a conditional")],
      },
      { type: "codeBlock", attrs: { language: null, lineId: null }, content: [text("let x = 1")] },
      // Bold on nothing a reader sees: no line, and not counted.
      para([text(" ", [{ type: "bold" }])]),
      {
        type: "choiceBlock",
        attrs: { blockId: null },
        content: [
          option({ targetSceneId: "alpha" }, [text("Go in with "), mention("e1", "Mara")]),
          // 1 more: an underline on a label. Built reason: "Requires Courage".
          option(
            { targetSceneId: "mid", whenUnmet: "lock", conditions: [gate("q4", "v1", "gte", 3)] },
            [text("Force it", [{ type: "underline" }])],
          ),
          option(
            {
              targetSceneId: "mid",
              whenUnmet: "lock",
              lockReason: "Not until you find the key.",
              conditions: [gate("q5", "v2", "eq", true)],
            },
            [text("Unlock it")],
          ),
          // Nowhere to go: not exported, and its italic not counted.
          option({ targetSceneId: null }, [text("Nowhere", [{ type: "italic" }])]),
          // "gt" on a boolean is "eq" to the app's evaluator.
          option(
            { targetSceneId: "mid", conditions: [gate("q6", "v2", "gt", true)] },
            [text("Hidden way")],
          ),
        ],
      },
    ]),
    scene("alpha", "The Hall", [
      {
        type: "dialogueBlock",
        attrs: { blockId: null },
        content: [
          said(
            { reply: "Two days from the coast.", replySpeaker: "e1", repeatable: true },
            [text("Where are we?")],
          ),
          // A leaving line's reply is never shown: not in the file.
          said(
            { reply: "Then go.", replySpeaker: "e1", after: "leave", targetSceneId: "mid" },
            [text("I should go.")],
          ),
          said(
            { whenUnmet: "lock", lockReason: "You have nothing to offer.", conditions: [gate("q7", "v1", "gte", 5)] },
            [text("Offer a trade")],
          ),
          // 1 more: a strike. Built reason with a negative: "Requires not the brass key".
          said(
            { whenUnmet: "lock", conditions: [gate("q8", "v2", "eq", false)] },
            [text("Ask about ", [{ type: "strike" }]), mention("e1", "Mara")],
          ),
          said(
            {
              reply: "Good.",
              replySpeaker: "e1",
              after: "end",
              actions: [
                { id: "a1", variableId: "v1", operation: "add", value: 2 },
                { id: "a2", variableId: "v2", operation: "toggle", value: false },
                { id: "a3", variableId: "gone", operation: "set", value: 1 },
                { id: "a4", variableId: "v3", operation: "set", value: 5 },
              ],
            },
            [text("Let's go.")],
          ),
        ],
      },
      words("After the talk."),
    ]),
    scene("mid", "The Road", [
      words("I am here.", { speaker: "e1" }),
      words("And I am you.", { speaker: "@player" }),
      // A location cannot speak: narration.
      words("The yard speaks?", { speaker: "e2" }),
    ]),
    scene("inter", "Interlude", [words("Between acts.")]),
    // In no folder of the tree at all.
    scene("orph", "Lost Room", [words("Nobody comes here.")]),
  ],
  content: [
    folder("f1", "Act One", null, 0),
    leaf("zeta", "f1", 0),
    leaf("alpha", "f1", 1),
    folder("f2", "Interlude", "f1", 2),
    leaf("inter", "f2", 0),
    leaf("mid", null, 1),
  ],
};

/** 5 + 1 + 1 + 1: see the comments in FIXTURE. Counted by hand, not by code. */
const HAND_COUNT_FORMATTING = 8;

export default async function run({ api, check, seedProject }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const hasHooks = await api(() => Boolean(window.__scriareEngine?.buildEngineStory));
  check("the engine builder is reachable from the renderer", hasHooks);
  if (!hasHooks) return;

  const tour = JSON.parse(await readFile(new URL("./fixtures/feature-tour.scriare", import.meta.url), "utf-8"));

  /**
   * Builds, in the renderer, everything one fixture is checked against:
   * the engine file's bytes, the sheet's rows, the page's lock sentences,
   * the Script export's scene order, and the Keys a reader can never reach
   * (worked out from the SOURCE project, not from either export).
   */
  const buildAll = (source) =>
    api((input) => {
      const { normalizeProject } = window.__scriareProjectTypes;
      const project =
        input.kind === "practice"
          ? normalizeProject(window.__scriarePracticeStory.buildPracticeProject())
          : normalizeProject(JSON.parse(JSON.stringify(input.raw)));
      const { buildEngineStory, serializeEngineStory } = window.__scriareEngine;
      const engine = buildEngineStory(project, { appVersion: "0.0.0-test" });
      const bytes = serializeEngineStory(engine);
      const sheet = window.__scriareSheet.buildSheet(project, { language: "" });
      const page = window.__scriareExport.buildExportStory(project);
      const script = window.__scriareBuildScript(project, { layout: "screenplay", showConditions: false });

      // What a reader can never see, read off the project itself: an
      // option with nowhere to go (the page skips it), and a leaving line's
      // reply (the page turns the scene before it could show).
      const sceneIds = new Set(project.scenes.map((s) => s.id));
      const unreachable = [];
      for (const s of project.scenes) {
        for (const top of s.content?.content ?? []) {
          if (top.type === "choiceBlock") {
            for (const o of top.content ?? []) {
              const target = o.attrs?.targetSceneId;
              if (!target || !sceneIds.has(target)) {
                unreachable.push(o.attrs?.optionId, `${o.attrs?.optionId}-why`);
              }
            }
          }
          if (top.type === "dialogueBlock") {
            for (const l of top.content ?? []) {
              if (l.attrs?.after === "leave") unreachable.push(`${l.attrs?.lineId}-r`);
            }
          }
        }
      }

      return {
        bytes,
        sheetRows: sheet.rows.map((r) => ({ key: r.key, text: r.text, type: r.type })),
        pageScenes: page.scenes.map((s) => ({
          id: s.id,
          locked: s.seg.flatMap((seg) =>
            seg.k === "c" || seg.k === "d" ? seg.o.filter((o) => o.u === "lock").map((o) => o.r) : [],
          ),
        })),
        // The Script's NUMBERING, not its page order: it prints loose
        // scenes first as an unnamed chapter, but numbers every scene in
        // Content-tree order, and that order is the one both exports share.
        scriptOrder: script.chapters
          .flatMap((c) => c.scenes)
          .sort((a, b) => a.n - b.n)
          .map((sc) => sc.id),
        unreachable,
      };
    }, source);

  /** Every (Key, string) pair the engine file carries a reader can see. */
  const engineStrings = (story) => {
    const out = [];
    for (const v of story.variables) if (v.displayKey) out.push({ key: v.displayKey, text: v.displayName });
    const walk = (steps) => {
      for (const step of steps) {
        if (step.kind === "line") out.push({ key: step.key, text: step.text });
        else if (step.kind === "conditional") walk(step.steps);
        else if (step.kind === "choice") {
          for (const o of step.options) {
            out.push({ key: o.key, text: o.text });
            if (o.lockReason?.key) out.push({ key: o.lockReason.key, text: o.lockReason.text });
          }
        } else if (step.kind === "dialogue") {
          for (const l of step.lines) {
            out.push({ key: l.key, text: l.text });
            if (l.reply) out.push({ key: l.reply.key, text: l.reply.text });
            if (l.lockReason?.key) out.push({ key: l.lockReason.key, text: l.lockReason.text });
          }
        }
      }
    };
    for (const sc of story.scenes) {
      out.push({ key: sc.key, text: sc.title });
      walk(sc.steps);
    }
    return out;
  };

  const allSteps = (steps) =>
    steps.flatMap((s) => (s.kind === "conditional" ? [s, ...allSteps(s.steps)] : [s]));

  const fixtures = [
    { name: "the purpose-built story", input: { kind: "raw", raw: FIXTURE } },
    { name: "the feature-tour fixture", input: { kind: "raw", raw: tour } },
    { name: "the tour's practice story", input: { kind: "practice" } },
  ];

  const built = {};
  for (const fixture of fixtures) {
    const result = await buildAll(fixture.input);
    built[fixture.name] = result;
    const story = JSON.parse(result.bytes);

    // ── 1. schema-valid ───────────────────────────────────────────────
    const problems = validate(result.bytes);
    check(
      `SCHEMA-VALID — ${fixture.name} passes the validator a runtime author uses`,
      problems.length === 0,
      problems.length ? problems.slice(0, 3).map((p) => `[${p.code}] ${p.message}`).join(" | ") : `${story.scenes.length} scenes`,
    );

    // ── 2. the Key join ───────────────────────────────────────────────
    const sheetByKey = new Map(result.sheetRows.map((r) => [r.key, r.text]));
    const strings = engineStrings(story);
    // An empty option label or dialogue line has no sheet row (the sheet
    // skips empty strings); the engine keeps it, and there is nothing to join.
    const joinable = strings.filter((s) => s.text !== "");
    const missing = joinable.filter((s) => !sheetByKey.has(s.key));
    const differs = joinable.filter((s) => sheetByKey.has(s.key) && sheetByKey.get(s.key) !== s.text);
    check(
      `KEY JOIN — every Key in ${fixture.name}'s engine file is a sheet row with the same string`,
      joinable.length > 0 && missing.length === 0 && differs.length === 0,
      missing.length || differs.length
        ? `${missing.length} missing (${missing.slice(0, 2).map((s) => s.key).join(", ")}), ${differs.length} differ (${differs
            .slice(0, 2)
            .map((s) => `${s.key}: ${JSON.stringify(s.text)} vs ${JSON.stringify(sheetByKey.get(s.key))}`)
            .join("; ")})`
        : `${joinable.length} strings joined`,
    );
    const engineKeys = new Set(strings.map((s) => s.key));
    const exempt = new Set(result.unreachable);
    const unsent = result.sheetRows.filter((r) => !engineKeys.has(r.key) && !exempt.has(r.key));
    check(
      `...and every sheet row a reader can reach is in ${fixture.name}'s engine file`,
      unsent.length === 0,
      unsent.length ? unsent.slice(0, 3).map((r) => `${r.type} ${r.key}`).join(", ") : `${result.sheetRows.length} rows, ${exempt.size} unreachable by design`,
    );

    // ── 3. lock reasons are the page's ────────────────────────────────
    const engineLocked = story.scenes.map((sc) => ({
      id: sc.id,
      locked: sc.steps.flatMap((s) =>
        s.kind === "choice" || s.kind === "dialogue"
          ? (s.options ?? s.lines).filter((o) => o.whenUnmet === "lock").map((o) => o.lockReason?.text ?? "")
          : [],
      ),
    }));
    const pageById = new Map(result.pageScenes.map((s) => [s.id, s.locked]));
    const wrongLocks = engineLocked.filter(
      (s) => JSON.stringify(s.locked) !== JSON.stringify(pageById.get(s.id) ?? []),
    );
    const lockCount = engineLocked.reduce((n, s) => n + s.locked.length, 0);
    check(
      `LOCK REASON — every locked option in ${fixture.name} says exactly what the page's r says`,
      wrongLocks.length === 0,
      wrongLocks.length
        ? wrongLocks.slice(0, 1).map((s) => `${s.id}: ${JSON.stringify(s.locked)} vs ${JSON.stringify(pageById.get(s.id))}`).join("")
        : `${lockCount} locked`,
    );

    // ── 4. scene order is the Script export's ─────────────────────────
    check(
      `SCENE ORDER — ${fixture.name}'s scenes are in Content-tree order, the order the Script export numbers them`,
      JSON.stringify(story.scenes.map((s) => s.id)) === JSON.stringify(result.scriptOrder),
      story.scenes.map((s) => s.id).join(", "),
    );
  }

  // ── 5. byte-identical ────────────────────────────────────────────────
  // Twice, a moment apart, from independent copies of the same project. A
  // clock read anywhere in the builder shows up as a difference here.
  await wait(30);
  const again = await buildAll(fixtures[0].input);
  check(
    "BYTE-IDENTICAL — exporting an unchanged story twice gives the same bytes",
    again.bytes === built[fixtures[0].name].bytes,
    `${again.bytes.length} bytes`,
  );
  check(
    "...UTF-8 text in two-space JSON, ending in exactly one newline",
    again.bytes.endsWith("}\n") && !again.bytes.endsWith("\n\n") && again.bytes.includes('\n  "formatVersion": 1,'),
  );

  // ── the purpose-built story, field by field ──────────────────────────
  const story = JSON.parse(built[fixtures[0].name].bytes);
  const byId = new Map(story.scenes.map((s) => [s.id, s]));
  const zeta = byId.get("zeta");
  const lines = allSteps(zeta.steps).filter((s) => s.kind === "line");
  const lineByText = new Map(lines.map((l) => [l.text, l]));

  check(
    "the header names the format, both version numbers and the generator",
    story.format === "scriare-engine" && story.formatVersion === 1 && story.featureLevel === 1 &&
      story.generator === "Scriare 0.0.0-test",
    `${story.format} ${story.formatVersion}/${story.featureLevel}, ${story.generator}`,
  );
  check(
    "the header's object keys come in the order the spec lists them",
    Object.keys(story).join(",") ===
      "format,formatVersion,featureLevel,generator,title,author,language,playerName,startScene,formattingDropped,blocksDropped,variables,characters,scenes",
    Object.keys(story).join(","),
  );
  check(
    "playerName is resolved (\"You\" for a story that names none) and startScene is the declared one",
    story.playerName === "You" && story.startScene === "zeta" && story.author === "Test Author" && story.language === "en",
    `${story.playerName}, ${story.startScene}`,
  );

  // formattingDropped against a count made by hand
  check(
    "FORMATTING DROPPED equals the hand count — bold, italic, colour, size, highlight, alignment, underline, strike",
    story.formattingDropped === HAND_COUNT_FORMATTING,
    `${story.formattingDropped} counted, ${HAND_COUNT_FORMATTING} by hand`,
  );
  check(
    "...and the words survive with the formatting gone",
    lineByText.has("The door is shut and red and loud."),
    lines[0]?.text,
  );
  check(
    "blocksDropped counts the divider and the choice nested in a callout",
    story.blocksDropped === 2 && !JSON.stringify(story).includes("Inert option"),
    `${story.blocksDropped}`,
  );

  // scene order and groups
  check(
    "SCENE ORDER is the Content tree's, not the scene list's or the ids'",
    story.scenes.map((s) => s.id).join(",") === "zeta,alpha,inter,mid,orph",
    story.scenes.map((s) => s.id).join(","),
  );
  check(
    "each scene carries the groups it sits in, outermost first",
    JSON.stringify(byId.get("zeta").group) === '["Act One"]' &&
      JSON.stringify(byId.get("inter").group) === '["Act One","Interlude"]' &&
      byId.get("mid").group.length === 0 && byId.get("orph").group.length === 0,
    story.scenes.map((s) => `${s.id}:${s.group.join("/") || "-"}`).join(" "),
  );

  // forms
  const heading = lineByText.get("A Heading Here");
  check(
    "a heading is its own line, with its level and a Key named from its words",
    heading?.form === "heading" && heading.level === 2 && /^t_a-heading-here/.test(heading.key ?? ""),
    `${heading?.form} ${heading?.level} ${heading?.key}`,
  );
  check(
    "list items are lines with no bullet or number written into the text",
    lineByText.get("First bullet")?.form === "bullet" && lineByText.get("Second bullet")?.form === "bullet" &&
      lineByText.get("Third item")?.form === "number" && lineByText.get("Third item")?.number === 3 &&
      lineByText.get("Fourth item")?.number === 4,
    ["First bullet", "Third item", "Fourth item"].map((t) => `${lineByText.get(t)?.form}${lineByText.get(t)?.number ?? ""}`).join(" "),
  );
  check(
    "a quote, a callout and a code block each name their form",
    lineByText.get("Quoted words")?.form === "quote" && lineByText.get("Callout words")?.form === "callout" &&
      lineByText.get("Gated in a callout")?.form === "callout" && lineByText.get("let x = 1")?.form === "code",
  );
  check(
    "a line that is not a heading carries no level, and one that is not numbered no number",
    lines.every((l) => (l.form === "heading") === ("level" in l) && (l.form === "number") === ("number" in l)),
  );

  // conditionals
  const outer = zeta.steps.find((s) => s.kind === "conditional" && s.steps.some((x) => x.text === "Once gated"));
  const inner = outer?.steps.find((s) => s.kind === "conditional");
  check(
    "EVERY GATE COUNTS — a Conditional inside a Conditional nests, with its own condition",
    Boolean(outer && inner) && inner.steps[0]?.text === "Twice gated" &&
      outer.when[0]?.variable === "v1" && inner.when[0]?.variable === "v2",
    JSON.stringify(outer?.when),
  );
  check(
    "a Conditional with no conditions is just its text, at the level it sits",
    zeta.steps.some((s) => s.kind === "line" && s.text === "Ungated in a conditional"),
  );
  check(
    "an empty paragraph (bold on a space) is no line at all",
    !lines.some((l) => l.text.trim() === ""),
  );

  // choices
  const choice = zeta.steps.find((s) => s.kind === "choice");
  const optionByText = new Map((choice?.options ?? []).map((o) => [o.text, o]));
  check(
    "an option with nowhere to go is left out",
    choice?.options.length === 4 && !optionByText.has("Nowhere"),
    choice?.options.map((o) => o.text).join(" | "),
  );
  check(
    "a built lock sentence carries no Key; a written one carries the sheet's -why Key",
    optionByText.get("Force it")?.lockReason?.key === null &&
      optionByText.get("Force it")?.lockReason?.text === "Requires Courage" &&
      optionByText.get("Unlock it")?.lockReason?.key === `${optionByText.get("Unlock it")?.key}-why`,
    `${JSON.stringify(optionByText.get("Force it")?.lockReason)} / ${optionByText.get("Unlock it")?.lockReason?.key}`,
  );
  check(
    "a hidden option has no lock sentence, and \"gt\" on a boolean is written as the \"eq\" the app evaluates",
    optionByText.get("Hidden way")?.lockReason === null && optionByText.get("Hidden way")?.when[0]?.compare === "eq",
    JSON.stringify(optionByText.get("Hidden way")?.when),
  );

  // dialogue
  const talk = byId.get("alpha").steps.find((s) => s.kind === "dialogue");
  const lineOf = (t) => talk?.lines.find((l) => l.text.startsWith(t));
  check(
    "a staying line's reply has the line's Key with -r; a leaving line has no reply and its target",
    lineOf("Where are we?")?.reply?.key === `${lineOf("Where are we?")?.key}-r` &&
      lineOf("Where are we?")?.repeatable === true &&
      lineOf("I should go.")?.reply === null && lineOf("I should go.")?.target === "mid",
    `${lineOf("Where are we?")?.reply?.key} / ${JSON.stringify(lineOf("I should go.")?.reply)} → ${lineOf("I should go.")?.target}`,
  );
  const effects = lineOf("Let's go.")?.effects ?? [];
  check(
    "effects are typed at export: add stays add, toggle has no value, a deleted variable's effect is gone, a string is a string",
    JSON.stringify(effects) ===
      JSON.stringify([
        { variable: "v1", op: "add", value: 2 },
        { variable: "v2", op: "toggle" },
        { variable: "v3", op: "set", value: "5" },
      ]),
    JSON.stringify(effects),
  );
  check(
    "a built sentence for a negative condition says \"not\"",
    lineOf("Ask about")?.lockReason?.text === "Requires not the brass key",
    lineOf("Ask about")?.lockReason?.text,
  );

  // speakers and the cast
  const road = byId.get("mid").steps;
  check(
    "speakers are character ids or @player, never printed into the text; a location speaking is narration",
    road[0]?.speaker === "e1" && road[1]?.speaker === "@player" && road[2]?.speaker === null &&
      road.every((l) => !l.text.includes("Mara:")),
    road.map((l) => String(l.speaker)).join(", "),
  );
  check(
    "the cast lists characters only — no location, no note",
    JSON.stringify(story.characters) === JSON.stringify([{ id: "e1", name: "Mara" }]),
    JSON.stringify(story.characters),
  );
  const [courage, , mood, grit] = story.variables;
  check(
    "two variables shown under the same name get the sheet's two different Keys",
    courage?.displayKey && grit?.displayKey && courage.displayKey !== grit.displayKey && mood?.displayKey === null,
    `${courage?.displayKey} / ${grit?.displayKey} / ${mood?.displayKey}`,
  );

  // ── 6. rename reflected ──────────────────────────────────────────────
  const renamed = await api((raw) => {
    const { normalizeProject } = window.__scriareProjectTypes;
    const project = normalizeProject(JSON.parse(JSON.stringify(raw)));
    const moved = {
      ...project,
      entities: project.entities.map((e) => (e.id === "e1" ? { ...e, name: "Marisol" } : e)),
    };
    const { buildEngineStory, serializeEngineStory } = window.__scriareEngine;
    return serializeEngineStory(buildEngineStory(moved, { appVersion: "0.0.0-test" }));
  }, FIXTURE);
  const renamedStory = JSON.parse(renamed);
  const renamedTexts = engineStrings(renamedStory).map((s) => s.text);
  const marisol = renamedTexts.filter((t) => t.includes("Marisol"));
  check(
    "RENAME REFLECTED — renaming a character changes her name in every line that mentions her",
    marisol.length === 3 && !renamedTexts.some((t) => /\bMara\b/.test(t)) &&
      renamedStory.characters[0]?.name === "Marisol",
    marisol.join(" | "),
  );
  check(
    "...and no entity id is ever printed where a name belongs",
    !renamedTexts.some((t) => /\be[123]\b/.test(t)),
  );

  await seedProject();
  await wait(300);
  check(
    "the workspace is handed back to the next spec",
    await api(() => Boolean(window.__scriareProjectStore.getState().project)),
  );
}
