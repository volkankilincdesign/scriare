#!/usr/bin/env node
/**
 * Scriare for Godot: no GDScript warnings (G4, from W-G3 finding a).
 *
 *   node engines/godot/tests/lint/test_warnings.mjs
 *   KEEP=1 node engines/godot/tests/lint/test_warnings.mjs   (keep the scratch project)
 *
 * GODOT names the binary when `godot` is not on PATH, as in check.mjs.
 *
 * W-G3 found a warning in the editor's Debugger ("local variable `name` is
 * shadowing a property in Node") that every headless check had missed:
 * headless Godot prints no GDScript warnings, only errors. So this test
 * makes every warning an error, in a SCRATCH copy of the project (the
 * repo's project.godot stays as Godot 4.8 writes it):
 *
 *   1. Ask Godot which warning settings are at "Warn" by default (lint.gd
 *      `list`), so a warning a later Godot adds is covered without editing
 *      this file.
 *   2. Write a scratch project.godot: the repo's own, plus each of those
 *      set to 2 (Error), addons included (`directory_rules`).
 *   3. Copy in addons/, sample/ and tests/ (every .gd the repo ships or
 *      runs), import once (class names), then load every script (lint.gd
 *      `load`). A warning is now a parse error: the script fails to load
 *      and stderr names the file, the line and the warning.
 *
 * Prints one line per script that failed, "N warnings raised to errors",
 * and "N/N scripts load with every warning an error"; exit 0 only when all
 * load and nothing went to stderr. tools/conformance/runtime-controls.mjs
 * (--runtime godot, rows marked `check: "lint"`) puts W-G3's shadowing back
 * and expects red.
 */
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, "../..");
const godot = process.env.GODOT ?? "godot";

/** One Godot run, stopped at 90 s (a hung headless Godot never quits on its own). */
function run(args) {
  return new Promise((resolve) => {
    execFile(godot, args, { maxBuffer: 64 * 1024 * 1024, timeout: 90_000 }, (error, stdout, stderr) => {
      if (error?.killed) console.log(`  Godot did not finish in 90 s and was stopped: godot ${args.join(" ")}`);
      resolve({ error, stdout: String(stdout), stderr: String(stderr).replace(/\x1b\[[0-9;]*m/g, "") });
    });
  });
}

const scratch = await mkdtemp(join(tmpdir(), "scriare-lint-"));
async function copyTree(from, to, keep = () => true) {
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const source = join(from, entry.name);
    const target = join(to, entry.name);
    if (entry.isDirectory()) await copyTree(source, target, keep);
    else if (keep(entry.name)) {
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, await readFile(source));
    }
  }
}

let failed = 0;
try {
  // 1. Which warnings are "Warn" by default: asked in a bare project.
  await writeFile(join(scratch, "project.godot"), "config_version=5\n");
  await copyTree(here, join(scratch, "tests/lint"), (f) => f === "lint.gd");
  const listed = await run(["--headless", "--no-header", "--path", scratch, "--script", "res://tests/lint/lint.gd", "--", "list"]);
  const warnings = listed.stdout.split("\n").map((l) => l.trim()).filter((l) => /^[a-z_]+$/.test(l));
  if (warnings.length < 10) throw new Error(`Godot listed ${warnings.length} warnings; expected dozens.\n${listed.stderr}`);
  console.log(`${warnings.length} warnings raised to errors`);

  // 2. The repo's project.godot, every one of them an error, addons included.
  let settings = await readFile(join(project, "project.godot"), "utf8");
  const raised = [
    'gdscript/warnings/directory_rules={\n"res://addons": 1\n}',
    "gdscript/warnings/untyped_declaration=2",
    ...warnings.map((w) => `gdscript/warnings/${w}=2`),
  ].join("\n");
  settings = settings.replace(/\[debug\][\s\S]*?(?=\n\[|$)/, "").trimEnd();
  settings += `\n\n[debug]\n\n${raised}\n`;
  await writeFile(join(scratch, "project.godot"), settings);

  // 3. Every script the repo ships or runs.
  for (const dir of ["addons", "sample", "tests"]) await copyTree(join(project, dir), join(scratch, dir));
  await run(["--headless", "--path", scratch, "--import"]);
  const loaded = await run(["--headless", "--no-header", "--path", scratch, "--script", "res://tests/lint/lint.gd", "--", "load"]);
  const lines = loaded.stdout.split("\n");
  const total = Number(lines.find((l) => /^\d+ scripts$/.test(l))?.split(" ")[0] ?? 0);
  const bad = lines.filter((l) => l.startsWith("FAILED ")).map((l) => l.slice(7));
  for (const path of bad) console.log(`✗ ${path}`);
  // Each parse error, with the file and line from the "at: GDScript::reload (…)" under it.
  const err = loaded.stderr.split("\n");
  const trouble = [];
  err.forEach((l, i) => {
    const m = l.match(/(?:SCRIPT ERROR|ERROR|WARNING): (?:Parse Error: |Compile Error: )?(.*)/);
    if (!m || /^Failed to load script/.test(m[1])) return;
    const where = err[i + 1]?.match(/GDScript::reload \((res:\/\/[^)]+)\)/)?.[1];
    trouble.push(where ? `${where}: ${m[1]}` : m[1]);
  });
  for (const l of trouble.slice(0, 12)) console.log(`  ${l}`);
  failed = bad.length + (total === 0 ? 1 : 0) + (trouble.length && !bad.length ? 1 : 0);
  console.log(`${total - bad.length}/${total} scripts load with every warning an error`);
} catch (error) {
  console.log(`✗ ${error.message}`);
  failed = 1;
} finally {
  if (process.env.KEEP) console.log(`scratch project kept: ${scratch}`);
  else await rm(scratch, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
