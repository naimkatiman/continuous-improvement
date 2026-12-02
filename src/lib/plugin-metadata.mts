import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const PACKAGE_NAME = "continuous-improvement";

// One entry per plugin tree the build writes under plugins/. The generator
// writes a bundle's skills from this entry, and check-skill-mirror,
// check-everything-mirror, check-routing-targets and
// check-superpowers-companion-table read the same list, so a bundle that is
// added here is built and checked without a second list to keep in step.
export interface BundleSpec {
  /** The plugin's name. Its core skill, when it has one, is bundled under this name. */
  name: string;
  /** The generated tree, relative to the repository root. */
  pluginRoot: string;
  /**
   * Where the bundle's hand-kept sources are, relative to the repository root:
   * `skills/<name>.md` and `commands/`. A bundled file with no copy under this
   * root is looked up at the repository root, where `hooks/`, `lib/` and
   * `LICENSE` live for every bundle.
   */
  sourceRoot: string;
  /** The file under sourceRoot bundled as `skills/<name>/SKILL.md`, or null for a bundle with no core skill. */
  coreSkill: string | null;
}

export const CORE_BUNDLE: BundleSpec = {
  name: PACKAGE_NAME,
  pluginRoot: `plugins/${PACKAGE_NAME}`,
  sourceRoot: ".",
  coreSkill: "SKILL.md",
};

// The optional plugin. Nothing installs it unless asked: `/plugin install`
// by name in Claude Code, `--extras` on the npm installers, which read its
// built tree at plugins/<this name>. Its hand-kept sources are under
// EXTRAS_SOURCE_DIR (`skills/<name>.md`, `commands/`), and it has no core skill.
export const EXTRAS_PLUGIN_NAME = "ci-extras";
export const EXTRAS_SOURCE_DIR = "extras";

export const EXTRAS_BUNDLE: BundleSpec = {
  name: EXTRAS_PLUGIN_NAME,
  pluginRoot: `plugins/${EXTRAS_PLUGIN_NAME}`,
  sourceRoot: EXTRAS_SOURCE_DIR,
  coreSkill: null,
};

export const BUNDLES: readonly BundleSpec[] = [CORE_BUNDLE, EXTRAS_BUNDLE];

// package.json sits beside lib/ in the repository and in the npm package. The
// plugin bundle ships no package.json, so there the version comes from the
// generated .claude-plugin/plugin.json, which carries the same value.
const PACKAGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PKG_PATH = join(PACKAGE_ROOT, "package.json");
const VERSION_SOURCE = existsSync(PKG_PATH)
  ? PKG_PATH
  : join(PACKAGE_ROOT, ".claude-plugin", "plugin.json");
export const VERSION: string = (JSON.parse(readFileSync(VERSION_SOURCE, "utf8")) as { version: string }).version;

export const PLUGIN_MODES = ["beginner", "expert"] as const;

export type PluginMode = typeof PLUGIN_MODES[number];
export type HookType =
  | "PreToolUse"
  | "PostToolUse"
  | "UserPromptSubmit"
  | "SessionStart"
  | "SessionEnd"
  | "Stop";

export interface SchemaProperty {
  default?: boolean | number | string | string[];
  description?: string;
  items?: {
    type: string;
  };
  type: string;
}

export interface ToolDefinition {
  description: string;
  inputSchema: {
    properties: Record<string, SchemaProperty>;
    required: string[];
    type: "object";
  };
  name: string;
}

export interface PluginManifestTool {
  name: string;
  what: string;
}

export interface PluginManifest {
  description: string;
  hooks: {
    description: string;
    included: HookType[];
  };
  mode: PluginMode;
  name: string;
  setup: {
    claude_code: {
      mcpServers: Record<string, { args: string[]; command: string }>;
    };
    claude_desktop: {
      mcpServers: Record<string, { args: string[]; command: string }>;
    };
  };
  tools: PluginManifestTool[];
  version: string;
}

export interface PluginAuthor {
  name: string;
  url?: string;
}

export interface PluginHookCommand {
  command: string;
  timeout: number;
  type: "command";
}

export interface PluginHooksConfig {
  hooks: Partial<Record<HookType, Array<{ matcher?: string; hooks: PluginHookCommand[] }>>>;
}

export interface PluginMcpConfig {
  mcpServers: Record<string, { args: string[]; command: string }>;
}

