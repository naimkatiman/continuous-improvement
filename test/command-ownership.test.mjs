import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { COMMAND_FILES, RETIRED_COMMAND_FILES, SHIPPED_COMMAND_HASHES, commandContentHash, isPackageCommand, } from "../lib/command-ownership.mjs";
const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
describe("command ownership", () => {
    it("records a hash list for exactly the shipped and retired commands", () => {
        assert.deepEqual(Object.keys(SHIPPED_COMMAND_HASHES).sort(), [...COMMAND_FILES, ...RETIRED_COMMAND_FILES].sort());
    });
    // Editing a command without recording its new hash would make the next
    // upgrade keep the old copy and warn that it belongs to the user.
    for (const name of COMMAND_FILES) {
        it(`records the current ${name}`, () => {
            const hash = commandContentHash(readFileSync(join(REPO_ROOT, "commands", name), "utf8"));
            assert.ok(SHIPPED_COMMAND_HASHES[name].includes(hash), `Add "${hash}" to SHIPPED_COMMAND_HASHES["${name}"] in src/lib/command-ownership.mts`);
        });
    }
    for (const name of RETIRED_COMMAND_FILES) {
        it(`recognises the last shipped ${name}`, () => {
            assert.ok(isPackageCommand(name, join(REPO_ROOT, "fixtures", "retired-commands", name)));
        });
    }
    it("reads a CRLF or LF copy as the shipped file and anything else as the user's", () => {
        const dir = mkdtempSync(join(tmpdir(), "ci-command-ownership-"));
        try {
            const source = join(REPO_ROOT, "commands", "dashboard.md");
            const lf = readFileSync(source, "utf8").replace(/\r\n/g, "\n");
            for (const [file, text] of [["lf.md", lf], ["crlf.md", lf.replace(/\n/g, "\r\n")]]) {
                writeFileSync(join(dir, file), text);
                assert.equal(isPackageCommand("dashboard.md", join(dir, file)), true, file);
            }
            const own = join(dir, "own.md");
            writeFileSync(own, "---\nname: dashboard\n---\nMy own dashboard\n");
            assert.equal(isPackageCommand("dashboard.md", own), false);
            assert.equal(isPackageCommand("dashboard.md", own, source), false);
            assert.equal(isPackageCommand("dashboard.md", join(dir, "missing.md")), false);
            const folder = join(dir, "folder.md");
            mkdirSync(folder);
            assert.equal(isPackageCommand("dashboard.md", folder), false);
        }
        finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
    it("accepts the copy at the given source path for a name it has no record of", () => {
        const dir = mkdtempSync(join(tmpdir(), "ci-command-ownership-"));
        try {
            const source = join(dir, "source.md");
            const copy = join(dir, "copy.md");
            writeFileSync(source, "new command\n");
            writeFileSync(copy, "new command\r\n");
            assert.equal(isPackageCommand("unrecorded.md", copy), false);
            assert.equal(isPackageCommand("unrecorded.md", copy, source), true);
        }
        finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
    it("never treats a link as the package's copy", (t) => {
        const dir = mkdtempSync(join(tmpdir(), "ci-command-ownership-"));
        try {
            const target = join(dir, "target.md");
            writeFileSync(target, readFileSync(join(REPO_ROOT, "commands", "dashboard.md")));
            const link = join(dir, "link.md");
            try {
                symlinkSync(target, link);
            }
            catch {
                t.skip("symlinks need extra rights on this host");
                return;
            }
            assert.equal(isPackageCommand("dashboard.md", link), false);
        }
        finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
