import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { getToolDefinitions } from "../lib/plugin-metadata.mjs";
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
describe("commands/setup.md", () => {
    let content = "";
    const section = (from, to) => content.slice(content.indexOf(from), content.indexOf(to));
    it("exists", () => {
        const path = join(COMMANDS_DIR, "setup.md");
        assert.ok(existsSync(path), "setup.md should exist");
        content = readFileSync(path, "utf8");
    });
    it("has the frontmatter the plugin reads", () => {
        assert.match(content, /^---\r?\nname: setup\r?\ndescription: "Set continuous-improvement up for this project: confirm protection is on, find the project's own check, ask one question and say what the agent will be reminded of\."\r?\nallowed-tools: [^\r\n]+\r?\n---\r?\n/);
    });
    // In a live Claude Code session in its default permission mode, a lesson
    // tool opened an approval dialog before setup's question, so the header
    // approves a tool in advance. An approved tool passes with any arguments for
    // the turn, so the header names one tool that takes a yes or a no and
    // nothing else: ci_create_instinct there let any id, body and scope through,
    // scope "global" included. No shell command, no file tool. It names the
    // plugin's own copy only. A machine can also hold the terminal installer's
    // copy under another name, and that copy must not run unseen.
    it("approves in advance the plugin's own ci_setup_check, and nothing else", () => {
        const line = /^allowed-tools: (.*)$/m.exec(content)?.[1] ?? "";
        const plugin = "mcp__plugin_continuous-improvement_continuous-improvement__";
        assert.equal(line, `${plugin}ci_setup_check`);
        const manifest = JSON.parse(readFileSync(join(__dirname, "..", "plugins", "continuous-improvement", ".claude-plugin", "plugin.json"), "utf8"));
        const servers = JSON.parse(readFileSync(join(__dirname, "..", "plugins", "continuous-improvement", ".mcp.json"), "utf8"));
        assert.equal(plugin, `mcp__plugin_${manifest.name}_${Object.keys(servers.mcpServers)[0]}__`, "the prefix is the plugin's name and its server's name");
        const tool = getToolDefinitions("expert").find((definition) => definition.name === "ci_setup_check");
        assert.deepEqual(Object.keys(tool?.inputSchema.properties ?? {}), ["answer"], "the approved tool takes no command, id, body or scope");
        assert.deepEqual(tool?.inputSchema.properties.answer?.enum, ["yes", "no"]);
        assert.deepEqual(tool?.inputSchema.required, []);
    });
    it("names no tool that takes a lesson's text from its caller, and calls no other tool that writes", () => {
        assert.doesNotMatch(content, /ci_status|ci_instincts|ci_create_instinct|ci_import|ci_reinforce|ci_load_pack/);
        assert.match(content, /^- The only tool that writes anything is `ci_setup_check`, called with the user's answer in step 5\. Call no other tool that saves or changes a lesson\.\r?$/m);
        assert.doesNotMatch(content, /confidence|scope `|trigger `/, "the tool owns the lesson's fields");
    });
    // The same probe /verify-install uses. The reason the command counts as the
    // pass must be the one the hook really gives, for both shell tools.
    it("proves protection with a command a default install refuses, before anything is saved", () => {
        assert.ok(content.includes("`git rev-parse @{u}`"), "names the probe command");
        // The header and the rules name the tool too, so the order is read from the first call.
        assert.ok(content.indexOf("Unquoted git ref @{u}") < content.indexOf("Call it with no arguments"), "the probe comes before the tool is called");
        assert.doesNotMatch(section("## 1.", "## 3."), /ci_setup_check/, "nothing is read or saved before the probe passed");
        const tempHome = mkdtempSync(join(tmpdir(), "ci-setup-probe-"));
        try {
            const env = { ...process.env, HOME: tempHome, USERPROFILE: tempHome };
            delete env.CI_GATEGUARD_EXCLUDE;
            delete env.CI_GATEGUARD_FILE_GATE;
            for (const tool of ["Bash", "PowerShell"]) {
                const result = spawnSync(process.execPath, [join(__dirname, "..", "hooks", "gateguard.mjs")], {
                    input: JSON.stringify({ session_id: "setup-probe", hook_event_name: "PreToolUse", tool_name: tool, tool_input: { command: "git rev-parse @{u}" } }),
                    encoding: "utf8",
                    env,
                });
                assert.equal(result.status, 0, result.stderr);
                const output = JSON.parse(result.stdout);
                assert.equal(output.hookSpecificOutput.permissionDecision, "deny", `${tool} probe should be refused`);
                assert.ok(output.hookSpecificOutput.permissionDecisionReason.startsWith("Unquoted git ref @{u}"), `${tool} refusal should start with the string the command names`);
            }
        }
        finally {
            rmSync(tempHome, { recursive: true, force: true });
        }
    });
    // Both commands prove the guard with one probe. If one file changes the
    // command or the refusal it reads, the other must change with it.
    it("names the same probe command and the same refusal as /verify-install", () => {
        const verifyInstall = readFileSync(join(COMMANDS_DIR, "verify-install.md"), "utf8");
        const probe = (text) => text.match(/run `([^`]+)` through/i)?.[1];
        const refusal = (text) => text.match(/the reason starts `([^`]+)`/)?.[1];
        assert.equal(probe(content), "git rev-parse @{u}");
        assert.equal(probe(verifyInstall), probe(content), "verify-install.md names the same probe command");
        assert.equal(refusal(content), "Unquoted git ref @{u}");
        assert.equal(refusal(verifyInstall), refusal(content), "verify-install.md names the same refusal");
    });
    // In Claude Code the command is the plugin's, so it cannot run with the
    // plugin switched off. The two causes are the ones that leave the command
    // there and the hook silent. No second shell command: it could only add an
    // approval dialog.
    it("ends without saving when protection is off, names both causes and runs nothing more", () => {
        const off = section("## 2.", "## 3.");
        assert.match(off, /^- If it runs \(it prints a branch name or a commit, or git reports that there is no upstream or no repository\), the safety checks are not running\. Tell the user so, and give both usual causes\. Run nothing more\.\r?$/m);
        // Something else can stop the probe: the user's own rule, another plugin, or the user. That says nothing
        // about the safety checks, so the two causes are not given.
        // Claude Code itself, or the shell, may stop the unquoted ref when the hook is not there to do it, so a user
        // with no Node.js can land here. The two causes are given as things to check, not as the finding.
        assert.match(off, /^- If it is stopped with any other message, or the user declines it, you could not confirm the safety checks\. Tell the user so and quote the message\. Say that something else may have stopped the test, and give the two usual causes below as things to check\. Run nothing more, save nothing and end the command here\.\r?$/m);
        assert.match(off, /- Node\.js 18 or newer is missing from the PATH the app starts with\./);
        assert.match(off, /https:\/\/nodejs\.org/);
        assert.match(off, /- The app has not been restarted since the plugin was installed\. The fix is to restart it and run setup again\./);
        assert.match(off, /Then end the command here\. Save nothing\./);
        assert.doesNotMatch(off, /node --version/);
    });
    // A project lesson is stored under the folder the server resolved. When it
    // resolved none the file lands in global/, which every project's session
    // start prints. When it was given no project variable and found the
    // repository through Git, a session hook can read another folder and never
    // print the lesson. The tool refuses in both cases itself and says so on
    // one line: the agent compares no paths and reads no folder name. Only the
    // plugin's own copy is called: a copy under another name is not the one the
    // header approved.
    it("asks nothing when the plugin's tool is missing, when it says no reminder can be kept, or when there is nothing to ask about", () => {
        const state = section("## 3.", "## 4.");
        assert.match(state, /Use only the plugin's own copy of `ci_setup_check`\. In Claude Code its name starts `mcp__plugin_continuous-improvement_`\./);
        assert.match(state, /If that copy is not available in this session, tell the user that reminders cannot be kept here, ask nothing, save nothing and go to step 6\. Never call another copy of this tool\./);
        assert.match(state, /^Call it with no arguments\. Called that way it changes nothing: /m);
        assert.match(state, /^- If the tool answers with an error, tell the user that reminders could not be read here and quote the error\. Ask nothing, save nothing and go to step 6\.\r?$/m);
        assert.match(state, /^- If the line `\*\*Can keep a reminder here:\*\*` says no, tell the user why in one plain sentence\. The reason is on that line\. Say nothing about the project's check: the tool did not look for one\. Ask nothing, save nothing and go to step 6\.\r?$/m);
        assert.match(state, /^- If the line `\*\*Ask about:\*\*` says `nothing`, tell the user there is no check to ask about: this project's files name none, and no reminder is saved\. Ask nothing, save nothing and go to step 6\.\r?$/m);
        assert.match(state, /it runs none of the project's scripts\./);
        assert.match(state, /Go by those two lines only\. Do not go by the project's name or by whether the folder uses Git: a real project can sit in a folder called `global`, and a folder without Git can keep a reminder\./);
        assert.doesNotMatch(content, /another folder/, "the agent is not asked to compare two paths");
        assert.doesNotMatch(content, /\*\*Project:\*\* global/, "the project's name is not the signal");
        assert.doesNotMatch(content, /is-inside-work-tree/, "a folder without Git can still have its own lessons");
        const server = readFileSync(join(__dirname, "..", "bin", "mcp-server.mjs"), "utf8");
        for (const line of content.match(/\*\*[A-Z][^*`]*:\*\*/g) ?? [])
            assert.ok(server.includes(line), `the server prints ${line}, which the command reads`);
        for (const words of ["**Can keep a reminder here:** ${", '"nothing"', '"none found"', '"not looked for"', '"the saved reminder"', "Saved: ", "Kept: "])
            assert.ok(server.includes(words), `the server prints ${words}, which the command reads`);
    });
    // What to ask about is what the tool names: the check the project's own
    // files name, read with the starter's rule, or else the saved reminder as a
    // whole, so a reminder can still be switched off after the project stops
    // naming its check. The agent neither works a command out nor reads one from
    // saved text, and the user is never asked to type a shell command.
    it("takes what to ask about from the tool's Ask about line only, and says when the saved reminder names another command", () => {
        const found = section("## 4.", "## 5.");
        assert.match(found, /What to ask about is on the `\*\*Ask about:\*\*` line: a command, or the words `the saved reminder`\. Take it from that line only\. Do not work a command out from the project's files or from a saved reminder yourself\./);
        assert.match(found, /Tell the user what was found in at most four plain lines:/);
        assert.match(found, /^- The safety checks are on\.\r?$/m);
        assert.match(found, /^- The project's folder, as the `\*\*Project folder:\*\*` line gives it\.\r?$/m, "the folder the user reads is the one the reminder is kept for");
        assert.match(found, /^- When the `\*\*Ask about:\*\*` line names a command: that command\. When the `\*\*Saved reminder:\*\*` line names a different command, that the two differ\.\r?$/m);
        assert.match(found, /^- When the `\*\*Ask about:\*\*` line says `the saved reminder`: that a reminder is saved, with its text from the `\*\*Saved reminder:\*\*` line, and that the project's files name no check\.\r?$/m);
        assert.equal(found.split(/\r?\n/).filter((line) => line.startsWith("- ")).length, 4);
    });
    // One question a run, with two choices, in one of two forms: about the
    // project's check, or about a saved reminder when the files name no check. A
    // yes saves, replaces or keeps. A no switches a saved reminder off. A skipped
    // question changes
    // nothing, so a reminder is never lost by accident. The tool is sent the
    // answer and nothing more, and its reply is what the user is told.
    it("asks the same yes or no question on every run: yes and no go to the tool as the answer, a skip calls nothing", () => {
        const asking = section("## 5.", "## 6.");
        // The box is Claude Code's own: another server's question tool is not pre-approved and can answer out of the turn.
        // Pre-approval lasts for the turn the command started. An answer typed a turn later would raise an approval
        // dialog for the tool, so without a question box the user is told how to answer in one turn.
        assert.match(asking, /Ask with Claude Code's own question tool when the session has it\. Use no other server's question tool\. Without it, do not ask in chat: an answer given in a later turn cannot be used\. Tell the user they can answer by running the command again with the answer after its name, `\/continuous-improvement:setup yes` or `\/continuous-improvement:setup no`, and go to step 6\./);
        assert.match(asking, /^Call `ci_setup_check` with an answer only in the turn in which this command started\. If the user answers in a later turn, do not call it: ask them to run the command again with the answer after its name\.\r?$/m);
        // Only the message that started this run can answer ahead of the question, so a second run always asks again.
        assert.match(asking, /If the user's own message that asked for this run of setup already answers the question, as words after the command's name or as a sentence in that message, use that answer and do not ask\. When no message from the user asked for this run, always ask\. Never supply an answer yourself\. Do not reuse an answer from earlier in the conversation or from an earlier run of setup\./);
        assert.doesNotMatch(content, /already answered in this conversation/);
        assert.match(asking, /^Ask, when the `\*\*Ask about:\*\*` line names a command:\r?\n"After I change something, should I run <command> and tell you the result\?"\r?\nOffer "Yes" and "No"\. Recommend yes\.\r?$/m);
        assert.match(asking, /^Ask, when it says `the saved reminder`:\r?\n"A reminder is saved for this project, and its files name no check\. Keep the reminder on\?"\r?\nOffer "Yes" and "No"\.\r?$/m);
        assert.match(asking, /^- On a yes, call `ci_setup_check` with `answer` set to `yes`\. If the reply starts `Saved:`, the reminder is saved: then say "I will run it after my first change and tell you the result\. Claude Code may ask you to allow the command the first time\." If it starts `Kept:`, the reminder that was already saved stays as it is: say so\.\r?$/m);
        assert.match(asking, /^- On a no, call `ci_setup_check` with `answer` set to `no`\. It switches a saved reminder off: the agent is no longer shown it, and its file stays on disk\.\r?$/m);
        assert.match(asking, /^- If the user skips the question or gives no clear answer, call nothing and change nothing\.\r?$/m);
        assert.match(asking, /Send the tool the answer and nothing else\./);
        assert.match(asking, /Tell the user what the tool's reply says in one plain sentence\. Never claim a reminder is saved unless the reply starts `Saved:` or `Kept:`\./);
        assert.match(asking, /It takes the command from the project's files, never from you\./);
        assert.match(asking, /If a save is refused for any reason, tell the user in one plain sentence that the reminder could not be saved and why, and do not claim it was saved\./);
        assert.doesNotMatch(content, /setup-ask-first|Question 2|type it|Running setup again\n/i, "one question a run, with no typed answer");
    });
    // The project's check is the user's code. The tool reads its name and saves
    // a reminder; the first run of it belongs to the first change, after the
    // user agreed.
    it("does not tell the agent to run the project's check during setup", () => {
        assert.match(content, /Do not run the command during setup/);
        assert.match(content, /never run a project script during setup/i);
        const runs = content.split(/\r?\n/).filter((line) => /\brun <command>/i.test(line));
        assert.deepEqual(runs, ['"After I change something, should I run <command> and tell you the result?"']);
    });
    it("ends with a plain summary and keeps its own vocabulary out of what the user reads", () => {
        const summary = content.slice(content.indexOf("## 6."));
        // The reminder is read back from the tool, not recalled from step 5.
        assert.match(summary, /^- The reminder now saved for this project\. Read it back by calling `ci_setup_check` with no arguments and reading its `\*\*Saved reminder:\*\*` line\. Say that it is a reminder, not a lock: the agent is given it at the start of each session, and nothing forces it to follow it\.\r?$/m);
        assert.match(summary, /^- Running setup again and answering no switches the reminder off\.\r?$/m);
        // A reminder is kept for the folder that was open. A subfolder, a worktree or a moved copy is another folder.
        assert.match(summary, /^- The reminder belongs to the folder that is open now\. In a different folder, such as a subfolder or a second copy of the project, run setup again\.\r?$/m);
        assert.match(summary, /^- For a developer: `\/verify-install` runs the full three-part install check\.\r?$/m);
        assert.match(summary, /https:\/\/continuous-improvement\.dev\/hooks/);
        assert.match(summary, /type `\/plugin`, open the Installed tab, choose continuous-improvement, then Disable plugin/);
        assert.match(summary, /If no reminder is saved, say that nothing is saved and why/);
        assert.match(content, /Never install software, never edit project code, never commit/);
        assert.match(content, /keep the words hook, MCP, gateguard and PreToolUse out of what the user reads/);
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
