// plan-paths.mts — where the planning files of a task live
// (docs/plans/2026-12-03-plan-travels-with-branch.md).
//
// With planning in use, the files of a branch live in .plans/<branch-slug>/
// under the project root, so they can be committed with the work and reach
// whoever checks the branch out. Two branches never write the same path
// (unless their names differ only in characters the slug replaces, or only in
// letter case on a filesystem that ignores case), and a
// folder that reaches the default branch through a merge belongs to another
// branch, so nothing reads it.
//
// The goal-drift hook and the MCP planning tools both resolve through this
// module, so they agree on which task_plan.md is the plan.
//
// The branch is read from .git/HEAD, and git is never spawned: the hook runs
// at every turn end on a 5 second budget, and a process start there costs more
// than two file reads. Only <root>/.git is read. A project root that is a
// subfolder of a repository has no .git of its own, and uses the root files as
// before, as does a detached HEAD, a folder outside any repository, and
// CI_PLAN_TRAVEL=off.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

/** The folder under the project root that holds one folder per branch. */
export const PLANS_DIR = ".plans";

/** The file names, the same in a branch's folder and in the root. */
export const PLAN_FILES = {
  taskPlan: "task_plan.md",
  findings: "findings.md",
  progress: "progress.md",
  handoff: "handoff.md",
} as const;

/** The longest folder name a branch is given. */
const MAX_SLUG_LENGTH = 100;

type Env = Record<string, string | undefined>;

/**
 * The folder name for a branch: every character outside `A-Z a-z 0-9 . _ -`
 * becomes a hyphen (`feat/new-store` gives `feat-new-store`), and so does each
 * leading dot, so the result is never `.` or `..`. Null for an empty name.
 */
export function branchSlug(branch: string): string | null {
  const slug = branch
    .replace(/[^A-Za-z0-9._-]/gu, "-")
    .replace(/^\.+/, (dots) => "-".repeat(dots.length));
  if (slug === "") return null;
  if (slug.length <= MAX_SLUG_LENGTH) return slug;
  // A folder name is limited to 255 bytes on most filesystems. A longer name
  // is cut, and seven characters of its hash keep two long names apart.
  const hash = createHash("sha1").update(branch).digest("hex").slice(0, 7);
  return `${slug.slice(0, MAX_SLUG_LENGTH - hash.length - 1)}-${hash}`;
}

// The git directory of the checkout at `root`: <root>/.git when it is a
// directory, or the path on the `gitdir:` line when .git is a file, as it is
// in a linked worktree and in a submodule.
function gitDirOf(root: string): string | null {
  const dotGit = join(root, ".git");
  const stat = statSync(dotGit, { throwIfNoEntry: false });
  if (!stat) return null;
  if (stat.isDirectory()) return dotGit;
  if (!stat.isFile()) return null;
  const match = /^gitdir:\s*(.+?)\s*$/m.exec(readFileSync(dotGit, "utf8"));
  return match ? resolve(root, match[1]!) : null;
}

/**
 * The branch checked out at `root`, read from its HEAD file. Null on a
 * detached HEAD, where `root` is not the top of a checkout, where it is not an
 * absolute path (a project env var may hold a label), and on any read error.
 */
export function currentBranch(root: string): string | null {
  if (!isAbsolute(root)) return null;
  try {
    const gitDir = gitDirOf(root);
    if (!gitDir) return null;
    const head = readFileSync(join(gitDir, "HEAD"), "utf8").trim();
    const match = /^ref:\s*refs\/heads\/(.+)$/.exec(head);
    return match ? match[1]! : null;
  } catch {
    return null;
  }
}

/** True when CI_PLAN_TRAVEL=off: the planning files stay in the root, as before. */
export function planTravelOff(env: Env = process.env): boolean {
  return (env.CI_PLAN_TRAVEL ?? "").trim().toLowerCase() === "off";
}

/**
 * The folder of the current branch, `<root>/.plans/<slug>`, whether or not it
 * exists yet. Null when there is no branch to name it after or the switch is off.
 */
export function branchPlanDir(root: string, env: Env = process.env): string | null {
  if (planTravelOff(env)) return null;
  const branch = currentBranch(root);
  const slug = branch === null ? null : branchSlug(branch);
  return slug === null ? null : join(root, PLANS_DIR, slug);
}

/** Where new planning files are written: the folder of the branch, else the root. */
export function planWriteDir(root: string, env: Env = process.env): string {
  return branchPlanDir(root, env) ?? root;
}

/**
 * Where the planning files are read from: the folder of the branch once it
 * holds one of the three planning files, else the root, so a plan written to
 * the root before this module existed keeps working.
 */
export function planReadDir(root: string, env: Env = process.env): string {
  const folder = branchPlanDir(root, env);
  if (folder === null) return root;
  const names = [PLAN_FILES.taskPlan, PLAN_FILES.findings, PLAN_FILES.progress];
  return names.some((name) => existsSync(join(folder, name))) ? folder : root;
}

/**
 * The task_plan.md files a reader of the goal tries, in order: the one of the
 * branch, then the one in the root. The caller adds its own last resort (the
 * goal.md under the instincts folder).
 */
export function goalFileCandidates(root: string, env: Env = process.env): string[] {
  const folder = branchPlanDir(root, env);
  const inRoot = join(root, PLAN_FILES.taskPlan);
  return folder === null ? [inRoot] : [join(folder, PLAN_FILES.taskPlan), inRoot];
}

/**
 * The folders under `<root>/.plans/` that are not the current branch's, sorted.
 * Nothing reads them: they belong to other branches, or were left behind by a
 * merge. Empty when there is no such folder or it cannot be read.
 */
export function otherPlanFolders(root: string, env: Env = process.env): string[] {
  const own = branchPlanDir(root, env);
  try {
    return readdirSync(join(root, PLANS_DIR), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => own === null || join(root, PLANS_DIR, name) !== own)
      .sort();
  } catch {
    return [];
  }
}
