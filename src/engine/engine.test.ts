import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPLIANCE_SCENARIOS,
  CONCESSION_SCENARIOS,
  DEMO_PRESETS,
  INITIAL_CORPUS,
} from '../data/corpus';
import { flattenClauses, retrieveHybridClauses, shouldAbstain } from './hybridRag';
import {
  computeQueryHash,
  evaluateExportGuardrail,
  exportAuditLogsToCsv,
  synthesizeLocalGroundedAnswer,
} from './guardrail';
import { runConcessionTriageAgent } from './triageAgent';
import { runComplianceVerificationAgent } from './complianceAgent';

test('pre-loaded corpus contains exactly 4 documents and 18 indexed clauses', () => {
  assert.equal(INITIAL_CORPUS.length, 4);
  assert.equal(flattenClauses(INITIAL_CORPUS).length, 18);
});

test('Hybrid RAG retrieves exact ACT-780-SPEC §2.4 clause for Preset 1', () => {
  const results = retrieveHybridClauses(DEMO_PRESETS[0].query, INITIAL_CORPUS, 4);
  assert.equal(shouldAbstain(results), false);
  assert.equal(results[0].clause.docId, 'ACT-780-SPEC');
  assert.equal(results[0].clause.section, '§2.4');
  assert.ok(results[0].combinedScore >= 0.45);
});

test('Hybrid RAG retrieves ITAR-ACT-902 §2.3 and triggers ITAR auto-block in Hybrid Cloud mode', () => {
  const query = DEMO_PRESETS[1].query;
  const results = retrieveHybridClauses(query, INITIAL_CORPUS, 4);
  assert.equal(shouldAbstain(results), false);
  assert.equal(results[0].clause.docId, 'ITAR-ACT-902');
  assert.equal(results[0].clause.section, '§2.3');

  const gate = evaluateExportGuardrail(query, results, 'HYBRID_CLOUD', false);
  assert.equal(gate.highestClassification, 'ITAR_EXPORT_CONTROLLED');
  assert.equal(gate.cloudBlocked, true);
  assert.equal(gate.useCloudApi, false);

  const synth = synthesizeLocalGroundedAnswer(query, results, false, true);
  assert.ok(synth.citations.includes('[ITAR-ACT-902 §2.3]'));
  assert.ok(synth.citations.includes('[ITAR-ACT-902 §1.1]'));
});

test('Hybrid RAG retrieves ACT-780-SPEC §3.1 for dual-channel fault detection preset', () => {
  const results = retrieveHybridClauses(DEMO_PRESETS[2].query, INITIAL_CORPUS, 4);
  assert.equal(shouldAbstain(results), false);
  assert.equal(results[0].clause.docId, 'ACT-780-SPEC');
  assert.equal(results[0].clause.section, '§3.1');
});

test('Hybrid RAG safely abstains on out-of-scope submarine nuclear coolant query', () => {
  const results = retrieveHybridClauses(DEMO_PRESETS[3].query, INITIAL_CORPUS, 4);
  assert.equal(shouldAbstain(results), true);
  const synth = synthesizeLocalGroundedAnswer(DEMO_PRESETS[3].query, results, true, false);
  assert.equal(synth.citations.length, 0);
  assert.match(synth.answer, /SAFE ABSTENTION/i);
});

test('Live-added custom technical specification snippet is immediately retrievable', () => {
  const augmented = [
    ...INITIAL_CORPUS,
    {
      docId: 'ACT-990-THERM',
      title: 'High-Altitude Thermal Relief Valve Addendum',
      classification: 'INTERNAL_ENG' as const,
      revision: 'Rev 1.0',
      effectiveDate: '2026-12-11',
      authority: 'Thermal Controls Lab',
      summary: 'Thermal relief cracking thresholds.',
      clauses: [
        {
          id: 'ACT-990-THERM-7.1',
          docId: 'ACT-990-THERM',
          docTitle: 'High-Altitude Thermal Relief Valve Addendum',
          revision: 'Rev 1.0',
          classification: 'INTERNAL_ENG' as const,
          section: '§7.1',
          heading: 'Thermal Relief Cracking Pressure',
          content:
            'The ACT-990 thermal relief cartridge cracks open at 4120 psi and reseats tightly above 3890 psi.',
          keywords: ['act-990', 'thermal relief', 'cracking', '4120 psi', '3890 psi'],
        },
      ],
    },
  ];
  const results = retrieveHybridClauses(
    'What is the ACT-990 thermal relief cartridge cracking pressure?',
    augmented,
    3
  );
  assert.equal(shouldAbstain(results), false);
  assert.equal(results[0].clause.docId, 'ACT-990-THERM');
  assert.equal(results[0].clause.section, '§7.1');
});

