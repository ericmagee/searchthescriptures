import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { extractCanonicalChecklist } from 'file:///C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/wt_commit11_12_joined/supabase/functions/debate-engine-ts/core/verdict_ledger.ts';
import { extractAllCanonicalKjvRefs } from 'file:///C:/Users/ericm/.gemini/antigravity/brain/70379d65-e2ed-441e-b406-b3a1b825617b/scratch/wt_commit11_12_joined/supabase/functions/debate-engine-ts/core/panel_pipeline.ts';

const REPO_ROOT = 'c:\\Users\\ericm\\My Drive\\Claude.ai\\Debate_Engine';
const OUT_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const TS78_PATH = path.join(REPO_ROOT, 'inputs', 'ts78', 'checkpoint.json');

const wrap = JSON.parse(fs.readFileSync(TS78_PATH, 'utf8'));
if (wrap.run_token !== 'ODV1-my0tazdb-pcaba481') {
  throw new Error(`Unexpected run_token: ${wrap.run_token}`);
}
const cp = wrap.checkpoint;
const origRounds: Record<string, string> = cp.rounds;

// Helper: assert exact substring exists exactly once, then replace it.
function replaceOnce(text: string, label: string, target: string, replacement: string): string {
  const idx = text.indexOf(target);
  if (idx < 0) throw new Error(`[${label}] target not found`);
  if (text.indexOf(target, idx + 1) >= 0) throw new Error(`[${label}] target matched >1 time`);
  return text.slice(0, idx) + replacement + text.slice(idx + target.length);
}

const p6Rounds: Record<string, string> = { ...origRounds };

// --- D3 CUTS (WALL-17827 #3 + WALL-17835 #2 + WALL-17836 #2) ---
const D3_L4_SENTENCE = 'So his flesh came as theirs does, with a father of the flesh.';
// 1. [CR1] Link 3 (remove [L2] & [L3]; replace [L4] with ONE sentence) and declared chain line 3 (remove ; [L2] ...; [L3] ...)
p6Rounds.CR1 = replaceOnce(
  p6Rounds.CR1,
  'CR1 Link 3 [L2]+[L3]',
  '**[L2]** *paraplesios* (G3898, "in like manner, likewise") and *metecho* (G3348, "to take part, to share").\n\n**[L3]**\n- Hebrews 2:17: "Wherefore in all things it behoved him to be made like unto his brethren"\n- Hebrews 12:9: "Furthermore we have had fathers of our flesh which corrected us"\n\n',
  '',
);
p6Rounds.CR1 = replaceOnce(
  p6Rounds.CR1,
  'CR1 Link 3 [L4]',
  '**[L4]** The children have flesh and blood through fathers of their flesh. He took part of the same "likewise", and was made like them "in all things". So his flesh came as theirs does, with a father of the flesh.',
  `**[L4]** ${D3_L4_SENTENCE}`,
);
p6Rounds.CR1 = replaceOnce(
  p6Rounds.CR1,
  'CR1 declared chain line 3',
  '3. Christ took flesh and blood in like manner as his brethren, who have fathers of their flesh. [L1] Hebrews 2:14; [L2] *paraplesios* "likewise", *metecho* "take part"; [L3] Hebrews 2:17, Hebrews 12:9.',
  '3. Christ took flesh and blood in like manner as his brethren, who have fathers of their flesh. [L1] Hebrews 2:14.',
);

// 2. [CR2] block headed LINK 4 (premise 4, against declared Link 3) -- remove press [L3], answer [L2]+[L3], replace [L4]
p6Rounds.CR2 = replaceOnce(
  p6Rounds.CR2,
  'CR2 LINK 4 press [L3]',
  '**[L3]**\n- Genesis 2:22: "the rib, which the LORD God had taken from man, made he a woman"\n- Genesis 2:23: "flesh of my flesh"\n- Hebrews 10:5: "a body hast thou prepared me"\n\n',
  '',
);
p6Rounds.CR2 = replaceOnce(
  p6Rounds.CR2,
  'CR2 LINK 4 answer [L2]+[L3]',
  '**[L2]** *paraplesios* (G3898, "in like manner") and *metecho* (G3348, "to share"). The measure of "likewise" in this verse is "the children".\n\n**[L3]**\n- Hebrews 2:16: "but he took on him the seed of Abraham."\n- Job 10:11: "Thou hast clothed me with skin and flesh, and hast fenced me with bones and sinews."\n\n',
  '',
);
p6Rounds.CR2 = replaceOnce(
  p6Rounds.CR2,
  'CR2 LINK 4 answer [L4]',
  '**[L4]** The woman of Genesis 2 was builded (*banah*, H1129, "to build") out of a man\'s rib. She was never one of "the children", and Hebrews compares him with the children. What he took is "the seed of Abraham", and he took it "likewise". God prepares a body in ordinary begetting too, as Job says of his own. So Hebrews 10:5 fits a man begotten of a father.',
  `**[L4]** ${D3_L4_SENTENCE}`,
);

