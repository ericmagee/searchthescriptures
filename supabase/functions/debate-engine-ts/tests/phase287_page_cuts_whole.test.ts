/** C 2 (Wall 20609 C 2): a quoted line, a reason and a step stand whole on the pages of the readers, enforcers and judges. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bnsRefuse } from '../core/gate.ts';
import { buildL2WordCheckBlock } from '../core/panel_artifacts.ts';
import { rev590Hits } from '../core/sendback.ts';
import { extractCr3DefenderAuditBlock, harvestCloseEnforcerCandidates } from '../orchestrator/stages_rounds.ts';

const LONG = 'and the seed of David is told by the house of the fathers in every place where the pedigree is declared '.repeat(8);
const END = 'THE LAST WORD OF IT';

test('P287-1: a confirmed reversal and a lexicon word give their reason whole', () => {
  const [hit] = rev590Hits('D2 vs C3: STANDS -- x', [{ side: 'CHALLENGER', link: 3, why: `${LONG}${END}` }]);
  assert.ok(hit.why.includes(`${LONG}${END})`));
  const block = buildL2WordCheckBlock({ tags: [{ side: 'DEFENDER', round: 'CR2', status: 'NOT COUNTED', words: [{ w: 'sperma' }], why: `${LONG}${END}` }] } as any);
  assert.ok(block.includes(END));
});

test('P287-2: the fact that no quoted verse states is named whole, for both sides', () => {
  const fact = `Joseph begat the child bodily ${LONG}${END}`;
  const def = bnsRefuse('D2 vs C3: STANDS -- Joseph begat the child bodily', [{ side: 'DEFENDER', n: 2, link: 2, fact }] as any);
  const chal = bnsRefuse('D2 vs C3: DEFENDER LINK BROKEN -- Joseph begat the child bodily', [{ side: 'CHALLENGER', n: 3, fact }] as any);
  for (const said of [def, chal]) assert.ok(said?.includes(END), String(said));
});

test('P287-3: the narrowed lines of Round 3 and the declared link beside them are printed whole', () => {
  const block = extractCr3DefenderAuditBlock(
    `LINK 1: NARROWED TO: ${LONG}${END} ONE\nI grant that ${LONG}${END} TWO`,
    `DECLARED CHAIN\nD1: ${LONG}${END} THREE`,
  );
  for (const n of ['ONE', 'TWO', 'THREE']) assert.ok(block.includes(`${END} ${n}`), `${n}\n${block}`);
});

test('P287-4: the step of a verse block stands whole beside the verse', () => {
  const step = `[L4] The line reads that ${LONG}${END}`;
  const rounds = {
    CR1: 'DECLARED CHAIN\nD1: Matthew 1:16 names the father.',
    DR1: 'DECLARED CHAIN\nC1: Matthew 1:16 names the mother.',
    DR3: `LINK 1\n\n**ANSWER: Matthew 1:16**\n[L1] Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus"\n${step}`,
    DR4: `CLOSING\n\n[L1] Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus" and I say another thing of it here.\n[L4] Another step is taken here that ${LONG}${END}`,
  };
  const verse = harvestCloseEnforcerCandidates(rounds as any).filter(c => c.kind === 'VERSE' && c.side === 'CHALLENGER');
  assert.ok(verse.length > 0);
  for (const c of verse) assert.ok(c.earlier_q.includes(END) && c.closing_q.includes(END), JSON.stringify(c));
});

test('P287-5: a long step takes no word from the verse beside it, both sides', () => {
  const verse = 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."';
  for (const P of ['C', 'D']) {
    const rounds = {
      CR1: 'DECLARED CHAIN\nD1: Matthew 1:20 names the source.',
      DR1: 'DECLARED CHAIN\nC1: Matthew 1:20 names the source.',
      [`${P}R3`]: `LINK 1\n\n**ANSWER: Matthew 1:20**\n[L1] ${verse}\n[L4] The line reads that ${LONG}${END}`,
      [`${P}R4`]: `CLOSING\n\n[L1] ${verse} and I say another thing of it here.\n[L4] Another step is taken here that ${LONG}${END}`,
    };
    const found = harvestCloseEnforcerCandidates(rounds as any).filter(c => c.kind === 'VERSE' && c.closing_round === `${P}R4`);
    assert.ok(found.length > 0, P);
    for (const c of found) assert.ok(c.earlier_q.includes('is of the Holy Ghost') && c.earlier_q.includes(END), JSON.stringify(c));
  }
});
