import { useEffect, useMemo, useState } from "react";
import { Button } from "../common/Button";
import { ScriptPanel } from "./ScriptPanel";
import { SheetPanel } from "./SheetPanel";
import { EnginePanel } from "./EnginePanel";
import { Modal } from "../common/Modal";
import { useProjectStore } from "../../state/projectStore";
import { useUIStore } from "../../state/uiStore";
import { useToastStore } from "../../state/toastStore";
import { buildExportStory } from "../../export/buildStory";
import { buildExportHtml, suggestedExportName } from "../../export/pageTemplate";
import { checkStoryContrast } from "../../export/contrastCheck";
import type { ContrastFinding } from "../../export/contrastCheck";
import { DEFAULT_GROUND, READING_GROUNDS } from "../../export/readingThemes";
import { overriddenGroundTokens, remoteFetches } from "../../export/stylesheetNotes";

/**
 * Export (v0.48.0).
 *
 * The dialog does three things and deliberately offers no settings.
 *
 * It SAYS WHAT THE READER WILL GET, because the two questions a writer
 * actually has at this moment are "what does it look like" and "does it
 * need the internet", and both have fixed answers now: two reading grounds
 * with the reader switching between them, and no, it is one file that makes
 * no requests at all.
 *
 * It REPORTS WHAT MIGHT NOT READ. The check behind this is in
 * export/contrastCheck.ts and the argument for warning rather than blocking
 * is there in full. The short version: a colour the writer picked is part
 * of the story, an unreadable one can be the point, and a tool that refuses
 * to export a deliberate effect has stopped being a tool.
 *
 * It WRITES THE FILE. Everything else — which ground opens first, whether
 * the reader can switch, what the last screen says — was settled once, for
 * every export, rather than being handed to the writer as five more
 * decisions to make while they are trying to finish something.
 */
