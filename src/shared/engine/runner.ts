/**
 * The reference runtime's runner (E3.2): docs/engine-format.md §6, as a
 * state machine with no DOM, no React and no editor code.
 *
 * WHY A THIRD COPY OF THE RULES. Play Mode and the exported page both draw
 * as they decide, so neither can be handed to a game. This one only
 * decides. It reads the engine file (never `.scriare`), so it tests the
 * exporter as well, and it can report the variable state a page cannot
 * show. Once its transcripts equal the page's on every scripted
 * playthrough (conformance/page/), they are the goldens (conformance/golden/)
 * every engine runtime is held to. Godot and Unity are written FROM this
 * file, not from the page.
 *
 * THE MODEL, in the spec's words.
 *   - Story state: the scene and every variable's value.
 *   - Visit state, reset on entering a DIFFERENT scene: which dialogue
 *     lines were said (by Key) and which conversations closed (by step
 *     index). A choice back into the same scene keeps it (§6.1).
 *   - Walk state, reset on every entry, a self-loop included: how far down
 *     the scene the walk has got (`at`) and the lines it has reached but
 *     not yet handed out (`pending`).
 *
 * SHOWN IS SHOWN without a memo. The page needs a gate memo because it
 * redraws the whole scene on every click. This runner walks each stretch
 * once: entering a scene walks down to the first conversation that holds,
 * asking every gate as it is reached, and queues the lines; when that
 * conversation closes, the walk goes on from below it. A gate is asked
 * exactly once per walk by construction, so there is nothing to remember
 * and nothing to save.
 */
import type {
  EngineChoiceStep,
  EngineDialogueLine,
  EngineDialogueStep,
  EngineEffect,
  EngineLineStep,
  EngineScene,
  EngineStep,
  EngineValue,
} from "./format";
import { evaluateConditions, type Values } from "./conditions";
import { applyEffect } from "./effects";
import { speakerName, type Story } from "./story";

/** The version of `saveState()`'s shape. Bumped when the shape changes. */
export const STATE_VERSION = 1;

export type RunnerErrorCode = "locked" | "no_option" | "not_started" | "bad_value" | "bad_state";

export class RunnerError extends Error {
  readonly code: RunnerErrorCode;
  constructor(code: RunnerErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = "RunnerError";
  }
}

/** A line the walk reached, ready for a UI. */
export interface ShownLine {
  key: string;
  form: EngineLineStep["form"];
  level?: number;
  number?: number;
  speaker: string | null;
  name: string | null;
  text: string;
}

/** One thing the reader may pick: a choice's option or an open conversation's line. */
export interface Offer {
  i: number;
  key: string;
  text: string;
  kind: "choice" | "dialogue";
  locked: boolean;
  reason: string | null;
  speaker: string | null;
  name: string | null;
}

/** What comes back after a dialogue line is said. */
export interface Reply {
  key: string;
  speaker: string | null;
  name: string | null;
  text: string;
}

/** What `choose` did: the scene it entered (if any) and the reply (if any). */
export interface ChooseResult {
  entered: EngineScene | null;
  reply: Reply | null;
}

export type EndKind = "ending" | "stuck";

/** The plain object `saveState()` returns and `loadState()` takes. */
export interface SavedState {
  stateVersion: number;
  scene: string;
  values: Record<string, EngineValue>;
  said: string[];
  closed: number[];
  at: number;
  pending: string[];
}

interface OfferRef {
  offer: Offer;
  step: number;
  option?: number;
  line?: EngineDialogueLine;
}

export class Runner {
  private readonly story: Story;
  private started = false;
  private scene!: EngineScene;
  private values: Values = {};
  private said = new Set<string>();
  private closed = new Set<number>();
  /** Index of the top-level step the walk stopped at (a holding conversation), or steps.length. */
  private at = 0;
  /** Paths ("3", "3/0/1") of reached lines not yet handed out by next(). */
  private pending: string[] = [];