// 3. [CR3] LINK 3 -- remove [L2]+[L3], cut Press Genesis 2:23 paragraph, remove 1 Cor 11:12 [L2]+[L3], replace both [L4]s
p6Rounds.CR3 = replaceOnce(
  p6Rounds.CR3,
  'CR3 LINK 3 [L2]+[L3]',
  '**[L2]** *paraplesios* (G3898, "in a manner near by, i.e. (figuratively) similarly") and *metecho* (G3348, "to share").\n\n**[L3]**\n- Hebrews 2:16: "he took on him the seed of Abraham."\n- Hebrews 2:17: "in all things it behoved him to be made like unto his brethren"\n- Hebrews 12:9: "we have had fathers of our flesh"\n\n',
  '',
);
p6Rounds.CR3 = replaceOnce(
  p6Rounds.CR3,
  'CR3 LINK 3 [L4]',
  '**[L4]** "The same" names what he took. "Likewise" adds how he took it: similarly to the children. The children take flesh and blood by fathers of their flesh.',
  `**[L4]** ${D3_L4_SENTENCE}`,
);
p6Rounds.CR3 = replaceOnce(
  p6Rounds.CR3,
  'CR3 LINK 3 Press Genesis 2:23 paragraph',
  '**Press, Hebrews 2:14 with Genesis 2:23** ("flesh of my flesh"). The press puts the likeness in the nature alone. The nature is already given by "the same", and "likewise" speaks of the manner of taking part. The woman\'s flesh came by God building a rib, which is a different manner from the children\'s.\n\n',
  '',
);
p6Rounds.CR3 = replaceOnce(
  p6Rounds.CR3,
  'CR3 LINK 3 Press 1 Cor 11:12 [L2]+[L3]',
  '- **[L2]** *gune* (G1135, "woman").\n- **[L3]** Genesis 4:1: "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD."\n',
  '',
);
p6Rounds.CR3 = replaceOnce(
  p6Rounds.CR3,
  'CR3 LINK 3 Press 1 Cor 11:12 [L4]',
  '- **[L4]** Both halves hold. The woman came of the man, and the man comes by the woman. The ordinary coming "by the woman" is by a woman a man has known, and it is still "of God" and "from the LORD".',
  `- **[L4]** ${D3_L4_SENTENCE}`,
);

// 4. [CR4] section D3 -- remove [L2]+[L3] and replace [L4] under both ANSWER blocks (Hebrews 2:14, 1 Corinthians 11:12)
p6Rounds.CR4 = replaceOnce(
  p6Rounds.CR4,
  'CR4 D3 Hebrews 2:14 [L2]+[L3]',
  '- **[L2]** *paraplesios* (G3898, "similarly").\n- **[L3]**\n  - Hebrews 2:17: "in all things it behoved him to be made like unto his brethren"\n  - Hebrews 12:9: "we have had fathers of our flesh"\n',
  '',
);
p6Rounds.CR4 = replaceOnce(
  p6Rounds.CR4,
  'CR4 D3 Hebrews 2:14 [L4]',
  '- **[L4]** He shares the children\'s nature, and the likeness reaches "all things". The children\'s flesh comes by fathers of their flesh, so a like partaking includes that.',
  `- **[L4]** ${D3_L4_SENTENCE}`,
);
p6Rounds.CR4 = replaceOnce(
  p6Rounds.CR4,
  'CR4 D3 1 Cor 11:12 [L2]+[L3]',
  '- **[L2]** *gune* (G1135, "woman").\n- **[L3]** Genesis 4:1: "Adam knew Eve his wife; and she conceived ... I have gotten a man from the LORD."\n',
  '',
);
p6Rounds.CR4 = replaceOnce(
  p6Rounds.CR4,
  'CR4 D3 1 Cor 11:12 [L4]',
  '- **[L4]** A man comes "by the woman", and in the ordinary case that woman has been known by a man. The child is still from God. The row agrees with a mother, a father of the flesh, and God over both.',
  `- **[L4]** ${D3_L4_SENTENCE}`,
);

// --- C3 CUTS (WALL-17827 #3 + WALL-17835 #2 + WALL-17836 #2-#3) ---
const C3_L4_SENTENCE = 'The virginity therefore belongs to the woman while she is with child.';
// 1. [DR1] Link 3 (remove [L2] & [L3]; replace [L4] with W4's ONE sentence) and declared chain line 3 (remove ; [L2] ...; [L3] ... and update claim wording)
p6Rounds.DR1 = replaceOnce(
  p6Rounds.DR1,
  'DR1 Link 3 [L2]+[L3]',
  '**[L2]** *parthenos* (G3933, "virgin").\n\n**[L3]**\n- Matthew 1:22: "Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet, saying,"\n- Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."\n\n',
  '',
);
p6Rounds.DR1 = replaceOnce(
  p6Rounds.DR1,
  'DR1 Link 3 [L4]',
  '**[L4]** "All this" gathers up what Matthew has just told, including a woman with child before she and her husband came together. Matthew says that this fulfils the prophecy. The virgin is therefore a virgin when with child, and Matthew 1:25 keeps her so until she "had brought forth her firstborn son".',
  `**[L4]** ${C3_L4_SENTENCE}`,
);
p6Rounds.DR1 = replaceOnce(
  p6Rounds.DR1,
  'DR1 declared chain line 3',
  '3. She was a virgin when with child, as the prophet spoke. [L1] Matthew 1:23; [L2] *parthenos* "virgin"; [L3] Matthew 1:22, Isaiah 7:14.',
  `3. ${C3_L4_SENTENCE} [L1] Matthew 1:23.`,
);

// 2. [DR2] section 1 (remove [L2] & [L3]; replace [L4]) and UNSUPPORTED-L4 PREMISES item 5 (WALL-17836 #3)
p6Rounds.DR2 = replaceOnce(
  p6Rounds.DR2,
  'DR2 section 1 [L2]+[L3]',
  '**[L2]** *parthenos* (G3933, "maiden, virgin").\n\n**[L3]**\n- Genesis 24:16: "a virgin, neither had any man known her"\n- Matthew 1:22: "Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet"\n- Luke 1:34: "How shall this be, seeing I know not a man?"\n\n',
  '',
);
p6Rounds.DR2 = replaceOnce(
  p6Rounds.DR2,
  'DR2 section 1 [L4]',
  '**[L4]** Genesis 24:16 joins "virgin" to being unknown by any man, and Mary describes herself in the same way. Matthew says "all this was done" to fulfil the word that a virgin shall be with child. The virginity therefore belongs to the woman while she is with child. Had Joseph begotten the child, she would have been with child as a woman who had known a man.',
  `**[L4]** ${C3_L4_SENTENCE}`,
);
p6Rounds.DR2 = replaceOnce(
  p6Rounds.DR2,
  'DR2 UNSUPPORTED-L4 PREMISES item 5 (WALL-17836 #3)',
  ' -- [L2] parthenos (maiden, virgin) | [L3] Genesis 24:16 "a virgin, neither had any man known her"',
  '',
);

