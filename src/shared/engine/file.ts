/**
 * The engine file's name on disk (E2.2).
 *
 * Shared by the renderer, which suggests the name, and the main process,
 * which owns the save dialog's filter and the extension guard. It lives
 * here rather than in `renderer/src/export/engine/types.ts` (where E2.1 put
 * the extension) so there is exactly one place that says what the file is
 * called: a filter in the main process that disagreed with the builder's
 * idea of the extension would write files no runtime's importer looks at.
 *
 * `.scriare-engine`, never `.json` (W-E1, spec §3.1): Godot's
 * EditorImportPlugin and Unity's ScriptedImporter each claim an extension,
 * and `.json` is already claimed by both engines for everything else.
 */
export const ENGINE_EXTENSION = "scriare-engine";

/** The name the save dialog offers: the story's title, made safe for a file system. */
export function suggestedEngineName(title: string): string {
  const safe = (title || "Untitled Story").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
  return `${safe || "Untitled Story"}.${ENGINE_EXTENSION}`;
}
