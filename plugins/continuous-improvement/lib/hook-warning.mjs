import { mkdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { resolveInstinctsRoot, resolveProjectRoot } from "./agent-paths.mjs";
import { hashProjectRoot, writeFileAtomic } from "./gateguard-state.mjs";
const warnings = {
    "hook-pack": "Review the proposed Git operation.",
    "config-guard": "Review the change to the agent configuration.",
    "goal-drift-stop": "Compare recent work with the project goal.",
    "typecheck-stop": "Review the result of the project checks.",
};
function warningDir(payload) {
    return join(resolveInstinctsRoot(), hashProjectRoot(resolveProjectRoot(payload)), "warnings");
}
/** A fixed filename and timestamp per check. No tool input or output is saved. */
export function recordHookWarning(payload) {
    const name = basename(process.argv[1] ?? "", ".mjs");
    if (!Object.hasOwn(warnings, name))
        return;
    try {
        const dir = warningDir(payload);
        mkdirSync(dir, { recursive: true });
        writeFileAtomic(join(dir, name), new Date().toISOString());
    }
    catch {
        // A read-only store must not change the hook decision.
    }
}
export function listHookWarnings() {
    const dir = warningDir();
    const rows = [];
    for (const [name, message] of Object.entries(warnings)) {
        let time;
        try {
            time = readFileSync(join(dir, name), "utf8").trim();
        }
        catch (error) {
            if (error.code === "ENOENT")
                continue;
            throw error;
        }
        if (/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(time))
            rows.push(`${time}  ${name}  ${message}`);
    }
    return rows.sort().reverse();
}
