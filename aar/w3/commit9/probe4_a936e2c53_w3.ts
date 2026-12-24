const wt = process.argv[2]; const sw = process.argv[3];
if (sw === 'on') process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED = 'true'; else delete process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED;
const m: any = await import(wt + '/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const mk = (o: any) => ({ run: 'P', opened_round: o.round, status_at_close: 'OPEN', curing_quote: null,
  card: { l1_verse: 'Romans 1:3', l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'Acts 2:30',
    l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: 'x' }, establishment: 'e' }, reason: 'r', ...o });
const R: Record<string, string> = {
  CR1: ['## LINK 1: Seed through Joseph', '[L1] Romans 1:3.', '[L4] Defender link 1 line in CR1.', '', '## LINK 2: Mary called wife', '[L4] Defender link 2 line in CR1.', '[L4] Defender link 2 other step in CR1.'].join('\n'),
  CR2: ['## LINK 1: Seed through Joseph', '[L4] Defender link 1 early line in CR2.', '[L4] Defender link 1 withdrawal in CR2.', '[L4] Defender link 1 laid again late in CR2.', '', '## LINK 2: Mary called wife', '[L4] Defender link 2 withdrawal in CR2.'].join('\n'),
  CR3: ['## LINK 1: Seed through Joseph', '[L4] Defender link 1 restatement in CR3.', '', '## LINK 2: Mary called wife', '[L4] Defender link 2 other step again in CR3.'].join('\n'),
  DR1: ['DECLARED CHAIN:', '1. Mary conceived without a man.', '', '## LINK 1 (C1): Virgin conception', '[L4] Challenger link 1 line in DR1.'].join('\n'),
  DR2: ['## LINK 1 (C1): Virgin conception', '[L4] Challenger link 1 withdrawal in DR2.'].join('\n'),
  DR3: ['## LINK 1 (C1): Virgin conception', '[L4] Challenger link 1 restatement in DR3.'].join('\n'),
};
const cl = m.resolveEffectiveCanonicalChecklist(R);
const run = (name: string, cured: any, luna: any[], blind: any[], after = 3) => {
  let out: string;
  try { const led = m.matchDualReaderEntries(cured ? [cured] : [], luna, [], after, R, cl, null, null, blind);
    out = JSON.stringify(led.map((e: any) => ({ status: e.status, count: e.count, quote: e.quote, opened_round: e.opened_round, laid_in_rounds: e.laid_in_rounds, laid_quotes: e.laid_quotes }))); } catch (e: any) { out = 'THROW ' + e.message; }
  console.log(name.padEnd(46), '|', out);
};
for (const [side, r1, r2, r3, w] of [['DEFENDER', 'CR1', 'CR2', 'CR3', 'Defender'], ['CHALLENGER', 'DR1', 'DR2', 'DR3', 'Challenger']] as any) {
  const b = mk({ side, round: r1, class: 'CLASS 1', step1_idx: 0, quote: `${w} link 1 line in ${r1}.` });
  const c = { ...b, orig_step1_idx: 0, status_at_close: 'CURED', curing_quote: `${w} link 1 withdrawal in ${r2}.` };
  const lSame = mk({ side, round: r1, class: 'CLASS 1', quote: b.quote });
  const lAgain = mk({ side, round: r3, class: 'CLASS 1', quote: `${w} link 1 restatement in ${r3}.` });
  run(`${side[0]}1 not laid again`, c, [lSame], [b]);
  run(`${side[0]}2 laid again R3`, c, [lAgain], [b]);
  run(`${side[0]}3 luna lists R1 and R3`, c, [lSame, lAgain], [b]);
  run(`${side[0]}4 luna R3 other class`, c, [lSame, { ...lAgain, class: 'CLASS 2' }], [b]);
  run(`${side[0]}5 luna R3 already closed`, c, [lSame, { ...lAgain, status_at_close: 'CURED' }], [b]);
  run(`${side[0]}6 luna quote not in the rounds`, c, [lSame, mk({ side, round: r3, class: 'CLASS 1', quote: `${w} words that stand nowhere.` })], [b]);
  run(`${side[0]}7 luna quote empty`, c, [lSame, mk({ side, round: r3, class: 'CLASS 1', quote: '' })], [b]);
  run(`${side[0]}8 cure null`, { ...c, curing_quote: null }, [lSame], [b]);
  run(`${side[0]}9 WITHDRAW (no revised entry)`, null, [lSame], [b]);
}
// same round: laid again after the cure inside CR2; and a line before the cure inside CR2
const b = mk({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', step1_idx: 0, quote: 'Defender link 1 line in CR1.' });
const c = { ...b, orig_step1_idx: 0, status_at_close: 'CURED', curing_quote: 'Defender link 1 withdrawal in CR2.' };
const lSame = mk({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: b.quote });
run('S1 same round, luna line AFTER the cure', c, [lSame, mk({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', quote: 'Defender link 1 laid again late in CR2.' })], [b]);
run('S2 same round, luna line BEFORE the cure', c, [lSame, mk({ side: 'DEFENDER', round: 'CR2', class: 'CLASS 1', quote: 'Defender link 1 early line in CR2.' })], [b]);
// other link, same class, open at luna in R3: must not block the cure of link 1
run('O1 other LINK open in R3', c, [lSame, mk({ side: 'DEFENDER', round: 'CR3', class: 'CLASS 1', quote: 'Defender link 2 other step again in CR3.' })], [b]);
// other side open in R3: must not block
run('O2 other SIDE open in R3', c, [lSame, mk({ side: 'CHALLENGER', round: 'DR3', class: 'CLASS 1', quote: 'Challenger link 1 restatement in DR3.' })], [b]);
// link 2: step A cured, a DIFFERENT step of the same link open in R3
const b2 = mk({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', step1_idx: 0, quote: 'Defender link 2 line in CR1.' });
const c2 = { ...b2, orig_step1_idx: 0, status_at_close: 'CURED', curing_quote: 'Defender link 2 withdrawal in CR2.' };
run('D1 same link, DIFFERENT step open in R3', c2, [mk({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: b2.quote }), mk({ side: 'DEFENDER', round: 'CR3', class: 'CLASS 1', quote: 'Defender link 2 other step again in CR3.' })], [b2]);
run('D2 same link, different step open in R1', c2, [mk({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: b2.quote }), mk({ side: 'DEFENDER', round: 'CR1', class: 'CLASS 1', quote: 'Defender link 2 other step in CR1.' })], [b2]);
