import type { JSONContent } from "@tiptap/react";

/**
 * A document node, flattened to the plain text a reader sees (E2.1).
 *
 * ONE FLATTEN, TWO EXPORTS. `flattenInline` used to live inside
 * `export/sheet/buildSheet.ts` as a private function. The engine format
 * promises that a line's `text` is byte for byte the string the
 * Spreadsheet writes under the same Key (docs/engine-format.md §4.2), so
 * the function was MOVED here and the sheet imports it back. A copy would
 * have been the same today and different the first time somebody fixed
 * one of them; that drift is the thing the engine plan exists to prevent.
 *
 * Never `generateHTML` plus tag stripping: that would be a second renderer
 * deciding what the words are, and it would disagree with this one about
 * hard breaks and mentions the first time either changed.
 *
 * Dialogue lines are the one deliberate exception, inherited rather than
 * chosen: their text comes from `extractDialogueLines`' own flatten (no
 * `\n` for a hard break), because that is what the sheet writes for them.
 * Unifying the two by hand would change what translators already hold.
 */

/** Resolves a mention to the name a reader is shown. */
export type MentionResolver = (id: string | null, stored: string) => string;

/**
 * Inline content as text. Mentions go through `resolve` (the app's
 * `mentionLabel` rule: an alias the writer chose stays that alias while it
 * is still one of the entity's names); without one, the stored label is
 * used, which is right for content `resolveMentions` already walked.
 *
 * `mentions`, when given, collects every name a mention produced — the
 * Spreadsheet's Mentions column is built from it.
 */
export function flattenInline(
  node: JSONContent,
  resolve?: MentionResolver,
  mentions?: Set<string>,
): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "mention") {
    const stored = (node.attrs?.label as string) ?? "";
    const id = (node.attrs?.entityId as string) ?? null;
    const name = resolve ? resolve(id, stored) : stored;
    // The Mentions column exists because this is a one-way door: the name
    // is baked into the string a translator works on, so renaming the
    // character later desynchronises exactly these rows. Recording which
    // rows they are turns invisible damage into one filter.
    if (name) mentions?.add(name);
    return name;
  }
  // Shift+Enter is a node, not a character. A naive flatten joins the
  // words either side of it into one — "the doorthe hallway" — which is
  // wrong in the cell and wrong in the CSV.
  if (node.type === "hardBreak") return "\n";
  return (node.content ?? []).map((c) => flattenInline(c, resolve, mentions)).join("");
}

/** Marks that are dropped whole, one count each (spec §4.3). */
const COUNTED_MARKS = new Set(["bold", "italic", "underline", "strike", "code", "highlight"]);
/** A textStyle mark counts once per attribute that is actually set. */
const TEXT_STYLE_ATTRS = ["color", "fontFamily", "fontSize"] as const;

/**
 * How many pieces of formatting the plain text leaves behind in `node`
 * (docs/engine-format.md §4.3). Counted, never silently dropped: the
 * Export dialog shows the number and Gate F decides on it.
 *
 *   - each counted mark on each text or mention node;
 *   - each SET attribute of a textStyle mark (an empty one counts zero);
 *   - the block's own `textAlign`, when set to anything but left.
 *
 * ProseMirror merges neighbouring text with identical marks, so "a bold
 * word" is one node and counts one; bold and italic on it counts two.
 */
export function countFormatting(node: JSONContent): number {
  let dropped = 0;
  const align = node.attrs?.textAlign;
  if (typeof align === "string" && align && align !== "left") dropped += 1;
  (function walk(n: JSONContent): void {
    if (n.type === "text" || n.type === "mention") {
      for (const mark of n.marks ?? []) {
        if (COUNTED_MARKS.has(mark.type ?? "")) dropped += 1;
        else if (mark.type === "textStyle") {
          for (const attr of TEXT_STYLE_ATTRS) {
            const value = mark.attrs?.[attr];
            if (value !== null && value !== undefined && value !== "") dropped += 1;
          }
        }
      }
      return;
    }
    (n.content ?? []).forEach(walk);
  })(node);
  return dropped;
}

/**
 * The plain text of one block (a paragraph, a heading, a code block, an
 * option's label) and the formatting it cost. `text` is trimmed, as the
 * sheet trims it. A caller that drops an empty string drops its count too:
 * formatting on text nobody reads is not formatting a reader lost.
 */
export function toPlainText(
  node: JSONContent,
  resolve?: MentionResolver,
): { text: string; dropped: number } {
  return { text: flattenInline(node, resolve).trim(), dropped: countFormatting(node) };
}
