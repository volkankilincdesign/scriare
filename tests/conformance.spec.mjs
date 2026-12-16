/**
 * The conformance page driver (E3.1b): what a reader of the REAL exported
 * page sees, playing every scripted playthrough in conformance/scripts/.
 *
 * WHY THE PAGE. The story rules live in several places (Play Mode, the
 * exported page, and from E3.2 a reference runtime, then Godot and Unity).
 * The exported page is the oracle because it is what a reader actually
 * meets; nothing new is trusted until it agrees with it. This spec turns
 * the page into transcripts (conformance/page/*.jsonl) that E3.2's
 * reference runtime is held to. The protocol, and when each event is
 * written, are in conformance/README.md.
 *
 * HOW. For each story in conformance/stories/:
 *
 *   1. its `.scriare` is read off disk and handed to the app's own
 *      `normalizeProject` (what opening a file does). Re-saving the result
 *      must give back the same bytes: opening a conformance story in the
 *      app changes nothing;
 *   2. the app's own Engine exporter, with no app version (as the
 *      generator calls it), must give back the committed
 *      `.scriare-engine` byte for byte;
 *   3. the app's own HTML export (`buildExportStory` → `buildExportHtml`,
 *      what Export ▸ Web Page writes) is opened as a FILE in the second
 *      BrowserWindow run.mjs keeps for exported pages (`openExported`),
 *      never in the main window every spec shares;
 *   4. each script is played by clicking the options the page shows, and
 *      the page is read into a transcript.
 *
 * READ, NEVER GUESSED. Everything comes off attributes the page paints for
 * this purpose (v0.92.0): `data-scene` and `data-walk` on the scene,
 * `data-line-id` on prose, `data-key` on every option (locked ones too),
 * `data-said` / `data-reply-of` on the conversation's transcript. Which
 * option is a Dialogue line is which one sits inside `.scriare-dialogue`.
 * Behaviour never reads any of them.
 *
 * WHAT IS ASSERTED.
 *   - steps 1 and 2 above, for all eighteen stories (15–18 added in
 *     E3.3: four dialogue rules no golden could see before);
 *   - every script reaches its end (ending or stuck, as the story says)
 *     with every step used, and never asks for an option that is locked;
 *   - four rules read off the transcripts themselves, so a page that
 *     breaks one goes red for that reason and not only because it differs
 *     from a recording: SAID IS SPENT, THE PAGE WAITS, LOCK IS NOT HIDE,
 *     and EVERY CHOICE ENTERS A SCENE (which guards the driver's own
 *     reading of data-walk);
 *   - each transcript equals the committed one in conformance/page/. A
 *     missing file is written (and the check says so); `WRITE_PAGE=1`
 *     rewrites them all, for when the page changes ON PURPOSE. A control
 *     run never writes: the files exist by then, so it compares.
 *
 * THE REFERENCE RUNTIME (E3.2). Two more checks run conformance/check.mjs,
 * the same command a person runs: the reference runtime (src/shared/engine)
 * must reproduce every golden in conformance/golden/ exactly, vars and all,
 * AND equal these page transcripts on every visible event. Either failing
 * is red. The goldens are the reference's own output, written only by
 * `check.mjs --write-golden`, so the second check is what stops a change
 * to the runtime being blessed into the goldens while the page disagrees.
 */
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const storiesDir = join(root, "conformance/stories");
const scriptsDir = join(root, "conformance/scripts");
const pageDir = join(root, "conformance/page");
const WRITE_ALL = process.env.WRITE_PAGE === "1";

/** How each script ends. Every other script ends on an ending card. */
const STUCK = new Set(["11-endings-dead-gates-locked", "11-endings-dead-gates-hidden", "11-endings-dead-gates-silent"]);

/**
 * Text the stories put where a reader must never see it: below a
 * conversation that holds for good, a leaving line's reply, a gate that is
 * shut by an exact-case compare. Read off the generator (make-stories.mjs),
 * which names them so on purpose.
 */
const NEVER_SHOWN = /NEVER|UNSEEN|ASLA/;

/* ── reading the page ──────────────────────────────────────────────── */

