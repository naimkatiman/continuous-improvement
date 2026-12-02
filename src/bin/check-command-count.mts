#!/usr/bin/env node

/**
 * Command Count Check
 *
 * The "## Slash commands" section of docs/commands.md (it lived in the README
 * until 2026-12-01) holds a fenced list of `/command  summary` lines plus
 * "All N commands" / "All N ship" count claims. The list is generated:
 * `node bin/check-generated-docs.mjs --write` writes it from the `summary:`,
 * `group:` and `needs:` keys of each commands/<name>.md. The skill count is
 * guarded (check-skill-count, check-skill-count-prose) but the command count
 * was not: it silently drifted to "18" while 28 commands shipped (reconciled
 * by hand in PR #263). This lint locks the list and its count claims to the
 * actual shipped command set so the drift cannot recur.
 *
 * Source of truth: `commands/*.md` (flat source, excluding README.md) — the set
 * a contributor edits when adding a command. `npm run build` mirrors it into the
 * bundle and `verify:everything-mirror` already guarantees parity.
 *
 * The check asserts, against the "## Slash commands" section of docs/commands.md:
 *   1. set parity — the fenced `/command` lines equal the commands/*.md set
 *      (reports `missing` = shipped-but-unlisted, `extra` = listed-but-unshipped)
 *   2. count claims — every "All N commands" / "All N ship" number equals the
 *      actual command count
 *
 * Fail-closed: a missing section, an empty list, or a missing count claim each
 * produce a violation rather than a silent pass.
 *
 * --write rewrites the stale "All N commands" / "All N ship" counts in that
 * section to the shipped count, then runs the same check. It does not write the
 * fenced list, so a command with no line there still fails. `npm run fix:counts`
 * runs it with the same mode of check-skill-count and check-skill-count-prose,
 * after check-generated-docs --write has written the list.
 *
 * Usage:
 *   node bin/check-command-count.mjs                      # Check the current repo
 *   node bin/check-command-count.mjs <repo-root>          # Check a specific repo root
 *   node bin/check-command-count.mjs --write [repo-root]  # Rewrite the stale counts, then check
 *
 * Exit codes:
 *   0 — docs/commands.md lists every shipped command and every count claim matches
 *   1 — at least one command missing/extra, or a count claim is stale/missing
 */

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, exit } from "node:process";

const COMMANDS_DIR = "commands";
const COMMANDS_DOC = "docs/commands.md";

export function listCommandFiles(repoRoot: string): string[] {
  return readdirSync(join(repoRoot, COMMANDS_DIR))
    .filter((f) => f.endsWith(".md") && f !== "README.md")
    .map((f) => f.slice(0, -3))
    .sort();
}

export interface ParsedSlashCommands {
  hasSection: boolean;
  listed: string[];
  counts: number[];
}

// Count claims: "All N commands" / "All N ship".
const COUNT_CLAIM = /All (\d+) (commands|ship)/g;

/** Where the "## Slash commands" section sits: from after its heading to the next H2 (or EOF). */
function sectionBounds(content: string): { start: number; end: number } | null {
  const heading = /^##\s+Slash commands\s*$/im.exec(content);
  if (!heading) return null;
  const start = heading.index + heading[0].length;
  const nextH2 = /^##\s+/m.exec(content.slice(start));
  return { start, end: nextH2 ? start + nextH2.index : content.length };
}

export function parseSlashCommands(content: string): ParsedSlashCommands {
  const bounds = sectionBounds(content);
  if (!bounds) return { hasSection: false, listed: [], counts: [] };
  const section = content.slice(bounds.start, bounds.end);

  // Listed commands: lines that begin with "/<name>" at column 0 (the fenced list).
  const listed = [...section.matchAll(/^\/([a-z][a-z0-9-]*)/gm)].map((m) => m[1]);
  const counts = [...section.matchAll(COUNT_CLAIM)].map((m) => Number(m[1]));

  return { hasSection: true, listed, counts };
}

