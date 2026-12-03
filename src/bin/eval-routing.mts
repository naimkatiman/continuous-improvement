#!/usr/bin/env node

/**
 * Routing Eval
 *
 * Checks that realistic user prompts reach the right bundled skill. Every
 * skill (skills/*.md and the root SKILL.md) has a case file at
 * evals/cases/<skill>.json. Each prompt in it is scored against every skill's
 * name and description by the lexical ranker in lib/skill-routing.mjs, with no
 * model and no network, so the result is the same on every run.
 *
 * The case-file schema and the pass rules are in lib/skill-routing-cases.mjs.
 *
 * Usage:
 *   node bin/eval-routing.mjs                    # every skill, the current repo
 *   node bin/eval-routing.mjs --skill gateguard  # one skill, every prompt shown
 *   node bin/eval-routing.mjs --min-rank1 80     # also fail under an 80% rank-1 rate
 *   node bin/eval-routing.mjs <repo-root>        # another repo root
 *
 * Exit codes:
 *   0 - every case file is well formed, every prompt holds, no two
 *       descriptions are too alike, and the rank-1 rate is at or above the floor
 *   1 - anything else, including a bad flag
 *
 * A prompt that fails is printed with its top three skills. When only the
 * rank-1 rate is below the floor no prompt fails, so the report lists every
 * positive prompt whose skill is not first, with the skill that is.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import process, { argv, cwd, exit } from "node:process";

import {
  MAX_DESCRIPTION_SIMILARITY,
  RANK1_RATE_FLOOR_PCT,
  checkCaseStructure,
  evaluateCases,
  parseCaseFile,
  type NegativeResult,
  type ParsedCaseFile,
  type PositiveResult,
  type RoutingEvaluation,
  type SkillCases,
  type SkillResult,
  type StructureProblem,
} from "../lib/skill-routing-cases.mjs";
import {
  buildCorpus,
  descriptionSimilarity,
  type RankedSkill,
  type SimilarPair,
  type SkillDoc,
} from "../lib/skill-routing.mjs";
import { parseSkillFrontmatter } from "../lib/skill-tiers.mjs";
import { discoverSkillSources } from "./check-skill-tiers.mjs";

const CASES_DIR = join("evals", "cases");

/** How many of the most similar description pairs the report lists. */
const SIMILAR_SHOWN = 5;

export interface RoutingReport {
  skills: SkillDoc[];
  caseFiles: ParsedCaseFile[];
  problems: StructureProblem[];
  evaluation: RoutingEvaluation;
  similarPairs: SimilarPair[];
}

interface Options {
  repoRoot: string;
  skill: string | null;
  minRank1Pct: number;
}

/** Name and description of every bundled skill, sorted by name. */
export function loadSkillDocs(repoRoot: string): SkillDoc[] {
  return discoverSkillSources(repoRoot).map((source) => ({
    name: source.name,
    description: parseSkillFrontmatter(readFileSync(source.path, "utf8")).description ?? "",
  }));
}

/** Every evals/cases/*.json, parsed. A repo with no cases directory has none. */
export function loadCaseFiles(repoRoot: string): ParsedCaseFile[] {
  const dir = join(repoRoot, CASES_DIR);
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.endsWith(".json"))
    .sort()
    .map((entry) => parseCaseFile(entry, readFileSync(join(dir, entry), "utf8")));
}

export function runRoutingEval(repoRoot: string): RoutingReport {
  const skills = loadSkillDocs(repoRoot);
  const caseFiles = loadCaseFiles(repoRoot);
  const valid = caseFiles
    .map((file) => file.cases)
    .filter((cases): cases is SkillCases => cases !== null);
  return {
    skills,
    caseFiles,
    problems: checkCaseStructure(
      skills.map((s) => s.name),
      caseFiles,
    ),
    evaluation: evaluateCases(buildCorpus(skills), valid),
    similarPairs: descriptionSimilarity(skills),
  };
}

const score = (value: number): string => value.toFixed(3);

function topLine(top: readonly RankedSkill[]): string {
  return `top ${top.length}: ${top.map((t) => `${t.name} ${score(t.score)}`).join(", ")}`;
}

function positiveLine(p: PositiveResult): string {
  return `rank ${p.rank} (top_k ${p.topK}), score ${score(p.score)}`;
}

function negativeLine(n: NegativeResult): string {
  return `owner ${n.owner} rank ${n.ownerRank} score ${score(n.ownerScore)}, ${n.skill} rank ${n.skillRank} score ${score(n.skillScore)}`;
}

function pairLine(pair: SimilarPair): string {
  const flag = pair.score >= MAX_DESCRIPTION_SIMILARITY ? "  FAIL too similar" : "";
  return `  ${score(pair.score)}  ${pair.a} and ${pair.b}${flag}`;
}

