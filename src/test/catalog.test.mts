import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { discoverSkillSources } from "../bin/check-skill-tiers.mjs";
import {
  SUMMARY_MAX_CHARS,
  loadSkills,
  useWhenOf,
  validateSkills,
  type SkillEntry,
} from "../lib/catalog.mjs";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const GOOD_DESCRIPTION =
  "Has the agent do one thing. Use when the thing needs doing. Not for the other thing. Guidance for Law 4 (Verify Before Reporting).";

/** Frontmatter lines of a skill that breaks no rule. A test replaces or drops lines by key. */
function goodFrontmatter(name: string): Record<string, string[]> {
  return {
    name: [`name: ${name}`],
    tier: ['tier: "2"'],
    description: [`description: "${GOOD_DESCRIPTION}"`],
    summary: ["summary: >-", "  Do one thing and report it"],
    does: ["does: >-", "  Do one thing, check it, and report what the check printed"],
    "backed-by": ["backed-by: >-", "  `hooks/alpha.mjs` is off by default. Helpers are in `scripts/`"],
  };
}

function skillText(name: string, overrides: Record<string, string[] | null> = {}): string {
  const front: Record<string, string[] | null> = { ...goodFrontmatter(name), ...overrides };
  const lines = Object.values(front).flatMap((value) => value ?? []);
  return ["---", ...lines, "---", "", `# ${name}`, ""].join("\n");
}

/** A repo with a valid core skill, the files `backed-by` names, and the skills given. */
function setupRepo(skills: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "catalog-"));
  writeFileSync(
    join(root, "SKILL.md"),
    skillText("continuous-improvement", { tier: ["tier: core"], "backed-by": null }),
  );
  for (const dir of ["skills", "hooks", "scripts"]) mkdirSync(join(root, dir), { recursive: true });
  writeFileSync(join(root, "hooks", "alpha.mjs"), "// hook\n");
  for (const [name, text] of Object.entries(skills)) {
    writeFileSync(join(root, "skills", `${name}.md`), text);
  }
  return root;
}

