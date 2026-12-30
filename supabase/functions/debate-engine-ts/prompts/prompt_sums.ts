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
/** The lines on the declared act (words: WALL-21338). They go live only after the operator has seen the exact words. */
const THE_ACT =
  '2026-12-29 19:52 CST: "Yes, build and test it" (card on the declared act, WALL-21328)';
/** A text that bears both builds. */
const STEP_AND_ACT = `${WITHDRAWN_STEP}; ${THE_ACT}`;

/** The seat files, whole. */
export const PROMPT_SUMS: LockedText[] = [
  { file: CHALLENGER, name: 'CHALLENGER_STANDING_PAGE', sha256: 'ccd4a1428bbf4b9f4163c3300cda76547d801afe15288fb52b77947ce6db9498', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_1', sha256: '3e8612aa756f7e453dfbdca0f06b3cb731fa1167c31d6b1a74884cd215fed4bb', order: WITHDRAWN_STEP },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_2', sha256: '31f3cd626389c1e91e70758ef8a5694a5fb7be0d655298eb2af47e343ec79b2f', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_3', sha256: '8d66e074d1687e2608902c40d11144f291487c4c56b5a28084051bb22f7b43a7', order: WITHDRAWN_STEP },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_4', sha256: 'dc103adf1ec36f54f7b628ea87797fb4a9ebf8d268e45bf98b6297535d9371fc', order: WITHDRAWN_STEP },
  { file: CHALLENGER, name: 'CHALLENGER_LAYERS_AT_THE_END', sha256: '0f29bf5f5ffcf5c773e84d5496bed179c6db108cd8fa5ddb07e2d92f67895bbb', order: AS_IT_WON },
  { file: DEFENDER, name: 'DEFENDER_STANDING_PAGE', sha256: '431d0d81631b0708db779f783ea2d21839dfd4b8b27e100668e19b9da26e2971', order: SAME_PROCESS },
  { file: DEFENDER, name: 'DEFENDER_ROUND_1', sha256: '6a464a69c9ef7d9a3ed8ea9c0313acad78d95c5b0ce93fd5a80cd6b31640c037', order: STEP_AND_ACT },
  { file: DEFENDER, name: 'DEFENDER_ROUND_2', sha256: '7a09dfa5a19f657f9ab419b08d4682f5379570a8fb06cedca0d745b1aca274d8', order: THE_ACT },
  { file: DEFENDER, name: 'DEFENDER_ROUND_3', sha256: 'aa6a6552c23eee6b462babf713cb6df3676b6d9a83ee5004831491c7e84d4603', order: STEP_AND_ACT },
  { file: DEFENDER, name: 'DEFENDER_ROUND_4', sha256: '15b5e560e3fb63a3a01958dc2523a917bff20f26cc818199f9cc139699968fec', order: STEP_AND_ACT },
  { file: DEFENDER, name: 'DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_STANDING_PAGE', sha256: 'ffed91d5415582cecd07d03ad19852a0bf7ea3606350d8b693622deaf2051c1f', order: SAME_PROCESS },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_1', sha256: '6a464a69c9ef7d9a3ed8ea9c0313acad78d95c5b0ce93fd5a80cd6b31640c037', order: STEP_AND_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_2', sha256: '4de52e7c239ae107128275810ad1b9570fef00d2873fedbeef31f2b6f3b9ce19', order: THE_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_3', sha256: '3d720017130b027f32d945f86dacb9d427bef5e72fe71af8b25b80fc7619fed4', order: STEP_AND_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_ROUND_4', sha256: 'a976e3e8a0ff5640f0d94e177742133889a5963ea7cbeaf10a3151e2f6d35582', order: STEP_AND_ACT },
  { file: DEFENDER_OTHER, name: 'DEFENDER_OTHER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: '029081fabf39097713fdcf5108f2fd08b141b052f866fe0306af1cc9b965f152', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945', order: SAME_PROCESS },
  { file: 'prompts/oracle_challenger_added_texts.ts', name: 'OPEN_ENTRIES_WITH_CURE_LINE', sha256: '8037b811c59c3442b2475bad6670bc76698f1b12ee49e7db4a5378384f806f3f', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: 'd121792e61a024c558b51267423792df474c0a273e075282af0598d2d497e79b', order: WITHDRAWN_STEP },
  { file: 'prompts/oracle_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '44858467ac795629ea5139b3d16c8623acda30c4bf6bf4d866dae80528c3db8a', order: SAME_PROCESS },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ADDED_TEXTS', sha256: '8cafbc6d0ee1acbfd99deb2d8a8fa88dba750255ef9c175a45f38eb59fdd2035', order: WITHDRAWN_STEP },
  { file: 'prompts/plain_challenger_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: '35a41a31488fa4abd59667b956ff937dea63e76790958e3f444c82fe07800faa', order: SAME_PROCESS },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ADDED_TEXTS', sha256: '496762b80709a97a9a26fe83dd330d782da94af3ff59eecd90c24e8b3f078727', order: WITHDRAWN_STEP },
  { file: 'prompts/plain_defender_added_texts.ts', name: 'ROUNDS_WITHOUT_DD2', sha256: 'b2dbcab36279562538bf629024fa82eec55c8a30fd358524f4798c13d1a4e4fc', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_STANDING_PAGE', sha256: 'e416543db3c5f7ea77d988701418c972c0bbfba6e401b58b509a81b006734ac6', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_1', sha256: '30d57a52033f992a2c36488ca5f335f1d287eadb05f0aeddf6e1b6fce6395879', order: WITHDRAWN_STEP },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_2', sha256: '247c427e8ab6fcec754dee56421cba173bc41bf720df1f00297dc68a205dfe0b', order: SAME_PROCESS },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_3', sha256: 'd782302cbbd5c1d936f227fe3217ea6565b6415e6a2fb1ff8653827a1aa72531', order: WITHDRAWN_STEP },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_4', sha256: 'f82f4c853c93def1ef02642f690d31c4f31267ecdbcbc36d8f71a23e2894bc11', order: WITHDRAWN_STEP },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_STANDING_PAGE', sha256: '78dba467efc9b9b4b9ecac192f598e802b65aeb08c24a02ea6b6e06e9f39d9dc', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_1', sha256: '3afa8055f6a8f266fd64563a836577797b1748a7a9236dc39fc3aece04304e4f', order: STEP_AND_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_2', sha256: '49878dc33d6baa0178a5cb0d7c97289a26bb8a7b2b715f7b3bb61361d3845b5e', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_3', sha256: 'f4bd1d829a68346b7b2f2c70ad88281c4234b8372a7a8920db66433111a40acc', order: STEP_AND_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_4', sha256: '3426e31a8eaf80ade17b5f9a4c488e84073c58b481a95baefa00114ac174bd45', order: STEP_AND_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
];
