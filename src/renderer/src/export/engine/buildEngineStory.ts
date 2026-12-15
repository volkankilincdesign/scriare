import type { JSONContent } from "@tiptap/react";
import type { Project } from "../../types/project";
import { EMPTY_DOC } from "../../types/project";
import type { Variable, VariableAction, VariableCondition } from "../../types/variables";
import { COMPARATORS_BY_TYPE, lockSentence } from "../../types/variables";
import { speakerName, playerLabel, nodeSpeaker } from "../../types/speaker";
import type { Speaker } from "../../types/speaker";
import { readChoiceBlockOptions } from "../../utils/choiceBlocks";
import { extractDialogueLines } from "../../utils/dialogueBlocks";
import { mentionResolver, resolveMentions } from "../../utils/mentions";
import { storyOrder } from "../../utils/contentTree";
import { splitDocumentIntoSegments } from "../../runtime/documentSegments";
import { CHOICE_BLOCK_TYPE, DIALOGUE_BLOCK_TYPE } from "../../types/nodeTypes";
import { CONDITIONAL_BLOCK_TYPE } from "../../utils/choiceBlockEditing";
import {
  dialogueKey,
  optionKey,
  reasonKey,
  replyKey,
  sceneKey,
  textKey,
  variableDisplayKeys,
} from "../sheet/sheetKeys";
import { countFormatting, toPlainText } from "./toPlainText";
import {
  ENGINE_FEATURE_LEVEL,
  ENGINE_FORMAT,
  ENGINE_FORMAT_VERSION,
} from "./types";
import type {
  EngineCharacter,
  EngineChoiceStep,
  EngineComparator,
  EngineCondition,
  EngineConditionalStep,
  EngineDialogueLine,
  EngineDialogueStep,
  EngineEffect,
  EngineLineForm,
  EngineLineStep,
  EngineLockReason,
  EngineOption,
  EngineScene,
  EngineSpeaker,
  EngineStep,
  EngineStory,
  EngineValue,
  EngineVariable,
} from "./types";

/**
 * A project, turned into an engine file (E2.1).
 *
 * The contract is `docs/engine-format.md`; this function is held to it by
 * `tests/engine-export.spec.mjs`. It is PURE: no store, no clock, no
 * randomness, so exporting an unchanged story twice gives byte-identical
 * files (`serializeEngineStory`).
 *
 * REUSE, NEVER RE-DERIVE. Everything below that the app already decides
 * somewhere is asked of the code that decides it, so the engine file
 * cannot quietly disagree with what the writer saw:
 *
 *   - `storyOrder` (utils/contentTree) — scene order, shared with the
 *     Script export;
 *   - `resolveMentions` — names, as Play Mode and the page resolve them;
 *   - `splitDocumentIntoSegments` — which top-level blocks are runtime
 *     blocks, as Play Mode and the page split a scene;
 *   - `readChoiceBlockOptions`, `extractDialogueLines` — choices and lines;
 *   - `lockSentence` — the sentence a locked option shows, the very
 *     function that fills the page's `r`;
 *   - `speakerName` — who is speaking, and when an attribution is void;
 *   - `export/sheet/sheetKeys` and `toPlainText`'s `flattenInline` — the
 *     Spreadsheet's Keys and its strings, so the two exports join.
 *
 * What it does decide for itself is only what the format adds: plain-text
 * forms, coercing values once at export (§5.1), and normalising comparators
 * and operations to what the app's evaluator would do with them anyway.
 */

export interface BuildEngineOptions {
  /** The app's version, for `generator`. Informational; omitted → "Scriare". */
  appVersion?: string | null;
}

/** The exact bytes of an engine file: two-space JSON, LF, one trailing newline. */
export function serializeEngineStory(story: EngineStory): string {
  return `${JSON.stringify(story, null, 2)}\n`;
}

const ALL_COMPARATORS: ReadonlySet<string> = new Set(["eq", "neq", "gt", "gte", "lt", "lte"]);

/** The app's coercion (`evaluateCondition`, `applyVariableAction`), applied once, here. */
function coerce(type: Variable["type"], raw: unknown): EngineValue {
  if (type === "number") {
    const n = typeof raw === "number" ? raw : Number(raw) || 0;
    // JSON has no NaN or Infinity. The app would carry one along and fail
    // every comparison with it; a file cannot, so it becomes the number
    // the app falls back to everywhere else.
    return Number.isFinite(n) ? n : 0;
  }
  if (type === "boolean") return typeof raw === "boolean" ? raw : Boolean(raw);
  return typeof raw === "string" ? raw : String(raw ?? "");
}

