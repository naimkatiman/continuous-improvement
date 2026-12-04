import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
const cli = fileURLToPath(new URL("../bin/install.mjs", import.meta.url));
let sandbox, project, home;
beforeEach(() => {
    sandbox = mkdtempSync(join(tmpdir(), "ci-start-"));
    project = join(sandbox, "project");
    home = join(sandbox, "home");
    mkdirSync(project);
    mkdirSync(home);
});
afterEach(() => rmSync(sandbox, { recursive: true, force: true }));
function start(args = [], cwd = project, hints = {}) {
    const env = { ...process.env, HOME: home, USERPROFILE: home, CLAUDECODE: "", CODEX_THREAD_ID: "",
        CLAUDE_PROJECT_DIR: "", GEMINI_CLI: "", CURSOR_AGENT: "", ...hints };
    const result = spawnSync(process.execPath, [cli, "start", ...args], { cwd, env, encoding: "utf8", timeout: 10_000 });
    assert.ifError(result.error);
    return { status: result.status, text: result.stdout + result.stderr };
}
it("starts each supported agent from the package CLI, repeats cleanly, and removes only its own starter", () => {
    for (const [id, file] of Object.entries({
        claude: "CLAUDE.md", codex: "AGENTS.md", gemini: "GEMINI.md",
        cursor: ".cursor/rules/continuous-improvement-start.mdc", copilot: ".github/copilot-instructions.md",
    })) {
        const args = ["--target", id];
        const installed = start(args);
        assert.equal(installed.status, 0, installed.text);
        const path = join(project, file);
        const rules = readFileSync(path, "utf8");
        assert.match(rules, /check/i);
        if (id === "cursor")
            assert.match(rules, /^---\nalwaysApply: true\n---/);
        assert.equal(start(args).status, 0);
        assert.equal(readFileSync(path, "utf8"), rules);
        assert.equal(start([...args, "--undo"]).status, 0);
        assert.equal(existsSync(path), false);
        assert.equal(start([...args, "--undo"]).status, 0);
    }
    assert.deepEqual(readdirSync(home), []);
});
it("detects an existing agent, refreshes its check and preserves surrounding bytes on undo", () => {
    const path = join(project, "CLAUDE.md");
    const original = "\uFEFFLocal guidance  \r\n\r\n";
    writeFileSync(path, original);
    assert.equal(start().status, 0);
    writeFileSync(join(project, "package.json"), JSON.stringify({ scripts: { test: "node --test" } }));
    assert.equal(start().status, 0);
    const rules = readFileSync(path, "utf8");
    assert.ok(rules.startsWith(original));
    assert.match(rules, /npm test/);
    writeFileSync(path, rules + "Later user addition.\r\n");
    assert.equal(start(["--undo"]).status, 0);
    assert.equal(readFileSync(path, "utf8"), original + "Later user addition.\r\n");
});
it("asks for a target without changing an unidentified or multi-agent project in noninteractive mode", () => {
    for (const files of [[], ["AGENTS.md", "CLAUDE.md"]]) {
        for (const file of files)
            writeFileSync(join(project, file), "Owner guidance");
        const choice = start();
        assert.notEqual(choice.status, 0);
        assert.match(choice.text, /--target/);
        assert.deepEqual(readdirSync(project).sort(), files);
        for (const file of files)
            assert.equal(readFileSync(join(project, file), "utf8"), "Owner guidance");
    }
});
it("undo finds an earlier instruction file after agent precedence changes and keeps adjacent user lines separate", () => {
    for (const [id, original, preferred] of [
        ["codex", "AGENTS.md", "AGENTS.override.md"],
        ["claude", ".claude/CLAUDE.md", "CLAUDE.md"],
    ]) {
        const oldPath = join(project, original), newPath = join(project, preferred);
        mkdirSync(dirname(oldPath), { recursive: true });
        writeFileSync(oldPath, "First instruction.");
        const args = ["--target", id];
        assert.equal(start(args).status, 0);
        writeFileSync(oldPath, readFileSync(oldPath, "utf8") + "New instruction.\n");
        writeFileSync(newPath, "Owner's newer rule.\n");
        assert.notEqual(start(args).status, 0);
        assert.equal(readFileSync(newPath, "utf8"), "Owner's newer rule.\n");
        assert.equal(start([...args, "--undo"]).status, 0);
        assert.equal(readFileSync(oldPath, "utf8"), "First instruction.\nNew instruction.\n");
        assert.equal(start(args).status, 0);
        writeFileSync(oldPath, readFileSync(newPath, "utf8"));
        assert.notEqual(start([...args, "--undo"]).status, 0, "two copies must not be silently deleted");
    }
});
it("uses the active agent and repository root without trusting an unrelated project environment", () => {
    mkdirSync(join(project, ".git"));
    const sub = join(project, "src");
    mkdirSync(sub);
    const result = start([], sub, { CODEX_THREAD_ID: "19aaa249-28b0-4932-99cc-27d0b789d1a5", CLAUDE_PROJECT_DIR: home });
    assert.equal(result.status, 0, result.text);
    assert.ok(existsSync(join(project, "AGENTS.md")));
    assert.deepEqual(readdirSync(sub), []);
    assert.deepEqual(readdirSync(home), []);
    assert.notEqual(start(["--target", "codex"], home).status, 0);
});
it("preserves manually changed starter instructions and fails on malformed flags", () => {
    const path = join(project, "AGENTS.md");
    assert.equal(start(["--target", "codex"]).status, 0);
    const rules = readFileSync(path, "utf8").replace(/check/i, "unusual manual change");
    writeFileSync(path, rules);
    for (const args of [["--target", "codex"], ["--undo", "--target", "codex"], ["--bogus"], ["--target", "wrong"], ["--target"]]) {
        assert.notEqual(start(args).status, 0, args.join(" "));
        assert.equal(readFileSync(path, "utf8"), rules);
    }
});
it("declines a linked rules directory and an occupied Cursor starter file", () => {
    symlinkSync(home, join(project, ".cursor"), process.platform === "win32" ? "junction" : "dir");
    assert.notEqual(start(["--target", "cursor"]).status, 0);
    assert.deepEqual(readdirSync(home), []);
    rmSync(join(project, ".cursor"), { recursive: true });
    const path = join(project, ".cursor/rules/continuous-improvement-start.mdc");
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "Hand-written rule");
    assert.notEqual(start(["--target", "cursor"]).status, 0);
    assert.equal(readFileSync(path, "utf8"), "Hand-written rule");
});
