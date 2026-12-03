#!/usr/bin/env node

/**
 * Generated Docs Check
 *
 * The skill tables in the docs print text that each skill file carries in its
 * own frontmatter: `summary`, `does` and `backed-by`. The command list of
 * docs/commands.md and the Law Coverage Matrix of CONTRIBUTING.md are written
 * from the command files the same way: `summary`, `group`, `needs` and `law`.
 * The docs also state counts in sentences: how many skills, commands, names
 * and files there are. This check does five things.
 *
 * It reads every skill file (the root SKILL.md and skills/<name>.md) and
 * every command file (commands/<name>.md) and fails when one of those keys is
 * missing or breaks a rule that lets a doc print it as it is, or when a key
 * of the frontmatter is a near miss of a known key (`backed_by`), which
 * nothing would read. The rules are in lib/catalog.mjs (validateSkills and
 * validateCommands).
 *
 * It runs the routing eval (bin/eval-routing.mjs, no model and no network)
 * and fails when a skill has no case file under evals/cases/ or a case file
 * breaks a rule. A prompt that fails is not a problem here: `npm run
 * eval:routing` and the test suite report it, and the block states the number.
 *
 * It renders each block in BLOCKS (lib/catalog-render.mjs) and fails when
 * the doc holds something else between the block's marker pair. The start
 * marker of a block names what the block is written from and what a person
 * edits to change it.
 *
 * It derives the counts (deriveCatalogCounts in lib/catalog.mjs) and fails
 * when a doc states another number in one of the strings in PINS, or does
 * not state the string at all. One pin is not a count of the catalog: the
 * alt text of the dry-run picture in README.md states how many skills the
 * recorded dry run of the installer would write. That number is read from
 * demo/captures/demos.json, where the caption of the picture reads it
 * (bin/render-readme-assets.mjs), and the check fails when the capture is
 * missing or holds no such line.
 *
 * It renders the two files in BUILD_OUTPUTS, which `npm run build` writes
 * whole, and fails when one differs from its render.
 *
 * `--write` puts the rendered blocks and the derived counts into the docs. It
 * does not write the two build outputs: the build does. It does not record
 * the capture either: it sets the pin of README.md from the capture on disk.
 *
 * It is the second command of `npm run verify:skill-count-prose`, so it runs
 * inside `npm run verify:all` without adding to the invariant count.
 * `npm run fix:counts` runs the `--write` mode between two builds. After a
 * skill is added the capture is still the old one then, so the same command
 * goes on to record it and to run `bin/render-readme-assets.mjs --write`,
 * which sets the count in the alt text from the new capture.
 *
 * Usage:
 *   node bin/check-generated-docs.mjs                      # Check the repository this script is in
 *   node bin/check-generated-docs.mjs <repo-root>          # Check another repository root
 *   node bin/check-generated-docs.mjs --write [repo-root]  # Write the blocks and counts, then check
 *
 * Exit codes:
 *   0 - every skill and command file keeps the rules, and every block, count and build output matches those files
 *   1 - at least one problem, printed one per line on stderr
 */

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  deriveCatalogCounts,
  loadCatalog,
  validateCommands,
  validateSkills,
  type Catalog,
  type CatalogCounts,
} from "../lib/catalog.mjs";
import {
  placedSkillNames,
  renderCommandList,
  renderLawMatrix,
  renderRoutingStats,
  renderSkillsByTier,
  renderSkillsFull,
  renderSpineUnplaced,
  renderTierTable,
  renderUseCasesUnplaced,
} from "../lib/catalog-render.mjs";
import { insideHtmlTag, rewritePin } from "../lib/count-pins.mjs";
import { PACKAGE_NAME } from "../lib/plugin-metadata.mjs";
import { renderSkillCatalogHtml, toCatalogSkills } from "../lib/skill-catalog.mjs";
import { MIN_NEGATIVE_PROMPTS, MIN_POSITIVE_PROMPTS } from "../lib/skill-routing-cases.mjs";
import {
  normalizeTier,
  parseSkillFrontmatter,
  renderBundledSkillsReadme,
  type SkillMeta,
} from "../lib/skill-tiers.mjs";
import { CAPTURE_FILE } from "./capture-readme-demos.mjs";
import { spliceBlock } from "./check-agent-matrix.mjs";
import { runRoutingEval, type RoutingReport } from "./eval-routing.mjs";
import { DRY_RUN_COUNT, README_FILE, dryRunCountText, findDryRunSkillCount, readCapture } from "./render-readme-assets.mjs";

