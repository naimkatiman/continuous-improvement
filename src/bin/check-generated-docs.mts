#!/usr/bin/env node

/**
 * Generated Docs Check
 *
 * The skill tables in the docs print text that each skill file carries in its
 * own frontmatter: `summary`, `does` and `backed-by`. This check does two
 * things.
 *
 * It reads every skill file (the root SKILL.md and skills/<name>.md) and fails
 * when one of those keys is missing or breaks a rule that lets a table print
 * it as it is. The rules are in lib/catalog.mjs (validateSkills).
 *
 * It renders each table in BLOCKS from the skill files (lib/catalog-render.mjs)
 * and fails when the doc holds something else between the block's marker
 * pair. `--write` puts the rendered tables into the docs.
 *
 * It is the second command of `npm run verify:skill-count-prose`, so it runs
 * inside `npm run verify:all` without adding to the invariant count.
 * `npm run fix:counts` runs the `--write` mode.
 *
 * Usage:
 *   node bin/check-generated-docs.mjs                      # Check the repository this script is in
 *   node bin/check-generated-docs.mjs <repo-root>          # Check another repository root
 *   node bin/check-generated-docs.mjs --write [repo-root]  # Write the blocks, then check
 *
 * Exit codes:
 *   0 - every skill file keeps the rules and every block matches the skill files
 *   1 - at least one problem, printed one per line on stderr
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { loadCatalog, validateSkills, type Catalog } from "../lib/catalog.mjs";
import { renderSkillsByTier, renderSkillsFull, renderTierTable } from "../lib/catalog-render.mjs";
import { spliceBlock } from "./check-agent-matrix.mjs";

/** The repository this script sits in: the folder above bin/. */
const DEFAULT_REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const MARKER_NOTE =
  "(written by npm run fix:counts from the skill and command files; edit the frontmatter, not this block)";

/** The line above a generated block. It goes directly above the table header. */
export function startMarker(id: string): string {
  return `<!-- generated:${id}:start ${MARKER_NOTE} -->`;
}

/** The line below a generated block. It goes directly below the last row. */
export function endMarker(id: string): string {
  return `<!-- generated:${id}:end -->`;
}

export interface GeneratedBlock {
  /** Path from the repository root, with forward slashes. */
  file: string;
  /** The name in the marker pair: `generated:<id>:start` and `generated:<id>:end`. */
  id: string;
  /** What the block holds, for a problem line. */
  what: string;
  render: (catalog: Catalog) => string;
}

const SKILLS_DOC = "docs/skills.md";
const TIERS_DOC = "skills/README.md";

/** Every block a doc carries between a marker pair, in the order the docs print them. */
export const BLOCKS: readonly GeneratedBlock[] = [
  { file: SKILLS_DOC, id: "skills-by-tier", what: "short skill table", render: (catalog) => renderSkillsByTier(catalog.skills) },
  { file: SKILLS_DOC, id: "skills-full", what: "full skill table", render: (catalog) => renderSkillsFull(catalog.skills) },
  { file: TIERS_DOC, id: "tier-featured", what: "Featured table", render: (catalog) => renderTierTable(catalog.skills, "featured") },
  { file: TIERS_DOC, id: "tier-1", what: "Tier 1 table", render: (catalog) => renderTierTable(catalog.skills, "1") },
  { file: TIERS_DOC, id: "tier-2", what: "Tier 2 table", render: (catalog) => renderTierTable(catalog.skills, "2") },
  { file: TIERS_DOC, id: "tier-companion", what: "companions table", render: (catalog) => renderTierTable(catalog.skills, "companion") },
];

interface DocPlan {
  file: string;
  /** The doc as it is, with LF line ends. Null when the file cannot be read. */
  current: string | null;
  /** The doc with every block it has a marker pair for rendered again. */
  next: string | null;
  /** A missing file or a marker pair that is not exactly one: a person fixes these. */
  markerProblems: string[];
  /** A block that differs from the skill files: --write fixes these. */
  staleProblems: string[];
}

