/**
 * Generates the conformance stories (E3.1). Never hand-edit their output.
 *
 *   node tools/conformance/make-stories.mjs           → writes conformance/stories + scripts
 *   node tools/conformance/make-stories.mjs --check   → exits 1 if anything on disk differs
 *
 * For every story NN-name it writes:
 *
 *   conformance/stories/NN-name.scriare         the editor document
 *   conformance/stories/NN-name.scriare-engine  what the Engine export makes of it
 *   conformance/scripts/NN-name[-x].json        one or more scripted playthroughs
 *
 * THE APP'S OWN CODE DOES THE WORK. Each story is passed through
 * `normalizeProject` (what opening a file in the app does) before it is
 * written, and its engine file is `serializeEngineStory(buildEngineStory())`
 * — the exporter itself, bundled with the esbuild that ships with vite
 * into conformance/.build/ (gitignored). Nothing here re-derives a Key, a
 * name or a lock sentence. The engine files are built WITHOUT an app
 * version (`generator: "Scriare"`), so they do not change every release;
 * tests/conformance.spec.mjs checks the app, opening each story from disk,
 * builds the same bytes.
 *
 * SEEDED AND TIMELESS. No clock and no Math.random: every id comes from a
 * per-story counter (story-kit.mjs) and story 14 from a seeded generator,
 * so two runs are byte-identical (--check proves it).
 *
 * No Turkish names for characters (Volkan's rule). Turkish TEXT in story
 * 13 is the point of story 13.
 *
 * SCRIPTS. A number chooses that option from the `options` list the reader
 * was last offered: every available or locked choice option on the page,
 * then the open conversation's lines, in page order (engine format §6.4).
 * `"save"`/`"load"` and `{ choose, expectError }` are for runtimes; the
 * page driver skips them. Which rule each script exercises is in
 * conformance/README.md.
 */
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { storyKit } from "./story-kit.mjs";
import { makeStressStory } from "./make-stress-story.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const storiesDir = join(root, "conformance/stories");
const scriptsDir = join(root, "conformance/scripts");
const buildDir = join(root, "conformance/.build");
const CHECK = process.argv.includes("--check");

/* ── the app's code, bundled ───────────────────────────────────────── */

async function loadApp() {
  const { build } = await import(pathToFileURL(join(root, "node_modules/esbuild/lib/main.js")).href);
  await mkdir(buildDir, { recursive: true });
  const entry = join(buildDir, "app-entry.ts");
  await writeFile(
    entry,
    [
      'export { normalizeProject } from "../../src/renderer/src/types/project";',
      'export { buildEngineStory, serializeEngineStory } from "../../src/renderer/src/export/engine/buildEngineStory";',
      "",
    ].join("\n"),
  );
  const outfile = join(buildDir, "app.mjs");
  await build({
    entryPoints: [entry],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    jsx: "automatic",
    logLevel: "error",
  });
  return import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
}

/* ── the stories ───────────────────────────────────────────────────── */

const ADA = { id: "e-ada", kind: "character", name: "Ada Brooks", aliases: ["Ada"], content: { type: "doc", content: [] } };
const TOM = { id: "e-tom", kind: "character", name: "Tom Hale", aliases: [], content: { type: "doc", content: [] } };

const STORIES = [];
const story = (name, make) => STORIES.push({ name, make });

story("01-linear", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-01",
      name: "01 Linear",
      scenes: [
        { id: "s1", title: "The Gate", blocks: [k.p("You stand at the gate."), k.p("Rain on the stones."), k.choice(k.option("Go in.", "s2"))] },
        {
          id: "s2",
          title: "The Yard",
          // An option with an EMPTY label: the page prints "Continue", the
          // engine file keeps "" (README, normalisation).
          blocks: [k.heading("The yard"), k.p("The yard is empty."), k.choice(k.option("", "s3"))],
        },
        { id: "s3", title: "The Door", blocks: [k.p("The door is shut. This is the end.")] },
      ],
    }),
    scripts: { "01-linear": [0, 0] },
  };
});

story("02-branch", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-02",
      name: "02 Branch",
      scenes: [
        { id: "s1", title: "The Fork", blocks: [k.p("Two paths."), k.choice(k.option("Left.", "s2"), k.option("Right.", "s3"))] },
        { id: "s2", title: "The Left Path", blocks: [k.p("Moss and quiet.")] },
        { id: "s3", title: "The Right Path", blocks: [k.p("Stone and wind.")] },
      ],
    }),
    scripts: { "02-branch-left": [0], "02-branch-right": [1] },
  };
});

