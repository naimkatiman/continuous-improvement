#!/usr/bin/env node

/**
 * Skill Rows Check
 *
 * Four tables list the bundled skills one hand-written row each: the short
 * table and the full table of docs/skills.md, the tier tables of
 * skills/README.md, and the Law Coverage Matrix of CONTRIBUTING.md. Until
 * 2026-12-03 no lint read them, so a new skill could ship with no row. Seven
 * count strings in four docs were unread as well, and one had drifted
 * (docs/claude-code.md said 28 commands while 26 shipped).
 *
 * This check reads the skill files on disk (skills/*.md and the root
 * SKILL.md) and fails when:
 *   1. a skill has no row in one of the four tables, or a table has a row for
 *      a skill that is not on disk. The matrix is read in its second column
 *      and for missing names only: that column also names commands and a
 *      retired skill.
 *   2. a doc states another number in one of the strings in PINS, or does not
 *      state the string at all.
 *
 * It does not write a row. A row carries a sentence about the skill, and a
 * person writes it. --write sets the stale counts and then runs the check.
 *
 * It is the second command of `npm run verify:skill-count-prose`, so it runs
 * inside `npm run verify:all` without adding to the invariant count, and the
 * last command of `npm run fix:counts`.
 *
 * Usage:
 *   node bin/check-skill-rows.mjs                      # Check the current repo
 *   node bin/check-skill-rows.mjs <repo-root>          # Check a specific repo root
 *   node bin/check-skill-rows.mjs --write [repo-root]  # Set the stale counts, then check
 *
 * Exit codes:
 *   0 - every skill has its four rows and every pinned count matches the files on disk
 *   1 - at least one problem, printed one per line on stderr
 */

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, exit } from "node:process";

import { rewritePin } from "../lib/count-pins.mjs";
import { listCommandFiles } from "./check-command-count.mjs";
import { discoverSkillSources } from "./check-skill-tiers.mjs";

const CORE_SKILL = "continuous-improvement";

export interface RowTable {
  /** Path from the repository root, with forward slashes. */
  file: string;
  /** What the table is, for a problem line. */
  what: string;
  /** Matches the level-2 heading of each section the table sits in. */
  heading: RegExp;
  /** One match per skill named, with the name as group 1. */
  row: RegExp;
  /** When set, only group 1 of each match in the section is searched for names: one cell of each table row. */
  cell?: RegExp;
  /** True when the core skill, the root SKILL.md, has a row here. */
  core: boolean;
  /** False when the section also names things that are not skills, so only a missing skill is reported. */
  exact: boolean;
}

export const ROW_TABLES: readonly RowTable[] = [
  {
    file: "docs/skills.md",
    what: "the short table by tier",
    heading: /^## Skills: all /,
    row: /^\|[^|\n]*\|\s*`([a-z0-9-]+)`/gm,
    core: true,
    exact: true,
  },
  {
    file: "docs/skills.md",
    what: "the full table",
    heading: /^## Full table\s*$/,
    row: /^\|[^|\n]*\|\s*\[`([a-z0-9-]+)`\]/gm,
    core: true,
    exact: true,
  },
  {
    file: "skills/README.md",
    what: "the tier tables",
    heading: /^## (?:Featured|Tier 1|Tier 2|Always-bundled companions)\s*$/,
    row: /^\|\s*\**`([a-z0-9-]+)`/gm,
    core: false,
    exact: true,
  },
  {
    file: "CONTRIBUTING.md",
    what: "the Law Coverage Matrix",
    heading: /^## Law Coverage Matrix\s*$/,
    row: /(?<![\w/`])`([a-z0-9-]+)`/g,
    // The second cell, "Guidance the agent reads". A name in the last column or under the table places no skill.
    cell: /^\|[^|\n]*\|([^|\n]*)\|/gm,
    core: false,
    exact: false,
  },
];

/** The text of every level-2 section whose heading matches, or null when none does. */
export function sectionsOf(content: string, heading: RegExp): string | null {
  const kept: string[] = [];
  let keeping = false;
  let found = false;
  for (const line of content.replace(/\r\n/g, "\n").split("\n")) {
    if (line.startsWith("## ")) {
      keeping = heading.test(line);
      found = found || keeping;
      continue;
    }
    if (keeping) kept.push(line);
  }
  return found ? kept.join("\n") : null;
}

export interface RowCounts {
  skills: number;
  commands: number;
  /** Commands that carry the name of a skill. */
  shared: number;
  /** Distinct names over skills and commands. */
  names: number;
  agents: number;
}

export function deriveRowCounts(repoRoot: string): RowCounts {
  const skills = discoverSkillSources(repoRoot).map((source) => source.name);
  const commands = listCommandFiles(repoRoot);
  const shared = commands.filter((name) => skills.includes(name)).length;
  let agents = 0;
  try {
    agents = readdirSync(join(repoRoot, "agents")).filter((file) => file.endsWith(".md") && file !== "README.md").length;
  } catch {
    // No agents folder: no agent.
  }
  return { skills: skills.length, commands: commands.length, shared, names: skills.length + commands.length - shared, agents };
}

export interface CountPin {
  file: string;
  /** One match per place the string is stated, whatever numbers it holds. */
  candidates: RegExp;
  expected: (counts: RowCounts) => string;
}

const skillsAndSlashCommands = (file: string): CountPin => ({
  file,
  candidates: /(?<![\w.,-])\d+ skills and \d+ slash commands/g,
  expected: (c) => `${c.skills} skills and ${c.commands} slash commands`,
});

/** Every count string a doc states that no other lint reads. Each is found by the words around its numbers. */
export const PINS: readonly CountPin[] = [
  skillsAndSlashCommands("docs/skills.md"),
  skillsAndSlashCommands("docs/using-this-plugin.md"),
  {
    file: "docs/claude-code.md",
    candidates: /\| Skills \/ commands \| \d+ \/ \d+ \|/g,
    expected: (c) => `| Skills / commands | ${c.skills} / ${c.commands} |`,
  },
  {
    file: "docs/claude-code.md",
    candidates: /\badds \d+ names to the listing/g,
    expected: (c) => `adds ${c.names} names to the listing`,
  },
  {
    file: "docs/claude-code.md",
    candidates: /(?<![\w.,-])\d+ skills and \d+ commands, \d+ of which share a name/g,
    expected: (c) => `${c.skills} skills and ${c.commands} commands, ${c.shared} of which share a name`,
  },
  {
    file: "docs/landing/index.html",
    candidates: /(?<![\w.,-])\d+ skills, \d+ commands, \d+ agents/g,
    expected: (c) => `${c.skills} skills, ${c.commands} commands, ${c.agents} agents`,
  },
  {
    file: "docs/landing/index.html",
    candidates: /\blisting:<\/b> \d+ names/g,
    expected: (c) => `listing:</b> ${c.names} names`,
  },
];

function readOrNull(repoRoot: string, file: string): string | null {
  try {
    return readFileSync(join(repoRoot, file), "utf8");
  } catch {
    return null;
  }
}

function rowProblems(repoRoot: string): string[] {
  const skills = discoverSkillSources(repoRoot).map((source) => source.name).sort();
  const problems: string[] = [];
  for (const table of ROW_TABLES) {
    const content = readOrNull(repoRoot, table.file);
    if (content === null) {
      problems.push(`${table.file}: file not found (it holds ${table.what})`);
      continue;
    }
    const section = sectionsOf(content, table.heading);
    if (section === null) {
      problems.push(`${table.file}: no section with a heading that matches ${table.heading} (it holds ${table.what})`);
      continue;
    }
    const searched = table.cell ? [...section.matchAll(table.cell)].map((match) => match[1]).join("\n") : section;
    const named = new Set([...searched.matchAll(table.row)].map((match) => match[1]));
    const wanted = skills.filter((name) => table.core || name !== CORE_SKILL);
    for (const name of wanted) {
      if (!named.has(name)) problems.push(`${table.file}: ${table.what} has no row for \`${name}\`. Write one by hand`);
    }
    if (!table.exact) continue;
    for (const name of [...named].sort()) {
      if (!skills.includes(name)) problems.push(`${table.file}: ${table.what} has a row for \`${name}\`, and there is no skill file by that name. Remove the row`);
    }
  }
  return problems;
}

