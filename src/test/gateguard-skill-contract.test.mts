/**
 * skills/gateguard.md against the classifier it describes
 * (src/lib/destructive-bash.mts, built to lib/destructive-bash.mjs).
 *
 * The skill is text an agent reads. Only hooks/gateguard.mjs refuses a call,
 * and for a shell command it refuses what classifyDestructiveBash says. So the
 * skill's "Rule 1" table and its "Not matched" list are claims about that
 * function, and this file checks them against it at test time:
 *
 *   1. the rule ids in the table are the rule ids the code has, both ways;
 *   2. the `substring:<text>` row names every fallback pattern, and no other;
 *   3. each command the table lists as refused is refused with that row's id;
 *   4. each command the table lists as passing is allowed;
 *   5. commands the "Not matched" list names are still allowed.
 *
 * Every failure line names the rule id and the command and says which file is
 * out of step. The test does not decide which one is right: if the code
 * changed on purpose, edit the skill row; if the row is the intent, fix
 * src/lib/destructive-bash.mts.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { classifyDestructiveBash, DESTRUCTIVE_PATTERNS } from "../lib/destructive-bash.mjs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");

const SKILL = "skills/gateguard.md";
const CODE = "src/lib/destructive-bash.mts";
const BUILT = "lib/destructive-bash.mjs";

// ----- Reading the skill ----------------------------------------------------

const TABLE_COLUMNS: readonly string[] = ["Rule id in the refusal", "Refused", "Passes"];
const NOT_MATCHED_HEADING = "### Not matched";
/** The one row that stands for many rule ids: `substring:rm -rf`, `substring:drop table`, ... */
const FALLBACK_ROW_ID = "substring:<text>";

interface Row {
  id: string;
  refused: string;
  passes: string;
}

