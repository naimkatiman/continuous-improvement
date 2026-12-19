// goal-drift-stop.test.mts — spawn integration test for the goal-drift Stop hook.
//
// The pure decision logic is covered in goal-drift-gate.test.mts. This exercises
// the I/O wrapper end-to-end: project-hash resolution, observations read, goal
// read, mode handling, and the block/warn/off output contract. CLAUDE_PROJECT_DIR
// is set so the hash is deterministic and git is never consulted.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { hashProjectRoot } from "../lib/gateguard-state.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const HOOK_PATH = join(__dirname, "..", "hooks", "goal-drift-stop.mjs");
const GOAL_PLAN = [
    "# Task Plan",
    "",
    "## Goal",
    "Implement OAuth login with JWT session tokens for the auth service.",
    "",
    "## Goal Keywords",
    "oauth, jwt, login, session",
    "",
].join("\n");
const LONG_TEXT = "Work summary. ".repeat(60); // ~840 chars, a substantive wrap-up
let home = "";
let project = "";
let transcriptPath = "";
function instinctsDirFor(projectRoot) {
    return join(home, ".claude", "instincts", hashProjectRoot(projectRoot));
}
function seedObservations(projectRoot, inputs) {
    const dir = instinctsDirFor(projectRoot);
    mkdirSync(dir, { recursive: true });
    const rows = inputs
        .map((input) => JSON.stringify({ ts: "2026-06-03T12:00:00Z", tool: "Edit", input_summary: input, output_summary: "" }))
        .join("\n");
    writeFileSync(join(dir, "observations.jsonl"), rows + "\n");
}
function runHook(mode, extra = {}, payload = { transcript_path: transcriptPath }) {
    const env = { ...process.env };
    delete env.CI_PLAN_TRAVEL;
    delete env.HOME;
    delete env.USERPROFILE;
    env.HOME = home;
    env.USERPROFILE = home;
    env.CLAUDE_PROJECT_DIR = project;
    env.CLAUDE_GOAL_DRIFT_GATE = mode;
    Object.assign(env, extra);
    const result = spawnSync(process.execPath, [HOOK_PATH], {
        input: JSON.stringify(payload),
        env,
        encoding: "utf8",
        timeout: 20000,
    });
    return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}
