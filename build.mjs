// Generates the fixture corpus. Re-runnable: every page here is produced by this file,
// so a fixture is never hand-edited out of sync with the manifest.
import fs from 'node:fs';
import path from 'node:path';
import './pipeline.mjs';
import { BOUNDARY_SHAPES } from './boundary-shapes.mjs';

const ROOT = path.dirname(new URL(import.meta.url).pathname);

const page = (title, body, {
  head = '',
  lang = 'en',
  viewport = 'width=device-width,initial-scale=1',
  documentTitle = title,
  beforeMain = '',
} = {}) =>
  `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="${viewport}">
${documentTitle === null ? '' : `<title>${documentTitle}</title>`}
<link rel="stylesheet" href="../fixture.css">${head}
</head>
<body>
${beforeMain ? `${beforeMain}\n` : ''}<main>
<h1>${title}</h1>
${body}
</main>
<footer><p><a href="../index.html">Back to the index</a></p></footer>
</body>
</html>`;

/** Each entry: the page, the criteria it is about, and whether a control SHOULD fire. */
const FIXTURES = [
  // ───────────────────────── keyboard: the div-instead-of-control family
  {
    dir: 'keyboard', file: 'div_button.html', expect: 'flag',
    sc: ['2.1.1', '4.1.2'], manual: ['#18', '#19'],
    title: 'Button that is a div',
    note: 'Visually a button, structurally a styled div. No tabindex, no role, no keyboard activation.',
    body: `<div class="btn" onclick="void 0">Search flights</div>
<p><a href="./safe_native_button.html">The correct version</a></p>`,
  },
  {
    dir: 'keyboard', file: 'safe_native_button.html', expect: 'clean',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'Button that is a button',
    note: 'Negative control for div_button.html. A control that flags this is a false positive.',
    body: `<button type="button">Search flights</button>`,
  },
  {
    dir: 'keyboard', file: 'div_text_field.html', expect: 'flag',
    sc: ['2.1.1', '1.3.1', '4.1.2'], manual: ['#4', '#5', '#6', '#7', '#8', '#9'],
    title: 'Text field that is a div',
    note: 'Origin and destination pickers built from nested divs. No input element, no programmatic relationship.',
    body: `<div class="field" onclick="void 0"><span class="lbl">From</span><div class="val">Delhi</div></div>
<div class="field" onclick="void 0"><span class="lbl">To</span><div class="val">Mumbai</div></div>
<p><a href="./safe_native_text_field.html">The correct version</a></p>`,
  },
  {
    dir: 'keyboard', file: 'safe_native_text_field.html', expect: 'clean',
    sc: ['2.1.1', '1.3.1', '4.1.2'], manual: [],
    title: 'Text field that is an input',
    note: 'Negative control for div_text_field.html.',
    body: `<p><label for="from">From</label> <input id="from" value="Delhi"></p>
<p><label for="to">To</label> <input id="to" value="Mumbai"></p>`,
  },
  {
    dir: 'keyboard', file: 'div_date_fields.html', expect: 'flag',
    sc: ['2.1.1'], manual: ['#10', '#11'],
    title: 'Date pickers that are divs',
    note: 'Departure and return, each a clickable div with no focusable control inside.',
    body: `<div class="field" onclick="void 0"><span class="lbl">Departure</span><div class="val">12 Oct</div></div>
<div class="field" onclick="void 0"><span class="lbl">Return</span><div class="val">19 Oct</div></div>`,
  },
  {
    dir: 'keyboard', file: 'safe_native_date_fields.html', expect: 'clean',
    sc: ['2.1.1'], manual: [],
    title: 'Date pickers using native inputs',
    note: 'Negative control for div_date_fields.html. Both controls are named and keyboard reachable.',
    body: `<p><label for="depart">Departure</label> <input id="depart" type="date" value="2026-10-12"></p>
<p><label for="return">Return</label> <input id="return" type="date" value="2026-10-19"></p>`,
  },
  {
    dir: 'keyboard', file: 'div_travellers.html', expect: 'flag',
    sc: ['2.1.1'], manual: ['#12'],
    title: 'Travellers and class, nested clickable divs',
    note: 'A disclosure built from nested divs, none of them focusable.',
    body: `<div class="field" onclick="void 0"><div><div class="val">1 Traveller, Economy</div></div></div>`,
  },
  {
    dir: 'keyboard', file: 'safe_native_travellers.html', expect: 'clean',
    sc: ['2.1.1'], manual: [],
    title: 'Travellers and class disclosure using a button',
    note: 'Negative control for div_travellers.html. A native button exposes a keyboard-operable disclosure.',
    body: `<button type="button" aria-expanded="false" aria-controls="traveller-options"
  onclick="var p=document.getElementById('traveller-options');var open=this.getAttribute('aria-expanded')==='true';this.setAttribute('aria-expanded',String(!open));p.hidden=open">1 Traveller, Economy</button>
<div id="traveller-options" hidden><p>Traveller and cabin options.</p></div>`,
  },
  {
    dir: 'keyboard', file: 'div_checkbox.html', expect: 'flag',
    sc: ['2.1.1', '4.1.2'], manual: ['#13', '#14'],
    title: 'Checkbox that is a styled div',
    note: 'No native checkbox, no role, no checked state exposed.',
    body: `<div class="checkbox" onclick="void 0"><span class="box"></span> Travelling for work</div>
<p><a href="./safe_native_checkbox.html">The correct version</a></p>`,
  },
  {
    dir: 'keyboard', file: 'safe_native_checkbox.html', expect: 'clean',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'Checkbox that is a checkbox',
    note: 'Negative control for div_checkbox.html.',
    body: `<p><input type="checkbox" id="work"> <label for="work">Travelling for work</label></p>`,
  },
  {
    dir: 'keyboard', file: 'div_fare_cards.html', expect: 'flag',
    sc: ['2.1.1'], manual: ['#15', '#16', '#17'],
    title: 'Selectable cards that are divs',
    // Fare TYPES, not passenger categories. Sample content in a public repo should
    // not label groups of people — especially not in a page demonstrating broken code.
    note: 'Fare options presented as cards. Pointer-operable, not keyboard reachable.',
    body: `<div class="card" onclick="void 0">Flexible</div>
<div class="card" onclick="void 0">Standard</div>
<div class="card" onclick="void 0">Saver</div>`,
  },
  {
    dir: 'keyboard', file: 'safe_native_fare_options.html', expect: 'clean',
    sc: ['2.1.1'], manual: [],
    title: 'Selectable fare options using radio buttons',
    note: 'Negative control for div_fare_cards.html. The option group uses native keyboard-operable controls.',
    body: `<fieldset><legend>Fare type</legend>
  <label><input type="radio" name="fare" value="flexible"> Flexible</label>
  <label><input type="radio" name="fare" value="standard" checked> Standard</label>
  <label><input type="radio" name="fare" value="saver"> Saver</label>
</fieldset>`,
  },
  {
    dir: 'keyboard', file: 'role_tab_no_tablist.html', expect: 'flag',
    sc: ['2.1.1', '4.1.2'], manual: ['#1', '#2', '#3'],
    title: 'role=tab on non-focusable divs, no tablist',
    note: 'The ARIA role is asserted without the structure or the keyboard behaviour that makes it true.',
    body: `<div>
  <div role="tab">Flights</div>
  <div role="tab">Hotels</div>
  <div role="tab">Buses</div>
</div>
<p><a href="./safe_roving_tabindex.html">The correct version</a></p>`,
  },
  {
    dir: 'keyboard', file: 'safe_roving_tabindex.html', expect: 'clean',
    sc: ['2.1.1', '2.4.3'], manual: [],
    title: 'Roving tabindex, APG-correct',
    note: 'tabindex="-1" here is CORRECT authoring: the APG tabs pattern keeps exactly one tab in '
      + 'the tab order and moves between them with arrow keys. A scanner that reports these as '
      + '"not keyboard reachable" is producing a false positive. See WAI-ARIA Authoring Practices, '
      + 'Tabs pattern, and the Keyboard Interaction section of the Grid pattern.',
    body: `<div role="tablist" aria-label="Travel modes">
  <button role="tab" tabindex="0"  aria-selected="true">Flights</button>
  <button role="tab" tabindex="-1" aria-selected="false">Hotels</button>
  <button role="tab" tabindex="-1" aria-selected="false">Buses</button>
</div>`,
  },
  {
    dir: 'keyboard', file: 'safe_custom_button.html', expect: 'clean',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'Div button done properly',
    note: 'A div CAN be a button: role, tabindex and key handling all present. Negative control.',
    body: `<div role="button" tabindex="0" onkeydown="void 0" onclick="void 0">Search flights</div>`,
  },
  {
    dir: 'keyboard', file: 'focus_not_visible.html', expect: 'flag',
    sc: ['2.4.7'], manual: ['#20'],
    title: 'Focus indicator suppressed',
    note: 'Focusable controls whose focus ring is removed in CSS.',
    body: `<style>.nofocus:focus{outline:none;box-shadow:none}</style>
<button class="nofocus">One</button> <button class="nofocus">Two</button>`,
  },
  {
    dir: 'keyboard', file: 'safe_focus_visible.html', expect: 'clean',
    sc: ['2.4.7'], manual: [],
    title: 'Visible keyboard focus indicator',
    note: 'Negative control for focus_not_visible.html. The shared fixture styling preserves a visible outline.',
    body: `<button>One</button> <button>Two</button>`,
  },
  {
    dir: 'keyboard', file: 'focus_obscured.html', expect: 'flag',
    sc: ['2.4.11'], manual: ['#21'],
    title: 'Focused control hidden behind a sticky bar',
    note: 'The final control receives focus in a fixed position entirely behind a sticky footer, so the control and focus indicator are not visible. 2.4.11 is new in WCAG 2.2.',
    body: `<style>
.focus-target{position:fixed;bottom:24px;left:1rem;z-index:1}
.sticky{position:fixed;z-index:2;bottom:0;left:0;right:0;height:90px;background:#222;color:#fff}
</style>
${Array.from({ length: 12 }, (_, i) => `<p><button${i === 11 ? ' class="focus-target"' : ''}>Control ${i + 1}</button></p>`).join('\n')}
<div class="sticky">Sticky footer that covers the last control</div>`,
  },
  {
    dir: 'keyboard', file: 'safe_focus_not_obscured.html', expect: 'clean',
    sc: ['2.4.11'], manual: [],
    title: 'Focused controls remain visible above a sticky bar',
    note: 'Negative control for focus_obscured.html. Scroll spacing keeps the focused control above the overlay.',
    body: `<style>
html{scroll-padding-bottom:110px}
body{padding-bottom:110px}
button{scroll-margin-bottom:110px}
.focus-target{position:fixed;bottom:110px;left:1rem;z-index:1}
.sticky{position:fixed;z-index:2;bottom:0;left:0;right:0;height:90px;background:#222;color:#fff}
</style>
${Array.from({ length: 12 }, (_, i) => `<p><button${i === 11 ? ' class="focus-target"' : ''}>Control ${i + 1}</button></p>`).join('\n')}
<div class="sticky">Sticky footer with reserved focus space</div>`,
  },

  // ───────────────────────── capture: can the scanner even see the page?
  {
    dir: 'capture', file: 'client_mounted.html', expect: 'flag',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'Widget mounted by script after load',
    note: 'The served HTML is a shell. Everything testable appears only after JS runs. '
      + 'Exercises whether the capture holds pre- or post-hydration markup.',
    body: `<div id="root"><p>Loading…</p></div>`,
    head: `
<script>
  addEventListener('DOMContentLoaded', () => {
    document.getElementById('root').innerHTML =
      '<div class="btn" onclick="void 0">Search flights</div>' +
      '<div role="tab">Flights</div>';
  });
</script>`,
  },
  {
    dir: 'capture', file: 'safe_server_rendered.html', expect: 'clean',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'Same widget, server-rendered and correct',
    note: 'Negative control for client_mounted.html: identical UI, present in the served bytes.',
    body: `<div role="tablist" aria-label="Travel modes"><button role="tab" aria-selected="true">Flights</button></div>
<button type="button">Search flights</button>`,
  },
  {
    dir: 'capture', file: 'link_heavy.html', expect: 'clean',
    sc: ['2.4.3'], manual: [],
    title: '450 native links',
    note: 'Every link is natively focusable, so a tab-order walk must report applicable > 0. '
      + 'If it reports 0 here, the walk is broken independently of page scale.',
    body: Array.from({ length: 450 }, (_, i) => `<a href="#p${i}">Product ${i}</a>`).join('\n'),
  },

  // ───────────────────────── static: what automation found that manual testing did not
  {
    dir: 'static', file: 'viewport_no_zoom.html', expect: 'flag',
    sc: ['1.4.4'], manual: [],
    title: 'Viewport blocks zoom',
    note: 'Found by automation, absent from the manual sheet. Flat AA failure.',
    body: `<p>This page caps zoom below 2x in its viewport meta.</p>`,
    viewport: 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no',
  },
  {
    dir: 'static', file: 'safe_viewport.html', expect: 'clean',
    sc: ['1.4.4'], manual: [],
    title: 'Viewport allows zoom',
    note: 'Negative control for viewport_no_zoom.html.',
    body: `<p>This page does not restrict zoom.</p>`,
  },
  {
    dir: 'static', file: 'viewport_maximum_scale_only.html', expect: 'flag',
    sc: ['1.4.4'], manual: [],
    title: 'Viewport maximum-scale caps zoom below 200 percent',
    note: 'Open quay timetable notice. The viewport meta sets only maximum-scale=1.5, with no user-scalable key, so zoom is capped below the 200 percent resize text requires; a combined maximum-scale and user-scalable=no page is viewport_no_zoom.html. Observable from the parsed viewport keys; aligns with WCAG 2.2 SC 1.4.4 and W3C ACT rule b4f0c3 (Meta viewport allows for zoom, Expectation 2). Expected instances: 1.',
    body: `<p>Open quay timetable notice for Example City harbour. Sailings are listed in the printed notice and on the quay board.</p>`,
    viewport: 'width=device-width,initial-scale=1,maximum-scale=1.5',
  },
  {
    dir: 'static', file: 'safe_viewport_maximum_scale.html', expect: 'clean',
    sc: ['1.4.4'], manual: [],
    title: 'Viewport maximum-scale allows 200 percent zoom',
    note: 'Negative control for viewport_maximum_scale_only.html. The same open quay timetable notice allows zoom to 200 percent through maximum-scale=2, so it must not report 1.4.4 for this shape.',
    body: `<p>Open quay timetable notice for Example City harbour. Sailings are listed in the printed notice and on the quay board.</p>`,
    viewport: 'width=device-width,initial-scale=1,maximum-scale=2',
  },
  {
    dir: 'static', file: 'img_no_alt.html', expect: 'flag',
    sc: ['1.1.1'], manual: [],
    title: 'Images with no accessible name',
    note: 'No alt, no aria-label, no declared decorative intent.',
    body: `<img src="../pixel.png"><img src="../pixel.png"><img src="../pixel.png">
<p><a href="./safe_img.html">The correct version</a></p>`,
  },
  {
    dir: 'static', file: 'safe_img.html', expect: 'clean',
    sc: ['1.1.1'], manual: [],
    title: 'Images named or declared decorative',
    note: 'Negative control for img_no_alt.html.',
    body: `<img src="../pixel.png" alt="Airline logo"><img src="../pixel.png" alt="" role="presentation">`,
  },
  {
    dir: 'static', file: 'anim_no_reduced_motion.html', expect: 'flag',
    sc: ['2.2.2'], manual: [],
    title: 'Indefinite animation with no reduced-motion guard',
    note: '2.2.2 allows 5s. These run forever and no prefers-reduced-motion rule turns them off.',
    body: `<style>
@keyframes spin{to{transform:rotate(360deg)}}
.spinner{animation:spin 1s linear infinite}
.pulse{animation:pulse 2s ease-in-out infinite}
@keyframes pulse{50%{opacity:.4}}
</style>
<div class="spinner">spinning</div><div class="pulse">pulsing</div>`,
  },
  {
    dir: 'static', file: 'safe_anim_reduced_motion.html', expect: 'clean',
    sc: ['2.2.2'], manual: [],
    title: 'Animation guarded by prefers-reduced-motion',
    note: 'Negative control for anim_no_reduced_motion.html.',
    body: `<style>
@keyframes spin{to{transform:rotate(360deg)}}
.spinner{animation:spin 1s linear infinite}
@media (prefers-reduced-motion: reduce){.spinner{animation:none}}
</style>
<div class="spinner">spinning</div>`,
  },
  {
    dir: 'static', file: 'field_no_visible_label.html', expect: 'flag',
    sc: ['3.3.2'], manual: [],
    title: 'Form fields with no visible label',
    note: 'Placeholder text is not a label.',
    body: `<input placeholder="Coupon code"><input placeholder="GST number">`,
  },
  {
    dir: 'static', file: 'safe_field_visible_label.html', expect: 'clean',
    sc: ['3.3.2'], manual: [],
    title: 'Form fields with persistent visible labels',
    note: 'Negative control for field_no_visible_label.html. Each instruction remains visible and is programmatically associated.',
    body: `<p><label for="coupon">Coupon code</label> <input id="coupon"></p>
<p><label for="tax-number">Tax number</label> <input id="tax-number"></p>`,
  },
  {
    dir: 'static', file: 'lang_missing.html', expect: 'flag',
    sc: ['3.1.1'], manual: [],
    title: 'No language declared',
    note: 'The html element carries no lang attribute.',
    body: `<p>This page does not declare its language.</p>`,
    lang: '',
  },
  {
    dir: 'static', file: 'safe_lang_declared.html', expect: 'clean',
    sc: ['3.1.1'], manual: [],
    title: 'Page language declared',
    note: 'Negative control for lang_missing.html. The document language is declared on the html element.',
    body: `<p>This page declares its language.</p>`,
    lang: 'en',
  },
  {
    dir: 'static', file: 'bypass_blocks_missing.html', expect: 'flag',
    sc: ['2.4.1'], manual: [],
    title: 'Repeated navigation without a bypass',
    note: 'Site-wide navigation with many links precedes the bulletin content, and no skip link or other bypass mechanism is provided.',
    beforeMain: `<nav aria-label="Example travel site">
<ul>
<li><a href="#routes">Routes</a></li>
<li><a href="#fleet">Fleet status</a></li>
<li><a href="#stations">Stations</a></li>
<li><a href="#fares">Fares</a></li>
<li><a href="#timetables">Timetables</a></li>
<li><a href="#delays">Service notices</a></li>
<li><a href="#access">Station access</a></li>
<li><a href="#help">Help centre</a></li>
</ul>
</nav>`,
    body: `<section id="bulletin">
<h2 id="bulletin-start">Riverside line evening bulletin</h2>
<p>Trains depart Example City Central every twelve minutes until 23:00.</p>
</section>`,
  },
  {
    dir: 'static', file: 'safe_bypass_blocks_skip_link.html', expect: 'clean',
    sc: ['2.4.1'], manual: [],
    title: 'Skip link bypasses repeated navigation',
    note: 'Negative control for bypass_blocks_missing.html. The first focusable control is a skip link that targets the main bulletin region.',
    head: `<style>.skip-link { position: absolute; left: 0; top: 0; }</style>`,
    beforeMain: `<a class="skip-link" href="#bulletin-start">Skip to bulletin</a>
<nav aria-label="Example travel site">
<ul>
<li><a href="#routes">Routes</a></li>
<li><a href="#fleet">Fleet status</a></li>
<li><a href="#stations">Stations</a></li>
<li><a href="#fares">Fares</a></li>
<li><a href="#timetables">Timetables</a></li>
<li><a href="#delays">Service notices</a></li>
<li><a href="#access">Station access</a></li>
<li><a href="#help">Help centre</a></li>
</ul>
</nav>`,
    body: `<section id="bulletin">
<h2 id="bulletin-start">Riverside line evening bulletin</h2>
<p>Trains depart Example City Central every twelve minutes until 23:00.</p>
</section>`,
  },
  {
    dir: 'static', file: 'page_title_missing.html', expect: 'flag',
    sc: ['2.4.2'], manual: [],
    title: 'Travel search results',
    note: 'The visible page has a heading, but the document has no title element for browser tabs and history.',
    body: `<p>12 synthetic results.</p>`,
    documentTitle: null,
  },
  {
    dir: 'static', file: 'safe_page_title.html', expect: 'clean',
    sc: ['2.4.2'], manual: [],
    title: 'Travel search results',
    note: 'Negative control for page_title_missing.html. The document title identifies the page purpose.',
    body: `<p>12 synthetic results.</p>`,
    documentTitle: 'Travel search results',
  },
  {
    dir: 'static', file: 'empty_page_title_whitespace.html', expect: 'flag',
    sc: ['2.4.2'], manual: [],
    title: 'Example Tours landing page with a whitespace-only title',
    note: 'The document holds a title element containing only spaces and a line break, so tabs, history and page lists expose an empty page name. Aligns with W3C ACT rule 2779a5 (HTML page has non-empty title). Expected instances: 1.',
    body: `<p>Example Tours runs fictional day trips from Example City.</p>
<p><a href="./safe_page_title_whitespace.html">The version with a descriptive title</a></p>`,
    documentTitle: '   \n   ',
  },
  {
    dir: 'static', file: 'safe_page_title_whitespace.html', expect: 'clean',
    sc: ['2.4.2'], manual: [],
    title: 'Example Tours landing page with a descriptive title',
    note: 'Negative control for empty_page_title_whitespace.html. The same landing page carries a descriptive title element, so tabs, history and page lists can identify the page.',
    body: `<p>Example Tours runs fictional day trips from Example City.</p>`,
    documentTitle: 'Example Tours landing page',
  },
  {
    dir: 'static', file: 'text_low_contrast.html', expect: 'flag',
    sc: ['1.4.3'], manual: [],
    title: 'Low-contrast instructions',
    note: 'Instruction text uses #aaaaaa on white, a contrast ratio below the 4.5:1 requirement for normal text.',
    body: `<p style="color:#aaa;background:#fff">Choose a departure time to continue.</p>`,
  },
  {
    dir: 'static', file: 'safe_text_contrast.html', expect: 'clean',
    sc: ['1.4.3'], manual: [],
    title: 'Readable-contrast instructions',
    note: 'Negative control for text_low_contrast.html. Instruction text uses a contrast ratio above 4.5:1.',
    body: `<p style="color:#333;background:#fff">Choose a departure time to continue.</p>`,
  },
  {
    dir: 'static', file: 'text_contrast_enhanced_below.html', expect: 'flag',
    sc: ['1.4.6'], manual: [],
    title: 'Body text below enhanced contrast',
    note: 'The same normal-size instruction text uses #767676 on white (about 4.54:1): it clears WCAG 1.4.3 but fails the 7:1 enhanced-contrast threshold in WCAG 2.2 SC 1.4.6. Observable from computed text and background colours; aligns with W3C Understanding SC 1.4.6 and ACT rules afw4f7 and 09o5cg. Expected instances: 1.',
    body: `<p style="color:#767676;background:#fff">Choose a departure time to continue.</p>`,
  },
  {
    dir: 'static', file: 'safe_text_contrast_enhanced.html', expect: 'clean',
    sc: ['1.4.6'], manual: [],
    title: 'Body text meeting enhanced contrast',
    note: 'Negative control for text_contrast_enhanced_below.html. The same normal-size instruction text uses #595959 on white (about 7:1), meeting the WCAG 2.2 SC 1.4.6 enhanced-contrast threshold.',
    body: `<p style="color:#595959;background:#fff">Choose a departure time to continue.</p>`,
  },
  {
    dir: 'static', file: 'brand_wordmark_image_of_text.html', expect: 'flag',
    sc: ['1.4.9'], manual: [],
    title: 'Brand wordmark rendered as an image',
    note: '1.4.9. The ferry operator wordmark is a rasterized image of text; the same styling could be presented as HTML text. A logotype exception applies at 1.4.5 but not at 1.4.9, so this fails the no-exception criterion. Aligns with WCAG 2.2 SC 1.4.9 (Images of Text (No Exception)) and W3C ACT rule 0va7u6 (HTML images contain no text). Expected instances: 1.',
    body: `<p><img src="data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22260%22%20height%3D%2240%22%3E%3Crect%20width%3D%22260%22%20height%3D%2240%22%20fill%3D%22%230b2c4f%22%2F%3E%3Ctext%20x%3D%22130%22%20y%3D%2227%22%20text-anchor%3D%22middle%22%20font-family%3D%22system-ui%2Csans-serif%22%20font-size%3D%2220%22%20font-weight%3D%22700%22%20letter-spacing%3D%222%22%20fill%3D%22%23ffffff%22%3EHARBORLIGHT%20FERRIES%3C%2Ftext%3E%3C%2Fsvg%3E" width="260" height="40" alt="Harborlight Ferries"> operator wordmark. Timetables and fares follow below.</p>
<p><a href="./safe_brand_wordmark_text.html">The correct version</a></p>`,
  },
  {
    dir: 'static', file: 'safe_brand_wordmark_text.html', expect: 'clean',
    sc: ['1.4.9'], manual: [],
    title: 'Brand wordmark as styled text',
    note: 'Negative control for brand_wordmark_image_of_text.html. The same wordmark is real text with CSS instead of an image.',
    body: `<p aria-label="Harborlight Ferries operator wordmark"><span style="display:inline-block;background:#0b2c4f;color:#fff;font-weight:700;letter-spacing:2px;padding:0.35rem 0.9rem;font-size:1.25rem">HARBORLIGHT FERRIES</span> operator wordmark. Timetables and fares follow below.</p>`,
  },
  {
    dir: 'static', file: 'input_purpose_missing.html', expect: 'flag',
    sc: ['1.3.5'], manual: [],
    title: 'Common input purpose not identified',
    note: 'Common contact fields have visible labels but omit machine-readable input-purpose tokens.',
    body: `<p><label for="contact-name">Name</label> <input id="contact-name" name="contact-name" type="text"></p>
<p><label for="contact-email">Email</label> <input id="contact-email" name="contact-email" type="email"></p>`,
  },
  {
    dir: 'static', file: 'safe_input_purpose.html', expect: 'clean',
    sc: ['1.3.5'], manual: [],
    title: 'Common input purpose identified',
    note: 'Negative control for input_purpose_missing.html. Standard autocomplete tokens identify each input purpose.',
    body: `<p><label for="contact-name-safe">Name</label> <input id="contact-name-safe" name="contact-name" type="text" autocomplete="name"></p>
<p><label for="contact-email-safe">Email</label> <input id="contact-email-safe" name="contact-email" type="email" autocomplete="email"></p>`,
  },
  {
    dir: 'static', file: 'route_field_relationship.html', expect: 'flag',
    sc: ['1.3.1'], manual: ['#4', '#5', '#6', '#7', '#8', '#9'],
    title: 'Route fields with unassociated visible labels',
    note: 'Native inputs remain keyboard operable and named, but their visible labels are not programmatically associated with them.',
    body: `<p><span>From</span> <input aria-label="From" value="London"></p>
<p><span>To</span> <input aria-label="To" value="Paris"></p>`,
  },
  {
    dir: 'static', file: 'safe_route_field_relationship.html', expect: 'clean',
    sc: ['1.3.1'], manual: [],
    title: 'Route fields with associated visible labels',
    note: 'Negative control for route_field_relationship.html. Native labels express the visible relationships programmatically.',
    body: `<p><label for="route-from">From</label> <input id="route-from" value="London"></p>
<p><label for="route-to">To</label> <input id="route-to" value="Paris"></p>`,
  },
  {
    dir: 'static', file: 'ambiguous_link_purpose.html', expect: 'flag',
    sc: ['2.4.4'], manual: [],
    title: 'Links without contextual purpose',
    note: 'Repeated links have the same generic text and no programmatic context that identifies their destinations.',
    body: `<div><span>Flexible fare</span> <a href="#flexible">Learn more</a></div>
<div><span>Standard fare</span> <a href="#standard">Learn more</a></div>`,
  },
  {
    dir: 'static', file: 'safe_link_purpose.html', expect: 'clean',
    sc: ['2.4.4'], manual: [],
    title: 'Links with specific purpose',
    note: 'Negative control for ambiguous_link_purpose.html. Each link names its destination without relying on visual proximity.',
    body: `<p><a href="#flexible">Learn more about the flexible fare</a></p>
<p><a href="#standard">Learn more about the standard fare</a></p>`,
  },
  {
    dir: 'static', file: 'link_purpose_link_only.html', expect: 'flag',
    sc: ['2.4.9'], manual: [],
    title: 'Download links with identical text',
    note: 'Each file link is named only Download, so the purpose of each link cannot be determined from its text alone.',
    body: `<ul>
  <li><a href="hartshill-park-guide.pdf">Download</a></li>
  <li><a href="jubilee-common-route.pdf">Download</a></li>
  <li><a href="canal-bridge-loop.pdf">Download</a></li>
</ul>`,
  },
  {
    dir: 'static', file: 'safe_link_purpose_link_only.html', expect: 'clean',
    sc: ['2.4.9'], manual: [],
    title: 'Download links that name each document',
    note: 'Negative control for link_purpose_link_only.html. Each link text alone identifies which guide it opens.',
    body: `<ul>
  <li><a href="hartshill-park-guide.pdf">Download Hartshill park guide (PDF)</a></li>
  <li><a href="jubilee-common-route.pdf">Download Jubilee common route map (PDF)</a></li>
  <li><a href="canal-bridge-loop.pdf">Download Canal bridge loop sheet (PDF)</a></li>
</ul>`,
  },
  {
    dir: 'static', file: 'vague_heading_and_label.html', expect: 'flag',
    sc: ['2.4.6'], manual: [],
    title: 'Vague heading and control label',
    note: 'The heading and button text do not describe their topic or purpose.',
    body: `<section><h2>More</h2><p>Optional fare details.</p><button type="button">Go</button></section>`,
  },
  {
    dir: 'static', file: 'safe_descriptive_heading_and_label.html', expect: 'clean',
    sc: ['2.4.6'], manual: [],
    title: 'Descriptive heading and control label',
    note: 'Negative control for vague_heading_and_label.html. The heading and button describe their topic and action.',
    body: `<section><h2>Optional fare details</h2><p>Review change and cancellation terms.</p><button type="button">Review fare details</button></section>`,
  },
  {
    dir: 'static', file: 'nested_control.html', expect: 'flag',
    sc: ['4.1.2'], manual: [],
    title: 'A control nested inside another control',
    note: 'AX-06/4.1.2-nested. A button inside a link exposes one name and role for two actions.',
    body: `<a href="#fare">Flexible fare <button type="button">Details</button></a>`,
  },
  {
    dir: 'static', file: 'safe_nested_control.html', expect: 'clean',
    sc: ['4.1.2'], manual: [],
    title: 'Adjacent controls, not nested',
    note: 'Negative control for nested_control.html. The link and the button are siblings.',
    body: `<p><a href="#fare">Flexible fare</a> <button type="button">Details</button></p>`,
  },
  {
    dir: 'static', file: 'unmatched_animation.html', expect: 'clean',
    sc: ['2.2.2'], manual: [],
    title: 'A motion rule that matches nothing drawn',
    note: 'AX-19/2.2.2. The keyframes rule matches no element, so nothing on the page moves.',
    body: `<style>
@keyframes spin{to{transform:rotate(360deg)}}
.not-on-this-page{animation:spin 1s linear infinite}
</style>
<p>This page does not use that class.</p>`,
  },
  {
    dir: 'static', file: 'blur_on_focus.html', expect: 'flag',
    sc: ['2.1.1'], manual: [],
    title: 'A link that drops focus as soon as it receives it',
    note: 'The only way onward blurs itself on focus, so a keyboard user cannot activate it.',
    body: `<p><a href="next.html" onfocus="this.blur()">Continue to payment</a></p>`,
  },
  {
    dir: 'static', file: 'safe_blur_on_focus.html', expect: 'clean',
    sc: ['2.1.1'], manual: [],
    title: 'A link that keeps focus',
    note: 'Negative control for blur_on_focus.html. Focus stays on the link until the user activates it.',
    body: `<p><a href="next.html">Continue to payment</a></p>`,
  },
  {
    dir: 'static', file: 'script_grid.html', expect: 'flag',
    sc: ['1.3.1'], manual: [],
    title: 'A script-built calendar with no grid semantics',
    note: 'Clickable day cells are plain divs. Rows and columns are not exposed.',
    body: `<div id="cal"></div>
<script>
var cal = document.getElementById('cal');
for (var d = 1; d <= 7; d++) {
  var cell = document.createElement('div');
  cell.textContent = String(d);
  cell.onclick = function () {};
  cal.appendChild(cell);
}
</script>`,
  },
  {
    dir: 'static', file: 'safe_script_grid.html', expect: 'clean',
    sc: ['1.3.1'], manual: [],
    title: 'A script-built calendar exposed as a grid',
    note: 'Negative control for script_grid.html. The same cells are a grid with row and column headers.',
    body: `<table id="cal"><caption>May</caption>
<thead><tr><th scope="col">Mon</th><th scope="col">Tue</th></tr></thead>
<tbody><tr><td>1</td><td>2</td></tr></tbody></table>`,
  },
  {
    dir: 'static', file: 'reflow_320.html', expect: 'flag',
    sc: ['1.4.10', '1.4.12'], manual: [],
    title: 'Text that clips at 320 CSS pixels when spacing is raised',
    note: '1.4.12 measured at 320 CSS px. A fixed-height line inside a 320px column clips once line height and letter spacing increase.',
    body: `<style>.col{width:320px}.line{height:1.2em;overflow:hidden;line-height:1.1!important;letter-spacing:normal!important;white-space:nowrap}</style>
<div class="col"><p class="line">Baggage allowance is one cabin bag plus one personal item per traveller, and it must stay readable.</p></div>`,
  },
  {
    dir: 'static', file: 'safe_reflow_320.html', expect: 'clean',
    sc: ['1.4.10', '1.4.12'], manual: [],
    title: 'Text that reflows at 320 CSS pixels',
    note: 'Negative control for reflow_320.html. No fixed height and no nowrap, so spacing overrides wrap instead of clipping.',
    body: `<style>.col{width:320px}.line{min-height:1.2em}</style>
<div class="col"><p class="line">Baggage allowance is one cabin bag plus one personal item per traveller, and it must stay readable.</p></div>`,
  },
  {
    dir: 'static', file: 'ancestor_click.html', expect: 'flag',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'A click handled on an ancestor of the control',
    note: 'The pointer handler is on the wrapping div. The link inside has no handler of its own, so the keyboard path and the pointer path disagree.',
    body: `<div onclick="location.href='fare.html'"><a href="fare.html">Flexible fare</a></div>`,
  },
  {
    dir: 'static', file: 'safe_ancestor_click.html', expect: 'clean',
    sc: ['2.1.1', '4.1.2'], manual: [],
    title: 'A click handled on the control itself',
    note: 'Negative control for ancestor_click.html. The link is the handler.',
    body: `<p><a href="fare.html">Flexible fare</a></p>`,
  },
  {
    dir: 'static', file: 'grid_opened.html', expect: 'flag',
    sc: ['1.3.1', '4.1.2'], manual: [],
    title: 'An opened calendar with no grid semantics',
    note: 'The popover is already open. Day cells are clickable divs, so the open state still has no row or column.',
    body: `<div role="dialog" aria-label="Choose a day">
<div id="cal"></div>
</div>
<script>
var cal = document.getElementById('cal');
for (var d = 1; d <= 7; d++) {
  var cell = document.createElement('div');
  cell.textContent = String(d);
  cell.onclick = function () {};
  cal.appendChild(cell);
}
</script>`,
  },
  {
    dir: 'static', file: 'safe_grid_opened.html', expect: 'clean',
    sc: ['1.3.1', '4.1.2'], manual: [],
    title: 'An opened calendar exposed as a grid',
    note: 'Negative control for grid_opened.html. The open popover is a grid with column headers.',
    body: `<div role="dialog" aria-label="Choose a day">
<table>
<caption>May</caption>
<thead><tr><th scope="col">Mon</th><th scope="col">Tue</th></tr></thead>
<tbody><tr><td><button type="button">1</button></td><td><button type="button">2</button></td></tr></tbody>
</table>
</div>`,
  },
  {
    dir: 'static', file: 'css_reordered_sequence.html', expect: 'flag',
    sc: ['1.3.2'], manual: [],
    title: 'A sequence whose visual order is not the DOM order',
    note: '1.3.2. row-reverse shows the steps right to left while the source order stays left to right.',
    body: `<ol style="display:flex;flex-direction:row-reverse;gap:1rem;list-style:none;padding:0">
<li>Choose a fare</li><li>Enter payment</li><li>Confirm the booking</li>
</ol>`,
  },
  {
    dir: 'static', file: 'safe_css_reordered_sequence.html', expect: 'clean',
    sc: ['1.3.2'], manual: [],
    title: 'A sequence whose visual order matches the DOM',
    note: 'Negative control for css_reordered_sequence.html. Source order and visual order are the same.',
    body: `<ol>
<li>Choose a fare</li><li>Enter payment</li><li>Confirm the booking</li>
</ol>`,
  },
  {
    dir: 'static', file: 'choice_loads_page.html', expect: 'flag',
    sc: ['3.2.2'], manual: [],
    title: 'A choice that loads a page',
    note: '3.2.2. Changing the select navigates immediately. There is no separate submit.',
    body: `<label for="dest">Destination</label>
<select id="dest" onchange="location.href=this.value">
<option value="">Choose</option>
<option value="paris.html">Paris</option>
<option value="rome.html">Rome</option>
</select>`,
  },
  {
    dir: 'static', file: 'safe_choice_loads_page.html', expect: 'clean',
    sc: ['3.2.2'], manual: [],
    title: 'A choice that waits for an explicit submit',
    note: 'Negative control for choice_loads_page.html. Changing the select does not load a page.',
    body: `<form action="search.html">
<label for="dest-safe">Destination</label>
<select id="dest-safe" name="dest">
<option value="">Choose</option>
<option value="paris">Paris</option>
<option value="rome">Rome</option>
</select>
<button type="submit">Show fares</button>
</form>`,
  },
  {
    dir: 'static', file: 'timed_module_redirect.html', expect: 'flag',
    sc: ['3.2.5'], manual: [],
    title: 'A training module that redirects on a timer',
    note: '3.2.5. A short meta refresh sends readers to the next module without an explicit request to change context.',
    head: '<meta http-equiv="refresh" content="12;url=https://example.com/training/orbit-module-two">',
    body: `<p>Module one covers baggage allowances for the fictional Orbit Skies airline.</p>
<p>If you are not redirected, continue to <a href="https://example.com/training/orbit-module-two">module two</a>.</p>`,
  },
  {
    dir: 'static', file: 'safe_explicit_module_continue.html', expect: 'clean',
    sc: ['3.2.5'], manual: [],
    title: 'A training module that continues only on request',
    note: 'Negative control for timed_module_redirect.html. The next module is reached only through an explicit control; there is no timed redirect.',
    body: `<p>Module one covers baggage allowances for the fictional Orbit Skies airline.</p>
<p><a href="https://example.com/training/orbit-module-two">Continue to module two</a></p>`,
  },
  {
    dir: 'static', file: 'scroll_region_no_keyboard_path.html', expect: 'flag',
    sc: ['2.1.3'], manual: [],
    title: 'Timetable rows that scroll with no keyboard path',
    note: '2.1.3. The berth timetable scrolls inside an overflow region that exposes no keyboard path, so keyboard-only readers cannot reach the off-screen rows. Aligns with W3C ACT rule 0ssw9k (scrollable element is keyboard accessible).',
    body: `<p>Berth assignments for the fictional Harborlight Ferries evening sailings.</p>
<div class="timetable-scroll" style="max-height:6rem;overflow-y:scroll;border:1px solid var(--line)">
<table>
<caption>Evening berth assignments</caption>
<tr><th scope="col">Sailing</th><th scope="col">Berth</th></tr>
<tr><td>Moonrise 18:05</td><td>B1</td></tr>
<tr><td>Moonrise 19:10</td><td>B2</td></tr>
<tr><td>Moonrise 20:15</td><td>B3</td></tr>
<tr><td>Moonrise 21:20</td><td>B4</td></tr>
<tr><td>Moonrise 22:25</td><td>B5</td></tr>
</table>
</div>`,
  },
  {
    dir: 'static', file: 'safe_scroll_region_keyboard_path.html', expect: 'clean',
    sc: ['2.1.3'], manual: [],
    title: 'Timetable region reachable by keyboard',
    note: 'Negative control for scroll_region_no_keyboard_path.html. The same timetable scrolls inside a labelled region with a keyboard path, so keyboard-only readers can reach every row.',
    body: `<p>Berth assignments for the fictional Harborlight Ferries evening sailings.</p>
<div class="timetable-scroll" tabindex="0" role="region" aria-label="Evening berth assignments" style="max-height:6rem;overflow-y:auto;border:1px solid var(--line)">
<table>
<caption>Evening berth assignments</caption>
<tr><th scope="col">Sailing</th><th scope="col">Berth</th></tr>
<tr><td>Moonrise 18:05</td><td>B1</td></tr>
<tr><td>Moonrise 19:10</td><td>B2</td></tr>
<tr><td>Moonrise 20:15</td><td>B3</td></tr>
<tr><td>Moonrise 21:20</td><td>B4</td></tr>
<tr><td>Moonrise 22:25</td><td>B5</td></tr>
</table>
</div>`,
  },
  {
    dir: 'static', file: 'single_key_shortcut.html', expect: 'flag',
    sc: ['2.1.4'], manual: [],
    title: 'A letter key opens a panel while notes can be typed',
    note: '2.1.4. A lone printable key toggles a harbour guide with no way to turn shortcuts off or remap them.',
    body: `<label for="notes">Voyage notes for crew.example</label>
<textarea id="notes" name="notes" rows="4" placeholder="Record berth assignments and tide windows"></textarea>
<p id="harbor-guide" hidden role="status">Harbour berth legend is visible.</p>
<script>
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'h' && !ev.ctrlKey && !ev.altKey && !ev.metaKey && !ev.shiftKey) {
    ev.preventDefault();
    document.getElementById('harbor-guide').hidden = false;
  }
});
</script>`,
  },
  {
    dir: 'static', file: 'safe_single_key_shortcut.html', expect: 'clean',
    sc: ['2.1.4'], manual: [],
    title: 'The harbour guide shortcut needs modifier keys',
    note: 'Negative control for single_key_shortcut.html. The same guide opens only with Ctrl+Alt+H, so the printable key alone is not a shortcut.',
    body: `<label for="notes-safe">Voyage notes for crew.example</label>
<textarea id="notes-safe" name="notes" rows="4" placeholder="Record berth assignments and tide windows"></textarea>
<p id="harbor-guide-safe" hidden role="status">Harbour berth legend is visible.</p>
<script>
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'h' && ev.ctrlKey && ev.altKey) {
    ev.preventDefault();
    document.getElementById('harbor-guide-safe').hidden = false;
  }
});
</script>`,
  },
  {
    dir: 'static', file: 'sensory_instruction_shape.html', expect: 'flag',
    sc: ['1.3.3'], manual: [],
    title: 'Instructions name a control only by shape and position',
    note: 'The task text tells the visitor to use the circular control on the right, but the confirm control is exposed only as "Confirm berth" with no round or right wording. Aligns with W3C ACT rule 9bd38c (visual reference without a non-visual alternative). Expected instances: 1.',
    body: `<p>To release the berth hold, press the circular control on the right.</p>
<div class="row-gap" style="display:flex;gap:1rem;justify-content:space-between;align-items:center;max-width:24rem">
  <button type="button">Cancel hold</button>
  <button type="button" aria-label="Confirm berth" style="width:3rem;height:3rem;border-radius:50%"></button>
</div>
<p><a href="./safe_sensory_instruction_shape.html">The corrected version</a></p>`,
  },
  {
    dir: 'static', file: 'safe_sensory_instruction_shape.html', expect: 'clean',
    sc: ['1.3.3'], manual: [],
    title: 'Instructions name the control without shape or position alone',
    note: 'Negative control for sensory_instruction_shape.html. The same round control is identified by the Confirm berth hold button label.',
    body: `<p>To release the berth hold, select the Confirm berth hold button.</p>
<div class="row-gap" style="display:flex;gap:1rem;justify-content:flex-start;align-items:center;max-width:24rem">
  <button type="button">Cancel hold</button>
  <button type="button" style="width:3rem;height:3rem;border-radius:50%">Confirm berth hold</button>
</div>`,
  },
  {
    dir: 'static', file: 'heading_image_of_text.html', expect: 'flag',
    sc: ['1.4.5'], manual: [],
    title: 'Schedule headline rendered as an image',
    note: 'The departure headline is a rasterized image of text; the same wording could be presented as styled HTML text. Aligns with WCAG 2.2 SC 1.4.5 (Images of Text) and W3C ACT rule 0va7u6 (HTML images contain no text). Expected instances: 1.',
    body: `<img src="data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22300%22%20height%3D%2244%22%3E%3Ctext%20x%3D%226%22%20y%3D%2230%22%20font-family%3D%22system-ui%2Csans-serif%22%20font-size%3D%2224%22%20font-weight%3D%22700%22%20fill%3D%22%230b4f8a%22%3EFerry%20departures%20at%2014%3A00%3C%2Ftext%3E%3C%2Fsvg%3E" width="300" height="44" alt="">
<p>Boarding begins thirty minutes before departure.</p>
<p><a href="./safe_heading_image_of_text.html">The correct version</a></p>`,
  },
  {
    dir: 'static', file: 'safe_heading_image_of_text.html', expect: 'clean',
    sc: ['1.4.5'], manual: [],
    title: 'Schedule headline as styled text',
    note: 'Negative control for heading_image_of_text.html. The same headline is real text with CSS instead of an image.',
    body: `<p style="font-size:1.5rem;font-weight:700;color:#0b4f8a;margin:0 0 0.75rem">Ferry departures at 14:00</p>
<p>Boarding begins thirty minutes before departure.</p>`,
  },

  {
    dir: 'static', file: 'notice_refresh_no_postpone.html', expect: 'flag',
    sc: ['2.2.4'], manual: [],
    title: 'A harbour notice board that refreshes with no way to postpone it',
    note: '2.2.4. The board reloads on a sixty-second meta refresh and offers no control to postpone, suppress, or consult the notices another way; a reader using the page is interrupted on the refresh schedule. Aligns with W3C ACT rule bisz58 (Meta element has no refresh delay (no exception)) and WCAG technique G110. Expected instances: 1.',
    head: '<meta http-equiv="refresh" content="60;url=https://example.com/harbour/notices">',
    body: `<p>Harbour notice board for the fictional port of Greyhook. All berth holders should read the notices below before requesting a berth.</p>
<ul>
<li>North pier dredging finishes Friday; expect wash near the fairway.</li>
<li>Fuel barge hours move to 08:00 to 18:00 from next tide.</li>
</ul>
<p><a href="./safe_notice_refresh_postpone.html">The version that can be postponed</a></p>`,
  },
  {
    dir: 'static', file: 'safe_notice_refresh_postpone.html', expect: 'clean',
    sc: ['2.2.4'], manual: [],
    title: 'The same notice board with a postpone control',
    note: 'Negative control for notice_refresh_no_postpone.html. The same board keeps a control that postpones the refresh before it fires; a reader who needs more time is not interrupted on the refresh schedule.',
    body: `<p>Harbour notice board for the fictional port of Greyhook. All berth holders should read the notices below before requesting a berth.</p>
<ul>
<li>North pier dredging finishes Friday; expect wash near the fairway.</li>
<li>Fuel barge hours move to 08:00 to 18:00 from next tide.</li>
</ul>
<form action="./safe_notice_refresh_postpone.html" method="get">
<button type="submit" name="refresh" value="later">Postpone the refresh</button>
</form>`,
  },

  // Boundary pairs for shapes external reviews keep raising (boundary-shapes.mjs).
  ...BOUNDARY_SHAPES,
];

