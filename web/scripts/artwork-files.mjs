// The supplied artwork a build needs from the private repository
// (docs/runbook.md, "Where the supplied artwork is kept").
//
//   node web/scripts/artwork-files.mjs                 what this build may publish
//   node web/scripts/artwork-files.mjs --all           every approved supplied file
//   node web/scripts/artwork-files.mjs --check <dir>   is <dir>/supplied exactly those files?
//
// The first two print step outputs for GitHub Actions: `commit`, and `files`
// as sparse-checkout patterns, so nothing else is downloaded. Both are left
// out when there is nothing to download. Uses no packages: site.yml runs it
// before any are installed.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { approvedArtwork, publishable } from "./build-contents.mjs";

/** The commit of umarjaved204/tabletalk-artwork that builds use. The same
 *  commit of this repository therefore always gets the same artwork. */
export const ARTWORK_COMMIT = "6343851f6bfe69778f51070b847af873728e4734";

/** The supplied files among some artwork. TableTalk's own drawings are in this repository. */
export const supplied = (/** @type {Iterable<string>} */ paths) =>
  [...paths].filter((path) => path.startsWith("supplied/")).sort();

/** The lines for $GITHUB_OUTPUT. @param {string[]} paths */
export function outputs(paths, commit = ARTWORK_COMMIT) {
  if (paths.length === 0) return "";
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("ARTWORK_COMMIT must be a full commit, 40 characters");
  return [`commit=${commit}`, "files<<END", ...paths.map((path) => `/${path}`), "END", ""].join("\n");
}

/** What is wrong with a folder that should hold exactly the approved supplied
 *  files, as readable lines. @param {string} dir @param {ReadonlyMap<string, string>} approved */
export function differences(dir, approved = approvedArtwork()) {
  const problems = [];
  for (const path of supplied(approved.keys())) {
    const file = join(dir, path);
    if (!existsSync(file)) problems.push(`${path} is missing`);
    else if (createHash("sha256").update(readFileSync(file)).digest("hex") !== approved.get(path))
      problems.push(`${path} is not the approved file`);
  }
  const root = join(dir, "supplied");
  const found = existsSync(root) ? readdirSync(root, { recursive: true, withFileTypes: true }) : [];
  for (const entry of found) {
    const path = join(entry.parentPath, entry.name).slice(join(dir, "/").length).replaceAll("\\", "/");
    if (entry.isFile() && !path.endsWith(".md") && !approved.has(path))
      problems.push(`${path} is not an approved file`);
  }
  return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, dir] = process.argv.slice(2);
  if (mode === "--check" && dir) {
    const problems = differences(dir);
    for (const problem of problems) console.error(`[artwork-files] ${problem}`);
    if (problems.length > 0) process.exit(1);
    console.log(`[artwork-files] all ${supplied(approvedArtwork().keys()).length} approved files, unchanged`);
  } else if (mode === undefined || mode === "--all") {
    const paths = mode ? approvedArtwork().keys() : publishable().values();
    process.stdout.write(outputs(supplied(paths)));
  } else throw new Error(`unknown option: ${process.argv.slice(2).join(" ")}`);
}
