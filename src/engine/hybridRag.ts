import type { RetrievedClause, SpecClause, SpecDocument } from '../types/aerospec';

export const ABSTENTION_THRESHOLD = 0.24;

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'does', 'for',
  'from', 'has', 'have', 'how', 'if', 'in', 'into', 'is', 'it', 'its', 'may',
  'must', 'not', 'of', 'on', 'or', 'per', 'shall', 'should', 'that', 'the',
  'their', 'this', 'to', 'under', 'upon', 'was', 'what', 'when', 'where',
  'which', 'who', 'why', 'will', 'with', 'without', 'all', 'any', 'both',
]);

// Aerospace actuation semantic concept clusters for dense-like concept overlap
const CONCEPT_CLUSTERS: Record<string, string[]> = {
  shaft_tolerance: [
    'shaft', 'piston', 'diameter', 'od', 'outer', 'nominal', 'tolerance',
    'limits', 'acceptable', 'range', '12.00', '11.98', '12.02', '0.02',
    'roughness', 'chrome', 'plating', 'coating', 'act-780-shaft', 'act-780-chrome',
  ],
  failsafe_redundancy: [
    'dual-channel', 'dual', 'channel', 'fault', 'detection', 'triggers',
    'fail-safe', 'failsafe', 'redundancy', 'redundant', 'lock-in-place',
    'lock', 'solenoid', 'valve', '15', 'brushless', 'motor', 'standby',
    'hardover', 'flutter', 'bypass',
  ],
  itar_servovalve: [
    'itar', 'servo-valve', 'servo', 'phase', 'lag', 'bandwidth', '25',
    'hz', 'mil-std-1553b', '1553b', 'thrust-vectoring', 'thrust', 'vectoring',
    'military', 'export', 'controlled', 'null', 'bias', 'drift', 'nozzle',
    'deflection', 'slew', 'anti-windup', 'tempest', 'mil-std-461g', 'category',
    'viii', 'air-gapped', 'itar-act-902',
  ],
  operating_envelope: [
    'hydraulic', '3000', 'psi', '206.8', 'bar', '3750', 'transient',
    'stroke', '45.0', 'stall', 'load', '48.5', 'kn', 'ambient', 'thermal',
    'envelope', '270', 'vdc', 'pump', 'reservoir', 'eha-780', 'act-780-spec',
  ],
  seal_concentricity: [
    'seal', 'sealing', 'land', 'ptfe', 'concentricity', 'tir', '0.010',
    'scoring', 'helium', 'leak', 'dynamic', 'rod',
  ],
  lvdt_sensing: [
    'lvdt', 'position', 'feedback', 'triple-redundant', 'excitation',
    '7.0', 'vrms', '3.0', 'khz', 'ram', 'travel',
  ],
  ncr_mrb_triage: [
    'ncr', 'mrb', 'concession', 'deviation', 'minor', '1.5x', 'bilateral',
    'stress', 'level-2', 'sign-off', 'critical', 'scrap', 'quarantine',
    'rework', '0.03', 'disposition', 'package', 'root', 'cause', 'qa-ncr-sop-04',
    'oversize', 'undersize', 'spc', 'strip-and-replate',
  ],
  do178c_verification: [
    'do-178c', 'do178c', 'dal-a', 'mc/dc', 'mcdc', 'coverage', 'structural',
    '100%', 'determinism', 'dynamic', 'memory', 'allocation', 'malloc', 'heap',
    'wcet', '25%', 'margin', 'avionics', 'processor', 's1000d', 'dmc',
    'traceability', 'hlr', 'llr', 'watchdog', '5', 'ccdl', 'fault-injection',
    'do178c-ver-12', 'verification', 'checklist', 'software',
  ],
};

// Generic words that alone should NOT pull in an unrelated technical clause
const GENERIC_NON_DISCRIMINATIVE = new Set([
  'limit', 'limits', 'pressure', 'range', 'value', 'values', 'spec',
  'specification', 'standard', 'system', 'control', 'happens', 'maximum',
  'minimum', 'required', 'requirement', 'requirements', 'level', 'rate',
  'check', 'manual', 'document', 'section', 'clause', 'data', 'operating',
]);

