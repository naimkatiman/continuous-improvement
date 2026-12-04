import { accessSync, constants, lstatSync } from "node:fs";
import { join } from "node:path";
import { starterCheck } from "./starter-check.mjs";
export const FIRST_REPLY_GUIDANCE = "In the first conversation after setup, if the user greets you or asks where to start, " +
    "inspect the project briefly and recommend one attainable improvement. Say what you noticed, " +
    "why it matters and how to tell whether it worked. If the user gives you a specific task, " +
    "start with that task and include a suggestion only when it helps. Skip repeat introductions.";
export const ONGOING_SKILL_GUIDANCE = "When the task or stage changes, choose at most one skill available in this chat that would help. " +
    "For example, grill-me can clarify an unresolved decision, verification-loop can check a finished change, " +
    "and handoff can prepare work for the next session. Briefly name the skill and its benefit once when useful. " +
    "Use it within the user's request and its invocation rules. Leave user-invoked skills to the user. " +
    "If no matching skill is available, use the approach in plain language. Answer routine questions directly. " +
    "Honor ‘skip skill tips’ for this chat until the user asks for guidance again.";
/** Offer a concrete starting point from local metadata. Leave execution to the user and their agent. */
export function firstRecommendation(root) {
    const check = starterCheck(root);
    if (check)
        return "Ask your agent to run " + check + " before your first change so you can compare the result afterward.";
    for (const name of ["README.md", "README.rst", "README.txt", "README"]) {
        const path = join(root, name);
        try {
            if (!lstatSync(path, { throwIfNoEntry: false })?.isFile())
                continue;
            accessSync(path, constants.R_OK);
            return "Ask your agent to use " + name + " to try one task a newcomer should be able to finish and point out the first unclear step.";
        }
        catch {
            // An unreadable README is not a useful starting point.
        }
    }
    return "Choose one task you want this project to make easier. Ask your agent to try a small example and suggest the first improvement you can check.";
}
