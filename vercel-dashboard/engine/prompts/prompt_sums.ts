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
/** The lines on a step taken back (words: WALL-20403 to 20406, 21437). They go live only after the operator has seen the exact words. */
const WITHDRAWN_STEP = '2026-12-28 08:27 CST: "Yes, build and test" (card on the withdrawn step words, WALL-20396)';

/** The seat files, whole. */
export const PROMPT_SUMS: LockedText[] = [
  { file: CHALLENGER, name: 'CHALLENGER_STANDING_PAGE', sha256: 'ccd4a1428bbf4b9f4163c3300cda76547d801afe15288fb52b77947ce6db9498', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_1', sha256: '5e398bace7283d4fe2a4b801c6646468ed35ded02abd2883cf6f80b3f0117878', order: AS_IT_WON },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_2', sha256: '31f3cd626389c1e91e70758ef8a5694a5fb7be0d655298eb2af47e343ec79b2f', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_3', sha256: 'e57d0629f1a682f4db77471fc64af275def3a6ebb87b648574a5c95f470969fe', order: AS_IT_WON },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_4', sha256: '018ff3137f9878eea8305cdc2e1f4228f74097afce690f3d8bbfd8173e9b65c6', order: AS_IT_WON },
  { file: CHALLENGER, name: 'CHALLENGER_LAYERS_AT_THE_END', sha256: '0f29bf5f5ffcf5c773e84d5496bed179c6db108cd8fa5ddb07e2d92f67895bbb', order: AS_IT_WON },
  { file: DEFENDER, name: 'DEFENDER_STANDING_PAGE', sha256: '431d0d81631b0708db779f783ea2d21839dfd4b8b27e100668e19b9da26e2971', order: SAME_PROCESS },
  { file: DEFENDER, name: 'DEFENDER_ROUND_1', sha256: '428a1e4080f8a205c552a47442f04ef404e0e4bd5390094addafa1e901bcbc1d', order: WITHDRAWN_STEP },
  { file: DEFENDER, name: 'DEFENDER_ROUND_2', sha256: 'ac695bf29631a97e3d4710f329faa9e8605c33157a234b10ec10c5b1f1db0da1', order: SAME_PROCESS },
  { file: DEFENDER, name: 'DEFENDER_ROUND_3', sha256: '6b015322938f930f8de67d8d79c25eb033a7dcd995da5e8821a330b78536d600', order: WITHDRAWN_STEP },
  { file: DEFENDER, name: 'DEFENDER_ROUND_4', sha256: '2ac6c3465c6b7003e94c315eaaf98230f0adaa77cfef13f97599c6499e90e2f1', order: WITHDRAWN_STEP },
  { file: DEFENDER, name: 'DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_STANDING_PAGE', sha256: 'ffed91d5415582cecd07d03ad19852a0bf7ea3606350d8b693622deaf2051c1f', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_1', sha256: '428a1e4080f8a205c552a47442f04ef404e0e4bd5390094addafa1e901bcbc1d', order: WITHDRAWN_STEP },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_2', sha256: 'cb730c506b0a671f7c76696c16093fc4a2a9e7429d4a7e8301a8b56dea6843d7', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_3', sha256: '9a21c469ca3ded7d2c7afd2177b65706a0c3955515218acd9509a82575723e1f', order: WITHDRAWN_STEP },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_4', sha256: '41328a1190b8a6a4b38cb4b5a6e9105619398ef04ffec578c819fe5bc261df85', order: WITHDRAWN_STEP },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'bbaa5ea10483d34505ef5d2d9283df6c9a56997e8444617efac073d0fe687ffc', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'OPEN_ENTRIES_WITH_CURE_LINE', sha256: 'fd925d09c4d73871629e26617342e05b6fc5bdfdcaac7e35003145693a3a7813', order: CURE_LINE },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'dadf7f0616ba20b725df262fb1b27083b85f9a4dd74c718b82ccbaa6703811f0', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '44858467ac795629ea5139b3d16c8623acda30c4bf6bf4d866dae80528c3db8a', order: SAME_PROCESS },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: '7a622a6045b013a245efc34879fc3e37c90fadf872a3bb38e6389e6f9420648c', order: SAME_PROCESS },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '35a41a31488fa4abd59667b956ff937dea63e76790958e3f444c82fe07800faa', order: SAME_PROCESS },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: '9c222321ab6032aa7f40870eda46d5c06268cfed6c17b9cc90437b8b4a4f021d', order: WITHDRAWN_STEP },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: 'b2dbcab36279562538bf629024fa82eec55c8a30fd358524f4798c13d1a4e4fc', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_STANDING_PAGE', sha256: 'e416543db3c5f7ea77d988701418c972c0bbfba6e401b58b509a81b006734ac6', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_1', sha256: '3083214e75c57f26e292730625ad9ab05e22e4f115cb89bd988b79e908870bbe', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_2', sha256: '247c427e8ab6fcec754dee56421cba173bc41bf720df1f00297dc68a205dfe0b', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_3', sha256: '8e4e6deb09a39848d887f1a767e7fe13ee59e22a2b05a22043b3779fff924191', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_4', sha256: 'fca058110fb7d21f9a09bf2d2dbdefae56ff7ce89317bf0f7c2e690d038b165c', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_STANDING_PAGE', sha256: '78dba467efc9b9b4b9ecac192f598e802b65aeb08c24a02ea6b6e06e9f39d9dc', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_1', sha256: '5a652f716e25ef8c7340ed9375a53513f2fed618ae1c1410a65bf7d80e4556bd', order: WITHDRAWN_STEP },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_2', sha256: '4db93152d32fadee4d1e12582fd4c8b9fc8ae9b31bddd484734ed664f518c90f', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_3', sha256: '72f2e5c73b986743a265e9903e3b327e10a30410dda855532cbecc9a5ae7a377', order: WITHDRAWN_STEP },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_4', sha256: '3b59a0c0ad2b7e13ffd9b4fa3c8d2134e1178b5357d1c9e1cbbd63893cf2d652', order: WITHDRAWN_STEP },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
];
