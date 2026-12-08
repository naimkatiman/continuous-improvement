/**
 * RED-phase test for the runtime PreToolUse gateguard hook.
 *
 * Spec: docs(gateguard) PR #105 amended the docs to call the runtime hook
 * "roadmap, not bundled." Issue #106 tracks the actual hook implementation.
 * This file is the failing test that GREEN-phase work must turn green.
 *
 * The hook contract follows Claude Code's PreToolUse format:
 *   stdin  : JSON { tool_name, tool_input }
 *   stdout : empty on allow (no output = no opinion); on deny the
 *            { hookSpecificOutput: { hookEventName: "PreToolUse",
 *              permissionDecision: "deny", permissionDecisionReason } } shape
 *   exit   : 0 always (decision is in stdout)
 *
 * Three-stage gate (per skills/gateguard.md), which the file gate applies under
 * CI_GATEGUARD_FILE_GATE=strict (every spawn here sets it; the default mode,
 * evidence, is covered by gateguard-evidence.test.mts):
 *   1. DENY  — first Edit/Write/MultiEdit/destructive-Bash blocked, message
 *              names the facts the agent must present
 *   2. FORCE — agent presents facts (out of band — model-side discipline)
 *   3. ALLOW — once a per-session marker exists for the file, retry passes
 *
 * Read-only and exploratory tools (Read, Grep, Glob, routine Bash) bypass
 * the gate so the agent can investigate without tripping itself.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, before, after } from "node:test";
import { fileURLToPath } from "node:url";
import { MAX_CLEARED_FILES } from "../lib/gateguard-state.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const HOOK_PATH = join(REPO_ROOT, "hooks", "gateguard.mjs");
// Every spawn in this file pins CI_GATEGUARD_FILE_GATE to this mode. The file
// gate cases here are the fact-list gate: deny the first mutating call per
// file, allow the retry once a clearance is recorded. That is the `strict`
// mode since the default became `evidence`, which
// src/test/gateguard-evidence.test.mts covers.
const FILE_GATE_MODE = "strict";
// Spawn the hook with an explicit env. CI_GATEGUARD_EXCLUDE is pinned to ""
// unless a test sets it: an operator's shell may export a catch-all exclusion
// (this host does), and inheriting it silently turns every DENY case here into
// an allow. The suite must not depend on the host's gate configuration.
function runHookRaw(toolName, toolInput, sessionDir, extraEnv = {}) {
    const payload = JSON.stringify({ tool_name: toolName, tool_input: toolInput });
    const result = spawnSync(process.execPath, [HOOK_PATH], {
        input: payload,
        encoding: "utf8",
        env: {
            ...process.env,
            CI_GATEGUARD_EXCLUDE: "",
            CI_GATEGUARD_FILE_GATE: FILE_GATE_MODE,
            GATEGUARD_SESSION_DIR: sessionDir,
            ...extraEnv,
        },
    });
    assert.equal(result.status, 0, `hook exited non-zero: ${result.stderr}`);
    const stdout = result.stdout.trim();
    if (stdout === "")
        return { decision: "allow", stderr: result.stderr };
    const parsed = JSON.parse(stdout);
    const out = parsed.hookSpecificOutput;
    assert.equal(out?.hookEventName, "PreToolUse", "deny output names the hook event");
    assert.equal(out?.permissionDecision, "deny", "non-empty output must be a deny");
    return { decision: "block", reason: out?.permissionDecisionReason, stderr: result.stderr };
}
function runHook(toolName, toolInput, sessionDir) {
    const payload = JSON.stringify({ tool_name: toolName, tool_input: toolInput });
    const result = spawnSync(process.execPath, [HOOK_PATH], {
        input: payload,
        encoding: "utf8",
        env: {
            ...process.env,
            CI_GATEGUARD_EXCLUDE: "",
            CI_GATEGUARD_FILE_GATE: FILE_GATE_MODE,
            GATEGUARD_SESSION_DIR: sessionDir,
        },
    });
    assert.equal(result.status, 0, `hook exited non-zero: ${result.stderr}`);
    const stdout = result.stdout.trim();
    // Allow is empty stdout (no opinion). Anything else must be the documented
    // PreToolUse deny shape — a bare { decision: "allow" } fails Claude Code's
    // hook-output schema validation.
    if (stdout === "")
        return { decision: "allow" };
    const parsed = JSON.parse(stdout);
    const out = parsed.hookSpecificOutput;
    assert.equal(out?.hookEventName, "PreToolUse", "deny output names the hook event");
    assert.equal(out?.permissionDecision, "deny", "non-empty output must be a deny");
    return { decision: "block", reason: out?.permissionDecisionReason };
}
function seedClearedFiles(sessionDir, files) {
    writeFileSync(join(sessionDir, "gateguard-session.json"), `${JSON.stringify({
        created_at: new Date().toISOString(),
        cleared_files: Object.fromEntries(files.map((file) => [file, { cleared_at: new Date().toISOString() }])),
    }, null, 2)}\n`);
}
describe("hooks/gateguard.mjs (runtime PreToolUse hook — issue #106)", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-test-"));
    });
    after(() => {
        if (sessionDir) {
            rmSync(sessionDir, { recursive: true, force: true });
        }
    });
    describe("existence", () => {
        it("hooks/gateguard.mjs is present in the repo", () => {
            assert.ok(existsSync(HOOK_PATH), `expected ${HOOK_PATH} to exist — see issue #106 acceptance criteria`);
        });
        it("hooks/gateguard.mjs is wired as the first PreToolUse hook in the plugin bundle", () => {
            // The runtime hooks.json is generated into the plugin bundle by the build,
            // not into the repo-root hooks/. Source-of-truth lives in
            // src/lib/plugin-metadata.mts → getPluginHooksConfig().
            // readFileSync + JSON.parse — avoids Node's ESM URL scheme requirement on
            // Windows (`import("d:\\...")` fails with ERR_UNSUPPORTED_ESM_URL_SCHEME).
            const hooksJsonPath = join(REPO_ROOT, "plugins", "continuous-improvement", "hooks", "hooks.json");
            assert.ok(existsSync(hooksJsonPath), "plugin-bundle hooks.json should exist");
            const hooksJson = JSON.parse(readFileSync(hooksJsonPath, "utf8"));
            const preToolUse = hooksJson.hooks.PreToolUse;
            assert.ok(Array.isArray(preToolUse) && preToolUse.length > 0, "PreToolUse hooks present");
            const first = preToolUse[0].hooks[0];
            assert.match(first.command, /gateguard\.mjs/, "first PreToolUse hook must be gateguard");
        });
    });
    describe("DENY stage — first mutating tool call blocks", () => {
        it("first Write call is blocked with a fact-list reason", () => {
            const decision = runHook("Write", { file_path: "scratch.txt", content: "hello" }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /import|require|Glob|user'?s? .*instruction/i);
        });
        it("first Write call with an empty file_path falls back to <unknown>", () => {
            const decision = runHook("Write", { file_path: "", content: "hello" }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /Before creating <unknown>, present these facts:/);
        });
        it("first Edit call is blocked with a fact-list reason", () => {
            const decision = runHook("Edit", { file_path: "src/lib/plugin-metadata.mts", old_string: "x", new_string: "y" }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /import|public function|user'?s? .*instruction/i);
        });
        it("destructive Bash (rm -rf) is blocked with rollback-plan demand", () => {
            const decision = runHook("Bash", { command: "rm -rf node_modules" }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /rollback|delete|destructive/i);
        });
        it("MultiEdit blocks when one edited file has clearance and another does not", () => {
            seedClearedFiles(sessionDir, ["already-cleared.txt"]);
            const decision = runHook("MultiEdit", {
                edits: [
                    { file_path: "already-cleared.txt", old_string: "x", new_string: "y" },
                    { file_path: "needs-clearance.txt", old_string: "a", new_string: "b" },
                ],
            }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /Before editing 2 files \(already-cleared\.txt, needs-clearance\.txt\)/);
            assert.match(decision.reason ?? "", /already-cleared\.txt/);
            assert.match(decision.reason ?? "", /needs-clearance\.txt/);
        });
        it("MultiEdit with facts does not exceed the per-session cap", () => {
            const capSessionDir = mkdtempSync(join(tmpdir(), "gateguard-cap-test-"));
            try {
                // Two slots below the cap, then a five-file batch: the batch would cross it.
                const seeded = Array.from({ length: MAX_CLEARED_FILES - 2 }, (_, index) => `seed-${index + 1}.txt`);
                seedClearedFiles(capSessionDir, seeded);
                const edits = Array.from({ length: 5 }, (_, index) => ({
                    file_path: `batch-${index + 1}.txt`,
                    old_string: "x",
                    new_string: "y",
                }));
                const decision = runHook("MultiEdit", { edits, _gateguard_facts_presented: true }, capSessionDir);
                assert.equal(decision.decision, "block", "cap-exceeding multi-edit should be blocked");
                const state = JSON.parse(readFileSync(join(capSessionDir, "gateguard-session.json"), "utf8"));
                assert.ok((state.cleared_files ? Object.keys(state.cleared_files).length : 0) <= MAX_CLEARED_FILES);
            }
            finally {
                rmSync(capSessionDir, { recursive: true, force: true });
            }
        });
    });
    describe("ALLOW stage — read-only and exploratory tools bypass the gate", () => {
        it("Read is allowed without facts", () => {
            const decision = runHook("Read", { file_path: "README.md" }, sessionDir);
            assert.equal(decision.decision, "allow");
        });
        it("Grep is allowed without facts", () => {
            const decision = runHook("Grep", { pattern: "TODO" }, sessionDir);
            assert.equal(decision.decision, "allow");
        });
        it("Glob is allowed without facts", () => {
            const decision = runHook("Glob", { pattern: "**/*.ts" }, sessionDir);
            assert.equal(decision.decision, "allow");
        });
        it("routine Bash (git status) is allowed", () => {
            const decision = runHook("Bash", { command: "git status" }, sessionDir);
            assert.equal(decision.decision, "allow");
        });
    });
    describe("ALLOW stage — retry after gate clearance passes", () => {
        it("Write to a path that has cleared the gate is allowed", () => {
            const file = "scratch-cleared.txt";
            const blocked = runHook("Write", { file_path: file, content: "x" }, sessionDir);
            assert.equal(blocked.decision, "block", "first write blocks");
            // FORCE stage is model-side — the agent presents facts out of band.
            // The hook records gate clearance via per-session state. Simulate that
            // clearance by re-invoking with a clearance signal: the second call
            // carries `_gateguard_facts_presented: true` to indicate the agent has
            // satisfied the gate. Implementation detail of the hook contract.
            const allowed = runHook("Write", { file_path: file, content: "x", _gateguard_facts_presented: true }, sessionDir);
            assert.equal(allowed.decision, "allow", "second write with facts allowed");
        });
        it("MultiEdit with facts clears every edited file and allows a retry", () => {
            const edits = [
                { file_path: "multi-a.txt", old_string: "x", new_string: "y" },
                { file_path: "multi-b.txt", old_string: "p", new_string: "q" },
            ];
            const blocked = runHook("MultiEdit", { edits }, sessionDir);
            assert.equal(blocked.decision, "block", "first multi-edit blocks");
            const allowed = runHook("MultiEdit", { edits, _gateguard_facts_presented: true }, sessionDir);
            assert.equal(allowed.decision, "allow", "multi-edit with facts is allowed");
            const retry = runHook("MultiEdit", { edits }, sessionDir);
            assert.equal(retry.decision, "allow", "retry is allowed after all files are cleared");
        });
    });
    describe("canonical clearance + block-reason clearance action", () => {
        it("recognizes a clearance across drive-case and separator forms", () => {
            const dir = mkdtempSync(join(tmpdir(), "gateguard-canon-"));
            try {
                seedClearedFiles(dir, ["d:/proj/file.ts"]);
                const decision = runHook("Write", { file_path: "D:\\proj\\file.ts", content: "x" }, dir);
                assert.equal(decision.decision, "allow", "a file cleared as d:/proj/file.ts must be allowed when received as D:\\proj\\file.ts");
            }
            finally {
                rmSync(dir, { recursive: true, force: true });
            }
        });
        it("block reason names the in-harness clearance action", () => {
            const dir = mkdtempSync(join(tmpdir(), "gateguard-reason-"));
            try {
                const decision = runHook("Write", { file_path: "fresh-file.ts", content: "x" }, dir);
                assert.equal(decision.decision, "block");
                assert.match(decision.reason ?? "", /ci_gateguard_clear|gateguard-clear\.mjs/);
                // Route B must advertise state_path so the agent passes the session-scoped
                // path to ci_gateguard_clear; without it the MCP clear falls back to the
                // unscoped canonical dir and misses the session state.
                assert.match(decision.reason ?? "", /state_path:/);
            }
            finally {
                rmSync(dir, { recursive: true, force: true });
            }
        });
        // Audit HOOK-02: the printed command ran a $(...) or backticks in a file name,
        // and cleared posts..tsx for posts.$postId.tsx. Run it in bash as printed.
        const hasBash = spawnSync("bash", ["-c", "exit 0"], { stdio: "ignore" }).status === 0;
        it("the printed clear command, run in bash, runs nothing from the file name and clears that file", { skip: !hasBash && "bash not on PATH" }, () => {
            const dir = mkdtempSync(join(tmpdir(), "gateguard-esc-"));
            try {
                for (const name of ["posts.$postId.tsx", "$(touch pwned-1).ts", "a`touch pwned-2`.ts", 'a"b.ts', "it's.ts", "$HOME.ts"]) {
                    const file = join(dir, name);
                    const decision = runHook("Write", { file_path: file, content: "x" }, dir);
                    assert.equal(decision.decision, "block", name);
                    const cliLine = (decision.reason ?? "").split("\n").find((line) => line.includes("gateguard-clear.mjs")) ?? "";
                    const command = cliLine.slice(cliLine.indexOf("node "));
                    const cleared = spawnSync("bash", ["-c", command], { cwd: dir, encoding: "utf8" });
                    assert.equal(cleared.status, 0, `${name}: ${command}\n${cleared.stderr}`);
                    assert.equal(runHook("Write", { file_path: file, content: "x" }, dir).decision, "allow", `${name}: cleared as printed`);
                }
                assert.ok(!existsSync(join(dir, "pwned-1")) && !existsSync(join(dir, "pwned-2")), "nothing in a file name ran");
            }
            finally {
                rmSync(dir, { recursive: true, force: true });
            }
        });
        it("block reason CLI command uses a resolved path, not the literal ${CLAUDE_PLUGIN_ROOT}", () => {
            const dir = mkdtempSync(join(tmpdir(), "gateguard-resolved-"));
            try {
                const decision = runHook("Write", { file_path: "fresh-resolved.ts", content: "x" }, dir);
                assert.equal(decision.decision, "block");
                const reason = decision.reason ?? "";
                assert.doesNotMatch(reason, /\$\{CLAUDE_PLUGIN_ROOT\}/, "block reason must not print the unexpanded ${CLAUDE_PLUGIN_ROOT} — it is empty in the agent shell");
                const cliLine = reason.split("\n").find((line) => line.includes("gateguard-clear.mjs")) ?? "";
                assert.match(cliLine, /bin\/gateguard-clear\.mjs/, "CLI path must resolve to the bin script");
                assert.match(cliLine, /--state/, "CLI command must pass --state for resolution-proof clearance");
            }
            finally {
                rmSync(dir, { recursive: true, force: true });
            }
        });
    });
});
// RISA 1 / G3 — the destructive-bash scan must not match patterns that appear
// only inside the PROSE of a commit message or PR body. A verified commit whose
// message mentions "drop"/"format"/"truncate" was being stranded on its own
// wording. Genuine destructive commands (the verb is command syntax, not quoted
// prose) must still gate.
describe("hooks/gateguard.mjs — destructive-bash message-arg carve-out (RISA 1 / G3)", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-msgarg-"));
    });
    after(() => {
        rmSync(sessionDir, { recursive: true, force: true });
    });
    it("git commit -m with destructive words in the message is allowed", () => {
        const decision = runHook("Bash", { command: 'git commit -m "refactor: drop the stale format helper"' }, sessionDir);
        assert.equal(decision.decision, "allow", "commit-message prose must not trip the destructive gate");
    });
    it("gh pr create --body with destructive words in the body is allowed", () => {
        const decision = runHook("Bash", { command: 'gh pr create --title "cleanup" --body "truncate the logs and remove old files"' }, sessionDir);
        assert.equal(decision.decision, "allow", "PR-body prose must not trip the destructive gate");
    });
    it("git commit -m with single-quoted destructive prose is allowed", () => {
        const decision = runHook("Bash", { command: "git commit -m 'drop table cleanup: rename the format column'" }, sessionDir);
        assert.equal(decision.decision, "allow", "single-quoted message prose must not trip the gate");
    });
    it("git branch -D (genuine destructive) still blocks despite a benign context", () => {
        const decision = runHook("Bash", { command: "git branch -D feat/old-branch" }, sessionDir);
        assert.equal(decision.decision, "block", "force-delete branch must still gate");
        assert.match(decision.reason ?? "", /rollback|delete|destructive/i);
    });
    it("rm -rf outside any quoted message still blocks", () => {
        const decision = runHook("Bash", { command: "rm -rf node_modules" }, sessionDir);
        assert.equal(decision.decision, "block", "rm -rf must still gate");
    });
    it("a destructive command hidden in bash -c is NOT carved out (-c is not a message flag)", () => {
        const decision = runHook("Bash", { command: 'bash -c "rm -rf /tmp/x"' }, sessionDir);
        assert.equal(decision.decision, "block", "bash -c carries a command to run, not prose — must still gate");
    });
    it("a plain benign commit message is allowed (no regression)", () => {
        const decision = runHook("Bash", { command: 'git commit -m "add gateguard tests"' }, sessionDir);
        assert.equal(decision.decision, "allow");
    });
});
// RISA 2 / G2 — opt-in target lock. CI_GATEGUARD_TARGET_LOCK=block denies a
// mutating call whose ABSOLUTE target resolves outside the session project root
// (the wrong-repo / wrong-worktree write a fact-list can't catch). Default off:
// no path is checked and behaviour is unchanged.
describe("hooks/gateguard.mjs — target lock (RISA 2 / G2)", () => {
    const ROOT = "d:/proj/root";
    function runTargetHook(toolInput, opts) {
        const dir = mkdtempSync(join(tmpdir(), "gateguard-target-"));
        try {
            const env = {
                ...process.env,
                CI_GATEGUARD_EXCLUDE: "",
                CI_GATEGUARD_FILE_GATE: FILE_GATE_MODE,
                GATEGUARD_SESSION_DIR: dir,
                CLAUDE_PROJECT_DIR: opts.projectRoot ?? ROOT,
            };
            if (opts.targetLock === undefined)
                delete env.CI_GATEGUARD_TARGET_LOCK;
            else
                env.CI_GATEGUARD_TARGET_LOCK = opts.targetLock;
            const payload = JSON.stringify({ tool_name: "Write", tool_input: toolInput });
            const result = spawnSync(process.execPath, [HOOK_PATH], { input: payload, encoding: "utf8", env });
            assert.equal(result.status, 0, `hook exited non-zero: ${result.stderr}`);
            const stdout = result.stdout.trim();
            if (stdout === "")
                return { decision: "allow" };
            const parsed = JSON.parse(stdout);
            return { decision: "block", reason: parsed.hookSpecificOutput?.permissionDecisionReason };
        }
        finally {
            rmSync(dir, { recursive: true, force: true });
        }
    }
    it("absolute in-root target hits the normal fact gate, not the mismatch reason", () => {
        const decision = runTargetHook({ file_path: "d:/proj/root/src/x.ts", content: "y" }, { targetLock: "block" });
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /import|require|present these facts/i);
        assert.doesNotMatch(decision.reason ?? "", /outside the session project root/i);
    });
    it("absolute out-of-root target is denied with an identity-mismatch reason when locked", () => {
        const decision = runTargetHook({ file_path: "d:/other/repo/x.ts", content: "y" }, { targetLock: "block" });
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /outside the session project root/i);
        assert.match(decision.reason ?? "", /d:\/other\/repo\/x\.ts/i);
        assert.match(decision.reason ?? "", /d:\/proj\/root/i);
    });
    it("out-of-root target with target lock UNSET falls back to the normal fact gate (default off)", () => {
        const decision = runTargetHook({ file_path: "d:/other/repo/x.ts", content: "y" }, { targetLock: undefined });
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /present these facts/i);
        assert.doesNotMatch(decision.reason ?? "", /outside the session project root/i);
    });
    it("relative target is never target-locked (resolves under cwd)", () => {
        const decision = runTargetHook({ file_path: "src/x.ts", content: "y" }, { targetLock: "block" });
        assert.equal(decision.decision, "block");
        assert.doesNotMatch(decision.reason ?? "", /outside the session project root/i);
    });
    it("a sibling dir sharing the root's name prefix is treated as outside", () => {
        const decision = runTargetHook({ file_path: "d:/proj/rootX/x.ts", content: "y" }, { targetLock: "block" });
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /outside the session project root/i);
    });
});
// RISA 3 / G1 — an unquoted @{u}/@{upstream} git ref makes Claude Code's Bash
// parser trip on the braces and block post-hoc, costing a retry. Deny it
// pre-emptively with the exact quoted replacement so the fix lands first.
// Quoted refs pass untouched; commands with no @{ are never affected.
describe("hooks/gateguard.mjs — unquoted @{u} brace-ref detector (RISA 3 / G1)", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-brace-"));
    });
    after(() => {
        rmSync(sessionDir, { recursive: true, force: true });
    });
    it("unquoted @{u}...HEAD is blocked with the quoted fix in the reason", () => {
        const decision = runHook("Bash", { command: "git rev-list --left-right --count @{u}...HEAD" }, sessionDir);
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /@\{u\}/);
        assert.match(decision.reason ?? "", /'@\{u\}\.\.\.HEAD'/, "reason prints the quoted replacement");
    });
    it("unquoted @{upstream} is blocked", () => {
        const decision = runHook("Bash", { command: "git log @{upstream}..HEAD --oneline" }, sessionDir);
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /@\{upstream\}/);
    });
    it("a PowerShell hashtable is allowed", () => {
        const decision = runHook("Bash", { command: '$headers = @{ Authorization = "Bearer token"; Accept = "application/json" }' }, sessionDir);
        assert.equal(decision.decision, "allow", "PowerShell hashtable syntax is not a Git brace ref");
    });
    it("a PowerShell hashtable with a quoted closing brace in its key is allowed", () => {
        const decision = runHook("Bash", { command: "$headers = @{ 'a}' = 1 }" }, sessionDir);
        assert.equal(decision.decision, "allow");
    });
    it("a comment-only PowerShell hashtable is allowed", () => {
        const decision = runHook("Bash", { command: "$headers = @{\n  # populated later\n}" }, sessionDir);
        assert.equal(decision.decision, "allow");
    });
    it("an unquoted Git date selector is blocked", () => {
        const decision = runHook("Bash", { command: "git show HEAD@{yesterday}" }, sessionDir);
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /@\{yesterday\}/);
    });
    it("a single-quoted @{u} ref is allowed (already safe)", () => {
        const decision = runHook("Bash", { command: "git rev-list --left-right --count '@{u}...HEAD'" }, sessionDir);
        assert.equal(decision.decision, "allow", "a quoted brace ref must pass untouched");
    });
    it("a double-quoted @{u} ref is allowed", () => {
        const decision = runHook("Bash", { command: 'git rev-parse "@{u}"' }, sessionDir);
        assert.equal(decision.decision, "allow");
    });
    it("a command with no brace ref is unaffected", () => {
        const decision = runHook("Bash", { command: "git status --porcelain=v1" }, sessionDir);
        assert.equal(decision.decision, "allow");
    });
    it("the brace check fires before the destructive gate (git reset --hard @{u})", () => {
        const decision = runHook("Bash", { command: "git reset --hard @{u}" }, sessionDir);
        assert.equal(decision.decision, "block");
        // The quoted-fix form only appears in the brace reason, never the destructive
        // rollback demand — this proves the brace check surfaces first.
        assert.match(decision.reason ?? "", /'@\{u\}'/, "brace fix surfaces first, before the destructive rollback demand");
    });
});
// Session isolation: the cap and clearance state must NOT bleed across
// concurrent same-day sessions. Drives the production path (no
// GATEGUARD_SESSION_DIR override) with HOME/USERPROFILE pinned to a temp dir so
// the hook resolves its own session-scoped dir from the stdin session_id.
describe("hooks/gateguard.mjs — per-session isolation (no shared cap)", () => {
    let tempHome = "";
    before(() => {
        tempHome = mkdtempSync(join(tmpdir(), "gg-session-iso-"));
    });
    after(() => {
        rmSync(tempHome, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    });
    function runScoped(sessionId, toolInput) {
        const env = {
            ...process.env,
            CI_GATEGUARD_EXCLUDE: "",
            CI_GATEGUARD_FILE_GATE: FILE_GATE_MODE,
            HOME: tempHome,
            USERPROFILE: tempHome,
            CLAUDE_PROJECT_DIR: "d:/proj/iso",
        };
        delete env.GATEGUARD_SESSION_DIR;
        const payload = JSON.stringify({ tool_name: "Edit", tool_input: toolInput, session_id: sessionId });
        const result = spawnSync(process.execPath, [HOOK_PATH], { input: payload, encoding: "utf8", env });
        assert.equal(result.status, 0, `hook exited non-zero: ${result.stderr}`);
        const stdout = result.stdout.trim();
        if (stdout === "")
            return { decision: "allow" };
        const parsed = JSON.parse(stdout);
        return { decision: "block", reason: parsed.hookSpecificOutput?.permissionDecisionReason };
    }
    it("clearing a file in session A does not clear it in session B", () => {
        const file = "d:/proj/iso/a.ts";
        // Session A presents facts → file cleared and recorded in A's session dir.
        assert.equal(runScoped("session-A", { file_path: file, _gateguard_facts_presented: true }).decision, "allow", "facts-flagged clear in session A must be allowed");
        // Session A retry without facts → allowed (A already cleared it).
        assert.equal(runScoped("session-A", { file_path: file }).decision, "allow", "session A retry must see its own clearance");
        // Session B never cleared it → blocked. (Current shared-dir code wrongly allows.)
        const blockResult = runScoped("session-B", { file_path: file });
        assert.equal(blockResult.decision, "block", "session B must NOT inherit session A's clearance");
        // The block reason must carry the session-scoped state_path so route B clears
        // the right dir — pinned to session-B so a regression in scoping is visible.
        assert.match(blockResult.reason ?? "", /state_path:/, "block reason advertises the MCP state_path");
        assert.match(blockResult.reason ?? "", /session-B/, "state_path references the session-B scoped dir");
    });
});
// CI_GATEGUARD_EXCLUDE lets a user opt specific low-risk path substrings out of
// the fact-forcing gate. Default (unset) must not change any existing behavior.
describe("hooks/gateguard.mjs — CI_GATEGUARD_EXCLUDE opt-in path exclusion", () => {
    let dir = "";
    before(() => {
        dir = mkdtempSync(join(tmpdir(), "gateguard-exclude-"));
    });
    after(() => {
        if (dir)
            rmSync(dir, { recursive: true, force: true });
    });
    function runWithExclude(toolName, toolInput, exclude) {
        const env = {
            ...process.env,
            CI_GATEGUARD_FILE_GATE: FILE_GATE_MODE,
            GATEGUARD_SESSION_DIR: dir,
        };
        if (exclude === undefined)
            delete env.CI_GATEGUARD_EXCLUDE;
        else
            env.CI_GATEGUARD_EXCLUDE = exclude;
        const payload = JSON.stringify({ tool_name: toolName, tool_input: toolInput });
        const result = spawnSync(process.execPath, [HOOK_PATH], { input: payload, encoding: "utf8", env });
        assert.equal(result.status, 0, `hook exited non-zero: ${result.stderr}`);
        const stdout = result.stdout.trim();
        if (stdout === "")
            return { decision: "allow" };
        const parsed = JSON.parse(stdout);
        return { decision: "block", reason: parsed.hookSpecificOutput?.permissionDecisionReason };
    }
    it("a fresh Write under an excluded fragment bypasses the gate", () => {
        const decision = runWithExclude("Write", { file_path: "d:/vault/MyWiki/notes/new.md", content: "x" }, "/mywiki/");
        assert.equal(decision.decision, "allow");
    });
    it("the same path still gates when CI_GATEGUARD_EXCLUDE is unset (default is unchanged)", () => {
        const decision = runWithExclude("Write", { file_path: "d:/vault/MyWiki/notes/new.md", content: "x" }, undefined);
        assert.equal(decision.decision, "block");
    });
    it("exclusion matches case-insensitively and across path separators", () => {
        const decision = runWithExclude("Edit", { file_path: "D:\\Vault\\MyWiki\\notes\\new.md", old_string: "x", new_string: "y" }, "/mywiki/");
        assert.equal(decision.decision, "allow");
    });
    it("a MultiEdit batch still gates when only some targets are excluded", () => {
        const decision = runWithExclude("MultiEdit", {
            edits: [
                { file_path: "d:/vault/MyWiki/a.md", old_string: "x", new_string: "y" },
                { file_path: "d:/vault/src/app.ts", old_string: "a", new_string: "b" },
            ],
        }, "/mywiki/");
        assert.equal(decision.decision, "block");
        assert.match(decision.reason ?? "", /app\.ts/);
    });
});
describe("hooks/gateguard.mjs — destructive forms the substring list missed", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-forms-"));
    });
    after(() => {
        if (sessionDir)
            rmSync(sessionDir, { recursive: true, force: true });
    });
    const blocked = [
        ["rm", "-r", "-f", "dist"].join(" "),
        "git clean -fdx",
        "git checkout -- .",
        "git restore .",
        "find . -name '*.log' -delete",
        "git push origin +main",
        "git stash drop",
    ];
    for (const command of blocked) {
        it(`blocks: ${command}`, () => {
            const decision = runHook("Bash", { command }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /Destructive command requested/);
            assert.match(decision.reason ?? "", /Matched rule: /, "the deny names the rule that fired");
        });
    }
    const allowed = [
        "git clean -n",
        "git checkout -b feat/new-thing",
        "git restore --staged README.md",
        "git stash list",
        "find . -name '*.log'",
        "git push origin main",
    ];
    for (const command of allowed) {
        it(`allows: ${command}`, () => {
            const decision = runHook("Bash", { command }, sessionDir);
            assert.equal(decision.decision, "allow");
        });
    }
});
// Claude Code on Windows exposes a first-class PowerShell tool whose input is
// the same { command } shape as Bash. A destructive command is as destructive
// through either tool, so every shell rule has to reach both tool names. Each
// row runs under both: the Bash rows are the control, the PowerShell rows are
// the defect (they were allowed).
describe("hooks/gateguard.mjs — the PowerShell tool is gated like Bash", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-pwsh-"));
    });
    after(() => {
        if (sessionDir)
            rmSync(sessionDir, { recursive: true, force: true });
    });
    const shellTools = ["Bash", "PowerShell"];
    const blocked = [
        // [command, rule id the deny must name]
        ["Remove-Item -Recurse -Force x", "powershell-remove-item"],
        // The spellings PowerShell users actually write: the path first, a named
        // path, an alias, an abbreviated switch, a pipeline into the cmdlet.
        ["Remove-Item build -Recurse -Force", "powershell-remove-item"],
        ["Remove-Item -Path build -Recurse -Force", "powershell-remove-item"],
        ["Remove-Item -LiteralPath build -Recurse -Force", "powershell-remove-item"],
        ["Remove-Item .\\build\\* -Recurse -Force", "powershell-remove-item"],
        ["ri -r -fo build", "powershell-remove-item"],
        ["rd -Recurse -Force build", "powershell-remove-item"],
        ["del -Recurse -Force build", "powershell-remove-item"],
        ["rmdir build -Recurse -Force", "powershell-remove-item"],
        ["Get-ChildItem build -Recurse | Remove-Item", "powershell-remove-item-pipeline"],
        [["format", "d:", "/q"].join(" "), "format-volume"],
        // Windows PowerShell 5.1 has no && operator, so `A && B` is written
        // `A; if ($?) { B }`. B is as destructive inside the script block.
        ["git status; if ($?) { git clean -fdx }", "git-clean-force"],
        ["git fetch; if ($?) { git checkout -- . }", "git-checkout-discard"],
        ["if ($?) { git stash drop }", "git-stash-drop"],
        ["if ($?) { git restore . }", "git-restore-discard"],
        ["if ($LASTEXITCODE -eq 0) { git clean -fdx }", "git-clean-force"],
        ["$out = git clean -fdx", "git-clean-force"],
        ["try { git clean -fdx } catch {}", "git-clean-force"],
        ["git push --force origin main", "git-push-force"],
        ["git reset --hard origin/main", "git-reset-hard"],
        // `git -C <dir>` is the normal spelling for work across worktrees.
        ["git -C ../wt clean -fdx", "git-clean-force"],
        ["git -C ../wt reset --hard origin/main", "git-reset-hard"],
        ["git -C ../wt push --force origin feat/x", "git-push-force"],
        ["git -C ../wt branch -D feat/x", "git-branch-force-delete"],
        // git.exe, and a capture written without spaces.
        ["git.exe clean -fdx", "git-clean-force"],
        ["$out=git clean -fdx", "git-clean-force"],
        // A shell wrapper: this is how the Bash tool reaches PowerShell on Windows.
        ['pwsh -c "Remove-Item build -Recurse -Force"', "powershell-remove-item"],
        ['powershell -NoProfile -Command "Remove-Item build -Recurse -Force"', "powershell-remove-item"],
        ['bash -c "git clean -fdx"', "git-clean-force"],
        [["rm", "-r", "-f", "dist"].join(" "), "rm-recursive-force"],
        ["Get-ChildItem; git clean -fdx", "git-clean-force"],
    ];
    for (const tool of shellTools) {
        for (const [command, rule] of blocked) {
            it(`${tool} blocks: ${command}`, () => {
                const decision = runHook(tool, { command }, sessionDir);
                assert.equal(decision.decision, "block", `${tool} must not let a destructive command through`);
                assert.match(decision.reason ?? "", /Destructive command requested/);
                assert.ok((decision.reason ?? "").includes(`Matched rule: ${rule}`), `expected the deny to name ${rule}, got: ${decision.reason}`);
            });
        }
    }
    const allowed = [
        "Get-ChildItem -Recurse src",
        "Remove-Item scratch.txt",
        // A -Format parameter is not the volume formatter.
        'Get-Date -Format "yyyy-MM-dd"',
        "Get-Date -UFormat %s",
        "claude -p hi --output-format json",
        "git status",
        "git push origin feat/x",
        '$headers = @{ Accept = "application/json" }',
        // Text that is data by the command it is written on: a search pattern, a
        // message after git's clustered -am or gh's short -b, a line printed to the terminal.
        'grep -rn "git reset --hard" docs/ README.md',
        'git commit -am "docs: explain why rm -rf is gated"',
        'gh pr comment 271 -b "the gate now covers rm -rf behind pwsh -c"',
        'Write-Host "Next step: Remove-Item -Recurse -Force .\\dist (ask first)"',
    ];
    for (const tool of shellTools) {
        for (const command of allowed) {
            it(`${tool} allows: ${command}`, () => {
                assert.equal(runHook(tool, { command }, sessionDir).decision, "allow");
            });
        }
    }
    for (const tool of shellTools) {
        it(`${tool} blocks an unquoted @{u} ref and prints the quoted fix`, () => {
            const decision = runHook(tool, { command: "git rev-list --left-right --count @{u}...HEAD" }, sessionDir);
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /'@\{u\}\.\.\.HEAD'/, "reason prints the quoted replacement");
        });
    }
    // `rm -r build` is a tree delete under PowerShell (rm is the Remove-Item
    // alias, -r abbreviates -Recurse) and the unforced POSIX rm under Bash.
    it("PowerShell blocks rm -r, which Bash allows without -f", () => {
        const viaPowerShell = runHook("PowerShell", { command: "rm -r build" }, sessionDir);
        assert.equal(viaPowerShell.decision, "block");
        assert.ok((viaPowerShell.reason ?? "").includes("Matched rule: powershell-remove-item"), viaPowerShell.reason);
        assert.equal(runHook("PowerShell", { command: "rm build -r" }, sessionDir).decision, "block");
        assert.equal(runHook("Bash", { command: "rm -r build" }, sessionDir).decision, "allow");
    });
    // -Force alone is the PowerShell spelling of `rm -f file`.
    for (const tool of shellTools) {
        it(`${tool} allows a PowerShell delete with -Force alone, a dry run and an Env: path`, () => {
            for (const command of [
                "Remove-Item scratch.txt -Force",
                "Remove-Item build -Recurse -Force -WhatIf",
                "Remove-Item Env:\\FOO -Force",
            ]) {
                assert.equal(runHook(tool, { command }, sessionDir).decision, "allow", command);
            }
        });
    }
    it("a destructive PowerShell command is never excluded, even under a catch-all fragment", () => {
        const run = runHookRaw("PowerShell", { command: "Remove-Item -Recurse -Force build" }, sessionDir, {
            CI_GATEGUARD_EXCLUDE: "/,.",
        });
        assert.equal(run.decision, "block");
    });
});
// Claude Code's Monitor tool takes { command, description, timeout_ms } and runs
// the command in the same shell as Bash (or takes { ws: { url } } and runs no
// command). A destructive command is as destructive through Monitor. Each row
// runs under both: the Bash rows are the control, the Monitor rows are the
// defect (they were allowed).
describe("hooks/gateguard.mjs — the Monitor tool is gated like Bash", () => {
    let sessionDir = "";
    let homeDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-monitor-"));
        homeDir = mkdtempSync(join(tmpdir(), "gateguard-monitor-home-"));
    });
    after(() => {
        if (sessionDir)
            rmSync(sessionDir, { recursive: true, force: true });
        if (homeDir)
            rmSync(homeDir, { recursive: true, force: true });
    });
    const run = (tool, toolInput) => runHookRaw(tool, toolInput, sessionDir, { HOME: homeDir, USERPROFILE: homeDir });
    const monitorInput = (command) => ({
        command,
        description: "watch",
        timeout_ms: 60000,
    });
    const blocked = [
        // [command, rule id the deny must name]
        ["git push --force origin main", "git-push-force"],
        ["git reset --hard origin/main", "git-reset-hard"],
        ["git clean -fdx", "git-clean-force"],
        [["rm", "-r", "-f", "dist"].join(" "), "rm-recursive-force"],
        ['bash -c "git clean -fdx"', "git-clean-force"],
        ["sleep 30; git push --force origin main", "git-push-force"],
    ];
    for (const tool of ["Bash", "Monitor"]) {
        for (const [command, rule] of blocked) {
            it(`${tool} blocks: ${command}`, () => {
                const decision = run(tool, monitorInput(command));
                assert.equal(decision.decision, "block", `${tool} must not let a destructive command through`);
                assert.match(decision.reason ?? "", /Destructive command requested/);
                assert.ok((decision.reason ?? "").includes(`Matched rule: ${rule}`), `expected the deny to name ${rule}, got: ${decision.reason}`);
            });
        }
        for (const command of ["tail -f build.log", "git status", "git push origin feat/x", "rm -r build"]) {
            it(`${tool} allows: ${command}`, () => {
                assert.equal(run(tool, monitorInput(command)).decision, "allow");
            });
        }
    }
    // `git branch -d` is the safe delete (git refuses it for an unmerged branch).
    // It was denied as `git branch -D`, with no way to clear the deny.
    for (const tool of ["Bash", "PowerShell", "Monitor"]) {
        it(`${tool} allows the safe branch delete and still blocks the forced one`, () => {
            assert.equal(run(tool, monitorInput("git branch -d fix/merged-branch")).decision, "allow");
            assert.equal(run(tool, monitorInput("git fetch --prune && git branch -d fix/merged-branch")).decision, "allow");
            const forced = run(tool, monitorInput("git branch -D fix/merged-branch"));
            assert.equal(forced.decision, "block");
            assert.ok((forced.reason ?? "").includes("Matched rule: git-branch-force-delete"), forced.reason);
        });
    }
    for (const tool of ["Bash", "Monitor"]) {
        it(`${tool} blocks an unquoted @{u} ref and prints the quoted fix`, () => {
            const decision = run(tool, monitorInput("git rev-list --left-right --count @{u}...HEAD"));
            assert.equal(decision.decision, "block");
            assert.match(decision.reason ?? "", /'@\{u\}\.\.\.HEAD'/, "reason prints the quoted replacement");
        });
    }
    it("a Monitor call with no command (the ws form) is allowed without error", () => {
        const result = run("Monitor", { ws: { url: "ws://127.0.0.1:9229" }, description: "watch", timeout_ms: 60000 });
        assert.equal(result.decision, "allow");
        assert.equal(result.stderr, "");
    });
});
describe("hooks/gateguard.mjs — CI_GATEGUARD_EXCLUDE is observable", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-exclude-"));
    });
    after(() => {
        if (sessionDir)
            rmSync(sessionDir, { recursive: true, force: true });
    });
    it("an excluded path is still allowed, and the hook says so on stderr", () => {
        const run = runHookRaw("Write", { file_path: "docs/wiki/page.md", content: "x" }, sessionDir, {
            CI_GATEGUARD_EXCLUDE: "docs/wiki",
        });
        assert.equal(run.decision, "allow", "exclusion must keep allowing (no behavior change)");
        assert.match(run.stderr, /CI_GATEGUARD_EXCLUDE/, "stderr names the env var that skipped the gate");
        assert.match(run.stderr, /docs\/wiki/, "stderr names the fragment that matched");
    });
    it("a catch-all fragment is honoured but flagged as switching the file gate off", () => {
        const run = runHookRaw("Write", { file_path: "src/lib/anything.mts", content: "x" }, sessionDir, {
            CI_GATEGUARD_EXCLUDE: "/,.",
        });
        assert.equal(run.decision, "allow", "the operator's setting is honoured");
        assert.match(run.stderr, /matches every path/i, "stderr says the fragment matches every path");
        assert.match(run.stderr, /file gate is off/i, "stderr says the file gate is effectively off");
    });
    it("a non-matching fragment leaves the deny path untouched and silent", () => {
        const run = runHookRaw("Write", { file_path: "src/lib/gated.mts", content: "x" }, sessionDir, {
            CI_GATEGUARD_EXCLUDE: "docs/wiki",
        });
        assert.equal(run.decision, "block");
        assert.doesNotMatch(run.stderr, /CI_GATEGUARD_EXCLUDE/, "no notice when nothing was excluded");
    });
    it("destructive Bash is never excluded, even under a catch-all fragment", () => {
        const run = runHookRaw("Bash", { command: ["rm", "-rf", "build"].join(" ") }, sessionDir, {
            CI_GATEGUARD_EXCLUDE: "/,.",
        });
        assert.equal(run.decision, "block");
    });
});
// A clearance save that fails must not fail the hook. On Copilot a non-zero
// preToolUse exit is a deny (preToolUse is fail-closed, per the 2026-11-21
// all-agents research), so a throw from saveState would turn an allow into a
// deny. A lost clearance only re-asks for facts on the next call.
describe("hooks/gateguard.mjs — a failed clearance save still allows", () => {
    let sessionDir = "";
    before(() => {
        sessionDir = mkdtempSync(join(tmpdir(), "gateguard-save-fail-"));
    });
    after(() => {
        if (sessionDir)
            rmSync(sessionDir, { recursive: true, force: true });
    });
    const flagged = { file_path: "x.txt", content: "x", _gateguard_facts_presented: true };
    function assertCleanAllow(run) {
        assert.equal(run.decision, "allow");
        assert.doesNotMatch(run.stderr, /node:fs|\n\s+at /, "no stack trace on stderr");
    }
    it("allows when a parallel hook holds the state file open (Windows rename EPERM)", () => {
        const dir = mkdtempSync(join(sessionDir, "held-"));
        seedClearedFiles(dir, []);
        const fd = openSync(join(dir, "gateguard-session.json"), "r");
        try {
            assertCleanAllow(runHookRaw("Write", flagged, dir));
        }
        finally {
            closeSync(fd);
        }
    });
    it("allows when the state path cannot be written at all", () => {
        const dir = mkdtempSync(join(sessionDir, "unwritable-"));
        // A non-empty directory where the state file belongs: loadState falls back
        // to fresh state and every rename over it fails, on every platform.
        mkdirSync(join(dir, "gateguard-session.json", "blocker"), { recursive: true });
        assertCleanAllow(runHookRaw("Write", flagged, dir));
    });
});
