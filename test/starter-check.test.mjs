import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { starterCheck } from "../lib/starter-check.mjs";
function check(files) {
    const dir = mkdtempSync(join(tmpdir(), "ci-starter-check-"));
    try {
        for (const [name, value] of Object.entries(files))
            writeFileSync(join(dir, name), value);
        return starterCheck(dir);
    }
    finally {
        rmSync(dir, { recursive: true, force: true });
    }
}
describe("starter check discovery", () => {
    it("uses an existing check in priority order, excluding the stock npm placeholder", () => {
        const pkg = (scripts) => ({ "package.json": JSON.stringify({ scripts }) });
        assert.equal(check(pkg({ test: "node verify.mjs", check: "check-something" })), "npm test");
        assert.equal(check(pkg({ test: 'echo "Error: no test specified" && exit 1', check: "custom check", lint: "lint" })), "npm run check");
        assert.equal(check(pkg({ test: "", check: false, typecheck: "tsc", lint: "lint" })), "npm run typecheck");
        assert.equal(check(pkg({ lint: "custom lint" })), "npm run lint");
        assert.equal(check(pkg({ publish: "custom publish" })), undefined);
    });
    it("uses the declared manager or its lockfile and keeps script bodies out of the command", () => {
        for (const [manager, lock] of [["yarn", "yarn.lock"], ["pnpm", "pnpm-lock.yaml"], ["bun", "bun.lockb"], ["bun", "bun.lock"]]) {
            const scripts = { test: "node harmless-local-check.mjs" };
            assert.equal(check({ "package.json": JSON.stringify({ scripts, packageManager: manager + "@1.2.3" }) }), manager + " run test");
            assert.equal(check({ "package.json": JSON.stringify({ scripts }), [lock]: "" }), manager + " run test");
        }
    });
    it("skips ambiguous or invalid projects and unsupported managers", () => {
        const pkg = JSON.stringify({ scripts: { test: "node test.mjs" } });
        for (const files of [
            {}, { "package.json": "{" }, { "package.json": "null" }, { "package.json": '[]' },
            { "package.json": '{"scripts":{"test":"go"},"packageManager":"other@1"}' },
            { "package.json": pkg, "bun.lock": "", "yarn.lock": "" },
            { "package.json": '{"scripts":{"test":"go"},"packageManager":"npm@10.0.0"}', "yarn.lock": "" },
            { "package.json": pkg, "go.mod": "module example.local/demo\n" },
            { "pnpm-lock.yaml": "", "go.mod": "module example.local/demo\n" },
            { "Cargo.toml": "[workspace]\nmembers = []\n", "go.mod": "module example.local/demo\n" },
        ])
            assert.equal(check(files), undefined);
    });
    it("recognizes a single Go or Cargo project", () => {
        assert.equal(check({ "go.mod": "module example.local/demo\n" }), "go test ./...");
        assert.equal(check({ "Cargo.toml": '[package]\nname = "demo"\nversion = "0.1.0"\n' }), "cargo test");
        assert.equal(check({ "Cargo.toml": "[workspace]\nmembers = []\n" }), "cargo test");
        assert.equal(check({ "go.mod": "unexpected" }), undefined);
        assert.equal(check({ "Cargo.toml": "unexpected" }), undefined);
    });
});
