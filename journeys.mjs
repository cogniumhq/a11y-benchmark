// Journeys: multi-page tasks.
//
// Some criteria cannot be tested on one page, by definition. 3.2.3 Consistent
// Navigation, 3.2.4 Consistent Identification, 3.2.6 Consistent Help and 3.3.7
// Redundant Entry are all statements about the relationship BETWEEN pages. A corpus
// of isolated pages cannot express them at all — not because the rule is hard, but
// because the unit of test is wrong.
//
// Each journey ships a broken and a correct variant of the SAME task, step for step,
// so a difference is attributable to the defect rather than to different content.
// Every step is individually clean apart from the journey-level defect: the point is
// that a page-by-page scan can report every page as fine while the task is unusable.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const DIR = path.join(ROOT, 'journeys');

// The same navigation recurs on each step. Overrides model either a
// changed order or a changed label for a link to the same destination.
const nav = (current, { reorder = false, renameHelp = false, helpLast = false, detailsLabel = 'Details' } = {}) => {
  let items = [
    ['index.html', 'Home'], ['step1.html', 'Search'],
    ['step2.html', detailsLabel], ['step3.html', 'Review'],
  ];
  if (reorder) items = [items[2], items[0], items[3], items[1]];
  const help = renameHelp ? 'Support' : 'Help';
  const links = items.map(([h, t]) =>
    h === current ? `<li><a href="${h}" aria-current="page">${t}</a></li>` : `<li><a href="${h}">${t}</a></li>`);
  const helpLink = `<li><a href="help.html">${help}</a></li>`;
  return `<nav aria-label="Steps"><ul>${helpLast ? links.join('') + helpLink : helpLink + links.join('')}</ul></nav>`;
};

