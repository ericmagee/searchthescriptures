// A build names its seat. This plays the kept set on the old and the new version and fails if anything of the OTHER seat moved: a link, a check, a grade of a collision, a count, a standing, an entry of the Dashboard or of an enforcer, or a sentence of a page.
// Usage: node --experimental-strip-types debate_simulator/seats.mts <old commit> <new commit> DEFENDER|CHALLENGER [name part] [--have] [--both]
//   --have: a run that is there is read again if nothing it was played from has changed since.   --both: the new version holds the rule for both seats, so a rule file that differs between them, or has no pair, fails; lines of shared files stand under LOOK.
// What speaks of neither seat, or of both, fails where nothing of the named seat moved. Where something did, it is printed under LOOK, each sentence once, and a person reads it.
// Ends 0 on PASS, 1 on FAIL, 2 where no situation reached the build.
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { copiesDiffer, engineDir, SIM_ROOT } from './lib/engine.mts';

type Any = any;
const args = process.argv.slice(2); const flag = (n: string) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0; };
const HAVE = flag('--have'), BOTH = flag('--both'), READ = flag('--only-read');
const [old, now, seatArg, part] = args; const SEAT = String(seatArg || '').toUpperCase();
if (!['DEFENDER', 'CHALLENGER'].includes(SEAT)) throw new Error('Name the seat this build is for: DEFENDER or CHALLENGER.');
const OTHER = SEAT === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
const dirs = [old, now].map(c => engineDir(c)); const shas = dirs.map(d => d.sha.slice(0, 9));
const names = readdirSync(join(SIM_ROOT, 'situations')).filter(f => f.endsWith('.json') && (!part || f.includes(part)))
  .map(f => ({ f, s: JSON.parse(readFileSync(join(SIM_ROOT, 'situations', f), 'utf8')) })).filter(x => !x.s.models?.length && !/^live_replies/.test(x.s.name));

// ---- the plays
const RUNS = process.env.SEATS_RUNS || join(SIM_ROOT, 'runs'); // seats_check.mts lays doctored runs elsewhere
const folder = (name: string, c: string) => join(RUNS, `${name}__${c}`);
const played = [join(SIM_ROOT, 'sim.mts'), ...['lib', 'material'].flatMap(d => readdirSync(join(SIM_ROOT, d), { recursive: true }).map(f => join(SIM_ROOT, d, String(f))))].filter(f => existsSync(f) && statSync(f).isFile()).sort();
const of = (files: string[]) => files.reduce((h, f) => h.update(f).update(readFileSync(f)), createHash('md5')).digest('hex'); const common = of(played);
const newest = Math.max(...played.map(f => statSync(f).ctimeMs));
const keyOf = (f: string) => `${common} ${of([join(SIM_ROOT, 'situations', f)])}`;
const fresh = (f: string, d: string) => { const st = join(d, 'state.json'), k = join(d, 'seats.key'); if (!existsSync(st) || (existsSync(join(d, 'pages')) && statSync(join(d, 'pages')).mtimeMs > statSync(st).mtimeMs + 2000)) return false; /* pages newer than the record: a play that was stopped */ if (existsSync(k)) return readFileSync(k, 'utf8') === keyOf(f); return statSync(st).mtimeMs > Math.max(newest, statSync(join(SIM_ROOT, 'situations', f)).ctimeMs); };
const why = new Map<string, string>();
const jobs = names.flatMap(x => shas.map(c => [x.f, x.s.name, c])).filter(([f, n, c]) => READ ? false : !HAVE || !fresh(f, folder(n, c)));
await Promise.all([0, 1].map(async () => { for (let j; (j = jobs.shift());) { const [f, n, c] = j, d = folder(n, c); rmSync(join(d, 'state.json'), { force: true });
  await new Promise<void>(ok => execFile(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'sim.mts'), join(SIM_ROOT, 'situations', f), '--engine', c, '--quiet'], { maxBuffer: 1 << 28 }, (e, _o, err) => { if (e) why.set(`${n} ${c}`, `${e.signal ? `stopped by ${e.signal}` : `ended ${e.code}`} ${String(err).trim().split('\n').slice(-3).join(' ').slice(0, 300)}`); else if (existsSync(join(d, 'state.json'))) writeFileSync(join(d, 'seats.key'), keyOf(f)); ok(); })); } }));

