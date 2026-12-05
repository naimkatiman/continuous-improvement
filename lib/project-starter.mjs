import { createHash } from "node:crypto";
import { chmodSync, constants, copyFileSync, existsSync, linkSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, unlinkSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { writeFileAtomic } from "./gateguard-state.mjs";
import { firstRecommendation, FIRST_REPLY_GUIDANCE, ONGOING_SKILL_GUIDANCE, STEERING_GUIDANCE } from "./first-recommendation.mjs";
import { starterCheck } from "./starter-check.mjs";
const agents = {
    claude: { name: "Claude Code", file: "CLAUDE.md", marker: ".claude" },
    codex: { name: "Codex", file: "AGENTS.md", marker: ".codex" },
    gemini: { name: "Gemini CLI", file: "GEMINI.md", marker: ".gemini" },
    cursor: { name: "Cursor", file: ".cursor/rules/continuous-improvement-start.mdc", marker: ".cursor" },
    copilot: { name: "GitHub Copilot", file: ".github/copilot-instructions.md", marker: ".github/copilot-instructions.md" },
};
const ids = Object.keys(agents);
const usage = "npx continuous-improvement start [--target " + ids.join("|") + "] [--steering decisions|milestones] [--undo]";
const begin = "<!-- continuous-improvement:starter ";
const end = "<!-- continuous-improvement:starter-end -->";
const milestoneMarker = "<!-- continuous-improvement:steering milestones -->\n";
const cursorHeader = "---\nalwaysApply: true\n---\n\n";
function isAgent(value) {
    return value !== undefined && Object.hasOwn(agents, value);
}
function projectRoot(cwd, home) {
    const here = realpathSync(cwd);
    const user = existsSync(home) ? realpathSync(home) : resolve(home);
    const firstDir = relative(user, here).split(sep)[0];
    if (relative(user, here) === "" || dirname(here) === here || [".claude", ".codex", ".gemini", ".cursor", ".config", ".github"].includes(firstDir)) {
        throw new Error("Open a terminal in the folder for your project, then run start there.");
    }
    for (let dir = here; relative(user, dir) !== "" && dirname(dir) !== dir; dir = dirname(dir)) {
        if (existsSync(join(dir, ".git")))
            return dir;
    }
    return here;
}
function ruleFiles(target) {
    if (target === "codex")
        return ["AGENTS.override.md", "AGENTS.md"];
    if (target === "claude")
        return ["CLAUDE.md", ".claude/CLAUDE.md"];
    return [agents[target].file];
}
function selectFile(root, target, undo) {
    const files = ruleFiles(target);
    const selected = files.find(file => existsSync(join(root, file))) ?? agents[target].file;
    const owned = files.filter(file => {
        const content = readRule(root, file);
        return content?.includes(begin) || content?.includes(end);
    });
    if (owned.length > 1)
        throw new Error("Found starter sections in both " + owned.join(" and ") + ". Keep the section you use, then run start again.");
    if (owned.length && owned[0] !== selected && !undo) {
        throw new Error("The starter is in " + owned[0] + ", but this project now uses " + selected +
            ". Run npx continuous-improvement start --target " + target + " --undo, then run start again.");
    }
    return owned[0] ?? selected;
}
async function chooseAgent(root) {
    const env = process.env;
    const active = ids.filter(id => (id === "claude" && env.CLAUDECODE === "1") ||
        (id === "codex" && !!env.CODEX_THREAD_ID) || (id === "gemini" && env.GEMINI_CLI === "1") ||
        (id === "cursor" && env.CURSOR_AGENT === "1"));
    if (active.length === 1)
        return active[0];
    const candidates = active.length ? active : ids.filter(id => ruleFiles(id).some(file => existsSync(join(root, file))) || existsSync(join(root, agents[id].marker)));
    if (candidates.length === 1)
        return candidates[0];
    if (process.stdin.isTTY && process.stdout.isTTY) {
        const reader = createInterface({ input: process.stdin, output: process.stdout });
        try {
            const answer = (await reader.question("Which coding agent do you use? " +
                ids.map((id, i) => (i + 1) + ". " + agents[id].name).join(", ") + "\nEnter its number or name: ")).trim().toLowerCase();
            const choice = ids.find((id, i) => answer === String(i + 1) || answer === id || answer === agents[id].name.toLowerCase());
            if (choice)
                return choice;
        }
        finally {
            reader.close();
        }
    }
    throw new Error("Choose your coding agent. Run npx continuous-improvement start --target ID\nReplace ID with " + ids.join(", ") + ".");
}
async function chooseSteering() {
    const reader = createInterface({ input: process.stdin, output: process.stdout });
    try {
        const answer = (await reader.question("When should your agent ask for direction?\n" +
            "1. Choose at meaningful decisions (default). The agent handles routine work. You choose when it affects the outcome.\n" +
            "2. Steer at milestones. Agree on the goal and success check up front. The agent works independently between milestones.\n" +
            "Press Enter for 1, or enter 2: ")).trim().toLowerCase();
        if (["", "1", "decisions"].includes(answer))
            return "decisions";
        if (["2", "milestones"].includes(answer))
            return "milestones";
        throw new Error("Choose 1 or 2, or run start with --steering decisions or --steering milestones.");
    }
    finally {
        reader.close();
    }
}
function instructions(check, steering) {
    return (steering === "milestones" ? milestoneMarker : "") + [
        FIRST_REPLY_GUIDANCE,
        STEERING_GUIDANCE[steering],
        ONGOING_SKILL_GUIDANCE,
        "Inspect what exists, then make the smallest change that delivers the intended outcome.",
        check ? "Run a relevant existing check. A project check is " + check + ". Prefer a narrower check when it proves the change." :
            "Run the smallest existing check that demonstrates the result, or try the changed behavior directly.",
        "If your change causes a check to fail, fix the cause and retry once. Finish with a sentence saying what you checked and what happened, including any remaining failure.",
    ].join("\n");
}
// Only an intact block we generated can be replaced or removed. Existing file bytes,
// including its original trailing newline, are outside the owned segment.
function render(existing, cursor, check, undo, steering) {
    const text = existing ?? "";
    const from = text.indexOf(begin);
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    let left = text, right = "", created = existing === undefined;
    if (from !== -1 || text.includes(end)) {
        const close = text.indexOf(end);
        const headerEnd = text.indexOf("\n", from);
        const header = text.slice(from, headerEnd).trimEnd().slice(begin.length);
        const match = /^(created|added) ([a-f0-9]{64}) -->$/.exec(header);
        const content = text.slice(headerEnd + 1, close).replace(/\r\n/g, "\n");
        if (from === -1 || close < headerEnd || !match || text.indexOf(begin, from + 1) !== -1 ||
            text.indexOf(end, close + 1) !== -1 || digest(content) !== match[2]) {
            throw new Error("The starter section was edited. Your instructions were left in place.");
        }
        steering ??= content.startsWith(milestoneMarker) ? "milestones" : "decisions";
        created = match[1] === "created";
        left = text.slice(0, from);
        if (created && cursor && left === cursorHeader.replace(/\n/g, eol))
            left = "";
        if (!created && left.endsWith(eol + eol))
            left = left.slice(0, -2 * eol.length);
        right = text.slice(close + end.length).replace(/^\r?\n/, "");
    }
    else {
        if (undo)
            return existing;
        if (cursor && existing !== undefined)
            throw new Error("This Cursor rule filename is already in use. Your rule was left in place.");
    }
    if (undo) {
        if (created && left === "" && right === "")
            return undefined;
        if (created && cursor && left === "")
            return cursorHeader.replace(/\n/g, eol) + right;
        const separator = left && right && !left.endsWith("\n") && !right.startsWith("\n") && !right.startsWith("\r") ? eol : "";
        return left + separator + right;
    }
    const content = instructions(check, steering ?? "decisions") + "\n";
    const prefix = created ? (cursor && left === "" ? cursorHeader.replace(/\n/g, eol) : "") : eol + eol;
    return left + prefix + begin + (created ? "created " : "added ") + digest(content) + " -->" + eol +
        content.replace(/\n/g, eol) + end + eol + right;
}
function digest(content) {
    return createHash("sha256").update(content).digest("hex");
}
function readRule(root, file) {
    let path = root;
    const parts = file.split("/");
    for (const part of parts) {
        path = join(path, part);
        const info = lstatSync(path, { throwIfNoEntry: false });
        if (!info)
            return undefined;
        if (info.isSymbolicLink() || (path === join(root, file) ? !info.isFile() : !info.isDirectory())) {
            throw new Error("Cannot update a linked or non-regular instruction path: " + path);
        }
    }
    const bytes = readFileSync(path);
    const text = bytes.toString("utf8");
    if (!Buffer.from(text, "utf8").equals(bytes) || text.includes("\0"))
        throw new Error("The instruction file must be UTF-8 text: " + file);
    return text;
}
export async function runProjectStarter(args, home) {
    try {
        if (args.includes("--help") || args.includes("-h")) {
            console.log(usage + "\nChoose at meaningful decisions (default), or select milestones to agree on a goal and success check up front. " +
                "Run start with --steering to change your project's choice. Run --undo separately to remove the starter.");
            return 0;
        }
        let target, undo = false;
        let steering;
        for (let i = 0; i < args.length; i++) {
            if (args[i] === "--undo" && !undo)
                undo = true;
            else if (args[i] === "--target" && !target && isAgent(args[i + 1]))
                target = args[++i];
            else if (args[i] === "--steering" && !steering && Object.hasOwn(STEERING_GUIDANCE, args[i + 1]))
                steering = args[++i];
            else
                throw new Error(usage);
        }
        if (steering && undo)
            throw new Error(usage);
        const root = projectRoot(process.cwd(), home);
        target ??= await chooseAgent(root);
        const file = selectFile(root, target, undo);
        const path = join(root, file);
        const existing = readRule(root, file);
        if (!steering && !undo && !existing?.includes(begin) && !existing?.includes(end) && process.stdin.isTTY && process.stdout.isTTY) {
            steering = await chooseSteering();
        }
        const next = render(existing, target === "cursor", undo ? undefined : starterCheck(root), undo, steering);
        if (next !== existing) {
            if (next === undefined) {
                if (readRule(root, file) !== existing)
                    throw new Error("The instruction file changed during setup. Run start again.");
                unlinkSync(path);
            }
            else {
                mkdirSync(dirname(path), { recursive: true });
                writeFileAtomic(path, next, (temp, dest) => {
                    if (readRule(root, file) !== existing)
                        throw new Error("The instruction file changed during setup. Run start again.");
                    if (existing === undefined) {
                        // Link a complete temporary file only if the destination is still absent.
                        try {
                            linkSync(temp, dest);
                        }
                        catch (error) {
                            if (!["EPERM", "ENOTSUP", "EOPNOTSUPP", "ENOSYS"].includes(error.code ?? ""))
                                throw error;
                            copyFileSync(temp, dest, constants.COPYFILE_EXCL);
                        }
                        unlinkSync(temp);
                    }
                    else {
                        chmodSync(temp, lstatSync(dest).mode);
                        renameSync(temp, dest);
                    }
                });
            }
        }
        if (undo)
            console.log("Starter " + (next === existing ? "already absent from " : "removed from ") + file + ".");
        else {
            console.log(agents[target].name + " is set up in " + file + ". Open a new project chat and ask for your task as usual.");
            if (next !== existing && !existing?.includes(FIRST_REPLY_GUIDANCE)) {
                console.log("Recommended first step: " + firstRecommendation(root));
            }
            console.log("Undo: npx continuous-improvement start --target " + target + " --undo");
        }
        return 0;
    }
    catch (error) {
        console.error(error instanceof Error ? error.message : String(error));
        return 1;
    }
}
