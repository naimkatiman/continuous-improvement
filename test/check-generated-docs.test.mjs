import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BLOCKS, PINS, checkGeneratedDocs, endMarker, startMarker, writeGeneratedDocs } from "../bin/check-generated-docs.mjs";
import { renderSkillCatalogHtml, toCatalogSkills } from "../lib/skill-catalog.mjs";
import { parseFrontmatterFields, renderBundledSkillsReadme } from "../lib/skill-tiers.mjs";
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECKER = join(REPO_ROOT, "bin", "check-generated-docs.mjs");
/**
 * The skill files of the live repo, counted here without the code under test:
 * every skills/<name>.md plus the root SKILL.md. Adding a skill file changes
 * the number the OK line must print, and no test.
 */
const LIVE_SKILL_COUNT = readdirSync(join(REPO_ROOT, "skills")).filter((file) => file.endsWith(".md") && file !== "README.md").length + 1;
/** The command files of the live repo, counted the same way: every commands/<name>.md except the README. */
const LIVE_COMMAND_COUNT = readdirSync(join(REPO_ROOT, "commands")).filter((file) => file.endsWith(".md") && file !== "README.md").length;
const SKILLS_DOC = "docs/skills.md";
const TIERS_DOC = "skills/README.md";
const COMMANDS_DOC = "docs/commands.md";
const MATRIX_DOC = "CONTRIBUTING.md";
const ROUTING_DOC = "evals/README.md";
const USE_CASES_DOC = "docs/skill-use-cases.md";
const USING_DOC = "docs/using-this-plugin.md";
const CLAUDE_DOC = "docs/claude-code.md";
const LANDING_DOC = "docs/landing/index.html";
const README_DOC = "README.md";
/** The recorded runs the README pictures are drawn from. The pin of README.md is read from it. */
const CAPTURE_FILE = "demo/captures/demos.json";
/** The two files `npm run build` writes whole, which the check compares and --write leaves alone. */
const CATALOG_PAGE = "docs/skill-catalog.html";
const BUNDLE_README = "plugins/continuous-improvement/skills/README.md";
const buildLine = (file) => `${file}: differs from its render. Run: npm run build`;
/**
 * The marker lines, written out here so a reworded marker in the code fails a
 * test. Each names what its block is written from and what a person edits to
 * change it, which is a skill file for some blocks and a case file or a
 * hand-written row for others.
 */
const NOTE_SKILL_FILES = "(written by npm run fix:counts from the skill files; edit the frontmatter of a skill file, not this block)";
const MARKER_NOTES = {
    "skills-by-tier": NOTE_SKILL_FILES,
    "skills-full": NOTE_SKILL_FILES,
    "tier-featured": NOTE_SKILL_FILES,
    "tier-1": NOTE_SKILL_FILES,
    "tier-2": NOTE_SKILL_FILES,
    "tier-companion": NOTE_SKILL_FILES,
    "command-list": "(written by npm run fix:counts from the command files; edit the frontmatter of a command file, not this block)",
    "law-matrix": "(written by npm run fix:counts from the Law tags of the skill and command files, with the last column from LAW_CODE in src/lib/catalog-render.mts; edit those, not this block)",
    "routing-stats": "(written by npm run fix:counts from a run of the routing eval; edit a skill description or a case file under evals/cases/, not this block)",
    "spine-unplaced": "(written by npm run fix:counts for each core, featured or tier-1 skill with no hand-written row above it in this section; write that row or edit the frontmatter of the skill file, not this block)",
    "use-cases-unplaced": "(written by npm run fix:counts for each skill with no hand-written row above it in this section; write that row or edit the description in the skill file, not this block)",
};
function startOf(id) {
    const note = MARKER_NOTES[id];
    assert.ok(note, `no marker note written out for the block ${id}`);
    return `<!-- generated:${id}:start ${note} -->`;
}
const endOf = (id) => `<!-- generated:${id}:end -->`;
/** The generated blocks each doc holds, in the order they appear. */
const BLOCK_IDS = {
    [SKILLS_DOC]: ["skills-by-tier", "skills-full"],
    [TIERS_DOC]: ["tier-featured", "tier-1", "tier-2", "tier-companion"],
    [COMMANDS_DOC]: ["command-list"],
    [MATRIX_DOC]: ["law-matrix"],
    [ROUTING_DOC]: ["routing-stats"],
    [USE_CASES_DOC]: ["spine-unplaced", "use-cases-unplaced"],
};
/** A character total as docs/claude-code.md words it: to the nearest hundred, with a thousands comma. */
const aboutChars = (chars) => (Math.round(chars / 100) * 100).toLocaleString("en-US");
/**
 * Every pinned count, written out here so a reworded pin in the code fails a
 * test: the doc, and the whole string it states for the counts given. The pin
 * of docs/skills.md is the whole of "N skills and M slash commands": a stale N
 * there passed while only the command half was pinned, because
 * check-skill-count-prose asks a file to state the total once and other
 * sentences of that file do. The pin of README.md is the one count that comes
 * from the capture, not the catalog.
 */
const PIN_TEXTS = {
    [SKILLS_DOC]: [
        (c) => `${c.skills} skills and ${c.commands} slash commands`,
        (c) => `${c.commandOnly} commands without a same-name skill`,
    ],
    [COMMANDS_DOC]: [(c) => `${c.commandOnly} commands without a same-name skill`],
    [USE_CASES_DOC]: [(c) => `${c.spine} skills are the minimum set`, (c) => `${c.spine}-skill spine`],
    [USING_DOC]: [(c) => `${c.skills} skills and ${c.commands} slash commands`],
    [CLAUDE_DOC]: [
        (c) => `| Skills / commands | ${c.skills} / ${c.commands} |`,
        (c) => `adds ${c.names} names to the listing`,
        (c) => `${c.skills} skills and ${c.commands} commands, ${c.shared} of which share a name`,
        (c) => `about ${aboutChars(c.listingChars)} characters of names and descriptions`,
        (c) => `frontmatter of the ${c.files} files`,
    ],
    [LANDING_DOC]: [
        (c) => `${c.skills} skills, ${c.commands} commands, ${c.agents} agents`,
        (c) => `listing:</b> ${c.names} names`,
    ],
    [README_DOC]: [(c) => `${c.dryRunSkills} skills it would write`],
};
const PIN_COUNT = Object.values(PIN_TEXTS).reduce((sum, texts) => sum + texts.length, 0);
/** Every doc the check reads a block or a pinned count in: the docs with a block first. */
const DOCS = [...new Set([...Object.keys(BLOCK_IDS), ...Object.keys(PIN_TEXTS)])];
/** The start markers in the live docs, counted here without the code under test. */
const LIVE_BLOCK_COUNT = Object.keys(BLOCK_IDS)
    .map((doc) => readFileSync(join(REPO_ROOT, doc), "utf8").match(/^<!-- generated:[a-z0-9-]+:start /gm)?.length ?? 0)
    .reduce((sum, n) => sum + n, 0);
const okLine = (skills, commands, blocks) => `OK generated-docs: ${skills} skills and ${commands} commands carry the text their rows print. The ${blocks} generated blocks, the ${PIN_COUNT} pinned counts and the 2 build outputs match them.\n`;
const LIVE_OK_LINE = okLine(LIVE_SKILL_COUNT, LIVE_COMMAND_COUNT, LIVE_BLOCK_COUNT);
const DESCRIPTION = "Has the agent do one thing. Use when the thing needs doing. Guidance for Law 4 (Verify Before Reporting).";
const COMMAND_DESCRIPTION = "Prints one thing on request.";
/** What the fixture of setupRepo counts to: the core skill, alpha, the command beta and one agent. */
const FIXTURE_COUNTS = {
    skills: 2,
    commands: 1,
    names: 3,
    shared: 0,
    commandOnly: 1,
    files: 3,
    spine: 1,
    agents: 1,
    listingChars: "continuous-improvement".length + "alpha".length + 2 * DESCRIPTION.length + "beta".length + COMMAND_DESCRIPTION.length,
    dryRunSkills: 2,
};
function skillText(name, tier, keys) {
    return [
        "---",
        `name: ${name}`,
        `tier: ${tier}`,
        `description: "${DESCRIPTION}"`,
        ...keys,
        "---",
        "",
        `# ${name}`,
        "",
    ].join("\n");
}
const SUMMARY = ["summary: >-", "  Do one thing and report it"];
const DOES = ["does: >-", "  Do one thing, check it, and report what the check printed"];
/** The sentence of a fixture doc that states one pinned count. */
const pinSentence = (text) => `A hand-written sentence states ${text} here.`;
/**
 * A doc with one empty marker pair per block, hand-written text around each,
 * and after them one sentence per pinned count the doc states, with the
 * numbers of the fixture.
 */