/** The problems validateSkills reports for one skill named alpha built with the overrides. */
function problemsFor(overrides: Record<string, string[] | null>): string[] {
  const root = setupRepo({ alpha: skillText("alpha", overrides) });
  try {
    return validateSkills(loadSkills(root), root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** Exactly one problem, on skills/alpha.md, naming the key in backticks. */
function assertOneProblem(problems: string[], key: string, about: RegExp): void {
  assert.equal(problems.length, 1, `expected one problem, got: ${JSON.stringify(problems)}`);
  const line = problems[0]!;
  assert.ok(line.startsWith("skills/alpha.md: "), `the line does not name the file: ${line}`);
  assert.ok(line.includes(`\`${key}\``), `the line does not name the key ${key}: ${line}`);
  assert.match(line, about);
}

describe("catalog: loadSkills on the live repo", () => {
  const entries = loadSkills(REPO_ROOT);
  const byName = new Map<string, SkillEntry>(entries.map((entry) => [entry.name, entry]));

  it("returns 22 entries, the same names discoverSkillSources finds", () => {
    assert.equal(entries.length, 22);
    assert.deepEqual(
      entries.map((entry) => entry.name).sort(),
      discoverSkillSources(REPO_ROOT).map((source) => source.name).sort(),
    );
  });

  it("names the source file of each entry", () => {
    assert.equal(byName.get("continuous-improvement")?.file, "SKILL.md");
    assert.equal(byName.get("continuous-improvement")?.tier, "core");
    for (const entry of entries) {
      if (entry.name === "continuous-improvement") continue;
      assert.equal(entry.file, `skills/${entry.name}.md`);
    }
  });

  it("gives every entry a non-empty summary and does", () => {
    for (const entry of entries) {
      assert.ok(entry.summary.length > 0, `${entry.file} has no summary`);
      assert.ok(entry.does.length > 0, `${entry.file} has no does`);
    }
  });

  it("finds no rule broken", () => {
    assert.deepEqual(validateSkills(entries, REPO_ROOT), []);
  });

  it("reads every Law a description names", () => {
    assert.deepEqual(byName.get("ship")?.laws, ["1", "3", "4"]);
    assert.deepEqual(byName.get("tdd-workflow")?.laws, ["3", "4"]);
    assert.deepEqual(byName.get("grill-with-docs")?.laws, ["1", "7"]);
    assert.deepEqual(byName.get("verification-loop")?.laws, ["4"]);
    assert.deepEqual(byName.get("model-forward")?.laws, ["all"]);
    assert.deepEqual(byName.get("superpowers")?.laws, ["activator"]);
  });

  it("reads who can invoke a skill from the frontmatter flags", () => {
    const userOnly = entries.filter((entry) => entry.userOnly).map((entry) => entry.name).sort();
    const modelOnly = entries.filter((entry) => entry.modelOnly).map((entry) => entry.name).sort();
    assert.deepEqual(userOnly, ["deploy-receipt", "ship"]);
    assert.deepEqual(modelOnly, ["gateguard", "wild-risa-balance"]);
  });

  it("leaves backedBy undefined when no code backs the skill", () => {
    assert.equal(byName.get("model-forward")?.backedBy, undefined);
    assert.match(byName.get("gateguard")?.backedBy ?? "", /hooks\/gateguard\.mjs/);
  });

  it("finds a Use when sentence in every description", () => {
    for (const entry of entries) {
      const sentence = useWhenOf(entry.description);
      assert.match(sentence, /^Use when \S/, `${entry.file} has no Use when sentence`);
      assert.ok(sentence.endsWith("."), `${entry.file}: the sentence does not end at a full stop`);
    }
  });
});

describe("catalog: useWhenOf", () => {
  it("returns the sentence up to its first full stop before a space or the end", () => {
    assert.equal(
      useWhenOf("Does a thing. Use when a plan looks timid. Not for small edits. Guidance for Law 2 (Plan Is Sacred)."),
      "Use when a plan looks timid.",
    );
    assert.equal(useWhenOf("Does a thing. Use when the work is done."), "Use when the work is done.");
  });

  it("does not stop at a full stop inside a file name", () => {
    assert.equal(
      useWhenOf("Use when task_plan.md is stale, or when v1.2 ships. Not for more."),
      "Use when task_plan.md is stale, or when v1.2 ships.",
    );
  });

  it("returns an empty string when there is no such sentence", () => {
    assert.equal(useWhenOf("Does a thing. Guidance for Law 2 (Plan Is Sacred)."), "");
    assert.equal(useWhenOf(undefined), "");
  });
});

describe("catalog: validateSkills on a fixture", () => {
  it("passes a skill that breaks no rule, with and without backed-by", () => {
    assert.deepEqual(problemsFor({}), []);
    assert.deepEqual(problemsFor({ "backed-by": null }), []);
  });

  it("reports a missing summary", () => {
    assertOneProblem(problemsFor({ summary: null }), "summary", /missing/);
  });

  it("reports a missing does, and a does key with no text", () => {
    assertOneProblem(problemsFor({ does: null }), "does", /missing/);
    assertOneProblem(problemsFor({ does: ["does: >-"] }), "does", /missing/);
  });

  it("reports a summary longer than the limit, and accepts one at the limit", () => {
    assert.equal(SUMMARY_MAX_CHARS, 160);
    assertOneProblem(
      problemsFor({ summary: ["summary: >-", `  ${"a".repeat(SUMMARY_MAX_CHARS + 1)}`] }),
      "summary",
      /161 characters/,
    );
    assert.deepEqual(problemsFor({ summary: ["summary: >-", `  ${"a".repeat(SUMMARY_MAX_CHARS)}`] }), []);
  });

  it("reports a key that is not written as a >- block", () => {
    assertOneProblem(problemsFor({ summary: ['summary: "Do one thing and report it"'] }), "summary", />-/);
    assertOneProblem(problemsFor({ does: ["does: Do one thing and report it"] }), "does", />-/);
    assertOneProblem(problemsFor({ does: ["does: >", "  Do one thing and report it"] }), "does", />-/);
    assertOneProblem(problemsFor({ "backed-by": ["backed-by: `hooks/alpha.mjs`"] }), "backed-by", />-/);
  });

  it("reports a backed-by key with no text", () => {
    assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-"] }), "backed-by", /empty/);
  });

  it("reports a pipe character in any of the three keys", () => {
    assertOneProblem(problemsFor({ summary: ["summary: >-", "  Do one thing | report it"] }), "summary", /\|/);
    assertOneProblem(problemsFor({ does: ["does: >-", "  Do one thing | report it"] }), "does", /\|/);
    assertOneProblem(
      problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/alpha.mjs` | off by default"] }),
      "backed-by",
      /\|/,
    );
  });

  it("reports second person in any of the three keys", () => {
    assertOneProblem(problemsFor({ summary: ["summary: >-", "  Do one thing when you ask"] }), "summary", /the user/);
    assertOneProblem(problemsFor({ does: ["does: >-", "  Check Your work and report it"] }), "does", /the user/);
    assertOneProblem(
      problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/alpha.mjs`, which you switch on"] }),
      "backed-by",
      /the user/,
    );
    // A word that only contains the letters is not second person.
    assert.deepEqual(problemsFor({ does: ["does: >-", "  Check the youngest layout and report it"] }), []);
  });

  it("reports a relative Markdown link, and accepts an absolute one", () => {
    assertOneProblem(
      problemsFor({ does: ["does: >-", "  Describes the hook [`hooks/alpha.mjs`](../hooks/alpha.mjs)"] }),
      "does",
      /relative Markdown link/,
    );
    assertOneProblem(
      problemsFor({ "backed-by": ["backed-by: >-", "  [`hooks/alpha.mjs`](../hooks/alpha.mjs)"] }),
      "backed-by",
      /relative Markdown link/,
    );
    assert.deepEqual(
      problemsFor({ does: ["does: >-", "  Ported from [upstream](https://example.com/skills) under MIT"] }),
      [],
    );
  });

  it("reports a scripts/ path in does", () => {
    assertOneProblem(
      problemsFor({ does: ["does: >-", "  Run `scripts/route.mjs` on each item"] }),
      "does",
      /scripts\//,
    );
  });

  it("reports a file or directory backed-by names that does not exist", () => {
    assertOneProblem(
      problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/missing.mjs` is off by default"] }),
      "backed-by",
      /hooks\/missing\.mjs/,
    );
    assertOneProblem(
      problemsFor({ "backed-by": ["backed-by: >-", "  Helpers in `bin/`"] }),
      "backed-by",
      /bin\//,
    );
    // A path with a trailing slash must be a directory. A bare word is not a path.
    assertOneProblem(
      problemsFor({ "backed-by": ["backed-by: >-", "  Helpers in `scripts`, and `hooks/alpha.mjs/`"] }),
      "backed-by",
      /hooks\/alpha\.mjs\//,
    );
    // Backticked text that is not a path under hooks/, scripts/, bin/ or lib/ is not checked.
    assert.deepEqual(
      problemsFor({ "backed-by": ["backed-by: >-", "  The `ci_alpha` MCP tool, until `CI_ALPHA=block`. Needs `jq`"] }),
      [],
    );
  });

  it("reports a description with no Use when sentence", () => {
    assertOneProblem(
      problemsFor({ description: ['description: "Has the agent do one thing. Guidance for Law 4 (Verify Before Reporting)."'] }),
      "description",
      /Use when/,
    );
  });

  it("reports every problem of every skill, each on its own line", () => {
    const root = setupRepo({
      alpha: skillText("alpha", { summary: null, does: ["does: >-", "  Ask you first | then run `scripts/x.mjs`"] }),
      beta: skillText("beta", { "backed-by": ["backed-by: >-", "  `lib/missing.mjs`"] }),
    });
    try {
      const problems = validateSkills(loadSkills(root), root);
      assert.equal(problems.filter((line) => line.startsWith("skills/alpha.md: ")).length, 4, JSON.stringify(problems));
      assert.equal(problems.filter((line) => line.startsWith("skills/beta.md: ")).length, 1, JSON.stringify(problems));
      assert.equal(problems.length, 5);
      assert.ok(problems.every((line) => !line.includes("\n")));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
