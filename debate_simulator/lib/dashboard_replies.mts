// The replies the Dashboard's readers gave in a live debate, for each call by its name. The two admins' replies are stored whole. The two Terra readers' replies (sort of the facts, keystone lines) are stored as read by the engine, so they are written back into the form they were asked for.
export function dashboardReplies(D: any): Record<string, string> {
  const out: Record<string, string> = {}; const good = (r: any) => (r?.attempts || []).filter((a: any) => a.status === 'OK' && a.raw_text).at(-1)?.raw_text;
  for (const [n, r] of Object.entries<any>(D?.phase2_readings_by_round || {})) for (const [p, field, who] of [['P1', 'p1_admin', 'GLM'], ['P1', 'p1_backup', 'LUNA'], ['P2', 'p2_backup_audit', 'LUNA'], ['P3', 'p3_admin_sendback', 'GLM'], ['P5', 'p5_admin', 'GLM'], ['P5', 'p5_backup', 'LUNA']]) { const t = good(r[field]); if (t) out[`BAD_TESTIMONY_${p}_${n}_${who}`] = t; }
  for (const x of ['c', 'd']) {
    const X = `TERRA_${x.toUpperCase()}`; const signed = D?.order7_posture?.[`terra_${x}_reply`]; if (signed) out[`ACCEPT_READER_POSTURE_ORDER7_${X}`] = signed;
    const facts = (D?.order7_sort?.facts || []).map((f: any) => f[`terra_${x}`]).filter(Boolean); if (facts.length) out[`ORDER7_SORT_${X}`] = JSON.stringify({ items: facts });
    for (const [side, k] of Object.entries<any>(D?.order7_keystone || {})) { const items = (k.reader_answers || []).filter((a: any) => a[`terra_${x}`]).map((a: any) => ({ num: a.line_num, line: a.line, ...a[`terra_${x}`] })); if (items.length) out[`ORDER7_KEYSTONE_${side}_${X}`] = JSON.stringify({ items }); }
  }
  return out;
}