function problemLines(problems: readonly StructureProblem[]): string[] {
  if (problems.length === 0) return [];
  return [
    "",
    `Case file problems (${problems.length}):`,
    ...problems.map((p) => `  ${p.kind}  ${p.skill}  ${p.detail}`),
  ];
}

function summaryLines(report: RoutingReport): string[] {
  const results = new Map(report.evaluation.skills.map((s) => [s.skill, s]));
  const invalid = new Set(
    report.caseFiles.filter((f) => f.cases === null).map((f) => f.file.replace(/\.json$/, "")),
  );
  const width = Math.max(5, ...report.skills.map((s) => s.name.length)) + 2;
  const lines = [`${"skill".padEnd(width)}positive  negative  rank-1`];
  for (const { name } of report.skills) {
    const r = results.get(name);
    if (r === undefined) {
      lines.push(`${name.padEnd(width)}${invalid.has(name) ? "invalid case file" : "no case file"}`);
      continue;
    }
    const positive = `${r.positivesPassed}/${r.positives.length}`;
    const negative = `${r.negativesPassed}/${r.negatives.length}`;
    lines.push(
      `${name.padEnd(width)}${positive.padEnd(10)}${negative.padEnd(10)}${r.rank1}/${r.positives.length}`,
    );
  }
  return lines;
}

function failureLines(evaluation: RoutingEvaluation): string[] {
  const lines: string[] = [];
  for (const skill of evaluation.skills) {
    for (const p of skill.positives.filter((x) => !x.pass)) {
      lines.push("", `FAIL positive ${p.skill}: ${positiveLine(p)}`, `  "${p.prompt}"`, `  ${topLine(p.top)}`);
    }
    for (const n of skill.negatives.filter((x) => !x.pass)) {
      lines.push("", `FAIL negative ${n.skill}: ${negativeLine(n)}`, `  "${n.prompt}"`, `  ${topLine(n.top)}`);
    }
  }
  return lines;
}

/**
 * What the report adds when the rank-1 rate is below the floor. A prompt
 * passes with its skill inside top_k, so the floor can fail with no failing
 * prompt, and the FAIL lines then name nothing. These lines say how many
 * prompts the floor needs, and list every positive prompt whose skill is not
 * first with the skill that is. A description that was just written or
 * edited shows up after "first is" on the prompts it took.
 */
function belowFloorLines(evaluation: RoutingEvaluation, minRank1Pct: number): string[] {
  const notFirst = evaluation.skills
    .flatMap((skill) => skill.positives)
    .filter((p) => !(p.rank === 1 && p.score > 0));
  const needed = Math.ceil((minRank1Pct * evaluation.positiveTotal) / 100);
  return [
    `  The floor needs ${needed} of the ${evaluation.positiveTotal} positive prompts to rank their skill first, and ${evaluation.rank1Total} do. A prompt passes when its skill is inside top_k, so a prompt can pass and not be first.`,
    `  The ${notFirst.length} positive prompt(s) whose skill is not first, each with the skill that is:`,
    ...notFirst.map((p) => `    ${p.skill} rank ${p.rank}, first is ${p.top[0]?.name ?? "no skill"}: "${p.prompt}"`),
    '  After a description edit, look for that skill after "first is": those are the prompts it took. evals/README.md, "When the rank-1 rate is below the floor", says what to change.',
  ];
}

/** The full report and whether it passed. */
export function formatReport(
  report: RoutingReport,
  minRank1Pct: number,
): { text: string; ok: boolean } {
  const { evaluation, problems, similarPairs } = report;
  const tooSimilar = similarPairs.filter((p) => p.score >= MAX_DESCRIPTION_SIMILARITY);
  const shown = similarPairs.slice(0, Math.max(SIMILAR_SHOWN, tooSimilar.length));
  const belowFloor = evaluation.rank1RatePct < minRank1Pct;
  const rate = `${evaluation.rank1RatePct.toFixed(1)}%`;

  const lines = [
    `Routing eval: ${report.skills.length} skill(s), ${evaluation.skills.length} case file(s), ${evaluation.positiveTotal} positive and ${evaluation.negativeTotal} negative prompt(s)`,
    "",
    ...summaryLines(report),
    ...problemLines(problems),
    ...failureLines(evaluation),
    "",
    `Rank-1 rate: ${rate} (${evaluation.rank1Total} of ${evaluation.positiveTotal} positive prompts), floor ${minRank1Pct}%`,
  ];
  if (belowFloor) {
    lines.push(`FAIL rank-1 rate ${rate} is below the floor of ${minRank1Pct}%`, ...belowFloorLines(evaluation, minRank1Pct));
  }
  lines.push(
    "",
    `Most similar descriptions (fails at ${MAX_DESCRIPTION_SIMILARITY} or above):`,
    ...shown.map(pairLine),
    "",
  );

  const ok =
    problems.length === 0 && evaluation.failed === 0 && tooSimilar.length === 0 && !belowFloor;
  lines.push(
    ok
      ? "OK routing: every prompt reaches its skill."
      : `FAIL routing: ${evaluation.failed} failing prompt(s), ${problems.length} case file problem(s), ${tooSimilar.length} description pair(s) too similar${belowFloor ? ", rank-1 rate below the floor" : ""}.`,
  );
  return { text: lines.join("\n"), ok };
}

