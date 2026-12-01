// Lexical skill router: TF-IDF over skill names and descriptions.
//
// An agent host picks a skill by reading its description. This module is the
// deterministic stand-in for that choice: it scores a user prompt against
// every bundled skill's name and description and returns the skills in order.
// No model, no network, no randomness, so the same prompt gives the same
// order on every machine and the routing eval can run in CI.
//
// How a score is made:
//   - tokenize: lowercase, split on anything that is not a letter or a digit,
//     drop stop words and single characters, stem what is left.
//   - A skill's document is its name (hyphens become spaces, counted twice)
//     followed by its description.
//   - Term weight is (1 + ln tf) * idf, with idf = ln((1 + N) / (1 + df)) + 1,
//     so a word every skill uses still counts, only less than a rare one.
//   - The score is the cosine between the prompt's vector and the skill's.
//     Words in the prompt that no skill uses are ignored.
//
// It is a word matcher. It cannot tell that "nuke the folder" means delete, so
// a prompt routes only when it shares vocabulary with the right description.
// That limit is the point of the eval: a description that real prompts cannot
// reach by its own words is a description a host is likely to miss too.

export interface SkillDoc {
  name: string;
  description: string;
}

export interface RankedSkill {
  name: string;
  score: number;
}

export interface SimilarPair {
  a: string;
  b: string;
  score: number;
}

export interface RoutingCorpus {
  /** Skill names, sorted. */
  readonly names: readonly string[];
  /** Inverse document frequency of every stem in the corpus. */
  readonly idf: ReadonlyMap<string, number>;
  /** One unit-length weight vector per skill, keyed by skill name. */
  readonly vectors: ReadonlyMap<string, ReadonlyMap<string, number>>;
}

/** How many times the skill name is counted in the skill's document. */
const NAME_WEIGHT = 2;

/**
 * Words that name no topic: articles, pronouns, auxiliaries, prepositions,
 * conjunctions, a few adverbs, and the filler a request is wrapped in ("just
 * tell me", "give me", "I want"). A word is checked as typed, before
 * stemming, so each form is listed.
 */
export const STOP_WORDS: ReadonlySet<string> = new Set([
  // articles, pronouns, determiners
  "a", "an", "the", "i", "me", "my", "we", "us", "our", "you", "your", "he",
  "him", "his", "she", "her", "it", "its", "they", "them", "their", "this",
  "that", "these", "those", "what", "which", "who", "whom", "whoever",
  "whatever", "something", "anything", "everything", "nothing", "someone",
  "anyone", "everyone", "any", "all", "both", "each", "some", "such", "other",
  "another", "same", "own",
  // auxiliaries
  "am", "is", "are", "was", "were", "be", "been", "being", "do", "does", "did",
  "doing", "has", "have", "had", "having", "can", "could", "will", "would",
  "should", "may", "might", "must", "use", "used", "using",
  // prepositions and conjunctions
  "about", "above", "after", "against", "and", "as", "at", "because", "before",
  "below", "between", "but", "by", "down", "during", "for", "from", "if", "in",
  "into", "nor", "of", "off", "on", "or", "out", "over", "so", "than", "through",
  "to", "under", "until", "up", "when", "where", "while", "why", "with", "how",
  // adverbs
  "again", "also", "already", "actually", "even", "ever", "here", "just", "no",
  "not", "now", "once", "only", "really", "still", "then", "there", "too",
  "very", "yet",
  // request filler
  "please", "tell", "tells", "telling", "told", "give", "gives", "giving",
  "gave", "given", "want", "wants", "wanted", "get", "gets", "getting", "got",
  "say", "says", "said", "saying", "let", "lets",
]);

const VOWEL = /[aeiouy]/;
const NOT_WORD = /[^\p{L}\p{N}]+/u;
const CURLY_APOSTROPHE = /[‘’]/g;

/**
 * Contractions, read as their first word: "don't" is "do", "we've" is "we".
 * Splitting on the apostrophe instead leaves "don", which is also the stem of
 * "done". The two irregular ones come first.
 */
const CONTRACTIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcan't\b/g, "can"],
  [/\bwon't\b/g, "will"],
  [/n't\b/g, ""],
  [/'(?:s|ve|re|ll|d|m)\b/g, ""],
];

function expandContractions(text: string): string {
  let out = text.replace(CURLY_APOSTROPHE, "'");
  for (const [pattern, replacement] of CONTRACTIONS) out = out.replace(pattern, replacement);
  return out;
}

/** True when `rest` is long enough, and vowelled enough, to be a word stem. */
function isStem(rest: string): boolean {
  return rest.length >= 3 && VOWEL.test(rest);
}

/**
 * "runn" to "run", "stopp" to "stop". The letters l, s, z and f stay doubled
 * because the base word keeps them (call, pass, buzz, diff), and a stem is
 * never cut below three letters (add).
 */
function undouble(rest: string): string {
  const last = rest[rest.length - 1];
  if (rest.length < 4 || last !== rest[rest.length - 2]) return rest;
  if (VOWEL.test(last) || "lszf".includes(last)) return rest;
  return rest.slice(0, -1);
}

function stripPlural(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(?:s|x|z|ch|sh)es$/.test(word) && word.length > 4) return word.slice(0, -2);
  if (word.length >= 3 && word.endsWith("s") && !/(?:ss|us|is)$/.test(word)) {
    return word.slice(0, -1);
  }
  return word;
}

function stripVerbEnding(word: string): string {
  if (word.length > 4 && word.endsWith("ied")) return `${word.slice(0, -3)}y`;
  if (word.endsWith("ing")) {
    const rest = word.slice(0, -3);
    return isStem(rest) ? undouble(rest) : word;
  }
  if (word.endsWith("ed") && !word.endsWith("eed")) {
    const rest = word.slice(0, -2);
    return isStem(rest) ? undouble(rest) : word;
  }
  return word;
}

/**
 * Light suffix stemmer: plural, -ing, -ed, then a final silent e, so that
 * delete, deletes, deleted and deleting all become "delet". The result is a
 * matching key, not always a word.
 */
export function stem(word: string): string {
  const base = stripVerbEnding(stripPlural(word));
  return base.length > 3 && base.endsWith("e") ? base.slice(0, -1) : base;
}

export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const raw of expandContractions(text.toLowerCase()).split(NOT_WORD)) {
    if (raw.length < 2 || STOP_WORDS.has(raw)) continue;
    out.push(stem(raw));
  }
  return out;
}

function termCounts(tokens: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const token of tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
  return counts;
}

/** A unit-length TF-IDF vector over the stems that the corpus knows. */
function unitVector(
  tokens: readonly string[],
  idf: ReadonlyMap<string, number>,
): Map<string, number> {
  const weights = new Map<string, number>();
  let sumOfSquares = 0;
  for (const [term, count] of termCounts(tokens)) {
    const termIdf = idf.get(term);
    if (termIdf === undefined) continue;
    const weight = (1 + Math.log(count)) * termIdf;
    weights.set(term, weight);
    sumOfSquares += weight * weight;
  }
  const length = Math.sqrt(sumOfSquares);
  if (length === 0) return weights;
  for (const [term, weight] of weights) weights.set(term, weight / length);
  return weights;
}

function dot(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): number {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let sum = 0;
  for (const [term, weight] of small) sum += weight * (large.get(term) ?? 0);
  return sum;
}

function byName(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function indexDocuments(docs: ReadonlyArray<{ name: string; tokens: string[] }>): RoutingCorpus {
  const documentFrequency = new Map<string, number>();
  for (const doc of docs) {
    for (const term of new Set(doc.tokens)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const idf = new Map<string, number>();
  for (const [term, df] of documentFrequency) {
    idf.set(term, Math.log((1 + docs.length) / (1 + df)) + 1);
  }
  const vectors = new Map<string, ReadonlyMap<string, number>>();
  for (const doc of docs) vectors.set(doc.name, unitVector(doc.tokens, idf));
  return { names: docs.map((d) => d.name).sort(byName), idf, vectors };
}

export function buildCorpus(skills: readonly SkillDoc[]): RoutingCorpus {
  return indexDocuments(
    skills.map((skill) => {
      const nameTokens = tokenize(skill.name);
      const tokens: string[] = [];
      for (let i = 0; i < NAME_WEIGHT; i++) tokens.push(...nameTokens);
      tokens.push(...tokenize(skill.description));
      return { name: skill.name, tokens };
    }),
  );
}

/** Every skill in the corpus, best match first. Equal scores order by name. */
export function rank(corpus: RoutingCorpus, prompt: string): RankedSkill[] {
  const query = unitVector(tokenize(prompt), corpus.idf);
  return corpus.names
    .map((name) => ({ name, score: dot(query, corpus.vectors.get(name) ?? new Map()) }))
    .sort((a, b) => b.score - a.score || byName(a.name, b.name));
}

/**
 * Cosine similarity of every pair of descriptions, most similar first. Names
 * are left out: two skills may share a word in their names and still describe
 * different jobs, and it is the descriptions a host has to tell apart.
 */
export function descriptionSimilarity(skills: readonly SkillDoc[]): SimilarPair[] {
  const corpus = indexDocuments(
    skills.map((skill) => ({ name: skill.name, tokens: tokenize(skill.description) })),
  );
  const pairs: SimilarPair[] = [];
  for (let i = 0; i < corpus.names.length; i++) {
    for (let j = i + 1; j < corpus.names.length; j++) {
      const a = corpus.names[i];
      const b = corpus.names[j];
      const score = dot(corpus.vectors.get(a) ?? new Map(), corpus.vectors.get(b) ?? new Map());
      pairs.push({ a, b, score });
    }
  }
  return pairs.sort((x, y) => y.score - x.score || byName(x.a, y.a) || byName(x.b, y.b));
}
