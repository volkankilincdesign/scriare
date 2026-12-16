#!/usr/bin/env node
/**
 * Scriare for Godot: the importer test (G3.1).
 *
 *   node engines/godot/tests/import/test_import.mjs
 *   KEEP=1 node engines/godot/tests/import/test_import.mjs   (keep the scratch project)
 *
 * GODOT names the binary when `godot` is not on PATH, as in check.mjs.
 *
 * What a writer does, done headless. A scratch project is built the way a
 * game would hold the addon: `addons/scriare/` copied in (from this repo,
 * so a sabotaged importer is what gets tested), the plugin enabled, every
 * conformance story in `stories/` and every broken-file fixture in
 * `errors/`. Then Godot's own importer runs (`--import`), and a probe
 * script (probe.gd) loads the results as a game would.
 *
 *   1. Import. Every file becomes a ScriareStoryResource. The Output names
 *      each broken fixture with its code and a sentence naming the problem
 *      (conformance/errors/expected.json), and nothing else. All 24
 *      conformance scripts, played from the imported resources through
 *      ScriareStory.from_resource, equal the goldens byte for byte. A
 *      broken file's resource refuses with the file's own code and
 *      sentence. Two stories made from one resource do not share data.
 *   2. Re-import. A story exported again (new title), a broken file fixed,
 *      a good file broken: `--import` again re-imports exactly those three,
 *      the changed story shows its new title, the fixed one plays, and the
 *      newly broken one refuses instead of playing the old story. (Godot
 *      never retries an import that FAILED, which is why a broken file is
 *      imported as a resource carrying its problem: see the importer.)
 *   3. The exported game. The raw file is removed, as an export leaves it
 *      out: ScriareStory.load_from_file still reads the story, from the
 *      imported resource.
 *
 * The scratch project is strict like the repo's own (untyped declarations
 * are errors, addons included), so the importer is also compile-checked
 * here: check.mjs's runs never load it.
 *
 * Prints one line per check and "N/N import checks passed"; exit 0 only
 * when all pass. tools/conformance/runtime-controls.mjs (--runtime godot,
 * the rows marked `check: "import"`) breaks the importer and expects red.
 */
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, "../..");
const root = join(project, "../..");
const conformance = join(root, "conformance");
const godot = process.env.GODOT ?? "godot";

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * One Godot run. Each takes a few seconds; 90 s means it hung (a SceneTree
 * script that hits an error before quit() leaves headless Godot running
 * forever), which is reported as such rather than waited out.
 */
