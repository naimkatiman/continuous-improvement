/**
 * Skill -> enforcing hook filename. Explicit because hook filenames describe
 * the event they fire on, not the skill they serve. Adding a hook without
 * adding its row here makes the catalog under-claim, which is the safe
 * direction.
 */
export const HOOK_BY_SKILL = {
    gateguard: "gateguard.mjs",
    "goal-monitor": "goal-drift-stop.mjs",
    recall: "recall-briefing.mjs",
    superpowers: "companion-preference.mjs",
    "verification-loop": "typecheck-stop.mjs",
    "skill-distillation": "workflow-distill.mjs",
};
const TIER_LABEL = {
    core: "Core",
    featured: "Featured",
    "1": "Tier 1 — beginner",
    "2": "Tier 2 — expert",
    companion: "Always bundled",
    unknown: "Unclassified",
};
const TIER_ORDER = ["core", "featured", "1", "2", "companion", "unknown"];
const ENFORCEMENT_TITLE = {
    hook: "Enforced at the tool boundary by a hook — it fires whether or not the model cooperates.",
    command: "Invoked by a slash command. Runs when you ask for it.",
    prose: "Model-side discipline only. Nothing blocks and nothing fires automatically.",
};
const ALL_LAWS = /\ball\s+7\s+Laws\b/i;
/** The two openings of a tag sentence (see LAW_SENTENCE below), followed by "all 7 Laws" or by a numbered Law. */
const TAGGED_ALL_LAWS = /\b(?:Enforces|Guidance for)\s+all\s+7\s+Laws\b/i;
const TAGGED_NUMBERED_LAW = /\b(?:Enforces|Guidance for)\s+Law\s*[1-7]\b/i;
/**
 * True when "all 7 Laws" is the tag of the description. The phrase is the tag
 * wherever it stands, with one exception: a description whose tag sentence
 * names a numbered Law ("Guidance for Law 5 (...)") and says "all 7 Laws" only
 * somewhere else ("score the run against all 7 Laws") is tagged with the
 * numbered Law. "Guidance for all 7 Laws" is the tag whatever else is named.
 */
function taggedAllLaws(description) {
    if (!ALL_LAWS.test(description))
        return false;
    return TAGGED_ALL_LAWS.test(description) || !TAGGED_NUMBERED_LAW.test(description);
}
/**
 * Every Law a description is tagged with. ["all"] for "all 7 Laws" (see
 * taggedAllLaws for the one case where the phrase is not the tag),
 * ["activator"] for "Law activator", the two digits of "Law 3 + 4", and
 * otherwise each distinct digit that follows the word "Law", sorted. A
 * description that names several Laws ("Law 1 (A), Law 3 (B) and Law 4 (C)")
 * gives all of them. [] when there is no tag.
 */
export function lawsOf(description) {
    if (!description)
        return [];
    if (taggedAllLaws(description))
        return ["all"];
    if (/\bLaw\s+activator\b/i.test(description))
        return ["activator"];
    const multi = description.match(/\bLaw\s*([1-7])\s*\+\s*([1-7])\b/i);
    if (multi)
        return [multi[1], multi[2]];
    const digits = new Set();
    for (const match of description.matchAll(/\bLaw\s*([1-7])\b/gi))
        digits.add(match[1]);
    return [...digits].sort();
}
/** A list from lawsOf as the tables print it: "4", "1 + 3 + 4", "all 7", "activator". Undefined for an empty list. */
export function lawTag(laws) {
    if (laws.length === 0)
        return undefined;
    if (laws[0] === "all")
        return "all 7";
    return laws.join(" + ");
}
/** The Law tag of a description as the tables print it: "4", "1 + 3 + 4", "all 7", "activator". */
export function lawOf(description) {
    return lawTag(lawsOf(description));
}
/** Resolve the enforcement surface for one skill from the shipped file set. */
export function enforcementOf(name, commandNames) {
    const hookFile = HOOK_BY_SKILL[name];
    if (hookFile)
        return { enforcement: "hook", hookFile };
    if (commandNames.has(name))
        return { enforcement: "command" };
    return { enforcement: "prose" };
}
/**
 * The skills as the catalog page prints them: each with its enforcement
 * surface and its Law tag, in the order given. `commandNames` are the names
 * of the files under commands/. The build and bin/check-generated-docs.mjs
 * both render the page from this list, so the two cannot disagree.
 */
