import type { ContentCategory, ContentFolder, ContentNode, Scene } from "../types/project";

/** A node's direct children within its category, sorted for display. */
export function childrenOf(
  nodes: ContentNode[],
  category: ContentCategory,
  parentId: string | null,
): ContentNode[] {
  return nodes
    .filter((n) => n.category === category && n.parentId === parentId)
    .sort((a, b) => a.order - b.order);
}

/** The next `order` value to append a new sibling under `parentId`. */
export function nextOrder(
  nodes: ContentNode[],
  category: ContentCategory,
  parentId: string | null,
): number {
  const siblings = childrenOf(nodes, category, parentId);
  return siblings.length === 0 ? 0 : Math.max(...siblings.map((s) => s.order)) + 1;
}

/** True if `candidateId` is `ancestorId` itself, or nested under it. Used to
 * stop a folder from being dragged into its own descendant (a cycle). */
export function isDescendant(nodes: ContentNode[], candidateId: string, ancestorId: string): boolean {
  // A `parentId` loop would spin this forever and take the renderer with
  // it. Not reachable from the UI today — the drop guard is what this
  // function IS — but a corrupt or hand-edited project file is an input
  // this app already treats as untrusted everywhere else, and every other
  // tree walker in the codebase has a guard (v0.51.0).
  const seen = new Set<string>();
  let current: ContentNode | undefined = nodes.find((n) => n.id === candidateId);
  while (current) {
    if (current.id === ancestorId) return true;
    if (seen.has(current.id)) return false;
    seen.add(current.id);
    current = current.parentId ? nodes.find((n) => n.id === current!.parentId) : undefined;
  }
  return false;
}

/**
 * Where a drag-over point falls within a row: the top/bottom quarters mean
 * "drop as a sibling before/after this item"; the middle means "drop inside"
 * — but only folders accept "inside" (a scene can't contain children).
 */
export function computeDropPosition(
  clientY: number,
  rect: { top: number; height: number },
  isFolder: boolean,
): "before" | "after" | "inside" {
  const ratio = (clientY - rect.top) / rect.height;
  if (isFolder) {
    if (ratio < 0.25) return "before";
    if (ratio > 0.75) return "after";
    return "inside";
  }
  return ratio < 0.5 ? "before" : "after";
}

/** Every ancestor folder id of `id`, nearest first — used to expand a
 * node's containing folders so it's visible after a search jump. */
export function ancestorsOf(nodes: ContentNode[], id: string): string[] {
  const result: string[] = [];
  // Same guard, same reason — see isDescendant above. This one is worse
  // unguarded: it also grows the array forever.
  const seen = new Set<string>([id]);
  let current = nodes.find((n) => n.id === id);
  while (current?.parentId) {
    if (seen.has(current.parentId)) break;
    seen.add(current.parentId);
    result.push(current.parentId);
    current = nodes.find((n) => n.id === current!.parentId);
  }
  return result;
}

/**
 * The tree flattened into the exact top-to-bottom order it's currently
 * rendered in — only descending into folders whose id is in `expandedIds`.
 * Used for Shift+Click range selection, so the range matches what the user
 * actually sees on screen rather than the full underlying tree.
 */
export function flattenVisible(
  nodes: ContentNode[],
  category: ContentCategory,
  parentId: string | null,
  expandedIds: Set<string>,
): ContentNode[] {
  const result: ContentNode[] = [];
  for (const node of childrenOf(nodes, category, parentId)) {
    result.push(node);
    if (node.kind === "folder" && expandedIds.has(node.id)) {
      result.push(...flattenVisible(nodes, category, node.id, expandedIds));
    }
  }
  return result;
}

/**
 * Every scene in Content-tree order, with the groups it sits in (E2.1).
 *
 * The order the Script export prints and the Engine export writes:
 * depth first, each level in the order the Content panel shows it. A scene
 * the tree does not mention comes after the rest, in project order, with
 * `inTree: false` — printed rather than lost. A scene listed twice is
 * placed once, at its first place.
 *
 * One function for both exports, so "the same order as the script" is a
 * fact about the code rather than a promise in a comment.
 */
export function storyOrder(
  nodes: ContentNode[],
  scenes: Scene[],
): { scene: Scene; folders: ContentFolder[]; inTree: boolean }[] {
  const sceneById = new Map(scenes.map((s) => [s.id, s]));
  const placed = new Set<string>();
  const out: { scene: Scene; folders: ContentFolder[]; inTree: boolean }[] = [];

  (function walk(parentId: string | null, folders: ContentFolder[]): void {
    for (const node of childrenOf(nodes, "story", parentId)) {
      if (node.kind === "leaf" && node.refType === "scene") {
        const scene = sceneById.get(node.id);
        if (!scene || placed.has(scene.id)) continue;
        placed.add(scene.id);
        out.push({ scene, folders, inTree: true });
      } else if (node.kind === "folder") {
        walk(node.id, [...folders, node]);
      }
    }
  })(null, []);

  for (const scene of scenes) {
    if (!placed.has(scene.id)) out.push({ scene, folders: [], inTree: false });
  }
  return out;
}
