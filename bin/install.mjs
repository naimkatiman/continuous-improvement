#!/usr/bin/env node
/**
 * continuous-improvement installer
 *
 * Usage:
 *   npx continuous-improvement install --target qwen --hooks  # hooks, skills and MCP for an agent
 *   npx continuous-improvement install --target gemini,codex  # rules files only
 *   npx continuous-improvement install                # Claude Code: the tool-call log, no guard
 *   npx continuous-improvement install --mode expert  # + MCP server + session hooks
 *   npx continuous-improvement install --pack react   # load starter instinct pack
 *   npx continuous-improvement install --uninstall    # remove the Claude Code install
 */
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGE_NAME, VERSION, getToolNames } from "../lib/plugin-metadata.mjs";
import { hashProjectRoot, resolveProjectRoot } from "../lib/gateguard-state.mjs";
import { resolveInstinctsRoot } from "../lib/agent-paths.mjs";
import { readKnob } from "../lib/agent-env.mjs";
import { TARGET_IDS, planTargetWrites, resolveTargets, targetRulesPath } from "../lib/install-targets.mjs";
import { parseHookArgs } from "../lib/agent-install-plans.mjs";
import { AGENT_SUPPORT, blocksPreTool, installFlags } from "../lib/agent-support.mjs";
import { HEADLINE, LOOP_STAGES, PILLARS } from "../lib/loop-stages.mjs";
import { firstRecommendation } from "../lib/first-recommendation.mjs";
import { resolveDocumentsDir, runHookInstall, runHookUninstall } from "../lib/install-runtime.mjs";
import { COMMAND_FILES, RETIRED_COMMAND_FILES, isPackageCommand } from "../lib/command-ownership.mjs";
import { evaluateUpdateCheck, fetchLatestNpmVersion, isThrottled, pendingNotice, } from "../lib/version-check.mjs";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SKILL_SOURCE = join(__dirname, "..", "SKILL.md");
const SHIP_SKILL_SOURCE = join(__dirname, "..", "skills", "ship.md");
const SKILL_NAME = "continuous-improvement";
const REPO_ROOT = join(__dirname, "..");
// The lib modules each installed hook imports as ../lib/<file>. A hook resolves
// ../lib from the REAL path of where it is installed, not from the package and
// not from the path written to settings.json, so both hooks sit one level inside
// the instincts tree and share instincts/lib: observe.mjs lands in instincts/bin
// and session.mjs in instincts/hooks. That keeps ../lib inside the tree when
// ~/.claude/instincts is a symlink or junction; a hook directly in instincts/
// would resolve ../lib beside the link target, where nothing is installed.
// Keep both lists in step with the imports of src/bin/observe.mts and
// src/hooks/session.mts, including what those lib modules import in turn
// (observe.mjs and observe-event.mjs import hook-io.mjs; observe-event.mjs
// imports redact-secrets.mjs and agent-profiles.mjs, which
// imports patch-paths.mjs; gateguard-state.mjs imports agent-paths.mjs;
// hook-io.mjs imports agent-profiles.mjs; lesson-render.mjs imports
// gateguard-state, hook-io and instinct-yaml); a hook with a missing import dies at
// module load.
const OBSERVER_LIB_FILES = [
    "hook-warning.mjs",
    "gateguard-evidence.mjs",
    "observe-event.mjs",
    "hook-io.mjs",
    "redact-secrets.mjs",
    "agent-profiles.mjs",
    "patch-paths.mjs",
    "gateguard-state.mjs",
    "agent-paths.mjs",
];
const SESSION_LIB_FILES = [
    "first-recommendation.mjs",
    "starter-check.mjs",
    "hook-warning.mjs",
    "gateguard-state.mjs",
    "agent-paths.mjs",
    "instinct-yaml.mjs",
    "resolve-home-dir.mjs",
    "hook-io.mjs",
    "agent-profiles.mjs",
    "patch-paths.mjs",
    "lesson-render.mjs",
];
const INSTALLED_LIB_FILES = Array.from(new Set([...OBSERVER_LIB_FILES, ...SESSION_LIB_FILES]));
// Where the session hook was installed before it moved to instincts/hooks.
const LEGACY_SESSION_HOOK_FILE = "session.mjs";
const HOOK_TYPES = ["PreToolUse", "PostToolUse"];
const SESSION_HOOK_TYPES = ["SessionStart", "SessionEnd"];
// Iterated by install cleanup and uninstall cleanup. Deduped via Set so an
// accidental overlap between HOOK_TYPES and SESSION_HOOK_TYPES never causes
// a hook bucket to be processed twice.
const ALL_HOOK_TYPES = Array.from(new Set([...HOOK_TYPES, ...SESSION_HOOK_TYPES]));
// Match only installer-owned lifecycle commands. Bash rows and the session
// hook's old location (instincts/session.mjs) are legacy and get migrated on
// install; legacy and current Node rows are all removed on uninstall.
const LEGACY_OBSERVE_SESSION_COMMAND_RE = /^bash ".*[\\/]\.claude[\\/]instincts[\\/](?:observe|session)\.sh"$/;
const LEGACY_NODE_SESSION_COMMAND_RE = /^node ".*[\\/]\.claude[\\/]instincts[\\/]session\.mjs"$/;
const NODE_OBSERVE_SESSION_COMMAND_RE = /^node ".*[\\/]\.claude[\\/]instincts[\\/](?:bin[\\/]observe\.mjs"|hooks[\\/]session\.mjs"(?: --recommend-first)?)$/;
function isLegacyObserveOrSessionCommand(command) {
    if (typeof command !== "string")
        return false;
    return LEGACY_OBSERVE_SESSION_COMMAND_RE.test(command) ||
        LEGACY_NODE_SESSION_COMMAND_RE.test(command);
}
function isOurObserveOrSessionCommand(command) {
    if (typeof command !== "string")
        return false;
    return isLegacyObserveOrSessionCommand(command) ||
        NODE_OBSERVE_SESSION_COMMAND_RE.test(command);
}
function getHomeDir() {
    return process.env.HOME || process.env.USERPROFILE || homedir();
}
function toCommandPath(filePath) {
    return filePath.replace(/\\/g, "/");
}
function isInstallMode(value) {
    return value === "beginner" || value === "expert";
}
function getErrorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
// A leading byte-order mark (Windows PowerShell 5.1's `Set-Content -Encoding
// utf8` writes one) is not JSON to JSON.parse, so it is dropped first.
function readJsonFile(filePath) {
    try {
        return JSON.parse(readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""));
    }
    catch {
        return null;
    }
}
// The marketplace `/plugin install` path and this npx installer both write into
// ~/.claude/. Running both duplicates hooks, commands, and skills. We cannot
// fully resolve Claude Code's marketplace layout from here, so this is a loud
// best-effort warning, not a hard refuse — a scan failure must never block install.
function warnOnMarketplaceCollision() {
    const pluginsDir = join(getHomeDir(), ".claude", "plugins");
    if (!existsSync(pluginsDir))
        return;
    let hit = false;
    try {
        for (const entry of readdirSync(pluginsDir)) {
            if (entry.includes(SKILL_NAME)) {
                hit = true;
                break;
            }
            const sub = join(pluginsDir, entry);
            try {
                if (statSync(sub).isDirectory() &&
                    readdirSync(sub).some((e) => e.includes(SKILL_NAME))) {
                    hit = true;
                    break;
                }
            }
            catch {
                // unreadable entry — skip it
            }
        }
    }
    catch {
        // best-effort — never block install on a scan failure
        return;
    }
    if (hit) {
        console.warn("\n  ! Possible Beginner+Expert collision: a marketplace install of\n" +
            "    continuous-improvement looks present under ~/.claude/plugins/. Running the\n" +
            "    npx installer on top of it duplicates hooks/commands/skills in ~/.claude/.\n" +
            "    Pick ONE path — marketplace (/plugin install) or npx — not both.\n");
    }
}
// The options that take a value. `--mode=expert` and `--target=codex` are
// read as `--mode expert` and `--target codex`: before, the `=` form was not
// read at all and the default install ran instead.
const VALUE_OPTIONS = new Set(["--mode", "--target", "--pack", "--scope"]);
const rawArgs = process.argv.slice(2).flatMap((arg) => {
    const eq = arg.indexOf("=");
    return eq > 0 && VALUE_OPTIONS.has(arg.slice(0, eq)) ? [arg.slice(0, eq), arg.slice(eq + 1)] : [arg];
});
const modeIndex = rawArgs.indexOf("--mode");
const requestedMode = modeIndex !== -1 ? rawArgs[modeIndex + 1] : undefined;
const INSTALL_MODE = isInstallMode(requestedMode) ? requestedMode : "beginner";
const SKILL_DIR = join(getHomeDir(), ".claude", "skills", SKILL_NAME);
const SHIP_SKILL_DIR = join(getHomeDir(), ".claude", "skills", "ship");
const SHIP_SKILLS_DIR = dirname(SHIP_SKILL_DIR);
const SHIP_STAGING_ROOT = join(getHomeDir(), ".claude", ".continuous-improvement-staging");
const SHIP_SKILL_OWNER_FILE = join(SHIP_SKILL_DIR, ".continuous-improvement-owner");
const SHIP_SKILL_OWNER = `${PACKAGE_NAME}\n`;
function pathEntryExists(path) {
    try {
        lstatSync(path);
        return true;
    }
    catch (error) {
        if (error.code === "ENOENT")
            return false;
        throw error;
    }
}
function isOwnedShipSkill() {
    try {
        const dir = lstatSync(SHIP_SKILL_DIR);
        const owner = lstatSync(SHIP_SKILL_OWNER_FILE);
        if (!dir.isDirectory() || dir.isSymbolicLink())
            return false;
        if (!owner.isFile() || owner.isSymbolicLink() || owner.nlink !== 1)
            return false;
        return readFileSync(SHIP_SKILL_OWNER_FILE, "utf8") === SHIP_SKILL_OWNER;
    }
    catch {
        return false;
    }
}
// A file in ~/.claude/commands with a package command's name whose contents
// match no version the package shipped is the user's (or another tool's).
function warnKeptOwnCommand(path, consequence) {
    console.warn(`  ! Kept your own ${path}: ${consequence}`);
}
function isSameOrChildPath(parent, candidate) {
    const relativePath = relative(parent, candidate);
    return (relativePath === "" ||
        (relativePath !== ".." && !relativePath.startsWith(`..${sep}`) && !isAbsolute(relativePath)));
}
function getSafeShipStagingRoot() {
    mkdirSync(dirname(SHIP_STAGING_ROOT), { recursive: true });
    try {
        mkdirSync(SHIP_STAGING_ROOT);
    }
    catch (error) {
        if (error.code !== "EEXIST")
            throw error;
    }
    const stagingEntry = lstatSync(SHIP_STAGING_ROOT);
    if (!stagingEntry.isDirectory() || stagingEntry.isSymbolicLink()) {
        throw new Error(`Ship staging root must be a plain directory, not a link or junction: ${SHIP_STAGING_ROOT}`);
    }
    const stagingRoot = realpathSync(SHIP_STAGING_ROOT);
    const skillsRoot = realpathSync(SHIP_SKILLS_DIR);
    if (isSameOrChildPath(skillsRoot, stagingRoot)) {
        throw new Error(`Ship staging root resolves inside skill discovery: ${stagingRoot}`);
    }
    return { stagingRoot, skillsRoot };
}
function stageShipSkill() {
    mkdirSync(SHIP_SKILLS_DIR, { recursive: true });
    const { stagingRoot, skillsRoot } = getSafeShipStagingRoot();
    const createdStagingDir = mkdtempSync(join(stagingRoot, "ship-"));
    try {
        const stagingEntry = lstatSync(createdStagingDir);
        const stagingDir = realpathSync(createdStagingDir);
        if (!stagingEntry.isDirectory() ||
            stagingEntry.isSymbolicLink() ||
            !isSameOrChildPath(stagingRoot, stagingDir) ||
            isSameOrChildPath(skillsRoot, stagingDir)) {
            throw new Error(`Ship staging directory escaped its safe root: ${stagingDir}`);
        }
        copyFileSync(SHIP_SKILL_SOURCE, join(stagingDir, "SKILL.md"));
        writeFileSync(join(stagingDir, ".continuous-improvement-owner"), SHIP_SKILL_OWNER);
        return stagingDir;
    }
    catch (error) {
        rmSync(createdStagingDir, { recursive: true, force: true });
        throw error;
    }
}
function installShipSkill() {
    const shipSkillExists = pathEntryExists(SHIP_SKILL_DIR);
    if (shipSkillExists && !isOwnedShipSkill()) {
        console.warn(`  ! Preserved existing unowned ship skill at ${SHIP_SKILL_DIR}`);
        return "preserved";
    }
    let stagingDir = "";
    let preserveStagingDir = false;
    try {
        stagingDir = stageShipSkill();
        if (shipSkillExists) {
            const skillPath = join(SHIP_SKILL_DIR, "SKILL.md");
            const previousSkillPath = join(stagingDir, "previous-SKILL.md");
            let previousSkillMoved = false;
            if (pathEntryExists(skillPath)) {
                const skillEntry = lstatSync(skillPath);
                if (skillEntry.isDirectory()) {
                    throw new Error(`Refusing to replace directory at ${skillPath}`);
                }
                renameSync(skillPath, previousSkillPath);
                previousSkillMoved = true;
            }
            try {
                renameSync(join(stagingDir, "SKILL.md"), skillPath);
            }
            catch (error) {
                if (previousSkillMoved) {
                    try {
                        renameSync(previousSkillPath, skillPath);
                    }
                    catch (restoreError) {
                        preserveStagingDir = true;
                        let recoveryRenameError = "";
                        const stagedSkillPath = join(stagingDir, "SKILL.md");
                        if (pathEntryExists(stagedSkillPath)) {
                            try {
                                renameSync(stagedSkillPath, join(stagingDir, "new-SKILL.md"));
                            }
                            catch (recoveryError) {
                                recoveryRenameError = ` Recovery artifact rename also failed (${getErrorMessage(recoveryError)}).`;
                            }
                        }
                        throw new Error(`Ship skill replacement failed (${getErrorMessage(error)}) and rollback failed (${getErrorMessage(restoreError)}).${recoveryRenameError} Recovery files retained outside skill discovery at ${stagingDir}`);
                    }
                }
                throw error;
            }
            rmSync(stagingDir, { recursive: true });
            stagingDir = "";
        }
        else {
            renameSync(stagingDir, SHIP_SKILL_DIR);
            stagingDir = "";
        }
        console.log(`  ✓ Global ship skill → ${SHIP_SKILL_DIR}/SKILL.md`);
        return "installed";
    }
    catch (error) {
        console.error(`  ✗ Global ship skill install failed: ${getErrorMessage(error)}`);
        return "failed";
    }
    finally {
        if (stagingDir && !preserveStagingDir) {
            try {
                if (pathEntryExists(stagingDir)) {
                    rmSync(stagingDir, { recursive: true, force: true });
                }
            }
            catch (cleanupError) {
                console.error(`  ! Staged ship skill cleanup failed at ${stagingDir}: ${getErrorMessage(cleanupError)}`);
            }
        }
    }
}
function installSkill() {
    try {
        mkdirSync(SKILL_DIR, { recursive: true });
        copyFileSync(SKILL_SOURCE, join(SKILL_DIR, "SKILL.md"));
        console.log(`  ✓ Claude Code skill → ${SKILL_DIR}/SKILL.md`);
        const shipOutcome = installShipSkill();
        return setupMulahazah() ? shipOutcome : "failed";
    }
    catch (error) {
        console.error(`  ✗ Install failed: ${getErrorMessage(error)}`);
        return "failed";
    }
}
// False when settings.json could not be read, so the hooks were not wired.
function setupMulahazah() {
    const home = getHomeDir();
    const instinctsDir = join(home, ".claude", "instincts");
    const globalDir = join(instinctsDir, "global");
    mkdirSync(globalDir, { recursive: true });
    console.log(`  ✓ Instincts dir → ${instinctsDir}/`);
    // Layout mirrors bin/ + lib/ so observe.mjs's relative imports resolve.
    const libSrcDir = join(REPO_ROOT, "lib");
    const observerJsSrc = join(REPO_ROOT, "bin", "observe.mjs");
    const observerJsDest = join(instinctsDir, "bin", "observe.mjs");
    if (existsSync(observerJsSrc) &&
        OBSERVER_LIB_FILES.every((libFile) => existsSync(join(libSrcDir, libFile)))) {
        const binDir = join(instinctsDir, "bin");
        const libDir = join(instinctsDir, "lib");
        mkdirSync(binDir, { recursive: true });
        mkdirSync(libDir, { recursive: true });
        copyFileSync(observerJsSrc, observerJsDest);
        for (const libFile of OBSERVER_LIB_FILES) {
            copyFileSync(join(libSrcDir, libFile), join(libDir, libFile));
        }
        console.log(`  ✓ Node observer → ${observerJsDest}`);
    }
    const sessionSrc = join(REPO_ROOT, "hooks", "session.mjs");
    const sessionDest = join(instinctsDir, "hooks", "session.mjs");
    if (existsSync(sessionSrc) &&
        SESSION_LIB_FILES.every((libFile) => existsSync(join(libSrcDir, libFile)))) {
        const sessionLibDir = join(instinctsDir, "lib");
        mkdirSync(join(instinctsDir, "hooks"), { recursive: true });
        mkdirSync(sessionLibDir, { recursive: true });
        copyFileSync(sessionSrc, sessionDest);
        chmodSync(sessionDest, 0o755);
        for (const libFile of SESSION_LIB_FILES) {
            copyFileSync(join(libSrcDir, libFile), join(sessionLibDir, libFile));
        }
        // The hook used to live at instincts/session.mjs. patchClaudeSettings drops
        // that settings row, so the old file would only be left behind as an orphan.
        rmSync(join(instinctsDir, LEGACY_SESSION_HOOK_FILE), { force: true });
        console.log(`  ✓ Node session hook → ${sessionDest}`);
    }
    const commandsDir = join(home, ".claude", "commands");
    mkdirSync(commandsDir, { recursive: true });
    for (const commandFile of COMMAND_FILES) {
        const commandSource = join(REPO_ROOT, "commands", commandFile);
        const commandDest = join(commandsDir, commandFile);
        if (!existsSync(commandSource))
            continue;
        if (pathEntryExists(commandDest) && !isPackageCommand(commandFile, commandDest, commandSource)) {
            warnKeptOwnCommand(commandDest, `the package's /${commandFile.replace(".md", "")} was not installed`);
            continue;
        }
        copyFileSync(commandSource, commandDest);
        console.log(`  ✓ /${commandFile.replace(".md", "")} command → ${commandDest}`);
    }
    for (const retiredFile of RETIRED_COMMAND_FILES) {
        const retiredDest = join(commandsDir, retiredFile);
        if (!pathEntryExists(retiredDest))
            continue;
        if (!isPackageCommand(retiredFile, retiredDest)) {
            warnKeptOwnCommand(retiredDest, "it is not a copy this package installed");
            continue;
        }
        rmSync(retiredDest, { force: true });
        console.log(`  ✓ Removed retired /${retiredFile.replace(".md", "")} command`);
    }
    if (!patchClaudeSettings(observerJsDest, sessionDest))
        return false;
    return INSTALL_MODE === "expert" ? setupMcpServer() : true;
}
function reportUnreadableSettings(settingsPath, skipped) {
    console.error(`  ✗ ${settingsPath} is not valid JSON. ${skipped} Fix it and rerun the installer.`);
}
function setupMcpServer() {
    const home = getHomeDir();
    const mcpServerPath = join(REPO_ROOT, "bin", "mcp-server.mjs");
    const settingsPath = join(home, ".claude", "settings.json");
    const settings = existsSync(settingsPath) ? readJsonFile(settingsPath) : {};
    if (settings === null) {
        reportUnreadableSettings(settingsPath, "The MCP server was not registered.");
        return false;
    }
    if (!settings.mcpServers) {
        settings.mcpServers = {};
    }
    if (!settings.mcpServers["continuous-improvement"]) {
        settings.mcpServers["continuous-improvement"] = {
            command: "node",
            args: [mcpServerPath, "--mode", "expert"],
        };
        writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
        console.log("  ✓ MCP server registered (mode: expert)");
    }
    else {
        console.log("  ✓ MCP server already registered — no change");
    }
    const desktopConfigPath = join(home, ".claude", "claude_desktop_config.json");
    if (!existsSync(desktopConfigPath)) {
        return true;
    }
    const desktopConfig = readJsonFile(desktopConfigPath);
    if (!desktopConfig) {
        return true;
    }
    if (!desktopConfig.mcpServers) {
        desktopConfig.mcpServers = {};
    }
    if (!desktopConfig.mcpServers["continuous-improvement"]) {
        desktopConfig.mcpServers["continuous-improvement"] = {
            command: "node",
            args: [mcpServerPath, "--mode", "expert"],
        };
        writeFileSync(desktopConfigPath, JSON.stringify(desktopConfig, null, 2) + "\n");
        console.log("  ✓ Claude Desktop MCP config updated");
    }
    return true;
}
function hookAlreadyPatched(entries, expectedCommand) {
    return entries.some((entry) => entry &&
        Array.isArray(entry.hooks) &&
        entry.hooks.some((hook) => typeof hook?.command === "string" && hook.command === expectedCommand));
}
function patchClaudeSettings(observePath, sessionPath) {
    const settingsPath = join(getHomeDir(), ".claude", "settings.json");
    const settings = existsSync(settingsPath) ? readJsonFile(settingsPath) : {};
    if (settings === null) {
        reportUnreadableSettings(settingsPath, "The hooks were not added.");
        return false;
    }
    if (!settings.hooks) {
        settings.hooks = {};
    }
    const preserveSessionHooks = INSTALL_MODE === "expert" || SESSION_HOOK_TYPES.some((hookType) => {
        const entries = settings.hooks?.[hookType];
        return Array.isArray(entries) && entries.some((entry) => Array.isArray(entry?.hooks) && entry.hooks.some((hook) => isOurObserveOrSessionCommand(hook?.command)));
    });
    // Strip broken legacy observe/session hooks at the hook level, not the entry
    // level. A single entry may carry a foreign command alongside a broken hook;
    // dropping the whole entry to remove the broken hook would also wipe the
    // foreign one. Malformed rows (missing/non-array .hooks) are preserved verbatim
    // — we don't know enough to filter them safely, and dropping risks data loss.
    let changed = false;
    const sessionCommand = `node "${toCommandPath(sessionPath)}"`;
    const startCommand = `${sessionCommand} --recommend-first`;
    const seenStartRegistrations = new Set();
    for (const hookType of ALL_HOOK_TYPES) {
        const hookEntries = settings.hooks[hookType];
        if (!Array.isArray(hookEntries))
            continue;
        let entryListChanged = false;
        const cleanedEntries = [];
        for (const entry of hookEntries) {
            const entryHooks = entry?.hooks;
            if (!Array.isArray(entryHooks)) {
                cleanedEntries.push(entry);
                continue;
            }
            let upgraded = false;
            const filteredHooks = entryHooks.flatMap(hook => {
                if (isLegacyObserveOrSessionCommand(hook?.command))
                    return [];
                if (hookType !== "SessionStart" || typeof hook?.command !== "string")
                    return [hook];
                const command = toCommandPath(hook.command);
                if (command !== sessionCommand && command !== startCommand)
                    return [hook];
                // Preserve distinct matchers and hook options when migrating user settings.
                const key = JSON.stringify([{ ...entry, hooks: undefined }, { ...hook, command: startCommand }]);
                if (seenStartRegistrations.has(key))
                    return [];
                seenStartRegistrations.add(key);
                if (hook.command === startCommand)
                    return [hook];
                upgraded = true;
                return [{ ...hook, command: startCommand }];
            });
            if (!upgraded && filteredHooks.length === entryHooks.length) {
                cleanedEntries.push(entry);
                continue;
            }
            entryListChanged = true;
            if (filteredHooks.length > 0) {
                const cleanedEntry = {
                    ...entry,
                    hooks: filteredHooks,
                };
                cleanedEntries.push(cleanedEntry);
            }
        }
        if (entryListChanged) {
            settings.hooks[hookType] = cleanedEntries;
            changed = true;
        }
    }
    const observeCommand = `node "${toCommandPath(observePath)}"`;
    for (const hookType of HOOK_TYPES) {
        if (!Array.isArray(settings.hooks[hookType])) {
            settings.hooks[hookType] = [];
        }
        const hookEntries = settings.hooks[hookType];
        if (!hookAlreadyPatched(hookEntries, observeCommand)) {
            hookEntries.push({
                matcher: "",
                hooks: [
                    {
                        type: "command",
                        command: observeCommand,
                    },
                ],
            });
            changed = true;
        }
    }
    if (preserveSessionHooks) {
        for (const hookType of SESSION_HOOK_TYPES) {
            if (!Array.isArray(settings.hooks[hookType])) {
                settings.hooks[hookType] = [];
            }
            const hookEntries = settings.hooks[hookType];
            const command = hookType === "SessionStart" ? startCommand : sessionCommand;
            if (!hookAlreadyPatched(hookEntries, command)) {
                hookEntries.push({
                    matcher: "",
                    hooks: [{ type: "command", command }],
                });
                changed = true;
            }
        }
    }
    if (changed) {
        writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
        const hookTypes = preserveSessionHooks
            ? "PreToolUse/PostToolUse/SessionStart/SessionEnd"
            : "PreToolUse/PostToolUse";
        console.log(`  ✓ Patched ~/.claude/settings.json with ${hookTypes} hooks`);
    }
    else {
        console.log("  ✓ settings.json already has hooks — no change needed");
    }
    return true;
}
function uninstallAll() {
    console.log("\nUninstalling continuous-improvement skills...\n");
    const home = getHomeDir();
    let removed = 0;
    let failed = false;
    if (existsSync(SKILL_DIR)) {
        try {
            rmSync(SKILL_DIR, { recursive: true });
            console.log("  ✓ Removed Claude Code skill");
            removed++;
        }
        catch (error) {
            console.error(`  ✗ Skill removal failed: ${getErrorMessage(error)}`);
            failed = true;
        }
    }
    if (existsSync(SHIP_SKILL_DIR)) {
        if (!isOwnedShipSkill()) {
            console.warn(`  ! Preserved existing unowned ship skill at ${SHIP_SKILL_DIR}`);
        }
        else {
            try {
                rmSync(SHIP_SKILL_DIR, { recursive: true });
                console.log("  ✓ Removed global ship skill");
                removed++;
            }
            catch (error) {
                console.error(`  ✗ Global ship skill removal failed: ${getErrorMessage(error)}`);
                failed = true;
            }
        }
    }
    for (const commandName of [...COMMAND_FILES, ...RETIRED_COMMAND_FILES]) {
        const commandFile = join(home, ".claude", "commands", commandName);
        if (!pathEntryExists(commandFile)) {
            continue;
        }
        if (!isPackageCommand(commandName, commandFile, join(REPO_ROOT, "commands", commandName))) {
            warnKeptOwnCommand(commandFile, "it is not a copy this package installed");
            continue;
        }
        try {
            rmSync(commandFile);
            console.log(`  ✓ Removed /${commandName.replace(".md", "")} command`);
        }
        catch (error) {
            console.error(`  ✗ ${commandName}: ${getErrorMessage(error)}`);
            failed = true;
        }
    }
    for (const hookFile of ["observe.sh", "session.sh", LEGACY_SESSION_HOOK_FILE]) {
        const filePath = join(home, ".claude", "instincts", hookFile);
        if (!existsSync(filePath)) {
            continue;
        }
        try {
            rmSync(filePath);
            console.log(`  ✓ Removed ${hookFile}`);
        }
        catch (error) {
            console.error(`  ✗ ${hookFile}: ${getErrorMessage(error)}`);
            failed = true;
        }
    }
    // Remove the Node observer and session hook deployed inside the instincts
    // tree, with the lib modules they share.
    for (const observerFile of [
        join("bin", "observe.mjs"),
        join("hooks", "session.mjs"),
        ...INSTALLED_LIB_FILES.map((libFile) => join("lib", libFile)),
    ]) {
        const filePath = join(home, ".claude", "instincts", observerFile);
        if (!existsSync(filePath))
            continue;
        try {
            rmSync(filePath);
            console.log(`  ✓ Removed ${observerFile}`);
        }
        catch (error) {
            console.error(`  ✗ ${observerFile}: ${getErrorMessage(error)}`);
            failed = true;
        }
    }
    const settingsPath = join(home, ".claude", "settings.json");
    if (existsSync(settingsPath)) {
        const settings = readJsonFile(settingsPath);
        if (settings) {
            let changed = false;
            // Filter at the hook level, not the entry level. A foreign command may
            // share an entry with one of ours; entry-level deletion would silently
            // wipe the foreign hook. Malformed rows (missing/non-array .hooks) are
            // preserved verbatim — we don't know enough to filter them safely.
            // ALL_HOOK_TYPES dedupes any future overlap between HOOK_TYPES and
            // SESSION_HOOK_TYPES so a bucket is never processed twice.
            for (const hookType of ALL_HOOK_TYPES) {
                const hookEntries = settings.hooks?.[hookType];
                if (!Array.isArray(hookEntries)) {
                    continue;
                }
                let entryListChanged = false;
                const cleanedEntries = [];
                for (const entry of hookEntries) {
                    const entryHooks = entry?.hooks;
                    if (!Array.isArray(entryHooks)) {
                        cleanedEntries.push(entry);
                        continue;
                    }
                    const filteredHooks = entryHooks.filter((hook) => !isOurObserveOrSessionCommand(hook?.command));
                    if (filteredHooks.length === entryHooks.length) {
                        cleanedEntries.push(entry);
                        continue;
                    }
                    entryListChanged = true;
                    if (filteredHooks.length > 0) {
                        const cleanedEntry = {
                            ...entry,
                            hooks: filteredHooks,
                        };
                        cleanedEntries.push(cleanedEntry);
                    }
                }
                if (entryListChanged) {
                    settings.hooks[hookType] = cleanedEntries;
                    changed = true;
                }
            }
            if (settings.mcpServers?.["continuous-improvement"]) {
                delete settings.mcpServers["continuous-improvement"];
                changed = true;
            }
            if (changed) {
                writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n");
                console.log("  ✓ Removed hooks and MCP server from settings.json");
            }
        }
        else {
            console.warn("  ! Could not clean settings.json — remove hooks manually");
            failed = true;
        }
    }
    const desktopConfigPath = join(home, ".claude", "claude_desktop_config.json");
    if (existsSync(desktopConfigPath)) {
        const desktopConfig = readJsonFile(desktopConfigPath);
        if (!desktopConfig) {
            console.warn("  ! Could not clean claude_desktop_config.json — remove the MCP server manually");
            failed = true;
        }
        else if (desktopConfig.mcpServers?.["continuous-improvement"]) {
            delete desktopConfig.mcpServers["continuous-improvement"];
            writeFileSync(desktopConfigPath, JSON.stringify(desktopConfig, null, 2) + "\n");
            console.log("  ✓ Removed MCP server from Claude Desktop config");
        }
    }
    if (removed === 0) {
        console.log("  No skill installations found.");
    }
    console.log("\n  Note: Instinct data in ~/.claude/instincts/ was preserved.\n" +
        "  To remove learned data too: rm -rf ~/.claude/instincts/\n");
    return !failed;
}
const PLUGIN_COMMANDS = AGENT_SUPPORT.find((row) => row.id === "claude")?.install ?? [];
// The ids `--target <id> --hooks` installs for, in the agent table's order,
// each with the flag its own install command needs, on two lines.
function agentIds(indent) {
    const ids = AGENT_SUPPORT.filter((row) => row.id !== "claude" && blocksPreTool(row)).map((row) => {
        const flags = installFlags(row);
        return flags === "" ? row.id : `${row.id} (add ${flags})`;
    });
    const words = `${ids.slice(0, -1).join(", ")} or ${ids[ids.length - 1]}.`;
    const cut = words.indexOf(", ", Math.floor(words.length / 2)) + 1;
    return `${words.slice(0, cut)}\n${indent}${words.slice(cut + 1)}`;
}
function printUsage() {
    console.log(`
continuous-improvement: ambition and drive for coding agents.
${HEADLINE}

${PILLARS.map((pillar) => `  ${pillar.name}: ${pillar.claim}. ${pillar.ships} (${pillar.kind})`).join("\n")}

Usage: npx continuous-improvement <subcommand> [options]

Start with a project task:
  npx continuous-improvement start
  Choose at meaningful decisions (default), or run start --steering milestones.
  Use start --help to choose your agent, change your steering mode, or undo setup.

In your project's git repository (add --dry-run to preview):
  npx continuous-improvement install --target <agent> --hooks

  <agent> is ${agentIds("  ")}
  It writes that agent's hooks and skills, and writes or prints its MCP server
  step. What the guard (hooks/gateguard.mjs) blocks on each agent, and the step
  after the install: docs/AGENT-SUPPORT.md in the repository.

Claude Code installs it as a plugin, from inside Claude Code:
${PLUGIN_COMMANDS.map((line) => `  ${line}`).join("\n")}

Subcommands:
  describe     Print the package capability description as JSON (--json, --mode beginner|expert)
  mcp          Start the stdio MCP server (--mode beginner|expert, default beginner)
  start        Add the lightweight workflow to this project's agent instructions
  install      Install for the agents --target names
  backfill     Tag legacy thin-schema rows in observations.jsonl files
  --uninstall  Remove the npm install for Claude Code; keeps ~/.claude/instincts.
               With --target <ids>: see the options

Options for 'install':
  --target <names>  Comma-separated list (default: claude). With --hooks, the
                    agent ids above. Without --hooks, each target but claude
                    gets a rules file only, and nothing is blocked:
                      claude    Claude Code without the plugin: the tool-call
                                log, skills and commands. No guard
                      gemini    GEMINI.md (Gemini CLI)
                      codex     AGENTS.md (Codex CLI / agents.md standard)
                      cursor    .cursor/rules/continuous-improvement.mdc
                      windsurf  .windsurf/rules/continuous-improvement.md
                      zed       .rules (no hook this package can use)
                      aider     CONVENTIONS.md + .aider.conf.yml (the same)
                      copilot   .github/copilot-instructions.md
  --mode <mode>     For the claude target:
                      beginner  tool-call log + skills + commands (default)
                      expert    beginner + MCP server + session hooks
  --pack <name>     Load a starter instinct pack (react, python, go, meta)
  --hooks           Install the agent's hooks, skills and MCP server, pointing
                    at a stable runtime copy under the instincts dir. For
                    opencode and amp: write the agent's local plugin file, which
                    runs the same hooks from that copy. devin is also windsurf
  --scope <scope>   With --hooks: project (default) or user; user-level agent
                    config is written only with --scope user
  --dry-run         With --hooks: print what would be written and run; write nothing
  --lean            With native --hooks: omit optional prompt and turn-end checks.
                    Reinstall without --lean for CI_PROJECT_CHECK and TypeScript checks.
  --run             With --hooks: run the vendor commands that need no security
                    consent (<agent> mcp add); otherwise they are printed
  --fail-closed     With --hooks: set the agent's fail-closed hook option where
                    it has one (the default keeps the agent's own behaviour)
  --uninstall --target <ids>
                    Remove the hook configs, MCP entries and rules-file blocks
                    --hooks recorded for those agents; a printed snippet you
                    pasted stays. A vendor mcp add it did not undo (no --run)
                    keeps the agent recorded until --run undoes it; an
                    undo that fails twice is taken as removed by hand
  --help            Show this help

Options for 'backfill':
  --dry-run         Report counts only, no file writes
  --help            Show backfill-specific help

Examples:
  npx continuous-improvement install --target codex --hooks --dry-run  # preview every write
  npx continuous-improvement install --target codex --hooks            # hooks, skills, MCP step
  npx continuous-improvement install --uninstall --target codex        # undo what --hooks recorded
  npx continuous-improvement install --target gemini,codex             # rules files only
  npx continuous-improvement install                # Claude Code: the tool-call log, no guard
  npx continuous-improvement install --mode expert  # the same + MCP server + session hooks
  npx continuous-improvement install --pack react   # load React instincts
  npx continuous-improvement install --uninstall    # remove the Claude Code install
  npx continuous-improvement backfill --dry-run     # report thin/rich row counts
  npx continuous-improvement backfill               # tag rows in place
`);
}
// The root a project-scope hook install writes in: an absolute, existing
// directory that is not the home directory (whose agent configs are the
// user-level ones). Same rule as `ci lessons` (projectDir in unified-cli.mts).
function hookProjectRoot(root) {
    if (root === "global" || !isAbsolute(root))
        return null;
    const canonical = (path) => {
        let real = resolve(path);
        try {
            real = realpathSync.native(path);
        }
        catch { }
        return process.platform === "win32" ? real.toLowerCase() : real;
    };
    try {
        if (!statSync(root).isDirectory())
            return null;
        return canonical(root) === canonical(getHomeDir()) ? null : root;
    }
    catch {
        return null;
    }
}
function getProjectHashSync() {
    const root = resolveProjectRoot();
    if (root === "global")
        return { root: "global", hash: "global" };
    return { root, hash: hashProjectRoot(root) };
}
function printInstallRecommendation(root) {
    const project = hookProjectRoot(root === "global" ? process.cwd() : root);
    const step = project ? firstRecommendation(project) : "Open the project you want to improve and pick one task a user should be able to finish.";
    console.log("Recommended first step: " + step);
    console.log('In your project chat, ask: “Use continuous-improvement to recommend one improvement here.”');
    console.log("By default, your agent asks at meaningful decisions. For more independence, tell it “Steer at milestones.” Agree on the goal and success check up front.");
}
const args = process.argv.slice(2);
const command = args[0];
if (command === "start") {
    const { runProjectStarter } = await import("../lib/project-starter.mjs");
    process.exit(await runProjectStarter(args.slice(1), getHomeDir()));
}
if (command === "--version" || command === "-v" || command === "version") {
    console.log(VERSION);
    process.exit(0);
}
const validCommands = new Set(["install", "backfill", "--help", "-h", "--uninstall"]);
if (args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
}
if (!command || !validCommands.has(command)) {
    printUsage();
    process.exit(command ? 1 : 0);
}
if (command === "backfill") {
    // Delegate to bin/backfill.mjs without spawning a separate process so the
    // user gets one binary surface. Forward the remaining args (e.g. --dry-run).
    const { execFileSync } = await import("node:child_process");
    const backfillBin = join(REPO_ROOT, "bin", "backfill.mjs");
    try {
        execFileSync("node", [backfillBin, ...args.slice(1)], { stdio: "inherit" });
    }
    catch {
        // backfill.mjs always exits 0; if execFileSync threw, propagate the exit
        // status without a stack trace so operator output stays clean.
    }
    process.exit(0);
}
// A misspelt option was ignored, so `install --targt codex` ran the Claude Code
// install. Refuse an option the installer does not read before anything is
// written. An unknown --mode value still falls back to beginner, as before.
const INSTALL_FLAGS = new Set(["--hooks", "--dry-run", "--run", "--fail-closed", "--lean", "--uninstall", "--yes", "--help", "-h"]);
for (let i = 1; i < rawArgs.length; i++) {
    const arg = rawArgs[i];
    if (VALUE_OPTIONS.has(arg)) {
        i++;
        continue;
    }
    if (arg.startsWith("-") && !INSTALL_FLAGS.has(arg)) {
        console.error(`Unknown option: ${arg}. Run \`npx continuous-improvement --help\` to see the options. Nothing was installed.`);
        process.exit(1);
    }
}
// --hooks, --scope, --dry-run, --run, --fail-closed and --uninstall --target
// <agent> (docs/plans/2026-11-21-all-agents.md, PR 12). An argv with none of
// them takes the paths below unchanged.
const hookArgs = parseHookArgs(rawArgs);
if (hookArgs.mode === "error") {
    console.error(hookArgs.message);
    process.exit(1);
}
if (hookArgs.mode !== "none") {
    const project = getProjectHashSync();
    const projectRoot = hookProjectRoot(project.root);
    // Outside a project the cwd fallback is often the home directory, where the
    // "project" configs are the user-level ~/.codex, ~/.qwen, ~/.grok and
    // ~/.factory files: those are written only with an explicit --scope user.
    if (hookArgs.mode === "install" && hookArgs.scope === "project" && projectRoot === null) {
        console.error(`No project directory (${project.root === "global" ? "not inside a git repository" : project.root}): run this inside the project, or pass --scope user to write the user-level agent config. Nothing was written.`);
        process.exit(1);
    }
    const hookIo = {
        home: getHomeDir(),
        projectRoot: projectRoot ?? (project.root === "global" ? process.cwd() : project.root),
        inProject: projectRoot !== null,
        packageRoot: REPO_ROOT,
        version: VERSION,
        platform: process.platform,
        env: process.env,
        instinctsRoot: resolveInstinctsRoot(getHomeDir()),
        documentsDir: () => resolveDocumentsDir(process.platform),
        skillMd: () => readFileSync(SKILL_SOURCE, "utf8"),
        out: (line) => console.log(line),
        err: (line) => console.error(line),
    };
    if (hookArgs.mode === "install") {
        const status = runHookInstall(hookArgs, hookIo);
        if (status === 0 && !hookArgs.dryRun)
            printInstallRecommendation(project.root);
        process.exit(status);
    }
    process.exit(runHookUninstall(hookArgs, hookIo));
}
// `--uninstall --target <agent with hooks>` was handled above, and `--target
// claude` is the Claude Code uninstall below. Any other name used to fall
// through to that uninstall too and delete ~/.claude files.
if (args.includes("--uninstall") && rawArgs.includes("--target")) {
    const csv = rawArgs[rawArgs.indexOf("--target") + 1] ?? "";
    const { targets, unknown } = resolveTargets(csv.startsWith("-") ? "" : csv);
    const lines = targets.flatMap((name) => {
        const file = targetRulesPath(name);
        return file === null
            ? []
            : [`${name}: \`install --target ${name}\` writes only a rules block, in ${file}. Remove the lines from the continuous-improvement:begin marker to the end marker there.`];
    });
    if (unknown.length > 0)
        lines.push(`Unknown --target name(s): ${unknown.join(", ")}. Valid targets: ${TARGET_IDS.join(", ")}`);
    if (targets.length === 0 && unknown.length === 0)
        lines.push(`--uninstall --target requires a value. Valid targets: ${TARGET_IDS.join(", ")}`);
    if (lines.length > 0) {
        console.error(`${lines.join("\n")}\nNothing was removed.`);
        process.exit(1);
    }
}
if (args.includes("--uninstall")) {
    process.exit(uninstallAll() ? 0 : 1);
}
// --target <names>: comma-separated platform list, default claude-only.
// Non-claude targets receive the skill text in their platform's rules file
// (project-level); --hooks (handled above) installs the guard for them.
const targetFlagIndex = rawArgs.indexOf("--target");
let requestedTargets = ["claude"];
if (targetFlagIndex !== -1) {
    const targetCsv = rawArgs[targetFlagIndex + 1];
    if (!targetCsv || targetCsv.startsWith("--")) {
        console.error(`--target requires a value. Valid targets: ${TARGET_IDS.join(", ")}`);
        process.exit(1);
    }
    const resolved = resolveTargets(targetCsv);
    if (resolved.unknown.length > 0) {
        console.error(`Unknown --target name(s): ${resolved.unknown.join(", ")}. Valid targets: ${TARGET_IDS.join(", ")}`);
        process.exit(1);
    }
    if (resolved.targets.length === 0) {
        console.error(`--target requires at least one name. Valid targets: ${TARGET_IDS.join(", ")}`);
        process.exit(1);
    }
    requestedTargets = resolved.targets;
}
function installNonClaudeTargets(targetIds) {
    const skillMd = readFileSync(SKILL_SOURCE, "utf8");
    const project = getProjectHashSync();
    const projectRoot = project.root === "global" ? process.cwd() : project.root;
    const readExisting = (relPath) => {
        const absPath = join(projectRoot, relPath);
        return existsSync(absPath) ? readFileSync(absPath, "utf8") : null;
    };
    const notes = new Set();
    const plans = targetIds.map((targetId) => ({ targetId, plan: planTargetWrites(targetId, skillMd, readExisting) }));
    for (const { targetId, plan } of plans) {
        for (const write of plan.writes) {
            if (write.previousRule === write.content) {
                console.log(`  · ${targetId} → ${write.relPath} (already matches)`);
                continue;
            }
            const absPath = join(projectRoot, write.relPath);
            mkdirSync(dirname(absPath), { recursive: true });
            writeFileSync(absPath, write.content, { flag: write.previousRule === null ? "wx" : "w" });
            console.log(`  ✓ ${targetId} → ${write.relPath}`);
        }
        for (const note of plan.notes)
            notes.add(note);
    }
    for (const note of notes)
        console.log(`  ℹ ${note}`);
}
const nonClaudeTargets = requestedTargets.filter((targetId) => targetId !== "claude");
if (nonClaudeTargets.length > 0) {
    console.log("\ncontinuous-improvement multi-platform install\n");
    try {
        installNonClaudeTargets(nonClaudeTargets);
    }
    catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
    if (!requestedTargets.includes("claude")) {
        console.log("\nDone. Claude Code install skipped (not in --target list).");
        printInstallRecommendation(getProjectHashSync().root);
        process.exit(0);
    }
}
console.log(`
continuous-improvement (mode: ${INSTALL_MODE}). ${HEADLINE}
${LOOP_STAGES.map((stage) => stage.name).join(" → ")}
`);
warnOnMarketplaceCollision();
console.log("Installing to Claude Code...\n");
const installOutcome = installSkill();
if (installOutcome === "failed")
    process.exitCode = 1;