export interface ClaudePluginManifest {
  author: {
    name: string;
    url?: string;
  };
  /** Plugins Claude Code installs with this one. A bare name is looked up in the same marketplace. */
  dependencies?: string[];
  description: string;
  homepage: string;
  keywords: string[];
  license: string;
  name: string;
  repository: string;
  version: string;
}

export interface ClaudeMarketplacePluginEntry {
  author: {
    name: string;
    email?: string;
    url?: string;
  };
  category: string;
  description: string;
  homepage: string;
  name: string;
  source: string;
  version: string;
}

export interface ClaudePluginMarketplaceManifest {
  description: string;
  name: string;
  owner: {
    name: string;
  };
  plugins: ClaudeMarketplacePluginEntry[];
}

interface ToolCatalogEntry extends ToolDefinition {
  manifestWhat: string;
}

interface ModeMetadata {
  description: string;
  hookDescription: string;
  hooks: HookType[];
}

const REPOSITORY_URL = "https://github.com/naimkatiman/continuous-improvement";
const HOMEPAGE_URL = `${REPOSITORY_URL}#readme`;
const AUTHOR: PluginAuthor = {
  name: "naimkatiman",
  url: "https://github.com/naimkatiman",
};
const KEYWORDS = [
  "coding-agents",
  "ambition",
  "be-ambitious",
  "ai-discipline",
  "claude-code",
  "claude-code-skill",
  "ai-agent",
  "agent-skill",
  "mulahazah",
  "instinct",
  "hooks",
  "mcp",
  "mcp-server",
  "github-action",
  "transcript-linter",
];
const EXTRAS_KEYWORDS = ["coding-agents", "claude-code", "claude-code-skill", "ai-agent", "agent-skill"];
const CLAUDE_PLUGIN_CATEGORY = "productivity";
const SHARED_PLUGIN_DESCRIPTION =
  "Ambition and discipline for coding agents: the be-ambitious skill and a seven-step loop. A hook denies known destructive shell commands. Opt-in hooks deny pushes to protected branches and edits to the files that wire the guardrails, and hold a turn open on a failing typecheck. Tool calls go to a local searchable log; saved lessons load by session hook. Ships 18 bundled skills and an MCP server.";
// The optional plugin's description, in its manifest and its marketplace entry.
// It names each skill the plugin holds (src/test/extras-bundle.test.mts) and
// never gives a count of them: check-skill-count reads every "N bundled
// skills" in the marketplace file as a claim about the default plugin.
const EXTRAS_PLUGIN_DESCRIPTION =
  "Optional skills and commands for continuous-improvement. Not installed by default. It holds proceed-with-the-recommendation, which walks a list of recommendations and routes each item to a skill, with its /proceed-with-the-recommendation command and the scripts it runs; wild-risa-balance, which shapes such a list as bold options above a safe baseline; superpowers, a routing table across this marketplace's plugins, with its /superpowers command, the /companion-preference command and one hook on Skill calls that refuses a route only under the strict-companions setting; and model-forward, a stance for deciding how much scaffolding to keep, with its /model-forward command.";

