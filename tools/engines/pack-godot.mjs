#!/usr/bin/env node
/**
 * Scriare for Godot: the release zips (G4).
 *
 *   node tools/engines/pack-godot.mjs            pack, then verify (needs Godot 4.8)
 *   node tools/engines/pack-godot.mjs --no-verify  pack only
 *
 * GODOT names the binary when `godot` is not on PATH, as in check.mjs.
 *
 * Writes two zips into release/godot/ (release/ is gitignored; his rule,
 * 16 Dec: everything for the Godot release lives in that one folder, beside
 * the web demo in release/godot/web/):
 *
 *   scriare-godot-<v>.zip          addons/scriare/ (+ LICENSE): unzip into a
 *                                  project's folder, enable the plugin
 *   scriare-godot-sample-<v>.zip   a project ready to open: the addon, the
 *                                  sample scene and story, the Web export
 *                                  preset; F5 plays the story
 *
 * <v> is the `version` in addons/scriare/plugin.cfg: one place says which
 * version this is, and the zips, the Godot editor's Plugins list and the
 * release notes all read it from there.
 *
 * The zips are reproducible: entries sorted, one fixed timestamp, no
 * owner or permission bits, so packing the same tree twice gives the same
 * bytes (verified). Text is stored as it is in the repo (LF).
 *
 * Verify (the default) proves what a user gets, not what the repo has:
 *
 *   1. Packing again gives byte-identical zips.
 *   2. Every addon entry is under addons/scriare/; LICENSE, README.md and a
 *      plugin.cfg naming <v> are in it; nothing from tests/ is.
 *   3. The addon zip, unzipped into an empty project with the plugin
 *      enabled and the sample story beside it, imports that story as a
 *      ScriareStoryResource with nothing on stderr.
 *   4. The sample zip, unzipped and opened as a fresh clone would be (no
 *      .godot/), imports with nothing on stderr; the story's .import is in
 *      it (W-G3 finding d) and the story keeps the uid main.tscn names;
 *      its Web preset is single-threaded; and its main scene plays: a
 *      probe instances it and reads the box's first line.
 *
 * Prints one line per check and "N/N pack checks passed"; exit 0 only when
 * all pass. tools/conformance/runtime-controls.mjs (--runtime godot, rows
 * marked `check: "pack"`) breaks this script and expects red.
 */
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync, inflateRawSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const project = join(root, "engines/godot");
const out = join(root, "release/godot");
const godot = process.env.GODOT ?? "godot";

/* ── what goes in ─────────────────────────────────────────────────────── */

/** Every file under `dir`, as repo-relative paths with forward slashes. */
async function walk(dir, base = dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full, base)));
    else files.push(full.slice(base.length + 1).split("\\").join("/"));
  }
  return files;
}

/** Never shipped: Godot's cache, the web build, the tests (they need the Scriare repo). */
const SKIP = /^(\.godot\/|build\/|tests\/)/;

const pluginCfg = await readFile(join(project, "addons/scriare/plugin.cfg"), "utf8");
const version = pluginCfg.match(/^version="([^"]+)"$/m)?.[1];
if (!version) throw new Error("addons/scriare/plugin.cfg has no version line");
const license = await readFile(join(root, "LICENSE"));

async function addonEntries() {
  const entries = [];
  for (const file of await walk(join(project, "addons/scriare"))) {
    entries.push({ name: `addons/scriare/${file}`, data: await readFile(join(project, "addons/scriare", file)) });
  }
  entries.push({ name: "addons/scriare/LICENSE", data: license });
  return entries;
}

const SAMPLE_README = `# Scriare for Godot ${version}: sample project

Open \`project.godot\` in Godot 4.8 (standard build) and press F5: the
dialogue box plays \`sample/stories/sample.scriare-engine\`, a short story
exported from Scriare.

Export any story from Scriare (Export, Engine tab) over that file and
press F5 again to play yours. Everything else, from installing the addon
in your own project to restyling the box, is in \`addons/scriare/README.md\`.

Project > Export > Web exports a browser build (single-threaded, so it
runs on any static host with no special headers); install the export
templates first (Editor > Manage Export Templates).
`;