export function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[±≤≥°µ]/g, ' ')
    .replace(/[^a-z0-9.\-/%]+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const rawTokens = cleaned.split(/\s+/);
  const expanded: string[] = [];

  for (const tok of rawTokens) {
    const trimmed = tok.replace(/^[.\-/]+|[.\-/]+$/g, '');
    if (!trimmed || STOP_WORDS.has(trimmed)) continue;
    expanded.push(trimmed);

    // Also index sub-parts of hyphenated aerospace identifiers (e.g. "dual-channel", "eha-780", "mil-std-1553b")
    if (trimmed.includes('-')) {
      const parts = trimmed.split('-').filter((p) => p.length > 1 && !STOP_WORDS.has(p));
      for (const p of parts) {
        expanded.push(p);
      }
    }
  }

  return expanded;
}

export function flattenClauses(documents: SpecDocument[]): SpecClause[] {
  return documents.flatMap((doc) => doc.clauses);
}

function getConceptVector(tokens: string[]): Map<string, number> {
  const vector = new Map<string, number>();
  const tokenSet = new Set(tokens);

  for (const [clusterName, terms] of Object.entries(CONCEPT_CLUSTERS)) {
    let hits = 0;
    for (const term of terms) {
      if (tokenSet.has(term)) {
        hits += 1;
      } else {
        for (const t of tokenSet) {
          if (t.length >= 4 && term.length >= 4 && (t.includes(term) || term.includes(t))) {
            hits += 0.6;
            break;
          }
        }
      }
    }
    if (hits > 0) {
      vector.set(clusterName, hits);
    }
  }

  return vector;
}

function cosineSimilarityMaps(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const v of a.values()) normA += v * v;
  for (const v of b.values()) normB += v * v;
  for (const [k, v] of a.entries()) {
    const bv = b.get(k);
    if (bv) dot += v * bv;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function charTrigrams(text: string): Set<string> {
  const norm = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const grams = new Set<string>();
  if (norm.length < 3) return grams;
  for (let i = 0; i <= norm.length - 3; i++) {
    grams.add(norm.slice(i, i + 3));
  }
  return grams;
}

function jaccardTrigrams(query: string, target: string): number {
  const a = charTrigrams(query);
  const b = charTrigrams(target);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const g of a) {
    if (b.has(g)) intersection += 1;
  }
  return intersection / (a.size + b.size - intersection);
}

/**
 * Real Hybrid Retrieval combining Okapi BM25 lexical/exact-identifier scoring (0.55)
 * with aerospace concept + trigram semantic scoring (0.45), plus domain-coverage
 * regularization to reliably abstain on out-of-scope queries.
 */
