import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
// A portfolio is a requested brainstorming aid. Sample sizes must never become requirements.
for (const file of ["skills/wild-risa-balance.md", "plugins/continuous-improvement/skills/wild-risa-balance/SKILL.md"]) {
    describe(file, () => {
        const skill = readFileSync(join(REPO_ROOT, file), "utf8");
        it("requires an explicit request for broad brainstorming", () => {
            assert.match(skill, /explicitly asks for a broad WILD\/RISA portfolio/i);
        });
        it("does not prescribe a portfolio size", () => {
            assert.match(skill, /no fixed (?:list |portfolio )?size/i);
            assert.doesNotMatch(skill, /exactly 2|at least 5|7 items minimum|2 of 2|of ≥5/i);
        });
    });
}
