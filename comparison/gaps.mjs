// What a new lane snapshot lost, and what it still does not match.
//
//   node gaps.mjs <baseline comparison.json> <candidate comparison.json> \
//        [--tools cognium,axe] [--md report.md] [--json report.json]
//   node gaps.mjs <baseline comparison.json> --cognium-export <export.json> \
//        [--md report.md] [--json report.json]
//
// A regression is a known defect that lost a declared criterion it matched in
// the baseline, or a corrected control that gained one. An execution error that
// the baseline did not have is a regression too. Unmatched declared criteria
// that were already unmatched are standing misses: they are listed, and they
// do not fail the run. The process exits 1 when any tool regressed.
//
// `--cognium-export` scores a sanitized Conformis export against the baseline
// snapshot's own case list, so the private scan does not have to re-run the
// six public tools. The export carries found criteria; the baseline carries
// what each case declares.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

import { diffTool, laneMetrics } from './diff.mjs';
import { laneOfDocument } from './lanes.mjs';

function option(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : null;
}

const lost = (before, after) => before.filter((criterion) => !after.includes(criterion));
const gained = (before, after) => after.filter((criterion) => !before.includes(criterion));

export function classifyTool(result) {
  const regressions = [];
  const falsePositives = [];
  for (const difference of result.differences) {
    const dropped = lost(difference.before.matched, difference.after.matched);
    const added = gained(difference.before.matched, difference.after.matched);
    if (difference.mode === 'tp' && (dropped.length > 0 || (difference.before.cell !== 'E' && difference.after.cell === 'E'))) {
      regressions.push({ ...difference, lost: dropped });
    }
    if (difference.mode === 'safe' && (added.length > 0 || (difference.before.cell !== 'E' && difference.after.cell === 'E'))) {
      falsePositives.push({ ...difference, gained: added });
    }
  }
  for (const id of result.missing_in_candidate) {
    regressions.push({ id, mode: 'missing', expected: [], before: { cell: '?', matched: [], rules: [] }, after: { cell: 'missing', matched: [], rules: [] }, lost: [] });
  }
  return { regressions, falsePositives };
}

/** Candidate rows for one tool, joined to the baseline case list.
 *
 * The baseline supplies WHICH cases are in the suite — that is deliberate, and it is what
 * keeps the denominator stable across runs. It does not supply what each case DECLARES.
 * An export that carries its own classification (`mode`, `declared_criteria`, read from
 * the corpus the run actually used) is scored on that, because the baseline's copy was
 * written at the baseline's corpus revision and the corpus may have moved since. An older
 * export without those fields falls back to the baseline, which is the previous behaviour.
 */
export function rowsFromCogniumExport(exported, baselineCases) {
  const byId = new Map(exported.cases.map((row) => [row.id, row]));
  return baselineCases.map((base) => {
    const found = byId.get(base.id);
    const foundCriteria = new Set(found?.found_criteria || []);
    const mode = found?.mode ?? base.mode;
    const declared = found?.declared_criteria ?? base.expected_criteria ?? [];
    const matched = declared.filter((criterion) => foundCriteria.has(criterion));
    return {
      id: base.id,
      mode,
      path: base.path,
      expected_criteria: declared,
      status: found ? 'ok' : 'error',
      automated_findings: found?.automated_findings || 0,
      matched_expected_criteria: matched,
      // What the run left to a person, per criterion. An export made before import-cognium.mjs
      // carried it has no `review` key at all, which is not the same as an empty one: the first
      // means nobody looked, the second means nothing was routed. `standingMisses` keeps them apart.
      ...(found && found.review !== undefined ? { review: found.review } : {}),
      findings: found?.findings || [],
    };
  });
}

/** Cases the corpus has reclassified since the baseline was published.
 *
 * `reportFromSnapshots` refuses a candidate snapshot taken at a different corpus revision
 * outright. The `--cognium-export` path cannot: its whole purpose is to score a private
 * run against a published baseline, and those are routinely at different revisions. So the
 * disagreement is reported case by case instead of refused wholesale.
 *
 * It has to fail the run. A case that moved `tp` -> `safe` is one the corpus now says must
 * NOT be reported: scored on the stale classification a finding there counts as a
 * detection, which is the opposite of the truth. A case that moved `safe` -> `tp` hides a
 * miss the same way. Either is a silent, wrong number, and a wrong number that nobody is
 * told about is worse than a red run.
 */
