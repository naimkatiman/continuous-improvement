import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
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
        assert.match(installed.text, /Recommended first step: .*small example/);
        const path = join(project, file);
        const rules = readFileSync(path, "utf8");
        assert.match(rules, /check/i);
        assert.match(rules, /recommend one.*improvement/i);
        assert.match(rules, /specific task/i);
        assert.match(rules, /routine work independently/i);
        assert.match(rules, /three concise,? viable options/i);
        assert.match(rules, /fewer.*viable/i);
        assert.match(rules, /recommend exactly one and explain why/i);
        assert.match(rules, /only the selected option/i);
        assert.match(rules, /verification-loop/);
        assert.match(rules, /skip skill tips/i);
        if (id === "cursor")
            assert.match(rules, /^---\nalwaysApply: true\n---/);
        const repeated = start(args);
        assert.equal(repeated.status, 0);
        assert.doesNotMatch(repeated.text, /Recommended first step/);
        assert.equal(readFileSync(path, "utf8"), rules);
        const undone = start([...args, "--undo"]);
        assert.equal(undone.status, 0);
        assert.doesNotMatch(undone.text, /Recommended first step/);
        assert.equal(existsSync(path), false);
        assert.equal(start([...args, "--undo"]).status, 0);
    }
    assert.deepEqual(readdirSync(home), []);
});
it("recommends one detected check or a README walkthrough without running project commands", () => {
    const args = ["--target", "codex"];
    writeFileSync(join(project, "README.md"), "Local instructions\n");
    const docs = start(args);
    assert.equal(docs.status, 0, docs.text);
    assert.match(docs.text, /Recommended first step: .*README\.md/);
    assert.equal(start([...args, "--undo"]).status, 0);
    writeFileSync(join(project, "package.json"), JSON.stringify({ scripts: { test: `node -e "require('fs').writeFileSync('check-ran', 'yes')"` } }));
    const withCheck = start(args);
    assert.equal(withCheck.status, 0, withCheck.text);
    assert.match(withCheck.text, /Recommended first step: .*npm test/);
    assert.equal(withCheck.text.split("Recommended first step:").length, 2);
    assert.ok(!existsSync(join(project, "check-ran")));
    assert.doesNotMatch(start(["--help"]).text, /Recommended first step/);
    assert.doesNotMatch(start(["--target", "unknown"]).text, /Recommended first step/);
});
it("saves the steering choice across setup, switches explicitly, and keeps the user's rules on undo", () => {
    const path = join(project, "AGENTS.md");
    const original = "My project instructions\r\n";
    writeFileSync(path, original);
    assert.match(start(["--help"]).text, /--steering decisions\|milestones/);
    assert.equal(start().status, 0);
    assert.match(readFileSync(path, "utf8"), /Choose at meaningful decisions/);
    const pick = start(["--steering", "milestones"]);
    assert.equal(pick.status, 0, pick.text);
    const milestone = readFileSync(path, "utf8");
    assert.match(milestone, /Steer at milestones/);
    assert.match(milestone, /fewer.*viable/i);
    assert.match(milestone, /agree on the goal and success check up front/i);
    assert.match(milestone, /work independently between milestones/i);
    assert.match(milestone, /milestone needs a decision/i);
    assert.match(milestone, /required permissions directly/i);
    assert.doesNotMatch(milestone, /When an open choice would change the outcome/);
    assert.equal(start().status, 0);
    assert.equal(readFileSync(path, "utf8"), milestone);
    for (const flags of [["--steering"], ["--steering", "never"], ["--steering", "decisions", "--steering", "milestones"], ["--steering", "decisions", "--undo"]]) {
        assert.notEqual(start(flags).status, 0);
        assert.equal(readFileSync(path, "utf8"), milestone);
    }
    assert.equal(start(["--steering", "decisions"]).status, 0);
    assert.match(readFileSync(path, "utf8"), /When an open choice would change the outcome/);
    assert.equal(start(["--steering", "milestones"]).status, 0);
    assert.equal(start(["--undo"]).status, 0);
    assert.equal(readFileSync(path, "utf8"), original);
});
it("offers both steering modes in interactive setup after agent selection and accepts Enter for the default", async () => {
    const terminal = join(sandbox, "tty.cjs");
    writeFileSync(terminal, "process.stdin.isTTY = true; process.stdout.isTTY = true;");
    for (const [answer, saved] of [["2", "Steer at milestones"], ["", "Choose at meaningful decisions"]]) {
        const child = spawn(process.execPath, ["--require", terminal, cli, "start"], {
            cwd: project, timeout: 10_000, env: { ...process.env, HOME: home, USERPROFILE: home, CLAUDECODE: "",
                CODEX_THREAD_ID: "", GEMINI_CLI: "", CURSOR_AGENT: "" },
        });
        let log = "";
        let inputs = 0;
        const completed = new Promise((resolve, reject) => {
            child.on("error", reject);
            child.on("close", resolve);
        });
        child.stdout.setEncoding("utf8").on("data", (chunk) => {
            log += chunk;
            if (inputs === 0 && log.includes("Enter its number or name")) {
                inputs++;
                child.stdin.write("codex\n");
            }
            else if (inputs === 1 && log.includes("Steer at milestones")) {
                inputs++;
                child.stdin.write(answer + "\n");
            }
        });
        child.stderr.setEncoding("utf8").on("data", (chunk) => { log += chunk; });
        assert.equal(await completed, 0, log);
        assert.equal(inputs, 2, log);
        assert.match(log, /Choose at meaningful decisions \(default\)/);
        assert.ok(readFileSync(join(project, "AGENTS.md"), "utf8").includes(saved));
        assert.equal(start(["--undo"]).status, 0);
    }
});
it("detects an existing agent, refreshes its check and preserves surrounding bytes on undo", () => {
    const path = join(project, "CLAUDE.md");
    const original = "\uFEFFLocal guidance  \r\n\r\n";
    // The pre-recommendation starter as written to a project without a known check.
    const previous = [
        "Answer simple questions directly. For work that changes this project, use the user's desired outcome to guide the change.",
        "Inspect what exists, then make the smallest change that delivers that outcome. Ask only when a missing decision affects the result.",
        "Run the smallest existing check that demonstrates the result, or try the changed behavior directly.",
        "If your change causes a check to fail, fix the cause and retry once. Finish with a sentence saying what you checked and what happened, including any remaining failure.",
        "",
    ].join("\n");
    const hash = createHash("sha256").update(previous).digest("hex");
    writeFileSync(path, original + "\r\n\r\n<!-- continuous-improvement:starter added " + hash + " -->\r\n" +
        previous.replace(/\n/g, "\r\n") + "<!-- continuous-improvement:starter-end -->\r\n");
    const upgrade = start();
    assert.equal(upgrade.status, 0, upgrade.text);
    assert.match(upgrade.text, /Recommended first step/);
    assert.match(readFileSync(path, "utf8"), /recommend one attainable improvement/);
    writeFileSync(join(project, "package.json"), JSON.stringify({ scripts: { test: "node --test" } }));
    const refreshed = start();
    assert.equal(refreshed.status, 0, refreshed.text);
    assert.doesNotMatch(refreshed.text, /Recommended first step/);
    const rules = readFileSync(path, "utf8");
    assert.ok(rules.startsWith(original));
    assert.match(rules, /Choose at meaningful decisions/);
    assert.match(rules, /npm test/);
    assert.match(rules, /three concise,? viable options/i);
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
