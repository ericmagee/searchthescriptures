import sys
P={'09.2':(428,'ebb71734622b90dddec31e64f877e718',49688,'3dafb6c872cbc6fa300c62470d1f8f6b',49797),
   '09.3':(429,'8896c2c9cfc6a966fc1bc5d0ab3bf7b1',46910,'57140f7a5185227954a89bae44fd9015',47019),
   '09.4':(430,'f67ef577b48ae6659e587aafa5223129',43013,'2256fe9f9e88d8f80debcaeef5e3e20d',43122)}
part,poll,PRESS,ROW,CARD,TRUEW=sys.argv[1:7]
V,BM,BL,NM,NL=P[part]
OLD=", and the backup seat glm (z-ai/glm-5.3, through OpenRouter) when luna''s family debates in the run."
NEW=", and, when luna cannot enforce (its family debates in the run, it has no active row, or it runs a debater''s model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm."
log=f"ASK 700 engine manual repair, part {part}, the enforcer chain after Revision 20. Card \"Write part {part}\" pressed {PRESS} CST 2026-12-02 (card {CARD}; md_notes_rulings row {ROW}). Base version {V} md5 {BM} length {BL}. New stored content md5 {NM} length {NL}. One clause of the HOW TO READ line replaced: the backup enforcer seat glm gives way to the chain luna, grok, neon with its three pass-over conditions; no other word changed. Reads: Resolve Seats on live 1422ee06 by W1 (Walls 13669 and 13678 item 3); model_config rows luna, grok, neon active. Grade: {TRUEW}. File /mnt/project-files/manual1201/w3/a700/card_text_700_09.2_09.3_09.4_enforcer.md. No engine change by this write. Run state: W4 polled no run live {poll}. Revert: reapply the content of part {part} version {V}."
sql=f"""BEGIN; SET LOCAL truth.session_id='session_01H1X3ANsGiMnhnbkfphocmo'; SET LOCAL truth.card='Write part {part} {PRESS} CST W3';
DO $do$
DECLARE v_new text; v_live text; v_ver int; v_title text; r jsonb; v_pairs jsonb; v_log text; v_a text := '{OLD}'; v_sum text := 'ASK 700 part {part}: the HOW TO READ line names the enforcer chain of Revision 20 (luna, then grok, then neon) in place of the backup seat glm';
BEGIN
  IF (SELECT md5(content) FROM engine_manual_parts WHERE part='00.1' ORDER BY version DESC LIMIT 1) <> '5bc72deb04ef4c43fba112bdd1c6380d' THEN RAISE EXCEPTION 'section 0 changed'; END IF;
  SELECT content, version, title INTO v_live, v_ver, v_title FROM engine_manual_parts WHERE part='{part}' ORDER BY version DESC LIMIT 1;
  IF v_ver <> {V} OR md5(v_live) <> '{BM}' THEN RAISE EXCEPTION 'base changed: % %', v_ver, md5(v_live); END IF;
  IF (length(v_live) - length(replace(v_live, v_a, ''))) / length(v_a) <> 1 THEN RAISE EXCEPTION 'anchor not once'; END IF;
  v_new := replace(v_live, v_a, '{NEW}');
  IF md5(v_new) <> '{NM}' OR length(v_new) <> {NL} THEN RAISE EXCEPTION 'approved text mismatch: % %', md5(v_new), length(v_new); END IF;
  v_pairs := jsonb_build_array(jsonb_build_object('old', v_live, 'new', v_new));
  v_log := $lg${log}$lg$;
  r := engine_manual_part_apply('{part}', {V}, '{BM}', v_pairs, NULL, NULL, v_title, v_sum, v_log, false);
  IF NOT coalesce((r->>'success')::boolean,false) OR r->>'md5' <> '{NM}' THEN RAISE EXCEPTION 'preview failed: %', r; END IF;
  r := engine_manual_part_apply('{part}', {V}, '{BM}', v_pairs, '{NM}', {NL}, v_title, v_sum, v_log, true);
  IF NOT coalesce((r->>'written')::boolean,false) THEN RAISE EXCEPTION 'write failed: %', r; END IF;
  PERFORM log_audit_event('ASK 700 engine manual part {part} written', 'engine_manual_parts {part} version ' || (r->>'version') || ': before v{V} md5 {BM} len {BL}; after md5 {NM} len {NL}; card Write part {part} {PRESS} CST 2026-12-02 W3; session_01H1X3ANsGiMnhnbkfphocmo', 'engine_manual');
END $do$;
COMMIT;
SELECT (SELECT version||' '||md5(content)||' '||length(content) FROM engine_manual_parts WHERE part='{part}' ORDER BY version DESC LIMIT 1) AS p, (SELECT max(id) FROM engine_manual_log) AS log_id, (SELECT id||' '||left(notes,40) FROM audit_log WHERE notes LIKE 'engine_manual_parts {part} version%' ORDER BY id DESC LIMIT 1) AS audit, (SELECT version||' '||length(content) FROM engine_manual_full()) AS whole, (SELECT max(id) FROM the_wall) AS wall_max, to_char(clock_timestamp() AT TIME ZONE 'America/Chicago','HH24:MI "CST |" YYYY-MM-DD') AS now"""
open(f'write_{part}.sql','w').write(sql); print(len(sql))
