import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { generateHTML } from "@tiptap/core";
import { useProjectStore } from "../state/projectStore";
import { EMPTY_DOC } from "../types/project";
import { extractChoices } from "../utils/choiceBlocks";
import { READING_COLUMN_CLASS, READING_PROSE_CLASS } from "../utils/readingColumn";
import { splitDocumentIntoSegments } from "./documentSegments";
import { dialogueHoldsPage } from "./blocks/dialogueRuntimeBlock";
import { DIALOGUE_BLOCK_TYPE } from "../types/nodeTypes";
import { resolveMentions } from "../utils/mentions";
import { applySpeakerPrefixes } from "../utils/speakerLines";
import { renderRuntimeBlock } from "./registry";
import { RUNTIME_EXTENSIONS } from "./extensions";
import { VariableReadout } from "./VariableReadout";
import { PLAY_GROUND_CSS } from "./playGroundStyles";
import { LAYER_ORDER, boxLayerCss, collectProjectBoxes } from "../styles/choiceBoxLayer";
import { usePlayGroundStore } from "../state/playGroundStore";
import { READING_GROUNDS } from "../export/readingThemes";
import type { RuntimeContext } from "./types";
import { pruneGates } from "./gates";
import type { GateDecider } from "./gates";
import { evaluateConditions } from "../types/variables";