story("03-conditions-comparators", () => {
  const k = storyKit();
  const N = "v-n", B = "v-b", S = "v-s";
  const lock = (label, when) => k.option(label, "s3", { when, unmet: "lock" });
  return {
    project: k.project({
      id: "conformance-03",
      name: "03 Conditions and Comparators",
      variables: [
        { id: N, name: "count", displayName: "Count", type: "number", defaultValue: 5 },
        { id: B, name: "lamp", displayName: "Lamp lit", type: "boolean", defaultValue: true },
        { id: S, name: "colour", displayName: "Colour", type: "string", defaultValue: "red" },
      ],
      scenes: [
        {
          id: "s1",
          title: "The Gates",
          blocks: [
            k.p("Every option here is a gate."),
            k.choice(
              lock("count eq 5", [k.cond(N, "eq", 5)]),
              lock("count neq 5", [k.cond(N, "neq", 5)]),
              lock("count gt 4", [k.cond(N, "gt", 4)]),
              lock("count gte 6", [k.cond(N, "gte", 6)]),
              lock("count lt 6", [k.cond(N, "lt", 6)]),
              lock("count lte 4", [k.cond(N, "lte", 4)]),
              lock("not count eq 5", [k.cond(N, "eq", 5, true)]),
              lock("lamp eq true", [k.cond(B, "eq", true)]),
              lock("lamp neq true", [k.cond(B, "neq", true)]),
              lock("not lamp eq false", [k.cond(B, "eq", false, true)]),
              lock("colour eq red", [k.cond(S, "eq", "red")]),
              lock("colour neq red", [k.cond(S, "neq", "red")]),
              lock("colour eq Red", [k.cond(S, "eq", "Red")]),
              lock("count gt 1 and lamp eq false", [k.cond(N, "gt", 1), k.cond(B, "eq", false)]),
              // A gate on a variable that no longer exists: shut, and NOT
              // does not open it (engine format §5.2).
              lock("a deleted variable, negated", [k.cond("v-gone", "eq", 1, true)]),
              k.option("Change the values.", "s2"),
            ),
          ],
        },
        {
          id: "s2",
          title: "The Lever",
          blocks: [
            k.p("A lever changes all three."),
            k.choice(
              k.option("Back to the gates.", "s1", {
                effects: [k.act(N, "set", 6), k.act(B, "set", false), k.act(S, "set", "Red")],
              }),
            ),
          ],
        },
        { id: "s3", title: "Through", blocks: [k.p("You are through.")] },
      ],
    }),
    scripts: {
      // A locked gate refused; then every comparator flips; then the AND opens.
      "03-conditions-comparators": [{ choose: 1, expectError: "locked" }, 15, 0, 13],
      "03-conditions-comparators-eq": [0],
    },
  };
});

story("04-hide-vs-lock", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-04",
      name: "04 Hide versus Lock",
      variables: [
        { id: "v-key", name: "key", displayName: "The brass key", type: "boolean", defaultValue: false },
        // No display name: the built sentence falls back to the name.
        { id: "v-tok", name: "tokens", type: "number", defaultValue: 0 },
      ],
      scenes: [
        {
          id: "s1",
          title: "The Doors",
          blocks: [
            k.p("Four doors, and a key on a hook."),
            k.choice(
              k.option("A door you never see.", "s2", { when: [k.cond("v-key", "eq", true)], unmet: "hide" }),
              k.option("The locked door.", "s2", { when: [k.cond("v-key", "eq", true)], unmet: "lock" }),
              k.option("The sealed door.", "s2", {
                when: [k.cond("v-tok", "gte", 3)],
                unmet: "lock",
                reason: "The seal wants three tokens.",
              }),
              k.option("The unnamed door.", "s2", { when: [k.cond("v-tok", "gt", 0)], unmet: "lock" }),
              k.option("Take the key.", "s1", { effects: [k.act("v-key", "set", true)] }),
              k.option("Leave.", "s3"),
            ),
          ],
        },
        { id: "s2", title: "Behind the Door", blocks: [k.p("A small room, and nothing in it.")] },
        { id: "s3", title: "Outside", blocks: [k.p("You leave the doors alone.")] },
      ],
    }),
    scripts: {
      "04-hide-vs-lock": [{ choose: 0, expectError: "locked" }, 3, 0],
      "04-hide-vs-lock-leave": [4],
    },
  };
});

