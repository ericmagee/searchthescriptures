/** The first page of a debate names a keystone only where a judge's result for it is BROKEN (Walls 20603 item 1, 20604 B). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';

const PUBLIC = new URL('../../../../vercel-dashboard/public/', import.meta.url);
const sheet = (d: string, c: string, more = ''): string =>
  `RESULT: DEFENDER WINS\nKEYSTONE: ${d}\nDEFENSE STANDING: SELF-SUPPORTED\nCHALLENGER KEYSTONE: ${c}\nCHALLENGE STANDING: COLLAPSED\n${more}`;
const JUDGES = [
  { seat: 'chatgpt', model: 'gpt-6.1-terra', raw: sheet('D5 -- HELD', 'C4 -- BROKEN') },
  { seat: 'sol', model: 'gpt-6.1-sol', raw: sheet('D5 -- NOT CHALLENGED', 'C4 -- challenged, not broken') },
];
async function site(judges: typeof JUDGES): Promise<string> {
  const el = { innerHTML: '' };
  const box: any = {
    window: {}, TABS: [['challenger', 'Challenger']], cur: 'odv1', setupCtl: () => {}, loadTab: () => {}, clrErr: () => {},
    esc: (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
    turn: () => '', sheetFail: (e: unknown) => { throw e; },
    document: { getElementById: (id: string) => (id === 'sheet' ? el : id === 'ov' ? { classList: { add() {} } } : null) },
    rpc: async () => ({ topic: 't', created_at: '2026-12-28T14:35:14Z', outcome: 'DEFENDER PREVAILS', defender_engine: 'sol', defender_profile: 'oracle', challenger_engine: 'sol', challenger_profile: 'plain', judges: judges.map(j => ({ seat: j.seat, model: j.model, verdict_raw: j.raw })) }),
  };
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(new URL('odv1.js', PUBLIC), 'utf8'), box);
  box.odOpen('x');
  await new Promise(r => setTimeout(r, 10));
  const s = el.innerHTML;
  return s.slice(s.indexOf('>Summary<'), s.indexOf('>Judges<'));
}
const printed = (judges: typeof JUDGES): string => formatDebateMarkdown({
  run_token: 'T284', created_at: '2026-12-28T14:35:14Z', stage_times: {}, request: { topic: 't', defender: { engine: 'sol', profile: 'oracle' }, challenger: { engine: 'sol', profile: 'plain' } },
  seats: { judges: [] }, rounds: {}, enforcer_log: [], call_costs: [], alt1_judgments: [], alt2_judgments: [], panel_meta: {}, verse_sheets: { all: [] },
  panel_judgments: judges.map(j => ({ seat: j.seat, api_model: j.model, role: 'panel', raw_text: j.raw, defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 2, drv_uncured: 0 })),
} as any);

const B = 'KEYSTONE BROKEN';
const four = (rows: [string, string][]): typeof JUDGES => rows.map(([d, c], i) => ({ ...JUDGES[i % 2], raw: sheet(d, c) }));

test('a broken keystone is named with its side, its link and only the judges who say so', async () => {
  const s = await site(JUDGES);
  assert.ok(s.indexOf('>Panel<') < s.indexOf(`>${B}<`) && s.indexOf(`>${B}<`) < s.indexOf('>Date<'));
  assert.ok(s.includes(`>${B}</span><span class="ttl"><span style="white-space:normal">Challenger, C4: GPT-6.1 Terra</span></span>`));
  const p = printed(JUDGES);
  assert.match(p, /\*\*KEYSTONE BROKEN:\*\*\n- Challenger, C4: [^\n]*Terra[^\n]*\n/);
  assert.equal(/\*\*KEYSTONE BROKEN:\*\*\n[^\n]*Sol/.test(p), false);
  assert.ok(p.indexOf('**Judges:**') < p.indexOf(`**${B}:**`) && p.indexOf(`**${B}:**`) < p.indexOf('**OPEN ENFORCER'));
});

test('the Defender is named the same way, and two judges stand on one line', async () => {
  const both = four([['D5 -- BROKEN', 'C4 -- BROKEN'], ['D5 -- BROKEN', 'C4 -- NOT CHALLENGED']]);
  assert.ok((await site(both)).includes('>Defender, D5: GPT-6.1 Terra, GPT-6.1 Sol<br>Challenger, C4: GPT-6.1 Terra<'));
  assert.match(printed(both), /- Defender, D5: [^\n]*Terra[^\n]*, [^\n]*Sol[^\n]*\n- Challenger, C4: [^\n]*Terra/);
});

test('an older sheet that names no link, or CK, gives the side and the judge', async () => {
  const old = four([['BROKEN', 'CK -- BROKEN']]);
  assert.ok((await site(old)).includes('>Defender: GPT-6.1 Terra<br>Challenger: GPT-6.1 Terra<'));
  assert.match(printed(old), /- Defender: [^\n]*Terra[^\n]*\n- Challenger: [^\n]*Terra/);
});

test('no row for any other result, an older debate, a judge\'s own sentence, or an unfinished sheet', async () => {
  const none = [
    ...['HELD', 'STANDS', 'NOT CHALLENGED', 'challenged, not broken', 'NO FOOTING', 'NARROWED (EXCESS)', 'WITHDRAWN'].map(r => sheet(`D5 -- ${r}`, `C4 -- ${r}`)),
    sheet('NONE (no keystone named)', 'NONE (no keystone named)'),
    'RESULT: DEFENDER WINS',
    'KEYSTONE: the last link is BROKEN because of Romans 1:3',
    'KEYSTONE: D5 -- HELD\nDEFENSE STANDING: NOT COUNTED (unfinished sheet)\nCHALLENGER KEYSTONE: C4 -- BROKEN',
  ];
  for (const raw of none) {
    const one = [{ ...JUDGES[0], raw }];
    assert.equal((await site(one)).includes(B), false, raw);
    assert.equal(printed(one).includes(`\n**${B}:**`), false, raw);
  }
});
