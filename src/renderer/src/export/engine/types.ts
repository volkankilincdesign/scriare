/**
 * The Scriare engine format's types (E2.1), re-exported.
 *
 * They live in `src/shared/engine/format.ts` since E3.2, beside the
 * reference runtime that reads them; the main process's file name rules
 * live in `src/shared/engine/file.ts` since E2.2. Both are re-exported here
 * so nothing that imported this file had to move.
 */
export * from "../../../../shared/engine/format";
export { ENGINE_EXTENSION } from "../../../../shared/engine/file";
