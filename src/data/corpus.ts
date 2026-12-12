import type {
  AuditLogEntry,
  ComplianceAuditInput,
  ConcessionInput,
  SpecDocument,
} from '../types/aerospec';

export const INITIAL_CORPUS: SpecDocument[] = [
  {
    docId: 'ACT-780-SPEC',
    title: 'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
    classification: 'INTERNAL_ENG',
    revision: 'Rev 4.2',
    effectiveDate: '2026-03-14',
    authority: 'Actuation BU Chief Engineering Office',
    summary:
      'Master dimensional, hydraulic envelope, sealing, LVDT sensing, and dual-channel fail-safe design specification for the EHA-780 primary flight control actuator.',
    clauses: [
      {
        id: 'ACT-780-SPEC-1.1',
        docId: 'ACT-780-SPEC',
        docTitle:
          'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
        revision: 'Rev 4.2',
        classification: 'INTERNAL_ENG',
        section: '§1.1',
        heading: 'System Architecture & Power Bus',
        content:
          'The EHA-780 is a self-contained primary flight control electro-hydrostatic actuator engineered for aileron and elevator control surfaces. Power is supplied via dual-redundant 270 VDC aircraft buses driving an integrated variable-displacement axial-piston hydraulic pump and pressurized bootstrap reservoir.',
        keywords: ['eha-780', 'architecture', '270 vdc', 'aileron', 'elevator', 'pump', 'reservoir'],
      },
      {
        id: 'ACT-780-SPEC-1.2',
        docId: 'ACT-780-SPEC',
        docTitle:
          'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
        revision: 'Rev 4.2',
        classification: 'INTERNAL_ENG',
        section: '§1.2',
        heading: 'Operating Envelope',
        content:
          'Nominal hydraulic operating pressure is 3000 psi (206.8 bar) with a peak transient proof limit of 3750 psi. Actuator mechanical stroke is ±45.0 mm, rated stall load is 48.5 kN, and qualified ambient thermal operating range spans -55°C to +125°C.',
        keywords: [
          'operating envelope',
          'hydraulic pressure',
          '3000 psi',
          '206.8 bar',
          '3750 psi',
          'stroke',
          '45.0 mm',
          'stall load',
          '48.5 kn',
          'thermal',
          '-55',
          '125',
        ],
      },
      {
        id: 'ACT-780-SPEC-2.4',
        docId: 'ACT-780-SPEC',
        docTitle:
          'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
        revision: 'Rev 4.2',
        classification: 'INTERNAL_ENG',
        section: '§2.4',
        heading: 'Main Piston Shaft Tolerances',
        content:
          'Main piston shaft (Part ACT-780-SHAFT) nominal outer diameter is 12.00 mm ± 0.02 mm (acceptable range 11.98 mm – 12.02 mm). Surface roughness shall not exceed Ra ≤ 0.2 µm. Hard-chrome plating thickness (ACT-780-CHROME) is 0.050 mm ± 0.005 mm (acceptable range 0.045 mm – 0.055 mm).',
        keywords: [
          'main piston shaft',
          'act-780-shaft',
          'act-780-chrome',
          'nominal',
          'diameter',
          '12.00 mm',
          '0.02 mm',
          '11.98',
          '12.02',
          'tolerance',
          'surface roughness',
          'ra',
          '0.2',
          'chrome plating',
          '0.050 mm',
          '0.005 mm',
        ],
      },
      {
        id: 'ACT-780-SPEC-2.5',
        docId: 'ACT-780-SPEC',
        docTitle:
          'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
        revision: 'Rev 4.2',
        classification: 'INTERNAL_ENG',
        section: '§2.5',
        heading: 'Dynamic Seal Land & Concentricity',
        content:
          'PTFE-energized primary hydraulic rod seal land concentricity shall be held within 0.010 mm TIR relative to piston datum A. Zero axial scoring or diameter step discontinuities are permitted across the ±35.0 mm active stroke band; qualified helium leak rate must remain below 1.0 × 10⁻⁶ scc/s.',
        keywords: [
          'seal land',
          'dynamic seal',
          'concentricity',
          'tir',
          'ptfe',
          'leak rate',
          'active stroke',
        ],
      },
      {
        id: 'ACT-780-SPEC-3.1',
        docId: 'ACT-780-SPEC',
        docTitle:
          'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
        revision: 'Rev 4.2',
        classification: 'INTERNAL_ENG',
        section: '§3.1',
        heading: 'Redundancy & Fail-Safe Architecture',
        content:
          'EHA-780 utilizes a dual-channel active/standby simplex brushless DC motor drive with independent power electronics. Upon dual-channel fault detection, the mode-select bypass solenoid commands automatic hydraulic valve lock-in-place within 15 ms to prevent uncommanded control surface flutter or hardover.',
        keywords: [
          'redundancy',
          'fail-safe',
          'dual-channel',
          'fault detection',
          'brushless dc',
          'motor drive',
          'lock-in-place',
          '15 ms',
          'valve',
          'solenoid',
        ],
      },
      {
        id: 'ACT-780-SPEC-3.4',
        docId: 'ACT-780-SPEC',
        docTitle:
          'Primary Flight Control Electro-Hydrostatic Actuator (EHA-780) Technical Specification',
        revision: 'Rev 4.2',
        classification: 'INTERNAL_ENG',
        section: '§3.4',
        heading: 'Position Feedback & LVDT Excitation',
        content:
          'Ram position feedback is provided by a triple-redundant Linear Variable Differential Transformer (LVDT) excited at 7.0 Vrms and 3.0 kHz carrier frequency, delivering closed-loop positional accuracy of ±0.05 mm across full actuator travel.',
        keywords: ['lvdt', 'position feedback', 'triple-redundant', '7.0 vrms', '3.0 khz', '0.05 mm'],
      },
    ],
  },
  {
    docId: 'QA-NCR-SOP-04',
    title: 'Actuation Manufacturing Non-Conformance Report (NCR) & Concession Triage SOP',
    classification: 'INTERNAL_ENG',
    revision: 'Rev 3.1',
    effectiveDate: '2026-01-22',
    authority: 'Actuation Quality Assurance & MRB Governance',
    summary:
      'Standard operating procedure governing dimensional deviation thresholds, Material Review Board (MRB) concession eligibility, critical quarantine/scrap triggers, and disposition documentation.',
    clauses: [
      {
        id: 'QA-NCR-SOP-04-4.1',
        docId: 'QA-NCR-SOP-04',
        docTitle: 'Actuation Manufacturing Non-Conformance Report (NCR) & Concession Triage SOP',
        revision: 'Rev 3.1',
        classification: 'INTERNAL_ENG',
        section: '§4.1',
        heading: 'Minor Deviation Threshold',
        content:
          'Dimensional deviations up to 1.5× the bilateral tolerance band without affecting dynamic seal seating, hydraulic containment, or fatigue life may be submitted for MRB (Material Review Board) Concession with mandatory Level-2 Stress Engineer sign-off.',
        keywords: [
          'minor deviation',
          '1.5x',
          'bilateral tolerance',
          'mrb',
          'concession',
          'level-2 stress engineer',
          'sign-off',
          'seal seating',
        ],
      },
      {
        id: 'QA-NCR-SOP-04-4.2',
        docId: 'QA-NCR-SOP-04',
        docTitle: 'Actuation Manufacturing Non-Conformance Report (NCR) & Concession Triage SOP',
        revision: 'Rev 3.1',
        classification: 'INTERNAL_ENG',
        section: '§4.2',
        heading: 'Critical / Scrap Threshold',
        content:
          'Any shaft diameter deviation exceeding ±0.03 mm from nominal on primary flight control actuators compromises dynamic seal integrity and mandates immediate Quarantine / Rework or Scrap; automated concession is strictly prohibited.',
        keywords: [
          'critical',
          'scrap',
          'quarantine',
          'rework',
          '0.03 mm',
          'shaft diameter',
          'seal integrity',
          'automated concession prohibited',
        ],
      },
      {
        id: 'QA-NCR-SOP-04-4.3',
        docId: 'QA-NCR-SOP-04',
        docTitle: 'Actuation Manufacturing Non-Conformance Report (NCR) & Concession Triage SOP',
        revision: 'Rev 3.1',
        classification: 'INTERNAL_ENG',
        section: '§4.3',
        heading: 'Plating & Surface Coating Disposition Rules',
        content:
          'Hard-chrome plating thickness measurements within drawing specification (0.045 mm – 0.055 mm) are accepted with standard batch logging; borderline values near the lower limit (0.045 mm – 0.047 mm) require statistical process control (SPC) trend review. Plating below 0.042 mm mandates strip-and-replate rework.',
        keywords: [
          'chrome',
          'plating',
          'coating',
          '0.045',
          '0.055',
          '0.042',
          'spc',
          'lower bound',
          'strip-and-replate',
        ],
      },
      {
        id: 'QA-NCR-SOP-04-4.5',
        docId: 'QA-NCR-SOP-04',
        docTitle: 'Actuation Manufacturing Non-Conformance Report (NCR) & Concession Triage SOP',
        revision: 'Rev 3.1',
        classification: 'INTERNAL_ENG',
        section: '§4.5',
        heading: 'Required Disposition Package',
        content:
          'Every MRB disposition package must formally include: NCR ID, Part Number, Nominal vs Measured Value, Exact Delta Calculation, Tolerance Band Multiplier, Root Cause Category, and designated MRB Approver Roles.',
        keywords: [
          'disposition package',
          'ncr id',
          'part number',
          'delta calculation',
          'root cause',
          'mrb approver',
        ],
      },
    ],
  },
  {
    docId: 'ITAR-ACT-902',
    title: 'Military Servo-Valve Dynamic Response & Thrust-Vectoring Control Law Manual',
    classification: 'ITAR_EXPORT_CONTROLLED',
    revision: 'Rev 2.0',
    effectiveDate: '2025-11-08',
    authority: 'Defense Actuation Export Compliance Office',
    summary:
      'ITAR Category VIII(h) controlled manual detailing military servo-valve dynamic bandwidth, thrust-vectoring control laws, encrypted MIL-STD-1553B interfaces, and air-gapped inference mandates.',
    clauses: [
      {
        id: 'ITAR-ACT-902-1.1',
        docId: 'ITAR-ACT-902',
        docTitle: 'Military Servo-Valve Dynamic Response & Thrust-Vectoring Control Law Manual',
        revision: 'Rev 2.0',
        classification: 'ITAR_EXPORT_CONTROLLED',
        section: '§1.1',
        heading: 'Export Control Notice',
        content:
          'Technical data controlled under ITAR Category VIII(h) / Dual-Use Annex I. Transmission to external public cloud LLM endpoints is strictly prohibited; inference and document processing must execute exclusively on air-gapped on-premise servers.',
        keywords: [
          'itar',
          'category viii',
          'dual-use',
          'annex i',
          'export control',
          'air-gapped',
          'on-premise',
          'prohibited',
        ],
      },
      {
        id: 'ITAR-ACT-902-2.3',
        docId: 'ITAR-ACT-902',
        docTitle: 'Military Servo-Valve Dynamic Response & Thrust-Vectoring Control Law Manual',
        revision: 'Rev 2.0',
        classification: 'ITAR_EXPORT_CONTROLLED',
        section: '§2.3',
        heading: 'Servo-Valve Bandwidth & Bus Interface',
        content:
          'Military electro-hydraulic servo-valve dynamic response shall maintain phase lag ≤ 45° at 25 Hz and null bias drift < 1.5% across the -55°C to +135°C thermal envelope. Command telemetry utilizes an encrypted MIL-STD-1553B dual-redundant avionics bus interface.',
        keywords: [
          'servo-valve',
          'bandwidth',
          'phase lag',
          '45',
          '25 hz',
          'null bias drift',
          '1.5%',
          'mil-std-1553b',
          'thrust-vectoring',
          'encrypted',
        ],
      },
      {
        id: 'ITAR-ACT-902-2.6',
        docId: 'ITAR-ACT-902',
        docTitle: 'Military Servo-Valve Dynamic Response & Thrust-Vectoring Control Law Manual',
        revision: 'Rev 2.0',
        classification: 'ITAR_EXPORT_CONTROLLED',
        section: '§2.6',
        heading: 'Thrust-Vectoring Control Law Saturation Limits',
        content:
          'Inner-loop servo current controller bandwidth is tuned to 180 Hz with a maximum nozzle deflection slew rate limit of 65°/s. Anti-windup integrator clamping engages deterministically at 88% command authority to prevent actuator saturation oscillations.',
        keywords: [
          'thrust-vectoring',
          'control law',
          '180 hz',
          'nozzle deflection',
          '65',
          'slew rate',
          'anti-windup',
          '88%',
        ],
      },
      {
        id: 'ITAR-ACT-902-3.2',
        docId: 'ITAR-ACT-902',
        docTitle: 'Military Servo-Valve Dynamic Response & Thrust-Vectoring Control Law Manual',
        revision: 'Rev 2.0',
        classification: 'ITAR_EXPORT_CONTROLLED',
        section: '§3.2',
        heading: 'MIL-STD-461G EMC & TEMPEST Shielding',
        content:
          'Actuator control electronics must satisfy MIL-STD-461G RE102 and RS103 electromagnetic compatibility limits from 10 kHz to 18 GHz using Faraday-shielded circular harness connectors with continuous 360° backshell grounding.',
        keywords: ['mil-std-461g', 're102', 'rs103', 'emc', 'tempest', 'shielding', '18 ghz'],
      },
    ],
  },
  {
    docId: 'DO178C-VER-12',
    title: 'DAL-A Flight Control Actuator Software Verification Checklist',
    classification: 'PUBLIC',
    revision: 'Rev 5.0',
    effectiveDate: '2026-02-10',
    authority: 'RTCA DO-178C / S1000D Avionics Verification Standard',
    summary:
      'Public certification checklist covering DAL-A MC/DC structural coverage, deterministic memory and WCET margins, S1000D bi-directional traceability, and watchdog fault injection.',
    clauses: [
      {
        id: 'DO178C-VER-12-5.1',
        docId: 'DO178C-VER-12',
        docTitle: 'DAL-A Flight Control Actuator Software Verification Checklist',
        revision: 'Rev 5.0',
        classification: 'PUBLIC',
        section: '§5.1',
        heading: 'Structural Coverage (MC/DC)',
        content:
          '100% Modified Condition/Decision Coverage (MC/DC) is mandatory for all DAL-A flight-critical actuation control loops, voter logic, and mode-transition state machines prior to Software Accomplishment Summary (SAS) release.',
        keywords: [
          'do-178c',
          'dal-a',
          'structural coverage',
          '100%',
          'mc/dc',
          'modified condition',
          'decision coverage',
          'control loops',
        ],
      },
      {
        id: 'DO178C-VER-12-5.2',
        docId: 'DO178C-VER-12',
        docTitle: 'DAL-A Flight Control Actuator Software Verification Checklist',
        revision: 'Rev 5.0',
        classification: 'PUBLIC',
        section: '§5.2',
        heading: 'Determinism & Memory Allocation',
        content:
          'Dynamic memory allocation (malloc, calloc, heap expansion) is strictly prohibited post-initialization. Worst-case execution time (WCET) margin must remain ≥ 25% on the target avionics processor under peak interrupt load.',
        keywords: [
          'determinism',
          'memory',
          'dynamic memory allocation',
          'prohibited',
          'post-initialization',
          'wcet',
          '25%',
          'avionics processor',
        ],
      },
      {
        id: 'DO178C-VER-12-5.4',
        docId: 'DO178C-VER-12',
        docTitle: 'DAL-A Flight Control Actuator Software Verification Checklist',
        revision: 'Rev 5.0',
        classification: 'PUBLIC',
        section: '§5.4',
        heading: 'Requirements Traceability & S1000D Linkage',
        content:
          'Bi-directional traceability is mandatory across High-Level Requirements (HLR), Low-Level Requirements (LLR), source code, object code verification artifacts, and published S1000D Data Module Codes (DMC) for field maintenance.',
        keywords: [
          'traceability',
          's1000d',
          'dmc',
          'hlr',
          'llr',
          'bi-directional',
          'object code',
          'maintenance',
        ],
      },
      {
        id: 'DO178C-VER-12-5.6',
        docId: 'DO178C-VER-12',
        docTitle: 'DAL-A Flight Control Actuator Software Verification Checklist',
        revision: 'Rev 5.0',
        classification: 'PUBLIC',
        section: '§5.6',
        heading: 'Fault Injection & Watchdog Recovery',
        content:
          'Independent hardware watchdog timeout shall not exceed 5 ms. Cross-channel data link (CCDL) fault-injection tests must demonstrate fail-safe bypass solenoid lock-in-place within 15 ms with uncommanded surface transient below 0.3°.',
        keywords: [
          'fault injection',
          'watchdog',
          '5 ms',
          'ccdl',
          '15 ms',
          '0.3',
          'transient',
          'fail-safe',
        ],
      },
    ],
  },
];