/** The repository this script sits in: the folder above bin/. */
const DEFAULT_REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * The line above a generated block. It goes directly above the block's first
 * line, and its note says what the block is written from and what a person
 * edits to change it. Throws for an id no block has.
 */
export function startMarker(id: string): string {
  const block = BLOCKS.find((candidate) => candidate.id === id);
  if (block === undefined) throw new Error(`no generated block has the id "${id}"`);
  return `<!-- generated:${id}:start (written by npm run fix:counts ${block.note}, not this block) -->`;
}

/** The line below a generated block. It goes directly below the block's last line. */
export function endMarker(id: string): string {
  return `<!-- generated:${id}:end -->`;
}

/** What a block is rendered from. */
export interface BlockSource {
  catalog: Catalog;
  /** The result of the routing eval. Null when it could not run, which the check reports. */
  routing: RoutingReport | null;
  /**
   * The hand-written text of the doc between the nearest level-2 heading
   * above the block and the block, or from the top of the doc when there is
   * no such heading. Other generated blocks in that stretch are left out.
   */
  above: string;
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
  /**
   * The middle of the start marker: what the block is written from, then
   * what a person edits to change it. One line, with no "--" and no ">", so
   * the marker stays one HTML comment.
   */
  note: string;
  render: (source: BlockSource) => string;
}

const SKILLS_DOC = "docs/skills.md";
const TIERS_DOC = "skills/README.md";
const COMMANDS_DOC = "docs/commands.md";
const MATRIX_DOC = "CONTRIBUTING.md";
const ROUTING_DOC = "evals/README.md";
const USE_CASES_DOC = "docs/skill-use-cases.md";
const USING_DOC = "docs/using-this-plugin.md";
const CLAUDE_DOC = "docs/claude-code.md";
const LANDING_DOC = "docs/landing/index.html";

const FROM_SKILLS = "skill files";
const FROM_COMMANDS = "command files";
const FROM_BOTH = "skill and command files";
const FROM_ROUTING = "skill files and the case files under evals/cases/";
const FROM_ROWS = "skill files and the hand-written rows above it";

// The source of each block as its marker names it. A block is not always changed in a skill file:
// the routing numbers follow the case files, and an unplaced row goes away when a row is written by hand.
const NOTE_SKILLS = "from the skill files; edit the frontmatter of a skill file";
const NOTE_COMMANDS = "from the command files; edit the frontmatter of a command file";
const NOTE_MATRIX =
  "from the Law tags of the skill and command files, with the last column from LAW_CODE in src/lib/catalog-render.mts; edit those";
const NOTE_ROUTING = "from a run of the routing eval; edit a skill description or a case file under evals/cases/";
const NOTE_SPINE_ROWS =
  "for each core, featured or tier-1 skill with no hand-written row above it in this section; write that row or edit the frontmatter of the skill file";
const NOTE_USE_CASE_ROWS =
  "for each skill with no hand-written row above it in this section; write that row or edit the description in the skill file";

