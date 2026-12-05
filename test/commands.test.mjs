import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const COMMANDS_DIR = join(__dirname, "..", "commands");
const SKILLS_DIR = join(__dirname, "..", "skills");
describe("commands/discipline.md", () => {
    let content = "";
    it("exists", () => {
        const path = join(COMMANDS_DIR, "discipline.md");
        assert.ok(existsSync(path), "discipline.md should exist");
        content = readFileSync(path, "utf8");
    });
    it("has valid frontmatter", () => {
        assert.match(content, /^---\r?\n/);
        assert.match(content, /name: discipline/);
        assert.match(content, /description:/);
    });
    it("references all 7 laws", () => {
        assert.match(content, /Research Before Executing/);
        assert.match(content, /Plan Is Sacred/);
        assert.match(content, /One Thing at a Time/);
        assert.match(content, /Verify Before Reporting/);
        assert.match(content, /Reflect After Sessions/);
        assert.match(content, /Iterate One Change/);
        assert.match(content, /Learn From Every Session/);
    });
    it("contains red flags", () => {
        assert.match(content, /I'll just quickly/);
        assert.match(content, /This should work/);
    });
    it("contains the self-check checklist", () => {
        assert.match(content, /Code runs without errors/);
        assert.match(content, /Relevant project checks pass/);
    });
});
describe("commands/dashboard.md", () => {
    let content = "";
    it("exists", () => {
        const path = join(COMMANDS_DIR, "dashboard.md");
        assert.ok(existsSync(path), "dashboard.md should exist");
        content = readFileSync(path, "utf8");
    });
    it("has valid frontmatter", () => {
        assert.match(content, /^---\r?\n/);
        assert.match(content, /name: dashboard/);
    });
    it("contains dashboard display format", () => {
        assert.match(content, /Dashboard/);
        assert.match(content, /Observations/);
        assert.match(content, /Instincts/);
        assert.match(content, /Health/);
    });
    it("references auto-leveling levels", () => {
        assert.match(content, /CAPTURE/);
        assert.match(content, /ANALYZE/);
        assert.match(content, /beginner|expert/);
    });
});
describe("commands/continuous-improvement.md", () => {
    it("exists", () => {
        const path = join(COMMANDS_DIR, "continuous-improvement.md");
        assert.ok(existsSync(path), "continuous-improvement.md should exist");
    });
});
describe("commands/planning-with-files.md", () => {
    let content = "";
    it("exists", () => {
        const path = join(COMMANDS_DIR, "planning-with-files.md");
        assert.ok(existsSync(path), "planning-with-files.md should exist");
        content = readFileSync(path, "utf8");
    });
    it("has valid frontmatter", () => {
        assert.match(content, /^---\r?\n/);
        assert.match(content, /name: planning-with-files/);
        assert.match(content, /description:/);
    });
    it("references the three planning files and workflow steps", () => {
        assert.match(content, /task_plan\.md/);
        assert.match(content, /findings\.md/);
        assert.match(content, /progress\.md/);
        assert.match(content, /init/i);
        assert.match(content, /status/i);
        assert.match(content, /checkpoint/i);
        assert.match(content, /recover/i);
    });
});
describe("skills/ship.md", () => {
    const path = join(SKILLS_DIR, "ship.md");
    let content = "";
    before(() => {
        assert.ok(existsSync(path), "skills/ship.md should exist");
        content = readFileSync(path, "utf8");
    });
    it("exists", () => {
        assert.ok(content.length > 0, "ship.md should not be empty");
        assert.match(content, /name: ship/);
        assert.match(content, /tier: "1"/);
        assert.match(content, /user-invocable: true/);
        assert.match(content, /disable-model-invocation: true/);
        assert.match(content, /Law 1/);
        const fenceIndents = content
            .split(/\r?\n/)
            .filter((line) => /^\s*```/.test(line))
            .map((line) => line.length - line.trimStart().length);
        assert.equal(fenceIndents.length % 2, 0, "ship skill should have balanced code fences");
        for (let index = 0; index < fenceIndents.length; index += 2) {
            assert.equal(fenceIndents[index + 1], fenceIndents[index], `ship skill fence pair ${index / 2 + 1} should use matching indentation`);
        }
    });
    it("isolates an unrelated dirty checkout in a clean worktree and keeps a fix that is already written", () => {
        const isolation = content.slice(content.indexOf("2. **Select a safe checkout**"), content.indexOf("3. **Reproduce (RED)**"));
        const reproduce = content.slice(content.indexOf("3. **Reproduce (RED)**"), content.indexOf("4. **Fix (GREEN)**"));
        const remoteCollisionIndex = isolation.indexOf('git ls-remote --heads origin "refs/heads/<feature-branch>"');
        const worktreeAddIndex = isolation.indexOf("git worktree add --no-track");
        assert.match(isolation, /do not stash, switch, reset, clean, or copy/i);
        assert.match(isolation, /always.*isolated.*worktree/is);
        assert.doesNotMatch(isolation, /reuse the initiating checkout only when/i);
        assert.ok(remoteCollisionIndex >= 0 && remoteCollisionIndex < worktreeAddIndex, "remote branch collision check should precede worktree creation");
        assert.match(isolation, /remote command must complete.*return no matching ref.*if either branch exists.*choose another unique name/is);
        assert.match(isolation, /git check-ref-format --branch "<feature-branch>"/);
        assert.match(isolation, /\[a-z0-9\/_-\]\+/);
        assert.match(isolation, /git worktree add --no-track --lock --reason "owner=<session-id>; purpose=\/ship" -b "<feature-branch>" "<worktree-path>" "<base-sha>"/);
        assert.match(isolation, /pinned.*<base-sha>/is);
        assert.match(isolation, /check the new checkout.*git rev-parse --show-toplevel.*lock reason naming the current session/is);
        assert.doesNotMatch(content, /worktree-safety/);
        assert.match(isolation, /current harness session ID.*unique.*run token/is);
        // A fix the user already wrote is shipped as written. The skill must not
        // tell the agent to delete it and redo it test-first, and the failing run
        // is shown in a throwaway worktree, not by reverting the user's checkout.
        assert.doesNotMatch(content, /Delete any pre-test implementation code/);
        assert.match(isolation, /Never delete, revert, stash, or rewrite it/);
        assert.match(reproduce, /never by reverting or stashing in the user's checkout/);
        assert.match(reproduce, /git worktree add --detach "<probe-path>" "<base-sha>"/);
        assert.match(reproduce, /No regression test demonstrates this fix, because <reason>/);
        assert.match(content, /never delete, revert or rewrite code the user already wrote/);
    });
    it("refreshes and detects the remote default branch without assuming main", () => {
        const fetchIndex = content.indexOf("git fetch --prune origin");
        const remoteHeadIndex = content.indexOf("git ls-remote --symref origin HEAD");
        const localHeadIndex = content.indexOf("refs/remotes/origin/HEAD");
        assert.ok(fetchIndex >= 0, "should fetch origin before selecting the base");
        assert.ok(fetchIndex < remoteHeadIndex, "fetch should precede the live remote HEAD query");
        assert.ok(remoteHeadIndex < localHeadIndex, "live remote HEAD should precede the local symbolic-ref fallback");
        assert.match(content, /remote HEAD commit.*origin\/main.*origin\/master.*exactly one/is);
        assert.match(content, /zero or multiple.*halt/is);
    });
    it("pushes the feature branch explicitly", () => {
        const pushSection = content.slice(content.indexOf("7. **Push and open the PR**"), content.indexOf("8. **Watch CI, then merge or stop**"));
        const collisionIndex = pushSection.indexOf('git ls-remote --heads origin "refs/heads/<feature-branch>"');
        const pushIndex = pushSection.indexOf('git push -u origin "<feature-branch>"');
        assert.ok(collisionIndex >= 0 && collisionIndex < pushIndex, "remote branch should be rechecked immediately before push");
        assert.match(pushSection, /require empty output.*push.*without force/is);
        assert.match(pushSection, /remote tip equals local HEAD/);
        assert.match(pushSection, /gh pr create --base "<base>" --head "<feature-branch>"/);
        assert.match(pushSection, /gh pr view "<pr-number-or-url>" --json baseRefName,headRefName,headRefOid/);
        assert.match(pushSection, /baseRefName.*headRefName.*headRefOid.*local HEAD/is);
    });
    it("quotes evidence, watches CI to a result, and merges only with authority", () => {
        const evidence = content.slice(content.indexOf("5. **Verify with evidence**"), content.indexOf("6. **Commit**"));
        assert.match(evidence, /exact command line, the exit code, and for tests the counts/);
        assert.match(evidence, /exits 0 after running zero tests is a failure/);
        const step8 = content.slice(content.indexOf("8. **Watch CI, then merge or stop**"), content.indexOf("9. **Clean up after the PR merges**"));
        const watchIndex = step8.indexOf('gh pr checks "<pr-number-or-url>" --watch');
        const mergeIndex = step8.indexOf('gh pr merge "<pr-number-or-url>" --squash --match-head-commit "<head-sha>"');
        assert.ok(watchIndex >= 0 && watchIndex < mergeIndex, "the CI watch should precede the merge command");
        assert.match(step8, /green CI is not permission to merge/);
        assert.match(step8, /Merge only when.*user asked for a merge in this request.*repository's own rules file/is);
        assert.match(step8, /the word "ship" alone does not/);
        assert.match(step8, /Never add `--admin`/);
        assert.match(step8, /stop with the PR open and say exactly what is left/);
        assert.match(step8, /Every review fix repeats steps 5 to 7/);
        assert.match(content, /does not authorise[^.]*or a merge\./);
        // The receipt and ledger ceremony is gone: the PR itself carries the state.
        assert.doesNotMatch(content, /ship-receipts|return_allowed/);
    });
    it("freshly verifies the merge and removes only the named clean worktree", () => {
        const cleanup = content.slice(content.indexOf("9. **Clean up after the PR merges**"), content.indexOf("10. **Deploy receipt"));
        const fetchIndex = cleanup.indexOf("git fetch --prune origin");
        const verifyIndex = cleanup.indexOf('git merge-base --is-ancestor "<merge-sha>" "origin/<base>"');
        const ownerGateIndex = cleanup.indexOf("Cleanup may proceed only as the original owner");
        const unlockIndex = cleanup.indexOf('git worktree unlock "<worktree-path>"');
        const removeIndex = cleanup.indexOf('git worktree remove "<worktree-path>"');
        assert.ok(fetchIndex >= 0 && fetchIndex < verifyIndex, "post-merge fetch should precede merge verification");
        assert.ok(ownerGateIndex >= 0 && verifyIndex < ownerGateIndex && ownerGateIndex < unlockIndex, "owner or handoff validation should precede unlock");
        assert.ok(verifyIndex < unlockIndex && unlockIndex < removeIndex, "verification and unlock should precede removal");
        assert.match(cleanup, /isolated worktree is clean.*HEAD equals.*headRefOid/is);
        assert.match(cleanup, /original owner.*explicit operator-confirmed handoff/is);
        assert.match(cleanup, /missing remote feature ref.*expected.*deleted.*branch/is);
        assert.match(cleanup, /if that ref still exists.*tip.*headRefOid/is);
        assert.match(cleanup, /never.*foreign lock.*stale/is);
        assert.doesNotMatch(cleanup, /git worktree prune/);
        assert.match(content, /never use `git worktree remove --force`/);
        // The checkout the user started in is returned to the base only when clean,
        // and never with a network step after the switch.
        assert.match(cleanup, /initiating checkout keeps its branch and its files exactly as found/);
        assert.match(cleanup, /git switch "<base>"`, then `git merge --ff-only "origin\/<base>"/);
        assert.doesNotMatch(cleanup, /git switch "<base>"[\s\S]*git pull/);
        assert.match(cleanup, /dirty, or the merge is not a fast-forward, leave it where it is/);
    });
});
describe("commands/ship.md", () => {
    const path = join(COMMANDS_DIR, "ship.md");
    it("delegates arguments to the native skill without copying its workflow", () => {
        assert.ok(existsSync(path), "commands/ship.md should exist");
        const content = readFileSync(path, "utf8");
        assert.match(content, /native `ship` skill/);
        assert.match(content, /\$ARGUMENTS/);
        assert.doesNotMatch(content, /git worktree add|git switch <base>|git push/);
        // The command passes a written fix through and grants no merge.
        assert.match(content, /do not discard or rewrite code that is already in the checkout/);
        assert.match(content, /This command is not permission to merge/);
    });
    it("refuses to fall through to a project-defined ship skill", () => {
        const content = readFileSync(path, "utf8");
        assert.match(content, /\.claude\/skills\/ship/);
        assert.match(content, /stop and ask/i);
    });
});
describe("commands/verify-install.md", () => {
    let content = "";
    it("exists", () => {
        const path = join(COMMANDS_DIR, "verify-install.md");
        assert.ok(existsSync(path), "verify-install.md should exist");
        content = readFileSync(path, "utf8");
    });
    it("has valid frontmatter", () => {
        assert.match(content, /^---\r?\n/);
        assert.match(content, /name: verify-install/);
        assert.match(content, /description:/);
    });
    it("walks the three post-install checks in order", () => {
        assert.match(content, /Check 1 — slash commands loaded/);
        assert.match(content, /Check 2 — gateguard runtime hook fires/);
        assert.match(content, /Check 3 — observation capture recording/);
    });
    it("anchors the gateguard check to the actual hook file", () => {
        assert.match(content, /hooks\/gateguard\.mjs/);
    });
    it("requires a single pass/fail summary line", () => {
        assert.match(content, /✓ wired/);
        assert.match(content, /✗ /);
    });
    // The default file gate allows a new file, so a Write probe passes on a
    // correct install and leaves the probe file behind. Check 2 must name a
    // shell command the hook denies on a default install, and that deny must
    // be the one the hook really emits.
    it("probes the gateguard with a command a default install denies, and writes no file", () => {
        const check2 = content.split("## Check 2")[1]?.split("## Check 3")[0] ?? "";
        assert.ok(check2, "Check 2 section should exist");
        assert.doesNotMatch(check2, /\.ci-verify-install-probe\.txt/);
        assert.doesNotMatch(check2, /attempt to `Write`/);
        const command = check2.match(/run `([^`]+)` through/)?.[1];
        const reasonPrefix = check2.match(/the reason starts `([^`]+)`/)?.[1];
        assert.ok(command, "Check 2 should name the probe command");
        assert.ok(reasonPrefix, "Check 2 should name the deny reason it counts as the pass");
        const tempHome = mkdtempSync(join(tmpdir(), "ci-verify-install-"));
        try {
            const env = { ...process.env, HOME: tempHome, USERPROFILE: tempHome };
            delete env.CI_GATEGUARD_EXCLUDE;
            delete env.CI_GATEGUARD_FILE_GATE;
            for (const tool of ["Bash", "PowerShell"]) {
                const payload = JSON.stringify({
                    session_id: "verify-install-probe",
                    hook_event_name: "PreToolUse",
                    tool_name: tool,
                    tool_input: { command },
                });
                const result = spawnSync(process.execPath, [join(__dirname, "..", "hooks", "gateguard.mjs")], {
                    input: payload,
                    encoding: "utf8",
                    env,
                });
                assert.equal(result.status, 0, result.stderr);
                const output = JSON.parse(result.stdout);
                assert.equal(output.hookSpecificOutput.permissionDecision, "deny", `${tool} probe should be denied`);
                assert.ok(output.hookSpecificOutput.permissionDecisionReason.startsWith(reasonPrefix), `${tool} deny reason should start with ${reasonPrefix}`);
            }
        }
        finally {
            rmSync(tempHome, { recursive: true, force: true });
        }
    });
    it("distinguishes an unverified installation and links to its troubleshooting steps", () => {
        const check2 = content.split("## Check 2")[1]?.split("## Check 3")[0] ?? "";
        assert.match(check2, /node.*PATH/);
        assert.match(check2, /restart Claude Code/i);
        assert.match(check2, /different refusal leaves the hook unverified/i);
        assert.match(content, /new row matches this session/i);
        const target = check2.match(/\]\(https:\/\/github\.com\/naimkatiman\/continuous-improvement\/blob\/main\/(QUICKSTART\.md)#([\w-]+)\)/);
        assert.ok(target, "Check 2 should link the troubleshooting section");
        const doc = readFileSync(join(__dirname, "..", target[1]), "utf8");
        const anchors = doc.split(/\r?\n/).filter((line) => /^#{2,6} /.test(line))
            .map((line) => line.replace(/^#+ /, "").trim().toLowerCase().replace(/[^\w\s-]/g, "").replaceAll(" ", "-"));
        assert.ok(anchors.includes(target[2]), target[0]);
    });
});
it("shows a warning in Claude Code and gives the project a private warning summary", () => {
    const project = mkdtempSync(join(tmpdir(), "ci-hook-warning-"));
    const env = { ...process.env, CI_INSTINCTS_HOME: project, CLAUDE_PROJECT_DIR: "",
        CI_HOOK_WARNINGS: "visible", CLAUDE_CI_HOOKPACK_GATE: "warn" };
    try {
        assert.equal(spawnSync("git", ["init", "-q"], { cwd: project }).status, 0);
        const result = spawnSync(process.execPath, [join(__dirname, "../hooks/hook-pack.mjs"), "--agent", "claude"], {
            cwd: __dirname, env, encoding: "utf8",
            input: JSON.stringify({ cwd: project, tool_name: "Bash", tool_input: { command: "git push origin main" } }),
        });
        assert.equal(result.status, 0);
        assert.match(JSON.parse(result.stdout).systemMessage, /protected branch/i);
        const list = spawnSync(process.execPath, [join(__dirname, "../bin/unified-cli.mjs"), "warnings"], { cwd: project, env, encoding: "utf8" });
        assert.equal(list.status, 0, list.stderr);
        assert.match(list.stdout, /hook-pack/);
        assert.doesNotMatch(list.stdout, /git push/);
    }
    finally {
        rmSync(project, { recursive: true, force: true });
    }
});
it("lets a strict guard refuse unreadable input and explains how a user handles a destructive refusal", () => {
    const run = (input) => spawnSync(process.execPath, [join(__dirname, "../hooks/gateguard.mjs"), "--agent", "claude"], {
        input, encoding: "utf8", env: { ...process.env, CI_HOOK_FAILURE: "block" },
    });
    for (const invalid of ["{", "null", "[]", "{}", '{"tool_name":"Bash","tool_input":{}}']) {
        const result = run(invalid);
        assert.equal(result.status, 0);
        assert.equal(JSON.parse(result.stdout).hookSpecificOutput.permissionDecision, "deny");
    }
    for (const hook of ["config-guard", "hook-pack"]) {
        const result = spawnSync(process.execPath, [join(__dirname, `../hooks/${hook}.mjs`), "--agent", "claude"], {
            input: "{", encoding: "utf8", env: { ...process.env, CI_HOOK_FAILURE: "block", CI_CONFIG_GUARD: "block", CLAUDE_CI_HOOKPACK_GATE: "block" },
        });
        assert.equal(JSON.parse(result.stdout).hookSpecificOutput.permissionDecision, "deny", hook);
    }
    const probe = run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "git reset --hard" } }));
    assert.match(JSON.parse(probe.stdout).hookSpecificOutput.permissionDecisionReason, /their own terminal/i);
});
it("runs harvest and companion-preference from the installed plugin and npm CLI in a separate project", () => {
    const project = mkdtempSync(join(tmpdir(), "ci-installed-commands-"));
    const bundle = join(__dirname, "..", "plugins", "continuous-improvement");
    const env = { ...process.env, CI_INSTINCTS_HOME: project, CI_PROJECT_DIR: project };
    try {
        for (const [command, file, flag, expected] of [
            ["harvest", "harvest-friction", "--list", /new instincts:/],
            ["companion-preference", "companion-preference-status", "--all", /no telemetry recorded yet/],
        ]) {
            const text = readFileSync(join(bundle, "commands", command + ".md"), "utf8");
            assert.ok(text.includes('node "${CLAUDE_PLUGIN_ROOT}/bin/' + file + '.mjs"'), command);
            for (const args of [
                [join(bundle, "bin", file + ".mjs"), flag],
                [join(__dirname, "..", "bin", "unified-cli.mjs"), command, flag],
            ]) {
                const result = spawnSync(process.execPath, args, { cwd: project, env, encoding: "utf8" });
                assert.equal(result.status, 0, result.stderr);
                assert.match(result.stdout, expected);
            }
        }
    }
    finally {
        rmSync(project, { recursive: true, force: true });
    }
});
// No npm package is named ci-reconcile: it is a bin of the package
// continuous-improvement, so `npx ci-reconcile` 404s on a plugin-only install.
// Claude Code substitutes ${CLAUDE_PLUGIN_ROOT} in command and skill bodies,
// and the plugin bundle carries bin/reconcile.mjs.
describe("reconcile runner invocation", () => {
    const docs = [
        ["commands/reconcile.md", join(COMMANDS_DIR, "reconcile.md")],
        ["skills/reconcile.md", join(SKILLS_DIR, "reconcile.md")],
    ];
    for (const [label, path] of docs) {
        it(`${label} runs the bundled script and names the npm fallback`, () => {
            const body = readFileSync(path, "utf8");
            assert.doesNotMatch(body, /npx ci-reconcile/);
            assert.match(body, /node "\$\{CLAUDE_PLUGIN_ROOT\}\/bin\/reconcile\.mjs"/);
            assert.match(body, /npx -p continuous-improvement ci-reconcile/);
        });
    }
    it("no command or skill tells the reader to run npx ci-reconcile", () => {
        for (const dir of [COMMANDS_DIR, SKILLS_DIR]) {
            for (const file of readdirSync(dir).filter((name) => name.endsWith(".md"))) {
                const body = readFileSync(join(dir, file), "utf8");
                assert.doesNotMatch(body, /npx ci-reconcile/, `${file} still says npx ci-reconcile`);
            }
        }
    });
    it("the plugin bundle carries the script the docs name", () => {
        assert.ok(existsSync(join(__dirname, "..", "plugins", "continuous-improvement", "bin", "reconcile.mjs")));
    });
});
// gateguard's file gate defaults to CI_GATEGUARD_FILE_GATE=evidence: a new file
// and a file the session has read are allowed, and only a blind edit of an
// existing file is denied. The fact list on the first edit of every file is
// the strict mode. A line outside the gateguard skill that describes the fact
// list must say it belongs to strict.
describe("docs describe the gateguard file gate default", () => {
    const ROOT = join(__dirname, "..");
    const OLD_GATE = /fact[- ]list|fact-forcing|first (edit|mutation) (per|of each|of every) file|first (edit|mutation) until|until (the agent provides|you present|grounding is presented|fact-list investigation|concrete investigation|the investigation is presented)|without facts|before grounding/i;
    function scanned() {
        const files = [];
        for (const dir of ["commands", "skills"]) {
            for (const name of readdirSync(join(ROOT, dir))) {
                if (name.endsWith(".md") && name !== "gateguard.md")
                    files.push(join(dir, name));
            }
        }
        files.push("llms.txt", "templates/insights-claude-md.md");
        for (const name of ["philosophy.md", "skill-use-cases.md", "skills.md", "using-this-plugin.md"]) {
            files.push(join("docs", name));
        }
        return files;
    }
    it("names CI_GATEGUARD_FILE_GATE=strict wherever it describes the fact-list gate", () => {
        const stale = [];
        for (const rel of scanned()) {
            const lines = readFileSync(join(ROOT, rel), "utf8").split(/\r?\n/);
            lines.forEach((line, index) => {
                if (/gateguard/.test(line) && OLD_GATE.test(line) && !line.includes("CI_GATEGUARD_FILE_GATE=strict")) {
                    stale.push(`${rel}:${index + 1}`);
                }
            });
        }
        assert.deepEqual(stale, []);
    });
});