function emptyDoc(doc) {
    const lines = [`# ${doc}`, "", "Hand-written text above.", ""];
    for (const id of BLOCK_IDS[doc] ?? [])
        lines.push(startOf(id), endOf(id), "", `Hand-written text after ${id}.`, "");
    for (const text of PIN_TEXTS[doc] ?? [])
        lines.push(pinSentence(text(FIXTURE_COUNTS)), "");
    return lines.join("\n");
}
function commandText(name, keys) {
    return [
        "---",
        `name: ${name}`,
        `description: "${COMMAND_DESCRIPTION}"`,
        ...keys,
        "---",
        "",
        `# /${name}`,
        "",
        "Print the thing.",
        "",
    ].join("\n");
}
const COMMAND_SUMMARY = ["summary: >-", "  Print one thing"];
const COMMAND_GROUP = ["group: reference"];
const VALID_COMMAND_KEYS = [...COMMAND_SUMMARY, ...COMMAND_GROUP];
/** A routing case file: three prompts the skill should answer and two that belong to the owner named. */
function caseFileText(skill, owner) {
    return `${JSON.stringify({
        skill,
        positive: [1, 2, 3].map((n) => ({ prompt: `do the ${skill} thing, request ${n}` })),
        negative: [1, 2].map((n) => ({ prompt: `leave the ${skill} thing alone, request ${n}`, owner })),
    }, null, 2)}\n`;
}
/**
 * A capture that holds what the check reads from it: the line of the
 * installer's dry run that states how many skills it would write. Null gives
 * a dry run that prints no such line.
 */
function captureText(skills) {
    const stdout = skills === null ? "Dry run: nothing was written.\n" : `  · would write ${skills} skills to ~/project/.gemini/skills (gemini)\n\nDry run: nothing was written.\n`;
    return `${JSON.stringify({ demos: [{ id: "install-dry-run", title: "Installer dry run", how: "A fixture.", steps: [{ label: "dry run", run: "install --dry-run", exit: 0, stdout, stderr: "" }] }] }, null, 2)}\n`;
}
/** The fixture's two skills as the build lists them: the core skill first. */
const FIXTURE_METAS = [
    { name: "continuous-improvement", tier: "core", description: DESCRIPTION },
    { name: "alpha", tier: "2", description: DESCRIPTION },
];
/**
 * A repo with a valid core skill, one skill, alpha, built from the keys
 * given, one command, beta, built from the command keys given, one agent, a
 * routing case file per skill, the two files the build writes whole, a
 * capture whose dry run would write both skills, and the docs with their
 * marker pairs and pinned counts. The blocks are written when
 * every key is there; otherwise they stay empty.
 */