/** Every block a doc carries between a marker pair, in the order the docs print them. */
export const BLOCKS: readonly GeneratedBlock[] = [
  { file: SKILLS_DOC, id: "skills-by-tier", what: "short skill table", from: FROM_SKILLS, note: NOTE_SKILLS, render: ({ catalog }) => renderSkillsByTier(catalog.skills) },
  { file: SKILLS_DOC, id: "skills-full", what: "full skill table", from: FROM_SKILLS, note: NOTE_SKILLS, render: ({ catalog }) => renderSkillsFull(catalog.skills) },
  { file: TIERS_DOC, id: "tier-featured", what: "Featured table", from: FROM_SKILLS, note: NOTE_SKILLS, render: ({ catalog }) => renderTierTable(catalog.skills, "featured") },
  { file: TIERS_DOC, id: "tier-1", what: "Tier 1 table", from: FROM_SKILLS, note: NOTE_SKILLS, render: ({ catalog }) => renderTierTable(catalog.skills, "1") },
  { file: TIERS_DOC, id: "tier-2", what: "Tier 2 table", from: FROM_SKILLS, note: NOTE_SKILLS, render: ({ catalog }) => renderTierTable(catalog.skills, "2") },
  { file: TIERS_DOC, id: "tier-companion", what: "companions table", from: FROM_SKILLS, note: NOTE_SKILLS, render: ({ catalog }) => renderTierTable(catalog.skills, "companion") },
  { file: COMMANDS_DOC, id: "command-list", what: "slash-command list", from: FROM_COMMANDS, note: NOTE_COMMANDS, render: ({ catalog }) => renderCommandList(catalog.commands) },
  { file: MATRIX_DOC, id: "law-matrix", what: "Law Coverage Matrix", from: FROM_BOTH, note: NOTE_MATRIX, render: ({ catalog }) => renderLawMatrix(catalog.skills, catalog.commands) },
  { file: ROUTING_DOC, id: "routing-stats", what: "routing numbers", from: FROM_ROUTING, note: NOTE_ROUTING, render: ({ routing }) => (routing === null ? "" : renderRoutingStats(routing)) },
  { file: USE_CASES_DOC, id: "spine-unplaced", what: "rows for spine skills with no row", from: FROM_ROWS, note: NOTE_SPINE_ROWS, render: ({ catalog, above }) => renderSpineUnplaced(catalog.skills, placedSkillNames(above)) },
  { file: USE_CASES_DOC, id: "use-cases-unplaced", what: "rows for skills with no use-case row", from: FROM_ROWS, note: NOTE_USE_CASE_ROWS, render: ({ catalog, above }) => renderUseCasesUnplaced(catalog.skills, placedSkillNames(above)) },
];

/** The numbers a pinned count states: the counts of the catalog, and the one count the dry-run picture shows. */
export interface PinCounts extends CatalogCounts {
  /** The skills the recorded dry run of the installer says it would write, from demo/captures/demos.json. */
  dryRunSkills: number;
}

/** A count a doc states in a sentence, pinned to the number the files give. */
export interface CountPin {
  /** Path from the repository root, with forward slashes. */
  file: string;
  /** The pinned string with a letter for each number, for a problem line. */
  shape: string;
  /** Every place the doc may state it: one match is the whole pinned string, the numbers and the words around them. */
  candidates: RegExp;
  /** The string the doc must state. */
  expected: (counts: PinCounts) => string;
  /**
   * True for a count the dry-run picture shows. The doc states it in the alt
   * text of the picture, so a match inside an HTML tag is a place the count
   * is stated. The pin is left out when the capture cannot give the number,
   * and the check reports the capture.
   */
  picture?: true;
}

