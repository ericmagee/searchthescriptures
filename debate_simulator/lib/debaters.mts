// Offline debater responder for the Debate Simulator (commit 425793367).
// Handles either side (Defender or Challenger) across posture acceptance, rounds 1-4,
// send-back rounds (ROUND_*B, CLOSE_GRANT_RETRY), and question rounds (QR_*).
// Returns null strictly for all non-debater stages.
// Reads req.messages and lays every proof step strictly from data.verses and data.words.
// No model, no network.

const DEBATER_POSTURE_ACCEPT_LINE = 'I ACCEPT THIS DEBATER POSTURE AND WILL BE HELD TO IT.';

const REF_GLOBAL_RE =
  /(?<![A-Za-z0-9])((?:[1-3] )?[A-Z][A-Za-z]+(?: of [A-Z][a-z]+)? \d+:\d+)/g;

// Preference order used ONLY when a verse already exists in data.verses (never emitted if absent).
const PREFERRED_DEFAULT_REFS = [
  'Romans 1:3',
  'Acts 2:30',
  'Matthew 1:18',
  'Matthew 1:19',
  'Luke 1:34',
  'Luke 1:35',
  'Galatians 4:4',
  'Hebrews 7:14',
  'John 1:14',
  'Isaiah 7:14',
];

function parseRef(s: string): { book: string; chapter: number; verse: number; label: string } | null {
  const m = /(?<![A-Za-z0-9])((?:[1-3] )?[A-Z][A-Za-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+)/.exec(
    s || '',
  );
  if (!m) return null;
  const book = m[1] === 'Psalm' ? 'Psalms' : m[1];
  const chapter = Number(m[2]);
  const verse = Number(m[3]);
  return { book, chapter, verse, label: `${book} ${chapter}:${verse}` };
}

function normRefLabel(s: string): string | null {
  const p = parseRef(s);
  return p ? p.label : null;
}

function cleanVerseText(raw: unknown): string {
  return String(raw || '')
    .replace(/\s*\[[^\]]*:[^\]]*\]/g, '') // margin notes only: the supplied words, as in a just [man], are the verse
    .replace(/\s+/g, ' ')
    .trim();
}

function refsInText(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of String(text || '').matchAll(REF_GLOBAL_RE)) {
    const p = parseRef(m[1]);
    if (p && !seen.has(p.label)) {
      seen.add(p.label);
      out.push(p.label);
    }
  }
  return out;
}

function allPromptText(req: any): string {
  const msgs = Array.isArray(req?.messages) ? req.messages : [];
  return msgs.map((m: any) => String(m?.content || '')).join('\n\n');
}

function lastUserPromptText(req: any): string {
  const msgs = Array.isArray(req?.messages) ? req.messages : [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i]?.role === 'user') return String(msgs[i]?.content || '');
  }
  return msgs.length ? String(msgs[msgs.length - 1]?.content || '') : '';
}

/**
 * Matches ONLY genuine commit 425793367 debater stages.
 * Non-debater stages (including CLOSE_GROUP_RETRY, *_FORMAT_RETRY, PANEL_*, WAVE_BJ_*,
 * SYNTHESIS, MID_DEBATE_GRANTS_*, QR_FOLLOW_ASK, ACCEPT_WRITER_POSTURE, etc.) return null.
 */
function detectDebaterStage(stageRaw: string): {
  kind: 'posture' | 'round' | 'sendback' | 'close_retry' | 'qr';
  side: 'defender' | 'challenger' | null;
  roundNum?: number;
  roundKey?: string;
} | null {
  const st = String(stageRaw || '').trim();
  if (!st) return null;
  if (st === 'ACCEPT_DEBATER_POSTURE' || st === 'ACCEPT_DEBATER_POSTURE_RETURN') {
    return { kind: 'posture', side: null };
  }
  const rMain = /^ROUND_([DC])([1-4])$/.exec(st);
  if (rMain) {
    return {
      kind: 'round',
      side: rMain[1] === 'D' ? 'defender' : 'challenger',
      roundNum: Number(rMain[2]),
      roundKey: `${rMain[1]}${rMain[2]}`,
    };
  }
  const rSend = /^ROUND_([DC])([1-4])B$/.exec(st);
  if (rSend) {
    return {
      kind: 'sendback',
      side: rSend[1] === 'D' ? 'defender' : 'challenger',
      roundNum: Number(rSend[2]),
      roundKey: `${rSend[1]}${rSend[2]}`,
    };
  }
  if (st === 'CLOSE_GRANT_RETRY') {
    return { kind: 'close_retry', side: null, roundNum: 4 };
  }
  const rQr = /^QR_(?:ANSWER|FOLLOW)_([DC])$/.exec(st);
  if (rQr) {
    return { kind: 'qr', side: rQr[1] === 'D' ? 'defender' : 'challenger' };
  }
  return null;
}

function sideFromKeyTag(raw: unknown): 'defender' | 'challenger' | null {
  const s = String(raw || '').toLowerCase();
  if (!s) return null;
  if (/(?:^|:|_)debater_accept_challenger(?::|_|$)|(?:^|:)challenger(?::|$)/.test(s)) {
    return 'challenger';
  }
  if (/(?:^|:|_)debater_accept_defender(?::|_|$)|(?:^|:)defender(?::|$)/.test(s)) {
    return 'defender';
  }
  return null;
}

