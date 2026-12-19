// agent-paths.mts — the one instincts root and the one project root that every
// hook, the observer, the MCP server and the offline CLIs resolve, whichever
// coding agent runs them
// (docs/plans/2026-11-21-all-agents.md, Architecture item 1).
//
// The default root stays <home>/.claude/instincts, so every agent shares one
// store and nothing migrates. The project root decides the <project-hash>
// bucket under it, so the hooks, the observer and the MCP server must agree on
// it: a hook that hashes a different root reads an empty observation log.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
/** The root used when no env var, payload dir or git toplevel names one. */
export const GLOBAL_PROJECT_ROOT = "global";
// The project-dir env vars each agent sets for its hook commands, in the order
// they are checked. Sources: the 2026-11-21 all-agents research and its skeptic
// pass (skeptic corrections override the research claim).
//   CLAUDE_PROJECT_DIR  Claude Code; also set by Qwen, Gemini, Cursor (alias),
//                       Devin (documented hook env), Droid and Grok
//   QWEN_PROJECT_DIR    Qwen Code 0.28 (hook env, confirmed in chunk-S6UXV6IV.js)
//   GEMINI_PROJECT_DIR  Gemini CLI 0.41, also set by Qwen
//   CURSOR_PROJECT_DIR  Cursor 2.5.26 bundle (`CURSOR_PROJECT_DIR:this.workspacePath`)
//   DEVIN_PROJECT_DIR   Devin Local 3000.14
//   FACTORY_PROJECT_DIR Factory Droid 1.17 (skeptic: also DROID_PROJECT_DIR)
//   AUGMENT_PROJECT_DIR Auggie 1.2.2 (skeptic-corrected hook env)
//   GROK_WORKSPACE_ROOT Grok 1.0.85 (10-hooks.md plugin env vars)
// Copilot's COPILOT_PROJECT_DIR is left out: it is only a string in the
// embedded runtime, and the research lists it as unconfirmed.
export const PROJECT_DIR_ENV = [
    "CLAUDE_PROJECT_DIR",
    "QWEN_PROJECT_DIR",
    "GEMINI_PROJECT_DIR",
    "CURSOR_PROJECT_DIR",
    "DEVIN_PROJECT_DIR",
    "FACTORY_PROJECT_DIR",
    "AUGMENT_PROJECT_DIR",
    "GROK_WORKSPACE_ROOT",
];
/** HOME, then USERPROFILE (Windows), then os.homedir(). An empty value is skipped. */
function defaultHome() {
    return process.env.HOME || process.env.USERPROFILE || homedir();
}
/**
 * The directory that holds every project's instincts, observations and
 * gateguard state. CI_INSTINCTS_HOME, when set to an absolute path (trimmed),
 * replaces the whole root. Otherwise <home>/.claude/instincts, where home is
 * the caller's home or HOME / USERPROFILE / os.homedir(). A relative override
 * is ignored: it would resolve against each process's own cwd, so a hook, the
 * observer and the MCP server spawned in different directories would each use
 * a different store.
 */
