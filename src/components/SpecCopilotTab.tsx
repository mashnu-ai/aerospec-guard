import { Fragment, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  Cpu,
  FileSearch,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { DEMO_PRESETS } from '../data/corpus';
import type { CopilotResult, DeploymentMode } from '../types/aerospec';
import { ClassificationLabel } from './ClassificationLabel';

interface SpecCopilotTabProps {
  deploymentMode: DeploymentMode;
  deepThinking: boolean;
  onToggleDeepThinking: (enabled: boolean) => void;
  isRunning: boolean;
  result: CopilotResult | null;
  onRunQuery: (query: string) => void;
  onInspectDocument: (docId: string) => void;
}

function renderAnswerWithCitations(
  text: string,
  onInspectDocument: (docId: string) => void
) {
  const paragraphs = text.split(/\n\n+/);
  const citationRegex = /(\[[A-Z0-9-]+\s+§[0-9.]+\])/g;

  return paragraphs.map((para, pIdx) => {
    const parts = para.split(citationRegex);
    return (
      <p key={pIdx} className="text-sm leading-relaxed text-slate-200">
        {parts.map((part, idx) => {
          const match = part.match(/^\[([A-Z0-9-]+)\s+(§[0-9.]+)\]$/);
          if (match) {
            const docId = match[1];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onInspectDocument(docId)}
                title={`Inspect ${docId} in Knowledge Base`}
                className="inline-flex items-center font-mono text-xs font-semibold text-[#E85D3B] hover:text-white underline decoration-[#E85D3B]/40 underline-offset-2 mx-0.5 cursor-pointer"
              >
                {part}
              </button>
            );
          }
          return <Fragment key={idx}>{part}</Fragment>;
        })}
      </p>
    );
  });
}