/**
 * The --write half: set every "All N commands" / "All N ship" claim inside the
 * "## Slash commands" section to `actual`. The check requires each of those
 * claims to equal the shipped count, so each one is rewritten. Only the digits
 * of a claim change. Text outside the section is returned as it was, and so is
 * a document with no such section. The fenced list is not touched:
 * bin/check-generated-docs.mjs writes it from the command files.
 */
export function rewriteCountClaims(content: string, actual: number): { content: string; rewritten: number } {
  const bounds = sectionBounds(content);
  if (!bounds) return { content, rewritten: 0 };
  let rewritten = 0;
  const section = content.slice(bounds.start, bounds.end).replace(COUNT_CLAIM, (claim, n: string, word: string) => {
    if (Number(n) === actual) return claim;
    rewritten++;
    return `All ${actual} ${word}`;
  });
  return { content: content.slice(0, bounds.start) + section + content.slice(bounds.end), rewritten };
}

export function findViolations(actualNames: string[], parsed: ParsedSlashCommands): string[] {
  if (!parsed.hasSection) {
    return [`${COMMANDS_DOC} has no '## Slash commands' section — cannot verify the command list.`];
  }
  const violations: string[] = [];
  if (parsed.listed.length === 0) {
    violations.push("the '## Slash commands' section lists no commands (expected the fenced /command block).");
  }
  const actual = new Set(actualNames);
  const listed = new Set(parsed.listed);
  for (const name of actualNames) {
    if (!listed.has(name)) violations.push(`missing: /${name} ships in commands/ but is not listed in ${COMMANDS_DOC}.`);
  }
  for (const name of parsed.listed) {
    if (!actual.has(name)) violations.push(`extra: /${name} is listed in ${COMMANDS_DOC} but has no commands/${name}.md.`);
  }
  if (parsed.counts.length === 0) {
    violations.push("no 'All N commands' count claim found in the section.");
  }
  for (const n of parsed.counts) {
    if (n !== actualNames.length) {
      violations.push(`count claim states ${n} but commands/ ships ${actualNames.length}.`);
    }
  }
  return violations;
}

function main(): void {
  const args = argv.slice(2);
  const write = args.includes("--write");
  const repoRoot = args.find((arg) => arg !== "--write") ?? cwd();
  const actual = listCommandFiles(repoRoot);

  let content: string;
  try {
    content = readFileSync(join(repoRoot, COMMANDS_DOC), "utf8");
  } catch {
    console.error(`FAIL command-count: cannot read ${COMMANDS_DOC} at ${repoRoot}.`);
    exit(1);
  }

  if (write) {
    const fixed = rewriteCountClaims(content, actual.length);
    if (fixed.rewritten > 0) {
      writeFileSync(join(repoRoot, COMMANDS_DOC), fixed.content);
      content = fixed.content;
      console.log(
        `fixed ${COMMANDS_DOC}: ${fixed.rewritten} count claim(s) in the "Slash commands" section now state ${actual.length}`,
      );
    }
  }

  const parsed = parseSlashCommands(content);
  const violations = findViolations(actual, parsed);

  if (violations.length === 0) {
    console.log(
      `OK command-count: ${COMMANDS_DOC} lists all ${actual.length} command(s) and every count claim matches commands/.`,
    );
    exit(0);
  }

  console.error(
    `FAIL command-count: ${violations.length} issue(s) between the "Slash commands" section of ${COMMANDS_DOC} and commands/.`,
  );
  console.error("");
  for (const v of violations) console.error(`  ${v}`);
  console.error("");
  console.error(
    `Fix: the fenced list is written from the command files. For a "missing" command, give ${COMMANDS_DIR}/<name>.md a \`summary:\` and a \`group:\` key and run npm run fix:counts. For an "extra" line, run the same command: it drops the line of a command whose file is gone. A missing section and a missing count claim are edited by hand in ${COMMANDS_DOC}.`,
  );
  console.error("A stale 'All N commands' / 'All N ship' count is rewritten by: npm run fix:counts");
  exit(1);
}

const invokedDirectly =
  argv[1] !== undefined && import.meta.url.endsWith(argv[1].replace(/\\/g, "/"));
if (invokedDirectly || argv[1]?.endsWith("check-command-count.mjs")) {
  main();
}