// What this path wired, and what it did not: patchClaudeSettings registers the
// logger (and, with --mode expert, the session hook) and no PreToolUse guard.
const pluginNote = `Nothing applies a lesson for you.

This install wires no guard. The guard (hooks/gateguard.mjs) and the be-ambitious
skill come with the plugin, from inside Claude Code:
${PLUGIN_COMMANDS.map((line) => `  ${line}`).join("\n")}`;
const modeInfo = {
    beginner: `The hooks log tool calls on this machine. ${pluginNote}`,
    expert: `The hooks log tool calls on this machine, hooks/session.mjs prints saved lessons at
session start, and the MCP server has ${getToolNames("expert").length} tools. ${pluginNote}`,
};
const packIndex = rawArgs.indexOf("--pack");
if (packIndex !== -1 && rawArgs[packIndex + 1]) {
    const packName = rawArgs[packIndex + 1];
    const packPath = join(REPO_ROOT, "instinct-packs", `${packName}.json`);
    if (existsSync(packPath)) {
        const project = getProjectHashSync();
        // The store the hooks and the MCP server read (CI_INSTINCTS_HOME, else
        // <home>/.claude/instincts), so a loaded pack is one ci_instincts lists.
        const targetDir = join(resolveInstinctsRoot(getHomeDir()), project.hash);
        mkdirSync(targetDir, { recursive: true });
        let instincts = [];
        try {
            instincts = JSON.parse(readFileSync(packPath, "utf8"));
        }
        catch (error) {
            console.error(`  ✗ Pack "${packName}" could not be loaded: ${getErrorMessage(error)}\n` +
                `    ${packPath} is not valid JSON. No instincts were written — fix or re-fetch the pack file.`);
        }
        let loaded = 0;
        for (const instinct of instincts) {
            const instinctPath = join(targetDir, `${instinct.id}.yaml`);
            if (existsSync(instinctPath)) {
                continue;
            }
            const today = new Date().toISOString().split("T")[0];
            const yaml = [
                `id: ${instinct.id}`,
                `trigger: "${instinct.trigger}"`,
                `confidence: ${instinct.confidence}`,
                `domain: ${instinct.domain || "workflow"}`,
                `source: pack-${packName}`,
                "scope: project",
                `project_id: ${project.hash}`,
                `created: "${today}"`,
                `last_seen: "${today}"`,
                "observation_count: 0",
                "---",
                instinct.body,
            ].join("\n");
            writeFileSync(instinctPath, yaml + "\n");
            loaded++;
        }
        console.log(`  ✓ Loaded ${loaded}/${instincts.length} instincts from ${packName} pack`);
    }
    else {
        const available = readdirSync(join(REPO_ROOT, "instinct-packs"))
            .filter((file) => file.endsWith(".json"))
            .map((file) => file.replace(".json", ""));
        console.error(`  ✗ Unknown pack: ${packName}. Available: ${available.join(", ")}`);
    }
}
const installedNextSteps = `${modeInfo[INSTALL_MODE]}

Open a new Claude Code session in your project to load the installed skills.
${INSTALL_MODE === "expert" ? `\nMCP tools available (${getToolNames("expert").length}): ${getToolNames("expert").join(", ")}` : ""}
Available instinct packs: npx continuous-improvement install --pack react|python|go|meta`;
const installSummary = installOutcome === "installed"
    ? `Done.\n${installedNextSteps}`
    : installOutcome === "preserved"
        ? `Done with warning.\n${modeInfo[INSTALL_MODE]}\n\nPackage /ship was not installed because an existing unowned ship skill was preserved. Resolve that collision, then reinstall before using the package workflow.`
        : "Failed.\nInstallation incomplete. Fix the errors above and rerun the installer. Do not assume hooks, skills, or commands are ready.";
