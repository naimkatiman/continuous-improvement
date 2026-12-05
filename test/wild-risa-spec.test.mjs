import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
for (const file of ["skills/wild-risa-balance.md", "plugins/continuous-improvement/skills/wild-risa-balance/SKILL.md"]) {
    describe(file, () => {
        const skill = readFileSync(join(REPO_ROOT, file), "utf8");
        const portfolio = skill.split("## Optional portfolio brainstorming")[1] ?? "";
        const example = /## Example\n([\s\S]*?)(?:\n## |$)/.exec(portfolio)?.[1] ?? "";
        it("offers the wider technique only when asked", () => assert.match(portfolio, /explicitly asks/i));
        it("keeps bold experiments available", () => assert.match(portfolio, /WILD pilot/i));
        it("keeps practical baseline ideas available", () => assert.match(portfolio, /RISA baseline/i));
        it("lets the user choose the scope", () => assert.match(portfolio, /no fixed (?:list |portfolio )?size/i));
        it("leaves execution to the user's selection", () => assert.match(portfolio, /Never auto-trigger/i));
        it("preserves the execution handoff", () => assert.match(portfolio, /proceed-with-the-recommendation/));
        it("illustrates both kinds of ideas", () => {
            assert.match(example, /WILD pilot/i);
            assert.match(example, /RISA baseline/i);
        });
        it("gives the example ideas unique consecutive numbers", () => {
            const labels = [...example.matchAll(/^(\d+)\. /gm)].map((m) => Number(m[1]));
            assert.ok(labels.length > 1);
            assert.deepEqual(labels, labels.map((_, i) => i + 1));
        });
    });
}
