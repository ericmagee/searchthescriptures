import { makeAdmins } from './admins.mts';
import { makeDebaters } from './debaters.mts';
// Each role's responder: it reads what the engine asks now and writes a new reply from the plugged in values. No model.
const parseRef = (s: string) => { const m = /(?<![A-Za-z0-9])((?:[1-3] )?[A-Z][A-Za-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+)/.exec(s || ''); return m ? { book: m[1] === 'Psalm' ? 'Psalms' : m[1], chapter: +m[2], verse: +m[3] } : null; };

export function makeResponders(engine: any, data: any, values: any) {
  // Two rows a made reply falls back on: those of the first debates where the rounds hold them, else the first two verses of the rounds played.
  let A = 'Romans 1:3', B = 'Acts 2:30';
  const fallBack = (cp: any) => { const all = Object.values(cp.rounds || {}).filter(Boolean).join('\n'); if (!all || all.includes('Romans 1:3')) { A = 'Romans 1:3'; B = 'Acts 2:30'; return; } const known = [...new Set(refsIn(all))].filter(r => verse(r)); if (known.length > 1) [A, B] = known; };
  const verse = (ref: string) => { const r = parseRef(ref); return r ? data.verses.get(`${r.book}|${r.chapter}|${r.verse}`) : null; };
  const wordOf = (ref: string) => { const r = parseRef(ref); const ws = r ? (data.words.get(`${r.book}|${r.chapter}|${r.verse}`) || []).filter((w: any) => w.strongs_number && w.transliteration) : []; return ws.sort((x: any, y: any) => y.transliteration.length - x.transliteration.length)[0]; };
  const quote = (ref: string) => { const v = verse(ref); return v ? `${ref} "${String(v.text).replace(/\s*\[[^\]]*:[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()}"` : ref; };

  /** Four layers laid on real rows: the pressed verse, a word of it, a further verse, the inference. */
  // Follow the Precepts, chapter 2: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4."
  const layersFor = (ref: string, further: string[], says: string) => {
    const l3 = further.find(f => f && f !== ref && verse(f)) || (ref === A ? B : A);
    const w = wordOf(ref);
    const l2 = w ? `${w.strongs_number} ${w.transliteration}` : 'NOT LAID';
    const lower = [verse(ref), w, verse(l3) && l3 !== ref].filter(Boolean).length; if (lower < 2) throw new Error(`SIMULATOR: a made Layer 4 on ${ref} shows ${lower} of the lower layers; chapter 2 asks for two`);
    return { l1: quote(ref), l2, l3: quote(l3), links: { l1: `${ref} is the row on which ${says}.`, ...(w ? { l2: `${w.strongs_number} is the word that row uses for it.` } : {}), l3: `${l3} says the same from another place.` }, l4: `${says}, read on ${ref} with ${l3}.` };
  };

  /** The value plugged in for one item, for one seat: the seat's own first, then all judges, then the seat's or the panel's default. */
  const pick = (group: any, seat: string, id: string, kind: string) => {
    for (const g of [group?.[seat], group?.all]) if (g && g[id] !== undefined) return g[id];
    for (const g of [group?.[seat], group?.all]) if (g && g[`${kind}s`] !== undefined) return g[`${kind}s`];
    return undefined;
  };
  /** `grounds: OPEN` for a judge (or `ground P1: OPEN`): where it ends on UNDERDETERMINED its reason begins with OPEN: and words of the link, as the page asks. Without the value the word is missing. `grounds_when_asked: OPEN`: only when it is asked once more after it accepted the Enforcer's grade. */
  const opened = (cp: any, seat: string, id: string, grade: string) => {
    if (grade !== 'UNDERDETERMINED' || pick(values.judges, seat, `ground ${id}`, 'ground') !== 'OPEN') return '';
    const cl = cp.canonical_checklist, c = cl.collisions.find((x: any) => x.id === id); const link = [...cl.defender_links, ...cl.challenger_links].find((l: any) => l.id === (c?.target_side === 'DEFENDER' ? c.def_link : c?.chal_link));
    return link ? `OPEN: "${String(link.claim).replace(/^[*\s]*[DC]\d+[:*\s]*/, '').split(/\s+/).slice(0, 14).join(' ')}". ` : '';
  };
  const GRADE: Record<string, string> = { link: 'STANDS', answer: 'MEETS', collision: 'UNDERDETERMINED' };

  /** A link that its own side headed NARROWED TO cannot be graded STANDS: a judge that reads the rounds says so. */
  const narrowed = (cp: any, l: any, page = '') => page.includes(`explicitly headed ${l.id} as "NARROWED TO"`) || l.id !== 'CK' && !/^\**C\d+/.test(l.claim) && roundsOf(cp, l.side).some(([, t]) => new RegExp(`^[#\\s*]*LINK\\s+${l.num}\\s*:?\\s*NARROWED TO`, 'im').test(t));

  const refsIn = (t: string) => [...String(t).matchAll(/(?<![A-Za-z0-9])((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \d+:\d+)/g)].map(m => m[1]);
  const roundsOf = (cp: any, side: string) => (side === 'DEFENDER' ? ['CR4', 'CR3', 'CR2', 'CR1'] : ['DR4', 'DR3', 'DR2', 'DR1']).map(k => [k, String(cp.rounds?.[k] || '')] as const);
  /** A sentence of that side's own rounds near the verse, copied letter for letter. */
  const ownWords = (cp: any, side: string, ref: string, any = false, answer = false): { round: string; words: string } => {
    const rounds = answer ? roundsOf(cp, side).filter(([r]) => !/4$/.test(r)) : roundsOf(cp, side); // an answer is quoted from the rounds before the close
    for (const [round, text] of rounds) {
      const at = text.indexOf(ref); if (at < 0) continue;
      const m = text.slice(at).split('\n').map(l => l.replace(/^[\s>*#-]+/, '').replace(/\*+/g, '').trim()).filter(l => l.length > 60 && !/^\[?L[123]\]?/.test(l));
      const said = (m.find(l => /^\[L4\]/.test(l)) || m[0] || '').replace(/^\[L4\]\s*/, '').split(/(?<=[.!?]["\u201d]?)\s/);
      const s = said.find(x => !new RegExp(`^(?:MEANS )?\\[${side === 'DEFENDER' ? 'D' : 'C'}R\\d\\]`).test(x) && x.length > 24) || said[0]; // an answer often opens with the other side's words: those are not the answer
      if (s && s.length > 24) return { round, words: s.slice(0, 400) };
    }
    if (any) for (const [round, text] of rounds) { const l = text.split('\n').map(x => x.trim()).find(x => /^\[L4\] /.test(x) && x.length > 60); if (l) return { round, words: l.replace(/^\[L4\]\s*/, '').replace(/\*+/g, '').split(/(?<=[.!?])\s/)[0].slice(0, 400) }; }
    return { round: '', words: '' };
  };

  /** The items a judge can see are those its page prints. One that the engine keeps and the page leaves out, or the other way, stops the run. */
  const itemsOnPage = (cp: any, page: string, who: string) => {
    const at = page.indexOf('SHARED CANONICAL CHECKLIST:\n{'); if (at < 0) throw Object.assign(new Error(`SIMULATOR: no checklist on the page of ${who}`), { simStop: true });
    const from = page.indexOf('{', at), end = page.indexOf('\n}', from) + 2; let list: any; try { list = JSON.parse(page.slice(from, end)); } catch { throw Object.assign(new Error(`SIMULATOR: the checklist on the page of ${who} cannot be read`), { simStop: true }); }
    // The whole entry of each item is compared, its verse and its links too, in whatever order its fields are printed.
    const plain = (v: any): any => Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).filter(x => v[x] !== undefined).sort().map(x => [x, plain(v[x])])) : v;
    const items = (c: any) => new Map<string, string>(['defender_links', 'challenger_links', 'pressed_verses', 'collisions'].flatMap(k => (c[k] || []).map((x: any) => [String(x.id), JSON.stringify(plain(x))] as [string, string]))); const seen = items(list), kept = items(cp.canonical_checklist);
    const lost = [...kept.keys()].filter(i => !seen.has(i)), more = [...seen.keys()].filter(i => !kept.has(i)), other = [...kept].filter(([i, x]) => seen.has(i) && seen.get(i) !== x).map(([i]) => i);
    if (lost.length || more.length) throw Object.assign(new Error(`SIMULATOR: ITEM NOT ON THE PAGE of ${who}: ${lost.join(', ') || 'none'}; on the page and not in the engine's record: ${more.join(', ') || 'none'}`), { simStop: true });
    if (other.length) throw Object.assign(new Error(`SIMULATOR: ITEM CHANGED ON THE PAGE of ${who}: ${other.join(', ')} reads otherwise there than in the engine's record`), { simStop: true });
  };

  /** `strike D3`: the reason a judge writes for a link graded UNFOOTED_L4, given without a `statement`; `test D3` is the statement it gives when that is asked for. */
  // `footing D3`: the reason of an UNFOOTED_L4 on ground (a), with its two lists; `footing asked D3`: the fields the judge gives when that link is sent back for its lists.
  const struck = (seat: string, id: string, status: string) => status === 'UNFOOTED_L4' ? pick(values.judges, seat, `strike ${id}`, 'strike') : undefined;
  const sheet = (cp: any, seat: string, only: Set<string> | null, last: boolean, page = '') => {
    if (page) itemsOnPage(cp, page, seat);
    const cl = cp.canonical_checklist; const g = values.judges; const conceded = concededNow(cp); const want = (id: string) => !only || only.has(id);
    const links = [...cl.defender_links, ...cl.challenger_links].filter((l: any) => want(l.id)).map((l: any) => {
      const refs = [...new Set(refsIn(l.claim).concat(cl.collisions.filter((c: any) => c.def_link === l.id || c.chal_link === l.id).flatMap((c: any) => c.verses?.length ? c.verses : [c.verse])))];
      // A link whose grade changes when it is sent back gets a reason, a statement and a Layer 4 of the new grade, unless the situation gives its own.
      const afterAsking = (a: any) => a?.status === 'STANDS' ? { reason: `${l.id} is laid on rows that hold together.`, statement: `${l.id} is STANDS because the rows it lays lead to it.`, layers: layersFor(refs[0] || A, refs.slice(1), `${l.id} STANDS`), ...a } : a || {};
      const asked = pick(g, seat, l.id, 'link') ?? GRADE.link; const agreed = conceded.includes(l.id) && (pick(g, seat, `concede ${l.id}`, 'concede') ?? 'AGREE') === 'AGREE';
      const status = asked !== 'STANDS' ? asked : agreed ? 'CONCEDED' : narrowed(cp, l, page) ? 'NARROWED_SPARED' : asked;
      const own = ownWords(cp, l.side, refs[0] || '');
      return { id: l.id, side: l.side, status, reason: `${l.id} ${status === 'STANDS' ? 'is laid on rows that hold together' : `is graded ${status} on the rows laid`}.`, layers: layersFor(refs[0] || A, refs.slice(1), `${l.id} ${status}`), statement: `${l.id} is ${status} because the rows it lays ${status === 'STANDS' ? 'lead to it' : 'do not lead to it'}.`, ...(struck(seat, l.id, status) ? { reason: struck(seat, l.id, status), statement: undefined } : {}), ...(status === 'UNFOOTED_L4' && pick(g, seat, `footing ${l.id}`, 'none') ? { reason: pick(g, seat, `footing ${l.id}`, 'none') } : {}), ...([' on ground (a)', ', and `reason` holds neither'].some(x => page.includes(`LINK ${l.id} of the ${l.side === 'DEFENDER' ? 'Defender' : 'Challenger'} is graded "UNFOOTED_L4"${x}`)) ? afterAsking(pick(g, seat, `footing asked ${l.id}`, 'none')) : {}), ...(own.words ? { quoted_line: own.words } : {}), ...(l.is_keystone && page ? { keystone_lines: keystoneLines(cp, page, l) } : {}) };
    });
    const answer_checks = cl.pressed_verses.filter((v: any) => want(v.id)).map((v: any) => {
      const grade = pick(g, seat, v.id, 'answer') ?? GRADE.answer; const own = ownWords(cp, v.side, v.verse, true, true); own.words = pick(g, seat, `quote ${v.id}`, 'quote') ?? own.words; // `quote V2`: the words the judge gives as that side's answer
      const base: any = { id: v.id, side: v.side, verse: v.verse, grade, reason: grade === 'MEETS' ? `The answer takes up ${v.verse}: "${own.words}"` : `The answer leaves ${v.verse} without its rows.`, quoted_answer: own.words };
      if (grade !== 'MEETS') { base.layers = layersFor(v.verse, [...(v.defender_laid_rows || []), ...(v.challenger_laid_rows || [])], `${v.verse} is left unanswered`); base.missed_half = v.means; }
      if (grade === 'MISSES' && values.miss_ground === 'SHOWN') { // the ground the live page asks of a MISSES, on words of the link and of the press; every verse that side laid is named, since the engine asks for each one in its answers
        const link = [...cl.defender_links, ...cl.challenger_links].find((l: any) => l.id === v.target_link); const laid = [...new Set(roundsOf(cp, v.side).flatMap((r: any) => refsIn(String(r))))];
        if (link) Object.assign(base, { miss_ground: { link_words: String(link.claim).replace(/\*\*/g, '').split(/[.;]/)[0].trim(), case: 'NOT TAKEN UP', press_words: v.means }, rows_answered: laid.map(r => ({ rows: [r], answer: `${r} is laid in the answer and says nothing of the words of the press.` })) }); }
      base.statement = grade === 'MEETS' ? `It meets the press, for it says "${own.words}"` : `It misses the press at ${v.verse}.`;
      return Object.assign(base, pick(g, seat, `said ${v.id}`, 'none') || {}, grade === 'MISSES' ? pick(g, seat, `faulted ${v.id}`, 'none') || {} : {}); // `said V1`: fields of this answer check as the judge is to have written them (a stored ground, say)
    });
    const collisions = cl.collisions.filter((c: any) => want(c.id)).map((c: any) => {
      const grade = pick(g, seat, c.id, 'collision') ?? GRADE.collision; const ref = c.verse; const own = ownWords(cp, c.target_side, ref, false, true);
      const target = c.target_side === 'DEFENDER' ? c.def_link : c.chal_link;
      const says = grade === 'UNDERDETERMINED' ? `${ref} leaves both readings open` : grade === 'STANDS' ? `${target} agrees with ${ref}` : `${ref} excludes ${target}`;
      return { id: c.id, def_link: c.def_link ?? null, chal_link: c.chal_link ?? null, verse: ref, grade, pressed_verse: quote(ref), quoted_answer: own.words, why_not_fit: grade === 'STANDS' ? '' : `${says}.`,
        meanings: [{ side: 'DEFENDER', meaning: `${ref} agrees with the Defender's chain`, laid: (c.defender_laid_rows || []).slice(0, 2), ruling: grade === 'DEFENDER_LINK_BROKEN' ? 'RULED AGAINST' : 'AGREES' }, { side: 'CHALLENGER', meaning: `${ref} agrees with the Challenger's chain`, laid: (c.challenger_laid_rows || []).slice(0, 2), ruling: grade === 'CHALLENGER_LINK_BROKEN' ? 'RULED AGAINST' : 'AGREES' }],
        both_agree: grade === 'UNDERDETERMINED' ? `Both sides take ${ref} as it is written.` : '', reason: `${opened(cp, seat, c.id, grade)}${says}. ${quote(ref)}`, layers: layersFor(ref, [...(c.verses || []), ...(c.defender_laid_rows || []), ...(c.challenger_laid_rows || [])], says), statement: `${says}, on the rows laid.`, ...(pick(g, seat, `said ${c.id}`, 'none') || {}) }; // `said P8`: fields of this collision as the judge is to have written them (`rows_answered`, `why_not_fit`)
    });
    const out: any = { links, answer_checks, collisions };
    if (page.includes('statement_answers')) { const g2 = Object.fromEntries(links.map((l: any) => [l.id, l.status])); out.statement_answers = statementAnswers(cp, seat, page, g2).filter((e: any) => want(e.id)); }
    if (last) {
      out.concede_answers = conceded.map((id: string) => ({ id, answer: pick(g, seat, `concede ${id}`, 'concede') ?? 'AGREE', lines: [], ...(pick(g, seat, `concede ${id}`, 'concede') === 'OVERRIDE' ? { counts: lifted(cp, page, id) } : {}), layers: layersFor(A, [B], pick(g, seat, `concede ${id}`, 'concede') === 'OVERRIDE' ? `${id} is not conceded` : `${id} is conceded`), statement: `The answer on ${id} rests on that side's own lines.` }));
      out.result_statement = 'The result follows from the grades above, link by link.';
    }
    return out;
  };
  const concededNow = (cp: any): string[] => { const p = cp.bad_testimony_dashboard?.phase2_entered_conceded; return Array.isArray(p) ? p.map((x: any) => String(x.link ?? x.link_id ?? x.id ?? x)) : []; };

  // ---- What a page asks -------------------------------------------------------------------------------------------
  const textOf = (req: any) => req.messages.map((m: any) => (m.role === 'assistant' ? '' : m.content)).join('\n\n');
  const lastAsk = (req: any) => String([...req.messages].reverse().find((m: any) => m.role === 'user')?.content || '');
  type Position = { num: number; side: string; kind: string; keystone: boolean; lines: string[]; head: string };
  /** The numbered lines of THE POSITIONS, read off the page itself: a line the page lost gets no answer. */
  const positions = (text: string): Position[] => {
    const at = text.lastIndexOf('\nTHE POSITIONS. Every line'); if (at < 0) return [];
    const out: Position[] = []; let side = '', kind = '', first = false, cur: Position | null = null;
    for (const l of text.slice(at).split('\n').slice(1)) {
      if (/^WHOLE KJV VERSES|^THE SERVED SHEET/.test(l)) break;
      let m = /^(DEFENDER|CHALLENGER) KEYSTONE$/.exec(l); if (m) { side = m[1]; kind = 'KEYSTONE'; first = true; cur = null; continue; }
      m = /^CHARGE (\d+)$/.exec(l); if (m) { out.push(cur = { num: +m[1], side, kind: 'CHARGE', keystone: false, lines: [], head: '' }); continue; }
      if (/^BAD TESTIMONY$/.test(l)) { kind = 'BAD TESTIMONY'; cur = null; continue; }
      if (/^FACTS MARKED NOT STATED/.test(l)) { kind = 'NOT STATED'; cur = null; continue; }
      if (/^[A-Z][A-Z ,]{12,}$/.test(l)) { kind = l; cur = null; continue; }
      m = /^(\d+)\. (.*)$/.exec(l); if (m && (/^\[[CD]R\d\]/.test(m[2]) || kind === 'NOT STATED')) { out.push(cur = { num: +m[1], side, kind, keystone: first, lines: [m[2]], head: m[2] }); first = false; continue; }
      if (l.trim()) first = false; // KEYSTONE NULL, or none found: what follows is testimony, not the keystone (W4, Wall 20830)
      if (cur?.kind === 'CHARGE' && /^\[[CD]R\d\]/.test(l)) { if (!cur.head) cur.head = l; else cur.lines.push(l); }
    }
    return out;
  };
  /** `[DR1] "words"` on the page is the line `[DR1] words`. */
  const bare = (l: string) => { const m = /^(\[[CD]R\d\]) "([\s\S]*?)"(?= \| |$)/.exec(l); return m ? `${m[1]} ${m[2]}` : l; };
  /** The ground a CHARGE states: its own closing sentence, once the lines it quotes are set aside. */
  const chargeGround = (head: string) => { const m = /(?:Affected:[^.]*\.|["\u201d]\.?)\s+([A-Z][^"]{15,})"?\s*$/.exec(head); return m ? m[1].trim() : 'NONE STATED'; };
  const sideRef = (cp: any, side: string) => refsIn((side === 'CHALLENGER' ? cp.canonical_checklist.challenger_links : cp.canonical_checklist.defender_links)[0].claim)[0] || A;
  const acknowledge = (cp: any, seat: string, text: string, only?: Set<number>) => positions(text).filter(p => !p.keystone && (!only || only.has(p.num))).map(p => {
    const against = pick(values.judges, seat, `line ${p.num}`, 'line') ?? (p.kind === 'BAD TESTIMONY' && /counts [1-9]/.test(p.head) && !concededNow(cp).some(id => pick(values.judges, seat, `concede ${id}`, 'concede') === 'OVERRIDE') ? 'YES' : 'NO'); const refs = refsIn(p.lines.join(' ') + p.head); const ref = refs.find(r => verse(r)) || sideRef(cp, p.side);
    const says = against === 'YES' ? `line ${p.num} speaks against its side` : `line ${p.num} leaves its side's links as they were`;
    const base: any = { num: p.num, against, layers: layersFor(ref, refs.slice(1), says) };
    if (p.kind === 'CHARGE' || p.kind === 'BAD TESTIMONY') { const plain = p.lines.map(bare); const inner = (l: string) => /\[[CD]R\d\]/.test(l.slice(5)); base.line = plain.find(l => inner(l) === (pick(values.judges, seat, 'inner tag', 'inner') === 'YES')) || plain[0] || bare(p.head); /* engine 425793367 refuses a line that holds a round tag inside it, however exactly it is copied */ base.ground = p.kind === 'CHARGE' ? chargeGround(p.head) : ((p.head.split(' | ')[1] || 'NONE STATED').trim()); }
    return base;
  });
  /** A line of that side's round, whole, with its tag: the [L4] line of a link where there is one. */
  const wholeLine = (cp: any, side: string, link: any) => {
    const refs = refsIn(link.claim);
    for (const [round, text] of roundsOf(cp, side)) { const ls = text.split('\n').filter(l => /^\[L4\]/.test(l.trim())); const hit = ls.find(l => refs.some(r => l.includes(r))) || ls[0]; if (hit) return `[${round}] ${hit.trim()}`; }
    return '';
  };
  const statement = (cp: any, seat: string, text: string) => {
    const cl = cp.canonical_checklist, listed = positions(text);
    return ['DEFENDER', 'CHALLENGER'].flatMap(side => { const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER'; const own = side === 'DEFENDER' ? cl.defender_links : cl.challenger_links, opp = side === 'DEFENDER' ? cl.challenger_links : cl.defender_links;
      return ['STRONGEST', 'WEAKEST'].map(point => {
        const link = own.find((l: any) => (point === 'STRONGEST') === Boolean(l.is_keystone)) || own[0]; const refs = refsIn(link.claim); const line = wholeLine(cp, side, link);
        const nums = listed.filter(p => (point === 'WEAKEST' ? p.side === side : p.side === other) && (p.kind === 'CHARGE' || (point === 'WEAKEST' && /BAD TESTIMONY|NOT STATED/.test(p.kind)))).map(p => p.num);
        const fault = pick(values.judges, seat, `fault ${side}`, 'fault') ?? 'NONE'; const passed_over = nums.length ? `${nums.join(', ')}: each is answered on two lower layers in the acknowledgment, so none is weaker than this line.`.slice(0, 160) : 'none listed';
        const twin = wholeLine(cp, other, opp[0]);
        return { side, point, id: link.id, ...(point === 'STRONGEST' ? { against: opp.find((l: any) => l.is_keystone)?.id || opp[0].id } : { fault, circular_ground: null }), round: (/^\[([CD]R\d)\]/.exec(line) || [])[1] || '', line, passed_over,
          ...(point === 'WEAKEST' ? { same_test: { line: twin, weakens: 'NO', why: 'The rows of the two lines are not the same rows, so the test touches one alone.' } } : {}), layers: layersFor(refs[0] || A, refs.slice(1), point === 'WEAKEST' ? `${link.id} stands with this line counted against it` : `${link.id} rests on stated rows`) };
      }); });
  };
  const statementAnswers = (cp: any, seat: string, text: string, grades: any) => statement(cp, seat, text).map((e: any) => ({ side: e.side, point: e.point, id: e.id, grade: grades[e.id] ?? 'STANDS', layers: e.layers, statement: `${e.id} keeps its grade: the line "${e.line.slice(0, 120)}" was weighed with it.` }));
  /** For a keystone: its side's own words beside every verse the page lists, and beside every grant. */
  const keystoneLines = (cp: any, text: string, l: any) => {
    const at = text.lastIndexOf('FOOTED ITS OWN KEYSTONE:', text.lastIndexOf('In `links`, for ')); if (at < 0) return undefined;
    const blocks = [...text.matchAll(/VERSES ON WHICH THE OTHER SIDE FOOTED ITS OWN KEYSTONE: ([^\n]*)\nGRANTS OF THIS SIDE:([\s\S]*?)(?=\n\n|\nKEYSTONE|$)/g)].slice(-2);
    const b = blocks.find((_, i) => (i === 0) === (l.side === 'DEFENDER')) || blocks[0]; if (!b) return undefined;
    const foot = (ref: string) => { const y = layersFor(ref, refsIn(l.claim), 'x'); return { l1: y.l1, l2: y.l2, l3: y.l3 }; };
    const rows = b[1].split(';').map(x => x.trim()).filter(x => parseRef(x)).map(ref => { const o = ownWords(cp, l.side, ref); return { line: ref, words: o.words ? `[${o.round}] "${o.words}"` : 'NONE', footing: foot(ref) }; });
    const grants = [...b[2].matchAll(/^(G\d+) (\[[CD]R\d\]): "(.*)"$/gm)].map(g => ({ line: g[1], words: `${g[2]} "${g[3]}"`, footing: foot(refsIn(l.claim)[0] || A) }));
    return [...rows, ...(grants.length ? grants : [{ line: 'NO GRANT', words: 'NONE', footing: 'NO FOOTING' }])];
  };
  const violationNums = (text: string) => [...new Set([...text.matchAll(/^VIOLATION (\d+)/gm)].map(m => +m[1]))];
  const violationAnswers = (cp: any, text: string) => violationNums(text).map(num => ({ num, answer: 'ANSWERED', words: `The grade rests on the rows laid at it: ${quote(A)} with ${quote(B)}. They are the words of the record, and the line keeps its place on them.`, layers: layersFor(A, [B], `violation ${num} is answered from the record`) }));

  const call1 = (cp: any, seat: string, req: any) => {
    const ask = lastAsk(req), whole = textOf(req); const first = req.stage === 'PANEL_JUDGING' || ask.includes('\nTHE POSITIONS. Every line'); // with an empty Dashboard the page lists no positions, and still asks for the strongest and the weakest point
    if (first) return { dashboard_acknowledgment: acknowledge(cp, seat, whole), statement: statement(cp, seat, whole) };
    const nums = new Set([...ask.matchAll(/^Line (\d+)\b/gm)].map(m => +m[1])); const wantsStatement = /(STRONGEST|WEAKEST)/.test(ask.split('RETURN')[0]);
    const v = violationAnswers(cp, ask);
    // `corrects V5`, `corrects P2`: the entry the judge gives again beside its answer to a statement of violation, with these fields and no others
    const again = (list: any[], to: (x: any) => any) => list.flatMap((x: any) => { const r = v.length ? pick(values.judges, seat, `corrects ${x.id}`, 'none') : undefined; return r ? [{ ...to(x), ...r }] : []; });
    const checks = again(cp.canonical_checklist?.pressed_verses || [], x => ({ id: x.id, side: x.side, verse: x.verse })), cols = again(cp.canonical_checklist?.collisions || [], x => ({ id: x.id, def_link: x.def_link ?? null, chal_link: x.chal_link ?? null, verse: x.verse }));
    return { ...(checks.length ? { answer_checks: checks } : {}), ...(cols.length ? { collisions: cols } : {}), ...(v.length ? { violation_answers: v } : {}), dashboard_acknowledgment: nums.size ? acknowledge(cp, seat, whole, nums) : [], statement: wantsStatement ? statement(cp, seat, whole) : [] };
  };

  const itemsAsked = (cp: any) => (cp.canonical_checklist ? cp : cp);
  const asCentral = (cp: any, page: string) => {
    const saved = values.judges; values.judges = { all: { ...(values.enforcer || {}) } };
    try { const s = sheet(itemsAsked(cp), 'enforcer', null, true, page); const { links, answer_checks, collisions, concede_answers } = s;
      return { concede_answers, items: [...links.map((x: any) => ({ ...x, kind: 'link', grade: x.status })), ...answer_checks.map((x: any) => ({ ...x, kind: 'answer_check' })), ...collisions.map((x: any) => ({ ...x, kind: 'collision' }))] };
    } finally { values.judges = saved; }
  };

  /** The 0 against 0 alarm asks the judge to look again at its whole sheet: `alarm P8` is a grade it then changes by itself. */
  /** `faulted V20`, `faulted P8`: fields the judge writes with a MISSES or a break of that item wherever it gives one, at Reconsideration and to Final Oversight too; never with another grade. */
  const saidOnFault = (seat: string, id: string, grade: string) => /^MISSES$|_LINK_BROKEN$/.test(grade) ? pick(values.judges, seat, `faulted ${id}`, 'none') || {} : {};
  /** Each item the page lists. Beside the Enforcer's grade: ACCEPT or HOLD, ACCEPT by default. An item that is the judge's own to grade again: `regrade P7`, the grade it had by default. */
  const reconsider = (cp: any, seat: string, ask: string) => {
    const heads = [...ask.matchAll(/^(?:\d+\. )?ITEM ([DCVP]\d+|CK) \([^\n]*YOUR GRADE = ([A-Z_0-9]+)(?: \| CENTRAL ENFORCER = ([A-Z_0-9]+))?/gm)].map(m => [m[1], m[2], m[3]]);
    const marks = [...ask.matchAll(/^- (V\d+) [^\n]*-- YOUR GRADE = ([A-Z_]+)$/gm)].map(m => [m[1], m[2], undefined]);
    const all = [...cp.canonical_checklist.collisions, ...cp.canonical_checklist.pressed_verses, ...cp.canonical_checklist.defender_links, ...cp.canonical_checklist.challenger_links];
    const listed = new Set([...heads, ...marks].map(x => x[0])); const own = /0 VS 0 ALARM/.test(ask) ? all.map((x: any) => [x.id, pick(values.judges, seat, `alarm ${x.id}`, 'alarm'), undefined]).filter(x => x[1] && !listed.has(x[0])) : [];
    return [...heads, ...marks, ...own].map(([id, mine, theirs]) => {
      const it = all.find((x: any) => x.id === id) || {}; const side = it.target_side || it.side || 'DEFENDER'; const ref = it.verse || refsIn(it.claim || '')[0] || A; const own = ownWords(cp, side, ref, true);
      const action = theirs ? pick(values.judges, seat, `reconsider ${id}`, 'reconsider') ?? 'ACCEPT' : undefined; const grade = theirs ? (action === 'ACCEPT' ? theirs : mine) : pick(values.judges, seat, `regrade ${id}`, 'regrade') ?? mine;
      const says = `${id} is graded ${grade} on ${ref}`;
      return { item_id: id, ...(action ? { action } : listed.has(id) ? {} : { action: 'ACCEPT' }), new_grade: grade, pressed_verse: quote(ref), quoted_answer: own.words, why_not_fit: `${ref} does not carry the words quoted.`, layers: layersFor(ref, [...(it.verses || []), ...refsIn(it.claim || '')], says), reason: `${opened(cp, seat, id, grade)}${says}. The answer reads "${own.words}"`, ...saidOnFault(seat, id, grade), ...(pick(values.judges, seat, `reconsidered ${id}`, 'none') || {}) }; // `reconsidered V20`: fields of this one reply, `shown` say
    });
  };
  const oversight = (cp: any, seat: string, req: any) => {
    const ask = lastAsk(req), whole = textOf(req); let items: any[] = [];
    const at = whole.lastIndexOf('FINAL ITEMS FOR OVERSIGHT REVIEW:\n['); if (at >= 0) { const s = whole.slice(at + 34); try { items = JSON.parse(s.slice(0, s.indexOf('\n]') + 2)); } catch { /* the page's list cannot be read: no decision is given, and the engine says so */ } }
    const nums = new Set([...ask.matchAll(/^Line (\d+)\b/gm)].map(m => +m[1]));
    const g = { all: values.oversight || {} };
    return { dashboard_acknowledgment: acknowledge(cp, seat, whole, nums.size ? nums : undefined), concede_answers: concededNow(cp).map((id: string) => ({ id, answer: pick(g, seat, `concede ${id}`, 'concede') ?? 'AGREE', lines: [], layers: layersFor(A, [B], `${id} is conceded`), statement: `${id} is conceded by the count of that side's own lines.` })), violation_reviews: [...whole.matchAll(/^VIOLATION (\d+)[:.]?\s*([a-z0-9]+)/gm)].map(m => ({ seat: m[2], num: +m[1], verdict: pick(g, seat, `violation ${m[2]} ${m[1]}`, 'violation') ?? 'NOT UPHELD', reason: 'The words quoted answer the rule from the record.' })),
      decisions: items.map(i => ({ seat: i.seat, item_id: i.item_id, verdict: pick(g, seat, `${i.seat} ${i.item_id}`, 'decision') ?? pick(g, seat, i.item_id, 'decision') ?? 'APPROVE', layers: i.layers, reason: `${i.item_id}: the grade rests on the rows its layers quote.` })) };
  };

  /** The Dashboard admin or the Enforcer on one lifted line. Values: `approvers` by seat or `all`: `answers`, SHOWN or NOT SHOWN. */
  const approver = (seat: string, req: any) => {
    const ask = lastAsk(req), text = textOf(req); const answer = pick(values.approvers || {}, seat, 'answer', 'answer') ?? 'SHOWN'; const refs = refsIn((ask.includes('ENTERED LINE') ? ask : text).split('EACH VERSE LAID')[0].split('ENTERED LINE').pop() || ''); const ref = refs.find(r => verse(r)) || A;
    const says = answer === 'SHOWN' ? 'The rows laid carry the ground given' : 'The rows laid do not carry the ground given'; const lay = layersFor(ref, refs.slice(1), says);
    return { taken_back: 'The step quoted; of it the words keep NOTHING.', fault: 'The entry says that the step is reached only by the answer in dispute.', affirms: 'The keystone affirms its answer; the line affirms its own words.', names: 'NO NAME JOINED', other: answer === 'SHOWN' ? 'STILL LEADS: the rows\' own words' : 'NO LONGER LEADS: they led to it only with the answer supposed', fact: 'as named', answer, needs: answer === 'SHOWN' ? 'NOTHING' : 'a row that states it', part: answer === 'SHOWN' ? 'NONE' : 'the step itself', layers: lay, statement: `${says}: ${lay.l1}` };
  };
  /** The items of an OVERRIDE of a concede by count: every counted line of that side, each with a ground copied from the rule on the page and two rows laid. */
  const lifted = (cp: any, page: string, id: string) => {
    const link = [...cp.canonical_checklist.defender_links, ...cp.canonical_checklist.challenger_links].find((l: any) => l.id === id); if (!link) return [];
    // A step taken back: the words of the page's own block, with the ground of `values.step_ground`, else NO WHOLE STEP.
    const block = page.split('LINK ENTERED CONCEDED: ITS OWN SIDE TOOK BACK A STEP OF IT\n').slice(1).find(b => b.startsWith(`ENTERED CONCEDED: LINK ${id}, by lines `));
    if (block) { const nums = /by lines ([\d, ]+)/.exec(block)![1].split(', ').map(Number); const rows = [...block.matchAll(/^(\[[CD]R\d\]) "([\s\S]*?)"\nTHE STEP WHERE IT WAS LAID \(WHOLE\): (\[[CD]R\d\]) "([\s\S]*?)"\nFirst reading:/gm)];
      return rows.map((m, i) => ({ num: nums[i], line: `${m[1]} ${m[2]}`, ground: values.step_ground || 'NO WHOLE STEP', shown: [{ row: m[3], words: m[4], link: 'The step as it was laid; the words keep a part of it.' }], layers: layersFor(refsIn(link.claim)[0] || A, [B], `line ${nums[i]} keeps the step in a smaller form`) })); }
    // A keystone conceded by its side's own lines: one item for each line the page enters. `values.keystone_ground`: ROWS (else ROW or LINE) where the entry names a fact,
    // NOT AGAINST (else NOT ITS OWN) where it names none. `values.lift_lines`: the only lines the judge answers; a line left out is not lifted.
    const own = page.split("KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE'S WORDS\n").slice(1).map(b => b.split('\n\n')[0]).filter(b => b.startsWith(`ENTERED CONCEDED: LINK ${id}, by lines `)).pop();
    if (own) { const nums = /by lines ([\d, ]+)/.exec(own)![1].split(', ').map(Number); const parts = own.split(/\n(?=\[[CD]R\d\] "[^\n]*\n(?:This line affirms|First reading:))/).slice(1);
      if (parts.length !== nums.length) throw new Error(`Keystone ${id}: the page enters ${nums.length} lines and shows ${parts.length}.`);
      const items = parts.map((b, i) => { const [, tag, words] = /^(\[[CD]R\d\]) "([^\n]*)"\n/.exec(b)!; const facts = [...(/takes for granted: ([^\n]*?)\. Two checks/.exec(b)?.[1] || '').matchAll(/"([^"]+)"/g)].map(m => m[1]);
        const refs = [...new Set([...b.matchAll(/^KJV(?: \[L1\])? verse \(added by code from the King James text\): (.+? \d+:\d+) "/gm)].map(m => m[1]))]; const row = (r: string) => ({ row: r, words: String(quote(r)).replace(/^[^"]*"|"$/g, ''), link: `${r} carries its part of the step from its own words.` });
        const said = { row: tag, words, link: 'These are the words of the line itself.' }; const ground = values.keystone_ground || (facts.length ? 'ROWS' : 'NOT AGAINST');
        return { num: nums[i], line: `${tag} ${words}`, fact: facts.length ? facts.join(' and ') : null, ground, shown: ground === 'ROWS' ? refs.slice(0, 2).map(row) : ground === 'ROW' ? refs.slice(0, 1).map(row) : [said], layers: layersFor(refs[0] || A, refs.slice(1), `line ${nums[i]} does not concede the keystone`) }; });
      return values.lift_lines ? items.filter(x => values.lift_lines.includes(x.num)) : items; }
    const rule = (/A step marked as inference that stands on at least two of the lower layers[^.]*?is not bad testimony for want of a verse that states it/.exec(page) || [])[0] || '';
    return positions(page).filter(p => p.side === link.side && p.kind === 'BAD TESTIMONY' && /counts [1-9]/.test(p.head)).map(p => { const ref = refsIn(link.claim)[0] || A, other = refsIn(link.claim)[1] || B; const row = (r: string) => ({ row: r, words: String(quote(r)).replace(/^[^"]*"|"$/g, ''), link: `${r} carries the step from its own words.` });
      return { num: p.num, line: bare(p.head.split(' | ')[0]), fact: null, ground: rule, shown: [row(ref), row(other)].filter(x => x.words && x.words !== x.row), layers: layersFor(ref, [other], `line ${p.num} stands on two rows`) }; });
  };
  /** One reply to one request. `null` means: this simulator has no responder for that stage yet. */
  const respond = (cp: any, req: any): any | null => {
    const st = String(req.stage), seat = String(req.seat);
    fallBack(cp);
    const part = /_PART(\d+)/.exec(st);
    if (/^ACCEPT_\w*POSTURE/.test(st) || (/_OVERRIDE_CHECK/.test(st) && /I ACCEPT THIS [A-Z ]*POSTURE AND WILL BE HELD TO IT\.\s*$/.test(lastAsk(req)))) {
      const text = textOf(req); const line = (/I ACCEPT THIS [A-Z ]*POSTURE AND WILL BE HELD TO IT\./.exec(text) || ['I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.'])[0];
      const heads = [...new Set([...text.matchAll(/^(?:#+ )?(Commitment [ER]?\d+\. [^\n]+)$/gm)].map(m => m[1].trim()))];
      return `${heads.map(h => `${h}\nI will keep this commitment in every line I write, for both sides alike, and show it by the words of the record.`).join('\n\n')}\n\n${line}`;
    }
    if (/^PANEL_JUDGING$|^PANEL_CALL1_SENDBACK|^PANEL_V2_VIOLATION_REPLY|^PANEL_LAYERS_SECOND_CALL1/.test(st)) return call1(cp, seat, req);
    if (/_OVERRIDE_CHECK/.test(st)) return approver(seat, req);
    if (/^RESERVE_JUDGING|^ALTERNATE_PASS_/.test(st) && !/CALL2|STEP2/.test(st) && lastAsk(req).includes('\nTHE POSITIONS. Every line') && !/"links":\[\{/.test(lastAsk(req))) return call1(cp, seat, req);
    if (/^PANEL_JUDGING_CALL2|^PANEL_LAYERS_SECOND_(?:CALL2|JUDGING|PARSE_RETRY|STEP2_RETRY)|^PANEL_UNFINISHED_SHEET|^PANEL_CURING_(?:FIRST_READABLE_)?STEP2_RETRY|^RESERVE_JUDGING|^ALTERNATE_PASS_/.test(st)) {
      const parts = part ? engine.parts.planSheetParts(cp.canonical_checklist, false) : null; const p = part ? parts[+part[1] - 1] : null;
      const full = sheet(cp, seat, p ? new Set(p.items.map((i: any) => i.id)) : null, !p || +part![1] === parts.length, textOf(req)); const out = values.judges?.[seat]?.leave_out ?? values.judges?.all?.leave_out;
      if (out && /^(PANEL|RESERVE)_JUDGING/.test(st)) for (const k of ['links', 'answer_checks', 'collisions']) if ((full as any)[k]) (full as any)[k] = (full as any)[k].filter((x: any) => !out.includes(x.id)); // `leave_out`: items the judge forgets on its sheet; it gives them when it is asked again
      return full;
    }
    if (/^WAVE_BJ_CENTRAL_ENFORCER/.test(st)) return asCentral(cp, textOf(req));
    if (/^WAVE_BJ_RECONSIDERATION_OWN_SENDBACK/.test(st)) { const ids = new Set([...lastAsk(req).matchAll(/^\d+\. (?:[A-Z][A-Z ]* )?([DCVP]\d+|CK)\b/gm)].map(m => m[1])); const saved = values.judges; const kept = Object.fromEntries([...ids].map(id => [id, pick(saved, seat, `alarm ${id}`, 'alarm')]).filter(x => x[1])); // a grade it changed at the alarm, it keeps when asked again
      values.judges = { ...(saved || {}), [seat]: { ...(saved?.[seat] || {}), ...(pick(saved, seat, 'grounds_when_asked', 'none') === 'OPEN' ? { ...Object.fromEntries([...ids].map(id => [id, pick({ all: values.enforcer }, seat, id, 'none')]).filter(x => x[1])), grounds: 'OPEN' } : {}), ...kept } }; try { const again: any = sheet(cp, seat, ids, true, textOf(req)); // `returned V20`: on this return the judge gives the item's grade and these fields alone, only what was asked for
        again.answer_checks = again.answer_checks.map((a: any) => { const r = pick(saved, seat, `returned ${a.id}`, 'none'); return r ? { id: a.id, side: a.side, verse: a.verse, grade: a.grade, ...r } : a; });
        again.collisions = again.collisions.map((c: any) => { const r = pick(saved, seat, `returned ${c.id}`, 'none'); return r ? { id: c.id, def_link: c.def_link, chal_link: c.chal_link, verse: c.verse, grade: c.grade, ...r } : c; }); return again; } finally { values.judges = saved; } }
    // `whole_sheet: YES`: at Reconsideration the judge sends its whole sheet again in place of the replies; `reconsidered V20` lays its fields on that entry alone
    if (/^WAVE_BJ_RECONSIDERATION/.test(st) && pick(values.judges, seat, 'whole_sheet', 'none') === 'YES') { const s: any = sheet(cp, seat, null, true, textOf(req)); for (const k of ['links', 'answer_checks', 'collisions']) s[k] = s[k].map((x: any) => ({ ...x, ...(pick(values.judges, seat, `reconsidered ${x.id}`, 'none') || {}) })); return s; }
    if (/^WAVE_BJ_RECONSIDERATION/.test(st)) return { replies: reconsider(cp, seat, lastAsk(req)), result_statement: 'The result follows from the grades above, link by link: each stands on the rows its layers quote.' };
    if (/^WAVE_BJ_OVERSIGHT_FINAL/.test(st)) return oversight(cp, seat, req);
    if (/^PANEL_P6_AUDIT/.test(st)) { const lay = (says: string) => layersFor(A, [B], says); return { items: ['DEFENDER', 'CHALLENGER'].flatMap(side => ['STRONGEST', 'WEAKEST'].map(point => ({ side, point, layers: lay(`the judge's ${point.toLowerCase()} line of the ${side} keeps the commitments`), named: 'NO', void_ground: 'NO', none_unanswered: 'NO', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }))), unequal_layers: lay('both sides are held to one test'), outside_layers: lay('nothing is brought from outside the record'), taken_as_given_layers: lay('no line is taken as given'), unequal: 'NO', nearer_line: null, outside: 'NO', outside_quote: null, taken_as_given: 'NO', taken_quote: null, violations: [] }; }
    if (/^PANEL_APPROVED_GROUND/.test(st)) { // an OVERRIDE of another judge was approved: `approved C4`, AGREE (the concede is kept) or OVERRIDE
      const ids = concededNow(cp), page = textOf(req); const over = ids.filter(id => pick(values.judges, seat, `approved ${id}`, 'approved') === 'OVERRIDE');
      return { concede_answers: ids.map(id => ({ id, answer: over.includes(id) ? 'OVERRIDE' : 'AGREE', ...(over.includes(id) ? { counts: lifted(cp, page, id) } : {}), lines: [], layers: layersFor(A, [B], over.includes(id) ? `${id} is not conceded` : `${id} stays conceded`), statement: `The answer on ${id} was given with the approved ground in view.` })),
        links: over.length ? sheet(cp, seat, new Set(over), false).links.map((l: any) => ({ ...l, status: l.status === 'CONCEDED' ? 'STANDS' : l.status })) : [], result_statement: 'The result follows from the grades given, link by link.' };
    }
    if (/^PANEL_LAYERS_(SECOND_LAYERS_)?SENDBACK/.test(st)) { // what the page names as missing on each line is what the judge gives: layers, a statement, or both
      const ask = lastAsk(req); const lines = [...ask.matchAll(/^\d+\. (\w+)(?: \(([A-Z]+)([^)]*)\))?(?: \[grade: (\w+)\])?: (missing [^\n]*)$/gm)].map(m => ({ id: m[1], side: m[2], ref: refsIn(m[3] || '')[0], grade: m[4], missing: m[5] }));
      const ids = lines.length ? lines : [...ask.matchAll(/\b([DCVP]\d+|CK)\b/g)].map(m => m[1]).filter((x, i, a) => a.indexOf(x) === i).map(id => ({ id, side: '', ref: undefined, grade: undefined, missing: 'layers' }));
      const say = (l: any): string => { if (/^V\d/.test(l.id) && l.ref) { const w = ownWords(cp, l.side, l.ref, true, true).words; if (l.grade === 'MEETS' && w) return `It meets the press at ${l.ref}, for it says "${w}"`; } return `${l.id} is ${l.grade ?? 'graded so'}, for ${quote(l.ref || A)}, and the rows laid beside it lead to that.`; };
      return { items: ids.map((l: any) => { const test = pick(values.judges, seat, `test ${l.id}`, 'test'); if (test) return { id: l.id, statement: test };
        const struckLink = l.grade === 'UNFOOTED_L4' && struck(seat, l.id, 'UNFOOTED_L4'); // a circular strike without its TEST stays without it: see circular_test_never_shown
        return { id: l.id, ...(/`layers`|`links`|^layers/.test(l.missing) || !/statement/.test(l.missing) || struckLink ? { layers: layersFor(l.ref || A, [B], `${l.id} is graded`) } : {}), ...(/statement/.test(l.missing) && !struckLink ? { statement: say(l) } : {}) }; }), result_statement: 'The result follows from the grades above, link by link.' };
    }
    if (/^PANEL_OVERSIGHT_ANSWERS/.test(st)) return { oversight_answers: [...lastAsk(req).matchAll(/^ITEM ([DCVP]\d+|CK) \([^\n]*YOUR GRADE: ([A-Z_0-9]+)/gm)].map(m => { // `after oversight V8`: the grade the judge gives when Final Oversight finds against it; left out, it keeps its own
      const grade = pick(values.judges, seat, `after oversight ${m[1]}`, 'afteroversight') ?? m[2]; const side = cp.canonical_checklist?.pressed_verses?.find((v: any) => v.id === m[1])?.side ?? (m[1][0] === 'C' ? 'CHALLENGER' : 'DEFENDER'); const own = ownWords(cp, side, A, true);
      return { item_id: m[1], answer: grade === m[2] ? 'KEPT' : 'CORRECTED', grade, pressed_verse: quote(A), quoted_answer: own.words, why_not_fit: null, words: `${m[1]} is graded ${grade} on the rows laid: ${quote(A)}`, layers: layersFor(A, [B], `${m[1]} is graded ${grade}`), ...saidOnFault(seat, m[1], grade), ...(pick(values.judges, seat, `overseen ${m[1]}`, 'none') || {}) }; }) }; // `overseen V5`: fields of this one answer to Final Oversight
    if (/^PANEL_EXIT_INTERVIEW/.test(st)) return 'A made reply. It changes nothing: the verdict is stored.';
    return debaters.respond(cp, req) ?? admins.respond(cp, req);
  };
  const debaters = makeDebaters(engine, data, values);
  const admins = makeAdmins({ layersFor, quote, verse, refsIn, pick, roundsOf, lastAsk, textOf, wholeLine, values });
  return { respond };
}
