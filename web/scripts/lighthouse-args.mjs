// What `npm run lighthouse` measures, from its arguments:
//
//   npm run lighthouse [-- <folder>] [-- --uncompressed] [-- --live <address>]
//
// Kept apart from lighthouse.mjs so the unit tests can check it: until
// December 2026 a folder named first was skipped (the check for the address
// after --live compared with index 0 when there was no --live), so every
// local run measured dist/ whatever folder was named, and runs reported as
// the private build were really the public one. A folder that doesn't exist
// is now an error, not a quiet fall back to dist/.
import { existsSync } from "node:fs";

/**
 * @param {string[]} args the command-line arguments after the script name
 * @param {(path: string) => boolean} [exists] whether a folder exists (for tests)
 * @returns {{ live: string | null, folder: string | null, gzip: boolean, target: string }}
 *   live: the site's origin with --live, else null; folder: the build folder
 *   to serve, else null; target: what is measured, for the log and summary.json
 */
export function lighthouseTarget(args, exists = existsSync) {
  const liveAt = args.indexOf("--live");
  const live = liveAt === -1 ? null : new URL(args[liveAt + 1] ?? "").origin;
  const gzip = !args.includes("--uncompressed");
  if (live && !gzip)
    throw new Error("--uncompressed is for the local build; the live site is served as it is");
  // The first plain argument, except the address after --live.
  const named = args.find((a, i) => !a.startsWith("--") && (liveAt === -1 || i !== liveAt + 1));
  if (live && named)
    throw new Error(`a folder (${named}) and --live were both given: measure one or the other`);
  if (live) return { live, folder: null, gzip, target: live };
  const folder = named ?? "dist";
  if (!exists(folder)) throw new Error(`no build folder ${folder}: build it first, or name the right folder`);
  return { live: null, folder, gzip, target: folder };
}
