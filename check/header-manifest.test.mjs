import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { loadFixtureCases } from '../fixture-families.mjs';
import { hasExplicitExpectation, validateHeaderManifest } from '../header-manifest.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const cases = loadFixtureCases(ROOT).filter((row) => row.path.endsWith('.html'));
const html = (row) => fs.readFileSync(path.join(ROOT, row.path), 'utf8');

const safePass = { id: 'scenario-forced_colors', mode: 'safe', expected_outcome: 'pass' };

test('the corpus has no safe pass titled — broken without an expectation line', () => {
  const problems = [];
  for (const row of cases) {
    const verdict = validateHeaderManifest(row, html(row));
    if (!verdict.ok) problems.push(verdict.problem);
  }
  assert.deepEqual(problems, []);
});

test('forced_colors header agrees it is a corrected control', () => {
  const row = cases.find((entry) => entry.id === 'scenario-forced_colors');
  assert.equal(row.mode, 'safe');
  assert.equal(row.expected_outcome, 'pass');
  assert.deepEqual(row.must_not_report, ['1.4.1', '1.4.11']);
  const comment = html(row).match(/<!--([\s\S]*?)-->/)[1];
  const lines = comment.split('\n').map((line) => line.trim()).filter(Boolean);
  assert.equal(lines[0], 'forced_colors — correct');
  assert.equal(lines[1], 'WCAG: 1.4.1, 1.4.11');
  assert.equal(lines[2], 'expected outcome: pass');
  assert.equal(validateHeaderManifest(row, html(row)).ok, true);
});

// --- the validator itself ---------------------------------------------------

test('a safe pass titled — broken with no expectation line is a corpus error', () => {
  const page = `<!--
  forced_colors — broken
  WCAG: 1.4.1, 1.4.11
  journey: theming
  Expected outcome under WCAG 2.2: pass for 1.4.1 and 1.4.11 — WCAG 2.2 has no
  criterion for surviving a forced-colours theme.
-->`;
  assert.equal(hasExplicitExpectation(page.match(/<!--([\s\S]*?)-->/)[1].split('\n').map((line) => line.trim()).filter(Boolean)), false);
  const verdict = validateHeaderManifest(safePass, page);
  assert.equal(verdict.ok, false);
  assert.match(verdict.problem, /— broken/);
  assert.match(verdict.problem, /no explicit expectation line/);
});

test('an explicit expectation line keeps a — broken title from being this error', () => {
  const page = `<!--
  captions_unlabelled_track — broken
  WCAG: 1.2.2
  expected outcome: pass
-->`;
  const verdict = validateHeaderManifest(
    { id: 'media-captions_unlabelled_track', mode: 'safe', expected_outcome: 'pass' },
    page,
  );
  assert.equal(verdict.ok, true);
});

test('a corrected title is not the broken/safe mismatch', () => {
  const page = `<!--
  forced_colors — correct
  WCAG: 1.4.1, 1.4.11
  expected outcome: pass
-->`;
  assert.equal(validateHeaderManifest(safePass, page).ok, true);
});

test('a known defect titled — broken is not this error', () => {
  const page = `<!--
  icon_button_contrast — broken
  WCAG: 1.4.11
-->`;
  const verdict = validateHeaderManifest(
    { id: 'scenario-icon_button_contrast', mode: 'tp', expected_outcome: 'fail' },
    page,
  );
  assert.equal(verdict.ok, true);
});
