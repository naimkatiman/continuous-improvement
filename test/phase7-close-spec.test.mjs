import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const MIRRORS = [
    {
        path: "skills/proceed-with-the-recommendation.md",
        label: "source skill",
    },
    {
        path: "plugins/continuous-improvement/skills/proceed-with-the-recommendation/SKILL.md",
        label: "plugin mirror",
    },
];
for (const mirror of MIRRORS) {
    describe(`completion guidance in ${mirror.label}`, () => {
        const skill = readFileSync(join(REPO_ROOT, mirror.path), "utf8");
        const phase = /## Phase 7: End-of-Run Summary[^\n]*\n([\s\S]*?)(?=\n## )/.exec(skill)?.[1] ?? "";
        const checks = [
            ["start with a verified outcome", /verified outcome/i],
            ["report the actual check", /check.*result/i],
            ["keep a routine close concise", /one or two sentences/i],
            ["only surface a decision if it changes the outcome", /remaining choice would change the outcome/i],
            ["complete a resolved task without a menu", /finish without another menu/i],
            ["handle genuine missing facts directly", /missing fact/i],
            ["keep permissions explicit", /required permission/i],
            ["leave formatting to the task", /format that fits the task/i],
            ["mark exactly one recommendation", /exactly one.*recommended/i],
            ["explain the recommendation", /explain why/i],
            ["reserve wider brainstorming for requests", /explicitly requested.*portfolio/i],
            ["separate alternatives from an approved checklist", /alternatives.*checklist/i],
        ];
        for (const [name, pattern] of checks)
            it(name, () => assert.match(phase, pattern));
    });
}