story("05-effects", () => {
  const k = storyKit();
  const N = "v-n", B = "v-b", S = "v-s";
  const shows = (when, label) => k.gate([when], k.p(label));
  return {
    project: k.project({
      id: "conformance-05",
      name: "05 Effects",
      variables: [
        { id: N, name: "number", displayName: "Number", type: "number", defaultValue: 0 },
        { id: B, name: "switch", displayName: "Switch", type: "boolean", defaultValue: false },
        { id: S, name: "word", displayName: "Word", type: "string", defaultValue: "" },
      ],
      scenes: [
        {
          id: "s1",
          title: "The Workbench",
          blocks: [
            k.p("The bench shows what the last choice did."),
            shows(k.cond(N, "eq", 10), "N-TEN"),
            shows(k.cond(N, "eq", 13), "N-THIRTEEN"),
            shows(k.cond(N, "eq", 12), "N-TWELVE"),
            shows(k.cond(N, "eq", 7), "N-SEVEN"),
            shows(k.cond(B, "eq", true), "B-ON"),
            shows(k.cond(B, "eq", false), "B-OFF"),
            shows(k.cond(S, "eq", "blue"), "S-BLUE"),
            k.choice(
              k.option("Set to ten.", "s1", { effects: [k.act(N, "set", 10)] }),
              k.option("Add three.", "s1", { effects: [k.act(N, "add", 3)] }),
              k.option("Subtract one.", "s1", { effects: [k.act(N, "subtract", 1)] }),
              k.option("Toggle the switch.", "s1", { effects: [k.act(B, "toggle")] }),
              k.option("Switch on.", "s1", { effects: [k.act(B, "set", true)] }),
              k.option("Say blue.", "s1", { effects: [k.act(S, "set", "blue")] }),
              // Effects apply in order: set 2, then add 5.
              k.option("Two in a row.", "s1", { effects: [k.act(N, "set", 2), k.act(N, "add", 5)] }),
              k.option("Finish.", "s2", { when: [k.cond(N, "eq", 7)], unmet: "lock" }),
            ),
          ],
        },
        { id: "s2", title: "Done", blocks: [k.p("The bench is quiet.")] },
      ],
    }),
    scripts: { "05-effects": [0, 1, 2, 3, 3, 4, 5, 6, 7] },
  };
});

story("06-conditional-text-nested", () => {
  const k = storyKit();
  const nerve = (c, v) => k.cond("v-nerve", c, v);
  const flagOn = () => k.cond("v-flag", "eq", true);
  return {
    project: k.project({
      id: "conformance-06",
      name: "06 Conditional Text, Nested",
      variables: [
        { id: "v-nerve", name: "nerve", displayName: "Nerve", type: "number", defaultValue: 0 },
        { id: "v-flag", name: "flag", displayName: "Flag", type: "boolean", defaultValue: false },
      ],
      scenes: [
        {
          id: "s1",
          title: "The Hall",
          blocks: [
            k.p("HALL-OPENS"),
            k.gate([nerve("gte", 1)], k.p("ABOVE-LATE")),
            k.gate([nerve("lt", 1)], k.p("ABOVE-EARLY")),
            k.callout(k.p("CALLOUT-PLAIN"), k.gate([flagOn()], k.p("CALLOUT-GATED-SHUT")), k.gate([nerve("eq", 0)], k.p("CALLOUT-GATED-OPEN"))),
            k.quote(k.p("QUOTE-PLAIN"), k.gate([flagOn()], k.p("QUOTE-SHUT"))),
            k.gate(
              [nerve("lt", 1)],
              k.p("OUTER-OPEN"),
              k.gate([flagOn()], k.p("INNER-SHUT")),
              k.gate([nerve("eq", 0)], k.p("INNER-OPEN"), k.gate([flagOn()], k.p("INNERMOST-SHUT"))),
            ),
            k.bullets([k.p("LIST-PLAIN"), k.gate([flagOn()], k.p("LIST-SHUT"))]),
            k.dialogue(
              k.line("Be brave.", { reply: "BRAVE-REPLY", effects: [k.act("v-nerve", "set", 1)] }),
              k.line("That is all.", { reply: "DONE-REPLY", after: "end" }),
            ),
            k.gate([nerve("gte", 1)], k.p("BELOW-BRAVE")),
            k.choice(
              k.option("Look again.", "s1", { effects: [k.act("v-flag", "set", true)] }),
              k.option("Go out.", "s2"),
            ),
          ],
        },
        { id: "s2", title: "The Street", blocks: [k.p("Out in the street.")] },
      ],
    }),
    // brave → done (the page releases) → the self-loop (a new walk, the
    // same visit: the conversation stays closed) → out.
    scripts: { "06-conditional-text-nested": [0, 0, 0, 1] },
  };
});