async function sampleEntries() {
  const top = "scriare-godot-sample";
  const entries = [];
  for (const file of await walk(project)) {
    if (SKIP.test(file) || file.startsWith("addons/") || file === "CHANGELOG.md" || file === ".gitignore") continue;
    entries.push({ name: `${top}/${file}`, data: await readFile(join(project, file)) });
  }
  for (const e of await addonEntries()) entries.push({ name: `${top}/${e.name}`, data: e.data });
  entries.push({ name: `${top}/README.md`, data: Buffer.from(SAMPLE_README) });
  return entries;
}

/* ── a reproducible zip, no dependencies ─────────────────────────────── */

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** One fixed time for every entry (16 Dec 2026, 00:00), so the bytes do not depend on when. */
const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 16;
const DOS_TIME = 0;

function zip(entries) {
  const sorted = [...entries].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const { name, data } of sorted) {
    const nameBytes = Buffer.from(name, "utf8");
    const packed = deflateRawSync(data, { level: 9 });
    const stored = packed.length >= data.length;
    const body = stored ? data : packed;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // names are UTF-8
    local.writeUInt16LE(stored ? 0 : 8, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBytes, body);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(stored ? 0 : 8, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + body.length;
  }
  const centralBytes = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(sorted.length, 8);
  end.writeUInt16LE(sorted.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBytes, end]);
}

/** Read a zip back (only what zip() writes: stored or deflated, no extras). */
function unzip(buf) {
  const endAt = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = buf.readUInt16LE(endAt + 10);
  let p = buf.readUInt32LE(endAt + 16);
  const files = new Map();
  for (let i = 0; i < count; i++) {
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const csize = buf.readUInt32LE(p + 20);
    const nlen = buf.readUInt16LE(p + 28);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nlen).toString("utf8");
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const body = buf.subarray(start, start + csize);
    const data = method === 8 ? inflateRawSync(body) : Buffer.from(body);
    if (crc32(data) !== crc) throw new Error(`${name}: CRC mismatch`);
    files.set(name, data);
    p += 46 + nlen;
  }
  return files;
}

async function pack() {
  return {
    addon: zip(await addonEntries()),
    sample: zip(await sampleEntries()),
  };
}

const names = { addon: `scriare-godot-${version}.zip`, sample: `scriare-godot-sample-${version}.zip` };
const zips = await pack();
await mkdir(out, { recursive: true });
for (const kind of ["addon", "sample"]) {
  await writeFile(join(out, names[kind]), zips[kind]);
  console.log(`wrote release/godot/${names[kind]} (${(zips[kind].length / 1024).toFixed(0)} KB)`);
}
if (process.argv.includes("--no-verify")) process.exit(0);

/* ── verify ───────────────────────────────────────────────────────────── */