// Runs inside the exported page. One read of everything the driver needs.
function readPage() {
  const scene = document.querySelector("article.scriare-scene");
  if (!scene) return null;
  const visible = (el, dropSpeaker) => {
    const copy = el.cloneNode(true);
    if (dropSpeaker) copy.querySelectorAll(".scriare-speaker").forEach((n) => n.remove());
    copy.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
    return (copy.textContent || "").trim();
  };
  const lines = [];
  for (const el of scene.querySelectorAll(".scriare-prose [data-line-id]")) {
    const text = visible(el, true);
    // A keyed paragraph with nothing in it shows nothing: not a line (the
    // engine file has no step for it either, format §4.1).
    if (!text) continue;
    const name = el.querySelector(".scriare-speaker");
    lines.push({
      key: el.getAttribute("data-line-id"),
      name: name ? name.textContent.replace(/:\s*$/, "").trim() : null,
      text,
    });
  }
  const said = [...scene.querySelectorAll("[data-said]")].map((el) => {
    const key = el.getAttribute("data-said");
    const next = el.nextElementSibling;
    const reply = next && next.getAttribute("data-reply-of") === key ? next : null;
    const who = reply && reply.querySelector(".scriare-speaker");
    const body = reply && reply.querySelector("p");
    return {
      key,
      reply: reply ? { name: who ? who.textContent.trim() : null, text: body ? visible(body, false) : "" } : null,
    };
  });
  const options = [...scene.querySelectorAll("button.scriare-choice")].map((button) => {
    const locked = button.classList.contains("is-locked");
    const why = button.querySelector(".scriare-lock-why");
    // A locked button is ✕ + label + reason; only the label is its text.
    const label = locked ? button.firstElementChild.lastElementChild : button;
    return {
      key: button.getAttribute("data-key"),
      text: visible(label, false),
      kind: button.closest(".scriare-dialogue") ? "dialogue" : "choice",
      locked,
      reason: why ? why.textContent : null,
    };
  });
  return {
    scene: scene.getAttribute("data-scene"),
    walk: scene.getAttribute("data-walk"),
    title: scene.querySelector(".scriare-scene-title").textContent,
    lines,
    said,
    options,
    ending: Boolean(scene.querySelector(".scriare-ending")),
  };
}

function clickOption(i) {
  const button = document.querySelectorAll("article.scriare-scene button.scriare-choice")[i];
  if (!button || button.disabled) return false;
  button.click();
  return true;
}

/**
 * Plays one script on an open page and returns the visible transcript.
 * `problems` collects what went wrong with the PLAY (a locked or missing
 * option asked for, steps left over); the rules are judged afterwards.
 */
async function play(win, steps) {
  const events = [];
  const problems = [];
  const picks = steps.filter((s) => typeof s === "number");
  let next = 0;
  let walk = null;
  let shown = new Set();
  let pending = null; // the dialogue line just said: { key, before }

  for (let guard = 0; guard < 5000; guard++) {
    const view = await win.evaluate(readPage);
    if (!view) {
      problems.push("the page drew no scene");
      break;
    }
    if (view.walk !== walk) {
      walk = view.walk;
      shown = new Set();
      events.push({ t: "scene", id: view.scene, title: view.title });
    } else if (pending) {
      const entries = view.said.filter((s) => s.key === pending.key);
      if (entries.length > pending.before) {
        const reply = entries[entries.length - 1].reply;
        if (reply) events.push({ t: "reply", key: pending.key, name: reply.name, text: reply.text });
      }
    }
    pending = null;

    for (const line of view.lines) {
      if (shown.has(line.key)) continue;
      shown.add(line.key);
      events.push({ t: "line", key: line.key, name: line.name, text: line.text });
    }

    if (view.ending) {
      events.push({ t: "end", kind: "ending" });
      break;
    }
    events.push({ t: "options", list: view.options.map((o, i) => ({ i, ...o })) });
    if (!view.options.some((o) => !o.locked)) {
      events.push({ t: "end", kind: "stuck" });
      break;
    }
    if (next >= picks.length) {
      problems.push("the script ran out before the story ended");
      break;
    }
    const i = picks[next++];
    const option = view.options[i];
    if (!option || option.locked) {
      problems.push(`step ${next}: option ${i} is ${option ? "locked" : "not on the page"}`);
      break;
    }
    events.push({ t: "choose", i });
    if (option.kind === "dialogue") {
      pending = { key: option.key, before: view.said.filter((s) => s.key === option.key).length };
    }
    if (!(await win.evaluate(clickOption, i))) {
      problems.push(`step ${next}: option ${i} could not be clicked`);
      break;
    }
  }
  if (next < picks.length) problems.push(`${picks.length - next} step(s) never used`);
  return { events, problems };
}

