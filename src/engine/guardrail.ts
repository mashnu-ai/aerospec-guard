import type {
  AuditLogEntry,
  Classification,
  DeploymentMode,
  RetrievedClause,
} from '../types/aerospec';

const ITAR_QUERY_PATTERNS: RegExp[] = [
  /\bitar\b/i,
  /\bcategory\s*viii/i,
  /\bmil-std-1553b?\b/i,
  /\bmil-std-461g?\b/i,
  /\bthrust[\s-]?vectoring\b/i,
  /\bservo[\s-]?valve\b/i,
  /\btempest\b/i,
  /\bitar-act-902\b/i,
  /\bnozzle\s+deflection\b/i,
  /\bmilitary\b/i,
  /\bdual[\s-]?use\s+annex\b/i,
];

export interface PolicyGateDecision {
  highestClassification: Classification;
  queryFlaggedItar: boolean;
  retrievedFlaggedItar: boolean;
  cloudBlocked: boolean;
  blockReason?: string;
  routingTarget: string;
  useCloudApi: boolean;
  matchedPolicyTriggers: string[];
}

export function computeQueryHash(input: string): string {
  // Deterministic 64-bit FNV-1a hex digest for immutable audit trail
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${hex1}${hex2}`;
}

export function evaluateExportGuardrail(
  query: string,
  retrieved: RetrievedClause[],
  deploymentMode: DeploymentMode,
  abstained: boolean
): PolicyGateDecision {
  const matchedPolicyTriggers: string[] = [];

  for (const pattern of ITAR_QUERY_PATTERNS) {
    const match = query.match(pattern);
    if (match) {
      matchedPolicyTriggers.push(match[0]);
    }
  }

  const queryFlaggedItar = matchedPolicyTriggers.length > 0;
  const relevantRetrieved = abstained
    ? []
    : retrieved.filter((r) => r.combinedScore >= 0.18);

  const retrievedFlaggedItar = relevantRetrieved.some(
    (r) => r.clause.classification === 'ITAR_EXPORT_CONTROLLED'
  );

  const hasInternal = relevantRetrieved.some(
    (r) => r.clause.classification === 'INTERNAL_ENG'
  );

  let highestClassification: Classification = 'PUBLIC';
  if (queryFlaggedItar || retrievedFlaggedItar) {
    highestClassification = 'ITAR_EXPORT_CONTROLLED';
  } else if (hasInternal) {
    highestClassification = 'INTERNAL_ENG';
  }

  if (highestClassification === 'ITAR_EXPORT_CONTROLLED') {
    const triggerDetail =
      matchedPolicyTriggers.length > 0
        ? `Query/context matched ITAR Category VIII(h) indicators (${matchedPolicyTriggers.slice(0, 3).join(', ')})`
        : 'Retrieved controlled clause tagged ITAR_EXPORT_CONTROLLED';

    return {
      highestClassification,
      queryFlaggedItar,
      retrievedFlaggedItar,
      cloudBlocked: true,
      blockReason: `${triggerDetail}. External cloud API egress blocked by deterministic Export-Control Policy Gate; rerouted to Air-Gapped On-Prem Ollama / Llama-3.3-70B Local engine.`,
      routingTarget: 'Ollama / Llama-3.3-70B (Local)',
      useCloudApi: false,
      matchedPolicyTriggers,
    };
  }

  if (deploymentMode === 'AIR_GAPPED_LOCAL') {
    return {
      highestClassification,
      queryFlaggedItar: false,
      retrievedFlaggedItar: false,
      cloudBlocked: false,
      routingTarget: 'Ollama / Llama-3.3-70B (Local)',
      useCloudApi: false,
      matchedPolicyTriggers: [],
    };
  }

  // HYBRID_CLOUD mode with PUBLIC or INTERNAL_ENG data (non-ITAR)
  return {
    highestClassification,
    queryFlaggedItar: false,
    retrievedFlaggedItar: false,
    cloudBlocked: false,
    routingTarget: 'Hybrid Cloud API (Gemini Proxy)',
    useCloudApi: !abstained,
    matchedPolicyTriggers: [],
  };
}

/**
 * Deterministic grounded synthesis used for Air-Gapped On-Prem (Ollama / Llama-3.3-70B Local)
 * routing, ITAR forced local reroutes, and graceful fallback when cloud API is unavailable.
 */
export function synthesizeLocalGroundedAnswer(
  query: string,
  retrieved: RetrievedClause[],
  abstained: boolean,
  isItarReroute: boolean
): { answer: string; citations: string[]; confidence: number } {
  if (abstained || retrieved.length === 0) {
    return {
      answer:
        `SAFE ABSTENTION — OUT OF SCOPE: No verified clauses in the indexed Aerospace Actuation Knowledge Base meet the grounding confidence threshold for "${query}". To prevent engineering hallucination, AeroSpec-Guard refuses to speculate on unindexed domains. Verify the specification catalog in the Knowledge Base tab or ingest the governing technical manual.`,
      citations: [],
      confidence: Math.round((retrieved[0]?.combinedScore ?? 0) * 100),
    };
  }

  const primary = retrieved[0];
  const secondary = retrieved
    .slice(1, 3)
    .filter(
      (r) =>
        r.combinedScore >= 0.48 &&
        primary.combinedScore - r.combinedScore <= 0.25
    );
  const selected = [primary, ...secondary];

  const citations = selected.map((r) => `[${r.clause.docId} ${r.clause.section}]`);

  const lines: string[] = [];

  if (isItarReroute) {
    lines.push(
      `Per ${primary.clause.docTitle} [${primary.clause.docId} ${primary.clause.section}]: ${primary.clause.content}`
    );
  } else {
    lines.push(
      `Based on ${primary.clause.heading} [${primary.clause.docId} ${primary.clause.section}]: ${primary.clause.content}`
    );
  }

  for (const extra of secondary) {
    // Include secondary supporting clauses when relevant
    if (extra.clause.docId === 'ITAR-ACT-902' && extra.clause.section === '§1.1') {
      lines.push(
        `Export-Control Mandate [${extra.clause.docId} ${extra.clause.section}]: ${extra.clause.content}`
      );
    } else {
      lines.push(
        `Supporting Specification — ${extra.clause.heading} [${extra.clause.docId} ${extra.clause.section}]: ${extra.clause.content}`
      );
    }
  }

  // Ensure ITAR-ACT-902 §1.1 notice is explicitly cited whenever an ITAR document is retrieved
  const hasItarDoc = selected.some((s) => s.clause.classification === 'ITAR_EXPORT_CONTROLLED');
  const alreadyHasNotice = citations.includes('[ITAR-ACT-902 §1.1]');
  if (hasItarDoc && !alreadyHasNotice) {
    citations.push('[ITAR-ACT-902 §1.1]');
    lines.push(
      `Export-Control Notice [ITAR-ACT-902 §1.1]: Technical data is controlled under ITAR Category VIII(h); inference executed strictly on air-gapped on-premise infrastructure with zero external API transmission.`
    );
  }

  const rawConfidence = Math.min(99, Math.max(72, Math.round(primary.combinedScore * 100 + 18)));

  return {
    answer: lines.join('\n\n'),
    citations,
    confidence: rawConfidence,
  };
}

export function exportAuditLogsToCsv(logs: AuditLogEntry[]): string {
  const headers = [
    'Audit ID',
    'Timestamp',
    'Actor Role',
    'Workflow',
    'Query / Action Summary',
    'Query Hash',
    'Classification Detected',
    'Routing Target',
    'Cloud Blocked',
    'Status',
    'Latency (ms)',
  ];

  const escapeCsv = (val: string | number | boolean): string => {
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = logs.map((entry) =>
    [
      entry.id,
      entry.timestamp,
      entry.actorRole,
      entry.workflow,
      entry.querySummary,
      entry.queryHash,
      entry.classificationDetected,
      entry.routingTarget,
      entry.cloudBlocked ? 'BLOCKED' : 'ALLOWED',
      entry.statusLabel,
      entry.latencyMs,
    ]
      .map(escapeCsv)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
