/**
 * The reference runtime (E3.2), in one import: a DOM-free TypeScript
 * reading of docs/engine-format.md §6 that plays `.scriare-engine` files.
 *
 *   const story = loadStory(text);           // throws StoryError (code, message)
 *   const runner = new Runner(story);
 *   runner.start();
 *   while (runner.canContinue()) show(runner.next());
 *   const offers = runner.options();         // choices above, then the open conversation
 *   runner.choose(0);                        // throws RunnerError "locked" / "no_option"
 *   runner.ended();                          // "ending" | "stuck" | null
 *
 * It is not shipped to games (Godot and Unity carry their own), and the app
 * itself does not play stories with it: Play Mode and the exported page are
 * the writer's and the reader's. It is the yardstick between them and the
 * engines, held to the page by conformance/check.mjs --against-page, and
 * the author of conformance/golden/.
 */
export { loadStory, fromData, speakerName, StoryError, READS_FORMAT_VERSION, READS_FEATURE_LEVEL } from "./story";
export type { Story, LoadErrorCode } from "./story";
export { Runner, RunnerError, STATE_VERSION } from "./runner";
export type { ShownLine, Offer, Reply, ChooseResult, EndKind, SavedState, RunnerErrorCode } from "./runner";
export { evaluateCondition, evaluateConditions } from "./conditions";
export { applyEffect } from "./effects";
export { playScript } from "./transcript";
export type { Script, ScriptStep } from "./transcript";