/* ── the rules, read off a transcript ─────────────────────────────── */

/** Per scene: its dialogue lines' repeatable flags, and its choice and
 *  dialogue steps' keys with whenUnmet. From the engine file — test
 *  expectations, not something the driver plays from. */
function storyFacts(engine) {
  const repeatable = new Map();
  const conversation = new Map();
  const steps = new Map();
  for (const scene of engine.scenes) {
    const blocks = [];
    for (const step of scene.steps) {
      if (step.kind === "choice") blocks.push({ kind: "choice", items: step.options });
      if (step.kind === "dialogue") {
        blocks.push({ kind: "dialogue", items: step.lines });
        for (const line of step.lines) {
          repeatable.set(line.key, line.repeatable);
          conversation.set(line.key, `${scene.id}#${blocks.length}`);
        }
      }
    }
    steps.set(scene.id, blocks);
  }
  return { repeatable, conversation, steps };
}

/** SAID IS SPENT: within one visit, a said line that is not repeatable is
 *  never offered again. A visit lasts while the scene id stays the same. */
function saidIsSpent(events, facts) {
  const out = [];
  let scene = null;
  let said = new Set();
  let last = null;
  for (const e of events) {
    if (e.t === "scene") {
      if (e.id !== scene) said = new Set();
      scene = e.id;
    } else if (e.t === "options") {
      last = e;
      for (const o of e.list) {
        if (o.kind === "dialogue" && said.has(o.key) && !facts.repeatable.get(o.key)) {
          out.push(`${o.key} ("${o.text}") offered again after it was said`);
        }
      }
    } else if (e.t === "choose" && last) {
      const o = last.list[e.i];
      if (o?.kind === "dialogue") said.add(o.key);
    }
  }
  return out;
}

/** THE PAGE WAITS: a line said in a conversation that is still open
 *  afterwards brings no new text (a conversation that closes lets the page
 *  through, and may open the next one below); and the text the stories
 *  keep below a conversation that never closes, or in a reply nobody
 *  hears, never shows. */
function pageWaits(events, facts) {
  const out = [];
  let last = null;
  let said = null; // { conversation, lines } after a dialogue `choose`, same walk
  for (const e of events) {
    if ((e.t === "line" || e.t === "reply") && NEVER_SHOWN.test(e.text)) out.push(`"${e.text}" shown`);
    if (e.t === "scene") said = null;
    if (e.t === "choose" && last) {
      const o = last.list[e.i];
      said = o?.kind === "dialogue" ? { conversation: facts.conversation.get(o.key), lines: [] } : null;
    }
    if (e.t === "line" && said) said.lines.push(e.text);
    if (e.t === "options") {
      const stillOpen = said && e.list.some((o) => o.kind === "dialogue" && facts.conversation.get(o.key) === said.conversation);
      if (stillOpen && said.lines.length) out.push(`"${said.lines[0]}" appeared while the conversation was still open`);
      said = null;
      last = e;
    }
  }
  return out;
}

/** EVERY CHOICE ENTERS A SCENE: a chosen choice option is always followed
 *  by a `scene` event, a choice back into the same scene included (a new
 *  walk, README "When each event is written"). This is what the driver
 *  reads `data-walk` for; without it a self-loop would read as a redraw. */
function choiceEntersScene(events) {
  const out = [];
  let last = null;
  for (let n = 0; n < events.length; n++) {
    const e = events[n];
    if (e.t === "options") last = e;
    if (e.t === "choose" && last?.list[e.i]?.kind === "choice" && events[n + 1]?.t !== "scene") {
      out.push(`"${last.list[e.i].text}" chosen, then ${events[n + 1]?.t ?? "nothing"} instead of a scene`);
    }
  }
  return out;
}

/** LOCK IS NOT HIDE: whenever the page offers anything from a choice (or a
 *  conversation), every `lock` option of it is there, available or locked,
 *  unless (a dialogue line) it was said this visit and is not repeatable. */
