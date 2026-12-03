#!/usr/bin/env node

/**
 * Skill Count Prose Check
 *
 * Sibling to `verify:skill-count`. That lint gates the literal phrase
 * "N bundled skills" in the 5 generator-owned manifest surfaces. This lint
 * gates the *human-facing* prose — the phrasings the marketing/docs copy
 * actually uses, which no other invariant checks and which therefore rot
 * silently every time a skill is added without a full prose cascade.
 *
 * Origin: PR #255 (`/roast`, the 26th skill) bumped the gated "N bundled
 * skills" manifests but left README.md / docs/skills.md / docs/skill-use-cases.md
 * / CONTRIBUTING.md / docs/using-this-plugin.md at "25 skills / 14 tier-2".
 * verify:all stayed green because nothing checked those surfaces.
 * `reports/daily-improvement.md` logs three prior rounds of the same drift.
 *
 * Single source of truth: the skill set on disk. The total and the
 * core/featured/tier-1/tier-2/companion breakdown are *derived* from
 * `skills/*.md` + the root `SKILL.md` frontmatter via the same primitives the
 * tier lint uses (`discoverSkillSources`, `parseSkillFrontmatter`,
 * `normalizeTier`). Nothing is hardcoded — add or retire a skill and this lint
 * recomputes the expected numbers, then names every doc that disagrees.
 *
 * Checked surfaces (file → which derived claims it must contain):
 *   - README.md                  breakdown, total-skills, next-ordinal
 *   - docs/skills.md             breakdown, total-skills, total-catalog, next-ordinal
 *   - docs/skill-use-cases.md    breakdown, total-skills
 *   - CONTRIBUTING.md            total-skills
 *   - docs/using-this-plugin.md  total-catalog
 *
 * --write puts the derived numbers back instead of only reporting them: see
 * fixProseSurfaces below for exactly which text it may rewrite. `npm run
 * fix:counts` runs it with the same mode of check-skill-count and
 * check-command-count.
 *
 * Usage:
 *   node bin/check-skill-count-prose.mjs                      # Check the current repo
 *   node bin/check-skill-count-prose.mjs <repo-root>          # Check a specific repo root
 *   node bin/check-skill-count-prose.mjs --write [repo-root]  # Rewrite the stale claims, then check
 *
 * Exit codes:
 *   0 — every checked surface states the bundle-derived count
 *   1 — at least one surface states a stale count, or a surface file is missing
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, exit } from "node:process";

import { insideHtmlTag, rewritePin, type PinRewrite } from "../lib/count-pins.mjs";
import { normalizeTier, parseSkillFrontmatter } from "../lib/skill-tiers.mjs";
import { discoverSkillSources } from "./check-skill-tiers.mjs";

export interface SkillCounts {
  core: number;
  featured: number;
  tier1: number;
  tier2: number;
  companion: number;
  unknown: number;
  total: number;
  next: number;
}

/** Derive the total + per-tier breakdown from `skills/` + root SKILL.md frontmatter. */
export function deriveCounts(repoRoot: string): SkillCounts {
  const sources = discoverSkillSources(repoRoot);
  const tally = { core: 0, featured: 0, tier1: 0, tier2: 0, companion: 0, unknown: 0 };
  for (const src of sources) {
    const front = parseSkillFrontmatter(readFileSync(src.path, "utf8"));
    switch (normalizeTier(front.tier)) {
      case "core":
        tally.core++;
        break;
      case "featured":
        tally.featured++;
        break;
      case "1":
        tally.tier1++;
        break;
      case "2":
        tally.tier2++;
        break;
      case "companion":
        tally.companion++;
        break;
      default:
        tally.unknown++;
        break;
    }
  }
  const total = sources.length;
  return { ...tally, total, next: total + 1 };
}

/** English ordinal: 1→1st, 2→2nd, 3→3rd, 11→11th, 21→21st, 27→27th. */
export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export type ProseCheck = "breakdown" | "total-skills" | "total-catalog" | "next-ordinal";

/** The exact substring a surface must contain for the given check kind. */
export function expectedFor(check: ProseCheck, c: SkillCounts): string {
  switch (check) {
    case "breakdown":
      return `${c.core} core + ${c.featured} featured + ${c.tier1} tier-1 + ${c.tier2} tier-2 + ${c.companion} always-bundled`;
    case "total-skills":
      return `${c.total} skills`;
    case "total-catalog":
      return `${c.total}-skill catalog`;
    case "next-ordinal":
      return `${ordinal(c.next)} skill`;
  }
}

export interface ProseSurface {
  file: string;
  checks: ProseCheck[];
}

