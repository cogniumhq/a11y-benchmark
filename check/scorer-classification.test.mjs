// The scorer, where it decides WHAT A CASE IS before it decides whether the run found it.
//
// `comparison/gaps.mjs --cognium-export` scores a private Conformis run against a PUBLISHED
// baseline. The baseline supplies the case list — deliberate, it keeps the denominator
// stable — and until #99 it also supplied each case's classification, which is only right
// while the two sit at the same corpus revision. They routinely do not: conformis pins the
// published bundle and the corpus separately. #99 made `import-cognium.mjs` record each
// row's `mode`/`declared_criteria` from the manifest under `--fixture-root` (the corpus the
// run actually used) and made `gaps.mjs` score on those, report the disagreements and fail
// on them.
//
// This file holds three things:
//
//   1. the classification travels with the run, not with the baseline: it is read from the
//      manifest at `--fixture-root`, it is on every A/AA row of both committed
//      expected-export fixtures, and it is on no AAA row;
//   2. the disagreement fires when the two corpora disagree AND stays silent when they
//      agree — a classifier that cries wolf gets pinned to a stale ref, which is how a
//      stale pin survives in the first place;
//   3. what the scorer does with the inputs that are not a clean run at all — a missing
//      row, an unknown row, a pre-#99 export, an empty case list, an unreadable file.
//      Four of those read as "all clear" and were pinned here as today's behaviour under
//      cogniumhq/a11y-benchmark#111. They are now fixed and these tests assert the fix.
//      None of the four moves a published figure: the metrics and the exit codes are
//      unchanged on every input that scores today, and what changed is what the report
//      CLAIMS about the cases it did not check, plus two refusals on inputs that cannot
//      be scored at all. The hard refusal on a corpus-revision mismatch — #111's other
//      half, which would change which archived exports are scoreable — is NOT here.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { declaredCriteria, importCognium } from '../comparison/import-cognium.mjs';
import {
  reclassifiedCases, renderReport, reportFromSnapshots, rowsFromCogniumExport,
} from '../comparison/gaps.mjs';
import { loadFixtureCases } from '../fixture-families.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const GAPS = path.join(ROOT, 'comparison/gaps.mjs');
const LANES_FIXTURE = path.join(ROOT, 'check/fixtures/comparison-lanes');
const AAA_FIXTURE = path.join(ROOT, 'check/fixtures/cognium-beyond-claim');
const COMPLETED = new Date('2026-11-04T01:00:00Z');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'scorer-classification-'));
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const corpusById = new Map(loadFixtureCases(ROOT).map((testCase) => [testCase.id, testCase]));

// ------------------------------------------------------------------ 1. the run carries its own ground truth

test('every A/AA row of both committed expected-export fixtures carries the corpus classification', () => {
  const fixtures = [
    path.join(LANES_FIXTURE, 'expected-export-default.json'),
    path.join(AAA_FIXTURE, 'expected-export-a-aa.json'),
  ];
  for (const file of fixtures) {
    const exported = readJson(file);
    assert.ok(exported.cases.length, `${file} has no cases`);
    for (const row of exported.cases) {
      const declared = corpusById.get(row.id);
      assert.ok(declared, `${row.id} is not in this corpus`);
      // The fields exist, and they are the corpus's own words for the case — not the
      // baseline's. Without this, an importer that silently stopped writing them would be
      // caught only by a byte comparison against a fixture that could be regenerated with it.
      assert.equal(row.mode, declared.mode, `${row.id} mode in ${path.basename(file)}`);
      assert.deepEqual(row.declared_criteria, declaredCriteria(declared), `${row.id} criteria`);
    }
  }
});

