// Sanitized import of a Cognium Conformis site-scan report for one comparison suite.
//
//   node import-cognium.mjs --source <report dir> --fixture-root <corpus checkout> \
//        --out <export.json> [--suite latest-browser-served] [--conformis-revision <sha>]
//        [--journeys <dir holding one report dir per journey case id>]
//        [--lane latest-browser-served-explore-2 | latest-browser-served-explore-1]
//
// Every one-site lane names its exploration depth (lanes.mjs `explore`), and the report
// must record exactly that depth itself; an operator's word is not enough, because a live
// run whose probe may not click ignores `--explore` and would pass a depth-0 run off as an
// explored one. The lane of record, `latest-browser-served`, scans at depth 1 (`--explore`,
// #108), so it needs `explore: 1` and refuses a depth-0 report as well as a depth-2 one. Its
// export says so (`explore`, `source_view`) and carries no lane block, as before.
// `--lane latest-browser-served-explore-2` imports the depth-2 VARIANT (`--explore=2`);
// `--lane latest-browser-served-explore-1` is kept so exports already made under that name
// stay readable, and is redundant now that the lane of record runs at that depth. A variant
// export names its lane and is refused by a default-lane run.
// In an explored lane, a finding anchored to `<case path>#s:<state hash>` is attributed to
// its case page.
//
// JOURNEY SUBJECTS IN THE LANE OF RECORD. `latest-browser-served` also scans each journey
// case as its own subject over its declared `steps` pages (lanes.mjs `journeys`; the
// subjects and their command are the journey-pages variant's). `--journeys <dir>` names
// the directory holding one report per journey case, as import-cognium-journeys.mjs reads
// it, and the lane refuses an import without it. Each journey case's row is then the union
// of what the one-site scan and its own subject found on it: found criteria, findings by
// control (counts summed), review items. The row keeps what each found apart under
// `journey_pages`, and the export records the subjects under `journey_pages`. The case
// list and the denominator are the suite's: a journey case is one of the 214 whatever
// scanned it. A corrected twin is clean only if neither scan reports a criterion it must
// not. The journey reports must be of the same product version and browser build as the
// one-site report. `review` and `review_criteria` stay the one-site scan's.
// The journey-pages variant has one subject per journey: import-cognium-journeys.mjs.
//
// The report directory is what `npm run a11y:site -- --subject <subject> --live --out <dir>`
// writes in cogniumhq/conformis. This reads its all-pages proofgraph (not the sampled
// headline view) and keeps, per declared page: native control ids, the WCAG criteria
// they deviate under, counts and the number of abstaining records. It keeps no local
// path, URL, selector, step, raw evidence, record identifier or report prose.
//
// It refuses a report with run errors, page-build failures, capture misses,
// non-reproduced pages or records outside the proofgraph, and a report that is
// missing any declared page: a page the product never evaluated is not a miss.
//
// AAA candidates the subject did not adopt sit in the report's separate `beyondClaim`
// block. They are exported under `beyond_claim` and printed on an AAA line of their own;
// they never change an A/AA row, count or criterion.
//
// WHAT THE RUN LEFT TO A PERSON, PER CRITERION (`review_criteria`, `review`). The export used
// to carry only `found_criteria` and a page-level `manual_review_items`, and a standing miss is
// one (criterion, case) — so gaps.mjs could not tell a criterion a control EXAMINED and routed
// to a person from one nothing ever looked at. Over the seven WCAG 1.4.1 cases in the Conformis
// lane's standing-miss list, most were the former and the list rendered them all identically
// (cogniumhq/conformis#2026). The witness already says it: an abstaining record carries
// `counts.needsPerson`. This keeps the criterion it sits under, whether a person was asked, how
// many items, and which controls — nothing else, and no record identifier.
//
// Each row also carries the GROUND TRUTH OF THE CORPUS IT RAN AGAINST — `mode` and
// `declared_criteria`, read from the family manifest at `--fixture-root`. The export is
// scored against a published baseline's case list (gaps.mjs), and that baseline was built
// at whatever corpus revision it ran at. When the two revisions differ, the baseline's
// classification is stale: a case the corpus has since moved from `tp` to `safe` keeps
// counting as a known defect, so a finding on it reads as a DETECTION rather than the
// false positive it now is. Carrying the run's own classification lets the scorer notice.
// It is recorded, never applied here: this file does not score.

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { journeyCapture, readJourneyReports } from './import-cognium-journeys.mjs';
import { DEFAULT_LANE, assertVariantPath, journeyCases, laneBlock, laneByName } from './lanes.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