export function reclassifiedCases(exported, baselineCases) {
  const byId = new Map(exported.cases.map((row) => [row.id, row]));
  const changes = [];
  for (const base of baselineCases) {
    const found = byId.get(base.id);
    if (!found || found.mode === undefined) continue;
    const baseCriteria = [...(base.expected_criteria || [])].sort();
    const runCriteria = [...(found.declared_criteria || [])].sort();
    const modeChanged = found.mode !== base.mode;
    const criteriaChanged = baseCriteria.join(',') !== runCriteria.join(',');
    if (!modeChanged && !criteriaChanged) continue;
    // A control the run reports on. `classifyTool` cannot see this one: it reads the mode
    // off the baseline, where the case is still a known defect, so the finding looks like a
    // detection and never reaches the false-positive branch. The metrics do count it — the
    // corrected-controls line drops — so without naming it here the report would show a
    // control short of clean and an empty false-positive list, and the reader has nothing
    // to go on.
    const reported = runCriteria.filter((criterion) => (found.found_criteria || []).includes(criterion));
    changes.push({
      id: base.id,
      baseline_mode: base.mode,
      run_mode: found.mode,
      baseline_criteria: baseCriteria,
      run_criteria: runCriteria,
      false_positive: found.mode === 'safe' && reported.length > 0 ? reported : null,
    });
  }
  return changes;
}

/** Scored cases whose export row carries no classification of its own.
 *
 * These are exactly the rows `reclassifiedCases` skips, because there is nothing to
 * compare the baseline against. Skipping them is right; reporting the result as agreement
 * is not. An export made before the importer carried `mode` produces the same bytes and
 * the same exit code as an export that was checked and found to agree, so the artifact
 * states that the corpus did not move when nothing ever looked. These ids are what the
 * report has to disclose in place of that claim.
 */
export function unclassifiedCases(exported, baselineCases) {
  const byId = new Map(exported.cases.map((row) => [row.id, row]));
  return baselineCases
    .filter((base) => {
      const found = byId.get(base.id);
      return found !== undefined && found.mode === undefined;
    })
    .map((base) => base.id);
}

/** Cases the run reports that the baseline has no row for.
 *
 * The baseline supplies the case list, so these rows are scored as nothing and move no
 * denominator — that is deliberate, and a growing corpus produces them routinely. But
 * today they are invisible. A renamed case produces two halves: a baseline row with no
 * candidate row, which is an error and fails the run, and a candidate row with no baseline
 * row, which is silent. The reader gets the alarm without the explanation. Listing them
 * is additive and fails nothing.
 */
export function candidateOnlyCases(baselineCases, candidateRows) {
  const known = new Set(baselineCases.map((row) => row.id));
  return candidateRows.filter((row) => !known.has(row.id)).map((row) => row.id);
}

/** What the run recorded under one missed criterion: was a person asked, or was it silent?
 *
 * cogniumhq/conformis#2026. "Still match nothing" says only that no declared criterion came
 * back. It does not say whether anything LOOKED. A criterion a control examined and routed to a
 * person raises a different engineering question from one nothing examined at all, and the list
 * rendered them identically. `needs-person` is a control that got as far as a machine can and
 * left the judgement half; `cannot-tell` is a control that could not run here and said so;
 * `silent` is everything else. `not-carried` is an export from before import-cognium.mjs
 * recorded it: unknown, which is not the same claim as silent and is not reported as one.
 */
export function routingOf(row, criterion) {
  if (row.review === undefined) return 'not-carried';
  const entry = (row.review || []).find((item) => item.criterion === criterion);
  if (!entry) return 'silent';
  return entry.needs_person ? 'needs-person' : 'cannot-tell';
}