function lockIsNotHide(events, facts) {
  const out = [];
  let scene = null;
  let said = new Set();
  let last = null;
  for (const e of events) {
    if (e.t === "scene") {
      if (e.id !== scene) said = new Set();
      scene = e.id;
    } else if (e.t === "choose" && last) {
      const o = last.list[e.i];
      if (o?.kind === "dialogue") said.add(o.key);
    } else if (e.t === "options") {
      last = e;
      const keys = new Set(e.list.map((o) => o.key));
      for (const block of facts.steps.get(scene) ?? []) {
        if (!block.items.some((item) => keys.has(item.key))) continue;
        for (const item of block.items) {
          if (item.whenUnmet !== "lock" || keys.has(item.key)) continue;
          if (block.kind === "dialogue" && said.has(item.key) && !item.repeatable) continue;
          out.push(`${item.key} ("${item.text}") missing from the options in ${scene}`);
        }
      }
    }
  }
  return out;
}

/* ── the spec ──────────────────────────────────────────────────────── */

/* ── the reference runtime, through conformance/check.mjs (E3.2) ───── */

function runCheck(args) {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [join(root, "conformance/check.mjs"), "--runtime", "reference", ...args],
      { cwd: root, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => resolve({ code: error ? (error.code ?? 1) : 0, out: `${stdout}${stderr}` }),
    );
  });
}

/** The summary line, or the first failure's lines, for a check's note. */
function checkNote(out) {
  const lines = out.trim().split("\n");
  const firstFail = lines.findIndex((l) => l.startsWith("✗"));
  if (firstFail >= 0) return lines.slice(firstFail, firstFail + 6).join(" ⏎ ");
  return lines[lines.length - 1];
}

