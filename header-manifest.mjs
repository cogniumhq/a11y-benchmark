// A header reader with no explicit expectation line treats the title as ground
// truth. A manifest reader trusts `mode` and `expected_outcome`. When a
// corrected control is still titled "— broken" and the header never says
// which reading wins, both consumers are faithful and the corpus is wrong.

const EXPLICIT_EXPECTATION = new Set([
  'expectation',
  'expected outcome',
  'expected automated outcome',
]);

/** The first comment of a fixture, which is the header a label reader uses. */
export function headerComment(html) {
  const match = /<!--([\s\S]*?)-->/.exec(html);
  if (!match) return null;
  const lines = match[1].split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  return { title: lines[0], lines };
}

/**
 * An explicit expectation line is its own `key: value` field. Prose that
 * mentions an outcome later in the comment does not count: the title wins
 * over prose when this line is absent.
 */
export function hasExplicitExpectation(lines) {
  return lines.some((line) => {
    const field = /^([A-Za-z][A-Za-z/ -]*?):\s+\S/.exec(line);
    return field !== null && EXPLICIT_EXPECTATION.has(field[1].toLowerCase());
  });
}

/**
 * The broken/safe mismatch: manifest says this page passes, the header title
 * still says it is broken, and nothing in the header overrides the title.
 */
export function validateHeaderManifest(testCase, html) {
  if (testCase.mode !== 'safe' || testCase.expected_outcome !== 'pass') return { ok: true };
  const header = headerComment(html);
  if (!header) return { ok: true };
  if (!/—\s*broken\b/.test(header.title)) return { ok: true };
  if (hasExplicitExpectation(header.lines)) return { ok: true };
  const id = testCase.id ?? testCase.path;
  return {
    ok: false,
    problem: `${id}: manifest says mode safe / expected_outcome pass, but the header title says "— broken" and has no explicit expectation line`,
  };
}
