#!/usr/bin/env node
/**
 * The conformance check (E3.2): run a runtime over every scripted
 * playthrough and hold its transcripts to the goldens (or, with
 * --against-page, to what the exported page showed).
 *
 *   node conformance/check.mjs --runtime reference            goldens, every event, exactly
 *   node conformance/check.mjs --runtime reference --against-page
 *   node conformance/check.mjs --runtime godot --only 01,02,03
 *   node conformance/check.mjs --runtime reference --write-golden
 *   node conformance/check.mjs --runtime godot --errors-only
 *
 * THE ERRORS PASS (G2). Before the transcripts, every broken file in
 * conformance/errors/ is played with no steps; the runtime must answer
 * with exactly one {"t":"error","code":…,"message":…} event, the code
 * expected.json names, and a message containing each of its `mentions`
 * (a fixture whose code is null must play: its first event is a scene).
 * Skipped with --only, --against-page and --write-golden, which are about
 * transcripts. Its summary comes BEFORE the transcripts' summary: the app
 * suite (tests/conformance.spec.mjs) reads the last line as "N/N".
 *
 * One line per script, a diff for every failure, exit code 1 on any
 * mismatch (2 for a runtime that cannot be run). The rules for comparing
 * are conformance/README.md → "Comparison and normalisation"; this file
 * is their one implementation.
 *
 * --write-golden is the ONLY way the goldens change, and only from the
 * reference runtime: the diff a rewrite leaves in GitHub Desktop is the
 * review. A golden is never written by an engine runtime.
 */
import { readFile, readdir, writeFile, mkdir, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureReference } from "./reference-cli.mjs";

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const dirs = {
  stories: join(here, "stories"),
  scripts: join(here, "scripts"),
  page: join(here, "page"),
  golden: join(here, "golden"),
  errors: join(here, "errors"),
};

/* ── arguments ─────────────────────────────────────────────────────── */

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const value = (name) => {
  const at = argv.indexOf(name);
  return at >= 0 ? argv[at + 1] : undefined;
};
const runtime = value("--runtime") ?? "reference";
const againstPage = flag("--against-page");
const writeGolden = flag("--write-golden");
const only = (value("--only") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const quiet = flag("--quiet");
const errorsOnly = flag("--errors-only");
const errorsPass = errorsOnly || (only.length === 0 && !againstPage && !writeGolden);

/** How each runtime is run: the CLI contract, `<cmd> <story> <script>` → JSONL. */
const RUNTIMES = {
  reference: {
    prepare: () => ensureReference(),
    command: (story, script) => [process.execPath, [join(here, "reference-cli.mjs"), story, script]],
  },
  godot: {
    // Scriare for Godot (G1.1): engines/godot/tests/conformance_runner.gd.
    // `--no-header` keeps Godot's version banner off stdout, which is the
    // transcript. GODOT names the binary when `godot` is not on PATH (on
    // Windows: the full path to Godot_v4.8-stable_win64.exe).
    prepare: () => ensureGodotImport(),
    failOnStderr: (stderr) => godotErrors(stderr),
    command: (story, script) => [
      godotBinary,
      ["--headless", "--no-header", "--path", godotProject, "--script", "res://tests/conformance_runner.gd", "--", story, script],
    ],
  },
  "unity-core": {
    // U1.1 replaces this with the net8.0 console runner in
    // engines/unity/dotnet/Scriare.Conformance/.
    missing: "Scriare for Unity's C# core is not built yet (U1.1 writes engines/unity/).",
  },
};

/* ── Godot ───────────────────────────────────────────────────────── */

const godotBinary = process.env.GODOT ?? "godot";
const godotProject = join(root, "engines/godot");

/** Newest .gd under the Godot project (the class cache's sources). */
async function newestGd(dir) {
  let newest = 0;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) newest = Math.max(newest, await newestGd(path));
    else if (entry.name.endsWith(".gd")) newest = Math.max(newest, (await stat(path)).mtimeMs);
  }
  return newest;
}

/**
 * Godot resolves `class_name`s (ScriareStory, ScriareRunner) from a cache
 * it writes when a project is opened or imported (.godot/, gitignored).
 * A script run with --script on a fresh checkout has no cache, so the
 * runtime's own class names do not resolve and the script fails to
 * compile. Import first whenever the cache is missing or older than a
 * script, as opening the project in the editor would.
 */