export function SpecCopilotTab({
  deploymentMode,
  deepThinking,
  onToggleDeepThinking,
  isRunning,
  result,
  onRunQuery,
  onInspectDocument,
}: SpecCopilotTabProps) {
  const [queryInput, setQueryInput] = useState(
    result?.query ?? DEMO_PRESETS[0].query
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim()) {
      setValidationError('Enter an aerospace specification query or choose a demo preset below.');
      return;
    }
    setValidationError(null);
    onRunQuery(queryInput.trim());
  };

  const handlePresetClick = (presetQuery: string) => {
    setQueryInput(presetQuery);
    setValidationError(null);
    onRunQuery(presetQuery);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left / Main Column: Query Console, Security Alerts, Grounded Answer & Hybrid Retrieval */}
      <div className="lg:col-span-8 space-y-6">
        {/* Query Form Surface */}
        <section
          aria-labelledby="copilot-query-heading"
          className="rounded-[2px] glass-panel p-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
            <div>
              <h2
                id="copilot-query-heading"
                className="text-base font-semibold tracking-tight text-[#F4F4F5]"
              >
                Spec Copilot — Hybrid RAG &amp; Export-Control Router
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                BM25 lexical scoring (0.55) + semantic concept matching (0.45) with mandatory clause citations.
              </p>
            </div>

            {/* Optional High-Thinking Mode Toggle for Hybrid Cloud */}
            <button
              type="button"
              onClick={() => onToggleDeepThinking(!deepThinking)}
              disabled={deploymentMode === 'AIR_GAPPED_LOCAL'}
              aria-pressed={deepThinking}
              title={
                deploymentMode === 'AIR_GAPPED_LOCAL'
                  ? 'Switch to Hybrid Cloud mode to toggle cloud Deep Thinking synthesis'
                  : 'Use Gemini 4 Hydrogen with ThinkingLevel.HIGH for complex cross-clause synthesis'
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                deploymentMode === 'AIR_GAPPED_LOCAL'
                  ? 'bg-zinc-900/60 border-white/8 text-zinc-500 cursor-not-allowed'
                  : deepThinking
                  ? 'bg-[#E85D3B]/18 border-[#E85D3B]/55 text-[#F4F4F5] cursor-pointer'
                  : 'bg-[#0B0C0F] border-white/12 text-zinc-300 hover:border-white/30 cursor-pointer'
              }`}
            >
              <Brain className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Deep Thinking: {deploymentMode === 'AIR_GAPPED_LOCAL' ? 'Local Only' : deepThinking ? 'HIGH' : 'Standard'}
              </span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="spec-query-input" className="sr-only">
                Aerospace Actuation Engineering Query
              </label>
              <textarea
                id="spec-query-input"
                rows={2}
                value={queryInput}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Ask about EHA-780 shaft tolerances, dual-channel fault lock-in-place, ITAR servo-valve limits, or DO-178C MC/DC..."
                className="w-full rounded-[2px] bg-[#090A0C]/90 border border-white/12 px-3.5 py-2.5 text-sm text-[#F4F4F5] placeholder:text-zinc-500 focus:outline-none focus:border-[#E85D3B] transition-colors resize-none"
              />
              {validationError && (
                <p role="alert" className="text-xs text-[#EF4444] mt-1.5">
                  {validationError}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="text-xs font-mono text-zinc-400">
                Active Route:{' '}
                <span
                  className={
                    deploymentMode === 'AIR_GAPPED_LOCAL'
                      ? 'text-[#34D399] font-medium'
                      : 'text-[#F4F4F5] font-medium'
                  }
                >
                  {deploymentMode === 'AIR_GAPPED_LOCAL'
                    ? 'On-Prem Ollama / Llama-3.3-70B'
                    : deepThinking
                    ? 'Hybrid Cloud · Gemini 4 Hydrogen (High Thinking) + ITAR Gate'
                    : 'Hybrid Cloud · Gemini 3.5 Flash Lite + ITAR Gate'}
                </span>
              </div>

              <button
                type="submit"
                disabled={isRunning}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[2px] bg-[#F4F4F5] hover:bg-white disabled:opacity-60 text-[#09090B] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isRunning ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Running Policy &amp; RAG Pipeline...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" aria-hidden="true" />
                    <span>Run Grounded Query</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* 4 One-Click Interview Demo Presets */}
          <div className="mt-4 pt-4 border-t border-white/10">
            <p className="text-[11px] font-mono uppercase tracking-widest text-zinc-400 mb-2.5">
              [One-Click Demo Scenarios]
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_PRESETS.map((preset) => {
                const isSelected = result?.query === preset.query;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isRunning}
                    onClick={() => handlePresetClick(preset.query)}
                    className={`text-left px-3 py-2.5 rounded-[2px] border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E85D3B]/14 border-[#E85D3B]/70 text-white'
                        : 'glass-tile text-zinc-300 hover:border-white/25 hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                        {preset.label}
                      </span>
                      <span className="text-[11px] font-mono text-[#E85D3B] whitespace-nowrap shrink-0">
                        [{preset.tag}]
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 line-clamp-1">
                      {preset.query}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security Intercept Banner when ITAR Auto-Block Fires */}
        {result && result.cloudBlocked && (
          <section
            role="status"
            aria-label="ITAR Security Intercept Notice"
            className="rounded-[2px] backdrop-blur-md bg-[#240B0C]/82 border border-[#EF4444]/60 p-4 space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2 text-[#EF4444] font-semibold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>ITAR EXPORT-CONTROL INTERCEPT — CLOUD API BLOCKED</span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-[#34D399]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>REROUTED TO AIR-GAPPED LOCAL OLLAMA</span>
              </span>
            </div>
            <p className="text-xs text-zinc-200 leading-relaxed">
              {result.blockReason}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-zinc-400 pt-1 border-t border-[#EF4444]/25">
              <span>Regulation: ITAR Category VIII(h) / Dual-Use Annex I</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#34D399]">External Egress: 0 Bytes</span>
              <span aria-hidden="true">·</span>
              <span>Query Hash: {result.queryHash}</span>
            </div>
          </section>
        )}

        {/* Safe Abstention Banner */}
        {result && result.abstained && (
          <section
            role="status"
            aria-label="Safe Abstention Triggered"
            className="rounded-[2px] backdrop-blur-md bg-[#221709]/82 border border-[#F59E0B]/55 p-4 space-y-2"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-[#F59E0B] font-semibold text-sm">
                <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>SAFE ABSTENTION — OUT-OF-SCOPE QUERY DETECTED</span>
              </div>
              <span className="font-mono text-xs text-[#F59E0B] tabular-nums">
                Hallucination Guard: ENGAGED
              </span>
            </div>
            <p className="text-xs text-zinc-200 leading-relaxed">
              {result.abstentionReason}
            </p>
          </section>
        )}

        {/* Synthesized Grounded Response */}
        {result && (
          <section
            aria-labelledby="grounded-answer-heading"
            className="rounded-[2px] glass-panel p-5 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3
                  id="grounded-answer-heading"
                  className="text-sm font-semibold text-white"
                >
                  Grounded Engineering Response
                </h3>
                <ClassificationLabel classification={result.highestClassification} compact />
              </div>

              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-400">
                <span>
                  Confidence:{' '}
                  <strong
                    className={
                      result.abstained
                        ? 'text-[#F59E0B]'
                        : result.confidence >= 80
                        ? 'text-[#10B981]'
                        : 'text-slate-200'
                    }
                  >
                    {result.confidence}%
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{result.totalLatencyMs} ms</span>
              </div>
            </div>

            {result.upstreamNotice && (
              <div className="rounded-md bg-[#111827] border border-[#F59E0B]/40 px-3 py-2 text-xs text-[#F59E0B]">
                {result.upstreamNotice}
              </div>
            )}

            <div className="space-y-3">
              {renderAnswerWithCitations(result.answer, onInspectDocument)}
            </div>

            {/* Verified Citations & Routing Footer */}
            <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
              <div className="flex items-center flex-wrap gap-2">
                <span className="text-zinc-400 font-medium">Verified Citations:</span>
                {result.citations.length > 0 ? (
                  result.citations.map((cit) => {
                    const docId = cit.replace(/[\[\]]/g, '').split(/\s+/)[0];
                    return (
                      <button
                        key={cit}
                        type="button"
                        onClick={() => onInspectDocument(docId)}
                        className="font-mono text-xs text-[#E85D3B] hover:text-white underline underline-offset-2 cursor-pointer"
                      >
                        {cit}
                      </button>
                    );
                  })
                ) : (
                  <span className="font-mono text-zinc-500">None (Abstained)</span>
                )}
              </div>

              <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400 tabular-nums">
                <Cpu className="w-3.5 h-3.5 text-[#E85D3B] shrink-0" aria-hidden="true" />
                <span>{result.engineUsed}</span>
                <span aria-hidden="true">·</span>
                <span>${result.estimatedCostUsd.toFixed(5)}</span>
              </div>
            </div>
          </section>
        )}

        {/* Top-K Hybrid Retrieved Clauses Breakdown */}
        {result && (
          <section
            aria-labelledby="retrieved-clauses-heading"
            className="rounded-[2px] glass-panel p-5"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-[#E85D3B]" aria-hidden="true" />
                <h3
                  id="retrieved-clauses-heading"
                  className="text-sm font-semibold text-[#F4F4F5]"
                >
                  Hybrid Retrieval Evidence (Top-{result.retrieved.length} Clauses)
                </h3>
              </div>
              <span className="text-xs font-mono text-zinc-400">
                Score = 0.55×BM25 + 0.45×Semantic · Threshold ≥ 0.240
              </span>
            </div>

            <div className="divide-y divide-white/10">
              {result.retrieved.map((item, idx) => {
                const passesThreshold = item.combinedScore >= 0.24;
                return (
                  <article key={item.clause.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-xs text-zinc-500 tabular-nums">
                          #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => onInspectDocument(item.clause.docId)}
                          className="font-mono text-xs font-semibold text-[#E85D3B] hover:text-white cursor-pointer"
                        >
                          [{item.clause.docId} {item.clause.section}]
                        </button>
                        <span className="text-xs font-semibold text-[#F4F4F5]">
                          {item.clause.heading}
                        </span>
                        <ClassificationLabel
                          classification={item.clause.classification}
                          compact
                        />
                      </div>

                      <div className="flex items-center gap-3 font-mono text-xs tabular-nums shrink-0">
                        <span className="text-zinc-400">
                          BM25: <span className="text-zinc-200">{item.bm25Score.toFixed(3)}</span>
                        </span>
                        <span className="text-zinc-400">
                          Sem: <span className="text-zinc-200">{item.semanticScore.toFixed(3)}</span>
                        </span>
                        <span
                          className={`font-semibold ${
                            passesThreshold ? 'text-[#E85D3B]' : 'text-zinc-500'
                          }`}
                        >
                          Comb: {item.combinedScore.toFixed(3)}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-300 leading-relaxed mt-2">
                      {item.clause.content}
                    </p>

                    {item.matchedTerms.length > 0 && (
                      <div className="mt-2 text-[11px] font-mono text-zinc-500">
                        Lexical Hits: {item.matchedTerms.slice(0, 8).join(' · ')}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Right Column: Live Guardrail & Execution Trace Visualizer */}
      <aside
        aria-labelledby="execution-trace-heading"
        className="lg:col-span-4 space-y-5"
      >
        <section className="rounded-[2px] glass-panel p-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <h3
              id="execution-trace-heading"
              className="text-sm font-semibold text-[#F4F4F5]"
            >
              Guardrail &amp; Execution Trace
            </h3>
            {result && (
              <span className="font-mono text-xs text-[#E85D3B] tabular-nums">
                {result.totalLatencyMs} ms total
              </span>
            )}
          </div>

          {result ? (
            <ol className="mt-4 space-y-3">
              {result.trace.map((step) => {
                const colorClass =
                  step.status === 'blocked'
                    ? 'text-[#EF4444] border-[#EF4444]/45 bg-[#EF4444]/10'
                    : step.status === 'abstained' || step.status === 'warning'
                    ? 'text-[#F59E0B] border-[#F59E0B]/45 bg-[#F59E0B]/10'
                    : 'text-[#34D399] glass-tile';

                return (
                  <li
                    key={step.id}
                    className={`rounded-[2px] border p-3 transition-colors ${colorClass}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {step.status === 'blocked' ? (
                          <ShieldAlert className="w-4 h-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
                        ) : step.status === 'abstained' || step.status === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#34D399]" aria-hidden="true" />
                        )}
                        <span className="text-xs font-semibold text-[#F4F4F5] truncate">
                          {step.stepNumber}. {step.label}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-zinc-400 tabular-nums shrink-0">
                        {step.durationMs} ms
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-300 mt-1.5 leading-relaxed">
                      {step.detail}
                    </p>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-xs text-zinc-400 mt-4">
              Submit a query to inspect the 5-stage retrieval and ITAR export-control trace.
            </p>
          )}
        </section>

        {/* Active Security & Routing Posture Summary */}
        {result && (
          <section className="rounded-[2px] glass-panel p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Active Routing &amp; Compliance Posture
            </h3>
            <dl className="divide-y divide-white/10 text-xs">
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-zinc-400">Highest Classification</dt>
                <dd>
                  <ClassificationLabel classification={result.highestClassification} compact />
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-zinc-400">Cloud Egress Gate</dt>
                <dd
                  className={`font-mono font-semibold ${
                    result.cloudBlocked
                      ? 'text-[#EF4444]'
                      : result.routingTarget.includes('Local') || result.abstained
                      ? 'text-[#34D399]'
                      : 'text-[#F4F4F5]'
                  }`}
                >
                  {result.cloudBlocked
                    ? 'BLOCKED (0 B SENT)'
                    : result.routingTarget.includes('Local') || result.abstained
                    ? 'AIR-GAPPED (0 B SENT)'
                    : 'PERMITTED (NON-ITAR)'}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-zinc-400 shrink-0">Routing Target</dt>
                <dd className="font-mono text-zinc-200 text-right">
                  {result.routingTarget}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-zinc-400">Audit Query Hash</dt>
                <dd className="font-mono text-[#E85D3B] tabular-nums">{result.queryHash}</dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-2">
                <dt className="text-zinc-400">Est. Token Footprint</dt>
                <dd className="font-mono text-zinc-200 tabular-nums">
                  {result.estimatedTokens} tok
                </dd>
              </div>
            </dl>

            <div className="pt-2 border-t border-white/10 text-[11px] text-zinc-400 flex items-center gap-1.5">
              <ArrowRight className="w-3.5 h-3.5 text-[#E85D3B] shrink-0" aria-hidden="true" />
              <span>Every query automatically appends to the immutable Audit Log in Tab 4.</span>
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