// Four vendored upstream companions registered alongside the CI plugin.
// Each entry points at a pinned-SHA snapshot under third-party/<name>/.
// See third-party/MANIFEST.md for refresh recipes and per-snapshot
// OUR_NOTES.md for integration scope and overlap matrices. The unified
// /superpowers dispatcher (extras/skills/superpowers.md, in the optional
// ci-extras plugin) routes across all four.
// Product-management coverage is supplied by phuryn/pm-skills as an
// out-of-band marketplace install — see docs/THIRD_PARTY.md for the
// `claude plugin marketplace add phuryn/pm-skills` recipe and the eight
// installable plugins (pm-toolkit, pm-product-strategy, pm-product-discovery,
// pm-market-research, pm-data-analytics, pm-marketing-growth,
// pm-go-to-market, pm-execution).
// The version is not written here: getClaudeRepoMarketplaceManifest reads it
// from each snapshot's own .claude-plugin/plugin.json, so a refresh cannot leave
// the marketplace stating the old one. Skill, agent and command names and
// counts in a description are checked against the snapshot by
// src/test/marketplace-companions.test.mts.
const THIRD_PARTY_COMPANIONS: Omit<ClaudeMarketplacePluginEntry, "version">[] = [
  {
    name: "superpowers",
    description:
      "Obra's core skills library for Claude Code, 14 skills for TDD, debugging, planning, review and branch work. Skills: brainstorming, dispatching-parallel-agents, executing-plans, finishing-a-development-branch, receiving-code-review, requesting-code-review, subagent-driven-development, systematic-debugging, test-driven-development, using-git-worktrees, using-superpowers, verification-before-completion, writing-plans, writing-skills. Vendored snapshot at third-party/superpowers/ pinned to upstream SHA b36e082. Companion to the /superpowers dispatcher in the ci-extras plugin.",
    source: "./third-party/superpowers",
    author: {
      name: "Jesse Vincent",
      email: "jesse@fsck.com",
    },
    category: "workflow",
    homepage: "https://github.com/obra/superpowers",
  },
  {
    name: "agent-skills",
    description:
      "Addy Osmani's production-grade engineering skills for AI coding agents: 21 skills and 3 agents covering the full software development lifecycle. Skills: spec-driven-development, source-driven-development, context-engineering, idea-refine, incremental-implementation, test-driven-development, code-review-and-quality, code-simplification, security-and-hardening, debugging-and-error-recovery, performance-optimization, api-and-interface-design, frontend-ui-engineering, browser-testing-with-devtools, ci-cd-and-automation, deprecation-and-migration, documentation-and-adrs, git-workflow-and-versioning, planning-and-task-breakdown, shipping-and-launch, using-agent-skills. Vendored snapshot at third-party/addy-agent-skills/ pinned to upstream SHA 742dca5.",
    source: "./third-party/addy-agent-skills",
    author: {
      name: "Addy Osmani",
    },
    category: "workflow",
    homepage: "https://github.com/addyosmani/agent-skills",
  },
  {
    name: "ruflo-swarm",
    description:
      "Agent teams, swarm coordination, Monitor streams, and worktree isolation. Wraps 4 swarm_* + 8 agent_* MCP tools (12 total) plus 6 topologies (hierarchical, mesh, hierarchical-mesh, ring, star, adaptive). Ships 2 skills, 2 agents and 2 commands. Skills: swarm-init and monitor-stream. Commands: /swarm and /watch. Cherry-picked from ruvnet/ruflo monorepo (the other 31 plugins are explicitly out of scope). Vendored snapshot at third-party/ruflo-swarm/ pinned to upstream SHA addb5cd. Activation note: assets reference unpinned npx @claude-flow/cli@latest — supply-chain risk inert until installed.",
    source: "./third-party/ruflo-swarm",
    author: {
      name: "ruvnet",
      url: "https://github.com/ruvnet",
    },
    category: "orchestration",
    homepage: "https://github.com/ruvnet/ruflo",
  },
  {
    name: "oh-my-claudecode",
    description:
      "Multi-agent orchestration system for Claude Code: 37 skills and 19 agents covering audit, plan, build, verify, ship, release, and ops. Skills include: ralph, ralplan, autopilot, ultragoal, team, trace, release, review, verify, debug, deep-interview, autoresearch, visual-verdict. Vendored snapshot at third-party/oh-my-claudecode/ pinned to upstream SHA 4820f56. Heavy overlap with the /superpowers table in the ci-extras plugin, so pick per task.",
    source: "./third-party/oh-my-claudecode",
    author: {
      name: "Yeachan-Heo",
    },
    category: "orchestration",
    homepage: "https://github.com/Yeachan-Heo/oh-my-claudecode",
  },
];

// Called only through getClaudeRepoMarketplaceManifest (the generator and its
// test, from the repo root, where third-party/ exists). Reading it lazily keeps
// the bundled copy of this module under plugins/ from touching third-party/.
function snapshotVersion(source: string): string {
  const pluginJson = join(PKG_PATH, "..", source, ".claude-plugin", "plugin.json");
  return (JSON.parse(readFileSync(pluginJson, "utf8")) as { version: string }).version;
}

export function isPluginMode(value: string | undefined): value is PluginMode {
  return value === "beginner" || value === "expert";
}

