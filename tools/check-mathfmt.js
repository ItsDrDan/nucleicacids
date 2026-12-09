// OpenStax-style equations check: node tools/check-mathfmt.js
// Runs the page's own script in Node (a do-nothing DOM stub), with the shared games/brand/mathfmt.v1.js loaded the way the page loads it,
// generates questions in every topic, and runs the same display transforms the page runs (MD for solutions/reasons, MT for prompts/choices/hints).
// MD falls back to fractions-only when disp() would change the wording (listed as a note).
// Fails if the wording changes (ddMath.verify), an equation line is empty, a choice/hint gets a block equation, something is set in italic
// (this game has no italic variables), or a codon/base change or a strand-end line is centered.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ddMath = require('../../games/brand/mathfmt.v1.js');
const file = path.join(__dirname, '..', 'index.html'), src = fs.readFileSync(file, 'utf8');
function stub() { const P = new Proxy(function () {}, { get(t, k) { if (k === Symbol.toPrimitive) return () => ''; if (k === 'length') return 0; if (k === Symbol.iterator) return function* () {}; if (k === 'then') return undefined; return P; }, set() { return true; }, apply() { return P; }, construct() { return P; }, has() { return true; } }); return P; }
const S = stub(), store = {};
const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, requestAnimationFrame: () => 0,
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  document: S, location: { search: '', href: 'https://x/', hash: '', pathname: '/' }, navigator: { userAgent: 'node' }, matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener() {}, removeEventListener() {}, URLSearchParams, fetch: () => new Promise(() => {}), innerWidth: 375, innerHeight: 812, history: { replaceState() {} },
  getComputedStyle: () => S, Image: function () { return S; }, performance: { now: () => 0 }, IntersectionObserver: function () { return S; }, ResizeObserver: function () { return S; }, MutationObserver: function () { return S; }, ddMath };
ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
for (const m of src.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) { if (/src=|application\/json/.test(m[1]) || !m[2].trim()) continue; try { vm.runInContext(m[2], ctx); } catch (e) { /* page start-up code that needs a real DOM */ } }
vm.runInContext('this.__g = { generate, TOPICS, MD, MT };', ctx);
const { generate, TOPICS, MD, MT } = ctx.__g;

let n = 0, fail = 0, eqs = 0, frs = 0, kept = []; const bad = (m) => { fail++; if (fail <= 25) console.log('FAIL', m); };
const seen = new Set();
function test(kind, s, where) {
  if (typeof s !== 'string' || !s || seen.has(kind + s)) return; seen.add(kind + s); n++;
  const out = kind === 'D' ? MD(s) : MT(s);
  if (kind === 'D' && ddMath.verify(s, ddMath.disp(s)).length) kept.push(s.replace(/<[^>]+>/g, '').slice(0, 70));
  const v = ddMath.verify(s, out); if (v.length) bad(`${where}: ${v.join('; ')} | ${s.slice(0, 90)}`);
  if (/<span class="dd-eq">\s*(<span class="dd-nw">\s*<\/span>)?\s*<\/span>/.test(out)) bad(`${where}: empty equation | ${s.slice(0, 90)}`);
  if (kind === 'T' && /dd-eq/.test(out)) bad(`${where}: block equation in a prompt/choice/hint | ${s.slice(0, 90)}`);
  if (/<i class="dd-v">/.test(out)) bad(`${where}: italic letter (no variables in this game) | ${s.slice(0, 90)}`);
  if (/<span class="dd-eq">(?:(?!<\/span><\/span>)[\s\S])*\b[ACGTU]{3} → [ACGTU]{3}\b/.test(out)) bad(`${where}: codon change centered | ${s.slice(0, 90)}`);
  eqs += (out.match(/class="dd-eq"/g) || []).length; frs += (out.match(/class="dd-fr"/g) || []).length;
}
const ROUNDS = +process.argv[2] || 200;
for (const t of Object.keys(TOPICS)) for (let i = 0; i < ROUNDS; i++) {
  let q; try { q = generate(t); } catch (e) { bad(`${t}: generate threw ${e.message}`); break; } if (!q) continue;
  test('D', q.solution, t + ' solution'); test('T', q.answer, t + ' answer'); test('T', q.hint, t + ' hint'); test('T', q.prompt, t + ' prompt');
  (q.choices || []).forEach(c => { test('T', c.html, t + ' choice'); test('D', c.why, t + ' why'); });
  (q.steps || []).forEach(st => { if (typeof st !== 'object') return; test('T', st.ask, t + ' step ask'); test('D', st.why, t + ' step why'); (st.choices || []).forEach(c => { test('T', c.html, t + ' step choice'); test('D', 'Not that one. ' + (c.why || 'Try another.'), t + ' step reason'); }); });
}
// lines that must stay prose (left-aligned): strand ends, base pairing, codon changes
for (const s of ['Switched: 5′ end = phosphate, 3′ end = –OH.', 'Template A → mRNA U. T → A. G → C. C → G.', '<b>Point mutation: silent (same protein)</b>. Only one base changed (codon 2: GUC → GUU). GUC = Val; GUU = Val.'])
  if (/dd-eq/.test(MD(s))) bad('prose line was centered: ' + s);
// worked counts that must be centered
for (const s of ['4 A–T pairs × 2 + 1 G–C pair × 3 = 8 + 3 = <b>11</b> hydrogen bonds.', '<b>4 × 4 × 4 = 64</b>. 61 codons code for the 20 amino acids.'])
  if (!/dd-eq/.test(MD(s))) bad('worked count was not centered: ' + s);
if (kept.length) console.log(`note: ${kept.length} worked answer(s) kept inline because disp() would drop a character, e.g. "${kept[0]}"`);
console.log(`${n} strings from ${Object.keys(TOPICS).length} topics: ${eqs} centered equations, ${frs} stacked fractions, ${fail ? fail + ' FAILED' : 'all passed'}`);
process.exit(fail ? 1 : 0);
