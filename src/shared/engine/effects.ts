/**
 * Effects, for the reference runtime (E3.2).
 *
 * The third copy of `applyVariableAction` (renderer/src/types/variables.ts),
 * on the engine file's shape (`op`, a typed `value`, no `value` for
 * `toggle`). No coercion: the exporter typed every value and dropped every
 * effect on a deleted variable (docs/engine-format.md §5.3). Held to the
 * original by tests/export-evaluator.spec.mjs, as conditions.ts is.
 */
import type { EngineEffect, EngineValue, EngineVariable } from "./format";

/** The variable's next value. Pure. */
export function applyEffect(current: EngineValue, variable: EngineVariable, effect: EngineEffect): EngineValue {
  if (variable.type === "number") {
    const now = current as number;
    const operand = effect.value as number;
    if (effect.op === "add") return now + operand;
    if (effect.op === "subtract") return now - operand;
    return operand;
  }
  if (variable.type === "boolean") {
    if (effect.op === "toggle") return !(current as boolean);
    return effect.value as boolean;
  }
  return effect.value as string;
}