async function ensureGodotImport() {
  const cache = join(godotProject, ".godot/global_script_class_cache.cfg");
  if (!existsSync(cache) || (await stat(cache)).mtimeMs < (await newestGd(godotProject))) {
    try {
      await run(godotBinary, ["--headless", "--path", godotProject, "--import"], { timeout: 180_000 });
    } catch (error) {
      console.error(`--runtime godot: could not run "${godotBinary} --import" (${error.code ?? error.message}). Is Godot 4.8 on PATH, or GODOT set?`);
      process.exit(2);
    }
  }
  // Compile the runner and everything it preloads once, up front. A script
  // that does not compile (an untyped declaration included: project.godot
  // makes that an error) would otherwise leave every run hanging until its
  // timeout. One clear failure, with Godot's own message, instead.
  let stderr = "";
  try {
    ({ stderr } = await run(
      godotBinary,
      ["--headless", "--no-header", "--path", godotProject, "--check-only", "--script", "res://tests/conformance_runner.gd"],
      { timeout: 60_000 },
    ));
  } catch (error) {
    stderr = String(error.stderr || error.message);
  }
  if (godotErrors(stderr)) {
    console.error(`--runtime godot: the runtime does not compile.\n${stderr.trim()}`);
    process.exit(1);
  }
}

/**
 * Godot's exit code cannot be trusted with a script error: --check-only
 * exits 0 on a parse error, and a run whose runtime failed to compile can
 * still exit 0 and print a transcript (with the broken script's functions
 * quietly doing nothing: every effect a no-op, found in G1.1). So for
 * Godot, an error on stderr is a failure, whatever the exit code and
 * whatever stdout says.
 */
function godotErrors(stderr) {
  return /(^|\n)\s*(SCRIPT ERROR|ERROR|USER ERROR):/.test(stderr);
}

/* ── normalisation ─────────────────────────────────────────────────── */

const ws = (s) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() : s);

/** One event in a fixed key order, so two transcripts compare as text. */
function canonical(e) {
  switch (e.t) {
    case "scene":
      return { t: "scene", id: e.id, title: e.title };
    case "line":
    case "reply":
      return { t: e.t, key: e.key, name: e.name ?? null, text: e.text };
    case "options":
      return {
        t: "options",
        list: (e.list ?? []).map((o) => ({
          i: o.i,
          key: o.key,
          text: o.text,
          kind: o.kind,
          locked: o.locked,
          reason: o.reason ?? null,
        })),
      };
    case "choose":
      return { t: "choose", i: e.i };
    case "end":
      return { t: "end", kind: e.kind };
    default:
      return e;
  }
}

function whitespace(e) {
  if (e.t === "scene") return { ...e, title: ws(e.title) };
  if (e.t === "line" || e.t === "reply") return { ...e, name: ws(e.name), text: ws(e.text) };
  if (e.t === "options") return { ...e, list: e.list.map((o) => ({ ...o, text: ws(o.text), reason: ws(o.reason) })) };
  return e;
}

/**
 * Which prose lines the page prints its speaker's name on, read off the
 * engine file the way `applySpeakerPrefixes` (utils/speakerLines.ts) walks
 * the document: the name shows when the speaker changes, and a run is
 * broken by narration and by anything that is not a spoken paragraph — a
 * heading, a code block, entering a Conditional, a list item, a quote or a
 * callout, a choice, a conversation. Static, over the whole scene, whatever
 * the gates say: the page decides it once, at export.
 *
 * Two breaks the engine file cannot see, so this cannot apply: a divider
 * (horizontalRule is dropped from the file) and two quotes or callouts in
 * a row (both read as one). No conformance story has either; a story that
 * did would show it here as a name difference, not as a silent pass.
 */
function printedNames(story) {
  const printed = new Set();
  for (const scene of story.scenes) {
    let last = null;
    let form = null;
    const walk = (steps) => {
      for (const step of steps) {
        if (step.kind === "line") {
          if (step.form === "heading" || step.form === "code") {
            last = null;
            form = step.form;
            continue;
          }
          const container = step.form !== "paragraph";
          if ((container && step.form !== form) || step.form === "bullet" || step.form === "number") last = null;
          form = step.form;
          if (step.speaker && step.speaker !== last) printed.add(step.key);
          last = step.speaker;
        } else if (step.kind === "conditional") {
          last = null;
          form = null;
          walk(step.steps);
        } else {
          last = null;
          form = null;
        }
      }
    };
    walk(scene.steps);
  }
  return printed;
}

/** Every choice option by Key, for the page's "Name: label" on a spoken option. */
function optionsByKey(story) {
  const map = new Map();
  for (const scene of story.scenes) {
    for (const step of scene.steps) {
      if (step.kind === "choice") for (const option of step.options) map.set(option.key, option);
    }
  }
  return map;
}

function nameOf(story, speaker) {
  if (speaker === null || speaker === undefined) return null;
  if (speaker === "@player") return story.playerName;
  return story.characters.find((c) => c.id === speaker)?.name ?? null;
}

