import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
// The same published skills reach standalone and marketplace installations.
const skills = [
    {
        name: "wild-risa-balance",
        checks: [
            ["routine steps continue without a menu", /Continue routine, reversible work/i],
            ["a material change has a concrete trigger", /change the outcome, scope, cost or risk/i],
            ["offer three viable alternatives", /three concise, viable options/i],
            ["recommend exactly one", /Mark exactly one .*recommended/i],
            ["tie the reason to the user's goal", /one sentence explaining why/i],
            ["avoid padding when only clarification is needed", /Never invent a third option/i],
            ["honor a selection", /only the selected direction/i],
            ["keep the broader format opt-in", /explicitly asks for a broad WILD\/RISA portfolio/i],
            ["avoid routine end-of-task prompts", /finish without another menu/i],
        ],
    },
    {
        name: "proceed-with-the-recommendation",
        checks: [
            ["recognize selection by number or label", /number or label/i],
            ["execute only the selected branch", /only the selected direction/i],
            ["distinguish an ambiguous yes", /bare .yes. with no clear referent/i],
            ["respect a uniquely recommended choice", /the recommended one/i],
            ["walk a genuinely approved checklist", /approved additive checklist/i],
            ["preserve required permissions", /permission.*still applies/i],
            ["avoid an automatic closing choice", /finish without another menu/i],
        ],
    },
];
for (const skill of skills) {
    for (const path of [`skills/${skill.name}.md`, `plugins/continuous-improvement/skills/${skill.name}/SKILL.md`]) {
        describe(path, () => {
            const content = readFileSync(join(REPO_ROOT, path), "utf8");
            for (const [label, pattern] of skill.checks) {
                it(label, () => {
                    assert.match(content, pattern);
                    if (label === "offer three viable alternatives") {
                        const decision = content.split("## Optional portfolio brainstorming")[0];
                        const options = [...decision.matchAll(/^([1-9])\. (.+)$/gm)];
                        assert.deepEqual(options.map((option) => option[1]), ["1", "2", "3"]);
                        assert.equal(options.filter((option) => /\(recommended\)/i.test(option[2])).length, 1);
                    }
                });
            }
        });
    }
}
