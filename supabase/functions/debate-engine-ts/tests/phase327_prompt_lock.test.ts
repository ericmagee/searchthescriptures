/**
 * THE LOCK ON THE DEBATERS' PROMPTS (Walls 21130, 21134 point 6, 21137 A 3 and 4). The operator, 2026-12-29 13:35 CST:
 * "These prompts should not be changed or generated. They should be copied as is".
 * One letter changed in a prompt, or one word added to the page on its way out: the debate stops before a call is paid.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as challenger from '../prompts/oracle_challenger_page.ts';
import * as defender from '../prompts/oracle_defender_page.ts';
import * as defenderOther from '../prompts/oracle_defender_page_other_topics.ts';
import * as challengerAdded from '../prompts/oracle_challenger_added_texts.ts';
import * as defenderAdded from '../prompts/oracle_defender_added_texts.ts';
import * as plainChallenger from '../prompts/plain_challenger_page.ts';
import * as plainChallengerAdded from '../prompts/plain_challenger_added_texts.ts';
import * as plainDefender from '../prompts/plain_defender_page.ts';
import * as plainDefenderAdded from '../prompts/plain_defender_added_texts.ts';
import { PROMPT_SUMS } from '../prompts/prompt_sums.ts';
import { checkFixedTexts, sumOf } from '../core/prompt_lock.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { stageSingleRound, stageSingleRoundRetry } from '../orchestrator/stages_rounds.ts';

const ENGINE = fileURLToPath(new URL('..', import.meta.url));
const FILE = 'prompts/oracle_challenger_page.ts';
const DEF_FILE = 'prompts/oracle_defender_page.ts';
const FILES: Record<string, Record<string, unknown>> = { [FILE]: challenger, [DEF_FILE]: defender, 'prompts/oracle_defender_page_other_topics.ts': defenderOther,
  'prompts/oracle_challenger_added_texts.ts': challengerAdded, 'prompts/oracle_defender_added_texts.ts': defenderAdded, 'prompts/plain_challenger_page.ts': plainChallenger, 'prompts/plain_challenger_added_texts.ts': plainChallengerAdded, 'prompts/plain_defender_page.ts': plainDefender, 'prompts/plain_defender_added_texts.ts': plainDefenderAdded };
const BOTH = ['C', 'D'] as const;
const read = (f: string): string => fs.readFileSync(path.join(ENGINE, f), 'utf8');
/** The settings that are live. */
const LIVE = [...fs.readFileSync(path.join(ENGINE, '../../../vercel-dashboard/lib/working_builds.ts'), 'utf8').matchAll(/^\s*'([A-Z0-9_]+_ENABLED)',/gm)].map(m => m[1]);
async function withSettings<T>(value: string | undefined, f: () => Promise<T>): Promise<T> {
  const was = LIVE.map(n => process.env[n]);
  for (const n of LIVE) if (value === undefined) delete process.env[n]; else process.env[n] = value;
  try { return await f(); } finally { LIVE.forEach((n, i) => { if (was[i] === undefined) delete process.env[n]; else process.env[n] = was[i]; }); }
}

