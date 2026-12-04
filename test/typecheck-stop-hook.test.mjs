/**
 * Integration tests for the typecheck Stop hook (RISA 4 / G4).
 *
 * Spawns the built hooks/typecheck-stop.mjs against throwaway temp git repos.
 * The project's `typecheck` npm script is mocked with a tiny `node tc.js` that
 * exits 0 or 1 — so the full hook path (git detection, changed-file filter,
 * command selection, run, decision) is exercised without a real TypeScript
 * install.
 */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, it } from "node:test";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const HOOK_PATH = join(__dirname, "..", "hooks", "typecheck-stop.mjs");
const dirs = [];
function setupRepo(opts) {
    const dir = mkdtempSync(join(tmpdir(), "tc-stop-"));
    dirs.push(dir);
    execFileSync("git", ["init", "-q"], { cwd: dir });
    if (opts.tsconfig !== false)
        writeFileSync(join(dir, "tsconfig.json"), "{}\n");
    if (opts.pkg)
        writeFileSync(join(dir, "package.json"), `${JSON.stringify(opts.pkg, null, 2)}\n`);
    if (opts.tcJs !== undefined)
        writeFileSync(join(dir, "tc.js"), opts.tcJs);
    for (const [name, content] of Object.entries(opts.files ?? {}))
        writeFileSync(join(dir, name), content);
    execFileSync("git", ["add", "-A"], { cwd: dir }); // stage so `git diff --cached` sees the changes
    return dir;
}
function runHook(dir, mode, projectCheck, payload = "{}") {
    const env = { ...process.env, CLAUDE_PROJECT_DIR: dir };
    delete env.CI_TYPECHECK_GATE;
    if (projectCheck === undefined)
        delete env.CI_PROJECT_CHECK;
    else
        env.CI_PROJECT_CHECK = projectCheck;
    if (mode === undefined)
        delete env.CLAUDE_TYPECHECK_GATE;
    else
        env.CLAUDE_TYPECHECK_GATE = mode;
    const result = spawnSync(process.execPath, [HOOK_PATH, "--agent", "claude"], { input: payload, encoding: "utf8", env });
    assert.equal(result.status, 0, `hook exited non-zero: ${result.stderr}`);
    const stdout = result.stdout.trim();
    if (stdout === "")
        return { decision: "allow", stderr: result.stderr };
    const parsed = JSON.parse(stdout);
    return { decision: parsed.decision === "block" ? "block" : "allow", reason: parsed.reason, stderr: result.stderr };
}
const FAILING_TC = 'console.error("mock type error line 1");\nprocess.exit(1);\n';
const PASSING_TC = "process.exit(0);\n";
const PKG = { name: "tmp", version: "0.0.0", scripts: { typecheck: "node tc.js" } };
describe("hooks/typecheck-stop.mjs (RISA 4 / G4)", () => {
    before(() => {
        /* dirs created per test */
    });
    after(() => {
        for (const dir of dirs)
            rmSync(dir, { recursive: true, force: true });
    });
    it("block mode + failing typecheck on a changed .ts file → block with the tsc output", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: FAILING_TC, files: { "a.ts": "export const x: number = 1;\n" } });
        const res = runHook(dir, "block");
        assert.equal(res.decision, "block");
        assert.match(res.reason ?? "", /Typecheck FAILED/);
        assert.match(res.reason ?? "", /mock type error line 1/);
    });
    it("block mode + failing typecheck on an untracked .ts file → block with the tsc output", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: FAILING_TC, files: { "README.md": "fixture\n" } });
        writeFileSync(join(dir, "untracked.ts"), "export const x: number = 'wrong';\n");
        const res = runHook(dir, "block");
        assert.equal(res.decision, "block");
        assert.match(res.reason ?? "", /Typecheck FAILED/);
        assert.match(res.reason ?? "", /mock type error line 1/);
    });
    it("block mode + passing typecheck → allow", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: PASSING_TC, files: { "a.ts": "export const x = 1;\n" } });
        assert.equal(runHook(dir, "block").decision, "allow");
    });
    it("off (default, unset) → allow even when typecheck would fail", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: FAILING_TC, files: { "a.ts": "export const x = 1;\n" } });
        assert.equal(runHook(dir, undefined).decision, "allow");
    });
    it("no changed TS file → allow without running the typecheck", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: FAILING_TC, files: { "README.md": "# hi\n" } });
        assert.equal(runHook(dir, "block").decision, "allow");
    });
    it("no tsconfig.json (not a TS project) → allow", () => {
        const dir = setupRepo({ tsconfig: false, pkg: PKG, tcJs: FAILING_TC, files: { "a.ts": "export const x = 1;\n" } });
        assert.equal(runHook(dir, "block").decision, "allow");
    });
    it("warn mode + failing typecheck → allow (empty stdout) but a stderr notice", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: FAILING_TC, files: { "a.ts": "export const x = 1;\n" } });
        const res = runHook(dir, "warn");
        assert.equal(res.decision, "allow");
        assert.match(res.stderr, /typecheck/i);
        assert.match(res.stderr, /mock type error line 1/);
    });
    it("runs the configured project check without TypeScript and blocks a failed check", () => {
        const dir = setupRepo({ tsconfig: false, tcJs: 'require("fs").writeFileSync("checked", "yes"); process.exit(7);' });
        const result = runHook(dir, undefined, "node tc.js");
        assert.equal(result.decision, "block");
        assert.match(result.reason ?? "", /project check.*exit.*7/i);
        assert.ok(existsSync(join(dir, "checked")));
    });
    it("uses the project check in place of the legacy check and allows after it succeeds", () => {
        const dir = setupRepo({ pkg: PKG, tcJs: FAILING_TC, files: {
                "a.ts": "export const a = 1;",
                "verify.cjs": 'if (process.env.CI_PROJECT_CHECK) process.exit(9); require("fs").writeFileSync("verified", "yes");',
            } });
        assert.equal(runHook(dir, "block", "node verify.cjs").decision, "allow");
        assert.ok(existsSync(join(dir, "verified")));
    });
    it("skips the project command on a clean tree and a repeated Claude Stop", () => {
        const clean = setupRepo({ tsconfig: false });
        assert.equal(runHook(clean, undefined, "exit 6").decision, "allow");
        const dirty = setupRepo({ tsconfig: false, tcJs: 'require("fs").writeFileSync("unexpected", "yes");' });
        assert.equal(runHook(dirty, undefined, "node tc.js", '{"stop_hook_active":true}').decision, "allow");
        assert.ok(!existsSync(join(dirty, "unexpected")));
    });
    it("reports an inconclusive check when the configured project root is unavailable", () => {
        const result = runHook(join(setupRepo({ tsconfig: false }), "missing"), undefined, "exit 0");
        assert.equal(result.decision, "block");
        assert.match(result.reason ?? "", /incomplete.*git/i);
    });
    it("checks the Stop workspace against the launch worktree before running a project command", () => {
        const record = 'require("fs").writeFileSync("ran-check", "yes");';
        const launch = setupRepo({ tsconfig: false, tcJs: record });
        const other = setupRepo({ tsconfig: false, tcJs: record });
        for (const payload of [{ cwd: other }, { working_dir: other }, { workspace_roots: [other] }]) {
            const result = runHook(launch, undefined, "node tc.js", JSON.stringify(payload));
            assert.equal(result.decision, "block");
            assert.match(result.reason ?? "", /incomplete.*worktree/i);
        }
        assert.equal(existsSync(join(launch, "ran-check")), false);
        assert.equal(existsSync(join(other, "ran-check")), false);
        assert.equal(runHook(launch, undefined, "node tc.js", JSON.stringify({ cwd: launch })).decision, "allow");
        assert.ok(existsSync(join(launch, "ran-check")));
    });
});