  constructor(story: Story) {
    this.story = story;
  }

  /* ── starting ───────────────────────────────────────────────────── */

  /** Begin at the start scene with every variable at its default. */
  start(): EngineScene {
    this.values = {};
    for (const variable of this.story.data.variables) this.values[variable.id] = variable.default;
    this.started = true;
    this.said = new Set();
    this.closed = new Set();
    return this.enter(this.story.data.startScene, true);
  }

  /* ── reading ────────────────────────────────────────────────────── */

  /** Is there a line waiting to be read? */
  canContinue(): boolean {
    return this.pending.length > 0;
  }

  /** The next line, top to bottom. Throws when there is none. */
  next(): ShownLine {
    const path = this.pending.shift();
    if (path === undefined) throw new RunnerError("bad_state", "There is no line waiting; check canContinue() first.");
    const step = this.stepAt(path) as EngineLineStep;
    const shown: ShownLine = {
      key: step.key,
      form: step.form,
      speaker: step.speaker,
      name: speakerName(this.story, step.speaker),
      text: step.text,
    };
    if (step.level !== undefined) shown.level = step.level;
    if (step.number !== undefined) shown.number = step.number;
    return shown;
  }

  /** The scene the reader is in. */
  currentScene(): EngineScene {
    this.requireStarted();
    return this.scene;
  }

  /* ── choosing ───────────────────────────────────────────────────── */

  /**
   * Everything the reader may pick right now, in page order: every option
   * of every choice the walk has shown (available, or locked when its gate
   * fails and it locks), then the open conversation's offered lines.
   * Re-evaluated on every call: these are controls, not text (§6.2).
   */
  options(): Offer[] {
    return this.offerRefs().map((ref) => ref.offer);
  }

  /** How the story stands: "ending", "stuck", or null while there is something to do. */
  ended(): EndKind | null {
    this.requireStarted();
    if (this.pending.length > 0) return null;
    const waiting = this.at < this.scene.steps.length;
    // Structural, as in the app: a scene with no choice step at all is an
    // ending once nothing holds the page (§6.5).
    if (!waiting && !this.scene.steps.some((s) => s.kind === "choice")) return "ending";
    return this.options().some((o) => !o.locked) ? null : "stuck";
  }

  /**
   * Pick entry `i` of `options()`. Effects apply first, in order; then a
   * choice enters its target (a new walk; a new visit unless it is this
   * scene), and a dialogue line is spent and does what its `after` says.
   * Lines the walk had queued and not handed out are dropped: the reader
   * moved on past them.
   */
  choose(i: number): ChooseResult {
    this.requireStarted();
    const ref = this.offerRefs()[i];
    if (!ref) throw new RunnerError("no_option", `There is no option ${i} on offer.`);
    if (ref.offer.locked) throw new RunnerError("locked", `Option ${i} is locked: ${ref.offer.reason ?? ""}`.trim());
    this.pending = [];

    if (ref.option !== undefined) {
      const option = (this.scene.steps[ref.step] as EngineChoiceStep).options[ref.option];
      this.applyEffects(option.effects);
      return { entered: this.enter(option.target, false), reply: null };
    }

    const line = ref.line as EngineDialogueLine;
    this.applyEffects(line.effects);
    this.said.add(line.key);

    if (line.after === "leave" && line.target !== null) {
      return { entered: this.enter(line.target, false), reply: null };
    }

    const reply: Reply | null =
      line.after !== "leave" && line.reply
        ? {
            key: line.reply.key,
            speaker: line.reply.speaker,
            name: speakerName(this.story, line.reply.speaker),
            text: line.reply.text,
          }
        : null;

    // `end`, and `leave` with nowhere to go, close the conversation; so
    // does having nothing left to offer. Then the walk goes on below it.
    const dialogue = this.scene.steps[ref.step] as EngineDialogueStep;
    if (line.after !== "stay" || this.offered(dialogue).length === 0) {
      this.closed.add(ref.step);
      this.walkFrom(ref.step + 1);
    }
    return { entered: null, reply };
  }

