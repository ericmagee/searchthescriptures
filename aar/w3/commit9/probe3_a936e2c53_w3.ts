const wt = process.argv[2]; process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED = process.argv[3] === 'on' ? 'true' : '';
const m: any = await import(wt + '/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const mk = (o: any) => ({ run: 'P', opened_round: o.round, status_at_close: 'OPEN', curing_quote: null,
  card: { l1_verse: 'Romans 1:3', l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'Acts 2:30',
    l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: 'x' }, establishment: 'e' }, reason: 'r', ...o });
const A = 'Because the conception is placed in a virgin by the Holy Ghost, I infer that the line of David reached his flesh through Mary.';
const W = 'I withdraw the step that carried the line of David through Mary and rest only on the promise.';
const B = 'The line of David reached his flesh through Mary his mother, since the conception in a virgin leaves no other human source.';
const mkR = (dr3: string[]) => ({
  DR1: ['DECLARED CHAIN:', '1. Mary conceived without a man.', '2. The line of David reached Christ through Mary.', '', A, '', '## KEYSTONE', 'No, Christ had no biological father.'].join('\n'),
  DR2: [W].join('\n'),
  DR3: dr3.join('\n'),
});
const head = ['## LINK 1 (C1): Virgin conception', '[L1] Matthew 1:18.', '[L4] Mary conceived without a man.', '', '## LINK 2 (C2): Line of David through Mary', '[L1] Romans 1:3.'];
const tail = ['', '## KEYSTONE (CK)', 'No, Christ had no biological father.'];
const b = mk({ side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', step1_idx: 0, quote: A });
const c = { ...b, orig_step1_idx: 0, status_at_close: 'CURED', curing_quote: W };
const show = (name: string, R: any, luna: any[]) => { const cl = m.resolveEffectiveCanonicalChecklist(R);
  const led = m.matchDualReaderEntries([c], luna, [], 3, R, cl, null, null, [b]);
  console.log(name.padEnd(44), '|', led.map((e: any) => `${e.side[0]} ${e.link_id} ${e.status} c=${e.count}`).join(' ; ')); };
const R1 = mkR([...head, '[L4] ' + B, ...tail]);
show('X1 laid again in other words, R3', R1, [mk({ side: 'CHALLENGER', round: 'DR3', class: 'CLASS 1', quote: B })]);
show('X2 not laid again (luna lists R1 line)', mkR([...head, '[L4] The promise to David stands on the oath alone.', ...tail]), [mk({ side: 'CHALLENGER', round: 'DR1', class: 'CLASS 1', quote: A })]);
show('X3 laid again word for word, R3', mkR([...head, '[L4] ' + A, ...tail]), [mk({ side: 'CHALLENGER', round: 'DR3', class: 'CLASS 1', quote: A })]);
