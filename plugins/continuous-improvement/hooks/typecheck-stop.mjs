#!/usr/bin/env node
/**
 * typecheck-stop.mts — Stop hook that runs the project typecheck on changed TS
 * files and, when opted in, returns a block decision so the failure re-enters
 * model context and the agent fixes it before ending the turn — in all modes,
 * including headless `-p` runs where Stop still fires (RISA 4 / G4).
 *
 * Ports the proven detection logic of ~/.claude/scripts/typecheck-changed.sh
 * (skip non-TS repos, skip TS repos with no changed TS file, prefer the npm
 * `typecheck` script) and adds the block mechanism of goal-drift-stop.mts.
 *
 * Mode via CLAUDE_TYPECHECK_GATE (alias CI_TYPECHECK_GATE): "off" (default) | "warn" | "block".
 *   off   : no-op (the global script's advisory systemMessage stays the default
 *           layer; this hook is the opt-in enforcement layer — zero regression).
 *   warn  : one-line stderr notice; never blocks.
 *   block : {"decision":"block","reason":...} to re-prompt the model.
 *
 * A user who sets CI_PROJECT_CHECK in the agent's launch environment chooses
 * their own command instead. On changed Git projects a nonzero or inconclusive
 * result continues the turn. A repeated Stop skips that command.
 *
 * Legacy typecheck mode: any error, missing root, non-TS repo, no changed
 * TS file, no runnable typecheck, or a run that times out exits 0 (allow). No
 * network. The wiring gives this hook a longer timeout than the 5s hooks
 * because `tsc` is slower; on the internal timeout it fails open.
 *
 * The hook is: decide (lib/typecheck-gate.mjs), encode for the agent
 * (lib/hook-io.mjs). It reads stdin only for the Stop loop guard
 * (skipsStopGate) and the agent sniff; the root comes from the env and git.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { readKnob } from "../lib/agent-env.mjs";
import { GLOBAL_PROJECT_ROOT, resolveProjectRoot } from "../lib/agent-paths.mjs";
import { emit, encode, hookAgent, normalizeEvent, parsePayload, readStdin, settleHook, skipsStopGate } from "../lib/hook-io.mjs";
import { decideTypecheckAction, formatTypecheckReason, hasChangedTsFile, parseChangedFiles, pickTypecheckKind, resolveTypecheckMode, } from "../lib/typecheck-gate.mjs";
const SPAWN_TIMEOUT_MS = 25_000;
const EVENT = "Stop";
const ALLOW = { kind: "allow" };
// The root comes from the env and git only, never the payload.
// Trimmed, as this hook has always trimmed CLAUDE_PROJECT_DIR; no root at all
// is null, never the "global" bucket name.
function projectRoot() {
    const root = resolveProjectRoot().trim();
    return root === GLOBAL_PROJECT_ROOT ? null : root;
}
function collectChangedFiles(root) {
    const run = (args) => {
        try {
            return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
        }
        catch {
            return "";
        }
    };
    const unstaged = run(["diff", "--name-only", "--diff-filter=ACMR"]);
    const staged = run(["diff", "--cached", "--name-only", "--diff-filter=ACMR"]);
    const untracked = run(["ls-files", "--others", "--exclude-standard"]);
    return [...parseChangedFiles(unstaged), ...parseChangedFiles(staged), ...parseChangedFiles(untracked)];
}
function hasNpmTypecheckScript(root) {
    try {
        const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
        return typeof pkg.scripts?.typecheck === "string";
    }
    catch {
        return false;
    }
}
function localTscPath(root) {
    // node_modules/typescript/bin/tsc is a Node script — invoking it via `node`
    // is cross-platform, unlike node_modules/.bin/tsc (a shell script / .cmd).
    const path = join(root, "node_modules", "typescript", "bin", "tsc");
    return existsSync(path) ? path : null;
}
function runTypecheck(root) {
    const tscPath = localTscPath(root);
    const kind = pickTypecheckKind(hasNpmTypecheckScript(root), tscPath !== null);
    if (!kind)
        return { ran: false, rc: 0, output: "" };
    const result = kind === "npm"
        ? spawnSync("npm", ["run", "--silent", "typecheck"], {
            cwd: root,
            encoding: "utf8",
            shell: true,
            timeout: SPAWN_TIMEOUT_MS,
        })
        : spawnSync(process.execPath, [tscPath, "--noEmit"], {
            cwd: root,
            encoding: "utf8",
            timeout: SPAWN_TIMEOUT_MS,
        });
    // A timeout or spawn failure leaves error set / status null — inconclusive, so
    // fail open (do not block on a check that never produced a verdict).
    if (result.error || typeof result.status !== "number")
        return { ran: false, rc: 0, output: "" };
    return { ran: true, rc: result.status, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}
function projectCheck(root, command, payload) {
    const deadline = Date.now() + SPAWN_TIMEOUT_MS;
    const incomplete = (message) => ({ kind: "continue", reason: `Project check incomplete. ${message}` });
    if (!root)
        return incomplete("Open the project in its Git working tree to run the check.");
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        return incomplete("The Stop event did not supply a valid workspace payload.");
    }
    const fields = payload;
    const declared = fields.cwd ?? fields.working_dir ?? (Array.isArray(fields.workspace_roots) ? fields.workspace_roots[0] : undefined);
    // Git environment overrides can make two different working directories
    // appear to be the same repo. Resolve and check the actual directories.
    const env = { ...process.env };
    delete env.GIT_DIR;
    delete env.GIT_WORK_TREE;
    delete env.GIT_COMMON_DIR;
    try {
        if (declared !== undefined) {
            if (typeof declared !== "string" || !isAbsolute(declared) || !isAbsolute(root)) {
                return incomplete("The Stop workspace could not be matched to the launch worktree.");
            }
            const top = (cwd) => realpathSync.native(execFileSync("git", ["rev-parse", "--show-toplevel"], {
                cwd, env, timeout: 2_000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true,
            }).trim());
            if (top(root) !== top(declared))
                return incomplete("The Stop workspace and launch worktree differ. Restart the agent in the intended project.");
        }
        const status = execFileSync("git", ["status", "--porcelain", "--untracked-files=normal"], {
            cwd: root, env, timeout: 2_000, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true,
        });
        if (!status)
            return ALLOW;
    }
    catch {
        return incomplete("Git could not report changed files. Check git status in the project.");
    }
    return new Promise((resolve) => {
        // The complete shell command is supplied by the operator. Never build it
        // from a hook payload, repository configuration, changed path or output.
        const child = spawn(command, {
            cwd: root, shell: true, stdio: "ignore", windowsHide: true, detached: process.platform !== "win32",
            // The configured check can itself run hooks (for example, this project's
            // integration tests). Its children must not recursively launch the check.
            env: { ...env, CI_PROJECT_CHECK: "" },
        });
        const timer = setTimeout(() => {
            if (child.pid !== undefined) {
                try {
                    if (process.platform === "win32") {
                        const taskkill = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe");
                        execFileSync(taskkill, ["/pid", String(child.pid), "/T", "/F"], { timeout: 2_000, stdio: "ignore", windowsHide: true });
                    }
                    else {
                        process.kill(-child.pid, "SIGKILL");
                    }
                }
                catch {
                    child.kill("SIGKILL");
                }
            }
            child.unref();
            resolve(incomplete("The 25-second budget expired. Run the configured check in your terminal to see the result."));
        }, Math.max(1, deadline - Date.now()));
        child.once("error", () => {
            clearTimeout(timer);
            resolve(incomplete("The command could not start. Verify CI_PROJECT_CHECK in your terminal."));
        });
        child.once("exit", (code, signal) => {
            clearTimeout(timer);
            if (code === 0)
                resolve(ALLOW);
            else if (code === null)
                resolve(incomplete(`The process ended with signal ${signal}. Run the configured check in your terminal.`));
            else
                resolve({ kind: "continue", reason: `Project check failed with exit code ${code}. Run the command in CI_PROJECT_CHECK in the project to inspect its output.` });
        });
    });
}
async function decideTypecheck() {
    const command = process.env.CI_PROJECT_CHECK?.trim();
    const mode = resolveTypecheckMode(readKnob("CLAUDE_TYPECHECK_GATE"));
    if (!command && mode === "off")
        return ALLOW;
    // Another agent's repeat Stop fire, or Grok's session-end fire: no new turn
    // end to check. The payload is read for this guard (and the agent sniff) only.
    const parsed = parsePayload(readStdin());
    const event = normalizeEvent(hookAgent(), EVENT, parsed.ok ? parsed.value : undefined);
    if (skipsStopGate(event) || (command && event.stopActive))
        return ALLOW;
    const root = projectRoot();
    if (command)
        return projectCheck(root, command, event.payload);
    if (!root || !existsSync(join(root, "tsconfig.json")))
        return ALLOW; // not a TS project
    if (!hasChangedTsFile(collectChangedFiles(root)))
        return ALLOW; // nothing TS changed — near-zero cost
    const { ran, rc, output } = runTypecheck(root);
    const action = decideTypecheckAction({ mode, ranTypecheck: ran, rc });
    if (action === "block")
        return { kind: "continue", reason: formatTypecheckReason(output) };
    if (action === "warn") {
        return { kind: "allow", notices: [`[continuous-improvement] typecheck: ${formatTypecheckReason(output)}`] };
    }
    return ALLOW;
}
async function main() {
    try {
        return await decideTypecheck();
    }
    catch {
        // fail open — never trap a turn on a hook bug
        return ALLOW;
    }
}
emit(await settleHook(async () => {
    const result = await main();
    return encode(hookAgent(), EVENT, result);
}, hookAgent));
