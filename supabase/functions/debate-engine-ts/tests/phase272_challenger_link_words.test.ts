/** The Challenger's link words stand on the pages letter for letter as approved, and on no other page (Wall 20520 item 1). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { challengerDeclaredChainPageBlock, challengerLinksForCloseEnforcer } from '../core/challenger_chain.ts';
import { buildJudgeContradictionRequests } from '../core/qr_and_contradiction.ts';
import { computeRoundPromptExtras } from '../orchestrator/stages_rounds.ts';
import { buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import { beforeLinkWords, LINK_WORDS_FILE, linkWords } from './link_words_fixture.ts';

const page = (roundKey: any, isOracle: boolean): string => buildRoundUserPrompt({
  roundKey, topic: 'T', dpos: 'yes', cpos: 'no', isOracle, isBioFatherTopic: true, rounds: {},
});
const KEYS = ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'];
const E = 'I withdraw the claim that Matthew turned his line away from Joseph.';
const C = 'Matthew turned his line away from Joseph at the sixteenth verse.';
const CR3 = `LINK 1: SUPPORTED

## CHALLENGER'S UNSUPPORTED-L4 PREMISES
1. LINK C2: The line reads "The line of Matthew turns to Mary."
PRESSED WITH:
Matthew 1:16 "And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ." -- MEANS: The line is Joseph's. -- [L2] gennao (G1080) (begat)

2. LINK C1: The line reads "The child was begotten of the Holy Ghost."
PRESSED WITH:
Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." -- MEANS: No man is shut out. -- [L2] gennao (G1080) (conceived)
`;
const rounds = (chain: boolean): any => ({
  CR1: '# Opening\n\n## DECLARED CHAIN\n1. The seed of David is according to the flesh.\n2. Joseph begat him.\n',
  DR1: `# Opening\n${chain ? '\n## DECLARED CHAIN\n1. The child was begotten of the Holy Ghost.\n2. The line of Matthew turns to Mary.\n' : ''}`,
  CR2: 'x', DR2: 'y', CR3, CR4: 'z',
  DR3: `## LINK 1: SUPPORTED\nMatthew 1:16.\n${E}\n\n## LINK 2: SUPPORTED\nMatthew 1:20.\n`,
  DR4: `# Closing\n\nC2: The line of Matthew turns to Mary.\n${C}\n`,
});

test('the approved file is the one the operator said yes to', () =>
  assert.equal(createHash('md5').update(LINK_WORDS_FILE).digest('hex'), '1b00e54161e0c7c17514d24910e9ca19'));

test('Round 1: the plain Challenger gets the new words after the old (with live frozen keystone baked in, phase325); the Oracle, with its own prompt, does not', () => {
  const [old, now] = linkWords(1);
  assert.ok(page('C1', false).includes(`${old}\n\nEND your reply with a section titled exactly DECLARED CHAIN -- the links your own case stands on: a numbered list, MINIMUM 3 and MAXIMUM 6 (C1..Cn), one line per link, no commentary after the list. Each line but the last gives the claim and the footing it exhibits. YOUR KEYSTONE IS FROZEN.`));
  assert.ok(!page('C1', true).includes(now));
});

test('both closing pages hold the new phrase once and the old one nowhere, for the plain side and for the Oracle', () => {
  for (const isOracle of [false, true]) for (const [key, n] of [['D4', 2], ['C4', 3]] as const) {
    const [old, now] = linkWords(n);
    assert.deepEqual([page(key, isOracle).split(now).length, page(key, isOracle).includes(old)], [2, false]);
  }
});

test('no other page of a debater is changed by these words', () => {
  for (const isOracle of [false, true]) for (const key of KEYS) {
    // Plain Challenger C1 bakes in the live frozen keystone (phase325), so beforeLinkWords no longer matches its pre-frozen C1 text.
    if (key === 'C1' && !isOracle) continue;
    const changed = key === 'D4' || key === 'C4';
    assert.equal(beforeLinkWords(page(key, isOracle)) !== page(key, isOracle), changed, `${key} ${isOracle}`);
  }
});

test('the printed list, on both closing pages, as approved', () => {
  const [, chal, chalMap, , def] = linkWords(4);
  const lines = 'C1. The child was begotten of the Holy Ghost.\nC2. The line of Matthew turns to Mary.\n';
  const map = '\nLINK 1: on C2\nLINK 2: on C1';
  assert.equal(challengerDeclaredChainPageBlock(rounds(true), 'C4'), `${chal}\n${lines}${chalMap}${map}`);
  assert.ok(challengerDeclaredChainPageBlock(rounds(true), 'D4').startsWith(`${def}\n${lines}`));
  assert.ok(challengerDeclaredChainPageBlock(rounds(true), 'D4').endsWith(map));
});

test('where no chain is declared, the closing pages keep the old list without a word on a declared chain', () => {
  const [chalOld, , , defOld] = linkWords(4);
  for (const [key, old] of [['C4', chalOld], ['D4', defOld]] as const) {
    const extras: any = computeRoundPromptExtras(key as any, rounds(false), '', false).extras;
    assert.ok(extras.g1cl.startsWith(`${old}:\n`), extras.g1cl);
    assert.ok(!extras.g1cl.includes('DECLARED CHAIN'));
  }
});

test('the two checks of a Closing Statement get the approved words', () => {
  const [, now, enforcer] = linkWords(5);
  assert.ok(challengerLinksForCloseEnforcer(rounds(true)).endsWith(`\n${enforcer}`));
  assert.ok(challengerLinksForCloseEnforcer(rounds(true)).startsWith('\n'));
  assert.equal(challengerLinksForCloseEnforcer(rounds(false)), '');
  const asked = (chain: boolean): string => JSON.stringify(buildJudgeContradictionRequests({
    rounds: rounds(chain), enforcer: { api_model: 'a' }, enforcer2: { api_model: 'b' },
    panelJudgments: [{ seat: 's', verdict_raw: `CONTRADICTION -- CHALLENGER -- EARLIER (DR3, "${E}") -- LATER (DR4, "${C}")` }],
  } as any));
  const first = now.split(' In your reply')[0];
  assert.ok(asked(true).includes(now) && !asked(true).includes(linkWords(5)[0]));
  assert.ok(asked(false).includes(first) && !asked(false).includes(now));
});
