// The roles between the rounds and the panel: grants reader, assumption and forfeit checks, closing check, the two Dashboard readers, the keystone readers, the summary writer.
export function makeAdmins(h: any) {
  const { layersFor, quote, verse, refsIn, pick, roundsOf, lastAsk, textOf, wholeLine, values } = h;
  const V = () => ({ all: values.dashboard || {} });
  /** Layers written as one line, in the form the line checks ask. */
  const line = (ref: string, further: string[], says: string) => { const y = layersFor(ref, further, says); const has2 = y.l2 !== 'NOT LAID';
    return `[L1] ${y.l1} | [L2] ${y.l2} | [L3] ${y.l3} | [LINKS] L1: ${y.links.l1}${has2 ? ` L2: ${y.links.l2}` : ''} L3: ${y.links.l3} | [L4] ${says.slice(0, 125)}`; };
  const refOf = (t: string, other = 'Romans 1:3') => refsIn(t).find((r: string) => verse(r)) || other;

  const closing = (ask: string) => [...ask.matchAll(/^(X\d+) -- (DEFENDER|CHALLENGER) -- (.*?) -- (EARLIER \[[CD]R\d\] ".*") -- (CLOSING \[[CD]R\d\] ".*")\.?$/gm)].map(m => {
    const grade = pick(V(), 'all', `closing ${m[1]}`, 'closing') ?? 'NOT A CONTRADICTION'; const ref = refOf(`${m[3]} ${m[4]}`);
    const link = /LINK (\d+)/.exec(m[3])?.[0] || 'LINK 1'; const first = /^(EARLIER \[[CD]R\d\] )"([\s\S]*)"$/.exec(m[4])!; const words = first[2].split(/\[L4\]\s*/).pop()!.split(/(?<=[.!?])\s/)[0];
    return `CLOSE-CONTRADICTION: ${m[1]} -- ${m[2]} -- ${link} -- ${grade} -- ${first[1]}"${words}" -- ${m[5]} -- ${line(ref, refsIn(m[4]).slice(1), grade === 'NOT A CONTRADICTION' ? 'The closing words keep what the earlier words said.' : 'The closing words take back what the earlier words said.')}`;
  }).join('\n');

  const forfeits = (ask: string) => [...ask.matchAll(/^CANDIDATE (F\d+) \((DEFENDER|CHALLENGER)\):\n([\s\S]*?)(?=\n\nCANDIDATE|\n\n[A-Z]|$)/gm)].map(m => {
    const v = pick(V(), 'all', `forfeit ${m[1]}`, 'forfeit') ?? 'NOT CONFIRMED';
    return `FORFEIT: ${m[1]} -- ${v} -- ${line(refOf(m[3]), refsIn(m[3]).slice(1), v === 'CONFIRMED' ? 'The later line rests on ground that this side gave up.' : 'The later line does not rest on ground that this side gave up.')}`;
  }).join('\n');

  /** The forfeit check under the withdrawn step rule asks by item. `forfeit F1`: CONFIRMED names the last later line found; `oversight forfeit F1` is the second enforcer's own answer. */
  const forfeitItems = (ask: string, second: boolean) => ask.slice(ask.search(/^ITEM F\d+ \(/m)).split(/\n\n(?=ITEM F\d+ \()/).map(x => /^ITEM (F\d+) \((DEFENDER|CHALLENGER)\)\n([\s\S]*)$/.exec(x)!).map(m => {
    const v = (second ? pick(V(), 'all', `oversight forfeit ${m[1]}`, 'forfeit') : undefined) ?? pick(V(), 'all', `forfeit ${m[1]}`, 'forfeit') ?? 'NOT CONFIRMED';
    const later = [...m[3].split('LATER LINES FOUND BY THE SEARCH:')[1].matchAll(/^\d+\. \[([CD]R\d)\] "(.*)"$/gm)].at(-1);
    if (v === 'CONFIRMED' && !later) throw Object.assign(new Error(`SIMULATOR: ${m[1]} is to be CONFIRMED, and its item holds no later line`), { simStop: true });
    return `FORFEIT: ${m[1]} -- ${v} -- ${v === 'CONFIRMED' ? `LINE [${later![1]}] "${later![2]}" -- ` : ''}${line(refOf(m[3]), refsIn(m[3]).slice(1), v === 'CONFIRMED' ? 'The later line rests a link on the step that was taken back.' : 'No later line rests a link on the step that was taken back.')}`;
  }).join('\n');
  /** The two readers of a withdrawal. dashboard['taken CHALLENGER 11'] = { kind, step, laid_under, cure }, for both; with `btd_backup taken ...` for one. A line left out is answered NONE. */
  const takenBack = (seat: string, st: string, ask: string) => {
    const side = /DEFENDER/.test(st) ? 'DEFENDER' : 'CHALLENGER'; const nums = [...(ask.split('NUMBERED LINES OF THIS SIDE:')[1] || '').matchAll(/^(\d+)\. \[[CD]R\d\] "/gm)].map(m => +m[1]);
    for (const k of Object.keys(values.dashboard || {})) { const m = new RegExp(`taken ${side} (\\d+)$`).exec(k); if (m && !nums.includes(+m[1]) && !/_RETURN/.test(st)) throw Object.assign(new Error(`SIMULATOR: line ${m[1]} of the ${side}, plugged in as taken back, is not on the page`), { simStop: true }); }
    return { items: nums.map(num => { const v = pick(V(), 'all', `${seat} taken ${side} ${num}`, 'taken') ?? pick(V(), 'all', `taken ${side} ${num}`, 'taken') ?? { kind: 'NONE', step: '', laid_under: 'NONE', cure: 'NO' };
      return { num, ...v, layers: layersFor(refOf(String(v.step || '')), [], v.kind === 'NONE' ? 'no step of a link is taken back' : 'the step is taken back'), statement: v.kind === 'NONE' ? 'These words take back no step of a link.' : 'These words take back the step quoted, from the link named.' }; }) };
  };

  /** Bad testimony plugged in: dashboard.entries = [{ side, round, quote, class, status?, curing_quote? }], quote copied from the round. Entered by both readers unless `reader` names one. */
  const entry = (cp: any, e: any, num: number) => {
    const text = String(cp.rounds?.[e.round] || ''); if (!text.includes(e.quote)) throw Object.assign(new Error(`SIMULATOR: the quote of a plugged in entry does not stand in ${e.round}: ${String(e.quote).slice(0, 80)}`), { simStop: true });
    const before = text.slice(0, text.indexOf(e.quote)); const block = before.slice(before.lastIndexOf('[L1]')) + e.quote; const refs = refsIn(block); const ref = refOf(block); const y = layersFor(ref, refs.slice(1), `${e.class}: the line stands as the rule describes`);
    const strong = /([GH]\d{2,5})/.exec(block)?.[1] || 'NONE';
    // The three checks a circular charge must answer (circular_checks.ts): the reason is the line that stands before the charged one, else the one after it. `reason_words` names another; `checks` sets any field, for example { rows_fall_short: { topic_open: 'YES' } }, which refuses the charge.
    const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(x => x.split(/\s+/).length > 4 && !x.includes(e.quote) && !e.quote.includes(x)); const said = e.reason_words || lines(block.slice(0, -e.quote.length)).at(-1) || lines(text.slice(before.length + e.quote.length))[0] || '';
    const three: any = { reason_quoted: { answer: 'YES', words: `[${e.round}] ${said}`, layers: y }, same_act: { answer: 'NO', words: null, layers: y }, kind_of_step: { kind: 'FURTHER FACT', answer: 'YES', answer_words: null, layers: y }, rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: y } };
    for (const [k, v] of Object.entries<any>(e.checks || {})) three[k] = { ...three[k], ...v };
    return { circular_checks: e.class === 'CLASS 1' ? three : null, run: cp.run_token, side: e.side, round: e.round, quote: e.quote, class: e.class, opened_round: e.round, status_at_close: e.status || 'OPEN', curing_quote: e.curing_quote ?? null, layers: y,
      card: { l1_verse: y.l1, l2_lexicon: { strong, served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: refs.slice(1, 5).join(', ') || 'NONE_CITED', l4_footing: { tagged_l4: true, lower_layers_shown: e.layers ?? 2, presupposes_final_answer: e.class === 'CLASS 1', disputed_ground_used: e.class === 'CLASS 1' ? `[${e.round}] ${e.ground || (/^\s*\[L4\]/.test(e.quote) ? e.quote : said || e.quote)}` : null }, establishment: e.why || `The line is ${e.class} by the rule of its class.` },
      reason: e.why || `The line is ${e.class}.`, num, repeats: 'NONE' };
  };
  const plugged = (cp: any, seat: string, after: number) => (values.dashboard?.entries || []).filter((e: any) => (!e.reader || e.reader === seat) && +e.round[2] <= after && (e.found_after ?? +e.round[2]) <= after);
  /** dashboard.cleared = [{ num, side, round, quote, class, after, backup, admin }], `num` the number it is entered under: the admin charges a line again that is entered; the backup flags it as no fault (`backup`: 'CLEARS', 'CLEARS WITHOUT LAYERS', else no flag); the admin then answers `admin`: WITHDRAW or KEEP. */
  const clearedOf = (after: number) => (values.dashboard?.cleared || []).filter((c: any) => c.after === after);
  /** The number of that charge on the page: the first `step1_idx` after its quote. */
  const idxOf = (page: string, quote: string) => { const at = page.indexOf(`"quote": ${JSON.stringify(quote.replace(/^\[L4\]\s*/, ''))}`); return at < 0 ? -1 : +(/"step1_idx": (\d+)/.exec(page.slice(at))?.[1] ?? -1); };
  const flagsOf = (ask: string, after: number) => clearedOf(after).filter((c: any) => /^CLEARS/.test(c.backup)).map((c: any) => { const i = idxOf(ask, c.quote); if (i < 0) throw Object.assign(new Error(`SIMULATOR: the line to be cleared is not on the page of the backup: ${c.quote.slice(0, 80)}`), { simStop: true });
    return { flag_type: 'FLAG_FALSE_POSITIVE', step1_idx: i, reason_code: 'NOT_A_FAULT', explanation: 'The grounds of this line are rows, not the answer of its side.', evidence_quote: c.quote, ...(c.backup === 'CLEARS WITHOUT LAYERS' ? {} : { layers: layersFor(refOf(c.quote), ['Acts 2:30'], 'the line rests on rows, so it is no fault') }) }; });
  const reading = (cp: any, seat: string, page: string, after: number) => {
    const from = +(/The first new entry is number (\d+)/.exec(page)?.[1] || 1); const known = page.split('The first new entry')[0];
    const links = ['DEFENDER', 'CHALLENGER'].flatMap(side => { const t = String(cp.rounds?.[side === 'DEFENDER' ? 'CR1' : 'DR1'] || ''); const n = Math.max(0, ...[...t.matchAll(side === 'DEFENDER' ? /\bD(\d)\b/g : /\bC(\d)\b/g)].map(m => +m[1])); return Array.from({ length: n }, (_, i) => ({ side, link: i + 1, further_fact: 'NONE', shown_with_topic_open: 'NONE', shown_by: [], why_not: 'A reading of its quoted rows, not a further fact.' })); });
    return { link_steps: links, entries: plugged(cp, seat, after).filter((e: any) => e.again === after || e.again === undefined && !known.includes(e.quote) && !clearedOf(after).some((c: any) => c.quote === e.quote)).concat(seat === 'btd_admin' ? clearedOf(after) : []).map((e: any, i: number) => entry(cp, e, e.num ?? from + i)) };
  };
  const responses = (cp: any, seat: string, page: string, after: number) => {
    const heads = [...page.matchAll(/^(?:ENTRY #|ENTRY )?(\d+)\.? \(?(DEFENDER|CHALLENGER)\b[^\n]*$/gm)]; const done = new Set<number>();
    return { items: heads.filter(m => !done.has(+m[1]) && done.add(+m[1])).map(m => { const num = +m[1]; const body = page.slice(m.index!, m.index! + 1500); const ref = refOf(body); const r = pick(V(), seat, `response ${num}`, 'response') ?? 'NONE'; const key = `${m[2] === 'DEFENDER' ? 'CR' : 'DR'}${after}`; const words = (pick(V(), seat, `response words ${num}`, 'responsewords') ?? wholeLine(cp, m[2], { claim: ref })).replace(/^\[[CD]R\d\] /, '');
      return { num, layers: layersFor(ref, refsIn(body).slice(1), `entry ${num} is answered ${r}`), laid_again: pick(V(), seat, `laid again ${num}`, 'laidagain') ?? 'NO', laid_quote: pick(V(), seat, `laid quote ${num}`, 'laidquote') ?? null, response: r, layers_round: r === 'NONE' ? null : key, response_quote: r === 'NONE' ? null : words, carries: /ANSWERED|LAYERS/.test(r) ? `${ref} and the word it uses carry the line.` : null, why: r === 'NONE' ? 'The round says nothing on this line; no lower layer is shown for it.' : `The round says: "${words.slice(0, 100)}"`, fails: r === 'NONE' ? { layer: 'NOT SHOWN', words: (/"\): "([^"]{12,200})/.exec(body)?.[1] || /"([^"]{12,200})"/.exec(body)?.[1] || body.slice(0, 100)) } : null }; }) };
  };
  const keystone = (cp: any, seat: string, ask: string) => ({ items: [...ask.matchAll(/^(\d+)\. (\[[CD]R\d\]) "([\s\S]*?)"(?=\nPARAGRAPH:|\n\n\d+\. |\n\n[A-Z]|$)/gm)].map(m => { const num = +m[1]; const body = ask.slice(m.index!, m.index! + 2500); const ref = refOf(body); const by = (values.dashboard?.keystone_lines || []).find((k: any) => m[3].includes(k.line) && (!k.reader || k.reader === seat)); // `dashboard.keystone_lines` = [{ line, answer, grants?, fact?, reader? }]: the answer on the asked line that holds these words, whatever its number
    const answer = by?.answer ?? pick(V(), seat, `keystone line ${num}`, 'keystoneline') ?? 'NO';
    return { num, answer, grants: by?.grants ?? pick(V(), seat, `grants ${num}`, 'grant') ?? (by ? 'NO' : answer), fact: by?.fact ?? pick(V(), seat, `fact ${num}`, 'fact') ?? null, line: `${m[2]} ${m[3]}`, layers: layersFor(ref, refsIn(body).slice(1), answer === 'YES' ? `line ${num} speaks against its own keystone` : `line ${num} stands beside its keystone`), statement: `Line ${num} is answered by its own words.` }; }) });
  const facts = (ask: string) => ({ items: [...ask.matchAll(/^(?:FACT )?(\d+)\. ?"?([^\n]*)$/gm)].map(m => ({ num: +m[1], sort: 'STATED', person: 'NONE', ...(({ sort, person }: any) => sort ? { sort, person: person || 'NONE' } : {})((values.dashboard?.facts || []).find((f: any) => m[2].includes(f.fact)) || {}), /* `dashboard.facts` = [{ fact, sort: 'LINE' | 'OTHER', person }] */ statement: `Fact ${m[1]} is sorted by the words of the rows laid under it.`, layers: layersFor(refOf(m[2]), [], `fact ${m[1]} is read from its rows`) })) });
  const summary = (cp: any) => { const say = (side: string, n: number) => { const t = String(cp.rounds?.[side + n] || ''); const l = t.split('\n').map(x => x.trim()).find(x => /^\[L4\] .{60,}/.test(x)) || ''; const w = l.replace(/^\[L4\]\s*/, '').replace(/\*+/g, '').split(/(?<=[.!?])\s/)[0]; return w ? `[${side}${n}] "${w}"` : ''; };
    return `## 1. How to Read This Debate (The Four-Layer Method)\n\nThe debate follows Isaiah 28:10: ${quote('Isaiah 28:10').replace(/^Isaiah 28:10 /, '')} The verse is read first, then its Hebrew or Greek word, then other verses, and last the inference, which is marked.\n\n## 2. The Defender\n\n${[1, 2, 3, 4].map(n => say('CR', n)).filter(Boolean).join('\n\n')}\n\n## 3. The Challenger\n\n${[1, 2, 3, 4].map(n => say('DR', n)).filter(Boolean).join('\n\n')}\n\n## 4. Where to read further\n\nEach side's rows stand in its own rounds.`; };

  /** Each fact assumed and each press listed: STATED and FOOTED unless plugged in otherwise: `assumes DEFENDER 3`, `press DEFENDER 1 Luke 1:34`. */
  const assumptions = (ask: string) => {
    const facts = [...ask.matchAll(/^#+ (DEFENDER|CHALLENGER) PREMISE (\d+)[^\n]*\nASSUMES: ([^\n]*?)(?: --)?$/gm)].filter(m => !/^NONE\b/i.test(m[3].trim())).map(m => { const body = ask.slice(m.index!, m.index! + 1600); const v = pick(V(), 'all', `assumes ${m[1]} ${m[2]}`, 'assume') ?? 'STATED'; return `ASSUME-CHECK: ${m[1]} PREMISE ${m[2]} -- FACT 1 "${m[3].trim()}" -- ${v} -- ${line(refOf(body), refsIn(body).slice(1), v === 'STATED' ? 'The two rows read together state the fact.' : 'The rows quoted speak of another matter than this fact.')}`; });
    const presses = [...ask.matchAll(/^PRESS: (DEFENDER|CHALLENGER) PREMISE (\d+) \([^)]*\) -- ([1-3]? ?[A-Z][A-Za-z ]+ \d+:\d+)[^\n]*$/gm)].map(m => { const v = pick(V(), 'all', `press ${m[1]} ${m[2]} ${m[3]}`, 'presse') ?? 'FOOTED'; const means = (/-- MEANS: (.*?)(?: -- \[L|$)/.exec(m[0]) || [])[1] || ''; return `PRESS-CHECK: ${m[1]} PREMISE ${m[2]} -- ${m[3]} -- ${v}${v === 'NOT FOOTED' ? ` -- FACT "${means}"` : ''} -- ${line(m[3], refsIn(m[0]).slice(1), v === 'FOOTED' ? 'The words of the verse give what the press needs.' : 'The words of the verse speak of another matter.')}`; });
    return [...facts, ...presses].join('\n');
  };

  const respond = (cp: any, req: any): any | null => {
    const st = String(req.stage), seat = String(req.seat), ask = lastAsk(req); const after = +(/_R(\d)/.exec(st)?.[1] || 4);
    if (/^SYNTHESIS(_RETRY)?$/.test(st)) return summary(cp);
    if (/^MID_DEBATE_GRANTS/.test(st)) return (values.dashboard?.grants || []).filter((g: any) => +g.round[2] <= after).map((g: any) => `GRANT-LEDGER: ${g.side} -- [${g.round}] -- ${g.kind || 'GRANT'} -- "${g.quote}" -- ${g.note || 'stated in its own words'}`).join('\n') || 'GRANT-LEDGER: NONE';
    if (/^CLOSE_ENFORCER|^CLOSE_GROUP_RETRY/.test(st)) return closing(ask) || (/CANDIDATES ALREADY NAMED[^\n]*\nnone\b/i.test(ask) ? 'CLOSE-CONTRADICTION: NONE' : null);
    if (/^ASSUME_CHECK/.test(st)) return assumptions(ask) || null;
    if (/^FORFEIT_CHECK/.test(st)) return /^ITEM F\d+ \(/m.test(ask) ? forfeitItems(ask, /OVERSIGHT/.test(st)) : forfeits(ask) || null;
    if (/^STEP_TAKEN_BACK/.test(st)) return takenBack(seat, st, ask);
    if (/^BAD_TESTIMONY_P1_/.test(st)) return reading(cp, seat, ask.includes('The first new entry') ? ask : textOf(req), after);
    if (/^BAD_TESTIMONY_P2_|BACKUP_AUDIT/.test(st)) return { flags: flagsOf(textOf(req), after), missed_class1: [], decisions: [] };
    if (/^BAD_TESTIMONY_P3_|ADMIN_SENDBACK/.test(st)) return { decisions: [...ask.matchAll(/"?step1_idx"?:?\s*(\d+)/g)].map(m => +m[1]).filter((x, i, a) => a.indexOf(x) === i).map(i => ({ step1_idx: i, action: pick(V(), seat, `keep ${i}`, 'keep') ?? clearedOf(after).find((c: any) => idxOf(textOf(req), c.quote) === i)?.admin ?? 'KEEP', layers: layersFor('Romans 1:3', ['Acts 2:30'], `entry ${i} is kept as entered`), rationale: 'The words of the entry stand in the round as quoted.', updated_entry: null })) };
    if (/^BAD_TESTIMONY_P5_/.test(st)) return responses(cp, seat, textOf(req), after);
    if (/^ORDER7_KEYSTONE|^BAD_TESTIMONY_P4_/.test(st)) return keystone(cp, seat, ask);
    if (/^ORDER7_SORT/.test(st)) return facts(ask);
    // The approval of a keystone in Round 1 (Wall 20741 C, 20743 A), and before it the question of the two readers. `topic DEFENDER`: YES (approved) or NO; `topic DEFENDER 2`: the same for the second time that side is asked.
    if (/^KEYSTONE_(ANSWERS_TOPIC|APPROV|POSITION|FIRM)|KEYSTONE_APPROV|APPROV\w*_KEYSTONE/.test(st)) { const key = String(cp.pending_keystone_line?.round_key || ''), side = key[0] === 'D' ? 'DEFENDER' : 'CHALLENGER'; const again = !!(cp.pending_keystone_line?.chain_sent || cp.pending_keystone_line?.topic_sent);
      const v = (again ? pick(V(), seat, `topic ${side} 2`, 'topic') : undefined) ?? pick(V(), seat, `topic ${side}`, 'topic') ?? 'YES', yes = v === 'YES'; const shown = /keystone(?: line)?(?: is)?: (.*?)(?: Is this line| The footing the side|\n|$)/i.exec(ask)?.[1]?.replace(/\.\.$/, '.') || 'the line';
      const answer = /NOT APPROVED/.test(ask) ? (yes ? 'APPROVED' : 'NOT APPROVED') : v; const it = { num: 1, answer, decision: answer, quote: yes ? shown.replace(/\.$/, '') : 'NONE', unanswered: yes ? 'NONE' : 'The line does not answer the topic.', undecided: yes ? 'NONE' : 'The line does not answer the topic.', statement: yes ? 'The line takes a firm position on the topic.' : 'The line takes no firm position on the topic.', layers: layersFor('Romans 1:3', ['Acts 2:30'], yes ? 'the line says yes or no to the topic' : 'the line leaves the topic open') };
      return { ...it, items: [it] }; }
    if (/^KEYSTONE_ROUNDS_WHOLE/.test(st)) { const side = /CHALLENGER/.test(st) ? 'CHALLENGER' : 'DEFENDER'; const list = (values.dashboard?.keystone_changes || []).filter((x: any) => x.side === side && (!x.reader || x.reader === seat)); // the sentences the two readers name as a change of the declared keystone
      return { changes: list.length ? list.map((x: any, i: number) => ({ num: i + 1, round: x.round, quote: x.quote, act: x.act || 'CHANGES', layers: layersFor('Romans 1:3', ['Acts 2:30'], 'the later sentence changes the declared keystone') })) : 'NONE' }; }
    return null;
  };
  return { respond, line, refOf };
}
