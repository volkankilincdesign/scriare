/**
 * Playing a conformance script into a transcript (E3.2): the reference
 * runtime's side of the runtime CLI contract in conformance/README.md.
 *
 * Kept beside the runner, in TypeScript, so the CLI is a thin wrapper and
 * the app suite can call the very same function. Godot's and Unity's
 * conformance runners write the same events in the same order; README
 * → "When each event is written" is the rule, and this file is its
 * reference reading.
 *
 * `vars` (reference and engine runtimes only) is written immediately
 * before every `options` event and every `end` event: the state at each
 * moment the reader is asked to pick, and at the end. Values are keyed by
 * variable id, in the file's order, printed as JSON prints them.
 */
import { Runner, RunnerError, type SavedState } from "./runner";
import { type Story } from "./story";

export type ScriptStep = number | "save" | "load" | { choose: number; expectError: string };

export interface Script {
  story: string;
  steps: ScriptStep[];
}

/** Play `script` against `story`; one JSON string per event. */
export function playScript(story: Story, script: Script): string[] {
  const out: string[] = [];
  const write = (event: Record<string, unknown>): void => {
    out.push(JSON.stringify(event));
  };
  let runner = new Runner(story);
  let saved: string | null = null;

  const sceneEvent = (scene: { id: string; title: string }): void => write({ t: "scene", id: scene.id, title: scene.title });

  /** After entering a scene or saying a line: the lines reached, then what the reader may do. */
  const settle = (): void => {
    while (runner.canContinue()) {
      const line = runner.next();
      write({ t: "line", key: line.key, speaker: line.speaker, name: line.name, text: line.text });
    }
    const end = runner.ended();
    write({ t: "vars", values: runner.allValues() });
    if (end === "ending") {
      write({ t: "end", kind: "ending" });
      return;
    }
    write({
      t: "options",
      list: runner.options().map((o) => ({
        i: o.i,
        key: o.key,
        text: o.text,
        kind: o.kind,
        locked: o.locked,
        reason: o.reason,
      })),
    });
    if (end === "stuck") write({ t: "end", kind: "stuck" });
  };

  const choose = (i: number): void => {
    const result = runner.choose(i);
    write({ t: "choose", i });
    if (result.entered) sceneEvent(result.entered);
    if (result.reply) {
      const r = result.reply;
      write({ t: "reply", key: r.key, speaker: r.speaker, name: r.name, text: r.text });
    }
    settle();
  };

  sceneEvent(runner.start());
  settle();

  for (const step of script.steps) {
    if (step === "save") {
      // Through text, as a game would keep it, so nothing but plain data
      // can survive the round trip.
      saved = JSON.stringify(runner.saveState());
    } else if (step === "load") {
      if (saved === null) {
        write({ t: "error", code: "no_save" });
        continue;
      }
      // Into a FRESH runner: state that leaked through the old object
      // could otherwise pass for a working load.
      runner = new Runner(story);
      runner.loadState(JSON.parse(saved) as SavedState);
    } else if (typeof step === "number") {
      try {
        choose(step);
      } catch (error) {
        if (!(error instanceof RunnerError)) throw error;
        write({ t: "error", code: error.code });
      }
    } else {
      // A scripted refusal: the runtime must refuse, with this code, and
      // change nothing. Accepting it plays on (and the transcript says so).
      try {
        choose(step.choose);
      } catch (error) {
        if (!(error instanceof RunnerError)) throw error;
        write({ t: "error", code: error.code });
      }
    }
  }
  return out;
}
