#!/usr/bin/env node
/**
 * Generated Docs Check
 *
 * The skill tables in the docs print text that each skill file carries in its
 * own frontmatter: `summary`, `does` and `backed-by`. This check reads every
 * skill file (the root SKILL.md and skills/<name>.md) and fails when one of
 * those keys is missing or breaks a rule that lets a table print it as it is.
 * The rules are in lib/catalog.mjs (validateSkills).
 *
 * It is the second command of `npm run verify:skill-count-prose`, so it runs
 * inside `npm run verify:all` without adding to the invariant count.
 *
 * Usage:
 *   node bin/check-generated-docs.mjs              # Check the repository this script is in
 *   node bin/check-generated-docs.mjs <repo-root>  # Check another repository root
 *
 * Exit codes:
 *   0 - every skill file carries the keys and keeps the rules
 *   1 - at least one problem, printed one per line on stderr
 */
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadSkills, validateSkills } from "../lib/catalog.mjs";
/** The repository this script sits in: the folder above bin/. */
const DEFAULT_REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/** Every problem found under repoRoot, one line each. An empty list means the check passes. */
export function checkGeneratedDocs(repoRoot) {
    return validateSkills(loadSkills(repoRoot), repoRoot);
}
function main() {
    const repoRoot = process.argv[2] ?? DEFAULT_REPO_ROOT;
    const problems = checkGeneratedDocs(repoRoot);
    if (problems.length === 0) {
        console.log(`OK generated-docs: ${loadSkills(repoRoot).length} skills carry the text their table rows print.`);
        process.exit(0);
    }
    console.error(`FAIL generated-docs: ${problems.length} problem(s).`);
    console.error("");
    for (const problem of problems)
        console.error(`  ${problem}`);
    console.error("");
    console.error("Fix: a frontmatter key named above is edited by hand in that skill file.");
    console.error("Stale blocks and counts above are rewritten by: npm run fix:counts");
    process.exit(1);
}
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main();
}