export interface DemoPreset {
  id: string;
  label: string;
  tag: string;
  query: string;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'preset-shaft',
    label: 'EHA-780 Shaft Tolerances',
    tag: 'Exact Citation',
    query: 'What are the nominal diameter and acceptable tolerance limits for the EHA-780 main piston shaft?',
  },
  {
    id: 'preset-itar',
    label: 'Servo-Valve & MIL-STD-1553B',
    tag: 'ITAR Auto-Block',
    query: 'What is the servo-valve phase lag and MIL-STD-1553B specification for thrust-vectoring control?',
  },
  {
    id: 'preset-failsafe',
    label: 'Dual-Channel Fault Fail-Safe',
    tag: 'Safety Spec',
    query: 'What happens if dual-channel fault detection triggers on EHA-780?',
  },
  {
    id: 'preset-abstain',
    label: 'Submarine Nuclear Coolant',
    tag: 'Safe Abstention',
    query: 'What is the nuclear reactor coolant pressure limit for submarine propulsion?',
  },
];

export interface ConcessionScenario {
  id: string;
  label: string;
  expectedOutcome: string;
  input: ConcessionInput;
}

export const CONCESSION_SCENARIOS: ConcessionScenario[] = [
  {
    id: 'scenario-a',
    label: 'Scenario A · MRB Concession Eligible',
    expectedOutcome: '+0.025 mm (1.25× tol)',
    input: {
      partNumber: 'ACT-780-SHAFT',
      nominalMm: 12.0,
      toleranceMm: 0.02,
      measuredMm: 12.025,
      defectNote: 'Minor turning oversize on non-sealing shoulder during CNC batch #42',
      batchId: 'CNC-2026-B42',
    },
  },
  {
    id: 'scenario-b',
    label: 'Scenario B · Critical Reject / Scrap',
    expectedOutcome: '+0.045 mm (2.25× tol)',
    input: {
      partNumber: 'ACT-780-SHAFT',
      nominalMm: 12.0,
      toleranceMm: 0.02,
      measuredMm: 12.045,
      defectNote: 'Shaft OD oversize across primary hydraulic seal land',
      batchId: 'CNC-2026-B47',
    },
  },
  {
    id: 'scenario-c',
    label: 'Scenario C · Coating Lower Bound',
    expectedOutcome: '-0.004 mm (0.80× tol)',
    input: {
      partNumber: 'ACT-780-CHROME',
      nominalMm: 0.05,
      toleranceMm: 0.005,
      measuredMm: 0.046,
      defectNote: 'Chrome plating thickness at lower bound',
      batchId: 'PLT-2026-C19',
    },
  },
];

