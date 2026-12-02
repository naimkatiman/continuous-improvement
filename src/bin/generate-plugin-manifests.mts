#!/usr/bin/env node

import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  CORE_BUNDLE,
  EXTRAS_BUNDLE,
  PACKAGE_NAME,
  PLUGIN_MODES,
  type BundleSpec,
  getPluginHooksConfig,
  getClaudePluginManifest,
  getExtrasHooksConfig,
  getExtrasPluginManifest,
  getClaudePluginMarketplaceManifest,
  getClaudeRepoMarketplaceManifest,
  getPluginManifest,
  getPluginMcpConfig,
  VERSION,
} from "../lib/plugin-metadata.mjs";
import { renderCloudplugin } from "../lib/agent-support.mjs";
import { discoverPmMarketplaceEntries } from "../lib/pm-marketplace.mjs";
import {
  normalizeTier,
  parseSkillFrontmatter,
  renderBundledSkillsReadme,
  type SkillMeta,
} from "../lib/skill-tiers.mjs";
import {
  enforcementOf,
  lawOf,
  renderSkillCatalogHtml,
  type CatalogSkill,
} from "../lib/skill-catalog.mjs";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGINS_DIR = join(REPO_ROOT, "plugins");
const PLUGIN_BUNDLE_DIR = join(REPO_ROOT, CORE_BUNDLE.pluginRoot);
const EXTRAS_BUNDLE_DIR = join(REPO_ROOT, EXTRAS_BUNDLE.pluginRoot);
const CLAUDE_REPO_MARKETPLACE_PATH = join(REPO_ROOT, ".claude-plugin", "marketplace.json");
// .cloudplugin/marketplace.json: its description and skill list are hand-maintained;
// version and compatibleWith come from package.json and lib/agent-support.mjs.
const CLOUDPLUGIN_PATH = join(REPO_ROOT, ".cloudplugin", "marketplace.json");

// The one hook the optional plugin registers (getExtrasHooksConfig), and the
// lib files it imports, directly or through another of them. tsc builds every
// hook to hooks/ at the repository root, so the script stays there, for npm and
// for the runtime copy of an `install --target`. The default bundle leaves it
// out and the optional bundle carries it with these five, because a plugin is
// installed as its own folder and nothing outside it. A file missing from the
// list ends the hook when it loads: test/extras-bundle.test.mjs walks the
// imports and runs the bundled copy.
const EXTRAS_HOOK = "companion-preference.mjs";
const EXTRAS_HOOK_LIBS = [
  "agent-paths.mjs",
  "agent-profiles.mjs",
  "gateguard-state.mjs",
  "hook-io.mjs",
  "patch-paths.mjs",
];

