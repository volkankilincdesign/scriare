/**
 * Conditions, for the reference runtime (E3.2).
 *
 * THE THIRD COPY. `evaluateCondition` in renderer/src/types/variables.ts is
 * the original; the exported page carries a hand transliteration of it
 * (pageRuntime.ts); this is the third. It reads the ENGINE FILE's shape
 * (`compare`, `not`, a nullable `variable`) rather than the editor's, and
 * it does no coercion, because the exporter already typed every value
 * (docs/engine-format.md §5.1). Godot and Unity transliterate THIS file.
 *
 * Held to the original by tests/export-evaluator.spec.mjs, which runs the
 * same case matrix through the app's function and through the Engine
 * export plus this one, and asserts they agree on every case. A difference
 * between them is always a bug here.
 */
import type { EngineCondition, EngineValue, EngineVariable } from "./format";

export type Values = Record<string, EngineValue>;

/** One condition, exactly as format §5.2 states it. */
export function evaluateCondition(
  condition: EngineCondition,
  variables: ReadonlyMap<string, EngineVariable>,
  values: Values,
): boolean {
  // A gate whose question can no longer be asked stays shut, and `not` is
  // NOT applied to that answer (§5.2 step 1).
  if (condition.variable === null) return false;
  const variable = variables.get(condition.variable);
  if (!variable) return false;

  const a = values[variable.id];
  const b = condition.value;
  let result: boolean;

  if (variable.type === "number") {
    const x = a as number;
    const y = b as number;
    switch (condition.compare) {
      case "neq": result = x !== y; break;
      case "gt": result = x > y; break;
      case "gte": result = x >= y; break;
      case "lt": result = x < y; break;
      case "lte": result = x <= y; break;
      default: result = x === y;
    }
  } else {
    // Booleans and strings take only eq and neq; strings compare exactly.
    result = condition.compare === "neq" ? a !== b : a === b;
  }

  return condition.not ? !result : result;
}

/** A list holds when every condition holds. An empty list holds. */
export function evaluateConditions(
  conditions: readonly EngineCondition[],
  variables: ReadonlyMap<string, EngineVariable>,
  values: Values,
): boolean {
  for (const condition of conditions) {
    if (!evaluateCondition(condition, variables, values)) return false;
  }
  return true;
}