test('the AAA block takes no classification: it is never scored against a baseline', async () => {
  const source = tmp();
  const graph = readJson(path.join(AAA_FIXTURE, 'proofgraph-a-aa.json'));
  graph.beyondClaim = readJson(path.join(AAA_FIXTURE, 'beyond-claim.json'));
  fs.writeFileSync(path.join(source, 'proofgraph-all-pages.json'), JSON.stringify(graph));
  fs.copyFileSync(path.join(AAA_FIXTURE, 'report.json'), path.join(source, 'report.json'));
  fs.utimesSync(path.join(source, 'report.json'), COMPLETED, COMPLETED);
  const exported = await importCognium({
    source, fixtureRoot: ROOT, suite: readJson(path.join(AAA_FIXTURE, 'suite.json')),
    output: path.join(source, 'out', 'export.json'),
  });
  assert.ok(exported.beyond_claim.cases.length, 'the AAA block has no rows to check');
  for (const row of exported.beyond_claim.cases) {
    assert.equal('mode' in row, false, `${row.id} carries a mode in the AAA block`);
    assert.equal('declared_criteria' in row, false, `${row.id} carries declared criteria in the AAA block`);
  }
  // the same case does carry them on its A/AA row
  const sameCase = exported.cases.find((row) => row.id === exported.beyond_claim.cases[0].id);
  assert.equal(sameCase.mode, corpusById.get(sameCase.id).mode);
});

test('a known defect declares what it must report, a control what it must not', () => {
  assert.deepEqual(declaredCriteria({ mode: 'tp', min_criteria: { '4.1.2': 1, '1.3.1': 2 }, must_not_report: ['9.9.9'] }),
    ['1.3.1', '4.1.2']);
  assert.deepEqual(declaredCriteria({ mode: 'safe', min_criteria: { '4.1.2': 1 }, must_not_report: ['1.4.1', '1.4.3'] }),
    ['1.4.1', '1.4.3']);
  assert.deepEqual(declaredCriteria({ mode: 'tp' }), []);
  assert.deepEqual(declaredCriteria({ mode: 'safe' }), []);
});

// A corpus checkout of its own, with one case reclassified. `--fixture-root` is the corpus
// the RUN used; the point of #99 is that the export follows it and not the baseline.
function reclassifiedCorpus() {
  const root = tmp();
  fs.copyFileSync(path.join(ROOT, 'fixture-families.mjs'), path.join(root, 'fixture-families.mjs'));
  const keep = (id) => structuredClone(corpusById.get(id));
  const moved = keep('keyboard-div_button');
  // tp -> safe, exactly the move that bit on the 23 Nov nightly: the corpus now says a
  // finding here must NOT be reported.
  moved.mode = 'safe';
  moved.min_criteria = {};
  moved.must_not_report = ['2.1.1', '4.1.2'];
  fs.writeFileSync(path.join(root, 'catalog.json'),
    JSON.stringify({ cases: [moved, keep('keyboard-safe_native_button')] }));
  fs.writeFileSync(path.join(root, 'journeys.json'),
    JSON.stringify({ cases: [keep('journey-booking-broken'), keep('journey-booking-correct')] }));
  execFileSync('git', ['init', '-q'], { cwd: root });
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'corpus'], { cwd: root });
  return root;
}

function reportDir() {
  const dir = tmp();
  fs.copyFileSync(path.join(LANES_FIXTURE, 'proofgraph-all-pages.json'), path.join(dir, 'proofgraph-all-pages.json'));
  fs.copyFileSync(path.join(LANES_FIXTURE, 'report.json'), path.join(dir, 'report.json'));
  fs.utimesSync(path.join(dir, 'report.json'), COMPLETED, COMPLETED);
  return dir;
}

async function exportAgainst(fixtureRoot) {
  const source = reportDir();
  // the lane of record credits its journey cases from their own subjects (lanes.mjs `journeys`)
  const journeys = path.join(tmp(), 'journey-reports');
  fs.cpSync(path.join(LANES_FIXTURE, 'journeys'), journeys, { recursive: true });
  fs.rmSync(path.join(journeys, 'suite.json'));
  return importCognium({
    source, fixtureRoot, suite: readJson(path.join(LANES_FIXTURE, 'suite.json')),
    output: path.join(source, 'out', 'export.json'),
    journeys, journeySuite: readJson(path.join(LANES_FIXTURE, 'journeys', 'suite.json')),
  });
}

