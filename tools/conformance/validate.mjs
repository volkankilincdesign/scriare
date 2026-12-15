#!/usr/bin/env node
/**
 * Checks a Scriare engine file against the format (E1, 16 Dec 2026).
 *
 *   node tools/conformance/validate.mjs <file.scriare-engine> [more files...]
 *   node tools/conformance/validate.mjs --self-test
 *
 * Two layers, because one cannot do the other's job:
 *
 *   1. The JSON Schema (docs/engine-format.schema.json, draft 2020-12),
 *      through ajv. Shapes, types, enums, which fields go together.
 *
 *   2. The REFERENCE checks a schema cannot express: startScene and every
 *      target name a scene in the file; every speaker is a character in the
 *      file, "@player" or null; every condition and effect names a declared
 *      variable (a condition may also hold null, for a deleted one); each
 *      comparator, operation and value fits its variable's type; ids and
 *      Keys are unique. These are the mistakes an exporter actually makes,
 *      so they get the same weight as the schema.
 *
 * Every problem is printed with one of the error codes from
 * docs/engine-format.md §6.6, so a runtime's load errors and this tool's
 * speak the same language. Exit 0 when every file passes, 1 otherwise.
 *
 * --self-test is the negative control, and the reason this tool can be
 * trusted. It validates the worked examples (must pass), then breaks them
 * in memory in each of the ways listed in BREAKS below and checks that
 * every break is rejected WITH THE EXPECTED CODE. A break that passes is a
 * finding about this validator, not about the example.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const SCHEMA_PATH = path.join(ROOT, "docs", "engine-format.schema.json");
const EXAMPLES_DIR = path.join(ROOT, "docs", "engine-format-examples");

const KNOWN_KINDS = new Set(["line", "conditional", "choice", "dialogue"]);
const COMPARATORS = {
  number: new Set(["eq", "neq", "gt", "gte", "lt", "lte"]),
  boolean: new Set(["eq", "neq"]),
  string: new Set(["eq", "neq"]),
};
const OPERATIONS = {
  number: new Set(["set", "add", "subtract"]),
  boolean: new Set(["set", "toggle"]),
  string: new Set(["set"]),
};

const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false, strictTypes: false });
const validateSchema = ajv.compile(JSON.parse(fs.readFileSync(SCHEMA_PATH, "utf8")));

/** Validates parsed or raw input. Returns a list of { code, message }. */
export function validate(input) {
  const problems = [];
  const add = (code, message) => problems.push({ code, message });

  let story = input;
  if (typeof input === "string") {
    if (input.trim().length === 0) return [{ code: "empty", message: "the file is empty" }];
    try {
      story = JSON.parse(input);
    } catch (error) {
      return [{ code: "parse_error", message: `not valid JSON: ${error.message}` }];
    }
  }
  if (!story || typeof story !== "object" || Array.isArray(story)) {
    return [{ code: "bad_format", message: "the top level is not a JSON object" }];
  }

  // The header first, and on its own: a file in another format, or another
  // formatVersion, should be told THAT, not handed a hundred schema errors
  // that are all consequences of it.
  if (story.format !== "scriare-engine") {
    return [{ code: "bad_format", message: `format is ${JSON.stringify(story.format)}, expected "scriare-engine"` }];
  }
  if (story.formatVersion !== 1) {
    return [{
      code: "unsupported_version",
      message: `formatVersion ${JSON.stringify(story.formatVersion)} is not one this validator reads (it reads 1)`,
    }];
  }

  // Unknown step kinds, named, before the schema: the schema would only say
  // "must be equal to one of the allowed values", and the contract is that
  // the message names the kind and the feature level that introduced it.
  walkSteps(story, (step, where) => {
    if (step && typeof step === "object" && !KNOWN_KINDS.has(step.kind)) {
      const needs = step.requires !== undefined ? `feature level ${step.requires}` : "a newer feature level";
      add("unknown_step", `${where}: step kind ${JSON.stringify(step.kind)} needs a runtime that reads ${needs}; this validator reads 1`);
    }
  });
  if (problems.length > 0) return problems;

  if (!validateSchema(story)) {
    for (const error of validateSchema.errors ?? []) {
      add("schema", `${error.instancePath || "(top level)"} ${error.message}${error.params?.allowedValues ? ` ${JSON.stringify(error.params.allowedValues)}` : ""}`);
    }
    // References are meaningless on a file of the wrong shape.
    return problems;
  }

  referenceChecks(story, add);
  return problems;
}

