import test from 'node:test';
import assert from 'node:assert/strict';
import { buildJudgeContradictionRequests, recordJudgeContradictionResults } from '../core/qr_and_contradiction.ts';
import { harvestCloseEnforcerCandidates } from '../orchestrator/stages_rounds.ts';

// The declared chain has three links. [DR3] has LINK 1 on C3, LINK 2 and LINK 3 on C1.
const CR1 = `# Opening

## DECLARED CHAIN
1. The seed of David is according to the flesh.
2. Joseph begat him.
`;
// The heading before the chain also holds the words "declared chain", as in the debate of 12-28.
const DR1 = `# Opening

## My premises against the declared chain
The defender's second line has no footing.

## Declared chain
1. **C1 (keystone):** The child was begotten of the Holy Ghost.
2. The answer to Mary is the act of God.
3. The line of Matthew turns to Mary.
`;
const CR3 = `LINK 1: SUPPORTED

## CHALLENGER'S UNSUPPORTED-L4 PREMISES
1. LINK C3: The line reads "The line of Matthew turns to Mary."
PRESSED WITH:
Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." -- MEANS: The line is Joseph's. -- [L2] gennao (G1080) (begat)

2. LINK C1: The line reads "The child was begotten of the Holy Ghost."
PRESSED WITH:
Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: No man is shut out. -- [L2] gennao (G1080) (conceived)

3. LINK C1: The line reads "The child was begotten of the Holy Ghost."
PRESSED WITH:
Matthew 1:18 "she was found with child of the Holy Ghost." -- MEANS: The verse names no act. -- [L2] pneuma (G4151) (Ghost)
`;
const DR3 = `## LINK 1: SUPPORTED
Matthew 1:16.
I withdraw the claim that Matthew turned his line away from Joseph.

## LINK 2: CONCEDED: the answer names no man shut out
Matthew 1:20.

## LINK 3: NARROWED TO: the child was of the Holy Ghost
Matthew 1:18.
`;
const close = (heading: string): string => `# Closing

${heading}: The line of Matthew turns to Mary.
Matthew turned his line away from Joseph at the sixteenth verse.
`;
const rounds = (o: Record<string, string> = {}): any => ({ CR1, DR1, CR2: 'x', DR2: 'y', CR3, DR3, CR4: 'z', DR4: close('C3'), ...o });
const E = 'I withdraw the claim that Matthew turned his line away from Joseph.';
const C = 'Matthew turned his line away from Joseph at the sixteenth verse.';
const build = (r: any) =>
  buildJudgeContradictionRequests({
    rounds: r,
    enforcer: { api_model: 'a' },
    enforcer2: { api_model: 'b' },
    panelJudgments: [{ seat: 's', verdict_raw: `CONTRADICTION -- CHALLENGER -- EARLIER (DR3, "${E}") -- LATER (DR4, "${C}")` }],
  });
const answer = (r: any, one: number, two = one) => {
  const b = build(r);
  assert.equal(b.cands.length, 1);
  const line = (n: number) => `CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK ${n} -- CONFIRMED -- EARLIER [DR3] "${E}" -- CLOSING [DR4] "${C}" -- it asserts again what it withdrew`;
  return recordJudgeContradictionResults(b, r, [
    { copy: 1, model: 'a', text: line(one) },
    { copy: 2, model: 'b', text: line(two) },
  ]).cec;
};
const undeclared = DR1.replace('## Declared chain', '## My lines').replace('the declared chain', 'the chain');

test('the check is given the declared chain and its numbers, not the [DR3] headings', () => {
  const b = build(rounds());
  assert.deepEqual(b.links.CHALLENGER, [1, 2, 3]);
  const t = b.user_prompt || '';
  assert.match(t, /In your reply LINK <n> is the number of the link in that chain, never the number of a LINK heading in \[DR3\]/);
  assert.match(t, /The challenger's links: C1 = LINK 1, C2 = LINK 2, C3 = LINK 3 \(its DECLARED CHAIN in \[DR1\]\)\. Its closing round is \[DR4\]\.\nTHE CHALLENGER'S DECLARED CHAIN/);
  assert.match(t, /\nLINK 1: on C3\nLINK 2: on C1\nLINK 3: on C1\n/);
});