story("07-dialogue-spent-repeatable", () => {
  const k = storyKit();
  const T = "v-trust";
  return {
    project: k.project({
      id: "conformance-07",
      name: "07 Dialogue, Spent and Repeatable",
      variables: [{ id: T, name: "trust", displayName: "Trust", type: "number", defaultValue: 0 }],
      entities: [ADA],
      scenes: [
        {
          id: "s1",
          title: "The Table",
          blocks: [
            k.p("She waits for you to speak."),
            k.dialogue(
              k.line("Who are you?", { reply: "A friend.", replySpeaker: "e-ada", effects: [k.act(T, "add", 1)] }),
              k.line("Again, who?", { reply: "Still a friend.", replySpeaker: "e-ada", repeatable: true }),
              k.line("Tell me the truth.", {
                reply: "The truth is long.",
                replySpeaker: "e-ada",
                when: [k.cond(T, "gte", 1)],
                unmet: "lock",
                effects: [k.act(T, "add", 1)],
              }),
              k.line("The hidden question.", { reply: "You found it.", replySpeaker: "e-ada", when: [k.cond(T, "gte", 2)], unmet: "hide" }),
              k.line("Goodbye.", { reply: "Go well.", replySpeaker: "e-ada", after: "end" }),
            ),
            k.p("She looks away."),
          ],
        },
      ],
    }),
    scripts: {
      "07-dialogue-spent-repeatable": [{ choose: 2, expectError: "locked" }, 0, 0, "save", "load", 0, 1, 1, 1],
    },
  };
});

story("08-dialogue-after", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-08",
      name: "08 Dialogue, After",
      entities: [TOM],
      scenes: [
        {
          id: "s1",
          title: "Stay and End",
          blocks: [
            k.p("Two conversations, one after the other."),
            k.dialogue(
              k.line("Stay a while.", { reply: "Fine.", replySpeaker: "e-tom" }),
              k.line("That is all.", { reply: "Then go.", replySpeaker: "e-tom", after: "end" }),
            ),
            k.p("AFTER-A"),
            k.dialogue(
              // Leaves with nowhere to go: closes the conversation, no reply.
              k.line("Leave, but nowhere.", { reply: "NEVER-SHOWN-REPLY", replySpeaker: "e-tom", after: "leave" }),
              k.line("Unused.", { reply: "Unused reply." }),
            ),
            k.p("AFTER-B"),
            k.choice(k.option("Next.", "s2")),
          ],
        },
        {
          id: "s2",
          title: "Leave",
          blocks: [
            k.dialogue(
              k.line("Walk out.", { reply: "UNSEEN-LEAVE-REPLY", replySpeaker: "e-tom", after: "leave", to: "s3" }),
              k.line("Wait.", { reply: "Waiting.", replySpeaker: "e-tom" }),
            ),
            k.p("NEVER-SEEN-BELOW"),
            k.choice(k.option("Never offered.", "s3")),
          ],
        },
        { id: "s3", title: "Outside", blocks: [k.p("The door shuts behind you.")] },
      ],
    }),
    // The save and load (G2) come between the two conversations: the first
    // closed (its `end` line said), the second open and nothing said in it.
    scripts: { "08-dialogue-after": [0, 0, "save", "load", 0, 0, 1, 0] },
  };
});

