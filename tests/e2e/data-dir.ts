// The browser suite's data directory: created fresh for each run by the process that owns the
// run, and removed only if it is exactly the directory this run created. No environment variable
// can point it elsewhere, so a run can never write to, or delete, a directory it did not create.
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const OWNER_MARKER = ".coatshield-e2e-owner";

export interface RunDataDir {
  /** Absolute path of the new, empty directory (apart from the ownership marker). */
  dir: string;
  /** Deletes the directory, but only if its marker still holds this run's token. */
  remove(): boolean;
}

export function createRunDataDir(): RunDataDir {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coatshield-e2e-"));
  const token = randomUUID();
  fs.writeFileSync(path.join(dir, OWNER_MARKER), token, "utf8");
  return {
    dir,
    remove() {
      try {
        if (fs.readFileSync(path.join(dir, OWNER_MARKER), "utf8") !== token) return false;
        fs.rmSync(dir, { recursive: true, force: true });
        return true;
      } catch {
        // Marker gone (not ours any more) or a file still locked on Windows: leave it.
        return false;
      }
    },
  };
}