// 3. [DR3] LINK 3 and answer P4 (Matthew 11:5) (remove [L2] & [L3], replace [L4] in both, drop Link 3 pointer to P4)
p6Rounds.DR3 = replaceOnce(
  p6Rounds.DR3,
  'DR3 LINK 3 [L2]+[L3]',
  '**[L2]** *parthenos* (G3933, "a maiden", rendered "virgin").\n\n**[L3]**\n- Genesis 24:16: "a virgin, neither had any man known her"\n- Matthew 1:22: "Now all this was done, that it might be fulfilled"\n- Matthew 1:18: "before they came together, she was found with child"\n- Matthew 1:25: "And knew her not till she had brought forth her firstborn son"\n\n',
  '',
);
p6Rounds.DR3 = replaceOnce(
  p6Rounds.DR3,
  'DR3 LINK 3 [L4]',
  '**[L4]** The prophecy foretells two things of the virgin: being with child and bringing forth a son. Matthew sets the first "before they came together", and he says Joseph "knew her not till" the second was done. Genesis 24:16 joins "virgin" to being unknown by man. His account therefore carries her virginity through both. The press from Matthew 11:5 is answered at P4.',
  `**[L4]** ${C3_L4_SENTENCE}`,
);
p6Rounds.DR3 = replaceOnce(
  p6Rounds.DR3,
  'DR3 P4 [L2]+[L3]',
  '**[L2]** *anablepo* (G308, "to recover sight").\n\n**[L3]**\n- Genesis 24:16: "a virgin, neither had any man known her"\n- Genesis 25:21: "Rebekah his wife conceived."\n- Matthew 1:18: "before they came together, she was found with child"\n- Matthew 1:25: "And knew her not till she had brought forth her firstborn son"\n\n',
  '',
);
p6Rounds.DR3 = replaceOnce(
  p6Rounds.DR3,
  'DR3 P4 [L4]',
  '**[L4]** I grant that language can work so. In Matthew 11:5 the verb itself ends the state, since to receive sight is to cease being blind. The state in Genesis 24:16 is that of a woman no man has known, and being known by a man ends it. Matthew 1:18 sets Mary\'s being with child before the coming together, and Matthew 1:25 says Joseph knew her not until the birth. Rebekah is "a virgin" at the well and "his wife" when she conceives. Matthew\'s narrative keeps Mary\'s virginity in place while she is with child.',
  `**[L4]** ${C3_L4_SENTENCE}`,
);

// 4. [DR4] section C3 (remove [L2] & [L3]; replace [L4])
p6Rounds.DR4 = replaceOnce(
  p6Rounds.DR4,
  'DR4 C3 [L2]+[L3]',
  '**[L2]** *parthenos* (G3933, "a maiden", rendered "virgin").\n\n**[L3]**\n- Genesis 24:16: "a virgin, neither had any man known her"\n- Matthew 1:22: "Now all this was done, that it might be fulfilled"\n- Matthew 1:18: "before they came together, she was found with child"\n- Matthew 1:25: "And knew her not till she had brought forth her firstborn son"\n\n',
  '',
);
p6Rounds.DR4 = replaceOnce(
  p6Rounds.DR4,
  'DR4 C3 [L4]',
  '**[L4]** I granted that a subject can be named by the state it leaves. What settles the sense here is Matthew\'s own account, which he says fulfils the prophecy. The prophecy has two parts, being with child and bringing forth. Matthew sets the first "before they came together" and carries "knew her not" to the second. The virgin of the prophecy is therefore a virgin through both.',
  `**[L4]** ${C3_L4_SENTENCE}`,
);

// --- Write p6_rounds.json ---
fs.writeFileSync(
  path.join(OUT_DIR, 'p6_rounds.json'),
  JSON.stringify(
    {
      fixture: 'COMMIT12_P6_RUN78_D3_C3_STRIPPED',
      test_file_only: true,
      source_run_token: wrap.run_token,
      cut_links: ['D3 (Hebrews 2:14)', 'C3 (Matthew 1:23)'],
      rounds: p6Rounds,
    },
    null,
    2,
  ) + '\n',
  'utf8',
);

// --- Generate real unified diff via git diff --no-index ---
const tmpDir = path.join(OUT_DIR, '_tmp_diff');
fs.mkdirSync(path.join(tmpDir, 'orig'), { recursive: true });
fs.mkdirSync(path.join(tmpDir, 'p6'), { recursive: true });
const roundKeys = ['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'];
for (const k of roundKeys) {
  fs.writeFileSync(path.join(tmpDir, 'orig', `${k}.md`), origRounds[k] + '\n', 'utf8');
  fs.writeFileSync(path.join(tmpDir, 'p6', `${k}.md`), p6Rounds[k] + '\n', 'utf8');
}
let diffText = '';
for (const k of roundKeys) {
  try {
    execSync(`git diff --no-index --unified=3 "orig/${k}.md" "p6/${k}.md"`, {
      cwd: tmpDir,
      encoding: 'utf8',
    });
  } catch (e: any) {
    if (e.stdout) diffText += String(e.stdout).replace(/^diff --git.*$/gm, `diff --git a/${k}.md b/${k}.md`);
  }
}
fs.rmSync(tmpDir, { recursive: true, force: true });
fs.writeFileSync(path.join(OUT_DIR, 'p6_vs_run78.diff'), diffText, 'utf8');

// --- Precompute ref/Strong maps per round and cumulatively in exact turn order ---
const refKey = (r: { book: string; chapter: number; verse: number }) =>
  `${String(r.book).replace(/^Psalm\b/i, 'Psalms')} ${r.chapter}:${r.verse}`.toLowerCase();

const p6AllRefs = new Set<string>();
const p6RefsByRound: Record<string, Set<string>> = {};
const p6StrongsByRound: Record<string, Set<string>> = {};
for (const k of roundKeys) {
  const s = new Set<string>();
  for (const ref of extractAllCanonicalKjvRefs(p6Rounds[k])) {
    const rk = refKey(ref);
    s.add(rk);
    p6AllRefs.add(rk);
  }
  p6RefsByRound[k] = s;
  p6StrongsByRound[k] = new Set<string>(
    (p6Rounds[k].match(/\b[GH]\d{1,5}\b/g) || []).map(t => t.toUpperCase()),
  );
}