export function standingMisses(rows) {
  const byCriterion = new Map();
  let cases = 0;
  for (const row of rows) {
    if (row.mode !== 'tp' || row.status !== 'ok') continue;
    const matched = new Set(row.matched_expected_criteria || []);
    const missed = (row.expected_criteria || []).filter((criterion) => !matched.has(criterion));
    if (!missed.length) continue;
    if (matched.size === 0) cases += 1;
    for (const criterion of missed) {
      const ids = byCriterion.get(criterion) || [];
      const routing = routingOf(row, criterion);
      const entry = (row.review || []).find((item) => item.criterion === criterion);
      ids.push({ id: row.id, routing, items: entry?.items || 0, rules: entry?.rules || [] });
      byCriterion.set(criterion, ids);
    }
  }
  const entries = [...byCriterion.values()].flat();
  const routed = (name) => entries.filter((entry) => entry.routing === name).length;
  return {
    completeMisses: cases,
    routing: { 'needs-person': routed('needs-person'), 'cannot-tell': routed('cannot-tell'), silent: routed('silent'), 'not-carried': routed('not-carried') },
    criteria: [...byCriterion.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])),
  };
}

/** One standing-miss entry: the case, and what the run recorded under that criterion. */
function standingEntry(entry) {
  if (typeof entry === 'string') return entry;
  if (entry.routing === 'needs-person') return `${entry.id} [needs-person x${entry.items}${entry.rules.length ? `, ${entry.rules.join(' ')}` : ''}]`;
  if (entry.routing === 'cannot-tell') return `${entry.id} [cannot-tell${entry.rules.length ? `, ${entry.rules.join(' ')}` : ''}]`;
  if (entry.routing === 'not-carried') return `${entry.id} [not-carried]`;
  return `${entry.id} [silent]`;
}

function fmt(difference) {
  const before = `${difference.before.cell}{${difference.before.matched.join(',')}}`;
  const after = `${difference.after.cell}{${difference.after.matched.join(',')}}`;
  const rules = `${difference.before.rules.join(' ') || '-'} -> ${difference.after.rules.join(' ') || '-'}`;
  return `${difference.id} [${difference.mode}; ${(difference.expected || []).join(',')}] ${before} -> ${after}  rules ${rules}`;
}

