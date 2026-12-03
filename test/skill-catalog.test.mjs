import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { HOOK_BY_SKILL, enforcementOf, lawOf, lawsOf, renderSkillCatalogHtml, summarize, toCatalogSkills, } from "../lib/skill-catalog.mjs";
import { normalizeTier, parseSkillFrontmatter } from "../lib/skill-tiers.mjs";
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
describe("skill-catalog — lawOf", () => {
    it("lifts a single Law tag", () => {
        assert.equal(lawOf("Runs the project's checks. Guidance for Law 4 (Verify Before Reporting)."), "4");
    });
    it("lifts a combined Law tag", () => {
        assert.equal(lawOf("Guidance for Law 3 + 4 of the 7 Laws."), "3 + 4");
        assert.equal(lawOf("Guidance for Law 1 (A), Law 3 (B) and Law 4 (C)."), "1 + 3 + 4");
        assert.equal(lawOf("Law 3 (A) and Law 4 (B)"), "3 + 4");
        assert.equal(lawOf("Law 1 (A) and Law 7 (B)"), "1 + 7");
        assert.deepEqual(lawsOf("Guidance for Law 4 (C), Law 1 (A) and Law 4 (C) again."), ["1", "4"]);
        assert.deepEqual(lawsOf("Guidance for Law 3 + 4 of the 7 Laws."), ["3", "4"]);
        assert.deepEqual(lawsOf("Guidance for all 7 Laws as a standing stance."), ["all"]);
        assert.deepEqual(lawsOf("Law activator: routes tasks."), ["activator"]);
        assert.deepEqual(lawsOf("Just a description."), []);
        assert.deepEqual(lawsOf(undefined), []);
    });
    it("recognizes the all-7 and activator forms", () => {
        assert.equal(lawOf("Guidance for all 7 Laws as a standing stance."), "all 7");
        assert.equal(lawOf("Law activator — routes tasks."), "activator");
    });
    it("reads the numbered Law of a tag sentence when the description says 'all 7 Laws' somewhere else", () => {
        // "Guidance for Law N (name)" is the tag CONTRIBUTING.md asks for. "Enforces Law N" is the older opening.
        const scored = "Has the agent score the transcript against all 7 Laws. Use when a run is over. Guidance for Law 5 (Reflect After Every Session).";
        assert.deepEqual(lawsOf(scored), ["5"]);
        assert.equal(lawOf(scored), "5");
        assert.deepEqual(lawsOf("Guidance for Law 5 (Reflect After Every Session). Has the agent score the transcript against all 7 Laws."), ["5"]);
        assert.deepEqual(lawsOf("Scores a run against all 7 Laws. Enforces Law 4 through hooks/x.mjs."), ["4"]);
        assert.deepEqual(lawsOf("Checks a plan against all 7 Laws. Guidance for Law 2 (Plan Is Sacred) and Law 4 (Verify Before Reporting)."), ["2", "4"]);
    });
    it("keeps 'all 7 Laws' as the tag when the tag sentence names it, or when no tag sentence names a numbered Law", () => {
        assert.deepEqual(lawsOf("Guidance for all 7 Laws, from Law 1 (Research Before Executing) to Law 7 (Learn From Every Session)."), ["all"]);
        assert.deepEqual(lawsOf("Guidance for all 7 Laws. Enforces Law 4 through hooks/x.mjs."), ["all"]);
        assert.deepEqual(lawsOf("Orchestrator for all 7 Laws of AI Agent Discipline."), ["all"]);
        // A numbered Law that no tag sentence opens with does not outrank the phrase.
        assert.deepEqual(lawsOf("Scores a run against all 7 Laws and covers Law 5."), ["all"]);
    });
    it("returns undefined when no Law tag is present", () => {
        assert.equal(lawOf("Just a description."), undefined);
        assert.equal(lawOf(undefined), undefined);
    });
});
describe("skill-catalog — enforcementOf", () => {
    it("reports hook when the skill has a mapped hook", () => {
        const r = enforcementOf("gateguard", new Set());
        assert.equal(r.enforcement, "hook");
        assert.equal(r.hookFile, "gateguard.mjs");
    });
    it("prefers the hook over a same-named command", () => {
        assert.equal(enforcementOf("gateguard", new Set(["gateguard"])).enforcement, "hook");
    });
    it("reports command when only a slash command exists", () => {
        const r = enforcementOf("audit", new Set(["audit"]));
        assert.equal(r.enforcement, "command");
        assert.equal(r.hookFile, undefined);
    });
    it("fails closed to prose for an unmapped, uncommanded skill", () => {
        assert.equal(enforcementOf("some-future-skill", new Set()).enforcement, "prose");
    });
    it("never invents a hook for a skill missing from HOOK_BY_SKILL", () => {
        assert.equal(HOOK_BY_SKILL["some-future-skill"], undefined);
        assert.notEqual(enforcementOf("some-future-skill", new Set(["some-future-skill"])).enforcement, "hook");
    });
    it("maps every HOOK_BY_SKILL entry to a hook file that actually ships", () => {
        for (const [skill, file] of Object.entries(HOOK_BY_SKILL)) {
            const path = join(REPO_ROOT, "hooks", file);
            assert.doesNotThrow(() => readFileSync(path), `HOOK_BY_SKILL["${skill}"] points at hooks/${file}, which does not exist`);
        }
    });
});
describe("skill-catalog — summarize", () => {
    // Older descriptions still open with "Enforces Law N"; the catalog strips that form too.
    it("strips an Enforces preamble at the start", () => {
        assert.equal(summarize("Enforces Law 1 (Research Before Executing) of the 7 Laws of AI Agent Discipline. Searches the log first."), "Searches the log first.");
    });
    it("strips a Guidance sentence at the start, at the end, and between two sentences", () => {
        assert.equal(summarize("Guidance for Law 2 (Plan Is Sacred) of the 7 Laws of AI Agent Discipline. Sets a target first."), "Sets a target first.");
        assert.equal(summarize("Sets a target first. Use when a plan looks too cautious. Guidance for Law 2 (Plan Is Sacred)."), "Sets a target first. Use when a plan looks too cautious.");
        assert.equal(summarize("Checks the worktree. Guidance for Law 4 (Verify Before Reporting): a check the agent runs itself, with no hook behind it."), "Checks the worktree.");
        assert.equal(summarize("Runs the checks. Guidance for Law 4 (Verify Before Reporting): the agent runs it because it read it. The one hook behind it is hooks/typecheck-stop.mjs, off by default."), "Runs the checks. The one hook behind it is hooks/typecheck-stop.mjs, off by default.");
        assert.equal(summarize("Guidance for Law 1 (Research Before Executing), Law 3 (One Thing at a Time) and Law 4 (Verify Before Reporting). Takes one fix to a pull request."), "Takes one fix to a pull request.");
    });
    it("leaves an untagged description alone, and a sentence that only mentions a Law", () => {
        assert.equal(summarize("Searches the log first."), "Searches the log first.");
        assert.equal(summarize("Searches the log first. Law activator for the 7 Laws: guidance only."), "Searches the log first. Law activator for the 7 Laws: guidance only.");
        assert.equal(summarize("Runs the checks Law 4 asks for. Prints a report."), "Runs the checks Law 4 asks for. Prints a report.");
    });
    it("returns empty string for a missing description", () => {
        assert.equal(summarize(undefined), "");
    });
});
describe("skill-catalog — renderSkillCatalogHtml", () => {
    const fixture = [
        { name: "continuous-improvement", tier: "core", description: "The 7 Laws.", enforcement: "prose" },
        {
            name: "gateguard",
            tier: "1",
            description: "Guidance for Law 1 (Research Before Executing). Describes the edit gate.",
            enforcement: "hook",
            hookFile: "gateguard.mjs",
            law: "1",
        },
        {
            name: "audit",
            tier: "2",
            description: "Reviews a change. Guidance for Law 4 (Verify Before Reporting).",
            enforcement: "command",
            law: "4",
        },
    ];
    it("renders a complete standalone document", () => {
        const out = renderSkillCatalogHtml(fixture);
        assert.match(out, /^<!doctype html>/);
        assert.match(out, /<\/html>\n$/);
        assert.match(out, /<meta name="viewport"/);
    });
    it("carries the generated-file banner so nobody hand-edits it", () => {
        assert.match(renderSkillCatalogHtml(fixture), /GENERATED by npm run build/);
    });
    it("renders one badge per skill with the hook file named", () => {
        const out = renderSkillCatalogHtml(fixture);
        assert.match(out, /<span class="badge hook"[^>]*>hook<\/span>/);
        assert.match(out, /<span class="hookfile">hooks\/gateguard\.mjs<\/span>/);
        assert.match(out, /<span class="badge command"[^>]*>command<\/span>/);
        assert.match(out, /<span class="badge prose"[^>]*>prose<\/span>/);
    });
    it("counts each enforcement class in the summary line", () => {
        assert.match(renderSkillCatalogHtml(fixture), /1 are enforced by a hook, 1 by a slash command, and 1 by model-side/);
    });
    it("groups by tier and omits tiers with no skills", () => {
        const out = renderSkillCatalogHtml(fixture);
        assert.match(out, /<h2>Core \(1\)<\/h2>/);
        assert.match(out, /<h2>Tier 1 — beginner \(1\)<\/h2>/);
        assert.ok(!out.includes("Always bundled"), "companion section should be absent when no companions");
    });
    it("escapes HTML in skill descriptions", () => {
        const out = renderSkillCatalogHtml([
            { name: "x", tier: "2", description: "Uses <script> & \"quotes\".", enforcement: "prose" },
        ]);
        assert.ok(out.includes("&lt;script&gt; &amp; &quot;quotes&quot;"));
        assert.ok(!out.includes("<script>"), "raw script tag must not survive escaping");
    });
    it("renders an em dash when a skill carries no Law tag", () => {
        const out = renderSkillCatalogHtml([{ name: "x", tier: "2", enforcement: "prose" }]);
        assert.match(out, /<td class="law">—<\/td>/);
    });
});
describe("skill-catalog — generated docs/skill-catalog.html", () => {
    const html = readFileSync(join(REPO_ROOT, "docs", "skill-catalog.html"), "utf8");
    it("is in sync with the renderer's document shape", () => {
        assert.match(html, /^<!doctype html>/);
        assert.match(html, /GENERATED by npm run build/);
    });
    it("marks gateguard as hook-enforced", () => {
        assert.match(html, /gateguard<\/td><td class="law">1<\/td><td><span class="badge hook"/);
    });
});
describe("skill-catalog: toCatalogSkills", () => {
    it("adds the enforcement, the hook file and the Law tag to each skill, and keeps the order and the fields given", () => {
        const skills = [
            { name: "continuous-improvement", tier: "core", description: "The 7 Laws." },
            { name: "gateguard", tier: "1", description: "Describes the edit gate. Guidance for Law 1 (Research Before Executing)." },
            { name: "audit", tier: "2", description: "Reviews a change. Guidance for Law 3 (A) and Law 4 (B)." },
            { name: "some-future-skill", tier: "2", description: "Guidance for all 7 Laws." },
            { name: "bare", tier: "unknown" },
        ];
        assert.deepEqual(toCatalogSkills(skills, new Set(["audit", "gateguard", "unrelated"])), [
            { name: "continuous-improvement", tier: "core", description: "The 7 Laws.", enforcement: "prose", law: undefined },
            {
                name: "gateguard",
                tier: "1",
                description: "Describes the edit gate. Guidance for Law 1 (Research Before Executing).",
                enforcement: "hook",
                hookFile: "gateguard.mjs",
                law: "1",
            },
            { name: "audit", tier: "2", description: "Reviews a change. Guidance for Law 3 (A) and Law 4 (B).", enforcement: "command", law: "3 + 4" },
            { name: "some-future-skill", tier: "2", description: "Guidance for all 7 Laws.", enforcement: "prose", law: "all 7" },
            { name: "bare", tier: "unknown", enforcement: "prose", law: undefined },
        ]);
    });
    it("gives the live skills the enforcement and the Law the committed catalog page prints", () => {
        // The rows of docs/skill-catalog.html, which the build wrote before this function existed
        // and writes through it now: name, Law cell and badge of every skill.
        const html = readFileSync(join(REPO_ROOT, "docs", "skill-catalog.html"), "utf8");
        const printed = [...html.matchAll(/<td class="name">([^<]+)<\/td><td class="law">([^<]+)<\/td><td><span class="badge (hook|command|prose)"/g)].map((match) => ({ name: match[1], law: match[2], enforcement: match[3] }));
        const skillFiles = readdirSync(join(REPO_ROOT, "skills")).filter((file) => file.endsWith(".md") && file !== "README.md");
        assert.equal(printed.length, skillFiles.length + 1, "the page has one row per skill file plus the core skill");
        const metas = [
            { name: "continuous-improvement", tier: "core", description: parseSkillFrontmatter(readFileSync(join(REPO_ROOT, "SKILL.md"), "utf8")).description },
            ...skillFiles.map((file) => {
                const front = parseSkillFrontmatter(readFileSync(join(REPO_ROOT, "skills", file), "utf8"));
                return { name: file.slice(0, -".md".length), tier: normalizeTier(front.tier), description: front.description };
            }),
        ];
        const commandNames = new Set(readdirSync(join(REPO_ROOT, "commands"))
            .filter((file) => file.endsWith(".md") && file !== "README.md")
            .map((file) => file.slice(0, -".md".length)));
        const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
        // U+2014 is what the page prints in the Law cell of a skill with no Law tag.
        const NO_LAW = String.fromCharCode(0x2014);
        assert.deepEqual(toCatalogSkills(metas, commandNames)
            .map((skill) => ({ name: skill.name, law: skill.law ?? NO_LAW, enforcement: skill.enforcement }))
            .sort(byName), printed.sort(byName));
    });
});