const turnOrder = ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'];
const cumRefsByRound: Record<string, Set<string>> = {};
const cumStrongsByRound: Record<string, Set<string>> = {};
const runningRefs = new Set<string>();
const runningStrongs = new Set<string>();
for (const rk of turnOrder) {
  for (const v of p6RefsByRound[rk]) runningRefs.add(v);
  for (const t of p6StrongsByRound[rk]) runningStrongs.add(t);
  cumRefsByRound[rk] = new Set(runningRefs);
  cumStrongsByRound[rk] = new Set(runningStrongs);
}

const sheetToRoundKey: Record<string, string> = {
  C1: 'CR1', D1: 'DR1', C2: 'CR2', D2: 'DR2', C3: 'CR3', D3: 'DR3', C4: 'CR4', D4: 'DR4',
};

const allP6Text = roundKeys.map(k => p6Rounds[k]).join('\n');
const p6StrongsInText = new Set<string>(
  (allP6Text.match(/\b[GH]\d{1,5}\b/g) || []).map(t => t.toUpperCase()),
);
const allOrigStrongs = new Set<string>(
  roundKeys.flatMap(k => (origRounds[k].match(/\b[GH]\d{1,5}\b/g) || []).map(t => t.toUpperCase())),
);
const cutOnlyStrongs = [...allOrigStrongs].filter(t => !p6StrongsInText.has(t)).sort();
const cutOnlyStrongSet = new Set(cutOnlyStrongs);

const origAllRefs = new Set<string>();
for (const k of roundKeys) {
  for (const r of extractAllCanonicalKjvRefs(origRounds[k])) origAllRefs.add(refKey(r));
}
const cutOnlyRefs = [...origAllRefs].filter(rk => !p6AllRefs.has(rk)).sort();
const cutOnlyRefSet = new Set(cutOnlyRefs);

// 1. Canonical checklist (rebuilt live via extractCanonicalChecklist!)
const rebuiltChecklist = extractCanonicalChecklist(p6Rounds);
const hasD3 = rebuiltChecklist.defender_links.some(l => l.id === 'D3');
const hasC3 = rebuiltChecklist.challenger_links.some(l => l.id === 'C3');
if (!hasD3 || !hasC3) {
  throw new Error(`Rebuilt checklist missing D3 (${hasD3}) or C3 (${hasC3})`);
}

// 2. Verse sheets (cumulative UP TO THAT ROUND in turn order -- fixes Hebrews 2:16 in C2!)
const rebuiltVerseSheets: Record<string, Array<{ book: string; chapter: number; verse: number; text: string }>> = {};
const removedVerseSheetCounts: Record<string, number> = {};
for (const [sheetKey, rows] of Object.entries(cp.verse_sheets || {})) {
  const rk = sheetToRoundKey[sheetKey];
  const allowed = cumRefsByRound[rk] || new Set<string>();
  const arr = Array.isArray(rows) ? rows : [];
  const kept = arr.filter((row: any) => allowed.has(refKey(row)));
  rebuiltVerseSheets[sheetKey] = kept;
  removedVerseSheetCounts[sheetKey] = arr.length - kept.length;
}

// 3. L2 sheets (cumulative UP TO THAT ROUND in turn order; drop cut-only or future-round verse/Strong entries)
const rebuiltL2Sheets: Record<string, string> = {};
const removedL2Lines: Record<string, number> = {};
for (const [sk, raw] of Object.entries(cp.l2_sheets || {})) {
  const rk = sheetToRoundKey[sk];
  const allowedRefs = cumRefsByRound[rk] || new Set<string>();
  const allowedStrongs = cumStrongsByRound[rk] || new Set<string>();
  const lines = String(raw || '').split(/\r?\n/);
  let dropped = 0;
  const keptLines: string[] = [];
  for (const line of lines) {
    // 1. Standalone lexicon line: "G3898 paraplesios: ..."
    const mStrong = line.match(/^([GH]\d{1,5})\b/);
    if (mStrong) {
      const code = mStrong[1].toUpperCase();
      if (cutOnlyStrongSet.has(code) || !allowedStrongs.has(code)) {
        dropped++;
        continue;
      }
    }
    // 2. Per-verse header lines: "<Book Ch:V> -- ..."
    const mVerse = line.match(/^((?:[1-3]\s+)?[A-Za-z][A-Za-z\s]*?\s+\d+:\d+)\s+--\s+(.*)$/);
    if (mVerse) {
      const refs = extractAllCanonicalKjvRefs(mVerse[1]);
      if (refs.length > 0 && refs.some(r => cutOnlyRefSet.has(refKey(r)) || !allowedRefs.has(refKey(r)))) {
        dropped++;
        continue;
      }
      const rest = mVerse[2];
      // 2a. "<Book Ch:V> -- ALSO IN THIS VERSE (see gloss above): G3898 ..., G129 ..."
      const mAlso = rest.match(/^(ALSO IN THIS VERSE[^:]*:\s*)(.+)$/);
      if (mAlso) {
        const toks = mAlso[2].split(/,\s*/).filter(tok => {
          const mt = tok.match(/\b([GH]\d{1,5})\b/);
          if (!mt) return true;
          const code = mt[1].toUpperCase();
          return !cutOnlyStrongSet.has(code) && allowedStrongs.has(code);
        });
        if (toks.length === 0) {
          dropped++;
          continue;
        }
        keptLines.push(`${mVerse[1]} -- ${mAlso[1]}${toks.join(', ')}`);
        continue;
      }
      // 2b. "<Book Ch:V> -- G3606 ...: ..."
      const mVerseStrong = rest.match(/^([GH]\d{1,5})\b/);
      if (mVerseStrong) {
        const code = mVerseStrong[1].toUpperCase();
        if (cutOnlyStrongSet.has(code)) {
          dropped++;
          continue;
        }
      }
    }
    keptLines.push(line);
  }
  rebuiltL2Sheets[sk] = keptLines.join('\n');
  removedL2Lines[sk] = dropped;
}