const BEGINNER_TOOL_ENTRIES: ToolCatalogEntry[] = [
  {
    name: "ci_status",
    description:
      "Show current level, instinct count, and observation count for this project. Good starting point to see what the system has learned.",
    manifestWhat: "See what the system has learned about your project",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "ci_instincts",
    description:
      "List all learned instincts for this project with their confidence levels and behaviors.",
    manifestWhat: "List all learned behaviors with confidence levels",
    inputSchema: {
      type: "object",
      properties: {
        min_confidence: {
          type: "number",
          description: "Minimum confidence to show (default: 0)",
          default: 0,
        },
      },
      required: [],
    },
  },
  {
    name: "ci_reflect",
    description:
      "Generate a structured reflection for the current session. Provide a summary of what you worked on.",
    manifestWhat: "Reflect on what you did this session",
    inputSchema: {
      type: "object",
      properties: {
        summary: {
          type: "string",
          description: "Brief summary of what was done this session",
        },
      },
      required: ["summary"],
    },
  },
  {
    name: "ci_gateguard_clear",
    description:
      "Clear the GateGuard gate for one or more files after presenting the required facts (importers, affected APIs, data schema, the user's instruction). Records canonical per-file clearance in the session state the hook reads, so the next Edit/Write to those paths is allowed. Clearance matches regardless of drive-letter case or path separator. Available in beginner mode because the gate fires for every install.",
    manifestWhat: "Clear the GateGuard gate for files after presenting facts",
    inputSchema: {
      type: "object",
      properties: {
        file_paths: {
          type: "array",
          description: "File paths to clear — the paths named in the GateGuard block reason",
          items: { type: "string" },
        },
        file_path: {
          type: "string",
          description: "A single file path to clear (alternative to file_paths)",
        },
        state_path: {
          type: "string",
          description:
            "State-file path from the GateGuard block reason (the session-scoped gateguard-session.json). Pass it verbatim so the clearance lands in the session the hook is reading; it must resolve inside the instincts root (CI_INSTINCTS_HOME when set, else ~/.claude/instincts; every agent shares it). Omitting it falls back to the unscoped canonical dir — safe only in legacy (no session id) contexts; when the hook is session-scoped, omitting it writes to the wrong dir and the retry will still block.",
        },
      },
      required: [],
    },
  },
];

