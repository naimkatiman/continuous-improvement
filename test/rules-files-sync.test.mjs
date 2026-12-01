import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = fileURLToPath(new URL(".", import.meta.url));
const REPO_ROOT = join(__dirname, "..");
// AGENTS.md is the copy of CLAUDE.md for the agents that read AGENTS.md. It was
// kept by hand and drifted: it still carried the inline Past Mistakes table and
// Deferred list that CLAUDE.md had replaced with links. CLAUDE.md is the one
// to edit, and AGENTS.md is these replacements of it, applied in this order.
const REPLACEMENTS = [
    ["~/.claude/CLAUDE.md", "~/.codex/AGENTS.md"],
    ["CLAUDE.md", "AGENTS.md"],
    ["claude.md", "agents.md"],
];
const read = (name) => readFileSync(join(REPO_ROOT, name), "utf8").replace(/\r\n/g, "\n");
describe("root rules files", () => {
    it("AGENTS.md is CLAUDE.md with the file names swapped", () => {
        const expected = REPLACEMENTS.reduce((text, [from, to]) => text.split(from).join(to), read("CLAUDE.md"));
        const actual = read("AGENTS.md");
        if (actual === expected)
            return;
        const want = expected.split("\n");
        const got = actual.split("\n");
        let at = 0;
        while (at < want.length && at < got.length && want[at] === got[at])
            at += 1;
        assert.fail([
            `AGENTS.md is not CLAUDE.md with the file names swapped. First difference at line ${at + 1}:`,
            `  CLAUDE.md, names swapped: ${want[at] ?? "<end of file>"}`,
            `  AGENTS.md:                ${got[at] ?? "<end of file>"}`,
            "Edit CLAUDE.md, then regenerate AGENTS.md from it with the three replacements at the top of this test.",
        ].join("\n"));
    });
});
