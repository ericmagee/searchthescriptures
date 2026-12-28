/**
 * core/challenger_chain.ts
 *
 * The challenger's declared chain and the one map from a `LINK n` heading of [DR3] to a link of that chain. The
 * closing pages, the close check and the contradiction check all read it here (Walls 20480, 20482, 20500).
 */

import {
  extractCanonicalChecklist,
  hasChallengerCr3PremiseList,
  hasDeclaredChallengerChain,
  parseDeclaredChainSection,
  resolveChallengerLabelMapRows,
} from './verdict_ledger.ts';

type Rounds = Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string | null>>;

/** For each `LINK n` heading of [DR3]: every id the sheets can count it on; '' where the map gives it no link. */
function dr3HeadingTargets(rounds: Rounds): Map<number, Set<string>> {
  const checklist = extractCanonicalChecklist(rounds);
  const linksOfPremise = new Map<number, Set<string>>();
  for (const c of checklist.collisions || []) {
    if (c.target_side !== 'CHALLENGER' || !c.chal_link) continue;
    const ids = linksOfPremise.get(c.premise) || new Set<string>();
    linksOfPremise.set(c.premise, ids.add(String(c.chal_link).trim().toUpperCase()));
  }
  const targets = new Map<number, Set<string>>();
  for (const row of resolveChallengerLabelMapRows(rounds, checklist)) {
    if (row.round !== 'DR3') continue;
    const ids = targets.get(row.linkNum) || new Set<string>();
    ids.add(row.targetId || '');
    for (const id of linksOfPremise.get(row.usedPremise ?? row.linkNum) || []) ids.add(id);
    targets.set(row.linkNum, ids);
  }
  return targets;
}

export interface ChallengerLinkMap {
  /** The numbers of the declared chain, C1..Cn. */
  declared: number[];
  /** The chain links that `LINK n` of [DR3] belongs to: none, one, or two where the sheets have two. */
  ofHeading: (n: number) => number[];
  /** The same where the map gives exactly one; else null, and nothing is refused on that heading. */
  onlyLinkOf: (n: number) => number | null;
}

/** Null where round 1 declared no chain: the numbers of the [DR3] headings are then the link numbers, as before. */
export function challengerLinkMap(rounds: Rounds): ChallengerLinkMap | null {
  if (!hasDeclaredChallengerChain(rounds)) return null;
  const targets = dr3HeadingTargets(rounds);
  const numbers = (ids: Iterable<string>): number[] =>
    [...ids].map(id => /^C(\d+)$/.exec(id)?.[1]).filter((n): n is string => n != null).map(Number);
  return {
    declared: numbers(parseDeclaredChainSection(String(rounds.DR1 || ''), 'C', 'CHALLENGER').links.map(l => l.id)),
    ofHeading: n => numbers(targets.get(n) || []),
    onlyLinkOf: n => (targets.get(n)?.size === 1 ? (numbers(targets.get(n)!)[0] ?? null) : null),
  };
}

/**
 * Wall 20480 item 2 (a) to (c) and Wall 20482 item 1: the closing pages carry the challenger's round 1 DECLARED
 * CHAIN as the judges' sheets read it, and for each LINK of [DR3] the chain link that the sheets count it on, from
 * the one map that both use. A LINK that the map gives no C<n>, or two, has no line. Returns '' where round 1
 * declared no chain; the page then stays as it was.
 */
export function challengerDeclaredChainPageBlock(rounds: Rounds, page: 'D4' | 'C4'): string {
  if (!hasDeclaredChallengerChain(rounds)) return '';
  const chain = parseDeclaredChainSection(String(rounds.DR1 || ''), 'C', 'CHALLENGER').links;
  const own = page === 'C4';
  const out = [
    own
      ? 'YOUR DECLARED CHAIN -- your round 1 DECLARED CHAIN, read by the system. Keep these numbers in this round: C<n> is link n of this list and no other link; do not renumber, relabel or reorder the links:'
      : "THE CHALLENGER'S DECLARED CHAIN -- the challenger's round 1 DECLARED CHAIN, read by the system; C<n> is link n of this list and no other link:",
    // A line that already carries its own number ("1. C1: ...") is not given it twice.
    ...chain.map(l => (new RegExp(`^[*_\`]*${l.id}\\b`).test(l.claim) ? l.claim : `${l.id}. ${l.claim}`)),
  ];
  // With no premise list in [CR3], LINK n is C<n> itself and there is nothing to tell apart.
  if (!hasChallengerCr3PremiseList(rounds)) return out.join('\n');
  const targets = dr3HeadingTargets(rounds);
  const lines = [...targets]
    .filter(([, ids]) => ids.size === 1 && /^C\d+$/.test([...ids][0]))
    .map(([n, ids]) => `LINK ${n}: on ${[...ids][0]}`);
  if (lines.length > 0) {
    out.push(
      `The LINK numbers of ${own ? 'your' : "the challenger's"} Link Examination [DR3] follow the defender's premise list and are not the numbers of this chain:`,
      ...lines,
    );
  }
  return out.join('\n');
}

/** Wall 20500 (5): the Close Enforcer's list of the challenger's links; '' where round 1 declared no chain. */
export function challengerLinksForCloseEnforcer(rounds: Rounds): string {
  const block = challengerDeclaredChainPageBlock(rounds, 'D4');
  return block
    ? `\n${block}\nIn your reply LINK <n> is the number of the link in that chain, C<n>, never the number of a LINK heading in [DR3].`
    : '';
}
