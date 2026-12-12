import {
  Activity,
  BookOpen,
  CloudCog,
  Cpu,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { DeploymentMode, WorkspaceTab } from '../types/aerospec';

interface TopHeaderProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  deploymentMode: DeploymentMode;
  onChangeDeploymentMode: (mode: DeploymentMode) => void;
  docCount: number;
  clauseCount: number;
  auditCount: number;
}

const NAV_TABS: Array<{
  id: WorkspaceTab;
  label: string;
  shortLabel: string;
  icon: typeof Sparkles;
}> = [
  { id: 'copilot', label: 'Spec Copilot', shortLabel: 'Copilot', icon: Sparkles },
  { id: 'agents', label: 'Agentic Workflows', shortLabel: 'Agents', icon: Wrench },
  { id: 'kb', label: 'Knowledge Base', shortLabel: 'KB', icon: BookOpen },
  { id: 'observability', label: 'Observability & Audit', shortLabel: 'Audit', icon: Activity },
];

export function TopHeader({
  activeTab,
  onSelectTab,
  deploymentMode,
  onChangeDeploymentMode,
  docCount,
  clauseCount,
  auditCount,
}: TopHeaderProps) {
  return (
    <header className="glass-header sticky top-0 z-30">
      {/* Primary Top Console Bar */}
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Brand Identity */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-[2px] bg-[#14161A] border border-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#F4F4F5]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-base sm:text-lg font-semibold tracking-tight text-[#F4F4F5] whitespace-nowrap">
                AeroSpec-Guard{' '}
                <span className="font-mono text-[11px] text-[#E85D3B] font-medium tracking-wider">
                  [v2.4]
                </span>
              </h1>
            </div>
            <p className="text-xs text-zinc-400 truncate">
              Actuation BU — Hybrid RAG, Agentic Triage &amp; Export-Control Copilot
            </p>
          </div>
        </div>

        {/* Deployment Mode Toggle */}
        <div
          role="group"
          aria-label="LLM Deployment Routing Mode"
          className="flex items-center p-1 rounded-[2px] bg-[#0B0C0F]/90 border border-white/12 self-start lg:self-auto shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeDeploymentMode('AIR_GAPPED_LOCAL')}
            aria-pressed={deploymentMode === 'AIR_GAPPED_LOCAL'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              deploymentMode === 'AIR_GAPPED_LOCAL'
                ? 'bg-[#34D399]/16 text-[#34D399] border border-[#34D399]/45'
                : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">AIR-GAPPED ON-PREM (Ollama / Llama-3.3-70B Local)</span>
            <span className="sm:hidden">Air-Gapped Local</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeDeploymentMode('HYBRID_CLOUD')}
            aria-pressed={deploymentMode === 'HYBRID_CLOUD'}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              deploymentMode === 'HYBRID_CLOUD'
                ? 'shield-btn-tactical'
                : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
            }`}
          >
            <CloudCog className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">HYBRID CLOUD (With ITAR Auto-Block)</span>
            <span className="sm:hidden">Hybrid Cloud</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs + Live System Health Telemetry Ribbon */}
      <div className="border-t border-white/8 bg-[#08090B]/70">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <nav
            aria-label="Primary Workspace Navigation"
            className="flex items-center gap-1 overflow-x-auto py-1.5"
          >
            {NAV_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium rounded-[2px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[#F4F4F5] text-[#09090B] font-semibold'
                      : 'text-zinc-400 hover:text-[#F4F4F5] hover:bg-white/6'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          {/* Clean System Health Indicators */}
          <div className="hidden xl:flex items-center gap-4 text-[11px] font-mono tabular-nums tracking-wider uppercase text-zinc-500 py-1.5 shrink-0">
            <span className="text-zinc-400">
              Hybrid Index:{' '}
              <span className="text-[#F4F4F5] font-semibold">
                {docCount} Docs / {clauseCount} Clauses
              </span>
            </span>
            <span className="text-zinc-700" aria-hidden="true">
              |
            </span>
            <span className="text-zinc-400">
              Export Guardrail:{' '}
              <span className="text-[#34D399] font-semibold">ENFORCED</span>
            </span>
            <span className="text-zinc-700" aria-hidden="true">
              |
            </span>
            <span className="text-zinc-400">
              Audit Logger:{' '}
              <span className="text-[#E85D3B] font-semibold">ACTIVE ({auditCount})</span>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
