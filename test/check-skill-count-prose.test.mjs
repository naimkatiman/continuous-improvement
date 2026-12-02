import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkProseSurfaces, deriveCounts, expectedFor, fixProseSurfaces, ordinal, } from "../bin/check-skill-count-prose.mjs";
import { rewritePin } from "../lib/count-pins.mjs";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
const CHECKER = join(REPO_ROOT, "bin", "check-skill-count-prose.mjs");
// A repo whose skills/ frontmatter drives the derived counts.
function setupSkillRepo(tiers) {
    const root = mkdtempSync(join(tmpdir(), "skill-count-prose-"));
    writeFileSync(join(root, "SKILL.md"), `---\nname: continuous-improvement\ntier: core\n---\n# core\n`);
    mkdirSync(join(root, "skills"), { recursive: true });
    for (const [name, tier] of Object.entries(tiers)) {
        writeFileSync(join(root, "skills", `${name}.md`), `---\nname: ${name}\ntier: "${tier}"\n---\n# ${name}\n`);
    }
    return root;
}
// A repo holding only the prose surface files (counts passed in explicitly).
function setupDocsRepo(files) {
    const root = mkdtempSync(join(tmpdir(), "skill-count-prose-docs-"));
    for (const [rel, content] of Object.entries(files)) {
        const full = join(root, rel);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, content);
    }
    return root;
}
const COUNTS = {
    core: 1,
    featured: 1,
    tier1: 6,
    tier2: 15,
    companion: 3,
    unknown: 0,
    total: 26,
    next: 27,
};
// All-correct prose for COUNTS. Each value is the minimum string its surface
// must contain to pass.
function goodDocs() {
    return {
        "README.md": "The plugin ships 26 skills — 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled. Adding a 27th skill.",
        "docs/skills.md": "# the full 26-skill catalog\n1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled = 26 skills. how to add a 27th skill.",
        "docs/skill-use-cases.md": "ships 26 skills (1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled companions).",
        "CONTRIBUTING.md": 'The "26 skills" count appears in both.',
        "docs/using-this-plugin.md": "the full 26-skill catalog with per-skill descriptions.",
    };
}
describe("check-skill-count-prose — deriveCounts", () => {
    // The default plugin's skills only: the optional plugin's are under extras/
    // and are not in this count.
    // The featured skill, proceed-with-the-recommendation, and the one
    // tier: companion skill, superpowers, are both there now, so the default
    // plugin has neither.
    it("derives 18 total / no featured / 6 tier-1 / 11 tier-2 / no companion / next 19 from the live repo", () => {
        const c = deriveCounts(REPO_ROOT);
        assert.equal(c.total, 18, `expected total 18, got ${c.total}`);
        assert.equal(c.core, 1);
        assert.equal(c.featured, 0);
        assert.equal(c.tier1, 6);
        assert.equal(c.tier2, 11);
        assert.equal(c.companion, 0);
        assert.equal(c.next, 19);
    });
    it("derives the breakdown from frontmatter on a fixture", () => {
        const root = setupSkillRepo({ feat: "featured", a: "1", b: "2", c: "2", d: "companion" });
        try {
            const c = deriveCounts(root);
            // core (SKILL.md) + 1 featured + 1 tier-1 + 2 tier-2 + 1 companion = 6
            assert.equal(c.core, 1);
            assert.equal(c.featured, 1);
            assert.equal(c.tier1, 1);
            assert.equal(c.tier2, 2);
            assert.equal(c.companion, 1);
            assert.equal(c.total, 6);
            assert.equal(c.next, 7);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-skill-count-prose — ordinal", () => {
    it("renders English ordinals including the 11–13 exception", () => {
        assert.equal(ordinal(1), "1st");
        assert.equal(ordinal(2), "2nd");
        assert.equal(ordinal(3), "3rd");
        assert.equal(ordinal(4), "4th");
        assert.equal(ordinal(11), "11th");
        assert.equal(ordinal(12), "12th");
        assert.equal(ordinal(13), "13th");
        assert.equal(ordinal(21), "21st");
        assert.equal(ordinal(22), "22nd");
        assert.equal(ordinal(27), "27th");
    });
});
describe("check-skill-count-prose — checkProseSurfaces", () => {
    it("returns zero failures when every surface is current", () => {
        const root = setupDocsRepo(goodDocs());
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            assert.deepEqual(failures, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a stale total (25 skills) on the named surface", () => {
        const docs = goodDocs();
        docs["README.md"] = docs["README.md"].replace("26 skills", "25 skills");
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "README.md" && f.check === "total-skills");
            assert.ok(hit, "expected a total-skills failure on README.md");
            assert.equal(hit?.reason, "stale");
            assert.match(hit?.expected ?? "", /26 skills/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a stale tier-2 breakdown number", () => {
        const docs = goodDocs();
        docs["docs/skills.md"] = docs["docs/skills.md"].replace("15 tier-2", "14 tier-2");
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "docs/skills.md" && f.check === "breakdown");
            assert.ok(hit, "expected a breakdown failure on docs/skills.md");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a stale ordinal (26th instead of 27th)", () => {
        const docs = goodDocs();
        docs["README.md"] = docs["README.md"].replace("27th skill", "26th skill");
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "README.md" && f.check === "next-ordinal");
            assert.ok(hit, "expected a next-ordinal failure on README.md");
            assert.match(hit?.expected ?? "", /27th skill/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("reports a missing surface file as target-missing, not a crash", () => {
        const docs = goodDocs();
        delete docs["CONTRIBUTING.md"];
        const root = setupDocsRepo(docs);
        try {
            const failures = checkProseSurfaces(root, COUNTS);
            const hit = failures.find((f) => f.file === "CONTRIBUTING.md");
            assert.ok(hit, "expected a failure for the missing CONTRIBUTING.md");
            assert.equal(hit?.reason, "target-missing");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("passes on the live repo (counts derived from frontmatter)", () => {
        const failures = checkProseSurfaces(REPO_ROOT);
        assert.deepEqual(failures, [], `live repo prose drift: ${JSON.stringify(failures, null, 2)}`);
    });
});
describe("check-skill-count-prose — CLI", () => {
    it("exits 0 on the live repo", () => {
        const out = execFileSync("node", [CHECKER, REPO_ROOT], { encoding: "utf8" });
        assert.match(out, /OK skill-count-prose:/);
    });
    it("exits 1 and names the stale surface on a drifted fixture", () => {
        const root = setupSkillRepo({ feat: "featured", a: "1", b: "2", c: "companion" });
        // core + featured + 1 tier-1 + 1 tier-2 + 1 companion = 5, next = 6
        writeFileSync(join(root, "README.md"), "ships 99 skills — 1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled. Adding a 6th skill.");
        mkdirSync(join(root, "docs"), { recursive: true });
        writeFileSync(join(root, "docs", "skills.md"), "# the full 5-skill catalog\n1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled = 5 skills. how to add a 6th skill.");
        writeFileSync(join(root, "docs", "skill-use-cases.md"), "ships 5 skills (1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled companions).");
        writeFileSync(join(root, "CONTRIBUTING.md"), 'The "5 skills" count.');
        writeFileSync(join(root, "docs", "using-this-plugin.md"), "the full 5-skill catalog.");
        try {
            let exited = false;
            try {
                execFileSync("node", [CHECKER, root], { encoding: "utf8" });
            }
            catch (err) {
                exited = true;
                const e = err;
                assert.equal(e.status, 1, `expected exit 1, got ${e.status}`);
                assert.match(e.stderr ?? "", /FAIL skill-count-prose:/);
                assert.match(e.stderr ?? "", /README\.md/);
                assert.match((e.stderr ?? "").trimEnd(), /npm run fix:counts$/, "a failure ends by naming the fix command");
            }
            assert.ok(exited, "CLI should have exited non-zero on the drifted README");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
function readDocs(root, files) {
    const out = {};
    for (const f of files)
        out[f] = readFileSync(join(root, f), "utf8");
    return out;
}
// goodDocs() as it read one skill ago: 25 skills, 14 tier-2, the next is the 26th.
function staleDocs() {
    const docs = goodDocs();
    for (const file of Object.keys(docs)) {
        docs[file] = docs[file]
            .replaceAll("26 skills", "25 skills")
            .replaceAll("26-skill catalog", "25-skill catalog")
            .replaceAll("15 tier-2", "14 tier-2")
            .replaceAll("27th skill", "26th skill");
    }
    return docs;
}
describe("count-pins — rewritePin", () => {
    const BUNDLED = /(?<!\d)\d+ bundled skills/g;
    it("rewrites the one stale value, every place it appears", () => {
        const got = rewritePin("Ships 28 bundled skills. Yes, 28 bundled skills.", "29 bundled skills", BUNDLED);
        assert.equal(got.content, "Ships 29 bundled skills. Yes, 29 bundled skills.");
        assert.equal(got.from, "28 bundled skills");
        assert.equal(got.places, 2);
    });
    it("changes nothing when two different stale values match", () => {
        const text = "Was 13 bundled skills, then 20 bundled skills.";
        const got = rewritePin(text, "29 bundled skills", BUNDLED);
        assert.equal(got.content, text);
        assert.equal(got.from, null);
        assert.equal(got.places, 0);
    });
    it("changes nothing when no candidate matches", () => {
        const text = "Ships 28 skills in a bundle.";
        assert.equal(rewritePin(text, "29 bundled skills", BUNDLED).content, text);
    });
    it("rewrites only the candidates the filter accepts", () => {
        const got = rewritePin("25 skills ship. 9 skills are the minimum set.", "26 skills", /(?<![\w.-])\d+ skills\b/g, (match) => Number.parseInt(match, 10) === 25);
        assert.equal(got.content, "26 skills ship. 9 skills are the minimum set.");
        assert.equal(got.places, 1);
    });
});
describe("check-skill-count-prose — fixProseSurfaces", () => {
    it("rewrites every stale claim to the derived count, and the check then passes", () => {
        const root = setupDocsRepo(staleDocs());
        try {
            const result = fixProseSurfaces(root, COUNTS);
            assert.deepEqual(result.remaining, []);
            assert.deepEqual(readDocs(root, Object.keys(goodDocs())), goodDocs());
            assert.deepEqual(checkProseSurfaces(root, COUNTS), []);
            assert.ok(result.fixes.some((f) => f.file === "README.md" && f.from === "25 skills" && f.to === "26 skills"), `expected a README.md total-skills fix, got ${JSON.stringify(result.fixes)}`);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a tree whose counts are right untouched", () => {
        const root = setupDocsRepo(goodDocs());
        try {
            const result = fixProseSurfaces(root, COUNTS);
            assert.deepEqual(result.fixes, []);
            assert.deepEqual(result.remaining, []);
            assert.deepEqual(readDocs(root, Object.keys(goodDocs())), goodDocs());
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("does not touch an unrelated number on the same line or elsewhere in the file", () => {
        const stale = "Ships 25 skills across 7 Laws with 30 slash commands: 1 core + 1 featured + 6 tier-1 + 14 tier-2 + 3 always-bundled. " +
            "These 9 skills are the minimum set, and the 1st skill to read is the core one. Adding a 26th skill takes 6 steps.\n" +
            "\nInstalls all 25 skills, 12 hooks and 3 skills from a companion.\n";
        const fixed = "Ships 26 skills across 7 Laws with 30 slash commands: 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled. " +
            "These 9 skills are the minimum set, and the 1st skill to read is the core one. Adding a 27th skill takes 6 steps.\n" +
            "\nInstalls all 26 skills, 12 hooks and 3 skills from a companion.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const surfaces = [
                { file: "README.md", checks: ["breakdown", "total-skills", "next-ordinal"] },
            ];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("does not rewrite a count inside an HTML tag, where it describes a captured picture", () => {
        const picture = '<p><img src="dry-run.svg" alt="The dry run lists the 25 skills it would write."></p>\n';
        const stale = picture + "The plugin ships **25 skills**: 1 core + 1 featured + 6 tier-1 + 14 tier-2 + 3 always-bundled.\n";
        const fixed = picture + "The plugin ships **26 skills**: 1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const surfaces = [{ file: "README.md", checks: ["breakdown", "total-skills"] }];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a bare 'N skills' alone when no tier breakdown or catalog title says which number is stale", () => {
        const text = "A pull request that touches 3 skills is three concerns.\n";
        const root = setupDocsRepo({ "CONTRIBUTING.md": text });
        try {
            const surfaces = [{ file: "CONTRIBUTING.md", checks: ["total-skills"] }];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.equal(readFileSync(join(root, "CONTRIBUTING.md"), "utf8"), text);
            assert.deepEqual(result.fixes, []);
            assert.equal(result.remaining.length, 1);
            assert.equal(result.remaining[0].file, "CONTRIBUTING.md");
            assert.equal(result.remaining[0].expected, "26 skills");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("uses the stale total another file states to fix a file that only says 'N skills'", () => {
        const root = setupDocsRepo({
            "docs/using-this-plugin.md": "the full 25-skill catalog with per-skill descriptions.\n",
            "CONTRIBUTING.md": 'The "25 skills" count. A pull request that touches 3 skills is three concerns.\n',
        });
        try {
            const surfaces = [
                { file: "CONTRIBUTING.md", checks: ["total-skills"] },
                { file: "docs/using-this-plugin.md", checks: ["total-catalog"] },
            ];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.deepEqual(result.remaining, []);
            assert.equal(readFileSync(join(root, "CONTRIBUTING.md"), "utf8"), 'The "26 skills" count. A pull request that touches 3 skills is three concerns.\n');
            assert.equal(readFileSync(join(root, "docs", "using-this-plugin.md"), "utf8"), "the full 26-skill catalog with per-skill descriptions.\n");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    // The next skill's ordinal, written with the right English suffix.
    const ORDINALS = [
        { next: 21, stale: "20th", want: "21st" },
        { next: 22, stale: "21st", want: "22nd" },
        { next: 23, stale: "22nd", want: "23rd" },
        { next: 29, stale: "28th", want: "29th" },
        { next: 30, stale: "29th", want: "30th" },
        { next: 31, stale: "30th", want: "31st" },
    ];
    for (const { next, stale, want } of ORDINALS) {
        it(`rewrites "${stale} skill" to "${want} skill" when the next skill is number ${next}`, () => {
            assert.equal(ordinal(next), want);
            const total = next - 1;
            const counts = { ...COUNTS, tier2: total - 11, total, next };
            const root = setupDocsRepo({
                "docs/skills.md": `# the full ${total - 1}-skill catalog\nHow to add a ${stale} skill in 6 steps.\n`,
            });
            try {
                const surfaces = [{ file: "docs/skills.md", checks: ["total-catalog", "next-ordinal"] }];
                const result = fixProseSurfaces(root, counts, surfaces);
                assert.deepEqual(result.remaining, []);
                assert.equal(readFileSync(join(root, "docs", "skills.md"), "utf8"), `# the full ${total}-skill catalog\nHow to add a ${want} skill in 6 steps.\n`);
            }
            finally {
                rmSync(root, { recursive: true, force: true });
            }
        });
    }
});
describe("check-skill-count-prose — a tier with no skills", () => {
    // No featured skill and no companion skill: 1 + 6 + 11 = 18.
    const THREE_TIERS = {
        core: 1,
        featured: 0,
        tier1: 6,
        tier2: 11,
        companion: 0,
        unknown: 0,
        total: 18,
        next: 19,
    };
    const BREAKDOWN_ONLY = [{ file: "README.md", checks: ["breakdown"] }];
    const README_CHECKS = [
        { file: "README.md", checks: ["breakdown", "total-skills", "next-ordinal"] },
    ];
    it("leaves a term whose count is zero out of the breakdown", () => {
        assert.equal(expectedFor("breakdown", THREE_TIERS), "1 core + 6 tier-1 + 11 tier-2");
    });
    it("keeps all five terms when no count is zero", () => {
        assert.equal(expectedFor("breakdown", COUNTS), "1 core + 1 featured + 6 tier-1 + 15 tier-2 + 3 always-bundled");
    });
    it("never expects an empty string, which every file contains", () => {
        const none = { core: 0, featured: 0, tier1: 0, tier2: 0, companion: 0, unknown: 0, total: 0, next: 1 };
        assert.equal(expectedFor("breakdown", none), "0 core");
    });
    it("passes a surface that states the shorter breakdown", () => {
        const root = setupDocsRepo({
            "README.md": "The plugin ships **18 skills**: 1 core + 6 tier-1 + 11 tier-2. Adding a 19th skill.\n",
        });
        try {
            assert.deepEqual(checkProseSurfaces(root, THREE_TIERS, README_CHECKS), []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a breakdown that still carries a term for a tier that has emptied", () => {
        // The expected string is the start of the stale one, so a substring test passes it.
        const root = setupDocsRepo({
            "README.md": "ships 18 skills: 1 core + 6 tier-1 + 11 tier-2 + 1 always-bundled companion.\n",
        });
        try {
            const failures = checkProseSurfaces(root, THREE_TIERS, BREAKDOWN_ONLY);
            assert.equal(failures.length, 1, `expected a breakdown failure, got ${JSON.stringify(failures)}`);
            assert.equal(failures[0].check, "breakdown");
            assert.equal(failures[0].expected, "1 core + 6 tier-1 + 11 tier-2");
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("flags a breakdown that still writes the zero terms out", () => {
        const root = setupDocsRepo({
            "README.md": "ships 18 skills: 1 core + 0 featured + 6 tier-1 + 11 tier-2 + 0 always-bundled.\n",
        });
        try {
            assert.equal(checkProseSurfaces(root, THREE_TIERS, BREAKDOWN_ONLY).length, 1);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--write drops the term of a tier that emptied, and takes the old total from the longer breakdown", () => {
        const stale = "The plugin ships **19 skills**: 1 core + 6 tier-1 + 11 tier-2 + 1 always-bundled companion. Adding a 20th skill.\n";
        const fixed = "The plugin ships **18 skills**: 1 core + 6 tier-1 + 11 tier-2 companion. Adding a 19th skill.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const result = fixProseSurfaces(root, THREE_TIERS, README_CHECKS);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--write rewrites the five-term form, zeros written out, to the shorter one", () => {
        const stale = "ships 18 skills: 1 core + 0 featured + 6 tier-1 + 11 tier-2 + 0 always-bundled.\n";
        const fixed = "ships 18 skills: 1 core + 6 tier-1 + 11 tier-2.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const result = fixProseSurfaces(root, THREE_TIERS, BREAKDOWN_ONLY);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--write adds the term back when a tier gets its first skill", () => {
        const stale = "The plugin ships **18 skills**: 1 core + 6 tier-1 + 11 tier-2. Adding a 19th skill.\n";
        const fixed = "The plugin ships **19 skills**: 1 core + 1 featured + 6 tier-1 + 11 tier-2. Adding a 20th skill.\n";
        const root = setupDocsRepo({ "README.md": stale });
        try {
            const counts = { ...THREE_TIERS, featured: 1, total: 19, next: 20 };
            const result = fixProseSurfaces(root, counts, README_CHECKS);
            assert.equal(readFileSync(join(root, "README.md"), "utf8"), fixed);
            assert.deepEqual(result.remaining, []);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("--write does not read a breakdown written with letters as a stale count", () => {
        // CONTRIBUTING.md describes the claim as a template. Its first two terms
        // are numbers, and read as a count they would add a second "old total" (2)
        // beside the real one (25), so no "N skills" would be rewritten.
        const template = "The tier breakdown (`1 core + 1 featured + A tier-1 + B tier-2 + C always-bundled`).\n";
        const root = setupDocsRepo({
            "docs/using-this-plugin.md": "the full 25-skill catalog with per-skill descriptions.\n",
            "CONTRIBUTING.md": `The "25 skills" count. ${template}`,
        });
        try {
            const surfaces = [
                { file: "CONTRIBUTING.md", checks: ["total-skills"] },
                { file: "docs/using-this-plugin.md", checks: ["total-catalog"] },
            ];
            const result = fixProseSurfaces(root, COUNTS, surfaces);
            assert.deepEqual(result.remaining, []);
            assert.equal(readFileSync(join(root, "CONTRIBUTING.md"), "utf8"), `The "26 skills" count. ${template}`);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("CLI derives the shorter breakdown from a tree with no featured and no companion skill", () => {
        // core + 1 tier-1 + 2 tier-2 = 4, next = 5
        const root = setupSkillRepo({ a: "1", b: "2", c: "2" });
        const docs = {
            "README.md": "ships 4 skills: 1 core + 1 tier-1 + 2 tier-2. Adding a 5th skill.",
            "docs/skills.md": "# the full 4-skill catalog\n1 core + 1 tier-1 + 2 tier-2 = 4 skills. how to add a 5th skill.",
            "docs/skill-use-cases.md": "ships 4 skills (1 core + 1 tier-1 + 2 tier-2).",
            "CONTRIBUTING.md": 'The "4 skills" count.',
            "docs/using-this-plugin.md": "the full 4-skill catalog.",
        };
        for (const [rel, content] of Object.entries(docs)) {
            mkdirSync(dirname(join(root, rel)), { recursive: true });
            writeFileSync(join(root, rel), content);
        }
        try {
            const run = spawnSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.equal(run.status, 0, `expected exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.match(run.stdout, /total=4: 1 core \+ 1 tier-1 \+ 2 tier-2\)/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
describe("check-skill-count-prose — CLI --write", () => {
    // core + featured + 1 tier-1 + 1 tier-2 + 1 companion = 5, next = 6
    function setupLiveLike(docs) {
        const root = setupSkillRepo({ feat: "featured", a: "1", b: "2", c: "companion" });
        for (const [rel, content] of Object.entries(docs)) {
            mkdirSync(dirname(join(root, rel)), { recursive: true });
            writeFileSync(join(root, rel), content);
        }
        return root;
    }
    const RIGHT = {
        "README.md": "ships 5 skills on 3 agents: 1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled. Adding a 6th skill.",
        "docs/skills.md": "# the full 5-skill catalog\n1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled = 5 skills. how to add a 6th skill.",
        "docs/skill-use-cases.md": "ships 5 skills (1 core + 1 featured + 1 tier-1 + 1 tier-2 + 1 always-bundled companions).",
        "CONTRIBUTING.md": 'The "5 skills" count.',
        "docs/using-this-plugin.md": "the full 5-skill catalog.",
    };
    // The same tree one tier-2 skill ago: 4 skills, no tier-2, the next is the 5th.
    const WRONG = Object.fromEntries(Object.entries(RIGHT).map(([file, text]) => [
        file,
        text
            .replaceAll("5 skills", "4 skills")
            .replaceAll("5-skill catalog", "4-skill catalog")
            .replaceAll("1 tier-2", "0 tier-2")
            .replaceAll("6th skill", "5th skill"),
    ]));
    it("rewrites a drifted fixture, and the plain check then exits 0", () => {
        const root = setupLiveLike(WRONG);
        try {
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            assert.deepEqual(readDocs(root, Object.keys(RIGHT)), RIGHT);
            const check = spawnSync("node", [CHECKER, root], { encoding: "utf8" });
            assert.equal(check.status, 0, check.stderr);
            assert.match(check.stdout, /OK skill-count-prose:/);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
    it("leaves a fixture whose counts are right byte-identical", () => {
        const root = setupLiveLike(RIGHT);
        try {
            const before = Object.keys(RIGHT).map((f) => readFileSync(join(root, f)).toString("base64"));
            const run = spawnSync("node", [CHECKER, "--write", root], { encoding: "utf8" });
            assert.equal(run.status, 0, `--write should exit 0, got ${run.status}\n${run.stdout}\n${run.stderr}`);
            const after = Object.keys(RIGHT).map((f) => readFileSync(join(root, f)).toString("base64"));
            assert.deepEqual(after, before);
        }
        finally {
            rmSync(root, { recursive: true, force: true });
        }
    });
});