function setupRepo(alphaKeys, betaKeys = VALID_COMMAND_KEYS) {
    const root = mkdtempSync(join(tmpdir(), "generated-docs-"));
    for (const dir of ["skills", "commands", "agents", "docs/landing", "evals/cases", dirname(BUNDLE_README), dirname(CAPTURE_FILE)]) {
        mkdirSync(join(root, dir), { recursive: true });
    }
    writeFileSync(join(root, "SKILL.md"), skillText("continuous-improvement", "core", [...SUMMARY, ...DOES]));
    writeFileSync(join(root, "skills", "alpha.md"), skillText("alpha", '"2"', alphaKeys));
    writeFileSync(join(root, "commands", "beta.md"), commandText("beta", betaKeys));
    writeFileSync(join(root, "agents", "helper.md"), "---\nname: helper\ndescription: Helps.\n---\n");
    writeFileSync(join(root, "agents", "README.md"), "# Agents\n");
    writeFileSync(join(root, "evals", "cases", "continuous-improvement.json"), caseFileText("continuous-improvement", "alpha"));
    writeFileSync(join(root, "evals", "cases", "alpha.json"), caseFileText("alpha", "continuous-improvement"));
    writeFileSync(join(root, CATALOG_PAGE), renderSkillCatalogHtml(toCatalogSkills(FIXTURE_METAS, new Set(["beta"]))));
    writeFileSync(join(root, BUNDLE_README), renderBundledSkillsReadme(FIXTURE_METAS));
    writeFileSync(join(root, CAPTURE_FILE), captureText(FIXTURE_COUNTS.dryRunSkills));
    for (const doc of DOCS)
        writeFileSync(join(root, doc), emptyDoc(doc));
    writeGeneratedDocs(root);
    return root;
}
const VALID_KEYS = [...SUMMARY, ...DOES];
function readDoc(root, doc) {
    return readFileSync(join(root, doc), "utf8");
}
/** Rewrite one doc of a fixture by hand. Fails the test when the edit changes nothing. */
function editDoc(root, doc, edit) {
    const before = readDoc(root, doc);
    const after = edit(before);
    assert.notEqual(after, before, `the edit of ${doc} changed nothing`);
    writeFileSync(join(root, doc), after);
}
/** The rows the fixture's two skills must print, written out by hand. */
const SHORT_ROW_ALPHA = "| 2 | `alpha` | Do one thing and report it | Prose |";
const FULL_ROW_ALPHA = "| 2 | [`alpha`](../skills/alpha.md) | 2 | 4 | Do one thing, check it, and report what the check printed | Prose |";
const TIER_ROW_ALPHA = "| [`alpha`](alpha.md) | Do one thing, check it, and report what the check printed | The thing needs doing | Law 4 (Verify Before Reporting) |";
function run(args, cwd) {
    const result = spawnSync(process.execPath, [CHECKER, ...args], { encoding: "utf8", cwd });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
describe("check-generated-docs: checkGeneratedDocs", () => {
    it("finds no problem in the live repo", () => {
        assert.deepEqual(checkGeneratedDocs(REPO_ROOT), []);
    });
    it("finds no problem in a fixture whose skills carry every key", () => {
        const root = setupRepo([...SUMMARY, ...DOES]);
        try {
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("names the file and the key when a skill lacks does", () => {
        const root = setupRepo(SUMMARY);
        try {
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith("skills/alpha.md: "));
            assert.ok(problems[0].includes("`does`"));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-generated-docs: CLI", () => {
    it("exits 0 on the live repo and prints an OK line with the skill count", () => {
        const result = run([]);
        assert.equal(result.status, 0, result.stderr);
        assert.ok(LIVE_SKILL_COUNT > 1, "the listing found no file under skills/");
        assert.equal(result.stdout, LIVE_OK_LINE);
        assert.equal(result.stderr, "");
    });
    it("defaults to the repository the script is in, whatever the working directory", () => {
        const elsewhere = mkdtempSync(join(tmpdir(), "generated-docs-cwd-"));
        try {
            const result = run([], elsewhere);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(result.stdout, LIVE_OK_LINE);
        }
        finally {
            rmSync(elsewhere, { recursive: true, force: true });
        }
    });
    it("exits 0 on a fixture repo given as the argument", () => {
        const root = setupRepo([...SUMMARY, ...DOES]);
        try {
            const result = run([root]);
            assert.equal(result.status, 0, result.stderr);
            assert.match(result.stdout, /^OK generated-docs: 2 skills/);
            assert.equal(result.stdout, okLine(2, 1, 11));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("exits 1 when a skill lacks does, names the file and the key, and ends with the fix command", () => {
        const root = setupRepo(SUMMARY);
        try {
            const result = run([root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            assert.match(result.stderr, /^FAIL generated-docs: 1 problem/);
            const problemLine = result.stderr.split("\n").find((line) => line.includes("skills/alpha.md"));
            assert.ok(problemLine, `no line names skills/alpha.md:\n${result.stderr}`);
            assert.ok(problemLine.includes("`does`"), problemLine);
            const lines = result.stderr.trimEnd().split("\n");
            assert.ok(lines[lines.length - 1].endsWith("npm run fix:counts"), lines[lines.length - 1]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
/** The closing lines of a failing run, written out here so a reworded line in the code fails a test. */
const KEY_FIX_LINE = "Fix: a frontmatter key named above is corrected by hand, in the skill or command file its line starts with.";
const CASE_FIX_LINE = "Fix: a case file named above is written or corrected by hand. evals/README.md has the format.";
const notRepairedLine = (kinds) => `npm run fix:counts does not repair ${kinds}, and it writes nothing while one is wrong. Fix what is named above first, then write the blocks and counts with: npm run fix:counts`;
const WRITTEN_AGAIN_LINE = "A block, a count or a build output that differs from the skill and command files is written again by: npm run fix:counts";
/** The lines of stderr below the last empty line: what the run says fixes the problems it listed. */
function closingLines(stderr) {
    const lines = stderr.trimEnd().split("\n");
    return lines.slice(lines.lastIndexOf("") + 1);
}
describe("check-generated-docs: the closing lines say what fixes the problems listed", () => {
    it("a frontmatter key alone: the key is corrected by hand, and the command is named as the step after it", () => {
        const root = setupRepo(SUMMARY);
        try {
            const result = run([root]);
            assert.equal(result.status, 1);
            assert.deepEqual(closingLines(result.stderr), [KEY_FIX_LINE, notRepairedLine("a frontmatter key")]);
            assert.ok(!result.stderr.includes("case file"), result.stderr);
            assert.deepEqual(closingLines(run(["--write", root]).stderr), [KEY_FIX_LINE, notRepairedLine("a frontmatter key")]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a case file alone: the case file is written by hand, and no line speaks of a frontmatter key", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            rmSync(join(root, "evals", "cases", "alpha.json"));
            const result = run([root]);
            assert.equal(result.status, 1);
            assert.deepEqual(closingLines(result.stderr), [CASE_FIX_LINE, notRepairedLine("a case file")]);
            assert.ok(!result.stderr.includes("frontmatter key"), result.stderr);
            assert.ok(!result.stderr.includes("edited by hand in that file"), result.stderr);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a key and a case file: one line each, and the last line names both", () => {
        const root = setupRepo(SUMMARY);
        try {
            rmSync(join(root, "evals", "cases", "alpha.json"));
            const result = run([root]);
            assert.equal(result.status, 1);
            assert.deepEqual(closingLines(result.stderr), [KEY_FIX_LINE, CASE_FIX_LINE, notRepairedLine("a frontmatter key or a case file")]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a doc that lost a marker pair, and a capture that is gone, are named in the last line too", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, TIERS_DOC, (text) => text.replace(`${endOf("tier-2")}\n`, ""));
            const lost = closingLines(run([root]).stderr);
            assert.equal(lost.length, 2, JSON.stringify(lost));
            assert.ok(lost[0].startsWith("Fix: a missing doc or marker pair named above is put back by hand."), lost[0]);
            assert.equal(lost[1], notRepairedLine("a doc that lost a marker pair or a count phrase"));
            rmSync(join(root, CAPTURE_FILE));
            const both = closingLines(run([root]).stderr);
            assert.equal(both[both.length - 1], notRepairedLine("the capture or a doc that lost a marker pair or a count phrase"));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("only a stale block: one line, which names the command as the fix and no hand work", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, SKILLS_DOC, (text) => text.replace(`${SHORT_ROW_ALPHA}\n`, ""));
            const result = run([root]);
            assert.equal(result.status, 1);
            assert.deepEqual(closingLines(result.stderr), [WRITTEN_AGAIN_LINE]);
            assert.ok(!result.stderr.includes("Fix:"), result.stderr);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-generated-docs: the generated blocks", () => {
    it("the marker of each block names what the block is written from and what to edit", () => {
        assert.deepEqual(BLOCKS.map((block) => block.id).sort(), Object.keys(MARKER_NOTES).sort());
        for (const block of BLOCKS) {
            assert.equal(startMarker(block.id), startOf(block.id));
            assert.equal(endMarker(block.id), endOf(block.id));
            // A marker is one HTML comment on one line.
            assert.doesNotMatch(MARKER_NOTES[block.id], /--|>|\n/, block.id);
        }
        // The routing numbers come from the case files, and the unplaced rows go away when a row is written by hand.
        assert.match(MARKER_NOTES["routing-stats"], /a case file under evals\/cases\//);
        for (const id of ["spine-unplaced", "use-cases-unplaced"])
            assert.match(MARKER_NOTES[id], /write that row/, id);
        for (const id of ["routing-stats", "spine-unplaced", "use-cases-unplaced"]) {
            assert.ok(!MARKER_NOTES[id].includes("edit the frontmatter, not this block"), id);
        }
    });
    it("the live docs hold one marker pair per block", () => {
        for (const [doc, ids] of Object.entries(BLOCK_IDS)) {
            const text = readDoc(REPO_ROOT, doc);
            for (const id of ids) {
                assert.equal(text.split(startOf(id)).length - 1, 1, `${doc}: ${startOf(id)}`);
                assert.equal(text.split(endOf(id)).length - 1, 1, `${doc}: ${endOf(id)}`);
            }
        }
        assert.equal(LIVE_BLOCK_COUNT, 11);
    });
    it("writes the fixture's command into the command list and the matrix, and leaves the text around them", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const commandsDoc = readDoc(root, COMMANDS_DOC);
            assert.ok(commandsDoc.includes(`${startOf("command-list")}\n\`\`\`\nReference and setup\n/beta  Print one thing\n\`\`\`\n${endOf("command-list")}\n`), commandsDoc);
            const matrixDoc = readDoc(root, MATRIX_DOC);
            assert.ok(matrixDoc.includes(`${startOf("law-matrix")}\n| Law | Guidance the agent reads (skills, \`/commands\`) | Code that runs |\n`), matrixDoc);
            assert.ok(matrixDoc.includes("| **Law 4, Verify Before Reporting** | `continuous-improvement`, `alpha` | "), matrixDoc);
            assert.ok(matrixDoc.includes(`no row lists it: \`/beta\`.\n${endOf("law-matrix")}\n`), matrixDoc);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a command line edited by hand fails the check, which names the file and the block", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, COMMANDS_DOC, (text) => text.replace("/beta  Print one thing", "/beta  Print two things"));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${COMMANDS_DOC}: the `), problems[0]);
            assert.ok(problems[0].includes("differs from the command files"), problems[0]);
            assert.ok(problems[0].includes("generated:command-list"), problems[0]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a matrix row edited by hand fails the check, which names the file and the block", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, MATRIX_DOC, (text) => text.replace("`continuous-improvement`, `alpha`", "`alpha`"));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${MATRIX_DOC}: the `), problems[0]);
            assert.ok(problems[0].includes("differs from the skill and command files"), problems[0]);
            assert.ok(problems[0].includes("generated:law-matrix"), problems[0]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes the rows of the fixture's skills into the blocks, and leaves the text around them", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const skillsDoc = readDoc(root, SKILLS_DOC);
            assert.ok(skillsDoc.includes(`${startOf("skills-by-tier")}\n| Tier | Skill | What it describes | Backed by |\n`), skillsDoc);
            assert.ok(skillsDoc.includes(`${SHORT_ROW_ALPHA}\n${endOf("skills-by-tier")}\n`), skillsDoc);
            assert.ok(skillsDoc.includes(`${FULL_ROW_ALPHA}\n${endOf("skills-full")}\n`), skillsDoc);
            const tiersDoc = readDoc(root, TIERS_DOC);
            assert.ok(tiersDoc.includes(`${TIER_ROW_ALPHA}\n${endOf("tier-2")}\n`), tiersDoc);
            assert.ok(!tiersDoc.includes("continuous-improvement"), "the core skill has no tier table");
            for (const doc of Object.keys(BLOCK_IDS)) {
                const text = readDoc(root, doc);
                assert.ok(text.startsWith(`# ${doc}\n\nHand-written text above.\n\n`), doc);
                for (const id of BLOCK_IDS[doc])
                    assert.ok(text.includes(`${endOf(id)}\n\nHand-written text after ${id}.\n`), id);
            }
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a row edited by hand fails the check, which names the file and the block and no other block", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, SKILLS_DOC, (text) => text.replace(SHORT_ROW_ALPHA, SHORT_ROW_ALPHA.replace("report it", "edited by hand")));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${SKILLS_DOC}: the `), problems[0]);
            assert.ok(problems[0].includes("differs from the skill files"), problems[0]);
            assert.ok(problems[0].includes("generated:skills-by-tier"), problems[0]);
            const result = run([root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            const lines = result.stderr.trimEnd().split("\n");
            assert.ok(lines.some((line) => line.includes(SKILLS_DOC) && line.includes("generated:skills-by-tier")), result.stderr);
            assert.ok(!result.stderr.includes("generated:skills-full"), result.stderr);
            assert.ok(!result.stderr.includes(TIERS_DOC), result.stderr);
            assert.ok(lines[lines.length - 1].endsWith("npm run fix:counts"), lines[lines.length - 1]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a deleted row fails the check", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, TIERS_DOC, (text) => text.replace(`${TIER_ROW_ALPHA}\n`, ""));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${TIERS_DOC}: the `), problems[0]);
            assert.ok(problems[0].includes("generated:tier-2"), problems[0]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a skill whose text changed fails the check until the block is written again", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "skills", "alpha.md"), skillText("alpha", '"2"', ["summary: >-", "  Do one thing and report it twice", ...DOES]));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].includes("generated:skills-by-tier"), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [SKILLS_DOC], problems: [] });
            assert.ok(readDoc(root, SKILLS_DOC).includes("| 2 | `alpha` | Do one thing and report it twice | Prose |"));
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a doc with no marker pair for a block fails with the markers it needs", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, SKILLS_DOC, (text) => text.replace(`${startOf("skills-full")}\n`, ""));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${SKILLS_DOC}: needs exactly one `), problems[0]);
            assert.ok(problems[0].endsWith(" marker pair"), problems[0]);
            assert.ok(problems[0].includes(startOf("skills-full")), problems[0]);
            assert.ok(problems[0].includes(endOf("skills-full")), problems[0]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a doc with two marker pairs for a block fails the same way", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, TIERS_DOC, (text) => `${text}\n${startOf("tier-1")}\n${endOf("tier-1")}\n`);
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${TIERS_DOC}: needs exactly one `), problems[0]);
            assert.ok(problems[0].includes(startOf("tier-1")), problems[0]);
            assert.ok(problems[0].endsWith(" marker pair"), problems[0]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a doc that is not there fails with one line", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            rmSync(join(root, TIERS_DOC));
            assert.deepEqual(checkGeneratedDocs(root), [`${TIERS_DOC}: missing`]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a doc checked out with CRLF line ends passes, and --write leaves it alone", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const crlf = readDoc(root, SKILLS_DOC).replace(/\n/g, "\r\n");
            writeFileSync(join(root, SKILLS_DOC), crlf);
            assert.deepEqual(checkGeneratedDocs(root), []);
            assert.deepEqual(writeGeneratedDocs(root), { written: [], problems: [] });
            assert.equal(readDoc(root, SKILLS_DOC), crlf);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-generated-docs: --write", () => {
    it("rewrites a stale block, names the file it wrote and no other, and the check then passes", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const good = readDoc(root, SKILLS_DOC);
            const tiersBefore = readDoc(root, TIERS_DOC);
            editDoc(root, SKILLS_DOC, (text) => text.replace(`${FULL_ROW_ALPHA}\n`, ""));
            assert.equal(run([root]).status, 1);
            const result = run(["--write", root]);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(result.stdout, `wrote ${SKILLS_DOC}\n${okLine(2, 1, 11)}`);
            assert.equal(readDoc(root, SKILLS_DOC), good);
            assert.equal(readDoc(root, TIERS_DOC), tiersBefore);
            assert.equal(run([root]).status, 0);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a second --write changes no byte and names no file", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, TIERS_DOC, (text) => text.replace(TIER_ROW_ALPHA, "| stale |"));
            assert.equal(run(["--write", root]).status, 0);
            const after = Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc));
            const second = run([root, "--write"]);
            assert.equal(second.status, 0, second.stderr);
            assert.equal(second.stdout, okLine(2, 1, 11));
            assert.deepEqual(Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc)), after);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes nothing and exits 1 when a skill lacks a key, and names the file and the key", () => {
        const root = setupRepo(SUMMARY);
        try {
            const before = Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc));
            assert.deepEqual(before, Object.keys(BLOCK_IDS).map(emptyDoc), "setup wrote no block");
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            const problemLine = result.stderr.split("\n").find((line) => line.includes("skills/alpha.md"));
            assert.ok(problemLine?.includes("`does`"), result.stderr);
            assert.deepEqual(Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc)), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes nothing and exits 1 when a skill's name is not its file name, and names the file and the key", () => {
        // The installer refuses to copy such a skill, so its dry run fails and no recording of it can be drawn.
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "skills", "gamma.md"), skillText("alpha", '"2"', VALID_KEYS));
            writeFileSync(join(root, "evals", "cases", "gamma.json"), caseFileText("gamma", "continuous-improvement"));
            const before = DOCS.map((doc) => readDoc(root, doc));
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            const problemLine = result.stderr.split("\n").find((line) => line.includes("skills/gamma.md"));
            assert.ok(problemLine?.includes('`name` is "alpha". Write `name: gamma`'), result.stderr);
            assert.match(result.stderr, /npm run fix:counts does not repair a frontmatter key, and it writes nothing while one is wrong\./);
            assert.deepEqual(DOCS.map((doc) => readDoc(root, doc)), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes a skill tagged 'Guidance for Law 5' into the Law 5 row when its description also says 'all 7 Laws'", () => {
        // The phrase put the skill in the All 7 row and printed "all 7" as its Law, and nothing failed.
        const root = setupRepo(VALID_KEYS);
        try {
            const skill = join(root, "skills", "alpha.md");
            writeFileSync(skill, readFileSync(skill, "utf8").replace(DESCRIPTION, "Has the agent score a run against all 7 Laws. Use when the thing needs doing. Guidance for Law 5 (Reflect After Every Session)."));
            const { written } = writeGeneratedDocs(root);
            assert.ok(written.includes(MATRIX_DOC) && written.includes(SKILLS_DOC), JSON.stringify(written));
            const rowOf = (start) => readDoc(root, MATRIX_DOC).split("\n").find((line) => line.startsWith(start)) ?? "";
            assert.ok(rowOf("| **Law 5, Reflect After Every Session** |").includes("`alpha`"), rowOf("| **Law 5,"));
            assert.ok(rowOf("| **All 7** |").length > 0, "the matrix has no All 7 row");
            assert.ok(!rowOf("| **All 7** |").includes("`alpha`"), rowOf("| **All 7** |"));
            assert.ok(readDoc(root, SKILLS_DOC).includes(FULL_ROW_ALPHA.replace("| 2 | 4 |", "| 2 | 5 |")), readDoc(root, SKILLS_DOC));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes nothing and exits 1 when a command file has no description, and names the file and the key", () => {
        // The installer refuses the whole package for such a file, so the capture step of fix:counts stopped after the tables were written.
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "commands", "gamma.md"), commandText("gamma", ["summary: >-", "  Print a second thing", "group: reference"]).replace(`description: "${COMMAND_DESCRIPTION}"\n`, ""));
            const before = DOCS.map((doc) => readDoc(root, doc));
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            const problemLine = result.stderr.split("\n").find((line) => line.includes("commands/gamma.md"));
            assert.ok(problemLine?.includes("`description` is missing or empty."), result.stderr);
            assert.match(result.stderr, /npm run fix:counts does not repair a frontmatter key, and it writes nothing while one is wrong\./);
            assert.deepEqual(DOCS.map((doc) => readDoc(root, doc)), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a new command appears in the list and the matrix after --write, and the check fails until then", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "commands", "gamma.md"), commandText("gamma", ["summary: >-", "  Search the log for one thing", "group: memory", "needs: mcp", 'law: "7"']).replace("Print the thing.", "Call the `ci_gamma` tool and print its text."));
            const problems = checkGeneratedDocs(root);
            const fileOf = (line) => line.slice(0, line.indexOf(": "));
            // The two blocks that list commands differ, and so does every count a second command changes.
            assert.deepEqual(problems.filter((line) => line.includes("generated:")).map(fileOf), [COMMANDS_DOC, MATRIX_DOC], JSON.stringify(problems));
            const withGamma = {
                ...FIXTURE_COUNTS,
                commands: 2,
                names: 4,
                commandOnly: 2,
                files: 4,
                listingChars: FIXTURE_COUNTS.listingChars + "gamma".length + COMMAND_DESCRIPTION.length,
            };
            const changed = DOCS.filter((doc) => (PIN_TEXTS[doc] ?? []).some((text) => text(withGamma) !== text(FIXTURE_COUNTS)));
            assert.deepEqual(changed, [SKILLS_DOC, COMMANDS_DOC, USING_DOC, CLAUDE_DOC, LANDING_DOC]);
            assert.deepEqual([...new Set(problems.filter((line) => !line.includes("generated:")).map(fileOf))], changed, JSON.stringify(problems));
            assert.equal(run([root]).status, 1);
            const result = run(["--write", root]);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(result.stdout, `wrote ${SKILLS_DOC}\nwrote ${COMMANDS_DOC}\nwrote ${MATRIX_DOC}\nwrote ${USING_DOC}\nwrote ${CLAUDE_DOC}\nwrote ${LANDING_DOC}\n${okLine(2, 2, 11)}`);
            for (const doc of DOCS) {
                for (const text of PIN_TEXTS[doc] ?? [])
                    assert.ok(readDoc(root, doc).includes(pinSentence(text(withGamma))), `${doc}: ${text(withGamma)}`);
            }
            const commandsDoc = readDoc(root, COMMANDS_DOC);
            assert.ok(commandsDoc.includes(`\`\`\`\nMemory and lessons\n/gamma  Search the log for one thing${" ".repeat(36)}[MCP]\n\nReference and setup\n/beta   Print one thing\n\`\`\`\n`), commandsDoc);
            assert.ok(readDoc(root, MATRIX_DOC).includes("| **Law 7, Learn From Every Session** | `/gamma` | "));
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes nothing and exits 1 when a command lacks summary, and names the file and the key", () => {
        const root = setupRepo(VALID_KEYS, COMMAND_GROUP);
        try {
            const before = Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc));
            assert.deepEqual(before, Object.keys(BLOCK_IDS).map(emptyDoc), "setup wrote no block");
            assert.deepEqual(checkGeneratedDocs(root).length, 1);
            assert.ok(checkGeneratedDocs(root)[0].startsWith("commands/beta.md: "));
            assert.ok(checkGeneratedDocs(root)[0].includes("`summary`"));
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            assert.match(result.stderr, /^FAIL generated-docs: 1 problem/);
            const problemLine = result.stderr.split("\n").find((line) => line.includes("commands/beta.md"));
            assert.ok(problemLine?.includes("`summary`"), result.stderr);
            const lines = result.stderr.trimEnd().split("\n");
            assert.ok(lines[lines.length - 1].endsWith("npm run fix:counts"), lines[lines.length - 1]);
            assert.deepEqual(Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc)), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("writes nothing and exits 1 when one doc lacks a marker pair, even for the doc that has its pairs", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, TIERS_DOC, (text) => text.replace(`${endOf("tier-2")}\n`, ""));
            editDoc(root, SKILLS_DOC, (text) => text.replace(`${SHORT_ROW_ALPHA}\n`, ""));
            const before = Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc));
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            assert.ok(result.stderr.includes(`${TIERS_DOC}: needs exactly one `), result.stderr);
            assert.deepEqual(Object.keys(BLOCK_IDS).map((doc) => readDoc(root, doc)), before);
            assert.deepEqual(writeGeneratedDocs(root).written, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
/** What a doc holds between the marker pair of one block. */
function blockOf(text, id) {
    const start = text.indexOf(startOf(id));
    const end = text.indexOf(endOf(id));
    assert.ok(start !== -1 && end > start, `no marker pair for ${id}`);
    return text.slice(start + startOf(id).length, end).trim();
}
describe("check-generated-docs: the pinned counts", () => {
    it("words every pin as the docs do, with a thousands comma in the character total", () => {
        // The numbers the docs stated when the pins were written.
        const counts = { skills: 22, commands: 26, names: 33, shared: 15, commandOnly: 11, files: 48, spine: 9, agents: 3, listingChars: 18121, dryRunSkills: 22 };
        assert.deepEqual(PINS.map((pin) => `${pin.file}: ${pin.expected(counts)}`).sort(), [
            "README.md: 22 skills it would write",
            "docs/claude-code.md: 22 skills and 26 commands, 15 of which share a name",
            "docs/claude-code.md: about 18,100 characters of names and descriptions",
            "docs/claude-code.md: adds 33 names to the listing",
            "docs/claude-code.md: frontmatter of the 48 files",
            "docs/claude-code.md: | Skills / commands | 22 / 26 |",
            "docs/commands.md: 11 commands without a same-name skill",
            "docs/landing/index.html: 22 skills, 26 commands, 3 agents",
            "docs/landing/index.html: listing:</b> 33 names",
            "docs/skill-use-cases.md: 9 skills are the minimum set",
            "docs/skill-use-cases.md: 9-skill spine",
            "docs/skills.md: 11 commands without a same-name skill",
            "docs/skills.md: 22 skills and 26 slash commands",
            "docs/using-this-plugin.md: 22 skills and 26 slash commands",
        ]);
        assert.equal(PINS.length, PIN_COUNT);
        // Rounded to the nearest hundred, both ways.
        const chars = PINS.find((pin) => pin.expected(counts).includes("characters"));
        assert.ok(chars);
        assert.equal(chars.expected({ ...counts, listingChars: 18150 }), "about 18,200 characters of names and descriptions");
        assert.equal(chars.expected({ ...counts, listingChars: 949 }), "about 900 characters of names and descriptions");
        assert.equal(chars.expected({ ...counts, listingChars: 1234567 }), "about 1,234,600 characters of names and descriptions");
    });
    it("the live docs state every pinned count once or more", () => {
        for (const [doc, texts] of Object.entries(PIN_TEXTS)) {
            const text = readDoc(REPO_ROOT, doc);
            for (const pin of texts) {
                // The words of the pin with any number in place of each number of the fixture.
                const shape = pin(FIXTURE_COUNTS).replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/\d[\d,]*/g, "\\d[\\d,]*");
                assert.match(text, new RegExp(shape), `${doc}: ${pin(FIXTURE_COUNTS)}`);
            }
        }
    });
    it("a stale number fails the check, which names the file, what it states and the exact string it expects", () => {
        for (const doc of Object.keys(PIN_TEXTS)) {
            for (const pin of PIN_TEXTS[doc]) {
                const root = setupRepo(VALID_KEYS);
                try {
                    const good = pin(FIXTURE_COUNTS);
                    // Every number of the pin is replaced by 77, which no count of the fixture is.
                    const stale = good.replace(/\d[\d,]*/g, "77");
                    editDoc(root, doc, (text) => text.replace(pinSentence(good), pinSentence(stale)));
                    const problems = checkGeneratedDocs(root);
                    assert.equal(problems.length, 1, JSON.stringify(problems));
                    assert.ok(problems[0].startsWith(`${doc}: `), problems[0]);
                    assert.ok(problems[0].includes(`"${stale}"`), problems[0]);
                    assert.ok(problems[0].includes(`"${good}"`), problems[0]);
                }
                finally {
                    rmSync(root, { recursive: true, force: true });
                }
            }
        }
    });
    it("the CLI exits 1 on a stale number and ends with the fix command, and --write puts the number back and names the file", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const good = readDoc(root, USING_DOC);
            editDoc(root, USING_DOC, (text) => text.replace("2 skills and 1 slash commands", "2 skills and 7 slash commands"));
            const others = DOCS.filter((doc) => doc !== USING_DOC).map((doc) => readDoc(root, doc));
            const check = run([root]);
            assert.equal(check.status, 1);
            assert.equal(check.stdout, "");
            const line = check.stderr.split("\n").find((entry) => entry.includes(USING_DOC));
            assert.ok(line?.includes('"2 skills and 1 slash commands"'), check.stderr);
            const lines = check.stderr.trimEnd().split("\n");
            assert.ok(lines[lines.length - 1].endsWith("npm run fix:counts"), lines[lines.length - 1]);
            const write = run(["--write", root]);
            assert.equal(write.status, 0, write.stderr);
            assert.equal(write.stdout, `wrote ${USING_DOC}\n${okLine(2, 1, 11)}`);
            assert.equal(readDoc(root, USING_DOC), good);
            assert.deepEqual(DOCS.filter((doc) => doc !== USING_DOC).map((doc) => readDoc(root, doc)), others);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a stale skill total in the 'N skills and M slash commands' of docs/skills.md fails, and --write puts it back", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const good = readDoc(root, SKILLS_DOC);
            // Only the skill half is wrong: the command count beside it is the fixture's.
            editDoc(root, SKILLS_DOC, (text) => text.replace("2 skills and 1 slash commands", "9 skills and 1 slash commands"));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${SKILLS_DOC}: `), problems[0]);
            assert.ok(problems[0].includes('"9 skills and 1 slash commands"'), problems[0]);
            assert.ok(problems[0].includes('"2 skills and 1 slash commands"'), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [SKILLS_DOC], problems: [] });
            assert.equal(readDoc(root, SKILLS_DOC), good);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("rewrites every place that states the one stale value, and nothing else on the line", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, CLAUDE_DOC, (text) => `${text.replace("adds 3 names to the listing", "adds 9 names to the listing")}\nIt adds 9 names to the listing, said twice.\n`);
            assert.deepEqual(writeGeneratedDocs(root), { written: [CLAUDE_DOC], problems: [] });
            const text = readDoc(root, CLAUDE_DOC);
            assert.ok(text.includes(pinSentence("adds 3 names to the listing")), text);
            assert.ok(text.endsWith("\nIt adds 3 names to the listing, said twice.\n"), text);
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a second place that states a stale value fails, though the first place is right", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, COMMANDS_DOC, (text) => `${text}\nSaid again: the 8 commands without a same-name skill.\n`);
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${COMMANDS_DOC}: `), problems[0]);
            assert.ok(problems[0].includes('"8 commands without a same-name skill"'), problems[0]);
            assert.ok(problems[0].includes('"1 commands without a same-name skill"'), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [COMMANDS_DOC], problems: [] });
            assert.ok(readDoc(root, COMMANDS_DOC).endsWith("\nSaid again: the 1 commands without a same-name skill.\n"));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a missing phrase fails closed: the check names the file and the string, and --write changes no file and exits 1", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, LANDING_DOC, (text) => text.replace("2 skills, 1 commands, 1 agents", "two skills, one command, one agent"));
            // A stale block in another doc, which --write would otherwise rewrite.
            editDoc(root, SKILLS_DOC, (text) => text.replace(`${SHORT_ROW_ALPHA}\n`, ""));
            const before = DOCS.map((doc) => readDoc(root, doc));
            const problems = checkGeneratedDocs(root);
            const missing = problems.filter((line) => line.startsWith(`${LANDING_DOC}: `));
            assert.equal(missing.length, 1, JSON.stringify(problems));
            assert.ok(missing[0].includes('"2 skills, 1 commands, 1 agents"'), missing[0]);
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            assert.ok(result.stderr.includes(`${LANDING_DOC}: `), result.stderr);
            assert.ok(result.stderr.includes('"2 skills, 1 commands, 1 agents"'), result.stderr);
            const lines = result.stderr.trimEnd().split("\n");
            assert.ok(lines[lines.length - 1].endsWith("npm run fix:counts"), lines[lines.length - 1]);
            assert.deepEqual(DOCS.map((doc) => readDoc(root, doc)), before);
            assert.deepEqual(writeGeneratedDocs(root).written, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("two different stale values for one pin fail closed the same way", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, USE_CASES_DOC, (text) => `${text.replace("1-skill spine", "5-skill spine")}\nThe 6-skill spine, said with another number.\n`);
            const before = readDoc(root, USE_CASES_DOC);
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${USE_CASES_DOC}: `), problems[0]);
            assert.ok(problems[0].includes('"1-skill spine"'), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root).written, []);
            assert.equal(readDoc(root, USE_CASES_DOC), before);
            assert.equal(run(["--write", root]).status, 1);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a doc that only states pinned counts and is not there fails with one line", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            rmSync(join(root, LANDING_DOC));
            const problems = checkGeneratedDocs(root);
            assert.deepEqual(problems, [`${LANDING_DOC}: missing`]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves the words of a pin alone inside a generated block: a skill's own text is not the doc stating a count", () => {
        const root = setupRepo([...SUMMARY, "does: >-", "  Run the 7 slash commands in order"]);
        try {
            assert.ok(blockOf(readDoc(root, SKILLS_DOC), "skills-full").includes("| Run the 7 slash commands in order |"));
            assert.deepEqual(checkGeneratedDocs(root), []);
            assert.deepEqual(writeGeneratedDocs(root), { written: [], problems: [] });
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a number inside an HTML tag alone: it is no place the count is stated", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, LANDING_DOC, (text) => `${text}<img src="a.png" alt="77 skills, 77 commands, 77 agents">\n`);
            assert.deepEqual(checkGeneratedDocs(root), []);
            assert.deepEqual(writeGeneratedDocs(root), { written: [], problems: [] });
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
// The README's dry-run picture shows a recorded run of the installer, and its
// alt text states how many skills that run would write. The number is read
// from the capture, the same place the caption of the picture reads it.
describe("check-generated-docs: the count the dry-run picture states", () => {
    const altOf = (skills) => `<p><img src="dry-run.svg" alt="The dry run lists the ${skills} skills it would write."></p>`;
    it("is the number the recorded dry run printed, not the number of skill files", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, CAPTURE_FILE), captureText(5));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${README_DOC}: `), problems[0]);
            assert.ok(problems[0].includes('"2 skills it would write"'), problems[0]);
            assert.ok(problems[0].includes('"5 skills it would write"'), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [README_DOC], problems: [] });
            assert.ok(readDoc(root, README_DOC).includes(pinSentence("5 skills it would write")));
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("is read and written inside the alt text of the picture, where no other pin is", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, README_DOC, (text) => text.replace(pinSentence("2 skills it would write"), altOf(2)));
            assert.deepEqual(checkGeneratedDocs(root), []);
            writeFileSync(join(root, CAPTURE_FILE), captureText(5));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${README_DOC}: `), problems[0]);
            const write = run(["--write", root]);
            assert.equal(write.status, 0, write.stderr);
            assert.equal(write.stdout, `wrote ${README_DOC}\n${okLine(2, 1, 11)}`);
            assert.ok(readDoc(root, README_DOC).includes(altOf(5)), readDoc(root, README_DOC));
            assert.equal(run(["--write", root]).stdout, okLine(2, 1, 11), "a second --write names no file");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a capture that is not there, is not JSON or holds no such line is one problem line that names it and the command that records it, and --write changes no file", () => {
        const broken = [
            ["missing", (file) => rmSync(file)],
            ["not JSON", (file) => writeFileSync(file, "{ not json")],
            ["no line", (file) => writeFileSync(file, captureText(null))],
        ];
        for (const [state, breakIt] of broken) {
            const root = setupRepo(VALID_KEYS);
            try {
                breakIt(join(root, CAPTURE_FILE));
                // A stale block in another doc, which --write would otherwise rewrite.
                editDoc(root, SKILLS_DOC, (text) => text.replace(`${SHORT_ROW_ALPHA}\n`, ""));
                const before = DOCS.map((doc) => readDoc(root, doc));
                const named = checkGeneratedDocs(root).filter((line) => line.startsWith(`${CAPTURE_FILE}: `));
                assert.equal(named.length, 1, `${state}: ${JSON.stringify(checkGeneratedDocs(root))}`);
                assert.ok(named[0].endsWith("Run: npm run build && node bin/capture-readme-demos.mjs"), named[0]);
                assert.ok(!/[A-Za-z]:[\\/]|\n/.test(named[0]), `${state}: one line with no path of this machine: ${named[0]}`);
                const result = run(["--write", root]);
                assert.equal(result.status, 1, state);
                assert.equal(result.stdout, "", state);
                assert.ok(result.stderr.includes(`${CAPTURE_FILE}: `), result.stderr);
                assert.deepEqual(DOCS.map((doc) => readDoc(root, doc)), before, state);
            }
            finally {
                rmSync(root, { recursive: true, force: true });
            }
        }
    });
    it("the live README states it once, in the alt text of the dry-run picture", () => {
        const readme = readDoc(REPO_ROOT, README_DOC);
        const stated = [...readme.matchAll(/\d+ skills it would write/g)];
        assert.equal(stated.length, 1, "README.md states the count once");
        const line = readme.split("\n").find((entry) => entry.includes(stated[0][0]));
        assert.match(line, /<img src="assets\/readme\/demo-install-dry-run\.svg"[^>]* alt="[^"]*\d+ skills it would write[^"]*">/);
        assert.equal(stated[0][0], `${liveCounts().dryRunSkills} skills it would write`);
    });
});
describe("check-generated-docs: the rows a skill has no hand-written row for", () => {
    it("lists the fixture's skills in both blocks of the use-case doc, each a complete table", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const doc = readDoc(root, USE_CASES_DOC);
            // alpha is tier 2, so only the core skill belongs to the spine.
            assert.deepEqual(blockOf(doc, "spine-unplaced").split("\n").slice(2), [
                "| Skill | Tier | Law | The one job it does | Reach for it when |",
                "|---|---|---|---|---|",
                "| `continuous-improvement` | core | all 7 | Do one thing and report it | The thing needs doing |",
            ]);
            // A row of the spine block is no hand-written row, so the second block lists the core skill too.
            assert.deepEqual(blockOf(doc, "use-cases-unplaced").split("\n").slice(2), [
                "| Skill | Reach for it when | Not for |",
                "|---|---|---|",
                "| `continuous-improvement` | The thing needs doing | none stated |",
                "| `alpha` | The thing needs doing | none stated |",
            ]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a hand-written row above a block takes the skill out of it, and the check fails until the block is written again", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            editDoc(root, USE_CASES_DOC, (text) => text.replace(`Hand-written text after spine-unplaced.\n`, `Hand-written text after spine-unplaced.\n\n## Use cases\n\n| Skill | Reach for it when |\n|---|---|\n| \`continuous-improvement\` | Always |\n| \`alpha\` | A thing needs doing |\n`));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${USE_CASES_DOC}: the `), problems[0]);
            assert.ok(problems[0].includes("generated:use-cases-unplaced"), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [USE_CASES_DOC], problems: [] });
            const doc = readDoc(root, USE_CASES_DOC);
            assert.equal(blockOf(doc, "use-cases-unplaced"), "Every bundled skill has a row above.");
            // The rows sit under their own level-2 heading, so the spine block above it still lists the core skill.
            assert.ok(blockOf(doc, "spine-unplaced").includes("| `continuous-improvement` | core |"), doc);
            assert.deepEqual(checkGeneratedDocs(root), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reads only the rows between the nearest level-2 heading above the block and the block", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            // A row for the core skill above a level-2 heading that sits above the spine block: another section's row.
            editDoc(root, USE_CASES_DOC, (text) => text.replace("Hand-written text above.\n", "| Skill | Tier |\n|---|---|\n| `continuous-improvement` | core |\n\n## The spine\n\nHand-written text above the block.\n"));
            assert.deepEqual(checkGeneratedDocs(root), []);
            // The same row under that heading is a row of the spine section.
            editDoc(root, USE_CASES_DOC, (text) => text.replace("Hand-written text above the block.\n", "| Skill | Tier |\n|---|---|\n| `continuous-improvement` (core) | core |\n"));
            // The fixture has no other level-2 heading, so both blocks sit under this one and both read the row.
            const stale = checkGeneratedDocs(root);
            assert.equal(stale.length, 2, JSON.stringify(stale));
            assert.ok(stale[0].includes("generated:spine-unplaced") && stale[1].includes("generated:use-cases-unplaced"), JSON.stringify(stale));
            assert.deepEqual(writeGeneratedDocs(root).written, [USE_CASES_DOC]);
            const doc = readDoc(root, USE_CASES_DOC);
            assert.equal(blockOf(doc, "spine-unplaced"), "Every core, featured and tier-1 skill has a row above.");
            assert.deepEqual(blockOf(doc, "use-cases-unplaced").split("\n").slice(4), ["| `alpha` | The thing needs doing | none stated |"]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-generated-docs: the routing numbers", () => {
    it("writes the sentence of the routing eval into evals/README.md", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const sentence = blockOf(readDoc(root, ROUTING_DOC), "routing-stats");
            assert.ok(sentence.startsWith("2 skills, 2 case files, 6 positive and 4 negative prompts, "), sentence);
            assert.match(sentence, /The rank-1 rate is \d+\.\d% \(\d of 6\)\. The most similar pair of descriptions is `alpha` and `continuous-improvement` at 1\.000\.$/);
            assert.ok(!sentence.includes("\n"), sentence);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a prompt added to a case file makes the block stale, and --write states the new count", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            const path = join(root, "evals", "cases", "alpha.json");
            const cases = JSON.parse(readFileSync(path, "utf8"));
            cases.positive.push({ prompt: "do the alpha thing once more, request 4" });
            writeFileSync(path, JSON.stringify(cases));
            const problems = checkGeneratedDocs(root);
            assert.equal(problems.length, 1, JSON.stringify(problems));
            assert.ok(problems[0].startsWith(`${ROUTING_DOC}: the `), problems[0]);
            assert.ok(problems[0].includes("generated:routing-stats"), problems[0]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [ROUTING_DOC], problems: [] });
            assert.ok(blockOf(readDoc(root, ROUTING_DOC), "routing-stats").startsWith("2 skills, 2 case files, 7 positive and 4 negative prompts, "));
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a skill with no case file is one problem line that names the file, and --write changes no file", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            rmSync(join(root, "evals", "cases", "alpha.json"));
            // A stale block in another doc, which --write would otherwise rewrite.
            editDoc(root, SKILLS_DOC, (text) => text.replace(`${SHORT_ROW_ALPHA}\n`, ""));
            const before = DOCS.map((doc) => readDoc(root, doc));
            const problems = checkGeneratedDocs(root);
            const about = problems.filter((line) => line.includes("alpha.json"));
            assert.equal(about.length, 1, JSON.stringify(problems));
            assert.ok(about[0].startsWith("evals/cases/alpha.json: "), about[0]);
            assert.ok(problems.every((line) => !line.includes("\n")), JSON.stringify(problems));
            const result = run(["--write", root]);
            assert.equal(result.status, 1);
            assert.equal(result.stdout, "");
            assert.ok(result.stderr.includes("evals/cases/alpha.json: "), result.stderr);
            assert.doesNotMatch(result.stderr, /^\s+at /m, "a stack trace was printed");
            assert.deepEqual(DOCS.map((doc) => readDoc(root, doc)), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a case file that is not JSON, and a repo with no case folder, are problem lines and never a stack trace", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "evals", "cases", "alpha.json"), "{ not json");
            const broken = run([root]);
            assert.equal(broken.status, 1);
            assert.match(broken.stderr, /^FAIL generated-docs: /);
            assert.ok(broken.stderr.includes("evals/cases/alpha.json: "), broken.stderr);
            assert.doesNotMatch(broken.stderr, /^\s+at /m, "a stack trace was printed");
            rmSync(join(root, "evals", "cases"), { recursive: true, force: true });
            const none = run([root]);
            assert.equal(none.status, 1);
            assert.ok(none.stderr.includes("evals/cases/alpha.json: "), none.stderr);
            assert.ok(none.stderr.includes("evals/cases/continuous-improvement.json: "), none.stderr);
            assert.doesNotMatch(none.stderr, /^\s+at /m, "a stack trace was printed");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-generated-docs: the two files the build writes whole", () => {
    it("one character changed by hand in either fails the check with the build command, and --write leaves the file alone", () => {
        for (const file of [CATALOG_PAGE, BUNDLE_README]) {
            const root = setupRepo(VALID_KEYS);
            try {
                editDoc(root, file, (text) => text.replace("alpha", "alphA"));
                const edited = readDoc(root, file);
                assert.deepEqual(checkGeneratedDocs(root), [buildLine(file)]);
                const result = run(["--write", root]);
                assert.equal(result.status, 1);
                assert.equal(result.stdout, "");
                assert.ok(result.stderr.includes(buildLine(file)), result.stderr);
                const lines = result.stderr.trimEnd().split("\n");
                assert.ok(lines[lines.length - 1].endsWith("npm run fix:counts"), lines[lines.length - 1]);
                assert.equal(readDoc(root, file), edited);
            }
            finally {
                rmSync(root, { recursive: true, force: true });
            }
        }
    });
    it("a description that changed makes both stale, since the build has not run", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "skills", "alpha.md"), skillText("alpha", '"2"', VALID_KEYS).replace("Has the agent do one thing.", "Has the agent do two things."));
            const problems = checkGeneratedDocs(root).filter((line) => line.includes("npm run build"));
            assert.deepEqual(problems, [buildLine(CATALOG_PAGE), buildLine(BUNDLE_README)]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("a build output that is not there fails with the build command", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            rmSync(join(root, CATALOG_PAGE));
            assert.deepEqual(checkGeneratedDocs(root), [`${CATALOG_PAGE}: missing. Run: npm run build`]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("the live page and the live bundle README are what the check renders", () => {
        // checkGeneratedDocs on the live repo is empty in the first test of this file. This one
        // shows the comparison reads the two files: both are there and name every skill file.
        const skillNames = readdirSync(join(REPO_ROOT, "skills"))
            .filter((file) => file.endsWith(".md") && file !== "README.md")
            .map((file) => file.slice(0, -".md".length));
        for (const file of [CATALOG_PAGE, BUNDLE_README]) {
            const text = readDoc(REPO_ROOT, file);
            for (const name of skillNames)
                assert.ok(text.includes(name), `${file} names ${name}`);
        }
    });
});
/** Copy a file or a folder, with everything in it. */
function copyInto(root, path) {
    const from = join(REPO_ROOT, path);
    if (statSync(from).isDirectory()) {
        mkdirSync(join(root, path), { recursive: true });
        for (const entry of readdirSync(from))
            copyInto(root, `${path}/${entry}`);
        return;
    }
    mkdirSync(dirname(join(root, path)), { recursive: true });
    copyFileSync(from, join(root, path));
}
/** Make an empty file for every file under a folder of the live repo: the names, without the code. */
function copyNamesInto(root, path) {
    const from = join(REPO_ROOT, path);
    mkdirSync(join(root, path), { recursive: true });
    for (const entry of readdirSync(from)) {
        if (statSync(join(from, entry)).isDirectory())
            copyNamesInto(root, `${path}/${entry}`);
        else
            writeFileSync(join(root, path, entry), "");
    }
}
/** The numbers of the live repo, counted from directory listings and raw frontmatter lines. */
function liveCounts() {
    const skillFiles = [
        "SKILL.md",
        ...readdirSync(join(REPO_ROOT, "skills"))
            .filter((file) => file.endsWith(".md") && file !== "README.md")
            .map((file) => `skills/${file}`),
    ];
    const skillNames = skillFiles.map((file) => (file === "SKILL.md" ? "continuous-improvement" : file.slice("skills/".length, -".md".length)));
    const commandNames = readdirSync(join(REPO_ROOT, "commands"))
        .filter((file) => file.endsWith(".md") && file !== "README.md")
        .map((file) => file.slice(0, -".md".length));
    const shared = commandNames.filter((name) => skillNames.includes(name)).length;
    const files = [...skillFiles, ...commandNames.map((name) => `commands/${name}.md`)];
    return {
        skills: skillFiles.length,
        commands: commandNames.length,
        names: new Set([...skillNames, ...commandNames]).size,
        shared,
        commandOnly: commandNames.length - shared,
        files: files.length,
        spine: skillFiles.filter((file) => /^tier:[ \t]*["']?(?:core|featured|1)["']?[ \t]*$/m.test(readFileSync(join(REPO_ROOT, file), "utf8"))).length,
        agents: readdirSync(join(REPO_ROOT, "agents")).filter((file) => file.endsWith(".md") && file !== "README.md").length,
        listingChars: files.reduce((sum, file) => {
            const fields = parseFrontmatterFields(readFileSync(join(REPO_ROOT, file), "utf8"));
            return sum + (fields.name ?? "").length + (fields.description ?? "").length;
        }, 0),
        dryRunSkills: Number(/would write (\d+) skills/.exec(readFileSync(join(REPO_ROOT, CAPTURE_FILE), "utf8"))?.[1]),
    };
}
const PROBE_DESCRIPTION = "Has the agent probe the catalog and print what it found. Use when a probe of the catalog is needed. Not for real work. Guidance for Law 4 (Verify Before Reporting).";
describe("check-generated-docs: adding a skill to a copy of the live repo", () => {
    it("two new files and one --write put the skill in every table and every count, and only the build outputs are left", () => {
        const root = mkdtempSync(join(tmpdir(), "generated-docs-live-"));
        try {
            for (const path of ["SKILL.md", "skills", "commands", "agents", "evals/cases", CATALOG_PAGE, BUNDLE_README, CAPTURE_FILE, ...DOCS]) {
                copyInto(root, path);
            }
            // The names of the files a `backed-by` key or a command body may point at.
            for (const path of ["hooks", "scripts", "bin", "lib", "plugins/continuous-improvement/bin"])
                copyNamesInto(root, path);
            assert.deepEqual(checkGeneratedDocs(root), [], "the copy of the live repo passes before the skill is added");
            writeFileSync(join(root, "skills", "zz-probe.md"), [
                "---",
                "name: zz-probe",
                'tier: "1"',
                `description: "${PROBE_DESCRIPTION}"`,
                "summary: >-",
                "  Probe the catalog and print the finding",
                "does: >-",
                "  Probe the catalog, print what was found, and stop",
                "backed-by: >-",
                "  The `ci_zz_probe` MCP tool, which is off by default",
                "---",
                "",
                "# zz-probe",
                "",
            ].join("\n"));
            writeFileSync(join(root, "evals", "cases", "zz-probe.json"), JSON.stringify({
                skill: "zz-probe",
                positive: ["qqzx probe the catalog first", "qqzx run a catalog probe now", "qqzx print the catalog finding"].map((prompt) => ({ prompt })),
                negative: ["qqzx work the seven steps", "qqzx reflect on the session"].map((prompt) => ({ prompt, owner: "continuous-improvement" })),
            }));
            const before = liveCounts();
            const after = {
                ...before,
                skills: before.skills + 1,
                names: before.names + 1,
                files: before.files + 1,
                spine: before.spine + 1,
                listingChars: before.listingChars + "zz-probe".length + PROBE_DESCRIPTION.length,
            };
            // The pins of docs/commands.md count commands only, and no command was added. The pin of
            // README.md states what the recorded dry run printed, and no run was recorded on the copy.
            const written = DOCS.filter((doc) => doc !== COMMANDS_DOC && doc !== README_DOC);
            assert.ok(checkGeneratedDocs(root).length > written.length, "the check fails before --write");
            const result = writeGeneratedDocs(root);
            assert.deepEqual(result.problems, []);
            assert.deepEqual(result.written, written);
            const skillsDoc = readDoc(root, SKILLS_DOC);
            assert.ok(blockOf(skillsDoc, "skills-by-tier").includes("| 1 | `zz-probe` | Probe the catalog and print the finding | The `ci_zz_probe` MCP tool, which is off by default |"));
            assert.match(blockOf(skillsDoc, "skills-full"), /^\| \d+ \| \[`zz-probe`\]\(\.\.\/skills\/zz-probe\.md\) \| 1 \| 4 \| Probe the catalog, print what was found, and stop \| /m);
            const tiersDoc = readDoc(root, TIERS_DOC);
            assert.ok(blockOf(tiersDoc, "tier-1").includes("| [`zz-probe`](zz-probe.md) | Probe the catalog, print what was found, and stop | A probe of the catalog is needed | Law 4 (Verify Before Reporting) |"));
            for (const id of ["tier-featured", "tier-2", "tier-companion"])
                assert.ok(!blockOf(tiersDoc, id).includes("zz-probe"), id);
            const matrixRowsWithProbe = blockOf(readDoc(root, MATRIX_DOC), "law-matrix").split("\n").filter((line) => line.includes("`zz-probe`"));
            assert.equal(matrixRowsWithProbe.length, 1, matrixRowsWithProbe.join("\n"));
            assert.ok(matrixRowsWithProbe[0].startsWith("| **Law 4, "), matrixRowsWithProbe[0]);
            const useCases = readDoc(root, USE_CASES_DOC);
            assert.ok(blockOf(useCases, "spine-unplaced").split("\n").includes("| `zz-probe` | 1 | 4 | Probe the catalog and print the finding | A probe of the catalog is needed |"), blockOf(useCases, "spine-unplaced"));
            assert.ok(blockOf(useCases, "use-cases-unplaced").split("\n").includes("| `zz-probe` | A probe of the catalog is needed | Real work |"), blockOf(useCases, "use-cases-unplaced"));
            for (const [doc, texts] of Object.entries(PIN_TEXTS)) {
                const text = readDoc(root, doc);
                for (const pin of texts) {
                    assert.ok(text.includes(pin(after)), `${doc} states "${pin(after)}"`);
                    if (pin(after) !== pin(before))
                        assert.ok(!text.includes(pin(before)), `${doc} no longer states "${pin(before)}"`);
                }
            }
            const caseFiles = readdirSync(join(root, "evals", "cases")).filter((file) => file.endsWith(".json")).length;
            assert.ok(blockOf(readDoc(root, ROUTING_DOC), "routing-stats").startsWith(`${after.skills} skills, ${caseFiles} case files, `), blockOf(readDoc(root, ROUTING_DOC), "routing-stats"));
            // The build writes these two, and no build ran on the copy.
            assert.deepEqual(checkGeneratedDocs(root), [buildLine(CATALOG_PAGE), buildLine(BUNDLE_README)]);
            assert.deepEqual(writeGeneratedDocs(root), { written: [], problems: [] });
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
