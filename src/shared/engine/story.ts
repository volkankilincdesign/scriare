/**
 * Loading an engine file, for the reference runtime (E3.2).
 *
 * Reads `.scriare-engine` text only, never a `.scriare` file: the reference
 * runtime stands where a game's runtime stands, so it tests the exporter
 * as well as the rules. Validation is the load-time half of
 * docs/engine-format.md §6.6. The codes are final since G2, each held by a
 * fixture in conformance/errors/; the checks here are the ones a runtime
 * needs in order to never meet a dangling reference, or a value of the
 * wrong shape, while playing.
 */
import type { EngineCharacter, EngineScene, EngineStory, EngineVariable } from "./format";

/** The formatVersion this runtime reads, and the featureLevel it understands. */
export const READS_FORMAT_VERSION = 1;
export const READS_FEATURE_LEVEL = 1;

const KNOWN_KINDS = new Set(["line", "conditional", "choice", "dialogue"]);

export type LoadErrorCode =
  | "empty"
  | "parse_error"
  | "bad_format"
  | "unsupported_version"
  | "unknown_step"
  | "missing_target";

export class StoryError extends Error {
  readonly code: LoadErrorCode;
  constructor(code: LoadErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "StoryError";
  }
}

/** A loaded, checked story with its lookups built once. */
export interface Story {
  data: EngineStory;
  scenes: ReadonlyMap<string, EngineScene>;
  variables: ReadonlyMap<string, EngineVariable>;
  characters: ReadonlyMap<string, EngineCharacter>;
}

/** Parse and validate engine-file text. Throws a StoryError naming the problem. */
export function loadStory(text: string): Story {
  // A byte-order mark is not part of the format (§3.1: the exporter never
  // writes one), but an editor may add one when a writer saves the file by
  // hand. Ignore it, as Godot's file reader does, rather than refuse the file.
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  if (text.trim() === "") throw new StoryError("empty", "The file is empty.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new StoryError("parse_error", `The file is not valid JSON: ${(error as Error).message}`);
  }
  return fromData(data);
}

/** "A line in …" → "a line in …", for a message that names it mid-sentence. */
const lower = (where: string): string => where.charAt(0).toLowerCase() + where.slice(1);

