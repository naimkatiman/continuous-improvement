#!/usr/bin/env node

/**
 * Skill Mirror Check
 *
 * Verifies that every skill exists as both a plugin copy
 * (plugins/continuous-improvement/skills/<name>/SKILL.md) and a standalone
 * copy (skills/<name>.md, or root SKILL.md for the core continuous-improvement
 * skill), and that the two copies are byte-identical. The optional plugin's
 * pair is plugins/ci-extras/skills/<name>/SKILL.md and extras/skills/<name>.md.
 *
 * Enforces the "Skill mirror rule" from CONTRIBUTING.md so the curl-install
 * path and the plugin-bundle path produce the same skill content.
 *
 * The bundles come from BUNDLES in src/lib/plugin-metadata.mts. Each one is
 * checked against its own source root, and a bundle with no skill pair at all
 * fails the check: a tree the build did not write has no drift to report, and
 * would otherwise pass.
 *
 * Usage:
 *   node bin/check-skill-mirror.mjs              # Check the current repo
 *   node bin/check-skill-mirror.mjs <repo-root>  # Check a specific repo root
 *
 * Exit codes:
 *   0 — every pair matches
 *   1 — at least one drift detected (missing standalone or content mismatch),
 *       or a configured bundle has no skill pair
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { argv, cwd, exit } from "node:process";

import { BUNDLES, type BundleSpec } from "../lib/plugin-metadata.mjs";

interface SkillPair {
  name: string;
  pluginPath: string;
  standalonePath: string;
}

export interface DriftReport {
  name: string;
  reason: "missing-standalone" | "content-drift";
  pluginPath: string;
  standalonePath: string;
  pluginLines?: number;
  standaloneLines?: number;
}

export function discoverPairs(
  repoRoot: string,
  bundles: readonly BundleSpec[] = BUNDLES,
): SkillPair[] {
  const pairs: SkillPair[] = [];
  for (const bundle of bundles) {
    const pluginDir = join(repoRoot, bundle.pluginRoot, "skills");
    let entries: string[];
    try {
      entries = readdirSync(pluginDir);
    } catch {
      continue;
    }
    for (const name of entries) {
      const skillDir = join(pluginDir, name);
      let stat;
      try {
        stat = statSync(skillDir);
      } catch {
        continue;
      }
      if (!stat.isDirectory()) continue;
      const skillFile = join(skillDir, "SKILL.md");
      try {
        statSync(skillFile);
      } catch {
        continue;
      }
      const standalonePath =
        bundle.coreSkill !== null && name === bundle.name
          ? join(repoRoot, bundle.sourceRoot, bundle.coreSkill)
          : join(repoRoot, bundle.sourceRoot, "skills", `${name}.md`);
      pairs.push({ name, pluginPath: skillFile, standalonePath });
    }
  }
  return pairs.sort((a, b) => a.name.localeCompare(b.name));
}

/** The bundles in the list that have no skill pair: not built, or misconfigured. */
export function emptyBundles(
  repoRoot: string,
  bundles: readonly BundleSpec[] = BUNDLES,
): BundleSpec[] {
  return bundles.filter((bundle) => discoverPairs(repoRoot, [bundle]).length === 0);
}

export function checkPairs(
  repoRoot: string,
  bundles: readonly BundleSpec[] = BUNDLES,
): DriftReport[] {
  const pairs = discoverPairs(repoRoot, bundles);
  const drifts: DriftReport[] = [];
  for (const pair of pairs) {
    let standaloneContent: string;
    try {
      standaloneContent = readFileSync(pair.standalonePath, "utf8");
    } catch {
      drifts.push({
        name: pair.name,
        reason: "missing-standalone",
        pluginPath: pair.pluginPath,
        standalonePath: pair.standalonePath,
      });
      continue;
    }
    const pluginContent = readFileSync(pair.pluginPath, "utf8");
    if (pluginContent !== standaloneContent) {
      drifts.push({
        name: pair.name,
        reason: "content-drift",
        pluginPath: pair.pluginPath,
        standalonePath: pair.standalonePath,
        pluginLines: pluginContent.split("\n").length,
        standaloneLines: standaloneContent.split("\n").length,
      });
    }
  }
  return drifts;
}

function main(): void {
  const repoRoot = argv[2] ?? cwd();
  const empty = emptyBundles(repoRoot);
  if (empty.length > 0) {
    console.error(
      `FAIL skill-mirror: no skill found in ${empty.length} configured bundle(s).\n`,
    );
    for (const bundle of empty) {
      console.error(`  - ${bundle.name}: no <name>/SKILL.md under ${bundle.pluginRoot}/skills`);
    }
    console.error(
      "\nFix: run 'npm run build' to write the bundle. If it is still empty, its entry in BUNDLES (src/lib/plugin-metadata.mts) names the wrong directory or its source root has no skills.",
    );
    exit(1);
  }
  const pairs = discoverPairs(repoRoot);
  const drifts = checkPairs(repoRoot);
  if (drifts.length === 0) {
    console.log(
      `OK skill-mirror: all ${pairs.length} skill pair(s) match between plugin and standalone copies.`,
    );
    exit(0);
  }
  console.error(
    `FAIL skill-mirror: ${drifts.length} drift(s) detected across ${pairs.length} skill pair(s).\n`,
  );
  for (const d of drifts) {
    if (d.reason === "missing-standalone") {
      console.error(
        `  - ${d.name}: plugin copy exists but standalone copy is missing.`,
      );
      console.error(`      plugin:     ${d.pluginPath}`);
      console.error(`      standalone: ${d.standalonePath} (NOT FOUND)`);
    } else {
      console.error(
        `  - ${d.name}: content drift between plugin and standalone copy (${d.pluginLines} vs ${d.standaloneLines} lines).`,
      );
      console.error(`      plugin:     ${d.pluginPath}`);
      console.error(`      standalone: ${d.standalonePath}`);
    }
  }
  console.error(
    "\nFix per CONTRIBUTING.md \"Skill mirror rule\": every change to a skill must be applied to both the plugin copy and the standalone copy in the same PR. The two distribution paths (curl-install and plugin-bundle) must produce identical content.",
  );
  exit(1);
}

const invokedDirectly =
  argv[1] !== undefined && import.meta.url.endsWith(argv[1].replace(/\\/g, "/"));
if (invokedDirectly || argv[1]?.endsWith("check-skill-mirror.mjs")) {
  main();
}