const EXPERT_TOOL_ENTRIES: ToolCatalogEntry[] = [
  {
    name: "ci_reinforce",
    description:
      "Accept or reject an instinct suggestion. Adjusts confidence: +0.15 for accept, -0.1 for reject.",
    manifestWhat: "Accept or reject instinct suggestions to tune confidence",
    inputSchema: {
      type: "object",
      properties: {
        instinct_id: { type: "string", description: "The instinct ID to reinforce" },
        accepted: {
          type: "boolean",
          description: "true = accept (+0.15), false = reject (-0.1)",
        },
      },
      required: ["instinct_id", "accepted"],
    },
  },
  {
    name: "ci_create_instinct",
    description:
      "Manually create a new instinct with a trigger, body, and starting confidence.",
    manifestWhat: "Manually create instincts with custom triggers and confidence",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Unique instinct ID (kebab-case)" },
        trigger: { type: "string", description: "When this instinct applies" },
        body: { type: "string", description: "The behavior to follow" },
        confidence: {
          type: "number",
          description: "Starting confidence 0.0-0.9 (default: 0.6)",
          default: 0.6,
        },
        domain: {
          type: "string",
          description: "Domain: workflow|tooling|testing|patterns|code-style",
          default: "workflow",
        },
        scope: {
          type: "string",
          description: "Scope: project|global",
          default: "project",
        },
      },
      required: ["id", "trigger", "body"],
    },
  },
  {
    name: "ci_observations",
    description: "View recent tool call observations captured by hooks.",
    manifestWhat: "View raw tool call observations captured by hooks",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "number",
          description: "Number of recent observations to return (default: 20)",
          default: 20,
        },
      },
      required: [],
    },
  },
  {
    name: "ci_export",
    description: "Export all instincts as a JSON array for sharing or backup.",
    manifestWhat: "Export instincts as JSON for sharing or backup",
    inputSchema: {
      type: "object",
      properties: {
        scope: {
          type: "string",
          description: "Which instincts: project|global|all (default: all)",
          default: "all",
        },
      },
      required: [],
    },
  },
  {
    name: "ci_import",
    description: "Import instincts from a JSON array. Skips duplicates by ID.",
    manifestWhat: "Import instincts from JSON (skip duplicates)",
    inputSchema: {
      type: "object",
      properties: {
        instincts_json: {
          type: "string",
          description: "JSON array of instinct objects to import",
        },
        scope: {
          type: "string",
          description: "Import to: project|global (default: project)",
          default: "project",
        },
      },
      required: ["instincts_json"],
    },
  },
  {
    name: "ci_plan_init",
    description:
      "Create task_plan.md, findings.md, and progress.md in the project root for persistent file-based planning.",
    manifestWhat: "Create project-root planning files for persistent task memory",
    inputSchema: {
      type: "object",
      properties: {
        goal: { type: "string", description: "Goal for the planning workflow" },
        phases: {
          type: "array",
          description:
            "Optional ordered phase names. Defaults to Research, Plan, Execute, Verify, Reflect.",
          items: { type: "string" },
        },
        force: {
          type: "boolean",
          description: "Overwrite existing planning files",
          default: false,
        },
      },
      required: ["goal"],
    },
  },
  {
    name: "ci_plan_status",
    description:
      "Summarize the status of task_plan.md, findings.md, and progress.md in the project root.",
    manifestWhat: "Summarize task_plan.md, findings.md, and progress.md status",
    inputSchema: {
      type: "object",
      properties: {
        include_contents: {
          type: "boolean",
          description: "Include raw file contents in the response",
          default: false,
        },
      },
      required: [],
    },
  },
  {
    name: "ci_dashboard",
    description:
      "Visual dashboard showing instinct health, observation stats, confidence distribution, and learning progress.",
    manifestWhat:
      "Visual dashboard showing instinct health, confidence distribution, and learning progress",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "ci_load_pack",
    description:
      "Load a starter instinct pack (react, python, go) into the current project.",
    manifestWhat: "Load starter instinct packs (react, python, go) into the current project",
    inputSchema: {
      type: "object",
      properties: {
        pack: { type: "string", description: "Pack name: react, python, or go" },
      },
      required: ["pack"],
    },
  },
  {
    name: "ci_goal_check",
    description:
      "Check whether recent tool activity still relates to the stated goal. Reads the '## Goal' section of task_plan.md (plus optional '## Goal Keywords' and '## Goal Scope' sections), scores the last N observations, and reports a drift score with the top off-goal tool calls.",
    manifestWhat: "Detect when a session has drifted from its stated goal",
    inputSchema: {
      type: "object",
      properties: {
        limit: {
          type: "number",
          description: "How many recent observations to score (default: 30)",
          default: 30,
        },
        goal_file: {
          type: "string",
          description:
            "Path to a goal/plan markdown file. Defaults to task_plan.md in the project root, then <hash>/goal.md under the instincts root (CI_INSTINCTS_HOME when set, else ~/.claude/instincts; every agent shares it)",
        },
      },
      required: [],
    },
  },
  {
    name: "ci_recall",
    description:
      "Search past tool-call observations with BM25 ranking. Answers 'have I seen this before?' against <hash>/observations.jsonl under the instincts root (CI_INSTINCTS_HOME when set, else ~/.claude/instincts; every agent shares it) and returns the most relevant past activity with redacted snippets. Lexical, not semantic.",
    manifestWhat: "Search past sessions for relevant prior activity (episodic recall)",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search terms, e.g. an error message or a past task" },
        k: {
          type: "number",
          description: "How many results to return (default: 5)",
          default: 5,
        },
        since: {
          type: "string",
          description: "Only search rows newer than this — ISO timestamp or relative window like '7d', '24h', '30m'",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "ci_distill_candidates",
    description:
      "List distillation candidates: tool sequences that recurred across multiple successful sessions and could become reusable instincts. Read-only analysis — proposes nothing until you run ci_distill_propose.",
    manifestWhat: "Find repeated successful tool sequences worth turning into skills",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
  {
    name: "ci_distill_propose",
    description:
      "Write a DRAFT instinct for a distillation candidate to <hash>/drafts/ under the instincts root (CI_INSTINCTS_HOME when set, else ~/.claude/instincts; every agent shares it). The draft has a placeholder body for you to edit; it does not affect behavior until promoted.",
    manifestWhat: "Draft a reusable instinct from a repeated successful pattern",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Candidate id from ci_distill_candidates" },
      },
      required: ["id"],
    },
  },
  {
    name: "ci_distill_promote",
    description:
      "Promote an edited draft into a live project instinct at 0.5 confidence (SUGGEST tier) and consume the draft. Run after editing the draft body produced by ci_distill_propose.",
    manifestWhat: "Promote an edited draft into a live instinct",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Draft id to promote" },
      },
      required: ["id"],
    },
  },
  {
    name: "ci_distill_from_workflow",
    description:
      "Draft a reusable instinct from the most recent completed-and-verified native Workflow run in this project's observation feed. A Workflow script is an authored recipe, so a single run whose output passed verification is enough — unlike ci_distill_candidates, which needs a pattern repeated across sessions. Writes a DRAFT to drafts/ (a skeleton you edit); it changes no behavior until promoted with ci_distill_promote. Returns a message when no verified workflow run is found.",
    manifestWhat: "Draft a reusable instinct from a verified Workflow run",
    inputSchema: { type: "object", properties: {}, required: [] },
  },
];