/** Calls visit(step, where) for every step at every depth. */
function walkSteps(story, visit) {
  const scenes = Array.isArray(story.scenes) ? story.scenes : [];
  scenes.forEach((scene, s) => {
    (function walk(steps, where) {
      if (!Array.isArray(steps)) return;
      steps.forEach((step, i) => {
        const here = `${where}/steps/${i}`;
        visit(step, here);
        if (step && step.kind === "conditional") walk(step.steps, here);
      });
    })(scene?.steps, `/scenes/${s}`);
  });
}

function referenceChecks(story, add) {
  const scenes = new Set();
  const variables = new Map();
  const characters = new Set();
  const keys = new Map();

  const unique = (set, id, what, where) => {
    if (set.has(id)) add("duplicate", `${where}: ${what} id ${JSON.stringify(id)} is used twice`);
    set.add(id);
  };
  const keyOnce = (key, where) => {
    if (key === null) return;
    if (keys.has(key)) add("duplicate", `${where}: Key ${JSON.stringify(key)} is already used at ${keys.get(key)}`);
    else keys.set(key, where);
  };

  story.scenes.forEach((scene, i) => unique(scenes, scene.id, "scene", `/scenes/${i}`));
  story.variables.forEach((v, i) => {
    if (variables.has(v.id)) add("duplicate", `/variables/${i}: variable id ${JSON.stringify(v.id)} is used twice`);
    variables.set(v.id, v);
    keyOnce(v.displayKey, `/variables/${i}/displayKey`);
  });
  story.characters.forEach((c, i) => unique(characters, c.id, "character", `/characters/${i}`));

  if (!scenes.has(story.startScene)) {
    add("missing_target", `/startScene: ${JSON.stringify(story.startScene)} is not a scene in this file`);
  }

  const target = (id, where) => {
    if (!scenes.has(id)) add("missing_target", `${where}: ${JSON.stringify(id)} is not a scene in this file`);
  };
  const speaker = (id, where) => {
    if (id === null || id === "@player") return;
    if (!characters.has(id)) add("missing_target", `${where}: speaker ${JSON.stringify(id)} is not a character in this file`);
  };
  const typed = (variable, value, where) => {
    if (typeof value !== variable.type) {
      add("type", `${where}: ${JSON.stringify(value)} is not a ${variable.type}, the type of variable ${JSON.stringify(variable.id)}`);
    }
  };
  const conditions = (list, where) =>
    list.forEach((c, i) => {
      const at = `${where}/${i}`;
      if (c.variable === null) return; // a deleted variable: always false, by the spec
      const variable = variables.get(c.variable);
      if (!variable) return add("missing_target", `${at}/variable: ${JSON.stringify(c.variable)} is not a variable in this file`);
      if (!COMPARATORS[variable.type].has(c.compare)) {
        add("type", `${at}/compare: ${c.compare} is not offered for a ${variable.type} (the exporter must normalise it)`);
      }
      typed(variable, c.value, `${at}/value`);
    });
  const effects = (list, where) =>
    list.forEach((e, i) => {
      const at = `${where}/${i}`;
      const variable = variables.get(e.variable);
      if (!variable) return add("missing_target", `${at}/variable: ${JSON.stringify(e.variable)} is not a variable in this file`);
      if (!OPERATIONS[variable.type].has(e.op)) {
        add("type", `${at}/op: ${e.op} is not offered for a ${variable.type} (the exporter must normalise it)`);
      }
      if (e.op !== "toggle") typed(variable, e.value, `${at}/value`);
    });

  story.scenes.forEach((scene, s) => keyOnce(scene.key, `/scenes/${s}/key`));
  walkSteps(story, (step, where) => {
    if (step.kind === "line") {
      keyOnce(step.key, `${where}/key`);
      speaker(step.speaker, `${where}/speaker`);
    } else if (step.kind === "conditional") {
      conditions(step.when, `${where}/when`);
    } else if (step.kind === "choice") {
      step.options.forEach((o, i) => {
        const at = `${where}/options/${i}`;
        keyOnce(o.key, `${at}/key`);
        speaker(o.speaker, `${at}/speaker`);
        target(o.target, `${at}/target`);
        conditions(o.when, `${at}/when`);
        effects(o.effects, `${at}/effects`);
        keyOnce(o.lockReason?.key ?? null, `${at}/lockReason/key`);
      });
    } else if (step.kind === "dialogue") {
      step.lines.forEach((l, i) => {
        const at = `${where}/lines/${i}`;
        keyOnce(l.key, `${at}/key`);
        speaker(l.speaker, `${at}/speaker`);
        if (l.reply) {
          keyOnce(l.reply.key, `${at}/reply/key`);
          speaker(l.reply.speaker, `${at}/reply/speaker`);
        }
        if (l.target !== null) target(l.target, `${at}/target`);
        conditions(l.when, `${at}/when`);
        effects(l.effects, `${at}/effects`);
        keyOnce(l.lockReason?.key ?? null, `${at}/lockReason/key`);
      });
    }
  });
}