story("09-page-waits", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-09",
      name: "09 The Page Waits",
      variables: [{ id: "v-k", name: "hushed", displayName: "Hushed", type: "boolean", defaultValue: false }],
      scenes: [
        {
          id: "s1",
          title: "The Waiting Room",
          blocks: [
            k.p("ABOVE"),
            // A choice ABOVE an open conversation stays on offer.
            k.choice(k.option("Leave early.", "s2")),
            k.dialogue(
              k.line("Talk.", { reply: "Mm." }),
              // Locked forever: locked lines alone keep the page held.
              k.line("Hush.", { reply: "...", when: [k.cond("v-k", "eq", true)], unmet: "lock" }),
            ),
            k.p("BELOW-NEVER"),
            k.choice(k.option("Never offered.", "s2")),
          ],
        },
        { id: "s2", title: "Out Early", blocks: [k.p("You left before it finished.")] },
      ],
    }),
    // The save and load (G2) come mid-Dialogue: a line said, a locked line
    // still offered, the choice above it, the prose below still waiting.
    scripts: { "09-page-waits": [1, "save", "load", { choose: 1, expectError: "locked" }, 0] },
  };
});

story("10-revisit-resets-dialogue", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-10",
      name: "10 Revisit Resets Dialogue",
      scenes: [
        {
          id: "s1",
          title: "The Kitchen",
          blocks: [
            k.choice(k.option("Step outside.", "s2"), k.option("Stay in the kitchen.", "s1")),
            k.dialogue(k.line("Ask about dinner.", { reply: "Soon." }), k.line("Ask about the weather.", { reply: "Rain." })),
          ],
        },
        { id: "s2", title: "The Garden", blocks: [k.p("Wet grass."), k.choice(k.option("Go back in.", "s1"), k.option("Go to bed.", "s3"))] },
        { id: "s3", title: "Bed", blocks: [k.p("Goodnight.")] },
      ],
    }),
    // dinner → stay (self-loop: same visit, dinner stays spent) → out →
    // back (a new visit: dinner on offer again) → dinner → out → bed.
    scripts: { "10-revisit-resets-dialogue": [2, 1, 0, 0, 2, 0, 1] },
  };
});

story("11-endings-dead-gates", () => {
  const k = storyKit();
  const never = () => [k.cond("v-x", "eq", true)];
  return {
    project: k.project({
      id: "conformance-11",
      name: "11 Endings and Dead Gates",
      variables: [{ id: "v-x", name: "never", displayName: "Never", type: "boolean", defaultValue: false }],
      scenes: [
        {
          id: "s1",
          title: "The Crossroads",
          blocks: [
            k.p("Four ways."),
            k.choice(
              k.option("To the end.", "s2"),
              k.option("To the locked gate.", "s3"),
              k.option("To the hidden gate.", "s4"),
              k.option("To the silent room.", "s5"),
            ),
          ],
        },
        { id: "s2", title: "An Ending", blocks: [k.p("It ends well.")] },
        { id: "s3", title: "The Locked Gate", blocks: [k.p("Locked."), k.choice(k.option("Open it.", "s2", { when: never(), unmet: "lock" }))] },
        { id: "s4", title: "The Hidden Gate", blocks: [k.p("Nothing to do here."), k.choice(k.option("Unseen.", "s2", { when: never(), unmet: "hide" }))] },
        { id: "s5", title: "The Silent Room", blocks: [k.p("Someone is here."), k.dialogue(k.line("Speak.", { reply: "...", when: never(), unmet: "lock" }))] },
      ],
    }),
    scripts: {
      "11-endings-dead-gates-ending": [0],
      "11-endings-dead-gates-locked": [1],
      "11-endings-dead-gates-hidden": [2],
      "11-endings-dead-gates-silent": [3],
    },
  };
});

