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

/** The lines on the declared act (words: WALL-21338). The operator read the exact words before his yes. */
const THE_ACT =
  '2026-12-30 05:27 CST: "Yes, as written" (card: "Put the declared act live with these exact words?", WALL-21544)';

/** The seat files, whole. */
export const PROMPT_SUMS: LockedText[] = [
  { file: CHALLENGER, name: 'CHALLENGER_STANDING_PAGE', sha256: 'ccd4a1428bbf4b9f4163c3300cda76547d801afe15288fb52b77947ce6db9498', order: TWO_BROKEN_LINKS },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_1', sha256: '66df3bbb989c9065d12ef332fd74b0f82c7f7fcec81126a1fb4a51df5b08d4e5', order: THE_ACT },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_2', sha256: '2039dae5948f799862ab82557a48ff1ad23b15dce8fd9e6f3e7b502782a502db', order: THE_ACT },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_3', sha256: '5915b3fc7d2c0f57c9655b81e8753077b3758e738808a6764180a98859413bbe', order: THE_ACT },
  { file: CHALLENGER, name: 'CHALLENGER_ROUND_4', sha256: 'a01f833376ffb7e0154979ab291b8a52ccf281c5979a3c338fc7b29467490d7a', order: THE_ACT },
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
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_1', sha256: '6e7b46b25bf81240890710c28a98a016132da8ce86cf253a4ac17471415603b5', order: THE_ACT },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_2', sha256: 'd06b7af72057a24a77d25169678bae9a20f03fa14758ef2a84ff59b9a99ed48e', order: THE_ACT },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_3', sha256: 'dfd2ab0a60fe1f18c1ac75c1a06767711b4524134f10717ac3078a5bfc5fa3b4', order: THE_ACT },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_ROUND_4', sha256: 'd7edeab6b79ef5c4d1dae75f0d473c54c592f3768c4ab453df4906443617ba2a', order: THE_ACT },
  { file: PLAIN_CHALLENGER, name: 'PLAIN_CHALLENGER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_STANDING_PAGE', sha256: '78dba467efc9b9b4b9ecac192f598e802b65aeb08c24a02ea6b6e06e9f39d9dc', order: SAME_PROCESS },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_1', sha256: '2ba6f99a1a3ed3d6e5907aab846f3fcc33d7e44c5e94cdc209d24ac192904ba9', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_2', sha256: '49878dc33d6baa0178a5cb0d7c97289a26bb8a7b2b715f7b3bb61361d3845b5e', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_3', sha256: 'de62750d08108f704039fee4ae6e2580a7b3a904cc095770ebbf829220ae3d75', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_ROUND_4', sha256: '987ec98af2029511a714cd7bd4d2eddbb37c0161dcd18b8f2f607941a9df3cdb', order: THE_ACT },
  { file: PLAIN_DEFENDER, name: 'PLAIN_DEFENDER_LAYERS_AT_THE_END', sha256: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614', order: SAME_PROCESS },
];