export function toCatalogSkills(skills, commandNames) {
    return skills.map((skill) => ({
        ...skill,
        ...enforcementOf(skill.name, commandNames),
        law: lawOf(skill.description),
    }));
}
function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}
/**
 * A whole sentence that opens with the Law tag: "Enforces Law N (…) of the 7
 * Laws…" or "Guidance for Law N (…)…", up to its full stop. It may open the
 * description, close it, or sit between two other sentences.
 */
const LAW_SENTENCE = /(?:^|(?<=[.!?])\s+)(?:Enforces|Guidance for)\s+(?:all\s+7\s+Laws|Law\s*[1-7])[^.]*\./gi;
/** Strip the Law sentence wherever it sits; keep what the skill does. The Law column already shows the tag. */
export function summarize(description) {
    if (!description)
        return "";
    return description
        .replace(LAW_SENTENCE, "")
        .trim()
        .replace(/^Use this skill to\s*/i, "")
        .trim();
}
const STYLE = `
:root { color-scheme: light dark; --bg:#fbfbfa; --fg:#1a1a19; --muted:#6b6b66;
  --line:#e3e3df; --card:#fff; --hook:#0f6f4b; --hookbg:#e4f3ec;
  --cmd:#1b4f8a; --cmdbg:#e5eefa; --prose:#8a5a12; --prosebg:#faf0dc; }
@media (prefers-color-scheme: dark) { :root { --bg:#121211; --fg:#ececeb;
  --muted:#9a9a94; --line:#2c2c29; --card:#1b1b1a; --hook:#6fd3a8; --hookbg:#12332a;
  --cmd:#8fbdf0; --cmdbg:#132840; --prose:#e3b464; --prosebg:#3a2c12; } }
:root[data-theme="dark"] { --bg:#121211; --fg:#ececeb; --muted:#9a9a94; --line:#2c2c29;
  --card:#1b1b1a; --hook:#6fd3a8; --hookbg:#12332a; --cmd:#8fbdf0; --cmdbg:#132840;
  --prose:#e3b464; --prosebg:#3a2c12; }
:root[data-theme="light"] { --bg:#fbfbfa; --fg:#1a1a19; --muted:#6b6b66; --line:#e3e3df;
  --card:#fff; --hook:#0f6f4b; --hookbg:#e4f3ec; --cmd:#1b4f8a; --cmdbg:#e5eefa;
  --prose:#8a5a12; --prosebg:#faf0dc; }
body { margin:0; padding:2.5rem 1.25rem 4rem; background:var(--bg); color:var(--fg);
  font:16px/1.6 ui-sans-serif,-apple-system,"Segoe UI",Roboto,sans-serif; }
.wrap { max-width:70rem; margin:0 auto; }
h1 { font-size:1.75rem; margin:0 0 .35rem; letter-spacing:-.015em; }
.sub { color:var(--muted); margin:0 0 1.25rem; max-width:52rem; }
h2 { font-size:1rem; text-transform:uppercase; letter-spacing:.08em; color:var(--muted);
  margin:2.5rem 0 .75rem; font-weight:600; }
.legend { display:flex; flex-wrap:wrap; gap:1rem; margin:0 0 1rem; padding:0; list-style:none; }
.legend li { color:var(--muted); font-size:.85rem; }
.scroll { overflow-x:auto; border:1px solid var(--line); border-radius:.6rem; background:var(--card); }
table { border-collapse:collapse; width:100%; min-width:44rem; }
th, td { text-align:left; padding:.7rem .85rem; border-bottom:1px solid var(--line); vertical-align:top; }
th { font-size:.78rem; text-transform:uppercase; letter-spacing:.06em; color:var(--muted); font-weight:600; }
tr:last-child td { border-bottom:0; }
td.name { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:.88rem; white-space:nowrap; }
td.law { color:var(--muted); white-space:nowrap; font-variant-numeric:tabular-nums; }
td.what { min-width:22rem; }
.badge { display:inline-block; padding:.12rem .5rem; border-radius:1rem; font-size:.75rem;
  font-weight:600; white-space:nowrap; }
.badge.hook { color:var(--hook); background:var(--hookbg); }
.badge.command { color:var(--cmd); background:var(--cmdbg); }
.badge.prose { color:var(--prose); background:var(--prosebg); }
.hookfile { display:block; margin-top:.25rem; font-family:ui-monospace,monospace;
  font-size:.72rem; color:var(--muted); }
footer { margin-top:3rem; color:var(--muted); font-size:.85rem; max-width:52rem; }
code { font-family:ui-monospace,monospace; font-size:.9em; }
`;
/**
 * Render the full catalog page. Pure — takes the resolved skill list and
 * returns the complete HTML document.
 */
