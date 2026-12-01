/**
 * Count pins: rewrite a pinned count string in place.
 *
 * Three lints pin a hand-typed count to a number derived from the tree:
 * check-skill-count ("N bundled skills"), check-skill-count-prose ("N skills",
 * the tier breakdown, "N-skill catalog", "Nth skill") and check-command-count
 * ("All N commands"). Each has a --write mode that puts the derived number
 * back, and `npm run fix:counts` runs all three. This module holds the one
 * rule they share for deciding which text may be rewritten.
 *
 * The rule: a candidate is the whole pinned string, number and the words
 * around it, never a bare number. A rewrite happens only when exactly one
 * distinct stale value is found among the candidates. No candidate, or two
 * candidates that state different numbers, means the pin cannot be located
 * for certain, so the text is returned unchanged and the caller reports the
 * file and the expected string, as the plain check does.
 */

export interface PinRewrite {
  /** The text after the rewrite. The same string when nothing was rewritten. */
  content: string;
  /** The stale string that was replaced, or null when nothing was rewritten. */
  from: string | null;
  /** How many places were rewritten. */
  places: number;
}

/**
 * Replace the stale form of one pinned string with `expected`.
 *
 * `candidates` must be a global RegExp whose whole match is one pinned string
 * (for example /(?<!\d)\d+ bundled skills/g). `accept` narrows the candidates
 * further, for a phrase whose surrounding words are too common to anchor on
 * alone: only a match it returns true for can be rewritten. It is given the
 * matched text and where in `content` the match starts.
 */
export function rewritePin(
  content: string,
  expected: string,
  candidates: RegExp,
  accept?: (match: string, index: number) => boolean,
): PinRewrite {
  const hits: Array<{ text: string; index: number }> = [];
  for (const match of content.matchAll(candidates)) {
    const text = match[0];
    const index = match.index ?? 0;
    if (text === expected) continue;
    if (accept && !accept(text, index)) continue;
    hits.push({ text, index });
  }
  if (new Set(hits.map((hit) => hit.text)).size !== 1) return { content, from: null, places: 0 };

  let next = "";
  let at = 0;
  for (const hit of hits) {
    next += content.slice(at, hit.index) + expected;
    at = hit.index + hit.text.length;
  }
  next += content.slice(at);
  return { content: next, from: hits[0].text, places: hits.length };
}

/**
 * True when `index` falls inside an HTML tag that opens on the same line, as
 * the alt text of an image does. A count written there describes a picture,
 * and the picture only changes when it is captured again.
 */
export function insideHtmlTag(content: string, index: number): boolean {
  const lineStart = content.lastIndexOf("\n", index - 1) + 1;
  const open = content.lastIndexOf("<", index - 1);
  if (open < lineStart) return false;
  return content.lastIndexOf(">", index - 1) < open;
}