story("12-speakers-player-name", () => {
  const k = storyKit();
  const entities = [
    ADA,
    TOM,
    { id: "e-harbour", kind: "location", name: "The Harbour", aliases: [], content: { type: "doc", content: [] } },
    { id: "e-blank", kind: "character", name: "   ", aliases: [], content: { type: "doc", content: [] } },
    { id: "e-note", kind: "note", name: "A writer's note", aliases: [], content: { type: "doc", content: [] } },
  ];
  return {
    project: k.project({
      id: "conformance-12",
      name: "12 Speakers and Player Name",
      playerName: "Captain",
      entities,
      folders: [
        { id: "f-act", name: "Act One" },
        { id: "f-harbour", name: "At the Harbour", parentId: "f-act" },
      ],
      scenes: [
        {
          id: "s1",
          title: "On Deck",
          group: "f-harbour",
          blocks: [
            k.p("The ship rocks."),
            k.p("We are late.", { speaker: "e-ada" }),
            k.p("Very late.", { speaker: "e-ada" }),
            // A stale stored label: the reader gets the current name.
            k.p([k.mention("e-tom", "Old Tom"), " waves from ", k.mention("e-harbour", "the docks"), "."]),
            k.p("Coming!", { speaker: "e-tom" }),
            k.p("Hold the rope.", { speaker: "@player" }),
            k.p("A line from someone deleted.", { speaker: "e-deleted" }),
            k.p("A line from a blank name.", { speaker: "e-blank" }),
            k.dialogue(k.line("Where to?", { reply: "North.", replySpeaker: "e-ada", after: "end" })),
            k.p("North it is.", { speaker: "e-ada" }),
            k.choice(k.option("Sail.", "s2")),
          ],
        },
        { id: "s2", title: "Open Water", group: "f-act", blocks: [k.p("Nothing but water.")] },
      ],
    }),
    scripts: { "12-speakers-player-name": [0, 0] },
  };
});

story("13-unicode", () => {
  const k = storyKit();
  const long = Array.from({ length: 24 }, (_, i) => `Uzun bir cümle, numara ${i + 1}, kıyıdan kıyıya giden.`).join(" ");
  return {
    project: k.project({
      id: "conformance-13",
      name: "13 Unicode",
      language: "tr",
      variables: [{ id: "v-city", name: "city", displayName: "Şehir", type: "string", defaultValue: "İzmir" }],
      scenes: [
        {
          id: "s1",
          title: "Türkçe Sahne",
          blocks: [
            k.p("İstanbul'da ılık bir sabah: şeker, dağ, üzüm, göl, çay."),
            k.p("Ay ışığı 🌙 ve yıldızlar ✨🙂"),
            k.p(["Birinci satır", k.hardBreak(), "İkinci satır"]),
            k.p(long),
            k.gate([k.cond("v-city", "eq", "İzmir")], k.p("EŞİT: İzmir")),
            // Exact comparison: no case folding, no locale.
            k.gate([k.cond("v-city", "eq", "izmir")], k.p("ASLA: izmir")),
            k.choice(k.option("Devam et — ğüşıöç İ", "s2", { effects: [k.act("v-city", "set", "Çeşme")] })),
          ],
        },
        { id: "s2", title: "Son 🌙", blocks: [k.p("Çeşme'de akşam.")] },
      ],
    }),
    scripts: { "13-unicode": [0] },
  };
});

story("14-stress-300", () => {
  const { project, script } = makeStressStory();
  return { project, scripts: { "14-stress-300": script } };
});

/* ── E3.3: four dialogue rules no golden could see ───────────────────
   G1.2 broke the Godot runner 24 times, one branch at a time; four of the
   breaks stayed 20/20 green, in the reference too. Each story below exists
   to see exactly one of them (README, "Which script checks which rule").
   A fifth (a leaving line shows no reply) cannot be reached through a file
   the app writes: the exporter never puts a reply on a leaving line, which
   tests/engine-export.spec.mjs checks. */

story("15-stay-runs-out", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-15",
      name: "15 Stay Lines Run Out",
      entities: [TOM],
      scenes: [
        {
          id: "s1",
          title: "The Bench",
          blocks: [
            k.p("STAY-OPENS"),
            // Two lines that both STAY: no line ends the conversation, so
            // only running out of lines can close it.
            k.dialogue(
              k.line("First question.", { reply: "First answer.", replySpeaker: "e-tom" }),
              k.line("Second question.", { reply: "Second answer.", replySpeaker: "e-tom" }),
            ),
            k.p("STAY-BELOW"),
          ],
        },
      ],
    }),
    // Both lines: the conversation closes, the line below shows, the end.
    scripts: { "15-stay-runs-out": [0, 0] },
  };
});

story("16-empty-when-reached", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-16",
      name: "16 Empty When Reached",
      variables: [{ id: "v-never", name: "never", displayName: "Never", type: "boolean", defaultValue: false }],
      scenes: [
        {
          id: "s1",
          title: "The Empty Table",
          blocks: [
            k.p("EMPTY-OPENS"),
            // The only line hides: nothing to offer the moment the walk
            // arrives, so the conversation closes there and holds nothing.
            k.dialogue(k.line("Never offered.", { reply: "Never heard.", when: [k.cond("v-never", "eq", true)], unmet: "hide" })),
            k.p("EMPTY-BELOW"),
          ],
        },
      ],
    }),
    // Nothing to pick: the whole scene, then the end.
    scripts: { "16-empty-when-reached": [] },
  };
});

