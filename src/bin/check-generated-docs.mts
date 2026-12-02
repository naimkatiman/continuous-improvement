#!/usr/bin/env node

/**
 * Generated Docs Check
 *
 * The skill tables in the docs print text that each skill file carries in its
 * own frontmatter: `summary`, `does` and `backed-by`. The command list of
 * docs/commands.md and the Law Coverage Matrix of CONTRIBUTING.md are written
 * from the command files the same way: `summary`, `group`, `needs` and `law`.
 * This check does two things.
 *
 * It reads every skill file (the root SKILL.md and skills/<name>.md) and
 * every command file (commands/<name>.md) and fails when one of those keys is
 * missing or breaks a rule that lets a doc print it as it is. The rules are
 * in lib/catalog.mjs (validateSkills and validateCommands).
 *
 * It renders each block in BLOCKS from those files (lib/catalog-render.mjs)
 * and fails when the doc holds something else between the block's marker
 * pair. `--write` puts the rendered blocks into the docs.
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
 *   0 - every skill and command file keeps the rules and every block matches those files
 *   1 - at least one problem, printed one per line on stderr
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import { loadCatalog, validateCommands, validateSkills, type Catalog } from "../lib/catalog.mjs";
import {
  renderCommandList,
  renderLawMatrix,
  renderSkillsByTier,
  renderSkillsFull,
  renderTierTable,
} from "../lib/catalog-render.mjs";
import { spliceBlock } from "./check-agent-matrix.mjs";

/** The repository this script sits in: the folder above bin/. */
const DEFAULT_REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const MARKER_NOTE =
  "(written by npm run fix:counts from the skill and command files; edit the frontmatter, not this block)";

/** The line above a generated block. It goes directly above the block's first line. */
export function startMarker(id: string): string {
  return `<!-- generated:${id}:start ${MARKER_NOTE} -->`;
}

/** The line below a generated block. It goes directly below the block's last line. */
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
  /** The files the block is rendered from, for a problem line. */
  from: string;
  render: (catalog: Catalog) => string;
}

const SKILLS_DOC = "docs/skills.md";
const TIERS_DOC = "skills/README.md";
const COMMANDS_DOC = "docs/commands.md";
const MATRIX_DOC = "CONTRIBUTING.md";

const FROM_SKILLS = "skill files";
const FROM_COMMANDS = "command files";
const FROM_BOTH = "skill and command files";

/** Every block a doc carries between a marker pair, in the order the docs print them. */
export const BLOCKS: readonly GeneratedBlock[] = [
  { file: SKILLS_DOC, id: "skills-by-tier", what: "short skill table", from: FROM_SKILLS, render: (catalog) => renderSkillsByTier(catalog.skills) },
  { file: SKILLS_DOC, id: "skills-full", what: "full skill table", from: FROM_SKILLS, render: (catalog) => renderSkillsFull(catalog.skills) },
  { file: TIERS_DOC, id: "tier-featured", what: "Featured table", from: FROM_SKILLS, render: (catalog) => renderTierTable(catalog.skills, "featured") },
  { file: TIERS_DOC, id: "tier-1", what: "Tier 1 table", from: FROM_SKILLS, render: (catalog) => renderTierTable(catalog.skills, "1") },
  { file: TIERS_DOC, id: "tier-2", what: "Tier 2 table", from: FROM_SKILLS, render: (catalog) => renderTierTable(catalog.skills, "2") },
  { file: TIERS_DOC, id: "tier-companion", what: "companions table", from: FROM_SKILLS, render: (catalog) => renderTierTable(catalog.skills, "companion") },
  { file: COMMANDS_DOC, id: "command-list", what: "slash-command list", from: FROM_COMMANDS, render: (catalog) => renderCommandList(catalog.commands) },
  { file: MATRIX_DOC, id: "law-matrix", what: "Law Coverage Matrix", from: FROM_BOTH, render: (catalog) => renderLawMatrix(catalog.skills, catalog.commands) },
];

interface DocPlan {
  file: string;
  /** The doc as it is, with LF line ends. Null when the file cannot be read. */
  current: string | null;
  /** The doc with every block it has a marker pair for rendered again. */
  next: string | null;
  /** A missing file or a marker pair that is not exactly one: a person fixes these. */
  markerProblems: string[];
  /** A block that differs from the skill and command files: --write fixes these. */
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
      plan.staleProblems.push(`${file}: the ${block.what} differs from the ${block.from} (block generated:${block.id})`);
    }
    next = spliced;
  }
  plan.next = next;
  return plan;
}

interface Inspection {
  skillCount: number;
  commandCount: number;
  /** Frontmatter problems from validateSkills and validateCommands: a person fixes these in the file named. */
  keyProblems: string[];
  docs: DocPlan[];
}

/** The docs that hold a block, each once, in the order of BLOCKS. */
const BLOCK_FILES: readonly string[] = [...new Set(BLOCKS.map((block) => block.file))];

function inspect(repoRoot: string): Inspection {
  const catalog = loadCatalog(repoRoot);
  return {
    skillCount: catalog.skills.length,
    commandCount: catalog.commands.length,
    keyProblems: [...validateSkills(catalog.skills, repoRoot), ...validateCommands(catalog.commands, repoRoot)],
    docs: BLOCK_FILES.map((file) => planDoc(repoRoot, file, catalog)),
  };
}

function markerProblems(inspection: Inspection): string[] {
  return inspection.docs.flatMap((doc) => doc.markerProblems);
}

/**
 * A block is compared only when every skill and command file keeps the
 * rules. A row rendered from a missing key differs from the doc for that
 * reason alone, and the key problem already names what to fix.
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
 * `written` lists those docs. When a skill or command file breaks a rule, a
 * doc is missing or a marker pair is not exactly one, it writes no file and
 * returns the problems.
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
    const files = `${BLOCK_FILES.slice(0, -1).join(", ")} and ${BLOCK_FILES[BLOCK_FILES.length - 1]}`;
    console.log(
      `OK generated-docs: ${inspection.skillCount} skills and ${inspection.commandCount} commands carry the text their rows print, and the ${BLOCKS.length} generated blocks in ${files} match them.`,
    );
    process.exit(0);
  }
  console.error(`FAIL generated-docs: ${problems.length} problem(s).`);
  console.error("");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("");
  if (inspection.keyProblems.length > 0) {
    console.error("Fix: a frontmatter key named above is edited by hand in that skill or command file.");
  }
  if (markers.length > 0) {
    console.error(
      "Fix: a missing doc or marker pair named above is put back by hand. The start marker goes on the line above the block and the end marker on the line below it.",
    );
  }
  // --write refuses to run while a key or a marker pair is wrong, so the command is named as the second step then.
  console.error(
    inspection.keyProblems.length + markers.length > 0
      ? "Once those are fixed, write the blocks with: npm run fix:counts"
      : "A block that differs from the skill and command files is rewritten by: npm run fix:counts",
  );
  process.exit(1);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