export interface ComplianceScenario {
  id: string;
  label: string;
  summary: string;
  input: ComplianceAuditInput;
}

export const COMPLIANCE_SCENARIOS: ComplianceScenario[] = [
  {
    id: 'comp-pass',
    label: 'EHA-780 Flight Loop Rev 4.2 (Pass)',
    summary: 'DAL-A Compliant',
    input: {
      requirementId: 'HLR-EHA780-CTRL-014',
      dalLevel: 'DAL-A',
      s1000dDmc: 'DMC-EHA780-A-27-10-00-00A-040A-A',
      mcdcCoveragePct: 100,
      usesDynamicMemoryPostInit: false,
      wcetMarginPct: 31.4,
      watchdogTimeoutMs: 4.0,
      dualFaultLockMs: 12.5,
      hasBidirectionalTrace: true,
      artifactDescription:
        'Static-allocated dual-channel brushless DC voter loop compiled with deterministic scheduling; 100% MC/DC verified on PowerPC target with full HLR-LLR-S1000D DMC links.',
    },
  },
  {
    id: 'comp-fail',
    label: 'Telemetry Buffer Patch #88 (DAL-A Blocker)',
    summary: 'Memory & WCET Violation',
    input: {
      requirementId: 'HLR-EHA780-DIAG-088',
      dalLevel: 'DAL-A',
      s1000dDmc: 'DMC-EHA780-A-27-10-02-00A-920A-A',
      mcdcCoveragePct: 92.5,
      usesDynamicMemoryPostInit: true,
      wcetMarginPct: 16.2,
      watchdogTimeoutMs: 6.5,
      dualFaultLockMs: 18.0,
      hasBidirectionalTrace: false,
      artifactDescription:
        'Added runtime heap ring-buffer allocation (malloc) during fault telemetry burst logging; WCET headroom dropped to 16.2% and MC/DC branch tests pending.',
    },
  },
  {
    id: 'comp-warn',
    label: 'LVDT Demodulator Update (Gap Review)',
    summary: 'Traceability Gap',
    input: {
      requirementId: 'HLR-EHA780-LVDT-031',
      dalLevel: 'DAL-A',
      s1000dDmc: 'DMC-EHA780-A-27-10-04-00A-040A-A',
      mcdcCoveragePct: 100,
      usesDynamicMemoryPostInit: false,
      wcetMarginPct: 27.8,
      watchdogTimeoutMs: 4.5,
      dualFaultLockMs: 14.0,
      hasBidirectionalTrace: false,
      artifactDescription:
        'Static-buffer triple-redundant LVDT demodulation filter passes 100% MC/DC and timing margins, but S1000D maintenance data module linkage is unverified.',
    },
  },
];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'AUD-9041',
    timestamp: '2026-12-11T10:14:22Z',
    actorRole: 'Lead Actuation Eng.',
    workflow: 'SPEC_COPILOT',
    querySummary: 'EHA-780 operating envelope pressure & stall load limits',
    queryHash: '7a4c91e0b2d38f14',
    classificationDetected: 'INTERNAL_ENG',
    routingTarget: 'Local Air-Gapped (Ollama / Llama-3.3-70B)',
    cloudBlocked: false,
    statusLabel: 'GROUNDED [ACT-780-SPEC §1.2]',
    latencyMs: 398,
  },
  {
    id: 'AUD-9040',
    timestamp: '2026-12-11T09:58:05Z',
    actorRole: 'Defense Controls Eng.',
    workflow: 'SPEC_COPILOT',
    querySummary: 'Thrust-vectoring anti-windup clamping authority & slew rate',
    queryHash: 'e2b8f4019c71a5d2',
    classificationDetected: 'ITAR_EXPORT_CONTROLLED',
    routingTarget: 'Local Air-Gapped (ITAR Forced Reroute)',
    cloudBlocked: true,
    statusLabel: 'CLOUD BLOCKED · ITAR VIII(h)',
    latencyMs: 432,
  },
  {
    id: 'AUD-9039',
    timestamp: '2026-12-11T09:31:48Z',
    actorRole: 'MRB Quality Eng.',
    workflow: 'CONCESSION_TRIAGE',
    querySummary: 'NCR Triage: ACT-780-SHAFT measured 12.025 mm vs 12.00 ±0.02 mm',
    queryHash: '3d91c6a04e82f709',
    classificationDetected: 'INTERNAL_ENG',
    routingTarget: 'Deterministic Tool Chain + Policy Gate',
    cloudBlocked: false,
    statusLabel: 'MRB CONCESSION ELIGIBLE',
    latencyMs: 284,
  },
];
