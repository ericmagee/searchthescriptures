// Each role's responder: it reads what the engine asks now and writes a new reply from the plugged in values. No model.
const parseRef = (s: string) => { const m = /(?<![A-Za-z0-9])((?:[1-3] )?[A-Z][A-Za-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+)/.exec(s || ''); return m ? { book: m[1] === 'Psalm' ? 'Psalms' : m[1], chapter: +m[2], verse: +m[3] } : null; };

export function makeResponders(engine: any, data: any, values: any) {
  const verse = (ref: string) => { const r = parseRef(ref); return r ? data.verses.get(`${r.book}|${r.chapter}|${r.verse}`) : null; };
  const wordOf = (ref: string) => { const r = parseRef(ref); return r ? (data.words.get(`${r.book}|${r.chapter}|${r.verse}`) || []).find((w: any) => w.strongs_number && (w.transliteration || '').length > 4) : null; };
  const quote = (ref: string) => { const v = verse(ref); return v ? `${ref} "${String(v.text).replace(/\[.*?\]/g, '').replace(/\s+/g, ' ').trim()}"` : ref; };

  /** Four layers laid on real rows: the pressed verse, a word of it, a further verse, the inference. */
  const layersFor = (ref: string, further: string[], says: string) => {
    const l3 = further.find(f => f && f !== ref && verse(f)) || (ref === 'Romans 1:3' ? 'Acts 2:30' : 'Romans 1:3');
    const w = wordOf(ref);
    const l2 = w ? `${w.strongs_number} ${w.transliteration}` : 'NOT LAID';
    return { l1: quote(ref), l2, l3: quote(l3), links: { l1: `${ref} is the row on which ${says}.`, ...(w ? { l2: `${w.strongs_number} is the word that row uses for it.` } : {}), l3: `${l3} says the same from another place.` }, l4: `${says}, read on ${ref} with ${l3}.` };
  };

  /** The value plugged in for one item, for one seat: the seat's own first, then all judges, then the seat's or the panel's default. */
  const pick = (group: any, seat: string, id: string, kind: string) => {
    for (const g of [group?.[seat], group?.all]) if (g && g[id] !== undefined) return g[id];
    for (const g of [group?.[seat], group?.all]) if (g && g[`${kind}s`] !== undefined) return g[`${kind}s`];
    return undefined;
  };
  const GRADE: Record<string, string> = { link: 'STANDS', answer: 'MEETS', collision: 'UNDERDETERMINED' };

  /** A link that its own side headed NARROWED TO cannot be graded STANDS: a judge that reads the rounds says so. */
  const narrowed = (cp: any, l: any) => l.id !== 'CK' && roundsOf(cp, l.side).some(([, t]) => new RegExp(`LINK\\s+${l.num}\\s*:?\\s*NARROWED TO`, 'i').test(t.replace(/\*/g, '')));

  const refsIn = (t: string) => [...String(t).matchAll(/(?<![A-Za-z0-9])((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+)/g)].map(m => m[1]);
  const roundsOf = (cp: any, side: string) => (side === 'DEFENDER' ? ['CR4', 'CR3', 'CR2', 'CR1'] : ['DR4', 'DR3', 'DR2', 'DR1']).map(k => [k, String(cp.rounds?.[k] || '')] as const);
  /** A sentence of that side's own rounds near the verse, copied letter for letter. */
  const ownWords = (cp: any, side: string, ref: string): { round: string; words: string } => {
    for (const [round, text] of roundsOf(cp, side)) {
      const at = text.indexOf(ref); if (at < 0) continue;
      const m = text.slice(at).split('\n').map(l => l.replace(/^[\s>*#-]+/, '').replace(/\*+/g, '').trim()).filter(l => l.length > 60 && !/^\[?L[123]\]?/.test(l));
      const s = (m.find(l => /^\[L4\]/.test(l)) || m[0] || '').replace(/^\[L4\]\s*/, '').split(/(?<=[.!?])\s/)[0];
      if (s && s.length > 40) return { round, words: s.slice(0, 400) };
    }
    return { round: '', words: '' };
  };

  const sheet = (cp: any, seat: string, only: Set<string> | null, last: boolean) => {
    const cl = cp.canonical_checklist; const g = values.judges; const want = (id: string) => !only || only.has(id);
    const links = [...cl.defender_links, ...cl.challenger_links].filter((l: any) => want(l.id)).map((l: any) => {
      const refs = [...new Set(refsIn(l.claim).concat(cl.collisions.filter((c: any) => c.def_link === l.id || c.chal_link === l.id).flatMap((c: any) => c.verses?.length ? c.verses : [c.verse])))];
      const status = pick(g, seat, l.id, 'link') === undefined || (pick(g, seat, l.id, 'link') === 'STANDS' && narrowed(cp, l)) ? (narrowed(cp, l) ? 'NARROWED_SPARED' : GRADE.link) : pick(g, seat, l.id, 'link');
      const own = ownWords(cp, l.side, refs[0] || '');
      return { id: l.id, side: l.side, status, reason: `${l.id} ${status === 'STANDS' ? 'is laid on rows that hold together' : `is graded ${status} on the rows laid`}.`, layers: layersFor(refs[0] || 'Romans 1:3', refs.slice(1), `${l.id} ${status}`), statement: `${l.id} is ${status} because the rows it lays ${status === 'STANDS' ? 'lead to it' : 'do not lead to it'}.`, ...(own.words ? { quoted_line: own.words } : {}) };
    });
    const answer_checks = cl.pressed_verses.filter((v: any) => want(v.id)).map((v: any) => {
      const grade = pick(g, seat, v.id, 'answer') ?? GRADE.answer; const own = ownWords(cp, v.side, v.verse);
      const base: any = { id: v.id, side: v.side, verse: v.verse, grade, reason: grade === 'MEETS' ? `The answer takes up ${v.verse}: "${own.words}"` : `The answer leaves ${v.verse} without its rows.`, quoted_answer: own.words };
      if (grade !== 'MEETS') { base.layers = layersFor(v.verse, [...(v.defender_laid_rows || []), ...(v.challenger_laid_rows || [])], `${v.verse} is left unanswered`); base.missed_half = v.means; }
      base.statement = grade === 'MEETS' ? `It meets the press, for it says "${own.words}"` : `It misses the press at ${v.verse}.`;
      return base;
    });
    const collisions = cl.collisions.filter((c: any) => want(c.id)).map((c: any) => {
      const grade = pick(g, seat, c.id, 'collision') ?? GRADE.collision; const ref = c.verse; const own = ownWords(cp, c.target_side, ref);
      const target = c.target_side === 'DEFENDER' ? c.def_link : c.chal_link;
      const says = grade === 'UNDERDETERMINED' ? `${ref} leaves both readings open` : grade === 'STANDS' ? `${target} agrees with ${ref}` : `${ref} excludes ${target}`;
      return { id: c.id, def_link: c.def_link ?? null, chal_link: c.chal_link ?? null, verse: ref, grade, pressed_verse: quote(ref), quoted_answer: own.words, why_not_fit: grade === 'STANDS' ? '' : `${says}.`,
        meanings: [{ side: 'DEFENDER', meaning: `${ref} agrees with the Defender's chain`, laid: (c.defender_laid_rows || []).slice(0, 2), ruling: grade === 'DEFENDER_LINK_BROKEN' ? 'RULED AGAINST' : 'AGREES' }, { side: 'CHALLENGER', meaning: `${ref} agrees with the Challenger's chain`, laid: (c.challenger_laid_rows || []).slice(0, 2), ruling: grade === 'CHALLENGER_LINK_BROKEN' ? 'RULED AGAINST' : 'AGREES' }],
        both_agree: grade === 'UNDERDETERMINED' ? `Both sides take ${ref} as it is written.` : '', reason: `${says}. ${quote(ref)}`, layers: layersFor(ref, [...(c.verses || []), ...(c.defender_laid_rows || []), ...(c.challenger_laid_rows || [])], says), statement: `${says}, on the rows laid.` };
    });
    const out: any = { links, answer_checks, collisions };
    if (last) {
      const conceded = concededNow(cp);
      out.concede_answers = conceded.map((id: string) => ({ id, answer: pick(g, seat, `concede ${id}`, 'concede') ?? 'AGREE', lines: [], layers: layersFor('Romans 1:3', ['Acts 2:30'], `${id} is conceded`), statement: `${id} is conceded on that side's own lines.` }));
      out.result_statement = 'The result follows from the grades above, link by link.';
    }
    return out;
  };
  const concededNow = (cp: any): string[] => { const p = cp.bad_testimony_dashboard?.phase2_entered_conceded; return Array.isArray(p) ? p.map((x: any) => String(x.link ?? x.link_id ?? x.id ?? x)) : []; };

  const call1 = (cp: any, req: any) => {
    const text = req.messages.map((m: any) => m.content).join('\n');
    const ledger = cp.bad_testimony_dashboard?.phase2_ledger; const entries: any[] = Array.isArray(ledger) ? ledger : ledger?.entries || [];
    const nums = entries.map((e, i) => Number(e.num ?? e.number ?? i + 1)).filter(n => new RegExp(`\\b(?:ENTRY|#|No\\.?)?\\s*${n}\\b`).test(text));
    const dashboard_acknowledgment = nums.map(num => ({ num, against: 'YES', line: '', ground: '', layers: layersFor('Romans 1:3', ['Acts 2:30'], `entry ${num} is held against its side`), reason: `Entry ${num} is read and counted.` }));
    const statement = ['DEFENDER', 'CHALLENGER'].flatMap(side => ['STRONGEST', 'WEAKEST'].map(point => {
      const l = (side === 'DEFENDER' ? cp.canonical_checklist.defender_links : cp.canonical_checklist.challenger_links); const link = point === 'STRONGEST' ? l[l.length - 1] : l[0];
      const ref = refsIn(link.claim)[0] || 'Romans 1:3'; const own = ownWords(cp, side, ref); const line = own.words || link.claim;
      return { side, point, id: link.id, round: own.round ? `[${own.round}]` : side === 'DEFENDER' ? '[CR1]' : '[DR1]', line, against: '', layers: layersFor(ref, refsIn(link.claim).slice(1), `${link.id} is the ${point.toLowerCase()} point`), ...(point === 'WEAKEST' ? { fault: 'NONE', passed_over: 'none', same_test: { line, weakens: 'NO', why: `The same test leaves ${link.id} standing.` } } : {}) };
    }));
    return { dashboard_acknowledgment, statement };
  };

  const itemsAsked = (cp: any) => (cp.canonical_checklist ? cp : cp);
  const asCentral = (cp: any) => {
    const saved = values.judges; values.judges = { all: { ...(values.enforcer || {}) } };
    try { const s = sheet(itemsAsked(cp), 'enforcer', null, true); const { links, answer_checks, collisions, concede_answers } = s;
      return { concede_answers, items: [...links.map((x: any) => ({ ...x, kind: 'link', grade: x.status })), ...answer_checks.map((x: any) => ({ ...x, kind: 'answer_check' })), ...collisions.map((x: any) => ({ ...x, kind: 'collision' }))] };
    } finally { values.judges = saved; }
  };

  /** One reply to one request. `null` means: this simulator has no responder for that stage yet. */
  const respond = (cp: any, req: any): any | null => {
    const st = String(req.stage), seat = String(req.seat);
    const part = /_PART(\d+)/.exec(st);
    if (/^PANEL_JUDGING$|^PANEL_CALL1_SENDBACK/.test(st)) return call1(cp, req);
    if (/^PANEL_JUDGING_CALL2|^PANEL_UNFINISHED_SHEET|^PANEL_CURING_STEP2_RETRY|^RESERVE_JUDGING/.test(st)) {
      const parts = part ? engine.parts.planSheetParts(cp.canonical_checklist, false) : null; const p = part ? parts[+part[1] - 1] : null;
      return sheet(cp, seat, p ? new Set(p.items.map((i: any) => i.id)) : null, !p || +part![1] === parts.length);
    }
    if (/^WAVE_BJ_CENTRAL_ENFORCER/.test(st)) return asCentral(cp);
    if (/^WAVE_BJ_RECONSIDERATION/.test(st)) return { replies: [], result_statement: 'I keep my grades; the result follows from them.' };
    if (/^WAVE_BJ_OVERSIGHT_FINAL/.test(st)) return { overrides: [], verdict: 'CONFIRM', findings: [] };
    if (/^PANEL_P6_AUDIT/.test(st)) return { violations: [], findings: [] };
    if (/^PANEL_LAYERS_SENDBACK/.test(st)) return { items: [...String(req.messages.at(-1).content).matchAll(/\b([DCVP]\d+|CK)\b/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) === i).map(id => ({ id, layers: layersFor('Romans 1:3', ['Acts 2:30'], `${id} is graded`) })) };
    if (/^PANEL_OVERSIGHT_ANSWERS/.test(st)) return { answers: [] };
    return null;
  };
  return { respond };
}
