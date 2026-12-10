import { applyCureReplyEdits } from './supabase/functions/debate-engine-ts/core/panel_cure_audit.ts';
const J = ['RESULT: CHALLENGER WINS -- x','CLAUSE: BROKEN-1 -- n=5 w=0 k=1','KEYSTONE: D3 -- BROKEN -- x','WHICH HOLDS: CHALLENGER -- x','COLLISION POINTS:','D1 vs C1 (Matthew 1:25): DEFENDER LINK BROKEN -- why -- POINT: P1 -- GROUND: g','D2 vs C2 (Luke 1:34): DEFENDER LINK BROKEN -- why -- POINT: P2 -- GROUND: g','ROUND TALLY:','P1 (D1 vs C1): CHALLENGER','P2 (D2 vs C2): CHALLENGER','TALLY TOTAL: DEFENDER 0 | CHALLENGER 2 | SPLIT 0','FINAL: CHALLENGER'].join('\n');
const run = (name, items, reply) => { const r = applyCureReplyEdits(J, reply, items); console.log(name, 'applied', r.applied_count, JSON.stringify(r.notes)); };
// 1 pair no item names, sent with K-G8 naming KEYSTONE + K-TALLY
run('1_unnamed_pair', [{rule:'K-TALLY',line:'P1 (D1 vs C1): CHALLENGER'},{rule:'K-G8',line:'KEYSTONE: D3 -- BROKEN -- x'}], 'CHANGE TO: D2 vs C2 (Luke 1:34): STANDS -- why -- POINT: P2 -- GROUND: g');
// 2 named pair
run('2_named_pair', [{rule:'K-G4',line:'D2 vs C2 (Luke 1:34): DEFENDER LINK BROKEN -- why'}], 'CHANGE TO: D2 vs C2 (Luke 1:34): STANDS -- why -- POINT: P2 -- GROUND: g');
// 3 K-G8 item naming KEYSTONE only; reply changes RESULT and WHICH HOLDS
run('3_KG8_result', [{rule:'K-G8',line:'KEYSTONE: D3 -- BROKEN -- x'}], 'CHANGE TO: RESULT: DEFENDER WINS -- y\nCHANGE TO: WHICH HOLDS: DEFENDER -- y');
// 4 K-S item naming CLAUSE line only; reply changes RESULT and KEYSTONE
run('4_KS_result_keystone', [{rule:'K-S',line:'CLAUSE: BROKEN-1 -- n=5 w=0 k=1'}], 'CHANGE TO: RESULT: DEFENDER WINS -- y\nCHANGE TO: KEYSTONE: D3 -- STANDS -- y\nCHANGE TO: WHICH HOLDS: DEFENDER -- y');
// 5 K-G1 item naming a pair line only; reply changes WHICH HOLDS, RESULT, KEYSTONE
run('5_KG1', [{rule:'K-G1',line:'D1 vs C1 (Matthew 1:25): DEFENDER LINK BROKEN -- why'}], 'CHANGE TO: RESULT: DEFENDER WINS -- y\nCHANGE TO: KEYSTONE: D3 -- STANDS -- y\nCHANGE TO: WHICH HOLDS: DEFENDER -- y');
// 6 item whose quoted line text mentions another pair in prose
run('6_prose_pair', [{rule:'K-G4',line:'D1 vs C1 (Matthew 1:25): DEFENDER LINK BROKEN -- as at D2 vs C2'}], 'CHANGE TO: D2 vs C2 (Luke 1:34): STANDS -- why -- POINT: P2 -- GROUND: g');
