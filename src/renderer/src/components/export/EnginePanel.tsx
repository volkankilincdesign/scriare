import { useMemo, useState } from "react";
import { Button } from "../common/Button";
import { useProjectStore } from "../../state/projectStore";
import { useToastStore } from "../../state/toastStore";
import { buildEngineStory, serializeEngineStory } from "../../export/engine/buildEngineStory";
import type { EngineStep, EngineStory } from "../../export/engine/types";
import { suggestedEngineName } from "../../../../shared/engine/file";

/**
 * The story as a file a game reads (E2.2).
 *
 * THE FOURTH DOOR, after the page, the script and the sheet, and drawn the
 * way the Spreadsheet's is (his pick from the mockup, Option A): one
 * paragraph saying what the file is, the counts of what will be written,
 * and one button. How to use the file inside Godot or Unity belongs to
 * those runtimes' own READMEs, which can be true about their versions; a
 * sentence here would have to be reworded each time one of them shipped.
 *
 * THE NOTICE IS THE POINT OF THIS PANEL. The engine file is plain text by
 * decision (the plan's §2), and the cost of that decision is that a
 * writer's bold, italic and colour stay behind, silently. So the count is
 * said before the export, every time there is something to count, and
 * never when there isn't: a line reading "0 pieces of formatting" would be
 * the app volunteering an absence, and would teach the writer to stop
 * reading the box. It never holds the button. Plain text is the format's
 * promise, not a fault in this story.
 *
 * The second line counts blocks the file leaves out (a divider, a choice
 * or Dialogue nested inside another block), which the format already
 * counts in `blocksDropped`. Play Mode and the page draw those inert, so
 * nothing a reader could have played is lost, but a writer who put them
 * there should not have to find out from a game.
 */

interface Result {
  filePath: string;
  bytes: number;
}

interface Stats {
  scenes: number;
  lines: number;
  choices: number;
  dialogue: number;
}

/** What the file holds, counted from the file itself rather than estimated. */
function countSteps(steps: EngineStep[], into: Stats): void {
  for (const step of steps) {
    if (step.kind === "line") into.lines += 1;
    else if (step.kind === "conditional") countSteps(step.steps, into);
    else if (step.kind === "choice") into.choices += step.options.length;
    else if (step.kind === "dialogue") into.dialogue += step.lines.length;
  }
}

