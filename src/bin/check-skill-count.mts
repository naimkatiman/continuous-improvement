#!/usr/bin/env node

/**
 * Skill Count Check
 *
 * The plugin's user-facing description strings claim a bundled-skill count
 * ("N bundled skills"). That number is hand-maintained inside
 * src/lib/plugin-metadata.mts (SHARED_PLUGIN_DESCRIPTION) and package.json,
 * and it drifts every time a skill is added without the count being bumped.
 *
 * Origin: the plugin-flow stress-test (2026-05-14) found marketplace.json and
 * plugin.json both claiming "13 enforcement skills" while the bundle shipped
 * 20. This lint locks the claim to the actual source-of-truth count so the
 * marketplace card can never undersell (or oversell) the bundle again.
 *
 * Source of truth: skill directories under `plugins/continuous-improvement/skills/`
 * (one `<name>/SKILL.md` per skill). This is the literal bundled-skill set —
 * `npm run build` mirrors each `skills/<name>.md` standalone source (plus the
 * core skill, whose standalone source is the repo-root `SKILL.md`) into it, and
 * `verify:skill-mirror` already guarantees parity. Counting the bundle is the
 * honest reading of the phrase "N bundled skills".
 *
 * Checked files (each must contain the literal `<count> bundled skills`):
 *   - .claude-plugin/marketplace.json
 *   - plugins/continuous-improvement/.claude-plugin/plugin.json
 *   - package.json
 *   - llms.txt
 *   - .cloudplugin/marketplace.json   (description hand-maintained; the build sets only version and compatibleWith)
 *
 * Stat-block files (count lives in a split HTML stat, not the phrase):
 *   - docs/landing/index.html — `<span class="v">N</span><span class="k">Bundled skills</span>`
 *     (PR #229 found this surface stale at 25 while every phrase file said 26)
 *
 * --write puts the derived count back instead of only reporting it. It rewrites
 * the number in "N bundled skills" and in the landing stat cell, in the six
 * files above, and nothing else in them. Two of the six are build output, so it
 * also rewrites the same phrase in their source, src/lib/plugin-metadata.mts:
 * without that the next build would put the stale number back. A file where the
 * phrase is absent, or where two different stale counts appear, is left alone
 * and reported exactly as the plain check reports it. `npm run fix:counts` runs
 * this, the same mode of the two sibling lints, and then the build.
 *
 * Usage:
 *   node bin/check-skill-count.mjs                      # Check the current repo
 *   node bin/check-skill-count.mjs <repo-root>          # Check a specific repo root
 *   node bin/check-skill-count.mjs --write [repo-root]  # Rewrite the stale counts, then check
 *
 * Exit codes:
 *   0 — every checked file states the correct bundled-skill count
 *   1 — at least one file states a stale or missing count
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, exit } from "node:process";

import { rewritePin } from "../lib/count-pins.mjs";

const BUNDLE_SKILLS_DIR = "plugins/continuous-improvement/skills";
// The build writes .claude-plugin/marketplace.json and the bundle's plugin.json
// from the description string in this file.
const MANIFEST_SOURCE = "src/lib/plugin-metadata.mts";
const PHRASE_CANDIDATES = /(?<!\d)\d+ bundled skills/g;
const STAT_CANDIDATES = /class="v">\d+<\/span><span class="k">Bundled skills/g;
const CHECKED_FILES: ReadonlyArray<string> = [
  ".claude-plugin/marketplace.json",
  "plugins/continuous-improvement/.claude-plugin/plugin.json",
  "package.json",
  "llms.txt",
  ".cloudplugin/marketplace.json",
];

const STAT_CHECKED_FILES: ReadonlyArray<string> = ["docs/landing/index.html"];

export function countSkills(repoRoot: string): number {
  const skillsDir = join(repoRoot, BUNDLE_SKILLS_DIR);
  const entries = readdirSync(skillsDir);
  return entries.filter((entry) => {
    try {
      return statSync(join(skillsDir, entry)).isDirectory();
    } catch {
      return false;
    }
  }).length;
}

interface CountViolation {
  file: string;
  reason: "missing" | "stale";
  found?: string;
}

function checkFile(repoRoot: string, relPath: string, expected: number): CountViolation | null {
  let content: string;
  try {
    content = readFileSync(join(repoRoot, relPath), "utf8");
  } catch {
    return { file: relPath, reason: "missing" };
  }

  // Non-digit boundary before the count so "3 bundled skills" does not match
  // inside "13 bundled skills".
  const expectedPattern = new RegExp(`(?<!\\d)${expected} bundled skills`);
  if (expectedPattern.test(content)) return null;

  const staleMatch = content.match(/(\d+) bundled skills/);
  return {
    file: relPath,
    reason: staleMatch ? "stale" : "missing",
    found: staleMatch ? staleMatch[0] : undefined,
  };
}

function checkStatFile(repoRoot: string, relPath: string, expected: number): CountViolation | null {
  let content: string;
  try {
    content = readFileSync(join(repoRoot, relPath), "utf8");
  } catch {
    return { file: relPath, reason: "missing" };
  }

  const expectedPattern = new RegExp(
    `class="v">${expected}</span><span class="k">Bundled skills`,
  );
  if (expectedPattern.test(content)) return null;

  const staleMatch = content.match(/class="v">(\d+)<\/span><span class="k">Bundled skills/);
  return {
    file: relPath,
    reason: staleMatch ? "stale" : "missing",
    found: staleMatch ? `${staleMatch[1]} Bundled skills (stat block)` : undefined,
  };
}

function checkAll(repoRoot: string, expected: number): CountViolation[] {
  const violations: CountViolation[] = [];
  for (const file of CHECKED_FILES) {
    const v = checkFile(repoRoot, file, expected);
    if (v) violations.push(v);
  }
  for (const file of STAT_CHECKED_FILES) {
    const v = checkStatFile(repoRoot, file, expected);
    if (v) violations.push(v);
  }
  return violations;
}

export interface CountFix {
  file: string;
  from: string;
  to: string;
  places: number;
}

/**
 * Rewrite one file's stale pin. Returns the fix, or null when the file already
 * states the count, cannot be read, or holds no single stale value to replace.
 */
