// mcp-plan-travel.test.mts — the planning tools write and read the folder of
// the current branch (lib/plan-paths.mjs), and the goal check finds the same
// file the goal-drift hook does.
//
// Each test runs the server once: every request goes in on stdin, the server
// answers them in order and exits when stdin closes. The project is a temp
// folder whose .git/HEAD is written by hand, so no git process is involved.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const MCP_SERVER = join(__dirname, "..", "bin", "mcp-server.mjs");
const PLAN = (goal) => `# Task Plan\n\n## Goal\n${goal}\n\n## Status\nIn progress\n\n## Phases\n- [x] Research\n- [ ] Execute\n`;
let home = "";
let project = "";
function onBranch(branch) {
    mkdirSync(join(project, ".git"), { recursive: true });
    writeFileSync(join(project, ".git", "HEAD"), `ref: refs/heads/${branch}\n`);
}
function folder(slug) {
    return join(project, ".plans", slug);
}
/** Runs the tool calls in one server and gives the text of each reply, in order. */
function tools(calls, extra = {}) {
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
        if (/^(CI_|CLAUDE_|GATEGUARD_)/i.test(key))
            delete env[key];
    }
    Object.assign(env, { HOME: home, USERPROFILE: home, CLAUDE_PROJECT_DIR: project }, extra);
    const lines = [
        { jsonrpc: "2.0", id: "init", method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "plan-travel-test", version: "0" } } },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        ...calls.map(([name, args], index) => ({ jsonrpc: "2.0", id: `call-${index}`, method: "tools/call", params: { name, arguments: args } })),
    ];
    const result = spawnSync(process.execPath, [MCP_SERVER, "--mode", "expert"], {
        cwd: project,
        env,
        input: lines.map((line) => JSON.stringify(line)).join("\n") + "\n",
        encoding: "utf8",
    });
    const replies = new Map();
    for (const line of (result.stdout ?? "").split("\n")) {
        if (!line.trim())
            continue;
        const message = JSON.parse(line);
        if (typeof message.id === "string" && message.result?.content)
            replies.set(message.id, message.result.content[0].text);
    }
    return calls.map((_, index) => {
        const text = replies.get(`call-${index}`);
        assert.ok(text !== undefined, `no reply to call ${index}: ${result.stdout}\n${result.stderr}`);
        return text;
    });
}
describe("planning tools: a plan that travels with its branch", () => {
    beforeEach(() => {
        home = mkdtempSync(join(tmpdir(), "ci-plan-travel-home-"));
        project = mkdtempSync(join(tmpdir(), "ci-plan-travel-proj-"));
    });
    afterEach(() => {
        for (const dir of [home, project])
            rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    });
    it("ci_plan_init writes the three files to the folder of the branch, and says where and what to do with them", () => {
        onBranch("feat/new-store");
        const [init] = tools([["ci_plan_init", { goal: "Move the store to the new schema" }]]);
        for (const name of ["task_plan.md", "findings.md", "progress.md"]) {
            assert.ok(existsSync(join(folder("feat-new-store"), name)), `${name} is not in the folder of the branch`);
            assert.ok(!existsSync(join(project, name)), `${name} was written to the root`);
        }
        assert.match(readFileSync(join(folder("feat-new-store"), "task_plan.md"), "utf8"), /Move the store to the new schema/);
        assert.match(init, /\*\*Project root:\*\* /);
        assert.match(init, /\*\*Plan folder:\*\* \.plans\/feat-new-store \(branch feat\/new-store\)/);
        assert.match(init, /Commit these files with the work they describe/);
        assert.match(init, /unless this project's rules say the agent does not commit/);
    });
    it("ci_plan_init writes to the root with CI_PLAN_TRAVEL=off, and its reply is the one from before", () => {
        onBranch("feat/new-store");
        const [init] = tools([["ci_plan_init", { goal: "Move the store to the new schema" }]], { CI_PLAN_TRAVEL: "off" });
        for (const name of ["task_plan.md", "findings.md", "progress.md"])
            assert.ok(existsSync(join(project, name)), name);
        assert.ok(!existsSync(join(project, ".plans")));
        assert.doesNotMatch(init, /Plan folder/);
        assert.doesNotMatch(init, /Commit these files/);
    });
    it("ci_plan_init writes to the root where there is no repository", () => {
        const [init] = tools([["ci_plan_init", { goal: "Move the store to the new schema" }]]);
        assert.ok(existsSync(join(project, "task_plan.md")));
        assert.ok(!existsSync(join(project, ".plans")));
        assert.doesNotMatch(init, /Plan folder/);
    });
    it("ci_plan_init never overwrites a file in the folder of the branch unless forced", () => {
        onBranch("feat/new-store");
        mkdirSync(folder("feat-new-store"), { recursive: true });
        const kept = join(folder("feat-new-store"), "task_plan.md");
        writeFileSync(kept, "# Task Plan\n\n## Status\nHers, half done\n");
        const [init] = tools([["ci_plan_init", { goal: "Another goal" }]]);
        assert.equal(readFileSync(kept, "utf8"), "# Task Plan\n\n## Status\nHers, half done\n");
        assert.match(init, /task_plan\.md: preserved/);
        assert.match(init, /findings\.md: created/);
    });
    it("ci_plan_status and ci_goal_check read the plan of the branch before the one in the root", () => {
        onBranch("feat/new-store");
        writeFileSync(join(project, "task_plan.md"), PLAN("The finished goal of an older task"));
        mkdirSync(folder("feat-new-store"), { recursive: true });
        writeFileSync(join(folder("feat-new-store"), "task_plan.md"), PLAN("Move the store to the new schema"));
        const [status, check] = tools([["ci_plan_status", { include_contents: true }], ["ci_goal_check", {}]]);
        assert.match(status, /\*\*Plan folder:\*\* \.plans\/feat-new-store \(branch feat\/new-store\)/);
        assert.match(status, /Move the store to the new schema/);
        assert.doesNotMatch(status, /The finished goal of an older task/);
        assert.ok(check.includes(`**Goal source:** ${join(folder("feat-new-store"), "task_plan.md")}`), check);
    });
    it("both still read a plan in the root when the branch has no folder", () => {
        onBranch("feat/new-store");
        writeFileSync(join(project, "task_plan.md"), PLAN("A plan written before this change"));
        const [status, check] = tools([["ci_plan_status", { include_contents: true }], ["ci_goal_check", {}]]);
        assert.match(status, /A plan written before this change/);
        assert.doesNotMatch(status, /Plan folder/);
        assert.ok(check.includes(`**Goal source:** ${join(project, "task_plan.md")}`), check);
    });
    it("neither reads the folder of another branch, and ci_plan_status names it as not read", () => {
        onBranch("feat/new-store");
        mkdirSync(folder("fix-old-bug"), { recursive: true });
        writeFileSync(join(folder("fix-old-bug"), "task_plan.md"), PLAN("Somebody else's goal"));
        const [status, check] = tools([["ci_plan_status", { include_contents: true }], ["ci_goal_check", {}]]);
        assert.match(status, /No planning files found in /);
        assert.match(status, /not read: fix-old-bug/);
        assert.doesNotMatch(status, /Somebody else's goal/);
        assert.match(check, /No goal source found/);
        assert.ok(check.includes(join(folder("feat-new-store"), "task_plan.md")), "the reply says it looked in the folder of the branch");
    });
    it("with CI_PLAN_TRAVEL=off both read the root only", () => {
        onBranch("feat/new-store");
        writeFileSync(join(project, "task_plan.md"), PLAN("The plan in the root"));
        mkdirSync(folder("feat-new-store"), { recursive: true });
        writeFileSync(join(folder("feat-new-store"), "task_plan.md"), PLAN("The plan of the branch"));
        const [status, check] = tools([["ci_plan_status", { include_contents: true }], ["ci_goal_check", {}]], { CI_PLAN_TRAVEL: "off" });
        assert.match(status, /The plan in the root/);
        assert.ok(check.includes(`**Goal source:** ${join(project, "task_plan.md")}`), check);
    });
});