function planDoc(repoRoot: string, file: string, catalog: Catalog): DocPlan {
  const plan: DocPlan = { file, current: null, next: null, markerProblems: [], staleProblems: [] };
  try {
    plan.current = readFileSync(join(repoRoot, file), "utf8").replace(/\r\n/g, "\n");
  } catch {
    plan.markerProblems.push(`${file}: missing`);
    return plan;
  }
  let next = plan.current;
  for (const block of BLOCKS) {
    if (block.file !== file) continue;
    const start = startMarker(block.id);
    const end = endMarker(block.id);
    const spliced = spliceBlock(next, block.render(catalog), start, end);
    if (spliced === null) {
      plan.markerProblems.push(`${file}: needs exactly one ${start} ... ${end} marker pair`);
      continue;
    }
    if (spliced !== next) {
      plan.staleProblems.push(`${file}: the ${block.what} differs from the skill files (block generated:${block.id})`);
    }
    next = spliced;
  }
  plan.next = next;
  return plan;
}

interface Inspection {
  skillCount: number;
  /** Frontmatter problems from validateSkills: a person fixes these in the skill file. */
  keyProblems: string[];
  docs: DocPlan[];
}

function inspect(repoRoot: string): Inspection {
  const catalog = loadCatalog(repoRoot);
  const files = [...new Set(BLOCKS.map((block) => block.file))];
  return {
    skillCount: catalog.skills.length,
    keyProblems: validateSkills(catalog.skills, repoRoot),
    docs: files.map((file) => planDoc(repoRoot, file, catalog)),
  };
}

function markerProblems(inspection: Inspection): string[] {
  return inspection.docs.flatMap((doc) => doc.markerProblems);
}

/**
 * A block is compared only when every skill file keeps the rules. A row
 * rendered from a missing key differs from the doc for that reason alone, and
 * the key problem already names what to fix.
 */
function staleProblems(inspection: Inspection): string[] {
  if (inspection.keyProblems.length > 0) return [];
  return inspection.docs.flatMap((doc) => doc.staleProblems);
}

/** Every problem found under repoRoot, one line each. An empty list means the check passes. */
export function checkGeneratedDocs(repoRoot: string): string[] {
  const inspection = inspect(repoRoot);
  return [...inspection.keyProblems, ...markerProblems(inspection), ...staleProblems(inspection)];
}

/**
 * The --write mode: render every block again and write each doc that changed.
 * `written` lists those docs. When a skill file breaks a rule, a doc is
 * missing or a marker pair is not exactly one, it writes no file and returns
 * the problems.
 */
export function writeGeneratedDocs(repoRoot: string): { written: string[]; problems: string[] } {
  const inspection = inspect(repoRoot);
  const problems = [...inspection.keyProblems, ...markerProblems(inspection)];
  if (problems.length > 0) return { written: [], problems };
  const written: string[] = [];
  for (const doc of inspection.docs) {
    if (doc.next === null || doc.next === doc.current) continue;
    writeFileSync(join(repoRoot, doc.file), doc.next);
    written.push(doc.file);
  }
  return { written, problems: [] };
}

function main(): void {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const repoRoot = args.find((arg) => arg !== "--write") ?? DEFAULT_REPO_ROOT;
  if (write) {
    for (const file of writeGeneratedDocs(repoRoot).written) console.log(`wrote ${file}`);
  }
  const inspection = inspect(repoRoot);
  const markers = markerProblems(inspection);
  const stale = staleProblems(inspection);
  const problems = [...inspection.keyProblems, ...markers, ...stale];
  if (problems.length === 0) {
    const files = [...new Set(BLOCKS.map((block) => block.file))].join(" and ");
    console.log(
      `OK generated-docs: ${inspection.skillCount} skills carry the text their table rows print, and the ${BLOCKS.length} generated blocks in ${files} match them.`,
    );
    process.exit(0);
  }
  console.error(`FAIL generated-docs: ${problems.length} problem(s).`);
  console.error("");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("");
  if (inspection.keyProblems.length > 0) {
    console.error("Fix: a frontmatter key named above is edited by hand in that skill file.");
  }
  if (markers.length > 0) {
    console.error(
      "Fix: a missing doc or marker pair named above is put back by hand. The start marker goes on the line above the table and the end marker on the line below it.",
    );
  }
  // --write refuses to run while a key or a marker pair is wrong, so the command is named as the second step then.
  console.error(
    inspection.keyProblems.length + markers.length > 0
      ? "Once those are fixed, write the tables with: npm run fix:counts"
      : "A block that differs from the skill files is rewritten by: npm run fix:counts",
  );
  process.exit(1);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