/** A value with no variable to type it (a condition on a deleted one). */
function primitive(raw: unknown): EngineValue {
  if (typeof raw === "boolean" || typeof raw === "string") return raw;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  return "";
}

/** How a container names the lines inside it (§4.1). Innermost wins. */
interface FormContext {
  form: EngineLineForm;
  number?: number;
}

export function buildEngineStory(project: Project, options: BuildEngineOptions = {}): EngineStory {
  const entities = project.entities ?? [];
  const variables = project.variables ?? [];
  const variableById = new Map(variables.map((v) => [v.id, v]));
  const resolve = mentionResolver(entities);

  const ordered = storyOrder(project.content ?? [], project.scenes ?? []);
  if (ordered.length === 0) {
    throw new Error("A story needs at least one scene before it can be exported for an engine.");
  }
  const sceneIds = new Set(ordered.map((entry) => entry.scene.id));

  let formattingDropped = 0;
  let blocksDropped = 0;
  /** Every Key the file holds, for the variable rows' collision rule. */
  const taken = new Set<string>();

  // ── speakers ─────────────────────────────────────────────────────────
  // `speakerName` decides whether an attribution still names somebody: a
  // deleted entity, a location, or a character with a blank name all come
  // back null, and the line is narration — what the app shows on screen.
  const speaker = (raw: Speaker | unknown): EngineSpeaker => {
    const value = nodeSpeaker({ speaker: raw });
    if (!value) return null;
    return speakerName(value, entities, project.playerName) === null ? null : value;
  };

  // ── conditions and effects ───────────────────────────────────────────
  const condition = (c: VariableCondition): EngineCondition => {
    const variable = variableById.get(c.variableId);
    if (!variable) {
      return {
        variable: null,
        compare: (ALL_COMPARATORS.has(c.comparator) ? c.comparator : "eq") as EngineComparator,
        value: primitive(c.value),
        not: Boolean(c.negate),
      };
    }
    // A comparator the type does not offer is treated as `eq` by the
    // app's evaluator; written as `eq`, so no runtime has to know that.
    const offered = COMPARATORS_BY_TYPE[variable.type].some((o) => o.value === c.comparator);
    return {
      variable: variable.id,
      compare: (offered ? c.comparator : "eq") as EngineComparator,
      value: coerce(variable.type, c.value),
      not: Boolean(c.negate),
    };
  };
  const conditions = (list: VariableCondition[] | undefined): EngineCondition[] =>
    (Array.isArray(list) ? list : []).map(condition);

  const effects = (list: VariableAction[] | undefined): EngineEffect[] => {
    const out: EngineEffect[] = [];
    for (const action of Array.isArray(list) ? list : []) {
      const variable = variableById.get(action.variableId);
      // The app ignores an action on a deleted variable; so does the file.
      if (!variable) continue;
      if (variable.type === "number") {
        const op = action.operation === "add" || action.operation === "subtract" ? action.operation : "set";
        out.push({ variable: variable.id, op, value: coerce("number", action.value) });
      } else if (variable.type === "boolean") {
        if (action.operation === "toggle") out.push({ variable: variable.id, op: "toggle" });
        else out.push({ variable: variable.id, op: "set", value: coerce("boolean", action.value) });
      } else {
        out.push({ variable: variable.id, op: "set", value: coerce("string", action.value) });
      }
    }
    return out;
  };

  /** The page's `r`, with the Spreadsheet's Key when the writer wrote it. */
  const lockReason = (
    whenUnmet: "hide" | "lock",
    written: string | undefined,
    list: VariableCondition[] | undefined,
    ownerKey: string,
  ): EngineLockReason | null => {
    if (whenUnmet !== "lock") return null;
    const text = lockSentence(written, list, variables);
    if (!text) return null;
    return { key: written?.trim() ? reasonKey(ownerKey) : null, text };
  };

  // ── scenes ───────────────────────────────────────────────────────────
  const scenes: EngineScene[] = ordered.map(({ scene, folders }) => {
    const resolved = resolveMentions(scene.content ?? EMPTY_DOC, entities);
    // The sheet's per-scene numbers, used only by its fallback Keys.
    const counters = { T: 0, C: 0, D: 0 };

    const key = sceneKey(scene);
    taken.add(key);

    const line = (node: JSONContent, context: FormContext | null): EngineLineStep | null => {
      const { text, dropped } = toPlainText(node, resolve);
      if (!text) return null;
      counters.T += 1;
      formattingDropped += dropped;
      const own = textKey(node, scene.id, counters.T);
      taken.add(own);
      const form: FormContext =
        node.type === "heading"
          ? { form: "heading" }
          : node.type === "codeBlock"
            ? { form: "code" }
            : (context ?? { form: "paragraph" });
      // Built field by field because the spec fixes the key order (§3.1),
      // and `level` / `number` sit between `form` and `speaker`.
      const step = { kind: "line", key: own, form: form.form } as EngineLineStep;
      if (form.form === "heading") {
        const level = Number(node.attrs?.level);
        step.level = Number.isInteger(level) && level >= 1 && level <= 6 ? level : 1;
      }
      if (form.form === "number") step.number = form.number ?? 1;
      step.speaker = speaker(node.attrs?.speaker);
      step.text = text;
      return step;
    };

    /** Prose, flattened by the table in §4.1, into `out`. */
    const prose = (
      node: JSONContent,
      context: FormContext | null,
      out: (EngineLineStep | EngineConditionalStep)[],
    ): void => {
      switch (node.type) {
        case "paragraph":
        case "heading":
        case "codeBlock": {
          const step = line(node, context);
          if (step) out.push(step);
          return;
        }
        case "horizontalRule":
          blocksDropped += 1;
          return;
        case CHOICE_BLOCK_TYPE:
        case DIALOGUE_BLOCK_TYPE:
          // Below the top level, no runtime makes these interactive. v1
          // leaves them out and says so (§4.4) rather than invent a rule.
          blocksDropped += 1;
          return;
        case CONDITIONAL_BLOCK_TYPE: {
          const gated = conditional(node, context);
          if (gated) out.push(...gated);
          return;
        }
        case "bulletList":
          for (const item of node.content ?? []) {
            for (const child of item.content ?? []) prose(child, { form: "bullet" }, out);
          }
          return;
        case "orderedList": {
          const start = Number(node.attrs?.start);
          const first = Number.isInteger(start) ? start : 1;
          (node.content ?? []).forEach((item, index) => {
            for (const child of item.content ?? []) {
              prose(child, { form: "number", number: first + index }, out);
            }
          });
          return;
        }
        case "blockquote":
          for (const child of node.content ?? []) prose(child, { form: "quote" }, out);
          return;
        case "callout":
          for (const child of node.content ?? []) prose(child, { form: "callout" }, out);
          return;
        default:
          for (const child of node.content ?? []) prose(child, context, out);
      }
    };

    /**
     * A Conditional, nested or not. "Every gate counts" (W-E1 answer 6):
     * one inside another nests, and a runtime evaluates both. One with no
     * conditions is just its text; one with no text is nothing.
     */
    const conditional = (
      node: JSONContent,
      context: FormContext | null,
    ): (EngineLineStep | EngineConditionalStep)[] | null => {
      const inner: (EngineLineStep | EngineConditionalStep)[] = [];
      for (const child of node.content ?? []) prose(child, context, inner);
      if (inner.length === 0) return null;
      const when = conditions(node.attrs?.conditions as VariableCondition[] | undefined);
      if (when.length === 0) return inner;
      return [{ kind: "conditional", when, steps: inner }];
    };

    const choice = (node: JSONContent): EngineChoiceStep | null => {
      const list: EngineOption[] = [];
      for (const option of readChoiceBlockOptions(node, resolve)) {
        const { text, dropped } = option.node
          ? toPlainText(option.node, resolve)
          : { text: option.text.trim(), dropped: 0 };
        // The sheet numbers only options it writes a row for.
        const n = text ? (counters.C += 1) : counters.C + 1;
        // An option with nowhere to go is a dead button: the page skips
        // it, Check Story reports it, and the file leaves it out (§4.4).
        const target = option.targetSceneId;
        if (!target || !sceneIds.has(target)) continue;
        formattingDropped += dropped;
        const own = option.node ? optionKey(option.node, scene.id, n) : option.id;
        taken.add(own);
        const reason = lockReason(option.whenUnmet, option.lockReason, option.conditions, own);
        if (reason?.key) taken.add(reason.key);
        list.push({
          key: own,
          text,
          speaker: speaker(option.speaker),
          target,
          when: conditions(option.conditions),
          whenUnmet: option.whenUnmet,
          lockReason: reason,
          effects: effects(option.actions),
        });
      }
      return list.length > 0 ? { kind: "choice", options: list } : null;
    };

    const dialogue = (node: JSONContent): EngineDialogueStep | null => {
      const lines: EngineDialogueLine[] = [];
      for (const said of extractDialogueLines(node, resolve)) {
        counters.D += 1;
        const own = dialogueKey(said.id, scene.id, counters.D);
        taken.add(own);
        if (said.node) formattingDropped += countFormatting(said.node);
        const leaving = said.after === "leave";
        const replyText = said.reply.trim();
        // A leaving line's reply is never shown (the page turns the scene
        // at once), so the file does not carry it.
        const reply =
          !leaving && replyText
            ? { key: replyKey(own), speaker: speaker(said.replySpeaker), text: replyText }
            : null;
        if (reply) taken.add(reply.key);
        const reason = lockReason(said.whenUnmet, said.lockReason, said.conditions, own);
        if (reason?.key) taken.add(reason.key);
        const target =
          leaving && said.targetSceneId && sceneIds.has(said.targetSceneId) ? said.targetSceneId : null;
        lines.push({
          key: own,
          text: said.text.trim(),
          speaker: speaker(said.speaker),
          reply,
          after: said.after === "end" || leaving ? said.after : "stay",
          target,
          repeatable: said.repeatable,
          when: conditions(said.conditions),
          whenUnmet: said.whenUnmet,
          lockReason: reason,
          effects: effects(said.actions),
        });
      }
      if (lines.length === 0) return null;
      return { kind: "dialogue", id: (node.attrs?.blockId as string) ?? "", lines };
    };

    const steps: EngineStep[] = [];
    for (const segment of splitDocumentIntoSegments(resolved)) {
      if (segment.kind === "prose") {
        const out: (EngineLineStep | EngineConditionalStep)[] = [];
        for (const node of segment.content.content ?? []) prose(node, null, out);
        steps.push(...out);
        continue;
      }
      const node = segment.node;
      if (node.type === CONDITIONAL_BLOCK_TYPE) {
        const gated = conditional(node, null);
        if (gated) steps.push(...gated);
      } else if (node.type === CHOICE_BLOCK_TYPE) {
        const step = choice(node);
        if (step) steps.push(step);
      } else if (node.type === DIALOGUE_BLOCK_TYPE) {
        const step = dialogue(node);
        if (step) steps.push(step);
      }
    }

    return {
      id: scene.id,
      key,
      title: scene.title?.trim() || "Untitled scene",
      group: folders.map((folder) => folder.name),
      steps,
    };
  });

  // ── variables, characters, header ────────────────────────────────────
  const displayKeys = new Map(
    variableDisplayKeys(variables, taken).map((entry) => [entry.variable.id, entry.key]),
  );
  const engineVariables: EngineVariable[] = variables.map((variable) => ({
    id: variable.id,
    name: variable.name,
    displayName: variable.displayName?.trim() || null,
    displayKey: displayKeys.get(variable.id) ?? null,
    type: variable.type,
    default: coerce(variable.type, variable.defaultValue),
  }));

  const characters: EngineCharacter[] = entities
    .filter((e) => e.kind === "character" && e.name.trim())
    .map((e) => ({ id: e.id, name: e.name.trim() }));

  const declared = project.startSceneId;
  const startScene = declared && sceneIds.has(declared) ? declared : ordered[0].scene.id;
  const version = options.appVersion?.trim();

  return {
    format: ENGINE_FORMAT,
    formatVersion: ENGINE_FORMAT_VERSION,
    featureLevel: ENGINE_FEATURE_LEVEL,
    generator: version ? `Scriare ${version}` : "Scriare",
    title: project.name ?? "",
    author: project.author?.trim() || null,
    language: project.language?.trim() || null,
    playerName: playerLabel(project.playerName),
    startScene,
    formattingDropped,
    blocksDropped,
    variables: engineVariables,
    characters,
    scenes,
  };
}