export function resolveInstinctsRoot(home) {
    const override = process.env.CI_INSTINCTS_HOME?.trim();
    if (override && isAbsolute(override))
        return resolve(override);
    return join(home ?? defaultHome(), ".claude", "instincts");
}
const GIT_OVERRIDE_ENV = ["GIT_DIR", "GIT_WORK_TREE", "GIT_COMMON_DIR", "GIT_CEILING_DIRECTORIES"];
function gitToplevelFromGit(cwd) {
    try {
        // execFileSync, not execSync: no shell, a fixed argv.
        const root = execFileSync("git", ["rev-parse", "--show-toplevel"], {
            ...(cwd ? { cwd } : {}),
            encoding: "utf8",
            stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        return root || null;
    }
    catch {
        return null;
    }
}
// Resolves the git working tree root by walking parent directories for .git
// without spawning a git subprocess (saves seconds per hook on Windows). Falls
// back to `git rev-parse --show-toplevel` whenever git override env vars are
// set, inside a .git admin directory, or on any unusual/broken .git entry.
function gitToplevel(cwd) {
    if (GIT_OVERRIDE_ENV.some((name) => Boolean(process.env[name]))) {
        return gitToplevelFromGit(cwd);
    }
    let start;
    try {
        start = realpathSync.native(cwd ?? process.cwd());
    }
    catch {
        return null;
    }
    if (!isDirectory(start))
        return null;
    if (start.split(/[\\/]/).includes(".git"))
        return gitToplevelFromGit(cwd);
    let dir = start;
    for (;;) {
        const dotGit = join(dir, ".git");
        let stat;
        try {
            stat = statSync(dotGit, { throwIfNoEntry: false });
        }
        catch {
            return gitToplevelFromGit(cwd);
        }
        if (stat) {
            if (stat.isDirectory()) {
                return existsSync(join(dotGit, "HEAD")) ? dir.replace(/\\/g, "/") : gitToplevelFromGit(cwd);
            }
            if (stat.isFile()) {
                try {
                    const head = readFileSync(dotGit, "utf8").slice(0, 512);
                    const match = /^gitdir:\s*(.+)$/m.exec(head);
                    const target = match?.[1]?.trim();
                    if (target && existsSync(join(resolve(dir, target), "HEAD"))) {
                        return dir.replace(/\\/g, "/");
                    }
                }
                catch {
                    // fall through to git
                }
                return gitToplevelFromGit(cwd);
            }
            return gitToplevelFromGit(cwd);
        }
        const parent = dirname(dir);
        if (parent === dir)
            return null;
        dir = parent;
    }
}
function isDirectory(path) {
    try {
        return statSync(path).isDirectory();
    }
    catch {
        return false;
    }
}
// An absolute path to an existing directory, else null. A relative path is
// refused: it would resolve against whatever cwd the hook was spawned in.
function usableDir(value) {
    if (typeof value !== "string" || value.trim() === "")
        return null;
    if (!isAbsolute(value) || !isDirectory(value))
        return null;
    return value;
}
/** Working directory for a tool's relative paths. A repository bucket can
 * intentionally come from the process cwd, but a file operation cannot. */
export function eventWorkingDirectory(fields, env = process.env) {
    for (const candidate of [fields.cwd, fields.working_dir]) {
        if (typeof candidate === "string" && isAbsolute(candidate))
            return candidate;
    }
    if (fields.cwd !== undefined || fields.working_dir !== undefined)
        return undefined;
    if (fields.workspace_roots !== undefined) {
        const roots = fields.workspace_roots;
        if (Array.isArray(roots) && roots.length === 1 && typeof roots[0] === "string" && isAbsolute(roots[0]))
            return roots[0];
        return undefined;
    }
    let root;
    for (const name of PROJECT_DIR_ENV) {
        const value = env[name];
        if (!value?.trim())
            continue;
        if (!isAbsolute(value))
            return undefined;
        const absolute = resolve(value);
        if (root !== undefined && root !== absolute)
            return undefined;
        root = absolute;
    }
    return usableDir(root) ?? undefined;
}
// The repository the hook payload names, as its git toplevel: `cwd` (Claude,
// Codex, Gemini, Qwen, Grok, Copilot, Cursor, Droid, Kiro), `working_dir`
// (Goose, tool events only) and `workspace_roots[0]` (Cursor, Auggie), first
// one inside a repository wins. A dir outside any repository is skipped: the
// readers that get no payload (workflow-distill, typecheck-stop, the MCP
// server) resolve from their process cwd, so hashing a non-git payload dir
// would put the observer's writes in a bucket those readers never read.
function payloadRepo(payload) {
    if (payload === null || typeof payload !== "object" || Array.isArray(payload))
        return null;
    const record = payload;
    const roots = record.workspace_roots;
    const candidates = [record.cwd, record.working_dir, Array.isArray(roots) ? roots[0] : undefined];
    for (const candidate of candidates) {
        const dir = usableDir(candidate);
        const top = dir ? gitToplevel(dir) : null;
        if (top)
            return top;
    }
    return null;
}
/** The project root a PROJECT_DIR_ENV var names, as given, or undefined when none is set. */
export function configuredProjectRoot() {
    for (const name of PROJECT_DIR_ENV) {
        const value = process.env[name];
        if (value?.trim())
            return value;
    }
    return undefined;
}
/**
 * The project root for the <project-hash> bucket, first match wins:
 *   1. a non-blank PROJECT_DIR_ENV var, returned as given (test fixtures and
 *      operator setups point it at synthetic paths);
 *   2. the git toplevel of the payload's working directory, when it is inside
 *      a repository (so a subdirectory shares the repo's bucket);
 *   3. the git toplevel of the process cwd;
 *   4. GLOBAL_PROJECT_ROOT.
 * Claude Code always sets CLAUDE_PROJECT_DIR, so a Claude hook never reaches 2.
 */
export function resolveProjectRoot(payload) {
    return configuredProjectRoot() ?? payloadRepo(payload) ?? gitToplevel() ?? GLOBAL_PROJECT_ROOT;
}
/** The allowed directory for the target lock. A host may report a working
 * directory outside the workspace it opened, including for a non-Git folder. */
export function resolveTargetLockRoot(payload, cwd) {
    const configured = configuredProjectRoot();
    if (configured)
        return configured;
    const roots = payload?.workspace_roots;
    if (Array.isArray(roots) && roots.length === 1 && typeof roots[0] === "string" && isAbsolute(roots[0]))
        return roots[0];
    return cwd ? gitToplevel(cwd) ?? cwd : resolveProjectRoot(payload);
}
/**
 * The directory a caller may write project files in (the MCP server's planning
 * files) for `root`, a resolveProjectRoot result: `root` itself when it is an
 * absolute path to an existing directory, else the git toplevel of the process
 * cwd, else the cwd. An env value is returned by resolveProjectRoot as given
 * and may be a synthetic path, which is fine as a bucket key but not as a write
 * target; GLOBAL_PROJECT_ROOT is not a path either.
 */
export function resolveWorkspaceDir(root) {
    return usableDir(root) ?? gitToplevel() ?? process.cwd();
}
/**
 * The MCP server has no hook payload. When its client offers the MCP "Roots"
 * feature (spec 2024-11-05, client features: the server sends `roots/list`
 * and the reply is `{ roots: [{ uri, name? }] }`, each uri a `file://` URI),
 * this turns the reply into the payload resolveProjectRoot reads: the first
 * root with a usable file URI, as `cwd`. That root then counts under the
 * hook rule (absolute, existing, inside a repository, as its toplevel), so
 * when the first file root is inside a repository the server hashes that
 * repository, not its own cwd. Only the first file root is tried, like the
 * hook rule's `workspace_roots[0]`: a multi-root client whose first root is
 * outside any repository gets the server's own cwd, even when a later root is
 * a repository. Anything else (no roots, a non-file or malformed URI) gives
 * undefined, and the server resolves from its own cwd as before. Never throws.
 */
export function mcpRootsPayload(result) {
    if (result === null || typeof result !== "object" || Array.isArray(result))
        return undefined;
    const roots = result.roots;
    if (!Array.isArray(roots))
        return undefined;
    for (const root of roots) {
        if (root === null || typeof root !== "object" || Array.isArray(root))
            continue;
        const uri = root.uri;
        if (typeof uri !== "string")
            continue;
        try {
            const url = new URL(uri);
            if (url.protocol !== "file:")
                continue;
            return { cwd: fileURLToPath(url) };
        }
        catch {
            // not a URL, or a file URL fileURLToPath refuses (an encoded slash, a
            // bad escape, no drive letter on Windows): try the next root
        }
    }
    return undefined;
}