/** A value in a message: a string in quotes, a missing one as "missing". */
const described = (value: unknown): string =>
  typeof value === "string" ? `"${value}"` : value === undefined || value === null ? "missing" : String(value);

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Validate an already-parsed document.
 *
 * One walk, in file order, and the first problem wins (G2): the document's
 * shape (a list where the format has a list, an object where it has an
 * object: `bad_format`), unknown step kinds (`unknown_step`) and dangling
 * references (`missing_target`), each checked where the walk meets it.
 * The shape is checked so that a hand-edited file is refused with a
 * sentence instead of crashing the runner; fields the runner only prints
 * (a line's text) are not. Scriare for Godot's ScriareStory._check walks
 * the same way, so both name the same first problem.
 */
export function fromData(raw: unknown): Story {
  const bad = (message: string): never => {
    throw new StoryError("bad_format", message);
  };
  if (!isObject(raw)) bad("This is not a Scriare engine file (it is not a JSON object).");
  const data = raw as unknown as EngineStory;
  if (data.format !== "scriare-engine") {
    bad(
      typeof data.format === "string"
        ? `This is not a Scriare engine file (its "format" is "${data.format}", not "scriare-engine").`
        : `This is not a Scriare engine file (it has no "format" of "scriare-engine").`,
    );
  }
  if (data.formatVersion !== READS_FORMAT_VERSION) {
    const newer = typeof data.formatVersion === "number" && data.formatVersion > READS_FORMAT_VERSION;
    throw new StoryError(
      "unsupported_version",
      `This file is formatVersion ${described(data.formatVersion)}; this runtime reads ${READS_FORMAT_VERSION}.` +
        (newer ? " A newer version of the runtime is needed to play it." : ""),
    );
  }

  /** `value` must be a list, and every entry in it an object. */
  const objects = (value: unknown, what: string): Record<string, unknown>[] => {
    if (!Array.isArray(value)) bad(`${what} is missing or is not a list.`);
    for (const entry of value as unknown[]) if (!isObject(entry)) bad(`${what} has an entry that is not an object.`);
    return value as Record<string, unknown>[];
  };
  const variables = new Map(objects(data.variables, `"variables"`).map((v) => [v.id as string, v as unknown as EngineVariable]));
  const characters = new Map(objects(data.characters, `"characters"`).map((c) => [c.id as string, c as unknown as EngineCharacter]));
  const scenes = new Map(objects(data.scenes, `"scenes"`).map((s) => [s.id as string, s as unknown as EngineScene]));

  const missing = (what: string): never => {
    throw new StoryError("missing_target", what);
  };
  if (data.startScene === undefined || data.startScene === null) missing(`The file names no start scene ("startScene").`);
  if (!scenes.has(data.startScene)) missing(`The start scene "${String(data.startScene)}" is not in the file.`);

  const checkSpeaker = (speaker: unknown, where: string): void => {
    if (speaker !== null && speaker !== "@player" && !characters.has(speaker as string)) {
      missing(`${where} names a speaker "${String(speaker)}" that is not in the file.`);
    }
  };
  const checkWhen = (when: unknown, where: string): void => {
    for (const c of objects(when, `"when" in ${lower(where)}`)) {
      if (c.variable !== null && !variables.has(c.variable as string)) {
        missing(`${where} tests a variable "${String(c.variable)}" that is not in the file.`);
      }
    }
  };
  const checkEffects = (effects: unknown, where: string): void => {
    for (const e of objects(effects, `"effects" in ${lower(where)}`)) {
      if (!variables.has(e.variable as string)) missing(`${where} changes a variable "${String(e.variable)}" that is not in the file.`);
    }
  };

  const checkSteps = (steps: unknown, where: string): void => {
    if (!Array.isArray(steps)) bad(`"steps" in ${where} is missing or is not a list.`);
    for (const step of steps as unknown[]) {
      if (!isObject(step)) bad(`A step in ${where} is not an object.`);
      const s = step as Record<string, unknown>;
      const kind = s.kind;
      if (typeof kind !== "string" || !KNOWN_KINDS.has(kind)) {
        throw new StoryError(
          "unknown_step",
          `Step kind "${String(kind)}" in ${where} needs a runtime that reads feature level ${String(s.requires ?? "?")}; ` +
            `this one reads ${READS_FEATURE_LEVEL}.`,
        );
      }
      if (kind === "line") checkSpeaker(s.speaker, `A line in ${where}`);
      else if (kind === "conditional") {
        checkWhen(s.when, `A conditional in ${where}`);
        checkSteps(s.steps, where);
      } else if (kind === "choice") {
        for (const o of objects(s.options, `"options" in a choice in ${where}`)) {
          const at = `An option in ${where}`;
          if (!scenes.has(o.target as string)) missing(`${at} leads to "${String(o.target)}", which is not in the file.`);
          checkSpeaker(o.speaker, at);
          checkWhen(o.when, at);
          checkEffects(o.effects, at);
        }
      } else if (kind === "dialogue") {
        for (const l of objects(s.lines, `"lines" in a dialogue in ${where}`)) {
          const at = `A dialogue line in ${where}`;
          if (l.target !== null && !scenes.has(l.target as string)) {
            missing(`${at} leads to "${String(l.target)}", which is not in the file.`);
          }
          checkSpeaker(l.speaker, at);
          if (l.reply !== null && l.reply !== undefined) {
            if (!isObject(l.reply)) bad(`"reply" in ${lower(at)} is not an object.`);
            checkSpeaker((l.reply as Record<string, unknown>).speaker, `A reply in ${where}`);
          }
          checkWhen(l.when, at);
          checkEffects(l.effects, at);
        }
      }
    }
  };
  for (const scene of scenes.values()) checkSteps(scene.steps, `scene "${String(scene.title)}"`);

  return { data, scenes, variables, characters };
}

/** The name to show for a speaker: a character's, the player's, or none. */
export function speakerName(story: Story, speaker: string | null): string | null {
  if (speaker === null) return null;
  if (speaker === "@player") return story.data.playerName;
  return story.characters.get(speaker)?.name ?? null;
}