// ---- whose it is
const NOUN = "KEYSTONE|LINKS?|CHAIN|PREMISES?|ANSWERS?|STANDING|ONE LINK|COLLAPSED|SELF-SUPPORTED|UNBROKEN";
/** The seat whose link, keystone, chain, premise, answer or standing a sentence speaks of. */
const OF: Record<string, RegExp> = {
  DEFENDER: new RegExp(`\\bDEFENDER_LINK_BROKEN\\b|\\bDEF(?:ENDER|ENSE)?(?:'s)?\\s+(?:${NOUN})|\\bD(?:\\d+|K)\\b`, 'i'),
  CHALLENGER: new RegExp(`\\bCHALLENGER_LINK_BROKEN\\b|\\bCHAL(?:LENGER|LENGE)?(?:'s)?\\s+(?:${NOUN})|\\bC(?:\\d+|K)\\b`, 'i'),
};
/** Where no such word stands: the one seat it names at all. The bare words "defense" and "challenge" name neither: both are common words, so they stand under LOOK alike. */
const NAMES: Record<string, RegExp> = { DEFENDER: /\bdef(?:ender)?\b|\bdefender[_']|\bdef_/i, CHALLENGER: /\bchal(?:lenger)?\b|\bchallenger[_']|\bchal_/i };
/** A line of a reply form holds an example id ("D1") and <places to fill>. It is the form of both seats. */
const FORM = /"[a-z_0-9]+"\s*:\s*"?[^"]*<|<[^>]+>"|"[a-z_0-9]+"\s*:\s*"\.\.\."/i;
/** The mark on a piece cut out of a sentence that speaks of both sides and names something of each. The same words standing alone carry no mark. */
const SHARED = '\u2063'; const SIDES = /\bboth (?:sides|seats)\b|\beither side\b/i;
function whose(l: string): string {
  if (l.includes(SHARED)) return 'BOTH';
  if (/^"[a-z_0-9]+"\s*:$/.test(l)) return 'NONE'; // the name of a field alone, its value on the next line
  if (/^STANDS and 0 DEFENDER LINK BROKEN collisions resolves to /.test(l)) return 'BOTH'; // the page's rule on 0 against 0, printed where BOTH chains are unbroken: it comes and goes with the count of either seat
  const t = FORM.test(l) ? l.replace(/"(?:id|link|premise)"\s*:\s*"[CD](?:\d+|K)"/g, '') : l;
  // Words on a link of the named seat that also name the other seat say something of both: "On Defender link D1, Challenger fails".
  if (OF[SEAT].test(t) && !OF[OTHER].test(t) && NAMES[OTHER].test(t)) return 'BOTH';
  for (const R of [OF, NAMES]) { const d = R.DEFENDER.test(t), c = R.CHALLENGER.test(t); if (d && c) return 'BOTH'; if (d || c) return d ? 'DEFENDER' : 'CHALLENGER'; }
  return 'NONE';
}

