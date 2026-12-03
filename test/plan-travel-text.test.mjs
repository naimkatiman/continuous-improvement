// plan-travel-text.test.mts — what the commands, skills and templates say
// about a plan that travels with its branch
// (docs/plans/2026-12-03-plan-travels-with-branch.md).
//
// These are instructions an agent reads, and nothing checks that the agent
// follows them. The tests pin that each file says where the files go, with the
// folder name the code uses (lib/plan-paths.mjs), and that the rule on what is
// never written is stated wherever a file is written.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { PLANS_DIR, PLAN_FILES } from "../lib/plan-paths.mjs";
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (file) => readFileSync(join(ROOT, file), "utf8");
/** The folder as the docs write it, built from the constant the code uses. */
const FOLDER = `${PLANS_DIR}/<branch>/`;
const NEVER_WRITTEN = [/secret, token, password, key or environment value/i, /customer or personal data/i, /full command output/i];
describe("plan travel: the never-written rule", () => {
    const files = [
        "commands/planning-with-files.md",
        "commands/handoff.md",
        "skills/handoff.md",
        "templates/planning-with-files/task_plan.md",
        "templates/planning-with-files/findings.md",
        "templates/planning-with-files/progress.md",
    ];
    for (const file of files) {
        it(`${file} says what is never written to a planning file`, () => {
            const text = read(file);
            for (const pattern of NEVER_WRITTEN)
                assert.match(text, pattern, `${file} lacks ${pattern}`);
        });
    }
});
describe("plan travel: /planning-with-files", () => {
    const text = read("commands/planning-with-files.md");
    it("names the folder of the branch with the name the code uses", () => {
        assert.ok(text.includes(FOLDER), `no ${FOLDER}`);
    });
    it("says the root is used with no repository, on a detached HEAD, and with the switch off", () => {
        assert.match(text, /CI_PLAN_TRAVEL=off/);
        assert.match(text, /detached HEAD/);
    });
    it("says to include the files when the work is committed, and asks for no commit of its own", () => {
        assert.match(text, /you commit the work, include them in that commit/);
        assert.match(text, /asks for no commit of its own/);
    });
    it("leaves the commit and the removal to the user where the project's rules or the user say the agent does not commit", () => {
        assert.match(text, /rules or the user say the agent does not commit/);
        assert.match(text, /leave the commit and the later removal to the user/);
        assert.match(text, /leave its removal to the user/);
    });
    it("sends the agent to the folder the tools print, and gives a way in when no folder matches the branch", () => {
        assert.match(text, /use the folder it prints/);
        assert.match(text, /holds exactly one folder, read that one and say so/);
    });
    it("says the folder is removed before the merge, and that a folder left on the default branch is not read", () => {
        assert.match(text, /last commit before it merges/);
        assert.match(text, /left over/);
    });
    it("reads the handoff note when a branch is picked up", () => {
        assert.ok(text.includes(PLAN_FILES.handoff));
        assert.match(text, /picked up from someone else/);
    });
});
describe("plan travel: /handoff", () => {
    for (const file of ["commands/handoff.md", "skills/handoff.md"]) {
        it(`${file} writes the note to the folder of the branch when it exists or with --repo, and to a mktemp path otherwise`, () => {
            const text = read(file);
            assert.ok(text.includes(`${FOLDER}${PLAN_FILES.handoff}`), `no ${FOLDER}${PLAN_FILES.handoff}`);
            assert.match(text, /--repo/);
            assert.match(text, /mktemp/);
        });
    }
    it("the skill no longer claims to be the upstream skill verbatim, and says what differs", () => {
        const text = read("skills/handoff.md");
        assert.doesNotMatch(text, /verbatim in behavior/i);
        assert.match(text, /differs from the upstream skill/i);
    });
});
describe("plan travel: the readers and the pickup", () => {
    it("/goal-check lists the plan of the branch first in its resolution order", () => {
        const text = read("commands/goal-check.md");
        const line = text.split(/\r?\n/).find((candidate) => candidate.startsWith("Goal source resolution order"));
        assert.ok(line, "no resolution order line");
        const branch = line.indexOf(`${FOLDER}${PLAN_FILES.taskPlan}`);
        const root = line.indexOf("in the project root");
        assert.ok(branch >= 0 && root > branch, line);
    });
    it("the core skill names the folder and the pickup of someone else's branch", () => {
        const text = read("SKILL.md");
        assert.ok(text.includes(FOLDER), `no ${FOLDER}`);
        assert.match(text, /picked up from someone else/);
    });
    it("the reconcile skill activates on a branch picked up from someone else", () => {
        assert.match(read("skills/reconcile.md"), /picked up from someone else/);
    });
    it("the ship skill names the removal of the folder before the merge", () => {
        const line = read("skills/ship.md").split(/\r?\n/).find((candidate) => candidate.includes(FOLDER) && /remove/i.test(candidate));
        assert.ok(line, `no line of skills/ship.md says to remove ${FOLDER}`);
        assert.match(line, /pull request/i);
    });
});
