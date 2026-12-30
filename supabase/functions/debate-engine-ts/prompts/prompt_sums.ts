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
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_1', sha256: '3e8612aa756f7e453dfbdca0f06b3cb731fa1167c31d6b1a74884cd215fed4bb', order: WITHDRAWN_STEP },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_2', sha256: '31f3cd626389c1e91e70758ef8a5694a5fb7be0d655298eb2af47e343ec79b2f', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_3', sha256: '8d66e074d1687e2608902c40d11144f291487c4c56b5a28084051bb22f7b43a7', order: WITHDRAWN_STEP },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_4', sha256: 'dc103adf1ec36f54f7b628ea87797fb4a9ebf8d268e45bf98b6297535d9371fc', order: WITHDRAWN_STEP },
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
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: '29bf06a31741194dd1a586b2ea8b9518ac1a1537fe080048688c7b96704a4faa', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'OPEN_ENTRIES_WITH_CURE_LINE', sha256: '8037b811c59c3442b2475bad6670bc76698f1b12ee49e7db4a5378384f806f3f', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'dadf7f0616ba20b725df262fb1b27083b85f9a4dd74c718b82ccbaa6703811f0', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '44858467ac795629ea5139b3d16c8623acda30c4bf6bf4d866dae80528c3db8a', order: SAME_PROCESS },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'f6dd49b8c2f26aa535664ac02c89139272368de212367036ac3a5d2ed0f5acaf', order: WITHDRAWN_STEP },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '35a41a31488fa4abd59667b956ff937dea63e76790958e3f444c82fe07800faa', order: SAME_PROCESS },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: '9c222321ab6032aa7f40870eda46d5c06268cfed6c17b9cc90437b8b4a4f021d', order: WITHDRAWN_STEP },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: 'b2dbcab36279562538bf629024fa82eec55c8a30fd358524f4798c13d1a4e4fc', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_STANDING_PAGE', sha256: 'e416543db3c5f7ea77d988701418c972c0bbfba6e401b58b509a81b006734ac6', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_1', sha256: '30d57a52033f992a2c36488ca5f335f1d287eadb05f0aeddf6e1b6fce6395879', order: WITHDRAWN_STEP },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_2', sha256: '247c427e8ab6fcec754dee56421cba173bc41bf720df1f00297dc68a205dfe0b', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_3', sha256: 'd782302cbbd5c1d936f227fe3217ea6565b6415e6a2fb1ff8653827a1aa72531', order: WITHDRAWN_STEP },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_4', sha256: 'f82f4c853c93def1ef02642f690d31c4f31267ecdbcbc36d8f71a23e2894bc11', order: WITHDRAWN_STEP },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_STANDING_PAGE', sha256: '78dba467efc9b9b4b9ecac192f598e802b65aeb08c24a02ea6b6e06e9f39d9dc', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_1', sha256: '5a652f716e25ef8c7340ed9375a53513f2fed618ae1c1410a65bf7d80e4556bd', order: WITHDRAWN_STEP },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_2', sha256: '4db93152d32fadee4d1e12582fd4c8b9fc8ae9b31bddd484734ed664f518c90f', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_3', sha256: '72f2e5c73b986743a265e9903e3b327e10a30410dda855532cbecc9a5ae7a377', order: WITHDRAWN_STEP },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_4', sha256: '3b59a0c0ad2b7e13ffd9b4fa3c8d2134e1178b5357d1c9e1cbbd63893cf2d652', order: WITHDRAWN_STEP },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
];