// ---- what a run holds
// The page a model was sent and its reply are read from the pages; in the record they are left out (TIMES).
const CLOCK = /^(?:\d+h )?(?:\d+m ?)?(?:\d+s)? ?\|$|^\*\*Run ?time:?\*\*|\b\d{1,2}:\d\d(?::\d\d)?\b.*\b(?:CST|CDT|UTC)\b|^\$[\d.]+ across \d+ call|^[*_\s-]*Generated\b.{0,60}$/i;
const TIMES = /^(?:at|run_token|created_at|completed_at|started_at|ended_at|updated_at|.*_(?:ms|hash|seconds|secs)|seconds|duration|usage|cost.*|.*tokens|attempts|config|prompt_sent.*|full_reply|raw_text|raw_response)$/;
const PIECE = /(?<=[.;:])\s+(?!b=\d)| \| |\s(?:\/|vs)\s(?=(?:DEF|CHAL)\b)|(?<=\b[a-z]+=[^\s)]*\))\s+/i;
/** Items and quoted blocks of a page are numbered through for both seats: the number itself says nothing of either. */
const cut = (t: string) => t.replace(/\\n/g, '\n').replace(/^\d+\. (?=ITEM [VPDC])/gm, '').replace(/\bBLOCK \d+(?=, )/g, 'BLOCK').replace(/\bBROKEN LINES (\w+ LINK BROKEN), (\w+ LINK BROKEN);/g, 'BROKEN LINES $1; BROKEN LINES $2;').replace(/\b\d+ ?ms\b/g, "ms").split(/\n|(?<=\.)\s+(?!b=\d)/).flatMap(whole => { const ps = whole.split(PIECE).map(x => x.replace(/^[|\s]+/, '').trim()).filter(x => x && !CLOCK.test(x)); return ps.length > 1 && SIDES.test(whole) && OF.DEFENDER.test(whole) && OF.CHALLENGER.test(whole) ? ps.map(p => SHARED + p) : ps; });
const plain = (v: Any): Any => typeof v === 'string' ? v.replace(/\b\d+ ?ms\b/g, 'ms') : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !TIMES.test(k)).sort(([a], [b]) => a < b ? -1 : 1).map(([k, x]) => [k, plain(x)])) : v;
const KEY = { DEFENDER: ['def', 'defense', 'conceded_links'], CHALLENGER: ['chal', 'challenge', 'challenger_conceded_links'] } as Record<string, string[]>;
/** A grade that breaks a link says whose link it is, before any list of targets does. */
const brokenSide = (x: Any): string => /^(DEFENDER|CHALLENGER)_LINK_BROKEN$/.exec(String(x?.new_grade || x?.grade || ''))?.[1] ?? '';
/** Every judge's sheet, of one seat. A keystone that was challenged and not broken is called HELD on the winning side only: that one word follows the result, so it is set equal where the result moved. */
function sheets(state: Any, seat: string, moved: (judge: string) => boolean): Record<string, unknown> {
  const out: Record<string, unknown> = {}; const [k, st, con] = KEY[seat]; const target = new Map((state.canonical_checklist?.collisions || []).map((x: Any) => [x.id, x.target_side]));
  const targetOf = (x: Any): string => brokenSide(x) || (target.get(x.id) ?? x.target_side ?? (/_LINK_/.test(x.grade) ? String(x.grade).split('_LINK_')[0] : x.def_link && !x.chal_link ? 'DEFENDER' : x.chal_link && !x.def_link ? 'CHALLENGER' : 'NOT SAID'));
  for (const [seated, j] of [['', state.panel_judgments], ['alternate 1, ', state.alt1_judgments], ['alternate 2, ', state.alt2_judgments], ['alternate 3, ', state.alt3_judgments]].flatMap(([w, js]: Any) => (js || []).map((x: Any) => [w, x]))) {
    const o = j.derived_outcome || {}, l = j.verdict_ledger || {}, put = (what: string, v: unknown) => { out[`${seated}${j.seat} ${what}`] = v ?? null; };
    const ks = seat === 'DEFENDER' ? o.keystone_status : o.chal_keystone_status;
    const held = (v: unknown) => moved(j.seat) && v !== undefined ? JSON.parse(JSON.stringify(v).replace(/"HELD"/g, '"challenged, not broken"')) : v;
    put('standing', o[`${st}_standing`]); put('failed links by ground', o[`${k}_breakdown`]); for (const [f, v] of Object.entries(o[`${k}_links_summary`] || {})) put(`links, ${f}`, f === 'keystone_status' ? held(v) : v); put('conceded links', o[con]); put('chain failed', o[`${k}_chain_failed`]);
    put('keystone', held(ks));
    for (const x of l.links || []) if (x.side === seat) { put(`link ${x.id}`, x.status); put(`link ${x.id}, whole`, plain(x)); };
    for (const x of l.answer_checks || []) if (x.side === seat) { put(`check ${x.id}`, x.grade); put(`check ${x.id}, whole`, plain(x)); };
    for (const x of l.collisions || []) if ([seat, 'NOT SAID'].includes(targetOf(x))) { put(`collision ${x.id}`, x.grade); put(`collision ${x.id}, whole`, plain(x)); };
  }
  return out;
}
const WALK = ['canonical_checklist', 'bad_testimony_dashboard', 'central_enforcer_ref', 'enforcer_log', 'mid_debate_grants', 'grants_lists', 'close_enforcer', 'close_enforcer_partial', 'enforcers_partial', 'assume_check', 'frozen_keystones', 'keystone_checks', 'keystone_lines', 'final_oversight', 'reconsideration', 'rounds', 'factual_appeal_results', 'judge_contradiction_confirmed', 'sendback_summary', 'posture_exchanges', 'enforcer_posture_exchanges', 'reader_posture_exchanges', 'debater_posture_exchanges'];
/** An entry of the log on items of one seat, and the piece that names those items: in the other version the same items may stand in an entry on both seats. */
const TWIN = new Map<string, string>();
/** The Dashboard and the enforcers: each entry is one piece, under the seat that it names itself; a piece of free text is read by its sentences. */
function pieces(state: Any): Map<string, string> {
  const out = new Map<string, string>(); const add = (who: string, p: string) => { let k = p, i = 1; while (out.has(k)) k = `${p} (${++i})`; out.set(k, who); };
  const side = (v: Any): string => { if (brokenSide(v)) return brokenSide(v); for (const k of ['target_side', 'side', 'link_side', 'conceding_side', 'seat_role', 'seat']) { const s = String(v[k] ?? '').toUpperCase(); if (s === 'DEFENDER' || s === 'CHALLENGER') return s; } const id = /^([DC])(?:\d+|K)$/.exec(String(v.id ?? v.link ?? v.link_id ?? v.item_id ?? '')); return id ? (id[1] === 'D' ? 'DEFENDER' : 'CHALLENGER') : listed.get(String(v.id ?? v.item_id ?? '')) ?? ''; }; // a press has its seat from the checklist, whatever its reason names
  const listed = new Map<string, string>([...(state.canonical_checklist?.pressed_verses || []).map((x: Any) => [x.id, x.side]), ...(state.canonical_checklist?.collisions || []).map((x: Any) => [x.id, x.target_side ?? (x.def_link && !x.chal_link ? 'DEFENDER' : x.chal_link && !x.def_link ? 'CHALLENGER' : '')])]);
  const seatOf = (id: string): string => (/^D/.test(id) ? 'DEFENDER' : /^C/.test(id) ? 'CHALLENGER' : listed.get(id) ?? '');
  const walk = (at: string, v: Any, who: string) => {
    if (v === null || v === undefined) return;
    if (typeof v === 'string') { for (const l of cut(v)) add(who || whose(l), `${at}: ${l}`); return; }
    if (typeof v !== 'object') { add(who || whose(at.replace(/[._]/g, ' ')), `${at}: ${v}`); return; }
    if (Array.isArray(v)) { for (const x of v) walk(`${at}[]`, x, who); return; }
    // An entry of the log on several items of both seats: the entry is of both, and beside it stands which items of each seat it names.
    if (!who && v.rule && v.item) { const ids = [...new Set(`${v.item} ${v.cure_reason ?? ''}`.match(/\b(?:[VP]\d+|[DC](?:\d+|K))\b/g) ?? [])], of = (w: string) => ids.filter(i => seatOf(i) === w).sort(); if (of('DEFENDER').length && of('CHALLENGER').length) {
      add('BOTH', `${at}: ${JSON.stringify(v)}`); for (const w of ['DEFENDER', 'CHALLENGER']) add(w, `${at}: ${v.rule} ${v.seat ?? ''}, items of the ${w}: ${of(w).join(', ')}`); return; }
      for (const w of ['DEFENDER', 'CHALLENGER']) if (of(w).length === ids.length && ids.length) { const own = `${at}: ${JSON.stringify(v)}`, items = `${at}: ${v.rule} ${v.seat ?? ''}, items of the ${w}: ${of(w).join(', ')}`; add(w, own); add(w, items); TWIN.set(own, items); return; } }
    const s = side(v), whole = `${at}: ${JSON.stringify(v)}`; if (!who && (s || at.endsWith('[]'))) { add(s || whose(whole), whole); return; }
    for (const [k, x] of Object.entries(v)) walk(`${at}.${k}`, x, who || (k === 'DEFENDER' || k === 'CHALLENGER' ? k : ''));
  };
  for (const k of WALK) walk(k, plain(state[k]), ''); return out;
}
/** What was asked. The reply is left out here: what the engine took from it stands in the record, compared above. */
const pages = (d: string) => new Map(existsSync(join(d, 'pages')) ? readdirSync(join(d, 'pages')).sort().reduce((m: [string, string][], f) => { const k = f.slice(4, -4), i = m.filter(e => e[0].startsWith(k + '#')).length + 1; m.push([`${k}#${i}`, readFileSync(join(d, 'pages', f), 'utf8').split('\n\n===== REPLY\n')[0]]); return m; }, []) : []);
const replies = (d: string) => existsSync(join(d, 'pages')) ? readdirSync(join(d, 'pages')).map(f => readFileSync(join(d, 'pages', f), 'utf8').split('\n\n===== REPLY\n')[1] ?? '') : [];
const tally = (ls: string[]) => ls.reduce((m, l) => m.set(l, (m.get(l) ?? 0) + 1), new Map<string, number>());
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** The page of a debate names the winner. A sentence that is the same once the winner's name and the word HELD are set aside follows from the result. */
const WINNER = /^[-*\s]*(?:(?:result|outcome):?[*\s]*)?(?:(?:the )?(?:defender|challenger) (?:wins|prevails)|underdetermined)\b[^a-z]*$/i;
const noResult = (l: string) => WINNER.test(l) ? 'WINNER' : l.replace(/\b(?:the )?(?:DEFENDER|CHALLENGER)\b(?=[^.;]{0,40}\b(?:wins?|prevails?|panel win)\b)/gi, 'WINNER').replace(/KEYSTONE (?:HELD|NOT BROKEN|CHALLENGED, NOT BROKEN)/gi, 'KEYSTONE').replace(/\bWINNER (?:WINS?|PREVAILS?|PANEL WIN)\b|\bUNDERDETERMINED\b/gi, 'THE RESULT');