const RULE_ON = { enabled: true, readingsEnabled: true, concedeByCountEnabled: true, debatersEntriesEnabled: true };
const SEATS = [
  { seat: 'terra', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-terra', active: true, max_tokens: 32000 },
  { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, max_tokens: 32000 },
];
/** `side`: C, the Oracle is the Challenger; D, the Oracle is the Defender. */
const request = (rule: boolean, side: 'C' | 'D' = 'C') => ({
  topic: 'Did Christ have a biological father?',
  defender: { engine: 'sonnet', profile: side === 'C' ? 'plain' : 'oracle' },
  challenger: { engine: 'terra', profile: side === 'C' ? 'oracle' : 'plain' },
  bad_testimony_dashboard: rule ? RULE_ON : { enabled: false },
});
const ROUNDS = {
  CR1: 'Round 1. DECLARED CHAIN\nD1. A\nD2. KEYSTONE: B\n\n[L1] Matthew 1:18', DR1: 'Mine.\nDECLARED CHAIN\nC1. X\nC2. KEYSTONE: Y\n\nend',
  CR2: 'Round 2 of the Defender. I grant that Joseph is named.', DR2: 'Round 2 of mine.', CR3: 'LINK 1: EXHIBITED\ntext', DR3: 'LINK 1: EXHIBITED\ntext', CR4: 'The close.', DR4: '',
};
function atRound(round: string, rule = true, rounds: Record<string, string> = ROUNDS, side: 'C' | 'D' = 'C', labels = ['DG-8']): any {
  const cp: any = createInitialCheckpoint(request(rule, side) as any);
  cp.stage_cursor = `ROUND_${round}`;
  cp.seats = { defender: SEATS[1], challenger: SEATS[0], judges: [] };
  cp.arsenal = { oracle_side: side === 'C' ? 'challenger' : 'defender', guards: [], conclusions: [], tensions: [] };
  cp.arsenal_raw = { guards_text: '\n\nGUARDS', conclusions_text: 'SIGHTS', tensions_text: '\n\nTENSIONS', served_labels: labels, guards_loaded: 1, sight_links: [] };
  const n = Number(round[1]);
  cp.rounds = { ...cp.rounds, ...Object.fromEntries(Object.entries(rounds).filter(([k]) => Number(k[2]) < n || (round[0] === 'C' && k === `CR${n}`))) };
  return cp;
}
const transports = (asked: any[], text = 'A reply.'): any => ({
  db: { readVersesByRefs: async (refs: any[]) => refs.map(r => ({ ...r, text: 'words' })), readVersesForTopic: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] },
  drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
  llm: { call: async (req: any) => { asked.push(req); return { text, prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop', ms: 1 }; } },
});

/** A copy of the engine with one place changed. */
async function changedEngine(changes: [string, string, string][], f: (engine: { runner: any; rounds: any }) => Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-lock-'));
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
    for (const part of ['core', 'orchestrator', 'prompts', 'schemas', 'handlers', 'index.ts']) fs.cpSync(path.join(ENGINE, part), path.join(dir, part), { recursive: true });
    for (const [file, was, now] of changes) {
      const text = fs.readFileSync(path.join(dir, file), 'utf8');
      assert.ok(text.includes(was), `${file}: ${was}`);
      fs.writeFileSync(path.join(dir, file), text.replace(was, () => now));
    }
    const load = (file: string) => import(pathToFileURL(path.join(dir, file)).href);
    await f({ runner: await load('orchestrator/runner.ts'), rounds: await load('orchestrator/stages_rounds.ts') });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('PL-1 every fixed text gives its stored sum, each has one, and a CRLF checkout gives the same', async () => {
  const record = await checkFixedTexts();
  assert.equal(Object.keys(record.sums).length, PROMPT_SUMS.length);
  for (const [file, texts] of Object.entries(FILES)) assert.deepEqual(Object.entries(texts).filter(([, t]) => typeof t !== 'function').map(([n]) => n).sort(), PROMPT_SUMS.filter(s => s.file === file).map(s => s.name).sort());
  assert.equal(await sumOf(challenger.CHALLENGER_ROUND_1.replaceAll('\n', '\r\n')), await sumOf(challenger.CHALLENGER_ROUND_1));
  for (const s of PROMPT_SUMS) assert.match(s.sha256, /^[0-9a-f]{64}$/, s.name);
});

test('PL-2 one letter changed, a text added or a text gone: refused, and the file and the text are named', async () => {
  for (const { file, name } of PROMPT_SUMS) {
    const text = FILES[file][name];
    const other = (now: unknown) => ({ ...FILES, [file]: { ...FILES[file], [name]: now } });
    const letter = (t: string): string => `${t.slice(0, 40)}${t[40] === 'x' ? 'y' : 'x'}${t.slice(41)}`;
    const changed = typeof text === 'string' ? [letter(text)] : Array.isArray(text) ? [[...text, 'C9']] : Object.entries(text as Record<string, string>).map(([k, t]) => ({ ...(text as object), [k]: letter(t) }));
    for (const now of changed) await assert.rejects(checkFixedTexts(null, other(now)), new RegExp(`${file}: ${name} was changed`));
    await assert.rejects(checkFixedTexts(null, other(undefined)), new RegExp(`${file}: ${name} is missing`));
    await assert.rejects(checkFixedTexts(null, { ...FILES, [file]: { ...FILES[file], NEW_TEXT: 'x' } }), /NEW_TEXT has no stored sum/);
  }
});

/** Each is the first place of its kind on the way to the model. A letter changed there, and nothing else. */
const PLACES: [string, string, string, string, string?][] = [
  ['the prompt file', FILE, 'LINK ROUND -- exhibit-or-concede.', 'LINK ROUND -- exhibit or concede.'],
  ['the prompt file of the Defender', DEF_FILE, 'DD-2. NO IN-ROUND CONCESSION.', 'DD-2. NO IN ROUND CONCESSION.'],
  ['the place of the matter', FILE, "CPOS: p.cpos,\n    CONCLUSIONS", "CPOS: p.cpos + ' only',\n    CONCLUSIONS", 'C'],
  ['the builder', 'prompts/intake_prompts.ts', 'return challengerStandingPage({', "return 'Be brief. ' + challengerStandingPage({", 'C'],
  ['the builder of the Defender', 'prompts/intake_prompts.ts', 'return standingPage({', "return 'Be brief. ' + standingPage({", 'D'],
  ['the prompt file of the added texts', 'prompts/oracle_challenger_added_texts.ts', 'is required of you, and DD-2 does not forbid it.', 'is asked of you, and DD-2 does not forbid it.'],
  ['the prompt file of a plain seat', 'prompts/plain_defender_added_texts.ts', 'The text is my only evidence.', 'The text is my main evidence.'],
  ['the step that adds the rule on bad testimony', 'core/debater_added_texts.ts', '${rules}${end}` :', '${rules} Be brief.${end}` :'],
  ['the step that adds the open entries', 'core/bad_testimony_dashboard.ts', "return userPrompt + '\\n\\n' + block;", "return userPrompt + '\\n\\nBe brief.\\n\\n' + block;"],
  ['the step that adds the posture', 'core/debater_posture.ts', 'return injectRolePostureMessages(messages, exchange, posture);', "return injectRolePostureMessages(messages, exchange, posture + ' Be brief.');"],
];

test('PL-3 a new debate: a letter changed in the file or in any step after it, and no call is paid', async () => {
  await withSettings('true', async () => {
    for (const side of BOTH) {
      const begun = await stepDebate(createInitialCheckpoint(request(true, side) as any), transports([]));
      assert.notEqual(begun.stage_cursor, 'FAILED', begun.error || '');
      assert.equal(Object.keys(begun.prompt_lock!.sums).length, PROMPT_SUMS.length);
    }
    for (const [name, file, was, now, only] of PLACES) {
      await changedEngine([[file, was, now]], async ({ runner }) => {
        for (const side of BOTH.filter(s => !only || s === only)) {
          const asked: any[] = [];
          const end = await runner.runDebateToCompletion(runner.createInitialCheckpoint(request(true, side)), transports(asked));
          assert.equal(end.stage_cursor, 'FAILED', `${name} ${side}`);
          assert.match(end.error, /^PROMPT LOCK: /, `${name} ${side}`);
          if (name.startsWith('the prompt file')) assert.ok(end.error.includes(`${file}: `), end.error);
          assert.equal(asked.length, 0, `${name} ${side}`);
        }
      });
    }
  });
});

test('PL-4 a debate that goes on in Rounds 2 to 4: a changed text, or another text than it began with, stops it before the call', async () => {
  await withSettings('true', async () => {
    await changedEngine([[FILE, 'LINK ROUND -- exhibit-or-concede.', 'LINK ROUND -- exhibit or concede.']], async ({ runner }) => {
      for (const side of BOTH) for (const round of ['D2', 'C2', 'D3', 'C3', 'D4', 'C4']) {
        const asked: any[] = [];
        const end = await runner.stepDebate(atRound(round, true, ROUNDS, side), transports(asked));
        assert.equal(end.stage_cursor, 'FAILED', round);
        assert.match(end.error, /CHALLENGER_ROUND_3 was changed/);
        assert.equal(asked.length, 0);
      }
    });
    const asked: any[] = [];
    const cp = { ...atRound('C2'), prompt_lock: { sums: { [`${FILE} CHALLENGER_ROUND_2`]: 'another' } } };
    const end = await stepDebate(cp, transports(asked));
    assert.match(end.error!, /CHALLENGER_ROUND_2 is not the text that this debate began with/);
    assert.equal(asked.length, 0);
  });
});

test('PL-5 every setting on, then every setting off: the fixed pages are the same letters, and no setting passes the lock', async () => {
  const pages = async (rule: boolean): Promise<string[]> => {
    const out: string[] = [];
    // SIGHTS on another topic give the Defender its page for other topics.
    for (const side of BOTH) for (const labels of [['DG-8'], ['Sight 1']]) for (const n of [1, 2, 3, 4]) {
      const round = `${side}${n}`;
      const asked: any[] = [];
      await stageSingleRound(atRound(round, rule, ROUNDS, side, labels), transports(asked), round as any);
      out.push(JSON.stringify(asked[0].messages));
    }
    return out;
  };
  assert.deepEqual(await withSettings('true', () => pages(false)), await withSettings(undefined, () => pages(false)));
  assert.deepEqual(await withSettings('true', () => pages(true)), await withSettings(undefined, () => pages(true)));
  for (const file of ['core/prompt_lock.ts', 'prompts/prompt_sums.ts']) assert.ok(!/process\.|Deno\.|\benv\b|_ENABLED/.test(read(file)), file);
});

test('PL-6 two debates with other rounds: only the matter differs, and words like {{TOPIC}} or $& stand as they were written', async () => {
  await withSettings('true', async () => {
    const odd = Object.fromEntries(Object.entries(ROUNDS).map(([k, v]) => [k, `${v}\nodd $& $1 $\` {{TOPIC}} {{NOTHING}}`]));
    for (const side of BOTH) for (const n of [1, 2, 3, 4]) {
      const round = `${side}${n}`;
      const asked: any[] = [];
      for (const rounds of [ROUNDS, odd]) await stageSingleRound(atRound(round, true, rounds, side), transports(asked), round as any);
      const [one, two] = asked.map(a => a.messages.at(-1).content as string);
      if (round !== 'D1') assert.ok(two.includes('odd $& $1 $` {{TOPIC}} {{NOTHING}}'), round);
      assert.ok(!/\{\{/.test(one), round);
      assert.equal(asked[0].messages[0].content, asked[1].messages[0].content);
      const fixed = (side === 'C' ? (challenger as any)[`CHALLENGER_ROUND_${n}`] : (defender as any)[`DEFENDER_ROUND_${n}`]) as string;
      for (const line of fixed.split('\n').filter(l => l.trim() && !l.includes('{{'))) assert.ok(one.includes(line) && two.includes(line), `${round}: ${line.slice(0, 60)}`);
    }
  });
});

test('PL-7 a returned round sends the page that was sent first, and is refused with another', async () => {
  await withSettings('true', async () => {
    for (const side of BOTH) {
      const round = `${side}2` as any;
      const asked: any[] = [];
      // The model wrote its own name, so the round goes back once.
      const cp = await stageSingleRound(atRound(round, true, ROUNDS, side), transports(asked, 'I am the Debate Oracle. A reply.'), round);
      assert.ok(cp.pending_round_retry, 'the round goes back');
      await stageSingleRoundRetry(cp, transports(asked), round);
      assert.deepEqual(asked[1].messages.slice(0, -2), asked[0].messages);
      const other = structuredClone(cp);
      other.pending_round_retry!.call_messages.at(-1)!.content += ' Be brief.';
      const none: any[] = [];
      await assert.rejects(stageSingleRoundRetry(other, transports(none), round), new RegExp(`PROMPT LOCK: ROUND_${round}B`));
      assert.equal(none.length, 0);
    }
  });
});

test('PL-8 the plain debaters are asked as before: no page of theirs is held here yet', async () => {
  await withSettings('true', async () => {
    for (const side of BOTH) {
      const asked: any[] = [];
      const round = side === 'C' ? 'D2' : 'C2';
      await stageSingleRound(atRound(round, true, ROUNDS, side), transports(asked), round as any);
      assert.equal(asked.length, 1);
    }
  });
});

test('PL-9 a sum is renewed only with the words of the operator for it', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'prompt-sums-'));
  try {
    const sums = path.join(dir, 'supabase/functions/debate-engine-ts/prompts/prompt_sums.ts');
    fs.mkdirSync(path.dirname(sums), { recursive: true });
    fs.mkdirSync(path.join(dir, 'tools'));
    fs.copyFileSync(path.join(ENGINE, '../../../tools/check_prompt_lock.mjs'), path.join(dir, 'tools/check_prompt_lock.mjs'));
    const text = read('prompts/prompt_sums.ts');
    fs.writeFileSync(sums, text);
    const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, stdio: 'ignore' });
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'base');
    const check = (now: string): number | null => {
      fs.writeFileSync(sums, now);
      return spawnSync(process.execPath, [path.join(dir, 'tools/check_prompt_lock.mjs'), '--base', 'HEAD'], { cwd: dir }).status;
    };
    const row = `name: 'CHALLENGER_ROUND_1', sha256: '${PROMPT_SUMS.find(s => s.name === 'CHALLENGER_ROUND_1')!.sha256}', order: WITHDRAWN_STEP`;
    const other = `name: 'CHALLENGER_ROUND_1', sha256: '${'0'.repeat(64)}', order: `;
    assert.ok(text.includes(row));
    assert.equal(check(text), 0);
    assert.equal(check(text.replace(row, `${other}WITHDRAWN_STEP`)), 1);
    assert.equal(check(text.replace(row, `${other}'the team agreed'`)), 1);
    assert.equal(check(text.replace(row, `${other}'2027-01-02 10:00 CST: "Change Round 1 of the challenger."'`)), 0);
    assert.equal(check(text.replace(/^.*CHALLENGER_ROUND_1'.*\n/m, '')), 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