export function PlayRuntime() {
  const project = useProjectStore((s) => s.project);
  const ground = usePlayGroundStore((s) => s.ground);
  const toggleGround = usePlayGroundStore((s) => s.toggleGround);
  const customCss = usePlayGroundStore((s) => s.customCss);
  const toggleCustomCss = usePlayGroundStore((s) => s.toggleCustomCss);
  const playSceneId = useProjectStore((s) => s.playSceneId);
  const playToken = useProjectStore((s) => s.playToken);
  const goToPlayScene = useProjectStore((s) => s.goToPlayScene);
  const restartPlay = useProjectStore((s) => s.restartPlay);
  const exitPlay = useProjectStore((s) => s.exitPlay);
  const applyVariableActions = useProjectStore((s) => s.applyVariableActions);
  const playVariableValues = useProjectStore((s) => s.playVariableValues);

  const scene = project?.scenes.find((s) => s.id === playSceneId) ?? null;

  // ESC returns to Edit Mode immediately, same as clicking Exit Play. The
  // editor and graph underneath were never unmounted (see App.tsx — they're
  // only CSS-hidden while playing), so the current scene, its scroll
  // position, the graph's pan/zoom, and the selected scene are all exactly
  // as the writer left them.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent): void {
      if (e.key === "Escape") exitPlay();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitPlay]);

  /**
   * Conversation state, for this visit to this scene (v0.66.0).
   *
   * Reset on every scene change rather than persisted — a conversation is
   * a thing that happens now, and "topics exhausted for the rest of the
   * story" is already available to a writer with a variable and a
   * condition, which is what the block is sugar for.
   */
  const [saidLines, setSaidLines] = useState<Record<string, boolean>>({});
  const [transcript, setTranscript] = useState<string[]>([]);
  const [closedDialogues, setClosedDialogues] = useState<Record<string, boolean>>({});

  // On the scene AND on the visit. Keying this on the scene alone left a
  // restart that lands on the scene it was already on with its
  // conversations still exhausted — which the spec caught by restarting
  // and finding the leaving line no longer on offer.
  useEffect(() => {
    setSaidLines({});
    setTranscript([]);
    setClosedDialogues({});
  }, [playSceneId, playToken]);

  const sayLine = useCallback((lineId: string) => {
    setSaidLines((prev) => ({ ...prev, [lineId]: true }));
    setTranscript((prev) => [...prev, lineId]);
  }, []);
  const closeDialogue = useCallback((blockId: string) => {
    // Guarded rather than set blindly: the block reports "nothing left to
    // say" from inside its own render, and an unguarded set would be a
    // state update on every pass.
    setClosedDialogues((prev) => (prev[blockId] ? prev : { ...prev, [blockId]: true }));
  }, []);

  /**
   * The WALK (v0.92.0) — one pass down the scene, from entering it to
   * leaving it. Conversation state above belongs to the VISIT and survives
   * a choice that leads back into the same scene (it always has: the store
   * keeps the same scene id, so nothing above resets). Gate answers belong
   * to the walk, which every navigation starts afresh — a self-loop
   * included — so a hub scene a reader returns to by a choice reads its
   * conditional text against the values that choice just set.
   */
  const [walk, setWalk] = useState(0);
  const goToScene = useCallback(
    (sceneId: string) => {
      setWalk((w) => w + 1);
      goToPlayScene(sceneId);
    },
    [goToPlayScene],
  );

  /**
   * SHOWN IS SHOWN (v0.92.0, W-E1). Each gate is asked once per walk, the
   * first time the walk reaches it, and keeps its answer — so a line said
   * in a conversation below cannot take back, or bring in, text the reader
   * has already read above it. Held in a ref and filled during render: the
   * answer must be fixed by the same pass that first draws the gate, and a
   * state update there would draw it twice. See runtime/gates.ts.
   */
  const walkKey = `${playSceneId ?? ""}|${playToken}|${walk}`;
  const gateAnswers = useRef<{ key: string; answers: Map<string, boolean> }>({
    key: "",
    answers: new Map(),
  });
  if (gateAnswers.current.key !== walkKey) gateAnswers.current = { key: walkKey, answers: new Map() };
  const decideGate: GateDecider = useCallback(
    (path, conditions) => {
      const answers = gateAnswers.current.answers;
      const known = answers.get(path);
      if (known !== undefined) return known;
      const answer = evaluateConditions(conditions, project?.variables ?? [], playVariableValues);
      answers.set(path, answer);
      return answer;
    },
    [project?.variables, playVariableValues],
  );

  const runtimeContext: RuntimeContext = useMemo(
    () => ({
      goToScene,
      applyActions: applyVariableActions,
      // The read side, added with Conditions (v0.30.0) — see runtime/types.ts.
      variables: project?.variables ?? [],
      values: playVariableValues,
      choiceStyles: project?.choiceStyles ?? [],
      entities: project?.entities ?? [],
      playerName: project?.playerName,
      saidLines,
      transcript,
      closedDialogues,
      sayLine,
      closeDialogue,
      decideGate,
    }),
    [
      goToScene,
      applyVariableActions,
      project?.variables,
      project?.choiceStyles,
      project?.entities,
      playVariableValues,
      saidLines,
      transcript,
      closedDialogues,
      sayLine,
      closeDialogue,
      decideGate,
    ],
  );

  const renderedSegments = useMemo(() => {
    if (!scene) return [];
    // v0.35.0 — swap each mention's stored text for the entity's CURRENT
    // name before rendering. The editor doesn't need this (its node view
    // reads the store live), but the runtime renders documents to HTML,
    // where a node's attributes are all there is — so without this pass,
    // renaming a character would update every scene on screen while a
    // player still read the old name.
    const resolved = resolveMentions(scene.content ?? EMPTY_DOC, project?.entities ?? []);
    // v0.37.0 — and then who says each line. Both passes are the same
    // shape: a throwaway copy of the document, correct for this instant,
    // rendered once. Names first, speakers second — a speaker's name is
    // read from the entity list directly, so the order only matters in
    // that both must happen before the document becomes HTML.
    const spoken = applySpeakerPrefixes(resolved, project?.entities ?? [], project?.playerName);
    // v0.92.0 — prose is no longer turned into HTML here, once per scene:
    // a Conditional nested in a callout, quote or list is asked at render
    // time like any other gate (see proseHtml below).
    return splitDocumentIntoSegments(spoken);
  }, [scene, project?.entities]);

  /**
   * A prose segment's HTML with every nested gate asked first ("every gate
   * counts"). Its gates are keyed `p<index>/<n>`, a top-level Conditional's
   * `g<index>`, so the two kinds can never share an answer.
   */
  function proseHtml(content: Parameters<typeof generateHTML>[0], index: number): string {
    try {
      return generateHTML(pruneGates(content, `p${index}`, decideGate), RUNTIME_EXTENSIONS);
    } catch {
      return "";
    }
  }

  /**
   * The segments the reader is allowed to see right now: everything up to
   * and including the first Dialogue that is still open.
   */
  const visibleSegments = useMemo(() => {
    const out: typeof renderedSegments = [];
    for (const segment of renderedSegments) {
      out.push(segment);
      if (
        segment.kind === "block" &&
        segment.node.type === DIALOGUE_BLOCK_TYPE &&
        dialogueHoldsPage(
          segment.node,
          closedDialogues,
          project?.variables ?? [],
          playVariableValues,
          saidLines,
        )
      ) {
        break;
      }
    }
    return out;
  }, [renderedSegments, closedDialogues, saidLines, playVariableValues, project?.variables]);

  // Memoised on the project because collecting these walks every scene.
  // While Play is open the project does not change, so this runs once per
  // play session in practice.
  const projectBoxes = useMemo(() => collectProjectBoxes(project), [project]);

  const hasAnyLinkedChoice = useMemo(
    () => (scene ? extractChoices(scene.content).some((c) => c.targetSceneId) : false),
    [scene],
  );

  if (!project) return null;

  return (
    // The editor and graph are only CSS-hidden while playing (see App.tsx),
    // so the writing surface is still in the DOM underneath this. Marking
    // the runtime's own root means anything asking "what does the player
    // see?" — a test, a screenshot, a future export — can tell the two
    // apart instead of reading whichever matched first.
    <div
      data-play-root
      // v0.57.0 — the surface declares which reading ground it is on, and
      // the block below paints it. Until now Play inherited the writer's
      // theme from :root, so the rehearsal and the exported file were two
      // different-looking things.
      data-ground={ground}
      className="absolute inset-0 z-10 flex flex-col bg-[var(--bg)]"
    >
      <style>{PLAY_GROUND_CSS}</style>
      {/* The same cascade the exported page is built on (v0.80.0). The
          generated box rules go in a layer so the writer's own stylesheet,
          which is unlayered, wins over them without anyone typing
          `!important` — see styles/choiceBoxLayer.ts for the whole
          arrangement. Play Mode has no build step, so the boxes are
          collected from the project; both routes end at the same class,
          because the class is derived from the box's values. */}
      <style>{`${LAYER_ORDER}\n${boxLayerCss(projectBoxes)}`}</style>
      {/* THE STORY'S OWN STYLESHEET, UNSCOPED AND ONLY WHILE PLAYING.
          Unscoped is the deliberate half: scoping it to this root would
          make `body` and `html` rules silently do nothing here and work in
          the export, which is the one thing a preview must not do. The
          cost is that a stylesheet can make a mess of the app's own chrome
          while Play is open — recoverable two ways that do not depend on
          anything being clickable: Esc exits Play, and this bar's switch
          takes the stylesheet off. Both are why the switch exists. */}
      {customCss && project.stylesheet ? (
        <style data-play-custom-css>{project.stylesheet}</style>
      ) : null}
      <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-4 py-2">
        <span className="scriare-section-label text-[var(--accent)]">
          ▶ Playing — {project.name}
        </span>
        <div className="flex items-center gap-3">
          {/* Only when there is something to switch OFF. A control that
              does nothing is a question the writer has to answer before
              they can ignore it. */}
          {project.stylesheet ? (
            <button
              type="button"
              data-play-css-switch
              aria-pressed={customCss}
              onClick={toggleCustomCss}
              title={
                customCss
                  ? "Showing your stylesheet — click to see the story without it"
                  : "Your stylesheet is off — click to put it back on"
              }
              className={`rounded border px-2 py-0.5 text-xs scriare-colors ${
                customCss
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--text-3)] hover:text-[var(--text-2)]"
              }`}
            >
              CSS
            </button>
          ) : null}
          <GroundSwitch ground={ground} onToggle={toggleGround} />
          {/* v0.35.0 — this used to be a second "Exit Play" button, a few
              pixels below the one in the top bar, which stays on screen
              during Play. Two identical buttons is one too many: the way out
              is the button you came in by, in the place you pressed it. What
              belongs here is the thing the top bar can't say — that Esc
              works too. */}
          <span className="select-none text-xs text-[var(--text-3)]">Esc to exit</span>
        </div>
      </div>

      {/*
        v0.90.0 — the reading column is CENTRED IN THE WINDOW when it fits
        in it, and behaves exactly as it always has when it does not.

        A short scene pinned to the top of a maximized window, with its
        choices stranded halfway up and a third of the screen black beneath
        them, reads as a page that has not finished loading. It is a
        reading surface; a short passage should look composed on it.

        `my-auto` inside a flex column rather than `justify-center`, and the
        difference is the whole reason this is safe: auto margins resolve to
        ZERO once the content is taller than the container, so a long scene
        scrolls from its first line in the normal way. `justify-center`
        would keep centring and clip the top of a long scene out of reach,
        which is the classic version of this bug.
      */}
      <div className="flex flex-1 flex-col overflow-y-auto px-8 py-10">
        <div className={`${READING_COLUMN_CLASS} my-auto`}>
          {!scene ? (
            <div className="text-sm text-[var(--text-3)]">
              This story doesn't have a scene to start from yet.
            </div>
          ) : (
            // Keyed by scene id so React remounts this on every scene
            // change — that remount is what triggers the CSS fade-in below,
            // a simple, dependency-free transition (see .runtime-scene-fade
            // in styles/index.css).
            <div key={scene.id} className="scriare-scene runtime-scene-fade">
              <h1 className="scriare-scene-title mb-6 text-2xl font-semibold text-[var(--text)]">
                {scene.title || "Untitled scene"}
              </h1>

              {/*
                THE PAGE WAITS (v0.66.0). Everything below an open Dialogue
                is held back until the conversation closes — which is what
                turns a scene from prose-then-a-menu into beats: prose, a
                conversation, more prose, a choice.

                Measured before it was written: the runtime paints every
                segment of a scene at once, so prose after a Choice Block
                is already on screen before the reader has chosen. A
                conversation must not inherit that.
              */}
              {visibleSegments.map((segment, index) =>
                segment.kind === "block" ? (
                  renderRuntimeBlock(segment.node, runtimeContext, index)
                ) : (
                  <div
                    key={index}
                    // v0.80.0 — carries the contract class as well as its
                    // own typography. docs/export.md has claimed since
                    // v0.48.0 that these names are "the same in the editor,
                    // in Play Mode and in the export"; for the prose
                    // wrapper, the choices column and the ending card it
                    // simply was not, and a writer's stylesheet would have
                    // worked in the exported file and done nothing in the
                    // preview. Additive: nothing in the app styles
                    // .scriare-prose, so this changes no pixel.
                    className={`scriare-prose ${READING_PROSE_CLASS}`}
                    dangerouslySetInnerHTML={{ __html: proseHtml(segment.content, index) }}
                  />
                ),
              )}

              {!hasAnyLinkedChoice && (
                // --surface-2, not --overlay: --overlay is the scrim drawn BEHIND a
              // dialog, so on a light theme this card came out as a heavy grey
              // slab across the page (v0.46.0). An ending is a panel on the
              // page, and panels are surfaces.
              <div className="scriare-ending mt-10 flex flex-col items-center gap-4 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-2)] px-8 py-10 text-center">
                  <div className="text-lg font-semibold tracking-wide text-[var(--text-2)]">The End</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={restartPlay}
                      className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-text-on)] hover:bg-[var(--accent-hover)]"
                    >
                      ↺ Restart Story
                    </button>
                    <button
                      type="button"
                      onClick={exitPlay}
                      className="rounded-md border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-2)] hover:bg-[var(--surface-2)]"
                    >
                      ✎ Return to Editor
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <VariableReadout variables={project.variables} values={playVariableValues} />
    </div>
  );
}

/**
 * The ground switch (v0.57.0).
 *
 * THE SAME CONTROL THE READER GETS. The exported page's bar carries one
 * button labelled with the ground you would switch TO — "Paper" while you
 * are on Night — with that same sentence as its accessible name (see
 * export/pageRuntime.ts). This is that button, in the same corner, doing
 * the same thing, because the argument for putting grounds in Play at all
 * is that Play should be a rehearsal of the finished file rather than a
 * preview of the draft. A second, cleverer control here would undo that.
 *
 * The label comes from READING_GROUNDS rather than from two string
 * literals, so renaming a ground renames it in all three places at once.
 */
function GroundSwitch({ ground, onToggle }: { ground: string; onToggle: () => void }) {
  const other = READING_GROUNDS.find((g) => g.id !== ground) ?? READING_GROUNDS[0];
  return (
    <button
      type="button"
      data-play-ground-switch
      onClick={onToggle}
      aria-label={`Switch to the ${other.label} ground`}
      title={`Switch to the ${other.label} ground — what your reader sees`}
      className="rounded border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--text-2)] scriare-colors hover:bg-[var(--surface-2-faint)] hover:text-[var(--text)]"
    >
      {other.label}
    </button>
  );
}
