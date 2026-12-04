// The weekly lane report: a lost declared criterion fails, a miss that was
// already a miss does not.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  candidateOnlyCases, classifyTool, renderReport, reportFromSnapshots, rowsFromCogniumExport,
  standingMisses, unclassifiedCases,
} from '../comparison/gaps.mjs';
import { diffTool } from '../comparison/diff.mjs';

const row = (id, mode, expected, matched, findings = []) => ({
  id,
  mode,
  status: 'ok',
  expected_criteria: expected,
  matched_expected_criteria: matched,
  automated_findings: findings.length,
  findings,
});

const snapshot = (cases) => ({
  corpus: { revision: 'abc', manifest_sha256: 'sha256:aa' },
  tool_order: ['cognium'],
  tools: { cognium: { label: 'Cognium Conformis', cases } },
});

test('a known defect that loses a declared criterion is a regression, and one that never matched is not', () => {
  const before = [
    row('patterns-accordion', 'tp', ['4.1.2', '1.3.1'], ['4.1.2'], [{ rule: 'AX-05/4.1.2', criteria: ['4.1.2'] }]),
    row('patterns-alert', 'tp', ['4.1.3'], []),
    row('keyboard-safe_native_button', 'safe', ['4.1.2'], []),
  ];
  const after = [
    row('patterns-accordion', 'tp', ['4.1.2', '1.3.1'], [], [{ rule: 'AX-10/2.1.1', criteria: ['2.1.1'] }]),
    row('patterns-alert', 'tp', ['4.1.3'], []),
    row('keyboard-safe_native_button', 'safe', ['4.1.2'], []),
  ];
  const classified = classifyTool(diffTool(before, after));
  assert.deepEqual(classified.regressions.map((item) => item.id), ['patterns-accordion']);
  assert.deepEqual(classified.falsePositives, []);
  const standing = standingMisses(after);
  assert.equal(standing.completeMisses, 2);
  assert.deepEqual(standing.criteria.find(([criterion]) => criterion === '4.1.3')[1], ['patterns-alert']);
});

test('a corrected control that gains a declared criterion is a false positive', () => {
  const before = [row('color-safe_status', 'safe', ['1.4.1'], [])];
  const after = [row('color-safe_status', 'safe', ['1.4.1'], ['1.4.1'], [{ rule: 'AX-38/1.4.1', criteria: ['1.4.1'] }])];
  const classified = classifyTool(diffTool(before, after));
  assert.deepEqual(classified.falsePositives.map((item) => item.id), ['color-safe_status']);
  assert.equal(standingMisses(after).completeMisses, 0);
});

test('a Conformis export is scored on the baseline case list', () => {
  const baseline = snapshot([
    row('patterns-accordion', 'tp', ['4.1.2', '1.3.1'], ['4.1.2']),
    row('static-input_purpose_missing', 'tp', ['1.3.5'], []),
  ]);
  const exported = {
    cases: [
      { id: 'patterns-accordion', found_criteria: ['2.1.1'], automated_findings: 1, findings: [{ rule: 'AX-10/2.1.1', criteria: ['2.1.1'] }] },
      { id: 'static-input_purpose_missing', found_criteria: ['1.3.5'], automated_findings: 1, findings: [{ rule: 'AX-14/1.3.5-missing', criteria: ['1.3.5'] }] },
    ],
  };
  const report = reportFromSnapshots(baseline, null, { cogniumExport: exported });
  assert.equal(report.fail, true);
  assert.deepEqual(report.tools[0].regressions.map((item) => item.id), ['patterns-accordion']);
  const text = renderReport(report);
  assert.match(text, /patterns-accordion/);
  assert.match(text, /Result: regression/);
  const rows = rowsFromCogniumExport(exported, baseline.tools.cognium.cases);
  assert.deepEqual(rows[1].matched_expected_criteria, ['1.3.5']);
});

test('an unchanged snapshot does not fail', () => {
  const cases = [row('patterns-alert', 'tp', ['4.1.3'], [])];
  const report = reportFromSnapshots(snapshot(cases), snapshot(cases));
  assert.equal(report.fail, false);
  assert.match(renderReport(report), /no regression/);
});

// --- the two things the report may not claim when it checked nothing ---------

const exported = (id, found, extra = {}) => ({
  id,
  found_criteria: found,
  automated_findings: found.length,
  findings: found.map((criterion) => ({ rule: `AX-00/${criterion}`, criteria: [criterion] })),
  ...extra,
});