describe("goal-drift-stop hook", () => {
    beforeEach(() => {
        home = mkdtempSync(join(tmpdir(), "ci-gd-home-"));
        project = mkdtempSync(join(tmpdir(), "ci-gd-proj-"));
        writeFileSync(join(project, "task_plan.md"), GOAL_PLAN);
        transcriptPath = join(home, "transcript.jsonl");
        writeFileSync(transcriptPath, JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: LONG_TEXT }] } }) + "\n");
    });
    afterEach(() => {
        for (const dir of [home, project]) {
            try {
                rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
            }
            catch {
                // Windows stdio/handle linger
            }
        }
    });
    it("blocks a drifted wrap-up when mode=block", () => {
        seedObservations(project, ["src/marketing/banner.ts", "src/dashboard/widget.ts", "docs/roadmap.md"]);
        const { stdout } = runHook("block");
        const decision = JSON.parse(stdout.trim());
        assert.equal(decision.decision, "block");
        assert.match(decision.reason, /DRIFT/i);
    });
    it("blocks off-goal wrap-ups from supported direct reply fields with each host's Stop codec", () => {
        seedObservations(project, ["src/marketing/banner.ts", "src/dashboard/widget.ts", "docs/roadmap.md"]);
        for (const agent of ["codex", "devin", "gemini", "goose", "grok", "qwen"]) {
            const fixture = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "agent-matrix", agent + ".json"), "utf8"));
            const payload = { ...fixture.events.Stop.stdin, cwd: project, transcript_path: null };
            const key = agent === "gemini" ? "prompt_response" : "last_assistant_message";
            assert.equal(typeof payload[key], "string");
            payload[key] = LONG_TEXT;
            const result = runHook("block", { CI_AGENT: agent }, payload);
            assert.equal(result.status, 0, agent);
            const response = JSON.parse(result.stdout || "{}");
            assert.equal(response.decision, agent === "gemini" ? "deny" : "block", agent);
            assert.match(response.reason, /DRIFT/i);
        }
    });
    it("warns (never blocks) on drift when mode=warn", () => {
        seedObservations(project, ["src/marketing/banner.ts", "src/dashboard/widget.ts", "docs/roadmap.md"]);
        const { status, stdout, stderr } = runHook("warn");
        assert.equal(status, 0);
        assert.equal(stdout.trim(), "", "warn mode must not emit a block decision on stdout");
        assert.match(stderr, /goal-drift/);
    });
    it("is a no-op when mode=off", () => {
        seedObservations(project, ["src/marketing/banner.ts", "src/dashboard/widget.ts", "docs/roadmap.md"]);
        const { status, stdout, stderr } = runHook("off");
        assert.equal(status, 0);
        assert.equal(stdout.trim(), "");
        assert.equal(stderr.trim(), "");
    });
    it("does not block on-goal work even in block mode", () => {
        seedObservations(project, ["src/auth/oauth-login.ts", "src/auth/session.ts", "src/auth/jwt.ts"]);
        const { status, stdout } = runHook("block");
        assert.equal(status, 0);
        assert.equal(stdout.trim(), "", "on-goal work must not be blocked");
    });
    // Audit MCP-X1: this Goal Scope ran the hook into its 30 s timeout at every turn end.
    it("scores a plan whose Goal Scope repeats **/ in well under a second per path", () => {
        writeFileSync(join(project, "task_plan.md"), `${GOAL_PLAN}\n## Goal Scope\npaths: ${"**/".repeat(8)}nomatch.md\n`);
        seedObservations(project, Array.from({ length: 5 }, (_, i) => `/home/me/repo/${"a/".repeat(20)}file-${i}.ts`));
        const started = Date.now();
        const { status, stdout } = runHook("block");
        assert.equal(status, 0, "the hook finished before the spawn timeout");
        assert.ok(Date.now() - started < 5000, `took ${Date.now() - started} ms`);
        assert.equal(JSON.parse(stdout.trim()).decision, "block", "the off-goal log is still scored as drift");
    });
    // The plan of a branch lives in .plans/<branch>/ (lib/plan-paths.mjs). The
    // hook reads .git/HEAD for the branch, so a HEAD file is the whole fixture.
    describe("a plan that travels with its branch", () => {
        const OFF_GOAL = ["src/marketing/banner.ts", "src/dashboard/widget.ts", "docs/roadmap.md"];
        const ON_GOAL = ["src/auth/oauth-login.ts", "src/auth/session.ts", "src/auth/jwt.ts"];
        const BILLING_PLAN = [
            "# Task Plan",
            "",
            "## Goal",
            "Move invoice export to the billing queue.",
            "",
            "## Goal Keywords",
            "invoice, billing, queue, export",
            "",
        ].join("\n");
        function onBranch(branch) {
            mkdirSync(join(project, ".git"), { recursive: true });
            writeFileSync(join(project, ".git", "HEAD"), `ref: refs/heads/${branch}\n`);
        }
        function planIn(folder, plan) {
            mkdirSync(join(project, ".plans", folder), { recursive: true });
            writeFileSync(join(project, ".plans", folder, "task_plan.md"), plan);
        }
        it("reads the plan in the folder of the current branch", () => {
            rmSync(join(project, "task_plan.md"));
            onBranch("feat/oauth-login");
            planIn("feat-oauth-login", GOAL_PLAN);
            seedObservations(project, OFF_GOAL);
            const decision = JSON.parse(runHook("block").stdout.trim());
            assert.equal(decision.decision, "block");
            assert.match(decision.reason, /DRIFT/i);
        });
        it("reads it before a plan in the root, so a finished plan left in the root is not the goal", () => {
            // The root plan is about OAuth and the log is all OAuth work: scored
            // against the root plan this turn is on goal. The branch's plan is about
            // billing, so the same log has drifted.
            onBranch("feat/billing-queue");
            planIn("feat-billing-queue", BILLING_PLAN);
            seedObservations(project, ON_GOAL);
            const decision = JSON.parse(runHook("block").stdout.trim());
            assert.equal(decision.decision, "block");
        });
        it("still reads a plan in the root when the branch has no folder", () => {
            onBranch("feat/oauth-login");
            seedObservations(project, OFF_GOAL);
            const decision = JSON.parse(runHook("block").stdout.trim());
            assert.equal(decision.decision, "block");
        });
        it("does not read the folder of another branch", () => {
            rmSync(join(project, "task_plan.md"));
            onBranch("feat/oauth-login");
            planIn("feat-billing-queue", GOAL_PLAN);
            seedObservations(project, OFF_GOAL);
            const { status, stdout } = runHook("block");
            assert.equal(status, 0);
            assert.equal(stdout.trim(), "", "with no goal for this branch there is nothing to drift from");
        });
        it("reads only the root with CI_PLAN_TRAVEL=off", () => {
            onBranch("feat/billing-queue");
            planIn("feat-billing-queue", BILLING_PLAN);
            seedObservations(project, ON_GOAL);
            const { status, stdout } = runHook("block", { CI_PLAN_TRAVEL: "off" });
            assert.equal(status, 0);
            assert.equal(stdout.trim(), "", "the root plan is about OAuth, and the log is OAuth work");
        });
    });
    describe("tail reading and NO_GOAL short-circuit", () => {
        it("reads the last assistant text across chunk boundaries with multi-byte UTF-8 in a large transcript", () => {
            seedObservations(project, ["src/marketing/banner.ts", "src/dashboard/widget.ts", "docs/roadmap.md"]);
            const filler = JSON.stringify({ type: "user", message: { content: "x".repeat(4096) } }) + "\n";
            const utf8Reply = "Résumé — ".repeat(120) + "✓ done";
            const assistant = JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: utf8Reply }] } }) + "\n";
            const trailingUser = JSON.stringify({ type: "user", message: { content: "ok" } }) + "\n";
            // Span well beyond one 256 KiB tail chunk and put multi-byte UTF-8 across the tail boundary.
            const bigTranscript = join(home, "big-transcript.jsonl");
            writeFileSync(bigTranscript, filler.repeat(300) + assistant + filler.repeat(80) + trailingUser);
            const { status, stdout } = runHook("block", {}, { transcript_path: bigTranscript });
            assert.equal(status, 0);
            const decision = JSON.parse(stdout.trim());
            assert.equal(decision.decision, "block");
            assert.match(decision.reason, /DRIFT/i);
        });
        it("scores only the last 100 observations when the observation log spans multiple tail chunks", () => {
            const dir = instinctsDirFor(project);
            mkdirSync(dir, { recursive: true });
            const padding = "p".repeat(3000);
            const oldOnGoal = Array.from({ length: 30 }, (_, i) => JSON.stringify({ ts: "2026-06-03T12:00:00Z", tool: "Edit", input_summary: `src/auth/oauth-login-${i}.ts`, output_summary: padding }));
            const recentOffGoal = Array.from({ length: 100 }, (_, i) => JSON.stringify({ ts: "2026-06-03T12:05:00Z", tool: "Edit", input_summary: `src/marketing/banner-${i}.ts`, output_summary: padding }));
            writeFileSync(join(dir, "observations.jsonl"), [...oldOnGoal, ...recentOffGoal].join("\n") + "\n");
            const { status, stdout } = runHook("block");
            assert.equal(status, 0);
            assert.equal(JSON.parse(stdout.trim()).decision, "block", "oldest on-goal rows outside the 100-row tail must not dilute recent drift");
        });
        it("persists NO_GOAL without blocking when no goal file exists", () => {
            rmSync(join(project, "task_plan.md"));
            const { status, stdout } = runHook("block");
            assert.equal(status, 0);
            assert.equal(stdout.trim(), "");
            const state = JSON.parse(readFileSync(join(instinctsDirFor(project), "goal-drift-state.json"), "utf8"));
            assert.equal(state.status, "no-goal");
            assert.equal(state.action, "allow");
        });
    });
});
