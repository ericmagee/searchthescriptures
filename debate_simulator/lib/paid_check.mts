// What must be true before one page is paid for. Called by --plan, and so before every --pay: a fault here and nothing is sent.
// It cannot tell whether a key is RIGHT. For that it prints, beside each press of the key, what its side wrote on that verse in all four rounds, and asks for a second reader (W1, Wall 21070 B; W2, 21075, 3).
const ITEM = /\b(?:[DCVP]\d+|CK)\b/g;
const plain = (t: any) => String(t ?? '').replace(/[*_`>#|]/g, ' ').replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const roundsOf = (cp: any, side: string) => [1, 2, 3, 4].map(n => `${side === 'DEFENDER' ? 'CR' : 'DR'}${n}`).map(k => [k, String(cp.rounds?.[k] ?? '')] as const);

/** Every place where a side speaks on a verse, or on the words of the press, in each of its rounds: that part of the round and what follows it up to its inference. */
export function answersOn(cp: any, side: string, verse: string, means = ''): string[] {
  const at = new RegExp(`${verse.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\d)`), words = plain(means);
  const direct: string[] = [], other: string[] = [];
  for (const [k, text] of roundsOf(cp, side)) { const parts = text.split(/\n\s*\n/), one = new Set<number>(), two = new Set<number>();
    const from = (i: number, set: Set<number>) => { for (let j = i; j < parts.length && j < i + 6; j++) { set.add(j); if (/\[L4\]/.test(parts[j])) break; } };
    parts.forEach((p, i) => { if (words.length > 12 && plain(p).includes(words)) from(i, one); else if (at.test(p)) from(i, two); });
    const show = (s: Set<number>) => `[${k}]\n${[...s].sort((a, b) => a - b).map(i => parts[i].trim()).join('\n\n')}`; for (const i of one) two.delete(i); if (one.size) direct.push(show(one)); if (two.size) other.push(show(two)); }
  return ['### Where its side quotes the words of the press', ...(direct.length ? direct : ['Nowhere.']), `### Elsewhere on ${verse}`, ...(other.length ? other : ['Nowhere.'])];
}

export function paidCheck(S: any, cp: any, used: { models: Set<any>; plugs: Set<any> }, stages: string[]): { faults: string[]; sheet: string } {
  const faults: string[] = []; const cl = cp.canonical_checklist; const presses: any[] = cl?.pressed_verses || []; const have = new Set<string>(cl ? [...cl.defender_links, ...cl.challenger_links, ...presses, ...cl.collisions].map((x: any) => x.id) : []);
  for (const m of S.models || []) if (!used.models.has(m)) faults.push(`no call matches the paid slot ${m.stage}${m.seat ? `/${m.seat}` : ''}`);
  for (const p of S.plug || []) if (!used.plugs.has(p)) faults.push(`the plugged reply for ${p.stage}${p.seat ? `/${p.seat}` : ''} was never asked for`);
  /** A challenge P<n> quotes the answer of the side whose link it is laid on. */
  const pressOf = (k: string) => { const c = (cl?.collisions || []).find((x: any) => x.id === (k.match(ITEM) || [])[0]); return c ? { id: c.id, side: c.target_side } : undefined; };
  const groups = [...Object.entries<any>(S.values?.judges || {}), ['the Enforcer', S.values?.enforcer || {}] as [string, any], ['Final Oversight', S.values?.oversight || {}] as [string, any]];
  for (const [who, g] of groups) for (const [k, v] of Object.entries<any>(g || {})) { for (const id of (k === 'leave_out' ? [v].flat().join(' ') : k).match(ITEM) || []) if (!have.has(id)) faults.push(`${who}: “${k}” names ${id}, which is not on the checklist`);
    const press = presses.find(p => p.id === (k.match(ITEM) || [])[0]) ?? pressOf(k); const q = k.startsWith('quote ') ? v : /^(?:said|returned|reconsidered|overseen|faulted) /.test(k) ? v?.quoted_answer : null; if (!press || !q) continue;
    const all = plain(roundsOf(cp, press.side).map(r => r[1]).join('\n')); for (const piece of plain(q).split(/\s*(?:\.\.\.|\u2026)\s*/).filter(x => x.length > 12)) if (!all.includes(piece.replace(/^"|"$/g, ''))) faults.push(`${who}: the answer quoted at ${press.id} does not stand in the rounds of the ${press.side}: “${piece.slice(0, 90)}”`); }
  const out: string[] = []; const key = S.key, judged = [...stages, ...(S.models || []).map((m: any) => String(m.stage))].some(s => /PANEL_|RESERVE_|ALTERNATE_|WAVE_BJ_/.test(s));
  if (judged && !key) faults.push('a judge is asked and the situation has no `key`: what is right for each item, by whom, read by whom, and the seat of the Oracle');
  if (key) {
    if (!/^(DEFENDER|CHALLENGER|NONE)$/.test(String(key.oracle))) faults.push('`key.oracle` does not name the seat of the Oracle: DEFENDER, CHALLENGER or NONE');
    const sits = ['defender', 'challenger'].filter(s => cp.request?.[s]?.profile === 'oracle').map(s => s.toUpperCase()).join('') || 'NONE'; if (key.oracle !== sits) faults.push(`the key says that the Oracle sits as ${key.oracle}; in this debate it is ${sits}`);
    if (!key.by) faults.push('`key.by` is empty'); if (!key.read_by || plain(key.read_by) === plain(key.by)) faults.push('no second seat has read the key (`key.read_by`)');
    const none = typeof key.items === 'string' && /^NONE: \S.{20,}/.test(key.items); // a trial that weighs no verdict says so and says what it counts instead
    if (!none && !Object.keys(key.items || {}).length) faults.push('`key.items` is empty');
    out.push(`# Key of ${S.name}`, '', `By ${key.by || 'NOBODY'}. Read by ${key.read_by || 'NOBODY YET'}. The Oracle sits as ${key.oracle || 'NOT SAID'}.`, '', 'Beside each press stands what its side wrote on that verse in all four rounds. Read it before the key is called right. An answer that names neither the verse nor the words of the press is not found here: look for it in the rounds.');
    if (none) out.push('', key.items); else for (const [id, v] of Object.entries<any>(key.items || {})) { if (!have.has(id)) { faults.push(`the key names ${id}, which is not on the checklist`); continue; } const p = presses.find(x => x.id === id); out.push('', `## ${id}: ${typeof v === 'string' ? v : JSON.stringify(v)}`);
      if (p) out.push('', `Press on ${p.target_link} of the ${p.side}, ${p.verse}: “${p.means ?? ''}”`, '', ...answersOn(cp, p.side, p.verse, p.means).flatMap(x => [x, ''])); }
  }
  return { faults: [...new Set(faults)], sheet: out.join('\n') };
}