// The mode is the MCP server's; a skill is guidance, and only a hook refuses.
// src/test/plugin-description.test.mts holds each sentence to the tools the
// mode serves and the hooks the plugin registers.
const MODE_METADATA: Record<PluginMode, ModeMetadata> = {
  beginner: {
    description:
      `Ambition and discipline for coding agents, beginner mode of the MCP server: ${BEGINNER_TOOL_ENTRIES.length} tools for status, the saved lessons, a reflection template and a file-gate clearance. The bundled skills, be-ambitious among them, are guidance the agent reads. Only a hook refuses a call.`,
    hooks: ["PreToolUse", "PostToolUse", "UserPromptSubmit"],
    hookDescription:
      "Where the hooks are installed (the Claude Code plugin, or install --target <agent> --hooks; per agent in docs/AGENT-SUPPORT.md): hooks/gateguard.mjs denies destructive commands and blind edits before they run, and bin/observe.mjs logs each tool call that runs. The prompt hooks stay off until you set CI_ROUTE_PROMPT=1 or CI_RECALL_BRIEFING=1.",
  },
  expert: {
    description:
      `Ambition and discipline for coding agents, expert mode of the MCP server: all ${BEGINNER_TOOL_ENTRIES.length + EXPERT_TOOL_ENTRIES.length} tools. Search the log (ci_recall), save and weigh lessons (ci_create_instinct, ci_reinforce), write the plan files (ci_plan_init) and score recent calls against the goal (ci_goal_check). The bundled skills, be-ambitious among them, are guidance the agent reads. Nothing applies a lesson for you.`,
    hooks: ["PreToolUse", "PostToolUse", "UserPromptSubmit", "SessionStart", "SessionEnd"],
    hookDescription:
      "The hooks of beginner mode: bin/observe.mjs logs each tool call that runs, and hooks/gateguard.mjs denies destructive commands and blind edits where it is installed. hooks/session.mjs also prints up to 10 saved lessons at session start, where the agent has a session hook, and writes a reminder to reflect at session end (debug log only).",
  },
};

function getToolCatalog(mode: PluginMode): ToolCatalogEntry[] {
  return mode === "expert"
    ? [...BEGINNER_TOOL_ENTRIES, ...EXPERT_TOOL_ENTRIES]
    : [...BEGINNER_TOOL_ENTRIES];
}

export function getToolDefinitions(mode: PluginMode): ToolDefinition[] {
  return getToolCatalog(mode).map(({ name, description, inputSchema }) => ({
    name,
    description,
    inputSchema,
  }));
}

export function getToolNames(mode: PluginMode): string[] {
  return getToolCatalog(mode).map((tool) => tool.name);
}

export function getPluginManifest(mode: PluginMode): PluginManifest {
  const modeMetadata = MODE_METADATA[mode];
  const mcpServerConfig = {
    command: "node",
    args: ["<install-path>/bin/mcp-server.mjs", "--mode", mode],
  };

  return {
    name: PACKAGE_NAME,
    version: VERSION,
    mode,
    description: modeMetadata.description,
    tools: getToolCatalog(mode).map((tool) => ({
      name: tool.name,
      what: tool.manifestWhat,
    })),
    setup: {
      claude_desktop: {
        mcpServers: {
          [PACKAGE_NAME]: mcpServerConfig,
        },
      },
      claude_code: {
        mcpServers: {
          [PACKAGE_NAME]: mcpServerConfig,
        },
      },
    },
    hooks: {
      included: [...modeMetadata.hooks],
      description: modeMetadata.hookDescription,
    },
  };
}

