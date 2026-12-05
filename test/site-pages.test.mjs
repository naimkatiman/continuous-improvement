/**
 * The pages of continuous-improvement.dev other than the home page are
 * generated from Markdown the repository already maintains
 * (bin/render-site-pages.mjs). These tests fail when a committed page, image
 * or the sitemap differs from what the sources draw now, when a link or an
 * image in a source would leave the site broken, and when a page would load
 * something from another host or carry a script.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { GENERATED_COMMENT, GITHUB_BLOB, IMG_DIR, LANDING_DIR, PASSED_ATTRIBUTES, PASSED_TAGS, SITEMAP_FILE, SITE_ORIGIN, SITE_PAGES, articleMistake, headingIds, renderArticle, renderSite, renderSitemap, rewriteLink, staleReport, staleSitePages, writeSitePages, } from "../bin/render-site-pages.mjs";
const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (file) => readFileSync(join(REPO_ROOT, file), "utf8").replace(/\r\n/g, "\n");
const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const HOOKS = SITE_PAGES.find((page) => page.slug === "hooks");
/** The article a source draws for the hooks row, whose source is docs/discipline.md. */
const article = (markdown) => renderArticle(`# Source title\n\n${markdown}\n`, HOOKS, REPO_ROOT).html;
describe("the site pages table", () => {
    it("has the seven rows, in nav order, each from a source that exists", () => {
        assert.deepEqual(SITE_PAGES.map((page) => [page.slug, page.label, page.source]), [
            ["start", "Start", "docs/start.md"],
            ["faq", "FAQ", "docs/faq.md"],
            ["quickstart", "Quickstart", "QUICKSTART.md"],
            ["hooks", "Hooks", "docs/discipline.md"],
            ["agents", "Agents", "docs/AGENT-SUPPORT.md"],
            ["claude-code", "Claude Code", "docs/claude-code.md"],
            ["be-ambitious", "be-ambitious", "docs/ambition.md"],
        ]);
        for (const page of SITE_PAGES)
            assert.ok(existsSync(join(REPO_ROOT, page.source)), `${page.source} exists`);
    });
    it("gives each row a description a search result can show whole", () => {
        for (const page of SITE_PAGES) {
            assert.ok(page.description.length <= 160, `${page.slug}: ${page.description.length} characters`);
            assert.ok(page.title.length > 0 && page.description.length > 0, page.slug);
        }
    });
    it("names Claude Code and says the hooks block destructive commands in the title of /hooks, the words a search for that page uses", () => {
        assert.match(HOOKS.title, /^Hooks that block destructive commands\b/);
        for (const text of [HOOKS.title, HOOKS.description])
            assert.match(text, /Claude Code/);
    });
});
describe("the committed site", () => {
    it("matches what the sources draw now", () => {
        const stale = staleSitePages(REPO_ROOT);
        assert.deepEqual(stale, [], staleReport(stale));
    });
    // The home page is the one address an index holds today, so a crawler finds a page it does not link only
    // through the sitemap. Its footer links each row, under the row's own label.
    it("is linked whole from the home page's footer", () => {
        const footer = /<footer>[\s\S]*?<\/footer>/.exec(read(`${LANDING_DIR}/index.html`))?.[0] ?? "";
        for (const page of SITE_PAGES)
            assert.ok(footer.includes(`<a href="/${page.slug}">${page.label}</a>`), `the home page's footer links /${page.slug}`);
    });
    // 404.html is typed by hand and the generator does not read it, so a renamed slug would leave a dead link there.
    it("has every page the 404 page links to", () => {
        const slugs = new Set(SITE_PAGES.map((page) => page.slug));
        const links = [...read(`${LANDING_DIR}/404.html`).matchAll(/href="\/([a-z0-9-]+)"/g)].map((match) => match[1]);
        assert.ok(links.length > 0, "404.html links to at least one page");
        for (const slug of links)
            assert.ok(slugs.has(slug), `404.html links /${slug}, which is not a page`);
    });
    // Cloudflare rewrites text shaped like an email address as it serves a page, with a script and a dead link.
    // A source's own comment is dropped, so the template switches the rewrite off around every article.
    it("switches Cloudflare's email rewrite off around each article", () => {
        for (const page of SITE_PAGES) {
            const html = read(`${LANDING_DIR}/${page.slug}.html`);
            assert.match(html, /<article class="doc">\n<!--email_off-->\n[\s\S]*\n<!--\/email_off-->\n<\/article>\n<\/main>\n/, page.slug);
        }
    });
    it("names the stale files, the command that redraws them and what to commit when it does not match", () => {
        const report = staleReport(["docs/landing/start.html", "docs/landing/sitemap.xml"]);
        assert.ok(report.includes("docs/landing/start.html, docs/landing/sitemap.xml"), report);
        assert.ok(report.includes('Run "node bin/render-site-pages.mjs --write" and commit docs/landing'), report);
    });
    it("is redrawn by fix:counts, and the contributing checklist says what needs a redraw", () => {
        const scripts = JSON.parse(read("package.json")).scripts;
        assert.ok(scripts["fix:counts"].endsWith(" && node bin/render-site-pages.mjs --write"), scripts["fix:counts"]);
        const rule = read("CONTRIBUTING.md").split("\n").find((line) => line.startsWith("- [ ] ") && line.includes("node bin/render-site-pages.mjs --write"));
        assert.ok(rule, "a checklist line in CONTRIBUTING.md names the command");
        for (const page of SITE_PAGES)
            assert.ok(rule.includes(`\`${page.source}\``), `the line names ${page.source}`);
        assert.match(rule, /image/);
        assert.doesNotMatch(rule, /CHANGELOG/, "no page is drawn from the changelog, so a release needs no redraw for it");
        assert.match(rule, /site-pages test fails until it is run/);
    });
    it("tells a reader of /start that the install command opens a panel, with Claude Code's own page as the source", () => {
        const step = /\n## Step 2: install the plugin\n([\s\S]*?)\n## /.exec(read("docs/start.md"))?.[1] ?? "";
        assert.match(step, /\/plugin install continuous-improvement@continuous-improvement\n```\n\n[^\n]*opens a panel/);
        assert.ok(step.includes("(https://code.claude.com/docs/en/plugins/install)"), "the step links Claude Code's install page");
        const html = read(`${LANDING_DIR}/start.html`);
        assert.match(html, /<h2 id="step-2-install-the-plugin">[\s\S]*?opens a panel[\s\S]*?<h2 id="how-to-tell-it-worked">/);
    });
    for (const page of SITE_PAGES) {
        it(`/${page.slug} starts with the generated comment, has one h1, a description and its own canonical address`, () => {
            const html = read(`${LANDING_DIR}/${page.slug}.html`);
            assert.ok(html.startsWith(`${GENERATED_COMMENT}\n<!DOCTYPE html>\n<html lang="en">`), "generated comment, doctype, lang");
            const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((match) => match[1]);
            assert.deepEqual(h1, [escapeHtml(page.title)]);
            assert.ok(html.includes(`<title>${escapeHtml(page.title)}</title>`), "title");
            const description = /<meta name="description" content="([^"]*)">/.exec(html)?.[1];
            assert.equal(description, escapeHtml(page.description));
            assert.ok(description.length <= 160, `${description.length} characters`);
            assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]*)">/g)].map((match) => match[1]), [`${SITE_ORIGIN}/${page.slug}`]);
            for (const meta of ['property="og:title"', 'name="twitter:title"'])
                assert.ok(html.includes(`<meta ${meta} content="${escapeHtml(page.title)}">`), meta);
            for (const meta of ['property="og:description"', 'name="twitter:description"'])
                assert.ok(html.includes(`<meta ${meta} content="${escapeHtml(page.description)}">`), meta);
        });
        it(`/${page.slug} links the product name to the home page, the seven pages, and GitHub, npm and home in its footer`, () => {
            const html = read(`${LANDING_DIR}/${page.slug}.html`);
            const header = /<header\b[\s\S]*?<\/header>/.exec(html)?.[0] ?? "";
            assert.match(header, /<a class="brand" href="\/">[\s\S]*continuous-improvement[\s\S]*?<\/a>/);
            const nav = /<nav\b[\s\S]*?<\/nav>/.exec(header)?.[0] ?? "";
            assert.deepEqual([...nav.matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((match) => [match[1], match[2]]), SITE_PAGES.map((row) => [`/${row.slug}`, row.label]));
            assert.equal([...nav.matchAll(/aria-current="page"/g)].length, 1, "one current page in the nav");
            const footer = /<footer\b[\s\S]*?<\/footer>/.exec(html)?.[0] ?? "";
            for (const href of ["https://github.com/naimkatiman/continuous-improvement", "https://www.npmjs.com/package/continuous-improvement", "/"]) {
                assert.ok(footer.includes(`href="${href}"`), `footer links ${href}`);
            }
            assert.ok(html.includes("\n</article>\n</main>\n"), "nothing stands between the article and the end of main");
            assert.doesNotMatch(html, /Last updated|class="updated"/, "the page carries no date");
        });
        it(`/${page.slug} ships no script and loads nothing from another host`, () => {
            const html = read(`${LANDING_DIR}/${page.slug}.html`);
            assert.doesNotMatch(html, /<script\b|<iframe\b|<object\b|<embed\b|\son[a-z]+\s*=\s*["']/i);
            // The article is the generator's to check, tag by tag (articleMistake), and the stale test above holds the
            // committed page to what the generator draws. This test reads the page whole, for the template around the
            // article: the head, the nav and the footer, which no source writes.
            for (const match of html.matchAll(/<(?:img|source|video|audio)\b[^>]*?\ssrc="([^"]*)"/g)) {
                assert.match(match[1], /^\/img\/[^/]+$/, `image ${match[1]}`);
                assert.ok(existsSync(join(REPO_ROOT, LANDING_DIR, match[1])), `${match[1]} is committed`);
            }
            for (const match of html.matchAll(/<link\b[^>]*>/g)) {
                const rel = /rel="([^"]*)"/.exec(match[0])?.[1];
                const href = /href="([^"]*)"/.exec(match[0])?.[1] ?? "";
                assert.ok(rel === "canonical" || href.startsWith("/") || href.startsWith("data:"), `${match[0]} stays on this site`);
            }
            assert.doesNotMatch(html, /srcset=|style="[^"]*url\(/i);
        });
        it(`/${page.slug} has an id for every address a link on the site points to`, () => {
            const html = read(`${LANDING_DIR}/${page.slug}.html`);
            // An id in double quotes, single quotes or none: a raw <a id> in a source may write any of the three. An href is read the same way.
            const value = "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'=<>`]+))";
            const idsOf = (text) => new Set([...text.matchAll(new RegExp(`\\sid${value}`, "gi"))].map((match) => (match[1] ?? match[2] ?? match[3])));
            const own = idsOf(html);
            for (const match of html.matchAll(new RegExp(`<a\\b[^>]*?\\shref${value}`, "gi"))) {
                const href = (match[1] ?? match[2] ?? match[3]);
                if (href.startsWith("#"))
                    assert.ok(own.has(decodeURIComponent(href.slice(1))), `${href} on /${page.slug}`);
                const internal = /^\/([a-z0-9-]+)(?:#(.*))?$/.exec(href);
                if (internal === null)
                    continue;
                const target = SITE_PAGES.find((row) => row.slug === internal[1]);
                assert.ok(target, `${href} names a page`);
                if (internal[2] !== undefined)
                    assert.ok(idsOf(read(`${LANDING_DIR}/${target.slug}.html`)).has(decodeURIComponent(internal[2])), `${href} from /${page.slug}`);
            }
        });
    }
    it("has the stylesheet every page links, with the three self-hosted fonts and nothing from another host", () => {
        const css = read(`${LANDING_DIR}/site.css`);
        for (const font of ["newsreader-display.woff2", "newsreader-text.woff2", "jetbrains-mono.woff2"]) {
            assert.ok(css.includes(`url(fonts/${font})`), font);
            assert.ok(existsSync(join(REPO_ROOT, LANDING_DIR, "fonts", font)), `${font} exists`);
        }
        assert.doesNotMatch(css, /https?:|@import/);
        assert.match(css, /\.doc \{[^}]*minmax\(0, 72ch\)/, "the article column is at most 72 characters wide");
        for (const page of SITE_PAGES)
            assert.ok(read(`${LANDING_DIR}/${page.slug}.html`).includes('<link rel="stylesheet" href="/site.css">'), page.slug);
    });
    it("lists exactly the eight addresses in the sitemap, the home page first, with no lastmod", () => {
        const sitemap = read(SITEMAP_FILE);
        const addresses = [...sitemap.matchAll(/<url>\s*<loc>([^<]*)<\/loc>\s*<\/url>/g)].map((match) => match[1]);
        assert.deepEqual(addresses, [`${SITE_ORIGIN}/`, ...SITE_PAGES.map((page) => `${SITE_ORIGIN}/${page.slug}`)]);
        assert.equal(addresses.length, 8);
        assert.equal([...sitemap.matchAll(/<url>/g)].length, addresses.length, "every entry is an address and nothing else");
        assert.doesNotMatch(sitemap, /lastmod/);
    });
    it("holds exactly the images the pages show", () => {
        const shown = new Set(renderSite(REPO_ROOT).images.map((image) => image.file));
        assert.equal(shown.size, 6);
        assert.deepEqual(readdirSync(join(REPO_ROOT, IMG_DIR)).map((name) => `${IMG_DIR}/${name}`).sort(), [...shown].sort());
    });
    it("is built by a tool that stays out of the npm package, and adds no runtime dependency", () => {
        const manifest = JSON.parse(read("package.json"));
        assert.deepEqual(manifest.dependencies ?? {}, {});
        assert.equal(manifest.devDependencies?.marked, "15.0.12");
        assert.ok(manifest.files?.includes("!bin/render-site-pages.mjs"));
        assert.doesNotMatch(manifest.scripts?.build ?? "", /render-site-pages/);
    });
});
describe("heading ids", () => {
    it("follow GitHub: lower case, spaces to hyphens, punctuation dropped", () => {
        const id = headingIds();
        assert.equal(id("What it refuses"), "what-it-refuses");
        assert.equal(id("What turns on, what it costs, how to turn it off"), "what-turns-on-what-it-costs-how-to-turn-it-off");
        assert.equal(id("1. Install optional hooks"), "1-install-optional-hooks");
    });
    it("number a repeat -1, -2, and never hand out one id twice", () => {
        const id = headingIds();
        assert.deepEqual([id("Setup"), id("Setup"), id("Setup")], ["setup", "setup-1", "setup-2"]);
        assert.equal(id("Setup 1"), "setup-1-1");
        assert.equal(headingIds()("Setup"), "setup", "each page counts on its own");
    });
    it("are written on every heading but the h1, which becomes the row title", () => {
        const html = article("## What it `refuses`\n\ntext\n\n### Limits!\n\n## Limits\n");
        assert.ok(html.includes(`<h1>${escapeHtml(HOOKS.title)}</h1>`));
        assert.doesNotMatch(html, /Source title/);
        assert.ok(html.includes('<h2 id="what-it-refuses">What it <code>refuses</code></h2>'), html);
        assert.ok(html.includes('<h3 id="limits">Limits!</h3>'), html);
        assert.ok(html.includes('<h2 id="limits-1">Limits</h2>'), html);
    });
    it("refuse a source with a second h1, or with none", () => {
        assert.throws(() => article("# Another title\n"), /docs\/discipline\.md: .*second/);
        assert.throws(() => renderArticle("no heading\n", HOOKS, REPO_ROOT), /docs\/discipline\.md: .*no "# " heading/);
    });
    it("read an entity as the character it stands for, as GitHub does, and leave one inside code as written", () => {
        const html = article("## A &amp; B\n\n## C &#38; D &#x26; E\n\n## `a &amp; b`\n\n## AT&T and 1 &lt; 2\n");
        assert.ok(html.includes('<h2 id="a--b">A &amp; B</h2>'), html);
        assert.ok(html.includes('<h2 id="c--d--e">C &#38; D &#x26; E</h2>'), html);
        assert.ok(html.includes('<h2 id="a-amp-b"><code>a &amp;amp; b</code></h2>'), html);
        assert.ok(html.includes('<h2 id="att-and-1--2">AT&amp;T and 1 &lt; 2</h2>'), html);
    });
    it("refuse a heading with an entity the generator has no character for", () => {
        assert.throws(() => article("## Rights &copy; reserved\n"), /docs\/discipline\.md: .*&copy;.*write the character itself/);
        assert.throws(() => article("## The &constructor; trap\n"), /&constructor;/);
    });
});
describe("a mistake in a source", () => {
    it("is reported in the generator's own words, on one line that starts with the source file", () => {
        const mistakes = [
            "# Another title\n",
            "[gone](no-such-file.md)",
            "[x](/hooks)",
            "[x](javascript:alert(1))",
            '<p onclick="alert(1)">x</p>',
            '<p\n  class="x">a tag written over two lines</p>',
            '<a\n  href="claude-code.md">Claude Code</a>',
            "<agent\n  name>",
            "text <agent> text",
            '<img src="https://example.com/x.png" alt="x">',
            "![x](../assets/readme/no-such-image.svg)",
        ];
        for (const markdown of mistakes) {
            assert.throws(() => article(markdown), (error) => {
                assert.match(error.message, /^docs\/discipline\.md: \S/, markdown);
                assert.doesNotMatch(error.message, /\n|Please report|markedjs/, markdown);
                return true;
            });
        }
    });
});
describe("links in a source", () => {
    it("are left alone when they are a fragment or carry a scheme", () => {
        assert.equal(rewriteLink("#what-it-refuses", "docs/discipline.md"), "#what-it-refuses");
        assert.equal(rewriteLink("mailto:someone@example.com", "docs/discipline.md"), "mailto:someone@example.com");
        assert.equal(rewriteLink("https://nodejs.org", "docs/start.md"), "https://nodejs.org");
        assert.equal(rewriteLink("https://continuous-improvement.dev/#setup", "docs/start.md"), "https://continuous-improvement.dev/#setup");
    });
    it("become /<slug> and the anchor when they name another row's source", () => {
        assert.equal(rewriteLink("discipline.md#what-it-refuses", "docs/faq.md"), "/hooks#what-it-refuses");
        assert.equal(rewriteLink("../QUICKSTART.md", "docs/start.md"), "/quickstart");
        assert.equal(rewriteLink("docs/AGENT-SUPPORT.md#codex-cli", "QUICKSTART.md"), "/agents#codex-cli");
        assert.equal(rewriteLink("./claude-code.md", "docs/discipline.md"), "/claude-code");
    });
    it("become the file's GitHub address when they name anything else in the repository", () => {
        assert.equal(rewriteLink("../README.md#limits", "docs/discipline.md"), `${GITHUB_BLOB}README.md#limits`);
        assert.equal(rewriteLink("memory.md#memory", "docs/discipline.md"), `${GITHUB_BLOB}docs/memory.md#memory`);
        assert.equal(rewriteLink("hooks/gateguard.mjs", "QUICKSTART.md"), `${GITHUB_BLOB}hooks/gateguard.mjs`);
        assert.equal(GITHUB_BLOB, "https://github.com/naimkatiman/continuous-improvement/blob/main/");
    });
    it("stop the build when they start with a slash, leave the repository or carry a scheme that can run script", () => {
        assert.throws(() => rewriteLink("/hooks", "docs/faq.md"), /docs\/faq\.md: .*\/hooks.*starts with "\/"/);
        assert.throws(() => rewriteLink("//example.com/x", "docs/faq.md"), /starts with "\/"/);
        assert.throws(() => rewriteLink("../../outside.md", "docs/faq.md"), /outside the repository/);
        assert.throws(() => rewriteLink("javascript:alert(1)", "docs/faq.md"), /scheme/);
    });
    it("are rewritten in the article, and a link to a file that does not exist stops the build", () => {
        const html = article("[a](#x) [b](mailto:a@example.com) [c](claude-code.md#two-install-paths) [d](../hooks/gateguard.mjs) [e](https://nodejs.org)");
        for (const href of ["#x", "mailto:a@example.com", "/claude-code#two-install-paths", `${GITHUB_BLOB}hooks/gateguard.mjs`, "https://nodejs.org"]) {
            assert.ok(html.includes(`<a href="${href}">`), `${href} in ${html}`);
        }
        assert.throws(() => article("[gone](no-such-file.md)"), /docs\/discipline\.md: .*no-such-file\.md.*does not exist/);
    });
});
describe("raw HTML in a source", () => {
    it("may use only the tags and the attributes the sources write today", () => {
        assert.deepEqual([...PASSED_TAGS], ["a", "br", "code", "img", "p", "sub"]);
        assert.deepEqual([...PASSED_ATTRIBUTES], ["id", "src", "alt", "width"]);
    });
    it("passes the six tags through", () => {
        const html = article('<a id="1-install"></a>\n\n<p>text<br><sub>small <code>x</code></sub></p>\n\n<p><img src="../assets/readme/hero-flow.svg" width="640" alt="Flow"></p>');
        for (const tag of ['<a id="1-install"></a>', "<p>text<br><sub>small <code>x</code></sub></p>", '<p><img src="/img/hero-flow.svg" width="640" alt="Flow"></p>'])
            assert.ok(html.includes(tag), `${tag} in ${html}`);
    });
    it("has an image with a relative src copied to the site and addressed from its root", () => {
        const drawn = renderArticle('# T\n\n<p><img src="../assets/readme/hero-flow.svg" width="640" alt="Flow: a < b"></p>\n', HOOKS, REPO_ROOT);
        assert.ok(drawn.html.includes('<p><img src="/img/hero-flow.svg" width="640" alt="Flow: a &lt; b"></p>'), drawn.html);
        assert.deepEqual(drawn.images, [{ file: `${IMG_DIR}/hero-flow.svg`, from: "assets/readme/hero-flow.svg" }]);
        const markdown = renderArticle("# T\n\n![Flow](../assets/readme/hero-flow.svg)\n", HOOKS, REPO_ROOT);
        assert.ok(markdown.html.includes('src="/img/hero-flow.svg"'), markdown.html);
        assert.deepEqual(markdown.images, drawn.images);
    });
    it("has the src attribute itself rewritten, not the first text in the tag that reads like it", () => {
        const html = article(`<p><img alt='src="../assets/readme/hero-flow.svg"' src="../assets/readme/hero-flow.svg" width="640"></p>`);
        assert.ok(html.includes('<p><img alt="src=&quot;../assets/readme/hero-flow.svg&quot;" src="/img/hero-flow.svg" width="640"></p>'), html);
        const unquoted = article("<p><img width=640 src=../assets/readme/hero-flow.svg></p>");
        assert.ok(unquoted.includes('<p><img width="640" src="/img/hero-flow.svg"></p>'), unquoted);
        // data-src is not an attribute a source may use, so this tag never reaches the rewrite.
        assert.throws(() => article('<img data-src="../assets/readme/hero-flow.svg" src="../assets/readme/hero-flow.svg">'), /docs\/discipline\.md: .*the attribute data-src/);
    });
    it("stops the build on an image from another host, or one that is not in the repository", () => {
        assert.throws(() => article('<img src="https://example.com/x.png" alt="x">'), /docs\/discipline\.md: .*https:\/\/example\.com\/x\.png/);
        assert.throws(() => article('<img src="/img/x.png" alt="x">'), /docs\/discipline\.md: .*\/img\/x\.png/);
        assert.throws(() => article('<img src="../assets/readme/no-such-image.svg" alt="x">'), /no-such-image\.svg.*does not exist/);
        assert.throws(() => article("![x](https://example.com/x.png)"), /https:\/\/example\.com\/x\.png/);
        assert.throws(() => article('<img alt="x">'), /no src/);
        assert.throws(() => article('<img src="../assets/readme/hero-flow.svg" srcset="https://example.com/x.png 2x" alt="x">'), /srcset/);
    });
    it("stops the build on a tag outside the list, naming the source, the tag, the list and where the list lives", () => {
        const outside = ["<details>\n<summary>More</summary>\n</details>", "text <b>bold</b>", '<table width="100%">\n<tr><td>1</td></tr>\n</table>', "</table>", "<div>x</div>", "<blockquote>\nx\n</blockquote>"];
        for (const html of outside) {
            assert.throws(() => article(html), /docs\/discipline\.md: <\/?(?:details|b|table|div|blockquote)\b[^>]*> .*PASSED_TAGS in src\/bin\/render-site-pages\.mts.* a, br, code, img, p, sub$/, html);
        }
    });
    it("stops the build on a script, a frame, a link element or an object, as on any other tag outside the list", () => {
        const where = "PASSED_TAGS in src\\/bin\\/render-site-pages\\.mts";
        assert.throws(() => article("<script>alert(1)</script>"), new RegExp(`docs\\/discipline\\.md: <script> .*${where}`));
        assert.throws(() => article('<p><SCRIPT src="https://example.com/x.js"></SCRIPT></p>'), new RegExp(`<SCRIPT src=.*${where}`));
        assert.throws(() => article('<iframe src="https://example.com"></iframe>'), new RegExp(`<iframe .*${where}`));
        assert.throws(() => article('<link rel="stylesheet" href="https://example.com/x.css">'), new RegExp(`<link .*${where}`));
        assert.throws(() => article('<object data="x.swf"></object>'), new RegExp(`<object .*${where}`));
    });
    it("stops the build on an event handler", () => {
        assert.throws(() => article('<p onclick="alert(1)">x</p>'), /docs\/discipline\.md: .*on\*= attribute onclick/);
        assert.throws(() => article("text <code onmouseover=alert(1)>x</code>"), /on\*= attribute onmouseover/);
    });
    it("stops the build on an attribute outside the list, naming the source, the attribute, the list and where the list lives", () => {
        assert.throws(() => article(`<p style="background-image: image-set('https://example.com/x.png' 1x)">x</p>`), /docs\/discipline\.md: .*the attribute style\b.*PASSED_ATTRIBUTES in src\/bin\/render-site-pages\.mts.* id, src, alt, width$/);
        // A link is written in Markdown, which is rewritten for the site and checked: a raw <a> carries an id and no href.
        for (const html of ['<a href="claude-code.md">Claude Code</a>', '<a href="/hooks">Hooks</a>', '<a href="https://nodejs.org">Node.js</a>', '<a href="#x">x</a>']) {
            assert.throws(() => article(html), /docs\/discipline\.md: .*the attribute href\b/, html);
        }
        const refused = [
            '<p class="x">x</p>',
            '<p background="https://example.com/x.png">x</p>',
            '<p data-x="1">x</p>',
            '<a id="x" target="_blank">x</a>',
            '<a id="x" ping="https://example.com/seen">x</a>',
            "<p STYLE='color: red'>x</p>",
            "text <code style=color:red>x</code>",
            "<p hidden>x</p>",
            '<p align="center">x</p>',
            '<p title="x">x</p>',
            '<img src="../assets/readme/hero-flow.svg" alt="Flow" width="640" height="320">',
        ];
        for (const html of refused)
            assert.throws(() => article(html), /docs\/discipline\.md: .*the attribute (?:class|background|data-x|target|ping|style|hidden|align|title|height)\b/, html);
    });
    it("writes each raw tag again from the attributes it read, so the page carries the tag that was checked", () => {
        const anchors = article("<a ID='x'></a> <a id=y ></a>");
        assert.ok(anchors.includes('<a id="x"></a> <a id="y"></a>'), anchors);
        const breaks = article("<P>one<BR/>two<br />three</P>");
        assert.ok(breaks.includes("<p>one<br>two<br>three</p>"), breaks);
        const quoted = article(`<p><img src='../assets/readme/hero-flow.svg' alt='say "hi" & 1 > 0 &amp; more' width=640></p>`);
        assert.ok(quoted.includes('<p><img src="/img/hero-flow.svg" alt="say &quot;hi&quot; &amp; 1 &gt; 0 &amp; more" width="640"></p>'), quoted);
        const bare = article('<p><img alt src="../assets/readme/hero-flow.svg"></p>');
        assert.ok(bare.includes('<p><img alt="" src="/img/hero-flow.svg"></p>'), bare);
        // Between the tags, a "<" that opens no tag and a ">" are text, and are written as text.
        const words = article("<p>1 < 2 and 2 > 1</p>");
        assert.ok(words.includes("<p>1 &lt; 2 and 2 &gt; 1</p>"), words);
    });
    it("stops the build on a raw tag a browser would read differently from the generator", () => {
        const picture = "../assets/readme/hero-flow.svg";
        const misread = [
            // A no-break space is not white space to a browser: alt would not be quoted, and onload would be an attribute.
            `text <img src="${picture}" alt= "x onload=alert(1) ">`,
            `<p><img src="${picture}" alt= "x onerror=alert(1) "></p>`,
            // A quote inside a bare value opens no quoted run: the tag ends at the first ">", and the script after it is live.
            `<p id=x">id='<script>alert(1)</script>' id=">`,
            `<p id=x">id='<svg/onload=alert(1)>' id=">`,
            // A bare value does not end at "=": the src a browser loads is the second one.
            `<p><img alt=x=src=${picture} src=https://example.com/x.png></p>`,
            `<p><img src="${picture}"alt="x"></p>`,
            '<p id="x',
            "<p",
            "</p x>",
        ];
        for (const html of misread)
            assert.throws(() => article(html), /docs\/discipline\.md: .*cannot read/, html);
    });
    it("stops the build on an attribute written twice on one tag", () => {
        assert.throws(() => article('<p><img src="../assets/readme/hero-flow.svg" src="https://example.com/x.png"></p>'), /docs\/discipline\.md: .*the attribute src twice/);
        assert.throws(() => article('<a id="a" ID="b"></a>'), /docs\/discipline\.md: .*the attribute id twice/);
    });
    it("stops the build on a src on a tag that is not an image, so no src reaches a page unchecked", () => {
        for (const html of ['<a id="x" src="https://example.com/p"></a>', '<p src="https://example.com/p">x</p>', '<sub src="x">y</sub>']) {
            assert.throws(() => article(html), /docs\/discipline\.md: .*has a src, which only an <img> may carry/, html);
        }
        assert.match(articleMistake('<p src="/img/x.svg">x</p>') ?? "", /a src on a tag that is not an image/);
    });
    it("drops a comment from the page, and stops the build on one a browser would end somewhere else", () => {
        const html = article("before\n\n<!-- a note\nover two lines -->\n\ntext <!-- inline --> after");
        assert.doesNotMatch(html, /<!--|-->|a note|inline/);
        assert.ok(html.includes("<p>before</p>") && html.includes("<p>text  after</p>"), html);
        const live = [
            // A browser ends each of these comments before the script, which the generator would have read as the comment's words.
            "<p><!--><script>alert(1)</script>--></p>",
            "<p><!---><script>alert(1)</script>--></p>",
            "<!-- x --!><script>alert(1)</script> -->",
            "<!-- x --!><svg/onload=alert(1)> -->",
            "<!-- a <!-- b -->",
            "<p><!-- never closed</p>",
            "text <!--> text",
        ];
        for (const comment of live)
            assert.throws(() => article(comment), /docs\/discipline\.md: .*comment/, comment);
    });
    it("writes the alt text and the title of a Markdown image as text, so neither can add an attribute to the tag", () => {
        const picture = "../assets/readme/hero-flow.svg";
        const alt = (markdown) => /<img src="\/img\/hero-flow\.svg" alt=[^\n]*?>/.exec(article(markdown))?.[0] ?? "";
        const start = '<img src="/img/hero-flow.svg" alt=';
        assert.equal(alt(`![a" onload="x](${picture})`), `${start}"a&quot; onload=&quot;x">`);
        assert.equal(alt(`![a" onerror=alert(1) id="f](${picture})`), `${start}"a&quot; onerror=alert(1) id=&quot;f">`);
        assert.equal(alt(`![a" srcset="https://example.com/x.png 2x](${picture})`), `${start}"a&quot; srcset=&quot;https://example.com/x.png 2x">`);
        assert.equal(alt(`![a" style=background:url(//example.com/x.png) id="g](${picture})`), `${start}"a&quot; style=background:url(//example.com/x.png) id=&quot;g">`);
        assert.equal(alt(`![1 < 2 & 3 &amp; 4](${picture} "a \\"title\\" > b")`), `${start}"1 &lt; 2 &amp; 3 &amp; 4" title="a &quot;title&quot; &gt; b">`);
        const heading = article(`## Part ![a" onload="x](${picture})`);
        assert.match(heading, /<h2 id="[^"]*">Part <img src="\/img\/hero-flow\.svg" alt="a&quot; onload=&quot;x"><\/h2>/);
        const link = article(`[![a" onload="x](${picture})](https://nodejs.org)`);
        assert.ok(link.includes(`<a href="https://nodejs.org">${start}"a&quot; onload=&quot;x"></a>`), link);
    });
    it("escapes the text that follows a raw <code> like any other text", () => {
        const svg = article("text <code><svg/onload=alert(1)></code>");
        assert.ok(svg.includes("<p>text <code>&lt;svg/onload=alert(1)&gt;</code></p>"), svg);
        const script = article("text <code><script/x>alert(1)</script/x></code>");
        assert.ok(script.includes("<code>&lt;script/x&gt;alert(1)&lt;/script/x&gt;</code>"), script);
        const image = article("text <code><img/src=//example.com/x.png></code>");
        assert.ok(image.includes("<code>&lt;img/src=//example.com/x.png&gt;</code>"), image);
        // A <code> that is never closed leaves the Markdown library in the same state for the rest of the source.
        const open = article("text <code>never closed\n\n<svg/onload=alert(1)>\n\nmore <svg/onload=alert(2)> text");
        assert.doesNotMatch(open, /<svg/);
        assert.ok(open.includes("&lt;svg/onload=alert(1)&gt;") && open.includes("more &lt;svg/onload=alert(2)&gt; text"), open);
        const entity = article("text <code>a &lt; b &amp; c</code>");
        assert.ok(entity.includes("<code>a &lt; b &amp; c</code>"), entity);
    });
    it("reads the finished article tag by tag, and refuses whatever the generator does not write", () => {
        const written = [
            '<h2 id="part">Part</h2>',
            '<p>a &lt; b <a href="/hooks#x" title="t">x</a> <a href="#part">y</a> <a href="https://nodejs.org">z</a> <a id="here"></a><br><sub>s</sub></p>',
            '<p><img src="/img/x.svg" alt="x &quot;y&quot;" width="640"></p>',
            '<ul>\n<li><input checked="" disabled="" type="checkbox"> done</li>\n</ul>',
            '<ol start="2">\n<li><strong>a</strong> <em>b</em> <del>c</del></li>\n</ol>',
            '<table>\n<thead>\n<tr>\n<th align="left">a</th>\n</tr>\n</thead>\n<tbody><tr>\n<td align="left">1</td>\n</tr>\n</tbody></table>',
            '<blockquote>\n<p>q</p>\n</blockquote>\n<hr>',
            '<pre><code class="language-bash">x\n</code></pre>',
        ].join("\n");
        assert.equal(articleMistake(written), undefined);
        const refused = [
            '<p><svg onload="x"></svg></p>',
            "<p><svg/onload=alert(1)></p>",
            "<script>alert(1)</script>",
            '<p onclick="x">x</p>',
            '<p style="color: red">x</p>',
            "<p id=x>x</p>",
            "<p id='x'>x</p>",
            "<P>x</P>",
            '<p  id="x">x</p>',
            '</p id="x">',
            "<p>a < b</p>",
            "<p>a > b</p>",
            "<!-- x -->",
            '<img src="https://example.com/x.png" alt="x">',
            '<img src="//example.com/x.png" alt="x">',
            '<img src="/img/x.svg" srcset="https://example.com/x.png 2x" alt="x">',
            '<a href="javascript:alert(1)">x</a>',
            '<a href="//example.com/">x</a>',
            '<code class="x">x</code>',
        ];
        for (const html of refused)
            assert.match(articleMistake(html) ?? "", /^the page would carry \S/, html);
    });
    it("stops the build on a placeholder that would be read as a tag", () => {
        assert.throws(() => article("Run it with --target <agent> in the project."), /docs\/discipline\.md: .*<agent>.*backticks/);
        assert.ok(article("Run it with `--target <agent>` in the project.").includes("<code>--target &lt;agent&gt;</code>"));
    });
    it("is not what a code block is: a tag shown as code is escaped and stops nothing", () => {
        const html = article("```html\n<script src=\"x.js\"></script>\n```");
        assert.ok(html.includes("&lt;script src=&quot;x.js&quot;&gt;&lt;/script&gt;"), html);
    });
});
describe("tables and code blocks", () => {
    it("sit in a box that scrolls sideways and takes keyboard focus", () => {
        const html = article("| a | b |\n|---|---|\n| 1 | 2 |\n\n```bash\nnpx continuous-improvement start\n```");
        assert.match(html, /<div class="table-scroll" tabindex="0" role="group" aria-label="Table"><table>[\s\S]*<\/table><\/div>/);
        assert.match(html, /<pre tabindex="0"><code class="language-bash">npx continuous-improvement start\n<\/code><\/pre>/);
    });
    it("put every table in one box and close that box once, inside another element too", () => {
        const html = article("| a |\n|---|\n| 1 |\n\n> | b |\n> |---|\n> | 2 |\n\n- item\n\n  | c |\n  |---|\n  | 3 |");
        const box = '<div class="table-scroll" tabindex="0" role="group" aria-label="Table">';
        assert.match(html, /<blockquote>\n<div class="table-scroll"[^>]*><table>[\s\S]*?<td>2<\/td>[\s\S]*?<\/table><\/div>\n<\/blockquote>/);
        assert.match(html, /<li>[\s\S]*?<div class="table-scroll"[^>]*><table>[\s\S]*?<td>3<\/td>[\s\S]*?<\/table><\/div>\n<\/li>/);
        assert.equal(html.split(`${box}<table>`).length - 1, 3, "three tables, three boxes");
        assert.equal(html.split("<div").length - 1, 3, "no other div is opened");
        assert.equal(html.split("</table></div>").length - 1, 3, "each box closes at the end of its table");
        assert.equal(html.split("</div>").length - 1, 3, "each box is closed once");
    });
    it('put no box around the words "<table>" in an attribute, in code or in a comment', () => {
        const html = article('<p><img src="../assets/readme/hero-flow.svg" alt="a <table> in words"></p>\n\n<!-- a <table> in a comment -->\n\nA `<table>` in code.');
        assert.ok(html.includes('<p><img src="/img/hero-flow.svg" alt="a &lt;table&gt; in words"></p>'), html);
        assert.ok(html.includes("<code>&lt;table&gt;</code>"), html);
        assert.doesNotMatch(html, /table-scroll|<table|a comment/);
    });
});
describe("writing the site", () => {
    const rows = [
        { slug: "one", label: "One", source: "docs/one.md", title: "Page <one> & only", description: "The first page." },
        { slug: "two", label: "Two", source: "TWO.md", title: "Page two", description: "The second page." },
    ];
    function fixture() {
        const root = mkdtempSync(join(tmpdir(), "site-pages-"));
        for (const dir of ["docs/landing/img", "assets"])
            mkdirSync(join(root, dir), { recursive: true });
        writeFileSync(join(root, "assets/pic.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"/>\n");
        writeFileSync(join(root, "docs/one.md"), "# One\n\n## Part\n\n[two](../TWO.md#part) [self](#part)\n\n<p><img src=\"../assets/pic.svg\" alt=\"A picture\"></p>\n");
        writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n[one](docs/one.md)\n");
        writeFileSync(join(root, "docs/landing/index.html"), "<!DOCTYPE html>\n<p>home</p>\n");
        writeFileSync(join(root, "docs/landing/404.html"), "<!DOCTYPE html>\n<p>404</p>\n");
        return root;
    }
    const clean = (root) => rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    const ONE = "docs/landing/one.html";
    const text = (root, file) => readFileSync(join(root, file), "utf8");
    it("writes each row, the images and the sitemap, and then nothing is stale", () => {
        const root = fixture();
        try {
            assert.deepEqual(staleSitePages(root, rows), ["docs/landing/one.html", "docs/landing/two.html", "docs/landing/img/pic.svg", "docs/landing/sitemap.xml"]);
            assert.deepEqual(writeSitePages(root, rows), ["docs/landing/one.html", "docs/landing/two.html", "docs/landing/img/pic.svg", "docs/landing/sitemap.xml"]);
            assert.deepEqual(staleSitePages(root, rows), []);
            const one = readFileSync(join(root, "docs/landing/one.html"), "utf8");
            assert.ok(one.startsWith(GENERATED_COMMENT));
            assert.ok(one.includes("<title>Page &lt;one&gt; &amp; only</title>") && one.includes("<h1>Page &lt;one&gt; &amp; only</h1>"), "the title is escaped");
            assert.ok(one.includes('<a href="/two#part">two</a>') && one.includes('<img src="/img/pic.svg" alt="A picture">'));
            assert.equal(readFileSync(join(root, "docs/landing/img/pic.svg"), "utf8"), readFileSync(join(root, "assets/pic.svg"), "utf8"));
            const sitemap = readFileSync(join(root, "docs/landing/sitemap.xml"), "utf8");
            assert.equal(sitemap, renderSitemap(rows));
            assert.deepEqual([...sitemap.matchAll(/<url>\s*<loc>([^<]*)<\/loc>\s*<\/url>/g)].map((match) => match[1]), [`${SITE_ORIGIN}/`, `${SITE_ORIGIN}/one`, `${SITE_ORIGIN}/two`]);
        }
        finally {
            clean(root);
        }
    });
    it("reports a page, an image or the sitemap that no longer matches its source", () => {
        const root = fixture();
        try {
            writeSitePages(root, rows);
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\nchanged\n");
            assert.deepEqual(staleSitePages(root, rows), ["docs/landing/two.html"]);
            writeSitePages(root, rows);
            writeFileSync(join(root, "assets/pic.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"1\"/>\n");
            assert.deepEqual(staleSitePages(root, rows), ["docs/landing/img/pic.svg"]);
            writeSitePages(root, rows);
            writeFileSync(join(root, SITEMAP_FILE), text(root, SITEMAP_FILE).replace(`    <loc>${SITE_ORIGIN}/two</loc>\n`, `    <loc>${SITE_ORIGIN}/two</loc>\n    <lastmod>2026-03-04</lastmod>\n`));
            assert.match(text(root, SITEMAP_FILE), /lastmod/);
            assert.deepEqual(staleSitePages(root, rows), [SITEMAP_FILE]);
            writeSitePages(root, rows);
            assert.doesNotMatch(text(root, SITEMAP_FILE), /lastmod/);
            // No page is drawn from the changelog: a new version heading there leaves the site as it is.
            writeFileSync(join(root, "CHANGELOG.md"), "## [1.3.0] (2026-03-09)\n\n## [1.2.0] (2026-03-04)\n");
            assert.deepEqual(staleSitePages(root, rows), []);
        }
        finally {
            clean(root);
        }
    });
    it("leaves nothing behind for a removed row or image, and never touches the home page or the 404 page", () => {
        const root = fixture();
        try {
            writeSitePages(root, rows);
            writeFileSync(join(root, "docs/landing/img/old.svg"), "<svg/>\n");
            assert.deepEqual(staleSitePages(root, rows.slice(1)), ["docs/landing/two.html", "docs/landing/one.html", "docs/landing/img/old.svg", "docs/landing/img/pic.svg", "docs/landing/sitemap.xml"]);
            writeSitePages(root, rows.slice(1));
            assert.deepEqual(readdirSync(join(root, "docs/landing")).sort(), ["404.html", "img", "index.html", "sitemap.xml", "two.html"]);
            assert.deepEqual(readdirSync(join(root, "docs/landing/img")), []);
            assert.equal(readFileSync(join(root, "docs/landing/index.html"), "utf8"), "<!DOCTYPE html>\n<p>home</p>\n");
            assert.equal(readFileSync(join(root, "docs/landing/404.html"), "utf8"), "<!DOCTYPE html>\n<p>404</p>\n");
            assert.deepEqual(staleSitePages(root, rows.slice(1)), []);
        }
        finally {
            clean(root);
        }
    });
    it("stops the build on a link to an anchor the target page does not have, and on a row that would replace a page it does not own", () => {
        const root = fixture();
        try {
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n[one](docs/one.md#no-such-part)\n");
            assert.throws(() => renderSite(root, rows), /TWO\.md: .*\/one#no-such-part.*no such id/);
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n[here](#nowhere)\n");
            assert.throws(() => renderSite(root, rows), /TWO\.md: .*#nowhere.*no such id/);
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n## Part\n\n<a id=\"part-1\"></a>\n");
            assert.throws(() => renderSite(root, rows), /TWO\.md: the id "part-1" appears twice/);
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n");
            for (const slug of ["index", "404", "Not A Slug", "one"]) {
                assert.throws(() => renderSite(root, [rows[0], { ...rows[1], slug }]), /slug/);
            }
            assert.equal(dirname(SITEMAP_FILE), LANDING_DIR);
        }
        finally {
            clean(root);
        }
    });
    it("reads an id however it is quoted", () => {
        const root = fixture();
        try {
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n<a id='single'></a> <a id=bare></a> <a ID=\"upper\"></a>\n\n[s](#single) [b](#bare) [u](#upper)\n");
            writeFileSync(join(root, "docs/one.md"), "# One\n\n## Part\n\n[s](../TWO.md#single) [b](../TWO.md#bare)\n");
            assert.doesNotThrow(() => renderSite(root, rows));
            writeFileSync(join(root, "docs/one.md"), "# One\n\n## Part\n");
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n<a id='part'></a>\n");
            assert.throws(() => renderSite(root, rows), /TWO\.md: the id "part" appears twice/);
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n<a id=part></a>\n");
            assert.throws(() => renderSite(root, rows), /TWO\.md: the id "part" appears twice/);
            writeFileSync(join(root, "TWO.md"), "# Two\n\n## Part\n\n<a id='x'></a> <a id=x></a>\n");
            assert.throws(() => renderSite(root, rows), /TWO\.md: the id "x" appears twice/);
        }
        finally {
            clean(root);
        }
    });
    it("reports a page that is not, character for character, what its source draws", () => {
        const root = fixture();
        try {
            writeSitePages(root, rows);
            const drawn = text(root, ONE);
            // A line the generator does not write, such as the date the pages once carried.
            writeFileSync(join(root, ONE), drawn.replace("</article>\n</main>", '</article>\n<p class="updated">Last updated <time datetime="2026-05-01">2026-05-01</time></p>\n</main>'));
            assert.notEqual(text(root, ONE), drawn);
            assert.deepEqual(staleSitePages(root, rows), [ONE]);
            writeSitePages(root, rows);
            assert.equal(text(root, ONE), drawn);
            assert.deepEqual(staleSitePages(root, rows), []);
        }
        finally {
            clean(root);
        }
    });
    it("reports a page whose file is missing", () => {
        const root = fixture();
        try {
            writeSitePages(root, rows);
            rmSync(join(root, ONE));
            assert.deepEqual(staleSitePages(root, rows), [ONE]);
            writeSitePages(root, rows);
            assert.deepEqual(staleSitePages(root, rows), []);
        }
        finally {
            clean(root);
        }
    });
});