story("17-closed-stays-closed", () => {
  const k = storyKit();
  return {
    project: k.project({
      id: "conformance-17",
      name: "17 Closed Stays Closed",
      entities: [ADA],
      scenes: [
        {
          id: "s1",
          title: "The Loop",
          blocks: [
            k.p("LOOP-OPENS"),
            k.dialogue(
              k.line("Goodbye for now.", { reply: "Until next time.", replySpeaker: "e-ada", after: "end" }),
              // Never said: if the conversation came back after the loop,
              // this line would be on offer again.
              k.line("One more thing.", { reply: "Later.", replySpeaker: "e-ada" }),
            ),
            k.p("LOOP-BELOW"),
            k.choice(k.option("Again.", "s1"), k.option("Out.", "s2")),
          ],
        },
        { id: "s2", title: "Outside the Loop", blocks: [k.p("The loop is behind you.")] },
      ],
    }),
    // end the conversation → loop (a new walk, the same visit: it stays
    // closed, only the choice is offered) → loop again → out.
    // The save and load (G2) come after the conversation closed and before
    // the self-loop: a load that forgot it was closed re-offers it there.
    scripts: { "17-closed-stays-closed": [0, "save", "load", 0, 0, 1] },
  };
});

story("18-effects-before-close", () => {
  const k = storyKit();
  const asked = (value) => [k.cond("v-asked", "eq", value)];
  return {
    project: k.project({
      id: "conformance-18",
      name: "18 Effects Before Closing",
      variables: [{ id: "v-asked", name: "asked", displayName: "Asked", type: "boolean", defaultValue: false }],
      scenes: [
        {
          id: "s1",
          title: "The Question",
          blocks: [
            k.p("ASK-OPENS"),
            k.dialogue(
              // A STAY line whose effect hides the only other line: the
              // conversation closes only if the effect lands before the
              // runtime asks whether anything is left to offer.
              k.line("Ask it.", { reply: "Asked.", effects: [k.act("v-asked", "set", true)] }),
              k.line("Not yet asked.", { reply: "Unused.", when: asked(false), unmet: "hide" }),
            ),
            // Asked when the walk reaches it, after the effect.
            k.gate(asked(true), k.p("ASKED-SHOWS")),
            k.p("ASK-BELOW"),
          ],
        },
      ],
    }),
    scripts: { "18-effects-before-close": [0] },
  };
});

/* ── write (or check) ───────────────────────────────────────────── */

const app = await loadApp();
const files = new Map();
for (const { name, make } of STORIES) {
  const { project, scripts } = make();
  const normal = app.normalizeProject(project);
  files.set(join(storiesDir, `${name}.scriare`), JSON.stringify(normal, null, 2) + "\n");
  files.set(join(storiesDir, `${name}.scriare-engine`), app.serializeEngineStory(app.buildEngineStory(normal)));
  for (const [scriptName, steps] of Object.entries(scripts)) {
    files.set(join(scriptsDir, `${scriptName}.json`), JSON.stringify({ story: name, steps }) + "\n");
  }
}

if (CHECK) {
  const differ = [];
  for (const [path, text] of files) {
    const onDisk = existsSync(path) ? await readFile(path, "utf-8") : null;
    if (onDisk !== text) differ.push(path.replace(root + "/", ""));
  }
  for (const dir of [storiesDir, scriptsDir]) {
    for (const f of existsSync(dir) ? await readdir(dir) : []) {
      if (!files.has(join(dir, f))) differ.push(`${join(dir, f).replace(root + "/", "")} (not generated)`);
    }
  }
  if (differ.length) {
    console.log(`${differ.length} file(s) differ from what the generator makes:\n  ${differ.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`all ${files.size} files match the generator`);
} else {
  await mkdir(storiesDir, { recursive: true });
  await mkdir(scriptsDir, { recursive: true });
  for (const [path, text] of files) await writeFile(path, text);
  console.log(`wrote ${files.size} files: ${STORIES.length} stories, their engine files, and scripts`);
}