const results = [];
function check(name, ok, detail = "") {
  results.push(ok);
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}
function run(args) {
  return new Promise((resolve) => {
    execFile(godot, args, { maxBuffer: 64 * 1024 * 1024, timeout: 90_000 }, (error, stdout, stderr) => {
      if (error?.killed) console.log(`  Godot did not finish in 90 s and was stopped: godot ${args.join(" ")}`);
      resolve({ error, stdout: String(stdout), stderr: String(stderr).replace(/\x1b\[[0-9;]*m/g, "") });
    });
  });
}
/** Anything Godot complains about: an error, a script that would not load, a broken uid. */
const complaints = (stderr) =>
  stderr.split("\n").filter((l) => /ERROR|Parse Error|invalid UID|Failed to load|WARNING/.test(l)).map((l) => l.trim());
async function extract(files, into) {
  for (const [name, data] of files) {
    await mkdir(dirname(join(into, name)), { recursive: true });
    await writeFile(join(into, name), data);
  }
}

const scratch = await mkdtemp(join(tmpdir(), "scriare-pack-"));
try {
  // 1. Reproducible.
  const again = await pack();
  check("packing twice gives the same bytes", again.addon.equals(zips.addon) && again.sample.equals(zips.sample));

  // 2. What the addon zip holds.
  const addon = unzip(zips.addon);
  const addonNames = [...addon.keys()];
  check("every addon entry is under addons/scriare/", addonNames.every((n) => n.startsWith("addons/scriare/")), `${addonNames.length} files`);
  check(
    "the addon zip has LICENSE, README.md and a plugin.cfg naming this version",
    addon.has("addons/scriare/LICENSE") && addon.has("addons/scriare/README.md") &&
      addon.get("addons/scriare/plugin.cfg")?.toString().includes(`version="${version}"`),
  );
  const sample = unzip(zips.sample);
  const top = "scriare-godot-sample/";
  check(
    "the sample zip is one project folder, without tests/ or Godot's cache",
    [...sample.keys()].every((n) => n.startsWith(top) && !SKIP.test(n.slice(top.length))) && sample.has(`${top}project.godot`),
    `${sample.size} files`,
  );
  const preset = sample.get(`${top}export_presets.cfg`)?.toString() ?? "";
  check("the sample zip carries the story's .import (W-G3 finding d)", sample.has(`${top}sample/stories/sample.scriare-engine.import`));
  check(
    "the sample's Web preset is single-threaded and exports to build/web/",
    /^platform="Web"$/m.test(preset) && /^variant\/thread_support=false$/m.test(preset) && /^export_path="build\/web\/index\.html"$/m.test(preset),
  );

  // 3. The addon zip in an empty project.
  const empty = join(scratch, "empty");
  await extract(addon, empty);
  await writeFile(
    join(empty, "project.godot"),
    'config_version=5\n\n[application]\n\nconfig/name="Addon zip test"\n\n[editor_plugins]\n\nenabled=PackedStringArray("res://addons/scriare/plugin.cfg")\n',
  );
  await writeFile(join(empty, "story.scriare-engine"), await readFile(join(project, "sample/stories/sample.scriare-engine")));
  const imported = await run(["--headless", "--path", empty, "--import"]);
  const info = await readFile(join(empty, "story.scriare-engine.import"), "utf8").catch(() => "");
  check(
    "the addon zip, unzipped into an empty project, imports a story",
    /importer="scriare\.engine"/.test(info) && !/valid=false/.test(info) && complaints(imported.stderr).length === 0,
    complaints(imported.stderr).slice(0, 3).join(" / "),
  );

  // 4. The sample zip opened as a fresh clone: import, then play its main scene.
  await extract(sample, scratch);
  const fresh = join(scratch, "scriare-godot-sample");
  const opened = await run(["--headless", "--path", fresh, "--import"]);
  check("the sample project imports with nothing on stderr", complaints(opened.stderr).length === 0, complaints(opened.stderr).slice(0, 3).join(" / "));
  // The uid the story is imported with must be the one main.tscn names.
  // (G4 found that Godot 4.8 recovers it from the scene even without the
  // .import, so this holds either way; the .import is shipped because
  // Godot's docs say to commit it, and is checked on its own above.)
  const named = (await readFile(join(fresh, "sample/main.tscn"), "utf8")).match(/uid="(uid:\/\/[^"]+)" path="res:\/\/sample\/stories\/sample\.scriare-engine"/)?.[1];
  const given = (await readFile(join(fresh, "sample/stories/sample.scriare-engine.import"), "utf8").catch(() => "")).match(/^uid="([^"]+)"$/m)?.[1];
  check("on a fresh clone the story keeps the uid main.tscn names", Boolean(named) && named === given, `main.tscn ${named}, imported as ${given}`);
  await writeFile(
    join(fresh, "pack_probe.gd"),
    [
      "extends SceneTree",
      "func _initialize() -> void:",
      "\tvar main: Node = (load(ProjectSettings.get_setting(\"application/run/main_scene\")) as PackedScene).instantiate()",
      "\troot.add_child(main)",
      "\tawait process_frame",
      "\tawait process_frame",
      "\tprint(\"first line: \", (main.get_node(\"ScriareDialogueBox\").get_node(\"%Text\") as Label).text)",
      "\tquit()",
      "",
    ].join("\n"),
  );
  const played = await run(["--headless", "--no-header", "--path", fresh, "--script", "res://pack_probe.gd"]);
  const first = played.stdout.match(/^first line: (.*)$/m)?.[1] ?? "";
  check(
    "the sample project's main scene plays the story",
    first.startsWith("The last train left an hour ago.") && complaints(played.stderr).length === 0,
    first || complaints(played.stderr).slice(0, 3).join(" / "),
  );
} catch (error) {
  check(`verify ran to the end`, false, error.message);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
const passed = results.filter(Boolean).length;
console.log(`${passed}/${results.length} pack checks passed`);
process.exit(passed === results.length ? 0 : 1);
