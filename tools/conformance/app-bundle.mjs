/**
 * The app's own code, bundled for Node (moved here from make-stories.mjs in
 * G3.2, so the Godot sample is built by the same exporter as the
 * conformance stories, not by a copy).
 *
 *   const app = await loadApp(buildDir);
 *   app.normalizeProject(project)            what opening a file in the app does
 *   app.buildEngineStory(project)            the Engine export itself
 *   app.serializeEngineStory(engineStory)    the bytes it writes
 *
 * Bundled with the esbuild that ships with vite into `buildDir`, which is
 * always under conformance/.build/ (gitignored). Nothing that uses it
 * re-derives a Key, a name or a lock sentence.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");

export async function loadApp(buildDir) {
  const { build } = await import(pathToFileURL(join(root, "node_modules/esbuild/lib/main.js")).href);
  await mkdir(buildDir, { recursive: true });
  const src = relative(buildDir, join(root, "src/renderer/src")).split("\\").join("/");
  const entry = join(buildDir, "app-entry.ts");
  await writeFile(
    entry,
    [
      `export { normalizeProject } from "${src}/types/project";`,
      `export { buildEngineStory, serializeEngineStory } from "${src}/export/engine/buildEngineStory";`,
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