export function ExportDialog() {
  const open = useUIStore((s) => s.exportOpen);
  const close = useUIStore((s) => s.closeExport);
  const project = useProjectStore((s) => s.project);
  const filePath = useProjectStore((s) => s.filePath);
  const showNotice = useToastStore((s) => s.showNotice);

  /**
   * Which way the story is leaving the app (v0.64.0). Reset with the
   * dialog, for the same reason `done` is: a writer who exported a script
   * last time and opens this looking for the web page should find the
   * dialog as they first met it.
   */
  const [tab, setTab] = useState<"page" | "script" | "sheet" | "engine">("page");
  const [busy, setBusy] = useState(false);
  /**
   * The writer has read the list of things their stylesheet will fetch
   * (v0.80.0). Reset with the dialog, like `done` and `tab`: a tick is an
   * answer about THIS export, and carrying it forward would mean the
   * second export of a story never asked.
   */
  const [fetchesAcked, setFetchesAcked] = useState(false);
  const [done, setDone] = useState<{ filePath: string; bytes: number } | null>(null);

  // This dialog is mounted for the life of the app and hides itself with
  // `return null`, so nothing unmounts it and nothing resets its state.
  // Closing the success screen with Escape or a backdrop click left `done`
  // set, and the next Export opened straight onto the PREVIOUS export's
  // result — with no way back to the form except clicking Done, and one
  // "Open it" click away from opening a stale file while believing it
  // reflected the edits made since (v0.49.0).
  useEffect(() => {
    if (!open) {
      setDone(null);
      setBusy(false);
      setTab("page");
      setFetchesAcked(false);
    }
  }, [open]);

  // Built once when the dialog opens, and reused by the export itself —
  // rendering every scene twice, once to check and once to write, would be
  // the slowest thing this feature does and would also let the two disagree.
  const prepared = useMemo(() => {
    if (!open || !project) return null;
    const story = buildExportStory(project);
    return { story, findings: checkStoryContrast(story), html: buildExportHtml(story) };
  }, [open, project]);

  if (!open || !project || !prepared) return null;

  const sceneCount = prepared.story.scenes.length;
  const choiceCount = prepared.story.scenes.reduce(
    (total, scene) =>
      total + scene.seg.reduce((n, seg) => (seg.k === "c" ? n + seg.o.length : n), 0),
    0,
  );

  async function handleExport(): Promise<void> {
    if (!prepared) return;
    setBusy(true);
    try {
      const result = await window.api.exportStory.html(
        suggestedExportName(prepared.story.name),
        prepared.html,
        filePath,
      );
      if (result) setDone(result);
    } catch (error) {
      // Same shape as a failed save: name what went wrong rather than
      // leaving a button that stopped responding.
      const code = (error as { message?: string }).message ?? "";
      showNotice(
        /ENOSPC/.test(code)
          ? "Couldn't export — the disk is full."
          : /EACCES|EPERM/.test(code)
            ? "Couldn't export — that folder is read-only."
            : "Couldn't export the story.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={close} widthClassName="max-w-lg">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-serif-narrative text-base italic text-[var(--text)]">Export Story</h2>
        <span className="text-xs text-[var(--text-3)]">
          {sceneCount} {sceneCount === 1 ? "scene" : "scenes"} · {choiceCount}{" "}
          {choiceCount === 1 ? "choice" : "choices"}
        </span>
      </div>

      {/* One door for "get this story out of the app". A writer looking
          for a script should not have to know it was filed under a
          different menu (v0.64.0). Hidden while a result is showing, so
          the success screen is not competing with a way to leave it.

          Three answers now (v0.70.0): a page to play, a script to read, a
          sheet to work from. The third was deferred by the Script panel
          on purpose — a Word table of nine hundred rows is a worse
          spreadsheet than a spreadsheet — and it lands here rather than in
          a menu of its own for the same reason the second did.

          Four (E2.2): a file for a game. Last, because it is the one a
          writer who has never heard of an engine can ignore. */}
      {!done && (
        <div className="mb-4 flex gap-1 border-b border-[var(--border-soft)]">
          {([
            ["page", "Web Page"],
            ["script", "Script"],
            ["sheet", "Spreadsheet"],
            ["engine", "Engine"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-export-tab={id}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`-mb-px border-b-2 px-3 py-1.5 text-sm scriare-colors ${
                tab === id
                  ? "border-[var(--accent)] text-[var(--text)]"
                  : "border-transparent text-[var(--text-3)] hover:text-[var(--text-2)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {tab === "script" && !done ? (
        <ScriptPanel onClose={close} />
      ) : tab === "sheet" && !done ? (
        <SheetPanel onClose={close} />
      ) : tab === "engine" && !done ? (
        <EnginePanel onClose={close} />
      ) : done ? (
        <Exported
          result={done}
          onClose={() => {
            setDone(null);
            close();
          }}
        />
      ) : (
        <>
          <p className="mb-4 text-sm leading-relaxed text-[var(--text-2)]">
            One web page, playable in any browser, with your formatting, choices, variables
            and conditions intact. It makes no network requests — it works offline, from a
            folder or a USB stick, and nobody learns who read it.
          </p>

          <div className="mb-4 rounded-md border border-[var(--border-soft)] bg-[var(--surface-2-faint)] p-3">
            <div className="scriare-section-label mb-2 text-[var(--text-3)]">
              What the reader gets
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--text-2)]">
              {READING_GROUNDS.map((ground) => (
                <span key={ground.id} className="flex items-center gap-1.5">
                  {/* Paper and Night are fixed reading grounds, not app
                      chrome — they must look the same whatever theme the
                      writer works in, which is the argument in
                      claude/export.md. So their swatches are content. */}
                  <span
                    className="h-3 w-3 rounded-full border border-[var(--border)]"
                    style={{ background: ground.swatch }}
                    data-content-colour
                    aria-hidden
                  />
                  {ground.label}
                  {/* Driven by DEFAULT_GROUND rather than by position in the
                      list, so reordering the grounds or changing the default
                      cannot leave this label pointing at the wrong one. */}
                  {ground.id === DEFAULT_GROUND && (
                    <span className="text-[var(--text-3)]">(opens on this)</span>
                  )}
                </span>
              ))}
              <span className="text-[var(--text-3)]">· Back · Restart · keeps their place</span>
            </div>
            {/* v0.84.0 — THE STYLESHEET, SAID OUT LOUD. He wrote CSS, opened
                this dialog looking for the switch that turns it on, and
                found nothing — because there is no switch: a stylesheet is
                part of the story, like the Choice Styles and the prose, and
                it always ships. But "what the reader gets" is the one panel
                whose whole job is answering "what does it look like", and
                the stylesheet is now the biggest single answer to that
                question. Saying nothing let a writer reasonably conclude it
                had been left behind.

                Only when there IS one. A line reading "no stylesheet" would
                be the app volunteering an absence nobody asked about, in a
                dialog that already argues against handing the writer five
                more decisions. */}
            {project.stylesheet && (
              <div
                data-export-stylesheet
                className="mt-2 border-t border-[var(--border-soft)] pt-2 text-xs text-[var(--text-2)]"
              >
                <span className="text-[var(--accent)]">✓</span> Your stylesheet goes with it —{" "}
                {project.stylesheet.split("\n").length}{" "}
                {project.stylesheet.split("\n").length === 1 ? "line" : "lines"}, applied to this
                page exactly as in Play Mode.
              </div>
            )}
          </div>

          <StylesheetNotes
            css={project.stylesheet}
            acked={fetchesAcked}
            onAck={setFetchesAcked}
          />

          <Findings
            findings={prepared.findings}
            groundsOverridden={overriddenGroundTokens(project.stylesheet).length > 0}
          />

          <div className="mt-5 flex items-center justify-end gap-2">
            <Button intent="ghost" onClick={close}>
              Cancel
            </Button>
            {/* HELD, NOT WARNED. Everywhere else this dialog reports and
                exports anyway — an unreadable colour can be the point, and
                a tool that refuses a deliberate effect has stopped being a
                tool. This one is different in kind: it changes a FACTUAL
                claim the app makes about the file it writes, from "makes
                no requests" to "phones an unrelated company every time it
                is opened". That is not a judgement about the story, and
                the writer should not be able to ship it by not reading. */}
            <Button
              intent="primary"
              data-export-go
              disabled={busy || (remoteFetches(project.stylesheet).length > 0 && !fetchesAcked)}
              onClick={() => void handleExport()}
            >
              {busy ? "Exporting…" : "Export…"}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}

/**
 * The warning list.
 *
 * Capped at six rows with a count for the rest, because the failure mode
 * this is guarding against is a writer who set one colour badly and sees
 * two hundred warnings — at which point the list has stopped being
 * information and become an obstacle, and the next thing they learn is to
 * ignore it.
 */
function Findings({
  findings,
  groundsOverridden,
}: {
  findings: ContrastFinding[];
  groundsOverridden: boolean;
}) {
  // Said first, because it changes what every number below MEANS. The
  // check measures a colour against the reading grounds' own values; a
  // stylesheet that redefines `--page` or `--text` has moved them, and the
  // ratios are then true about a page that is not the one shipping.
  // Recomputing them would mean resolving the writer's whole cascade,
  // which is a browser's job and not a dialog's — so the honest thing is
  // to keep the numbers and say what they are now worth.
  const caveat = groundsOverridden ? (
    <p
      data-ground-caveat
      className="mb-2 text-[11px] text-[var(--text-3)]"
    >
      Your stylesheet changes the reading grounds' own colours, so these are
      measured against the built-in ones rather than the page you'll ship.
    </p>
  ) : null;

  if (findings.length === 0) {
    return (
      <div className="rounded-md border border-[var(--border-soft)] px-3 py-2.5">
        {caveat}
        <div className="flex items-start gap-2 text-xs text-[var(--text-2)]">
          <span className="text-[var(--success)]">✓</span>
          <span>Every colour in the story reads on both grounds.</span>
        </div>
      </div>
    );
  }

  const shown = findings.slice(0, 6);

  return (
    <div className="rounded-md border border-[var(--border-soft)] px-3 py-2.5">
      {caveat}
      <div className="mb-2 flex items-start gap-2 text-xs text-[var(--text-2)]">
        <span className="text-[var(--warning)]">⚠</span>
        <span>
          {findings.length} {findings.length === 1 ? "thing" : "things"} may be hard to read on
          one of the grounds. Colours you set are part of the story, so they're exported
          exactly as you chose them — this is only so you know.
        </span>
      </div>
      <ul className="space-y-1">
        {shown.map((finding, index) => (
          <li
            key={index}
            className="flex items-baseline justify-between gap-3 text-[11px] text-[var(--text-3)]"
          >
            <span className="truncate">
              <span className="text-[var(--text-2)]">{finding.what}</span> — {finding.scene}
            </span>
            <span className="tabular shrink-0">
              {finding.ratio.toFixed(1)}:1 on {finding.ground === "paper" ? "Paper" : "Night"}
            </span>
          </li>
        ))}
      </ul>
      {findings.length > shown.length && (
        <div className="mt-1.5 text-[11px] text-[var(--text-3)]">
          and {findings.length - shown.length} more
        </div>
      )}
    </div>
  );
}

/**
 * What the story's own stylesheet does to the file being written
 * (v0.80.0).
 *
 * Two different things, deliberately drawn differently. Redefining a
 * ground colour is ordinary use of the feature and gets a grey line beside
 * the contrast findings; fetching something from the internet breaks the
 * one promise the README makes about an exported story, and gets a tick
 * that holds the Export button.
 */
function StylesheetNotes({
  css,
  acked,
  onAck,
}: {
  css: string | undefined;
  acked: boolean;
  onAck: (value: boolean) => void;
}) {
  const fetches = remoteFetches(css);
  if (fetches.length === 0) return null;

  return (
    <div
      data-export-css-fetches
      className="mb-4 rounded-md border border-[var(--warning)] px-3 py-2.5"
    >
      <div className="mb-2 flex items-start gap-2 text-xs text-[var(--text-2)]">
        <span className="text-[var(--warning)]">⚠</span>
        <span>
          Your stylesheet fetches {fetches.length === 1 ? "something" : `${fetches.length} things`}{" "}
          from the internet. This page will no longer work offline, and whoever
          hosts {fetches.length === 1 ? "it" : "them"} learns each time someone opens
          your story.
        </span>
      </div>
      <ul className="mb-2 space-y-0.5 font-mono text-[11px] text-[var(--text-3)]">
        {fetches.slice(0, 4).map((one) => (
          <li key={one} className="truncate">
            {one}
          </li>
        ))}
        {fetches.length > 4 && <li>and {fetches.length - 4} more</li>}
      </ul>
      <label className="flex items-center gap-2 text-xs text-[var(--text-2)]">
        <input
          type="checkbox"
          checked={acked}
          onChange={(e) => onAck(e.target.checked)}
          data-export-css-ack
        />
        Export it anyway — I meant to include {fetches.length === 1 ? "this" : "these"}.
      </label>
    </div>
  );
}

function Exported({
  result,
  onClose,
}: {
  result: { filePath: string; bytes: number };
  onClose: () => void;
}) {
  const name = result.filePath.split(/[\\/]/).pop() ?? result.filePath;
  const kb = Math.max(1, Math.round(result.bytes / 1024));

  return (
    <>
      <p className="mb-1 text-sm text-[var(--text)]">Exported {name}</p>
      <p className="mb-4 break-all text-xs text-[var(--text-3)]">
        {result.filePath} · {kb} KB
      </p>
      <div className="flex items-center justify-end gap-2">
        <Button intent="ghost" onClick={onClose}>
          Done
        </Button>
        <Button
          intent="primary"
          onClick={() => void window.api.exportStory.open(result.filePath)}
        >
          Open it
        </Button>
      </div>
    </>
  );
}