export default async function run({ api, check, openExported }) {
  const storyNames = (await readdir(storiesDir))
    .filter((f) => f.endsWith(".scriare"))
    .map((f) => f.replace(/\.scriare$/, ""))
    .sort();
  const scripts = [];
  for (const f of (await readdir(scriptsDir)).filter((f) => f.endsWith(".json")).sort()) {
    scripts.push({ name: f.replace(/\.json$/, ""), ...JSON.parse(await readFile(join(scriptsDir, f), "utf-8")) });
  }
  await mkdir(pageDir, { recursive: true });

  const reopened = [];
  const rebuilt = [];
  const ends = [];
  const rules = { spent: [], waits: [], lock: [], enter: [] };
  const recorded = { same: 0, written: [], differ: [] };
  let played = 0;

  for (const name of storyNames) {
    const raw = await readFile(join(storiesDir, `${name}.scriare`), "utf-8");
    const engineOnDisk = await readFile(join(storiesDir, `${name}.scriare-engine`), "utf-8");

    const built = await api((text) => {
      const project = window.__scriareProjectTypes.normalizeProject(JSON.parse(text));
      const E = window.__scriareEngine;
      const X = window.__scriareExport;
      return {
        resaved: JSON.stringify(project, null, 2) + "\n",
        engine: E.serializeEngineStory(E.buildEngineStory(project)),
        html: X.buildExportHtml(X.buildExportStory(project)),
      };
    }, raw);
    if (built.resaved !== raw) reopened.push(name);
    if (built.engine !== engineOnDisk) rebuilt.push(name);

    const facts = storyFacts(JSON.parse(engineOnDisk));
    const mine = scripts.filter((s) => s.story === name);
    if (mine.length === 0) continue;

    const win = await openExported(built.html);
    // A reply key is the line's with the sheet's suffix; asked of the app
    // rather than spelled here, so the driver holds no Key rule of its own.
    const replyKeys = new Map();

    // A fresh reader for every script: nothing remembered, no "you were
    // partway" bar. ONLY this story's own keys (the page keys them on the
    // project id, `scriare:<id>:…`). The app and every exported page are
    // file:// pages and share ONE localStorage: clearing all of it took the
    // app's own keys with it (the tour's "finished", the panel layout), and
    // every spec after this one ran with the first-launch tour over the
    // Welcome screen. Found by the full suite, in E3.1b.
    const prefix = `scriare:${JSON.parse(raw).id}:`;

    for (const script of mine) {
      await win.evaluate((p) => {
        for (const key of Object.keys(localStorage)) if (key.startsWith(p)) localStorage.removeItem(key);
      }, prefix);
      await win.reload();
      const { events, problems } = await play(win, script.steps);
      played += 1;

      const want = STUCK.has(script.name) ? "stuck" : "ending";
      const end = events.at(-1);
      if (problems.length || end?.t !== "end" || end.kind !== want) {
        ends.push(`${script.name}: ${problems.join("; ") || `ended ${end?.t === "end" ? end.kind : "without an end"}, not ${want}`}`);
      }
      rules.spent.push(...saidIsSpent(events, facts).map((m) => `${script.name}: ${m}`));
      rules.waits.push(...pageWaits(events, facts).map((m) => `${script.name}: ${m}`));
      rules.lock.push(...lockIsNotHide(events, facts).map((m) => `${script.name}: ${m}`));
      rules.enter.push(...choiceEntersScene(events).map((m) => `${script.name}: ${m}`));

      for (const e of events) {
        if (e.t !== "reply") continue;
        if (!replyKeys.has(e.key)) replyKeys.set(e.key, await api((k) => window.__scriareSheet.replyKey(k), e.key));
        e.key = replyKeys.get(e.key);
      }

      const jsonl = events.map((e) => JSON.stringify(e)).join("\n") + "\n";
      const file = join(pageDir, `${script.name}.jsonl`);
      if (WRITE_ALL || !existsSync(file)) {
        await writeFile(file, jsonl, "utf-8");
        recorded.written.push(script.name);
      } else if ((await readFile(file, "utf-8")) === jsonl) {
        recorded.same += 1;
      } else {
        recorded.differ.push(script.name);
      }
    }
  }

  // The app's own storage, shared with every exported page (see the
  // prefix above): run.mjs set the tour to "finished" before any spec ran.
  check(
    "conformance: the driver leaves the app's own storage alone (shared with the pages, file://)",
    (await api(() => localStorage.getItem("scriare:tour"))) === "finished",
  );
  check(
    `conformance: opening each story in the app changes nothing (${storyNames.length - reopened.length}/${storyNames.length})`,
    storyNames.length === 18 && reopened.length === 0,
    reopened.length ? `re-saved differently: ${reopened.join(", ")}` : undefined,
  );
  check(
    `conformance: the app builds each committed engine file from its story, byte for byte (${storyNames.length - rebuilt.length}/${storyNames.length})`,
    storyNames.length === 18 && rebuilt.length === 0,
    rebuilt.length ? `differs: ${rebuilt.join(", ")}` : undefined,
  );
  check(
    `conformance: every script is played on the exported page (${played}/${scripts.length})`,
    played === scripts.length && scripts.length >= 24,
  );
  check(
    "conformance: every script reaches its end, using every step, never asking for a locked option",
    ends.length === 0,
    ends.slice(0, 3).join(" | ") || undefined,
  );
  check(
    "conformance: SAID IS SPENT — no line said this visit is offered again unless repeatable",
    rules.spent.length === 0,
    rules.spent.slice(0, 3).join(" | ") || undefined,
  );
  check(
    "conformance: THE PAGE WAITS — nothing below an open conversation is shown",
    rules.waits.length === 0,
    rules.waits.slice(0, 3).join(" | ") || undefined,
  );
  check(
    "conformance: LOCK IS NOT HIDE — a locked option is offered locked, never left out",
    rules.lock.length === 0,
    rules.lock.slice(0, 3).join(" | ") || undefined,
  );
  check(
    "conformance: EVERY CHOICE ENTERS A SCENE — a self-loop included, read off data-walk",
    rules.enter.length === 0,
    rules.enter.slice(0, 3).join(" | ") || undefined,
  );
  check(
    `conformance: each page transcript equals the committed one in conformance/page/ (${recorded.same + recorded.written.length}/${played})`,
    recorded.differ.length === 0,
    recorded.differ.length
      ? `differ: ${recorded.differ.join(", ")}`
      : recorded.written.length
        ? `written now: ${recorded.written.length}`
        : undefined,
  );

  // Both need every script, not merely no failures: "0/0 equal" is a pass
  // of nothing. check.mjs's last line is "<same>/<total> …".
  const all = (out) => {
    const m = /^(\d+)\/(\d+) /m.exec(out.trim().split("\n").pop() ?? "");
    return Boolean(m) && m[1] === m[2] && Number(m[2]) === scripts.length;
  };
  const golden = await runCheck(["--quiet"]);
  check(
    "conformance: the reference runtime reproduces every golden in conformance/golden/, vars included",
    golden.code === 0 && all(golden.out),
    checkNote(golden.out),
  );
  const page = await runCheck(["--quiet", "--against-page"]);
  check(
    "conformance: the reference runtime equals the exported page on every script (visible events)",
    page.code === 0 && all(page.out),
    checkNote(page.out),
  );
}