/** A number as a sentence writes it: 18100 is "18,100". */
function withThousands(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

const commandsWithoutSkill = (file: string): CountPin => ({
  file,
  shape: "K commands without a same-name skill",
  candidates: /(?<![\w.,-])\d+ commands without a same-name skill/g,
  expected: (c) => `${c.commandOnly} commands without a same-name skill`,
});

/**
 * Every count a doc states that no other lint reads, in the order the problem
 * lines print them. Each is found by the words around its numbers, never by
 * a number alone, and never inside an HTML tag or a generated block.
 *
 * One pin states the total skill count in a file check-skill-count-prose
 * also rewrites: "N skills and M slash commands" in docs/skills.md. That lint
 * asks a file to state the total once, so with only the command half pinned a
 * stale N in this sentence passed whenever another sentence of the file was
 * right. The --write mode here runs first in `npm run fix:counts` and sets
 * this one sentence. The --write of that lint then rewrites the old total in
 * every other sentence of the file, whether or not one sentence already
 * states the new total. The two pins of docs/skill-use-cases.md state the
 * size of the spine, which equals the total only in a repository where every
 * skill is core, featured or tier 1.
 *
 * The pin of README.md is inside an HTML tag, where that lint reads and
 * writes nothing, and its number is the capture's, which is the total only
 * once the capture has been recorded again.
 */
export const PINS: readonly CountPin[] = [
  {
    file: SKILLS_DOC,
    shape: "N skills and M slash commands",
    candidates: /(?<![\w.,-])\d+ skills and \d+ slash commands/g,
    expected: (c) => `${c.skills} skills and ${c.commands} slash commands`,
  },
  commandsWithoutSkill(SKILLS_DOC),
  commandsWithoutSkill(COMMANDS_DOC),
  {
    file: USE_CASES_DOC,
    shape: "T skills are the minimum set",
    candidates: /(?<![\w.,-])\d+ skills are the minimum set/g,
    expected: (c) => `${c.spine} skills are the minimum set`,
  },
  {
    file: USE_CASES_DOC,
    shape: "T-skill spine",
    candidates: /(?<![\w.,-])\d+-skill spine/g,
    expected: (c) => `${c.spine}-skill spine`,
  },
  {
    file: USING_DOC,
    shape: "N skills and M slash commands",
    candidates: /(?<![\w.,-])\d+ skills and \d+ slash commands/g,
    expected: (c) => `${c.skills} skills and ${c.commands} slash commands`,
  },
  {
    file: CLAUDE_DOC,
    shape: "| Skills / commands | N / M |",
    candidates: /\| Skills \/ commands \| \d+ \/ \d+ \|/g,
    expected: (c) => `| Skills / commands | ${c.skills} / ${c.commands} |`,
  },
  {
    file: CLAUDE_DOC,
    shape: "adds J names to the listing",
    candidates: /\badds \d+ names to the listing/g,
    expected: (c) => `adds ${c.names} names to the listing`,
  },
  {
    file: CLAUDE_DOC,
    shape: "N skills and M commands, S of which share a name",
    candidates: /(?<![\w.,-])\d+ skills and \d+ commands, \d+ of which share a name/g,
    expected: (c) => `${c.skills} skills and ${c.commands} commands, ${c.shared} of which share a name`,
  },
  {
    file: CLAUDE_DOC,
    shape: "about X characters of names and descriptions",
    candidates: /\babout \d[\d,]* characters of names and descriptions/g,
    // To the nearest hundred: a reworded description moves the total by a few characters.
    expected: (c) => `about ${withThousands(Math.round(c.listingChars / 100) * 100)} characters of names and descriptions`,
  },
  {
    file: CLAUDE_DOC,
    shape: "frontmatter of the F files",
    candidates: /\bfrontmatter of the \d+ files/g,
    expected: (c) => `frontmatter of the ${c.files} files`,
  },
  {
    file: LANDING_DOC,
    shape: "N skills, M commands, A agents",
    candidates: /(?<![\w.,-])\d+ skills, \d+ commands, \d+ agents/g,
    expected: (c) => `${c.skills} skills, ${c.commands} commands, ${c.agents} agents`,
  },
  {
    file: LANDING_DOC,
    shape: "listing:</b> J names",
    candidates: /\blisting:<\/b> \d+ names/g,
    expected: (c) => `listing:</b> ${c.names} names`,
  },
  {
    file: README_FILE,
    shape: "D skills it would write",
    candidates: DRY_RUN_COUNT,
    expected: (c) => dryRunCountText(c.dryRunSkills),
    picture: true,
  },
];

/** A file `npm run build` writes whole, which this check renders again and compares. */
export interface BuildOutput {
  /** Path from the repository root, with forward slashes. */
  file: string;
  render: (skills: SkillMeta[], commandNames: ReadonlySet<string>) => string;
}

export const BUILD_OUTPUTS: readonly BuildOutput[] = [
  { file: "docs/skill-catalog.html", render: (skills, commandNames) => renderSkillCatalogHtml(toCatalogSkills(skills, commandNames)) },
  { file: "plugins/continuous-improvement/skills/README.md", render: (skills) => renderBundledSkillsReadme(skills) },
];

/** Every doc that holds a block or states a pinned count, each once: the docs with a block first. */
const DOC_FILES: readonly string[] = [...new Set([...BLOCKS.map((block) => block.file), ...PINS.map((pin) => pin.file)])];

const GENERATED_BLOCK = /<!-- generated:([a-z0-9-]+):start [^\n]*-->\n[\s\S]*?<!-- generated:\1:end -->/g;
const LEVEL_2_HEADING = /^## /gm;

/** The text a block's BlockSource.above holds: see there. */
function handTextAbove(doc: string, start: string): string {
  const at = doc.indexOf(start);
  if (at === -1) return "";
  const before = doc.slice(0, at);
  let from = 0;
  for (const heading of before.matchAll(LEVEL_2_HEADING)) from = heading.index ?? from;
  return before.slice(from).replace(GENERATED_BLOCK, "");
}

/** True when `index` is between the two markers of a generated block. */
function insideGeneratedBlock(doc: string, index: number): boolean {
  for (const block of doc.matchAll(GENERATED_BLOCK)) {
    const at = block.index ?? 0;
    if (index >= at && index < at + block[0].length) return true;
  }
  return false;
}

interface DocPlan {
  file: string;
  /** The doc as it is, with LF line ends. Null when the file cannot be read. */
  current: string | null;
  /** The doc with every block rendered again and every pinned count set. */
  next: string | null;
  /** A person fixes these: a missing file, a marker pair that is not exactly one, a count that cannot be located. */
  handProblems: string[];
  /** --write fixes these: a block or a count that differs from the files. */
  staleProblems: string[];
}

function planDoc(repoRoot: string, file: string, source: Omit<BlockSource, "above">, counts: PinCounts, pins: readonly CountPin[]): DocPlan {
  const plan: DocPlan = { file, current: null, next: null, handProblems: [], staleProblems: [] };
  try {
    plan.current = readFileSync(join(repoRoot, file), "utf8").replace(/\r\n/g, "\n");
  } catch {
    plan.handProblems.push(`${file}: missing`);
    return plan;
  }
  let next = plan.current;
  for (const block of BLOCKS) {
    if (block.file !== file) continue;
    const start = startMarker(block.id);
    const end = endMarker(block.id);
    const spliced = spliceBlock(next, block.render({ ...source, above: handTextAbove(next, start) }), start, end);
    if (spliced === null) {
      plan.handProblems.push(`${file}: needs exactly one ${start} ... ${end} marker pair`);
      continue;
    }
    if (spliced !== next) {
      plan.staleProblems.push(`${file}: the ${block.what} differs from the ${block.from} (block generated:${block.id})`);
    }
    next = spliced;
  }
  for (const pin of pins) {
    if (pin.file !== file) continue;
    const text = next;
    const expected = pin.expected(counts);
    const isStated = (_match: string, index: number): boolean =>
      (pin.picture === true || !insideHtmlTag(text, index)) && !insideGeneratedBlock(text, index);
    const stated = [...text.matchAll(pin.candidates)].filter((match) => isStated(match[0], match.index ?? 0));
    if (stated.length === 0) {
      plan.handProblems.push(`${file}: states no "${pin.shape}". Expected: "${expected}"`);
      continue;
    }
    if (stated.every((match) => match[0] === expected)) continue;
    const rewritten = rewritePin(text, expected, pin.candidates, isStated);
    if (rewritten.from === null) {
      plan.handProblems.push(`${file}: states more than one stale value for "${pin.shape}". Expected: "${expected}"`);
      continue;
    }
    plan.staleProblems.push(`${file}: states "${rewritten.from}". Expected: "${expected}"`);
    next = rewritten.content;
  }
  plan.next = next;
  return plan;
}

/** One line per thing wrong with the case files, each starting with the file a person edits. */
function routingProblems(report: RoutingReport): string[] {
  return report.problems.map((problem) =>
    problem.kind === "missing-case-file"
      ? `evals/cases/${problem.skill}.json: missing. Every skill needs a case file with at least ${MIN_POSITIVE_PROMPTS} positive and ${MIN_NEGATIVE_PROMPTS} negative prompts.`
      : `evals/cases/${problem.skill}.json: ${problem.detail}`,
  );
}

const SKILLS_DIR = "skills";
const CORE_SKILL_FILE = "SKILL.md";

/**
 * The skills as bin/generate-plugin-manifests.mjs lists them for the two
 * build outputs: the core skill first, then skills/<name>.md by file name,
 * each with the name its frontmatter writes.
 */
function bundledSkillMetas(repoRoot: string): SkillMeta[] {
  const metas: SkillMeta[] = [];
  try {
    const core = parseSkillFrontmatter(readFileSync(join(repoRoot, CORE_SKILL_FILE), "utf8"));
    metas.push({ name: PACKAGE_NAME, tier: "core", description: core.description });
  } catch {
    // No core skill: validateSkills has nothing to read either, and the build fails.
  }
  let files: string[] = [];
  try {
    files = readdirSync(join(repoRoot, SKILLS_DIR)).filter((file) => file.endsWith(".md") && file !== "README.md").sort();
  } catch {
    // No skills folder: only the core skill.
  }
  for (const file of files) {
    const front = parseSkillFrontmatter(readFileSync(join(repoRoot, SKILLS_DIR, file), "utf8"));
    metas.push({
      name: front.name ?? file.slice(0, -".md".length),
      tier: normalizeTier(front.tier),
      description: front.description,
    });
  }
  return metas;
}

function buildProblems(repoRoot: string, catalog: Catalog): string[] {
  const skills = bundledSkillMetas(repoRoot);
  const commandNames = new Set(catalog.commands.map((entry) => entry.name));
  const problems: string[] = [];
  for (const output of BUILD_OUTPUTS) {
    let current: string;
    try {
      current = readFileSync(join(repoRoot, output.file), "utf8").replace(/\r\n/g, "\n");
    } catch {
      problems.push(`${output.file}: missing. Run: npm run build`);
      continue;
    }
    if (current !== output.render(skills, commandNames)) {
      problems.push(`${output.file}: differs from its render. Run: npm run build`);
    }
  }
  return problems;
}

/**
 * The count the dry-run picture shows, read from the capture under repoRoot.
 * Null with one problem line when the capture is missing, is not JSON, or
 * holds no "would write N skills" line of the installer's dry run.
 */
function readDryRunSkills(repoRoot: string): { skills: number | null; problems: string[] } {
  let why: string;
  try {
    const skills = findDryRunSkillCount(readCapture(repoRoot));
    if (skills !== null) return { skills, problems: [] };
    why = 'no "would write N skills" line in the installer\'s dry run';
  } catch (error) {
    why = error instanceof SyntaxError ? "not JSON" : "missing";
  }
  return {
    skills: null,
    problems: [
      `${CAPTURE_FILE}: ${why}. The count in the alt text of the dry-run picture in ${README_FILE} is read from this file. Run: npm run build && node bin/capture-readme-demos.mjs`,
    ],
  };
}

interface Inspection {
  skillCount: number;
  commandCount: number;
  /** A person fixes these in the skill or command file named: a frontmatter problem from validateSkills or validateCommands. */
  keyProblems: string[];
  /** A person fixes these under evals/cases/: a case file that is missing or breaks a rule, or an eval that could not run. */
  caseProblems: string[];
  /** The capture cannot give the count of the dry-run picture. The command the line names records it again. */
  captureProblems: string[];
  docs: DocPlan[];
  /** The build fixes these. */
  buildProblems: string[];
}

function inspect(repoRoot: string): Inspection {
  const catalog = loadCatalog(repoRoot);
  const keyProblems = [...validateSkills(catalog.skills, repoRoot), ...validateCommands(catalog.commands, repoRoot)];
  const caseProblems: string[] = [];
  let routing: RoutingReport | null = null;
  try {
    routing = runRoutingEval(repoRoot);
    caseProblems.push(...routingProblems(routing));
  } catch (error) {
    caseProblems.push(`evals/cases: the routing eval could not run: ${error instanceof Error ? error.message : String(error)}`);
  }
  const picture = readDryRunSkills(repoRoot);
  // With no number from the capture the pin of the picture is not planned: the capture is the problem, not the doc.
  const pins = picture.skills === null ? PINS.filter((pin) => pin.picture !== true) : PINS;
  const counts: PinCounts = { ...deriveCatalogCounts(catalog.skills, catalog.commands, repoRoot), dryRunSkills: picture.skills ?? 0 };
  return {
    skillCount: catalog.skills.length,
    commandCount: catalog.commands.length,
    keyProblems,
    caseProblems,
    captureProblems: picture.problems,
    docs: DOC_FILES.map((file) => planDoc(repoRoot, file, { catalog, routing }, counts, pins)),
    buildProblems: buildProblems(repoRoot, catalog),
  };
}

function handProblems(inspection: Inspection): string[] {
  return inspection.docs.flatMap((doc) => doc.handProblems);
}

/**
 * A block or a count is compared only when every skill, command and case
 * file keeps the rules. A row rendered from a missing key differs from the
 * doc for that reason alone, and the key problem already names what to fix.
 */
function staleProblems(inspection: Inspection): string[] {
  if (inspection.keyProblems.length + inspection.caseProblems.length > 0) return [];
  return inspection.docs.flatMap((doc) => doc.staleProblems);
}

/**
 * The lines below the problems: what fixes the kinds of problem that were
 * listed, and no other kind. The last line always ends with the command,
 * because every fix by hand is followed by a run of it. --write refuses to
 * run while a key, a case file, the capture, a marker pair or a count is
 * wrong that way, so the last line then says the command repairs none of
 * them and names it as the second step.
 */
function closingLines(inspection: Inspection, byHand: readonly string[]): string[] {
  const lines: string[] = [];
  const notRepaired: string[] = [];
  if (inspection.keyProblems.length > 0) {
    lines.push("Fix: a frontmatter key named above is corrected by hand, in the skill or command file its line starts with.");
    notRepaired.push("a frontmatter key");
  }
  if (inspection.caseProblems.length > 0) {
    lines.push("Fix: a case file named above is written or corrected by hand. evals/README.md has the format.");
    notRepaired.push("a case file");
  }
  if (inspection.captureProblems.length > 0) notRepaired.push("the capture");
  if (byHand.length > 0) {
    lines.push(
      "Fix: a missing doc or marker pair named above is put back by hand. The start marker goes on the line above the block and the end marker on the line below it. A count the doc does not state, or states with more than one stale value, is written by hand: put the expected string into that doc.",
    );
    notRepaired.push("a doc that lost a marker pair or a count phrase");
  }
  lines.push(
    notRepaired.length > 0
      ? `npm run fix:counts does not repair ${notRepaired.join(" or ")}, and it writes nothing while one is wrong. Fix what is named above first, then write the blocks and counts with: npm run fix:counts`
      : "A block, a count or a build output that differs from the skill and command files is written again by: npm run fix:counts",
  );
  return lines;
}

/** Every problem found under repoRoot, one line each. An empty list means the check passes. */
export function checkGeneratedDocs(repoRoot: string): string[] {
  const inspection = inspect(repoRoot);
  return [
    ...inspection.keyProblems,
    ...inspection.caseProblems,
    ...inspection.captureProblems,
    ...handProblems(inspection),
    ...staleProblems(inspection),
    ...inspection.buildProblems,
  ];
}

/**
 * The --write mode: render every block again, set every pinned count, and
 * write each doc that changed. `written` lists those docs. It writes no file
 * and returns the problems when a skill, command or case file breaks a rule,
 * a doc is missing, a marker pair is not exactly one, a pinned count cannot
 * be located (the doc does not state it, or states two different stale
 * values), or the capture cannot give the count of the dry-run picture. It
 * never writes a build output, and a stale one is not a problem here: the
 * build that follows in `npm run fix:counts` writes it.
 */
export function writeGeneratedDocs(repoRoot: string): { written: string[]; problems: string[] } {
  const inspection = inspect(repoRoot);
  const problems = [...inspection.keyProblems, ...inspection.caseProblems, ...inspection.captureProblems, ...handProblems(inspection)];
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
  const byHand = handProblems(inspection);
  const stale = staleProblems(inspection);
  const problems = [
    ...inspection.keyProblems,
    ...inspection.caseProblems,
    ...inspection.captureProblems,
    ...byHand,
    ...stale,
    ...inspection.buildProblems,
  ];
  if (problems.length === 0) {
    console.log(
      `OK generated-docs: ${inspection.skillCount} skills and ${inspection.commandCount} commands carry the text their rows print. The ${BLOCKS.length} generated blocks, the ${PINS.length} pinned counts and the ${BUILD_OUTPUTS.length} build outputs match them.`,
    );
    process.exit(0);
  }
  console.error(`FAIL generated-docs: ${problems.length} problem(s).`);
  console.error("");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("");
  for (const line of closingLines(inspection, byHand)) console.error(line);
  process.exit(1);
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