// ---- the comparison, in three parts at the same time: each part reads its own situations and hands back what it found
const SLICE = process.env.SEATS_SLICE;
if (!SLICE && names.length > 6) {
  const N = 2, partsAt = mkdtempSync(join(tmpdir(), 'seats-parts-')); process.on('exit', () => rmSync(partsAt, { recursive: true, force: true })); const got = await Promise.all(Array.from({ length: N }, (_, i) => new Promise<Any>((ok, no) => execFile(process.execPath, ['--experimental-strip-types', '--no-warnings', '--max-old-space-size=1300', process.argv[1], old, now, SEAT, ...(part ? [part] : []), '--only-read'], { maxBuffer: 1 << 28, env: { ...process.env, SEATS_SLICE: `${i}/${N}`, SEATS_OUT: join(partsAt, String(i)), SEATS_WHY: JSON.stringify([...why]) } }, (e, o, err) => { const at = o.lastIndexOf('\nSLICE '); if (at < 0) no(new Error(`part ${i + 1} ended without a result: ${e?.signal ?? e?.code} ${err.slice(-300)}`)); else { console.log(o.slice(0, at).trim()); ok(JSON.parse(readFileSync(join(partsAt, String(i)), 'utf8'))); } }))));
  (globalThis as Any).seatsParts = got;
}
const PART = SLICE ? SLICE.split('/').map(Number) : null; for (const [k, v] of JSON.parse(process.env.SEATS_WHY || '[]')) why.set(k, v);
const mineHere = (globalThis as Any).seatsParts ? [] : names.filter((_, i) => !PART || i % PART[1] === PART[0]);
let bad = 0, own = 0, asked = 0, still = 0; const failed = new Set<string>(); const said = new Set<string>(), look = new Map<string, number>();
for (const { s } of mineHere) {
  const [A, B] = shas.map(c => folder(s.name, c)); const states = [A, B].map(d => { try { return JSON.parse(readFileSync(join(d, 'state.json'), 'utf8')); } catch { return null; } });
  if (!states[0] || !states[1]) { const c = !states[0] ? shas[0] : shas[1]; failed.add(s.name); bad++; console.log(`FAIL     ${s.name}: NOT PLAYED on ${c}: ${why.get(`${s.name} ${c}`) ?? 'no state was written'}`); continue; }
  asked++; let again = 0; const lines: string[] = [], own0 = own; const fail = (l: string, key = l) => { bad++; failed.add(s.name); if (!said.has(key)) { said.add(key); lines.push(`   ${l.slice(0, 320)}`); } else again++; };
  const r = states.map(x => `${x.score_result?.outcome ?? 'NONE'} ${x.score_result?.panel_split ?? ''}`.trim()), resultMoved = r[0] !== r[1];
  const word = (x: Any, seat: string): string => (x.panel_judgments || []).filter((j: Any) => j.seat === seat).map((j: Any) => j.derived_outcome?.result_word).join(); // one judge's result may move and the panel's stay
  const judgeMoved = (seat: string): boolean => word(states[0], seat) !== word(states[1], seat), anyMoved = resultMoved || (states[0].panel_judgments || []).some((j: Any) => judgeMoved(j.seat));
  for (const seat of [OTHER, SEAT]) { const [a, b] = states.map(x => sheets(x, seat, j => resultMoved || judgeMoved(j)));
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (!same(a[k], b[k])) { if (seat === SEAT) own++; else fail(`${OTHER} MOVED: ${k}: ${JSON.stringify(a[k] ?? null)} -> ${JSON.stringify(b[k] ?? null)}`); } }
  const loose: [string, string][] = []; // An exit interview is asked of a judge after the result and speaks of it.
  const last = resultMoved ? states.map(x => JSON.stringify(x.bad_testimony_dashboard?.student_report?.exit_interviews ?? '')).join('\n') : '';
  const settle = (who: string, sign: string, where: string, l: string) => { if (last && (l.includes('.exit_interviews.') || (!OF[OTHER].test(l) && last.includes(JSON.stringify(l).slice(1, -1))))) who = 'BOTH'; if (who === SEAT) own++; else if (who === OTHER) fail(`${OTHER} CHANGED, ${where}: ${sign} ${l}`, `${sign} ${l}`); else loose.push([`${sign} ${l}`, where]); };
  const [xa, xb] = states.map(pieces); const joined = (p: string, there: Map<string, string>) => TWIN.has(p) && there.has(TWIN.get(p)!) && ![...TWIN].some(([k, t]) => t === TWIN.get(p) && there.has(k)); for (const [p, w] of xa) if (!xb.has(p)) settle(joined(p, xb) ? 'BOTH' : w, '-', 'the record', p); for (const [p, w] of xb) if (!xa.has(p)) settle(joined(p, xa) ? 'BOTH' : w, '+', 'the record', p);
  // A page that one version alone has: a line of a judge's sheet, of the record or of a model's own reply on it is a copy, for what the engine took from it is compared above; a sentence on the other seat that another page holds already is counted under LOOK; the page that asks a judge after the result names that judge's vote.
  const sheetText = states.map(x => JSON.stringify([(x.panel_judgments || []).map((j: Any) => j.verdict_ledger), ...WALK.filter(k => k !== 'rounds').map(k => x[k])])).join('\n').replace(/\\/g, '') + [A, B].flatMap(replies).join('\n').replace(/\\/g, '').replace(/"\s*:\s*/g, '":'), votes = !same(...states.map(x => (x.panel_judgments || []).map((j: Any) => [j.seat, j.framework_verdict])) as [unknown, unknown]);
  const bare = (t: string) => t.replace(/\\/g, '').replace(/"\s*:\s*/g, '":'); const copied = (l: string) => { const t = bare(l.replace(/^[\s-]+|[,\s]+$/g, '')), w = t.replace(/^"+|"+$/g, ''); return t.length > 5 && (sheetText.includes(t) || (w.length > 12 && sheetText.includes(w))); };
  const spoken = bare(states.map(x => Object.values(x.rounds || {}).join('\n')).join('\n'));
  // The alarm on "0 vs 0" follows from the count of either seat. Where it comes or goes and the Central Enforcer had graded a miss of the named seat, that seat had moved before the last grade took it back.
  const [ga, gb] = states.map(x => (x.enforcer_log || []).some((e: Any) => /^RULING-176-ALARM$/.test(String(e.item)))); if (ga !== gb && states.some(x => (x.central_enforcer_ref?.items || []).some((i: Any) => /^(?:MISSES|UNANSWERED)$/.test(i.grade) && (i.side ?? (x.canonical_checklist?.pressed_verses || []).find((p: Any) => p.id === i.id)?.side) === SEAT))) { own++; console.log(`NOTE     ${s.name}: the alarm on 0 vs 0 ${ga ? 'went' : 'came'}, for a miss of the ${SEAT} before the last grade`); }
  const [pa, pb] = [A, B].map(pages); const read = (d: string) => existsSync(join(d, 'transcript.md')) ? readFileSync(join(d, 'transcript.md'), 'utf8') : '';
  for (const [where, x, y] of [...[...new Set([...pa.keys(), ...pb.keys()])].map(k => [`page ${k}`, pa.get(k), pb.get(k)]), ['transcript', read(A), read(B)]] as [string, string | undefined, string | undefined][]) {
    if (x === y) continue;
    if (x === undefined || y === undefined) { settle(whose(where.replace(/_/g, ' ')), x === undefined ? '+' : '-', where, `the whole ${where}`); const known = new Set([...(x === undefined ? pa : pb).values()].flatMap(cut)); const again = [...new Set(cut((x ?? y)!))].filter(l => known.has(l) && whose(l) === OTHER && !copied(l)); if (again.length) settle('BOTH', x === undefined ? '+' : '-', where, `${where} holds ${again.length} sentences on the ${OTHER} that other pages hold too, first: ${again[0]}`); for (const l of new Set(cut((x ?? y)!))) if (!known.has(l)) settle(copied(l) || (votes && /_EXIT_INTERVIEW_/.test(where)) ? 'BOTH' : whose(l), x === undefined ? '+' : '-', where, l); continue; }
    const [xl, yl] = [cut(x), cut(y)], [xs, ys] = [xl, yl].map(tally); const gone = [...xs.keys()].filter(l => (ys.get(l) ?? 0) < xs.get(l)!), come = [...ys.keys()].filter(l => (xs.get(l) ?? 0) < ys.get(l)!);
    const order = [xl, yl].map(ls => ls.filter(l => xs.get(l) === ys.get(l) && whose(l) === OTHER)); if (!same(order[0], order[1])) { const at = order[0].findIndex((l, i) => l !== order[1][i]); fail(`${OTHER} CHANGED, ${where}: its sentences stand in another order, first at: ${order[0][at]}`); }
    const follow = (l: string, there: string[]) => anyMoved && (WINNER.test(l) || there.some(m => noResult(m) === noResult(l)));
    // A page that returns items prints, for each item, the words of the rounds and of the models on it. Where the page returns the same items and blocks of the other seat, such words came with an item of the named seat.
    const heads = [xl, yl].map(ls => ls.filter(l => /^(?:ITEM|BLOCK)\b/.test(l) && whose(l) === OTHER)), quotes = /RECONSIDERATION|OVERSIGHT/.test(where) && same(heads[0], heads[1]) && !same(...[xl, yl].map(ls => ls.filter(l => /^(?:ITEM|BLOCK)\b/.test(l))) as [unknown, unknown]);
    const quoted = (l: string) => quotes && !/^(?:ITEM|BLOCK)\b/.test(l) && (/^"[^"]*"\s*[:,]?$/.test(l) || copied(l) || spoken.includes(bare(l.replace(/^[\s-]+|[,\s]+$/g, ''))));
    for (const l of gone) settle(follow(l, come) || quoted(l) ? 'BOTH' : whose(l), '-', where, l); for (const l of come) settle(follow(l, gone) || quoted(l) ? 'BOTH' : whose(l), '+', where, l); }
  const moved = own > own0; if (!moved) still++;
  for (const [l, where] of loose) { if (moved) look.set(l, (look.get(l) ?? 0) + 1); else fail(`of both seats or of none, CHANGED, ${where}: ${l}`, l); }
  if (failed.has(s.name)) console.log(`FAIL     ${s.name}\n${lines.slice(0, 12).join('\n')}${lines.length > 12 ? `\n   and ${lines.length - 12} more` : ''}${again ? `\n   and ${again} already printed above` : ''}`); else if (resultMoved) console.log(`RESULT   ${s.name}: ${r[0]} -> ${r[1]}`);
}
if (PART) { writeFileSync(process.env.SEATS_OUT!, JSON.stringify({ bad, own, asked, still, failed: [...failed], look: [...look] })); console.log('\nSLICE ended'); process.exit(0); } // by a file: a pipe cuts a long line at the exit
for (const g of (globalThis as Any).seatsParts || []) { bad += g.bad; own += g.own; asked += g.asked; still += g.still; for (const f of g.failed) failed.add(f); for (const [l, n] of g.look) look.set(l, (look.get(l) ?? 0) + n); }
let lookFile = ''; const drift = copiesDiffer(dirs[1].sha); if (drift.length) { bad++; console.log(`FAIL     the copy that the site runs differs from the copy played here: ${drift.join(', ')}`); }
if (!still && !bad) console.log(`${part ? 'NOTE' : 'FAIL'}     every situation moved: there is none where each shared sentence must stand still${part ? '. Play the whole set too' : ''}`); if (!still && !bad && !part) bad++;
if (look.size) { const all = [...look].sort((a, b) => b[1] - a[1]).map(([l, n]) => `   ${n} x ${l}`); mkdirSync(RUNS, { recursive: true }); lookFile = join(RUNS, `look_${shas[0]}_${shas[1]}_${SEAT}.txt`); writeFileSync(lookFile, all.join('\n') + '\n');
  console.log(`\nLOOK: ${look.size} sentences or entries of both seats or of none, changed only where the ${SEAT} moved; whole in ${lookFile}`); for (const l of all.slice(0, 60)) console.log(l.slice(0, 250)); if (all.length > 60) console.log(`   ${all.length - 60} more stand in that file: read it to its end`); }

// ---- the rule itself, beside the rule of the other seat
const PAIRS: [string, string][] = [['DEFENDER', 'CHALLENGER'], ['Defender', 'Challenger'], ['defender', 'challenger'], ['defense', 'challenge'], ['Defense', 'Challenge'], ['DEFENSE', 'CHALLENGE'], ['def_', 'chal_'], ['DEF_', 'CHAL_'], ['def', 'chal'], ['Def', 'Chal']];
const turn = (t: string) => t.replace(/\bchal_keystone_status\b/g, 'keystone_status@C').replace(/\bkeystone_status\b(?!@)/g, 'chal_keystone_status').replace(/keystone_status@C/g, 'keystone_status')
  .replace(/DEFENDER|CHALLENGER|Defender|Challenger|defender|challenger|(?<![a-z])(?:defense|Defense|(?:challenge|Challenge)(?!d))|DEFENSE|CHALLENGE(?!D)|\b(?:def|chal|Def|Chal)(?=[A-Z])|\b(?:def|DEF|CHAL)_|\bchal_(?!keystone_status)|\b[DC]R(?=\d)|\b[DC](?=(?:\d+|K)\b)/g, w => { const p = PAIRS.find(x => x.includes(w)); return p ? p[p[0] === w ? 1 : 0] : (w[0] === 'D' ? 'C' : 'D') + w.slice(1); });
const git = (...a: string[]) => execFileSync('git', a, { cwd: join(SIM_ROOT, '..'), encoding: 'utf8', maxBuffer: 1 << 28 }); const show = (f: string) => { try { return git('show', `${dirs[1].sha}:${f}`); } catch { return ''; } };
const E = 'supabase/functions/debate-engine-ts/'; const all = git('ls-tree', '-r', '--name-only', dirs[1].sha, E).trim().split('\n').filter(f => /\.ts$/.test(f) && !/\/tests\//.test(f)); let apart = 0;
console.log('\nWHERE THE RULES OF THE TWO SEATS DIFFER');
const tmp = mkdtempSync(join(tmpdir(), 'seats-'));
for (const f of all.filter(f => /_(?:defender|challenger)\.ts$/.test(f))) { const pair = f.replace(/_(defender|challenger)\.ts$/, (_, w) => `_${w === 'defender' ? 'challenger' : 'defender'}.ts`), short = f.slice(E.length);
  if (!all.includes(pair)) { apart++; console.log(`   ${short}: its pair for the other seat is not in this version`); continue; } if (/_challenger\.ts$/.test(f)) continue;
  const [a, b] = [join(tmp, 'a'), join(tmp, 'b')]; writeFileSync(a, show(f)); writeFileSync(b, turn(show(pair))); const ran = spawnSync('diff', [a, b], { encoding: 'utf8' }); if (ran.error || ran.status === null || ran.status > 1) throw new Error(`diff did not run: ${ran.error ?? ran.stderr}`); const d = ran.stdout.split('\n').filter(l => /^[<>]/.test(l)); if (d.length) apart++;
  console.log(`   ${short} and its pair: ${d.length ? `${d.length} lines differ, or stand in another order` : 'the same rule, seat words apart'}`); for (const l of d) console.log(`      ${l[0] === '<' ? 'DEFENDER' : 'CHALLENGER, turned'}: ${l.slice(2).trim().slice(0, 200)}`); }
rmSync(tmp, { recursive: true, force: true });
// Shared files: each line this build adds that names one seat, and whose twin for the other seat is not in the file. A person reads these; they fail nothing, for a second commit may add its half to what the first one holds.
const diff = git('diff', '-U0', dirs[0].sha, dirs[1].sha, '--', E, 'vercel-dashboard/public', 'vercel-dashboard/lib', `:!${E}tests`); let file = ''; const one = new Map<string, string[]>(), lost = new Map<string, string[]>(); const squeeze = (t: string) => t.replace(/\s+/g, ' ').trim();
for (const l of diff.split('\n')) { if (l.startsWith('+++ b/')) { file = l.slice(6); continue; } if (!/^[+-](?!-- )/.test(l) || /_(?:defender|challenger)\.ts$/.test(file)) continue; const t = squeeze(l.slice(1)); if (l[0] === '-') { if (turn(t) !== t) lost.set(file, [...(lost.get(file) ?? []), t]); continue; } if (turn(t) !== t) one.set(file, [...(one.get(file) ?? []), t]); }
for (const [f, ls] of one) { const has = squeeze(show(f)); const alone = ls.filter(t => !has.includes(squeeze(turn(t)))); console.log(`   ${f.replace(E, '')}: ${ls.length} added lines name a seat; ${alone.length} have no twin for the other seat in the file`); for (const t of alone.slice(0, 20)) console.log(`      LOOK: ${t.slice(0, 200)}`); }
for (const [f, ls] of lost) { const old1 = squeeze(show(f)), alone = ls.filter(t => !ls.includes(squeeze(turn(t))) && !old1.includes(t)); if (alone.length) console.log(`   ${f.replace(E, '')}: ${alone.length} lines that name a seat are taken out, and not their twin`); for (const t of alone.slice(0, 20)) console.log(`      LOOK, taken out: ${t.slice(0, 200)}`); }
if (BOTH && apart) { bad++; console.log(`   FAIL: this version is said to hold the rule for both seats, and ${apart} places differ`); }

console.log(`\n${shas[0]} beside ${shas[1]}, a build for the ${SEAT}: ${asked} of ${names.length} situations read; ${own} changes of the ${SEAT}; ${still} situations where nothing of the ${SEAT} moved; ${look.size} to LOOK at${lookFile ? `, all of them in ${lookFile}` : ''}; ${bad} of the ${OTHER}, of both or not played${failed.size ? `, in ${[...failed].join(', ')}` : ''}.\n${bad ? 'FAIL' : own ? 'PASS' : 'NOT EXERCISED: no situation reached the build, so nothing is shown'}`);
process.exitCode = bad ? 1 : own ? 0 : 2;