// The MCP server `/plugin install` registers, written to `.mcp.json` at the
// bundle root. Claude Code substitutes ${CLAUDE_PLUGIN_ROOT} in `args` and
// starts the server when the plugin is enabled. Expert mode, because /recall,
// /goal-check and /distill call tools the beginner mode does not serve.
export function getPluginMcpConfig(): PluginMcpConfig {
  return {
    mcpServers: {
      [PACKAGE_NAME]: {
        command: "node",
        args: ["${CLAUDE_PLUGIN_ROOT}/bin/mcp-server.mjs", "--mode", "expert"],
      },
    },
  };
}

export function getClaudePluginManifest(): ClaudePluginManifest {
  return {
    name: PACKAGE_NAME,
    version: VERSION,
    description: SHARED_PLUGIN_DESCRIPTION,
    author: AUTHOR,
    homepage: HOMEPAGE_URL,
    repository: REPOSITORY_URL,
    license: "MIT",
    keywords: [...KEYWORDS],
  };
}

// The optional plugin's manifest. Its skills are used alongside the default
// plugin's, so it names that plugin as a dependency and Claude Code installs
// both when asked for this one.
export function getExtrasPluginManifest(): ClaudePluginManifest {
  return {
    name: EXTRAS_PLUGIN_NAME,
    version: VERSION,
    description: EXTRAS_PLUGIN_DESCRIPTION,
    author: AUTHOR,
    homepage: HOMEPAGE_URL,
    repository: REPOSITORY_URL,
    license: "MIT",
    keywords: [...EXTRAS_KEYWORDS],
    dependencies: [PACKAGE_NAME],
  };
}

// Cold Node startup on loaded Windows hosts has exceeded five seconds.
const HOOK_TIMEOUT_SECONDS = 30;

export function getPluginHooksConfig(): PluginHooksConfig {
  const hookTimeoutSeconds = HOOK_TIMEOUT_SECONDS;
  const gateguardCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/gateguard.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const hookPackCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/hook-pack.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const configGuardCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/config-guard.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const observeCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/bin/observe.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const sessionCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/session.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const threeSectionCloseCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/three-section-close.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const goalDriftStopCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/goal-drift-stop.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const workflowDistillCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/workflow-distill.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const typecheckStopCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/typecheck-stop.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const queryCostNudgeCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/query-cost-nudge.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const routePromptCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/route-prompt.mjs\"",
    timeout: hookTimeoutSeconds,
  };
  const recallBriefingCommand = {
    type: "command" as const,
    command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/recall-briefing.mjs\"",
    timeout: hookTimeoutSeconds,
  };

  return {
    hooks: {
      // Every PreToolUse group has a matcher naming the tools its hook can act
      // on, so a read-only call (Read, Grep, Glob, Task, any MCP tool) starts
      // no PreToolUse process, and neither does a Skill call: the one hook on
      // Skill, companion-preference, is registered by the optional plugin
      // (getExtrasHooksConfig). An Edit or Write starts two (gateguard,
      // config-guard); a shell call starts three (gateguard, hook-pack,
      // config-guard). The shell tools are Bash, the PowerShell tool Claude
      // Code exposes on Windows, and Monitor, whose command runs in the same
      // shell as Bash.
      // gateguard is the first group so its deny is the first decision. The
      // observer only runs on PostToolUse, on every tool: the gateguard
      // evidence file gate reads its rows, and gateguard-blocked calls are
      // intentionally not observed. route-prompt fires on UserPromptSubmit
      // and, only when CI_ROUTE_PROMPT is on (default off), emits a
      // system-reminder when a prompt pattern in hooks/route-table.json
      // matches; otherwise prompts pass through with no output.
      PreToolUse: [
        // gateguard denies only the file tools (the file gate) and the shell
        // tools (destructive commands, unquoted @{...} git refs). Every other
        // tool is allowed with nothing recorded.
        { matcher: "Bash|PowerShell|Monitor|Edit|MultiEdit|Write|NotebookEdit", hooks: [gateguardCommand] },
        // hook-pack gates a shell `git push` to protected branches and oversized
        // `git commit`s. Warn-default (CLAUDE_CI_HOOKPACK_GATE) — never blocks
        // until the operator opts in.
        { matcher: "Bash|PowerShell|Monitor", hooks: [hookPackCommand] },
        // config-guard watches the files that wire the guardrails
        // (.claude/settings*.json, .mcp.json, hooks.json, .claude/hooks/,
        // .claude/plugins/, .claude-plugin/) and the `claude plugin|mcp|config`
        // CLI forms. Matcher keeps read-only tools off the hot path.
        // Warn-default (CI_CONFIG_GUARD) — denies only under block.
        { matcher: "Bash|PowerShell|Monitor|Edit|MultiEdit|Write|NotebookEdit", hooks: [configGuardCommand] },
      ],
      PostToolUse: [{ hooks: [observeCommand] }],
      UserPromptSubmit: [{ hooks: [routePromptCommand, recallBriefingCommand] }],
      SessionStart: [{ hooks: [sessionCommand] }],
      SessionEnd: [{ hooks: [sessionCommand] }],
      Stop: [{ hooks: [threeSectionCloseCommand, goalDriftStopCommand, workflowDistillCommand, typecheckStopCommand, queryCostNudgeCommand] }],
    },
  };
}

