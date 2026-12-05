/**
 * `install --target <agent> --hooks` (docs/plans/2026-11-21-all-agents.md,
 * Architecture items 11 and 12, PR 12), spawned against a temp HOME and a temp
 * project: the stable runtime copy, the install ledger, --scope, --dry-run,
 * --run, --fail-closed and --uninstall --target.
 *
 * RED first: --hooks, --scope, --dry-run, --run and --fail-closed were
 * ignored, `--target qwen` was an unknown target, and `--uninstall --target
 * codex` ran the Claude Code uninstall.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { planTargetWrites } from "../lib/install-targets.mjs";
const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const INSTALL = join(REPO_ROOT, "bin", "install.mjs");
const VERSION = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")).version;
const INHERITED_ENV = new Set(["path", "pathext", "systemroot", "comspec", "temp", "tmp", "windir", "systemdrive"]);
const roots = [];
after(() => {
    for (const root of roots)
        rmSync(root, { recursive: true, force: true });
});
function box() {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "ci-install-hooks-")));
    roots.push(root);
    const home = join(root, "home");
    const project = join(root, "project");
    const fakeBin = join(root, "fakebin");
    mkdirSync(home, { recursive: true });
    mkdirSync(project, { recursive: true });
    mkdirSync(fakeBin, { recursive: true });
    return { home, project, root, fakeBin };
}
// A stand-in vendor CLI that records its argv, one JSON line per call, and the
// cwd it ran in, one line per call in <name>-cwd.jsonl.
function fakeCli(b, name) {
    const log = join(b.root, `${name}-calls.jsonl`);
    const cwdLog = join(b.root, `${name}-cwd.jsonl`);
    const script = join(b.fakeBin, `${name}-record.cjs`);
    writeFileSync(script, [
        `require("node:fs").appendFileSync(${JSON.stringify(log)}, JSON.stringify(process.argv.slice(2)) + "\\n");`,
        `require("node:fs").appendFileSync(${JSON.stringify(cwdLog)}, JSON.stringify(process.cwd()) + "\\n");`,
        "",
    ].join("\n"));
    writeFileSync(join(b.fakeBin, `${name}.cmd`), `@node "%~dp0${name}-record.cjs" %*\r\n`);
    writeFileSync(join(b.fakeBin, name), `#!/bin/sh\nexec node "$(dirname "$0")/${name}-record.cjs" "$@"\n`, { mode: 0o755 });
    return log;
}
function run(b, args, extraEnv = {}, cwd = b.project) {
    const env = {};
    for (const [key, value] of Object.entries(process.env)) {
        if (INHERITED_ENV.has(key.toLowerCase()) && value !== undefined)
            env[key] = value;
    }
    const pathKey = Object.keys(env).find((key) => key.toLowerCase() === "path") ?? "PATH";
    Object.assign(env, {
        HOME: b.home,
        USERPROFILE: b.home,
        APPDATA: join(b.home, "AppData", "Roaming"),
        CLAUDE_PROJECT_DIR: b.project,
        CLAUDE_CI_UPDATE_CHECK: "off",
        GIT_CEILING_DIRECTORIES: b.root,
        [pathKey]: `${b.fakeBin}${delimiter}${env[pathKey] ?? ""}`,
        ...extraEnv,
    });
    for (const key of Object.keys(env))
        if (env[key] === undefined)
            delete env[key];
    const result = spawnSync(process.execPath, [INSTALL, ...args], { cwd, env, encoding: "utf8", timeout: 60_000 });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
function tree(dir, base = dir) {
    if (!existsSync(dir))
        return [];
    return readdirSync(dir, { withFileTypes: true })
        .flatMap((entry) => (entry.isDirectory() ? tree(join(dir, entry.name), base) : [relative(base, join(dir, entry.name)).replace(/\\/g, "/")]))
        .sort();
}
function slash(path) {
    return path.replace(/\\/g, "/");
}
const instincts = (b) => join(b.home, ".claude", "instincts");
const runtime = (b, version = VERSION) => join(instincts(b), "runtime", version);
const ledgerPath = (b) => join(instincts(b), "global", "install-ledger.json");
describe("install --target without --hooks", () => {
    it("installs project rules and recommends a first step without adding a runtime or ledger", () => {
        const b = box();
        const out = run(b, ["install", "--target", "codex,windsurf"]);
        assert.equal(out.status, 0, out.stderr);
        const skillMd = readFileSync(join(REPO_ROOT, "SKILL.md"), "utf8");
        const codex = planTargetWrites("codex", skillMd, () => null);
        const windsurf = planTargetWrites("windsurf", skillMd, () => null);
        const expected = [
            "",
            "continuous-improvement multi-platform install",
            "",
            "  ✓ codex → AGENTS.md",
            "  ✓ windsurf → .windsurf/rules/continuous-improvement.md",
            ...[...new Set([...codex.notes, ...windsurf.notes])].map((note) => `  ℹ ${note}`),
            "",
            "Done. Claude Code install skipped (not in --target list).",
            "Recommended first step: Choose one task you want this project to make easier. Ask your agent to try a small example and suggest the first improvement you can check.",
            "In your project chat, ask: “Use continuous-improvement to recommend one improvement here.”",
            "By default, your agent asks at meaningful decisions. For more independence, tell it “Steer at milestones.” Agree on the goal and success check up front.",
            "",
        ].join("\n");
        assert.equal(out.stdout, expected);
        assert.equal(readFileSync(join(b.project, "AGENTS.md"), "utf8"), codex.writes[0].content);
        assert.deepEqual(tree(b.home), []);
    });
    it("still runs the Claude Code uninstall for --uninstall alone and for --uninstall --target claude", () => {
        const b = box();
        for (const args of [["--uninstall"], ["--uninstall", "--target", "claude"]]) {
            const out = run(b, args);
            assert.equal(out.status, 0, out.stderr);
            assert.match(out.stdout, /Uninstalling continuous-improvement skills/);
        }
    });
});
describe("install --hooks --dry-run", () => {
    it("writes nothing anywhere, in either scope (temp HOME stays empty)", () => {
        for (const scope of ["project", "user"]) {
            const b = box();
            const out = run(b, ["install", "--target", "codex,qwen,grok,devin,droid,windsurf", "--hooks", "--dry-run", "--scope", scope, "--run", "--fail-closed"]);
            assert.equal(out.status, 0, out.stderr);
            assert.deepEqual(tree(b.home), [], scope);
            assert.deepEqual(tree(b.project), [], scope);
            assert.match(out.stdout, /Dry run: nothing was written/);
            assert.ok(out.stdout.includes(slash(runtime(b))), "names the runtime it would copy");
        }
    });
});
describe("install --hooks", () => {
    it("drops an old response-format registration on upgrade and preserves foreign and evidence-based hooks", () => {
        const b = box();
        const config = join(b.project, ".codex", "hooks.json");
        const retired = `node "${slash(runtime(b, "3.31.0"))}/hooks/three-section-close.mjs" --agent codex`;
        const foreign = { type: "command", command: "node my-project-hook.mjs" };
        mkdirSync(dirname(config), { recursive: true });
        writeFileSync(config, JSON.stringify({ hooks: { Stop: [{ hooks: [
                            { type: "command", command: retired }, foreign,
                        ] }] } }));
        const result = run(b, ["install", "--target", "codex", "--hooks"]);
        assert.equal(result.status, 0, result.stderr);
        const hooks = JSON.parse(readFileSync(config, "utf8")).hooks;
        const stop = hooks.Stop.flatMap((group) => group.hooks);
        assert.ok(stop.some((hook) => hook.command === foreign.command));
        assert.doesNotMatch(JSON.stringify(stop), /three-section-close/);
        assert.match(JSON.stringify(stop), /goal-drift-stop\.mjs/);
        assert.match(JSON.stringify(stop), /typecheck-stop\.mjs/);
        assert.match(JSON.stringify(hooks.PreToolUse), /gateguard\.mjs/);
        assert.equal(existsSync(join(runtime(b), "hooks", "three-section-close.mjs")), false);
    });
    it("defaults to the project scope: the config lands in the project, the home gets only the runtime and the ledger", () => {
        const b = box();
        const out = run(b, ["install", "--target", "qwen", "--hooks"]);
        assert.equal(out.status, 0, out.stderr);
        assert.ok(existsSync(join(b.project, ".qwen", "settings.json")));
        const homeFiles = tree(b.home);
        assert.ok(homeFiles.length > 0);
        for (const file of homeFiles) {
            assert.ok(file.startsWith(`.claude/instincts/runtime/${VERSION}/`) || file === ".claude/instincts/global/install-ledger.json", file);
        }
        const settings = JSON.parse(readFileSync(join(b.project, ".qwen", "settings.json"), "utf8"));
        const gateguard = settings.hooks.PreToolUse[0].hooks[0].command;
        assert.equal(gateguard, `node "${slash(runtime(b))}/hooks/gateguard.mjs" --agent qwen`);
        assert.equal(settings.mcpServers["continuous-improvement"].args[0], `${slash(runtime(b))}/bin/mcp-server.mjs`);
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        assert.deepEqual(ledger.entries.map((entry) => [entry.target, entry.scope, entry.runtime]), [["qwen", "project", slash(runtime(b))]]);
    });
    it("writes the user-level config only with --scope user", () => {
        const b = box();
        const out = run(b, ["install", "--target", "qwen", "--hooks", "--scope", "user"]);
        assert.equal(out.status, 0, out.stderr);
        assert.ok(existsSync(join(b.home, ".qwen", "settings.json")));
        assert.deepEqual(tree(b.project), []);
    });
    it("copies a runtime that runs on its own: the rendered gateguard command denies a destructive command", () => {
        const b = box();
        assert.equal(run(b, ["install", "--target", "qwen", "--hooks"]).status, 0);
        for (const file of ["hooks/gateguard.mjs", "hooks/route-table.json", "bin/observe.mjs", "bin/mcp-server.mjs", "lib/hook-io.mjs", "package.json"]) {
            assert.ok(existsSync(join(runtime(b), file)), file);
        }
        const payload = JSON.stringify({
            hook_event_name: "PreToolUse", tool_name: "run_shell_command", tool_input: { command: ["git", "push", "--force", "origin", "main"].join(" ") },
            session_id: "t", cwd: b.project, timestamp: "2026-11-22T00:00:00.000Z",
        });
        const hook = spawnSync(process.execPath, [join(runtime(b), "hooks", "gateguard.mjs"), "--agent", "qwen"], {
            input: payload, encoding: "utf8", cwd: b.project,
            env: { ...process.env, HOME: b.home, USERPROFILE: b.home, CLAUDE_PROJECT_DIR: b.project },
        });
        assert.match(hook.stdout, /"permissionDecision":"deny"/, hook.stderr);
    });
    it("prunes an older runtime the ledger recorded once no install uses it, and keeps one the ledger still uses", () => {
        const b = box();
        mkdirSync(join(runtime(b, "0.0.1"), "hooks"), { recursive: true });
        writeFileSync(join(runtime(b, "0.0.1"), "hooks", "marker"), "old");
        mkdirSync(dirname(ledgerPath(b)), { recursive: true });
        writeFileSync(ledgerPath(b), JSON.stringify({ version: 1, entries: [], runtimes: [slash(runtime(b, "0.0.1"))] }));
        assert.equal(run(b, ["install", "--target", "grok", "--hooks"]).status, 0);
        assert.ok(!existsSync(runtime(b, "0.0.1")), "a recorded runtime nothing uses is pruned");
        mkdirSync(runtime(b, "0.0.2"), { recursive: true });
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        ledger.entries.push({ ...ledger.entries[0], target: "droid", runtime: slash(runtime(b, "0.0.2")), files: [], runs: [] });
        writeFileSync(ledgerPath(b), JSON.stringify(ledger));
        assert.equal(run(b, ["install", "--target", "grok", "--hooks"]).status, 0);
        assert.ok(existsSync(runtime(b, "0.0.2")), "a runtime another install still points at is kept");
    });
    it("never prunes a runtime the ledger has no record of (a moved ledger, or an install that failed before recording)", () => {
        const b = box();
        mkdirSync(join(runtime(b, "0.0.3"), "hooks"), { recursive: true });
        writeFileSync(join(runtime(b, "0.0.3"), "hooks", "marker"), "live config may point here");
        assert.equal(run(b, ["install", "--target", "grok", "--hooks"]).status, 0);
        assert.ok(existsSync(join(runtime(b, "0.0.3"), "hooks", "marker")));
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        assert.deepEqual(ledger.runtimes, [slash(runtime(b))]);
    });
    it("refuses a project-scope install outside a project, so a home directory's user-level configs are never written as the project's", () => {
        const b = box();
        // cwd is the home, which is not inside a git repo, and no project-dir env var is set.
        const outside = run(b, ["install", "--target", "codex,qwen,grok,droid", "--hooks"], { CLAUDE_PROJECT_DIR: undefined }, b.home);
        assert.equal(outside.status, 1, outside.stdout);
        assert.match(outside.stderr, /--scope user/);
        assert.deepEqual(tree(b.home), []);
        // A project root that is the home directory itself is refused the same way, the dry run too.
        for (const extra of [[], ["--dry-run"]]) {
            const atHome = run(b, ["install", "--target", "codex", "--hooks", ...extra], { CLAUDE_PROJECT_DIR: b.home }, b.home);
            assert.equal(atHome.status, 1, atHome.stdout);
            assert.match(atHome.stderr, /--scope user/);
            assert.deepEqual(tree(b.home), [], extra.join(" "));
        }
        // An explicit --scope user from the home still installs the user-level files.
        const user = run(b, ["install", "--target", "qwen", "--hooks", "--scope", "user"], { CLAUDE_PROJECT_DIR: undefined }, b.home);
        assert.equal(user.status, 0, user.stderr);
        assert.ok(existsSync(join(b.home, ".qwen", "settings.json")));
    });
    it("records each agent as soon as its files are written, so a later agent's failure still leaves an exact uninstall", () => {
        const b = box();
        // .factory is a file, so droid's write fails after codex's has landed.
        writeFileSync(join(b.project, ".factory"), "not a dir\n");
        const out = run(b, ["install", "--target", "codex,droid", "--hooks"]);
        assert.equal(out.status, 1, out.stdout);
        assert.ok(existsSync(join(b.project, ".codex", "hooks.json")));
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        assert.deepEqual(ledger.entries.map((entry) => entry.target), ["codex"]);
        const uninstall = run(b, ["--uninstall", "--target", "codex"]);
        assert.equal(uninstall.status, 0, uninstall.stderr);
        assert.ok(!existsSync(join(b.project, ".codex", "hooks.json")), "the recorded codex config is removed");
    });
    it("rolls back an agent's earlier files when one of its later writes fails", { skip: process.getuid?.() === 0 }, () => {
        const b = box();
        mkdirSync(join(b.project, ".factory"));
        const mcp = join(b.project, ".factory", "mcp.json");
        writeFileSync(mcp, "{}\n");
        chmodSync(mcp, 0o444); // readable when planned, refused when written (hooks.json is written first)
        try {
            const out = run(b, ["install", "--target", "droid", "--hooks"]);
            assert.equal(out.status, 1, out.stdout);
            assert.ok(!existsSync(join(b.project, ".factory", "hooks.json")), "the hooks file written before the failure is rolled back");
            assert.equal(readFileSync(mcp, "utf8"), "{}\n");
            const entries = existsSync(ledgerPath(b)) ? JSON.parse(readFileSync(ledgerPath(b), "utf8")).entries : [];
            assert.deepEqual(entries, []);
        }
        finally {
            chmodSync(mcp, 0o644);
        }
    });
    it("refuses to replace a continuous-improvement MCP entry it did not write, and leaves the file as it was", () => {
        const b = box();
        mkdirSync(join(b.project, ".qwen"), { recursive: true });
        const settings = join(b.project, ".qwen", "settings.json");
        const before = `${JSON.stringify({ mcpServers: { "continuous-improvement": { command: "npx", args: ["continuous-improvement", "mcp"] } } })}\n`;
        writeFileSync(settings, before);
        const out = run(b, ["install", "--target", "qwen", "--hooks"]);
        assert.equal(out.status, 1, out.stdout);
        assert.match(out.stderr, /mcpServers\.continuous-improvement/);
        assert.equal(readFileSync(settings, "utf8"), before);
        assert.ok(!existsSync(ledgerPath(b)));
    });
    it("keeps the previous runtime and writes nothing when the install fails", () => {
        const b = box();
        mkdirSync(join(runtime(b, "0.0.1"), "hooks"), { recursive: true });
        mkdirSync(join(b.project, ".codex"), { recursive: true });
        writeFileSync(join(b.project, ".codex", "hooks.json"), "{not json");
        const out = run(b, ["install", "--target", "qwen,codex", "--hooks"]);
        assert.equal(out.status, 1);
        assert.match(out.stderr, /\.codex\/hooks\.json/);
        assert.ok(existsSync(runtime(b, "0.0.1")));
        assert.ok(!existsSync(runtime(b)));
        assert.ok(!existsSync(join(b.project, ".qwen")));
        assert.ok(!existsSync(ledgerPath(b)));
    });
    it("refuses an unusable request before writing anything", () => {
        const b = box();
        for (const args of [
            ["install", "--hooks"],
            ["install", "--target", "qwen"],
            ["install", "--target", "zed", "--hooks"],
            ["install", "--target", "codex", "--hooks", "--scope", "global"],
            ["install", "--target", "codex", "--dry-run"],
            ["install", "--target", "claude", "--hooks"],
        ]) {
            const out = run(b, args);
            assert.equal(out.status, 1, args.join(" "));
            assert.deepEqual(tree(b.home), [], args.join(" "));
            assert.deepEqual(tree(b.project), [], args.join(" "));
        }
    });
    it("warns when the agent also imports the Claude Code hooks, so each would fire twice", () => {
        const b = box();
        mkdirSync(join(b.home, ".claude"), { recursive: true });
        const observe = `node "${slash(b.home)}/.claude/instincts/bin/observe.mjs"`;
        writeFileSync(join(b.home, ".claude", "settings.json"), JSON.stringify({ hooks: { PostToolUse: [{ matcher: "", hooks: [{ type: "command", command: observe }] }] } }));
        const out = run(b, ["install", "--target", "devin", "--hooks", "--dry-run"]);
        assert.equal(out.status, 0, out.stderr);
        assert.match(out.stdout + out.stderr, /twice/);
    });
});
describe("install --hooks --run and vendor consent", () => {
    it("without --run prints the vendor command and runs nothing", () => {
        const b = box();
        const calls = fakeCli(b, "codex");
        const out = run(b, ["install", "--target", "codex", "--hooks", "--scope", "user"]);
        assert.equal(out.status, 0, out.stderr);
        assert.ok(!existsSync(calls));
        assert.match(out.stdout, /codex mcp add continuous-improvement -- node /);
        assert.match(out.stdout, /\/hooks/);
    });
    it("with --run runs only `codex mcp add`, never --consent or --trust, and never writes hook trust", () => {
        const b = box();
        const calls = fakeCli(b, "codex");
        const out = run(b, ["install", "--target", "codex", "--hooks", "--scope", "user", "--run"]);
        assert.equal(out.status, 0, out.stderr);
        const argvs = readFileSync(calls, "utf8").trim().split("\n").map((line) => JSON.parse(line));
        assert.deepEqual(argvs, [["mcp", "add", "continuous-improvement", "--", "node", `${slash(runtime(b))}/bin/mcp-server.mjs`, "--mode", "expert"]]);
        assert.doesNotMatch(JSON.stringify(argvs) + out.stdout, /--consent|--trust/);
        assert.ok(!existsSync(join(b.home, ".codex", "config.toml")));
        const hooks = JSON.parse(readFileSync(join(b.home, ".codex", "hooks.json"), "utf8"));
        assert.equal(hooks.hooks.PreToolUse[0].matcher, "^(Bash|apply_patch|exec_command)$");
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        assert.deepEqual(ledger.entries[0].runs.map((entry) => entry.ran), [true]);
    });
    it("--fail-closed sets the vendor option where one exists", () => {
        const b = box();
        assert.equal(run(b, ["install", "--target", "droid", "--hooks", "--fail-closed"]).status, 0);
        const hooks = JSON.parse(readFileSync(join(b.project, ".factory", "hooks.json"), "utf8"));
        assert.equal(hooks.PreToolUse[0].hooks[0].onFailure, "block");
        assert.equal(hooks.Stop[0].hooks[0].onFailure, undefined);
    });
});
describe("install --uninstall --target", () => {
    it("removes exactly what the ledger recorded and keeps foreign settings", () => {
        const b = box();
        mkdirSync(join(b.project, ".qwen"), { recursive: true });
        const before = { theme: "dark", hooks: { PreToolUse: [{ matcher: "run_shell_command", hooks: [{ type: "command", command: "mine" }] }] } };
        writeFileSync(join(b.project, ".qwen", "settings.json"), JSON.stringify(before));
        assert.equal(run(b, ["install", "--target", "qwen,droid", "--hooks"]).status, 0);
        const out = run(b, ["--uninstall", "--target", "qwen"]);
        assert.equal(out.status, 0, out.stderr);
        assert.deepEqual(JSON.parse(readFileSync(join(b.project, ".qwen", "settings.json"), "utf8")), before);
        assert.doesNotMatch(out.stdout, /Uninstalling continuous-improvement skills/, "the Claude Code uninstall does not run");
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        assert.deepEqual(ledger.entries.map((entry) => entry.target), ["droid"]);
        assert.ok(existsSync(runtime(b)), "droid still uses the runtime");
        assert.equal(run(b, ["--uninstall", "--target", "droid"]).status, 0);
        assert.ok(!existsSync(join(b.project, ".factory", "hooks.json")), "a file the install created is deleted");
        assert.ok(!existsSync(runtime(b)), "no install uses the runtime any more");
        assert.deepEqual(JSON.parse(readFileSync(ledgerPath(b), "utf8")).entries, []);
    });
    it("runs a vendor undo only for a command the install actually ran", () => {
        const b = box();
        const calls = fakeCli(b, "devin");
        assert.equal(run(b, ["install", "--target", "devin", "--hooks"]).status, 0);
        const out = run(b, ["--uninstall", "--target", "devin", "--run"]);
        assert.equal(out.status, 0, out.stderr);
        assert.ok(!existsSync(calls), "devin mcp remove is not run for an mcp add that never ran");
        assert.match(out.stdout, /if you ran devin mcp add .*, undo it: devin mcp remove continuous-improvement/);
        assert.equal(run(b, ["install", "--target", "devin", "--hooks", "--run"]).status, 0);
        assert.equal(run(b, ["--uninstall", "--target", "devin", "--run"]).status, 0);
        const argvs = readFileSync(calls, "utf8").trim().split("\n").map((line) => JSON.parse(line));
        assert.deepEqual(argvs.map((argv) => argv.slice(0, 2)), [["mcp", "add"], ["mcp", "remove"]]);
    });
    it("runs a project-scope vendor command in the project root, also from a subdirectory, and its undo there too", () => {
        const b = box();
        fakeCli(b, "grok");
        fakeCli(b, "devin");
        const sub = join(b.project, "packages", "app");
        mkdirSync(sub, { recursive: true });
        const cwds = (name) => readFileSync(join(b.root, `${name}-cwd.jsonl`), "utf8").trim().split("\n").map((line) => realpathSync(JSON.parse(line)));
        const out = run(b, ["install", "--target", "grok,devin", "--hooks", "--run"], {}, sub);
        assert.equal(out.status, 0, out.stderr);
        assert.deepEqual(cwds("grok"), [b.project], "grok mcp add --scope project writes relative to its cwd");
        assert.deepEqual(cwds("devin"), [b.project], "devin mcp add -s project writes relative to its cwd");
        const ledger = JSON.parse(readFileSync(ledgerPath(b), "utf8"));
        assert.deepEqual(ledger.entries.map((entry) => [entry.target, entry.runs.map((r) => r.cwd)]), [["grok", [slash(b.project)]], ["devin", [slash(b.project)]]]);
        assert.equal(run(b, ["--uninstall", "--target", "devin", "--run"], {}, b.home).status, 0);
        assert.deepEqual(cwds("devin"), [b.project, b.project], "the undo runs where the add ran");
    });
    it("reports nothing to do when the ledger has no install for the target, and --dry-run removes nothing", () => {
        const b = box();
        const none = run(b, ["--uninstall", "--target", "grok"]);
        assert.equal(none.status, 0, none.stderr);
        assert.match(none.stdout, /nothing recorded/i);
        assert.equal(run(b, ["install", "--target", "grok", "--hooks"]).status, 0);
        const before = tree(b.root);
        assert.equal(run(b, ["--uninstall", "--target", "grok", "--dry-run"]).status, 0);
        assert.deepEqual(tree(b.root), before);
    });
});
describe("install --hooks for the PR 13 agents (gemini, cursor, copilot, kiro, auggie, junie, goose, cline)", () => {
    const AGENTS = "gemini,cursor,copilot,kiro,auggie,junie,goose,cline";
    it("a dry run writes nothing anywhere, in either scope", () => {
        for (const scope of ["project", "user"]) {
            const b = box();
            const out = run(b, ["install", "--target", AGENTS, "--hooks", "--dry-run", "--scope", scope, "--run", "--fail-closed"]);
            assert.equal(out.status, 0, out.stderr);
            assert.deepEqual(tree(b.home), [], scope);
            assert.deepEqual(tree(b.project), [], scope);
            assert.match(out.stdout, /Dry run: nothing was written/);
        }
    });
    it("installs each agent's config in the project, and the uninstall leaves the project as it was apart from the rules files", () => {
        const b = box();
        mkdirSync(join(b.project, ".cursor"), { recursive: true });
        const foreign = JSON.stringify({ version: 1, hooks: { afterFileEdit: [{ command: "./mine.sh" }] } }, null, 2);
        writeFileSync(join(b.project, ".cursor", "hooks.json"), foreign);
        const out = run(b, ["install", "--target", AGENTS, "--hooks"]);
        assert.equal(out.status, 0, out.stderr);
        const clineHook = process.platform === "win32" ? ".clinerules/hooks/PreToolUse.ps1" : ".clinerules/hooks/PreToolUse";
        // PR 18: Cline also gets the PostToolUse observer script.
        const clineObserver = process.platform === "win32" ? ".clinerules/hooks/PostToolUse.ps1" : ".clinerules/hooks/PostToolUse";
        const written = [
            ".agents/plugins/continuous-improvement/hooks/hooks.json", ".augment/settings.json", clineHook, clineObserver, ".cursor/hooks.json", ".cursor/mcp.json",
            ".gemini/settings.json", ".github/hooks/continuous-improvement.json", ".github/mcp.json", ".junie/config.json", ".junie/mcp/mcp.json",
            ".kiro/hooks/continuous-improvement.json", ".kiro/settings/mcp.json",
        ];
        const rules = planTargetWrites("gemini", readFileSync(join(REPO_ROOT, "SKILL.md"), "utf8"), () => null).writes.map((write) => write.relPath)
            .concat([".cursor/rules/continuous-improvement.mdc", ".github/copilot-instructions.md"]);
        // PR 15: each agent also gets the skill copies in its skills dir (src/test/skill-export.test.mts pins them).
        const skillCopy = (file) => /^\.[\w-]+\/skills\/[a-z0-9-]+\/SKILL\.md$/.test(file);
        assert.deepEqual(tree(b.project).filter((file) => !skillCopy(file)), [...written, ...rules].sort());
        assert.deepEqual([...new Set(tree(b.project).filter(skillCopy).map((file) => file.split("/")[0]))].sort(), [".agents", ".augment", ".cline", ".cursor", ".gemini", ".github", ".junie", ".kiro"]);
        const cursor = JSON.parse(readFileSync(join(b.project, ".cursor", "hooks.json"), "utf8"));
        assert.equal(cursor.hooks.preToolUse[0].command, `node "${slash(runtime(b))}/hooks/gateguard.mjs" --agent cursor`);
        assert.deepEqual(cursor.hooks.afterFileEdit, [{ command: "./mine.sh" }]);
        if (process.platform !== "win32")
            assert.equal(statSync(join(b.project, clineHook)).mode & 0o111, 0o111, "the Cline sh hook is executable");
        const removed = run(b, ["--uninstall", "--target", AGENTS]);
        assert.equal(removed.status, 0, removed.stderr);
        // PR 19: the rules files --hooks wrote are in the ledger now, and go with the uninstall.
        assert.deepEqual(tree(b.project), [".cursor/hooks.json"]);
        assert.ok(rules.length > 0);
        assert.deepEqual(JSON.parse(readFileSync(join(b.project, ".cursor", "hooks.json"), "utf8")), JSON.parse(foreign));
    });
});
const ledgerOf = (b) => JSON.parse(readFileSync(ledgerPath(b), "utf8"));
const argvsOf = (log) => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((line) => JSON.parse(line)) : []);
describe("install --uninstall --target keeps a vendor registration it did not undo", () => {
    it("Codex without --run: prints the undo, keeps the entry pending and the runtime, and a later --run completes it", () => {
        const b = box();
        const calls = fakeCli(b, "codex");
        assert.equal(run(b, ["install", "--target", "codex", "--hooks", "--scope", "user", "--run"]).status, 0);
        const first = run(b, ["--uninstall", "--target", "codex", "--scope", "user"]);
        assert.equal(first.status, 0, first.stderr);
        assert.match(first.stdout, /run yourself: codex mcp remove continuous-improvement/);
        assert.match(first.stdout, /--uninstall --target codex --scope user --run/);
        assert.ok(!existsSync(join(b.home, ".codex", "hooks.json")), "the hook config still goes");
        assert.ok(existsSync(join(runtime(b), "bin", "mcp-server.mjs")), "the runtime the registration points at stays");
        const pending = ledgerOf(b);
        assert.deepEqual(pending.entries.map((entry) => [entry.target, entry.scope, entry.pending, entry.files.length]), [["codex", "user", true, 0]]);
        assert.deepEqual(pending.entries[0].runs.map((r) => r.undo), [["codex", "mcp", "remove", "continuous-improvement"]]);
        assert.deepEqual(pending.runtimes, [slash(runtime(b))]);
        assert.deepEqual(argvsOf(calls).map((argv) => argv.slice(0, 2)), [["mcp", "add"]]);
        const second = run(b, ["--uninstall", "--target", "codex", "--scope", "user", "--run"]);
        assert.equal(second.status, 0, second.stderr);
        assert.doesNotMatch(second.stdout, /Nothing recorded/);
        assert.deepEqual(argvsOf(calls).map((argv) => argv.slice(0, 2)), [["mcp", "add"], ["mcp", "remove"]]);
        assert.deepEqual(ledgerOf(b), { version: 1, entries: [], runtimes: [] });
        assert.ok(!existsSync(runtime(b)), "the runtime goes once nothing points at it");
    });
    it("a run with no undo command keeps the entry pending until the user removed it by hand and ran the uninstall again", () => {
        const b = box();
        fakeCli(b, "grok");
        assert.equal(run(b, ["install", "--target", "grok", "--hooks", "--scope", "user", "--run"]).status, 0);
        // A ledger written before Grok's undo was known (PRs 12 to 18) holds undo: null.
        const seeded = ledgerOf(b);
        seeded.entries[0].runs[0].undo = null;
        writeFileSync(ledgerPath(b), JSON.stringify(seeded));
        const first = run(b, ["--uninstall", "--target", "grok", "--scope", "user", "--run"]);
        assert.equal(first.status, 0, first.stderr);
        assert.match(first.stdout, /has no undo command; remove what it added by hand, then run this uninstall again/);
        assert.ok(existsSync(runtime(b)));
        assert.deepEqual(ledgerOf(b).entries.map((entry) => [entry.target, entry.pending]), [["grok", true]]);
        const second = run(b, ["--uninstall", "--target", "grok", "--scope", "user", "--run"]);
        assert.equal(second.status, 0, second.stderr);
        assert.deepEqual(ledgerOf(b).entries, []);
        assert.ok(!existsSync(runtime(b)));
    });
    it("undoes Grok's MCP step with `grok mcp remove <name> --scope <scope>`, where the add ran", () => {
        const b = box();
        const calls = fakeCli(b, "grok");
        assert.equal(run(b, ["install", "--target", "grok", "--hooks", "--run"]).status, 0);
        const out = run(b, ["--uninstall", "--target", "grok", "--run"], {}, b.home);
        assert.equal(out.status, 0, out.stderr);
        assert.deepEqual(argvsOf(calls)[1], ["mcp", "remove", "continuous-improvement", "--scope", "project"]);
        const cwds = readFileSync(join(b.root, "grok-cwd.jsonl"), "utf8").trim().split("\n").map((line) => realpathSync(JSON.parse(line)));
        assert.deepEqual(cwds, [b.project, b.project]);
        assert.deepEqual(ledgerOf(b).entries, []);
    });
    it("an undo that fails keeps the entry pending, except Grok's 'No MCP server named' (it is already gone)", () => {
        const b = box();
        fakeCli(b, "grok");
        // Grok 1.0.85 exits 1 with "No MCP server named '<name>' in user config" on stderr for a server it does not have.
        appendFileSync(join(b.fakeBin, "grok-record.cjs"), 'if (process.argv[3] === "remove" && process.env.FAKE_REMOVE) { process.stderr.write(process.env.FAKE_REMOVE + "\\n"); process.exitCode = 1; }\n');
        assert.equal(run(b, ["install", "--target", "grok", "--hooks", "--scope", "user", "--run"]).status, 0);
        const failed = run(b, ["--uninstall", "--target", "grok", "--scope", "user", "--run"], { FAKE_REMOVE: "boom" });
        assert.equal(failed.status, 1, failed.stdout);
        assert.match(failed.stderr, /boom/);
        assert.deepEqual(ledgerOf(b).entries.map((entry) => entry.pending), [true]);
        assert.ok(existsSync(runtime(b)));
        const gone = run(b, ["--uninstall", "--target", "grok", "--scope", "user", "--run"], { FAKE_REMOVE: "No MCP server named 'continuous-improvement' in user config" });
        assert.equal(gone.status, 0, gone.stderr);
        assert.deepEqual(ledgerOf(b).entries, []);
        assert.ok(!existsSync(runtime(b)));
    });
    it("a --uninstall --target that finds nothing at its scope names the entry at the other scope and the flag", () => {
        const b = box();
        assert.equal(run(b, ["install", "--target", "codex", "--hooks", "--scope", "user"]).status, 0);
        const bare = run(b, ["--uninstall", "--target", "codex"]);
        assert.equal(bare.status, 0, bare.stderr);
        assert.match(bare.stdout, /Nothing recorded for codex \(scope: project\)/);
        assert.match(bare.stdout, /codex is recorded at scope user: `--uninstall --target codex --scope user` removes it/);
        assert.ok(existsSync(join(b.home, ".codex", "hooks.json")), "nothing was removed");
        assert.equal(run(b, ["install", "--target", "qwen", "--hooks"]).status, 0);
        const user = run(b, ["--uninstall", "--target", "qwen", "--scope", "user"]);
        assert.equal(user.status, 0, user.stderr);
        assert.ok(user.stdout.includes(`qwen is recorded at scope project in ${slash(b.project)}: run \`--uninstall --target qwen\` there`), user.stdout);
    });
    it("drops the runtimes it pruned from the ledger", () => {
        const b = box();
        mkdirSync(join(runtime(b, "0.0.1"), "hooks"), { recursive: true });
        mkdirSync(dirname(ledgerPath(b)), { recursive: true });
        writeFileSync(ledgerPath(b), JSON.stringify({ version: 1, entries: [], runtimes: [slash(runtime(b, "0.0.1"))] }));
        assert.equal(run(b, ["install", "--target", "qwen", "--hooks"]).status, 0);
        assert.ok(!existsSync(runtime(b, "0.0.1")));
        assert.deepEqual(ledgerOf(b).runtimes, [slash(runtime(b))]);
        assert.equal(run(b, ["--uninstall", "--target", "qwen"]).status, 0);
        assert.deepEqual(ledgerOf(b).runtimes, []);
    });
});
describe("install --hooks records the rules file it writes", () => {
    it("the uninstall takes out our managed block from a rules file that was there, and deletes one it created, also after a reinstall", () => {
        const b = box();
        const mine = "# Mine\n\nKeep this.\n";
        writeFileSync(join(b.project, "AGENTS.md"), mine);
        for (let i = 0; i < 2; i++)
            assert.equal(run(b, ["install", "--target", "codex,gemini", "--hooks"]).status, 0);
        assert.match(readFileSync(join(b.project, "AGENTS.md"), "utf8"), /continuous-improvement:begin/);
        const files = (target) => ledgerOf(b).entries.find((entry) => entry.target === target).files.filter((file) => file.managedBlock);
        assert.deepEqual(files("codex").map((file) => [file.path, file.created]), [[slash(join(b.project, "AGENTS.md")), false]]);
        assert.deepEqual(files("gemini").map((file) => [file.path, file.created]), [[slash(join(b.project, "GEMINI.md")), true]], "a reinstall keeps created");
        const out = run(b, ["--uninstall", "--target", "codex,gemini"]);
        assert.equal(out.status, 0, out.stderr);
        assert.equal(readFileSync(join(b.project, "AGENTS.md"), "utf8"), mine);
        assert.ok(!existsSync(join(b.project, "GEMINI.md")));
    });
    it("keeps text added outside the installed managed block", () => {
        const b = box();
        assert.equal(run(b, ["install", "--target", "codex", "--hooks"]).status, 0);
        const agents = join(b.project, "AGENTS.md");
        writeFileSync(agents, `${readFileSync(agents, "utf8")}\nAdded later.\n`);
        assert.equal(run(b, ["--uninstall", "--target", "codex"]).status, 0);
        assert.equal(readFileSync(agents, "utf8"), "Added later.\n");
    });
    it("refuses a conflicting whole rule before writing any part of a mixed install", () => {
        const original = Buffer.from("\uFEFFKeep our project rule.\r\n");
        for (const [target, rel] of [["cursor", ".cursor/rules/continuous-improvement.mdc"], ["windsurf", ".windsurf/rules/continuous-improvement.md"]]) {
            for (const hooks of [false, true]) {
                const b = box();
                const path = join(b.project, rel);
                mkdirSync(dirname(path), { recursive: true });
                writeFileSync(path, original);
                const targets = hooks ? `codex,${target}` : `claude,codex,${target}`;
                const result = run(b, ["install", "--target", targets, ...(hooks ? ["--hooks"] : [])]);
                assert.equal(result.status, 1, result.stdout);
                assert.ok(result.stderr.includes(rel), result.stderr);
                assert.deepEqual(tree(b.project), [rel]);
                assert.deepEqual(tree(b.home), []);
                assert.deepEqual(readFileSync(path), original);
                const uninstall = run(b, ["--uninstall", "--target", target]);
                assert.equal(uninstall.status, 0, uninstall.stderr);
                assert.deepEqual(readFileSync(path), original);
            }
        }
    });
    it("keeps an identical unowned whole rule on uninstall and preserves an edited installed rule on reinstall", () => {
        const b = box();
        const rule = join(b.project, ".cursor", "rules", "continuous-improvement.mdc");
        const install = ["install", "--target", "cursor"];
        assert.equal(run(b, install).status, 0);
        const original = readFileSync(rule);
        assert.equal(run(b, install).status, 0);
        assert.equal(run(b, [...install, "--hooks"]).status, 0);
        assert.equal(run(b, ["--uninstall", "--target", "cursor"]).status, 0);
        assert.deepEqual(readFileSync(rule), original, "adding hooks must not take ownership of a rules-only file");
        const c = box();
        const owned = join(c.project, ".cursor", "rules", "continuous-improvement.mdc");
        assert.equal(run(c, [...install, "--hooks"]).status, 0);
        // An older release's unmodified rule can be upgraded using its recorded hash.
        const priorRule = "Previously installed rule.\n";
        const ledger = JSON.parse(readFileSync(ledgerPath(c), "utf8"));
        const prior = ledger.entries[0].files.find((file) => file.path === slash(owned));
        prior.script = { sha256: createHash("sha256").update(priorRule).digest("hex") };
        writeFileSync(ledgerPath(c), JSON.stringify(ledger));
        writeFileSync(owned, priorRule);
        assert.equal(run(c, [...install, "--hooks"]).status, 0);
        assert.deepEqual(readFileSync(owned), original);
        const modified = Buffer.concat([readFileSync(owned), Buffer.from("\r\nOur local edits.\r\n")]);
        writeFileSync(owned, modified);
        assert.equal(run(c, [...install, "--hooks"]).status, 1);
        assert.deepEqual(readFileSync(owned), modified);
        run(c, ["--uninstall", "--target", "cursor"]);
        assert.deepEqual(readFileSync(owned), modified);
    });
    it("with --scope user outside a project, writes no rules file into the cwd or the home, and says why", () => {
        const b = box();
        const elsewhere = join(b.root, "elsewhere");
        mkdirSync(elsewhere);
        for (const cwd of [b.home, elsewhere]) {
            const dry = run(b, ["install", "--target", "codex,gemini", "--hooks", "--scope", "user", "--dry-run"], { CLAUDE_PROJECT_DIR: undefined }, cwd);
            assert.equal(dry.status, 0, dry.stderr);
            assert.doesNotMatch(dry.stdout, /would (create|update) \S*(AGENTS|GEMINI)\.md/);
            assert.match(dry.stdout, /AGENTS\.md \(codex rules\) is not written: no project directory/);
        }
        const out = run(b, ["install", "--target", "codex,gemini", "--hooks", "--scope", "user"], { CLAUDE_PROJECT_DIR: undefined }, elsewhere);
        assert.equal(out.status, 0, out.stderr);
        assert.match(out.stdout, /GEMINI\.md \(gemini rules\) is not written: no project directory/);
        for (const dir of [b.home, elsewhere]) {
            assert.ok(!existsSync(join(dir, "AGENTS.md")), dir);
            assert.ok(!existsSync(join(dir, "GEMINI.md")), dir);
        }
    });
});
describe("install --hooks --scope user follows GEMINI_CLI_HOME and QWEN_HOME", () => {
    it("writes the config and skills where Gemini and Qwen read them with a split HOME, and the uninstall finds them there", () => {
        const b = box();
        const cliHome = join(b.root, "gemini-cli-home");
        const qwenHome = join(b.root, "qwen-home");
        const env = { GEMINI_CLI_HOME: cliHome, QWEN_HOME: qwenHome };
        const out = run(b, ["install", "--target", "gemini,qwen", "--hooks", "--scope", "user"], env);
        assert.equal(out.status, 0, out.stderr);
        // Gemini CLI 0.41.2 homedir() returns GEMINI_CLI_HOME and adds .gemini; Qwen 0.28.0 getGlobalQwenDir() returns QWEN_HOME.
        assert.ok(existsSync(join(cliHome, ".gemini", "settings.json")));
        assert.ok(tree(join(cliHome, ".gemini", "skills")).length > 0);
        assert.ok(existsSync(join(qwenHome, "settings.json")));
        assert.ok(tree(join(qwenHome, "skills")).length > 0);
        assert.ok(!existsSync(join(b.home, ".gemini")) && !existsSync(join(b.home, ".qwen")), tree(b.home).filter((f) => !f.startsWith(".claude/")).join("\n"));
        assert.equal(run(b, ["--uninstall", "--target", "gemini,qwen", "--scope", "user"], env).status, 0);
        assert.ok(!existsSync(join(cliHome, ".gemini", "settings.json")));
        assert.ok(!existsSync(join(qwenHome, "settings.json")));
    });
});
// PR 19 review: an undo that keeps failing (the vendor CLI uninstalled, or a missing
// server reported in other words) must not keep the entry pending forever.
describe("install --uninstall --target drops a registration whose undo failed twice", () => {
    it("the vendor CLI is gone: the first --run keeps the entry pending, the next takes it as removed by hand and prunes the runtime", () => {
        const b = box();
        fakeCli(b, "codex");
        // Only the fake CLI, node and the system dir: a real codex on this host must not answer the undo.
        const bare = { PATH: [b.fakeBin, dirname(process.execPath), ...(process.platform === "win32" ? [join(process.env.SystemRoot ?? "C:/Windows", "System32")] : ["/usr/bin", "/bin"])].join(delimiter), Path: undefined };
        assert.equal(run(b, ["install", "--target", "codex", "--hooks", "--scope", "user", "--run"], bare).status, 0);
        for (const file of ["codex", "codex.cmd", "codex-record.cjs"])
            rmSync(join(b.fakeBin, file));
        const first = run(b, ["--uninstall", "--target", "codex", "--scope", "user", "--run"], bare);
        assert.equal(first.status, 1, first.stdout);
        assert.match(first.stderr, /codex mcp remove continuous-improvement failed/);
        assert.match(first.stdout, /`--uninstall --target codex --scope user` then finishes the uninstall, taking it as removed/);
        assert.doesNotMatch(first.stdout, /runs that undo and finishes/);
        assert.deepEqual(ledgerOf(b).entries.map((entry) => [entry.target, entry.pending]), [["codex", true]]);
        assert.ok(existsSync(runtime(b)));
        const second = run(b, ["--uninstall", "--target", "codex", "--scope", "user", "--run"], bare);
        assert.equal(second.status, 1, second.stdout);
        assert.match(second.stdout, /failed again: taken as removed by hand\. If codex still lists continuous-improvement, remove it by hand/);
        assert.deepEqual(ledgerOf(b), { version: 1, entries: [], runtimes: [] });
        assert.ok(!existsSync(runtime(b)), "the runtime goes with the entry");
        assert.match(run(b, ["--uninstall", "--target", "codex", "--scope", "user", "--run"], bare).stdout, /Nothing recorded for codex/);
    });
    it("without --run after a failed undo, the next uninstall prints the undo and takes it as removed", () => {
        const b = box();
        fakeCli(b, "grok");
        appendFileSync(join(b.fakeBin, "grok-record.cjs"), 'if (process.argv[3] === "remove") { process.stderr.write("boom\\n"); process.exitCode = 1; }\n');
        assert.equal(run(b, ["install", "--target", "grok", "--hooks", "--scope", "user", "--run"]).status, 0);
        assert.equal(run(b, ["--uninstall", "--target", "grok", "--scope", "user", "--run"]).status, 1);
        const next = run(b, ["--uninstall", "--target", "grok", "--scope", "user"]);
        assert.equal(next.status, 0, next.stderr);
        assert.match(next.stdout, /grok mcp remove continuous-improvement --scope user failed before: taken as removed by hand/);
        assert.deepEqual(ledgerOf(b).entries, []);
    });
});
describe("install --hooks rules files recorded by more than one install", () => {
    it("a --scope user install from a second project keeps the first project's rules file recorded, so the uninstall removes both", () => {
        const b = box();
        const other = join(b.root, "projectB");
        mkdirSync(other);
        assert.equal(run(b, ["install", "--target", "codex", "--hooks", "--scope", "user"]).status, 0);
        assert.equal(run(b, ["install", "--target", "codex", "--hooks", "--scope", "user"], { CLAUDE_PROJECT_DIR: other }, other).status, 0);
        const blocks = ledgerOf(b).entries[0].files.filter((file) => file.managedBlock).map((file) => file.path).sort();
        assert.deepEqual(blocks, [slash(join(b.project, "AGENTS.md")), slash(join(other, "AGENTS.md"))].sort());
        const out = run(b, ["--uninstall", "--target", "codex", "--scope", "user"]);
        assert.equal(out.status, 0, out.stderr);
        assert.ok(!existsSync(join(b.project, "AGENTS.md")), "the first project's AGENTS.md we created goes");
        assert.ok(!existsSync(join(other, "AGENTS.md")));
    });
    it("an AGENTS.md a project install created and a user install also recorded is deleted by whichever uninstall comes last", () => {
        for (const order of [["project", "user"], ["user", "project"]]) {
            const b = box();
            assert.equal(run(b, ["install", "--target", "codex", "--hooks"]).status, 0);
            assert.equal(run(b, ["install", "--target", "codex", "--hooks", "--scope", "user"]).status, 0);
            for (const scope of order) {
                const out = run(b, ["--uninstall", "--target", "codex", ...(scope === "user" ? ["--scope", "user"] : [])]);
                assert.equal(out.status, 0, out.stderr);
            }
            const agents = join(b.project, "AGENTS.md");
            assert.ok(!existsSync(agents), `${order.join(" then ")}: ${existsSync(agents) ? JSON.stringify(readFileSync(agents, "utf8")) : ""}`);
        }
    });
});