const page = (title, body, { head = '', focusScript = '' } = {}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<link rel="stylesheet" href="../../../fixture.css">${head}
</head>
<body>
${body}
</body>${focusScript ? `\n<script>${focusScript}</script>` : ''}
</html>`;

const shell = (title, navHtml, main) =>
  page(title, `<header>${navHtml}</header>\n<main id="main">\n<h1 tabindex="-1" id="h">${title}</h1>\n${main}\n</main>`);

// A step that moves focus to its heading after navigation — the correct behaviour
// when a route change replaces the main content.
const shellFocused = (title, navHtml, main) =>
  page(title, `<header>${navHtml}</header>\n<main id="main">\n<h1 tabindex="-1" id="h">${title}</h1>\n${main}\n</main>`,
    { focusScript: "document.getElementById('h').focus();" });

const JOURNEYS = [
  {
    id: 'booking',
    label: 'Book a seat',
    journey: 'high-stakes',
    sc: ['3.2.3', '3.3.4', '3.3.7'],
    defect: 'Navigation order changes between steps, the email already given in step 1 is '
      + 'asked for again in step 2, and there is no review before the booking is committed.',
    fixed: 'Navigation keeps a consistent order, previously entered data is carried forward, '
      + 'and a review step precedes submission.',
    steps: {
      broken: [
        ['index.html', 'Book a seat', nav('index.html'),
          `<p>Choose a flight and seat.</p><p><a href="step1.html">Start</a></p>`],
        ['step1.html', 'Search', nav('step1.html', { reorder: true }),
          `<form action="step2.html"><label for="em">Email</label><input id="em" type="email" value="traveller@example.com">
<label for="fl">Flight</label><input id="fl" value="BA117">
<button type="submit">Continue</button></form>`],
        // 3.3.7: asks again for information already provided
        ['step2.html', 'Details', nav('step2.html'),
          `<form action="step3.html"><label for="em2">Email</label><input id="em2" type="email" placeholder="Enter your email again">
<label for="st">Seat</label><input id="st" value="14A">
<button type="submit">Continue</button></form>`],
        // 3.3.4: commits without review or confirmation
        ['step3.html', 'Review', nav('step3.html', { reorder: true }),
          `<p>Press Book to charge your card.</p><button type="button">Book</button>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Book a seat', nav('index.html'),
          `<p>Choose a flight and seat.</p><p><a href="step1.html">Start</a></p>`],
        ['step1.html', 'Search', nav('step1.html'),
          `<p>Step 1 of 3</p><form action="step2.html"><label for="em">Email</label><input id="em" type="email" value="traveller@example.com">
<label for="fl">Flight</label><input id="fl" value="BA117">
<button type="submit">Continue</button></form>`],
        ['step2.html', 'Details', nav('step2.html'),
          `<p>Step 2 of 3</p><form action="step3.html">
<p>Booking for <strong>traveller@example.com</strong>. <a href="step1.html">Change</a></p>
<label for="st">Seat</label><input id="st" value="14A">
<button type="submit">Continue</button></form>`],
        ['step3.html', 'Review', nav('step3.html'),
          `<p>Step 3 of 3</p><h2>Check your booking</h2>
<dl><dt>Flight</dt><dd>BA117</dd><dt>Seat</dt><dd>14A</dd><dt>Total</dt><dd>GBP 42.00</dd></dl>
<p><a href="step2.html">Change details</a></p>
<form action="done.html"><button type="submit">Confirm and pay GBP 42.00</button></form>`],
        ['done.html', 'Booked', nav('index.html'),
          `<div role="status"><p>Seat 14A confirmed on BA117.</p></div>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'signin',
    label: 'Sign in',
    journey: 'auth-challenge',
    sc: ['3.3.8', '2.1.1'],
    defect: 'Authentication depends on a transcription puzzle — copying distorted '
      + 'characters — and the password field blocks paste, which breaks password managers. '
      + 'Both are 3.3.8 failures and both obstruct memory support, reading support and alternative input.',
    fixed: 'No transcription puzzle, paste permitted, autocomplete tokens present so a '
      + 'password manager can fill the form, and an alternative sign-in route offered.',
    steps: {
      broken: [
        ['index.html', 'Sign in', nav('index.html'),
          `<form action="step1.html"><label for="u">Email</label><input id="u" type="email">
<label for="p">Password</label>
<input id="p" type="password" onpaste="return false" oncopy="return false">
<p>Type the characters you see: <span style="letter-spacing:.4em;font-style:italic">x7Qv2b</span></p>
<label for="c">Characters</label><input id="c">
<button type="submit">Sign in</button></form>`],
        ['step1.html', 'Verify', nav('step1.html'),
          `<p>Enter the 6-digit code from memory within 30 seconds.</p>
<label for="o">Code</label><input id="o" onpaste="return false">
<button type="button">Verify</button>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Sign in', nav('index.html'),
          `<form action="step1.html"><label for="u">Email</label>
<input id="u" type="email" autocomplete="username">
<label for="p">Password</label>
<input id="p" type="password" autocomplete="current-password">
<button type="submit">Sign in</button>
<p><a href="step1.html">Email me a sign-in link instead</a></p></form>`],
        ['step1.html', 'Verify', nav('step1.html'),
          `<form action="done.html"><label for="o">Verification code</label>
<input id="o" autocomplete="one-time-code" inputmode="numeric">
<p>The code stays valid for 10 minutes. You can paste it.</p>
<button type="submit">Verify</button></form>`],
        ['done.html', 'Signed in', nav('index.html'),
          `<div role="status"><p>You are signed in.</p></div>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'consistent-help',
    label: 'Consistent help',
    journey: 'help',
    sc: ['3.2.6', '3.2.3', '3.2.4'],
    defect: 'The help link is in a different position on every step and is labelled "Help" on '
      + 'one page and "Support" on another. Both are single-page-invisible: each page in '
      + 'isolation is fine, and the journey is still a 3.2.6 and 3.2.4 failure.',
    fixed: 'Help appears in the same relative order on every page, with the same label.',
    steps: {
      broken: [
        ['index.html', 'Start', nav('index.html'), `<p><a href="step1.html">Continue</a></p>`],
        ['step1.html', 'Search', nav('step1.html', { helpLast: true }), `<p><a href="step2.html">Continue</a></p>`],
        ['step2.html', 'Details', nav('step2.html', { renameHelp: true }), `<p><a href="step3.html">Continue</a></p>`],
        ['step3.html', 'Review', nav('step3.html', { helpLast: true, renameHelp: true }), `<p>Done.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Start', nav('index.html'), `<p><a href="step1.html">Continue</a></p>`],
        ['step1.html', 'Search', nav('step1.html'), `<p><a href="step2.html">Continue</a></p>`],
        ['step2.html', 'Details', nav('step2.html'), `<p><a href="step3.html">Continue</a></p>`],
        ['step3.html', 'Review', nav('step3.html'), `<p>Done.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'destructive',
    label: 'Cancel a booking',
    journey: 'destructive',
    sc: ['3.3.4', '4.1.3'],
    defect: 'A cancel control that acts immediately, with no confirmation, no review of what '
      + 'is about to be lost, no announcement afterwards and no undo.',
    fixed: 'Confirmation step naming the consequence, announced result, and a reversal window.',
    steps: {
      broken: [
        ['index.html', 'Your bookings', nav('index.html'),
          `<p>BA117 — seat 14A</p>
<button id="cancel-booking" type="button">Cancel booking</button>
<p id="cancel-status"></p>
<script>
document.getElementById('cancel-booking').addEventListener('click', () => {
  document.getElementById('cancel-status').textContent = 'BA117 cancelled.';
}, { once: true });
</script>`],
        ['step1.html', 'Cancelled', nav('step1.html'), `<p>Cancelled.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Your bookings', nav('index.html'),
          `<p>BA117 — seat 14A</p><p><a id="cancel-review" href="step1.html">Cancel booking</a></p>`],
        ['step1.html', 'Confirm cancellation', nav('step1.html'),
          `<h2>Cancel BA117?</h2>
<p>Your seat 14A will be released and GBP 42.00 refunded in 5 working days. This cannot be
   undone after 24 hours.</p>
<form id="confirm-cancel" action="step2.html"><button type="submit">Yes, cancel BA117</button></form>
<p><a href="index.html">Keep my booking</a></p>
<p id="cancel-status" role="status"></p>
<p id="cancel-undo" hidden><a href="index.html">Undo this cancellation</a> within 24 hours.</p>
<script>
document.getElementById('confirm-cancel').addEventListener('submit', (event) => {
  event.preventDefault();
  document.getElementById('cancel-status').textContent = 'BA117 cancelled.';
  document.getElementById('cancel-undo').hidden = false;
});
</script>`],
        ['step2.html', 'Cancelled', nav('step2.html'),
          `<div role="status"><h2>BA117 cancelled</h2>
<p>GBP 42.00 will be refunded. <a href="index.html">Undo this cancellation</a> within 24 hours.</p></div>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'consent',
    label: 'Cookie consent',
    journey: 'consent',
    sc: ['2.1.1', '1.3.1'],
    defect: 'A consent banner that covers the page, is not reachable by keyboard, does not '
      + 'receive focus, and whose "reject" option is a styled div while "accept" is a button.',
    fixed: 'A dialog that takes focus, offers reject and accept as equal native controls, and '
      + 'returns focus to the page when dismissed.',
    steps: {
      broken: [
        ['index.html', 'Start', nav('index.html'),
          `<div style="position:fixed;bottom:0;left:0;right:0;background:#1a1a1a;color:#fff;padding:1rem">
  <p>We use cookies.</p>
  <button type="button">Accept all</button>
  <div class="btn" onclick="void 0">Reject</div>
</div>
<p><a href="step1.html">Continue</a></p>`],
        ['step1.html', 'Search', nav('step1.html'), `<p>Results.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Start', nav('index.html'),
          `<dialog id="c" aria-labelledby="ct" open>
  <h2 id="ct">Cookies</h2>
  <p>We use optional cookies to measure usage.</p>
  <form method="dialog">
    <button type="submit" value="reject">Reject optional cookies</button>
    <button type="submit" value="accept">Accept optional cookies</button>
  </form>
</dialog>
<p><a href="step1.html">Continue</a></p>`],
        ['step1.html', 'Search', nav('step1.html'), `<p>Results.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'navigate',
    label: 'Find a page',
    journey: 'navigate',
    // NOT 2.4.1. Every step here carries a <nav> landmark, and a landmark is itself a
    // recognised bypass mechanism (ARIA11), so the control passing is correct. The
    // journey covers 2.4.5 (one route only) and 3.2.4 (the same link in the
    // recurring Steps navigation is labelled differently on one page).
    sc: ['2.4.5', '3.2.4'],
    defect: 'Only one route to any page — no search, no sitemap, no breadcrumb — and the same '
      + 'Details link is labelled Payment on the Search page in the recurring Steps navigation. '
      + 'No skip link, so every page '
      + 'starts with the full navigation.',
    fixed: 'Multiple ways to reach a page, consistent labelling for the same destination, and '
      + 'a skip link.',
    steps: {
      broken: [
        ['index.html', 'Start', nav('index.html'), `<p><a href="step1.html">Flights</a></p>`],
        ['step1.html', 'Search', nav('step1.html', { detailsLabel: 'Payment' }), `<p><a href="step2.html">Air travel</a></p>`],
        ['step2.html', 'Details', nav('step2.html'), `<p><a href="step1.html">Journeys</a></p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Start', nav('index.html'),
          `<p><a href="#main" class="skip">Skip to content</a></p>
<form role="search" action="step1.html"><label for="q">Search</label><input id="q" type="search">
<button type="submit">Search</button></form>
<nav aria-label="Breadcrumb"><ol><li><a href="index.html" aria-current="page">Home</a></li></ol></nav>
<p><a href="step1.html">Flights</a> · <a href="sitemap.html">Site map</a></p>`],
        ['step1.html', 'Search', nav('step1.html'),
          `<nav aria-label="Breadcrumb"><ol><li><a href="index.html">Home</a></li>
<li><a href="step1.html" aria-current="page">Flights</a></li></ol></nav>
<p><a href="step2.html">Flight details</a></p>`],
        ['step2.html', 'Details', nav('step2.html'),
          `<nav aria-label="Breadcrumb"><ol><li><a href="index.html">Home</a></li>
<li><a href="step1.html">Flights</a></li><li><a href="step2.html" aria-current="page">Details</a></li></ol></nav>
<p><a href="step1.html">Flights</a></p>`],
        ['sitemap.html', 'Site map', nav('index.html'),
          `<ul><li><a href="index.html">Home</a></li><li><a href="step1.html">Flights</a></li>
<li><a href="step2.html">Details</a></li><li><a href="help.html">Help</a></li></ul>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'signup',
    label: 'Create an account',
    journey: 'auth-signup',
    sc: ['3.3.7', '3.3.4', '3.3.1'],
    defect: 'Details are re-entered at every step, there is no review before the account is '
      + 'created, and a validation failure on the last step clears everything already typed.',
    fixed: 'Entries carried forward, a review step, and preserved values on failure.',
    steps: {
      broken: [
        ['index.html', 'Create an account', nav('index.html'),
          `<form action="step1.html"><label for="e">Email</label><input id="e" type="email">
<button type="submit">Continue</button></form>`],
        ['step1.html', 'Your details', nav('step1.html'),
          `<form action="step2.html"><label for="e2">Email</label><input id="e2" type="email" placeholder="Enter again">
<label for="n">Name</label><input id="n"><button type="submit">Continue</button></form>`],
        ['step2.html', 'Confirm', nav('step2.html'),
          `<p>Something was wrong. Start again.</p><p><a href="index.html">Start again</a></p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Create an account', nav('index.html'),
          `<p>Step 1 of 3</p><form action="step1.html"><label for="e">Email</label>
<input id="e" type="email" autocomplete="email"><button type="submit">Continue</button></form>`],
        ['step1.html', 'Your details', nav('step1.html'),
          `<p>Step 2 of 3</p><form action="step2.html">
<p>Creating an account for <strong>traveller@example.com</strong>. <a href="index.html">Change</a></p>
<label for="n">Name</label><input id="n" autocomplete="name" value="A Traveller">
<button type="submit">Continue</button></form>`],
        ['step2.html', 'Review', nav('step2.html'),
          `<p>Step 3 of 3</p><dl><dt>Email</dt><dd>traveller@example.com</dd>
<dt>Name</dt><dd>A Traveller</dd></dl>
<p><a href="step1.html">Change details</a></p>
<form action="done.html"><button type="submit">Create account</button></form>`],
        ['done.html', 'Account created', nav('index.html'),
          `<div role="status"><p>Your account is ready.</p></div>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'checkout',
    label: 'Checkout',
    journey: 'commerce',
    sc: ['3.3.4', '3.3.7', '2.4.5'],
    defect: 'No order summary before payment, the delivery address is re-typed despite being '
      + 'on the account, and the only route back to the basket is the browser Back button.',
    fixed: 'Summary before payment, saved address offered, and in-page routes between steps.',
    steps: {
      broken: [
        ['index.html', 'Basket', nav('index.html'),
          `<p>1 x seat upgrade — GBP 42.00</p><p><a href="step1.html">Pay now</a></p>`],
        ['step1.html', 'Payment', nav('step1.html'),
          `<form action="step2.html"><label for="ad">Billing address</label><input id="ad" placeholder="Type your address">
<label for="cd">Card number</label><input id="cd" inputmode="numeric">
<button type="submit">Pay GBP 42.00</button></form>`],
        ['step2.html', 'Paid', nav('step2.html'), `<p>Paid.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Basket', nav('index.html'),
          `<p>Step 1 of 3</p><p>1 x seat upgrade — GBP 42.00</p>
<p><a href="step1.html">Continue to payment</a></p>`],
        ['step1.html', 'Payment', nav('step1.html'),
          `<p>Step 2 of 3</p><form action="step2.html">
<fieldset><legend>Billing address</legend>
<label><input type="radio" name="ad" checked> Use saved address: 1 Example Street</label>
<label><input type="radio" name="ad"> Use a different address</label></fieldset>
<label for="cd">Card number</label><input id="cd" inputmode="numeric" autocomplete="cc-number">
<button type="submit">Continue</button></form>
<p><a href="index.html">Back to basket</a></p>`],
        ['step2.html', 'Review and pay', nav('step2.html'),
          `<p>Step 3 of 3</p><h2>Check your order</h2>
<dl><dt>Item</dt><dd>Seat upgrade</dd><dt>Billing</dt><dd>1 Example Street</dd>
<dt>Total</dt><dd>GBP 42.00</dd></dl>
<p><a href="step1.html">Change payment details</a></p>
<form action="done.html"><button type="submit">Pay GBP 42.00</button></form>`],
        ['done.html', 'Paid', nav('index.html'),
          `<div role="status"><p>Payment of GBP 42.00 received. Receipt sent by email.</p></div>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
  {
    id: 'session',
    label: 'Session timeout',
    journey: 'session',
    sc: ['2.2.1', '2.2.6', '3.3.7'],
    defect: 'The session expires with no warning and the work is lost, with no way to extend '
      + 'and no indication that data was discarded.',
    fixed: 'Warned before expiry, able to extend, and entries preserved across the interruption.',
    steps: {
      broken: [
        ['index.html', 'Your details', nav('index.html'),
          `<form action="step1.html"><label for="n">Name</label><input id="n" value="A Traveller">
<button type="submit">Continue</button></form>`],
        ['step1.html', 'Expired', nav('step1.html'),
          `<p>Your session expired. <a href="index.html">Start again</a>.</p>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
      correct: [
        ['index.html', 'Your details', nav('index.html'),
          `<form action="step1.html"><label for="n">Name</label><input id="n" value="A Traveller">
<button type="submit">Continue</button></form>
<p>Your entries are saved as you go.</p>`],
        ['step1.html', 'Still there?', nav('step1.html'),
          `<div role="alert"><h2>Your session expires in 2 minutes</h2>
<p>Your details have been saved and will still be here.</p>
<button type="button">Give me more time</button></div>
<form action="done.html"><label for="n2">Name</label><input id="n2" value="A Traveller">
<button type="submit">Continue</button></form>`],
        ['done.html', 'Continued', nav('index.html'),
          `<div role="status"><p>Session extended. Nothing was lost.</p></div>`],
        ['help.html', 'Help', nav('help.html'), `<p>Contact support.</p>`],
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// Declared keyboard flows: how to walk each journey (conformis#2055 decision 1).
//
// A case's `steps` say WHICH pages a journey is. They do not say how a person
// moves through it, so a tool that reads a declared journey (a flow-reading
// check, or one that needs to know where a process commits) had nothing to read
// on these cases and abstained. Each case now also ships `flows.yaml` beside its
// pages, and names it in `flows`.
//
// FORMAT. The flows file format Cognium Conformis loads from a subject
// declaration (`flows.file`) and from `a11y:url --flows` (conformis #2363):
// `flows:` is a list, each flow has a `name`, the absolute URL path of its first
// `page`, and `steps` that begin by opening that page. Steps are keyboard only
// (`key`, `type`, `wait-for`, `capture-state`); nothing is clicked. The file
// carries no `subject:`, so any subject that scans one case may declare it, and
// a tool that copies it beside a generated subject sets its own.
//
// THE PAGES ARE NOT CHANGED. Every selector addresses the pages exactly as the
// generator above writes them: ids that were already there, a control's own
// text, and the `aria-current="page"` link each step's navigation already marks
// (a step is identified as loaded by that link, never by a new hook). Same rule
// as state-drivers.json (#46): a corpus that edits its fixtures to be easier to
// drive has made its own cases easier to detect.
//
// WHAT A FLOW DECLARES BEYOND THE STEPS, and only where the page says it:
//   process   the name of the multi-step process (3.3.7 is about "the same
//             process"). The twins share one name.
//   commits   3.3.4's declaration that the process commits (`kind`: legal,
//             financial, data or test), naming the state captured just before
//             the committing action (`final`) and, where the fixture offers it,
//             `reversible: true`. Whether a process commits is not in markup, so
//             a tool that tests 3.3.4 needs it declared. The defect half and its
//             twin declare the same kind and final; only the destructive twin
//             declares `reversible`, because its fixed page offers an undo
//             window and the defect page says there is none.
// A flow never asserts a criterion's result. `criteria` lists what the journey
// is about, both halves alike.
// ---------------------------------------------------------------------------
const TAB_MAX = 20;
const tab = (focused, name) => ({ key: 'Tab', 'repeat-until': name == null ? { focused, max: TAB_MAX } : { focused, name, max: TAB_MAX } });
const enter = { key: 'Enter' };
const type = (text) => ({ type: text });
const state = (name) => ({ 'capture-state': name });
// A step's own navigation marks it with aria-current; done pages say so with role=status
const onStep = (file) => ({ 'wait-for': { selector: `nav a[aria-current="page"][href="${file}"]`, 'or-settle-ms': 3000 } });
const onStatus = { 'wait-for': { selector: '[role=status]', 'or-settle-ms': 3000 } };
const EMAIL = 'traveller@example.com';
const CARD = '4111111111111111';

/** One journey's flow for one variant: its page, process, commits and steps. */
const FLOWS = {
  booking: {
    process: 'book-a-seat',
    commits: { kind: 'financial', final: 'before-book' },
    broken: [
      state('start'), tab('a', 'Start'), enter, onStep('step1.html'),
      state('search'), tab('button', 'Continue'), enter, onStep('step2.html'),
      state('details'), tab('#em2'), type(EMAIL), tab('button', 'Continue'), enter, onStep('step3.html'),
      tab('button', 'Book'), state('before-book'),
    ],
    correct: [
      state('start'), tab('a', 'Start'), enter, onStep('step1.html'),
      state('search'), tab('button', 'Continue'), enter, onStep('step2.html'),
      state('details'), tab('button', 'Continue'), enter, onStep('step3.html'),
      state('review'), tab('button', 'Confirm and pay GBP 42.00'), state('before-book'),
    ],
  },
  signin: {
    process: 'sign-in',
    broken: [
      tab('#u'), type(EMAIL), tab('#p'), type('correct-horse-battery'), tab('#c'), type('x7Qv2b'),
      state('credentials'), tab('button', 'Sign in'), enter, onStep('step1.html'),
      tab('#o'), type('123456'), state('code'), tab('button', 'Verify'), enter, state('verify-pressed'),
    ],
    correct: [
      tab('#u'), type(EMAIL), tab('#p'), type('correct-horse-battery'),
      state('credentials'), tab('button', 'Sign in'), enter, onStep('step1.html'),
      tab('#o'), type('123456'), state('code'), tab('button', 'Verify'), enter, onStatus, state('signed-in'),
    ],
  },
  'consistent-help': {
    process: 'consistent-help',
    broken: 'walk', correct: 'walk',
    walk: [
      state('start'), tab('a', 'Continue'), enter, onStep('step1.html'),
      state('search'), tab('a', 'Continue'), enter, onStep('step2.html'),
      state('details'), tab('a', 'Continue'), enter, onStep('step3.html'),
      state('review'), tab('a[href="help.html"]'), enter, onStep('help.html'), state('help'),
    ],
  },
  destructive: {
    process: 'cancel-a-booking',
    commits: { kind: 'data', final: 'before-cancel' },
    broken: [
      state('bookings'), tab('#cancel-booking'), state('before-cancel'),
      enter, { 'wait-for': { 'or-settle-ms': 400 } }, state('cancelled'),
    ],
    correct: [
      state('bookings'), tab('#cancel-review'), enter, onStep('step1.html'),
      state('confirm'), tab('button', 'Yes, cancel BA117'), state('before-cancel'),
      enter, { 'wait-for': { selector: '#cancel-undo', 'or-settle-ms': 3000 } }, state('cancelled'),
    ],
    // the fixed page offers "Undo this cancellation within 24 hours"; the defect page has no undo
    reversible: { correct: true },
  },
  consent: {
    process: 'cookie-consent',
    broken: [
      state('banner'), tab('button', 'Accept all'), state('accept-focused'),
      tab('a', 'Continue'), enter, onStep('step1.html'), state('search'),
    ],
    correct: [
      state('dialog'), tab('button', 'Reject optional cookies'), state('reject-focused'),
      enter, { 'wait-for': { gone: { selector: 'dialog' }, 'or-settle-ms': 3000 } }, state('dismissed'),
      tab('a', 'Continue'), enter, onStep('step1.html'), state('search'),
    ],
  },
  navigate: {
    process: 'find-a-page',
    broken: [
      state('start'), tab('a', 'Flights'), enter, onStep('step1.html'),
      state('search'), tab('a', 'Air travel'), enter, onStep('step2.html'), state('details'),
    ],
    correct: [
      state('start'), tab('#q'), type('flights'), enter, onStep('step1.html'),
      state('search'), tab('a', 'Flight details'), enter, onStep('step2.html'), state('details'),
    ],
  },
  signup: {
    process: 'create-an-account',
    commits: { kind: 'data', final: 'before-create' },
    broken: [
      tab('#e'), type(EMAIL), state('email'), tab('button', 'Continue'), enter, onStep('step1.html'),
      tab('#e2'), type(EMAIL), tab('#n'), type('A Traveller'), tab('button', 'Continue'), state('before-create'),
      enter, onStep('step2.html'), state('start-again'),
    ],
    correct: [
      tab('#e'), type(EMAIL), state('email'), tab('button', 'Continue'), enter, onStep('step1.html'),
      state('details'), tab('button', 'Continue'), enter, onStep('step2.html'),
      state('review'), tab('button', 'Create account'), state('before-create'),
    ],
  },
  checkout: {
    process: 'checkout',
    commits: { kind: 'financial', final: 'before-pay' },
    broken: [
      state('basket'), tab('a', 'Pay now'), enter, onStep('step1.html'),
      tab('#ad'), type('1 Example Street'), tab('#cd'), type(CARD), tab('button', 'Pay GBP 42.00'), state('before-pay'),
    ],
    correct: [
      state('basket'), tab('a', 'Continue to payment'), enter, onStep('step1.html'),
      tab('#cd'), type(CARD), state('payment'), tab('button', 'Continue'), enter, onStep('step2.html'),
      state('review'), tab('button', 'Pay GBP 42.00'), state('before-pay'),
    ],
  },
  session: {
    process: 'session-details',
    broken: [
      state('details'), tab('button', 'Continue'), enter, onStep('step1.html'),
      state('expired'), tab('a', 'Start again'), enter, onStep('index.html'), state('restarted'),
    ],
    correct: [
      state('details'), tab('button', 'Continue'), enter, onStep('step1.html'),
      state('warned'), tab('button', 'Give me more time'), enter, state('extended'),
      tab('button', 'Continue'), enter, onStatus, state('continued'),
    ],
  },
};

/** The declared flow of one case, in the flows format (one flow per case). */
function flowOf(j, variant) {
  const spec = FLOWS[j.id];
  if (!spec) throw new Error(`journey ${j.id} declares no flow`);
  const body = spec[variant] === 'walk' ? spec.walk : spec[variant];
  const page = `/journeys/${j.id}/${variant}/index.html`;
  const flow = {
    name: `${j.id}-${variant}`,
    page,
    process: spec.process,
    criteria: j.sc,
    ...(spec.commits ? { commits: { ...spec.commits, ...(spec.reversible?.[variant] ? { reversible: true } : {}) } } : {}),
    steps: [{ open: page }, ...body],
  };
  // a flow that names a `final` it never captures, or a page it never opens, is a generator bug
  const captured = flow.steps.filter((s) => 'capture-state' in s).map((s) => s['capture-state']);
  if (flow.commits && !captured.includes(flow.commits.final)) throw new Error(`${flow.name}: commits.final ${flow.commits.final} is not captured`);
  if (new Set(captured).size !== captured.length) throw new Error(`${flow.name}: a state name is captured twice`);
  return flow;
}

// YAML by hand, no dependency: block style for the flow, flow style for a step.
// JSON strings and numbers are valid YAML scalars, so every scalar is JSON.
const scalar = (v) => JSON.stringify(v);
const inline = (v) => (v && typeof v === 'object' && !Array.isArray(v)
  ? `{ ${Object.entries(v).map(([k, x]) => `${k}: ${inline(x)}`).join(', ')} }`
  : Array.isArray(v) ? `[${v.map(inline).join(', ')}]` : scalar(v));
function flowsYaml(j, variant, flow) {
  return [
    `# ${j.label} — ${variant}: the declared keyboard flow of journey-${j.id}-${variant}.`,
    '# Generated by journeys.mjs; do not edit. Format: Cognium Conformis subject flows',
    '# (`flows.file`, `a11y:url --flows`). The pages are not changed to suit it.',
    'flows:',
    `  - name: ${scalar(flow.name)}`,
    `    page: ${scalar(flow.page)}`,
    `    process: ${scalar(flow.process)}`,
    `    criteria: ${inline(flow.criteria)}`,
    ...(flow.commits ? [`    commits: ${inline(flow.commits)}`] : []),
    '    steps:',
    ...flow.steps.map((s) => `      - ${inline(s)}`),
    '',
  ].join('\n');
}

fs.rmSync(DIR, { recursive: true, force: true });

const cases = [];
const flowCount = { flows: 0, steps: 0 };
for (const j of JOURNEYS) {
  for (const variant of ['broken', 'correct']) {
    const dir = path.join(DIR, j.id, variant);
    fs.mkdirSync(dir, { recursive: true });
    const note = variant === 'broken' ? j.defect : j.fixed;
    for (const [file, title, navHtml, main] of j.steps[variant]) {
      const header = `<!--\n  ${j.label} — ${variant} — ${title}\n  WCAG: ${j.sc.join(', ')}\n`
        + `  JOURNEY-LEVEL: this page in isolation may be clean. The defect is in the\n`
        + `  relationship between steps.\n  ${note}\n-->\n`;
      const render = variant === 'correct' ? shellFocused : shell;
      fs.writeFileSync(path.join(dir, file), header + render(title, navHtml, main));
    }
    const flow = flowOf(j, variant);
    fs.writeFileSync(path.join(dir, 'flows.yaml'), flowsYaml(j, variant, flow));
    flowCount.flows += 1;
    flowCount.steps += flow.steps.length;
    cases.push({
      id: `journey-${j.id}-${variant}`,
      mode: variant === 'broken' ? 'tp' : 'safe',
      path: `journeys/${j.id}/${variant}/index.html`,
      // a journey is a SET of pages; a scanner must follow it, not grade one page
      entry: `journeys/${j.id}/${variant}/index.html`,
      steps: j.steps[variant].map(([f]) => `journeys/${j.id}/${variant}/${f}`),
      // how to walk it by keyboard: the flows file beside the pages (conformis#2055)
      flows: `journeys/${j.id}/${variant}/flows.yaml`,
      surface: 'web',
      journey: j.journey,
      ui_state: 'default',
      method: ['crawl', 'interaction', 'state-exploration', 'runtime-dom'],
      input_at: ['keyboard', 'sr-nvda'],
      min_criteria: variant === 'broken' ? Object.fromEntries(j.sc.map((s) => [s, 1])) : {},
      must_not_report: variant === 'correct' ? j.sc : [],
      expected_outcome: variant === 'broken' ? 'fail' : 'pass',
      scope: 'multi-page',
      notes: note,
    });
  }
}

fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(path.join(DIR, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>journey fixtures</title><link rel="stylesheet" href="../fixture.css"></head>
<body><main><h1>journey fixtures</h1>
<p>Multi-page tasks. <strong>Some criteria here cannot be tested on a single page by
definition</strong> — 3.2.3 Consistent Navigation, 3.2.4 Consistent Identification,
3.2.6 Consistent Help and 3.3.7 Redundant Entry are all statements about the
relationship between pages.</p>
<p>Each step is individually clean apart from the journey-level defect. A page-by-page
scan can report every page as fine while the task is unusable.</p>
<ul>${JOURNEYS.map((j) => `<li><strong>${j.label}</strong> — ${j.sc.join(', ')}<br>
  <a href="${j.id}/broken/index.html">broken</a> ·
  <a href="${j.id}/correct/index.html">correct</a></li>`).join('\n')}</ul>
</main><footer><p><a href="../index.html">Back to the index</a></p></footer></body></html>`);

fs.writeFileSync(path.join(ROOT, 'journeys.json'), JSON.stringify({
  description: 'Multi-page task fixtures. Carries criteria that cannot be expressed on a '
    + 'single page: 3.2.3, 3.2.4, 3.2.6 and 3.3.7 are about the relationship between pages. '
    + 'Each case is a SET of pages with an entry point, not one page.',
  generated: new Date().toISOString().slice(0, 10),
  counts: {
    journeys: JOURNEYS.length, cases: cases.length,
    pages: cases.reduce((n, c) => n + c.steps.length, 0),
    flows: flowCount.flows,
  },
  cases,
}, null, 2) + '\n');

const scs = [...new Set(JOURNEYS.flatMap((j) => j.sc))].sort();
console.log(`${JOURNEYS.length} journeys → ${cases.length} cases, ${cases.reduce((n, c) => n + c.steps.length, 0)} pages`);
console.log(`journey types: ${[...new Set(JOURNEYS.map((j) => j.journey))].join(', ')}`);
console.log(`criteria: ${scs.join(' ')}`);
console.log(`of which single-page-impossible: 3.2.3, 3.2.4, 3.2.6, 3.3.7`);
console.log(`declared flows: ${flowCount.flows} (${flowCount.steps} steps), one per case, in each case's flows.yaml`);
