/**
 * THE WORD LIST OF ROUND 1 (BUG-TS86-8, Walls 20670 D 1, 20677 C 3, 21512 A 2). The list was served from Round 2 on, so a side
 * wrote "NOT IN THE [L2] LIST" in Round 1 for words of the verses on its own page. Each seat has its own setting.
 */
import { CHALLENGER_ROUND_ONE_WORD_LIST_SWITCH } from './round_one_word_list_challenger.ts';
import { DEFENDER_ROUND_ONE_WORD_LIST_SWITCH } from './round_one_word_list_defender.ts';
import { missGroundSwitchOn } from './miss_ground_field.ts';

export const roundOneWordListOnFor = (roundKey: string): boolean =>
  roundKey === 'D1' ? missGroundSwitchOn(DEFENDER_ROUND_ONE_WORD_LIST_SWITCH) : roundKey === 'C1' && missGroundSwitchOn(CHALLENGER_ROUND_ONE_WORD_LIST_SWITCH);
