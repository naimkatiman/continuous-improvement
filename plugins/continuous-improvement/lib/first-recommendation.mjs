import { accessSync, constants, lstatSync } from "node:fs";
import { join } from "node:path";
import { starterCheck } from "./starter-check.mjs";
export const FIRST_REPLY_GUIDANCE = "In the first conversation after setup, if the user greets you or asks where to start, " +
    "inspect the project briefly and recommend one attainable improvement. Say what you noticed, " +
    "why it matters and how to tell whether it worked. If the user gives you a specific task, " +
    "start with that task and include a suggestion only when it helps. Skip repeat introductions.";
// The line Claude Code itself shows the user at the start of a project's first
// session on the plugin (--offer-setup in hooks/session.mjs). The model is not
// asked to say it. The command is commands/setup.md.
export const SETUP_NOTICE = "continuous-improvement is on for this project. To check it is working and set it up, type /continuous-improvement:setup";
export const ONGOING_SKILL_GUIDANCE = "When the task or stage changes, choose at most one skill available in this chat that would help. " +
    "For example, grill-me can clarify an unresolved decision, verification-loop can check a finished change, " +
    "and handoff can prepare work for the next session. Briefly name the skill and its benefit once when useful. " +
    "Use it within the user's request and its invocation rules. Leave user-invoked skills to the user. " +
    "If no matching skill is available, use the approach in plain language. Answer routine questions directly. " +
    "Honor ‘skip skill tips’ for this chat until the user asks for guidance again.";
const drive = "Ambition: start with the outcome the user wants. Drive: handle routine work independently, " +
    "try reversible ideas within scope, and check what worked. Honor choices the user has already made or delegated. ";
const decisions = "Choose at meaningful decisions: When an open choice would change the outcome, ask the user. ";
const milestones = "Steer at milestones: agree on the goal and success check up front, then work independently between milestones. " +
    "Bring the user back in when a milestone needs a decision. Continue through milestones that need no decision. ";
const choice = "When asking the user to choose, offer three concise, viable options when available. If fewer options are viable, use only those. " +
    "Recommend exactly one and explain why in one sentence. Pause the work that depends on the choice. " +
    "When the user chooses, carry out only the selected option. Ask for missing facts or required permissions directly. " +
    "Pausing skill tips still leaves the user in control of these decisions.";
export const STEERING_GUIDANCE = { decisions: drive + decisions + choice, milestones: drive + milestones + choice };
// A session hook can run alongside project instructions for either mode.
export const DECISION_GUIDANCE = drive + "Follow the user's latest direction, then the project steering preference. " +
    "Default mode: " + decisions + milestones + choice;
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
