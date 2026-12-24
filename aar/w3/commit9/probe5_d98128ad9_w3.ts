// W3 probe for d98128ad9 (Commit 9 later quote print). args: <worktree> <on|off>
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const wt = process.argv[2]; const sw = process.argv[3];
if (sw === 'on') process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED = 'true'; else delete process.env.DUAL_READER_CROSS_ROUND_AGREEMENT_ENABLED;
const m: any = await import(wt + '/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const md5 = (s: string) => createHash('md5').update(s).digest('hex').slice(0, 8);
const dash = JSON.parse(readFileSync(import.meta.dirname + '/ts78_dash.json', 'utf8'));
// 1. stored Run 78 page
const a = m.formatDashboardPartABlock(dash, 'judge', new Map(), new Map());
console.log('RUN78 partA', a.length, md5(a));
// 2. made-up ledger entries on the stored state: each side, forms of later quotes
const base = (dash.phase2_ledger || [])[0];
const mk = (o: any) => ({ ...JSON.parse(JSON.stringify(base)), status: 'OPEN', count: 1, response_round: null, response_quote: null, ...o });
const KE = (side: string, r: string, n: number) => ({ side, keystone_num: n, keystone_round: r, keystone_line: side + ' keystone.', grants: [], other_side_called_grants: [], later_restated_keystone_lines: [], opponent_contradiction_charges: [], other_link_charges: [] });
const mkState = (led: any[]) => ({ enabled: true, config: { enabled: true, partAEnabled: true, partBEnabled: false, acknowledgmentEnabled: true, phase2Enabled: true, studentViewEnabled: true, enforceSignOffRetry: false, prompts: { judgeHeader: 'THE POSITIONS', keystoneQuestion: 'Answer the positions.' } }, keystone_grants_entries: [KE('DEFENDER', 'CR1', 1), KE('CHALLENGER', 'DR1', 2)], phase2_ledger: led });
const cases: Array<[string, any]> = [];
for (const [side, r1, r2, r3] of [['DEFENDER', 'CR1', 'CR2', 'CR3'], ['CHALLENGER', 'DR1', 'DR2', 'DR3']] as any) {
  const q1 = `${side} first line.`, q2 = `${side} second line.`, q3 = `${side} third line.`;
  cases.push([`${side[0]} pairs: later R3`, mk({ side, round: r1, quote: q1, laid_in_rounds: [r1, r3], laid_quotes: [q1, q3], laid_sightings: [{ round: r1, quote: q1 }, { round: r3, quote: q3 }] })]);
  cases.push([`${side[0]} pairs: two quotes in R1, one in R3`, mk({ side, round: r1, quote: q1, laid_in_rounds: [r1, r3], laid_quotes: [q1, q2, q3], laid_sightings: [{ round: r1, quote: q1 }, { round: r1, quote: q2 }, { round: r3, quote: q3 }] })]);
  cases.push([`${side[0]} NO pairs (old entry): two quotes in R1, one in R3`, mk({ side, round: r1, quote: q1, laid_in_rounds: [r1, r3], laid_quotes: [q1, q2, q3], laid_sightings: undefined })]);
  cases.push([`${side[0]} NO pairs: one quote only`, mk({ side, round: r1, quote: q1, laid_in_rounds: [r1], laid_quotes: [q1], laid_sightings: undefined })]);
  cases.push([`${side[0]} pairs empty list`, mk({ side, round: r1, quote: q1, laid_in_rounds: [r1, r3], laid_quotes: [q1, q3], laid_sightings: [] })]);
  cases.push([`${side[0]} pairs null, quotes null`, mk({ side, round: r1, quote: q1, laid_in_rounds: null, laid_quotes: null, laid_sightings: null })]);
  cases.push([`${side[0]} pair with empty quote and same quote twice`, mk({ side, round: r1, quote: q1, laid_in_rounds: [r1, r3], laid_quotes: [q1, q3], laid_sightings: [{ round: r1, quote: q1 }, { round: r3, quote: '' }, { round: r3, quote: q3 }, { round: r3, quote: q3 + ' ' }] })]);
  cases.push([`${side[0]} entry opened R3, earlier pair R1`, mk({ side, round: r3, quote: q3, laid_in_rounds: [r3, r1], laid_quotes: [q3, q1], laid_sightings: [{ round: r1, quote: q1 }, { round: r3, quote: q3 }] })]);
}
for (const [name, e] of cases) {
  let out: string;
  try {
    const st = mkState([e]);
    const txt: string = m.formatDashboardPartABlock(st, 'judge', new Map(), new Map());
    const lines = txt.split('\n');
    const i = lines.findIndex(l => l.includes(`"${e.quote}"`) && l.includes('|'));
    const extra: string[] = [];
    for (let k = i + 1; k < lines.length && !lines[k].startsWith('[L1]'); k++) extra.push(lines[k]);
    const stu = m.buildStudentBadTestimonyReportJson(st, [], {}, new Map(), new Map());
    out = (i < 0 ? 'MAIN LINE NOT FOUND ' : '') + JSON.stringify(extra) + ' || student: ' + JSON.stringify((stu?.items || []).map((x: any) => x.side_action));
  } catch (err: any) { out = 'THROWS ' + err.message; }
  console.log(name.padEnd(52), '|', out);
}
