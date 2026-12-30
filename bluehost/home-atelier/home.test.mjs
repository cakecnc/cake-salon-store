import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import { build, composeCursor, sourceHashes } from './build.mjs';
import orderRules from './size.cjs';
const { recommend, fill, withSelection } = orderRules();
import copy from './copy.json' with { type: 'json' };

const cookie = { kind: 0, diameter: '60', quantity: '24', custom: false };
const calculate = props => recommend({ ...cookie, ...props });

test('60 mm usable area and 24 cookies require two packs of 12', () => {
  assert.deepEqual(calculate({}), {
    count: 24, width: 60, size: 55, perPack: 12, packs: 2, extra: 0, margin: 2.5, storeIndex: 0
  });
  assert.equal(calculate({ quantity: '25' }).extra, 11);
  assert.equal(calculate({ quantity: '25' }).packs, 3);
  assert.equal(calculate({ diameter: '55' }).margin, 0);
  assert.equal(calculate({ diameter: '55,5' }).margin, 0.25);
});

test('available surface, custom shapes and drink decorations', () => {
  assert.equal(calculate({ diameter: '54.99' }).size, 35);
  assert.equal(calculate({ diameter: '34.99' }).ask, true);
  assert.equal(calculate({ kind: 1, diameter: '35', quantity: '36' }).packs, 2);
  assert.equal(calculate({ kind: 2, diameter: '129.9' }).ask, true);
  const cake = calculate({ kind: 2, diameter: '130', quantity: '3' });
  assert.deepEqual([cake.size, cake.packs, cake.perPack], [130, 3, 1]);
  assert.equal(calculate({ diameter: '80', custom: true }).ask, true);
  for (const kind of [3, 4, 5, 6]) {
    assert.deepEqual(calculate({ kind, diameter: '' }), { ask: true, count: 24 });
  }
});

test('invalid numbers never produce a product', () => {
  for (const invalid of ['0', '-1', '1e3', '   ', 'NaN', '0.0001', '9007199254740992']) {
    assert.deepEqual(calculate({ diameter: invalid }), { error: 'diameter' });
    assert.deepEqual(calculate({ quantity: invalid }), { error: 'quantity' });
  }
  assert.deepEqual(calculate({ diameter: '' }), { error: 'empty' });
  assert.deepEqual(calculate({ quantity: '1.5' }), { error: 'quantity' });
  assert.deepEqual(calculate({ quantity: '', custom: true }), { error: 'quantity' });
});

test('enterprise and matching designs reuse selections without leaking into other desserts', () => {
  const selected = { purpose: 3, product: '쿠키', size: '55mm', quantity: '24', notes: '2세트' };
  const bulk = { purpose: 1, product: '', size: '', notes: '기업' };
  const other = { purpose: 4, product: '커피', size: '', notes: '메시지' };
  assert.deepEqual(withSelection(bulk, selected), { ...selected, purpose: 1, notes: '기업 · 2세트' });
  assert.deepEqual(withSelection({ ...bulk, product: '쿠키' }, selected).quantity, '24');
  assert.equal(withSelection(other, selected), other);
  assert.equal(withSelection(null, selected), selected);
  assert.equal(withSelection(bulk, null), bulk);
});

test('a manual value equal to a suggestion stays manual even across product changes', () => {
  const values = { quantity: '24', purpose: 4, notes: '요청', size: '' };
  const field = key => ({ props: { onChange: event => { values[key] = event.target.value; } } });
  const inputs = [null, null, field('product'), field('size'), field('quantity')];
  const purposes = [0, 1, 2, 3, 4, 5].map(key => ({ props: { onClick() { values.purpose = key; } } }));
  const manual = new Set(['quantity', 'purpose', 'notes', 'size']);
  const apply = next => fill(manual, inputs, field('notes'), purposes, next);
  apply({ purpose: 3, quantity: '24', product: '쿠키', size: '55mm', notes: '2세트' });
  apply({ purpose: 1, product: '커피', size: '', notes: '기업' });
  assert.deepEqual(values, { product: '커피', quantity: '24', purpose: 4, notes: '요청', size: '' });
});

