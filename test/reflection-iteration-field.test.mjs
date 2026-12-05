import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const NEXT_ACTION = "Next action (if needed):";
const MIRRORS = [
    { path: "SKILL.md", section: "Law 5 reflection block" },
    {
        path: "commands/continuous-improvement.md",
        section: "Step 1 reflection template",
    },
    {
        path: "plugins/continuous-improvement/skills/continuous-improvement/SKILL.md",
        section: "Law 5 reflection block (plugin mirror)",
    },
    {
        path: "plugins/continuous-improvement/commands/continuous-improvement.md",
        section: "Step 1 reflection template (plugin mirror)",
    },
    {
        path: "skills/proceed-with-the-recommendation.md",
        section: "Phase 6 reflection block",
    },
];
describe("Reflection follows the state of the user's task", () => {
    for (const mirror of MIRRORS) {
        const content = readFileSync(join(REPO_ROOT, mirror.path), "utf8");
        describe(mirror.path, () => {
            it(`offers one optional next action in ${mirror.section}`, () => {
                assert.ok(content.includes(NEXT_ACTION), mirror.path);
            });
            it("lets a completed goal end without another task", () => {
                const start = content.indexOf(NEXT_ACTION);
                assert.ok(start >= 0, mirror.path);
                const reflection = content.slice(start).split("\n## ", 1)[0];
                assert.match(reflection, /goal is met[^.]{0,120}(?:stop|finish|omit)/i);
            });
            it("does not require a ranked list or placeholder tasks", () => {
                assert.doesNotMatch(content, /Next best recommendations \(ranked, top 3\)|None — goal met from this angle/i);
            });
        });
    }
    it("reserves alternatives for an open decision across the skill, routing fallback and completed example", () => {
        const skill = readFileSync(join(REPO_ROOT, "SKILL.md"), "utf8");
        const planning = skill.slice(skill.indexOf("## Law 2"), skill.indexOf("## Law 3"));
        assert.match(planning, /choose at meaningful decisions/i);
        assert.match(planning, /steer at milestones/i);
        assert.match(planning, /goal and success check/i);
        assert.match(planning, /independently between milestones/i);
        assert.match(skill.slice(skill.indexOf(NEXT_ACTION), skill.indexOf("## Law 6")), /meaningful choice.*Law 2/i);
        const routes = JSON.parse(readFileSync(join(REPO_ROOT, "scripts/route-recommendation.routes.json"), "utf8"));
        const retro = routes.rows.find(row => row.name === "Multi-session retrospective across a sprint");
        assert.match(retro?.fallback ?? "", /If the goal is met, finish with the evidence/);
        const example = readFileSync(join(REPO_ROOT, "examples/03-refactor.md"), "utf8");
        assert.doesNotMatch(example, /Next best recommendations|None — goal met/);
    });
});