/**
 * A runtime's full transcript, reduced to what a reader of the page can
 * see: no `vars`, no scripted `error` (the page driver skips those steps),
 * no `speaker` ids, a prose line's name only where the page prints one,
 * "Continue" for an empty label, and a spoken option wearing its name.
 */
function toVisible(events, story) {
  const printed = printedNames(story);
  const options = optionsByKey(story);
  const out = [];
  for (const e of events) {
    if (e.t === "vars" || e.t === "error") continue;
    if (e.t === "line") out.push({ ...e, name: printed.has(e.key) ? e.name : null });
    else if (e.t === "options") {
      out.push({
        ...e,
        list: e.list.map((o) => {
          let text = o.text;
          if (o.kind === "choice") {
            const name = nameOf(story, options.get(o.key)?.speaker ?? null);
            if (name && text.trim() !== "") text = `${name}: ${text}`;
          }
          return { ...o, text: text === "" ? "Continue" : text };
        }),
      });
    } else out.push(e);
  }
  return out;
}

/* ── a small diff ──────────────────────────────────────────────────── */

function diff(want, got, context = 3) {
  const n = want.length;
  const m = got.length;
  // LCS table; transcripts are at most a few thousand lines.
  const table = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] = want[i] === got[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const ops = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && want[i] === got[j]) ops.push([" ", want[i++], j++]);
    else if (j < m && (i === n || table[i][j + 1] >= table[i + 1][j])) ops.push(["+", got[j++]]);
    else ops.push(["-", want[i++]]);
  }
  const keep = new Set();
  ops.forEach((op, k) => {
    if (op[0] !== " ") for (let c = k - context; c <= k + context; c++) keep.add(c);
  });
  const lines = [];
  let gap = false;
  ops.forEach((op, k) => {
    if (!keep.has(k)) {
      if (!gap) lines.push("   …");
      gap = true;
      return;
    }
    gap = false;
    lines.push(`  ${op[0]} ${op[1]}`);
  });
  return lines.slice(0, 80).join("\n") + (lines.length > 80 ? `\n   … (${lines.length - 80} more lines)` : "");
}

/* ── the run ───────────────────────────────────────────────────────── */

const spec = RUNTIMES[runtime];
if (!spec) {
  console.error(`Unknown runtime "${runtime}". One of: ${Object.keys(RUNTIMES).join(", ")}.`);
  process.exit(2);
}
if (spec.missing) {
  console.error(`--runtime ${runtime}: ${spec.missing}`);
  process.exit(2);
}
if (writeGolden && (runtime !== "reference" || againstPage)) {
  console.error("--write-golden writes the reference runtime's goldens only, and never with --against-page.");
  process.exit(2);
}
await spec.prepare?.();

/* ── the errors pass (G2) ──────────────────────────────────────────── */

/** Run the runtime's CLI once; the events, or a failure line for the report. */
async function runOnce(storyPath, scriptPath) {
  try {
    const [cmd, args] = spec.command(storyPath, scriptPath);
    // A timeout, because a Godot script that fails to compile leaves Godot
    // running with nothing to quit it: a hang must fail the check, not stall it.
    const { stdout, stderr } = await run(cmd, args, { cwd: root, maxBuffer: 64 * 1024 * 1024, timeout: 120_000, killSignal: "SIGKILL" });
    if (spec.failOnStderr?.(stderr)) return { failure: `the runtime reported an error\n${stderr.trim()}` };
    return { lines: stdout.replace(/\r\n/g, "\n").split("\n").filter((l) => l !== "") };
  } catch (error) {
    return { failure: `the runtime failed (${error.killed ? "timed out after 120 s" : (error.code ?? "?")})\n${String(error.stderr ?? error.message).trim()}` };
  }
}