function option(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

export async function importCognium({
  source, fixtureRoot, suite, output, conformisRevision = null, lane = DEFAULT_LANE, journeys = null, journeySuite = null,
}) {
  const laneDef = laneByName(lane);
  assert.equal(laneDef.subjects, 'one-site', `${lane} has one subject per journey case: use import-cognium-journeys.mjs`);
  assertVariantPath(output, lane);
  const sourceDir = path.resolve(source);
  assert.ok(fs.existsSync(path.join(fixtureRoot, 'fixture-families.mjs')), 'fixture checkout is missing');
  const { loadFixtureCases } = await import(pathToFileURL(path.join(fixtureRoot, 'fixture-families.mjs')).href);
  const report = JSON.parse(fs.readFileSync(path.join(sourceDir, 'report.json'), 'utf8'));
  const graphBytes = fs.readFileSync(path.join(sourceDir, 'proofgraph-all-pages.json'));
  const graph = JSON.parse(graphBytes);
  const allFixtures = loadFixtureCases(fixtureRoot);
  const fixtureById = new Map(allFixtures.map((fixture) => [fixture.id, fixture]));
  const cases = suite.case_ids.map((id) => {
    const fixture = fixtureById.get(id);
    assert.ok(fixture, `unknown comparison fixture: ${id}`);
    return fixture;
  });

  assert.equal(report.counts?.['run-errors'], 0, 'Cognium report has run errors');
  assert.equal(report.counts?.['outside-the-proofgraph'], 0, 'Cognium report has records outside the proofgraph');
  assert.equal(report.hydration?.failed, 0, 'Cognium report has page-build failures');
  assert.equal(report.hydration?.['capture-misses'], 0, 'Cognium report has incomplete capture dependencies');
  assert.equal(report.hydration?.reproduced, report.hydration?.pages, 'Cognium report has non-reproducible pages');
  assert.equal(report.flows?.count ?? 0, 0, 'this lane declares no flows; the report ran some');
  if (laneDef.explore) {
    assert.equal(report.explore, laneDef.explore,
      `${lane} needs a report that records state exploration depth ${laneDef.explore}; this one records ${report.explore ?? 'none'}`);
  } else {
    assert.ok(!report.explore, `this report was made with state exploration (${report.explore}); it belongs to a variant lane, not ${lane}`);
  }

  // The A/AA view is `nodes` + `witnesses`. AAA candidates the subject did not adopt are
  // written by the site scan to a separate `beyondClaim` block (conformis `graphDocument`);
  // they are read on their own below and never enter these rows or their counts.
  const nodesByPage = wcagNodesByPage(graph.nodes, { foldStateAnchors: Boolean(laneDef.explore) });
  let normalizedCases = cases.map((testCase) => {
    const nodes = nodesByPage.get(testCase.path) || [];
    assert.ok(nodes.length, `Cognium proofgraph has no WCAG nodes for declared page ${testCase.path}`);
    return normalizeCase(testCase, nodes, graph.witnesses, { classify: true });
  });

  let journeyBlock = null;
  const jSuite = laneDef.journeys
    ? journeySuite ?? JSON.parse(fs.readFileSync(path.join(HERE, 'suites', `${laneDef.journeys.suite}.json`), 'utf8'))
    : null;
  // Only the journey cases this suite scores: a suite without any (a smoke subset, a test
  // fixture) needs no journey reports, and a journey subject never adds a case to the suite.
  const inSuite = new Set(suite.case_ids);
  const jCases = jSuite
    ? journeyCases(allFixtures, { ...jSuite, case_ids: jSuite.case_ids.filter((id) => inSuite.has(id)) })
    : [];
  if (!jCases.length) assert.equal(journeys, null, `no journey case of ${suite.name} is credited from journey subjects in ${lane}; --journeys has nothing to do`);
  if (jCases.length) {
    assert.ok(journeys, `${lane} credits its ${jCases.length} journey case(s) from one subject per journey case: pass the directory of their reports (--journeys)`);
    assert.equal(jSuite.name, laneDef.journeys.suite, `${lane} reads its journey subjects from suite ${laneDef.journeys.suite}`);
    const read = readJourneyReports(path.resolve(journeys), jCases);
    const mainLock = report['derived-from']?.lock || {};
    assert.deepEqual(read.first.lock, mainLock, 'the journey subjects ran another Conformis lock than the one-site scan; one lane run is one product version');
    assert.equal(read.first.report.environment?.chromium, report.environment?.chromium, 'the journey subjects ran another browser build than the one-site scan');
    const journeyById = new Map(read.rows.map((row) => [row.id, row]));
    normalizedCases = normalizedCases.map((row) => (journeyById.has(row.id) ? creditJourney(row, journeyById.get(row.id)) : row));
    journeyBlock = {
      suite: jSuite.name,
      explore: laneDef.journeys.explore,
      source_view: 'one subject per journey case: its declared steps pages, as built in the browser; findings on the site or on those pages are credited to that case',
      source_artifact_sha256: sha256(JSON.stringify(read.subjects.map((item) => [item.subject, item.source_artifact_sha256]))),
      run: {
        started_at: read.subjects.map((item) => item.started_at).sort()[0],
        completed_at: read.subjects.map((item) => item.completed_at).sort().at(-1),
      },
      capture: journeyCapture(jCases, read.subjects, read.reports),
      subjects: read.subjects.map(({ case: id, subject, pages, source_artifact_sha256 }) => ({ case: id, subject, pages, source_artifact_sha256 })),
    };
  }
  const beyondClaim = importBeyondClaim(graph.beyondClaim, cases);

  const lock = report['derived-from']?.lock || {};
  const packVersions = Object.entries(lock.packs || {}).map(([id, version]) => `${id}@${version}`);
  const exported = {
    schema_version: 2,
    product: 'Cognium',
    suite: laneDef.variant_of ? laneDef.name : suite.name,
    ...(laneDef.variant_of ? { lane: laneBlock(lane) } : {}),
    version: packVersions.join(' + ') || 'unversioned',
    generated: report.generated,
    run: {
      started_at: report.captured,
      completed_at: fs.statSync(path.join(sourceDir, 'report.json')).mtime.toISOString(),
      repeat: 1,
    },
    fixture: { commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fixtureRoot, encoding: 'utf8' }).trim() },
    ...(conformisRevision ? { conformis: { repository: 'cogniumhq/conformis', revision: conformisRevision } } : {}),
    source_artifact_sha256: `sha256:${crypto.createHash('sha256').update(graphBytes).digest('hex')}`,
    source_view: (laneDef.explore
      ? `all declared comparison pages, as built in the browser, with state exploration depth ${laneDef.explore}`
      : 'all declared comparison pages, as built in the browser')
      + (journeyBlock ? '; each journey case also scanned as its own subject over its declared steps pages and credited to that case' : ''),
    ...(laneDef.explore ? { explore: { depth: report.explore, recorded_by: 'report.json `explore`' } } : {}),
    flows: { source: report.flows?.source ?? 'subject-declaration', count: 0, names: [] },
    capture: {
      digest: report.pin,
      fixture_pages: cases.length,
      hydrated_pages: report.hydration.pages,
      support_pages: Math.max(0, report.hydration.pages - cases.length),
      capture_misses: report.hydration['capture-misses'],
      reproduced_pages: report.hydration.reproduced,
      run_errors: report.counts['run-errors'],
      outside_the_proofgraph: report.counts['outside-the-proofgraph'],
    },
    environment: {
      browser: `Chromium ${report.environment?.chromium}`,
      platform: report.environment?.platform,
      viewport: report.environment?.viewport,
      ...(report.environment?.image ? { image: report.environment.image } : {}),
      ...(report.environment?.fonts ? { fonts: report.environment.fonts } : {}),
    },
    versions: {
      packs: lock.packs || {},
      catalogs: lock.catalogs || {},
      drivers: lock.drivers || {},
      datasets: lock.datasets || {},
    },
    ...(journeyBlock ? { journey_pages: journeyBlock } : {}),
    cases: normalizedCases,
    ...(beyondClaim ? { beyond_claim: beyondClaim } : {}),
  };

  const text = JSON.stringify(exported);
  for (const pattern of [/(?:\/Users\/|\/home\/|\/tmp\/)/, /https?:\/\/(?!127\.0\.0\.1)/]) {
    assert.doesNotMatch(text, pattern, `export would leak a local path or URL: ${pattern}`);
  }
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  fs.writeFileSync(path.resolve(output), `${JSON.stringify(exported, null, 2)}\n`);
  return exported;
}