  /* ── variables ──────────────────────────────────────────────────── */

  /** A variable's value, by id or by name. */
  getVar(nameOrId: string): EngineValue {
    this.requireStarted();
    return this.values[this.variable(nameOrId).id];
  }

  /** Set a variable from outside the story. The value must be of its type. */
  setVar(nameOrId: string, value: EngineValue): void {
    this.requireStarted();
    const variable = this.variable(nameOrId);
    if (typeof value !== variable.type) {
      throw new RunnerError("bad_value", `"${variable.name}" is a ${variable.type}; got a ${typeof value}.`);
    }
    this.values[variable.id] = value;
  }

  /** Every variable's value, keyed by id, in the file's order. */
  allValues(): Record<string, EngineValue> {
    const out: Record<string, EngineValue> = {};
    for (const variable of this.story.data.variables) out[variable.id] = this.values[variable.id];
    return out;
  }

  /* ── saving ─────────────────────────────────────────────────────── */

  saveState(): SavedState {
    this.requireStarted();
    return {
      stateVersion: STATE_VERSION,
      scene: this.scene.id,
      values: this.allValues(),
      said: [...this.said],
      closed: [...this.closed].sort((a, b) => a - b),
      at: this.at,
      pending: [...this.pending],
    };
  }

  /** Restore a saved state, into this runner, replacing whatever it held. */
  loadState(state: SavedState): void {
    const bad = (why: string): never => {
      throw new RunnerError("bad_state", why);
    };
    if (!state || typeof state !== "object") bad("A saved state must be an object.");
    if (state.stateVersion !== STATE_VERSION) bad(`stateVersion ${String(state.stateVersion)} is not ${STATE_VERSION}.`);
    const scene = this.story.scenes.get(state.scene);
    if (!scene) return bad(`The saved scene "${String(state.scene)}" is not in this story.`);
    const values: Values = {};
    for (const variable of this.story.data.variables) {
      const value = state.values?.[variable.id];
      if (typeof value !== variable.type) bad(`The saved value of "${variable.name}" is not a ${variable.type}.`);
      values[variable.id] = value;
    }
    if (!Number.isInteger(state.at) || state.at < 0 || state.at > scene.steps.length) bad("The saved walk is out of range.");
    for (const path of state.pending ?? []) {
      if ((this.stepAtIn(scene, path) as EngineStep | undefined)?.kind !== "line") bad(`The saved line "${path}" is not a line.`);
    }
    this.scene = scene;
    this.values = values;
    this.said = new Set(state.said ?? []);
    this.closed = new Set(state.closed ?? []);
    this.at = state.at;
    this.pending = [...(state.pending ?? [])];
    this.started = true;
  }

  /* ── the walk ───────────────────────────────────────────────────── */

  private enter(sceneId: string, fresh: boolean): EngineScene {
    const scene = this.story.scenes.get(sceneId) as EngineScene;
    // A new visit unless this is a choice back into the same scene (§6.1).
    if (fresh || !this.scene || scene.id !== this.scene.id) {
      this.said = new Set();
      this.closed = new Set();
    }
    this.scene = scene;
    this.pending = [];
    this.walkFrom(0);
    return scene;
  }

  /**
   * Walk down the scene from step `from`, asking each gate as it is
   * reached, queueing every line it shows, until a conversation holds
   * (THE PAGE WAITS) or the scene runs out.
   */
  private walkFrom(from: number): void {
    const steps = this.scene.steps;
    for (let i = from; i < steps.length; i++) {
      const step = steps[i];
      if (step.kind === "line") this.pending.push(String(i));
      else if (step.kind === "conditional") this.walkConditional(step.steps, step.when, String(i));
      else if (step.kind === "dialogue") {
        if (this.closed.has(i)) continue;
        // A conversation with nothing to offer closes as it is reached,
        // and stays closed for the visit, as on the page.
        if (this.offered(step).length === 0) {
          this.closed.add(i);
          continue;
        }
        this.at = i;
        return;
      }
      // A choice does not stop the walk: options() offers it from now on.
    }
    this.at = steps.length;
  }

