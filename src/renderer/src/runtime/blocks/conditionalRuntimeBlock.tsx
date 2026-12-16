import type { JSONContent } from "@tiptap/react";
import { generateHTML } from "@tiptap/core";
import type { VariableCondition } from "../../types/variables";
import { evaluateConditions } from "../../types/variables";
import type { RuntimeBlockDefinition, RuntimeContext } from "../types";
import { READING_PROSE_CLASS } from "../../utils/readingColumn";
import { RUNTIME_EXTENSIONS } from "../extensions";
import { pruneGates } from "../gates";
import type { GateDecider } from "../gates";

interface ConditionalProps {
  /** This gate's path in the scene (see runtime/gates.ts). */
  path: string;
  conditions: VariableCondition[];
  content: JSONContent[];
  context: RuntimeContext;
}

/**
 * A run of prose that only appears when its conditions hold — the other
 * half of what conditions are for. Gating a *choice* changes where the
 * story can go; gating a *paragraph* changes how it reads, which is how a
 * scene reflects what the player has already done without branching into a
 * separate scene for every combination.
 *
 * When the conditions fail this renders nothing at all — no placeholder, no
 * gap. There is deliberately no "locked" variant here the way there is for
 * a choice: a greyed-out paragraph saying "you don't know this yet" tells
 * the player something the writer specifically chose not to tell them.
 */
function ConditionalText({ path, conditions, content, context }: ConditionalProps) {
  // v0.92.0 — asked through the walk's decider, so the answer is kept for
  // the rest of the walk ("shown is shown"), and every gate nested inside
  // is asked too ("every gate counts"). See runtime/gates.ts.
  const decide: GateDecider =
    context.decideGate ?? ((_path, c) => evaluateConditions(c, context.variables, context.values));
  if (!decide(path, conditions)) return null;
  if (content.length === 0) return null;

  const html = generateHTML(pruneGates({ type: "doc", content }, path, decide), RUNTIME_EXTENSIONS);
  return <div className={READING_PROSE_CLASS} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** The runtime's registration for Conditional Blocks — see runtime/registry.ts. */
export const conditionalRuntimeBlock: RuntimeBlockDefinition = {
  nodeType: "conditionalBlock",
  render: (node, context, key) => (
    <ConditionalText
      key={key}
      path={`g${key}`}
      conditions={(node.attrs?.conditions as VariableCondition[] | undefined) ?? []}
      content={node.content ?? []}
      context={context}
    />
  ),
};