export function renderReport(report) {
  const lines = ['# Lane gaps', ''];
  lines.push('A regression fails this run. A standing miss was already unmatched in the baseline; it is listed and does not, by itself, fail the run.');
  lines.push('');
  for (const tool of report.tools) {
    const b = tool.baseline;
    const c = tool.candidate;
    lines.push(`## ${tool.label}`);
    lines.push('');
    lines.push(`- Known defects target-detected: ${b.defect_cases_target_detected}/${b.defect_cases} -> ${c.defect_cases_target_detected}/${c.defect_cases}`);
    lines.push(`- Declared criteria matched: ${b.expected_criteria_matched}/${b.expected_criteria} -> ${c.expected_criteria_matched}/${c.expected_criteria}`);
    lines.push(`- Corrected controls target-clean: ${b.controls_target_clean}/${b.control_cases} -> ${c.controls_target_clean}/${c.control_cases}`);
    lines.push(`- Errors: ${b.errors} -> ${c.errors}`);
    lines.push('');
    lines.push(`### Regressions (${tool.regressions.length})`);
    lines.push('');
    if (!tool.regressions.length) lines.push('None.');
    for (const difference of tool.regressions) lines.push(`- ${fmt(difference)}`);
    lines.push('');
    lines.push(`### New false positives (${tool.falsePositives.length})`);
    lines.push('');
    if (!tool.falsePositives.length) lines.push('None.');
    for (const difference of tool.falsePositives) lines.push(`- ${fmt(difference)}`);
    lines.push('');
    // The count in this heading is a claim about the corpus. It may only be stated when
    // every scored case was actually comparable; otherwise the heading says so.
    const unchecked = tool.unclassified.length;
    if (unchecked === 0) {
      lines.push(`### Reclassified by the corpus since the baseline (${tool.reclassified.length})`);
    } else if (unchecked === tool.scored_cases) {
      lines.push('### Reclassified by the corpus since the baseline (not checked)');
    } else {
      lines.push(`### Reclassified by the corpus since the baseline (${tool.reclassified.length}; not checked on ${unchecked} of ${tool.scored_cases} scored cases)`);
    }
    lines.push('');
    if (unchecked > 0) {
      lines.push(`${unchecked} of the ${tool.scored_cases} scored cases carry no classification in this export, so the baseline's was used for them and corpus reclassification was NOT checked there. `
        + 'A short or empty list below is not evidence that the corpus did not move. Re-import the export with an importer that carries a `mode` and a `declared_criteria` per case.');
      lines.push('');
      const shown = tool.unclassified.slice(0, 20);
      const rest = tool.unclassified.length - shown.length;
      lines.push(`Not checked: ${shown.join(', ')}${rest > 0 ? `, and ${rest} more` : ''}`);
      lines.push('');
    }
    if (!tool.reclassified.length) {
      if (unchecked === 0) {
        lines.push('None. The baseline and this run classify every scored case the same way.');
      } else if (unchecked === tool.scored_cases) {
        lines.push('No scored case was checked.');
      } else {
        lines.push('None among the cases that were checked.');
      }
    } else {
      lines.push('These cases are scored as the corpus of THIS RUN declares them, not as the published baseline did.');
      lines.push('The baseline column is what the old figures counted; it is why a count can move without the product changing.');
      lines.push('');
      for (const change of tool.reclassified) {
        const mode = change.baseline_mode === change.run_mode
          ? change.run_mode
          : `**${change.baseline_mode} -> ${change.run_mode}**`;
        const fp = change.false_positive
          ? ` — **false positive**: now a corrected control, and this run reports ${change.false_positive.join(',')} on it`
          : '';
        lines.push(`- ${change.id} [${mode}] declares ${change.baseline_criteria.join(',') || '-'} -> ${change.run_criteria.join(',') || '-'}${fp}`);
      }
    }
    lines.push('');
    lines.push(`### In this run but not in the baseline (${tool.candidate_only.length})`);
    lines.push('');
    if (!tool.candidate_only.length) {
      lines.push('None.');
    } else {
      lines.push('The baseline supplies the case list, so these rows are scored as nothing and move no denominator. They are listed because they are otherwise invisible: a rename shows up only as the missing baseline row, which fails the run with no explanation beside it.');
      lines.push('');
      for (const id of tool.candidate_only) lines.push(`- ${id}`);
    }
    lines.push('');
    lines.push(`### Standing misses (${tool.standing.completeMisses} known-defect cases still match nothing)`);
    lines.push('');
    if (!tool.standing.criteria.length) lines.push('None.');
    else {
      const r = tool.standing.routing || {};
      lines.push('"Still match nothing" says only that no declared criterion came back; it does not say whether anything looked. '
        + '`needs-person` is a control that examined the page and left the judgement to a person; `cannot-tell` is a control that could not run here; '
        + '`silent` is a control that looked and found nothing, or none that ran. `not-carried` is an export made before the importer recorded this — unknown, not silent.');
      lines.push('');
      lines.push(`Routing: needs-person ${r['needs-person'] ?? 0}, cannot-tell ${r['cannot-tell'] ?? 0}, silent ${r.silent ?? 0}`
        + (r['not-carried'] ? `, not-carried ${r['not-carried']}` : ''));
      lines.push('');
    }
    for (const [criterion, ids] of tool.standing.criteria) {
      lines.push(`- ${criterion} (${ids.length}): ${ids.map(standingEntry).join(', ')}`);
    }
    lines.push('');
  }
  const reclassified = report.tools.some((tool) => tool.reclassified.length > 0);
  const regressed = report.tools.some((tool) => tool.regressions.length > 0 || tool.falsePositives.length > 0);
  if (regressed) {
    lines.push('Result: regression. A declared criterion was lost, a corrected control was newly flagged, or a case errored.');
  } else if (reclassified) {
    lines.push('Result: the corpus reclassified a scored case since the baseline was published. No regression — '
      + 'but the baseline figures are not comparable to this run case for case, so publishing them side by side '
      + 'would overstate or understate the change. Re-publish the baseline at this corpus revision, or score '
      + 'against a baseline taken at it.');
  } else {
    lines.push('Result: no regression against the baseline.');
  }
  if (report.tools.some((tool) => tool.unclassified.length > 0)) {
    lines.push('Corpus reclassification was not checked on every scored case. This report says nothing about whether '
      + 'the corpus moved under the cases listed as not checked, and those cases are scored on the baseline\'s classification.');
  }
  lines.push('');
  return lines.join('\n');
}

