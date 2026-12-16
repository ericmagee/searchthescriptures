import fs from 'node:fs';
import { SCHEMA_VERSION, SERVICE_VERSION } from '../core/contracts.ts';
import { auditDefenderNewVerses, extractScopedVerseKeys, isL2CitationSkipLine, isL2LinkHead } from '../core/round_audit.ts';
import { executeHandler } from '../handlers/index.ts';
import { runScorePanel } from '../handlers/score_panel.ts';

let passed = 0;
let failed = 0;

function assert(cond: unknown, label: string): void {
  if (cond) {
    passed++;
    console.log(`PASS: ${label}`);
  } else {
    failed++;
    console.error(`FAIL: ${label}`);
  }
}

async function main(): Promise<void> {
  // 1. Service version bump check
  assert(/^0\.(?:[7-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION), `P4e-0: SERVICE_VERSION >= 0.7.1 (got ${SERVICE_VERSION})`);

  // 2. score-panel 2-seat 1-1 CONTESTED / UNGRADED -- REVIEW parity (Run 45417 shape + synthetic edge cases)
  const sp2Removed = runScorePanel({
    run_token: 'ODV1-45417-k2lrw0mk',
    judgments: [
      {
        seat: 'qwen4max',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 4,
        challenger_conceded_links: 3,
        engine_result_word: 'UNDERDETERMINED',
        removed: true,
      },
      {
        seat: 'minimax4',
        framework_verdict: 'HELD',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'COLLAPSED',
        conceded_links: 1,
        challenger_conceded_links: 4,
        engine_result_word: 'DEFENDER WINS',
        removed: false,
      },
      {
        seat: 'grok',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 2,
        challenger_conceded_links: 3,
        engine_result_word: 'UNDERDETERMINED',
        removed: false,
      },
    ],
  });
  assert(
    sp2Removed.panel_verdict === 'CONTESTED' &&
      sp2Removed.outcome === 'UNGRADED \u2014 REVIEW' &&
      sp2Removed.panel_split === '1-1 (1 not counted: debate rule)' &&
      sp2Removed.seated_count === 2 &&
      sp2Removed.removed_count === 1,
    `P4e-1a: score-panel 2-seat 1-1 with 1 removed -> CONTESTED / UNGRADED -- REVIEW / 1-1 (1 not counted: debate rule) (got ${sp2Removed.panel_verdict} / ${sp2Removed.outcome} / ${sp2Removed.panel_split})`,
  );

  const sp2NoRemoved = runScorePanel({
    run_token: 'synthetic-2seat-1-1',
    judgments: [
      {
        seat: 's1',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 3,
      },
      {
        seat: 's2',
        framework_verdict: 'BROKEN',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 2,
        challenger_conceded_links: 2,
      },
    ],
  });
  assert(
    sp2NoRemoved.panel_verdict === 'CONTESTED' &&
      sp2NoRemoved.outcome === 'UNGRADED \u2014 REVIEW' &&
      sp2NoRemoved.panel_split === '1-1',
    `P4e-1b: score-panel 2-seat 1-1 with 0 removed -> CONTESTED / UNGRADED -- REVIEW / 1-1`,
  );

  const sp3Split = runScorePanel({
    run_token: 'synthetic-3seat-split',
    judgments: [
      {
        seat: 's1',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 3,
      },
      {
        seat: 's2',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 3,
        challenger_conceded_links: 0,
      },
      {
        seat: 's3',
        framework_verdict: 'TIE',
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'PROP-DEPENDENT',
        conceded_links: 1,
        challenger_conceded_links: 1,
      },
    ],
  });
  assert(
    sp3Split.panel_verdict === 'SPLIT' && sp3Split.outcome === 'UNDERDETERMINED' && sp3Split.panel_split === '1-1-1',
    `P4e-1c (Wave AR Ruling 110): score-panel 3-seat 1-1-1 yields SPLIT / UNDERDETERMINED / 1-1-1`,
  );

  // 3. Synthetic REFP canonicalization & false-prefix rejection tests
  const keysBoth = extractScopedVerseKeys('Both of John 3:6 and Psalm 132:11 beside Psalms 132:11 and Song of Solomon 1:1.');
  const uniqBoth = [...new Set(keysBoth)];
  assert(
    uniqBoth.includes('John 3:6') &&
      !uniqBoth.some(k => k.startsWith('Both of')) &&
      uniqBoth.includes('Psalms 132:11') &&
      !uniqBoth.includes('Psalm 132:11') &&
      uniqBoth.includes('Song of Solomon 1:1') &&
      uniqBoth.length === 3,
    `P4e-2a: REFP canonicalizes 'Both of John 3:6' -> 'John 3:6', 'Psalm 132:11' -> 'Psalms 132:11', keeps 'Song of Solomon 1:1' (got ${JSON.stringify(uniqBoth)})`,
  );

  const keysBareInvalid = extractScopedVerseKeys('John 3:6 and 3:99 (out of bounds for John 3 which has 36 verses).');
  assert(
    keysBareInvalid.includes('John 3:6') && !keysBareInvalid.includes('John 3:99'),
    `P4e-2b: REFP rejects out-of-bounds bare chapter:verse 3:99 against CE bounds`,
  );

  // 4. Live Run 45417 shadow parity (reads local read-only dumps when present)
  const r45417Path = 'inputs/run_45417_result.json';
  const j45417Path = 'inputs/run_45417_judgments.json';
  assert(
    fs.existsSync(r45417Path) && fs.existsSync(j45417Path),
    `P4e-3a: Run 45417 stored fixtures exist (${r45417Path}, ${j45417Path})`,
  );

  const rRaw = JSON.parse(fs.readFileSync(r45417Path, 'utf8'));
  const res = Array.isArray(rRaw) ? rRaw[0] : rRaw;
  const judgments = JSON.parse(fs.readFileSync(j45417Path, 'utf8')) as Array<Record<string, unknown>>;
  const rounds = {
    cr1: String(res.claude_r1 || ''),
    cr2: String(res.claude_r2 || ''),
    cr3: String(res.engine_r3 || ''),
    cr4: String(res.defender_r4 || ''),
    dr1: String(res.engine_r1 || ''),
    dr2: String(res.engine_r2 || ''),
    dr3: String(res.challenger_r3 || ''),
    dr4: String(res.challenger_r4 || ''),
  };

  // 4a. parse-judgment 3/3 seated + drv_removed sol = 4/4 exact match
  const panelInputs: Array<{
    seat: string;
    framework_verdict: string;
    defense_standing: string;
    challenge_standing: string;
    conceded_links: number;
    challenger_conceded_links: number;
    engine_result_word: string | null;
    removed: boolean;
  }> = [];
  for (const j of judgments) {
    const out = await executeHandler('parse-judgment', {
      schema_version: SCHEMA_VERSION,
      input: { seat: String(j.judge_seat), raw_payload: j.verdict_raw, rounds },
    });
    const s = (out.data as { summary: Record<string, unknown> }).summary;
    const exact =
      s.verdict_tag === j.verdict_tag &&
      s.defense_standing === j.defense_standing &&
      s.challenge_standing === j.challenge_standing &&
      s.conceded_links === j.conceded_links &&
      s.challenger_conceded_links === j.challenger_conceded_links;
    assert(exact, `P4e-3b: Run 45417 parse-judgment 5-field exact parity on seat ${j.judge_seat} (id=${j.id})`);
    panelInputs.push({
      seat: String(j.judge_seat),
      framework_verdict: String(s.verdict_tag || ''),
      defense_standing: String(s.defense_standing || ''),
      challenge_standing: String(s.challenge_standing || ''),
      conceded_links: Number(s.conceded_links ?? 0),
      challenger_conceded_links: Number(s.challenger_conceded_links ?? 0),
      engine_result_word: (s.engine_result_word as string | null) ?? null,
      removed: Number(j.drv_uncured || 0) > 0,
    });
  }

  // 4b. score-panel HTTP handler exact match against stored Run 45417 DB fields
  const spLive = await executeHandler('score-panel', {
    schema_version: SCHEMA_VERSION,
    input: { run_token: res.run_token, judgments: panelInputs },
  });
  const spData = spLive.data as Record<string, unknown>;
  assert(
    spData.panel_verdict === res.panel_verdict &&
      spData.outcome === res.outcome &&
      spData.panel_split === res.panel_split,
    `P4e-3c: Run 45417 score-panel 100% exact DB parity (panel_verdict=${spData.panel_verdict}, outcome=${spData.outcome}, panel_split=${spData.panel_split})`,
  );

  // 4c. auditDefenderNewVerses (P6b) 100% exact match against Run 45417 review_notes
  const nv = auditDefenderNewVerses({ r1: rounds.cr1, r2: rounds.cr2, r3: rounds.cr3, r4: rounds.cr4 });
  const dbNvLine = (String(res.review_notes || '').match(/\[AUDIT: DEFENDER NEW VERSES[^\]]+\]/) || [''])[0];
  assert(
    nv.audit_line === dbNvLine &&
      nv.rounds.R1.new_count === 69 &&
      nv.rounds.R1.total_count === 69 &&
      nv.rounds.R2.new_count === 30 &&
      nv.rounds.R2.total_count === 74 &&
      nv.rounds.R3.new_count === 29 &&
      nv.rounds.R3.total_count === 98 &&
      nv.rounds.R4.new_count === 0 &&
      nv.rounds.R4.total_count === 83 &&
      nv.unique_total === 128,
    `P4e-3d: Run 45417 auditDefenderNewVerses 100% exact DB parity (${nv.audit_line})`,
  );

  // 4d. L2 link-head & citation-skip checks on Run 45417 rounds
  let headHits = 0;
  let l2Tags = 0;
  let skipHits = 0;
  for (const txt of Object.values(rounds)) {
    for (const line of txt.split('\n')) {
      if (isL2LinkHead(line)) headHits++;
    }
    const re = /\[L2\]/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(txt)) !== null) {
      l2Tags++;
      if (isL2CitationSkipLine(txt, m.index)) skipHits++;
    }
  }
  assert(
    headHits === 279 && l2Tags === 257 && skipHits === 0,
    `P4e-3e: Run 45417 L2 link-head (${headHits}) & citation-skip (${skipHits}/${l2Tags}) parity`,
  );

  console.log(`\nPhase 4e (Run 45417 Parity v0.7.1) Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
