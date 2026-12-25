import { checkEnforcerFourLayerSubstance } from '../wt_stk2/supabase/functions/debate-engine-ts/core/panel_pipeline.ts';
const rt = '[CR3] I withdraw the claim that the genealogy of Luke is Mary\'s. Romans 1:3 "made of the seed of David according to the flesh". Acts 2:30 "of the fruit of his loins, according to the flesh".\n[CR4] I never claimed the genealogy of Luke is Mary\'s line.';
const kjv = new Map<string,string>([['Romans 1:3','Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],['Acts 2:30','Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;']]);
const cases: Record<string,string> = {
  A_no_verse: '[L1] NO VERSE [CR3] "I withdraw the claim that the genealogy of Luke is Mary\'s" | [L2] NOT LAID | [L3] [CR4] "I never claimed the genealogy of Luke is Mary\'s line" | [L4] The side withdrew the claim in round 3, so the synthesis sentence is true.',
  B_with_verses: '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Both verses name flesh descent, so the withdrawal sentence stands as written.',
  C_l2_none: '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] none | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Both verses name flesh descent, so the withdrawal sentence stands as written.',
  D_l2_notlaid_long: '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID -- no Hebrew or Greek of that verse is laid in the record | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Both verses name flesh descent, so the withdrawal sentence stands as written.',
};
for (const [k, why] of Object.entries(cases)) {
  const r = checkEnforcerFourLayerSubstance(why, 'E-SYN', rt, kjv, { verdict: 'AGREE', flaggedLine: 'The defender withdrew the claim about Luke.' });
  console.log(k, JSON.stringify({ ok: r.ok, missing: r.missing }));
}
