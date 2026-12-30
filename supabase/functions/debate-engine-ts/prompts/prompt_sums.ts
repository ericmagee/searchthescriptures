/**
 * THE SHA256 OF EVERY FIXED PROMPT TEXT OF THE DEBATERS. core/prompt_lock.ts stops a debate where a text no longer gives its sum.
 *
 * The operator, 2026-12-29 13:35 CST: "These prompts should not be changed or generated. They should be copied as is".
 * A sum is renewed only on his order for that text, one seat at a time, and `order` then quotes it with its date and time.
 * node tools/check_prompt_lock.mjs --base <commit> refuses a renewed sum whose `order` was not renewed with it.
 */
export interface LockedText {
  file: string;
  name: string;
  sha256: string;
  order: string;
}

const CHALLENGER = 'prompts/oracle_challenger_page.ts';
const AS_IT_WON =
  '2026-12-29 13:35 CST: "I want the prompts for the challenger that won to be static, and they to be used in each and every challenger debate."';
const TWO_BROKEN_LINKS = '2026-12-29 14:02 CST: "two broken links or broken keystone is a loss"';
const DEFENDER = 'prompts/oracle_defender_page.ts';
const DEFENDER_OTHER = 'prompts/oracle_defender_page_other_topics.ts';
const PLAIN_CHALLENGER = 'prompts/plain_challenger_page.ts';
const PLAIN_DEFENDER = 'prompts/plain_defender_page.ts';
const SAME_PROCESS =
  '2026-12-29 13:57 CST: "And I want that for the defense, for the defender and for the challenger, same process"';
const CURE_LINE =
  '2026-12-29 15:46 CST: "Yes, add it as written" (card: "Add this one sentence to the Challenger\'s page before you launch?", WALL-21198)';

/** The lines on the declared act (words: WALL-21338). They go live only after the operator has seen the exact words. */
const THE_ACT =
  '2026-12-29 19:52 CST: "Yes, build and test it" (card on the declared act, WALL-21328)';

/** The seat files, whole. */
export const PROMPT_SUMS: LockedText[] = [
  { file: CHALLENGER, name: 'CHALLENGER_STANDING_PAGE', sha256: 'ccd4a1428bbf4b9f4163c3300cda76547d801afe15288fb52b77947ce6db9498', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_1', sha256: '5e398bace7283d4fe2a4b801c6646468ed35ded02abd2883cf6f80b3f0117878', order: AS_IT_WON },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_2', sha256: '31f3cd626389c1e91e70758ef8a5694a5fb7be0d655298eb2af47e343ec79b2f', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_3', sha256: 'e57d0629f1a682f4db77471fc64af275def3a6ebb87b648574a5c95f470969fe', order: AS_IT_WON },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_4', sha256: '018ff3137f9878eea8305cdc2e1f4228f74097afce690f3d8bbfd8173e9b65c6', order: AS_IT_WON },
  { file: CHALLENGER, name: 'CHALLENGER_LAYERS_AT_THE_END', sha256: '0f29bf5f5ffcf5c773e84d5496bed179c6db108cd8fa5ddb07e2d92f67895bbb', order: AS_IT_WON },
  { file: DEFENDER, name: 'DEFENDER_STANDING_PAGE', sha256: '431d0d81631b0708db779f783ea2d21839dfd4b8b27e100668e19b9da26e2971', order: SAME_PROCESS },
  { file: DEFENDER, name: 'DEFENDER_ROUND_1', sha256: 'dc5f92ae943a11e9a4569af5979ff0b49419973795e99a3b0c367a31838e212d', order: THE_ACT },
  { file: DEFENDER, name: 'DEFENDER_ROUND_2', sha256: '7a09dfa5a19f657f9ab419b08d4682f5379570a8fb06cedca0d745b1aca274d8', order: THE_ACT },
  { file: DEFENDER, name: 'DEFENDER_ROUND_3', sha256: 'd30a7b93a554852238c56a0e356d3b1834b40c4ad610418874e6caa6f0a60df0', order: THE_ACT },
  { file: DEFENDER, name: 'DEFENDER_ROUND_4', sha256: '328d930df326b1db68b419274f690bd3736ced6193175b6dc0f3d05a08fbcb33', order: THE_ACT },
  { file: DEFENDER, name: 'DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_STANDING_PAGE', sha256: 'ffed91d5415582cecd07d03ad19852a0bf7ea3606350d8b693622deaf2051c1f', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_1', sha256: 'dc5f92ae943a11e9a4569af5979ff0b49419973795e99a3b0c367a31838e212d', order: THE_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_2', sha256: '4de52e7c239ae107128275810ad1b9570fef00d2873fedbeef31f2b6f3b9ce19', order: THE_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_3', sha256: '2692e73ae5981b09dcea6669ad909ff8796022e44984f0176603e75cd1012187', order: THE_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_4', sha256: '5aee2b9599b9acd3400903487ef1a597a81adf999a4afd60d1930e11431729cf', order: THE_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'bbaa5ea10483d34505ef5d2d9283df6c9a56997e8444617efac073d0fe687ffc', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'OPEN_ENTRIES_WITH_CURE_LINE', sha256: 'fd925d09c4d73871629e26617342e05b6fc5bdfdcaac7e35003145693a3a7813', order: CURE_LINE },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: '3ed0d91134d9e7ddafb5865e2f48c1897745279a9f80c4da35c7eff1b2922014', order: SAME_PROCESS },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '44858467ac795629ea5139b3d16c8623acda30c4bf6bf4d866dae80528c3db8a', order: SAME_PROCESS },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: '7a622a6045b013a245efc34879fc3e37c90fadf872a3bb38e6389e6f9420648c', order: SAME_PROCESS },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '35a41a31488fa4abd59667b956ff937dea63e76790958e3f444c82fe07800faa', order: SAME_PROCESS },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'e4591a860bae3c5e6ae0d58215801898be4b8d2598fd6213ac22f4b85077dec7', order: SAME_PROCESS },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: 'b2dbcab36279562538bf629024fa82eec55c8a30fd358524f4798c13d1a4e4fc', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_STANDING_PAGE', sha256: 'e416543db3c5f7ea77d988701418c972c0bbfba6e401b58b509a81b006734ac6', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_1', sha256: '3083214e75c57f26e292730625ad9ab05e22e4f115cb89bd988b79e908870bbe', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_2', sha256: '247c427e8ab6fcec754dee56421cba173bc41bf720df1f00297dc68a205dfe0b', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_3', sha256: '8e4e6deb09a39848d887f1a767e7fe13ee59e22a2b05a22043b3779fff924191', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_4', sha256: 'fca058110fb7d21f9a09bf2d2dbdefae56ff7ce89317bf0f7c2e690d038b165c', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_STANDING_PAGE', sha256: '78dba467efc9b9b4b9ecac192f598e802b65aeb08c24a02ea6b6e06e9f39d9dc', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_1', sha256: '2ba6f99a1a3ed3d6e5907aab846f3fcc33d7e44c5e94cdc209d24ac192904ba9', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_2', sha256: '49878dc33d6baa0178a5cb0d7c97289a26bb8a7b2b715f7b3bb61361d3845b5e', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_3', sha256: 'de62750d08108f704039fee4ae6e2580a7b3a904cc095770ebbf829220ae3d75', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_4', sha256: '987ec98af2029511a714cd7bd4d2eddbb37c0161dcd18b8f2f607941a9df3cdb', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
];