export function retrieveHybridClauses(
  query: string,
  documents: SpecDocument[],
  topK = 4
): RetrievedClause[] {
  const clauses = flattenClauses(documents);
  if (!query.trim() || clauses.length === 0) return [];

  const queryTokens = tokenize(query);
  const uniqueQueryTokens = Array.from(new Set(queryTokens));
  if (uniqueQueryTokens.length === 0) return [];

  // Build tokenized corpus and document frequencies for BM25
  const docTokensList = clauses.map((c) => {
    const fullText = `${c.docId} ${c.section} ${c.heading} ${c.docTitle} ${c.content} ${c.keywords.join(' ')}`;
    return tokenize(fullText);
  });

  const avgDocLen =
    docTokensList.reduce((acc, toks) => acc + toks.length, 0) / Math.max(1, docTokensList.length);

  const docFreq = new Map<string, number>();
  const globalVocab = new Set<string>();

  for (const toks of docTokensList) {
    const seen = new Set(toks);
    for (const t of seen) {
      globalVocab.add(t);
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
  }

  // Domain coverage check: how many distinctive (non-generic) query terms actually exist in the corpus?
  const distinctiveQueryTerms = uniqueQueryTokens.filter(
    (t) => t.length >= 3 && !GENERIC_NON_DISCRIMINATIVE.has(t)
  );
  const coveredDistinctiveTerms = distinctiveQueryTerms.filter((t) => {
    if (globalVocab.has(t)) return true;
    for (const v of globalVocab) {
      if (t.length >= 5 && v.length >= 5 && (v.includes(t) || t.includes(v))) return true;
    }
    return false;
  });

  const domainCoverageRatio =
    distinctiveQueryTerms.length > 0
      ? coveredDistinctiveTerms.length / distinctiveQueryTerms.length
      : 0.5;

  const k1 = 1.5;
  const b = 0.75;
  const N = clauses.length;
  const queryConceptVec = getConceptVector(uniqueQueryTokens);

  const scored: RetrievedClause[] = clauses.map((clause, idx) => {
    const docToks = docTokensList[idx];
    const docLen = docToks.length;
    const tfMap = new Map<string, number>();
    for (const t of docToks) {
      tfMap.set(t, (tfMap.get(t) ?? 0) + 1);
    }

    let rawBm25 = 0;
    let maxPossibleBm25 = 0;
    const matchedTerms: string[] = [];

    for (const qt of uniqueQueryTokens) {
      const df = docFreq.get(qt) ?? 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      // Exact aerospace code/part-number weight boost (tokens with digits or hyphens)
      const isCodeToken = /[0-9]/.test(qt) || qt.includes('-');
      const tokenWeight = isCodeToken ? 1.6 : GENERIC_NON_DISCRIMINATIVE.has(qt) ? 0.45 : 1.0;

      maxPossibleBm25 += idf * tokenWeight * (k1 + 1) * 0.45;

      const tf = tfMap.get(qt) ?? 0;
      if (tf > 0) {
        matchedTerms.push(qt);
        const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * docLen) / Math.max(1, avgDocLen)));
        rawBm25 += idf * tfNorm * tokenWeight;
      }
    }

    // Normalize BM25 smoothly to [0, 1] and apply out-of-domain coverage regularization
    const baseBm25 = maxPossibleBm25 > 0 ? Math.min(1, rawBm25 / maxPossibleBm25) : 0;
    const coverageMultiplier =
      domainCoverageRatio < 0.35 ? Math.max(0.18, domainCoverageRatio * 1.1) : 1.0;
    const bm25Score = Number(Math.min(0.99, baseBm25 * coverageMultiplier).toFixed(3));

    // Semantic score: concept vector cosine similarity + lexical overlap + trigram fallback (handles custom docs)
    const clauseConceptVec = getConceptVector(docToks);
    const conceptSim = cosineSimilarityMaps(queryConceptVec, clauseConceptVec);
    const trigramSim = Math.min(
      1,
      jaccardTrigrams(query, `${clause.heading} ${clause.content} ${clause.keywords.join(' ')}`) * 2.8
    );
    const matchedDistinctiveCount = matchedTerms.filter(
      (t) => !GENERIC_NON_DISCRIMINATIVE.has(t)
    ).length;
    const distinctiveRecall =
      distinctiveQueryTerms.length > 0
        ? matchedDistinctiveCount / distinctiveQueryTerms.length
        : 0;

    let rawSemantic =
      conceptSim > 0
        ? conceptSim * 0.58 + distinctiveRecall * 0.27 + trigramSim * 0.15
        : distinctiveRecall * 0.65 + trigramSim * 0.35;

    // Penalize semantic score sharply when query is out-of-domain (e.g. nuclear submarine coolant)
    if (domainCoverageRatio < 0.35) {
      rawSemantic *= Math.max(0.15, domainCoverageRatio);
    }

    const semanticScore = Number(Math.min(0.99, rawSemantic).toFixed(3));
    const combinedScore = Number((0.55 * bm25Score + 0.45 * semanticScore).toFixed(3));

    return {
      clause,
      bm25Score,
      semanticScore,
      combinedScore,
      matchedTerms: Array.from(new Set(matchedTerms)),
    };
  });

  scored.sort((a, b) => b.combinedScore - a.combinedScore);
  return scored.slice(0, topK);
}

export function shouldAbstain(retrieved: RetrievedClause[]): boolean {
  if (retrieved.length === 0) return true;
  return retrieved[0].combinedScore < ABSTENTION_THRESHOLD;
}
