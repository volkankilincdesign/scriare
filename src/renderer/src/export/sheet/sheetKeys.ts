import type { JSONContent } from "@tiptap/react";
import type { Scene } from "../../types/project";
import type { Variable } from "../../types/variables";
import { slug } from "../../../../shared/sheet/model";

/**
 * The Spreadsheet export's Keys, in one place (E2.1).
 *
 * These lived inline in `buildSheet.ts` until the Engine export needed
 * exactly the same Keys: a translated CSV and the engine file join on one
 * ID inside a game, so the two exports cannot be allowed to work their
 * Keys out separately. They were MOVED here, not copied, and both
 * builders import them. `tests/engine-export.spec.mjs` holds the two
 * exports to the same Key for the same string, and a negative control
 * proves that a one-character copy would be caught.
 *
 * Every function here is the sheet's rule as it was, fallbacks included.
 * The fallbacks only ever fire for a document mounted mid-edit, before the
 * id sweep has run; an opened project has every id stamped.
 */

/**
 * Which nodes carry a reader-visible string of their own, keyed by their
 * `lineId` (W-E1 answer 3: headings and code blocks were added beside
 * paragraphs). Both exports walk these at any depth outside a Choice or
 * Dialogue block, in document order.
 */
export const TEXT_KEYED_TYPES: ReadonlySet<string> = new Set(["paragraph", "heading", "codeBlock"]);

/** A scene title's Key: the stored `titleKey`, never derived from the title. */
export function sceneKey(scene: Pick<Scene, "id" | "titleKey">): string {
  return scene.titleKey || `s_${scene.id}`;
}

/** A paragraph's, heading's or code block's Key. `n` is its Text number in the scene. */
export function textKey(node: JSONContent, sceneId: string, n: number): string {
  return (node.attrs?.lineId as string) || `${sceneId}:t${n}`;
}

/** A choice option's Key. `n` is its Choice number in the scene. */
export function optionKey(node: JSONContent, sceneId: string, n: number): string {
  return (node.attrs?.optionId as string) || `${sceneId}:c${n}`;
}

/** A dialogue line's Key. `n` is its Dialogue number in the scene. */
export function dialogueKey(lineId: string, sceneId: string, n: number): string {
  return lineId || `${sceneId}:d${n}`;
}

/**
 * A reply's Key: the line's with `-r`. A reply has no life of its own, so
 * deleting the line takes the reply's Key with it rather than leaving an
 * orphan a translator has to guess at.
 */
export function replyKey(lineKey: string): string {
  return `${lineKey}-r`;
}

/** A locked option's or line's own written sentence: the owner's Key with `-why`. */
export function reasonKey(ownerKey: string): string {
  return `${ownerKey}-why`;
}

/**
 * Every variable a reader can read, with its Key (v0.72.0's rule).
 *
 * Only variables with a display name. THE KEY IS THE DISPLAY NAME, so
 * renaming it is a new string, not a moved one. A slug already spoken for
 * (by an earlier variable, or by any Key in `taken`) is suffixed with the
 * variable's 1-based position among the named ones. `taken` is updated in
 * place, exactly as the sheet has always done it.
 */
export function variableDisplayKeys(
  variables: Variable[],
  taken: Set<string>,
): { variable: Variable; label: string; key: string; index: number }[] {
  const named = variables.filter((v) => v.displayName?.trim());
  return named.map((variable, index) => {
    const label = variable.displayName?.trim() || variable.name || "untitled";
    const slugged = `v_${slug(label)}`;
    const key = taken.has(slugged) ? `${slugged}-${index + 1}` : slugged;
    taken.add(slugged);
    return { variable, label, key, index };
  });
}
