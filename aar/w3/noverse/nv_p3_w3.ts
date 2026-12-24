import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const W = process.argv[2] || 'wt_nv';
const R = await import(`../${W}/${E}/core/readers_layers_rule.ts`);
const P = await import(`../${W}/${E}/core/panel_pipeline.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
const out: string[] = [];
for (const rtk of ['pcaba481', '1evc50lz']) {
  const s = stored.find((x: any) => x.rt === rtk); const rt: string = runs.find((x: any) => x.rt.endsWith(rtk)).rounds;
  const ents = [...s.grants.after_r2.entries, ...s.grants.after_r3.entries].filter((e: any) => e.quote && e.quote.split(' ').length >= 7 && rt.includes(e.quote));
  const A = ents.find((e: any) => e.side === 'DEFENDER') || ents[0], B = ents.find((e: any) => e.side === 'CHALLENGER' && e !== A) || ents.find((e: any) => e !== A && !e.quote.includes(A.quote) && !A.quote.includes(e.quote));
  console.log(rtk, 'entries usable', ents.length, '| A', A.side, A.round, '| B', B.side, B.round);
  for (const [side, e1, e2] of [['DEFENDER', A, B], ['CHALLENGER', B, A]] as Array<[string, any, any]>) {
    const q1 = `[${e1.round}] "${e1.quote}"`, q2 = `[${e2.round}] "${e2.quote}"`;
    const part = `[${e1.round}] "${e1.quote.split(' ').slice(1, 5).join(' ')}"`;
    const verse = 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
    const lk2 = { l1: 'These words give the grant.', l3: 'These words confirm it.' };
    const C: Array<[string, string, string, any, boolean]> = [
      ['a two different lines', `NO VERSE ${q1}`, q2, lk2, true],
      ['b same line twice', `NO VERSE ${q1}`, q1, lk2, false],
      ['c a part of the first line', `NO VERSE ${q1}`, part, lk2, false],
      ['c2 the first is a part of the second', `NO VERSE ${part}`, q1, lk2, false],
      ['c3 same line, other case and marks', `NO VERSE ${q1}`, q1.toUpperCase().replace(/\./g, ''), lk2, false],
      ['d one line and a supporting verse, no tag', `NO VERSE ${q1}`, verse, lk2, true],
      ['e bare NO VERSE, one line in L3', 'NO VERSE', q2, lk2, false],
      ['f two lines, link of L1 only', `NO VERSE ${q1}`, q2, { l1: 'These words give the grant.' }, false],
      ['g two lines, one sentence for both', `NO VERSE ${q1}`, q2, 'These words give the grant and confirm it.', false],
      ['h two lines, no round tag in L3', `NO VERSE ${q1}`, `"${e2.quote}"`, lk2, false],
    ];
    for (const [name, l1, l3, links, want] of C) {
      const dec = R.hasValidDecisionLayers({ l1, l2: 'NOT LAID', l3, links, l4: 'The grant stands as written.' }, true);
      const lstr = typeof links === 'string' ? links : Object.entries(links).map(([k, v]) => `${k.toUpperCase()}: ${v}`).join(' ');
      const gtxt = `GRANT-LEDGER: ${side} -- [${e1.round}] -- GRANT -- "${e1.quote}" -- detail\nLAYERS: [L1] ${l1} | [L2] NOT LAID | [L3] ${l3} | [LINKS] ${lstr} | [L4] The grant stands as written.`;
      const gr = R.listGrantsWithoutLayers(gtxt).length === 0;
      const syn = P.checkEnforcerFourLayerSubstance(`[L1] ${l1} | [L2] NOT LAID | [L3] ${l3} | [L4] The grant stands as written.`, 'E-SYN', rt, null, { allowNoVerse: true });
      const synWant = /^[fg]/.test(name) ? true : want; // the synthesis form has no links place
      out.push(`${rtk} ${side.padEnd(10)} ${name.padEnd(40)} decision ${dec ? 'PASS' : 'HELD'}${dec === want ? '' : ' <<UNEXPECTED'} | grants ${gr ? 'PASS' : 'HELD'}${gr === want ? '' : ' <<UNEXPECTED'} | synthesis ${syn.ok ? 'PASS' : 'HELD'}${syn.ok === synWant ? '' : ' <<UNEXPECTED ' + syn.reason}`);
    }
    // grants links, a verse form (W4 17900 item 3)
    const base = (l2: string, links: string) => `GRANT-LEDGER: ${side} -- [${e1.round}] -- GRANT -- "${e1.quote}" -- detail\nLAYERS: [L1] ${verse} | [L2] ${l2} | [L3] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" | [LINKS] ${links} | [L4] The grant stands as written.`;
    const G: Array<[string, string, string, boolean]> = [
      ['L2 NOT LAID, no L2 link', 'NOT LAID', 'L1: The verse names the fruit of his loins. L3: The verse names the seed of David.', true],
      ['L2 NOT LAID, "L2: NOT LAID." in LINKS', 'NOT LAID', 'L1: The verse names the fruit of his loins. L2: NOT LAID. L3: The verse names the seed of David.', true],
      ['one sentence for all', 'NOT LAID', 'The verses name the fruit of his loins and the seed.', false],
      ['L2 shown, its link missing', 'karpos (G2590, "fruit")', 'L1: The verse names the fruit of his loins. L3: The verse names the seed of David.', false],
      ['L2 shown, three links', 'karpos (G2590, "fruit")', 'L1: The verse names the fruit of his loins. L2: The word is fruit. L3: The verse names the seed of David.', true],
      ['links written L1=, L3=', 'NOT LAID', 'L1=The verse names the fruit of his loins, L3=The verse names the seed of David.', false],
    ];
    for (const [name, l2, links, want] of G) { const ok = R.listGrantsWithoutLayers(base(l2, links)).length === 0; out.push(`${rtk} ${side.padEnd(10)} GRANTS LINKS ${name.padEnd(40)} ${ok ? 'PASS' : 'HELD'}${ok === want ? '' : ' <<UNEXPECTED'}`); }
  }
}
out.forEach(o => console.log(o)); console.log('unexpected:', out.filter(o => o.includes('UNEXPECTED')).length, 'of', out.length);
