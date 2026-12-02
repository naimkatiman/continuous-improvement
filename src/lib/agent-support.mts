// agent-support.mts — What each coding agent gets from this package, as data.
//
// The public promise for every agent: whether the guard blocks a destructive
// command before it runs there, how saved lessons reach the model, whether a
// Stop gate can send a turn back, the install command and what the agent cannot
// do. docs/AGENT-SUPPORT.md (every row), and the README tier table, the landing
// table and the `compatibleWith` list in .cloudplugin/marketplace.json (the rows
// that block) are rendered from this table
// (bin/check-agent-matrix.mjs --write; the manifest by the build), and
// `npm run verify:agent-matrix` fails when a doc claims blocking for a row whose
// canBlockPreTool is not true.
//
// It sits beside lib/agent-profiles.mjs (tool names and input keys, one profile
// per agent that has a hook encoder) instead of inside it: agent-profiles.mjs is
// copied into the plugin bundle and the runtime the hooks run from, and these
// rows are read only by the docs check, the manifest generator and their tests.
// A test pins that every profile id has a row here.
//
// Every claim comes from the verified research of 2026-11-21 with the skeptic
// verdicts applied (docs/plans/2026-11-21-all-agents.md, "Verified capability
// matrix" and "Per-agent tier and install"), and from what the installer
// renders (lib/agent-install-plans.mjs notes). Each row cites its source. Pure:
// no I/O.

export type LessonRoute = "hook" | "rules file" | "none";
/** What the claim rests on: runs captured here, the installed binary or its bundled docs, or vendor docs only. */
export type Evidence = "tested" | "local" | "docs";
export type SupportTier = "full" | "partial" | "rules only";
/**
 * The "Pre-tool block" cell of the verified capability matrix for one surface,
 * copied by hand (nothing reads the plan's matrix to check it).
 * yes: the matrix cell is yes, also when it carries a setup step the Blocks
 *   cell states (Codex: "yes H (after /hooks trust)").
 * conditional: the matrix cell is partial only because the block holds on one
 *   build or setting (Junie: "partial H (Early Access only)"). The row may
 *   claim blocking, and its Blocks cell must name the condition ("yes, on ...").
 * partial: the research could not settle that a deny blocks there (the Kiro
 *   IDE: its two hook docs disagree on exit codes). No blocking is claimed.
 * no: no pre-tool hook.
 */
export type PreToolVerdict = "yes" | "conditional" | "partial" | "no";

export interface AgentSupport {
  /** The `--target` id; for a variant row, its own id. */
  id: string;
  /** Another surface of the agent installed with `--target <variantOf>` (the Kiro IDE beside Kiro CLI). */
  variantOf?: string;
  /** Display name first; every name a doc may use for the agent. */
  names: readonly string[];
  /** Other ids the .cloudplugin compatibleWith list carries for this agent when its row blocks. */
  compat: readonly string[];
  /** The guard (hooks/gateguard.mjs) blocks a destructive command before it runs. Anything but true counts as false. */
  canBlockPreTool: boolean;
  /** The verified matrix verdict. canBlockPreTool may be true, and the blocks cell may say yes, only when this is "yes", or "conditional" with the condition in the blocks cell. */
  preToolVerdict: PreToolVerdict;
  /** The "blocks" cell: "no" when canBlockPreTool is false, else "yes" plus its condition. */
  blocks: string;
  /** How saved lessons reach the model: a session hook, a rules file from `ci lessons`, or not at all. */
  lessons: LessonRoute;
  /** A Stop hook can send the turn back (hooks/typecheck-stop.mjs, hooks/goal-drift-stop.mjs). */
  stopGate: boolean;
  /** The install route registers or prints the MCP server (bin/mcp-server.mjs). */
  mcp: boolean;
  evidence: Evidence;
  /** The install commands, in order. */
  install: readonly string[];
  /** The step after the install, or "". */
  then: string;
  /** What the agent cannot do with this package. */
  cannot: string;
  source: string;
}

const NPX = "npx continuous-improvement install";
const LESSONS = (id: string): string => `For the lessons, run \`npx -p continuous-improvement ci lessons --format ${id} --write\`.`;