  /** EVERY GATE COUNTS: a conditional's steps, nested ones asked in their turn. */
  private walkConditional(steps: EngineStep[], when: EngineDialogueLine["when"], path: string): void {
    if (!evaluateConditions(when, this.story.variables, this.values)) return;
    steps.forEach((step, j) => {
      const here = `${path}/${j}`;
      if (step.kind === "line") this.pending.push(here);
      else if (step.kind === "conditional") this.walkConditional(step.steps, step.when, here);
    });
  }

  /** SAID IS SPENT: lines not yet said (or repeatable) whose gate holds, or that lock. */
  private offered(dialogue: EngineDialogueStep): { line: EngineDialogueLine; passes: boolean }[] {
    const out: { line: EngineDialogueLine; passes: boolean }[] = [];
    for (const line of dialogue.lines) {
      if (this.said.has(line.key) && !line.repeatable) continue;
      const passes = evaluateConditions(line.when, this.story.variables, this.values);
      if (passes || line.whenUnmet === "lock") out.push({ line, passes });
    }
    return out;
  }

  private offerRefs(): OfferRef[] {
    this.requireStarted();
    const refs: OfferRef[] = [];
    const steps = this.scene.steps;
    const last = Math.min(this.at, steps.length - 1);
    for (let s = 0; s <= last; s++) {
      const step = steps[s];
      if (step.kind === "choice") {
        step.options.forEach((option, o) => {
          const passes = evaluateConditions(option.when, this.story.variables, this.values);
          if (!passes && option.whenUnmet !== "lock") return; // HIDE
          refs.push({
            step: s,
            option: o,
            offer: this.offer(refs.length, option.key, option.text, "choice", !passes, option.lockReason, option.speaker),
          });
        });
      } else if (step.kind === "dialogue" && s === this.at) {
        for (const { line, passes } of this.offered(step)) {
          refs.push({
            step: s,
            line,
            offer: this.offer(refs.length, line.key, line.text, "dialogue", !passes, line.lockReason, line.speaker),
          });
        }
      }
    }
    return refs;
  }

  private offer(
    i: number,
    key: string,
    text: string,
    kind: Offer["kind"],
    locked: boolean,
    lockReason: { text: string } | null,
    speaker: string | null,
  ): Offer {
    return {
      i,
      key,
      text,
      kind,
      locked,
      reason: locked && lockReason ? lockReason.text : null,
      speaker,
      name: speakerName(this.story, speaker),
    };
  }

  private applyEffects(effects: EngineEffect[]): void {
    for (const effect of effects) {
      const variable = this.story.variables.get(effect.variable);
      if (!variable) continue;
      this.values[variable.id] = applyEffect(this.values[variable.id], variable, effect);
    }
  }

  private variable(nameOrId: string) {
    const byId = this.story.variables.get(nameOrId);
    if (byId) return byId;
    const byName = this.story.data.variables.find((v) => v.name === nameOrId);
    if (!byName) throw new RunnerError("bad_value", `There is no variable "${nameOrId}".`);
    return byName;
  }

  private stepAt(path: string): EngineStep {
    return this.stepAtIn(this.scene, path) as EngineStep;
  }

  private stepAtIn(scene: EngineScene, path: string): EngineStep | undefined {
    let steps: EngineStep[] = scene.steps;
    let step: EngineStep | undefined;
    for (const part of String(path).split("/")) {
      step = steps[Number(part)];
      if (!step) return undefined;
      steps = step.kind === "conditional" ? step.steps : [];
    }
    return step;
  }

  private requireStarted(): void {
    if (!this.started) throw new RunnerError("not_started", "Call start() (or loadState()) first.");
  }
}
