import fs from 'node:fs';
const { __RL } = await import(process.argv[2] + '/supabase/functions/debate-engine-ts/core/rl.ts');
const rows = JSON.parse(fs.readFileSync(process.argv[3]));
for (const id of [1353,1354,1355,1359,1360,1361,1362,1363,1364]) {
  const r = rows.find(x=>x.row.id===id).row;
  const got = [];
  for (const line of r.verdict_raw.split('\n')) { const p = __RL.readLine(line); if (p.form==='CONCEDED' || p.form==='STANDING') got.push(p.form+':'+JSON.stringify(p.f)); }
  console.log(id, r.judge_seat, 'stored', r.conceded_links, r.challenger_conceded_links, r.challenge_standing, '|', got.join(' ; ').slice(0,400));
}