function statsOf(story: EngineStory): Stats {
  const stats: Stats = { scenes: story.scenes.length, lines: 0, choices: 0, dialogue: 0 };
  for (const scene of story.scenes) countSteps(scene.steps, stats);
  return stats;
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

export function EnginePanel({ onClose }: { onClose: () => void }) {
  const project = useProjectStore((s) => s.project);
  const filePath = useProjectStore((s) => s.filePath);
  const showNotice = useToastStore((s) => s.showNotice);

  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Result | null>(null);

  /**
   * Built when the panel opens, for the counts and the notice. The export
   * builds again with the app's version for `generator`; both are pure
   * functions of one project, so the counts shown are the counts written.
   * A story with no scenes cannot be exported and says so instead.
   */
  const built = useMemo(() => {
    if (!project) return null;
    try {
      const story = buildEngineStory(project);
      return { story, stats: statsOf(story), error: null as string | null };
    } catch (error) {
      return { story: null, stats: null, error: error instanceof Error ? error.message : String(error) };
    }
  }, [project]);

  if (!project || !built) return null;

  async function handleExport(): Promise<void> {
    if (!project) return;
    setBusy(true);
    try {
      const appVersion = await window.api.app.version().catch(() => null);
      const story = buildEngineStory(project, { appVersion });
      const result = await window.api.engine.save({
        text: serializeEngineStory(story),
        suggestedName: suggestedEngineName(story.title),
        nearPath: filePath,
      });
      if (result) setDone(result);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      showNotice(
        /ENOSPC/.test(code)
          ? "Couldn't export — the disk is full."
          : /EACCES|EPERM/.test(code)
            ? "Couldn't export — that folder is read-only."
            : "Couldn't write the engine file.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    const name = done.filePath.split(/[\\/]/).pop() ?? done.filePath;
    return (
      <div data-engine-done>
        <p className="mb-1 text-sm text-[var(--text)]">Exported {name}</p>
        <p className="mb-4 break-all text-xs text-[var(--text-3)]">
          {done.filePath} · {Math.max(1, Math.round(done.bytes / 1024))} KB
        </p>
        <div className="flex items-center justify-end gap-2">
          <Button intent="ghost" onClick={() => void window.api.engine.reveal(done.filePath)}>
            Show in Folder
          </Button>
          <Button
            intent="primary"
            onClick={() => {
              setDone(null);
              onClose();
            }}
          >
            Done
          </Button>
        </div>
      </div>
    );
  }

  const { story, stats } = built;

  return (
    <>
      <p className="mb-4 text-sm leading-relaxed text-[var(--text-2)]">
        Your story as data a game can run: every scene, line, choice and Dialogue line as plain
        text, with the conditions and effects that steer them. It uses the Spreadsheet's Keys,
        so a translated sheet and this file join line for line.
      </p>

      {story && stats ? (
        <>
          <div className="mb-4 rounded-md border border-[var(--border-soft)] bg-[var(--surface-2-faint)] p-3">
            <div className="scriare-section-label mb-2 text-[var(--text-3)]">What gets written</div>
            <div
              data-engine-stats
              className="flex flex-wrap gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--text-2)]"
            >
              <span>{plural(stats.scenes, "scene", "scenes")}</span>
              <span>{plural(stats.lines, "line", "lines")}</span>
              <span>{plural(stats.choices, "choice", "choices")}</span>
              <span>{plural(stats.dialogue, "dialogue line", "dialogue lines")}</span>
              <span>{plural(story.variables.length, "variable", "variables")}</span>
              <span>{plural(story.characters.length, "character", "characters")}</span>
            </div>
          </div>

          {(story.formattingDropped > 0 || story.blocksDropped > 0) && (
            <div
              data-engine-notice
              className="rounded-md border border-[var(--border-soft)] px-3 py-2.5"
            >
              {story.formattingDropped > 0 && (
                <div
                  data-engine-formatting={story.formattingDropped}
                  className="flex items-start gap-2 text-xs text-[var(--text-2)]"
                >
                  <span className="text-[var(--warning)]">⚠</span>
                  <span>
                    {story.formattingDropped}{" "}
                    {story.formattingDropped === 1 ? "piece of formatting is" : "pieces of formatting are"}{" "}
                    not carried into the engine file (bold, italic, colour…). Every word arrives;
                    only the styling stays behind.
                  </span>
                </div>
              )}
              {story.blocksDropped > 0 && (
                <div
                  data-engine-blocks={story.blocksDropped}
                  className={`flex items-start gap-2 text-xs text-[var(--text-2)] ${
                    story.formattingDropped > 0 ? "mt-1.5" : ""
                  }`}
                >
                  <span className="text-[var(--warning)]">⚠</span>
                  <span>
                    {plural(story.blocksDropped, "block is", "blocks are")} left out: dividers, and
                    choices or Dialogue placed inside another block, which Play Mode doesn't play
                    either.
                  </span>
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <div
          data-engine-error
          className="rounded-md border border-[var(--border-soft)] px-3 py-2.5 text-xs text-[var(--text-2)]"
        >
          {built.error}
        </div>
      )}

      <div className="mt-5 flex items-center justify-end gap-2">
        <Button intent="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          intent="primary"
          data-engine-go
          disabled={busy || !story}
          onClick={() => void handleExport()}
        >
          {busy ? "Exporting…" : "Export for Engine…"}
        </Button>
      </div>
    </>
  );
}