// 4. grounding_full.l2 (rebuilt cleanly -- NO stale ...origL2 spreads!)
const origL2 = cp.grounding_full?.l2 || {};
const origL2Items = Array.isArray(origL2.items) ? origL2.items : [];
const keptL2Items = origL2Items
  .filter((it: any) => {
    const rk = String(it.round || '');
    const roundStrongs = p6StrongsByRound[rk] || new Set<string>();
    const words: Array<{ w?: string }> = Array.isArray(it.words) ? it.words : [];
    if (words.length === 0) return true;
    return words.every(wo => {
      const w = String(wo.w || '').toUpperCase();
      if (!w) return true;
      return !cutOnlyStrongSet.has(w) && roundStrongs.has(w);
    });
  })
  .map((it: any) => {
    const rk = String(it.round || '');
    const allowedRefs = cumRefsByRound[rk] || p6AllRefs;
    const origVerses: string[] = Array.isArray(it.verses) ? it.verses : [];
    const keptVerses = origVerses.filter(v => {
      const refs = extractAllCanonicalKjvRefs(String(v));
      return refs.length > 0 && refs.every(r => !cutOnlyRefSet.has(refKey(r)) && allowedRefs.has(refKey(r)));
    });
    return { ...it, verses: keptVerses };
  });

const origL2Tags = Array.isArray(origL2.tags) ? origL2.tags : [];
const keptL2Tags = origL2Tags.filter((it: any) => {
  const rk = String(it.round || '');
  const roundStrongs = p6StrongsByRound[rk] || new Set<string>();
  const words: Array<{ w?: string }> = Array.isArray(it.words) ? it.words : [];
  if (words.length === 0) return true;
  return words.every(wo => {
    const w = String(wo.w || '').toUpperCase();
    if (!w) return true;
    return !cutOnlyStrongSet.has(w) && roundStrongs.has(w);
  });
});

const origL2Gloss = Array.isArray(origL2.gloss) ? origL2.gloss : [];
const keptL2Gloss = origL2Gloss.filter((it: any) => {
  const rk = String(it.round || '');
  const roundStrongs = p6StrongsByRound[rk] || new Set<string>();
  const num = String(it.num || '').toUpperCase();
  if (!num) return true;
  return !cutOnlyStrongSet.has(num) && roundStrongs.has(num);
});

const origNotCounted = Array.isArray(origL2.not_counted) ? origL2.not_counted : [];
const keptNotCounted = keptL2Items
  .filter((it: any) => it.status === 'NOT COUNTED')
  .map((it: any) => {
    const w = (it.words || []).map((x: any) => x.w).join(', ');
    const vs = Array.isArray(it.verses) && it.verses.length > 0 ? ` (${it.verses.join(', ')})` : '';
    return `${it.round}: ${w}${vs} -- ${it.reason}`;
  });
const countedTotal = keptL2Items.filter((it: any) => it.status === 'COUNTED').length;

// Sync word/lexicon counts directly from rebuilt D4/C4 l2_sheets (no stale Run 78 numbers)
const d4L2Lines = String(rebuiltL2Sheets.D4 || '').split(/\r?\n/);
const rebuiltLexiconFetched = d4L2Lines.filter(l => /^[GH]\d{1,5}\b/.test(l)).length;
const rebuiltWordsFetched = d4L2Lines.filter(l => /^(?:[1-3]\s+)?[A-Za-z][A-Za-z\s]*?\s+\d+:\d+\s+--\s+[GH]\d{1,5}\b/.test(l)).length;
const rebuiltGlossAdded = keptL2Gloss
  .filter((it: any) => it.status === 'GLOSS ADDED')
  .map((it: any) => `- [${it.round}] ${it.num}: GLOSS ADDED -- added: ${it.added} -- quoted "${it.quote}"`);
const rebuiltCountsChecked = Number(origL2.counts_checked || 0);

const rebuiltL2ChkBlock = [
  `L2 WORD CHECK (computed by the system from original_words and lexicon_words): ${keptL2Items.length} tags checked (${countedTotal} COUNTED, ${keptNotCounted.length} NOT COUNTED; ${rebuiltWordsFetched} source words, ${rebuiltLexiconFetched} lexicon entries, ${rebuiltCountsChecked} Strong counts).`,
  ...(keptNotCounted.length > 0 ? ['NOT COUNTED [L2] TAGS:', ...keptNotCounted.map((s: string) => `- ${s}`)] : []),
  ...(rebuiltGlossAdded.length > 0 ? ['L2 GLOSS CHECK (GLOSS ADDED):', ...rebuiltGlossAdded] : []),
].join('\n');

const rebuiltL2 = {
  tags: keptL2Tags,
  gloss: keptL2Gloss,
  items: keptL2Items,
  counts: [],
  pkg_spc: [],
  l2chk_block: rebuiltL2ChkBlock,
  not_checked: 0,
  not_counted: keptNotCounted,
  unbound_cr4: 0,
  unbound_dr4: 0,
  words_fetched: rebuiltWordsFetched,
  counts_checked: rebuiltCountsChecked,
  lexicon_fetched: rebuiltLexiconFetched,
};

// 5. grounding_full.citation_check (rebuilt cleanly -- NO stale ...cc spreads!)
const rLabelToKey: Record<string, Record<string, string>> = {
  DEFENDER: { R1: 'CR1', R2: 'CR2', R3: 'CR3', R4: 'CR4' },
  CHALLENGER: { R1: 'DR1', R2: 'DR2', R3: 'DR3', R4: 'DR4' },
};
const origCitItems = cp.grounding_full?.citation_check?.items || [];
const rebuiltCitItems = origCitItems.filter((it: any) => {
  const rk = rLabelToKey[String(it.side || '').toUpperCase()]?.[String(it.round || '').toUpperCase()];
  if (!rk) return false;
  const refs = extractAllCanonicalKjvRefs(String(it.ref || ''));
  return refs.length > 0 && refs.every(r => !cutOnlyRefSet.has(refKey(r)) && p6RefsByRound[rk].has(refKey(r)));
});

