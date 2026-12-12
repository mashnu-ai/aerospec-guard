import type {
  ComplianceAuditInput,
  ComplianceAuditReport,
  ComplianceFinding,
  ToolTraceStep,
} from '../types/aerospec';

export function runComplianceVerificationAgent(
  input: ComplianceAuditInput
): ComplianceAuditReport {
  const findings: ComplianceFinding[] = [];

  // Check 1: DO178C-VER-12 §5.1 — 100% MC/DC structural coverage for DAL-A
  const mcdcRequired = input.dalLevel === 'DAL-A' ? 100 : 95;
  const mcdcPass = input.mcdcCoveragePct >= mcdcRequired;
  findings.push({
    checkId: 'CHK-MCDC-5.1',
    clauseRef: '[DO178C-VER-12 §5.1]',
    requirement: `${input.dalLevel} Structural Coverage (MC/DC)`,
    measuredValue: `${input.mcdcCoveragePct.toFixed(1)}%`,
    threshold: `≥ ${mcdcRequired.toFixed(1)}% MC/DC`,
    status: mcdcPass ? 'PASS' : 'FAIL',
    remediation: mcdcPass
      ? 'MC/DC structural coverage meets RTCA DO-178C Table A-7 objective.'
      : `Add requirements-based boundary test vectors to close ${(mcdcRequired - input.mcdcCoveragePct).toFixed(1)}% uncovered condition/decision branches.`,
  });

  // Check 2: DO178C-VER-12 §5.2 — No dynamic memory allocation post-init
  const memPass = !input.usesDynamicMemoryPostInit;
  findings.push({
    checkId: 'CHK-MEM-5.2A',
    clauseRef: '[DO178C-VER-12 §5.2]',
    requirement: 'Deterministic Memory (No Post-Init Heap Allocation)',
    measuredValue: input.usesDynamicMemoryPostInit ? 'DYNAMIC HEAP DETECTED' : 'STATIC ONLY',
    threshold: 'Prohibited post-initialization',
    status: memPass ? 'PASS' : 'FAIL',
    remediation: memPass
      ? 'Static memory pools verified; zero heap fragmentation or nondeterministic allocation risk.'
      : 'Replace runtime malloc/calloc calls with statically bounded ring buffers allocated at boot initialization.',
  });

  // Check 3: DO178C-VER-12 §5.2 — WCET margin >= 25%
  const wcetPass = input.wcetMarginPct >= 25;
  findings.push({
    checkId: 'CHK-WCET-5.2B',
    clauseRef: '[DO178C-VER-12 §5.2]',
    requirement: 'Worst-Case Execution Time (WCET) Margin',
    measuredValue: `${input.wcetMarginPct.toFixed(1)}%`,
    threshold: '≥ 25.0% headroom',
    status: wcetPass ? 'PASS' : 'FAIL',
    remediation: wcetPass
      ? 'Target avionics processor execution headroom satisfies ≥ 25% safety margin.'
      : `Optimize inner control loop or offload non-critical diagnostics to recover at least ${(25 - input.wcetMarginPct).toFixed(1)}% CPU margin.`,
  });

  // Check 4: DO178C-VER-12 §5.6 — Watchdog timeout <= 5 ms
  const watchdogPass = input.watchdogTimeoutMs <= 5.0;
  findings.push({
    checkId: 'CHK-WDG-5.6A',
    clauseRef: '[DO178C-VER-12 §5.6]',
    requirement: 'Hardware Watchdog Timeout Limit',
    measuredValue: `${input.watchdogTimeoutMs.toFixed(1)} ms`,
    threshold: '≤ 5.0 ms',
    status: watchdogPass ? 'PASS' : 'FAIL',
    remediation: watchdogPass
      ? 'Independent watchdog window complies with rapid lane-fault containment.'
      : 'Tighten hardware watchdog timer register to ≤ 5.0 ms and verify kick cadence.',
  });

  // Check 5: ACT-780-SPEC §3.1 & DO178C-VER-12 §5.6 — Dual-channel fault lock-in-place <= 15 ms
  const lockPass = input.dualFaultLockMs <= 15.0;
  findings.push({
    checkId: 'CHK-LOCK-3.1',
    clauseRef: '[ACT-780-SPEC §3.1]',
    requirement: 'Dual-Channel Fault Valve Lock-in-Place Latency',
    measuredValue: `${input.dualFaultLockMs.toFixed(1)} ms`,
    threshold: '≤ 15.0 ms',
    status: lockPass ? 'PASS' : 'FAIL',
    remediation: lockPass
      ? 'Fail-safe bypass solenoid de-energization meets EHA-780 lock-in-place timing envelope.'
      : 'Reduce CCDL voter confirmation cycles so hydraulic lock-in-place completes within 15.0 ms.',
  });

  // Check 6: DO178C-VER-12 §5.4 — Bi-directional HLR-LLR-S1000D DMC traceability
  const validDmcFormat = /^DMC-[A-Z0-9-]+$/i.test(input.s1000dDmc.trim());
  const traceStatus: 'PASS' | 'WARNING' | 'FAIL' =
    input.hasBidirectionalTrace && validDmcFormat
      ? 'PASS'
      : input.hasBidirectionalTrace || validDmcFormat
      ? 'WARNING'
      : 'FAIL';

  findings.push({
    checkId: 'CHK-S1000D-5.4',
    clauseRef: '[DO178C-VER-12 §5.4]',
    requirement: 'Bi-Directional HLR/LLR & S1000D DMC Traceability',
    measuredValue: input.hasBidirectionalTrace
      ? `LINKED (${input.s1000dDmc.trim() || 'UNSPECIFIED'})`
      : 'UNVERIFIED LINKAGE',
    threshold: 'Complete HLR ↔ LLR ↔ Code ↔ S1000D DMC',
    status: traceStatus,
    remediation:
      traceStatus === 'PASS'
        ? 'Bi-directional requirement and S1000D technical publication links validated.'
        : 'Link requirement ID to approved S1000D Data Module Code (DMC) and regenerate Software Verification Results (SVR) matrix.',
  });

  const passCount = findings.filter((f) => f.status === 'PASS').length;
  const failCount = findings.filter((f) => f.status === 'FAIL').length;
  const warningCount = findings.filter((f) => f.status === 'WARNING').length;

  let verdict: ComplianceAuditReport['verdict'];
  let verdictLabel: string;
  if (failCount > 0) {
    verdict = 'DAL_A_BLOCKER';
    verdictLabel = `${input.dalLevel} CERTIFICATION BLOCKER (${failCount} FAILED)`;
  } else if (warningCount > 0) {
    verdict = 'CONDITIONAL_GAPS';
    verdictLabel = `CONDITIONAL — TRACEABILITY GAPS (${warningCount} WARNING)`;
  } else {
    verdict = 'CERTIFICATION_READY';
    verdictLabel = `${input.dalLevel} VERIFICATION PASSED — READY FOR SOI-3`;
  }

  const auditId = `VER-178C-${String((input.requirementId.length * 733 + Math.round(input.mcdcCoveragePct * 17)) % 9000 + 1000)}`;

  const toolTrace: ToolTraceStep[] = [
    {
      stepNumber: 1,
      toolName: 'tool_load_checklist',
      argumentsSummary: `standard="DO178C-VER-12", dal="${input.dalLevel}", ref="ACT-780-SPEC §3.1"`,
      outputSummary: 'Loaded 6 mandatory DAL-A software, determinism, fail-safe & S1000D gates',
      status: 'passed',
      durationMs: 31,
    },
    {
      stepNumber: 2,
      toolName: 'tool_verify_coverage_and_memory',
      argumentsSummary: `mcdc=${input.mcdcCoveragePct}%, dynamicMem=${input.usesDynamicMemoryPostInit}, wcetMargin=${input.wcetMarginPct}%`,
      outputSummary:
        mcdcPass && memPass && wcetPass
          ? 'Coverage, static memory & WCET margin passed §5.1 / §5.2'
          : 'Detected critical §5.1 / §5.2 compliance failure(s)',
      status: mcdcPass && memPass && wcetPass ? 'passed' : 'critical',
      durationMs: 44,
    },
    {
      stepNumber: 3,
      toolName: 'tool_verify_timing_and_traceability',
      argumentsSummary: `watchdog=${input.watchdogTimeoutMs}ms, lock=${input.dualFaultLockMs}ms, dmc="${input.s1000dDmc}"`,
      outputSummary:
        watchdogPass && lockPass && traceStatus === 'PASS'
          ? 'Watchdog, 15 ms lock-in-place & S1000D DMC verified'
          : `Timing/traceability check returned ${!watchdogPass || !lockPass ? 'FAIL' : 'WARNING'}`,
      status: !watchdogPass || !lockPass ? 'critical' : traceStatus === 'WARNING' ? 'warning' : 'passed',
      durationMs: 39,
    },
    {
      stepNumber: 4,
      toolName: 'tool_compile_certification_audit',
      argumentsSummary: `auditId="${auditId}", pass=${passCount}, fail=${failCount}, warn=${warningCount}`,
      outputSummary: `Compiled ${verdictLabel}`,
      status: failCount > 0 ? 'critical' : warningCount > 0 ? 'warning' : 'passed',
      durationMs: 42,
    },
  ];

  const executiveSummary =
    failCount > 0
      ? `Requirement ${input.requirementId} failed ${failCount} mandatory ${input.dalLevel} objective(s) against [DO178C-VER-12] and [ACT-780-SPEC §3.1]. Software Accomplishment Summary (SAS) release is blocked until all critical findings are remediated and re-verified.`
      : warningCount > 0
      ? `Requirement ${input.requirementId} passed all hard safety, memory, and timing gates (${passCount}/6 PASS) but requires S1000D bi-directional traceability closure per [DO178C-VER-12 §5.4] before Stage of Involvement (SOI-3) audit.`
      : `Requirement ${input.requirementId} satisfied all 6 ${input.dalLevel} verification objectives across [DO178C-VER-12 §5.1–§5.6] and [ACT-780-SPEC §3.1]. Cleared for SOI-3 compliance evidence archive.`;

  return {
    auditId,
    generatedAt: new Date().toISOString(),
    requirementId: input.requirementId.trim(),
    dalLevel: input.dalLevel,
    s1000dDmc: input.s1000dDmc.trim(),
    verdict,
    verdictLabel,
    passCount,
    failCount,
    warningCount,
    findings,
    toolTrace,
    totalLatencyMs: toolTrace.reduce((acc, s) => acc + s.durationMs, 0),
    executiveSummary,
  };
}
