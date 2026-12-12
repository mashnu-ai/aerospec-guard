import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AerospaceTwinViewport,
  type TwinAlertState,
} from './components/AerospaceTwinViewport';
import { AgentWorkflowsTab } from './components/AgentWorkflowsTab';
import { KnowledgeBaseTab } from './components/KnowledgeBaseTab';
import { ObservabilityTab } from './components/ObservabilityTab';
import { SpecCopilotTab } from './components/SpecCopilotTab';
import { TopHeader } from './components/TopHeader';
import {
  DEMO_PRESETS,
  INITIAL_AUDIT_LOGS,
  INITIAL_CORPUS,
} from './data/corpus';
import { computeQueryHash } from './engine/guardrail';
import { executeCopilotQuery } from './services/copilotService';
import type { TwinModelId } from './three/aerospaceModels';
import type {
  AuditLogEntry,
  Classification,
  ComplianceAuditReport,
  CopilotResult,
  DeploymentMode,
  MrbDispositionReport,
  SpecClause,
  SpecDocument,
  WorkspaceTab,
} from './types/aerospec';

const STORAGE_DOCS_KEY = 'aerospec_guard_docs_v1';
const STORAGE_AUDIT_KEY = 'aerospec_guard_audit_v1';

function loadInitialDocuments(): SpecDocument[] {
  try {
    const raw = localStorage.getItem(STORAGE_DOCS_KEY);
    if (!raw) return INITIAL_CORPUS;
    const parsed = JSON.parse(raw) as SpecDocument[];
    if (Array.isArray(parsed) && parsed.length >= INITIAL_CORPUS.length) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_CORPUS;
}

function loadInitialAuditLogs(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_AUDIT_KEY);
    if (!raw) return INITIAL_AUDIT_LOGS;
    const parsed = JSON.parse(raw) as AuditLogEntry[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return INITIAL_AUDIT_LOGS;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('copilot');
  const [deploymentMode, setDeploymentMode] =
    useState<DeploymentMode>('HYBRID_CLOUD');
  const [deepThinking, setDeepThinking] = useState<boolean>(false);
  const [documents, setDocuments] = useState<SpecDocument[]>(loadInitialDocuments);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(loadInitialAuditLogs);
  const [highlightedDocId, setHighlightedDocId] = useState<string | null>(null);

  const [copilotResult, setCopilotResult] = useState<CopilotResult | null>(null);
  const [isCopilotRunning, setIsCopilotRunning] = useState(false);

  // Interactive 3D Digital Twin state synchronized with live engineering actions
  const [twinModel, setTwinModel] = useState<TwinModelId>('actuator');
  const [twinAlertState, setTwinAlertState] = useState<TwinAlertState>('nominal');
  const [twinHeadline, setTwinHeadline] = useState<string>(
    'Live Digital Twin · Drag to orbit 360°, scrub Exploded View, or switch aerospace assemblies below'
  );

  // Persist custom KB additions & immutable audit logs locally across reloads
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(documents));
    } catch {
      // ignore quota errors
    }
  }, [documents]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUDIT_KEY, JSON.stringify(auditLogs.slice(0, 100)));
    } catch {
      // ignore quota errors
    }
  }, [auditLogs]);

  const totalClauses = useMemo(
    () => documents.reduce((acc, doc) => acc + doc.clauses.length, 0),
    [documents]
  );

  const appendAuditLog = useCallback((entry: Omit<AuditLogEntry, 'id'>) => {
    setAuditLogs((prev) => {
      const nextNum = 9042 + prev.length;
      return [{ ...entry, id: `AUD-${nextNum}` }, ...prev];
    });
  }, []);

  // Run an initial deterministic local query on first load so the workspace opens immediately populated
  useEffect(() => {
    let active = true;
    executeCopilotQuery({
      query: DEMO_PRESETS[0].query,
      documents: INITIAL_CORPUS,
      deploymentMode: 'AIR_GAPPED_LOCAL',
      deepThinking: false,
    }).then((res) => {
      if (active) {
        setCopilotResult(res);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleRunCopilotQuery = useCallback(
    async (query: string) => {
      setIsCopilotRunning(true);
      try {
        const res = await executeCopilotQuery({
          query,
          documents,
          deploymentMode,
          deepThinking,
        });
        setCopilotResult(res);

        // Synchronize 3D Digital Twin assembly & status ring with live query context
        if (res.cloudBlocked || res.highestClassification === 'ITAR_EXPORT_CONTROLLED') {
          setTwinModel('engine');
          setTwinAlertState('itar_blocked');
          setTwinHeadline(
            'ITAR VIII(h) Intercept Active · Thrust-Vectoring Engine telemetry locked to Air-Gapped Local'
          );
        } else if (
          /do-?178c|mc\/dc|wcet|s1000d|drone|uav/i.test(res.query) ||
          res.retrieved[0]?.clause.docId === 'DO178C-VER-12'
        ) {
          setTwinModel('drone');
          setTwinAlertState('nominal');
          setTwinHeadline('DAL-A Avionics Verification · Tactical Quad-Tiltrotor Flight Control Twin');
        } else if (!res.abstained) {
          setTwinModel('actuator');
          setTwinAlertState('nominal');
          setTwinHeadline(
            `Grounded Spec Match ${res.citations[0] ?? ''} · EHA-780 Primary Flight Control Actuator`
          );
        }

        appendAuditLog({
          timestamp: res.timestamp,
          actorRole: 'Actuation Engineer',
          workflow: 'SPEC_COPILOT',
          querySummary: res.query,
          queryHash: res.queryHash,
          classificationDetected: res.highestClassification,
          routingTarget: res.routingTarget,
          cloudBlocked: res.cloudBlocked,
          statusLabel: res.abstained
            ? 'SAFE ABSTENTION · OUT-OF-SCOPE'
            : res.cloudBlocked
            ? 'CLOUD BLOCKED · LOCAL AIR-GAP'
            : `GROUNDED ${res.citations[0] ?? ''}`.trim(),
          latencyMs: res.totalLatencyMs,
        });
      } finally {
        setIsCopilotRunning(false);
      }
    },
    [appendAuditLog, deepThinking, deploymentMode, documents]
  );

  const handleLogConcession = useCallback(
    (report: MrbDispositionReport) => {
      setTwinModel('actuator');
      if (report.riskSeverity === 'CRITICAL') {
        setTwinAlertState('critical_alert');
        setTwinHeadline(
          `CRITICAL QUARANTINE (${report.ncrId}) · ${report.partNumber} Δ ${report.signedDeltaMm >= 0 ? '+' : ''}${report.signedDeltaMm.toFixed(4)} mm (${report.toleranceMultiplier.toFixed(2)}×)`
        );
      } else {
        setTwinAlertState('nominal');
        setTwinHeadline(
          `MRB Triage (${report.ncrId}) · ${report.partNumber} — ${report.dispositionLabel}`
        );
      }

      appendAuditLog({
        timestamp: report.generatedAt,
        actorRole: 'MRB Quality Eng.',
        workflow: 'CONCESSION_TRIAGE',
        querySummary: `${report.ncrId}: ${report.partNumber} measured ${report.measuredMm.toFixed(3)} mm (Δ ${report.signedDeltaMm >= 0 ? '+' : ''}${report.signedDeltaMm.toFixed(4)} mm, ${report.toleranceMultiplier.toFixed(2)}×)`,
        queryHash: computeQueryHash(`${report.ncrId}-${report.partNumber}-${report.measuredMm}`),
        classificationDetected: 'INTERNAL_ENG',
        routingTarget:
          deploymentMode === 'AIR_GAPPED_LOCAL'
            ? 'Air-Gapped Tool Chain (Local)'
            : 'Deterministic Tool Chain + Policy Gate',
        cloudBlocked: false,
        statusLabel: report.dispositionStatus.replace(/_/g, ' '),
        latencyMs: report.totalLatencyMs,
      });
    },
    [appendAuditLog, deploymentMode]
  );

  const handleLogCompliance = useCallback(
    (report: ComplianceAuditReport) => {
      setTwinModel('drone');
      setTwinAlertState(report.verdict === 'DAL_A_BLOCKER' ? 'critical_alert' : 'nominal');
      setTwinHeadline(
        `DO-178C Audit (${report.auditId}) · ${report.requirementId} — ${report.verdictLabel}`
      );

      appendAuditLog({
        timestamp: report.generatedAt,
        actorRole: 'Avionics Verification Eng.',
        workflow: 'DO178C_AUDIT',
        querySummary: `${report.auditId}: ${report.requirementId} (${report.dalLevel}) · ${report.passCount}P / ${report.warningCount}W / ${report.failCount}F`,
        queryHash: computeQueryHash(`${report.auditId}-${report.requirementId}`),
        classificationDetected: 'PUBLIC',
        routingTarget:
          deploymentMode === 'AIR_GAPPED_LOCAL'
            ? 'Air-Gapped DO-178C Verifier'
            : 'Deterministic Verifier + Policy Gate',
        cloudBlocked: false,
        statusLabel: report.verdict.replace(/_/g, ' '),
        latencyMs: report.totalLatencyMs,
      });
    },
    [appendAuditLog, deploymentMode]
  );

  const handleAddCustomClause = useCallback(
    (payload: {
      docId: string;
      title: string;
      classification: Classification;
      section: string;
      heading: string;
      content: string;
    }) => {
      const keywords = payload.content
        .toLowerCase()
        .replace(/[^a-z0-9.\- ]+/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .slice(0, 14);

      const newClause: SpecClause = {
        id: `${payload.docId}-${payload.section.replace(/[^0-9A-Za-z.]/g, '')}-${Date.now().toString(36)}`,
        docId: payload.docId,
        docTitle: payload.title,
        revision: 'Rev 1.0 (Live)',
        classification: payload.classification,
        section: payload.section,
        heading: payload.heading,
        content: payload.content,
        keywords,
      };

      setDocuments((prev) => {
        const existingIdx = prev.findIndex((d) => d.docId === payload.docId);
        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            clauses: [...updated[existingIdx].clauses, newClause],
          };
          return updated;
        }
        const newDoc: SpecDocument = {
          docId: payload.docId,
          title: payload.title,
          classification: payload.classification,
          revision: 'Rev 1.0 (Live)',
          effectiveDate: new Date().toISOString().slice(0, 10),
          authority: 'Live Session Engineering Upload',
          summary: `Live-indexed engineering specification (${payload.section} ${payload.heading}).`,
          clauses: [newClause],
        };
        return [newDoc, ...prev];
      });
      setHighlightedDocId(payload.docId);
    },
    []
  );

  const handleInspectDocument = useCallback((docId: string) => {
    setHighlightedDocId(docId);
    setActiveTab('kb');
  }, []);

  const handleTestQueryInCopilot = useCallback(
    (query: string) => {
      setActiveTab('copilot');
      handleRunCopilotQuery(query);
    },
    [handleRunCopilotQuery]
  );

  return (
    <div className="min-h-screen aerospace-backdrop text-[#F4F4F5] flex flex-col">
      <TopHeader
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        deploymentMode={deploymentMode}
        onChangeDeploymentMode={setDeploymentMode}
        docCount={documents.length}
        clauseCount={totalClauses}
        auditCount={auditLogs.length}
      />

      <main className="flex-1 max-w-[1480px] w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
        {/* Live Interactive 3D Aerospace Digital Twin Stage (Front & Center) */}
        <AerospaceTwinViewport
          activeModel={twinModel}
          onSelectModel={(model) => {
            setTwinModel(model);
            setTwinAlertState('nominal');
            setTwinHeadline('');
          }}
          alertState={twinAlertState}
          statusHeadline={twinHeadline}
        />

        {activeTab === 'copilot' && (
          <SpecCopilotTab
            deploymentMode={deploymentMode}
            deepThinking={deepThinking}
            onToggleDeepThinking={setDeepThinking}
            isRunning={isCopilotRunning}
            result={copilotResult}
            onRunQuery={handleRunCopilotQuery}
            onInspectDocument={handleInspectDocument}
          />
        )}

        {activeTab === 'agents' && (
          <AgentWorkflowsTab
            deploymentMode={deploymentMode}
            onLogConcession={handleLogConcession}
            onLogCompliance={handleLogCompliance}
          />
        )}

        {activeTab === 'kb' && (
          <KnowledgeBaseTab
            documents={documents}
            highlightedDocId={highlightedDocId}
            onAddCustomClause={handleAddCustomClause}
            onTestQueryInCopilot={handleTestQueryInCopilot}
          />
        )}

        {activeTab === 'observability' && (
          <ObservabilityTab auditLogs={auditLogs} />
        )}
      </main>
    </div>
  );
}