export const PROSE_SURFACES: ProseSurface[] = [
  { file: "README.md", checks: ["breakdown", "total-skills", "next-ordinal"] },
  {
    file: "docs/skills.md",
    checks: ["breakdown", "total-skills", "total-catalog", "next-ordinal"],
  },
  { file: "docs/skill-use-cases.md", checks: ["breakdown", "total-skills"] },
  { file: "CONTRIBUTING.md", checks: ["total-skills"] },
  { file: "docs/using-this-plugin.md", checks: ["total-catalog"] },
];

export interface ProseFailure {
  file: string;
  check: ProseCheck;
  expected: string;
  reason: "stale" | "target-missing";
}

/**
 * True when `content` states `expected` outside an HTML tag. The alt text of
 * the README's dry-run picture states how many skills the captured picture
 * lists, and `npm run fix:counts` writes that number from the capture. It can
 * be the new total while every sentence of the file still states the old one,
 * so it is no place the file states the count.
 */
function states(content: string, expected: string): boolean {
  for (let at = content.indexOf(expected); at !== -1; at = content.indexOf(expected, at + 1)) {
    if (!insideHtmlTag(content, at)) return true;
  }
  return false;
}

/**
 * Assert every surface states every derived claim it owns, outside an HTML
 * tag. `counts` defaults to the value derived from `repoRoot`; pass it
 * explicitly to test the surface-matching logic in isolation.
 */
export function checkProseSurfaces(
  repoRoot: string,
  counts?: SkillCounts,
  surfaces: ProseSurface[] = PROSE_SURFACES,
): ProseFailure[] {
  const c = counts ?? deriveCounts(repoRoot);
  const failures: ProseFailure[] = [];
  for (const surface of surfaces) {
    let content: string | null;
    try {
      content = readFileSync(join(repoRoot, surface.file), "utf8");
    } catch {
      content = null;
    }
    for (const check of surface.checks) {
      const expected = expectedFor(check, c);
      if (content === null) {
        failures.push({ file: surface.file, check, expected, reason: "target-missing" });
        continue;
      }
      if (!states(content, expected)) {
        failures.push({ file: surface.file, check, expected, reason: "stale" });
      }
    }
  }
  return failures;
}

export interface ProseFix {
  file: string;
  check: ProseCheck;
  from: string;
  to: string;
  places: number;
}

export interface ProseFixResult {
  fixes: ProseFix[];
  remaining: ProseFailure[];
}

// One pattern per claim. Each matches the whole pinned string, never a bare number.
const BREAKDOWN_CANDIDATES =
  /(?<!\d)(\d+) core \+ (\d+) featured \+ (\d+) tier-1 \+ (\d+) tier-2 \+ (\d+) always-bundled/g;
const CATALOG_CANDIDATES = /(?<![\w-])(\d+)-skill catalog/g;
const TOTAL_CANDIDATES = /(?<![\w.-])\d+ skills\b/g;
const ORDINAL_CANDIDATES = /(?<![\w.-])\d+(?:st|nd|rd|th) skill\b/g;

/**
 * The total the surfaces stated before this change, read from the two claims
 * whose wording cannot be mistaken for anything else: the tier breakdown (its
 * five terms add up to the total) and the "N-skill catalog" title. Returns null
 * when no such claim is stale, or when the stale ones disagree.
 */
function staleTotal(contents: Map<string, string>, current: number): number | null {
  const totals = new Set<number>();
  for (const content of contents.values()) {
    for (const match of content.matchAll(BREAKDOWN_CANDIDATES)) {
      totals.add(match.slice(1, 6).reduce((sum, term) => sum + Number(term), 0));
    }
    for (const match of content.matchAll(CATALOG_CANDIDATES)) {
      totals.add(Number(match[1]));
    }
  }
  totals.delete(current);
  return totals.size === 1 ? [...totals][0] : null;
}

/**
 * The --write mode: rewrite each stale claim to the derived count, in the
 * surfaces the check reads, and nothing else in them.
 *
 * The breakdown and the catalog title are rewritten wherever exactly one stale
 * value is found. "N skills" and "Nth skill" are common words, so they are
 * rewritten only where N is the stale total (or the stale next ordinal) that a
 * breakdown or a catalog title states: "9 skills are the minimum set" and "the
 * 1st skill to read" are never candidates. Where the stale total is known,
 * they are rewritten in every sentence of a surface, also when another
 * sentence of it already states the new total: check-generated-docs --write
 * runs first in `npm run fix:counts` and sets "N skills and M slash commands"
 * in docs/skills.md, and the other sentences of that file must follow.
 * Neither is a count inside an HTML
 * tag: the README's alt text for the installer dry run states how many skills
 * the captured picture lists, and bin/render-readme-assets.mjs writes it from
 * the capture. A claim that cannot be located this way is left alone and comes
 * back in `remaining`, as the plain check reports it.
 */
