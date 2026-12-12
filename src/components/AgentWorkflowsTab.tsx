import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  Loader2,
  Play,
  ShieldAlert,
  Wrench,
  XCircle,
} from 'lucide-react';
import { COMPLIANCE_SCENARIOS, CONCESSION_SCENARIOS } from '../data/corpus';
import { runComplianceVerificationAgent } from '../engine/complianceAgent';
import { runConcessionTriageAgent } from '../engine/triageAgent';
import { requestOptionalAgentAdvisory } from '../services/copilotService';
import type {
  AgentSubTab,
  ComplianceAuditInput,
  ComplianceAuditReport,
  ConcessionInput,
  DeploymentMode,
  MrbDispositionReport,
  ToolTraceStep,
} from '../types/aerospec';

interface AgentWorkflowsTabProps {
  deploymentMode: DeploymentMode;
  onLogConcession: (report: MrbDispositionReport) => void;
  onLogCompliance: (report: ComplianceAuditReport) => void;
}

function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function ToolChainCard({ steps, totalMs }: { steps: ToolTraceStep[]; totalMs: number }) {
  return (
    <section className="rounded-[2px] glass-panel p-5">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <h3 className="text-sm font-semibold text-white">
          4-Step Agentic Tool-Calling Chain
        </h3>
        <span className="font-mono text-xs text-[#E85D3B] tabular-nums">
          {totalMs} ms
        </span>
      </div>
      <ol className="mt-3.5 space-y-2.5">
        {steps.map((step) => {
          const borderStyle =
            step.status === 'critical'
              ? 'border-[#EF4444]/45 bg-[#EF4444]/10'
              : step.status === 'warning'
              ? 'border-[#F59E0B]/45 bg-[#F59E0B]/10'
              : 'glass-tile';

          return (
            <li key={step.stepNumber} className={`rounded-lg border p-3 ${borderStyle}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {step.status === 'critical' ? (
                    <XCircle className="w-4 h-4 text-[#EF4444] shrink-0" aria-hidden="true" />
                  ) : step.status === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" aria-hidden="true" />
                  )}
                  <span className="font-mono text-xs font-semibold text-[#E85D3B] truncate">
                    {step.stepNumber}. {step.toolName}()
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                  {step.durationMs} ms
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-400 mt-1 break-words">
                args: {step.argumentsSummary}
              </p>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                {step.outputSummary}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function AgentWorkflowsTab({
  deploymentMode,
  onLogConcession,
  onLogCompliance,
}: AgentWorkflowsTabProps) {
  const [subTab, setSubTab] = useState<AgentSubTab>('concession');

  // Concession Triage state
  const [concessionForm, setConcessionForm] = useState<ConcessionInput>(
    CONCESSION_SCENARIOS[0].input
  );
  const [mrbReport, setMrbReport] = useState<MrbDispositionReport>(() =>
    runConcessionTriageAgent(CONCESSION_SCENARIOS[0].input)
  );
  const [concessionError, setConcessionError] = useState<string | null>(null);
  const [isLoadingConcessionAdvisory, setIsLoadingConcessionAdvisory] = useState(false);
  const [copiedMrb, setCopiedMrb] = useState(false);

  // DO-178C / S1000D Compliance Verification state
  const [complianceForm, setComplianceForm] = useState<ComplianceAuditInput>(
    COMPLIANCE_SCENARIOS[0].input
  );
  const [complianceReport, setComplianceReport] = useState<ComplianceAuditReport>(() =>
    runComplianceVerificationAgent(COMPLIANCE_SCENARIOS[0].input)
  );
  const [complianceError, setComplianceError] = useState<string | null>(null);
  const [isLoadingComplianceAdvisory, setIsLoadingComplianceAdvisory] = useState(false);
  const [copiedAudit, setCopiedAudit] = useState(false);

  const executeConcession = (input: ConcessionInput) => {
    if (!input.partNumber.trim() || !input.defectNote.trim()) {
      setConcessionError('Part Number and Defect Description are required.');
      return;
    }
    if (
      !Number.isFinite(input.nominalMm) ||
      !Number.isFinite(input.toleranceMm) ||
      input.toleranceMm <= 0 ||
      !Number.isFinite(input.measuredMm)
    ) {
      setConcessionError('Nominal, positive tolerance, and measured values must be valid numbers.');
      return;
    }

    setConcessionError(null);
    try {
      const report = runConcessionTriageAgent(input);
      // Commit deterministic 4-step tool verdict immediately (zero UI blocking)
      setMrbReport(report);
      onLogConcession(report);

      if (deploymentMode === 'HYBRID_CLOUD') {
        const targetNcrId = report.ncrId;
        const targetMeasured = report.measuredMm;
        setIsLoadingConcessionAdvisory(true);
        requestOptionalAgentAdvisory(
          'concession',
          JSON.stringify({
            partNumber: report.partNumber,
            nominalMm: report.nominalMm,
            toleranceMm: report.toleranceMm,
            measuredMm: report.measuredMm,
            deltaMm: report.signedDeltaMm,
            multiplier: report.toleranceMultiplier,
            disposition: report.dispositionLabel,
            defectNote: input.defectNote,
            citedClauses: report.citedClauses,
          }),
          deploymentMode
        )
          .then((advisoryRes) => {
            if (advisoryRes.advisory) {
              setMrbReport((current) =>
                current.ncrId === targetNcrId && current.measuredMm === targetMeasured
                  ? { ...current, aiEnhancement: advisoryRes.advisory }
                  : current
              );
            }
          })
          .finally(() => {
            setIsLoadingConcessionAdvisory(false);
          });
      }
    } catch (err) {
      setConcessionError(err instanceof Error ? err.message : 'Unable to execute concession triage.');
    }
  };

  const executeCompliance = (input: ComplianceAuditInput) => {
    if (!input.requirementId.trim() || !input.s1000dDmc.trim()) {
      setComplianceError('Requirement ID and S1000D DMC identifier are required.');
      return;
    }
    setComplianceError(null);
    try {
      const report = runComplianceVerificationAgent(input);
      // Commit deterministic 6-gate audit report immediately (zero UI blocking)
      setComplianceReport(report);
      onLogCompliance(report);

      if (deploymentMode === 'HYBRID_CLOUD') {
        const targetAuditId = report.auditId;
        setIsLoadingComplianceAdvisory(true);
        requestOptionalAgentAdvisory(
          'compliance',
          JSON.stringify({
            requirementId: report.requirementId,
            dalLevel: report.dalLevel,
            verdict: report.verdictLabel,
            findings: report.findings.map((f) => ({
              clause: f.clauseRef,
              req: f.requirement,
              measured: f.measuredValue,
              status: f.status,
            })),
          }),
          deploymentMode
        )
          .then((advisoryRes) => {
            if (advisoryRes.advisory) {
              setComplianceReport((current) =>
                current.auditId === targetAuditId
                  ? { ...current, aiReviewNote: advisoryRes.advisory }
                  : current
              );
            }
          })
          .finally(() => {
            setIsLoadingComplianceAdvisory(false);
          });
      }
    } catch (err) {
      setComplianceError(err instanceof Error ? err.message : 'Unable to execute compliance audit.');
    }
  };

  const handleCopyJson = async (payload: unknown, target: 'mrb' | 'audit') => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      if (target === 'mrb') {
        setCopiedMrb(true);
        setTimeout(() => setCopiedMrb(false), 1800);
      } else {
        setCopiedAudit(true);
        setTimeout(() => setCopiedAudit(false), 1800);
      }
    } catch {
      // Clipboard blocked in restricted iframe; fallback silently without breaking UI
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-Workflow Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-white">
            Actuation BU Agentic Engineering Workflows
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Deterministic multi-step tool-calling pipelines grounded in ACT-780-SPEC, QA-NCR-SOP-04, and DO178C-VER-12.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Agentic Engineering Workflow Selector"
          className="inline-flex items-center p-1 rounded-lg glass-panel self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'concession'}
            onClick={() => setSubTab('concession')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'concession'
                ? 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Concession Triage Agent (MRB)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'compliance'}
            onClick={() => setSubTab('compliance')}
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'compliance'
                ? 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>DO-178C / S1000D Verification Agent</span>
          </button>
        </div>
      </div>

      {/* SUB-WORKFLOW 1: CONCESSION TRIAGE AGENT */}
      {subTab === 'concession' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Quick-Fill Scenarios & Inspection Measurement Input Form */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-[2px] glass-panel p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Quick-Fill Manufacturing NCR Scenarios
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select a realistic shop-floor inspection case to run the 4-step MRB agent immediately.
                </p>
              </div>

              <div className="space-y-2">
                {CONCESSION_SCENARIOS.map((sc) => {
                  const isActive =
                    concessionForm.partNumber === sc.input.partNumber &&
                    concessionForm.measuredMm === sc.input.measuredMm;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setConcessionForm(sc.input);
                        executeConcession(sc.input);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#E85D3B]/14 border-[#E85D3B]/70 text-white'
                          : 'glass-tile text-slate-300 hover:border-slate-500/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {sc.label}
                        </span>
                        <span className="font-mono text-[11px] text-[#E85D3B] tabular-nums whitespace-nowrap shrink-0">
                          {sc.expectedOutcome}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                        {sc.input.partNumber} · {sc.input.defectNote}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[2px] glass-panel p-5">
              <h3 className="text-sm font-semibold text-white mb-4">
                CMM Inspection Parameters
              </h3>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  executeConcession(concessionForm);
                }}
                className="space-y-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="triage-part-number"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Part Number
                    </label>
                    <input
                      id="triage-part-number"
                      type="text"
                      value={concessionForm.partNumber}
                      onChange={(e) =>
                        setConcessionForm((prev) => ({ ...prev, partNumber: e.target.value }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="triage-batch"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Manufacturing Batch ID
                    </label>
                    <input
                      id="triage-batch"
                      type="text"
                      value={concessionForm.batchId ?? ''}
                      onChange={(e) =>
                        setConcessionForm((prev) => ({ ...prev, batchId: e.target.value }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="triage-nominal"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Nominal (mm)
                    </label>
                    <input
                      id="triage-nominal"
                      type="number"
                      step="0.001"
                      value={concessionForm.nominalMm}
                      onChange={(e) =>
                        setConcessionForm((prev) => ({
                          ...prev,
                          nominalMm: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="triage-tolerance"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Tolerance (±mm)
                    </label>
                    <input
                      id="triage-tolerance"
                      type="number"
                      step="0.001"
                      value={concessionForm.toleranceMm}
                      onChange={(e) =>
                        setConcessionForm((prev) => ({
                          ...prev,
                          toleranceMm: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="triage-measured"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Measured (mm)
                    </label>
                    <input
                      id="triage-measured"
                      type="number"
                      step="0.001"
                      value={concessionForm.measuredMm}
                      onChange={(e) =>
                        setConcessionForm((prev) => ({
                          ...prev,
                          measuredMm: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-[#E85D3B] font-semibold focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="triage-defect-note"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Shop-Floor Defect Note
                  </label>
                  <textarea
                    id="triage-defect-note"
                    rows={3}
                    value={concessionForm.defectNote}
                    onChange={(e) =>
                      setConcessionForm((prev) => ({ ...prev, defectNote: e.target.value }))
                    }
                    className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#E85D3B] resize-none"
                  />
                </div>

                {concessionError && (
                  <p role="alert" className="text-xs text-[#EF4444]">
                    {concessionError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#F4F4F5] hover:bg-white text-[#09090B] font-semibold text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Run Concession Triage Agent</span>
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: 4-Step Tool Trace & Structured MRB Disposition Report */}
          <div className="lg:col-span-7 space-y-5">
            <ToolChainCard
              steps={mrbReport.toolTrace}
              totalMs={mrbReport.totalLatencyMs}
            />

            <section
              aria-labelledby="mrb-report-heading"
              className="rounded-[2px] glass-panel p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3
                      id="mrb-report-heading"
                      className="text-sm font-semibold text-white"
                    >
                      Material Review Board (MRB) Disposition Packet
                    </h3>
                    <span className="font-mono text-xs text-[#E85D3B]">
                      {mrbReport.ncrId}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {mrbReport.specReference} · Compliant with QA-NCR-SOP-04 §4.5
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyJson(mrbReport, 'mrb')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#090A0C] border border-white/12 hover:border-slate-500 text-xs text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedMrb ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                        <span>Copied JSON</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile(`${mrbReport.ncrId}-mrb-packet.json`, mrbReport)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F4F4F5] hover:bg-white text-xs text-[#09090B] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download Packet</span>
                  </button>
                </div>
              </div>

              {/* Disposition Verdict Banner */}
              <div
                className={`rounded-md border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  mrbReport.riskSeverity === 'CRITICAL'
                    ? 'bg-[#EF4444]/10 border-[#EF4444]/50 text-[#EF4444]'
                    : mrbReport.riskSeverity === 'MEDIUM'
                    ? 'bg-[#F59E0B]/10 border-[#F59E0B]/50 text-[#F59E0B]'
                    : 'bg-[#10B981]/10 border-[#10B981]/50 text-[#10B981]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                  {mrbReport.riskSeverity === 'CRITICAL' ? (
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : mrbReport.riskSeverity === 'MEDIUM' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{mrbReport.dispositionLabel}</span>
                </div>
                <span className="font-mono text-xs font-bold whitespace-nowrap shrink-0">
                  RISK SEVERITY: {mrbReport.riskSeverity}
                </span>
              </div>

              {/* Precision Numeric Deviation Readout Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="rounded-[2px] glass-tile p-3">
                  <div className="text-[11px] text-slate-400">Nominal Spec</div>
                  <div className="font-mono text-sm font-semibold text-white tabular-nums mt-1">
                    {mrbReport.nominalMm.toFixed(3)} mm
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    ±{mrbReport.toleranceMm.toFixed(3)} mm
                  </div>
                </div>
                <div className="rounded-[2px] glass-tile p-3">
                  <div className="text-[11px] text-slate-400">Measured CMM</div>
                  <div className="font-mono text-sm font-semibold text-[#E85D3B] tabular-nums mt-1">
                    {mrbReport.measuredMm.toFixed(3)} mm
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {mrbReport.acceptableRange}
                  </div>
                </div>
                <div className="rounded-[2px] glass-tile p-3">
                  <div className="text-[11px] text-slate-400">Signed Delta</div>
                  <div
                    className={`font-mono text-sm font-semibold tabular-nums mt-1 ${
                      mrbReport.riskSeverity === 'CRITICAL'
                        ? 'text-[#EF4444]'
                        : mrbReport.riskSeverity === 'MEDIUM'
                        ? 'text-[#F59E0B]'
                        : 'text-[#10B981]'
                    }`}
                  >
                    {mrbReport.signedDeltaMm >= 0 ? '+' : ''}
                    {mrbReport.signedDeltaMm.toFixed(4)} mm
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    |Δ| = {mrbReport.absDeltaMm.toFixed(4)} mm
                  </div>
                </div>
                <div className="rounded-[2px] glass-tile p-3">
                  <div className="text-[11px] text-slate-400">Tol. Multiplier</div>
                  <div
                    className={`font-mono text-sm font-semibold tabular-nums mt-1 ${
                      mrbReport.toleranceMultiplier > 1.5
                        ? 'text-[#EF4444]'
                        : mrbReport.toleranceMultiplier > 1.0
                        ? 'text-[#F59E0B]'
                        : 'text-[#10B981]'
                    }`}
                  >
                    {mrbReport.toleranceMultiplier.toFixed(2)}×
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    SOP ceiling: 1.50×
                  </div>
                </div>
              </div>

              {/* Engineering Justification & Root Cause */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">Engineering Justification</span>
                  <span className="font-mono text-[11px] text-slate-400">
                    Root Cause: <span className="text-slate-200">{mrbReport.rootCauseCategory}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {mrbReport.engineeringJustification}
                </p>
                {mrbReport.aiEnhancement ? (
                  <div className="rounded-[2px] bg-[#14161A] border border-[#E85D3B]/45 p-3 text-xs text-zinc-200">
                    <span className="font-mono text-[11px] text-[#E85D3B] font-semibold block mb-1">
                      Cloud Deep-Thinking Engineering Advisory (gemini-4-hydrogen)
                    </span>
                    {mrbReport.aiEnhancement}
                  </div>
                ) : isLoadingConcessionAdvisory ? (
                  <div className="rounded-[2px] bg-[#14161A]/75 border border-white/10 px-3 py-2 text-xs text-zinc-400 flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E85D3B]" aria-hidden="true" />
                    <span>Fetching optional Cloud Deep-Thinking engineering advisory...</span>
                  </div>
                ) : null}
              </div>

              {/* Required Sign-offs & Action Checklist */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-800">
                <div>
                  <h4 className="text-xs font-semibold text-white mb-2">
                    Required MRB Approver Roles
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {mrbReport.requiredSignoffs.map((role) => (
                      <li key={role} className="flex items-start gap-2">
                        <span className="font-mono text-[#E85D3B]">→</span>
                        <span>{role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-white mb-2">
                    Mandatory Action Checklist
                  </h4>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {mrbReport.actionChecklist.map((step) => (
                      <li key={step} className="flex items-start gap-2">
                        <span className="font-mono text-[#10B981]">✓</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center flex-wrap gap-2 text-xs font-mono text-[#E85D3B]">
                <span className="text-slate-400 font-sans">Cited Specifications:</span>
                {mrbReport.citedClauses.map((c) => (
                  <span key={c}>{c}</span>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SUB-WORKFLOW 2: DO-178C / S1000D COMPLIANCE VERIFICATION AGENT */}
      {subTab === 'compliance' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Quick-Fill Scenarios & Controller Audit Parameters */}
          <div className="lg:col-span-5 space-y-5">
            <section className="rounded-[2px] glass-panel p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Verification Artifact Presets
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Audit flight control actuator software releases against RTCA DO-178C DAL-A and S1000D.
                </p>
              </div>
              <div className="space-y-2">
                {COMPLIANCE_SCENARIOS.map((sc) => {
                  const isActive = complianceForm.requirementId === sc.input.requirementId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setComplianceForm(sc.input);
                        executeCompliance(sc.input);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#E85D3B]/14 border-[#E85D3B]/70 text-white'
                          : 'glass-tile text-slate-300 hover:border-slate-500/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">
                          {sc.label}
                        </span>
                        <span className="font-mono text-[11px] text-[#E85D3B] whitespace-nowrap shrink-0">
                          {sc.summary}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-slate-400 mt-1 truncate">
                        {sc.input.requirementId} · MC/DC {sc.input.mcdcCoveragePct}% · WCET {sc.input.wcetMarginPct}%
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="rounded-[2px] glass-panel p-5">
              <h3 className="text-sm font-semibold text-white mb-4">
                Actuator Software Evidence Inputs
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  executeCompliance(complianceForm);
                }}
                className="space-y-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="comp-req-id"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Requirement ID
                    </label>
                    <input
                      id="comp-req-id"
                      type="text"
                      value={complianceForm.requirementId}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({ ...prev, requirementId: e.target.value }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comp-dal"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Assurance Level
                    </label>
                    <select
                      id="comp-dal"
                      value={complianceForm.dalLevel}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          dalLevel: e.target.value as 'DAL-A' | 'DAL-B',
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    >
                      <option value="DAL-A">DAL-A (Catastrophic / Flight-Critical)</option>
                      <option value="DAL-B">DAL-B (Hazardous)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="comp-dmc"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    S1000D Data Module Code (DMC)
                  </label>
                  <input
                    id="comp-dmc"
                    type="text"
                    value={complianceForm.s1000dDmc}
                    onChange={(e) =>
                      setComplianceForm((prev) => ({ ...prev, s1000dDmc: e.target.value }))
                    }
                    className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="comp-mcdc"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      MC/DC Coverage (%)
                    </label>
                    <input
                      id="comp-mcdc"
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={complianceForm.mcdcCoveragePct}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          mcdcCoveragePct: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comp-wcet"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      WCET Margin (%)
                    </label>
                    <input
                      id="comp-wcet"
                      type="number"
                      step="0.1"
                      value={complianceForm.wcetMarginPct}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          wcetMarginPct: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comp-watchdog"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Watchdog Timeout (ms)
                    </label>
                    <input
                      id="comp-watchdog"
                      type="number"
                      step="0.1"
                      value={complianceForm.watchdogTimeoutMs}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          watchdogTimeoutMs: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="comp-lock"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Dual-Fault Lock (ms)
                    </label>
                    <input
                      id="comp-lock"
                      type="number"
                      step="0.1"
                      value={complianceForm.dualFaultLockMs}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          dualFaultLockMs: Number(e.target.value),
                        }))
                      }
                      className="w-full rounded-md bg-[#090A0C] border border-white/12 px-3 py-2 text-xs font-mono tabular-nums text-slate-100 focus:outline-none focus:border-[#E85D3B]"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={complianceForm.usesDynamicMemoryPostInit}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          usesDynamicMemoryPostInit: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-600 bg-[#070707] accent-[#EF4444]"
                    />
                    <span>Uses dynamic heap allocation (malloc/calloc) post-initialization</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={complianceForm.hasBidirectionalTrace}
                      onChange={(e) =>
                        setComplianceForm((prev) => ({
                          ...prev,
                          hasBidirectionalTrace: e.target.checked,
                        }))
                      }
                      className="rounded border-slate-600 bg-[#070707] accent-[#10B981]"
                    />
                    <span>Bi-directional HLR ↔ LLR ↔ Code ↔ S1000D DMC trace verified</span>
                  </label>
                </div>

                {complianceError && (
                  <p role="alert" className="text-xs text-[#EF4444]">
                    {complianceError}
                  </p>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#F4F4F5] hover:bg-white text-[#09090B] font-semibold text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Run DO-178C / S1000D Audit</span>
                </button>
              </form>
            </section>
          </div>

          {/* Right Column: 4-Step Tool Trace & 6-Gate Compliance Verification Matrix */}
          <div className="lg:col-span-7 space-y-5">
            <ToolChainCard
              steps={complianceReport.toolTrace}
              totalMs={complianceReport.totalLatencyMs}
            />

            <section className="rounded-[2px] glass-panel p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-sm font-semibold text-white">
                      DO-178C / S1000D Certification Audit Report
                    </h3>
                    <span className="font-mono text-xs text-[#E85D3B]">
                      {complianceReport.auditId}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5 font-mono">
                    {complianceReport.requirementId} · {complianceReport.s1000dDmc}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopyJson(complianceReport, 'audit')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#070707] border border-slate-700 hover:border-slate-500 text-xs text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {copiedAudit ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                        <span>Copied JSON</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile(
                        `${complianceReport.auditId}-do178c-audit.json`,
                        complianceReport
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#F4F4F5] hover:bg-white text-xs text-[#09090B] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download Audit</span>
                  </button>
                </div>
              </div>

              <div
                className={`rounded-md border p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  complianceReport.verdict === 'DAL_A_BLOCKER'
                    ? 'bg-[#EF4444]/10 border-[#EF4444]/50 text-[#EF4444]'
                    : complianceReport.verdict === 'CONDITIONAL_GAPS'
                    ? 'bg-[#F59E0B]/10 border-[#F59E0B]/50 text-[#F59E0B]'
                    : 'bg-[#10B981]/10 border-[#10B981]/50 text-[#10B981]'
                }`}
              >
                <span className="text-xs sm:text-sm font-semibold">
                  {complianceReport.verdictLabel}
                </span>
                <span className="font-mono text-xs tabular-nums">
                  {complianceReport.passCount} PASS · {complianceReport.warningCount} WARN ·{' '}
                  {complianceReport.failCount} FAIL
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">
                {complianceReport.executiveSummary}
              </p>

              {complianceReport.aiReviewNote ? (
                <div className="rounded-[2px] bg-[#14161A] border border-[#E85D3B]/45 p-3 text-xs text-zinc-200">
                  <span className="font-mono text-[11px] text-[#E85D3B] font-semibold block mb-1">
                    Cloud DER Deep-Thinking Review (gemini-4-hydrogen)
                  </span>
                  {complianceReport.aiReviewNote}
                </div>
              ) : isLoadingComplianceAdvisory ? (
                <div className="rounded-[2px] bg-[#14161A]/75 border border-white/10 px-3 py-2 text-xs text-zinc-400 flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E85D3B]" aria-hidden="true" />
                  <span>Fetching optional Cloud DER Deep-Thinking review...</span>
                </div>
              ) : null}

              <div className="overflow-x-auto border border-white/10 rounded-[2px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A0B0E] border-b border-white/10 text-zinc-400">
                      <th className="py-2.5 px-3 font-medium">Clause</th>
                      <th className="py-2.5 px-3 font-medium">Objective</th>
                      <th className="py-2.5 px-3 font-medium">Measured vs Limit</th>
                      <th className="py-2.5 px-3 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {complianceReport.findings.map((finding) => (
                      <tr key={finding.checkId} className="hover:bg-slate-900/50">
                        <td className="py-2.5 px-3 font-mono text-[#E85D3B] whitespace-nowrap align-top">
                          {finding.clauseRef}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <div className="font-medium text-slate-100">{finding.requirement}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {finding.remediation}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums align-top whitespace-nowrap">
                          <div className="text-slate-100">{finding.measuredValue}</div>
                          <div className="text-[11px] text-slate-500">Req: {finding.threshold}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-right align-top whitespace-nowrap">
                          <span
                            className={
                              finding.status === 'PASS'
                                ? 'text-[#10B981]'
                                : finding.status === 'WARNING'
                                ? 'text-[#F59E0B]'
                                : 'text-[#EF4444]'
                            }
                          >
                            {finding.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
