import type {
  ConcessionInput,
  DispositionStatus,
  MrbDispositionReport,
  RiskSeverity,
  ToolTraceStep,
} from '../types/aerospec';

interface SpecLookupResult {
  specReference: string;
  specClause: string;
  canonicalNominalMm: number;
  canonicalToleranceMm: number;
  isPrimaryShaft: boolean;
  isChromePlating: boolean;
}

function toolLookupSpec(input: ConcessionInput): SpecLookupResult {
  const normalizedPart = input.partNumber.trim().toUpperCase();

  if (normalizedPart.includes('CHROME') || normalizedPart.includes('PLAT')) {
    return {
      specReference: 'ACT-780-SPEC §2.4 (Hard-Chrome Plating Thickness)',
      specClause: '[ACT-780-SPEC §2.4]',
      canonicalNominalMm: 0.05,
      canonicalToleranceMm: 0.005,
      isPrimaryShaft: false,
      isChromePlating: true,
    };
  }

  if (normalizedPart.includes('SHAFT') || normalizedPart.includes('ACT-780')) {
    return {
      specReference: 'ACT-780-SPEC §2.4 (Main Piston Shaft Outer Diameter)',
      specClause: '[ACT-780-SPEC §2.4]',
      canonicalNominalMm: 12.0,
      canonicalToleranceMm: 0.02,
      isPrimaryShaft: true,
      isChromePlating: false,
    };
  }

  return {
    specReference: 'ACT-780-SPEC §2.4 (General Actuator Dimensional Control)',
    specClause: '[ACT-780-SPEC §2.4]',
    canonicalNominalMm: input.nominalMm,
    canonicalToleranceMm: input.toleranceMm,
    isPrimaryShaft: false,
    isChromePlating: false,
  };
}

function inferRootCause(note: string, isChrome: boolean): string {
  const lower = note.toLowerCase();
  if (lower.includes('cnc') || lower.includes('turning') || lower.includes('grind')) {
    return 'CNC Turning / Tool Wear Drift';
  }
  if (lower.includes('seal')) {
    return 'Critical Sealing Surface Machining Out-of-Tolerance';
  }
  if (isChrome || lower.includes('chrome') || lower.includes('plat')) {
    return 'Electroplating Bath Thickness Variance';
  }
  if (lower.includes('thermal') || lower.includes('heat')) {
    return 'Thermal Treatment / Dimensional Growth';
  }
  return 'Manufacturing Process Variance (Pending 5-Why Verification)';
}

