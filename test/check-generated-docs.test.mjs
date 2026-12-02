import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkGeneratedDocs, writeGeneratedDocs } from "../bin/check-generated-docs.mjs";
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
/** The marker lines, written out here so a reworded marker in the code fails a test. */
const MARKER_NOTE = "(written by npm run fix:counts from the skill and command files; edit the frontmatter, not this block)";
const startOf = (id) => `<!-- generated:${id}:start ${MARKER_NOTE} -->`;
const endOf = (id) => `<!-- generated:${id}:end -->`;
/** The generated blocks each doc holds, in the order they appear. */
const BLOCK_IDS = {
    [SKILLS_DOC]: ["skills-by-tier", "skills-full"],
    [TIERS_DOC]: ["tier-featured", "tier-1", "tier-2", "tier-companion"],
    [COMMANDS_DOC]: ["command-list"],
    [MATRIX_DOC]: ["law-matrix"],
};
/** The start markers in the live docs, counted here without the code under test. */
const LIVE_BLOCK_COUNT = Object.keys(BLOCK_IDS)
    .map((doc) => readFileSync(join(REPO_ROOT, doc), "utf8").match(/^<!-- generated:[a-z0-9-]+:start /gm)?.length ?? 0)
    .reduce((sum, n) => sum + n, 0);
const okLine = (skills, commands, blocks) => `OK generated-docs: ${skills} skills and ${commands} commands carry the text their rows print, and the ${blocks} generated blocks in ${SKILLS_DOC}, ${TIERS_DOC}, ${COMMANDS_DOC} and ${MATRIX_DOC} match them.\n`;
const LIVE_OK_LINE = okLine(LIVE_SKILL_COUNT, LIVE_COMMAND_COUNT, LIVE_BLOCK_COUNT);
const DESCRIPTION = "Has the agent do one thing. Use when the thing needs doing. Guidance for Law 4 (Verify Before Reporting).";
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
/** A doc with one empty marker pair per block, and hand-written text around each. */
function emptyDoc(doc) {
    const lines = [`# ${doc}`, "", "Hand-written text above.", ""];
    for (const id of BLOCK_IDS[doc])
        lines.push(startOf(id), endOf(id), "", `Hand-written text after ${id}.`, "");
    return lines.join("\n");
}
function commandText(name, keys) {
    return [
        "---",
        `name: ${name}`,
        'description: "Prints one thing on request."',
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
/**
 * A repo with a valid core skill, one skill, alpha, built from the keys
 * given, one command, beta, built from the command keys given, and the four
 * docs with their marker pairs. The blocks are written when every key is
 * there; otherwise they stay empty.
 */
function setupRepo(alphaKeys, betaKeys = VALID_COMMAND_KEYS) {
    const root = mkdtempSync(join(tmpdir(), "generated-docs-"));
    mkdirSync(join(root, "skills"), { recursive: true });
    mkdirSync(join(root, "commands"), { recursive: true });
    mkdirSync(join(root, "docs"), { recursive: true });
    writeFileSync(join(root, "SKILL.md"), skillText("continuous-improvement", "core", [...SUMMARY, ...DOES]));
    writeFileSync(join(root, "skills", "alpha.md"), skillText("alpha", '"2"', alphaKeys));
    writeFileSync(join(root, "commands", "beta.md"), commandText("beta", betaKeys));
    for (const doc of Object.keys(BLOCK_IDS))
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
            assert.equal(result.stdout, okLine(2, 1, 8));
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
describe("check-generated-docs: the generated blocks", () => {
    it("the live docs hold one marker pair per block", () => {
        for (const [doc, ids] of Object.entries(BLOCK_IDS)) {
            const text = readDoc(REPO_ROOT, doc);
            for (const id of ids) {
                assert.equal(text.split(startOf(id)).length - 1, 1, `${doc}: ${startOf(id)}`);
                assert.equal(text.split(endOf(id)).length - 1, 1, `${doc}: ${endOf(id)}`);
            }
        }
        assert.equal(LIVE_BLOCK_COUNT, 8);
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
            assert.equal(result.stdout, `wrote ${SKILLS_DOC}\n${okLine(2, 1, 8)}`);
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
            assert.equal(second.stdout, okLine(2, 1, 8));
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
    it("a new command appears in the list and the matrix after --write, and the check fails until then", () => {
        const root = setupRepo(VALID_KEYS);
        try {
            writeFileSync(join(root, "commands", "gamma.md"), commandText("gamma", ["summary: >-", "  Search the log for one thing", "group: memory", "needs: mcp", 'law: "7"']).replace("Print the thing.", "Call the `ci_gamma` tool and print its text."));
            const problems = checkGeneratedDocs(root);
            assert.deepEqual(problems.map((line) => line.slice(0, line.indexOf(": "))), [COMMANDS_DOC, MATRIX_DOC], JSON.stringify(problems));
            assert.equal(run([root]).status, 1);
            const result = run(["--write", root]);
            assert.equal(result.status, 0, result.stderr);
            assert.equal(result.stdout, `wrote ${COMMANDS_DOC}\nwrote ${MATRIX_DOC}\n${okLine(2, 2, 8)}`);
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
