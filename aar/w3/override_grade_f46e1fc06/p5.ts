const root = process.argv[2]; const tag = process.argv[3];
const fs = await import('node:fs'); const crypto = await import('node:crypto');
const h = (s: string) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);
const setEnv = (o: Record<string,string>) => { for (const k of ['JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED','OVERRIDE_KEYSTONE_FACT_ENABLED','JUDGES_LAYERS_RULE_ENABLED','BAD_TESTIMONY_VIOLATIONS_ENABLED','ORDER7_KEYSTONE_CONCEDE_ENABLED','ORDER7_LAYERS_ENFORCEMENT_ENABLED']) delete process.env[k]; Object.assign(process.env, o); };
const LIVE = { JUDGES_LAYERS_RULE_ENABLED:'true', BAD_TESTIMONY_VIOLATIONS_ENABLED:'true', ORDER7_KEYSTONE_CONCEDE_ENABLED:'true', ORDER7_LAYERS_ENFORCEMENT_ENABLED:'true' };
const V = await import(root + '/core/verdict_ledger.ts');
const P = await import(root + '/prompts/panel_prompts.ts');
const D = await import(root + '/core/bad_testimony_dashboard.ts');
const F = 'that Mary is of the house of David';
const a = JSON.parse(fs.readFileSync(process.env.SCR + '/fb/r78.json', 'utf8')); const dash = a.dash;
const b = JSON.parse(fs.readFileSync(process.env.SCR + '/fb/r78j.json', 'utf8'));
const ent = dash.phase2_entered_conceded;
const out = (o: any) => { const { verdict_tag, result_word, defense_standing, challenge_standing, keystone, chal_keystone, def_breakdown, chal_breakdown } = o; return JSON.stringify({ verdict_tag, result_word, defense_standing, challenge_standing, keystone, chal_keystone, d: def_breakdown, c: chal_breakdown }); };
const states: Record<string, Record<string,string>> = { LIVE_OFF: LIVE, WF_ONLY: { ...LIVE, JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED:'true' }, FACT_ON: { ...LIVE, OVERRIDE_KEYSTONE_FACT_ENABLED:'true' }, FACT_NO_LAYERS: { OVERRIDE_KEYSTONE_FACT_ENABLED:'true' } };
for (const [sn, env] of Object.entries(states)) {
  setEnv(env);
  console.log(`## ${tag} ${sn}`);
  if (D.overrideKeystoneFactEnabled) console.log('switch fn', D.overrideKeystoneFactEnabled());
  for (const r of ['judge','central_enforcer','final_oversight']) { const t = P.buildPhase2B3RuleText(r); console.log('B3', r, h(t), 'has fact field rule:', t.includes('`fact`')); }
  for (const j of b.judges) {
    const L = j.ledger; const ca0 = L.concede_answers || [];
    const ov = ca0.find((c: any) => c.answer === 'OVERRIDE');
    const variants: Record<string, any[]> = { stored: ca0 };
    if (ov) { const ag = { ...ov, answer: 'AGREE' };
      variants.agree_then_override = [ag, ov]; variants.override_then_agree = [ov, ag];
      variants.override_flag_missing = [{ ...ov, override_missing_fact: true }];
      variants.override_held = [{ ...ov, override_sendback_status: 'HELD_SENDBACK_FAILED' }];
      variants.override_with_fact = [{ ...ov, fact: F }];
      variants.agree_only = [ag]; }
    for (const [vn, ca] of Object.entries(variants)) { const o = V.deriveSeatOutcome({ ...L, concede_answers: ca }, { entered_conceded_links: ent, concede_answers: ca }); console.log('OUT', j.seat, vn, h(out(o)), o.result_word, o.challenge_standing, 'chal conceded', o.chal_breakdown?.conceded); }
    const val = D.validateConcedeAnswersVsAcknowledgment(ca0, L.dashboard_acknowledgment || [], ent, dash.phase2_ledger, dash, 'judge');
    console.log('VAL', j.seat, val.defects.map((d: any) => d.code).join(',') || 'none');
    if (D.stampJudgeOverrideMissingFactNotices && ov) for (const done of [true, false]) { const L2 = JSON.parse(JSON.stringify(L)); D.stampJudgeOverrideMissingFactNotices(L2, j.seat, val.defects, done); const c = L2.concede_answers.find((c: any) => c.answer === 'OVERRIDE'); const o = V.deriveSeatOutcome(L2, { entered_conceded_links: ent }); console.log('STAMP', j.seat, 'sendback done', done, 'missing', c.override_missing_fact, 'status', c.override_sendback_status, '->', o.result_word, 'chal conceded', o.chal_breakdown?.conceded, '|', (c.override_missing_fact_notice || '').slice(0, 90)); }
  }
  if (D.applyEnforcerOverrideFactConsequence) for (const role of ['central_enforcer','final_oversight'] as const) { const ans = role === 'central_enforcer' ? dash.phase2_central_concede_answers : dash.phase2_oversight_concede_answers; const val = D.validateConcedeAnswersVsAcknowledgment(ans, [], ent, dash.phase2_ledger, dash, role); for (const reached of [true, false]) { const r = D.applyEnforcerOverrideFactConsequence(ans, val.defects, role, reached); console.log('ENF', role, 'defects', val.defects.map((d: any) => d.code).join(',') || 'none', 'reached', reached, 'entered', r.entered.length, 'not_entered', r.not_entered.map((x: any) => `${x.id}:${x.status || ''}:${x.reason}`).join(';') || 'none'); } }
}
setEnv(states.FACT_ON);
if (V.overrideFactMatchesEntryFacts) { for (const g of [`\u201C${F}\u201D`, `\u2018${F}\u2019`, `\u201C${F}.\u201D`, `"${F}".`, `\u201C${F}\u201D.`, F, `${F}.`, ` ${F.toUpperCase()} `, 'that Mary descends from David', 'Mary is of the house of David', `${F} by Nathan`, '', '.', '"".']) console.log('MATCH', JSON.stringify(g), V.overrideFactMatchesEntryFacts(g, [F]));
  console.log('MATCH two', V.overrideFactMatchesEntryFacts(`\u201C${F}\u201D and \u201Cx y\u201D`, [F, 'x y']), V.overrideFactMatchesEntryFacts([F, 'x y'], [F, 'x y']), 'one of two:', V.overrideFactMatchesEntryFacts(F, [F, 'x y'])); }
if (P.buildKeystoneOverrideMissingFactSendBackLine) { console.log(P.buildKeystoneOverrideMissingFactSendBackLine('CK', [F], 'judge')); console.log(P.buildKeystoneOverrideMissingFactSendBackLine('CK', ['A', 'B'], 'central_enforcer')); }
