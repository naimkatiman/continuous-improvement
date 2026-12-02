#!/usr/bin/env node

/**
 * Everything Mirror Check
 *
 * Verifies that every non-skill, non-manifest file under a generated bundle
 * (plugins/continuous-improvement/, plugins/ci-extras/) has a byte-identical
 * sibling at the same relative path under the bundle's source root or the
 * repo root. Catches drift across commands/, hooks/
 * (excluding the plugin-only hooks.json), instinct-packs/, templates/, lib/,
 * bin/, and the LICENSE file — surfaces that check-skill-mirror.mjs does not
 * cover.
 *
 * Skills are intentionally excluded because their flat-vs-plugin layout is
 * structurally different (skills/<name>.md vs plugins/.../skills/<name>/SKILL.md)
 * and check-skill-mirror.mjs already enforces that pair. A few plugin-only
 * surfaces are explicitly allowlisted: the .claude-plugin/ manifests, the
 * generated bundle README.md and skills/README.md, hooks/hooks.json, and the
 * generated .mcp.json (the plugin's MCP server registration).
 *
 * The bundles come from BUNDLES in src/lib/plugin-metadata.mts. A bundle whose
 * sources are not at the repo root is compared with the file under its own
 * source root first and with the repo root second, because compiled files
 * (hooks/, lib/) and the LICENSE have one copy, at the repo root, for every
 * bundle. A bundle with no mirrored file at all fails the check: a tree the
 * build did not write has no drift to report, and would otherwise pass.
 *
 * Usage:
 *   node bin/check-everything-mirror.mjs              # Check the current repo
 *   node bin/check-everything-mirror.mjs <repo-root>  # Check a specific repo root
 *
 * Exit codes:
 *   0 — every mirrored file matches its flat-tree sibling
 *   1 — at least one drift detected (missing flat sibling or content mismatch),
 *       or a configured bundle has no mirrored file
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { argv, cwd, exit } from "node:process";

import { BUNDLES, type BundleSpec } from "../lib/plugin-metadata.mjs";

// Paths under a bundle's plugin root that are intentionally plugin-only (no
// flat sibling expected) or are covered by another lint. Stored with forward
// slashes; matched against the file's relative-to-plugin-root path normalized
// the same way.
const EXCLUDE_FILES = new Set<string>([
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  ".mcp.json",
  "README.md",
  "hooks/hooks.json",
  "skills/README.md",
]);

// Whole directories under a bundle's plugin root that this lint never walks into.
const EXCLUDE_DIRS = new Set<string>(["skills", ".claude-plugin"]);

interface MirrorPair {
  relPath: string; // relative-to-plugin-root, forward-slash normalized
  pluginPath: string; // absolute
  flatPath: string; // absolute
}

export interface MirrorDrift {
  relPath: string;
  reason: "missing-flat" | "content-drift";
  pluginPath: string;
  flatPath: string;
  pluginBytes?: number;
  flatBytes?: number;
}

function toForward(p: string): string {
  return p.split(sep).join("/");
}

// The flat sibling of a bundled file: under the bundle's source root when a
// copy is there, else at the repo root. With neither, the source root's path
// is the one reported missing.
function flatSibling(repoRoot: string, bundle: BundleSpec, relPath: string): string {
  const own = join(repoRoot, bundle.sourceRoot, relPath);
  if (existsSync(own)) return own;
  const shared = join(repoRoot, relPath);
  return existsSync(shared) ? shared : own;
}

export function discoverMirrorPairs(
  repoRoot: string,
  bundles: readonly BundleSpec[] = BUNDLES,
): MirrorPair[] {
  const out: MirrorPair[] = [];
  for (const bundle of bundles) {
    walkBundle(repoRoot, bundle, out);
  }
  return out.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

/** The bundles in the list that have no mirrored file: not built, or misconfigured. */
export function emptyBundles(
  repoRoot: string,
  bundles: readonly BundleSpec[] = BUNDLES,
): BundleSpec[] {
  return bundles.filter((bundle) => discoverMirrorPairs(repoRoot, [bundle]).length === 0);
}