function detailLines(result: SkillResult): string[] {
  const mark = (pass: boolean): string => (pass ? "PASS" : "FAIL");
  const lines = [
    `${result.skill}: positive ${result.positivesPassed}/${result.positives.length}, negative ${result.negativesPassed}/${result.negatives.length}, rank-1 ${result.rank1}/${result.positives.length}`,
    "",
    "Positive prompts (the skill must rank inside top_k with a score above zero):",
  ];
  for (const p of result.positives) {
    lines.push(`  ${mark(p.pass)}  ${positiveLine(p)}  "${p.prompt}"`, `        ${topLine(p.top)}`);
  }
  lines.push("", "Negative prompts (the owner must score higher than the skill):");
  for (const n of result.negatives) {
    lines.push(`  ${mark(n.pass)}  ${negativeLine(n)}  "${n.prompt}"`, `        ${topLine(n.top)}`);
  }
  return lines;
}

/** One skill in detail. Only that skill's cases and problems decide the result. */
export function formatSkillDetail(
  report: RoutingReport,
  skill: string,
): { text: string; ok: boolean } {
  const result = report.evaluation.skills.find((s) => s.skill === skill);
  const problems = report.problems.filter((p) => p.skill === skill);
  const pairs = report.similarPairs.filter((p) => p.a === skill || p.b === skill);
  const tooSimilar = pairs.filter((p) => p.score >= MAX_DESCRIPTION_SIMILARITY);

  const lines = result === undefined ? [`${skill}: no case file was evaluated`] : detailLines(result);
  lines.push(
    ...problemLines(problems),
    "",
    `Most similar descriptions (fails at ${MAX_DESCRIPTION_SIMILARITY} or above):`,
    ...pairs.slice(0, Math.max(SIMILAR_SHOWN, tooSimilar.length)).map(pairLine),
  );

  const failed =
    result === undefined
      ? 0
      : result.positives.length +
        result.negatives.length -
        result.positivesPassed -
        result.negativesPassed;
  const ok = result !== undefined && failed === 0 && problems.length === 0 && tooSimilar.length === 0;
  return { text: lines.join("\n"), ok };
}

function usageError(message: string): never {
  console.error(`eval-routing: ${message}`);
  console.error(
    "Usage: node bin/eval-routing.mjs [<repo-root>] [--skill <name>] [--min-rank1 <pct>]",
  );
  exit(1);
}

function parseArgs(args: readonly string[]): Options {
  const options: Options = { repoRoot: cwd(), skill: null, minRank1Pct: RANK1_RATE_FLOOR_PCT };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--skill") {
      const value = args[++i];
      if (value === undefined) usageError("--skill needs a skill name");
      options.skill = value;
    } else if (arg === "--min-rank1") {
      const value = Number(args[++i]);
      if (!Number.isFinite(value) || value < 0) {
        usageError("--min-rank1 needs a percentage of 0 or more, for example --min-rank1 80");
      }
      options.minRank1Pct = value;
    } else if (arg.startsWith("--")) {
      usageError(`unknown flag ${arg}`);
    } else {
      options.repoRoot = arg;
    }
  }
  return options;
}

function main(): void {
  const options = parseArgs(argv.slice(2));
  const report = runRoutingEval(options.repoRoot);

  if (options.skill !== null) {
    if (!report.skills.some((s) => s.name === options.skill)) {
      usageError(
        `${options.skill} is not a bundled skill. Known: ${report.skills.map((s) => s.name).join(", ")}`,
      );
    }
    const detail = formatSkillDetail(report, options.skill);
    console.log(detail.text);
    process.exitCode = detail.ok ? 0 : 1;
    return;
  }

  // exitCode, not exit(): the report is long and exit() can cut off a pipe.
  const full = formatReport(report, options.minRank1Pct);
  console.log(full.text);
  process.exitCode = full.ok ? 0 : 1;
}

if (argv[1]?.endsWith("eval-routing.mjs")) {
  main();
}
