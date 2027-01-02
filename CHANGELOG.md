# Changelog

This project follows semantic versioning for tagged corpus releases. The
machine-readable manifest and schema versions are recorded with every release.

## Unreleased

### New fixtures

- Add a WCAG 2.4.2 whitespace-only page title pair (#155).
  `static/empty_page_title_whitespace.html` holds a title element with only
  whitespace, so tabs, history and page lists expose an empty page name;
  `static/safe_page_title_whitespace.html` is the same landing page with a
  descriptive title. The existing pair covers a missing title element; this
  pair covers the present-but-empty shape (ACT rule 2779a5).

### Comparison method

- The published `latest-browser-served` lane scans Cognium Conformis with
  state exploration at depth 1 (`--explore`, #108). `import-cognium.mjs` now
  requires the report to record `explore: 1` for this lane, attributes a finding
  in an explored state (`<case path>#s:<hash>`) to its case, and records the
  depth in the export and snapshot, so a bundle states that it explored.
  Earlier bundles of this lane were scanned at depth 0. The direct tools are
  unchanged. The `latest-browser-served-explore-1` variant is now redundant and
  is kept only so exports already made under that name stay readable.
- The published lane also scans each of its 18 journey cases as its own
  subject over the case's declared `steps` pages (the journey-pages variant's
  subjects, no exploration, no flows), and `import-cognium.mjs --journeys`
  credits each journey case with what its subject found. The case list and
  denominator are unchanged: a journey case's row is the union of both scans,
  so a corrected twin is clean only if neither flags it. The subject's own
  result is kept under `journey_pages`. The direct tools do not scan the
  journey subjects.
- The `latest-browser-served-journey-pages` variant may declare each journey
  case's own flow (`flows`, conformis#2055). `import-cognium-journeys.mjs`
  reads a report that ran flows only if it ran exactly the flows its case
  declares, attributes a finding in a state of that flow to the case, and
  counts it apart (`attribution.flow_anchored_findings`). A report that ran no
  flows is read as before. The lane of record's journey subjects are
  unchanged: they declare no flows, and `import-cognium.mjs --journeys` still
  refuses a report that ran some.

### Corrected ground truth

- `color-chart_series_color_only` now routes WCAG 1.4.1 to human judgement
  with an automated expectation of `cannot-tell` (#130). That moves one
  required detection from automated recall to the human-judgement lane.
- Remove five WCAG 3.3.1 assertions from the service-error, offline,
  permission-denied, asynchronous promo-code, and sign-in pairs (#131).
  The fixtures exercise service failures, a successful validation, and
  authentication barriers. WCAG 3.3.1 applies when an input error is
  automatically detected. The signup journey still tests a rejected
  submission with an error message that fails to identify the input.
  Comparisons should pin the corpus revision: this correction removes five
  automated assertions and five corresponding corrected-control assertions.
### Journey flows

- Each of the 18 journey cases now ships a declared keyboard flow beside its
  pages (`journeys/<journey>/<variant>/flows.yaml`) and names it in a new
  `flows` field in `journeys.json`. A flow walks the case's own steps by
  keyboard: it opens the entry page, Tabs to named controls, types invented
  data, and presses Enter to move between steps. Each flow names its
  `process`. The four journeys that commit (booking and checkout:
  financial; destructive and signup: data) also declare `commits` with the
  state captured just before the committing action. Only the corrected
  destructive twin declares `reversible`, because its page offers an undo
  window. The format is the subject flows file Cognium Conformis loads
  (`flows.file`, `a11y:url --flows`, conformis#2363). Before this change, a
  tool that reads declared journeys had nothing to read on these cases
  (conformis#2055). No page, criterion or expectation changed. The
  journeys family digest changed, so pin the corpus revision when comparing
  results across this change.

### Corrected journey evidence

- Remove the WCAG 3.2.3 checkout assertion. Every step in the checkout
  journey presents the repeated navigation in the same order (#138).
- Make the WCAG 3.2.4 navigate defect observable in the recurring Steps
  navigation. The same destination is labelled “Payment” on one broken
  step and “Details” elsewhere. Pin the corpus revision when comparing
  results across this change.
### Status-message fixtures

- Seat correction, offline notice, save progress, chat reply, and booking
  cancellation now produce a status after an interaction (#134). Each pair
  exposes the same visible change, with a live status or log in its corrected
  half. The harness drives all ten fixtures and checks that the message
  appears only after the declared steps.
### Focus-order fixtures

- Remove six WCAG 2.4.3 assertions that did not exercise a disruptive focus
  sequence (#135). The error-recovery pair now opens a recovery panel after
  a failed save and demonstrates whether the next Tab reaches its primary
  retry action. Pin and rebaseline comparisons when adopting this revision.

### Changed (markup, not ground truth)

- Every fixture's trailing **"Back to the index"** link is now wrapped in a
  `<footer>`, so the corpus's own navigation chrome sits inside a landmark
  instead of outside every landmark (#132). The 14 emission sites in the 13
  generators that write it changed from
  `<p><a href="../index.html">Back to the index</a></p>` to
  `<footer><p><a href="../index.html">Back to the index</a></p></footer>`;
  the 400 fixture pages are regenerated, not hand-edited.

  `aaa` pair pages carry a second link of their own ("Back to the AAA index").
  Both links go in **one** `<footer>`, not one each: two sibling `<footer>`
  elements would be two unnamed `contentinfo` landmarks on every aaa pair page,
  which is a different defect of the same family (axe `landmark-unique`). We
  measured that on the way: wrapping each separately took
  `AX-30/1.3.1-landmark-names` — a control that *does* carry WCAG 1.3.1 — from
  0 to 26 aaa pages and 52 deviations, on both halves of all 13 aaa twin pairs.
  With the single footer it stays at 0.

  No `case_id`, `min_criteria`, `must_not_report`, expectation header or
  manifest entry changes, so no `assertion_sha256` expires and no adjudication
  record is invalidated. This is a change to page markup that was never the
  subject of any case, not a change to an assertion.

  Why: for any check that asks whether page content is contained by a landmark
  — axe's `region` rule, Conformis's `AX-30/1.3.1-landmark-content` — this one
  `<p>` *was* the measurement. It stood outside `<main>` on nearly every page,
  identically on a defect page and on its corrected twin, so such a check
  deviated on 367 of the 442 labelled pages and on both halves of every twin
  pair. Measured over the same 442 pages at the same harness, the wrap takes
  that reading to 8 of 442, and the eight that remain are real out-of-landmark
  content. See cogniumhq/conformis#2011.

### Added

- A separately labelled `latest-browser-served-explore-1` comparison variant
  for depth-1 state exploration. Its importer requires the report to record
  depth 1 and attributes `<case path>#s:<state hash>` findings to their case
  page only in exploration lanes; the default published lane remains unchanged.

- Three **pipeline-integrity** pairs for unreachable and partially reachable
  sites: a refused connection, a refused TLS handshake and an entry page whose
  linked page cannot be reached. Each case describes deterministic local
  loopback fault injection; the corrected result identifies the site-level
  problem and names pages that were not read. No external host is contacted.

- A **static** pair for WCAG **1.4.4** (Resize Text):
  `static/viewport_maximum_scale_only.html` sets only `maximum-scale=1.5` in
  its viewport meta, with no `user-scalable` key, capping zoom below 200%;
  `static/safe_viewport_maximum_scale.html` allows `maximum-scale=2`.
  Ground truth follows
  [WCAG 2.2 Understanding resize text](https://www.w3.org/WAI/WCAG22/Understanding/resize-text.html)
  and W3C ACT rule `b4f0c3`; `coverage.csv` had ACT failures and a single
  combined-restriction pair.

- A **static** pair for WCAG **1.4.6** (Contrast (Enhanced)):
  `static/text_contrast_enhanced_below.html` uses #767676 normal-size text on
  white (about 4.54:1), which clears 1.4.3 but misses the 7:1 enhanced threshold;
  `static/safe_text_contrast_enhanced.html` uses #595959 on white (about 7:1).
  Ground truth follows
  [WCAG 2.2 Understanding contrast (enhanced)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html)
  and W3C ACT rules `afw4f7` and `09o5cg`; `coverage.csv` had ACT failures and
  no local pair.

- A **static** pair for WCAG **2.1.3** (Keyboard (No Exception)):
  `static/scroll_region_no_keyboard_path.html` presents a berth timetable that
  scrolls inside an overflow region with no keyboard path;
  `static/safe_scroll_region_keyboard_path.html` presents the same timetable in
  a labelled region reachable by keyboard. Ground truth follows
  [WCAG 2.2 Understanding keyboard (no exception)](https://www.w3.org/WAI/WCAG22/Understanding/keyboard-no-exception.html)
  and W3C ACT rule `0ssw9k`; `coverage.csv` had ACT failures and no local pair.

- A **static** pair for WCAG **2.2.4** (Interruptions):
  `static/notice_refresh_no_postpone.html` reloads a fictional Greyhook harbour
  notice board on a sixty-second meta refresh with no way to postpone, suppress,
  or consult the notices another way; `static/safe_notice_refresh_postpone.html`
  keeps a control that postpones the refresh before it fires. Ground truth follows
  [WCAG 2.2 Understanding interruptions](https://www.w3.org/WAI/WCAG22/Understanding/interruptions.html),
  W3C ACT rule `bisz58` (Meta element has no refresh delay (no exception)) and WCAG
  technique G110; `coverage.csv` had ACT failures and no local pair.

- A **static** pair for WCAG **1.4.9** (Images of Text (No Exception)):
  `static/brand_wordmark_image_of_text.html` presents the fictional Harborlight
  Ferries operator wordmark as an image containing text;
  `static/safe_brand_wordmark_text.html` presents the same wordmark as styled
  HTML text. A logotype exception applies at 1.4.5 but not at 1.4.9, so the
  image-of-text logotype fails the no-exception criterion. Ground truth follows
  [WCAG 2.2 Understanding images of text (no exception)](https://www.w3.org/WAI/WCAG22/Understanding/images-of-text-no-exception.html)
  and W3C ACT rule `0va7u6` (HTML images contain no text); `coverage.csv` had
  ACT failures and no local pair.

- A **static** pair for WCAG **3.2.5** (Change on Request):
  `static/timed_module_redirect.html` sends readers to the next training module
  through a twelve-second meta refresh; `static/safe_explicit_module_continue.html`
  reaches the next module only through an explicit continue control. Ground truth
  follows
  [WCAG 2.2 Understanding change on request](https://www.w3.org/WAI/WCAG22/Understanding/change-on-request.html)
  and W3C ACT rule `bisz58`; `coverage.csv` had ACT failures and no local pair.

- A **static** pair for WCAG **2.4.9** (Link Purpose (Link Only)):
  `static/link_purpose_link_only.html` lists three trail guides whose links are
  each named only Download; `static/safe_link_purpose_link_only.html` gives each
  link text that identifies the document on its own. Ground truth follows
  [WCAG 2.2 Understanding link purpose (link only)](https://www.w3.org/WAI/WCAG22/Understanding/link-purpose-link-only.html)
  and W3C ACT failures for criterion 2.4.9 in `coverage.csv`.

- A **static** pair for WCAG **1.4.5** (Images of Text):
  `static/heading_image_of_text.html` presents a schedule headline as an image
  containing text; `static/safe_heading_image_of_text.html` uses the same wording
  as styled HTML text. Ground truth follows W3C ACT rule `0va7u6` and WCAG 2.2
  SC 1.4.5; coverage.csv had ACT failures and no local true-positive pair.

- A **static** pair for WCAG **1.3.3** (Sensory Characteristics):
  `static/sensory_instruction_shape.html` tells visitors to use the circular
  control on the right while the confirm control is named only "Confirm berth";
  `static/safe_sensory_instruction_shape.html` names the Confirm berth hold
  button in plain text. Ground truth follows W3C ACT rule `9bd38c`; coverage.csv
  had ACT failures and no local true-positive pair.

- A **static** pair for WCAG 2.1.4 (Character Key Shortcuts):
  `static/single_key_shortcut.html` registers a lone letter key that opens a
  harbour guide while voyage notes can be typed, with no disable or remap path;
  `static/safe_single_key_shortcut.html` requires Ctrl+Alt+H for the same panel.
  Ground truth follows W3C ACT rule `ffbc54` and the WCAG 2.2 character-key
  shortcuts requirement; coverage.csv had ACT failures and no local pair.

- Matched **static** pair for WCAG **2.4.1 Bypass Blocks**: repeated site
  navigation before bulletin content without a bypass mechanism, and a negative
  control whose first focusable link skips to the bulletin (`bypass_blocks_missing`
  / `safe_bypass_blocks_skip_link`).

- An **access** family (`access.json`, 20 cases in 10 pairs) for content a
  scanner has to reach before it can judge it. The authenticated axis puts the
  delivery family's constant defect behind HTTP basic auth, a session cookie, a
  form sign-in and a soft sign-in wall that answers 200, all enforced by
  `serve.mjs` through `access-gate.mjs`, plus a fetch behind the sign-in and two
  accounting pairs: a run that evaluated the sign-in page in place of its target
  must report `blocked`, and pages evaluated after following Sign out must not
  be credited. The dynamic axis adds a fragment fetched after load, a client-side
  route reachable only by driving the router, and a page that never stops
  changing. The sign-in endpoint is the only POST the server accepts; it caps
  the body at 4 KiB and redirects only back inside the gated area.
  `check/access-contract.test.mjs` proves each gate refuses without its
  credential and admits with it.

### Fixed

- Five 4.1.3 fixtures declared `runtime-dom` and `expected_outcome: fail` but never
  wrote a status, so every tool was scored as missing a message the page did not
  produce. Each broken page now inserts the status its own comment describes,
  still without a live region: an offline notice, an appended chat reply, a
  chatbot reply on the quick-reply chips, the stale seat error, and the session
  warning beside the beep. `state-dependency.mjs` rejects a new 4.1.3 failure
  that declares `runtime-dom` and never mutates the DOM.

- `comparison/import-cognium.mjs` now reads the AAA candidates a Conformis site
  scan writes to its separate `beyondClaim` block. Before, it read only the A/AA
  `nodes` and `witnesses`, so no AAA finding from the site lane was ever seen
  (cogniumhq/conformis#307). They are exported under `beyond_claim` and printed
  on an AAA line of their own, and never change an A/AA row, count or
  criterion. `check/import-cognium.test.mjs` compares the A/AA export byte for
  byte with the previous importer's output on a fixture graph.

- A machine-readable **state-driver contract** declares how to reach the state
  each case is about (#46). `state-drivers.json` answers for all 94 cases that
  declare a non-default `ui_state` or an `interaction` / `state-exploration`
  method: 36 `interaction` (declarative steps plus a post-condition), 39
  `at-load`, 19 `declared-steps`. Steps are selector-plus-action, not code, so a
  runner that is not Playwright can execute the same file; the contract and its
  digest are recorded in `corpus-manifest.json`.

  `check/verify-state-drivers.mjs` runs every `interaction` driver against its
  real fixture and requires its post-condition to be **false before the steps
  and true after**, so a driver that proves nothing fails the build. It runs in
  CI. That check caught 18 of the first 34 drivers asserting something already
  true at load, and 3 that did not work at all.

  Two boundaries are enforced by test: a post-condition never asserts the
  criterion the case is about — demanding `aria-invalid="true"` on a page whose
  defect is the missing attribute would test for the fix — and the fixtures were
  not touched to make any driver shorter.

  `check/scenario-interactions.mjs` is read by the generator, so every fixture
  the hand-written suite drives must be declared here. The two bodies of
  knowledge cannot drift.

- Adjudication expires a reviewed judgement when **the assertion it is about**
  changes, rather than when its family does (#52). Records pin
  `assertion_sha256` — a digest over `case_id`, `min_criteria` and
  `must_not_report` — in place of `family_sha256`, so `method`, `notes`,
  `user_needs`, `state_dependency` and every sibling case in the family move
  without expiring a review, while any change to what the corpus asserts about
  that case expires it at once. Corpus-wide expiry took out all 72 evidence
  records over two family additions; family-wide took out 13 decisions over a
  metadata edit (#51) and, measured here, 23 of the 26 undeclared-finding
  records it called stale had an unchanged assertion.

  `undeclared_findings` carried a family digest that `reconcile` never read, so
  a review of a pair survived any later rewrite of that pair. The pin is now
  enforced and stale undeclared reviews are reported. That surfaced three: the
  `scenario-dragging_required` reviews for 2.1.1, 2.4.7 and 3.2.1 were made when
  the case declared 2.5.1 as well as 2.5.7, and #54 removed 2.5.1. They are
  pinned at the ground truth their reviewer saw, so they read as stale and await
  re-review instead of being silently revalidated.

  All 97 existing records migrate with their judgements untouched; 94 are live
  and 3 are the dragging reviews above.

- `aaa-safe_visual_presentation` (1.4.8) carried the broken page's prose word for
  word, so its visible text claimed to be justified at a line spacing under 1.5
  while its cascade renders ragged at 1.6 with 50ch lines (#56). On a criterion
  whose evidence is the rendering, a control that contradicts itself in text is a
  trap for any surface that reads prose as well as computed style. The text now
  describes this page. No label changed, so the corpus identity digest is
  unmoved and published results stay comparable.

- Three scenario pages did not contain their declared defect (#54):
  - `scenario-overlay_focus_trap` (2.4.3): the "popover" was an unpositioned
    block visible at load that its button did not change. It is now a
    positioned layer the button opens, placed at the end of the DOM with focus
    left on the trigger, so the next Tab passes every control behind it (F85),
    and Close drops focus to the document. Close is now a real button, so the
    page no longer also fails 2.1.1 and 4.1.2. The corrected page inserts the
    popover after its trigger, moves focus in, and returns it on Escape or
    Close.
  - `scenario-dragging_required` (2.5.7): `draggable="true"` items with no
    listener could not be dragged at all. The handles now reorder the list by
    dragging and from the keyboard, so only a single-pointer path is missing.
    The corrected page adds Up and Down buttons.
  - `scenario-motion_actuation` (2.5.4): "shake to undo" existed only as text.
    A `devicemotion` listener now undoes the last change, with no control and
    no way to turn it off. The corrected page adds both.
- `check/scenario-interactions.mjs` drives all three pairs.

### Added

- **A scroll region with no `tabindex` is a negative control** (`static/safe_scroll_region_no_tabindex.html`, 2.1.1). Measured on Chromium 1228, the build Conformis pins: Tab reaches an overflowing scroller that has no `tabindex`, and `element.tabIndex` stays -1, the same value as `tabindex="-1"`. The failure remains `scroll_region_out_of_tab_order.html`, which sets `tabindex="-1"`. The overflowing text is given `min-height: 24rem` inside a `5rem` box, so the hidden content is far past a 16px rounding exemption. A paragraph that merely fits the box is not a scroll region, and a pass on it would mean the check never ran. Core cases 158 → 159, corpus 396 → 397.

- **Boundary pairs for shapes that external audit reviews keep raising.** 97 new
  core cases in `static/` (40 should-flag, 57 negative controls), generated from
  `boundary-shapes.mjs`, covering 12 success criteria: 1.1.1 (8), 1.3.1 (18),
  1.4.1 (3), 1.4.3 (15), 1.4.10 (3), 1.4.11 (2), 2.1.1 (7), 2.2.2 (9),
  2.4.4 (4), 2.4.7 (5), 2.5.3 (5) and 4.1.2 (20). The core family grows from
  61 to 158 cases and the corpus from 299 to 396.

  The pairs sit on the threshold rather than beside it: 4.48:1 against 4.54:1
  for normal text and 2.99:1 against 3.03:1 for large text, bold text just under
  and just at the 14pt large-text size, text that only fails once its opacity is
  composited, a five-second animation against a six-second one, a motion that
  stops at four seconds against one that stops at eight, a name that contains the
  visible words against one that only reorders them, and `aria-label` on a
  `role=img` div against the same div with no role. Negative controls include the
  shapes scanners most often get wrong in the other direction: a disabled
  control, a hidden animated element, an empty link in a container that is not
  rendered, a fieldset of hidden inputs, a `role=menu` that owns a group of menu
  items, and a data table that scrolls inside its own region.

  Ground truth states what WCAG requires, not what any scanner reports. A shape
  whose verdict depends on the browser (a scroll region with no `tabindex`,
  which Chromium now focuses by default) or on reviewer judgement (a placeholder
  as the only visible label) is left out rather than guessed. Each note carries
  an `Expected instances: N` count, so a scanner that finds four of five unnamed
  links can be told apart from one that finds all five; `catalog.json` itself
  still scores criteria per page.

  Checked against axe-core 4.14.0 on Chromium as a fixture sanity pass, not as
  ground truth: every page axe can test agrees with its declared mode, and no
  negative control draws a finding other than the page-level `region`
  best-practice that every fixture shares.

- Two **variants** of the `latest-browser-served` comparison lane
  (`comparison/lanes.mjs`; techspec G-91 BM-18 and BM-19), each published apart
  under its own lane name and bundle path, labelled, and never quoted as the
  lane: `latest-browser-served-explore-2` (the same pin, pages and subject,
  scanned by Cognium Conformis at state exploration depth 2, which the report
  must record) and `latest-browser-served-journey-pages` (each of the lane's 18
  journey cases scanned as its own subject over its declared `steps` pages,
  never pooled into one site; `comparison/import-cognium-journeys.mjs`
  attributes site-anchored findings to the journey's case). `run.mjs --lane`
  writes a variant under `<out>/<variant>/`; a run, `merge.mjs`, `diff.mjs` and
  `check/comparable-lane.mjs` each refuse to pool a variant with the default
  lane. Without `--lane` the default lane's output is byte-identical:
  `check/comparison-lanes.test.mjs` holds its export and snapshot to what the
  previous runner wrote. No variant has been run or published.
- `comparison/`: a pinned runner for the multi-tool browser-served lane, so the
  2026-10-13 `latest-browser-served` result can be repeated from committed
  inputs. `package-lock.json` pins every tool and its dependency tree;
  `pins.json` names the corpus revision and manifest digest the runner
  requires; the IBM rule engine, which the checker otherwise downloads at run
  time, is a locked package served on 127.0.0.1; the Cognium Conformis subject
  declaration and importer are committed beside it. `diff.mjs` lists every
  case whose outcome differs between two snapshots. No fixture or ground truth
  changes.
- `scenario-swipe_required` and its corrected control (2.5.1). A fare card
  changed by a horizontal swipe, whose direction decides the result: a real
  path-based gesture. The arrow keys also work, so 2.1.1 holds; only the
  corrected page has a single-pointer path (Previous and Next buttons). It
  keeps Pointer Gestures from losing its only ground truth when 2.5.1 moves off
  `dragging_required` (#54).

### Changed (ground truth)

- `scenario-dragging_required` no longer asserts 2.5.1. Pointer Gestures covers
  path-based and multipoint gestures; its Understanding document places
  dragging under 2.5.7. **Migration:** a 2.5.1 report on this page was
  previously a detection and is now unasserted (#54).
- `aaa-safe_focus_not_obscured_enhanced` failed 2.4.11 and 2.4.12 itself: it
  reserved footer space only for buttons inside `main`, so the Back link after
  `main` scrolled entirely under the fixed footer when focused. The control
  now reserves the footer's height below the whole body and keeps every
  focused link and button clear of it (#56).
- `aaa-visual_presentation` (1.4.8): `fixture.css` caps `body` and `p` at
  70ch, so the broken page's "120ch" lines never exceeded 80 characters. The
  broken page now lifts both caps (about 165 characters per line at 1280px).
  The claim that author-set colours stop the user selecting their own is
  removed with the colour rules: browsers let users override them (G156) and
  no failure technique covers it. The corrected page is narrowed from 70ch to
  50ch, because 70ch measured 87-92 characters per line, itself over 1.4.8's 80
  (#56).
- `scenario-safe_touch_targets` used 24 px targets, which fail 2.5.5 (44 by
  44), one of the two criteria its pair declares. They are now 44 by 44 (#56).
- The 13 `aaa` adjudication decisions are re-pinned to the new family digest
  with a note; their judgements are unchanged.
- `flash-animation_from_interaction` passed its declared 2.3.3 failure: the
  shared gate refused to start under reduced motion and `fixture.css` zeroes
  every animation there, so the page honoured the preference twice over. The
  broken page now honours neither (a no-preference gate, and an `!important`
  rule so the scaffolding's blanket stop does not supply the guard the page
  lacks). It never flashes, is a single 0.6s slide behind the same button, and
  now carries a motion warning. Every flashing page keeps every safety gate;
  the corrected page is unchanged (#56).

### Changed (ground truth)

- `flash-three_flashes_exactly` is relabelled from a 2.3.2 fail to a boundary
  pass and is now a `safe` case asserting `must_not_report: ["2.3.1",
  "2.3.2"]`. 2.3.2 fails content that flashes *more* than three times in any
  one second; exactly three passes both criteria. The page now plays one burst
  of six opposing transitions inside 5/6 s and stops, so no window of any
  alignment holds more than three flashes. **Migration:** a 2.3.2 report on
  this page was previously a detection and is now a false positive (#56).
- `surface-email_contrast_darkmode` did not fail 1.4.3 as rendered: it set
  only a text colour (#333 on the body's #fff, 12.6:1) and relied on a mail
  client's dark background that no browser rendering produces. The email now
  declares light and dark support and ships a `prefers-color-scheme: dark`
  rule that darkens the message background while the inline text stays #333,
  1.48:1 in the dark scheme. The corrected email sets foreground and
  background together in both schemes (15.3:1 dark). Both cases now declare
  `state_dependency: "media-query"` (#55).

### Added

- `scenario-icon_button_contrast` and its corrected control (1.4.11). An
  icon-only search button whose icon, the only visual sign of the control, is
  1.67:1 against the page; the control draws it at 7:1. It keeps Non-text
  Contrast from losing its only defect case when `forced_colors` is
  relabelled (#55).

### Changed (ground truth)

- `scenario-forced_colors` is relabelled from a 1.4.1/1.4.11 fail to a pass
  and is now a `safe` case asserting `must_not_report: ["1.4.1", "1.4.11"]`.
  As authored the selected item is a 7.5:1 fill (a lightness difference) on
  items that are not UI components, and WCAG 2.2 has no criterion, failure
  technique or ACT rule for content that does not survive a user's
  forced-colours theme. The page is unchanged and kept as a forced-colours
  robustness scenario.
- `surface-email_contrast_darkmode` no longer asserts 1.4.1: nothing on the
  page carries information by colour.
- **Migration:** reports of 1.4.1 or 1.4.11 on `scenario-forced_colors` were
  previously detections and are now false positives; a 1.4.1 report on
  `surface-email_contrast_darkmode` is now unasserted. The two `surfaces`
  adjudication decisions are re-pinned to the new family digest with a note;
  their judgements are unchanged (#55).
- Six broken pages declared a 1.4.1 failure that the page did not show as
  rendered under WCAG 2.2 (#55). Each now conveys its information by hue alone,
  and each corrected page keeps the same colours and adds exactly the missing
  non-colour cue:
  - `color-link_color_only`: the in-text link was 3.35:1 against its
    surrounding text, which F73 and the WCAG 2.2 edition of G183 accept. It is
    now 2.21:1, with no underline or other cue in any state, and 7.88:1 against
    the background so it does not also fail 1.4.3 or 1.4.6.
  - `color-status_color_only`: flight status is now told only by a red or green
    dot of near-equal lightness (1.10:1), keyed by a colour-only legend.
  - `color-selection_color_only`: the options are now real toggle buttons whose
    selected fill differs from the unselected one only in hue (1.22:1).
  - `color-disabled_state` and `scenario-disabled_state`: one grey button with
    nothing to compare it with was a 1.4.3 defect. Taken seats now differ from
    free ones only in hue (1.05:1). In the colour family they are disabled, so
    the pair isolates 1.4.1; in the scenario they stay enabled, which is its
    4.1.2 half.
  - `color-error_color_only`: nothing marked the field in error. It is now
    `aria-invalid="true"` with only a red border beside a grey one of
    near-equal lightness (1.13:1) and no text (F81, and 3.3.1).
- `media-video_no_captions` did not contain its declared 1.2.2 defect.
  `flight-info.mp4` was a video-only stream, and 1.2.2 asks for captions for
  the audio in synchronized media, so the case was inapplicable rather than
  failing. The clip is now 9 seconds with a generated audio track (no recorded
  voice; the ffmpeg command is in `media.mjs`), which also makes the other
  caption cases that share it applicable (#54).

### Changed (ground truth)

- `media-captions_unlabelled_track` is relabelled from a 1.2.2 fail to a pass
  and is now a `safe` case asserting `must_not_report: ["1.2.2"]`. Its page
  provides captions — a `kind="captions"` track the player offers — and HTML
  requires `srclang` only for subtitles; a missing language or label is an
  authoring best practice no WCAG 2.2 criterion covers. **Migration:** a run
  that reported 1.2.2 on this page was previously credited with a detection and
  is now a false positive; results scored against the old manifest are not
  comparable for this case (#54).

### Added

- A `wiring` family: one constant defect — a div acting as a button, not
  keyboard operable — with the click handler attached four ways (inline
  attribute, `addEventListener`, delegated to an ancestor, pointer-events
  only), each with a matched control. Every case is genuinely interactive and
  verified by driving it in a browser: pointer activates it, keyboard does not,
  and each control is reachable and operable.
- The family exists because every pre-existing keyboard fixture wires its
  defect with an inline `onclick`, the one form a scanner can read from markup.
  Measured against one product, the inline case was reported and the same
  defect attached by listener or delegation was reported by nothing — so the
  corpus was easier than the web.

### Added

- An undeclared-findings lane in `adjudication.json`, recording criteria
  engines report on a broken page but not on its control. A pair isolates one
  criterion; agreement here means it measures more than one. 43 findings across
  23 pairs reviewed: 21 one-defect-several-criteria, 15 weak evidence, 6
  intentional, 1 genuine confound (#48).
- `undeclaredFindings()` in `adjudicate.mjs`, so the scan is repeatable from
  any baseline rather than a one-off. It drops criteria a tool reports on more
  than half the corpus as that tool's own baseline, and never concludes a
  property of a pair from a single engine.

### Fixed

- `serve.mjs` could not serve 38 of 270 fixtures. Its directory allow-list
  omitted `pipeline`, `aaa` and `native`, and its media-type table omitted
  `.pdf` and `.docx`, so those paths returned 404. Every pipeline-integrity
  case was unservable, and had been since v0.1.0 — the Tier P cases that exist
  precisely because they need a served site. Found by a six-engine baseline run
  in which three adapters reported 34 `HTTP 404` errors each (#44).
- `check/server-contract.test.mjs` now asserts that every path in the corpus
  manifest, and every declared multi-page step, returns 200. The existing
  server test proved the server refuses what it should refuse; nothing proved
  it serves what it should serve, which is how an allow-list fell three
  families behind without failing a check.
- `surface-epub_no_metadata` was a confounded pair. It is meant to isolate
  missing EPUB package metadata (1.3.1), but its broken page also carried an
  image with no alternative that its control had. All six engines in a baseline
  run detected that undeclared 1.1.1 defect and nothing on the control, while
  the declared 1.3.1 went unreported by everyone. The broken page now carries
  the same alternative as its control, so the pair differs only in the metadata
  and the chapter heading — both 1.3.1 (#48).
- Three adjudication decisions corrected. An earlier blanket decision treated
  the whole `patterns` family as `correct-pipeline-dependent`; per-case review
  against six engines shows `patterns-table` is `correct-manual-only` and
  `patterns-breadcrumb` and `patterns-media-captions` are
  `correct-unimplemented`, none of which depend on state at all.
- `check/ingest-contract.test.mjs` compared the working-tree manifest against
  HEAD, so any uncommitted manifest change failed a test about git plumbing. It
  now reads HEAD's manifest independently, and additionally asserts the digest
  is revision-sensitive.

### Added

- Reviewed outcomes for the 13 static-parse assertions that six engines missed,
  each with a public source: eight `correct-unimplemented`, three
  `correct-pipeline-dependent`, two `correct-manual-only` (#47).

### Fixed

- 53 fixtures declared `interaction` or `state-exploration` while shipping a
  page already rendered in the state they were about, with no script and no
  event handler. That metadata produced a wrong diagnosis: of 60 known-defect
  cases no engine detected, 40 are pre-rendered, so they looked like a harness
  limitation when the engines had seen the defect exactly as intended. Cases
  claiming interaction fell from 100 to 47, and each now declares *why* via
  `state_dependency` (#51).
- `ui-states.mjs` and `scenarios.mjs` blanket-assigned `interaction` to every
  case in their family. Both now derive it from the generated artifact.

### Added

- `state-dependency.mjs` and `check/state-dependency.test.mjs`. A reason the
  markup can demonstrate must be demonstrated; `focus`, `temporal`,
  `runner-behaviour` and `steps` leave no trace by design and are declared by
  hand, and a test asserts detection never invents one.

### Fixed

- Scoring credited an engine for silence. The corrected-control false-positive
  rate counted every assertion in its denominator, including criteria the
  engine has no rule for, so a product implementing nothing scored a perfect
  0%. Measured against axe-core 4.14.0, 82% of that denominator was
  unviolatable by construction. Every rate is now also published over the
  criteria a run demonstrably evaluates, beside the whole-corpus figure rather
  than instead of it (#37).
- WCAG AAA assertions were pooled into one recall denominator although no
  shipping engine implements AAA, depressing the headline while carrying no
  discriminating information. Recall and false positives are now broken out by
  WCAG level, and `criteria_no_engine_reported` names criteria no engine in a
  comparison reported at all (#38).

- `adjudication.json` and `schemas/adjudication.schema.json`, recording
  reviewed decisions about assertions no engine reports: one of
  `correct-unimplemented`, `correct-manual-only`, `correct-pipeline-dependent`
  or `wrong`, each with a named reviewer and a public source. Decisions expire
  per fixture family rather than per corpus, so an unrelated addition does not
  invalidate unrelated review (#40).
- `adjudicate.mjs`, reconciling a multi-engine baseline against those
  decisions. It finds questions and never answers them; exit 1 while a review
  backlog remains.
- `ADJUDICATION.md`, with the measured two-engine baseline, the four outcomes,
  and assessments of the GOV.UK accessibility tool audit and W3C ARIA-AT as
  external cross-check sources.

### Changed

- The scoring policy is `cognium-a11y-scoring/1.1.0`. `compare` refuses to
  measure a delta across the change, which is the intended behaviour.

### Added

- `check/score.mjs`, a product-neutral reference scorer and regression runner
  producing true-positive recall, corrected-control false-positive,
  pipeline-integrity, execution-state, observability and examined-count metrics
  with explicit numerators and denominators, plus breakdowns by family,
  criterion and functional need and repeat-to-repeat variance.
- `check/scoring.mjs`, the scoring library behind the CLI, stamped with the
  `cognium-a11y-scoring/1.0.0` policy identifier.
- JSON and CSV outputs that carry corpus identity and a denominator on every
  row, and a regression comparison that refuses runs measured against a
  different corpus revision, manifest digest or scoring policy.
- Two synthetic result repeats under `schemas/examples/` as the worked example,
  exercising detection, false positives, blocked and unsupported executions, a
  vacuous pass, a human-lane `cannot-tell` and an unstable assertion.
- `SCORING.md` documenting every metric, denominator and refusal.
- An evidence-maturity model: every enumerated dimension value is reported as
  `represented`, `executable`, `executed` or `verified`, with
  `independently_verified` counted separately from vendor and maintainer
  evidence.
- `evidence/ledger.json` and `schemas/evidence-ledger.schema.json`, recording
  the runner or protocol, environment, result artifact, reproduction class and
  reviewer behind each executed or verified value.
- `corpus-identity.mjs`, deriving a ground-truth digest that is stable across a
  no-op regeneration, so evidence expires when the corpus changes and not when
  a date is restamped.
- `EVIDENCE.md` documenting the states, the ledger and the expiry rules.
- A reviewed evidence-lane classification for the twenty WCAG AAA criteria that
  had no ground truth, in `wcag/aaa-classification.json`, each with its public
  W3C Understanding source and the rationale for its lane.
- `aaa.mjs` and the `aaa` fixture family: thirteen matched broken/corrected
  pairs covering the AAA criteria decidable from markup or by driving the page.
- Six further guided checks covering the AAA criteria that need a human
  judgement, carrying `inapplicable` alongside `cannot-tell` where the criterion
  is applicability-dependent.
- `sources.json` and `schemas/sources.schema.json`, recording the url, licence,
  required notice, transform and upstream SHA-256 of every standards-derived
  input.
- `refresh-sources.mjs`, a reviewed refresh that reports added, removed and
  changed ACT rule and test-case ids with their expected outcomes, changed WCAG
  transformed fields, and the local fixtures each change affects.
- A scheduled `Refresh standards sources` workflow that regenerates, runs the
  contract tests and opens a reviewable pull request. It never pushes to the
  default branch and never merges itself.
- `starter/`, a copy-and-fill publisher kit: a runner that pins corpus revision,
  manifest digest, product version, engine lineage, environment and repetitions
  by construction, example mapping code, a method note, a raw-output disclosure,
  a licence, a `publication.json` the public index can ingest, and a CI workflow
  running validation and the scorer with `--strict`.
- A committed multi-case example bundle demonstrating the honest non-pass
  states: `completed`, `blocked` for an undriven multi-page case, and
  `unsupported` for a human-judgement case.
- `check/verify-published-result.mjs` and a `Verify published result disclosure`
  workflow, checking a submission mechanically: required fields, a full
  40-character revision, a well-formed manifest digest, a wrapper that names its
  engine, a stated publisher relationship, and an immutable bundle URL.
- `surface-contracts.json`: native artifact format, parser or execution harness,
  applicable standard, evidence fields and the simulable/physical boundary for
  all eleven unrepresented surfaces.
- `native/`, the first real non-web artifacts: deterministic PDF and Office Open
  XML byte streams with matched controls, pinned by SHA-256 and reproducible
  from the committed `native.mjs`.
- `check/pdf-structure.mjs` and `check/ooxml-structure.mjs`, the harnesses the
  PDF and word-processing contracts name. The PDF reader resolves objects
  through the cross-reference table, so a document with bad offsets is reported
  broken rather than read anyway.

- `ingest-results.mjs`, deriving evidence-ledger records from published result
  bundles instead of hand-authoring them. It promotes only what a run actually
  exercised — surfaces, and the states it reached — and never input modality,
  method or functional need, because a result file does not record those.
  Ground truth is resolved by recomputing the content digest from the manifest
  at the bundle's declared revision, read out of git; an unknown revision fails
  closed.

### Changed

- The evidence ledger now holds 72 records ingested from the published
  `functional-scenarios-wave1` bundle. All 72 are expired: they measured the
  234-case corpus, and the `aaa` and `native` families moved the content
  digest. Coverage reports the stale count and the reason rather than reading
  as though no evidence had ever been produced.
- Release metadata records the current scoring policy identifier, and
  `known_gaps` now carries every maturity state instead of representation
  alone.
- `space-coverage.json` and `needs-index.json` report the shared maturity
  vocabulary; representation no longer stands in for execution.
- CI validates and scores the published result examples.
- README coverage figures corrected: `methods` is 15/15 represented, not 14/15,
  since the pipeline family names `regression`.
- Coverage now reports `manual only` as its own category, separating criteria
  that no tool can decide from criteria nobody has built a fixture for yet. No
  WCAG 2.2 criterion reports `NONE` any longer.
- Guided cases carry `guided_criteria`, so a human-judgement check counts as
  coverage without ever becoming an assertion a tool is expected to report.
- Generators run families, then the manifest, then the reports that consume it.
- Proxy representations are labelled: coverage reports `represented_natively`
  and `proxy_only` beside `represented`, and release metadata carries both, so
  a proxy can never be presented as native coverage of the surface it resembles.

## [0.1.0] - 2026-10-13

### Added

- Canonical `corpus-manifest.json` with stable content digests for 234 cases in
  12 fixture families.
- JSON Schema contracts for the corpus manifest and benchmark-result
  interchange format.
- Valid and intentionally invalid result examples enforced by CI.
- Engine-lineage, state-reach, observability, explicit error and privacy fields
  in the public result contract.
- Governance, security, support, citation and third-party attribution policies.
- Structured fixture-proposal and corpus-defect issue forms.
- Apache-2.0 licensing for original project material with explicit W3C
  third-party boundaries and notices.
- Third-party contribution and result-publication guidance, a schema-validation
  CLI and a published-result issue form.
- Deterministic release metadata and SHA-256 checksum assets.
- A tag-gated release publisher, full-history privacy audit and release runbook.
- Four broken/control pipeline-integrity pairs that test sampling, entry
  evaluation, non-vacuous passes and declared flows.
- Eight versioned human and assistive-technology protocols with result and
  independent double-review schemas.

### Changed

- CI installs pinned validation dependencies and validates published contracts.
- The canonical repository is now `cogniumhq/a11y-benchmark`.
- README and release totals now match the 234-case manifest.

[Unreleased]: https://github.com/cogniumhq/a11y-benchmark/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/cogniumhq/a11y-benchmark/releases/tag/v0.1.0
