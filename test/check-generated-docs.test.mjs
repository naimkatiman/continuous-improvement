import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkGeneratedDocs } from "../bin/check-generated-docs.mjs";
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECKER = join(REPO_ROOT, "bin", "check-generated-docs.mjs");
/**
 * The skill files of the live repo, counted here without the code under test:
 * every skills/<name>.md plus the root SKILL.md. Adding a skill file changes
 * the number the OK line must print, and no test.
 */
const LIVE_SKILL_COUNT = readdirSync(join(REPO_ROOT, "skills")).filter((file) => file.endsWith(".md") && file !== "README.md").length + 1;
const LIVE_OK_LINE = `OK generated-docs: ${LIVE_SKILL_COUNT} skills carry the text their table rows print.\n`;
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
/** A repo with a valid core skill and one skill, alpha, built from the keys given. */
function setupRepo(alphaKeys) {
    const root = mkdtempSync(join(tmpdir(), "generated-docs-"));
    mkdirSync(join(root, "skills"), { recursive: true });
    writeFileSync(join(root, "SKILL.md"), skillText("continuous-improvement", "core", [...SUMMARY, ...DOES]));
    writeFileSync(join(root, "skills", "alpha.md"), skillText("alpha", '"2"', alphaKeys));
    return root;
}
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