/** The text of every backticked span, untrimmed: `truncate ` keeps its space. */
const codeSpans = (text: string): string[] => [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");

// The cells of one table line, split at each `|` that is not inside backticks.
function cells(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inCode = false;
  for (const ch of line) {
    if (ch === "`") inCode = !inCode;
    if (ch === "|" && !inCode) {
      out.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  out.push(current.trim());
  return out.slice(1, -1);
}

// The rows between the table header and the next blank line.
function ruleTable(skill: string): Row[] {
  const lines = skill.split(/\r?\n/);
  const header = lines.findIndex((line) => line.startsWith("|") && line.includes(TABLE_COLUMNS[0] ?? ""));
  assert.notEqual(
    header,
    -1,
    `${SKILL}: no table whose header holds "${TABLE_COLUMNS[0]}". The rule table was renamed or removed; this test reads it by that header.`,
  );
  assert.deepEqual(
    cells(lines[header] ?? ""),
    TABLE_COLUMNS,
    `${SKILL}: the rule table's columns changed. This test reads them as ${TABLE_COLUMNS.join(" | ")}.`,
  );
  const rows: Row[] = [];
  for (let i = header + 2; i < lines.length && (lines[i] ?? "").trim() !== ""; i++) {
    const [first = "", refused = "", passes = ""] = cells(lines[i] ?? "");
    const ids = codeSpans(first);
    assert.equal(
      ids.length,
      1,
      `${SKILL} line ${i + 1}: the first column holds one rule id in backticks, found ${ids.length} in "${first}".`,
    );
    rows.push({ id: ids[0] ?? "", refused, passes });
  }
  assert.ok(rows.length > 0, `${SKILL}: the rule table has a header and no rows.`);
  return rows;
}

// The backticked text in the bullets under "### Not matched", up to the next heading.
function notMatchedSpans(skill: string): string[] {
  const lines = skill.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === NOT_MATCHED_HEADING);
  assert.notEqual(start, -1, `${SKILL}: no "${NOT_MATCHED_HEADING}" heading. This test reads the list under it.`);
  const spans: string[] = [];
  for (let i = start + 1; i < lines.length && !/^#{1,6}\s/.test(lines[i] ?? ""); i++) {
    if ((lines[i] ?? "").startsWith("- ")) spans.push(...codeSpans(lines[i] ?? ""));
  }
  return spans;
}

// `find … -delete`, `git push <remote> +<ref>`: the shape of a command, not one.
const PLACEHOLDER_RE = /…|\.\.\.|<[^<>]+>/;

/** Two words or more and no placeholder: text that can be handed to the classifier as it stands. */
const isWholeCommand = (span: string): boolean => /\S\s+\S/.test(span) && !PLACEHOLDER_RE.test(span);

// ----- Reading the classifier -----------------------------------------------

// The classifier does not export its rule ids, so they are read from the text
// of the built module, in the two places a structural id is written:
//   - `id: "<rule>"`, the STRUCTURED_RULES table: rm-recursive-force,
//     cmd-rmdir-tree, cmd-del-tree, format-volume, find-delete and the git-*
//     rules;
//   - a kebab-case string on a `return` line, which is how powershellDelete
//     hands back powershell-remove-item and powershell-remove-item-pipeline.
// A rule added in either shape and not to the skill fails the first case. A
// rule written a third way (an id held in a constant) is not seen here. The
// fallback ids are not read from text: they are `substring:` plus an entry of
// the exported DESTRUCTIVE_PATTERNS.
function classifierRuleIds(source: string): { table: string[]; returned: string[] } {
  const table = [...source.matchAll(/\bid:\s*"([^"]+)"/g)].map((m) => m[1] ?? "");
  const returned = source
    .split(/\r?\n/)
    .filter((line) => /\breturn\b/.test(line))
    .flatMap((line) => [...line.matchAll(/"([a-z][a-z0-9]*(?:-[a-z0-9]+)+)"/g)].map((m) => m[1] ?? ""));
  return { table: [...new Set(table)], returned: [...new Set(returned)] };
}

// ----- What the test supplies -----------------------------------------------

// A row describes PowerShell when its rule id says so. Under the PowerShell
// tool `rm` is the Remove-Item alias, which is what the row's `rm -r` means.
const toolFor = (ruleId: string): string => (ruleId.startsWith("powershell-") ? "PowerShell" : "Bash");

// Backticked text in the "Refused" column that is the start of a command, which
// the sentence completes with the flags it names next ("`git clean` with `-f`
// or `--force`"). Alone it is allowed, so it is not checked as written.
const REFUSED_STEMS: ReadonlySet<string> = new Set(["git clean", "git push"]);

// Concrete commands for rows whose "Refused" column describes the command with
// a stem, a flag or a placeholder. Each must be refused with the rule id it is
// listed under.
const REFUSED_EXAMPLES: Readonly<Record<string, readonly string[]>> = {
  "git-clean-force": ["git clean -fd", "git clean --force -d"],
  "git-checkout-discard": ["git checkout -- src/index.ts"],
  "git-restore-discard": ["git restore src/index.ts", "git restore --worktree --staged src/index.ts"],
  "git-push-force": [
    "git push --force origin main",
    "git push -f origin main",
    "git push --force-with-lease origin main",
  ],
  "git-push-plus-refspec": ["git push origin +main"],
  "git-branch-force-delete": ["git branch -d -f old-branch"],
  "find-delete": ["find build -name '*.tmp' -delete"],
  "powershell-remove-item": [
    "Remove-Item build -Recurse",
    "ri build -rec",
    'Start-Process powershell -ArgumentList "Remove-Item -Recurse build"',
  ],
  "powershell-remove-item-pipeline": [
    "Get-ChildItem build | Remove-Item",
    "Get-ChildItem build | ForEach-Object { Remove-Item $_.FullName }",
  ],
  "format-volume": ["format D:"],
};

// The same for the "Passes" column, where the row says it in words ("a plain
// push", "the same with `-n`"). Each must be allowed.
const PASSES_EXAMPLES: Readonly<Record<string, readonly string[]>> = {
  "git-clean-force": ["git clean -n", "git clean -fd --dry-run"],
  "git-checkout-discard": ["git checkout main"],
  "git-restore-discard": ["git restore --staged src/index.ts"],
  "git-push-force": ["git push origin main"],
  "find-delete": ["find build -name '*.tmp'"],
  "powershell-remove-item": [
    "Remove-Item notes.txt -Force",
    "Remove-Item build -Recurse -WhatIf",
    "Remove-Item Env:CI_TOKEN -Recurse",
  ],
  "format-volume": ["Get-Date -Format yyyy-MM-dd"],
};

// Backticked words in the fallback row that say where such text sits. They are
// not patterns.
const FALLBACK_NOT_PATTERNS: ReadonlySet<string> = new Set(["ssh", "xargs"]);

// A fallback pattern is only reached by text no rule read as a command. A
// quoted argument handed to ssh is such text, and the row gives it as the example.
const fallbackCommand = (pattern: string): string => `ssh build-host "${pattern} x"`;

// A fixed handful of what the "Not matched" list names. `named` is the text in
// backticks there, `command` one concrete command of that kind.
const NOT_MATCHED: ReadonlyArray<{ named: string; command: string; tool?: string }> = [
  { named: "rm -r <dir>", command: "rm -r build" },
  { named: "rm -f <file>", command: "rm -f notes.txt" },
  { named: "find … -exec rm", command: "find build -name '*.tmp' -exec rm {} +" },
  { named: "rsync --delete", command: "rsync -a --delete src/ backup/" },
  { named: "bash cleanup.sh", command: "bash cleanup.sh" },
  { named: "sed -i", command: "sed -i s/old/new/ config.ini" },
  { named: "git checkout -f <branch>", command: "git checkout -f main" },
  { named: "git push origin --delete <branch>", command: "git push origin --delete old-branch" },
  { named: "git rebase", command: "git rebase main" },
  { named: "DELETE FROM", command: 'psql -c "DELETE FROM users"' },
  { named: "terraform destroy", command: "terraform destroy" },
  { named: "kubectl delete", command: "kubectl delete pod x" },
  { named: "docker system prune", command: "docker system prune" },
  { named: "Remove-Item -Force", command: "Remove-Item -Force notes.txt", tool: "PowerShell" },
];

// ----- Reporting ------------------------------------------------------------

const verdictOf = (command: string, tool: string): string => {
  const verdict = classifyDestructiveBash(command, tool);
  return verdict.destructive ? `refuses it with rule \`${verdict.rule}\`` : "allows it";
};

/** Fail once, with every mismatch on a line of its own. */
function noProblems(problems: readonly string[]): void {
  assert.equal(problems.length, 0, `${problems.length} mismatch(es) between ${SKILL} and ${CODE}:\n${problems.join("\n")}`);
}

// ----- The contract ---------------------------------------------------------

describe(`${SKILL} matches the destructive-command classifier`, () => {
  const skill = readFileSync(join(REPO_ROOT, SKILL), "utf8");
  const rows = ruleTable(skill);
  const structuralRows = rows.filter((row) => !row.id.startsWith("substring:"));
  const tableIds = structuralRows.map((row) => row.id);

  it("the table and the classifier name the same rule ids", () => {
    const code = classifierRuleIds(readFileSync(join(REPO_ROOT, BUILT), "utf8"));
    assert.ok(
      code.table.length > 0 && code.returned.length > 0,
      `${BUILT}: found ${code.table.length} rule id(s) written as \`id: "..."\` and ${code.returned.length} on a return line. The classifier's shape changed; update classifierRuleIds in this test so it reads the rule ids again.`,
    );
    const codeIds = [...code.table, ...code.returned];
    const problems: string[] = [];
    for (const id of tableIds) {
      if (tableIds.indexOf(id) !== tableIds.lastIndexOf(id)) {
        problems.push(`${SKILL}: rule \`${id}\` has more than one row in the table. Merge the rows.`);
      }
      if (!codeIds.includes(id)) {
        problems.push(
          `${SKILL}: the table has a row for rule \`${id}\`, but ${BUILT} has no rule with that id. Rename or remove the row, or restore the rule in ${CODE}.`,
        );
      }
    }
    for (const id of codeIds) {
      if (!tableIds.includes(id)) {
        problems.push(
          `${CODE}: the classifier can answer with rule \`${id}\`, but the table in ${SKILL} has no row for it. Add a row with a command it refuses.`,
        );
      }
    }
    const fallbackRows = rows.filter((row) => row.id === FALLBACK_ROW_ID);
    if (fallbackRows.length !== 1) {
      problems.push(
        `${SKILL}: expected one row with the id \`${FALLBACK_ROW_ID}\` for the fallback rules (\`substring:${DESTRUCTIVE_PATTERNS[0]}\` and the rest), found ${fallbackRows.length}.`,
      );
    }
    noProblems([...new Set(problems)]);
  });

  it("the substring row names every fallback pattern the code has, and no other", () => {
    const named = codeSpans(rows.find((row) => row.id === FALLBACK_ROW_ID)?.refused ?? "").filter(
      (span) => !FALLBACK_NOT_PATTERNS.has(span),
    );
    const problems: string[] = [];
    for (const pattern of DESTRUCTIVE_PATTERNS) {
      const command = fallbackCommand(pattern);
      const rule = `substring:${pattern}`;
      if (!named.includes(pattern)) {
        problems.push(
          `${CODE}: DESTRUCTIVE_PATTERNS has \`${pattern}\` (rule \`${rule}\`, command \`${command}\`), but the \`${FALLBACK_ROW_ID}\` row of ${SKILL} does not name it. Add it to the row in backticks, spelled as in the code.`,
        );
      }
      if (classifyDestructiveBash(command, "Bash").rule !== rule) {
        problems.push(
          `${CODE}: expected rule \`${rule}\` for \`${command}\`, but the classifier ${verdictOf(command, "Bash")}. The \`${FALLBACK_ROW_ID}\` row of ${SKILL} says this text is refused under that id. Fix the row, or the fallback in the code.`,
        );
      }
    }
    for (const span of named) {
      if (!DESTRUCTIVE_PATTERNS.includes(span)) {
        const command = fallbackCommand(span);
        problems.push(
          `${SKILL}: the \`${FALLBACK_ROW_ID}\` row names \`${span}\`, but DESTRUCTIVE_PATTERNS in ${CODE} has no such pattern (expected rule \`substring:${span}\` for \`${command}\`; the classifier ${verdictOf(command, "Bash")}). Remove it from the row, or add the pattern to the code. If it is not meant as a pattern, add it to FALLBACK_NOT_PATTERNS in this test.`,
        );
      }
    }
    noProblems(problems);
  });

  it("each command the table lists as refused is refused with that row's rule id", () => {
    const problems: string[] = [];
    for (const row of structuralRows) {
      const tool = toolFor(row.id);
      const written = codeSpans(row.refused).filter((span) => isWholeCommand(span) && !REFUSED_STEMS.has(span));
      const examples = REFUSED_EXAMPLES[row.id] ?? [];
      if (written.length + examples.length === 0) {
        problems.push(
          `${SKILL}, rule \`${row.id}\`: the "Refused" column has no whole command in backticks, and REFUSED_EXAMPLES in this test has none for it. Add one concrete command the rule refuses to REFUSED_EXAMPLES.`,
        );
      }
      for (const command of written) {
        if (classifyDestructiveBash(command, tool).rule !== row.id) {
          problems.push(
            `${SKILL}, rule \`${row.id}\`: the "Refused" column lists \`${command}\`, but the classifier ${verdictOf(command, tool)} (${tool} tool). Fix the row if the code is right, or ${CODE} if the row is. If the text is the start of a command that the sentence completes with a flag, add it to REFUSED_STEMS in this test.`,
          );
        }
      }
      for (const command of examples) {
        if (classifyDestructiveBash(command, tool).rule !== row.id) {
          problems.push(
            `${SKILL}, rule \`${row.id}\`: the row describes \`${command}\` as refused (this test's example for it), but the classifier ${verdictOf(command, tool)} (${tool} tool). Fix the row if the code is right, or ${CODE} if the row is.`,
          );
        }
      }
    }
    for (const id of Object.keys(REFUSED_EXAMPLES)) {
      if (!tableIds.includes(id)) {
        problems.push(
          `REFUSED_EXAMPLES in this test has commands for rule \`${id}\` (first: \`${REFUSED_EXAMPLES[id]?.[0]}\`), but the table in ${SKILL} has no such row. Remove the entry, or restore the row.`,
        );
      }
    }
    noProblems(problems);
  });

  it("each command the table lists as passing is allowed", () => {
    const problems: string[] = [];
    for (const row of structuralRows) {
      const tool = toolFor(row.id);
      for (const command of codeSpans(row.passes).filter(isWholeCommand)) {
        if (classifyDestructiveBash(command, tool).destructive) {
          problems.push(
            `${SKILL}, rule \`${row.id}\`: the "Passes" column lists \`${command}\`, but the classifier ${verdictOf(command, tool)} (${tool} tool). Move it to "Refused" if the code is right, or fix ${CODE} if the row is.`,
          );
        }
      }
      for (const command of PASSES_EXAMPLES[row.id] ?? []) {
        if (classifyDestructiveBash(command, tool).destructive) {
          problems.push(
            `${SKILL}, rule \`${row.id}\`: the "Passes" column describes \`${command}\` as allowed (this test's example for it), but the classifier ${verdictOf(command, tool)} (${tool} tool). Fix the row if the code is right, or ${CODE} if the row is.`,
          );
        }
      }
    }
    for (const id of Object.keys(PASSES_EXAMPLES)) {
      if (!tableIds.includes(id)) {
        problems.push(
          `PASSES_EXAMPLES in this test has commands for rule \`${id}\` (first: \`${PASSES_EXAMPLES[id]?.[0]}\`), but the table in ${SKILL} has no such row. Remove the entry, or restore the row.`,
        );
      }
    }
    noProblems(problems);
  });

  it('commands the "Not matched" list names are still allowed', () => {
    assert.match(skill, /git rev-parse @\{u\}/);
    assert.match(skill, /CI_GATEGUARD_FILE_GATE=read/);
    assert.doesNotMatch(skill, /shell writes skip rule 2|target lock also passes relative paths|ci-guard-probe-does-not-exist/i);
    const named = notMatchedSpans(skill);
    const problems: string[] = [];
    for (const { named: text, command, tool = "Bash" } of NOT_MATCHED) {
      if (!named.includes(text)) {
        problems.push(
          `${SKILL}: the "Not matched" list no longer names \`${text}\` (this test's command for it: \`${command}\`). Remove the entry from NOT_MATCHED in this test, or restore the text in the list.`,
        );
        continue;
      }
      const verdict = classifyDestructiveBash(command, tool);
      if (verdict.destructive) {
        problems.push(
          `${SKILL}: the "Not matched" list says \`${text}\` passes, but the classifier refuses \`${command}\` with rule \`${verdict.rule}\` (${tool} tool). The code has closed this gap: take it out of "Not matched", put it in the table under \`${verdict.rule}\`, and drop it from NOT_MATCHED in this test. If the refusal is the mistake, fix ${CODE}.`,
        );
      }
    }
    noProblems(problems);
  });
});