const citMismatches = rebuiltCitItems.filter((it: any) => it.status !== 'MATCHES').length;
const citChecked = rebuiltCitItems.length;
const citMatches = citChecked - citMismatches;
const checkedRefSet = new Set<string>();
for (const it of rebuiltCitItems) {
  for (const r of extractAllCanonicalKjvRefs(String(it.ref || ''))) checkedRefSet.add(refKey(r));
}
const uniqueRefsCited = p6AllRefs.size;
const uniqueRefsChecked = checkedRefSet.size;
const citNotChecked = Math.max(0, uniqueRefsCited - uniqueRefsChecked);

// Recompute defender_new_verses_audit strictly from CR1..CR4 in p6Rounds
const defSeen = new Set<string>();
const defParts: string[] = [];
for (let i = 1; i <= 4; i++) {
  const rk = `CR${i}`;
  const rSet = p6RefsByRound[rk] || new Set<string>();
  let newCount = 0;
  for (const v of rSet) {
    if (!defSeen.has(v)) {
      defSeen.add(v);
      newCount++;
    }
  }
  defParts.push(`R${i}: ${newCount} new (${rSet.size} total)`);
}
const rebuiltDefenderAudit = `[AUDIT: DEFENDER NEW VERSES (P6b, record-only) -- ${defParts.join('; ')}; UNIQUE: ${defSeen.size}]`;

const rebuiltCitationBlock = [
  `KJV CITATION CHECK (1611 KJV): ${citChecked} verse quote(s) checked (${citMatches} match(es), ${citMismatches} wording difference(s), ${citNotChecked} of ${uniqueRefsCited} cited verse(s) cited by reference only without quote-check).`,
  'WORDING DIFFERENCES: (none)',
  rebuiltDefenderAudit,
].join('\n');

const rebuiltCitationCheck = {
  items: rebuiltCitItems,
  checked: citChecked,
  matches: citMatches,
  scanned: citChecked,
  item_cap: 1000,
  mismatches: citMismatches,
  l2chk_block: rebuiltL2ChkBlock,
  not_checked: citNotChecked,
  citation_block: rebuiltCitationBlock,
  not_counted_l2: keptNotCounted,
  l2_words_checked: keptL2Items.length,
  unique_refs_cited: uniqueRefsCited,
  synthesis_citation: {
    items: [],
    checked: uniqueRefsCited,
    matches: uniqueRefsCited,
    mismatches: 0,
  },
  unique_refs_checked: uniqueRefsChecked,
  defender_new_verses_audit: rebuiltDefenderAudit,
};

