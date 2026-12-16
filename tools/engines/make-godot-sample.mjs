#!/usr/bin/env node
/**
 * Writes the story Scriare for Godot's sample plays (G3.2).
 *
 *   node tools/engines/make-godot-sample.mjs           → writes engines/godot/sample/stories/
 *   node tools/engines/make-godot-sample.mjs --check   → exits 1 if what is on disk differs
 *
 * Two files, the same pair the conformance stories have:
 *
 *   sample.scriare         the editor document: open it in Scriare, change
 *                          it, export it over the engine file (W-G3 step 5)
 *   sample.scriare-engine  what Scriare's Engine tab makes of it
 *
 * THE APP'S OWN CODE DOES THE WORK, as for the conformance stories: the
 * story goes through `normalizeProject`, and its engine file is
 * `serializeEngineStory(buildEngineStory())`, bundled by app-bundle.mjs.
 * Built without an app version (`generator: "Scriare"`) and from a fixed
 * clock and counter ids, so two runs are byte-identical.
 *
 * A PLACEHOLDER, not the demo story. The demo story is Volkan's to write
 * (engine/plan.md §7.4); swapping it in is one export over
 * sample.scriare-engine. This one is small, plain, and shows every thing
 * the dialogue box draws: narration, a named speaker, the player, a
 * conversation with replies, a long reply that wraps, Turkish letters on a
 * sign, a locked option with a written reason and one with the built
 * sentence, and three endings. No Turkish names (his rule); the Turkish is
 * the sign's text.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { storyKit } from "../conformance/story-kit.mjs";
import { loadApp } from "../conformance/app-bundle.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const outDir = join(root, "engines/godot/sample/stories");
const CHECK = process.argv.includes("--check");

const MARA = { id: "e-mara", kind: "character", name: "Mara", aliases: [], content: { type: "doc", content: [] } };

function sample() {
  const k = storyKit();
  const ASKED = "v-asked";
  const TICKET = "v-ticket";
  const mara = { replySpeaker: MARA.id };
  return k.project({
    id: "godot-sample",
    name: "The Last Train",
    entities: [MARA],
    variables: [
      { id: ASKED, name: "asked_about_trains", displayName: "Asked about trains", type: "boolean", defaultValue: false },
      { id: TICKET, name: "has_ticket", displayName: "A ticket", type: "boolean", defaultValue: false },
    ],
    scenes: [
      {
        id: "platform",
        title: "The platform",
        blocks: [
          k.p("The last train left an hour ago. The platform lamps hum, and the timetable has nothing more to say."),
          k.p("A sign over the timetable, in two languages: “Son tren 23.40 · İyi yolculuklar, güle güle.” Under it, smaller: Last train 23.40, have a good journey."),
          k.p("You're late. Everyone's late tonight.", { speaker: MARA.id }),
          k.dialogue(
            k.line("Is there another train tonight?", {
              ...mara,
              reply:
                "The night train, if it stops. It doesn't always. Wait at the far end where the lamp still works, and wave at the driver when you see the lights; they like being asked, and on a night like this they sometimes listen.",
              effects: [k.act(ASKED, "set", true)],
            }),
            k.line("Can I wait in the office?", { ...mara, reply: "Office is closed. The bench is free.", repeatable: true }),
            k.line("Thanks. That's all.", { ...mara, reply: "Mind the gap.", after: "end" }),
          ),
          k.p("She goes back to her lamp."),
          k.choice(
            k.option("Wait for the night train", "night-train", {
              when: [k.cond(ASKED, "eq", true)],
              unmet: "lock",
              reason: "Ask Mara about trains first.",
            }),
            // No written reason: the reader gets the sentence Scriare builds.
            k.option("Show Mara your ticket", "stamped", { when: [k.cond(TICKET, "eq", true)], unmet: "lock" }),
            k.option("Check your coat pockets", "pockets", { when: [k.cond(TICKET, "eq", false)], unmet: "hide" }),
            k.option("Walk into town", "town"),
          ),
        ],
      },
      {
        id: "pockets",
        title: "Your pockets",
        blocks: [
          k.p("Keys, a receipt, and a crumpled ticket you forgot you bought."),
          k.choice(k.option("Back to the platform", "platform", { effects: [k.act(TICKET, "set", true)] })),
        ],
      },
      {
        id: "night-train",
        title: "The night train",
        blocks: [
          k.p("Headlights, at last, low on the rails. You wave, and the train slows."),
          k.p("The doors open on an empty carriage, warm and lit."),
        ],
      },
      {
        id: "stamped",
        title: "A stamped ticket",
        blocks: [
          k.p("This is for yesterday.", { speaker: MARA.id }),
          k.p("She stamps it anyway, and points you at the bench."),
        ],
      },
      {
        id: "town",
        title: "Into town",
        blocks: [k.p("The road is longer in the dark. One window is still lit above the bakery.")],
      },
    ],
  });
}

const app = await loadApp(join(root, "conformance/.build/godot-sample"));
const project = app.normalizeProject({ ...sample(), author: "Scriare" });
const files = new Map([
  [join(outDir, "sample.scriare"), JSON.stringify(project, null, 2) + "\n"],
  [join(outDir, "sample.scriare-engine"), app.serializeEngineStory(app.buildEngineStory(project))],
]);

if (CHECK) {
  const differ = [];
  for (const [path, text] of files) {
    if (!existsSync(path) || (await readFile(path, "utf-8")) !== text) differ.push(path.replace(root + "/", ""));
  }
  if (differ.length) {
    console.log(`${differ.length} file(s) differ from what the generator makes:\n  ${differ.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`both sample files match the generator`);
} else {
  await mkdir(outDir, { recursive: true });
  for (const [path, text] of files) await writeFile(path, text);
  console.log(`wrote ${[...files.keys()].map((p) => p.replace(root + "/", "")).join(", ")}`);
}