test('a true contradiction on C3 whose earlier words stand under LINK 1 is confirmed at C3', () => {
  assert.deepEqual(answer(rounds(), 3).confirmed.map(c => c.link), [3]);
});

test('the wrong link is refused, and so is a number the chain does not hold', () => {
  const wrong = answer(rounds(), 2);
  assert.equal(wrong.confirmed.length, 0);
  assert.ok(wrong.rows.some(r => /cross-link mismatch/.test(r.status)));
  assert.equal(answer(rounds(), 4).confirmed.length, 0);
});

test('a closing heading that the chain does not hold is no ground to refuse', () => {
  assert.deepEqual(answer(rounds({ DR4: close('C6') }), 3).confirmed.map(c => c.link), [3]);
});

test('a close that keeps the numbers of [DR3]: C1 can be the link that LINK 1 belongs to, and no third', () => {
  const r = rounds({ DR4: `${close('C1')}\nC6: SUPPORTED\nThe rest stands.\n` });
  assert.deepEqual(answer(r, 3).confirmed.map(c => c.link), [3]);
  assert.equal(answer(r, 2).confirmed.length, 0);
  // A close whose headings all stand in the chain is read by the chain alone.
  assert.equal(answer(rounds({ DR4: close('C1') }), 3).confirmed.length, 0);
});

test('two copies that name two links: the block of the earlier words decides', () => {
  const r = rounds({ DR4: `${close('C1')}\nC6: SUPPORTED\nThe rest stands.\n` });
  assert.deepEqual(answer(r, 1, 3).confirmed.map(c => c.link), [3]);
  assert.deepEqual(answer(r, 3, 1).confirmed.map(c => c.link), [3]);
});

test('with no declared chain the numbers of [DR3] stand as before', () => {
  const b = build(rounds({ DR1: undeclared }));
  assert.deepEqual(b.links.CHALLENGER, [1, 2, 3]);
  assert.match(b.user_prompt || '', /\(its LINK blocks in \[DR3\]\)\. Its closing round is \[DR4\]\.\n\nAll eight/);
  assert.doesNotMatch(b.user_prompt || '', /In your reply LINK <n>/);
});

const reclaims = (r: any, side: string) =>
  harvestCloseEnforcerCandidates(r).filter(c => c.side === side && c.by === 'the code (pkgRCL)').map(c => `${c.n}: ${c.earlier_q.slice(0, 6)}`);

test('a reclaim is set beside every earlier word on the same chain link', () => {
  assert.deepEqual(reclaims(rounds({ DR4: 'C1 stands as declared.' }), 'CHALLENGER'), ['1: LINK 2', '1: LINK 3']);
  assert.deepEqual(reclaims(rounds({ DR4: 'C2 stands as declared.' }), 'CHALLENGER'), []);
  assert.deepEqual(reclaims(rounds({ DR1: undeclared, DR4: 'C2 stands as declared.' }), 'CHALLENGER'), ['2: LINK 2']);
});

test('in a close that keeps the numbers of [DR3], a reclaim of C2 is also set beside LINK 2, at its chain link', () => {
  const DR4 = 'C6: SUPPORTED\nC2 stands as declared.';
  assert.deepEqual(reclaims(rounds({ DR4 }), 'CHALLENGER'), ['1: LINK 2']);
});

test('the Defender is read by its own numbers, as before', () => {
  const r = rounds({ CR3: `## LINK 2: CONCEDED: he is called the husband\n\n${CR3}`, CR4: 'D2 stands as declared.' });
  assert.deepEqual(reclaims(r, 'DEFENDER'), ['2: LINK 2']);
});
