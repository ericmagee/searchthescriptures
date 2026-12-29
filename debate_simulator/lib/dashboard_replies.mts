// The replies the Dashboard's readers gave in a live debate, for each call by its name. The two admins' replies are stored whole. The two Terra readers' replies (sort of the facts, keystone lines) are stored as read by the engine, so they are written back into the form they were asked for.
export function dashboardReplies(D: any): Record<string, string> {
  const out: Record<string, string> = {}; const good = (r: any) => (r?.attempts || []).filter((a: any) => a.status === 'OK' && a.raw_text).at(-1)?.raw_text;
  for (const [n, r] of Object.entries<any>(D?.phase2_readings_by_round || {})) for (const [p, field, who] of [['P1', 'p1_admin', 'GLM'], ['P1', 'p1_backup', 'LUNA'], ['P2', 'p2_backup_audit', 'LUNA'], ['P3', 'p3_admin_sendback', 'GLM'], ['P5', 'p5_admin', 'GLM'], ['P5', 'p5_backup', 'LUNA']]) { const t = good(r[field]); if (t) out[`BAD_TESTIMONY_${p}_${n}_${who}`] = p === 'P5' ? withNewFields(t, D?.phase2_ledger || []) : t; }
  for (const x of ['c', 'd']) {
    const X = `TERRA_${x.toUpperCase()}`; const signed = D?.order7_posture?.[`terra_${x}_reply`]; if (signed) out[`ACCEPT_READER_POSTURE_ORDER7_${X}`] = signed;
    const facts = (D?.order7_sort?.facts || []).map((f: any) => f[`terra_${x}`]).filter(Boolean); if (facts.length) out[`ORDER7_SORT_${X}`] = JSON.stringify({ items: facts });
    for (const [side, k] of Object.entries<any>(D?.order7_keystone || {})) { const items = (k.reader_answers || []).filter((a: any) => a[`terra_${x}`]).map((a: any) => ({ num: a.line_num, line: a.line, ...a[`terra_${x}`] })); if (items.length) out[`ORDER7_KEYSTONE_${side}_${X}`] = JSON.stringify({ items }); }
  }
  return out;
}
/** A refusal stored before 12-29 lacks the two fields that the live form asks for since 9d4a8ef13 (read together, words not reached); without them the engine no longer takes it. They are filled from the refusal's own layers and the charged line, so that a stored refusal stays the refusal it was. Its decision, reason and `fails` are not touched. A stored reply that has the fields is given as it is. */
export function withNewFields(reply: string, ledger: any[]): string {
  const i = reply.indexOf('{'), j = reply.lastIndexOf('}'); let o: any; try { o = JSON.parse(reply.slice(i, j + 1)); } catch { return reply; } if (!Array.isArray(o?.items)) return reply;
  let filled = false; for (const x of o.items) { if (!(x.response === 'NONE' || x.carries === 'NOT CARRIED') || 'together' in x) continue; const l = x.layers || {}, rows = [...new Set([l.l1, l.l2, l.l3, x.response_quote].flatMap(t => String(t || '').match(/(?:[1-3] )?[A-Z][a-z]+ \d+:\d+(?:-\d+)?|\b[GH]\d{1,4}\b/g) || []))]; const step = String(ledger.find(e => e.num === x.num)?.quote || ''); if (rows.length < 2 || !step) continue; x.together = `${rows.join(', ')} are read together.`; x.unreached = step; filled = true; }
  return filled ? reply.slice(0, i) + JSON.stringify(o) + reply.slice(j + 1) : reply;
}
