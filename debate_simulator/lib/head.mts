// The head of every result: what the operator reads first, old beside new in compare.mts.
export const NOT_PROVED = 'NOT PROVED letter for letter: the pages of the Dashboard readers, of the grants, assumption, forfeit and closing checks and of the summary writer (no live debate stored them). NOT PLAYED: the Vercel step runner and its time limits.';
export type Head = { result: Record<string, string>; undecided: Record<string, string>; conceded_by_count: string[]; taken_back: Record<string, string[]>; override_refused: Record<string, string[]>; report_reached: Record<string, string>; four_layers: Record<string, string> };

const overrides = (j: any): string[] => (j.verdict_ledger?.concede_answers || []).filter((x: any) => x.answer === 'OVERRIDE').map((x: any) => x.id);
/** The engine's own list of the concedes that stand; an older engine has none, and there its mark on the override is read. */
const stillStands = (j: any, id: string): boolean => Array.isArray(j.derived_outcome?.entered_concedes_standing) ? j.derived_outcome.entered_concedes_standing.includes(id) : (j.verdict_ledger?.concede_answers || []).some((x: any) => x.id === id && x.override_ground_status === 'GROUND NOT SHOWN');
export function headOf(cp: any): Head {
  const judges = cp.panel_judgments || [], D = cp.bad_testimony_dashboard || {}, per = <T,>(f: (j: any) => T) => Object.fromEntries(judges.map((j: any) => [j.seat, f(j)])) as Record<string, T>;
  const ledger = (D.phase2_ledger || []).filter((e: any) => String(e.status) === 'OPEN' || Number(e.count) > 0); // the entries that count; one answered or disputed counts nothing and is not owed to a judge
  const flat = (t: any) => String(t || '').replace(/\s+/g, ' ');
  const firstPage = (seat: string) => { const t = String((cp.panel_meta?.prompts_sent || []).find((p: any) => p.seat === seat)?.text || ''); const at = t.lastIndexOf('\nTHE POSITIONS. Every line'); return at < 0 ? '' : flat(t.slice(at)); };
  return {
    result: per(j => [j.derived_outcome?.result_word ?? j.engine_result_word ?? j.verdict_tag ?? 'NONE', `DEFENDER ${j.defense_standing}`, `CHALLENGER ${j.challenge_standing}`].join(', ') + (j.removed ? ', NOT COUNTED' : '')),
    undecided: per(j => { const c = j.verdict_ledger?.collisions || []; return `${c.filter((x: any) => x.grade === 'UNDERDETERMINED').length} of ${c.length}`; }),
    conceded_by_count: (D.phase2_entered_conceded || []).map((x: any) => `${x.id} (${x.source})`),
    // An OVERRIDE takes a concede back only where the engine let the concede fall; one refused by an approver, or by its form, leaves it standing.
    taken_back: per(j => overrides(j).filter(id => !stillStands(j, id))),
    override_refused: per(j => overrides(j).filter(id => stillStands(j, id))),
    report_reached: per(j => { const page = firstPage(j.seat); return `${ledger.filter((e: any) => page.includes(flat(e.quote))).length} of ${ledger.length} counting entries on its page`; }),
    // A check graded MEETS needs no layers, by the page's own rule.
    four_layers: per(j => { const l = j.verdict_ledger || {}; const due = [...(l.links || []), ...(l.answer_checks || []).filter((a: any) => a.grade !== 'MEETS'), ...(l.collisions || [])]; const short = due.filter((d: any) => ['l1', 'l2', 'l3', 'l4'].some(k => !/\w{2}/.test(String(d.layers?.[k] ?? '').replace(/^(NONE|NOT LAID|NO VERSE|N\/A)\b.*/i, '')))); return `${due.length - short.length} of ${due.length} decisions show all four${short.length ? `; short: ${short.map((d: any) => d.id).join(' ')}` : ''}`; }),
  };
}
export const headLines = (h: Head): string[] => [
  ...Object.entries(h.result).map(([s, v]) => `  ${s}: ${v}`), `  challenges left undecided: ${Object.entries(h.undecided).map(([s, v]) => `${s} ${v}`).join(', ')}`,
  `  links conceded by the Dashboard: ${h.conceded_by_count.join(', ') || 'none'}; taken back: ${Object.entries(h.taken_back).filter(([, v]) => v.length).map(([s, v]) => `${s} ${v.join(' ')}`).join(', ') || 'none'}${Object.values(h.override_refused || {}).some(v => v.length) ? `; override refused, the concede stands: ${Object.entries(h.override_refused).filter(([, v]) => v.length).map(([s, v]) => `${s} ${v.join(' ')}`).join(', ')}` : ''}`,
  `  bad testimony report: ${Object.entries(h.report_reached).map(([s, v]) => `${s} ${v}`).join(', ')}`, `  four layers: ${Object.entries(h.four_layers).map(([s, v]) => `${s} ${v}`).join(', ')}`];