export function fixProseSurfaces(
  repoRoot: string,
  counts?: SkillCounts,
  surfaces: ProseSurface[] = PROSE_SURFACES,
): ProseFixResult {
  const c = counts ?? deriveCounts(repoRoot);
  const contents = new Map<string, string>();
  for (const surface of surfaces) {
    try {
      contents.set(surface.file, readFileSync(join(repoRoot, surface.file), "utf8"));
    } catch {
      // A missing surface is reported by the check below.
    }
  }
  const was = staleTotal(contents, c.total);

  const fixes: ProseFix[] = [];
  for (const surface of surfaces) {
    const original = contents.get(surface.file);
    if (original === undefined) continue;
    let content = original;
    for (const check of surface.checks) {
      const expected = expectedFor(check, c);
      // A breakdown or a catalog title that is stated is done. A total or an ordinal can be
      // stated in one sentence and stale in the next, so those are looked for either way.
      const commonWords = check === "total-skills" || check === "next-ordinal";
      if (states(content, expected) && !(commonWords && was !== null)) continue;
      const text = content;
      const isNumber = (n: number) => (match: string, index: number) =>
        Number.parseInt(match, 10) === n && !insideHtmlTag(text, index);
      let rewritten: PinRewrite;
      switch (check) {
        case "breakdown":
          rewritten = rewritePin(content, expected, BREAKDOWN_CANDIDATES);
          break;
        case "total-catalog":
          rewritten = rewritePin(content, expected, CATALOG_CANDIDATES);
          break;
        case "total-skills":
          if (was === null) continue;
          rewritten = rewritePin(content, expected, TOTAL_CANDIDATES, isNumber(was));
          break;
        case "next-ordinal":
          if (was === null) continue;
          rewritten = rewritePin(content, expected, ORDINAL_CANDIDATES, isNumber(was + 1));
          break;
      }
      if (rewritten.from === null) continue;
      content = rewritten.content;
      fixes.push({ file: surface.file, check, from: rewritten.from, to: expected, places: rewritten.places });
    }
    if (content !== original) writeFileSync(join(repoRoot, surface.file), content);
  }
  return { fixes, remaining: checkProseSurfaces(repoRoot, c, surfaces) };
}

function main(): void {
  const args = argv.slice(2);
  const write = args.includes("--write");
  const repoRoot = args.find((arg) => arg !== "--write") ?? cwd();
  const counts = deriveCounts(repoRoot);
  let failures: ProseFailure[];
  if (write) {
    const result = fixProseSurfaces(repoRoot, counts);
    failures = result.remaining;
    for (const fix of result.fixes) {
      const where = fix.places === 1 ? "" : ` (${fix.places} places)`;
      console.log(`fixed ${fix.file}: "${fix.from}" -> "${fix.to}"${where}`);
    }
  } else {
    failures = checkProseSurfaces(repoRoot, counts);
  }
  if (failures.length === 0) {
    console.log(
      `OK skill-count-prose: all ${PROSE_SURFACES.length} doc surface(s) state the derived count (total=${counts.total}: ${expectedFor("breakdown", counts)}).`,
    );
    exit(0);
  }
  console.error(
    `FAIL skill-count-prose: ${failures.length} doc prose claim(s) do not match the bundle-derived count of ${counts.total}.`,
  );
  console.error(
    `Source of truth: skills/ frontmatter → ${expectedFor("breakdown", counts)} = ${counts.total} skills; next skill is the ${ordinal(counts.next)}.`,
  );
  console.error("");
  for (const f of failures) {
    if (f.reason === "target-missing") {
      console.error(`  ${f.file} — file not found (expected to contain "${f.expected}")`);
    } else {
      console.error(`  ${f.file} — missing "${f.expected}" [${f.check}]`);
    }
  }
  console.error("");
  console.error(
    "Fix: a claim is left for a person when the file lacks it, states two different stale values for it, or no tier breakdown or catalog title states the old total. Write the quoted string into that file by hand.",
  );
  console.error("Every other line above is rewritten by: npm run fix:counts");
  exit(1);
}

const invokedDirectly =
  argv[1] !== undefined && import.meta.url.endsWith(argv[1].replace(/\\/g, "/"));
if (invokedDirectly || argv[1]?.endsWith("check-skill-count-prose.mjs")) {
  main();
}