test('Concession Triage Agent evaluates Scenarios A, B, and C deterministically', () => {
  const reportA = runConcessionTriageAgent(CONCESSION_SCENARIOS[0].input);
  assert.equal(reportA.signedDeltaMm, 0.025);
  assert.equal(reportA.toleranceMultiplier, 1.25);
  assert.equal(reportA.dispositionStatus, 'MRB_CONCESSION_ELIGIBLE');
  assert.equal(reportA.riskSeverity, 'MEDIUM');
  assert.ok(reportA.citedClauses.includes('[QA-NCR-SOP-04 §4.1]'));

  const reportB = runConcessionTriageAgent(CONCESSION_SCENARIOS[1].input);
  assert.equal(reportB.signedDeltaMm, 0.045);
  assert.equal(reportB.toleranceMultiplier, 2.25);
  assert.equal(reportB.dispositionStatus, 'CRITICAL_QUARANTINE_REWORK_OR_SCRAP');
  assert.equal(reportB.riskSeverity, 'CRITICAL');
  assert.ok(reportB.citedClauses.includes('[QA-NCR-SOP-04 §4.2]'));

  const reportC = runConcessionTriageAgent(CONCESSION_SCENARIOS[2].input);
  assert.equal(reportC.signedDeltaMm, -0.004);
  assert.equal(reportC.toleranceMultiplier, 0.8);
  assert.equal(reportC.dispositionStatus, 'ACCEPT_WITHIN_SPEC');
  assert.equal(reportC.riskSeverity, 'LOW');
  assert.ok(reportC.citedClauses.includes('[QA-NCR-SOP-04 §4.3]'));
});

test('DO-178C / S1000D Compliance Agent distinguishes pass, blocker, and gap scenarios', () => {
  const passReport = runComplianceVerificationAgent(COMPLIANCE_SCENARIOS[0].input);
  assert.equal(passReport.verdict, 'CERTIFICATION_READY');
  assert.equal(passReport.passCount, 6);
  assert.equal(passReport.failCount, 0);

  const failReport = runComplianceVerificationAgent(COMPLIANCE_SCENARIOS[1].input);
  assert.equal(failReport.verdict, 'DAL_A_BLOCKER');
  assert.ok(failReport.failCount >= 4);

  const warnReport = runComplianceVerificationAgent(COMPLIANCE_SCENARIOS[2].input);
  assert.equal(warnReport.verdict, 'CONDITIONAL_GAPS');
  assert.equal(warnReport.warningCount, 1);
});

test('Query hash and audit CSV export are deterministic and properly escaped', () => {
  const h1 = computeQueryHash('EHA-780 shaft diameter');
  const h2 = computeQueryHash('EHA-780 shaft diameter');
  assert.equal(h1, h2);
  assert.equal(h1.length, 16);

  const csv = exportAuditLogsToCsv([
    {
      id: 'AUD-1',
      timestamp: '2026-12-11T10:00:00Z',
      actorRole: 'Engineer',
      workflow: 'SPEC_COPILOT',
      querySummary: 'Test, "quoted" query',
      queryHash: h1,
      classificationDetected: 'ITAR_EXPORT_CONTROLLED',
      routingTarget: 'Local',
      cloudBlocked: true,
      statusLabel: 'BLOCKED',
      latencyMs: 410,
    },
  ]);
  assert.match(csv, /"Test, ""quoted"" query"/);
});