/* ── self-test ───────────────────────────────────────────────────────── */

const clone = (value) => JSON.parse(JSON.stringify(value));
const firstOption = (s) => s.scenes[0].steps.find((x) => x.kind === "choice").options[0];
const firstDialogueLine = (s) => s.scenes[0].steps.find((x) => x.kind === "dialogue").lines[0];

/**
 * Each break is one mistake a real exporter or a hand edit could make,
 * paired with the code a runtime must answer it with. `example` names the
 * file it applies to.
 */
const BREAKS = [
  { name: "missing startScene", example: "branch", code: "schema", apply: (s) => { delete s.startScene; } },
  { name: "startScene names no scene", example: "branch", code: "missing_target", apply: (s) => { s.startScene = "nowhere"; } },
  { name: "wrong format", example: "branch", code: "bad_format", apply: (s) => { s.format = "scriare"; } },
  { name: "formatVersion 99", example: "branch", code: "unsupported_version", apply: (s) => { s.formatVersion = 99; } },
  { name: "unknown step kind", example: "branch", code: "unknown_step", apply: (s) => { s.scenes[0].steps.push({ kind: "portrait", requires: 2 }); } },
  { name: "option target missing", example: "branch", code: "missing_target", apply: (s) => { firstOption(s).target = "sc9"; } },
  { name: "condition on undeclared variable", example: "branch", code: "missing_target", apply: (s) => { firstOption(s).when[0].variable = "v9"; } },
  { name: "comparator not offered for the type", example: "branch", code: "type", apply: (s) => { firstOption(s).when[0].compare = "gt"; } },
  { name: "condition value of the wrong type", example: "branch", code: "type", apply: (s) => { firstOption(s).when[0].value = "true"; } },
  { name: "lockReason on a hidden option", example: "branch", code: "schema", apply: (s) => { firstOption(s).whenUnmet = "hide"; } },
  { name: "markup is not plain text: empty line text", example: "branch", code: "schema", apply: (s) => { s.scenes[0].steps[0].text = ""; } },
  { name: "duplicate Key", example: "branch", code: "duplicate", apply: (s) => { s.scenes[1].steps[0].key = s.scenes[0].steps[0].key; } },
  { name: "speaker names no character", example: "dialogue", code: "missing_target", apply: (s) => { firstDialogueLine(s).reply.speaker = "ch9"; } },
  { name: "reply on a leaving line", example: "dialogue", code: "schema", apply: (s) => { firstDialogueLine(s).after = "leave"; } },
  { name: "target on a staying line", example: "dialogue", code: "schema", apply: (s) => { firstDialogueLine(s).target = "sc1"; } },
  { name: "toggle on a number", example: "dialogue", code: "type", apply: (s) => { s.scenes[0].steps[1].lines[1].effects[0] = { variable: "v1", op: "toggle" }; } },
  { name: "choice inside a conditional", example: "branch", code: "schema", apply: (s) => {
      const choice = s.scenes[0].steps.pop();
      s.scenes[0].steps.push({ kind: "conditional", when: clone(choice.options[0].when), steps: [choice] });
    } },
  { name: "malformed JSON", example: "branch", code: "parse_error", raw: (text) => text.slice(0, -20) },
  { name: "empty file", example: "branch", code: "empty", raw: () => "" },
];