// The optional plugin's hooks.json: the one hook behind its superpowers
// skill. companion-preference acts only on Skill calls; it allows every call
// under ci-first (the default) and companions-first, and denies a mapped
// bundled route under strict-companions. The script is built to hooks/ at the
// repository root with the others, and the generator copies it, and the lib
// files it imports, into the optional bundle. Claude Code sets
// CLAUDE_PLUGIN_ROOT to the root of the plugin whose hooks.json this is.
export function getExtrasHooksConfig(): PluginHooksConfig {
  return {
    hooks: {
      PreToolUse: [
        {
          matcher: "Skill",
          hooks: [
            {
              type: "command" as const,
              command: "node \"${CLAUDE_PLUGIN_ROOT}/hooks/companion-preference.mjs\"",
              timeout: HOOK_TIMEOUT_SECONDS,
            },
          ],
        },
      ],
    },
  };
}

export function getClaudePluginMarketplaceManifest(): ClaudePluginMarketplaceManifest {
  return {
    name: `${PACKAGE_NAME}-dev`,
    description:
      "Development marketplace for the Continuous Improvement Claude Code plugin.",
    owner: {
      name: AUTHOR.name,
    },
    plugins: [
      {
        name: PACKAGE_NAME,
        description: SHARED_PLUGIN_DESCRIPTION,
        version: VERSION,
        source: "./",
        author: {
          name: AUTHOR.name,
        },
        category: CLAUDE_PLUGIN_CATEGORY,
        homepage: REPOSITORY_URL,
      },
    ],
  };
}

export function getClaudeRepoMarketplaceManifest(
  extraPlugins: ClaudeMarketplacePluginEntry[] = [],
): ClaudePluginMarketplaceManifest {
  return {
    name: PACKAGE_NAME,
    description:
      "Marketplace for the Continuous Improvement Claude Code plugin, its optional ci-extras plugin and four vendored upstream companions (Obra superpowers, addyosmani/agent-skills, ruflo-swarm, oh-my-claudecode). All four companions are pinned-SHA snapshots in third-party/ — see third-party/MANIFEST.md for refresh recipes and per-snapshot OUR_NOTES.md for integration scope. Product-management coverage is provided out-of-band by phuryn/pm-skills via Claude Code's plugin marketplace — see docs/THIRD_PARTY.md.",
    owner: {
      name: AUTHOR.name,
    },
    plugins: [
      {
        name: PACKAGE_NAME,
        description: SHARED_PLUGIN_DESCRIPTION,
        version: VERSION,
        source: `./plugins/${PACKAGE_NAME}`,
        author: {
          name: AUTHOR.name,
        },
        category: CLAUDE_PLUGIN_CATEGORY,
        homepage: REPOSITORY_URL,
      },
      {
        name: EXTRAS_PLUGIN_NAME,
        description: EXTRAS_PLUGIN_DESCRIPTION,
        version: VERSION,
        source: `./${EXTRAS_BUNDLE.pluginRoot}`,
        author: {
          name: AUTHOR.name,
        },
        category: CLAUDE_PLUGIN_CATEGORY,
        homepage: REPOSITORY_URL,
      },
      ...THIRD_PARTY_COMPANIONS.map(({ name, description, ...rest }) => ({
        name,
        description,
        version: snapshotVersion(rest.source),
        ...rest,
      })),
      ...extraPlugins,
    ],
  };
}