const sha256 = (bytes) => `sha256:${crypto.createHash('sha256').update(bytes).digest('hex')}`;

/**
 * A journey case's row in the lane of record: what the one-site scan found on its page, and
 * what its own subject found, as one row. Found criteria are the union; findings are merged by
 * control (criteria unioned, counts summed, so a deviation both scans saw counts twice);
 * review items are summed. `journey_pages` keeps what the subject found on its own, so a
 * reader can tell which scan credited the case. `review` stays the one-site scan's: the
 * journey importer does not carry one.
 */
export function creditJourney(row, journeyRow) {
  const byRule = new Map(row.findings.map((finding) => [finding.rule, { ...finding, criteria: [...finding.criteria] }]));
  for (const finding of journeyRow.findings) {
    const item = byRule.get(finding.rule);
    if (item) {
      item.count += finding.count;
      item.criteria = [...new Set([...item.criteria, ...finding.criteria])].sort();
    } else {
      byRule.set(finding.rule, { ...finding, criteria: [...finding.criteria] });
    }
  }
  const findings = [...byRule.values()].sort((a, b) => a.rule.localeCompare(b.rule));
  return {
    ...row,
    automated_findings: row.automated_findings + journeyRow.automated_findings,
    manual_review_items: row.manual_review_items + journeyRow.manual_review_items,
    found_criteria: [...new Set([...row.found_criteria, ...journeyRow.found_criteria])].sort(),
    findings,
    journey_pages: {
      found_criteria: journeyRow.found_criteria,
      automated_findings: journeyRow.automated_findings,
      manual_review_items: journeyRow.manual_review_items,
      credited: journeyRow.found_criteria.filter((criterion) => !row.found_criteria.includes(criterion)),
      attribution: journeyRow.attribution,
    },
  };
}