function selfTest() {
  const examples = {};
  let failed = 0;
  for (const file of fs.readdirSync(EXAMPLES_DIR).filter((f) => f.endsWith(".scriare-engine")).sort()) {
    const text = fs.readFileSync(path.join(EXAMPLES_DIR, file), "utf8");
    const problems = validate(text);
    examples[file.replace(/\.scriare-engine$/, "")] = text;
    if (problems.length === 0) console.log(`  PASS  example ${file} is valid`);
    else {
      failed += 1;
      console.log(`  FAIL  example ${file} should be valid:`);
      for (const p of problems) console.log(`          [${p.code}] ${p.message}`);
    }
  }
  for (const want of ["branch", "dialogue"]) {
    if (!examples[want]) { failed += 1; console.log(`  FAIL  example ${want}.scriare-engine is missing`); }
  }

  for (const brk of BREAKS) {
    const text = examples[brk.example];
    if (!text) continue;
    let input;
    if (brk.raw) input = brk.raw(text);
    else {
      input = JSON.parse(text);
      brk.apply(input);
    }
    const problems = validate(input);
    const codes = problems.map((p) => p.code);
    if (codes.includes(brk.code)) {
      console.log(`  PASS  rejects ${brk.name} [${brk.code}]`);
    } else {
      failed += 1;
      console.log(`  FAIL  ${brk.name} should be rejected with [${brk.code}], got ${codes.length ? codes.join(", ") : "nothing (it passed)"}`);
    }
  }
  console.log(failed === 0 ? `\nself-test: all ${BREAKS.length} breaks rejected, examples valid` : `\nself-test: ${failed} failure(s)`);
  return failed === 0;
}

/* ── command line ────────────────────────────────────────────────────── */

// Only when run as a command. E2.1's spec imports `validate` from this file,
// and a module that read the importer's argv and called process.exit would
// end the test run the moment it was imported.
const invokedDirectly =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const args = invokedDirectly ? process.argv.slice(2) : null;
if (args !== null) main(args);

function main(args) {
  if (args.length === 0) {
    console.error("usage: node tools/conformance/validate.mjs <file.scriare-engine>... | --self-test");
    process.exit(2);
  }
  if (args[0] === "--self-test") {
    process.exit(selfTest() ? 0 : 1);
  }
  let ok = true;
  for (const file of args) {
    const problems = validate(fs.readFileSync(file, "utf8"));
    if (problems.length === 0) console.log(`valid    ${file}`);
    else {
      ok = false;
      console.log(`INVALID  ${file}`);
      for (const p of problems) console.log(`  [${p.code}] ${p.message}`);
    }
  }
  process.exit(ok ? 0 : 1);
}