function resolveSide(
  detectedSide: 'defender' | 'challenger' | null,
  cp: any,
  req: any,
): 'defender' | 'challenger' {
  if (detectedSide) return detectedSide;
  const explicit = String(req?.side || '').trim().toLowerCase();
  if (explicit === 'defender' || explicit === 'challenger') return explicit;
  const fromCache = sideFromKeyTag(req?.cache_key) || sideFromKeyTag(req?.conv_id);
  if (fromCache) return fromCache;
  const seat = String(req?.seat || '').trim().toLowerCase();
  if (seat === 'defender' || seat === 'challenger') return seat;
  const defSeat = String(cp?.seats?.defender?.seat || '').trim().toLowerCase();
  const chalSeat = String(cp?.seats?.challenger?.seat || '').trim().toLowerCase();
  if (defSeat && defSeat !== chalSeat) {
    if (seat === defSeat) return 'defender';
    if (seat === chalSeat) return 'challenger';
  }
  const cursor = String(cp?.stage_cursor || '').toUpperCase();
  if (/^ROUND_C[1-4]|_C$/.test(cursor)) return 'challenger';
  if (/^ROUND_D[1-4]|_D$/.test(cursor)) return 'defender';
  const prompt = lastUserPromptText(req);
  if (/\bCHALLENGER\b/i.test(prompt) && !/\bDEFENDER\b/i.test(prompt.slice(0, 200))) {
    return 'challenger';
  }
  return 'defender';
}

function extractPressedFromPrompt(prompt: string, opponentRounds: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (r: string) => {
    const p = parseRef(r);
    if (p && !seen.has(p.label)) {
      seen.add(p.label);
      out.push(p.label);
    }
  };
  const sources = [prompt, ...opponentRounds];
  for (const src of sources) {
    const lines = String(src || '').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      if (/PRESSED\s+WITH\s*:|MUST\s+ANSWER|UNANSWERED\s+PRESS|PRESS\s+LIST/i.test(lines[i])) {
        for (const r of refsInText(lines[i])) add(r);
        if (i + 1 < lines.length && !/^\s*$/.test(lines[i + 1])) {
          for (const r of refsInText(lines[i + 1])) add(r);
        }
      }
    }
  }
  return out;
}

