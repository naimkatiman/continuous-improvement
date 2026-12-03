import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { discoverSkillSources } from "../bin/check-skill-tiers.mjs";
import { COMMAND_GROUP_IDS, COMMAND_SUMMARY_MAX_CHARS, SUMMARY_MAX_CHARS, deriveCatalogCounts, loadCommands, loadSkills, notForOf, useWhenOf, validateCommands, validateSkills, } from "../lib/catalog.mjs";
import { lawsOf } from "../lib/skill-catalog.mjs";
import { parseSkillSource } from "../lib/skill-export.mjs";
import { parseFrontmatterFields } from "../lib/skill-tiers.mjs";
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
/** Exactly one problem, on skills/alpha.md unless another file is given, naming the key in backticks. */
function assertOneProblem(problems, key, about, file = "skills/alpha.md") {
    assert.equal(problems.length, 1, `expected one problem, got: ${JSON.stringify(problems)}`);
    const line = problems[0];
    assert.ok(line.startsWith(`${file}: `), `the line does not name the file: ${line}`);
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
        // No skill is named here, so a changed Law tag changes no test. The fixture test below pins the lists.
        for (const entry of entries) {
            assert.deepEqual(entry.laws, lawsOf(entry.description), entry.file);
            if (entry.tier === "core")
                continue;
            assert.ok(entry.laws.length > 0, `${entry.file}: no Law tag was read from the description`);
        }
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
    it("reads every Law a description names: one, two or three Laws, all 7, and the activator", () => {
        // The Law sentences are worded as the live skills word them.
        const tagged = (name, lawSentence) => skillText(name, {
            description: [
                `description: "Has the agent do one thing. Use when the thing needs doing. Not for the other thing. ${lawSentence}"`,
            ],
        });
        const root = setupRepo({
            one: tagged("one", "Guidance for Law 4 (Verify Before Reporting): the agent runs it because it read it."),
            two: tagged("two", "Guidance for Law 1 (Research Before Executing) and Law 7 (Learn From Every Session)."),
            three: tagged("three", "Guidance for Law 1 (Research Before Executing), Law 3 (One Thing at a Time) and Law 4 (Verify Before Reporting)."),
            whole: tagged("whole", "Guidance for all 7 Laws."),
            router: tagged("router", "Law activator for the 7 Laws: guidance only."),
        });
        try {
            const laws = new Map(loadSkills(root).map((entry) => [entry.name, entry.laws]));
            assert.deepEqual(laws.get("one"), ["4"]);
            assert.deepEqual(laws.get("two"), ["1", "7"]);
            assert.deepEqual(laws.get("three"), ["1", "3", "4"]);
            assert.deepEqual(laws.get("whole"), ["all"]);
            assert.deepEqual(laws.get("router"), ["activator"]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reads the Law of the tag sentence for a skill whose description also says 'all 7 Laws'", () => {
        // Such a skill was listed under All 7 and not under the Law it is tagged with.
        const root = setupRepo({
            scorer: skillText("scorer", {
                description: [
                    'description: "Has the agent score the transcript against all 7 Laws. Use when a run is over. Not for an old fix. Guidance for Law 5 (Reflect After Every Session)."',
                ],
            }),
            whole: skillText("whole", {
                description: [
                    'description: "Has the agent walk a list. Use when the user approves it. Guidance for all 7 Laws, from Law 1 (Research Before Executing) on."',
                ],
            }),
        });
        try {
            const entries = loadSkills(root);
            const laws = new Map(entries.map((entry) => [entry.name, entry.laws]));
            assert.deepEqual(laws.get("scorer"), ["5"]);
            assert.deepEqual(laws.get("whole"), ["all"]);
            assert.deepEqual(validateSkills(entries, root), []);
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
    it("checks a path that is one word of a backticked command", () => {
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  Run `node bin/no-such.mjs --write` after an edit"] }), "backed-by", /`bin\/no-such\.mjs`/);
        // The word may be quoted, and may start with ./
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", '  Run `node "./hooks/missing.mjs" --check`'] }), "backed-by", /`hooks\/missing\.mjs`/);
        assert.deepEqual(problemsFor({ "backed-by": ["backed-by: >-", "  Run `node hooks/alpha.mjs --check`, then `ls scripts/`"] }), []);
        // A path the check cannot resolve is not checked: one behind a variable or a home folder, or with a brace.
        assert.deepEqual(problemsFor({
            "backed-by": ["backed-by: >-", "  `node ${CLAUDE_PLUGIN_ROOT}/bin/no-such.mjs`, `~/.claude/hooks/no-such.mjs` and `hooks/{a,b}.mjs`"],
        }), []);
    });
    it("reports a glob in backed-by that matches no file, and accepts one that matches", () => {
        const noMatch = problemsFor({ "backed-by": ["backed-by: >-", "  The helpers `scripts/no-such-*.sh`"] });
        assertOneProblem(noMatch, "backed-by", /`scripts\/no-such-\*\.sh`/);
        assert.match(noMatch[0], /matches no file/);
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/alph?.sh`"] }), "backed-by", /matches no file/);
        // A glob with a trailing slash must match a directory, and hooks/ holds only a file.
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  `hooks/al*/`"] }), "backed-by", /matches no directory/);
        for (const glob of ["hooks/*.mjs", "hooks/alph?.mjs", "hooks/**/alpha.mjs", "hooks/alpha.*", "scripts/"]) {
            assert.deepEqual(problemsFor({ "backed-by": ["backed-by: >-", `  The hooks \`${glob}\``] }), [], glob);
        }
        // One word of a command can be a glob too.
        assertOneProblem(problemsFor({ "backed-by": ["backed-by: >-", "  Run `bash scripts/check-*.sh --all`"] }), "backed-by", /`scripts\/check-\*\.sh`/);
    });
    it("reports a key that is a near miss of a known key, and names the key it probably meant", () => {
        const backedBy = "  `hooks/alpha.mjs` is off by default";
        // An underscore for the hyphen, another letter case, one character too many.
        for (const key of ["backed_by", "Backed-By", "backed-bye"]) {
            const problems = problemsFor({ "backed-by": [`${key}: >-`, backedBy] });
            assertOneProblem(problems, key, /`backed-by`/);
        }
        // A required key that is misspelt is also reported as missing: one character short, two swapped.
        for (const [key, meant] of [["sumary", "summary"], ["dose", "does"]]) {
            const lines = goodFrontmatter("alpha")[meant];
            const problems = problemsFor({ [meant]: [`${key}: >-`, lines[1]] });
            assert.equal(problems.length, 2, JSON.stringify(problems));
            assertOneProblem(problems.filter((line) => line.includes(`\`${key}\``)), key, new RegExp(`\`${meant}\``));
            assertOneProblem(problems.filter((line) => !line.includes(`\`${key}\``)), meant, /missing/);
        }
        // The flags that say who can invoke a skill are read by name too.
        assertOneProblem(problemsFor({ flag: ["user_invocable: false"] }), "user_invocable", /`user-invocable`/);
        assertOneProblem(problemsFor({ flag: ["Disable-Model-Invocation: true"] }), "Disable-Model-Invocation", /`disable-model-invocation`/);
        assertOneProblem(problemsFor({ flag: ["teir: core"] }), "teir", /`tier`/);
    });
    it("accepts a key it does not know when it is no near miss of a known one", () => {
        // Keys the live skill files carry, and keys other agents' loaders read.
        for (const line of [
            "origin: continuous-improvement",
            'argument-hint: "[topic]"',
            "user-invocable: false",
            "disable-model-invocation: true",
            "allowed-tools: Read, Grep",
            "model: inherit",
            "license: MIT",
            "when_to_use: The thing needs doing",
            "version: 1",
            "context: fork",
            "agent: general-purpose",
            "paths: src/**",
            "globs: src/**",
            "alwaysApply: false",
            "metadata: none",
        ]) {
            assert.deepEqual(problemsFor({ extra: [line] }), [], line);
        }
    });
    it("reports a name that is not the file name, and a file with no name", () => {
        // A copied skill file that kept the other skill's name, a slip of the hand, no key, and a key with no value.
        assertOneProblem(problemsFor({ name: ["name: beta"] }), "name", /is "beta"\. Write `name: alpha`/);
        assertOneProblem(problemsFor({ name: ["name: alpah"] }), "name", /is "alpah"\. Write `name: alpha`/);
        assertOneProblem(problemsFor({ name: null }), "name", /is missing\. Write `name: alpha`/);
        assertOneProblem(problemsFor({ name: ["name:"] }), "name", /is missing\. Write `name: alpha`/);
    });
    it("holds the core skill to the name the bundle ships it under", () => {
        const root = setupRepo({});
        try {
            writeFileSync(join(root, "SKILL.md"), skillText("seven-laws", { tier: ["tier: core"], "backed-by": null }));
            assertOneProblem(validateSkills(loadSkills(root), root), "name", /is "seven-laws"\. Write `name: continuous-improvement`/, "SKILL.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reports a file name the installer refuses, and accepts 64 characters, digits and single hyphens", () => {
        const problemsOf = (name) => {
            const root = setupRepo({ [name]: skillText(name) });
            try {
                return validateSkills(loadSkills(root), root);
            }
            finally {
                rmSync(root, { recursive: true, force: true });
            }
        };
        // An underscore, a capital letter, a doubled hyphen, a hyphen at the end, 65 characters.
        for (const name of ["hook_review", "HookReview", "hook--review", "hook-review-", "a".repeat(65)]) {
            assertOneProblem(problemsOf(name), "name", /lowercase letters, digits and single hyphens, at most 64 characters\. Rename the file/, `skills/${name}.md`);
        }
        for (const name of ["a".repeat(64), "v2-hook-review", "7"]) {
            assert.deepEqual(problemsOf(name), [], name);
        }
    });
    it("takes a name line exactly when the installer takes it", () => {
        // parseSkillSource is the check `install --target <agent> --hooks` runs on every bundled skill.
        for (const lines of [
            ["name: alpha"],
            ['name: "alpha"'],
            ["name: 'alpha'"],
            ["name:   alpha  "],
            ['name: " alpha "'],
            ["name: Alpha"],
            ["name: alpha-two"],
            ['name: "alpha'],
            ["name: alpha # the skill"],
            ["name: >-", "  alpha"],
            ["name:"],
            ["Name: alpha"],
        ]) {
            const text = skillText("alpha", { name: lines });
            let installerTakesIt = true;
            try {
                parseSkillSource("alpha", text);
            }
            catch {
                installerTakesIt = false;
            }
            const nameProblems = problemsFor({ name: lines }).filter((line) => line.startsWith("skills/alpha.md: `name` "));
            assert.equal(nameProblems.length === 0, installerTakesIt, `${JSON.stringify(lines)}: ${JSON.stringify(nameProblems)}`);
        }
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
/**
 * The command files of the live repo, listed here without the code under
 * test: every commands/<name>.md except the README. A test that counts or
 * names commands compares with this list, so adding a command changes no test.
 */
const LIVE_COMMAND_NAMES = readdirSync(join(REPO_ROOT, "commands"))
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .map((file) => file.slice(0, -".md".length))
    .sort();
/** Names of the live commands whose raw frontmatter holds a line the pattern matches, sorted. */
function liveCommandsWithLine(line) {
    return LIVE_COMMAND_NAMES.filter((name) => {
        const text = readFileSync(join(REPO_ROOT, "commands", `${name}.md`), "utf8");
        return line.test(LIVE_FRONTMATTER_RE.exec(text)?.[1] ?? "");
    });
}
const GOOD_COMMAND_DESCRIPTION = "Does one thing on request. Guidance for Law 4 (Verify Before Reporting).";
/** Frontmatter lines of a command that breaks no rule. A test replaces or drops lines by key. */
function goodCommandFrontmatter(name) {
    return {
        name: [`name: ${name}`],
        description: [`description: "${GOOD_COMMAND_DESCRIPTION}"`],
        summary: ["summary: >-", "  Do one thing and print the result"],
        group: ["group: planning"],
    };
}
const PLAIN_BODY = "Do the thing and print what happened.";
function commandText(name, overrides = {}, body = PLAIN_BODY) {
    const front = { ...goodCommandFrontmatter(name), ...overrides };
    const lines = Object.values(front).flatMap((value) => value ?? []);
    return ["---", ...lines, "---", "", `# /${name}`, "", body, ""].join("\n");
}
/** A repo with the command files given, and a plugin bundle that ships the bin scripts named. */
function setupCommandRepo(commands, bundledScripts = []) {
    const root = mkdtempSync(join(tmpdir(), "catalog-commands-"));
    mkdirSync(join(root, "commands"), { recursive: true });
    mkdirSync(join(root, "plugins", "continuous-improvement", "bin"), { recursive: true });
    for (const script of bundledScripts) {
        writeFileSync(join(root, "plugins", "continuous-improvement", "bin", script), "// script\n");
    }
    for (const [name, text] of Object.entries(commands)) {
        writeFileSync(join(root, "commands", `${name}.md`), text);
    }
    return root;
}
/** The problems validateCommands reports for one command named alpha. */
function commandProblemsFor(overrides, body = PLAIN_BODY, bundledScripts = []) {
    const root = setupCommandRepo({ alpha: commandText("alpha", overrides, body) }, bundledScripts);
    try {
        return validateCommands(loadCommands(root), root);
    }
    finally {
        rmSync(root, { recursive: true, force: true });
    }
}
const COMMAND_FILE = "commands/alpha.md";
describe("catalog: loadCommands on the live repo", () => {
    const entries = loadCommands(REPO_ROOT);
    const byName = new Map(entries.map((entry) => [entry.name, entry]));
    it("returns one entry per command file on disk, sorted by name, and none for the README", () => {
        assert.ok(LIVE_COMMAND_NAMES.length > 1, "the listing found no file under commands/");
        assert.deepEqual(entries.map((entry) => entry.name), LIVE_COMMAND_NAMES);
        for (const entry of entries)
            assert.equal(entry.file, `commands/${entry.name}.md`);
        assert.equal(byName.get("README"), undefined);
    });
    it("gives every entry a summary, a known group and a description", () => {
        assert.deepEqual([...COMMAND_GROUP_IDS], ["memory", "git", "planning", "orchestration", "reference"]);
        for (const entry of entries) {
            assert.ok(entry.summary.length > 0, `${entry.file} has no summary`);
            assert.ok(COMMAND_GROUP_IDS.includes(entry.group), `${entry.file} has group "${entry.group}"`);
            assert.ok(entry.description.length > 0, `${entry.file} has no description`);
        }
    });
    it("finds no rule broken", () => {
        assert.deepEqual(validateCommands(entries, REPO_ROOT), []);
    });
    it("reads needs from the frontmatter, and leaves it undefined when the key is absent", () => {
        const withNeeds = (value) => entries.filter((entry) => entry.needs === value).map((entry) => entry.name);
        // Compared with the key lines of the files, read by a regex and not by the parser under test.
        assert.deepEqual(withNeeds("mcp"), liveCommandsWithLine(/^needs:[ \t]*mcp[ \t]*$/m));
        assert.deepEqual(withNeeds("clone"), liveCommandsWithLine(/^needs:[ \t]*clone[ \t]*$/m));
        assert.deepEqual(entries.filter((entry) => entry.needs === undefined).map((entry) => entry.name), LIVE_COMMAND_NAMES.filter((name) => !liveCommandsWithLine(/^needs:/m).includes(name)));
        assert.equal(byName.get("recall")?.needs, "mcp");
        assert.equal(byName.get("harvest")?.needs, "clone");
        assert.equal(byName.get("audit")?.needs, undefined);
    });
    it("takes the Laws from the law key when there is one, and from the description otherwise", () => {
        // No command is named here, so a changed law key changes no test. The fixture test below pins the lists.
        // The law line of each file is read by a regex and not by the parser under test.
        const lawLine = /^law:[ \t]*["']?([^"'\r\n]*?)["']?[ \t]*$/m;
        for (const entry of entries) {
            const text = readFileSync(join(REPO_ROOT, entry.file), "utf8");
            const key = lawLine.exec(LIVE_FRONTMATTER_RE.exec(text)?.[1] ?? "")?.[1];
            assert.deepEqual(entry.laws, key === undefined ? lawsOf(entry.description) : key.split(" + "), entry.file);
        }
    });
    it("keeps the text below the frontmatter as the body", () => {
        const harvest = byName.get("harvest");
        assert.ok(harvest, "no entry for commands/harvest.md");
        assert.ok(harvest.body.includes("node bin/harvest-friction.mjs"));
        assert.ok(!harvest.body.includes("summary: >-"), "the body holds frontmatter");
    });
});
describe("catalog: loadCommands on a fixture", () => {
    it("splits the law key on ' + ', and reads the description when there is no law key", () => {
        const root = setupCommandRepo({
            alpha: commandText("alpha", { law: ['law: "5 + 7"'] }),
            beta: commandText("beta"),
            gamma: commandText("gamma", { description: ['description: "Does one thing on request."'], law: ['law: "2"'] }),
            delta: commandText("delta", { description: ['description: "Does one thing on request."'], needs: ["needs: mcp"] }),
            zeta: commandText("zeta", {
                description: ['description: "Picks the skill that fits. Law activator for the 7 Laws: guidance only."'],
            }),
        });
        try {
            writeFileSync(join(root, "commands", "README.md"), "# Commands\n");
            const entries = loadCommands(root);
            assert.deepEqual(entries.map((entry) => entry.name), ["alpha", "beta", "delta", "gamma", "zeta"]);
            // alpha's description names Law 4 and its key wins.
            assert.deepEqual(entries.map((entry) => entry.laws), [["5", "7"], ["4"], [], ["2"], ["activator"]]);
            assert.deepEqual(entries.map((entry) => entry.needs), [undefined, undefined, "mcp", undefined, undefined]);
            assert.equal(entries[0].summary, "Do one thing and print the result");
            assert.equal(entries[0].group, "planning");
            assert.equal(entries[0].description, GOOD_COMMAND_DESCRIPTION);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("returns no entry for a repo with no commands folder", () => {
        const root = mkdtempSync(join(tmpdir(), "catalog-no-commands-"));
        try {
            assert.deepEqual(loadCommands(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("catalog: validateCommands on a fixture", () => {
    it("passes a command that breaks no rule", () => {
        assert.deepEqual(commandProblemsFor({}), []);
        assert.deepEqual(commandProblemsFor({ law: ['law: "5"'] }), []);
        assert.deepEqual(commandProblemsFor({ law: ['law: "5 + 7"'] }), []);
    });
    it("reports a command with no description, an empty one, and one that starts on the line after the key", () => {
        // The installer refuses the whole package for one such file, so the check has to name it first.
        for (const description of [null, ["description:"], ['description: ""'], ["description:", "  Does one thing on request."]]) {
            const problems = commandProblemsFor({ description });
            assertOneProblem(problems, "description", /is missing or empty\. Write it on the key's own line/, COMMAND_FILE);
            assert.ok(problems[0].includes("The installer"), problems[0]);
        }
    });
    it("takes a description line exactly when the installer takes it", () => {
        // parseSkillSource is the check `install --target <agent> --hooks` runs on every bundled command.
        for (const lines of [
            ['description: "Does one thing on request."'],
            ["description: Does one thing on request."],
            ["description: 'Does one thing on request.'"],
            ["description:   Does one thing on request.  "],
            ["description: >-", "  Does one thing on request."],
            ["description:"],
            ['description: ""'],
            ['description: "  "'],
            ["description:", "  Does one thing on request."],
            ["Description: Does one thing on request."],
            [],
        ]) {
            const text = commandText("alpha", { description: lines });
            let installerTakesIt = true;
            try {
                parseSkillSource("alpha", text);
            }
            catch {
                installerTakesIt = false;
            }
            const descriptionProblems = commandProblemsFor({ description: lines }).filter((line) => line.startsWith(`${COMMAND_FILE}: \`description\` `));
            assert.equal(descriptionProblems.length === 0, installerTakesIt, `${JSON.stringify(lines)}: ${JSON.stringify(descriptionProblems)}`);
        }
    });
    it("reports a missing summary, and a summary key with no text", () => {
        assertOneProblem(commandProblemsFor({ summary: null }), "summary", /missing/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ summary: ["summary: >-"] }), "summary", /missing/, COMMAND_FILE);
    });
    it("reports a summary that is not written as a >- block", () => {
        assertOneProblem(commandProblemsFor({ summary: ['summary: "Do one thing"'] }), "summary", />-/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ summary: ["summary: >", "  Do one thing"] }), "summary", />-/, COMMAND_FILE);
    });
    it("reports a summary longer than the limit, and accepts one at the limit", () => {
        assert.equal(COMMAND_SUMMARY_MAX_CHARS, 62);
        assertOneProblem(commandProblemsFor({ summary: ["summary: >-", `  ${"a".repeat(COMMAND_SUMMARY_MAX_CHARS + 1)}`] }), "summary", /63 characters/, COMMAND_FILE);
        assert.deepEqual(commandProblemsFor({ summary: ["summary: >-", `  ${"a".repeat(COMMAND_SUMMARY_MAX_CHARS)}`] }), []);
    });
    it("reports a pipe character and second person in a summary", () => {
        assertOneProblem(commandProblemsFor({ summary: ["summary: >-", "  Do one thing | print it"] }), "summary", /\|/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ summary: ["summary: >-", "  Interview you about a plan"] }), "summary", /the user/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ summary: ["summary: >-", "  Read Your plan aloud"] }), "summary", /the user/, COMMAND_FILE);
    });
    it("reports a missing group and a group that is not one of the five", () => {
        assertOneProblem(commandProblemsFor({ group: null }), "group", /missing/, COMMAND_FILE);
        const problems = commandProblemsFor({ group: ["group: misc"] });
        assertOneProblem(problems, "group", /misc/, COMMAND_FILE);
        for (const id of COMMAND_GROUP_IDS)
            assert.ok(problems[0].includes(id), `the line does not offer ${id}: ${problems[0]}`);
        for (const id of COMMAND_GROUP_IDS)
            assert.deepEqual(commandProblemsFor({ group: [`group: ${id}`] }), [], id);
    });
    it("reports a needs value that is neither mcp nor clone", () => {
        assertOneProblem(commandProblemsFor({ needs: ["needs: npm"] }), "needs", /npm/, COMMAND_FILE);
    });
    it("asks for needs: clone when the body runs a bin script the plugin bundle does not ship", () => {
        const body = "Run it:\n\n```bash\nnode bin/alpha-report.mjs --all\n```";
        assert.deepEqual(commandProblemsFor({ needs: ["needs: clone"] }, body), []);
        const problems = commandProblemsFor({}, body);
        assertOneProblem(problems, "needs", /clone/, COMMAND_FILE);
        assert.ok(problems[0].includes("bin/alpha-report.mjs"), problems[0]);
        // A path that ends in bin/<script>.mjs counts too.
        assertOneProblem(commandProblemsFor({}, 'Run `node "${CLAUDE_PLUGIN_ROOT}/bin/alpha-report.mjs"` first.'), "needs", /clone/, COMMAND_FILE);
    });
    it("refuses needs: clone when the body runs no bin script, or only one the bundle ships", () => {
        assertOneProblem(commandProblemsFor({ needs: ["needs: clone"] }), "needs", /clone/, COMMAND_FILE);
        const body = 'Run `node "${CLAUDE_PLUGIN_ROOT}/bin/alpha-report.mjs"` first.';
        assert.deepEqual(commandProblemsFor({}, body, ["alpha-report.mjs"]), []);
        assertOneProblem(commandProblemsFor({ needs: ["needs: clone"] }, body, ["alpha-report.mjs"]), "needs", /clone/, COMMAND_FILE);
        // A script the body names without running it asks for nothing.
        assert.deepEqual(commandProblemsFor({}, "The logger bin/observe.mjs writes each call."), []);
    });
    it("refuses needs: mcp when the body names no ci_ tool", () => {
        assertOneProblem(commandProblemsFor({ needs: ["needs: mcp"] }), "needs", /ci_/, COMMAND_FILE);
        assert.deepEqual(commandProblemsFor({ needs: ["needs: mcp"] }, "Call the `ci_alpha` tool and print its text."), []);
        // A command may name a tool without being marked: the flag is a person's call.
        assert.deepEqual(commandProblemsFor({}, "If the `ci_alpha` tool is there, call it."), []);
    });
    it("reports a law key that is not one digit from 1 to 7, or several joined by ' + '", () => {
        for (const law of ["8", "5+7", "5 + 8", "all", "5, 7"]) {
            assertOneProblem(commandProblemsFor({ law: [`law: "${law}"`] }), "law", /1 to 7/, COMMAND_FILE);
        }
    });
    it("reports a law key that names one Law twice", () => {
        for (const law of ["5 + 5", "2 + 7 + 2"]) {
            const problems = commandProblemsFor({ law: [`law: "${law}"`] });
            assertOneProblem(problems, "law", /twice/, COMMAND_FILE);
            assert.ok(problems[0].includes(`"${law}"`), problems[0]);
        }
    });
    it("asks for needs: clone when node takes flags before the path of the bin script", () => {
        for (const body of [
            "Run `node --no-warnings bin/alpha-report.mjs` first.",
            "Run it:\n\n```bash\nnode --no-warnings --enable-source-maps bin/alpha-report.mjs --all\n```",
            'Run `node --no-warnings "${CLAUDE_PLUGIN_ROOT}/bin/alpha-report.mjs"` first.',
        ]) {
            const problems = commandProblemsFor({}, body);
            assertOneProblem(problems, "needs", /clone/, COMMAND_FILE);
            assert.ok(problems[0].includes("bin/alpha-report.mjs"), problems[0]);
            assert.deepEqual(commandProblemsFor({ needs: ["needs: clone"] }, body), [], body);
            assert.deepEqual(commandProblemsFor({}, body, ["alpha-report.mjs"]), [], body);
        }
    });
    it("reports a key that is a near miss of a known key, and names the key it probably meant", () => {
        // An optional key that is misspelt is read by nothing, so the list and the matrix print as if it were absent.
        assertOneProblem(commandProblemsFor({ needs: ["Needs: mcp"] }, "Call the `ci_alpha` tool."), "Needs", /`needs`/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ law: ['laws: "5"'] }), "laws", /`law`/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ hint: ['argument_hint: "[topic]"'] }), "argument_hint", /`argument-hint`/, COMMAND_FILE);
        // A required key that is misspelt is also reported as missing.
        for (const [lines, key, meant] of [
            [["sumary: >-", "  Do one thing and print the result"], "sumary", "summary"],
            [["grup: planning"], "grup", "group"],
        ]) {
            const problems = commandProblemsFor({ [meant]: [...lines] });
            assert.equal(problems.length, 2, JSON.stringify(problems));
            assertOneProblem(problems.filter((line) => line.includes(`\`${key}\``)), key, new RegExp(`\`${meant}\``), COMMAND_FILE);
            assertOneProblem(problems.filter((line) => !line.includes(`\`${key}\``)), meant, /missing/, COMMAND_FILE);
        }
        // A key of another agent's loader, and a skill key that is no command key, are no near miss.
        for (const line of ["allowed-tools: Read", "model: inherit", "tier: core", "origin: continuous-improvement"]) {
            assert.deepEqual(commandProblemsFor({ extra: [line] }), [], line);
        }
    });
    it("reports a name that is not the file name, a file with no name, and a file name the installer refuses", () => {
        assertOneProblem(commandProblemsFor({ name: ["name: beta"] }), "name", /is "beta"\. Write `name: alpha`/, COMMAND_FILE);
        assertOneProblem(commandProblemsFor({ name: null }), "name", /is missing\. Write `name: alpha`/, COMMAND_FILE);
        const root = setupCommandRepo({ goal_check: commandText("goal_check") });
        try {
            assertOneProblem(validateCommands(loadCommands(root), root), "name", /lowercase letters, digits and single hyphens, at most 64 characters\. Rename the file/, "commands/goal_check.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reports every problem of every command, each on its own line", () => {
        const root = setupCommandRepo({
            alpha: commandText("alpha", { summary: null, group: ["group: misc"] }),
            beta: commandText("beta", { needs: ["needs: mcp"] }),
        });
        try {
            const problems = validateCommands(loadCommands(root), root);
            assert.equal(problems.filter((line) => line.startsWith("commands/alpha.md: ")).length, 2, JSON.stringify(problems));
            assert.equal(problems.filter((line) => line.startsWith("commands/beta.md: ")).length, 1, JSON.stringify(problems));
            assert.equal(problems.length, 3);
            assert.ok(problems.every((line) => !line.includes("\n")));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("catalog: notForOf", () => {
    it("returns the sentence that starts with Not for, up to its first full stop before a space or the end", () => {
        assert.equal(notForOf("Does a thing. Use when a plan looks timid. Not for small edits. Guidance for Law 2 (Plan Is Sacred)."), "Not for small edits.");
        assert.equal(notForOf("Does a thing. Not for merging (use ship), force pushes or deploys."), "Not for merging (use ship), force pushes or deploys.");
        assert.equal(notForOf("Does a thing. Not for task_plan.md edits. More."), "Not for task_plan.md edits.");
    });
    it("returns an empty string when there is no such sentence", () => {
        assert.equal(notForOf("Does a thing. Use when a plan looks timid."), "");
        assert.equal(notForOf(undefined), "");
    });
});
describe("catalog: deriveCatalogCounts", () => {
    it("counts the live repo as a directory listing and the raw frontmatter lines do", () => {
        // Counted here without loadSkills, loadCommands or deriveCatalogCounts: directory
        // listings for the files, and a regex on each skill file's raw `tier:` line for
        // the spine. The run on 402f5a5 gave 22 skills, 26 commands, 33 names, 15
        // shared, 11 command-only, 48 files, a spine of 9, 3 agents and 18,121
        // characters. No number is written here, so adding a skill changes no test.
        const skillNames = LIVE_SKILL_FILES.map((file) => file === "SKILL.md" ? "continuous-improvement" : file.slice("skills/".length, -".md".length));
        const names = new Set([...skillNames, ...LIVE_COMMAND_NAMES]);
        const shared = LIVE_COMMAND_NAMES.filter((name) => skillNames.includes(name));
        const files = [...LIVE_SKILL_FILES, ...LIVE_COMMAND_NAMES.map((name) => `commands/${name}.md`)];
        const spine = LIVE_SKILL_FILES.filter((file) => {
            const tier = /^tier:[ \t]*["']?([A-Za-z0-9-]+)["']?[ \t]*$/m.exec(readFileSync(join(REPO_ROOT, file), "utf8"))?.[1];
            return tier === "core" || tier === "featured" || tier === "1";
        });
        const agents = readdirSync(join(REPO_ROOT, "agents")).filter((file) => file.endsWith(".md") && file !== "README.md");
        const listingChars = files.reduce((sum, file) => {
            const fields = parseFrontmatterFields(readFileSync(join(REPO_ROOT, file), "utf8"));
            return sum + (fields.name ?? "").length + (fields.description ?? "").length;
        }, 0);
        assert.ok(shared.length > 0 && shared.length < LIVE_COMMAND_NAMES.length, "the listing found no shared or no command-only name");
        assert.ok(spine.length > 2 && agents.length > 0 && listingChars > 1000, "a count came out empty");
        assert.deepEqual(deriveCatalogCounts(loadSkills(REPO_ROOT), loadCommands(REPO_ROOT), REPO_ROOT), {
            skills: LIVE_SKILL_FILES.length,
            commands: LIVE_COMMAND_NAMES.length,
            names: names.size,
            shared: shared.length,
            commandOnly: LIVE_COMMAND_NAMES.length - shared.length,
            files: files.length,
            spine: spine.length,
            agents: agents.length,
            listingChars,
        });
    });
    it("counts a fixture: names once, the spine by tier, agents without the README, and the name and description characters", () => {
        const alphaDescription = "Has the agent do one thing. Use when the thing needs doing.";
        const root = setupRepo({
            alpha: skillText("alpha", { description: [`description: "${alphaDescription}"`] }),
            beta: skillText("beta", { tier: ['tier: "1"'] }),
            gamma: skillText("gamma", { tier: ["tier: featured"] }),
        });
        try {
            mkdirSync(join(root, "commands"), { recursive: true });
            mkdirSync(join(root, "agents"), { recursive: true });
            writeFileSync(join(root, "commands", "alpha.md"), commandText("alpha"));
            writeFileSync(join(root, "commands", "delta.md"), commandText("delta", { description: ["description: >-", "  Prints one", "  thing."] }));
            writeFileSync(join(root, "commands", "README.md"), "# Commands\n");
            writeFileSync(join(root, "agents", "reviewer.md"), "---\nname: reviewer\ndescription: Reviews.\n---\n");
            writeFileSync(join(root, "agents", "README.md"), "# Agents\n");
            writeFileSync(join(root, "agents", "notes.txt"), "not an agent\n");
            const characters = "continuous-improvement".length + GOOD_DESCRIPTION.length + // SKILL.md
                "alpha".length + alphaDescription.length +
                "beta".length + GOOD_DESCRIPTION.length +
                "gamma".length + GOOD_DESCRIPTION.length +
                "alpha".length + GOOD_COMMAND_DESCRIPTION.length + // commands/alpha.md
                "delta".length + "Prints one thing.".length; // a folded block counts as the one line it reads as
            assert.deepEqual(deriveCatalogCounts(loadSkills(root), loadCommands(root), root), {
                skills: 4,
                commands: 2,
                names: 5,
                shared: 1,
                commandOnly: 1,
                files: 6,
                spine: 3,
                agents: 1,
                listingChars: characters,
            });
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("counts no agent in a repo with no agents folder", () => {
        const root = setupRepo({});
        try {
            const counts = deriveCatalogCounts(loadSkills(root), loadCommands(root), root);
            assert.equal(counts.agents, 0);
            assert.equal(counts.skills, 1);
            assert.equal(counts.commands, 0);
            assert.equal(counts.spine, 1);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