export function renderSkillCatalogHtml(skills) {
    const counts = { hook: 0, command: 0, prose: 0 };
    for (const s of skills)
        counts[s.enforcement]++;
    const sections = [];
    for (const tier of TIER_ORDER) {
        const rows = skills.filter((s) => s.tier === tier);
        if (rows.length === 0)
            continue;
        const body = rows
            .map((s) => {
            const badge = `<span class="badge ${s.enforcement}" title="${escapeHtml(ENFORCEMENT_TITLE[s.enforcement])}">` +
                `${s.enforcement}</span>` +
                (s.hookFile ? `<span class="hookfile">hooks/${escapeHtml(s.hookFile)}</span>` : "");
            return ("        <tr>" +
                `<td class="name">${escapeHtml(s.name)}</td>` +
                `<td class="law">${escapeHtml(s.law ?? "—")}</td>` +
                `<td>${badge}</td>` +
                `<td class="what">${escapeHtml(summarize(s.description))}</td>` +
                "</tr>");
        })
            .join("\n");
        sections.push(`    <h2>${escapeHtml(TIER_LABEL[tier])} (${rows.length})</h2>\n` +
            '    <div class="scroll">\n      <table>\n' +
            "        <thead><tr><th>Skill</th><th>Law</th><th>Enforcement</th><th>What it does</th></tr></thead>\n" +
            `        <tbody>\n${body}\n        </tbody>\n` +
            "      </table>\n    </div>");
    }
    return [
        "<!doctype html>",
        '<html lang="en">',
        "<head>",
        '  <meta charset="utf-8">',
        '  <meta name="viewport" content="width=device-width,initial-scale=1">',
        `  <title>Skill catalog — continuous-improvement (${skills.length} skills)</title>`,
        "  <!-- GENERATED by npm run build from skills/*.md frontmatter. Do not edit by hand. -->",
        `  <style>${STYLE}  </style>`,
        "</head>",
        "<body>",
        '  <div class="wrap">',
        "    <h1>Skill catalog</h1>",
        `    <p class="sub">${skills.length} bundled skills, generated from <code>skills/*.md</code> frontmatter. ` +
            "The <strong>Enforcement</strong> column is the point of this page: it states what actually backs each skill, " +
            "derived from the shipped file set rather than from the skill's own prose. " +
            `Today ${counts.hook} are enforced by a hook, ${counts.command} by a slash command, and ${counts.prose} by model-side discipline alone.</p>`,
        '    <ul class="legend">',
        '      <li><span class="badge hook">hook</span> fires at the tool boundary; model cooperation not required</li>',
        '      <li><span class="badge command">command</span> runs when you invoke it</li>',
        '      <li><span class="badge prose">prose</span> model-side discipline only — nothing blocks</li>',
        "    </ul>",
        sections.join("\n"),
        '    <footer>A skill may only claim enforcement it ships. A <span class="badge prose">prose</span> skill that describes a runtime gate is a bug — that is what retired <code>safety-guard</code> on 2026-08-07. See <code>docs/plans/2026-08-07-six-rules-context-engineering.md</code>.</footer>',
        "  </div>",
        "</body>",
        "</html>",
        "",
    ].join("\n");
}