function pinProblems(repoRoot: string, counts: RowCounts): string[] {
  const problems: string[] = [];
  for (const pin of PINS) {
    const content = readOrNull(repoRoot, pin.file);
    const expected = pin.expected(counts);
    if (content === null) {
      problems.push(`${pin.file}: file not found (it should state "${expected}")`);
      continue;
    }
    const stated = [...content.matchAll(pin.candidates)].map((match) => match[0]);
    if (stated.length === 0) problems.push(`${pin.file}: does not state "${expected}"`);
    for (const text of new Set(stated)) {
      if (text !== expected) problems.push(`${pin.file}: states "${text}", and the files on disk give "${expected}"`);
    }
  }
  return problems;
}

/** Every problem, one line each: the rows first, then the counts. An empty list is a pass. */
export function checkSkillRows(repoRoot: string): string[] {
  return [...rowProblems(repoRoot), ...pinProblems(repoRoot, deriveRowCounts(repoRoot))];
}

export interface PinFix {
  file: string;
  from: string;
  to: string;
  places: number;
}

/** Set each stale pinned count to the count on disk. A string that is missing, or stated with two different old values, is left for the check to report. */
export function fixPins(repoRoot: string): PinFix[] {
  const counts = deriveRowCounts(repoRoot);
  const fixes: PinFix[] = [];
  for (const pin of PINS) {
    const content = readOrNull(repoRoot, pin.file);
    if (content === null) continue;
    const to = pin.expected(counts);
    const rewrite = rewritePin(content, to, pin.candidates);
    if (rewrite.from === null) continue;
    writeFileSync(join(repoRoot, pin.file), rewrite.content);
    fixes.push({ file: pin.file, from: rewrite.from, to, places: rewrite.places });
  }
  return fixes;
}

function main(): void {
  const args = argv.slice(2);
  const write = args.includes("--write");
  const repoRoot = args.find((arg) => !arg.startsWith("--")) ?? cwd();

  if (write) {
    for (const fix of fixPins(repoRoot)) {
      const where = fix.places === 1 ? "" : ` (${fix.places} places)`;
      console.log(`fixed ${fix.file}: "${fix.from}" -> "${fix.to}"${where}`);
    }
  }
  const problems = checkSkillRows(repoRoot);
  if (problems.length === 0) {
    const counts = deriveRowCounts(repoRoot);
    console.log(`OK skill-rows: ${counts.skills} skill(s) each have a row in ${ROW_TABLES.length} tables, and ${PINS.length} count string(s) match the files on disk.`);
    exit(0);
  }
  console.error(`FAIL skill-rows: ${problems.length} problem(s) in the hand-written skill tables and count sentences.`);
  console.error("");
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("");
  console.error("Fix: a row is written or removed by hand, in the table the line names. CONTRIBUTING.md shows what each table's row holds.");
  console.error("A count the line says a doc does not state is written into that doc by hand. Every other count is set by: npm run fix:counts");
  exit(1);
}

const invokedDirectly = argv[1] !== undefined && import.meta.url.endsWith(argv[1].replace(/\\/g, "/"));
if (invokedDirectly || argv[1]?.endsWith("check-skill-rows.mjs")) {
  main();
}
