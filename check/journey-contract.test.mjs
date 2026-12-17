import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const journeys = JSON.parse(fs.readFileSync(new URL('journeys.json', root), 'utf8')).cases;
const fixture = (id) => journeys.find((row) => row.id === id);

function stepsNavigation(file) {
  const markup = fs.readFileSync(new URL(file, root), 'utf8');
  const navigation = markup.match(/<nav aria-label="Steps">([\s\S]*?)<\/nav>/);
  assert.ok(navigation, `${file} has no Steps navigation`);
  return [...navigation[1].matchAll(/<a href="([^"]+)"(?: aria-current="page")?>([^<]+)<\/a>/g)]
    .map(([, destination, label]) => ({ destination, label }));
}

test('checkout keeps the repeated destination order without asserting a 3.2.3 failure', () => {
  const broken = fixture('journey-checkout-broken');
  const corrected = fixture('journey-checkout-correct');
  const [first, ...rest] = broken.steps.map((file) => stepsNavigation(file).map((link) => link.destination));
  assert.ok(first.length > 1 && rest.length > 0);
  for (const order of rest) assert.deepEqual(order, first);
  assert.equal('3.2.3' in broken.min_criteria, false);
  assert.equal(corrected.must_not_report.includes('3.2.3'), false);
});

test('the same repeated Details link has a different label on one broken navigation step', () => {
  for (const [kind, expected] of [
    ['broken', ['Details', 'Payment']],
    ['correct', ['Details']],
  ]) {
    const labels = fixture(`journey-navigate-${kind}`).steps.map((file) => {
      const link = stepsNavigation(file).find((entry) => entry.destination === 'step2.html');
      assert.ok(link, `${file} is missing the repeated link to step2.html`);
      return link.label;
    });
    assert.deepEqual([...new Set(labels)].sort(), expected);
    assert.equal(labels.filter((label) => label === 'Payment').length, kind === 'broken' ? 1 : 0);
  }
});