async function writeJson(filePath: string, data: unknown): Promise<void> {
  await mkdir(dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

async function copyFileTo(sourcePath: string, targetPath: string): Promise<void> {
  await mkdir(dirname(targetPath), { recursive: true });
  await copyFile(sourcePath, targetPath);
}

async function copyDirectory(
  sourceDir: string,
  targetDir: string,
  skipFiles: readonly string[] = [],
): Promise<void> {
  await mkdir(targetDir, { recursive: true });
  const entries = await readdir(sourceDir, { withFileTypes: true });

  for (const entry of entries) {
    const sourcePath = join(sourceDir, entry.name);
    const targetPath = join(targetDir, entry.name);

    if (entry.isDirectory()) {
      await copyDirectory(sourcePath, targetPath);
      continue;
    }

    if (entry.isFile() && !skipFiles.includes(entry.name)) {
      await copyFile(sourcePath, targetPath);
    }
  }
}

/**
 * Write one bundle's `skills/` tree from its source root: `skills/<name>.md`
 * becomes `skills/<name>/SKILL.md`, the core skill (when the bundle has one)
 * goes under the bundle's own name, and `skills/README.md` lists them by tier.
 * Returns what it wrote, in README order.
 */
async function writeBundledSkills(bundle: BundleSpec): Promise<SkillMeta[]> {
  const sourceRoot = join(REPO_ROOT, bundle.sourceRoot);
  const sourceSkillsDir = join(sourceRoot, "skills");
  const targetSkillsDir = join(REPO_ROOT, bundle.pluginRoot, "skills");
  const companionSkills = (await readdir(sourceSkillsDir))
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .sort();

  await mkdir(targetSkillsDir, { recursive: true });

  // Build the SkillMeta list as we copy each source skill into the bundle.
  // The core continuous-improvement skill is treated as tier "core" — it's
  // the 7 Laws spec itself, not a companion — so it leads the bundled README
  // in its own section, separate from the featured companion.
  const skillsForReadme: SkillMeta[] = [];
  if (bundle.coreSkill !== null) {
    const coreSkillPath = join(sourceRoot, bundle.coreSkill);
    await copyFileTo(coreSkillPath, join(targetSkillsDir, bundle.name, "SKILL.md"));
    const coreFrontmatter = parseSkillFrontmatter(await readFile(coreSkillPath, "utf8"));
    skillsForReadme.push({
      name: bundle.name,
      tier: "core",
      description: coreFrontmatter.description,
    });
  }

  for (const file of companionSkills) {
    const skillName = basename(file, ".md");
    const skillDir = join(targetSkillsDir, skillName);
    await mkdir(skillDir, { recursive: true });
    await copyFile(join(sourceSkillsDir, file), join(skillDir, "SKILL.md"));

    const sourcePath = join(sourceSkillsDir, file);
    const content = await readFile(sourcePath, "utf8");
    const front = parseSkillFrontmatter(content);
    skillsForReadme.push({
      name: front.name ?? skillName,
      tier: normalizeTier(front.tier),
      description: front.description,
    });
  }

  await writeFile(
    join(targetSkillsDir, "README.md"),
    renderBundledSkillsReadme(
      skillsForReadme,
      bundle.sourceRoot === "." ? undefined : `${bundle.sourceRoot}/skills/*.md`,
    ),
  );

  return skillsForReadme;
}

/**
 * Generate `docs/skill-catalog.html` from the same frontmatter that feeds the
 * bundled README, so the catalog's Enforcement badges can never drift from the
 * shipped file set. Guarded by `verify:generated`.
 */
async function writeSkillCatalogHtml(skills: readonly SkillMeta[]): Promise<void> {
  const commandNames = new Set(
    (await readdir(join(REPO_ROOT, "commands")))
      .filter((f) => f.endsWith(".md") && f !== "README.md")
      .map((f) => basename(f, ".md")),
  );

  const catalog: CatalogSkill[] = skills.map((skill) => ({
    ...skill,
    ...enforcementOf(skill.name, commandNames),
    law: lawOf(skill.description),
  }));

  await writeFile(join(REPO_ROOT, "docs", "skill-catalog.html"), renderSkillCatalogHtml(catalog));
}

async function writePluginBundleReadme(): Promise<void> {
  const readme = [
    "# Continuous Improvement Plugin Bundle (Claude Code)",
    "",
    "This directory is generated by `npm run build`.",
    "Do not edit files here manually; edit the source files in the repo root and rebuild.",
    "",
    "Included surfaces:",
    "- `.claude-plugin/plugin.json`",
    "- `.claude-plugin/marketplace.json`",
    "- `.mcp.json`",
    "- `skills/`",
    "- `commands/`",
    "- `agents/` — `code-reviewer`, `security-auditor`, `test-engineer` personas (auto-discovered Claude Code subagents; pattern from addy/agent-skills)",
    "- `hooks/`",
    "- `scripts/`",
    "- `bin/mcp-server.mjs`",
    "- `bin/observe.mjs`",
    "- `bin/backfill.mjs`",
    "- `lib/plugin-metadata.mjs`",
    "- `lib/observe-event.mjs`",
    "- `instinct-packs/`",
    "- `templates/planning-with-files/`",
    "",
    "## What this bundle holds, and the optional plugin",
    "",
    "- `continuous-improvement` — core 7 Laws skill",
    "- `tdd-workflow` — one failing test, the smallest code that passes it, then the full suite, one behavior at a time",
    "- The tier 1 and tier 2 skills, among them `gateguard`, `verification-loop`",
    "  and `goal-monitor`.",
    "  `skills/README.md` lists every skill by tier. A skill is text the agent",
    "  reads. Only a script under `hooks/` can refuse a tool call.",
    "",
    `The \`${EXTRAS_BUNDLE.name}\` plugin in the same marketplace holds the skills that are not`,
    "installed by default: `proceed-with-the-recommendation` and `wild-risa-balance`",
    "with the scripts they run, `superpowers` with the `companion-preference` hook",
    "it describes, and `model-forward`. Install it with",
    `\`/plugin install ${EXTRAS_BUNDLE.name}@${PACKAGE_NAME}\`. Nothing in this bundle needs it.`,
    "",
  ].join("\n");

  await writeFile(join(PLUGIN_BUNDLE_DIR, "README.md"), readme);
}

async function writePluginBundle(): Promise<void> {
  await rm(PLUGIN_BUNDLE_DIR, { recursive: true, force: true });
  await mkdir(PLUGIN_BUNDLE_DIR, { recursive: true });

  await Promise.all([
    writeJson(
      join(PLUGIN_BUNDLE_DIR, ".claude-plugin", "plugin.json"),
      getClaudePluginManifest(),
    ),
    writeJson(
      join(PLUGIN_BUNDLE_DIR, ".claude-plugin", "marketplace.json"),
      getClaudePluginMarketplaceManifest(),
    ),
    copyDirectory(join(REPO_ROOT, "commands"), join(PLUGIN_BUNDLE_DIR, "commands")),
    copyDirectory(join(REPO_ROOT, "agents"), join(PLUGIN_BUNDLE_DIR, "agents")),
    // Every hook but the one the optional plugin registers.
    copyDirectory(join(REPO_ROOT, "hooks"), join(PLUGIN_BUNDLE_DIR, "hooks"), [EXTRAS_HOOK]),
    copyDirectory(join(REPO_ROOT, "scripts"), join(PLUGIN_BUNDLE_DIR, "scripts")),
    copyDirectory(
      join(REPO_ROOT, "instinct-packs"),
      join(PLUGIN_BUNDLE_DIR, "instinct-packs"),
    ),
    copyDirectory(
      join(REPO_ROOT, "templates", "planning-with-files"),
      join(PLUGIN_BUNDLE_DIR, "templates", "planning-with-files"),
    ),
    copyFileTo(join(REPO_ROOT, "bin", "mcp-server.mjs"), join(PLUGIN_BUNDLE_DIR, "bin", "mcp-server.mjs")),
    copyFileTo(join(REPO_ROOT, "bin", "observe.mjs"), join(PLUGIN_BUNDLE_DIR, "bin", "observe.mjs")),
    copyFileTo(join(REPO_ROOT, "bin", "backfill.mjs"), join(PLUGIN_BUNDLE_DIR, "bin", "backfill.mjs")),
    copyFileTo(join(REPO_ROOT, "bin", "reconcile.mjs"), join(PLUGIN_BUNDLE_DIR, "bin", "reconcile.mjs")),
    copyFileTo(join(REPO_ROOT, "lib", "git-state.mjs"), join(PLUGIN_BUNDLE_DIR, "lib", "git-state.mjs")),
    copyFileTo(
      join(REPO_ROOT, "bin", "gateguard-clear.mjs"),
      join(PLUGIN_BUNDLE_DIR, "bin", "gateguard-clear.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "gateguard-state.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "gateguard-state.mjs"),
    ),
    // The instincts root and project root, imported by gateguard-state, the
    // observer and the hooks.
    copyFileTo(
      join(REPO_ROOT, "lib", "agent-paths.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "agent-paths.mjs"),
    ),
    // The CI_* aliases of the CLAUDE_* knobs, imported by the hooks.
    copyFileTo(
      join(REPO_ROOT, "lib", "agent-env.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "agent-env.mjs"),
    ),
    // Neutral hook I/O and the gateguard decision, imported by hooks/gateguard.mjs.
    copyFileTo(
      join(REPO_ROOT, "lib", "hook-io.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "hook-io.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "gateguard-decide.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "gateguard-decide.mjs"),
    ),
    // Imported by lib/gateguard-decide.mjs. It imports observe-event.mjs, copied below.
    copyFileTo(
      join(REPO_ROOT, "lib", "gateguard-evidence.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "gateguard-evidence.mjs"),
    ),
    // Imported by gateguard, hook-pack, config-guard-gate, gateguard-evidence and
    // observe-event: other agents' tool names. It imports patch-paths.mjs.
    copyFileTo(
      join(REPO_ROOT, "lib", "agent-profiles.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "agent-profiles.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "patch-paths.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "patch-paths.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "destructive-bash.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "destructive-bash.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "plugin-metadata.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "plugin-metadata.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "resolve-home-dir.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "resolve-home-dir.mjs"),
    ),
    // Imported by both bin/mcp-server.mjs and hooks/session.mjs.
    copyFileTo(
      join(REPO_ROOT, "lib", "instinct-yaml.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "instinct-yaml.mjs"),
    ),
    // The lesson block, imported by hooks/session.mjs.
    copyFileTo(
      join(REPO_ROOT, "lib", "lesson-render.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "lesson-render.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "observe-event.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "observe-event.mjs"),
    ),
    // Imported by both observe-event.mjs and recall-index.mjs.
    copyFileTo(
      join(REPO_ROOT, "lib", "redact-secrets.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "redact-secrets.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "goal-state.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "goal-state.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "goal-drift-gate.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "goal-drift-gate.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "hook-pack-gate.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "hook-pack-gate.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "config-guard-gate.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "config-guard-gate.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "recall-index.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "recall-index.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "recall-briefing.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "recall-briefing.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "skill-distill.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "skill-distill.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "typecheck-gate.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "typecheck-gate.mjs"),
    ),
    copyFileTo(
      join(REPO_ROOT, "lib", "query-cost-gate.mjs"),
      join(PLUGIN_BUNDLE_DIR, "lib", "query-cost-gate.mjs"),
    ),
    copyFileTo(join(REPO_ROOT, "LICENSE"), join(PLUGIN_BUNDLE_DIR, "LICENSE")),
    writePluginBundleReadme(),
  ]);

  await writeJson(
    join(PLUGIN_BUNDLE_DIR, "hooks", "hooks.json"),
    getPluginHooksConfig(),
  );
  await writeJson(join(PLUGIN_BUNDLE_DIR, ".mcp.json"), getPluginMcpConfig());
  // docs/skill-catalog.html lists the default plugin's skills.
  await writeSkillCatalogHtml(await writeBundledSkills(CORE_BUNDLE));
  // PM plugins are no longer surfaced in the repo-level marketplace as the project
  // refocuses on the 7 Laws of AI Agent Discipline. Source plugin directories under
  // plugins/pm-* remain on disk pending follow-up removal. The discoverPm... helper
  // is preserved so downstream consumers (and the function-level test) still work.
  const pmEntries: ReturnType<typeof discoverPmMarketplaceEntries> = [];
  await writeJson(CLAUDE_REPO_MARKETPLACE_PATH, getClaudeRepoMarketplaceManifest(pmEntries));
}

async function writeExtrasBundleReadme(): Promise<void> {
  const source = EXTRAS_BUNDLE.sourceRoot;
  const readme = [
    `# ${EXTRAS_BUNDLE.name} plugin bundle (Claude Code)`,
    "",
    "Optional. Not installed by default.",
    "",
    "This directory is generated by `npm run build`.",
    `Do not edit files here manually; edit the source files under \`${source}/\` and rebuild.`,
    "",
    `Install it with \`/plugin install ${EXTRAS_BUNDLE.name}@${PACKAGE_NAME}\`. It names the`,
    `\`${PACKAGE_NAME}\` plugin as a dependency, so Claude Code installs that one with it.`,
    "",
    "Included surfaces:",
    "- `.claude-plugin/plugin.json`",
    `- \`skills/\`, from \`${source}/skills/*.md\`. \`skills/README.md\` lists them by tier.`,
    `- \`commands/\`, from \`${source}/commands/\``,
    `- \`scripts/\`, from \`${source}/scripts/\`: what \`proceed-with-the-recommendation\` runs as`,
    "  `${CLAUDE_PLUGIN_ROOT}/scripts/<name>`. `scripts/README.md` is their inventory.",
    `- \`hooks/hooks.json\` and \`hooks/${EXTRAS_HOOK}\`: the one hook this plugin registers,`,
    "  on `Skill` calls. The script is a copy of the one built to `hooks/` at the",
    "  repository root.",
    "- `lib/`: the five files that script imports, copied from `lib/` at the repository root.",
    "",
    "A skill is text the agent reads. This plugin registers one hook and no MCP",
    `server. The hook, \`hooks/${EXTRAS_HOOK}\`, runs on a \`Skill\` call and allows it unless`,
    "`companion_preference` is set to `strict-companions`; the `superpowers` skill",
    "describes the setting and what the hook cannot see.",
    "",
    "## Required vs Optional companions",
    "",
    "The `proceed-with-the-recommendation` skill (bundled here) routes each",
    "recommendation it walks to a specialist skill. Some specialists ship in",
    `this plugin or in \`${PACKAGE_NAME}\`, which is installed with it; the rest live in`,
    "external plugins. Every external routing target has a concretely-worded",
    "inline fallback in the orchestrator skill, so the walk works with no other",
    "plugin present — the trade-off is fallback quality vs dedicated-skill quality.",
    "",
    "**In this plugin:**",
    "",
    "- `proceed-with-the-recommendation` — the orchestrator itself",
    "- `wild-risa-balance` — the shape of the recommendation list it walks",
    "",
    `**In \`${PACKAGE_NAME}\`, its dependency (no extra install needed):**`,
    "",
    "- `continuous-improvement` — core 7 Laws skill",
    "- `tdd-workflow` — one failing test, the smallest code that passes it, then the full suite, one behavior at a time",
    "- The tier 1 and tier 2 skills, among them `gateguard`, `verification-loop`",
    "  and `goal-monitor`. That plugin's `skills/README.md` lists every skill by",
    "  tier. Only a script under its `hooks/` can refuse a tool call.",
    "",
    "**Optional companions the orchestrator routes to (install separately if",
    "you want the dedicated skill instead of the inline fallback):**",
    "",
    "| Source plugin | Routing targets | Notes |",
    "|---|---|---|",
    "| `obra/superpowers` | `superpowers:brainstorming`, `:writing-plans`, `:systematic-debugging`, `:test-driven-development`, `:requesting-code-review`, `:verification-before-completion`, `:dispatching-parallel-agents`, `:finishing-a-development-branch` | Largest external surface; covers planning, debugging, parallel dispatch, branch-finish |",
    "| Not shipped by this plugin or by `obra/superpowers` | `simplify`, `schedule`, `loop`, `update-config` | Skill names with no plugin prefix. The orchestrator uses a skill by that name when the host has one, and its inline fallback when it does not |",
    "| Claude Code host (Anthropic built-in) | `security-review` | Ships with the host CLI itself, not a separate plugin install |",
    "| `code-review` plugin | `code-review` | Diff walk + severity tagging |",
    "| `documentation-lookup` agent / `context7` MCP | `documentation-lookup` | Library docs lookup with citations |",
    "| `frontend-design` plugin | `frontend-design:frontend-design` | Distinctive UI generation |",
    "| `commit-commands` plugin | `commit-commands:commit`, `:commit-push-pr` | Conventional-commit + push-PR helpers |",
    "",
    "Full per-target audit (license status, bundled flag, inline fallback,",
    "risk-if-absent) lives in `docs/audits/2026-05-06-routing-target-gap.md`.",
    "Per-target inline fallbacks are spelled out in the orchestrator skill at",
    "`skills/proceed-with-the-recommendation/SKILL.md` § \"Routing Table",
    "(with Inline Fallbacks)\".",
    "",
  ].join("\n");

  await writeFile(join(EXTRAS_BUNDLE_DIR, "README.md"), readme);
}

// The optional plugin. Its tree is removed first, like the default one: a
// source file that was deleted or moved out would otherwise stay in the bundle,
// and verify:generated cannot see a file that should not be there.
async function writeExtrasBundle(): Promise<void> {
  const sourceRoot = join(REPO_ROOT, EXTRAS_BUNDLE.sourceRoot);
  await rm(EXTRAS_BUNDLE_DIR, { recursive: true, force: true });
  await mkdir(EXTRAS_BUNDLE_DIR, { recursive: true });

  await Promise.all([
    writeJson(
      join(EXTRAS_BUNDLE_DIR, ".claude-plugin", "plugin.json"),
      getExtrasPluginManifest(),
    ),
    copyDirectory(join(sourceRoot, "commands"), join(EXTRAS_BUNDLE_DIR, "commands")),
    // What proceed-with-the-recommendation runs as ${CLAUDE_PLUGIN_ROOT}/scripts/<name>.
    // Claude Code points that at the plugin the skill came from, so they ship here.
    copyDirectory(join(sourceRoot, "scripts"), join(EXTRAS_BUNDLE_DIR, "scripts")),
    copyFileTo(join(REPO_ROOT, "hooks", EXTRAS_HOOK), join(EXTRAS_BUNDLE_DIR, "hooks", EXTRAS_HOOK)),
    ...EXTRAS_HOOK_LIBS.map((name) =>
      copyFileTo(join(REPO_ROOT, "lib", name), join(EXTRAS_BUNDLE_DIR, "lib", name)),
    ),
    copyFileTo(join(REPO_ROOT, "LICENSE"), join(EXTRAS_BUNDLE_DIR, "LICENSE")),
    writeExtrasBundleReadme(),
  ]);
  await writeJson(join(EXTRAS_BUNDLE_DIR, "hooks", "hooks.json"), getExtrasHooksConfig());
  await writeBundledSkills(EXTRAS_BUNDLE);
}

await mkdir(PLUGINS_DIR, { recursive: true });

for (const mode of PLUGIN_MODES) {
  const outputPath = join(PLUGINS_DIR, `${mode}.json`);
  await writeFile(outputPath, `${JSON.stringify(getPluginManifest(mode), null, 2)}\n`);
  console.log(`Generated ${outputPath}`);
}

await writePluginBundle();
console.log(`Generated ${join(PLUGIN_BUNDLE_DIR, ".claude-plugin", "plugin.json")}`);
await writeExtrasBundle();
console.log(`Generated ${join(EXTRAS_BUNDLE_DIR, ".claude-plugin", "plugin.json")}`);
console.log(`Generated ${CLAUDE_REPO_MARKETPLACE_PATH}`);
await writeFile(CLOUDPLUGIN_PATH, renderCloudplugin(await readFile(CLOUDPLUGIN_PATH, "utf8"), VERSION));
console.log(`Updated version and compatibleWith in ${CLOUDPLUGIN_PATH}`);
