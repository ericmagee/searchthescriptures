/**
 * The launch page says so before the start when a topic is too long, and starts nothing (Wall 22265, 3).
 * The page's own script is run; the topic in the box is never cut or changed.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const src = fs.readFileSync(path.join(root, 'vercel-dashboard/public/odv1.js'), 'utf8');

function press(topic: string) {
  const fields: Record<string, { value: string; disabled?: boolean; textContent?: string }> = {
    odtopic: { value: topic },
    oddeng: { value: 'sonnet' },
    oddprof: { value: 'plain' },
    odceng: { value: 'spark' },
    odcprof: { value: 'oracle' },
    odbtn: { value: '', disabled: false, textContent: 'Launch debate' },
  };
  const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const shown: string[] = [];
  const ctx: Record<string, unknown> = {
    TABS: [['challenger', 'Challenger']],
    cur: 'odv1',
    setupCtl: () => {},
    loadTab: () => {},
    clrErr: () => {},
    showErr: (m: string) => shown.push(m),
    listHTML: () => {},
    esc: (s: unknown) => String(s ?? ''),
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      return new Promise(() => {});
    },
    document: { getElementById: (id: string) => fields[id] ?? null },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  (ctx.launchOdv1 as () => void)();
  return { calls, shown, fields };
}

const words = (n: number) => 'Did Christ have a biological father? '.repeat(500).slice(0, n - 1) + 'x';

test('a topic of 501 characters starts nothing, is named with its length, and stays in the box as typed', () => {
  const topic = words(501);
  const r = press(topic);
  assert.equal(r.calls.length, 0);
  assert.equal(r.shown.length, 1);
  assert.equal(
    r.shown[0],
    'The topic is too long. It has 501 characters, and a debate topic can have at most 500. No debate was started. Your topic is still in the box. Please shorten it and press Launch debate again.',
  );
  assert.equal(r.fields.odtopic.value, topic);
  assert.equal(r.fields.odbtn.disabled, false);
  assert.equal(r.fields.odbtn.textContent, 'Launch debate');
});

test('a whole page of 16,105 characters, as on 12-30, starts nothing', () => {
  const r = press(words(16105));
  assert.equal(r.calls.length, 0);
  assert.match(r.shown[0], /It has 16,105 characters/);
});

test('a topic of 500 characters starts and is sent letter for letter', () => {
  const topic = words(500);
  const r = press(topic);
  assert.deepEqual(r.shown, []);
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].fn, 'launch_odv1');
  assert.equal(r.calls[0].args.p_topic, topic);
});

test('the usual topic starts as before; the blanks around it are not counted', () => {
  const r = press('  Did Christ have a biological father?' + ' '.repeat(600));
  assert.deepEqual(r.shown, []);
  assert.equal(r.calls[0].args.p_topic, 'Did Christ have a biological father?');
});

test('characters are counted as the database counts them: 500 signs outside the base plane are 500, not 1,000', () => {
  assert.equal(press('\u{10900}'.repeat(500)).calls.length, 1);
  assert.equal(press('\u{10900}'.repeat(501)).calls.length, 0);
});

test('a topic too short is still refused with its own words', () => {
  const r = press('abc');
  assert.equal(r.calls.length, 0);
  assert.deepEqual(r.shown, ['Give a fuller topic.']);
});
