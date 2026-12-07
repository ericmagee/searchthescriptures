import fs from 'node:fs';
const { ert386 } = await import(process.argv[2] + '/supabase/functions/debate-engine-ts/core/panel_pipeline.ts');
const { expectedStandingForCount } = await import(process.argv[2] + '/supabase/functions/debate-engine-ts/core/panel_cure_audit.ts');
const r = JSON.parse(fs.readFileSync(process.argv[3])).find(x => x.row.id === 1354).row;
const base = { verdict_tag: r.verdict_tag, defense_standing: r.defense_standing, challenge_standing: r.challenge_standing, conceded_links: r.conceded_links, challenger_conceded_links: r.challenger_conceded_links };
console.log('stored fields ->', ert386(r.verdict_raw, r.judge_seat, base).word);
let exp; try { exp = expectedStandingForCount(5, 6); } catch (e) { exp = 'ERR ' + e.message; }
console.log('expectedStandingForCount(5,6) =', exp);
console.log('count fields ->', ert386(r.verdict_raw, r.judge_seat, { ...base, challenge_standing: 'COLLAPSED', challenger_conceded_links: 5 }).word);