test('the importer reads each row\'s classification from the corpus at --fixture-root', async () => {
  const mine = await exportAgainst(reclassifiedCorpus());
  const moved = mine.cases.find((row) => row.id === 'keyboard-div_button');
  assert.equal(moved.mode, 'safe');
  assert.deepEqual(moved.declared_criteria, ['2.1.1', '4.1.2']);
  // the corpus in this checkout still calls it a known defect; the export did not take that
  assert.equal(corpusById.get('keyboard-div_button').mode, 'tp');
  // and the rest of the export is unmoved
  const unchanged = mine.cases.find((row) => row.id === 'journey-booking-broken');
  assert.equal(unchanged.mode, 'tp');
  // 2.4.3 from the one-site scan, 3.2.3 and 3.3.7 credited from the journey's own subject
  assert.deepEqual(unchanged.found_criteria, ['2.4.3', '3.2.3', '3.3.7']);
  assert.deepEqual(unchanged.journey_pages.credited, ['3.2.3', '3.3.7']);
});

// ------------------------------------------------------------------ 2. the disagreement path

const BASELINE = (() => {
  const snapshot = readJson(path.join(LANES_FIXTURE, 'expected-snapshot-default.json'));
  return {
    corpus: snapshot.corpus,
    tool_order: snapshot.tool_order,
    tools: { cognium: { label: snapshot.tools.cognium.label, cases: snapshot.tools.cognium.cases } },
  };
})();

const baselineCases = BASELINE.tools.cognium.cases;
const exportRow = (base, overrides = {}) => ({
  id: base.id,
  mode: base.mode,
  declared_criteria: [...base.expected_criteria],
  automated_findings: base.automated_findings,
  found_criteria: [...base.found_criteria],
  findings: structuredClone(base.findings),
  ...overrides,
});
// An export that reproduces the baseline exactly: same classification, same findings.
const agreeing = () => ({ cases: baselineCases.map((base) => exportRow(base)) });
const withRow = (id, overrides) => ({
  cases: baselineCases.map((base) => exportRow(base, base.id === id ? overrides : {})),
});
const resultLine = (report) => renderReport(report).trim().split('\n').at(-1);

test('no disagreement is reported when the run and the baseline classify every case the same way', () => {
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: agreeing() });
  assert.deepEqual(report.tools[0].reclassified, []);
  assert.deepEqual(report.tools[0].regressions, []);
  assert.deepEqual(report.tools[0].falsePositives, []);
  assert.equal(report.fail, false);
  const text = renderReport(report);
  assert.match(text, /### Reclassified by the corpus since the baseline \(0\)/);
  assert.match(text, /None\. The baseline and this run classify every scored case the same way\./);
  assert.equal(resultLine(report), 'Result: no regression against the baseline.');
});