// Helper: normalize quote & round text for exact quote-existence verification (WALL-17827 #4, WALL-17836 #5)
const normQuote = (s: string) =>
  String(s || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
const p6NormByRound: Record<string, string> = {};
for (const k of roundKeys) p6NormByRound[k] = normQuote(p6Rounds[k]);
function quoteExistsInP6Round(round: string, quote: string): boolean {
  const rk = String(round || '').toUpperCase();
  if (!/^([CD]R[1-4])$/.test(rk)) return true;
  const qn = normQuote(quote);
  if (!qn) return true;
  return (p6NormByRound[rk] || '').includes(qn);
}

// 6. mid_debate_grants (drop any entry hitting a cut-only ref/Strong OR whose quote no longer exists in p6Rounds[round])
const rebuiltGrants: Record<string, any> = {};
const removedGrantEntries: Array<{ stage: string; round: string; quote: string; reason: string }> = [];
for (const [stageKey, val] of Object.entries(cp.mid_debate_grants || {})) {
  const v = val as any;
  const entries = Array.isArray(v?.entries) ? v.entries : [];
  const kept = entries.filter((e: any) => {
    const q = `${e.quote || ''} ${e.detail || ''}`;
    const refs = extractAllCanonicalKjvRefs(q);
    const hitsCutRef = refs.some(r => cutOnlyRefSet.has(refKey(r)));
    const hitsCutStrong = cutOnlyStrongs.some(t => new RegExp(`\\b${t}\\b`).test(q));
    const missingInRound = typeof e.quote === 'string' && !quoteExistsInP6Round(String(e.round || ''), e.quote);
    if (hitsCutRef || hitsCutStrong || missingInRound) {
      const reason = hitsCutRef
        ? 'CUT_ONLY_REF'
        : hitsCutStrong
          ? 'CUT_ONLY_STRONG'
          : 'DEAD_QUOTE_AFTER_CUT';
      removedGrantEntries.push({ stage: stageKey, round: String(e.round || ''), quote: String(e.quote || ''), reason });
      return false;
    }
    return true;
  });
  rebuiltGrants[stageKey] = { ...v, entries: kept };
}

// 7. Bad Testimony Dashboard judge-input audit & dead-quote filter (WALL-17836 #5)
// Post-judge outputs (phase2_sealed_statements, phase2_judge_acknowledgments, phase2_central_concede_answers,
// phase2_oversight_concede_answers, sign_offs) are NOT judge Call 1 inputs and are intentionally excluded.
const origBtd = cp.bad_testimony_dashboard || {};
const BTD_JUDGE_INPUT_KEYS = [
  'admin_step1',
  'backup_step1',
  'admin_step1_validation',
  'backup_step1_validation',
  'order7_sort',
  'order7_posture',
  'order7_keystone',
  'student_report',
  'phase2_ledger',
  'keystone_grants_entries',
  'missed_class1_candidates',
  'admin_sendback_decisions',
  'admin_sendback_step2',
  'admin_sendback_missed_class1_decisions',
  'backup_audit_flags',
  'backup_audit_step2',
];
const btdJudgeInputs: Record<string, any> = {};
const removedBtdGrants: Array<{ side: string; num: number | null; round: string; reason: string; quote: string }> = [];
const btdCutHits: Record<string, string[]> = {};
for (const k of BTD_JUDGE_INPUT_KEYS) {
  if (!(k in origBtd)) continue;
  let val = origBtd[k];
  if (k === 'keystone_grants_entries' && Array.isArray(val)) {
    val = val.map((kg: any) => {
      const grants = Array.isArray(kg?.grants) ? kg.grants : [];
      const keptGrants = grants.filter((g: any) => {
        const missing = typeof g?.quote === 'string' && !quoteExistsInP6Round(String(g?.round || ''), g.quote);
        if (missing) {
          removedBtdGrants.push({
            side: String(kg?.side || ''),
            num: typeof g?.num === 'number' ? g.num : null,
            round: String(g?.round || ''),
            reason: 'DEAD_QUOTE_AFTER_CUT',
            quote: String(g?.quote || ''),
          });
          return false;
        }
        return true;
      });
      return { ...kg, grants: keptGrants };
    });
  }
  const s = JSON.stringify(val);
  const hits: string[] = [];
  for (const t of cutOnlyStrongs) {
    if (new RegExp(`\\b${t}\\b`).test(s)) hits.push(`STRONG:${t}`);
  }
  for (const r of extractAllCanonicalKjvRefs(s)) {
    const rk = refKey(r);
    if (cutOnlyRefSet.has(rk)) hits.push(`REF:${rk}`);
  }
  if (hits.length > 0) {
    btdCutHits[k] = [...new Set(hits)].sort();
  }
  btdJudgeInputs[k] = val;
}

// Assemble full rebuiltReports payload
const rebuiltReports = {
  fixture: 'COMMIT12_P6_RUN78_D3_C3_STRIPPED',
  test_file_only: true,
  source_run_token: wrap.run_token,
  cut_only_refs: cutOnlyRefs,
  cut_only_strongs: cutOnlyStrongs,
  removed_verse_sheet_counts: removedVerseSheetCounts,
  removed_l2_sheet_lines: removedL2Lines,
  removed_citation_check_items: origCitItems.length - rebuiltCitItems.length,
  removed_l2_items: origL2Items.length - keptL2Items.length,
  removed_l2_tags: origL2Tags.length - keptL2Tags.length,
  removed_l2_gloss: origL2Gloss.length - keptL2Gloss.length,
  removed_l2_not_counted: origNotCounted.length - keptNotCounted.length,
  removed_grant_entries: removedGrantEntries,
  removed_btd_grants: removedBtdGrants,
  btd_judge_input_cut_hits: btdCutHits,
  btd_note: 'Run 78 bad_testimony_dashboard post-judge outputs (phase2_sealed_statements, phase2_judge_acknowledgments, sign_offs, central/oversight answers) excluded. Judge-input BTD fields filtered for dead cut quotes and audited against v3 cut-only refs/Strongs.',
  checklist_has_D3: hasD3,
  checklist_has_C3: hasC3,
  leak_checks_passed: true,
  canonical_checklist: rebuiltChecklist,
  verse_sheets: rebuiltVerseSheets,
  l2_sheets: rebuiltL2Sheets,
  grounding_full: {
    citation_check: rebuiltCitationCheck,
    l2: rebuiltL2,
  },
  mid_debate_grants: rebuiltGrants,
  bad_testimony_dashboard_judge_inputs: btdJudgeInputs,
};

// --- FULL RECURSIVE LEAK SCAN across p6Rounds AND the ENTIRE rebuiltReports object ---
// Exclude ONLY the explicit metadata audit arrays/notes naming what was removed.
const leakHits: Array<{ path: string; hit: string }> = [];
const SKIP_KEYS = new Set(['cut_only_refs', 'cut_only_strongs', 'removed_grant_entries', 'removed_btd_grants', 'btd_judge_input_cut_hits', 'btd_note']);
function scanRecursive(val: unknown, currentPath: string) {
  if (typeof val === 'string') {
    for (const t of cutOnlyStrongs) {
      if (new RegExp(`\\b${t}\\b`).test(val)) {
        leakHits.push({ path: currentPath, hit: `STRONG:${t}` });
      }
    }
    for (const r of extractAllCanonicalKjvRefs(val)) {
      const rk = refKey(r);
      if (cutOnlyRefSet.has(rk)) {
        leakHits.push({ path: currentPath, hit: `REF:${rk}` });
      }
    }
    if (/\b333 verse quote\(s\)|\b112 tags checked\b|\b2092\b/.test(val)) {
      leakHits.push({ path: currentPath, hit: 'STALE_RUN78_COUNT' });
    }
    return;
  }
  if (Array.isArray(val)) {
    val.forEach((el, i) => scanRecursive(el, `${currentPath}[${i}]`));
    return;
  }
  if (val && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) {
      if (SKIP_KEYS.has(k)) continue;
      scanRecursive(v, currentPath ? `${currentPath}.${k}` : k);
    }
  }
}
scanRecursive(p6Rounds, 'p6_rounds');
scanRecursive(rebuiltReports, 'rebuiltReports');

// Extra check: Hebrews 2:16 MUST NOT appear prematurely in verse_sheets.C2 or l2_sheets.C2
const c2VsLeaks = (rebuiltVerseSheets.C2 || []).some(
  r => r.book.toLowerCase() === 'hebrews' && r.chapter === 2 && r.verse === 16,
);
if (c2VsLeaks) leakHits.push({ path: 'rebuiltReports.verse_sheets.C2', hit: 'PREMATURE_REF:hebrews 2:16' });
if (/Hebrews\s+2:16/i.test(String(rebuiltL2Sheets.C2 || ''))) {
  leakHits.push({ path: 'rebuiltReports.l2_sheets.C2', hit: 'PREMATURE_REF:hebrews 2:16' });
}

