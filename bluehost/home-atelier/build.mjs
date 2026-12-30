// This Bluehost host serves an exported Next page, not the repository's
// separate Vinext client. Refuse an unknown release before reading its module.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import orderRules from './size.cjs';
import bindPhotoSound from './photo-sound.mjs';
import copy from './copy.json' with { type: 'json' };

// Use the production renderer for the same markup as the browser module.
process.env.NODE_ENV = 'production';
const { default: React } = await import('react');
const { default: runtime } = await import('react/jsx-runtime');
const { renderToString } = await import('react-dom/server');

const chunkDir = '_next/static/chunks/app/';
const oldName = 'page-c28d470c4f3f736e.js';
const oldTilt = 'salon-20261212/tilt-cbbfdf2944b4.js';
const sourceHashes = {
  'index.html': 'fda8f728909a73beb6fc6c385cb0fdc7f6c6b130ffa525f66e8a2ed5f77f6263',
  [oldTilt]: 'cbbfdf2944b4a53c049f9396f68fd939925915db045e3be255f40f7b45dcedf6',
  'cursor-bloom.js': 'eab1c45773c0de96efde357ffdf3fb8523fdd8d5a77419ee17374cedc643cba5',
  'index.txt': '9e37df6d33dae96b8e06a34bd16275513574d9aacd28a0112bea3a52840984f8',
  '__next.__PAGE__.txt': '098fca1073cb926e5636bbc2bd61fc8a35b82b5ef8448893ac8bd440d43a0c25',
  [chunkDir + oldName]: 'c28d470c4f3f736e63e6cff4a3bd7228c2038e5a6bc61d0c58d16de0a176a063',
};
const hash = data => createHash('sha256').update(data).digest('hex');
const local = file => fs.readFileSync(path.join(import.meta.dirname, file), 'utf8');

function position(text, marker) {
  const index = text.indexOf(marker);
  assert(index >= 0 && index === text.lastIndexOf(marker), 'Expected one marker ' + marker);
  return index;
}
function splice(text, start, end, body = '') {
  const left = position(text, start);
  const right = position(text, end);
  assert(right > left);
  return text.slice(0, left) + body + text.slice(right);
}
function once(text, before, after) {
  position(text, before);
  return text.replace(before, () => after);
}

function compose(source) {
  const compiled = ts.transpileModule(local('atelier.jsx'), {
    fileName: 'atelier.jsx', reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.React, removeComments: true }
  });
  assert.deepEqual(compiled.diagnostics.map(item => item.messageText), []);
  // Read the product and form mappings from the same seven-scene controller.
  const rounds = JSON.parse(source.match(/const products = (\[.*?\]);/)[1]);
  const purposes = JSON.parse(source.match(/const purposes = (\[.*?\]);/)[1]);
  assert.deepEqual(rounds, ['13890525721', '13890508544', '13890506238']);
  assert.equal(purposes.length, 7);
  const factory = `
${once(compiled.outputText, 'export default function createAtelier', 'function createAtelier')}
const Atelier = createAtelier({
  React:r, jsx:a, copy:${JSON.stringify(copy)}, rules:(${orderRules.toString()})(),
  cycleHook:useDessertCycle, Arrow:C, Heading:A, Showcase:CsSheetShowcase,
  Wraps:R, Samples:B, out:y, store:x, blank:k, print:w, wraps:g,
  rounds:${JSON.stringify(rounds.map(id => 'https://smartstore.naver.com/cake/products/' + id))},
  purposes:${JSON.stringify(purposes)}
});
`;
  // Keep the header controls, escape/outside-click handlers and footer resources.
  let js = once(source, '["products","inspiration","applications","how","custom-design"]',
    '["products","inspiration","how","business","custom-design"]');
  js = splice(js, '(0,a.jsx)("a",{className:"resource-link",href:"/research"',
    '(0,a.jsx)("a",{className:"mobile",href:"#faq"');
  js = splice(js, 'let T={ko:', 'function S(e,i)');
  js = splice(js, 'function I({t:e,wave:i,lang:t,choose:s})', 'let O={ko:');
  js = splice(js, 'function z({t:e,art:i,lang:t})', 'let L=["/salon-');
  js = splice(js, 'function _({t:e})', 'const CsSheetShowcase=');
  js = once(js, 'id:"inspiration",className:"gallery block"', 'id:"design-library",className:"gallery block"');
  js = once(js, 'function Q(){', factory + 'function Q(){');
  js = once(js, 'className:"mobile",href:x,...y,children:[e.shop',
    'className:"mobile at-store",href:x,...y,children:[e.shop');
  js = once(js, 'className:"attachment-help",role:"note",children:y.file',
    'className:"attachment-help",role:"note",children:plan.t.attachment');
  // Share a field-level edit record across legacy and new inquiry links.
  js = once(js, 'e=r.useRef(null),t=(i=d()).props.lang', 'e=r.useRef(new Set()),t=(i=d()).props.lang');
  js = splice(js, 'choose:i=>{let t=e.current;', 'form:s,find:p',
    'choose:i=>Atelier.fill(e.current,o,n,l,i),');
  js = once(js, 'M=E("hero-photo");return(0,r.useEffect)', 'plan=Atelier.usePlan(m,u,e);return(0,r.useEffect)');
  js = once(js, 'onClickCapture:function(e){let i=e.target.closest("a[href]")',
    'onInputCapture:plan.recordInput,onClickCapture:function(e){plan.capture(e);let i=e.target.closest("a[href]")');
  js = splice(js, '(0,a.jsx)(v,{tools:S,t:y})', '(0,a.jsx)(Y,{choose:u,lang:m,t:y,stories:L})',
    `(0,a.jsx)(v,{tools:S,t:{...y,nav:plan.t.nav,shop:plan.t.shopMenu}}),
     (0,a.jsx)(Atelier.Sections,{lang:m,existing:y,plan,choose:u,art:R,wave:O,originalSteps:f(P,e=>"ol"===e.type)}),`);
  js = splice(js, '(0,a.jsx)("section",{id:"business",className:"business"',
    '(0,a.jsx)($,{t:y})', '(0,a.jsx)(Atelier.Business,{plan,image:E("business-image",F)}),');
  return once(js, '(0,a.jsx)(_,{t:y})', '(0,a.jsx)(Atelier.Dock,{plan})');
}