export function runConcessionTriageAgent(input: ConcessionInput): MrbDispositionReport {
  const nominal = Number(input.nominalMm);
  const tolerance = Math.abs(Number(input.toleranceMm));
  const measured = Number(input.measuredMm);

  if (!Number.isFinite(nominal) || !Number.isFinite(tolerance) || tolerance <= 0 || !Number.isFinite(measured)) {
    throw new Error('Nominal, positive bilateral tolerance, and measured values must be valid numbers.');
  }

  const spec = toolLookupSpec(input);

  // Step 2: Exact numeric deviation calculation
  const signedDeltaMm = Number((measured - nominal).toFixed(4));
  const absDeltaMm = Number(Math.abs(signedDeltaMm).toFixed(4));
  const toleranceMultiplier = Number((absDeltaMm / tolerance).toFixed(2));
  const lowerBound = (nominal - tolerance).toFixed(3);
  const upperBound = (nominal + tolerance).toFixed(3);
  const acceptableRange = `${lowerBound} mm – ${upperBound} mm`;

  const noteLower = input.defectNote.toLowerCase();
  const affectsPrimarySeal =
    (noteLower.includes('primary') && noteLower.includes('seal')) ||
    (noteLower.includes('seal land') && !noteLower.includes('non-sealing')) ||
    (noteLower.includes('hydraulic seal') && !noteLower.includes('non-sealing'));

  // Step 3: Evaluate QA-NCR-SOP-04 rules
  let dispositionStatus: DispositionStatus;
  let dispositionLabel: string;
  let riskSeverity: RiskSeverity;
  let engineeringJustification: string;
  let requiredSignoffs: string[];
  let actionChecklist: string[];
  const citedClauses: string[] = [spec.specClause, '[QA-NCR-SOP-04 §4.5]'];
  let sopStatus: 'passed' | 'warning' | 'critical' = 'passed';

  const isWithinTolerance = absDeltaMm <= tolerance + 1e-9;

  if (isWithinTolerance) {
    dispositionStatus = 'ACCEPT_WITHIN_SPEC';
    const isNearBound = toleranceMultiplier >= 0.75;
    dispositionLabel = isNearBound
      ? 'ACCEPT — WITHIN TOLERANCE (SPC MONITORING)'
      : 'ACCEPT — WITHIN DRAWING TOLERANCE';
    riskSeverity = 'LOW';
    sopStatus = 'passed';

    if (spec.isChromePlating) {
      citedClauses.push('[QA-NCR-SOP-04 §4.3]');
      engineeringJustification = `Measured hard-chrome plating thickness (${measured.toFixed(3)} mm) yields a delta of ${signedDeltaMm >= 0 ? '+' : ''}${signedDeltaMm.toFixed(4)} mm (${toleranceMultiplier.toFixed(2)}× tolerance band), remaining inside the qualified specification envelope (${acceptableRange}) per [ACT-780-SPEC §2.4]. Because thickness sits near the lower specification boundary, [QA-NCR-SOP-04 §4.3] mandates batch SPC trend logging without rejecting the part.`;
      requiredSignoffs = [
        'Manufacturing QA Inspector',
        'Surface Finish / Plating Process Engineer (SPC Review)',
      ];
      actionChecklist = [
        'Record coating thickness measurement in batch traveler & SPC control chart.',
        'Verify visual continuity and zero flaking/spalling under 10× inspection.',
        'Monitor plating bath current density prior to next production lot.',
        'Release part to standard EHA-780 assembly kitting.',
      ];
    } else {
      citedClauses.push('[QA-NCR-SOP-04 §4.1]');
      engineeringJustification = `Measured dimension (${measured.toFixed(3)} mm) deviates by ${signedDeltaMm >= 0 ? '+' : ''}${signedDeltaMm.toFixed(4)} mm (${toleranceMultiplier.toFixed(2)}× bilateral tolerance), remaining inside the approved drawing range (${acceptableRange}) per [ACT-780-SPEC §2.4]. No MRB concession is required.`;
      requiredSignoffs = ['Manufacturing QA Inspector'];
      actionChecklist = [
        'Log CMM dimensional verification report against batch traveler.',
        'Flag process trend in SPC dashboard if multiplier exceeds 0.75×.',
        'Release hardware for downstream sub-assembly.',
      ];
    }
  } else {
    const exceedsShaftCriticalLimit = spec.isPrimaryShaft && absDeltaMm > 0.03 + 1e-9;
    const exceedsPlatingScrapLimit = spec.isChromePlating && measured < 0.042;
    const exceedsMinorMultiplier = toleranceMultiplier > 1.5 + 1e-9;

    if (exceedsShaftCriticalLimit || exceedsPlatingScrapLimit || exceedsMinorMultiplier || affectsPrimarySeal) {
      dispositionStatus = 'CRITICAL_QUARANTINE_REWORK_OR_SCRAP';
      dispositionLabel = 'CRITICAL QUARANTINE — REWORK OR SCRAP (NO CONCESSION)';
      riskSeverity = 'CRITICAL';
      sopStatus = 'critical';
      citedClauses.push('[QA-NCR-SOP-04 §4.2]', '[ACT-780-SPEC §2.5]');

      const triggers: string[] = [];
      if (exceedsShaftCriticalLimit) {
        triggers.push(`shaft diameter deviation (±${absDeltaMm.toFixed(3)} mm) exceeds the ±0.030 mm hard scrap threshold`);
      }
      if (exceedsMinorMultiplier) {
        triggers.push(`tolerance multiplier (${toleranceMultiplier.toFixed(2)}×) exceeds the 1.50× minor deviation ceiling`);
      }
      if (affectsPrimarySeal) {
        triggers.push('defect impinges on the primary PTFE hydraulic seal land');
      }
      if (exceedsPlatingScrapLimit) {
        triggers.push(`chrome plating (${measured.toFixed(3)} mm) fell below the 0.042 mm strip-and-replate limit`);
      }

      engineeringJustification = `Measured value (${measured.toFixed(3)} mm vs nominal ${nominal.toFixed(3)} ±${tolerance.toFixed(3)} mm) results in a ${signedDeltaMm >= 0 ? '+' : ''}${signedDeltaMm.toFixed(4)} mm delta (${toleranceMultiplier.toFixed(2)}× bilateral tolerance). Rejection is mandatory because ${triggers.join('; ')}. Per [QA-NCR-SOP-04 §4.2] and [ACT-780-SPEC §2.5], dynamic seal integrity and helium leak tightness (< 1.0 × 10⁻⁶ scc/s) are compromised; automated concession is strictly prohibited.`;
      requiredSignoffs = [
        'MRB Chairperson',
        'Chief Actuation Stress Engineer',
        'Quality Assurance Manager',
        'Customer / Flight Safety Quality Representative',
      ];
      actionChecklist = [
        'Immediately tag hardware RED and transfer to bonded MRB Quarantine Cage.',
        'Halt CNC / plating batch and inspect 100% of adjacent parts from same setup.',
        'Evaluate precision cylindrical regrind rework feasibility vs immediate Scrap.',
        'Issue formal SCAR / Corrective Action Request before resuming production.',
      ];
    } else {
      // Between 1.0x and 1.5x tolerance, <= 0.03mm on shaft, and non-sealing feature
      dispositionStatus = 'MRB_CONCESSION_ELIGIBLE';
      dispositionLabel = 'MRB CONCESSION ELIGIBLE — LEVEL-2 STRESS REVIEW';
      riskSeverity = 'MEDIUM';
      sopStatus = 'warning';
      citedClauses.push('[QA-NCR-SOP-04 §4.1]');

      engineeringJustification = `Measured value (${measured.toFixed(3)} mm vs nominal ${nominal.toFixed(3)} ±${tolerance.toFixed(3)} mm) yields a delta of ${signedDeltaMm >= 0 ? '+' : ''}${signedDeltaMm.toFixed(4)} mm (${toleranceMultiplier.toFixed(2)}× bilateral tolerance). Because deviation remains ≤ 1.50× tolerance band, does not exceed ±0.030 mm on the primary piston shaft, and affects a non-sealing feature without impacting seal seating or fatigue life, the part qualifies for Material Review Board (MRB) Concession with mandatory Level-2 Stress Engineer sign-off per [QA-NCR-SOP-04 §4.1].`;
      requiredSignoffs = [
        'Level-2 Stress Engineer (Mandatory per §4.1)',
        'Actuation Design Authority',
        'Manufacturing Quality Assurance Lead',
      ];
      actionChecklist = [
        'Place part on Hold pending MRB Concession signature packet.',
        'Attach CMM inspection trace confirming primary seal land concentricity ≤ 0.010 mm TIR.',
        'Submit stress margin check verifying fatigue life across 3750 psi peak transient.',
        'Recalibrate CNC tool offset prior to next shift run.',
      ];
    }
  }

  const rootCauseCategory = inferRootCause(input.defectNote, spec.isChromePlating);
  const ncrSuffix = String(Math.abs(Math.round(measured * 10000) + input.partNumber.length * 137) % 9000 + 1000);
  const ncrId = `NCR-2026-${ncrSuffix}`;

  const toolTrace: ToolTraceStep[] = [
    {
      stepNumber: 1,
      toolName: 'tool_lookup_spec',
      argumentsSummary: `partNumber="${input.partNumber}", doc="ACT-780-SPEC"`,
      outputSummary: `Resolved ${spec.specReference} · Drawing nominal ${spec.canonicalNominalMm.toFixed(3)} mm ± ${spec.canonicalToleranceMm.toFixed(3)} mm`,
      status: 'passed',
      durationMs: 38,
    },
    {
      stepNumber: 2,
      toolName: 'tool_compute_deviation',
      argumentsSummary: `nominal=${nominal.toFixed(3)}, tol=±${tolerance.toFixed(3)}, measured=${measured.toFixed(3)}`,
      outputSummary: `Delta = ${signedDeltaMm >= 0 ? '+' : ''}${signedDeltaMm.toFixed(4)} mm · Band Multiplier = ${toleranceMultiplier.toFixed(2)}× · Bounds [${acceptableRange}]`,
      status: isWithinTolerance ? 'passed' : toleranceMultiplier > 1.5 ? 'critical' : 'warning',
      durationMs: 14,
    },
    {
      stepNumber: 3,
      toolName: 'tool_check_sop',
      argumentsSummary: `sop="QA-NCR-SOP-04", multiplier=${toleranceMultiplier.toFixed(2)}x, sealImpact=${affectsPrimarySeal}`,
      outputSummary: `Policy Verdict: ${dispositionLabel} · Risk: ${riskSeverity}`,
      status: sopStatus,
      durationMs: 62,
    },
    {
      stepNumber: 4,
      toolName: 'tool_generate_mrb_packet',
      argumentsSummary: `ncrId="${ncrId}", signoffs=${requiredSignoffs.length}, clauses=${citedClauses.length}`,
      outputSummary: `Compiled §4.5 compliant MRB Disposition Packet (${ncrId}) with ${actionChecklist.length} disposition actions`,
      status: sopStatus,
      durationMs: 49,
    },
  ];

  const totalLatencyMs = toolTrace.reduce((sum, s) => sum + s.durationMs, 0);

  return {
    ncrId,
    generatedAt: new Date().toISOString(),
    partNumber: input.partNumber.trim().toUpperCase(),
    specReference: spec.specReference,
    nominalMm: nominal,
    toleranceMm: tolerance,
    measuredMm: measured,
    signedDeltaMm,
    absDeltaMm,
    toleranceMultiplier,
    acceptableRange,
    dispositionStatus,
    dispositionLabel,
    riskSeverity,
    rootCauseCategory,
    engineeringJustification,
    requiredSignoffs,
    actionChecklist,
    citedClauses: Array.from(new Set(citedClauses)),
    toolTrace,
    totalLatencyMs,
  };
}