test('a case the run\'s corpus moved tp -> safe is named, is called a false positive and fails the run', () => {
  // keyboard-div_button is `tp` in the baseline and the run reports 2.1.1 and 4.1.2 on it.
  // The run's own corpus now calls it a control: those findings are a false positive, not
  // the detection the baseline's classification would have scored them as.
  const exported = withRow('keyboard-div_button', { mode: 'safe' });
  const changes = reclassifiedCases(exported, baselineCases);
  assert.deepEqual(changes, [{
    id: 'keyboard-div_button',
    baseline_mode: 'tp',
    run_mode: 'safe',
    baseline_criteria: ['2.1.1', '4.1.2'],
    run_criteria: ['2.1.1', '4.1.2'],
    false_positive: ['2.1.1', '4.1.2'],
  }]);

  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  assert.equal(report.fail, true);
  // scored as THIS RUN declares it: the case leaves the defect denominator for the control one
  const before = report.tools[0].baseline;
  const after = report.tools[0].candidate;
  assert.equal(before.defect_cases, 2);
  assert.equal(after.defect_cases, 1);
  assert.equal(after.control_cases, 3);
  assert.equal(after.controls_target_clean, 2, 'the reclassified control is not clean: the run reports on it');

  const text = renderReport(report);
  assert.match(text, /### Reclassified by the corpus since the baseline \(1\)/);
  assert.match(text, /- keyboard-div_button \[\*\*tp -> safe\*\*\] declares 2\.1\.1,4\.1\.2 -> 2\.1\.1,4\.1\.2 — \*\*false positive\*\*: now a corrected control, and this run reports 2\.1\.1,4\.1\.2 on it/);
  // no regression and no new false positive, so the result line is the reclassification one
  assert.deepEqual(report.tools[0].regressions, []);
  assert.deepEqual(report.tools[0].falsePositives, []);
  assert.match(resultLine(report), /^Result: the corpus reclassified a scored case since the baseline was published\./);
  assert.match(resultLine(report), /Re-publish the baseline at this corpus revision/);
});

test('a reclassified case the run does NOT report is still named, but not as a false positive', () => {
  // journey-booking-correct is a control the run finds nothing on. Moving it to `tp` hides a
  // miss rather than inventing a detection, so it is reported without the false-positive note.
  const exported = withRow('journey-booking-correct', { mode: 'tp' });
  const [change] = reclassifiedCases(exported, baselineCases);
  assert.equal(change.id, 'journey-booking-correct');
  assert.equal(change.false_positive, null);
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  assert.equal(report.fail, true);
  assert.doesNotMatch(renderReport(report), /journey-booking-correct.*false positive/);
});

test('a criteria change at the same mode is a disagreement too', () => {
  const exported = withRow('journey-booking-broken', { declared_criteria: ['2.4.3', '3.2.3'] });
  assert.deepEqual(reclassifiedCases(exported, baselineCases), [{
    id: 'journey-booking-broken',
    baseline_mode: 'tp',
    run_mode: 'tp',
    baseline_criteria: ['2.4.3', '3.2.3', '3.3.4', '3.3.7'],
    run_criteria: ['2.4.3', '3.2.3'],
    false_positive: null,
  }]);
  // and the run is scored on the run's criteria, which is what moves the denominator
  const rows = rowsFromCogniumExport(exported, baselineCases);
  const row = rows.find((item) => item.id === 'journey-booking-broken');
  assert.deepEqual(row.expected_criteria, ['2.4.3', '3.2.3']);
  assert.equal(reportFromSnapshots(BASELINE, null, { cogniumExport: exported }).tools[0].candidate.expected_criteria, 4);
});

test('only the disagreeing case is named; the agreeing ones are not', () => {
  const exported = withRow('keyboard-div_button', { mode: 'safe' });
  assert.deepEqual(reclassifiedCases(exported, baselineCases).map((change) => change.id), ['keyboard-div_button']);
  // a declared-criteria list in another order is the same classification, not a disagreement
  const reordered = withRow('keyboard-div_button', { declared_criteria: ['4.1.2', '2.1.1'] });
  assert.deepEqual(reclassifiedCases(reordered, baselineCases), []);
  assert.equal(reportFromSnapshots(BASELINE, null, { cogniumExport: reordered }).fail, false);
});

test('a regression and a reclassification together read as a regression', () => {
  const exported = {
    cases: baselineCases.map((base) => exportRow(base,
      base.id === 'keyboard-div_button' ? { mode: 'safe' }
        : base.id === 'journey-booking-broken' ? { found_criteria: [], automated_findings: 0, findings: [] }
          : {})),
  };
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  assert.deepEqual(report.tools[0].regressions.map((item) => item.id), ['journey-booking-broken']);
  assert.equal(report.tools[0].reclassified.length, 1);
  assert.equal(report.fail, true);
  assert.match(resultLine(report), /^Result: regression\./);
});

// ------------------------------------------------------------------ 3. what is not a clean run
//
// Four of these used to be indistinguishable from "all clear" (cogniumhq/a11y-benchmark#111).
// Each is asserted below as it now behaves, and each is paired with the agreement case above:
// an input that reads as checked-and-clean must still read as checked-and-clean.

test('a baseline case with no row in the export errors and fails the run', () => {
  const exported = { cases: agreeing().cases.filter((row) => row.id !== 'journey-booking-broken') };
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  const rows = rowsFromCogniumExport(exported, baselineCases);
  assert.equal(rows.find((row) => row.id === 'journey-booking-broken').status, 'error');
  assert.equal(report.tools[0].candidate.errors, 1);
  assert.deepEqual(report.tools[0].regressions.map((item) => item.id), ['journey-booking-broken']);
  assert.equal(report.fail, true);
  assert.match(resultLine(report), /^Result: regression\./);
});

test('an export with no cases at all errors every case and fails the run', () => {
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: { cases: [] } });
  assert.equal(report.tools[0].candidate.errors, baselineCases.length);
  assert.equal(report.tools[0].regressions.length + report.tools[0].falsePositives.length, baselineCases.length);
  assert.equal(report.fail, true);
});

