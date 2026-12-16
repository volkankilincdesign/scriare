import type { JSONContent } from "@tiptap/react";
import type { VariableCondition } from "../types/variables";

/**
 * Gates: the two rules W-E1 settled for conditional text (v0.92.0).
 *
 * EVERY GATE COUNTS. A Conditional nested inside another Conditional, a
 * callout, a quote or a list used to reach the reader through the static
 * HTML pass (generateHTML), which draws a node's children and never reads
 * its conditions — so its text always showed, whatever the gate said. A
 * writer who put a gated line inside a callout was promised something the
 * runtime did not keep. `pruneGates` is the walk that keeps it: every
 * conditionalBlock in a tree is asked, outermost first, and one that fails
 * leaves the tree with everything inside it.
 *
 * SHOWN IS SHOWN. A gate is asked once, when the walk down the scene first
 * reaches it, and the answer is kept for the rest of that walk. Text above
 * an open conversation is therefore not taken back, or brought in, when a
 * line the reader says changes a variable. The answers are held by whoever
 * walks the scene (PlayRuntime here, the page's own script in the export),
 * keyed by `path`, and forgotten when a new walk starts: entering a scene,
 * including by a choice that leads back into the same one.
 *
 * NUMBERING. Each gate's path is its prefix plus its place in a PRE-ORDER
 * count over the WHOLE tree — gates inside a pruned gate still take their
 * numbers, so a gate's path never depends on what was pruned around it.
 * The exported page numbers its nested gates the same way
 * (querySelectorAll walks document order, which is pre-order). The two
 * runtimes never share answers, so their prefixes need not match.
 */

export const CONDITIONAL_BLOCK_TYPE = "conditionalBlock";

/** Asked once per gate per walk; `path` identifies the gate within the scene. */
export type GateDecider = (path: string, conditions: VariableCondition[]) => boolean;

function countGates(nodes: JSONContent[] | undefined): number {
  let n = 0;
  for (const node of nodes ?? []) {
    if (node.type === CONDITIONAL_BLOCK_TYPE) n += 1;
    n += countGates(node.content);
  }
  return n;
}

/**
 * A copy of `content` with every failing nested Conditional removed (with
 * everything inside it). Passing ones stay, wrapper and all, so the HTML
 * that comes out is exactly what generateHTML drew before for a story whose
 * gates all pass. Never mutates its input.
 */
export function pruneGates(content: JSONContent, prefix: string, decide: GateDecider): JSONContent {
  let counter = 0;

  function walk(nodes: JSONContent[]): JSONContent[] {
    const out: JSONContent[] = [];
    for (const node of nodes) {
      if (node.type === CONDITIONAL_BLOCK_TYPE) {
        const path = `${prefix}/${counter}`;
        counter += 1;
        const conditions = (node.attrs?.conditions as VariableCondition[] | undefined) ?? [];
        if (!decide(path, conditions)) {
          // Not reached: the gates inside still take their numbers.
          counter += countGates(node.content);
          continue;
        }
      }
      out.push(node.content ? { ...node, content: walk(node.content) } : node);
    }
    return out;
  }

  return content.content ? { ...content, content: walk(content.content) } : content;
}