export function reportFromSnapshots(baseline, candidate, { tools = null, cogniumExport = null } = {}) {
  assert.equal(baseline.corpus.revision, candidate?.corpus?.revision ?? baseline.corpus.revision, 'different corpus revisions: not comparable');
  if (candidate) assert.equal(baseline.corpus.manifest_sha256, candidate.corpus.manifest_sha256, 'different corpus manifests: not comparable');
  if (candidate) {
    const lanes = [laneOfDocument(baseline), laneOfDocument(candidate)];
    assert.equal(lanes[0], lanes[1], `lane ${lanes[0]} against lane ${lanes[1]}`);
  }
  const ids = tools || (candidate
    ? baseline.tool_order.filter((id) => candidate.tools[id])
    : ['cognium']);
  const toolReports = ids.map((id) => {
    assert.ok(baseline.tools[id], `baseline has no ${id}`);
    const baseRows = baseline.tools[id].cases;
    // A scored tool with no cases prints 0/0 on every line and "no regression", and exits 0.
    // That is the vacuous pass this scorer refuses of everyone else, so refuse it here too:
    // an empty case list means a truncated or mis-pathed baseline, never a clean run.
    assert.ok(baseRows.length > 0, `${id} has no cases in the baseline: a scored tool with an empty case list cannot be scored`);
    const scoredByExport = Boolean(cogniumExport) && id === 'cognium';
    const candRows = scoredByExport
      ? rowsFromCogniumExport(cogniumExport, baseRows)
      : candidate.tools[id].cases;
    const diff = diffTool(baseRows, candRows);
    const classified = classifyTool(diff);
    const exportIds = scoredByExport ? new Set(cogniumExport.cases.map((row) => row.id)) : null;
    return {
      id,
      label: baseline.tools[id].label,
      baseline: diff.baseline,
      candidate: laneMetrics(candRows),
      ...classified,
      reclassified: scoredByExport ? reclassifiedCases(cogniumExport, baseRows) : [],
      // How many baseline cases this run produced a row for, and how many of those carried
      // no classification of their own. A snapshot candidate is refused outright when its
      // corpus revision differs, so nothing is ever unchecked on that path.
      scored_cases: scoredByExport
        ? baseRows.filter((row) => exportIds.has(row.id)).length
        : baseRows.length,
      unclassified: scoredByExport ? unclassifiedCases(cogniumExport, baseRows) : [],
      candidate_only: scoredByExport
        ? candidateOnlyCases(baseRows, cogniumExport.cases)
        : candidateOnlyCases(baseRows, candRows),
      standing: standingMisses(candRows),
    };
  });
  const fail = toolReports.some((tool) => tool.regressions.length > 0
    || tool.falsePositives.length > 0
    || tool.reclassified.length > 0);
  return { fail, tools: toolReports };
}

function main() {
  const files = process.argv.slice(2).filter((value, index, all) => !value.startsWith('--') && !['--tools', '--md', '--json', '--cognium-export'].includes(all[index - 1]));
  if (files.length < 1) {
    console.error('usage: node gaps.mjs <baseline comparison.json> [<candidate comparison.json>] [--cognium-export <export.json>] [--tools a,b] [--md report.md] [--json report.json]');
    process.exit(2);
  }
  const exportPath = option('cognium-export');
  // Checked before any file is read. `files[1]` used to be dereferenced first, so a missing
  // candidate threw ERR_INVALID_ARG_TYPE and exited 1 — the code CI reads as "the run
  // regressed" — and the message below could never be printed.
  if (!exportPath && !files[1]) {
    console.error('a candidate comparison.json or --cognium-export is required');
    process.exit(2);
  }
  const baseline = JSON.parse(fs.readFileSync(path.resolve(files[0]), 'utf8'));
  const candidate = exportPath ? null : JSON.parse(fs.readFileSync(path.resolve(files[1]), 'utf8'));
  const report = reportFromSnapshots(baseline, candidate, {
    tools: option('tools') ? option('tools').split(',') : null,
    cogniumExport: exportPath ? JSON.parse(fs.readFileSync(path.resolve(exportPath), 'utf8')) : null,
  });
  const markdown = renderReport(report);
  process.stdout.write(markdown);
  if (option('md')) fs.writeFileSync(path.resolve(option('md')), markdown);
  if (option('json')) fs.writeFileSync(path.resolve(option('json')), `${JSON.stringify(report, null, 2)}\n`);
  if (report.fail) process.exit(1);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
