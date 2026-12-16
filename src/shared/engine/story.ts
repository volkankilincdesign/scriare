/**
 * Loading an engine file, for the reference runtime (E3.2).
 *
 * Reads `.scriare-engine` text only, never a `.scriare` file: the reference
 * runtime stands where a game's runtime stands, so it tests the exporter
 * as well as the rules. Validation is the load-time half of
 * docs/engine-format.md §6.6. The codes are the contract G2 finalises with
 * its fixtures; the checks here are the ones a runtime needs in order to
 * never meet a dangling reference while playing.
 */
import type {
  EngineCharacter,
  EngineCondition,
  EngineScene,
  EngineStep,
  EngineStory,
  EngineVariable,
} from "./format";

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
  if (text.trim() === "") throw new StoryError("empty", "The file is empty.");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new StoryError("parse_error", `The file is not valid JSON: ${(error as Error).message}`);
  }
  return fromData(data);
}

/** Validate an already-parsed document. */
export function fromData(raw: unknown): Story {
  const data = raw as EngineStory;
  if (!data || typeof data !== "object" || data.format !== "scriare-engine") {
    throw new StoryError("bad_format", "This is not a Scriare engine file (its \"format\" is not \"scriare-engine\").");
  }
  if (data.formatVersion !== READS_FORMAT_VERSION) {
    throw new StoryError(
      "unsupported_version",
      `This file is formatVersion ${String(data.formatVersion)}; this runtime reads ${READS_FORMAT_VERSION}.`,
    );
  }

  const variables = new Map((data.variables ?? []).map((v) => [v.id, v]));
  const characters = new Map((data.characters ?? []).map((c) => [c.id, c]));
  const scenes = new Map((data.scenes ?? []).map((s) => [s.id, s]));

  const missing = (what: string): never => {
    throw new StoryError("missing_target", what);
  };
  if (!scenes.has(data.startScene)) missing(`The start scene "${String(data.startScene)}" is not in the file.`);

  const checkSpeaker = (speaker: string | null, where: string): void => {
    if (speaker !== null && speaker !== "@player" && !characters.has(speaker)) {
      missing(`${where} names a speaker "${speaker}" that is not in the file.`);
    }
  };
  const checkWhen = (when: EngineCondition[], where: string): void => {
    for (const c of when) {
      if (c.variable !== null && !variables.has(c.variable)) {
        missing(`${where} tests a variable "${c.variable}" that is not in the file.`);
      }
    }
  };
  const checkEffects = (effects: { variable: string }[], where: string): void => {
    for (const e of effects) {
      if (!variables.has(e.variable)) missing(`${where} changes a variable "${e.variable}" that is not in the file.`);
    }
  };

  const checkSteps = (steps: EngineStep[], where: string): void => {
    for (const step of steps) {
      const kind = (step as { kind: string }).kind;
      if (!KNOWN_KINDS.has(kind)) {
        const requires = (step as { requires?: unknown }).requires;
        throw new StoryError(
          "unknown_step",
          `Step kind "${kind}" needs a runtime that reads feature level ${String(requires ?? "?")}; ` +
            `this one reads ${READS_FEATURE_LEVEL}.`,
        );
      }
      if (step.kind === "line") checkSpeaker(step.speaker, `A line in ${where}`);
      else if (step.kind === "conditional") {
        checkWhen(step.when, `A conditional in ${where}`);
        checkSteps(step.steps, where);
      } else if (step.kind === "choice") {
        for (const o of step.options) {
          if (!scenes.has(o.target)) missing(`An option in ${where} leads to "${o.target}", which is not in the file.`);
          checkSpeaker(o.speaker, `An option in ${where}`);
          checkWhen(o.when, `An option in ${where}`);
          checkEffects(o.effects, `An option in ${where}`);
        }
      } else if (step.kind === "dialogue") {
        for (const l of step.lines) {
          if (l.target !== null && !scenes.has(l.target)) {
            missing(`A dialogue line in ${where} leads to "${l.target}", which is not in the file.`);
          }
          checkSpeaker(l.speaker, `A dialogue line in ${where}`);
          if (l.reply) checkSpeaker(l.reply.speaker, `A reply in ${where}`);
          checkWhen(l.when, `A dialogue line in ${where}`);
          checkEffects(l.effects, `A dialogue line in ${where}`);
        }
      }
    }
  };
  for (const scene of scenes.values()) checkSteps(scene.steps, `scene "${scene.title}"`);

  return { data, scenes, variables, characters };
}

/** The name to show for a speaker: a character's, the player's, or none. */
export function speakerName(story: Story, speaker: string | null): string | null {
  if (speaker === null) return null;
  if (speaker === "@player") return story.data.playerName;
  return story.characters.get(speaker)?.name ?? null;
}