test('#111: a pre-#99 export is reported as not checked, never as agreement', () => {
  // The fallback to the baseline is deliberate and documented: an older export must score
  // as it always did, and it still does. What was not deliberate is the report then
  // PRINTING that the two corpora agree, on no evidence, in the same bytes the agreement
  // case above produces.
  const exported = {
    cases: baselineCases.map((base) => {
      const row = exportRow(base);
      delete row.mode;
      delete row.declared_criteria;
      return row;
    }),
  };
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  // unchanged: nothing checked, nothing bucketed, nothing failed
  assert.deepEqual(report.tools[0].reclassified, []);
  assert.equal(report.fail, false);
  // changed: the claim
  assert.deepEqual(report.tools[0].unclassified, baselineCases.map((base) => base.id));
  assert.equal(report.tools[0].scored_cases, baselineCases.length);
  const text = renderReport(report);
  assert.match(text, /### Reclassified by the corpus since the baseline \(not checked\)/);
  assert.match(text, /scored cases carry no classification in this export/);
  assert.doesNotMatch(text, /classify every scored case the same way/);
  assert.match(text, /^Result: no regression against the baseline\.$/m);
  assert.match(resultLine(report), /^Corpus reclassification was not checked on every scored case\./);
  // and the checked-and-clean report is not these bytes
  assert.notEqual(text, renderReport(reportFromSnapshots(BASELINE, null, { cogniumExport: agreeing() })));
  // and it still falls back to the baseline's classification, which is the documented half
  assert.deepEqual(rowsFromCogniumExport(exported, baselineCases).map((row) => row.mode),
    baselineCases.map((base) => base.mode));
});

test('#111: a partial export names the cases it could not check', () => {
  const exported = {
    cases: baselineCases.map((base) => {
      const row = exportRow(base, base.id === 'keyboard-div_button' ? { mode: 'safe' } : {});
      if (base.id !== 'keyboard-div_button') {
        delete row.mode;
        delete row.declared_criteria;
      }
      return row;
    }),
  };
  // A half-classified export is still scored half on the run and half on the baseline —
  // that is unchanged — but the half it could not check is no longer silent. The partial
  // case is the worse one: the classification on most rows is what a reader takes as
  // evidence that the check ran.
  assert.deepEqual(reclassifiedCases(exported, baselineCases).map((change) => change.id), ['keyboard-div_button']);
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  const unchecked = baselineCases.filter((base) => base.id !== 'keyboard-div_button').length;
  assert.deepEqual(report.tools[0].unclassified,
    baselineCases.filter((base) => base.id !== 'keyboard-div_button').map((base) => base.id));
  const text = renderReport(report);
  assert.match(text, new RegExp(`not checked on ${unchecked} of ${baselineCases.length} scored cases`));
  assert.match(text, /keyboard-div_button \[\*\*tp -> safe\*\*\]/);
  assert.equal(report.fail, true);
});

test('#111: a row the export has and the baseline does not is named, scored as nothing, and fails nothing', () => {
  const exported = {
    cases: [...agreeing().cases, {
      id: 'keyboard-not_in_the_baseline',
      mode: 'tp',
      declared_criteria: ['1.1.1'],
      automated_findings: 0,
      found_criteria: [],
      findings: [],
    }],
  };
  const rows = rowsFromCogniumExport(exported, baselineCases);
  assert.equal(rows.length, baselineCases.length, 'the case list is the baseline\'s, by design');
  assert.equal(rows.some((row) => row.id === 'keyboard-not_in_the_baseline'), false);
  const report = reportFromSnapshots(BASELINE, null, { cogniumExport: exported });
  // unchanged: it is scored as nothing, the denominator does not move, and it fails nothing
  assert.deepEqual(report.tools[0].reclassified, []);
  assert.equal(report.fail, false);
  assert.equal(report.tools[0].candidate.defect_cases,
    baselineCases.filter((base) => base.mode === 'tp').length);
  // changed: it is listed, so a rename is not half a story
  assert.deepEqual(report.tools[0].candidate_only, ['keyboard-not_in_the_baseline']);
  const text = renderReport(report);
  assert.match(text, /### In this run but not in the baseline \(1\)/);
  assert.match(text, /- keyboard-not_in_the_baseline/);
});

test('#111: a scored tool with no cases is refused, not certified 0/0 clean', () => {
  const empty = { ...BASELINE, tools: { cognium: { label: 'Cognium Conformis', cases: [] } } };
  // 0/0 on every line plus "no regression" and exit 0 is the vacuous pass this scorer
  // refuses of every tool it scores. It refused it of everyone but itself.
  assert.throws(() => reportFromSnapshots(empty, null, { cogniumExport: { cases: [] } }),
    /cognium has no cases in the baseline/);
  // the sharper input: an empty baseline against a real export that fails against the real
  // baseline. The whole run used to vanish and be certified.
  assert.throws(() => reportFromSnapshots(empty, null, { cogniumExport: withRow('keyboard-div_button', { mode: 'safe' }) }),
    /cognium has no cases in the baseline/);
  assert.equal(reportFromSnapshots(BASELINE, null, { cogniumExport: withRow('keyboard-div_button', { mode: 'safe' }) }).fail, true);
  // no real baseline is affected: the one in this suite still scores
  assert.equal(reportFromSnapshots(BASELINE, null, { cogniumExport: agreeing() }).fail, false);
});

// ------------------------------------------------------------------ the CLI's own failure modes

function gaps(args, dir) {
  return spawnSync(process.execPath, [GAPS, ...args], { encoding: 'utf8', cwd: dir ?? ROOT });
}

function cliDir() {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'baseline.json'), JSON.stringify(BASELINE));
  fs.writeFileSync(path.join(dir, 'export.json'), JSON.stringify(agreeing()));
  return dir;
}