function run(args) {
  return new Promise((resolve) => {
    execFile(godot, args, { maxBuffer: 64 * 1024 * 1024, timeout: 90_000 }, (error, stdout, stderr) => {
      if (error?.killed) console.log(`  Godot did not finish in 90 s and was stopped: godot ${args.join(" ")}`);
      resolve({ error, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}
const plain = (text) => text.replace(/\x1b\[[0-9;]*m/g, "");
/** Script trouble anywhere in a Godot run: a parse error, a script that failed to load. */
const scriptTrouble = (stderr) => /SCRIPT ERROR|Parse Error|Failed to load script|Failed to instantiate/.test(stderr);

/* ── the scratch project ─────────────────────────────────────────────── */

const scratch = await mkdtemp(join(tmpdir(), "scriare-import-"));
const at = (res) => join(scratch, res.replace(/^res:\/\//, ""));

/** Copy a file by contents (so a read-only source gives a writable copy). */
async function copy(from, toRes) {
  await mkdir(dirname(at(toRes)), { recursive: true });
  await writeFile(at(toRes), await readFile(from));
}
async function copyTree(from, toRes) {
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    if (entry.isDirectory()) await copyTree(source, `${toRes}/${entry.name}`);
    else await copy(source, `${toRes}/${entry.name}`);
  }
}

await writeFile(
  join(scratch, "project.godot"),
  [
    "; Scratch project for engines/godot/tests/import/test_import.mjs.",
    "config_version=5",
    "",
    "[application]",
    "",
    'config/name="Scriare import test"',
    "",
    "[debug]",
    "",
    "gdscript/warnings/untyped_declaration=2",
    'gdscript/warnings/directory_rules={\n"res://addons": 1\n}',
    "",
    "[editor_plugins]",
    "",
    'enabled=PackedStringArray("res://addons/scriare/plugin.cfg")',
    "",
  ].join("\n"),
);
await copyTree(join(project, "addons/scriare"), "res://addons/scriare");
for (const f of ["transcript.gd", "js_json.gd"]) await copy(join(project, "tests", f), `res://tests/${f}`);
await copy(join(here, "probe.gd"), "res://tests/import/probe.gd");

const storyNames = (await readdir(join(conformance, "stories"))).filter((f) => f.endsWith(".scriare-engine"));
for (const f of storyNames) await copy(join(conformance, "stories", f), `res://stories/${f}`);
const expected = JSON.parse(await readFile(join(conformance, "errors/expected.json"), "utf8"));
const fixtureNames = Object.keys(expected);
for (const name of fixtureNames) await copy(join(conformance, "errors", `${name}.scriare-engine`), `res://errors/${name}.scriare-engine`);

const storyPath = (f) => `res://stories/${f}`;
const fixturePath = (name) => `res://errors/${name}.scriare-engine`;
const allPaths = [...storyNames.map(storyPath), ...fixtureNames.map(fixturePath)];

const scripts = [];
for (const f of (await readdir(join(conformance, "scripts"))).filter((f) => f.endsWith(".json")).sort()) {
  const script = JSON.parse(await readFile(join(conformance, "scripts", f), "utf8"));
  scripts.push({ name: f.replace(/\.json$/, ""), path: storyPath(`${script.story}.scriare-engine`), steps: script.steps });
}

/** What Godot wrote in a file's .import: {importer, valid, path}. */
async function importInfo(res) {
  const file = `${at(res)}.import`;
  if (!existsSync(file)) return null;
  const text = await readFile(file, "utf8");
  const value = (key) => text.match(new RegExp(`^${key}=(.*)$`, "m"))?.[1]?.replace(/^"|"$/g, "") ?? null;
  return { importer: value("importer"), valid: value("valid") !== "false", path: value("path") };
}

async function probe(jobs) {
  const jobsFile = join(scratch, "jobs.json");
  await writeFile(jobsFile, JSON.stringify(jobs));
  const r = await run(["--headless", "--no-header", "--path", scratch, "--script", "res://tests/import/probe.gd", "--", jobsFile]);
  const last = r.stdout.trim().split("\n").pop() ?? "";
  try {
    return { ...JSON.parse(last), trouble: scriptTrouble(r.stderr) ? r.stderr : "" };
  } catch {
    return { loads: {}, plays: {}, files: {}, shared: null, trouble: r.stderr || r.stdout || "the probe printed nothing" };
  }
}

/** The files a --import run re-imported, from its progress output. */
const reimported = (stdout) =>
  new Set([...plain(stdout).matchAll(/reimport \| ([^\n]+\.scriare-engine)$/gm)].map((m) => m[1].trim()));

/** Does the Output name this file as broken, with this code and these words? */
function named(stderr, res, code, mentions) {
  const at = stderr.indexOf(`Scriare: ${res} will not play. ${code}: `);
  if (at < 0) return false;
  const sentence = stderr.slice(at, stderr.indexOf("\n", at));
  return mentions.every((m) => sentence.includes(String(m)));
}

/* ── 1. import ───────────────────────────────────────────────────────── */

console.log(`scratch project: ${scratch}`);
const first = await run(["--headless", "--path", scratch, "--import"]);
check(
  "the plugin and importer load headless, under strict typing",
  !first.error && !scriptTrouble(first.stderr),
  first.error || scriptTrouble(first.stderr) ? first.stderr.trim().split("\n").slice(0, 6).join(" | ") : "",
);

{
  const wrong = [];
  for (const res of allPaths) {
    const info = await importInfo(res);
    if (!info) wrong.push(`${res}: no .import`);
    else if (info.importer !== "scriare.engine") wrong.push(`${res}: importer ${info.importer}`);
    else if (!info.valid || !info.path) wrong.push(`${res}: the import failed`);
    else if (!existsSync(at(info.path))) wrong.push(`${res}: ${info.path} was not saved`);
  }
  check(
    `every file is imported by Scriare's importer and saved (${storyNames.length} stories, ${fixtureNames.length} broken-file fixtures)`,
    wrong.length === 0,
    wrong.slice(0, 4).join("; "),
  );
}

{
  const wrong = [];
  for (const name of fixtureNames) {
    const { code, mentions = [] } = expected[name];
    const res = fixturePath(name);
    if (code === null) {
      if (first.stderr.includes(res)) wrong.push(`${name} should import quietly`);
    } else if (!named(first.stderr, res, code, mentions)) wrong.push(`${name} (${code})`);
  }
  for (const f of storyNames) if (first.stderr.includes(storyPath(f))) wrong.push(`${f} should import quietly`);
  const broken = fixtureNames.filter((n) => expected[n].code !== null).length;
  check(`the Output names each of the ${broken} broken files with its code and the problem, and nothing else`, wrong.length === 0, wrong.join("; "));
}

const one = await probe({ loads: allPaths, plays: scripts, shared: storyPath("02-branch.scriare-engine") });
if (one.trouble) console.log(`  probe stderr: ${one.trouble.trim().split("\n").slice(0, 6).join(" | ")}`);

{
  const wrong = allPaths.filter((p) => {
    const l = one.loads[p];
    return !l?.loaded || !l.story_resource || l.class !== "ScriareStoryResource";
  });
  check("each import loads in a game as a ScriareStoryResource", wrong.length === 0 && !one.trouble, wrong.slice(0, 4).join("; "));
}

{
  const wrong = [];
  for (const s of scripts) {
    const golden = (await readFile(join(conformance, "golden", `${s.name}.jsonl`), "utf8")).trimEnd();
    const played = one.plays[s.name];
    if (!Array.isArray(played)) wrong.push(`${s.name}: not played`);
    else if (played.join("\n") !== golden) wrong.push(s.name);
  }
  check(`the ${scripts.length} conformance scripts, played from imported resources, equal the goldens`, wrong.length === 0, wrong.slice(0, 4).join("; "));
}

{
  const wrong = [];
  for (const name of fixtureNames) {
    const { code, mentions = [] } = expected[name];
    const l = one.loads[fixturePath(name)] ?? {};
    if ((l.code ?? null) !== (code ?? "")) wrong.push(`${name}: gave "${l.code}", wants "${code ?? ""}"`);
    else if (code !== null && !mentions.every((m) => String(l.message).includes(String(m)))) wrong.push(`${name}: message`);
  }
  check("a broken file's resource refuses with the file's own code and sentence; the byte-order-mark file plays", wrong.length === 0, wrong.slice(0, 4).join("; "));
}

{
  const s = one.shared ?? {};
  const mark = "changed through one story";
  const ok = s.b_title !== undefined && s.b_title !== mark && s.b_scene !== mark && s.resource_title !== mark;
  check("two stories made from one resource do not share data", ok, ok ? "" : JSON.stringify(s));
}

const stress = one.loads[storyPath("14-stress-300.scriare-engine")];
if (stress?.ms !== undefined) console.log(`  story 14 (300 scenes): load + from_resource + validate ${stress.ms.toFixed(1)} ms`);

/* ── 2. re-import ────────────────────────────────────────────────────── */

const again = storyPath("02-branch.scriare-engine");
const fixed = fixturePath("malformed");
const broke = storyPath("01-linear.scriare-engine");
/** The saved resource's bytes, or null when there is none. */
async function saved(res) {
  const info = await importInfo(res);
  return info?.path && existsSync(at(info.path)) ? readFile(at(info.path)) : null;
}
const before = await saved(again);

await sleep(1100); // a modification time Godot can tell apart
{
  const data = JSON.parse(await readFile(at(again), "utf8"));
  data.title = "02 Branch, exported again";
  await writeFile(at(again), `${JSON.stringify(data, null, 2)}\n`);
  await writeFile(at(fixed), await readFile(join(conformance, "stories/01-linear.scriare-engine")));
  await writeFile(at(broke), await readFile(join(conformance, "errors/malformed.scriare-engine")));
}
const second = await run(["--headless", "--path", scratch, "--import"]);
{
  const done = reimported(second.stdout);
  const want = ["02-branch.scriare-engine", "malformed.scriare-engine", "01-linear.scriare-engine"];
  const ok = !second.error && done.size === want.length && want.every((f) => done.has(f));
  check("re-import: --import again re-imports exactly the three changed files", ok, ok ? "" : `re-imported: ${[...done].join(", ") || "none"}`);
}
const two = await probe({ loads: [again, fixed, broke] });
{
  const after = await saved(again);
  const ok = before !== null && after !== null && !before.equals(after) && two.loads[again]?.title === "02 Branch, exported again" && two.loads[again]?.code === "";
  check("re-import: a story exported again plays as its new version", ok, ok ? "" : JSON.stringify(two.loads[again]));
}
{
  const l = two.loads[fixed] ?? {};
  const ok = l.code === "" && l.title === "01 Linear";
  check("re-import: a broken file, once fixed, is imported again on its own and plays", ok, ok ? "" : JSON.stringify(l));
}
{
  const l = two.loads[broke] ?? {};
  const ok = l.code === "parse_error" && named(second.stderr, broke, "parse_error", expected.malformed.mentions);
  check("re-import: a good file broken by a re-export refuses with parse_error, never the old story", ok, ok ? "" : JSON.stringify(l));
}

/* ── 3. the exported game ────────────────────────────────────────────── */

await unlink(at(again)); // an export packs the import, not the raw file
const three = await probe({
  files: [again, storyPath("03-conditions-comparators.scriare-engine"), "res://stories/not-there.scriare-engine"],
});
{
  const gone = three.files[again] ?? {};
  const raw = three.files[storyPath("03-conditions-comparators.scriare-engine")] ?? {};
  const none = three.files["res://stories/not-there.scriare-engine"] ?? {};
  const ok =
    gone.code === "" && gone.title === "02 Branch, exported again" && raw.code === "" && none.code === "empty";
  check(
    "exported game: load_from_file reads the imported story when the raw file is not packed",
    ok,
    ok ? "" : JSON.stringify(three.files),
  );
}

/* ── the repo's own project ──────────────────────────────────────────── */

{
  const text = await readFile(join(project, "project.godot"), "utf8");
  check(
    "engines/godot/project.godot has the plugin enabled",
    /^enabled=PackedStringArray\([^)]*"res:\/\/addons\/scriare\/plugin\.cfg"[^)]*\)$/m.test(text),
  );
}

const passed = results.filter((r) => r.ok).length;
console.log(`${passed}/${results.length} import checks passed`);
if (process.env.KEEP || passed !== results.length) console.log(`(scratch project kept: ${scratch})`);
else await rm(scratch, { recursive: true, force: true });
process.exit(passed === results.length ? 0 : 1);