console.log(`\n${installSummary}\n`);
if (installOutcome === "installed")
    printInstallRecommendation(getProjectHashSync().root);
// Update-available nudge for the npm/CLI install path (the marketplace path is
// covered by Claude Code's native plugin auto-update). Reads the public npm
// registry only — no telemetry. Throttled, default-on, off via
// CLAUDE_CI_UPDATE_CHECK=off (or its alias CI_UPDATE_CHECK=off; the CLAUDE_*
// value wins when both are set). Fully fail-open: it can never change the
// installer's outcome. See docs/plans/2026-06-25-version-check-nudge.md.
async function maybeNotifyUpdate() {
    if ((readKnob("CLAUDE_CI_UPDATE_CHECK") ?? "on").trim().toLowerCase() === "off")
        return;
    const cacheFile = join(resolveInstinctsRoot(getHomeDir()), "global", "update-check.json");
    const now = Date.now();
    let cache = null;
    try {
        if (existsSync(cacheFile))
            cache = JSON.parse(readFileSync(cacheFile, "utf8"));
    }
    catch {
        cache = null;
    }
    if (isThrottled(cache, now)) {
        const notice = pendingNotice(cache, VERSION);
        if (notice)
            console.log(`\n${notice}`);
        return;
    }
    const remote = await fetchLatestNpmVersion(PACKAGE_NAME);
    const decision = evaluateUpdateCheck({ local: VERSION, remote, now });
    if (decision.notice)
        console.log(`\n${decision.notice}`);
    if (decision.nextCache) {
        try {
            mkdirSync(dirname(cacheFile), { recursive: true });
            writeFileSync(cacheFile, JSON.stringify(decision.nextCache) + "\n", "utf8");
        }
        catch {
            // cache persistence is best-effort; never throw
        }
    }
}
try {
    await maybeNotifyUpdate();
}
catch {
    // a version check must never change the installer's outcome
}