function render(chunk) {
  const self = {};
  const load = id => {
    if (id === 9435) return runtime;
    if (id === 1819) return React;
    throw new Error('Unexpected dependency ' + id);
  };
  load.d = (exports, getters) => {
    for (const [key, get] of Object.entries(getters)) Object.defineProperty(exports, key, { get });
  };
  load.r = () => {};
  load.t = object => object;
  runInNewContext(chunk, { self }, { timeout: 2000 });
  const exports = {};
  self.webpackChunk_N_E[0][1][5263]({}, exports, load);
  const rendered = renderToString(React.createElement(exports.default));
  const main = position(rendered, '<main ');
  assert(rendered.endsWith('</main>'));
  return { preloads: rendered.slice(0, main), body: rendered.slice(main) };
}

// Preserve the pinned bloom, oscillator and note sequence. Move sound off
// touchstart/pointerdown so a single click unlocks audio on touch devices too.
function composeCursor(source) {
  let js = once(source, '  let lastToneAt = -Infinity;',
    '  const noteSpacingMs = 400;\n  let lastToneAt = -Infinity;');
  js = once(js, 'elapsed < 400', 'elapsed < noteSpacingMs');
  js = once(js, 'const added = addBloom(touch, force);\n      if (force && added) playFluteTone();',
    'addBloom(touch, force);');
  js = once(js, 'if (addBloom(event, true)) playFluteTone();', 'addBloom(event, true);');
  const marker = '  if (coarsePointer) {';
  return once(js, marker, `  (${bindPhotoSound.toString()})({
    play: playFluteTone,
    context: () => audioContext,
    remaining: () => noteSpacingMs - (performance.now() - lastToneAt)
  });\n` + marker);
}

function build(base, output) {
  const files = {};
  for (const [file, digest] of Object.entries(sourceHashes)) {
    const data = fs.readFileSync(path.join(base, file));
    assert.equal(hash(data), digest, 'Unexpected source ' + file);
    files[file] = data.toString('utf8');
  }
  assert(!fs.existsSync(output), 'Choose a new output directory');
  const js = compose(files[chunkDir + oldName]);
  const css = local('atelier.css');
  // Keep the host's mouse-only angle calculations even when touch is the primary input.
  const tilt = once(files[oldTilt], '(hover: hover) and (pointer: fine)',
    '(any-hover: hover) and (any-pointer: fine)');
  const tiltName = 'salon-tilt-' + hash(tilt).slice(0, 16) + '.js';
  const cursor = composeCursor(files['cursor-bloom.js']);
  const cursorName = 'cursor-bloom-' + hash(cursor).slice(0, 16) + '.js';
  const name = 'page-' + hash(js).slice(0, 16) + '.js';
  const stylesheet = 'salon-home-' + hash(css).slice(0, 16) + '.css';
  const { preloads, body } = render(js);
  assert.equal(preloads.replace(/<link rel="preload" as="image"[^>]*\/>/g, ''), '');
  const changes = { [chunkDir + name]: js, [stylesheet]: css, [cursorName]: cursor, [tiltName]: tilt };
  for (const file of ['index.html', 'index.txt', '__next.__PAGE__.txt']) {
    let text = files[file].replaceAll(oldName, name).replaceAll('/cursor-bloom.js', '/' + cursorName);
    assert.notEqual(text, files[file]);
    if (file === 'index.html') {
      text = once(text, '/' + oldTilt, '/' + tiltName);
      position(text, '<main ');
      position(text, '</main>');
      text = text.replace(/<link rel="preload" as="image"[^>]*\/>/g, '');
      text = once(text, '</head>', preloads + '<link rel="stylesheet" href="/' + stylesheet + '"/></head>');
      text = text.replace(/<main [\s\S]*?<\/main>/, () => body);
      assert(text.includes(body));
    }
    changes[file] = text;
  }
  const hashes = {};
  for (const [file, data] of Object.entries(changes)) {
    const target = path.join(output, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data, { flag: 'wx' });
    hashes[file] = hash(data);
  }
  return hashes;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  assert.equal(process.argv.length, 4, 'Usage: node build.mjs BASE NEW_OUTPUT');
  console.log(JSON.stringify(build(process.argv[2], process.argv[3]), null, 2));
}
export { build, composeCursor, sourceHashes };
