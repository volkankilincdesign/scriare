#!/usr/bin/env node
/**
 * Negative controls for the conformance runtimes (E3.2).
 *
 *   node tools/conformance/runtime-controls.mjs --runtime reference
 *   node tools/conformance/runtime-controls.mjs --runtime reference --restore
 *   NAME=spent node tools/conformance/runtime-controls.mjs --runtime reference
 *
 * The question every green check has to answer: would it have gone red?
 * Each control breaks ONE rule of docs/engine-format.md §6 in a runtime's
 * source, runs `node conformance/check.mjs --runtime <name>` against the
 * goldens, and reports whether it failed. A control the check survives is
 * a finding about the goldens (no script exercises that rule), and the
 * scripts are what get extended.
 *
 * The same shape as tests/negative-controls.mjs, which owns the app's
 * controls: a pre-flight that refuses to start while a previous run left
 * a sabotage in place (and `--restore` to put it back), the source put
 * back after every control, a crash included. G1.3 adds a `godot` table
 * and U1.2 a `unity-core` table here; one runner, one rule per row.
 */
import { readFile, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const engine = (p) => join(root, "src/shared/engine", p);

const TABLES = {
  reference: [
    {
      name: "said is spent: a said line offered again",
      file: engine("runner.ts"),
      from: "      if (this.said.has(line.key) && !line.repeatable) continue;\n",
      to: "      if (false) continue;\n",
    },
    {
      name: "repeatable ignored: a repeatable line spent like any other",
      file: engine("runner.ts"),
      from: "      if (this.said.has(line.key) && !line.repeatable) continue;\n",
      to: "      if (this.said.has(line.key)) continue;\n",
    },
    {
      name: "the page waits: lines below an open conversation shown",
      file: engine("runner.ts"),
      from: "        this.at = i;\n        return;\n",
      to: "        this.at = i;\n        for (let k = i + 1; k < steps.length; k++) if (steps[k].kind === \"line\") this.pending.push(String(k));\n        return;\n",
    },
    {
      name: "a conversation remembered between visits",
      file: engine("runner.ts"),
      from: "    if (fresh || !this.scene || scene.id !== this.scene.id) {\n",
      to: "    if (fresh || !this.scene) {\n",
    },
    {
      name: "lock treated as hide",
      file: engine("runner.ts"),
      from: "          if (!passes && option.whenUnmet !== \"lock\") return; // HIDE\n",
      to: "          if (!passes) return; // HIDE\n",
    },
    {
      name: "NOT ignored",
      file: engine("conditions.ts"),
      from: "  return condition.not ? !result : result;\n",
      to: "  return result;\n",
    },
    {
      name: "one comparator off by one (gte as gt)",
      file: engine("conditions.ts"),
      from: "      case \"gte\": result = x >= y; break;\n",
      to: "      case \"gte\": result = x > y; break;\n",
    },
    {
      name: "add applied as set",
      file: engine("effects.ts"),
      from: "    if (effect.op === \"add\") return now + operand;\n",
      to: "    if (effect.op === \"add\") return operand;\n",
    },
    {
      name: "an ending not detected",
      file: engine("runner.ts"),
      from: "    if (!waiting && !this.scene.steps.some((s) => s.kind === \"choice\")) return \"ending\";\n",
      to: "    if (false) return \"ending\";\n",
    },
  ],
};

const argv = process.argv.slice(2);
const at = argv.indexOf("--runtime");
const runtime = at >= 0 ? argv[at + 1] : "reference";
const CONTROLS = TABLES[runtime];
if (!CONTROLS) {
  console.error(`No controls for --runtime ${runtime}. Tables: ${Object.keys(TABLES).join(", ")}.`);
  process.exit(2);
}
const named = process.env.NAME?.toLowerCase()
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const selected = CONTROLS.filter((c) => !named?.length || named.some((n) => c.name.toLowerCase().includes(n)));

async function rebuild() {
  if (runtime !== "reference") return;
  const cli = await import(pathToFileURL(join(root, "conformance/reference-cli.mjs")).href);
  await cli.ensureReference({ force: true });
}

function check() {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [join(root, "conformance/check.mjs"), "--runtime", runtime, "--quiet"],
      { cwd: root, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout) => resolve({ red: Boolean(error), out: stdout.trim().split("\n").pop() }),
    );
  });
}

/* ── pre-flight: never start on a source a previous run left broken ── */

{
  const sabotaged = [];
  for (const c of CONTROLS) {
    const text = await readFile(c.file, "utf8");
    if (!text.includes(c.from) && text.includes(c.to)) sabotaged.push(c);
    else if (!text.includes(c.from)) console.log(`?  stale control (neither its before nor its after is there): ${c.name}`);
  }
  if (argv.includes("--restore")) {
    for (const c of sabotaged) {
      await writeFile(c.file, (await readFile(c.file, "utf8")).replace(c.to, c.from), "utf8");
      console.log(`↺  restored: ${c.name}`);
    }
    await rebuild();
    console.log(sabotaged.length ? `${sabotaged.length} restored.` : "Nothing was left sabotaged.");
    process.exit(0);
  }
  if (sabotaged.length) {
    for (const c of sabotaged) console.log(`!  STILL SABOTAGED: ${c.name}`);
    console.log(`Run \`node tools/conformance/runtime-controls.mjs --runtime ${runtime} --restore\` first.`);
    process.exit(2);
  }
}

const baseline = await check();
if (baseline.red) {
  console.log(`The check is red before any sabotage (${baseline.out}); fix that first.`);
  process.exit(2);
}

let caught = 0;
for (const c of selected) {
  const original = await readFile(c.file, "utf8");
  if (!original.includes(c.from)) {
    console.log(`?  COULD NOT APPLY: ${c.name}`);
    continue;
  }
  let result;
  try {
    await writeFile(c.file, original.replace(c.from, c.to), "utf8");
    await rebuild();
    result = await check();
  } finally {
    await writeFile(c.file, original, "utf8");
  }
  if (result.red) caught++;
  console.log(`${result.red ? "✓ CAUGHT    " : "✗ NOT CAUGHT"}  ${c.name}  — ${result.out}`);
}
await rebuild();

const after = await check();
console.log(`\n${caught}/${selected.length} controls went red; restored, the check is ${after.red ? "RED (!)" : "green again"}.`);
process.exit(caught === selected.length && !after.red ? 0 : 1);
