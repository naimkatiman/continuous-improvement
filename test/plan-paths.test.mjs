// plan-paths.test.mts — where the planning files of a branch live.
//
// The module reads .git/HEAD itself and never spawns git, so these tests build
// the two files it reads by hand: no `git init`, and no dependence on whether
// the temp folder sits inside some other repository.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { PLANS_DIR, branchPlanDir, branchSlug, currentBranch, goalFileCandidates, otherPlanFolders, planReadDir, planTravelOff, planWriteDir, } from "../lib/plan-paths.mjs";
const ON = {};
const OFF = { CI_PLAN_TRAVEL: "off" };
let root = "";
/** A repository whose HEAD names `branch`, with nothing else in it. */
function repoOn(branch) {
    mkdirSync(join(root, ".git"), { recursive: true });
    writeFileSync(join(root, ".git", "HEAD"), `ref: refs/heads/${branch}\n`);
}
describe("plan-paths", () => {
    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), "ci-plan-paths-"));
    });
    afterEach(() => {
        rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    });
    describe("branchSlug", () => {
        it("replaces every character outside A-Z a-z 0-9 . _ - with a hyphen", () => {
            assert.equal(branchSlug("feat/new-store"), "feat-new-store");
            assert.equal(branchSlug("fix/a b\tc"), "fix-a-b-c");
            assert.equal(branchSlug("release_1.2-rc"), "release_1.2-rc");
        });
        it("gives one hyphen for one unicode character, also outside the basic plane", () => {
            assert.equal(branchSlug("feat/naïve"), "feat-na-ve");
            assert.equal(branchSlug("fix/😀x"), "fix--x");
        });
        it("never starts with a dot, so the folder is never '.', '..' or hidden", () => {
            assert.equal(branchSlug(".hidden"), "-hidden");
            assert.equal(branchSlug(".."), "--");
            assert.equal(branchSlug("a/.b"), "a-.b");
        });
        it("gives null for an empty name", () => {
            assert.equal(branchSlug(""), null);
        });
        it("keeps a long name inside one folder name, and tells two long names apart", () => {
            const first = branchSlug(`feat/${"a".repeat(300)}-one`);
            const second = branchSlug(`feat/${"a".repeat(300)}-two`);
            assert.equal(first.length, 100);
            assert.match(first, /^feat-a+-[0-9a-f]{7}$/);
            assert.notEqual(first, second);
            assert.equal(first, branchSlug(`feat/${"a".repeat(300)}-one`), "the same name gives the same folder");
            assert.equal(branchSlug("b".repeat(100)), "b".repeat(100), "a name that fits is left as it is");
        });
    });
    describe("currentBranch", () => {
        it("reads the branch from .git/HEAD", () => {
            repoOn("feat/new-store");
            assert.equal(currentBranch(root), "feat/new-store");
        });
        it("gives null on a detached HEAD", () => {
            mkdirSync(join(root, ".git"));
            writeFileSync(join(root, ".git", "HEAD"), "3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a\n");
            assert.equal(currentBranch(root), null);
        });
        it("gives null where there is no repository", () => {
            assert.equal(currentBranch(root), null);
        });
        it("gives null for a root that is not an absolute path", () => {
            assert.equal(currentBranch("global"), null);
            assert.equal(currentBranch("relative/project"), null);
        });
        it("follows the gitdir line of a linked worktree, absolute or relative", () => {
            const gitDir = join(root, "main-checkout", ".git", "worktrees", "wt");
            mkdirSync(gitDir, { recursive: true });
            writeFileSync(join(gitDir, "HEAD"), "ref: refs/heads/fix/in-worktree\n");
            const absolute = join(root, "wt-absolute");
            mkdirSync(absolute);
            writeFileSync(join(absolute, ".git"), `gitdir: ${gitDir}\n`);
            assert.equal(currentBranch(absolute), "fix/in-worktree");
            const relative = join(root, "wt-relative");
            mkdirSync(relative);
            writeFileSync(join(relative, ".git"), "gitdir: ../main-checkout/.git/worktrees/wt\n");
            assert.equal(currentBranch(relative), "fix/in-worktree");
        });
        it("does not look above the root: a subfolder of a repository has no branch here", () => {
            repoOn("main");
            const sub = join(root, "packages", "app");
            mkdirSync(sub, { recursive: true });
            assert.equal(currentBranch(sub), null);
        });
    });
    describe("planTravelOff", () => {
        it("is true only for CI_PLAN_TRAVEL=off, in any letter case and with spaces around it", () => {
            assert.equal(planTravelOff({}), false);
            assert.equal(planTravelOff({ CI_PLAN_TRAVEL: "" }), false);
            assert.equal(planTravelOff({ CI_PLAN_TRAVEL: "on" }), false);
            assert.equal(planTravelOff({ CI_PLAN_TRAVEL: "off" }), true);
            assert.equal(planTravelOff({ CI_PLAN_TRAVEL: " OFF " }), true);
        });
    });
    describe("the folder of the branch", () => {
        it("is .plans/<slug> under the root", () => {
            repoOn("feat/new-store");
            assert.equal(PLANS_DIR, ".plans");
            assert.equal(branchPlanDir(root, ON), join(root, ".plans", "feat-new-store"));
        });
        it("is null on a detached HEAD, with no repository, and with the switch off", () => {
            assert.equal(branchPlanDir(root, ON), null);
            repoOn("feat/new-store");
            assert.equal(branchPlanDir(root, OFF), null);
            writeFileSync(join(root, ".git", "HEAD"), "3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a\n");
            assert.equal(branchPlanDir(root, ON), null);
        });
    });
    describe("planWriteDir", () => {
        it("is the folder of the branch on a branch", () => {
            repoOn("feat/new-store");
            assert.equal(planWriteDir(root, ON), join(root, ".plans", "feat-new-store"));
        });
        it("is the root with no repository, on a detached HEAD, and with the switch off", () => {
            assert.equal(planWriteDir(root, ON), root);
            repoOn("feat/new-store");
            assert.equal(planWriteDir(root, OFF), root);
        });
    });
    describe("the lookup order", () => {
        it("lists the plan of the branch before the plan in the root", () => {
            repoOn("feat/new-store");
            assert.deepEqual(goalFileCandidates(root, ON), [
                join(root, ".plans", "feat-new-store", "task_plan.md"),
                join(root, "task_plan.md"),
            ]);
        });
        it("lists only the root with no branch or with the switch off", () => {
            assert.deepEqual(goalFileCandidates(root, ON), [join(root, "task_plan.md")]);
            repoOn("feat/new-store");
            assert.deepEqual(goalFileCandidates(root, OFF), [join(root, "task_plan.md")]);
        });
        it("reads from the folder of the branch once it holds a planning file, and from the root until then", () => {
            repoOn("feat/new-store");
            writeFileSync(join(root, "task_plan.md"), "# Task Plan\n");
            assert.equal(planReadDir(root, ON), root, "a plan that exists today keeps working");
            const folder = join(root, ".plans", "feat-new-store");
            mkdirSync(folder, { recursive: true });
            assert.equal(planReadDir(root, ON), root, "an empty folder is not a plan");
            writeFileSync(join(folder, "progress.md"), "# Progress\n");
            assert.equal(planReadDir(root, ON), folder);
            assert.equal(planReadDir(root, OFF), root);
        });
        it("never reads the folder of another branch", () => {
            repoOn("feat/new-store");
            const other = join(root, ".plans", "fix-old-bug");
            mkdirSync(other, { recursive: true });
            writeFileSync(join(other, "task_plan.md"), "# Task Plan\n");
            assert.equal(planReadDir(root, ON), root);
            assert.ok(!goalFileCandidates(root, ON).some((file) => file.startsWith(other)));
        });
    });
    describe("otherPlanFolders", () => {
        it("names the folders under .plans/ that are not the current branch's, sorted", () => {
            repoOn("feat/new-store");
            for (const name of ["feat-new-store", "main", "fix-old-bug"]) {
                mkdirSync(join(root, ".plans", name), { recursive: true });
            }
            writeFileSync(join(root, ".plans", "notes.txt"), "a file, not a folder\n");
            assert.deepEqual(otherPlanFolders(root, ON), ["fix-old-bug", "main"]);
        });
        it("is empty with no .plans folder", () => {
            repoOn("feat/new-store");
            assert.deepEqual(otherPlanFolders(root, ON), []);
        });
    });
});