function fixFile(
  repoRoot: string,
  relPath: string,
  expectedText: string,
  candidates: RegExp,
): CountFix | null {
  let content: string;
  try {
    content = readFileSync(join(repoRoot, relPath), "utf8");
  } catch {
    return null;
  }
  const rewritten = rewritePin(content, expectedText, candidates);
  if (rewritten.from === null) return null;
  writeFileSync(join(repoRoot, relPath), rewritten.content);
  return {
    file: relPath,
    from: readable(rewritten.from),
    to: readable(expectedText),
    places: rewritten.places,
  };
}

/** The landing stat cell without its markup, as the check words it: `29 Bundled skills (stat block)`. */
function readable(pin: string): string {
  const cell = /^class="v">(\d+)<\/span><span class="k">(Bundled skills)$/.exec(pin);
  return cell ? `${cell[1]} ${cell[2]} (stat block)` : pin;
}

export interface SkillCountFixResult {
  expected: number;
  fixes: CountFix[];
  /** What the plain check still reports after the rewrite, plus a stale manifest source. */
  remaining: CountViolation[];
}

/** The --write mode: rewrite every stale pin that can be located, then check again. */
export function fixSkillCount(repoRoot: string): SkillCountFixResult {
  const expected = countSkills(repoRoot);
  const phrase = `${expected} bundled skills`;
  const stat = `class="v">${expected}</span><span class="k">Bundled skills`;
  const fixes: CountFix[] = [];

  // A file the check already passes is not opened for writing.
  for (const file of CHECKED_FILES) {
    if (checkFile(repoRoot, file, expected) === null) continue;
    const fix = fixFile(repoRoot, file, phrase, PHRASE_CANDIDATES);
    if (fix) fixes.push(fix);
  }
  for (const file of STAT_CHECKED_FILES) {
    if (checkStatFile(repoRoot, file, expected) === null) continue;
    const fix = fixFile(repoRoot, file, stat, STAT_CANDIDATES);
    if (fix) fixes.push(fix);
  }

  const remaining = checkAll(repoRoot, expected);
  if (existsSync(join(repoRoot, MANIFEST_SOURCE))) {
    const stale = checkFile(repoRoot, MANIFEST_SOURCE, expected);
    if (stale) {
      const fix = fixFile(repoRoot, MANIFEST_SOURCE, phrase, PHRASE_CANDIDATES);
      if (fix) fixes.push(fix);
      else remaining.push(stale);
    }
  }
  return { expected, fixes, remaining };
}

function main(): void {
  const args = argv.slice(2);
  const write = args.includes("--write");
  const repoRoot = args.find((arg) => arg !== "--write") ?? cwd();

  let expected: number;
  let violations: CountViolation[];
  if (write) {
    const result = fixSkillCount(repoRoot);
    expected = result.expected;
    violations = result.remaining;
    for (const fix of result.fixes) {
      const where = fix.places === 1 ? "" : ` (${fix.places} places)`;
      console.log(`fixed ${fix.file}: "${fix.from}" -> "${fix.to}"${where}`);
    }
  } else {
    expected = countSkills(repoRoot);
    violations = checkAll(repoRoot, expected);
  }

  const totalChecked = CHECKED_FILES.length + STAT_CHECKED_FILES.length;
  if (violations.length === 0) {
    console.log(
      `OK skill-count: all ${totalChecked} description string(s) state "${expected} bundled skills" (matches skills/ source-of-truth).`,
    );
    exit(0);
  }

  console.error(
    `FAIL skill-count: ${violations.length} description string(s) do not state the actual bundled-skill count of ${expected}.`,
  );
  console.error(
    `Source of truth is ${expected} kebab-case *.md file(s) under skills/. Each checked file must contain the literal "${expected} bundled skills".`,
  );
  console.error("");
  for (const v of violations) {
    if (v.reason === "stale") {
      console.error(`  ${v.file} — states "${v.found}", expected "${expected} bundled skills"`);
    } else {
      console.error(`  ${v.file} — no "<count> bundled skills" phrase found`);
    }
  }
  console.error("");
  console.error(
    `Fix: a file with no "<count> bundled skills" phrase, or with two different stale counts, needs "${expected} bundled skills" written in by hand.`,
  );
  console.error("Every other line above is rewritten by: npm run fix:counts");
  exit(1);
}

const invokedDirectly =
  argv[1] !== undefined && import.meta.url.endsWith(argv[1].replace(/\\/g, "/"));
if (invokedDirectly || argv[1]?.endsWith("check-skill-count.mjs")) {
  main();
}
