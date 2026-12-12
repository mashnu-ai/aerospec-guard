export type Classification = 'PUBLIC' | 'INTERNAL_ENG' | 'ITAR_EXPORT_CONTROLLED';

export type DeploymentMode = 'AIR_GAPPED_LOCAL' | 'HYBRID_CLOUD';

export type WorkspaceTab = 'copilot' | 'agents' | 'kb' | 'observability';

export type AgentSubTab = 'concession' | 'compliance';

export interface SpecClause {
  id: string;
  docId: string;
  docTitle: string;
  revision: string;
  classification: Classification;
  section: string;
  heading: string;
  content: string;
  keywords: string[];
}

export interface SpecDocument {
  docId: string;
  title: string;
  classification: Classification;
  revision: string;
  effectiveDate: string;
  authority: string;
  summary: string;
  clauses: SpecClause[];
}

export interface RetrievedClause {
  clause: SpecClause;
  bm25Score: number;
  semanticScore: number;
  combinedScore: number;
  matchedTerms: string[];
}

export interface PipelineStep {
  id: string;
  stepNumber: number;
  label: string;
  status: 'completed' | 'blocked' | 'abstained' | 'warning';
  durationMs: number;
  detail: string;
}

export interface CopilotResult {
  id: string;
  query: string;
  timestamp: string;
  queryHash: string;
  answer: string;
  citations: string[];
  confidence: number;
  abstained: boolean;
  abstentionReason?: string;
  highestClassification: Classification;
  cloudBlocked: boolean;
  blockReason?: string;
  routingTarget: string;
  engineUsed: string;
  deepThinkingUsed: boolean;
  upstreamNotice?: string;
  retrieved: RetrievedClause[];
  trace: PipelineStep[];
  totalLatencyMs: number;
  estimatedTokens: number;
  estimatedCostUsd: number;
}

export interface ConcessionInput {
  partNumber: string;
  nominalMm: number;
  toleranceMm: number;
  measuredMm: number;
  defectNote: string;
  batchId?: string;
}

export interface ToolTraceStep {
  stepNumber: number;
  toolName: string;
  argumentsSummary: string;
  outputSummary: string;
  status: 'passed' | 'warning' | 'critical';
  durationMs: number;
}

export type DispositionStatus =
  | 'ACCEPT_WITHIN_SPEC'
  | 'MRB_CONCESSION_ELIGIBLE'
  | 'CRITICAL_QUARANTINE_REWORK_OR_SCRAP';

export type RiskSeverity = 'LOW' | 'MEDIUM' | 'CRITICAL';

export interface MrbDispositionReport {
  ncrId: string;
  generatedAt: string;
  partNumber: string;
  specReference: string;
  nominalMm: number;
  toleranceMm: number;
  measuredMm: number;
  signedDeltaMm: number;
  absDeltaMm: number;
  toleranceMultiplier: number;
  acceptableRange: string;
  dispositionStatus: DispositionStatus;
  dispositionLabel: string;
  riskSeverity: RiskSeverity;
  rootCauseCategory: string;
  engineeringJustification: string;
  requiredSignoffs: string[];
  actionChecklist: string[];
  citedClauses: string[];
  toolTrace: ToolTraceStep[];
  totalLatencyMs: number;
  aiEnhancement?: string;
}

export interface ComplianceAuditInput {
  requirementId: string;
  dalLevel: 'DAL-A' | 'DAL-B';
  s1000dDmc: string;
  mcdcCoveragePct: number;
  usesDynamicMemoryPostInit: boolean;
  wcetMarginPct: number;
  watchdogTimeoutMs: number;
  dualFaultLockMs: number;
  hasBidirectionalTrace: boolean;
  artifactDescription: string;
}

export interface ComplianceFinding {
  checkId: string;
  clauseRef: string;
  requirement: string;
  measuredValue: string;
  threshold: string;
  status: 'PASS' | 'FAIL' | 'WARNING';
  remediation: string;
}

export interface ComplianceAuditReport {
  auditId: string;
  generatedAt: string;
  requirementId: string;
  dalLevel: 'DAL-A' | 'DAL-B';
  s1000dDmc: string;
  verdict: 'CERTIFICATION_READY' | 'CONDITIONAL_GAPS' | 'DAL_A_BLOCKER';
  verdictLabel: string;
  passCount: number;
  failCount: number;
  warningCount: number;
  findings: ComplianceFinding[];
  toolTrace: ToolTraceStep[];
  totalLatencyMs: number;
  executiveSummary: string;
  aiReviewNote?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorRole: string;
  workflow: 'SPEC_COPILOT' | 'CONCESSION_TRIAGE' | 'DO178C_AUDIT';
  querySummary: string;
  queryHash: string;
  classificationDetected: Classification;
  routingTarget: string;
  cloudBlocked: boolean;
  statusLabel: string;
  latencyMs: number;
}
