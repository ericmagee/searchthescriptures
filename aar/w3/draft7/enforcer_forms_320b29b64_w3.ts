import fs from 'node:fs';
const root = process.argv[2];
const cp = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).checkpoint;
const combos: Record<string,string>[] = [
 {},
 { JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true' },
 { JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true' },
];
for (const c of combos) {
  for (const k of ['JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED','JUDGES_LAYERS_RULE_ENABLED','READERS_ENFORCERS_LAYERS_RULE_ENABLED']) delete process.env[k];
  Object.assign(process.env, c);
  const p: any = await import(root + '/supabase/functions/debate-engine-ts/prompts/panel_prompts.ts');
  const v: any = await import(root + '/supabase/functions/debate-engine-ts/core/verdict_ledger.ts');
  const checklist = v.extractCanonicalChecklist(cp.rounds);
  const ce = p.buildCentralEnforcerMessages(cp.rounds, checklist, '');
  const fo = p.buildFinalOversightMessages(cp.rounds, [{ seat: 'sol', item_id: 'P1', kind: 'collision', final_grade: 'DEFENDER_LINK_BROKEN', blind_majority_disagreed: false }], [], '');
  for (const [n, m] of [['CENTRAL ENFORCER', ce], ['FINAL OVERSIGHT', fo]] as any) {
    const t = m.map((x: any) => x.content).join('\n');
    const cnt = (s: string) => t.split(s).length - 1;
    console.log(`${n} | weigh first ${c.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED ? 'ON' : 'OFF'} | readers and enforcers layers ${c.READERS_ENFORCERS_LAYERS_RULE_ENABLED ? 'ON' : 'OFF'} | rule heading ${cnt('WEIGH FIRST, THEN GRADE')} | words "Fill \`meanings\`" ${cnt('Fill `meanings`')} | words "\`rows_answered\` answers" ${cnt('`rows_answered` answers')} | field "meanings": in form ${cnt('"meanings":')} | field "rows_answered": in form ${cnt('"rows_answered":')} | "links" in layers form ${cnt('"links":"...","l4"')} | \`links\` rule line ${cnt('`links`, for each lower layer shown')} | "The checklist prints the rows" ${cnt('The checklist prints the rows')} | rows_laid keys in user text ${cnt('"rows_laid"')} | laid_rows ${cnt('laid_rows')} | FULL CANONICAL CHECKLIST ${cnt('CHECKLIST')}`);
  }
  if (c.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED && !c.READERS_ENFORCERS_LAYERS_RULE_ENABLED) { console.log('CHECKLIST KEYS pressed[0]:', Object.keys(checklist.pressed_verses?.[0] || {}).join(','), '| collisions[0]:', Object.keys(checklist.collisions?.[0] || {}).join(',')); }
}
