/**
 * A seeded 300-scene story (E3.1; picked up from E0 step 7).
 *
 *   import { makeStressStory } from "./make-stress-story.mjs";
 *   const { project, script } = makeStressStory();
 *
 * Two jobs: conformance story 14, which a runtime must play end to end in
 * good time, and the Auto Layout STRESS fixture that has been missing since
 * the Blue Hour went (OUT=<path> on the command line writes just the
 * project for that).
 *
 * SEEDED, so it is byte-identical every run: a tiny mulberry32, never
 * Math.random. Change SEED and every committed golden for story 14 changes
 * with it.
 *
 * HOW THE SCRIPT IS KNOWN WITHOUT A RUNTIME. The story is built so the
 * scripted path can be written down while it is generated, with no rule
 * evaluated here (that would be a fifth copy of the rules):
 *
 *   - every scene that has a conversation has it FIRST, and its first line
 *     is unconditioned and `end`, so "0" says it and closes it;
 *   - every scene's choice comes after that, and its FIRST option is
 *     unconditioned and leads forward, so "0" takes it;
 *   - the other options and lines carry gates, locks, hides and effects of
 *     every kind, so the runtime still has to evaluate them to build the
 *     offered list, but the path never depends on their answers.
 *
 * Forward only: option 0 of scene i leads to i+1..i+3, so the path ends at
 * one of the last scenes, which have no choice and are endings.
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { storyKit } from "./story-kit.mjs";

export const SEED = 20261216;
const SCENES = 300;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = [
  "lantern", "harbour", "ledger", "rope", "tide", "window", "salt", "engine", "letter", "orchard",
  "bridge", "candle", "map", "storm", "bell", "garden", "stair", "mirror", "field", "clock",
];

export function makeStressStory(seed = SEED) {
  const rand = mulberry32(seed);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const k = storyKit();

  const variables = [
    { id: "v-steps", name: "steps", displayName: "Steps taken", type: "number", defaultValue: 0 },
    { id: "v-luck", name: "luck", type: "number", defaultValue: 3 },
    { id: "v-lamp", name: "lamp", displayName: "The lamp", type: "boolean", defaultValue: false },
    { id: "v-word", name: "word", displayName: "The password", type: "string", defaultValue: "" },
  ];
  const randomCondition = () => {
    const which = int(0, 3);
    if (which === 0) return k.cond("v-steps", pick(["eq", "neq", "gt", "gte", "lt", "lte"]), int(0, 40), rand() < 0.2);
    if (which === 1) return k.cond("v-luck", pick(["gt", "lte", "eq"]), int(0, 6));
    if (which === 2) return k.cond("v-lamp", pick(["eq", "neq"]), rand() < 0.5, rand() < 0.2);
    return k.cond("v-word", "eq", pick(["", "open", "salt"]));
  };
  const randomEffect = () => {
    const which = int(0, 3);
    if (which === 0) return k.act("v-luck", pick(["add", "subtract", "set"]), int(1, 3));
    if (which === 1) return k.act("v-lamp", "toggle");
    if (which === 2) return k.act("v-lamp", "set", rand() < 0.5);
    return k.act("v-word", "set", pick(["open", "salt", "ledger"]));
  };

  const folders = [];
  for (let g = 0; g < 10; g += 1) folders.push({ id: `f-ch${g + 1}`, name: `Chapter ${g + 1}` });

  const scenes = [];
  const script = [];
  let at = 0; // the scene the scripted path is in
  for (let i = 0; i < SCENES; i += 1) {
    const id = `st${String(i + 1).padStart(3, "0")}`;
    const blocks = [];
    const onPath = i === at;
    const last = i >= SCENES - 3;

    if (!last && rand() < 0.35) {
      // A conversation first, so the path can close it with "0".
      const lines = [k.line(`Enough about the ${pick(WORDS)}.`, { after: "end", reply: "Then go." })];
      for (let l = int(1, 3); l > 0; l -= 1) {
        lines.push(
          k.line(`Ask about the ${pick(WORDS)}.`, {
            reply: `It is about the ${pick(WORDS)}.`,
            repeatable: rand() < 0.3,
            when: rand() < 0.5 ? [randomCondition()] : [],
            unmet: rand() < 0.5 ? "lock" : "hide",
            effects: rand() < 0.5 ? [randomEffect()] : [],
          }),
        );
      }
      blocks.push(k.dialogue(...lines));
      if (onPath) script.push(0);
    }

    for (let n = int(1, 3); n > 0; n -= 1) blocks.push(k.p(`The ${pick(WORDS)} and the ${pick(WORDS)}, scene ${i + 1}.`));
    if (rand() < 0.4) blocks.push(k.gate([randomCondition()], k.p(`Only sometimes: the ${pick(WORDS)}.`)));

    if (!last) {
      const ahead = (step) => `st${String(Math.min(i + step, SCENES - 1) + 1).padStart(3, "0")}`;
      const step0 = int(1, 3);
      const options = [k.option(`Go on to the ${pick(WORDS)}.`, ahead(step0), { effects: [k.act("v-steps", "add", 1)] })];
      for (let o = int(0, 2); o > 0; o -= 1) {
        options.push(
          k.option(`Try the ${pick(WORDS)}.`, ahead(int(1, 3)), {
            when: [randomCondition()],
            unmet: rand() < 0.5 ? "lock" : "hide",
            effects: rand() < 0.6 ? [randomEffect()] : [],
          }),
        );
      }
      blocks.push(k.choice(...options));
      if (onPath) {
        script.push(0);
        at = Math.min(i + step0, SCENES - 1);
      }
    }

    scenes.push({ id, title: `Scene ${i + 1}`, blocks, group: folders[Math.floor(i / 30)].id });
  }

  const project = k.project({
    id: "conformance-14",
    name: "14 Stress 300",
    scenes,
    variables,
    folders,
  });
  return { project, script };
}

// `OUT=<path> node tools/conformance/make-stress-story.mjs` — just the project,
// for the Auto Layout STRESS fixture. (The conformance copy, normalised and
// with its engine file, is written by make-stories.mjs.)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = process.env.OUT;
  if (!out) {
    console.log("OUT=<path.scriare> node tools/conformance/make-stress-story.mjs");
    process.exit(1);
  }
  await writeFile(out, JSON.stringify(makeStressStory().project, null, 2) + "\n");
  console.log(`wrote ${out}`);
}
