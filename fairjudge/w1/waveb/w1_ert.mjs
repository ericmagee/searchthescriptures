import fs from 'node:fs';
const WT = process.argv[2];
const { ert386, rd386 } = await import(WT + '/supabase/functions/debate-engine-ts/core/panel_pipeline.ts');
const rows = JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
let n8n = 0, exact = 0;
for (const { row: r } of rows) {
  const raw = String(r.verdict_raw || '');
  const tags = [...raw.matchAll(/\[AUDIT v61: ENGINE RESULT[^\]]*\]/g)].map(m => m[0]);
  const f = { verdict_tag: r.verdict_tag, defense_standing: r.defense_standing, challenge_standing: r.challenge_standing, conceded_links: r.conceded_links, challenger_conceded_links: r.challenger_conceded_links };
  const brokenLines = (raw.match(/CHALLENGER LINK BROKEN/g) || []).length;
  if (tags.length) {
    n8n++;
    const exp = tags[tags.length - 1];
    const stripped = raw.replace(/\n?\[AUDIT v61: ENGINE RESULT[^\]]*\]\s*$/, '');
    const g = ert386(stripped, r.judge_seat, f);
    const ok = g.tag === exp; if (ok) exact++;
    const expWord = (exp.match(/WORD: ([A-Z ]+?);/) || [])[1];
    console.log(`n8n ${r.id} ${r.judge_seat} ${r.verdict_tag} D=${r.defense_standing} C=${r.challenge_standing} CLB=${brokenLines} live=${expWord} new=${g.word} ${ok ? 'EXACT' : 'DIFF'}${stripped.length === raw.length ? ' (tag not at end; strip no-op)' : ''}`);
    if (!ok) { console.log('   exp: ' + exp.slice(0, 400)); console.log('   got: ' + g.tag.slice(0, 400)); }
  } else {
    const g = ert386(raw, r.judge_seat, f, null, { skipIfIdentical: true });
    console.log(`TS  ${r.id} ${r.judge_seat} ${r.verdict_tag} D=${r.defense_standing} C=${r.challenge_standing} CLB=${brokenLines} new=${g.word} stamped=${g.updatedRaw.includes('WORD: ' + g.word)}`);
    console.log('   tag: ' + g.tag);
  }
}
console.log(`n8n exact ${exact}/${n8n}`);