export const AGENT_SUPPORT: readonly AgentSupport[] = [
  {
    id: "claude",
    names: ["Claude Code"],
    compat: ["claude-code"],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, in every permission mode",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "tested",
    install: ["/plugin marketplace add naimkatiman/continuous-improvement", "/plugin install continuous-improvement@continuous-improvement"],
    then: "Restart Claude Code once so the commands load.",
    cannot: "Nothing is lost. The npm installer wires no guard for Claude Code, so use the plugin.",
    source: "This repository: plugins/continuous-improvement/hooks/hooks.json, the captured runs in README and QUICKSTART, the goldens in fixtures/agent-hooks/claude.json.",
  },
  {
    id: "codex",
    names: ["Codex CLI", "Codex"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, after you trust each hook in /hooks",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "local",
    install: [`${NPX} --target codex --hooks`],
    then: "Open /hooks in Codex and trust each hook. Add the printed MCP block to .codex/config.toml; it and .codex/hooks.json load only in a trusted project. `--scope user --run` writes ~/.codex/hooks.json and runs `codex mcp add` instead.",
    cannot: "Hooks stay off until trusted. Hosted tools bypass hooks. No Skill tool, so companion-preference, the hook of the optional ci-extras plugin, is not wired.",
    source: "Research Codex CLI 0.171 hook_pre_tool (skeptic: corrected; permissionDecision deny, exit 2 and empty-stdout allow hold) and hook_session_start (plain stdout); matrix row Codex CLI 0.171.",
  },
  {
    id: "gemini",
    names: ["Gemini CLI", "Gemini"],
    compat: ["gemini-cli"],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, in a trusted folder",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "local",
    install: [`${NPX} --target gemini --hooks`],
    then: "Trust the folder in Gemini CLI: it runs no settings.json hooks in an untrusted folder.",
    cannot: "No CLI command lists the hooks it loaded from settings.json; only `/hooks panel` inside a session does.",
    source: "Research Gemini CLI 0.41 hook_pre_tool BeforeTool (skeptic: corrected; top-level decision deny, permissionDecision ignored), AfterAgent, JSON session context; matrix row Gemini CLI 0.41.",
  },
  {
    id: "qwen",
    names: ["Qwen Code", "Qwen"],
    compat: ["qwen-code"],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, once you approve the project hooks or trust the folder",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "local",
    install: [`${NPX} --target qwen --hooks`],
    then: "Approve the project hooks in Qwen Code or trust the folder.",
    cannot: "`$ARGUMENTS` is not substituted in commands. The prompt hook also fires on tool results.",
    source: "Research Qwen Code 0.28 hook_pre_tool (skeptic: corrected; exit 2 and permissionDecision deny confirmed); matrix row Qwen Code 0.28.",
  },
  {
    id: "cursor",
    names: ["Cursor"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes (3.x)",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "local",
    install: [`${NPX} --target cursor --hooks`],
    then: "",
    cannot: "Cloud agents run no session hooks. 2.5.26 has no prompt context. Stray output from a hook stops every tool call on 3.x. The Cursor CLI is not covered.",
    source: "Research Cursor 2.5.26 / 3.20.17 hook_pre_tool (skeptic: corrected; flat permission deny, invalid JSON blocks on 3.20.17), additional_context, followup_message; matrix row Cursor IDE 3.20.17.",
  },
  {
    id: "copilot",
    names: ["GitHub Copilot CLI", "Copilot"],
    compat: ["github-copilot"],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target copilot --hooks`],
    then: "",
    cannot: "Prompt hook output is dropped, so the prompt hooks are not wired. A hook that times out fails open. The cloud agent reads only .github/hooks, and disableAllHooks turns every hook off. A read through `view` does not clear the blind-edit gate, so read the file through the shell first.",
    source: "Research GitHub Copilot hook_pre_tool (skeptic: corrected; exit 2 deny, fail-closed on errors, fail-open on timeouts), additionalContext, 8-block Stop cap; matrix row Copilot CLI.",
  },
  {
    id: "grok",
    names: ["Grok CLI", "Grok"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, in a trusted folder",
    lessons: "rules file",
    stopGate: true,
    mcp: true,
    evidence: "local",
    install: [`${NPX} --target grok --hooks`],
    then: `Run the printed \`grok mcp add\` step. ${LESSONS("grok")}`,
    cannot: "No session or prompt context, so lessons need the rules file.",
    source: "Research Grok Build 1.0.85 hook_pre_tool (skeptic: confirmed, fail-open on unknown tool names reproduced and fixed), systemMessage-only session output, Stop reason end_turn; matrix row Grok 1.0.85.",
  },
  {
    id: "devin",
    names: ["Devin Local", "Devin", "Windsurf"],
    compat: ["windsurf"],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, outside Restricted Mode",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "local",
    install: [`${NPX} --target devin --hooks`],
    then: "Run the printed `devin mcp add` step. `--target windsurf --hooks` is the same install.",
    cannot: "Restricted Mode runs no hooks. Hooks it imports from ~/.claude can fire twice. Plugin hooks fail open. A read through `read` may not clear the blind-edit gate (its path key is undocumented), so read the file through the shell first.",
    source: "Research Windsurf / Devin Local 3000.14 hook_pre_tool (skeptic: corrected; exit 2 or decision block, other non-zero exits fail open), JSON session context; matrix row Devin Local 3000.14.",
  },
  {
    id: "kiro",
    names: ["Kiro CLI", "Kiro"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes (exit 2)",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target kiro --hooks`],
    then: "",
    cannot: "CLI sessions on the V2 harness read agent-profile hooks, not this file. A hook crash exits 1, which Kiro CLI allows.",
    source: "Research Kiro hook_pre_tool (skeptic: corrected; on the CLI exit 0 allows, exit 2 blocks with stderr sent to the model, other codes warn and allow); matrix row Kiro CLI V3 (pre-tool block yes, exit 2).",
  },
  {
    id: "kiro-ide",
    variantOf: "kiro",
    names: ["Kiro IDE"],
    compat: [],
    canBlockPreTool: false,
    preToolVerdict: "partial",
    blocks: "not claimed (its hook docs disagree on exit codes)",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target kiro --hooks`],
    then: "",
    cannot: "The IDE's two hook pages disagree on what a non-zero exit does, and no IDE run was captured, so no blocking is claimed here. The same hooks answer with exit 2 on a deny. The IDE reads only the workspace .kiro/hooks, so install at project scope.",
    source: "Research Kiro hook_pre_tool (skeptic: corrected; hooks/actions.md says any non-zero exit blocks, ide/whats-new-v1/hooks.md says other non-zero exits are errors, not blocks); matrix row Kiro IDE 1.x, whose pre-tool cell is partial; the user-scope install note in lib/agent-install-plans.mjs.",
  },
  {
    id: "droid",
    names: ["Factory Droid", "Droid"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target droid --hooks`],
    then: "",
    cannot: "Context printed at PreToolUse is ignored. SubagentStop cannot send a turn back.",
    source: "Research [Droid] hook_pre_tool (skeptic: confirmed; Claude Code compatible, permissionDecision wins over decision); matrix row Factory Droid 1.17.",
  },
  {
    id: "auggie",
    names: ["Auggie"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes",
    lessons: "rules file",
    stopGate: false,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target auggie --hooks`],
    then: `Run the printed \`auggie mcp add --project\` step. ${LESSONS("auggie")}`,
    cannot: "Only the tool-call hooks act. Session, Stop and prompt hooks run in the background, so only the guards and the log are wired. A read through `view` does not clear the blind-edit gate, and one through `read` only when it names the file as `path`, so read the file through the shell first.",
    source: "Research [Auggie] hook_pre_tool (skeptic: confirmed; JSON read only on exit 0) and the background session, Stop and prompt hooks; matrix row Auggie 1.2.2.",
  },
  {
    id: "junie",
    names: ["Junie CLI", "Junie"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "conditional",
    blocks: "yes, on the Early Access build",
    lessons: "rules file",
    stopGate: false,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target junie --hooks --scope user`],
    then: `A project .junie/config.json loads only with --config-location, so install at user scope. ${LESSONS("junie")}`,
    cannot: "Stable builds run no hooks. SessionStart context is ignored. The documented tool event names no session; if a real one has none, every edit of an existing file needs the clear command the deny prints.",
    source: "Research [Junie] hook_pre_tool (skeptic: corrected; hooks are an Early Access feature, project config.json ignored by default); matrix row Junie CLI, whose pre-tool cell is partial (Early Access only).",
  },
  {
    id: "cline",
    names: ["Cline"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, while Enable Hooks is on",
    lessons: "none",
    stopGate: false,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target cline --hooks`],
    then: "In the VS Code extension, add the printed MCP snippet to cline_mcp_settings.json.",
    cannot: "No Stop gate and no session lessons. A hook error fails open.",
    source: "Research Cline 4.1.27 / CLI 3.0.75 hook_pre_tool (skeptic: corrected; cancel and errorMessage, fail-open, the extension scans only Documents/Cline/Hooks); matrix row Cline.",
  },
  {
    id: "goose",
    names: ["Goose"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes",
    lessons: "rules file",
    stopGate: true,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target goose --hooks`],
    then: `Add the printed extension block to Goose's config.yaml. ${LESSONS("goose")}`,
    cannot: "Post-tool, session and prompt hooks only observe. Hook commands run through sh -c, unverified on Windows.",
    source: "Research [Goose] hook_pre_tool (skeptic: corrected; only PreToolUse and Stop can block, decision block on stdout); matrix row Goose 1.60.",
  },
  {
    id: "opencode",
    names: ["OpenCode"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, through a local plugin file",
    lessons: "hook",
    stopGate: false,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target opencode --hooks`],
    then: "Add the printed `mcp` entry to opencode.json.",
    cannot: "1.x has no Stop gate (2.x continues a turn through experimental.idle). A deny reaches the model as a failed tool call and the turn goes on. OPENCODE_PURE turns plugins off.",
    source: "Research OpenCode V1 1.19 / V2 2.3 hook_pre_tool (skeptic: corrected; tool.execute.before throw confirmed, permission.ask refuted); matrix row OpenCode.",
  },
  {
    id: "amp",
    names: ["Amp"],
    compat: [],
    canBlockPreTool: true,
    preToolVerdict: "yes",
    blocks: "yes, through a local plugin file",
    lessons: "hook",
    stopGate: true,
    mcp: true,
    evidence: "docs",
    install: [`${NPX} --target amp --hooks`],
    then: "Add the printed `amp.mcpServers` entry to .amp/settings.json, then run `amp mcp approve continuous-improvement`.",
    cannot: "The plugin API is experimental. Plugins do not load in Puck or Spaces, and `amp -x` needs --plugin-ready-timeout.",
    source: "Research Amp hook_pre_tool (skeptic: corrected; tool.call reject-and-continue reaches the model as 'Tool rejected by plugin'); matrix row Amp.",
  },
  {
    id: "zed",
    names: ["Zed"],
    compat: [],
    canBlockPreTool: false,
    preToolVerdict: "no",
    blocks: "no",
    lessons: "rules file",
    stopGate: false,
    mcp: false,
    evidence: "docs",
    install: [`${NPX} --target zed`],
    then: LESSONS("zed"),
    cannot: "Zed has no hooks, so nothing is blocked. This package installs no MCP server or skills for Zed yet.",
    source: "Research [Zed] hook_pre_tool (skeptic: confirmed; no script hooks, only static tool_permissions); matrix row Zed 1.29; PR 15 Zed skills not done (docs/deferred.md).",
  },
  {
    id: "aider",
    names: ["Aider"],
    compat: [],
    canBlockPreTool: false,
    preToolVerdict: "no",
    blocks: "no",
    lessons: "rules file",
    stopGate: false,
    mcp: false,
    evidence: "docs",
    install: [`${NPX} --target aider`],
    then: `${LESSONS("aider")} Then list the printed file under \`read:\` in .aider.conf.yml.`,
    cannot: "Aider has no hooks, MCP client or skills, so nothing is blocked.",
    source: "Research [Aider] hook_pre_tool / hook_stop / hook_user_prompt (skeptic: confirmed; none); matrix row Aider 0.86.",
  },
];

/** Fail closed: only a literal true counts, so a missing or malformed flag never turns into a blocking claim. */
export function blocksPreTool(row: Pick<AgentSupport, "canBlockPreTool">): boolean {
  return row.canBlockPreTool === true;
}

/** The flags a row's install command takes beyond `--target <id> --hooks`: "--scope user" for Junie, "" for the rest. */
export function installFlags(row: Pick<AgentSupport, "install">): string {
  return (/--target \S+(.*)$/.exec(row.install[0] ?? "")?.[1] ?? "").replace(/\s*--hooks\b/, "").trim();
}

/**
 * full: blocks, lessons through a session hook, and a Stop gate.
 * partial: blocks, and one of the other two is missing; or the hooks run but
 *   the verified matrix rates the deny partial, so no blocking is claimed.
 * rules only: no hook this package can use.
 */
export function supportTier(row: Pick<AgentSupport, "canBlockPreTool" | "preToolVerdict" | "lessons" | "stopGate">): SupportTier {
  if (!blocksPreTool(row)) return row.preToolVerdict === "partial" ? "partial" : "rules only";
  return row.lessons === "hook" && row.stopGate === true ? "full" : "partial";
}

/**
 * The .cloudplugin compatibleWith list: the rows that block, each row's id and
 * then its compat ids, in table order, once each. A manifest key cannot say
 * "nothing is blocked there", so a row that does not block is left out.
 */
export function compatibleWith(rows: readonly AgentSupport[] = AGENT_SUPPORT): string[] {
  return [...new Set(rows.filter((row) => blocksPreTool(row)).flatMap((row) => [row.id, ...row.compat]))];
}

/**
 * .cloudplugin/marketplace.json with `version` and `compatibleWith` set from
 * package.json and this table, every other key kept in place. Throws when the
 * text is not a JSON object, so a broken manifest is never rewritten.
 */
export function renderCloudplugin(text: string, version: string, rows: readonly AgentSupport[] = AGENT_SUPPORT): string {
  const manifest: unknown = JSON.parse(text);
  if (manifest === null || typeof manifest !== "object" || Array.isArray(manifest)) {
    throw new Error(".cloudplugin/marketplace.json is not a JSON object");
  }
  const next = { ...(manifest as Record<string, unknown>), version, compatibleWith: compatibleWith(rows) };
  return `${JSON.stringify(next, null, 2)}\n`;
}
