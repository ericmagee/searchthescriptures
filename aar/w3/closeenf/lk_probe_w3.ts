import { checkEnforcerFourLayerSubstance } from '../wt_stk2/supabase/functions/debate-engine-ts/core/panel_pipeline.ts';
import { coerceLinksToObject } from '../wt_stk2/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts';
const base = '[CR3] I withdraw the claim. Romans 1:3 "made of the seed of David according to the flesh". Acts 2:30 "of the fruit of his loins, according to the flesh". Matthew 1:20 "that which is conceived in her is of the Holy Ghost". Luke 2:48 "thy father and I have sought thee sorrowing". John 6:42 "the son of Joseph". Hebrews 7:14 "our Lord sprang out of Juda". Psalms 132:11 "Of the fruit of thy body". Luke 1:27 "of the house of David".\n[CR4] I never claimed it.';
const rtLaid = base + ' The foundation was laid in round 1.';
const kjv = new Map<string,string>([
 ['Romans 1:3','Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
 ['Acts 2:30','Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
 ['Matthew 1:20','for that which is conceived in her is of the Holy Ghost.'],['Luke 2:48','thy father and I have sought thee sorrowing.'],['John 6:42','Is not this Jesus, the son of Joseph, whose father and mother we know?'],['Hebrews 7:14','For it is evident that our Lord sprang out of Juda;'],['Psalms 132:11','Of the fruit of thy body will I set upon thy throne.'],['Luke 1:27','To a virgin espoused to a man whose name was Joseph, of the house of David;']]);
const L1 = '[L1] Romans 1:3 "made of the seed of David according to the flesh"';
const L3 = '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh"';
const L4 = '[L4] Both verses name flesh descent, so the closing line contradicts the earlier one.';
const mk = (l2: string, links: string) => `${L1} | ${l2} | ${L3}${links ? ' | ' + links : ''} | ${L4}`;
const cases: Array<[string,string,string]> = [
 ['N1 NOT LAID, rounds without the word laid', mk('[L2] NOT LAID',''), base],
 ['N2 NOT LAID, rounds with the word laid', mk('[L2] NOT LAID',''), rtLaid],
 ['K0 no LINKS place', mk('[L2] none',''), base],
 ['K1 LINKS plain sentences', mk('[L2] none','[LINKS] L1: the verse names the flesh seed. L3: the oath names the fruit of his loins.'), base],
 ['K2 LINKS name the two verses again', mk('[L2] none','[LINKS] L1: Romans 1:3 names the flesh seed. L3: Acts 2:30 names the fruit of his loins.'), base],
 ['K3 LINKS name six more verses of the record', mk('[L2] none','[LINKS] L1: Romans 1:3 with Matthew 1:20, Luke 2:48 and John 6:42 names the seed. L3: Acts 2:30 with Hebrews 7:14, Psalms 132:11 and Luke 1:27 names the loins.'), base],
 ['K4 LINKS quote words that stand in no verse', mk('[L2] none','[LINKS] L1: Romans 1:3 says "born of a virgin without a man". L3: Acts 2:30 says "a legal heir only".'), base],
 ['K5 LINKS with a Greek word named', mk('[L2] none','[LINKS] L1: the Greek word sperma (G4690) is seed. L3: the oath names the loins.'), base],
];
for (const [name, why, rt] of cases) {
  const r = checkEnforcerFourLayerSubstance(why, 'E-CLOSECON', rt, kjv, { verdict: 'CONFIRMED', flaggedLine: 'I withdraw the claim | I never claimed it' });
  const seg = (why.match(/\[LINKS\]([\s\S]*?)\|\s*\[L4\]/) || [,''])[1];
  console.log(name, '=>', r.ok ? 'PASS' : 'HELD ' + JSON.stringify(r.missing), seg ? '| links read: ' + JSON.stringify(Object.keys(coerceLinksToObject(seg) || {})) : '');
}