test('all four languages cover the same labels, arrays and interpolation tokens', () => {
  for (const lang of ['ko', 'en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(copy[lang]), Object.keys(copy.ko));
    for (const [key, value] of Object.entries(copy[lang])) {
      const shape = v => [Array.isArray(v) ? v.length : 0, (String(v).match(/\{\w+\}/g) || []).sort()];
      assert.deepEqual(shape(value), shape(copy.ko[key]), lang + ' ' + key);
      assert(String(value).trim().length);
    }
  }
});

test('the cotton candy example uses the dessert label in each language', () => {
  for (const [lang, t] of Object.entries(copy)) {
    const cotton = t.types[6];
    assert.equal(t.occasion[5], cotton, lang);
    assert(t.idea[5].toLowerCase().includes(cotton.toLowerCase()), lang);
  }
});

test('flute requires activation, then plays once per photo and cancels passing notes', () => {
  let now = 1000;
  const events = new EventTarget();
  const scheduled = new Map();
  const starts = [];
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const connect = target => target;
  class AudioContext {
    state = 'running';
    currentTime = 0;
    createGain() { return { gain: param, connect }; }
    createOscillator() {
      return { frequency: param, connect, start() { starts.push(now); }, stop() {} };
    }
  }
  class Element {
    closest() { return this; }
    matches() { return true; }
    contains(target) { return target === this; }
  }
  const window = {
    AudioContext, matchMedia: () => ({ matches: false }),
    addEventListener: (type, fn) => events.addEventListener(type, event => fn(event.detail)),
    requestAnimationFrame: () => 1,
    setTimeout: (fn, ms) => { scheduled.set(fn, now + ms); return fn; },
    clearTimeout: fn => scheduled.delete(fn)
  };
  const document = {
    getElementById: () => null, body: { append() {} },
    createElement: () => ({ style: {}, setAttribute() {}, getContext: () => ({ setTransform() {} }) })
  };
  const fire = (type, target, extra) => events.dispatchEvent(new CustomEvent(type, {
    detail: { target, isTrusted: true, pointerType: 'mouse', button: 0, ...extra }
  }));
  const advance = ms => {
    now += ms;
    for (const [fn, due] of scheduled) if (due <= now) {
      scheduled.delete(fn);
      fn();
    }
  };
  const code = composeCursor(fs.readFileSync(path.join(process.env.CAKE_EXPORT, 'cursor-bloom.js'), 'utf8'));
  runInNewContext(code, { window, document, Element, Node: Element, performance: { now: () => now } });
  const a = new Element(), b = new Element();
  fire('pointermove', a);
  fire('click', a, { isTrusted: false });
  assert.equal(starts.length, 0);
  fire('click', a);
  advance(100);
  fire('pointermove', b);
  advance(300);
  // Each note starts one tone oscillator and one vibrato oscillator.
  assert.deepEqual(starts, [1000, 1000, 1400, 1400]);
  fire('pointermove', a);
  fire('pointerout', a, { relatedTarget: null });
  advance(600);
  fire('pointermove', a, { pointerType: 'touch' });
  assert.equal(starts.length, 4);
  fire('pointermove', b);
  advance(600);
  fire('pointermove', b);
  assert.equal(starts.length, 6);
});

test('export keeps the original links, data documents, controls and motion code', t => {
  const base = process.env.CAKE_EXPORT;
  assert(base, 'Set CAKE_EXPORT to the verified pre-release export');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cake-home-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const out = path.join(temp, 'release');
  const hashes = build(base, out);
  const tilt = Object.keys(hashes).find(f => f.startsWith('salon-tilt-'));
  assert.ok(tilt, 'the homepage must load its own mouse tilt handler');
  assert.equal(tilt, 'salon-tilt-' + hashes[tilt].slice(0, 16) + '.js');
  assert.equal(Object.keys(hashes).length, 7);
  const js = Object.keys(hashes).find(f => f.startsWith('_next/') && f.endsWith('.js'));
  const cursor = Object.keys(hashes).find(f => f.startsWith('cursor-bloom-'));
  assert.equal(cursor, 'cursor-bloom-' + hashes[cursor].slice(0, 16) + '.js');
  const css = Object.keys(hashes).find(f => f.endsWith('.css'));
  const old = Object.keys(sourceHashes).find(f => f.startsWith('_next/') && f.endsWith('.js'));
  const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');
  assert.equal(read(out, cursor), composeCursor(read(base, 'cursor-bloom.js')));
  assert.equal(read(base, 'cursor-bloom.js'), read(import.meta.dirname, '../../public/cursor-bloom.js'));
  for (const [file, hash] of Object.entries(hashes)) {
    assert.equal(createHash('sha256').update(read(out, file)).digest('hex'), hash);
  }
  for (const file of ['index.html', 'index.txt', '__next.__PAGE__.txt']) {
    const html = read(out, file);
    const nextPath = file.endsWith('.txt') ? js.slice('_next/'.length) : '/' + js;
    assert(html.includes(nextPath));
    assert(!html.includes(path.basename(old)));
    assert(!html.includes('/cursor-bloom.js'));
    assert.equal(html.split('/' + cursor).length - 1,
      read(base, file).split('/cursor-bloom.js').length - 1);
    if (file.endsWith('.txt')) {
      assert.equal(html, read(base, file).replaceAll(path.basename(old), path.basename(js))
        .replaceAll('/cursor-bloom.js', '/' + cursor));
    }
  }
  const before = read(base, 'index.html');
  const after = read(out, 'index.html');
  assert(after.includes(css));
  assert.equal(after.split('/' + tilt).length - 1, 1);
  const media = '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)';
  const controller = read(out, tilt);
  assert.ok(controller.includes(media) && read(out, css).includes(media));
  assert.ok(controller.includes('event.pointerType !== "mouse"'));
  assert.equal(after.split('<script src="/' + cursor + '"').length - 1, 1);
  assert(after.includes('PNG·JPG·PDF'));
  assert(after.includes('class="mobile at-store"'));
  assert.equal((after.match(/<a class="at-art"/g) || []).length, 3);
  // Match the host's delegated mouse handler after server rendering.
  const classes = Array.from(after.matchAll(/ class="([^"]+)"/g), m => m[1].split(/\s+/));
  assert.equal(classes.filter(list => list.includes('product-card')).length, 3);
  for (const photo of ['stage', 'at-story-photo']) {
    assert(classes.some(list => list.includes(photo) && list.includes('inspiration-card')), photo);
  }
  assert(after.includes('--theme-primary:#581B2A'));
  const urls = html => new Set(Array.from(html.matchAll(/<a [^>]*?href="([^"]+)"/g), node => node[1]));
  for (const href of urls(before)) assert(urls(after).has(href), 'Missing link ' + href);
  const ids = Array.from(after.matchAll(/ id="([^"]+)"/g), match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
  for (const href of urls(after)) if (href.startsWith('#')) assert(ids.includes(href.slice(1)), href);
  const order = ['top', 'sheet-show', 'size-finder', 'products', 'how', 'inspiration', 'business', 'faq', 'custom-design'];
  for (const [i, id] of order.entries()) {
    assert(ids.includes(id));
    if (i) assert(ids.indexOf(order[i - 1]) < ids.indexOf(id), id);
  }
  const code = read(out, js);
  const original = read(base, old);
  const block = (from, to) => original.slice(original.indexOf(from), original.indexOf(to));
  for (const unchanged of [
    block('function useDessertCycle(', 'function I({t:e,wave:i'),
    block('const CsSheetShowcase=', 'function Q(){')
  ]) {
    assert(unchanged.length > 1000 && code.includes(unchanged));
  }
  for (const match of (read(import.meta.dirname, 'atelier.jsx') + read(out, css)).matchAll(/\/(?:salon-\d+|gallery-photos-\d+|optimized)\/[\w-]+\.webp/g)) {
    assert(fs.existsSync(path.join(base, match[0])), match[0]);
  }
  assert.throws(() => build(out, path.join(temp, 'double')), /Unexpected source/);
  assert.throws(() => build(base, out), /new output/);
});
