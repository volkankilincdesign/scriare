/**
 * The Scriare engine format, formatVersion 1, as TypeScript.
 *
 * Written in E2.1 as renderer/src/export/engine/types.ts and MOVED here in
 * E3.2, unchanged, so the reference runtime beside it (and the main
 * process, if it ever needs them) can read the same types without the
 * shared folder reaching into the renderer. The renderer's types.ts
 * re-exports everything from here, so nothing that imported it moved.
 *
 * One to one with `docs/engine-format.schema.json` and the tables in
 * `docs/engine-format.md` §3. Field ORDER matters here as well as field
 * names: the file is written with `JSON.stringify` and the spec fixes the
 * key order, so `buildEngineStory` builds every object literal in the
 * order these interfaces list their fields.
 */

export const ENGINE_FORMAT = "scriare-engine";
export const ENGINE_FORMAT_VERSION = 1;
/** Bumped for each additive feature a runtime must know about (§3.2). */
export const ENGINE_FEATURE_LEVEL = 1;
export type EngineValue = number | boolean | string;
export type EngineVariableType = "number" | "boolean" | "string";
export type EngineComparator = "eq" | "neq" | "gt" | "gte" | "lt" | "lte";
export type EngineOperation = "set" | "add" | "subtract" | "toggle";
/** A character id, `"@player"`, or null for narration (§3.7). */
export type EngineSpeaker = string | null;

export interface EngineVariable {
  id: string;
  name: string;
  displayName: string | null;
  displayKey: string | null;
  type: EngineVariableType;
  default: EngineValue;
}

export interface EngineCharacter {
  id: string;
  name: string;
}

export interface EngineCondition {
  /** Null when the variable was deleted: always false, `not` not applied. */
  variable: string | null;
  compare: EngineComparator;
  value: EngineValue;
  not: boolean;
}

export interface EngineEffect {
  variable: string;
  op: EngineOperation;
  /** Absent for `toggle`. */
  value?: EngineValue;
}

export interface EngineLockReason {
  /** The Spreadsheet's `-why` Key when the writer wrote the sentence; null when built. */
  key: string | null;
  text: string;
}

export type EngineLineForm = "paragraph" | "heading" | "bullet" | "number" | "quote" | "callout" | "code";

export interface EngineLineStep {
  kind: "line";
  key: string;
  form: EngineLineForm;
  /** Only when `form` is `heading`. */
  level?: number;
  /** Only when `form` is `number`. */
  number?: number;
  speaker: EngineSpeaker;
  text: string;
}

export interface EngineConditionalStep {
  kind: "conditional";
  when: EngineCondition[];
  steps: (EngineLineStep | EngineConditionalStep)[];
}

export interface EngineOption {
  key: string;
  text: string;
  speaker: EngineSpeaker;
  target: string;
  when: EngineCondition[];
  whenUnmet: "hide" | "lock";
  lockReason: EngineLockReason | null;
  effects: EngineEffect[];
}

export interface EngineChoiceStep {
  kind: "choice";
  options: EngineOption[];
}

export interface EngineReply {
  key: string;
  speaker: EngineSpeaker;
  text: string;
}

export interface EngineDialogueLine {
  key: string;
  text: string;
  speaker: EngineSpeaker;
  reply: EngineReply | null;
  after: "stay" | "end" | "leave";
  target: string | null;
  repeatable: boolean;
  when: EngineCondition[];
  whenUnmet: "hide" | "lock";
  lockReason: EngineLockReason | null;
  effects: EngineEffect[];
}

export interface EngineDialogueStep {
  kind: "dialogue";
  id: string;
  lines: EngineDialogueLine[];
}

export type EngineStep = EngineLineStep | EngineConditionalStep | EngineChoiceStep | EngineDialogueStep;

export interface EngineScene {
  id: string;
  key: string;
  title: string;
  group: string[];
  steps: EngineStep[];
}

export interface EngineStory {
  format: typeof ENGINE_FORMAT;
  formatVersion: typeof ENGINE_FORMAT_VERSION;
  featureLevel: number;
  generator: string;
  title: string;
  author: string | null;
  language: string | null;
  playerName: string;
  startScene: string;
  formattingDropped: number;
  blocksDropped: number;
  variables: EngineVariable[];
  characters: EngineCharacter[];
  scenes: EngineScene[];
}
