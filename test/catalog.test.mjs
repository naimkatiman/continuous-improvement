import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { discoverSkillSources } from "../bin/check-skill-tiers.mjs";
import { SUMMARY_MAX_CHARS, loadSkills, useWhenOf, validateSkills, } from "../lib/catalog.mjs";
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/**
 * The skill files of the live repo, listed here without the code under test:
 * the root SKILL.md and every skills/<name>.md. A test that counts or names
 * skills compares with this list, so adding a skill file changes no test.
 */
const LIVE_SKILL_FILES = [
    "SKILL.md",
    ...readdirSync(join(REPO_ROOT, "skills"))
        .filter((file) => file.endsWith(".md") && file !== "README.md")
        .map((file) => `skills/${file}`),
];
const LIVE_FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---/;
/** Names of the live skills whose raw frontmatter holds a line the pattern matches, sorted. */
function liveSkillsWithLine(line) {
    return LIVE_SKILL_FILES.filter((file) => {
        const text = readFileSync(join(REPO_ROOT, file), "utf8");
        return line.test(LIVE_FRONTMATTER_RE.exec(text)?.[1] ?? "");
    })
        .map((file) => (file === "SKILL.md" ? "continuous-improvement" : file.slice("skills/".length, -".md".length)))
        .sort();
}
const GOOD_DESCRIPTION = "Has the agent do one thing. Use when the thing needs doing. Not for the other thing. Guidance for Law 4 (Verify Before Reporting).";
/** Frontmatter lines of a skill that breaks no rule. A test replaces or drops lines by key. */
function goodFrontmatter(name) {
    return {
        name: [`name: ${name}`],
        tier: ['tier: "2"'],
        description: [`description: "${GOOD_DESCRIPTION}"`],
        summary: ["summary: >-", "  Do one thing and report it"],
        does: ["does: >-", "  Do one thing, check it, and report what the check printed"],
        "backed-by": ["backed-by: >-", "  `hooks/alpha.mjs` is off by default. Helpers are in `scripts/`"],
    };
}
function skillText(name, overrides = {}) {
    const front = { ...goodFrontmatter(name), ...overrides };
    const lines = Object.values(front).flatMap((value) => value ?? []);
    return ["---", ...lines, "---", "", `# ${name}`, ""].join("\n");
}
/** A repo with a valid core skill, the files `backed-by` names, and the skills given. */
function setupRepo(skills) {
    const root = mkdtempSync(join(tmpdir(), "catalog-"));
    writeFileSync(join(root, "SKILL.md"), skillText("continuous-improvement", { tier: ["tier: core"], "backed-by": null }));
    for (const dir of ["skills", "hooks", "scripts"])
        mkdirSync(join(root, dir), { recursive: true });
    writeFileSync(join(root, "hooks", "alpha.mjs"), "// hook\n");
    for (const [name, text] of Object.entries(skills)) {
        writeFileSync(join(root, "skills", `${name}.md`), text);
    }
    return root;
}
/** The problems validateSkills reports for one skill named alpha built with the overrides. */
function problemsFor(overrides) {
    const root = setupRepo({ alpha: skillText("alpha", overrides) });
    try {
        return validateSkills(loadSkills(root), root);
    }
    finally {
        rmSync(root, { recursive: true, force: true });
    }
}
/** Exactly one problem, on skills/alpha.md, naming the key in backticks. */
function assertOneProblem(problems, key, about) {
    assert.equal(problems.length, 1, `expected one problem, got: ${JSON.stringify(problems)}`);
    const line = problems[0];
    assert.ok(line.startsWith("skills/alpha.md: "), `the line does not name the file: ${line}`);
    assert.ok(line.includes(`\`${key}\``), `the line does not name the key ${key}: ${line}`);
    assert.match(line, about);
}
describe("catalog: loadSkills on the live repo", () => {
    const entries = loadSkills(REPO_ROOT);
    const byName = new Map(entries.map((entry) => [entry.name, entry]));
    it("returns one entry per skill file on disk, the same names discoverSkillSources finds", () => {
        assert.ok(LIVE_SKILL_FILES.length > 1, "the listing found no file under skills/");
        assert.equal(entries.length, LIVE_SKILL_FILES.length);
        assert.deepEqual(entries.map((entry) => entry.file).sort(), [...LIVE_SKILL_FILES].sort());
        assert.deepEqual(entries.map((entry) => entry.name).sort(), discoverSkillSources(REPO_ROOT).map((source) => source.name).sort());
    });
    it("names the source file of each entry", () => {
        assert.equal(byName.get("continuous-improvement")?.file, "SKILL.md");
        assert.equal(byName.get("continuous-improvement")?.tier, "core");
        for (const entry of entries) {
            if (entry.name === "continuous-improvement")
                continue;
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
        // Compared with the flag lines of the files, read by a regex and not by the parser under test.
        assert.deepEqual(userOnly, liveSkillsWithLine(/^disable-model-invocation:[ \t]*["']?true["']?[ \t]*$/m));
        assert.deepEqual(modelOnly, liveSkillsWithLine(/^user-invocable:[ \t]*["']?false["']?[ \t]*$/m));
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
describe("catalog: loadSkills on a fixture", () => {
    it("sets userOnly and modelOnly from the two flags, and neither when a flag is absent or has the other value", () => {
        const root = setupRepo({
            alpha: skillText("alpha", { flags: ["disable-model-invocation: true"] }),
            beta: skillText("beta", { flags: ["user-invocable: false"] }),
            gamma: skillText("gamma", { flags: ["user-invocable: true", "disable-model-invocation: false"] }),
            delta: skillText("delta"),
        });
        try {
            const entries = loadSkills(root);
            assert.deepEqual(entries.map((entry) => entry.name), ["alpha", "beta", "continuous-improvement", "delta", "gamma"]);
            assert.deepEqual(entries.filter((entry) => entry.userOnly).map((entry) => entry.name), ["alpha"]);
            assert.deepEqual(entries.filter((entry) => entry.modelOnly).map((entry) => entry.name), ["beta"]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("catalog: useWhenOf", () => {
    it("returns the sentence up to its first full stop before a space or the end", () => {
        assert.equal(useWhenOf("Does a thing. Use when a plan looks timid. Not for small edits. Guidance for Law 2 (Plan Is Sacred)."), "Use when a plan looks timid.");
        assert.equal(useWhenOf("Does a thing. Use when the work is done."), "Use when the work is done.");
    });
    it("does not stop at a full stop inside a file name", () => {
        assert.equal(useWhenOf("Use when task_plan.md is stale, or when v1.2 ships. Not for more."), "Use when task_plan.md is stale, or when v1.2 ships.");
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
        assertOneProblem(problemsFor({ summary: ["summary: >-", `  ${"a".repeat(SUMMARY_MAX_CHARS + 1)}`] }), "summary", /161 characters/);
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
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/alpha.mjs` | off by default"] }), "backed-by", /\|/);
    });
    it("reports second person in any of the three keys", () => {
        assertOneProblem(problemsFor({ summary: ["summary: >-", "  Do one thing when you ask"] }), "summary", /the user/);
        assertOneProblem(problemsFor({ does: ["does: >-", "  Check Your work and report it"] }), "does", /the user/);
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/alpha.mjs`, which you switch on"] }), "backed-by", /the user/);
        // A word that only contains the letters is not second person.
        assert.deepEqual(problemsFor({ does: ["does: >-", "  Check the youngest layout and report it"] }), []);
    });
    it("reports a relative Markdown link, and accepts an absolute one", () => {
        assertOneProblem(problemsFor({ does: ["does: >-", "  Describes the hook [`hooks/alpha.mjs`](../hooks/alpha.mjs)"] }), "does", /relative Markdown link/);
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  [`hooks/alpha.mjs`](../hooks/alpha.mjs)"] }), "backed-by", /relative Markdown link/);
        assert.deepEqual(problemsFor({ does: ["does: >-", "  Ported from [upstream](https://example.com/skills) under MIT"] }), []);
    });
    it("reports a scripts/ path in does", () => {
        assertOneProblem(problemsFor({ does: ["does: >-", "  Run `scripts/route.mjs` on each item"] }), "does", /scripts\//);
    });
    it("reports a file or directory backed-by names that does not exist", () => {
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/missing.mjs` is off by default"] }), "backed-by", /hooks\/missing\.mjs/);
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  Helpers in `bin/`"] }), "backed-by", /bin\//);
        // A path with a trailing slash must be a directory. A bare word is not a path.
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  Helpers in `scripts`, and `hooks/alpha.mjs/`"] }), "backed-by", /hooks\/alpha\.mjs\//);
        // Backticked text that is not a path under hooks/, scripts/, bin/ or lib/ is not checked.
        assert.deepEqual(problemsFor({ "backed-by": ["backed-by: >-", "  The `ci_alpha` MCP tool, until `CI_ALPHA=block`. Needs `jq`"] }), []);
    });
    it("reports a description with no Use when sentence", () => {
        assertOneProblem(problemsFor({ description: ['description: "Has the agent do one thing. Guidance for Law 4 (Verify Before Reporting)."'] }), "description", /Use when/);
    });
    it("reports a Use when sentence that a full stop cuts short, and prints what is left of it", () => {
        const withUseWhen = (useWhen) => ({
            description: [`description: "Has the agent do one thing. ${useWhen} Guidance for Law 4 (Verify Before Reporting)."`],
        });
        // The text goes on in lower case after the full stop, and a bracket is left open.
        const problems = problemsFor(withUseWhen("Use when a release (e.g. a patch or a minor) is being cut."));
        assertOneProblem(problems, "description", /cut short/);
        assert.ok(problems[0].includes('"Use when a release (e.g."'), problems[0]);
        // The sentence ends on an abbreviation that never ends one.
        assertOneProblem(problemsFor(withUseWhen("Use when a command, e.g. `npm test`, fails twice.")), "description", /cut short/);
        assertOneProblem(problemsFor(withUseWhen("Use when the base moved, i.e. `main` has new commits.")), "description", /cut short/);
        // A backtick is left open, and the next word starts with a capital.
        assertOneProblem(problemsFor(withUseWhen("Use when the run prints `v1. Done` twice.")), "description", /cut short/);
    });
    it("accepts a Use when sentence whose full stops and brackets do not cut it", () => {
        const withDescription = (description) => ({
            description: [`description: "${description}"`],
        });
        for (const description of [
            "Has the agent do one thing. Use when task_plan.md is stale (or missing), or when v1.2 ships. Not for more.",
            "Has the agent do one thing. Use when a task changes code (fix, refactor), runs `npm test`, etc. Not for more.",
            "Has the agent do one thing. Use when the work is done.",
        ]) {
            assert.deepEqual(problemsFor(withDescription(description)), [], description);
        }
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
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
