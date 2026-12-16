#!/usr/bin/env node
/**
 * The reference runtime on the command line (E3.2): the runtime CLI
 * contract in conformance/README.md.
 *
 *   node conformance/reference-cli.mjs <story.scriare-engine> <script.json>
 *     → one JSON event per line on stdout, exit code 0
 *
 * The runtime itself is TypeScript (src/shared/engine/). It is bundled with
 * the esbuild that ships with vite into conformance/.build/reference.mjs
 * (gitignored), rebuilt whenever a source file is newer than the bundle.
 * Nothing here plays a story: this file only reads two files, hands them to
 * `playScript`, and prints what comes back.
 *
 * A file the runtime refuses to load is a transcript too: one
 * {"t":"error","code":…,"message":…} line (bad_format, unsupported_version,
 * unknown_step, missing_target, parse_error, empty; the message is the
 * runtime's own sentence, G2), exit code 0. Only a crash exits non-zero.
 * `check.mjs` holds these to conformance/errors/.
 */
import { readFile, readdir, stat, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const buildDir = join(here, ".build");
const outfile = join(buildDir, "reference.mjs");
const sources = [join(root, "src/shared/engine")];

async function newestSource() {
  let newest = 0;
  for (const path of sources) {
    const info = await stat(path);
    if (info.isDirectory()) {
      for (const name of await readdir(path)) {
        if (name.endsWith(".ts")) newest = Math.max(newest, (await stat(join(path, name))).mtimeMs);
      }
    } else newest = Math.max(newest, info.mtimeMs);
  }
  return newest;
}

/** Bundle the runtime if the bundle is missing or older than its sources. Returns its path. */
export async function ensureReference({ force = false } = {}) {
  const fresh = existsSync(outfile) && (await stat(outfile)).mtimeMs >= (await newestSource());
  if (fresh && !force) return outfile;
  const { build } = await import(pathToFileURL(join(root, "node_modules/esbuild/lib/main.js")).href);
  await mkdir(buildDir, { recursive: true });
  await build({
    entryPoints: [join(root, "src/shared/engine/index.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile,
    logLevel: "error",
  });
  return outfile;
}

/** The transcript lines for one story and one script, from the bundled runtime. */
export async function referenceTranscript(storyPath, scriptPath) {
  const engine = await import(pathToFileURL(await ensureReference()).href);
  const script = JSON.parse(await readFile(scriptPath, "utf8"));
  let story;
  try {
    story = engine.loadStory(await readFile(storyPath, "utf8"));
  } catch (error) {
    if (error instanceof engine.StoryError) return [JSON.stringify({ t: "error", code: error.code, message: error.message })];
    throw error;
  }
  return engine.playScript(story, script);
}

const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const [storyPath, scriptPath] = process.argv.slice(2);
  if (!storyPath || !scriptPath) {
    process.stderr.write("usage: node conformance/reference-cli.mjs <story.scriare-engine> <script.json>\n");
    process.exit(2);
  }
  const lines = await referenceTranscript(storyPath, scriptPath);
  process.stdout.write(lines.map((l) => `${l}\n`).join(""));
}