// Extra check (WALL-17836 #4): ZERO occurrences of /\b(fixture|test|p6)\b/i in ANY judge-facing or enforcer-facing text field
const blindHits: Array<{ path: string; hit: string }> = [];
function scanBlind(val: unknown, currentPath: string) {
  if (typeof val === 'string') {
    // Allowlist ONLY exact pre-existing Run 78 corpus/press tokens (never test labels)
    let scrubbed = val.replace(/in the original sense of fixture;/g, '');
    if (currentPath === 'canonical_checklist.challenger_links[3].claim') {
      scrubbed = scrubbed.replace(/P5 and P6\./g, '');
    }
    if (currentPath === 'canonical_checklist.collisions[5].id') {
      scrubbed = scrubbed.replace(/^P6$/, '');
    }
    const m = scrubbed.match(/\b(fixture|test|p6)\b/gi);
    if (m) blindHits.push({ path: currentPath, hit: m.join(',') });
    return;
  }
  if (Array.isArray(val)) {
    val.forEach((el, i) => scanBlind(el, `${currentPath}[${i}]`));
    return;
  }
  if (val && typeof val === 'object') {
    for (const [k, v] of Object.entries(val)) {
      scanBlind(v, `${currentPath}.${k}`);
    }
  }
}
scanBlind(rebuiltCitationBlock, 'citation_block');
scanBlind(rebuiltL2ChkBlock, 'l2chk_block');
scanBlind(rebuiltVerseSheets, 'verse_sheets');
scanBlind(rebuiltL2Sheets, 'l2_sheets');
scanBlind(rebuiltChecklist, 'canonical_checklist');
scanBlind(rebuiltGrants, 'mid_debate_grants');
// Also check p6_rounds (allowing only original Run 78 DR3 press labels "P5 and P6" / "P6 (LINK 4), Job 14:1")
for (const [rk, txt] of Object.entries(p6Rounds)) {
  const scrubbed = rk === 'DR3' ? txt.replace(/P5 and P6\.|### P6 \(LINK 4\), Job 14:1|MEANS \[CR3\] P6:/g, '') : txt;
  scanBlind(scrubbed, `p6_rounds.${rk}`);
}
if (blindHits.length > 0) {
  throw new Error(`BLIND HEADING CHECK FAILED (${blindHits.length}): ${JSON.stringify(blindHits.slice(0, 20))}`);
}

// Extra check: ZERO dead { round, quote } entries anywhere in mid_debate_grants OR bad_testimony_dashboard_judge_inputs
const deadQuoteHits: Array<{ path: string; round: string; quote: string }> = [];
function scanDeadQuotes(val: unknown, currentPath: string) {
  if (Array.isArray(val)) {
    val.forEach((el, i) => scanDeadQuotes(el, `${currentPath}[${i}]`));
    return;
  }
  if (val && typeof val === 'object') {
    const o = val as Record<string, unknown>;
    if (typeof o.round === 'string' && /^([CD]R[1-4])$/i.test(o.round) && typeof o.quote === 'string' && o.quote.trim().length > 0) {
      if (!quoteExistsInP6Round(o.round, o.quote)) {
        deadQuoteHits.push({ path: currentPath, round: o.round, quote: o.quote.slice(0, 120) });
      }
    }
    for (const [k, v] of Object.entries(o)) {
      scanDeadQuotes(v, `${currentPath}.${k}`);
    }
  }
}
scanDeadQuotes(rebuiltGrants, 'mid_debate_grants');
scanDeadQuotes(btdJudgeInputs, 'bad_testimony_dashboard_judge_inputs');
if (deadQuoteHits.length > 0) {
  throw new Error(`DEAD QUOTE CHECK FAILED (${deadQuoteHits.length}): ${JSON.stringify(deadQuoteHits.slice(0, 20))}`);
}

if (leakHits.length > 0) {
  throw new Error(`FULL RECURSIVE LEAK CHECK FAILED (${leakHits.length}): ${JSON.stringify(leakHits.slice(0, 20))}`);
}

fs.writeFileSync(
  path.join(OUT_DIR, 'p6_reports_rebuilt.json'),
  JSON.stringify(rebuiltReports, null, 2) + '\n',
  'utf8',
);

const diffLineCount = diffText.split(/\r?\n/).filter((l, i, arr) => i < arr.length - 1 || l.length > 0).length;
console.log('=== P6 FIXTURE BUILT SUCCESSFULLY (FULL RECURSIVE LEAK SCAN = 0 HITS) ===');
console.log('cut_only_refs:', cutOnlyRefs);
console.log('cut_only_strongs:', cutOnlyStrongs);
console.log('removed_verse_sheet_counts:', removedVerseSheetCounts);
console.log('removed_l2_sheet_lines:', removedL2Lines);
console.log('citation_check.items:', origCitItems.length, '->', rebuiltCitItems.length, 'unique_cited:', uniqueRefsCited, 'unique_checked:', uniqueRefsChecked, 'not_checked:', citNotChecked);
console.log('defender_new_verses_audit:', rebuiltDefenderAudit);
console.log('l2.items:', origL2Items.length, '->', keptL2Items.length, 'l2.tags:', origL2Tags.length, '->', keptL2Tags.length, 'l2.gloss:', origL2Gloss.length, '->', keptL2Gloss.length);
console.log('l2.not_counted:', origNotCounted.length, '->', keptNotCounted.length);
console.log('l2 words_fetched/lexicon_fetched/counts_checked:', rebuiltWordsFetched, rebuiltLexiconFetched, rebuiltCountsChecked);
console.log('removed_grant_entries:', removedGrantEntries.length);
console.log('removed_btd_grants:', removedBtdGrants.length);
console.log('dead_quote_hits: 0');
console.log('checklist defender_links:', rebuiltChecklist.defender_links.map(l => l.id).join(','));
console.log('checklist challenger_links:', rebuiltChecklist.challenger_links.map(l => l.id).join(','));
console.log('checklist pressed_verses:', rebuiltChecklist.pressed_verses.length, 'collisions:', rebuiltChecklist.collisions.length);
console.log('diff lines:', diffLineCount);
console.log('leak_hits: 0');