let errorsFailed = 0;
if (errorsPass) {
  const expected = JSON.parse(await readFile(join(dirs.errors, "expected.json"), "utf8"));
  const names = Object.keys(expected);
  for (const name of names) {
    const want = expected[name];
    const result = await runOnce(join(dirs.errors, `${name}.scriare-engine`), join(dirs.errors, "no-steps.json"));
    let problem = result.failure ?? null;
    let event = null;
    if (!problem) {
      try {
        event = JSON.parse(result.lines[0] ?? "null");
      } catch {
        problem = `its first line is not JSON: ${result.lines[0]}`;
      }
    }
    if (!problem && want.code === null) {
      if (event?.t !== "scene") problem = `should load and play, but its first event is ${JSON.stringify(event)}`;
    } else if (!problem) {
      if (result.lines.length !== 1) problem = `should give one error event, gave ${result.lines.length} events (first: ${result.lines[0]})`;
      else if (event?.t !== "error" || event.code !== want.code) problem = `should give "${want.code}", gave ${JSON.stringify(event)}`;
      else if (typeof event.message !== "string" || event.message.trim() === "") problem = `gave "${want.code}" with no message`;
      else {
        const absent = want.mentions.filter((m) => !event.message.includes(m));
        if (absent.length) problem = `its message does not name ${absent.map((m) => JSON.stringify(m)).join(", ")}: ${JSON.stringify(event.message)}`;
      }
    }
    if (problem) {
      errorsFailed++;
      console.log(`✗ errors/${name}: ${problem}`);
    } else if (!quiet) {
      console.log(`✓ errors/${name} (${want.code ?? "plays"})${event?.message ? `: ${event.message}` : ""}`);
    }
  }
  console.log(`${names.length - errorsFailed}/${names.length} error fixtures answered as conformance/errors/expected.json says (${runtime})`);
  if (errorsOnly) process.exit(errorsFailed > 0 || names.length === 0 ? 1 : 0);
}

/* ── the transcripts ───────────────────────────────────────────────── */

const scriptNames = (await readdir(dirs.scripts))
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.slice(0, -5))
  .filter((name) => only.length === 0 || only.some((prefix) => name.startsWith(prefix)))
  .sort();

if (writeGolden) await mkdir(dirs.golden, { recursive: true });

const mode = againstPage ? "page" : "golden";
let failed = 0;
const written = [];

for (const name of scriptNames) {
  const scriptPath = join(dirs.scripts, `${name}.json`);
  const script = JSON.parse(await readFile(scriptPath, "utf8"));
  const storyPath = join(dirs.stories, `${script.story}.scriare-engine`);
  const story = JSON.parse(await readFile(storyPath, "utf8"));

  let stdout;
  let stderr = "";
  try {
    const [cmd, args] = spec.command(storyPath, scriptPath);
    // A timeout, because a Godot script that fails to compile leaves Godot
    // running with nothing to quit it: a hang must fail the check, not stall it.
    ({ stdout, stderr } = await run(cmd, args, { cwd: root, maxBuffer: 64 * 1024 * 1024, timeout: 120_000, killSignal: "SIGKILL" }));
  } catch (error) {
    failed++;
    console.log(`✗ ${name}: the runtime failed (${error.killed ? "timed out after 120 s" : (error.code ?? "?")})\n${String(error.stderr ?? error.message).trim()}`);
    continue;
  }
  if (spec.failOnStderr?.(stderr)) {
    failed++;
    console.log(`✗ ${name}: the runtime reported an error\n${stderr.trim()}`);
    continue;
  }
  const got = stdout.replace(/\r\n/g, "\n").split("\n").filter((l) => l !== "");

  if (writeGolden) {
    await writeFile(join(dirs.golden, `${name}.jsonl`), `${got.join("\n")}\n`);
    written.push(name);
    if (!quiet) console.log(`✎ ${name}: golden written (${got.length} events)`);
    continue;
  }

  const expectedPath = join(dirs[mode], `${name}.jsonl`);
  if (!existsSync(expectedPath)) {
    failed++;
    console.log(`✗ ${name}: no ${mode} transcript at conformance/${mode}/${name}.jsonl`);
    continue;
  }
  const wantRaw = (await readFile(expectedPath, "utf8")).replace(/\r\n/g, "\n").split("\n").filter((l) => l !== "");

  let want = wantRaw;
  let have = got;
  if (againstPage) {
    let events;
    try {
      events = got.map((l) => JSON.parse(l));
    } catch {
      failed++;
      console.log(`✗ ${name}: the runtime wrote a line that is not JSON`);
      continue;
    }
    have = toVisible(events, story).map((e) => JSON.stringify(canonical(whitespace(e))));
    want = wantRaw.map((l) => JSON.stringify(canonical(whitespace(JSON.parse(l)))));
  }

  const same = want.length === have.length && want.every((l, k) => l === have[k]);
  if (same) {
    if (!quiet) console.log(`✓ ${name} (${have.length} events)`);
  } else {
    failed++;
    console.log(`✗ ${name}: differs from conformance/${mode}/${name}.jsonl (- expected, + ${runtime})`);
    console.log(diff(want, have));
  }
}

const total = scriptNames.length;
if (writeGolden) {
  console.log(`${written.length}/${total} goldens written from --runtime reference`);
} else {
  console.log(
    `${total - failed}/${total} ${runtime} transcripts equal ${againstPage ? "the page's" : "the goldens"}${
      only.length ? ` (--only ${only.join(",")})` : ""
    }`,
  );
}
process.exit(failed > 0 || errorsFailed > 0 || total === 0 ? 1 : 0);
