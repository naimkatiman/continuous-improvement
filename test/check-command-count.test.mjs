import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { findViolations, listCommandFiles, parseSlashCommands, rewriteCountClaims, } from "../bin/check-command-count.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-command-count.mjs");
/** Build a docs/commands.md "## Slash commands" section listing the given commands with a count claim. */
function makeReadme(commands, claimedCount) {
    const block = commands.map((c) => `/${c}` + " ".repeat(Math.max(2, 30 - c.length)) + "does a thing").join("\n");
    return [
        "# Title",
        "",
        "## Slash commands",
        "",
        "<details>",
        `<summary><b>All ${claimedCount} commands (Beginner gets every one)</b></summary>`,
        "",
        "Intro prose here.",
        "",
        "```",
        block,
        "```",
        "",
        `All ${claimedCount} ship in the marketplace bundle.`,
        "",
        "</details>",
        "",
        "## Next section",
        "",
        "Other content.",
        "",
    ].join("\n");
}
function setupRepo(commands, readme) {
    const root = mkdtempSync(join(tmpdir(), "command-count-test-"));
    mkdirSync(join(root, "commands"), { recursive: true });
    for (const c of commands) {
        writeFileSync(join(root, "commands", `${c}.md`), `---\nname: ${c}\n---\n# /${c}\n`);
    }
    mkdirSync(join(root, "docs"), { recursive: true });
    writeFileSync(join(root, "docs", "commands.md"), readme);
    return root;
}
describe("check-command-count — unit", () => {
    it("listCommandFiles counts *.md and excludes README.md", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], "noop");
        try {
            writeFileSync(join(root, "commands", "README.md"), "# README\n");
            const names = listCommandFiles(root);
            assert.deepEqual(names, ["alpha", "beta", "gamma"]);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("parseSlashCommands extracts listed commands and count claims", () => {
        const parsed = parseSlashCommands(makeReadme(["alpha", "beta"], 2));
        assert.equal(parsed.hasSection, true);
        assert.deepEqual(parsed.listed.sort(), ["alpha", "beta"]);
        assert.deepEqual(parsed.counts, [2, 2]);
    });
    it("parseSlashCommands fails closed when there is no Slash commands section", () => {
        const parsed = parseSlashCommands("# Title\n\n## Other\n\nNo commands here.\n");
        assert.equal(parsed.hasSection, false);
    });
    it("findViolations returns empty array when the list matches the shipped set and count", () => {
        const parsed = parseSlashCommands(makeReadme(["alpha", "beta"], 2));
        assert.deepEqual(findViolations(["alpha", "beta"], parsed), []);
    });
    it("findViolations flags a shipped command missing from the list", () => {
        const parsed = parseSlashCommands(makeReadme(["alpha"], 1));
        const v = findViolations(["alpha", "beta"], parsed);
        assert.ok(v.some((s) => /missing/.test(s) && /beta/.test(s)), v.join(" | "));
    });
    it("findViolations flags a listed command that is not shipped", () => {
        const parsed = parseSlashCommands(makeReadme(["alpha", "ghost"], 2));
        const v = findViolations(["alpha"], parsed);
        assert.ok(v.some((s) => /extra/.test(s) && /ghost/.test(s)), v.join(" | "));
    });
    it("findViolations flags a count claim that does not match the shipped count", () => {
        const parsed = parseSlashCommands(makeReadme(["alpha", "beta"], 5));
        const v = findViolations(["alpha", "beta"], parsed);
        assert.ok(v.some((s) => /count/.test(s) && /5/.test(s)), v.join(" | "));
    });
    it("findViolations fails closed when there is no Slash commands section", () => {
        const parsed = parseSlashCommands("# Title\n\nNothing.\n");
        const v = findViolations(["alpha"], parsed);
        assert.ok(v.length > 0 && /section/.test(v[0]), v.join(" | "));
    });
    it("findViolations fails closed when the section lists no commands", () => {
        const parsed = parseSlashCommands("# Title\n\n## Slash commands\n\nNo list.\n\n## End\n");
        const v = findViolations(["alpha"], parsed);
        assert.ok(v.some((s) => /no .*command/i.test(s)), v.join(" | "));
    });
    it("findViolations fails closed when the section states no count claim", () => {
        const readme = "# Title\n\n## Slash commands\n\n```\n/alpha   does a thing\n```\n\n## End\n";
        const parsed = parseSlashCommands(readme);
        const v = findViolations(["alpha"], parsed);
        assert.ok(v.some((s) => /count claim/i.test(s)), v.join(" | "));
    });
});
describe("check-command-count — integration", () => {
    it("CLI exits 0 when docs/commands.md lists every shipped command with the right count", () => {
        const cmds = ["alpha", "beta", "gamma"];
        const root = setupRepo(cmds, makeReadme(cmds, cmds.length));
        try {
            const out = execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.match(out, /OK command-count: docs\/commands\.md lists all 3 command\(s\)/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI exits 1 and names the command missing from the docs/commands.md list", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], makeReadme(["alpha", "beta"], 2));
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL command-count/);
                assert.match(e.stderr ?? "", /gamma/);
                assert.match((e.stderr ?? "").trimEnd(), /npm run fix:counts$/, "a failure ends by naming the fix command");
            }
            assert.ok(exited, "CLI should have exited non-zero when a command is unlisted");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("verifies the live repo lists every shipped command", () => {
        const out = execFileSync("node", [CHECKER, REPO_ROOT], { encoding: "utf8" });
        assert.match(out, /OK command-count:/);
    });
});
describe("check-command-count — rewriteCountClaims", () => {
    it("rewrites both stale count claims in the section to the shipped count", () => {
        const got = rewriteCountClaims(makeReadme(["alpha", "beta"], 5), 2);
        assert.equal(got.content, makeReadme(["alpha", "beta"], 2));
        assert.equal(got.rewritten, 2);
    });
    it("returns the same text when every count claim is right", () => {
        const text = makeReadme(["alpha", "beta"], 2);
        const got = rewriteCountClaims(text, 2);
        assert.equal(got.content, text);
        assert.equal(got.rewritten, 0);
    });
    it("does not touch a number outside the claim, on the same line or outside the section", () => {
        const stale = makeReadme(["alpha", "beta"], 5)
            .replace("# Title", "# Title\n\nAll 5 commands are described below, in 5 groups.")
            .replace("(Beginner gets every one)", "(Beginner gets 5 of them, 12 call an MCP tool)")
            .replace("Other content.", "All 5 commands were once listed in the README.");
        const fixed = makeReadme(["alpha", "beta"], 2)
            .replace("# Title", "# Title\n\nAll 5 commands are described below, in 5 groups.")
            .replace("(Beginner gets every one)", "(Beginner gets 5 of them, 12 call an MCP tool)")
            .replace("Other content.", "All 5 commands were once listed in the README.");
        assert.equal(rewriteCountClaims(stale, 2).content, fixed);
    });
    it("returns the same text when there is no Slash commands section", () => {
        const text = "# Title\n\nAll 5 commands.\n";
        assert.equal(rewriteCountClaims(text, 2).content, text);
    });
});
describe("check-command-count — CLI --write", () => {
    it("rewrites stale count claims, and the plain check then exits 0", () => {
        const cmds = ["alpha", "beta", "gamma"];
        const root = setupRepo(cmds, makeReadme(cmds, 7));
        try {
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.equal(readFileSync(join(root, "docs", "commands.md"), "utf8"), makeReadme(cmds, 3));
            const check = spawnSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.equal(check.status, 0, check.stderr);
            assert.match(check.stdout, /OK command-count:/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a doc whose counts are right byte-identical", () => {
        const cmds = ["alpha", "beta", "gamma"];
        const root = setupRepo(cmds, makeReadme(cmds, 3));
        try {
            const before = readFileSync(join(root, "docs", "commands.md")).toString("base64");
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.equal(readFileSync(join(root, "docs", "commands.md")).toString("base64"), before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("fixes the counts but still fails when a command has no line in the list", () => {
        const root = setupRepo(["alpha", "beta", "gamma"], makeReadme(["alpha", "beta"], 2));
        try {
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 1, "a command with no line in the list is left for a person to write");
            assert.match(run.stderr, /missing: \/gamma/);
            assert.equal(readFileSync(join(root, "docs", "commands.md"), "utf8"), makeReadme(["alpha", "beta"], 3), "the counts are rewritten and the list is not");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