test('the CLI writes its report and exits 0 on a clean run, 1 on a disagreement', () => {
  const dir = cliDir();
  const md = path.join(dir, 'GAPS.md');
  const json = path.join(dir, 'gaps.json');
  const clean = gaps(['baseline.json', '--cognium-export', 'export.json', '--md', md, '--json', json], dir);
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(fs.readFileSync(md, 'utf8'), /Result: no regression against the baseline\./);
  assert.equal(readJson(json).fail, false);

  fs.writeFileSync(path.join(dir, 'moved.json'), JSON.stringify(withRow('keyboard-div_button', { mode: 'safe' })));
  const moved = gaps(['baseline.json', '--cognium-export', 'moved.json', '--md', md, '--json', json], dir);
  assert.equal(moved.status, 1);
  assert.equal(readJson(json).fail, true);
  assert.match(fs.readFileSync(md, 'utf8'), /keyboard-div_button \[\*\*tp -> safe\*\*\]/);
});

test('an unreadable or unparseable export exits non-zero and writes no report', () => {
  const dir = cliDir();
  const md = path.join(dir, 'GAPS.md');
  const json = path.join(dir, 'gaps.json');
  fs.writeFileSync(path.join(dir, 'truncated.json'), '{"cases": [');
  for (const file of ['absent.json', 'truncated.json']) {
    const run = gaps(['baseline.json', '--cognium-export', file, '--md', md, '--json', json], dir);
    assert.notEqual(run.status, 0, `${file} must not exit 0`);
    assert.equal(fs.existsSync(md), false, `${file} must write no GAPS.md`);
    assert.equal(fs.existsSync(json), false, `${file} must write no gaps.json`);
  }
});

test('#111: no candidate and no --cognium-export prints the usage it has and exits 2', () => {
  // The usage message used to be unreachable, because the candidate was read on the line
  // above it: an operator typo threw ERR_INVALID_ARG_TYPE and exited 1, which is the code
  // CI reads as "the run regressed". Exit 1 means a regression and nothing else.
  const dir = cliDir();
  const run = gaps(['baseline.json'], dir);
  assert.equal(run.status, 2);
  assert.match(run.stderr, /a candidate comparison\.json or --cognium-export is required/);
  assert.doesNotMatch(run.stderr, /ERR_INVALID_ARG_TYPE/);
  // the argument-count usage path, which was always reachable, still exits 2
  assert.equal(gaps([], dir).status, 2);
  assert.match(gaps([], dir).stderr, /^usage: node gaps\.mjs/);
  // and a real regression still exits 1
  fs.writeFileSync(path.join(dir, 'moved.json'), JSON.stringify(withRow('keyboard-div_button', { mode: 'safe' })));
  assert.equal(gaps(['baseline.json', '--cognium-export', 'moved.json'], dir).status, 1);
});
