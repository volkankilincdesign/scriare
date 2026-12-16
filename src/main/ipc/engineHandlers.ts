import { ipcMain, dialog, app, BrowserWindow, shell } from "electron";
import { promises as fs } from "fs";
import path from "path";
import { writeProjectFile } from "../projectFile";
import { ENGINE_EXTENSION } from "../../shared/engine/file";

/**
 * Writing the engine file to disk (E2.2).
 *
 * The renderer builds and serialises the file (`buildEngineStory` +
 * `serializeEngineStory`, both pure) and hands over the finished text. That
 * keeps the bytes decided in one place, the place the byte-identical test
 * checks, rather than letting a second `JSON.stringify` in the main process
 * become the thing a game actually reads.
 *
 * It goes through `writeProjectFile` with the backup switched off, for the
 * reasons `exportHandlers.ts` gives at length: the write is atomic (temp
 * file, then rename), so a failed export leaves the previous engine file
 * standing. That matters more here than for the web page. A game project
 * with an importer watching this file re-imports it the moment it changes,
 * and a half-written file would be imported as a broken story.
 *
 * No `.bak`: the file is derived, and a backup would sit inside the game
 * project's own folder where the engine would try to import it as well.
 */

/** Never honoured as a destination extension, whatever the dialog returns. */
const PROJECT_EXTENSIONS = new Set([".scriare", ".json"]);

/**
 * The destination, forced to be an engine file. The same guard the page,
 * the script and the sheet have: the dialog opens in the project's folder,
 * clicking the story there fills the name box with `My Story.scriare`, and
 * one OK would otherwise replace the story itself, atomically and with no
 * backup. `.json` is stripped too, because a game engine treats `.json` as
 * its own and would never hand it to the Scriare importer.
 */
export function asEngineFile(filePath: string): string {
  const wanted = `.${ENGINE_EXTENSION}`;
  if (filePath.toLowerCase().endsWith(wanted)) return filePath;
  const extension = path.extname(filePath).toLowerCase();
  const base = PROJECT_EXTENSIONS.has(extension)
    ? filePath.slice(0, filePath.length - extension.length)
    : filePath;
  return `${base}${wanted}`;
}

export function registerEngineHandlers(): void {
  ipcMain.handle(
    "engine:save",
    async (
      event,
      payload: { text: string; suggestedName: string; nearPath: string | null },
    ) => {
      const { text, suggestedName, nearPath } = payload;
      const win = BrowserWindow.fromWebContents(event.sender);
      const directory = nearPath ? path.dirname(nearPath) : app.getPath("documents");

      const dialogOptions = {
        title: "Export Story for a Game Engine",
        defaultPath: path.join(directory, suggestedName),
        filters: [{ name: "Scriare Engine File", extensions: [ENGINE_EXTENSION] }],
      };
      const result = win
        ? await dialog.showSaveDialog(win, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions);

      if (result.canceled || !result.filePath) return null;
      const filePath = asEngineFile(result.filePath);

      await writeProjectFile(filePath, text, null, { noBackup: true });

      const info = await fs.stat(filePath).catch(() => null);
      return { filePath, bytes: info?.size ?? Buffer.byteLength(text, "utf-8") };
    },
  );

  /**
   * "Show in folder", not "Open it". No OS has an application registered
   * for `.scriare-engine`, so `openPath` would put up a "choose an app"
   * prompt; the writer's next step is dragging the file into a game
   * project, which starts from the folder.
   */
  ipcMain.handle("engine:reveal", async (_event, filePath: string) => {
    shell.showItemInFolder(filePath);
  });
}