// ───────────────────────── write
fs.rmSync(path.join(ROOT, 'keyboard'), { recursive: true, force: true });
fs.rmSync(path.join(ROOT, 'capture'), { recursive: true, force: true });
fs.rmSync(path.join(ROOT, 'static'), { recursive: true, force: true });

for (const f of FIXTURES) {
  const dir = path.join(ROOT, f.dir);
  fs.mkdirSync(dir, { recursive: true });
  const comment = `<!--\n  ${f.title}\n  WCAG: ${f.sc.join(', ')}\n  Expectation: ${f.expect === 'flag' ? 'a control SHOULD report this' : 'NO control should report this (negative control)'}\n  ${f.note}\n-->\n`;
  const opts = {};
  if (f.head) opts.head = f.head;
  if (f.lang !== undefined) opts.lang = f.lang;
  if (f.viewport) opts.viewport = f.viewport;
  if (f.documentTitle !== undefined) opts.documentTitle = f.documentTitle;
  if (f.beforeMain) opts.beforeMain = f.beforeMain;
  fs.writeFileSync(path.join(dir, f.file), comment + page(f.title, f.body, opts));
}

// a 1x1 png so the img fixtures reference something real
fs.writeFileSync(path.join(ROOT, 'pixel.png'), Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'));

fs.writeFileSync(path.join(ROOT, 'fixture.css'),
  `/* Fixture scaffolding. Responsive and accessible ON PURPOSE.
   *
   * Corpus rule: the ONLY accessibility defect on a page is the one it declares.
   * If the chrome contributes its own — small tap targets, low contrast, a missing
   * focus ring — a scanner reports it, and the result is no longer attributable to
   * the fixture. That is a measurement error, not a finding.
   *
   * So this stylesheet deliberately satisfies:
   *   1.4.3  body text at 16.6:1 on white, muted text at 5.7:1
   *   1.4.4  relative units throughout, no maximum-scale
   *   1.4.10 reflows to 320px with no horizontal scroll
   *   2.4.7  a visible focus indicator that does not rely on colour alone
   *   2.5.8  every link and control at least 24x24 CSS px with spacing
   */
:root {
  --ink: #1a1a1a;        /* 16.6:1 on white */
  --muted: #595959;      /*  5.7:1 on white */
  --accent: #30556e;     /*  7.5:1 on white */
  --line: #c9c9c9;
  --bg: #fff;
}
* { box-sizing: border-box; }
/* Long unbroken tokens — the fixture ids are things like
   authoring_generates_bad_markup — overflow their box at 320px without the box
   itself being wide, so the document scrolls while every element measures under
   the viewport. overflow-wrap is what actually fixes 1.4.10 here. */
body, h1, h2, h3, p, li, td, th, code { overflow-wrap: anywhere; }
body {
  font: 100%/1.6 system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--ink);
  background: var(--bg);
  margin: 0 auto;
  padding: 1.5rem clamp(1rem, 4vw, 2rem);
  max-width: 70ch;
}
h1 { font-size: clamp(1.4rem, 1.1rem + 1.5vw, 2rem); line-height: 1.25; }
h2 { font-size: clamp(1.1rem, 1rem + 0.6vw, 1.4rem); margin-top: 2rem; }
p, li { max-width: 70ch; }
img { max-width: 100%; height: auto; }

/* 1.4.10 Reflow: wide content scrolls inside its OWN container, never the page.
   Measured at 320px, the pre blocks in surfaces/ pushed the document 239px wide —
   a reflow defect in fixtures that declare no such thing, and on two of them a
   negative control. Scaffolding must not generate defects, and that rule only
   holds at every display condition, not the one it happened to be written at. */
pre { overflow-x: auto; max-width: 100%; }
/* and the code inside it wraps rather than scrolls: at 320px a scroll container
   still left a 377px child, and wrapping is the better answer for 1.4.10 anyway —
   no horizontal scrolling at all beats scrolling in a sub-region. */
pre code { white-space: pre-wrap; word-break: break-word; display: block; max-width: 100%; }
table { display: block; overflow-x: auto; max-width: 100%; }

/* 2.5.8: 24x24 minimum with spacing, for every interactive thing including the
   450 links in capture/link_heavy.html — which otherwise trips a target-size
   control and contaminates a fixture that is about tab order. */
a, button, input, select, textarea, summary,
.btn, .card, .field, .checkbox, [role="tab"], [role="button"] {
  min-height: 24px;
  min-width: 24px;
  display: inline-block;
  padding: 0.35rem 0.5rem;
  margin: 0.15rem 0.2rem 0.15rem 0;
  line-height: 1.5;
}
a { color: var(--accent); }

/* 2.4.7: visible focus, not colour-alone, and never removed.
   Fixtures that are ABOUT focus visibility override this locally. */
:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

/* the defect shapes. Styled to look interactive, which is the whole point —
   they must be visually convincing while being structurally wrong. */
.btn { background: var(--accent); color: #fff; border-radius: 4px; cursor: pointer; }
.field { border: 1px solid var(--line); display: block; cursor: pointer; padding: 0.5rem; }
.field .lbl { color: var(--muted); font-size: 0.85em; display: block; }
.card { border: 1px solid var(--line); border-radius: 4px; cursor: pointer; }
.checkbox { cursor: pointer; display: block; }
.checkbox .box { display: inline-block; width: 16px; height: 16px; border: 1px solid var(--muted); vertical-align: -3px; margin-right: 0.4rem; }
[role="tab"] { border-bottom: 3px solid transparent; cursor: pointer; }

/* iframes in the delivery matrix: fluid, never a fixed pixel width */
iframe { width: 100%; max-width: 40rem; min-height: 10rem; border: 1px solid var(--line); }

@media (max-width: 30rem) {
  body { padding: 1rem; }
  .field, .card, .btn { width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  * { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; }
}
`);

// index so a crawler reaches every fixture from one entry point
const groups = [...new Set(FIXTURES.map((f) => f.dir))];

// per-group index too: a server maps /keyboard/ to /keyboard/index.html, and
// without one that URL 404s — which makes the group un-crawlable as a subject
// in its own right.
for (const g of groups) {
  const list = FIXTURES.filter((f) => f.dir === g);
  fs.writeFileSync(path.join(ROOT, g, 'index.html'),
    page(`${g} fixtures`, `<ul>${list.map((f) =>
      `<li><a href="${f.file}">${f.title}</a> — ${f.sc.join(', ')} — <strong>${
        f.expect === 'flag' ? 'should flag' : 'must not flag'}</strong></li>`).join('\n')}</ul>`));
}
// delivery/ is generated by delivery.mjs, not here, but the root index must link
// to it or a crawler never reaches those pages — they were silently absent from a
// whole scan until this link existed.
const EXTRA_GROUPS = [
  { dir: 'pipeline', blurb: 'public synthetic capture, sampling, observation and execution-accounting checks with matched controls' },
  { dir: 'delivery', blurb: 'the same defect delivered many different ways — server HTML, '
      + 'client-rendered, iframes, shadow DOM, web components' },
  { dir: 'access', blurb: 'content a scanner has to reach first — pages behind basic auth, a session '
      + 'cookie, a form sign-in and a soft sign-in wall, plus fetched fragments, client-side routes and '
      + 'a page that never settles' },
  { dir: 'patterns', blurb: 'ARIA Authoring Practices component patterns as matched '
      + 'broken/correct pairs — dialogs, combobox, tabs, menus, tables and more' },
  { dir: 'color-independent', blurb: 'colour used as the only carrier of information, with a '
      + 'simulation view through colour-perception and monochrome transformations' },
  { dir: 'media', blurb: 'captions, transcripts, audio description and sound-only signalling '
      + '\u2014 including cases whose honest outcome is cannot-tell, not pass' },
  { dir: 'ui-states', blurb: 'one journey across loading, empty, invalid, corrected, submitted, '
      + 'error, offline, permission-denied, timed-out and busy' },
  { dir: 'journeys', blurb: 'multi-page tasks \u2014 carrying the criteria that cannot be tested '
      + 'on a single page at all: consistent navigation, identification, help, redundant entry' },
  { dir: 'scenarios', blurb: 'remaining scenario types at their honest unit \u2014 overlays, async, '
      + 'paging, theming, orientation, RTL, touch targets, voice control, dragging' },
  { dir: 'surfaces', blurb: 'beyond a plain web page \u2014 HTML email, EPUB metadata, an authoring '
      + 'tool and its output (ATAG 2.0), and a conversational interface' },
  { dir: 'guided', blurb: 'questions automation cannot answer, with the fixture to ask them '
      + 'against and a slot for evidence \u2014 every one expects cannot-tell' },
  { dir: 'aaa', blurb: 'the WCAG AAA criteria that are decidable from markup or by driving the '
      + 'page, as matched broken/corrected pairs \u2014 not a conformance claim about any site' },
  { dir: 'wiring', blurb: 'ONE constant defect — a div acting as a button — with the click handler '
      + 'attached four ways, because a corpus that only writes onclick is easier than the web' },
  { dir: 'flash', blurb: 'flash and seizure thresholds \u2014 SEIZURE WARNING: these can produce '
      + 'flashing light. Nothing flashes on load; each needs a button press and stops after 3s' },
];

fs.writeFileSync(path.join(ROOT, 'index.html'), page('Accessibility fixture corpus',
  EXTRA_GROUPS.filter((e) => fs.existsSync(path.join(ROOT, e.dir, 'index.html')))
    .map((e) => `<h2>${e.dir}</h2><p>${e.blurb}</p>
      <ul><li><a href="${e.dir}/index.html">${e.dir} fixtures</a></li></ul>`).join('\n')
  + groups.map((g) => `
<h2>${g}</h2>
<ul>${FIXTURES.filter((f) => f.dir === g).map((f) =>
  `<li><a href="${g}/${f.file}">${f.title}</a> — ${f.sc.join(', ')} — <strong>${f.expect === 'flag' ? 'should flag' : 'must not flag'}</strong></li>`).join('\n')}</ul>`).join('\n'))
  .replace('<link rel="stylesheet" href="../fixture.css">', '<link rel="stylesheet" href="fixture.css">'));

// Catalog is GROUND TRUTH only — what a correct scanner should say. It deliberately
// carries no measured verdicts; `check/reference.mjs` produces browser facts separately,
// so a regression can never be hidden by editing the truth to match the engine.
//
// Shape deliberately mirrors the expected-findings convention used by security
// test corpora: cases carry ground truth, a separate measured baseline carries engine
// behaviour, and the two are never merged.
fs.writeFileSync(path.join(ROOT, 'catalog.json'), JSON.stringify({
  description: 'Ground truth for the a11y-benchmark fixture corpus. Each case names the WCAG '
    + 'success criteria a correct scanner should report (min_criteria) or, for a negative '
    + 'control, the criteria it must NOT report (expected-clean). Browser reference facts '
    + 'live in check/reference.json, never here.',
  version: 1,
  generated: new Date().toISOString().slice(0, 10),
  scoring: {
    recall: 'sum(criteria reported on tp cases) / sum(min_criteria) across mode=tp',
    fp_rate: 'a finding for a criterion listed in must_not_report on a mode=safe case is a false positive; other criteria require their own ground truth',
    verdict_legend: {
      'expected-fire': 'a control SHOULD report this criterion on this page',
      'expected-fn': 'known miss at the current baseline — a pinned recall gap, NOT a test failure',
      'expected-clean': 'negative control — 0 findings of the listed criteria',
      'control-absent': 'the pack ships no control for this criterion; excluded from recall math',
    },
  },
  counts: {
    total: FIXTURES.length,
    tp: FIXTURES.filter((f) => f.expect === 'flag').length,
    safe: FIXTURES.filter((f) => f.expect === 'clean').length,
  },
  cases: FIXTURES.map((f) => ({
    id: `${f.dir}-${f.file.replace(/\.html$/, '')}`,
    mode: f.expect === 'flag' ? 'tp' : 'safe',
    path: `${f.dir}/${f.file}`,
    min_criteria: f.expect === 'flag' ? Object.fromEntries(f.sc.map((s) => [s, 1])) : {},
    must_not_report: f.expect === 'clean' ? f.sc : [],
    derived_from_manual_rows: f.manual,
    notes: f.note,
  })),
}, null, 2) + '\n');

console.log(`${FIXTURES.length} fixtures — ${FIXTURES.filter((f) => f.expect === 'flag').length} should flag, ${FIXTURES.filter((f) => f.expect === 'clean').length} must not flag`);
for (const g of groups) console.log(`  ${g}/  ${FIXTURES.filter((f) => f.dir === g).length}`);