function walkBundle(repoRoot: string, bundle: BundleSpec, out: MirrorPair[]): void {
  const pluginRoot = join(repoRoot, bundle.pluginRoot);

  function walk(dir: string): void {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const name of entries) {
      const full = join(dir, name);
      let stat;
      try {
        stat = statSync(full);
      } catch {
        continue;
      }
      const relFromPlugin = toForward(relative(pluginRoot, full));
      if (stat.isDirectory()) {
        if (EXCLUDE_DIRS.has(relFromPlugin)) continue;
        walk(full);
        continue;
      }
      if (!stat.isFile()) continue;
      if (EXCLUDE_FILES.has(relFromPlugin)) continue;
      out.push({
        relPath: relFromPlugin,
        pluginPath: full,
        flatPath: flatSibling(repoRoot, bundle, relFromPlugin),
      });
    }
  }

  walk(pluginRoot);
}

export function checkMirrorPairs(
  repoRoot: string,
  bundles: readonly BundleSpec[] = BUNDLES,
): MirrorDrift[] {
  const pairs = discoverMirrorPairs(repoRoot, bundles);
  const drifts: MirrorDrift[] = [];
  for (const pair of pairs) {
    let flatContent: Buffer;
    try {
      flatContent = readFileSync(pair.flatPath);
    } catch {
      drifts.push({
        relPath: pair.relPath,
        reason: "missing-flat",
        pluginPath: pair.pluginPath,
        flatPath: pair.flatPath,
      });
      continue;
    }
    const pluginContent = readFileSync(pair.pluginPath);
    if (!pluginContent.equals(flatContent)) {
      drifts.push({
        relPath: pair.relPath,
        reason: "content-drift",
        pluginPath: pair.pluginPath,
        flatPath: pair.flatPath,
        pluginBytes: pluginContent.length,
        flatBytes: flatContent.length,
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
      `FAIL everything-mirror: no mirrored file found in ${empty.length} configured bundle(s).\n`,
    );
    for (const bundle of empty) {
      console.error(`  - ${bundle.name}: nothing to compare under ${bundle.pluginRoot}`);
    }
    console.error(
      "\nFix: run 'npm run build' to write the bundle. If it is still empty, its entry in BUNDLES (src/lib/plugin-metadata.mts) names the wrong directory.",
    );
    exit(1);
  }
  const pairs = discoverMirrorPairs(repoRoot);
  const drifts = checkMirrorPairs(repoRoot);
  if (drifts.length === 0) {
    console.log(
      `OK everything-mirror: all ${pairs.length} mirrored file(s) match their flat-tree sibling.`,
    );
    exit(0);
  }
  console.error(
    `FAIL everything-mirror: ${drifts.length} drift(s) detected across ${pairs.length} mirrored file(s).\n`,
  );
  for (const d of drifts) {
    if (d.reason === "missing-flat") {
      console.error(
        `  - ${d.relPath}: plugin copy exists but flat sibling is missing.`,
      );
      console.error(`      plugin: ${d.pluginPath}`);
      console.error(`      flat:   ${d.flatPath} (NOT FOUND)`);
    } else {
      console.error(
        `  - ${d.relPath}: byte drift between plugin and flat copy (${d.pluginBytes} vs ${d.flatBytes} bytes).`,
      );
      console.error(`      plugin: ${d.pluginPath}`);
      console.error(`      flat:   ${d.flatPath}`);
    }
  }
  console.error(
    "\nFix: every change to a mirrored file under plugins/continuous-improvement/ or plugins/ci-extras/ must be applied to the flat-tree sibling printed above (under extras/ for a ci-extras source, else at the same relative path from the repo root) in the same PR. Plugin-only files (.claude-plugin/manifests, .mcp.json, hooks/hooks.json, the bundle README.md, skills/README.md) are allowlisted; skills are covered by check-skill-mirror.mjs.",
  );
  exit(1);
}

const invokedDirectly =
  argv[1] !== undefined && import.meta.url.endsWith(argv[1].replace(/\\/g, "/"));
if (invokedDirectly || argv[1]?.endsWith("check-everything-mirror.mjs")) {
  main();
}