function wcagNodesByPage(graphNodes, { foldStateAnchors = false } = {}) {
  const nodesByPage = new Map();
  for (const node of graphNodes || []) {
    const criterion = /^wcag@2\.2:(\d+\.\d+\.\d+)$/.exec(String(node.obligation || ''))?.[1];
    const anchoredPage = node.anchorSet?.type === 'product' ? node.anchorSet.content : null;
    const page = foldStateAnchors && anchoredPage
      ? anchoredPage.replace(/#s:[^/?#]+$/, '')
      : anchoredPage;
    if (!criterion || !page || page === 'site') continue;
    const nodes = nodesByPage.get(page) || [];
    nodes.push({ ...node, criterion });
    nodesByPage.set(page, nodes);
  }
  return nodesByPage;
}

// `classify` adds the corpus's ground truth for the case. Only the A/AA rows take it: the
// AAA block is beyond the claim and is never scored against a baseline, so a classification
// there would be a field nothing reads.
function normalizeCase(testCase, nodes, witnesses, { classify = false } = {}) {
  const grouped = new Map();
  const reviewRecords = new Set();
  const reviewByCriterion = new Map();
  const countedReview = new Set();
  for (const node of nodes) {
    for (const recordId of node.records || []) {
      const witness = witnesses?.[recordId];
      if (!witness) continue;
      if (witness.verdict === 'abstain') {
        reviewRecords.add(recordId);
        // WHICH CRITERION the review sits under, not just how many there were. A standing
        // miss is one (criterion, case), so a page-level count cannot say whether THIS
        // criterion was examined. Deduped by (criterion, record): one record can hang off
        // more than one node of the same criterion, and it is still one item for a person.
        const seen = reviewByCriterion.get(node.criterion)
          || { criterion: node.criterion, needs_person: false, items: 0, records: 0, rules: new Set() };
        if (!countedReview.has(`${node.criterion} ${recordId}`)) {
          countedReview.add(`${node.criterion} ${recordId}`);
          const items = Math.max(0, Number(witness.counts?.needsPerson) || 0);
          seen.items += items;
          seen.records += 1;
          if (items > 0) seen.needs_person = true;
          seen.rules.add(witness.control || 'unknown-control');
        }
        reviewByCriterion.set(node.criterion, seen);
      }
      if (witness.verdict !== 'deviation') continue;
      const rule = witness.control || 'unknown-control';
      const item = grouped.get(rule) || { rule, criteria: new Set(), records: new Map() };
      item.criteria.add(node.criterion);
      if (!item.records.has(recordId)) {
        const count = Array.isArray(witness.failing) && witness.failing.length
          ? witness.failing.length
          : Math.max(1, Number(witness.counts?.deviations) || 0);
        item.records.set(recordId, count);
      }
      grouped.set(rule, item);
    }
  }
  const findings = [...grouped.values()].map((item) => ({
    rule: item.rule,
    count: [...item.records.values()].reduce((sum, count) => sum + count, 0),
    criteria: [...item.criteria].sort(),
  })).sort((a, b) => a.rule.localeCompare(b.rule));
  return {
    id: testCase.id,
    path: testCase.path,
    ...(classify ? { mode: testCase.mode, declared_criteria: declaredCriteria(testCase) } : {}),
    automated_findings: findings.reduce((sum, finding) => sum + finding.count, 0),
    manual_review_items: reviewRecords.size,
    found_criteria: [...new Set(findings.flatMap((finding) => finding.criteria))].sort(),
    review_criteria: [...reviewByCriterion.keys()].sort(),
    review: [...reviewByCriterion.values()]
      .map((item) => ({ criterion: item.criterion, needs_person: item.needs_person, items: item.items, records: item.records, rules: [...item.rules].sort() }))
      .sort((a, b) => a.criterion.localeCompare(b.criterion)),
    findings,
  };
}

// What the corpus declares for a case, in the corpus's own terms: the criteria a known
// defect must report, or the criteria a negative control must not. One shape, because the
// scorer asks the same question of both — did any declared criterion come back? — and the
// mode decides whether the answer is a detection or a false positive.
export function declaredCriteria(testCase) {
  const criteria = testCase.mode === 'tp'
    ? Object.keys(testCase.min_criteria || {})
    : (testCase.must_not_report || []);
  return [...criteria].sort();
}

// AAA candidates from the report's `beyondClaim` block, per declared page, in the same row
// shape as the A/AA cases but kept apart: they are reported on a line of their own and are
// never added to the A/AA rows, counts or criteria. A page with no AAA node has no row.
export function importBeyondClaim(block, cases) {
  if (!block) return null;
  assert.equal(block.level, 'AAA', 'Cognium beyondClaim block is not the AAA view');
  const nodesByPage = wcagNodesByPage(block.nodes);
  const rows = cases
    .filter((testCase) => nodesByPage.has(testCase.path))
    .map((testCase) => normalizeCase(testCase, nodesByPage.get(testCase.path), block.witnesses));
  const obligations = [...new Set((block.obligations || [])
    .map((id) => /^wcag@2\.2:(\d+\.\d+\.\d+)$/.exec(String(id))?.[1])
    .filter(Boolean))].sort();
  return { level: 'AAA', obligations, cases: rows };
}

// One line for the AAA view, printed beside (never folded into) the A/AA line.
export function beyondClaimLine(exported) {
  const block = exported.beyond_claim;
  if (!block) return 'AAA (beyond the claim, not in the A/AA count): no beyondClaim block in this report';
  const findings = block.cases.reduce((sum, row) => sum + row.automated_findings, 0);
  const review = block.cases.reduce((sum, row) => sum + row.manual_review_items, 0);
  const criteria = [...new Set(block.cases.flatMap((row) => row.found_criteria))].sort();
  return `AAA (beyond the claim, not in the A/AA count): ${findings} findings and ${review} review items `
    + `on ${block.cases.length} of ${exported.cases.length} pages; criteria found: ${criteria.join(', ') || 'none'}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const source = option('--source');
  const fixtureRoot = option('--fixture-root');
  const output = option('--out');
  const lane = laneByName(option('--lane', DEFAULT_LANE));
  const suiteName = lane.variant_of ? lane.suite : option('--suite', 'latest-browser-served');
  if (lane.variant_of) assert.equal(option('--suite'), undefined, `--suite is fixed by lane ${lane.name}`);
  const conformisRevision = option('--conformis-revision', null);
  if (!source || !fixtureRoot || !output) {
    console.error('usage: node import-cognium.mjs --source <report dir> --fixture-root <corpus> --out <export.json> [--suite <name> | --lane <variant>] [--conformis-revision <sha>] [--journeys <dir of per-journey-case report dirs>]');
    process.exit(2);
  }
  if (conformisRevision) assert.match(conformisRevision, /^[a-f0-9]{40}$/, 'Conformis revision must be a 40-character commit');
  const suite = JSON.parse(fs.readFileSync(path.join(HERE, 'suites', `${suiteName}.json`), 'utf8'));
  const journeys = option('--journeys', null);
  const exported = await importCognium({ source, fixtureRoot: path.resolve(fixtureRoot), suite, output, conformisRevision, lane: lane.name, journeys });
  console.log(`wrote ${output}: ${exported.cases.length} pages, ${exported.version}`);
  if (exported.journey_pages) {
    const credited = exported.cases.filter((row) => row.journey_pages?.credited.length);
    console.log(`journey subjects: ${exported.journey_pages.subjects.length}, credited a criterion the one-site scan did not find on ${credited.length} case(s)`
      + `${credited.length ? `: ${credited.map((row) => `${row.id} +${row.journey_pages.credited.join(',')}`).join('; ')}` : ''}`);
  }
  console.log(beyondClaimLine(exported));
}