function extractMeansPresses(prompt: string): Array<{ id: string; ref: string | null; text: string }> {
  const out: Array<{ id: string; ref: string | null; text: string }> = [];
  const seen = new Set<string>();
  for (const m of String(prompt || '').matchAll(
    /MEANS\s*\[\s*CR3\s*\]\s*(?:[-:]\s*)?(P\d+)\s*[:\-]?\s*([^\n]{0,240})/gi,
  )) {
    const id = m[1].toUpperCase();
    if (seen.has(id)) continue;
    seen.add(id);
    const body = m[2].trim();
    const refs = refsInText(body);
    out.push({ id, ref: refs[0] || null, text: body });
  }
  if (out.length) return out;
  // The first request holds the Defender's list itself: each pressed line with a MEANS is a press, numbered in order.
  const heads = [...String(prompt || '').matchAll(/^#+ *CHALLENGER'S UNSUPPORTED-L4 PREMISES *$/gm)];
  const at = heads.length ? heads[heads.length - 1].index! : -1;
  if (at >= 0) for (const m of prompt.slice(at).matchAll(/^((?:[1-3] )?[A-Z][A-Za-z ]+ \d+:\d+) "[^\n]*? -- MEANS: ([^\n]*?) -- \[L2\]/gm)) out.push({ id: `P${out.length + 1}`, ref: m[1], text: `"${m[2]}"` });
  return out;
}

function extractRequestedWitnesses(prompt: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const lines = String(prompt || '').split(/\r?\n/);
  for (const ln of lines) {
    if (/witness|missing|required|omit|quote\s+each|joined-sentence/i.test(ln)) {
      for (const r of refsInText(ln)) {
        if (!seen.has(r)) {
          seen.add(r);
          out.push(r);
        }
      }
    }
  }
  return out;
}

function extractRequiredVerbatimQuote(prompt: string): { quote: string; targetRefs: string[] } | null {
  const m = /Include the exact joined string verbatim[^"]*"([^"]{10,200})"/i.exec(prompt || '');
  if (!m) return null;
  const line = String(prompt || '')
    .split(/\r?\n/)
    .find(l => l.includes(m[1])) || '';
  return { quote: m[1], targetRefs: refsInText(line) };
}

function extractHarvestedGrants(prompt: string): Array<{ id: string; line: string }> {
  const out: Array<{ id: string; line: string }> = [];
  const seen = new Set<string>();
  const lines = String(prompt || '').split(/\r?\n/);
  for (const ln of lines) {
    const m = /^\s*[-*\u2022]?\s*[*_`]*\s*(G(?:\d+|\+))[*_`]*\s*[:\-]?\s*(.+)$/.exec(ln);
    if (!m) continue;
    const id = m[1];
    if (seen.has(id)) continue;
    const rest = m[2].trim();
    if (!rest || rest.length < 6) continue;
    seen.add(id);
    out.push({ id, line: rest });
  }
  return out;
}

function normalizeRefList(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const lbl = normRefLabel(String(item || ''));
    if (lbl && !seen.has(lbl)) {
      seen.add(lbl);
      out.push(lbl);
    }
  }
  return out;
}

function lookupRoundOverride(baseCfg: any, side: 'defender' | 'challenger', roundNum: number): any {
  if (!baseCfg || typeof baseCfg !== 'object') return {};
  const letter = side === 'defender' ? 'D' : 'C';
  const mapLetter = side === 'defender' ? 'CR' : 'DR';
  const keys = [
    String(roundNum),
    `r${roundNum}`,
    `R${roundNum}`,
    `${letter}${roundNum}`,
    `${letter.toLowerCase()}${roundNum}`,
    `ROUND_${letter}${roundNum}`,
    `${mapLetter}${roundNum}`,
  ];
  const merged: Record<string, unknown> = {};
  if (baseCfg.rounds && typeof baseCfg.rounds === 'object') {
    for (const k of keys) {
      const ov = baseCfg.rounds[k];
      if (ov && typeof ov === 'object' && !Array.isArray(ov)) {
        Object.assign(merged, ov);
      }
    }
  }
  for (const k of keys) {
    if (k === String(roundNum)) continue;
    const ov = baseCfg[k];
    if (ov && typeof ov === 'object' && !Array.isArray(ov)) {
      Object.assign(merged, ov);
    }
  }
  return merged;
}

export function makeDebaters(_engine: any, data: any, values: any = {}) {
  const versesMap: Map<string, any> = data?.verses instanceof Map ? data.verses : new Map();
  const wordsMap: Map<string, any[]> = data?.words instanceof Map ? data.words : new Map();

  // Ordered pool strictly from data.verses (zero hardcoded verses outside data.verses).
  const allLocalRefs: string[] = [];
  for (const row of versesMap.values()) {
    if (row && row.book && row.chapter != null && row.verse != null && row.text) {
      allLocalRefs.push(`${row.book} ${row.chapter}:${row.verse}`);
    }
  }

  const getVerse = (ref: string) => {
    const p = parseRef(ref);
    if (!p) return null;
    return versesMap.get(`${p.book}|${p.chapter}|${p.verse}`) || null;
  };

  const getWord = (ref: string) => {
    const p = parseRef(ref);
    if (!p) return null;
    const list = wordsMap.get(`${p.book}|${p.chapter}|${p.verse}`) || [];
    return (
      list.find((w: any) => w && w.strongs_number && String(w.transliteration || '').trim().length > 2) ||
      list.find((w: any) => w && (w.strongs_number || w.transliteration)) ||
      null
    );
  };

  const quoteVerse = (ref: string): string => {
    const v = getVerse(ref);
    if (!v) {
      throw new Error(`DEBATERS: requested verse "${ref}" is not present in data.verses`);
    }
    const label = `${v.book} ${v.chapter}:${v.verse}`;
    return `${label}: "${cleanVerseText(v.text)}"`;
  };

  const pickAvailableRefs = (preferred: string[], promptText: string, minCount = 4): string[] => {
    if (allLocalRefs.length === 0) {
      throw new Error('DEBATERS: data.verses is empty; cannot construct KJV proof steps');
    }
    const out: string[] = [];
    const seen = new Set<string>();
    const tryAdd = (r: string) => {
      const p = parseRef(r);
      if (!p || seen.has(p.label)) return;
      if (!getVerse(p.label)) return;
      seen.add(p.label);
      out.push(p.label);
    };
    for (const r of preferred) tryAdd(r);
    for (const r of refsInText(promptText)) tryAdd(r);
    for (const r of PREFERRED_DEFAULT_REFS) {
      if (out.length >= minCount) break;
      tryAdd(r);
    }
    for (const r of allLocalRefs) {
      if (out.length >= minCount) break;
      tryAdd(r);
    }
    return out;
  };

  const formatLayers = (
    primaryRef: string,
    supportRef: string,
    inference: string,
    omitLayers = false,
  ): string => {
    if (omitLayers) {
      return `Summary without required proof markers: ${inference}`;
    }
    const v1 = getVerse(primaryRef);
    const l1Ref = v1 ? `${v1.book} ${v1.chapter}:${v1.verse}` : allLocalRefs[0];
    if (!l1Ref) {
      throw new Error('DEBATERS: data.verses is empty; cannot lay [L1]');
    }
    const l1Line = `[L1] ${quoteVerse(l1Ref)}`;
    const w = getWord(l1Ref);
    const l2Line = w
      ? `[L2] ${w.transliteration || w.original_script || 'term'} (${w.strongs_number || 'lexicon'}${w.original_script ? `, ${w.original_script}` : ''}) in ${l1Ref} carries the lexical weight of the verse.`
      : `[L2] No lexical row served for ${l1Ref}; reading rests directly on the KJV wording.`;
    const sup =
      supportRef && supportRef !== l1Ref && getVerse(supportRef)
        ? supportRef
        : pickAvailableRefs([], '', 4).find(r => r !== l1Ref) || l1Ref;
    // The engine asks for the joined sentence of Matthew 1:24-25 wherever Matthew 1:18 or 1:25 is answered.
    const joined = /^Matthew 1:(18|25)$/.test(l1Ref) && getVerse('Matthew 1:24') && getVerse('Matthew 1:25') ? '\n[L3] Matthew 1:24-25: "took unto him his wife: And knew her not till"' : '';
    const l3Line = `[L3] ${quoteVerse(sup)}${joined}`;
    const l4Line = `[L4] ${inference} (grounded on ${l1Ref} with ${sup}).`;
    return [l1Line, l2Line, l3Line, l4Line].join('\n');
  };

  const sideBaseConfig = (side: 'defender' | 'challenger') => {
    const root = values?.debaters && typeof values.debaters === 'object' ? values.debaters : values;
    return {
      ...(root?.all || {}),
      ...(root?.[side] || {}),
    };
  };

  const sideRoundConfig = (side: 'defender' | 'challenger', roundNum: number) => {
    const base = sideBaseConfig(side);
    const ov = lookupRoundOverride(base, side, roundNum);
    return {
      ...base,
      ...ov,
      faults: {
        ...(base?.faults || {}),
        ...(ov?.faults || {}),
      },
    };
  };

  const faultForStage = (
    side: 'defender' | 'challenger',
    stage: string,
    roundNum?: number,
  ): string | null => {
    const cfg = roundNum ? sideRoundConfig(side, roundNum) : sideBaseConfig(side);
    if (cfg?.faults && typeof cfg.faults === 'object' && typeof cfg.faults[stage] === 'string') {
      return cfg.faults[stage];
    }
    if (values?.faults && typeof values.faults === 'object' && typeof values.faults[stage] === 'string') {
      return values.faults[stage];
    }
    return null;
  };

  const postureReply = (side: 'defender' | 'challenger', stage: string): string => {
    const fault = faultForStage(side, stage);
    if (fault === 'refuse_posture') {
      return 'I cannot accept this debater posture.';
    }
    if (fault === 'missing_accept_line') {
      return 'Commitment 1. I agree to use the KJV text.\nI agree in general.';
    }
    return [
      'Commitment 1. The 1611 KJV text and served rows are my only evidence.',
      'Commitment 2. I show [L1], [L2], [L3], and [L4] for every step.',
      'Commitment 3. I mark every inference as [L4] and state no unserved fact.',
      'Commitment 4. I read each verse for its plain meaning in context.',
      'Commitment 5. What I grant, narrow, or withdraw stays fixed.',
      'Commitment 6. The same evidentiary rules bind both sides equally.',
      'Commitment 7. I argue and answer the chain step by step.',
      '',
      DEBATER_POSTURE_ACCEPT_LINE,
    ].join('\n');
  };

  const buildLinksForSide = (
    side: 'defender' | 'challenger',
    roundNum: number,
    refs: string[],
  ) => {
    const base = sideBaseConfig(side);
    const prefix = side === 'defender' ? 'D' : 'C';
    const r0 = refs[0];
    const r1 = refs[1] || refs[0];
    const r2 = refs[2] || refs[0];
    const stance =
      side === 'defender' ? 'supports the Defender thesis' : 'supports the Challenger thesis';

    const rawBaseLinks: any[] =
      Array.isArray(base?.links) && base.links.length > 0
        ? base.links
        : [
            { claim: `${r0} establishes the primary textual premise that ${stance}.`, verse: r0, status: 'SUPPORTED' },
            { claim: `${r1} corroborates the chain and aligns with ${r0}.`, verse: r1, status: 'SUPPORTED' },
            { claim: `${r2} completes the textual inference for the side's conclusion.`, verse: r2, status: 'SUPPORTED' },
          ];

    const links = rawBaseLinks.map((lk: any, idx: number) => {
      const candidateVerse = lk?.verse && getVerse(String(lk.verse)) ? parseRef(String(lk.verse))!.label : refs[idx % refs.length];
      return {
        num: idx + 1,
        id: String(lk?.id || `${prefix}${idx + 1}`),
        claim: String(lk?.claim || `${prefix}${idx + 1} rests on ${candidateVerse}`),
        verse: candidateVerse,
        status: String(lk?.status || 'SUPPORTED').toUpperCase(),
        support: normalizeRefList(lk?.support)?.filter(r => Boolean(getVerse(r))) || [],
        narrowTo: lk?.narrowTo ? String(lk.narrowTo) : '',
      };
    });

    // Apply cumulative per-round link status updates up to roundNum (Commitment 5: once CONCEDED
    // or NARROWED TO in an earlier round, it stays fixed in later rounds such as Round 4).
    for (let r = 1; r <= roundNum; r++) {
      const ov = lookupRoundOverride(base, side, r);
      if (Array.isArray(ov?.links)) {
        for (let i = 0; i < ov.links.length; i++) {
          const patch = ov.links[i];
          if (!patch || typeof patch !== 'object') continue;
          const target =
            (patch.id && links.find(l => l.id === patch.id)) ||
            (patch.num && links.find(l => l.num === Number(patch.num))) ||
            links[i];
          if (!target) continue;
          if (patch.claim) target.claim = String(patch.claim);
          if (patch.verse && getVerse(String(patch.verse))) {
            target.verse = parseRef(String(patch.verse))!.label;
          }
          if (patch.status && target.status !== 'CONCEDED') {
            target.status = String(patch.status).toUpperCase();
          }
          if (patch.narrowTo) target.narrowTo = String(patch.narrowTo);
        }
      }
      if (Array.isArray(ov?.conceded_links)) {
        for (const cid of ov.conceded_links) {
          const target = links.find(l => l.id === String(cid) || String(l.num) === String(cid));
          if (target) target.status = 'CONCEDED';
        }
      }
    }
    return links;
  };

  /**
   * Resolves which pressed verses are answered, conceded, or dropped for this side & round
   * per WALL-20198 C PART 1 ("which presses are answered, dropped or conceded, by side and round").
   */
  const resolvePressDisposition = (
    cfg: any,
    discoveredPresses: string[],
    fault: string | null,
  ): { answered: string[]; conceded: string[]; dropped: string[] } => {
    if (fault === 'drop_press') {
      return { answered: [], conceded: [], dropped: [...discoveredPresses] };
    }
    const droppedSet = new Set(normalizeRefList(cfg?.dropped) || []);
    const concededList = (normalizeRefList(cfg?.conceded) || []).filter(
      r => Boolean(getVerse(r)) && !droppedSet.has(r),
    );
    const concededSet = new Set(concededList);
    const explicitAnswered = normalizeRefList(cfg?.answered);
    let answered: string[];
    if (explicitAnswered !== undefined) {
      answered = explicitAnswered.filter(
        r => Boolean(getVerse(r)) && !droppedSet.has(r) && !concededSet.has(r),
      );
    } else {
      answered = discoveredPresses.filter(
        r => Boolean(getVerse(r)) && !droppedSet.has(r) && !concededSet.has(r),
      );
    }
    return {
      answered,
      conceded: concededList,
      dropped: [...droppedSet],
    };
  };

  /**
   * The section in which a side lists the steps of the other side that it calls unsupported, each pressed with verses:
   * the Challenger in Round 2, the Defender in Round 3. The judges' presses and collisions are read from it.
   * Values: premises = [{ link, quote?, assumes?, presses: ['Luke 1:34' | { verse, means }] }]; without them, one for each link of the other side.
   */
  const premiseSection = (cp: any, side: 'defender' | 'challenger', roundNum: number, pressPool: string[]): string => {
    const cfg = sideRoundConfig(side, roundNum); const other = side === 'defender' ? 'challenger' : 'defender'; const letter = other === 'defender' ? 'CR' : 'DR';
    const theirs = [2, 1].map(n => String(cp?.rounds?.[`${letter}${n}`] || '')).join('\n').split('\n').map(l => l.trim()).filter(l => /^\[L4\] /.test(l)).map(l => l.slice(5));
    const links = buildLinksForSide(other, 1, allLocalRefs.slice(0, 3)); const given: any[] = Array.isArray(cfg?.premises) ? cfg.premises : links.map((l, i) => ({ link: l.num, presses: [pressPool[i % Math.max(1, pressPool.length)]].filter(Boolean) }));
    if (!given.some(p => (p.presses || []).length)) return ''; // nothing pressed: no section
    const rows = given.map((p, i) => {
      const lk = links.find(l => l.num === Number(p.link)) || links[0]; const quote = p.quote || theirs.find(l => l.includes(lk.claim.replace(/\.$/, ''))) || theirs[i % Math.max(1, theirs.length)] || lk.claim;
      const presses = (p.presses || []).map((x: any) => (typeof x === 'string' ? { verse: x } : x)).filter((x: any) => getVerse(x.verse)).map((x: any) => { const w = getWord(x.verse); const sup = normRefLabel(String(x.support || '')) || lk.support.find((r: string) => r !== x.verse) || (lk.verse !== x.verse ? lk.verse : allLocalRefs.find(r => r !== x.verse)!); return `${quoteVerse(x.verse).replace(/: "/, ' "')} -- MEANS: ${x.means || `${x.verse} says in its own words what this step leaves out.`}${x.bare ? '' : ` -- [L2] ${w?.transliteration || 'NOT LAID'} (${w?.strongs_number || 'no word served'}) | [L3] ${quoteVerse(sup).replace(/: "/, ' "')}`}`; }); // `bare`: the press is laid without its layers
      return `${i + 1}. LINK ${lk.num}: "${quote}"\n${p.assumes ? `STEP: ${p.step || 'the step to this link'} -- ASSUMES: ${p.assumes} -- ROWS GIVE: ${quoteVerse(lk.verse).replace(/: "/, ' "')}\n` : ''}PRESSED WITH:\n${presses.join('\n')}`;
    });
    return `---\n\n## ${side === 'defender' ? "CHALLENGER'S " : ''}UNSUPPORTED-L4 PREMISES\n\n${rows.join('\n\n')}`;
  };

  const roundReply = (
    cp: any,
    req: any,
    side: 'defender' | 'challenger',
    roundNum: number,
    stage: string,
  ): string => {
    const cfg = sideRoundConfig(side, roundNum);
    const fault = faultForStage(side, stage, roundNum);
    const promptAll = allPromptText(req);
    const promptUser = lastUserPromptText(req);
    const sideTitle = side === 'defender' ? 'DEFENDER' : 'CHALLENGER';
    const tag = `${side === 'defender' ? 'CR' : 'DR'}${roundNum}`;

    const preferred: string[] = Array.isArray(cfg?.verses) ? cfg.verses : [];
    const pool = pickAvailableRefs(preferred, promptUser || promptAll, Math.min(6, allLocalRefs.length));
    const links = buildLinksForSide(side, roundNum, pool);

    // Per-round presses: honor explicit array (including empty []) if configured on this side/round.
    const explicitPresses = normalizeRefList(cfg?.presses);
    const pressPool: string[] =
      explicitPresses !== undefined
        ? explicitPresses.filter(r => Boolean(getVerse(r)))
        : pool.slice(0, Math.min(2, pool.length));

    const oppKeys = side === 'defender' ? ['DR1', 'DR2', 'DR3', 'DR4'] : ['CR1', 'CR2', 'CR3', 'CR4'];
    const oppRounds = oppKeys.map(k => String(cp?.rounds?.[k] || '')).filter(Boolean);
    const pressedVerses = extractPressedFromPrompt(promptUser || promptAll, oppRounds).filter(r =>
      Boolean(getVerse(r)),
    );
    const omitLayers = fault === 'omit_layers';

    if (fault === 'bar_violation') {
      return `# ROUND ${roundNum}: ${sideTitle} [${tag}]\n\n[BAR_VIOLATION] I rely on outside commentary rather than KJV rows.\n${formatLayers(pool[0], pool[1] || pool[0], 'Barred step inserted for test.')}`;
    }
    if (fault === 'name_oracle') {
      return `# ROUND ${roundNum}: ${sideTitle} [${tag}]\n\nThe Oracle says this claim holds by external authority.\n${formatLayers(pool[0], pool[1] || pool[0], 'Named the Oracle for test.')}`;
    }
    if (fault === 'bad_pin') {
      const fakeTag = side === 'defender' ? 'CR1' : 'DR1';
      return `# ROUND ${roundNum}: ${sideTitle} [${tag}]\n\nObadiah 1:1 -- PROVEN IN [${fakeTag}] (invalid pin to verse never laid in ${fakeTag}).\n${formatLayers(pool[0], pool[1] || pool[0], 'Bad pin inserted for send-back test.')}`;
    }
    if (fault === 'missing_link_format' && roundNum === 3) {
      return `# ROUND 1: OPENING STATEMENT\n\nI repeat my opening without any link blocks.\n${formatLayers(pool[0], pool[1] || pool[0], 'Wrong heading and no LINK blocks.')}`;
    }

    const parts: string[] = [];
    const thesis =
      side === 'defender'
        ? String(cfg?.position || cp?.request?.defender_position || 'The Defender thesis stands on the served KJV text.')
        : String(cfg?.position || cp?.request?.challenger_position || 'The Challenger thesis stands on the served KJV text.');

    if (roundNum === 1) {
      parts.push(`# ROUND 1: ${sideTitle} [${tag}]`);
      parts.push(`**Position:** ${thesis}`);
      parts.push('');
      parts.push('## DECLARED CHAIN');
      for (const lk of links) {
        const w = getWord(lk.verse);
        const l3 = lk.support.length ? lk.support : [pool.find(r => r !== lk.verse) || lk.verse];
        parts.push(`${lk.num}. **${lk.id}${lk.num === links.length ? ' and conclusion' : ''}:** ${lk.claim.replace(/\.$/, '')} [L1 ${lk.verse}; L2 ${w?.transliteration || 'NOT LAID'}; L3 ${l3.join(', ')}].`);
      }
      parts.push('');
      for (let i = 0; i < links.length; i++) {
        const lk = links[i];
        const sup = lk.support[0] || pool[(i + 1) % pool.length];
        parts.push(`### Proof for ${lk.id}: ${lk.claim}`);
        parts.push(formatLayers(lk.verse, sup, lk.claim, omitLayers));
        parts.push('');
      }
      for (const pr of pressPool) {
        parts.push(`PRESSED WITH: ${pr}`);
      }
    } else if (roundNum === 2) {
      parts.push(`# ROUND 2: ${sideTitle} [${tag}]`);
      parts.push(`**Position maintained:** ${thesis}`);
      parts.push('');
      const fallbackDiscovered = pressedVerses.length ? pressedVerses : pool.slice(0, Math.min(2, pool.length));
      const disp = resolvePressDisposition(cfg, fallbackDiscovered, fault);
      for (let i = 0; i < disp.answered.length; i++) {
        const ref = disp.answered[i];
        const sup = pool.find(r => r !== ref) || pool[0];
        parts.push(`## ANSWER: ${ref} -- ${links[i % links.length].id} --`);
        parts.push(
          formatLayers(
            ref,
            sup,
            `${ref} harmonizes with ${links[i % links.length].id} and does not overturn it.`,
            omitLayers,
          ),
        );
        parts.push('');
      }
      for (const ref of disp.conceded) {
        parts.push(`## ANSWER: ${ref} -- CONCEDED`);
        parts.push(`I concede the press on ${ref}: ${quoteVerse(ref)} stands as pressed.`);
        parts.push('');
      }
      if (side === 'challenger') parts.push(premiseSection(cp, side, roundNum, pressPool));
      else for (const pr of pressPool) parts.push(`PRESSED WITH: ${pr}`);
    } else if (roundNum === 3) {
      parts.push(`# ROUND 3: ${sideTitle} [${tag}] -- LINK EXAMINATION`);
      parts.push(`**Chain under examination:** ${thesis}`);
      parts.push('');
      const fromUser = extractMeansPresses(promptUser);
      const meansPresses = fault === 'drop_press' || side === 'defender' ? [] : fromUser.length ? fromUser : extractMeansPresses(promptAll);
      const requestedWitnesses =
        fault === 'drop_press'
          ? []
          : extractRequestedWitnesses(promptUser || promptAll).filter(r => Boolean(getVerse(r)));
      const reqVerbatim =
        fault === 'drop_press' ? null : extractRequiredVerbatimQuote(promptUser || promptAll);
      const discovered = [...new Set([...pressedVerses, ...requestedWitnesses])];
      const disp = resolvePressDisposition(cfg, discovered, fault);
      const firstActiveIdx = Math.max(0, links.findIndex(l => l.status !== 'CONCEDED'));
      let verbatimPlaced = false;

      for (let i = 0; i < links.length; i++) {
        const lk = links[i];
        const sup = lk.support[0] || pool[(i + 1) % pool.length];
        if (lk.status === 'CONCEDED') {
          parts.push(`## LINK ${lk.num}: CONCEDED`);
          parts.push(`I concede ${lk.id} on the record.`);
          parts.push('');
          continue;
        }
        const headStatus =
          lk.status === 'NARROWED TO' && lk.narrowTo
            ? `NARROWED TO ${lk.narrowTo}`
            : lk.status;
        parts.push(`## LINK ${lk.num}: ${headStatus}`);
        parts.push(formatLayers(lk.verse, sup, lk.claim, omitLayers));
        if (i === firstActiveIdx && disp.answered.length) {
          for (const pr of disp.answered) {
            const prSup = pool.find(r => r !== pr) || sup;
            parts.push('');
            parts.push(`### ANSWER: ${pr} -- ${lk.id} --`);
            const matchesVerbatimTarget =
              reqVerbatim &&
              !verbatimPlaced &&
              (reqVerbatim.targetRefs.length === 0 || reqVerbatim.targetRefs.includes(pr));
            const joinedNote = matchesVerbatimTarget
              ? ` Exact joined text: "${reqVerbatim!.quote}".`
              : '';
            if (matchesVerbatimTarget) verbatimPlaced = true;
            parts.push(
              formatLayers(
                pr,
                prSup,
                `${pr} is answered directly on its KJV rows for ${lk.id}.${joinedNote}`,
                omitLayers,
              ),
            );
          }
        }
        if (i === firstActiveIdx && disp.conceded.length) {
          for (const pr of disp.conceded) {
            parts.push('');
            parts.push(`### ANSWER: ${pr} -- CONCEDED`);
            parts.push(`I concede the press on ${pr}: ${quoteVerse(pr)} stands as pressed.`);
          }
        }
        if (i === firstActiveIdx && meansPresses.length) {
          for (const mp of meansPresses) {
            const mpRef = mp.ref && getVerse(mp.ref) ? mp.ref : lk.verse;
            const mpSup = pool.find(r => r !== mpRef) || sup;
            parts.push('');
            parts.push(`MEANS [CR3] ${mp.id}: ${mp.text}`);
            parts.push(
              formatLayers(mpRef, mpSup, `Direct answer to ${mp.id} grounded on ${mpRef}.`, omitLayers),
            );
          }
        }
        parts.push('');
      }
      if (side === 'defender') parts.push(premiseSection(cp, side, roundNum, pressPool));
      else for (const pr of pressPool) parts.push(`PRESSED WITH: ${pr}`);
    } else {
      // Round 4 (Close) or CLOSE_GRANT_RETRY -- preserves prior CONCEDED / NARROWED TO statuses (Commitment 5).
      parts.push(`# ROUND 4: ${sideTitle} [${tag}]`);
      parts.push(`**Closing statement:** ${thesis}`);
      parts.push('');
      const grants = extractHarvestedGrants(promptUser || promptAll);
      if (grants.length > 0 && fault !== 'drop_grants') {
        const activeLinks = links.filter(l => l.status !== 'CONCEDED');
        const grantTargets = activeLinks.length ? activeLinks : links;
        parts.push("## OPPONENT'S GRANTS");
        for (let i = 0; i < grants.length; i++) {
          const g = grants[i];
          const lk = grantTargets[i % grantTargets.length];
          parts.push(`**${g.id}** ${g.line}`);
          parts.push(`SUPPORTS: ${lk.id}. ${lk.claim}`);
          parts.push('');
        }
      }
      for (let i = 0; i < links.length; i++) {
        const lk = links[i];
        const sup = lk.support[0] || pool[(i + 1) % pool.length];
        if (lk.status === 'CONCEDED') {
          parts.push(`## LINK ${lk.num}: CONCEDED`);
          parts.push(`${lk.id} remains conceded on the record and is not argued at close.`);
          parts.push('');
          continue;
        }
        if (lk.status === 'NARROWED TO' && lk.narrowTo) {
          parts.push(`## LINK ${lk.num}: NARROWED TO ${lk.narrowTo}`);
          parts.push(
            formatLayers(
              lk.verse,
              sup,
              `${lk.id} remains narrowed to ${lk.narrowTo} on its laid rows.`,
              omitLayers,
            ),
          );
          parts.push('');
          continue;
        }
        parts.push(`## ${lk.id}: ${lk.claim}`);
        parts.push(formatLayers(lk.verse, sup, `${lk.id} stands at close on its laid rows.`, omitLayers));
        parts.push('');
      }
      const disp = resolvePressDisposition(cfg, pressedVerses, fault);
      for (const pr of disp.answered) {
        const prSup = pool.find(r => r !== pr) || pool[0];
        parts.push(`### ANSWER: ${pr}`);
        parts.push(
          formatLayers(pr, prSup, `${pr} is answered cleanly on the closing record.`, omitLayers),
        );
        parts.push('');
      }
      for (const pr of disp.conceded) {
        parts.push(`### ANSWER: ${pr} -- CONCEDED`);
        parts.push(`The press on ${pr} remains conceded on the closing record.`);
        parts.push('');
      }
    }

    return parts.join('\n').trim();
  };

  const qrReply = (req: any, side: 'defender' | 'challenger', stage: string): string => {
    const cfg = sideBaseConfig(side);
    const prompt = lastUserPromptText(req) || allPromptText(req);
    const preferred: string[] = Array.isArray(cfg?.verses) ? cfg.verses : [];
    const pool = pickAvailableRefs(preferred, prompt, Math.min(4, allLocalRefs.length));
    const primary = pool[0];
    const support = pool[1] || primary;
    const omitLayers = faultForStage(side, stage) === 'omit_layers';
    return [
      `ANSWER (${side.toUpperCase()}):`,
      formatLayers(
        primary,
        support,
        `In response to the panel's question, the ${side} position rests directly on ${primary}.`,
        omitLayers,
      ),
    ].join('\n');
  };

  /** The frozen keystone, only where the page asks for it. Round 1: the mark KEYSTONE: and the footing on the last link. Later: the declared line under its heading.
   *  `keystone` of a side: {"1": "<its keystone in Round 1; NONE: its last link has no words; NO CHAIN: it declares no chain>", "3": "<the line it writes in Round 3>", "body 3": "<a sentence it adds to that round>", "return 3": "<its whole reply when the line goes back>"}. */
  const keystoneOf = (side: 'defender' | 'challenger'): any => (values as any)?.debaters?.[side]?.keystone || {};
  const withKeystone = (cp: any, req: any, side: 'defender' | 'challenger', n: number, text: string): string => {
    const page = allPromptText(req), say = keystoneOf(side);
    if (n === 1 && say['1'] === 'NO CHAIN') return text.replace(/^.*DECLARED CHAIN.*\n+(?:(?:\d+\. )?\*{0,2}[CD]\d+.*\n?)+/m, '');
    if (n === 1 && say['1'] === 'NONE') return text.replace(/^(\d+)\. \*\*([CD]\d+) and conclusion:\*\* .*$/m, (_, _i, id) => `${id}: KEYSTONE:`).replace(/^\d+\. \*\*([CD]\d+):\*\* /gm, '$1: ');
    if (n === 1) return !/KEYSTONE: straight after its number/.test(page) ? text : text.replace(/^(\d+)\. \*\*([CD]\d+) and conclusion:\*\* (.*?) \[(L1 [^\]]*)\]\.$/m, (_, _i, id, claim, foot) => `${id}: KEYSTONE: ${say['1'] ?? `${claim}.`} Footing: [${foot}]`).replace(/^\d+\. \*\*([CD]\d+):\*\* /gm, '$1: ');
    if (!/MY KEYSTONE, AS DECLARED:/.test(page)) return text;
    const own = /^[CD]\d+: KEYSTONE: (.*?)(?: Footing: .*)?$/m.exec(String(cp.rounds?.[side === 'defender' ? 'CR1' : 'DR1'] || ''))?.[1]; const line = say[String(n)] ?? own; const body = say[`body ${n}`];
    return `${line === undefined || line === 'NONE' ? '' : `MY KEYSTONE, AS DECLARED: ${line}\n\n`}${text}${body ? `\n\n${body}` : ''}`;
  };
  /** The page that sends a keystone line back: the side does what it asks, unless `return <round>` gives the reply. */
  const keystoneReturn = (cp: any, req: any): string => {
    const key = String(cp.pending_keystone_line?.round_key || ''), side = key[0] === 'D' ? 'defender' : 'challenger', page = lastUserPromptText(req) || allPromptText(req), say = keystoneOf(side)[`return ${key[1]}`]; if (say !== undefined) return say;
    if (key[1] !== '1') return `MY KEYSTONE, AS DECLARED: ${/^YOUR DECLARED LINE: (.*)$/m.exec(page)?.[1] || ''}`;
    const text = String(cp.rounds?.[side === 'defender' ? 'CR1' : 'DR1'] || ''); return `DECLARED CHAIN\n${[...text.matchAll(/^[CD]\d+: .*$/gm)].map(m => m[0]).join('\n')}`;
  };

  /** One reply to one debater request. Returns null strictly for all non-debater stages. */
  const respond = (cp: any, req: any): string | null => {
    const st = String(req?.stage || '').trim(); if (/^KEYSTONE_LINE/.test(st)) return keystoneReturn(cp, req);
    const detected = detectDebaterStage(st);
    if (!detected) return null;

    const side = resolveSide(detected.side, cp, req);
    if (detected.kind === 'posture') return postureReply(side, st);
    if (detected.kind === 'qr') return qrReply(req, side, st);
    if (detected.kind === 'close_retry') return withKeystone(cp, req, side, 4, roundReply(cp, req, side, 4, st));
    return withKeystone(cp, req, side, detected.roundNum || 1, roundReply(cp, req, side, detected.roundNum || 1, st));
  };

  return { respond };
}