test('a row with no `mode` is unclassified: the rows reclassifiedCases skips are the rows the report must name', () => {
  const baselineCases = [
    row('case-tp', 'tp', ['1.1.1'], ['1.1.1']),
    row('case-moved', 'tp', ['1.4.3'], []),
  ];
  const scan = [exported('case-tp', ['1.1.1']), exported('case-moved', ['1.4.3'])];
  assert.deepEqual(unclassifiedCases({ cases: scan }, baselineCases), ['case-tp', 'case-moved']);
  // a classified row is checked, and is not reported as unchecked
  scan[0] = { ...scan[0], mode: 'tp', declared_criteria: ['1.1.1'] };
  assert.deepEqual(unclassifiedCases({ cases: scan }, baselineCases), ['case-moved']);
  // a baseline case the export has no row for is an error, not an unchecked case
  assert.deepEqual(unclassifiedCases({ cases: [scan[0]] }, baselineCases), []);
});

test('an unchecked report is not byte-identical to a checked and clean one', () => {
  const cases = [row('case-tp', 'tp', ['1.1.1'], ['1.1.1'], [{ rule: 'AX-00/1.1.1', criteria: ['1.1.1'] }])];
  const scan = exported('case-tp', ['1.1.1']);
  const unchecked = reportFromSnapshots(snapshot(cases), null, { cogniumExport: { cases: [scan] } });
  const checked = reportFromSnapshots(snapshot(cases), null, {
    cogniumExport: { cases: [{ ...scan, mode: 'tp', declared_criteria: ['1.1.1'] }] },
  });
  // Same scan, same metrics, same exit code. Only the claim differs — which is the point.
  assert.equal(unchecked.fail, checked.fail);
  assert.deepEqual(unchecked.tools[0].candidate, checked.tools[0].candidate);
  const uncheckedText = renderReport(unchecked);
  const checkedText = renderReport(checked);
  assert.notEqual(uncheckedText, checkedText);
  assert.match(uncheckedText, /### Reclassified by the corpus since the baseline \(not checked\)/);
  assert.match(uncheckedText, /Not checked: case-tp/);
  assert.doesNotMatch(uncheckedText, /classify every scored case the same way/);
  // the checked and clean report keeps exactly the wording it had before
  assert.match(checkedText, /None\. The baseline and this run classify every scored case the same way\./);
  assert.doesNotMatch(checkedText, /not checked/);
});

test('an export row the baseline has no case for is listed, scored as nothing, and fails nothing', () => {
  const baselineCases = [row('case-tp', 'tp', ['1.1.1'], ['1.1.1'], [{ rule: 'AX-00/1.1.1', criteria: ['1.1.1'] }])];
  const scan = {
    cases: [
      exported('case-tp', ['1.1.1'], { mode: 'tp', declared_criteria: ['1.1.1'] }),
      exported('case-tp-RENAMED', ['1.1.1'], { mode: 'tp', declared_criteria: ['1.1.1'] }),
    ],
  };
  assert.deepEqual(candidateOnlyCases(baselineCases, scan.cases), ['case-tp-RENAMED']);
  const report = reportFromSnapshots(snapshot(baselineCases), null, { cogniumExport: scan });
  assert.equal(report.fail, false);
  assert.deepEqual(report.tools[0].candidate_only, ['case-tp-RENAMED']);
  // on the export path the case list is the baseline's, so the denominator does not move
  assert.equal(report.tools[0].candidate.defect_cases, 1);
  const text = renderReport(report);
  assert.match(text, /### In this run but not in the baseline \(1\)/);
  assert.match(text, /- case-tp-RENAMED/);
});

test('a snapshot candidate carries its own lane metrics, and its extra cases are named too', () => {
  const baselineCases = [row('case-tp', 'tp', ['1.1.1'], ['1.1.1'])];
  const candidateRows = [...baselineCases, row('case-new', 'tp', ['1.3.1'], ['1.3.1'])];
  const report = reportFromSnapshots(snapshot(baselineCases), snapshot(candidateRows));
  assert.equal(report.fail, false);
  assert.deepEqual(report.tools[0].candidate_only, ['case-new']);
  // the candidate column has always been the candidate's own lane on this path; listing the
  // extra case does not change that, it only stops it being the only unexplained thing
  assert.equal(report.tools[0].baseline.defect_cases, 1);
  assert.equal(report.tools[0].candidate.defect_cases, 2);
});
