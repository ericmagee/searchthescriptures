import re, json, sys, hashlib
sys.path.insert(0, '/tmp/claude-0/-home-claude/ce829ea6-86e3-51b0-af44-4033b35f6682/scratchpad/rows')
from common import build
S = '/tmp/claude-0/-home-claude/ce829ea6-86e3-51b0-af44-4033b35f6682/scratchpad/agy/'
OUT = '/mnt/project-files/aar/w3/agy/'
DRAFT = sys.argv[1] if len(sys.argv) > 1 else '1'
raw_md5 = hashlib.md5(open(S + 'ledger.md', 'rb').read()).hexdigest()
L = open(S + 'ledger_clean.md').read()
clean = lambda s: re.sub(r'\s+', ' ', s.replace('`', '').replace('**', '')).strip()

# ---- parse section 2 packages
secs = re.split(r'\n### (AGY-DEPLOY-\d\d): ', L)
pk = {}
for i in range(1, len(secs), 2):
    key = secs[i]; body = secs[i + 1].split('\n## ')[0]
    head = clean(body.split('\n', 1)[0])
    f = {}
    for m in re.finditer(r'\n- \*\*([a-z_ /]+?)(?: \([^)]*\))?:\*\*(.*?)(?=\n- \*\*|\n---|\Z)', body, re.S):
        name = m.group(1).strip()
        full = m.group(0)
        f[name] = clean(m.group(2))
        lab = re.match(r'\n- \*\*(.*?):\*\*', full).group(1)
        if lab != name: f[name] = clean(lab[len(name):]) + ' ' + f[name]
    pk[key] = (head, f)
assert len(pk) == 10, len(pk)
need = ['status', 'owner_seat / builder_seats', 'audit_ids', 'aar_at', 'operator_words', 'objective', 'objects', 'build_files', 'revert', 'grades', 'readbacks', 'objective_met']
for k, (h, f) in pk.items():
    for n in need: assert n in f, (k, n, list(f))

def files(txt):
    out = []
    for m in re.finditer(r'((?:candidate|live_snapshots|reports)/[\w.\-]+)([^;]*?)(?=(?:candidate|live_snapshots|reports)/[\w.\-]+|$)', txt):
        rest = m.group(2)
        md = re.search(r'MD5 ([0-9a-f]{32})', rest)
        sh = re.search(r'(SHA-256 [0-9a-f]{64}|sha256_16 [0-9a-f]{16})', rest)
        out.append({'path': m.group(1), 'md5': md.group(1) if md else None, 'what': sh.group(1) if sh else None, 'where': 'Antigravity local Git repository Debate_Engine (branch main), as the ledger states; NOT in this project\'s git or the Drive folder; NOT READ by W3'})
    return out

LEDGER = {'kind': 'drive file', 'name': 'CLAUDE_LAB_SYNC_LEDGER.md', 'file_id': '1tQDKBlkvt38nc5CMp7zurUUMJTwLrNGr', 'folder': 'My Drive / Claude.ai / Study Folder', 'ledger_version': '1.8 with section 10', 'modified': '12:30 CST 2026-11-30', 'bytes': 63773, 'md5_of_text_as_read_by_W3': raw_md5, 'md5_note': 'not stable across Drive reads (W1 read 31131c3e); the ledger is keyed by modified time and byte size', 'read': 'whole, by W3, 18:2x CST 2026-11-30'}
ORDER = {'kind': 'operator message', 'id': 'cmsg_017ZQamDMHrS6fqMHnQDVo58FieUDbTgF2Tfh9kqbVuj8a', 'what': 'the import order, 18:18 CST 2026-11-30, md_notes_rulings row 628; ASK numbers by the coordinator after the operator\'s word of 18:24 CST 2026-11-30 (row 630)'}

# ---- facts read by W3 from SQL, 18:2x CST 2026-11-30 (debate_results; audit_log)
RUN = {
 '43236': dict(token='ODV1-43236-okyqn8vo', id='3c2f785f-83df-4043-89ac-770d9f2c8346', row_written='13:57 CST 2026-11-28', outcome='UNDERDETERMINED', panel_verdict='HELD', panel_split='2-0 (1 not counted: debate rule)', cost='7.36675243000', calls=70, zero_usd_calls=1, defense='SELF-SUPPORTED', challenge='SELF-SUPPORTED', judged_by='chatgpt, sol, sol62', quarantine=None),
 '43279': dict(token='ODV1-43279-881dcs17', id='a554e312-b7ef-425c-9169-c1ceb1a4ae3a', row_written='21:44 CST 2026-11-28', outcome='UNGRADED — REVIEW', panel_verdict='UNGRADED', panel_split='0-0 (3 not counted: debate rule)', cost='11.80445065875', calls=85, zero_usd_calls=0, defense=None, challenge=None, judged_by='qwen4max, sol, sol62', quarantine=None),
 '43296': dict(token='ODV1-43296-1tkvqyvb', id='23c59a74-8d83-4046-a21d-8bfa06f11d3f', row_written='00:48 CST 2026-11-29', outcome='UNDERDETERMINED', panel_verdict='BROKEN', panel_split='2-0 (1 not counted: debate rule)', cost='9.83671277875', calls=82, zero_usd_calls=0, defense='TIE', challenge='TIE', judged_by='qwen4max, sol, sol62', quarantine=None),
 '43310': dict(token='ODV1-43310-soju66ao', id='5b591e38-656c-4db5-b73b-4e6f67d8c077', row_written='03:00 CST 2026-11-29', outcome='UNGRADED — REVIEW', panel_verdict='CONTESTED', panel_split='1-0 (2 not counted: debate rule)', cost='9.62621420000', calls=83, zero_usd_calls=0, defense='PROP-DEPENDENT', challenge='SELF-SUPPORTED', judged_by='qwen4max, sol, sol62', quarantine=None),
 '43362': dict(token='ODV1-43362-k689prqw', id='7b9c25ab-7404-4d52-a1c8-23848474537a', row_written='12:21 CST 2026-11-29', outcome='UNDERDETERMINED', panel_verdict='BROKEN', panel_split='3-0', cost='8.49342956500', calls=79, zero_usd_calls=0, defense='SELF-SUPPORTED', challenge='PROP-DEPENDENT', judged_by='chatgpt, qwen4max, sol62', quarantine=None),
 '43379': dict(token='ODV1-43379-fi3mrhfj', id='fe960749-f876-4dca-acb1-dbbd5dbb6fcd', row_written='15:35 CST 2026-11-29', outcome='UNDERDETERMINED', panel_verdict='BROKEN', panel_split='2-1', cost='7.05413119875', calls=72, zero_usd_calls=0, defense='SELF-SUPPORTED', challenge='SELF-SUPPORTED', judged_by='qwen4max, sol, sol62', quarantine=None),
 '43390': dict(token='ODV1-43390-x5el85nq', id='605357eb-0904-49dc-8bfd-0d64b6cf36b4', row_written='18:05 CST 2026-11-29', outcome='UNDERDETERMINED', panel_verdict='HELD', panel_split='2-1', cost='8.12840098125', calls=79, zero_usd_calls=0, defense='PROP-DEPENDENT', challenge='SELF-SUPPORTED', judged_by='chatgpt, sol, sol62', quarantine='AUTO-QUARANTINE at write: truncation marker present in [engine_r3] (audit_log 43183)'),
 '43407': dict(token='ODV1-43407-tqfar6dz', id='9ac5aa4d-5940-43aa-8f36-5a5136f7345a', row_written='22:08 CST 2026-11-29', outcome='CHALLENGER PREVAILS', panel_verdict='BROKEN', panel_split='3-0', cost='7.13251969250', calls=71, zero_usd_calls=1, defense='SELF-SUPPORTED', challenge='SELF-SUPPORTED', judged_by='qwen4max, sol, sol62', quarantine=None),
 '43424': dict(token='ODV1-43424-842f03is', id='df27849d-59f2-4367-8b32-6976d7ed21ef', row_written='01:27 CST 2026-11-30', outcome=None, panel_verdict=None, panel_split=None, cost='0.74006755125', calls=10, zero_usd_calls=0, defense=None, challenge=None, judged_by=None, quarantine='RUN INCOMPLETE: failed at node "D4 Call openrouter": 403, OpenRouter key limit exceeded (total limit; the message says it does not reset)'),
}
RUNNOTE = 'Every run: google/gemini-4-hydrogen defends as the Oracle against meta/muse-spark-1.3; data_class contested. Fields are from debate_results by SQL (W3). Duration, error counts, per-judgment ids and the per-fix marks are the ledger\'s and were NOT CHECKED by W3.'

MAINH = 'The main workflow history as n8n lists it holds the ledger\'s twelve version ids in the ledger\'s order; six versions in it are not in the ledger (1cc1d48e, 53ce0412, 3f4dc212, 5d0fe49b: Phase 2 and 3A node saves, 08:10 to 08:14 CST 2026-11-28; 3e813bba: autosave, 09:13 CST 2026-11-28; 888379c8: no name, 19:02 CST 2026-11-28). '
CH = 'The child history n8n returns holds 90938225, 542e86a8, a3efc1e0, ff37b161, fc9719f1 in that order; the baseline aad0ad9c is not in what n8n returns (NOT CONFIRMED BY n8n). '
N8N = {
 'AGY-DEPLOY-01': 'main 66ba992d and 90b28664 are in the history in order, with the five unlisted saves between them; child 90938225 is in the history. ' + MAINH + CH,
 'AGY-DEPLOY-02': 'main 7661eafc follows 90b28664; child 542e86a8 follows 90938225. ' + MAINH + CH,
 'AGY-DEPLOY-03': 'main f7717c69 follows 7661eafc; child a3efc1e0 follows 542e86a8. ' + MAINH + CH,
 'AGY-DEPLOY-04': 'main 90ce2c08 follows f7717c69, with the unlisted version 888379c8 between them. ' + MAINH,
 'AGY-DEPLOY-05': 'main 04d665da follows 90ce2c08; child ff37b161 follows a3efc1e0. ' + MAINH + CH,
 'AGY-DEPLOY-06': 'main 0bf62b37 follows 04d665da. ' + MAINH,
 'AGY-DEPLOY-07': 'main 5124203d follows 0bf62b37. ' + MAINH,
 'AGY-DEPLOY-08': 'main 9264394b follows 5124203d. ' + MAINH,
 'AGY-DEPLOY-09': 'main aca1ef87 follows 9264394b. ' + MAINH,
 'AGY-DEPLOY-10': 'main 3434f88a follows aca1ef87 and is followed by 82dbf49b. ' + MAINH,
 'REV13-COST-DIRECT': 'ALL SIX MATCH THE LEDGER AND ARE ACTIVE: main moMxiV4Irg1uRBZN 82dbf49b, 495 nodes; Alternate Pass MqQHRl7mQQ0z8QdT fc9719f1, 162 nodes; Cure Call c7366RPLb8vdMQg6 966201a8, 13 nodes; Early Alternate SX4ZWtgHNs96uBOo be6107bb, 13 nodes; Panel Judge Call Y1VIsNB6KBrs1znP c8656aae, 13 nodes; ODV1 Direct LLM Call 4mskYC013vUJARaE cc674820, 11 nodes. No execution was running at the read. ',
}
# key: (ask, title, met, status, audit ids checked, extra audit ids, runs, manual versions, W3 check notes, mark)
P = {
 'AGY-DEPLOY-01': (684, 'in part', 'written', [43117], [43118, 43119, 43120], [], 'Parts 10.0 v339 (95c2d8e7, 63,927), 14.0 v340 (cd6c7149, 8,581), 11.1 v341 (a9dc007c, 51,725), inserted 09:33 to 09:34 CST 2026-11-28', 'audit_log 43117 is the build log row, 09:18 CST 2026-11-28, claim Anti_Neon_C1 (matches). 43118 to 43120 are the GUARD rows for those three part versions (match). No live run on this exact version pair is named by the ledger; it says the changes were carried into later versions and exercised in runs 43236 to 43362.', 'none of its own: superseded by ASK 685 and 686 before any run.'),
 'AGY-DEPLOY-02': (685, 'not yet', 'written', [43123], [], [], None, 'audit_log 43123 is the build log row, 12:01 CST 2026-11-28 (matches). The ledger names no run on this exact version pair (it was superseded 79 minutes later); its "yes" rests on replay controls and on later versions that carried the change. By this lab\'s rule (two clean live runs) that is not yet, so objective_met here is not yet (W1, Wall 12868); the ledger\'s "yes" is kept word for word above.', 'none of its own: superseded by ASK 686 before any run.'),
 'AGY-DEPLOY-03': (686, 'in part', 'written', [43132], [43127, 43128, 43129, 43130, 43131], ['43236', '43279'], 'Parts 15.0 v347 (5d4f5ab9, 7,755), 09.6 v348 (b2a59dfa, 41,549), 09.3 v349 (f25ce0d0, 39,826), 09.1 v350 (bf1da61d, 49,576), 04.0 v351 (5d256be9, 15,160), inserted 13:20 CST 2026-11-28', 'audit_log 43132 is the publish row, 13:20 CST 2026-11-28 (matches); 43127 to 43131 are the five GUARD rows (match). Both run rows exist with the tokens, ids, outcomes and costs the ledger gives. NOT IN THE LEDGER: run 43236 has one call_costs entry with usd 0 (the ledger reports that defect only for run 43407). Run 43279 was UNGRADED 0-0 (all three seats not counted), so the ledger\'s "yes" rests on one judged run and one unjudged run. By this lab\'s rule (two clean live runs) objective_met here is in part (W1, Wall 12868); the ledger\'s "yes" is kept word for word above.', 'superseded by ASK 687.'),
 'AGY-DEPLOY-04': (687, 'in part', 'written', [43156], [], ['43296'], None, 'audit_log 43156 is the build log row, 00:14 CST 2026-11-29 (matches). Run row 43296 exists as the ledger gives it. The ledger\'s "yes" rests on one live run whose panel verdict was BROKEN, 2-0; by this lab\'s rule (two clean live runs) objective_met here is in part (W1, Wall 12868); the ledger\'s "yes" is kept word for word above. Follow-up bugs 7.1 to 7.4 went to ASK 688. The dry regrade 43262 that FAILED an earlier revision (grader #127) is an n8n execution and was NOT CHECKED.', 'superseded by ASK 688.'),
 'AGY-DEPLOY-05': (688, 'in part', 'written', [43157], [], ['43310'], None, 'audit_log 43157 is the build log row, 02:23 CST 2026-11-29 (matches). Run row 43310 exists as the ledger gives it (UNGRADED, 1-0, two seats not counted). The child version ff37b161 of this package stayed live until REV13 (ASK 694) replaced it with fc9719f1.', 'child R2 alternate path unexercised (0 R2 calls in 43310 and 43362, per the ledger).'),
 'AGY-DEPLOY-06': (689, 'in part', 'written', [43161], [], ['43362'], None, 'audit_log 43161 is the publish row, 11:42 CST 2026-11-29 (matches). Run row 43362 exists with the id, cost, 3-0 split, BROKEN verdict and standings the ledger gives.', 'fixes 8.1, 8.2, 8.3, 8.4b had 0 live triggers in 43362 (ledger); six new bugs went to ASK 690.'),
 'AGY-DEPLOY-07': (690, 'in part', 'written', [43180], [43164, 43165, 43166, 43167, 43168, 43169, 43181], ['43379'], None, 'audit_log 43180 is the build log row, written 15:05 CST 2026-11-29 (the ledger gives the deploy as 15:04). Run row 43379 exists as the ledger gives it. DATABASE CHANGES THAT RODE WITH THIS PACKAGE (ledger section 4 item 3): the function rebuilds are audit_log 43164 (odv1_record_panel_substitution) and 43167 (dash_judge_lineup), 14:41 CST; the ledger cites 43168 and 43169 for them, but those two rows are AUTO-PRIV REVOKE and GRANT rows (LEDGER ERROR, small). Judge order v9 is odv1_judge_order_log id 9, 15:06 CST, saved_by Anti_Neon_C1, alternates sol, sol62, spark, chatgpt, argon, sonnet, neon, opus, luna (matches), audit_log 43181.', 'fixes 9.1, 9.2a, 9.2b, 9.2c (negative branch), 9.4 had 0 failure triggers in 43379 (ledger).'),
 'AGY-DEPLOY-08': (691, 'in part', 'written', [43182], [], ['43390'], None, 'audit_log 43182 is the deploy row, 17:29 CST 2026-11-29 (matches). Run row 43390 exists as the ledger gives it and is QUARANTINED at write (audit_log 43183): not a counted run.', 'fixes 10.1a, 10.2, 10.3 and the 10.4 Premise branch unexercised (ledger); the run is quarantined.'),
 'AGY-DEPLOY-09': (692, 'in part', 'written', [43186], [43187, 43188, 43189, 43190, 43191, 43192, 43193, 43194, 43195, 43196, 43197, 43198, 43199], ['43407'], 'Thirteen parts v371 to v383, inserted 21:38 to 21:43 CST 2026-11-29: 04.0 v371 (c22aab7f, 11,206), 06.0 v372 (0b4b235e, 15,701), 09.3 v373 (2340a3f1, 25,589), 09.4 v374 (0d5ccadc, 21,516), 09.7 v375 (665f0f45, 14,508), 09.5 v376 (c1364e5a, 15,782), 09.8 v377 (6d667154, 10,167), 14.0 v378 (9f71ff88, 5,853), 15.0 v379 (0cd872da, 5,597), 17.0 v380 (1e848a24, 12,166), 08.0 v381 (1c00c084, 35,268), 10.0 v382 (90d5e972, 27,807), 09.1 v383 (5e4ca5e3, 48,767). Whole manual at v383 by SQL: 473,835 characters, md5 40bc039c747a7e404550697227f93af9 (equal to the ledger)', 'audit_log 43186 is the deploy row, written 21:34 CST 2026-11-29 (the ledger gives the deploy as 21:32). 43187 to 43199 are the thirteen GUARD rows (match). Run row 43407 exists as the ledger gives it; one call_costs entry has usd 0, as the ledger says.', 'fixes 11.1, positive 11.2, 11.3, 11.4, 11.5 skip branch and 11.6 unexercised in 43407 (ledger).'),
 'AGY-DEPLOY-10': (693, 'not yet', 'written', [43202], [], ['43424'], None, 'audit_log 43202 is the deploy row (title WORKFLOW_DEPLOY), written 01:04 CST 2026-11-30 (the ledger gives 01:03). THE LEDGER IS BEHIND THE RECORD: it says run 43424 is "running". debate_results holds its row df27849d-59f2-4367-8b32-6976d7ed21ef (ODV1-43424-842f03is, written 01:27 CST 2026-11-30): RUN INCOMPLETE, failed at node "D4 Call openrouter" with 403, OpenRouter key limit exceeded; 10 calls, $0.74006755125 stored; no outcome, no panel. So this package has NO completed live run. The ledger maps objective_met "in progress", a value the table does not allow: recorded as not yet.', 'every fix (12.1 to 12.5): no completed run. This main version was replaced by 82dbf49b (ASK 694) at about 11:40 CST 2026-11-30.'),
}

def runs_block(keys):
    return [dict(run=k, **RUN[k]) for k in keys]

def mk(key, askn, met, status, aud, aud2, runs, mver, note, mark, title, f, extra_objects=None, draftfile=None):
    led_status = f['status']; own = f['owner_seat / builder_seats']
    objective = f['objective']
    reason = ('IMPORTED RECORD: this row is Antigravity\'s own account, taken from its ledger, with W3\'s SQL checks beside it. Nothing here was built, graded or read back by a seat of this team. LEDGER objective_met: ' + f['objective_met'] + ' LEDGER status: ' + led_status + ' (the table has no value "superseded" or "live"; status here is "' + status + '": written, not read back, because the only readback is the builder\'s own fetch-back; W1, Wall 12868). DEPLOY TIME (the ledger maps this to aar_at; aar_at in this table is the insert time and is left to its default): ' + f['aar_at'].replace('(deploy time) ', '') + '. W3 CHECK BY SQL, 18:2x CST 2026-11-30: ' + note + ' n8n, READ BY W4 (Wall 12866, 18:25 CST 2026-11-30, metadata and version history only): ' + N8N[key] + ' NOT CHECKED: the node counts and library hashes of versions no longer live; every file md5 (the files are not in this project\'s git or the Drive folder); the tests and the grader\'s findings.')
    opw = 'NOT VERBATIM. The ledger gives the operator\'s approval in Antigravity\'s words with times, not his own words and not a message id: ' + f['operator_words']
    card = {'answer': None, 'question': None, 'thread': None, 'note': 'no card in this lab; the approval is as the ledger reports it (see operator_words)', 'source': 'ledger'}
    plan = {'md5': None, 'path': None, 'note': 'the ledger names no plan file', 'source': 'ledger'}
    bf = files(f['build_files'])
    rv = {'files': files(f['revert']), 'as_the_ledger_states': f['revert'], 'rehearsed': 'not stated by the ledger', 'source': 'ledger'}
    grades = []
    g = f['grades']
    if key == 'AGY-DEPLOY-04':
        grades.append({'seat': 'Antigravity grader #127 (not a seat of this lab)', 'verdict': 'FAIL on the early Revision 3 (dry regrade 43262); four fixes applied in Revisions 4 and 5', 'wall_id': None, 'md5_graded': None, 'verdict_norm': 'FAIL', 'source': 'ledger section 2'})
    grades.append({'seat': 'Antigravity grader (' + ', '.join(re.findall(r'#\d+', g)[(1 if key == 'AGY-DEPLOY-04' else 0):]) + '; the ledger says "independent grader" and names no seat, session or model)', 'verdict': g, 'wall_id': None, 'md5_graded': None, 'verdict_norm': 'PASS', 'source': 'ledger section 2'})
    objects = [{'kind': 'n8n workflow versions', 'name': key, 'as_the_ledger_states': f['objects'], 'checked': 'W4, Wall 12866: ' + N8N[key]}] + (extra_objects or [])
    tests = [{'name': 'as the ledger reports', 'result': f.get('tests', 'the ledger has no tests line for this package; see grades and build_files'), 'source': 'ledger; NOT RUN and NOT CHECKED by this lab'}]
    rb = [{'seat': 'Anti_Neon_C1 (the builder\'s own fetch-back; no second seat named)', 'result': f['readbacks'], 'wall_id': None, 'source': 'ledger'}]
    led_run = ' '.join(v for k, v in f.items() if k.startswith('run_evidence'))
    runev = {'case': ('LIVE RUN(S) BY ANTIGRAVITY.' if runs else 'NO LIVE RUN ON THIS VERSION.'), 'runs': runs_block(runs), 'runs_note': RUNNOTE if runs else None, 'as_the_ledger_states': led_run or None, 'aar_files': [x for x in files(led_run) if x['path'].startswith('reports/')], 'mark_for_the_next_run': mark, 'not_shown': 'the run AAR files (they are in Antigravity\'s local repository only)' if runs else 'any run', 'source': 'debate_results by SQL (W3); ledger sections 2 and 5'}
    manuals = {'engine_manual': (mver + ' (versions, md5 heads and lengths by SQL, W3). Ledger line: ' + f['manuals'] if mver else (f.get('manuals') or 'none named by the ledger for this package')), 'op_doc': 'none', 'note': 'manual writes were made by Anti_Neon_C1 with engine_manual_part_apply; none by W3'}
    src = [dict(LEDGER, section='2, ' + key), {'kind': 'audit_log', 'ids': aud + aud2, 'performed_by': 'claim Anti_Neon_C1 on every row', 'read_by': 'W3, SQL'}, {'kind': 'wall', 'id': 12866, 'what': 'W4 read of the n8n version ids'}]
    if runs: src.append({'kind': 'debate_results', 'ids': [RUN[r]['id'] for r in runs], 'read_by': 'W3, SQL'})
    src.append(ORDER)
    osrc = 'Antigravity ledger CLAUDE_LAB_SYNC_LEDGER.md v1.8, section 2, ' + key + '; audit_log ' + ', '.join(map(str, aud + aud2))
    hdr = ('-- aar/w3/agy/' + draftfile + '. DRAFT ' + DRAFT + ' by W3 (session_01H1X3ANsGiMnhnbkfphocmo; draft 1 graded by W1 on Wall 12868, both points applied) for W1\'s grade, then the coordinator (seat 36). NOT RUN by W3.\n'
           '-- IMPORT of Antigravity package ' + key + ' as ASK ' + str(askn) + ' (number assigned by the coordinator, 18:24 CST 2026-11-30), on the operator\'s order of 18:18 CST 2026-11-30.\n'
           '-- Source: Drive file CLAUDE_LAB_SYNC_LEDGER.md v1.8 (modified 12:30 CST 2026-11-30, 63,773 bytes), read whole; audit_log and debate_results by SQL.\n'
           '-- md5_written is EMPTY on purpose: the ledger gives no md5 that the grader graded and that was then written (n8n versions are ids, not md5s). ask_aar_grades_check will answer "no md5_written" (ok null).\n'
           '-- sources and objective_source hold the ledger and record ids, not Wall numbers: these changes have no Wall posts.\n'
           '-- n8n versions: read by W4, Wall 12866.\n'
           '-- owner_seat and builder_seats hold Anti_Neon_C1, which is not a seat of this team.\n'
           '-- The session line below must be the coordinator\'s own session; written_by is read from it.\n')
    build(OUT + draftfile, hdr, askn, '0', title, objective, met, reason, src, None, opw, card, 'Anti_Neon_C1', plan, bf, rv, grades, [], aud + aud2, objects, tests, rb, runev, manuals, status, ['Anti_Neon_C1'],
          [{'seat': 'Anti_Neon_C1', 'what': 'built and published, as the ledger states (' + own + ') and as audit_log performed_by shows', 'audit_ids': aud, 'wall_id': None}])
    return osrc

import os
os.makedirs(OUT, exist_ok=True)
import common
_orig = common.build
# objective_source in common.build is the joined walls list; patch by post-editing the file
for key, (askn, met, status, aud, aud2, runs, mver, note, mark) in P.items():
    head, f = pk[key]
    title = 'ASK ' + str(askn) + ' (' + key + ', Antigravity import): ' + re.sub(r'\s*\((SUPERSEDED|CURRENT)[^)]*\)\s*$', '', head)
    fn = 'aar_row_%d_agy_draft%s.sql' % (askn, DRAFT)
    osrc = mk(key, askn, met, status, aud, aud2, runs, mver, note, mark, title, f, draftfile=fn)
    p = OUT + fn; s = open(p).read()
    a = s.index("$t$,\n  '", s.index("'" + met + "',")) + 6
    b = s.index("',\n  current_setting('truth.session_id')", a)
    s = s[:a] + "'" + osrc.replace("'", "''") + s[b:]
    open(p, 'w').write(s)

# ---- REV13 (ledger section 10): no AGY key, no field list
sec10 = clean(L.split('## 10. Revision 13 Live Deploy')[1])
key = 'REV13-COST-DIRECT'; askn = 694
f13 = {
 'status': 'live, 0 of 2 runs (ledger: "Zero live debates started (LIVE AND UNEXERCISED: 0/2)")',
 'owner_seat / builder_seats': 'not stated in section 10; audit_log performed_by is claim Anti_Neon_C1',
 'aar_at': '11:38 to 12:25 CST 2026-11-30 (section heading)',
 'operator_words': 'operator approved Option 1 trims + DeepSeek-V4.1-Flash-1017 direct Synthesis + MCP access + direct key routing for all 6 providers (OpenAI, Google, Anthropic, Grok, DeepSeek, MiMo) at 09:25 CST and Option 1 health-check-gated deploy at 11:03 CST; judge order: "per operator 12:29 CST" (Grok history kept). The odv1_judge_order_log row 11 saved_by text reads: "Anti_Neon_C1 (operator order 12:24 CST: Grok top-3 panel, remove Luna from judging, keep Sonnet last)".',
 'objective': 'Antigravity Revision 13, REV13-COST-DIRECT (ledger section 10; the ledger states no objective line, so this is W3\'s plain summary of what the section says was done): cut run cost by routing model calls on direct provider keys in place of OpenRouter for six providers (OpenAI, Google, Anthropic, Grok, DeepSeek, MiMo), with DeepSeek-V4.1-Flash-1017 direct for Synthesis and "Option 1 trims", after a 30-day cost and cache audit. Changes: one new workflow (ODV1 Direct LLM Call), five workflows republished (Panel Judge Call, Cure Call, Early Alternate, Alternate Pass, the main engine: 431 to 495 nodes), and database changes (model_prices seeded, record_debate_row_tokens, model_config routes, odv1_record_panel_substitution, dash_judge_lineup). In the same window the judge order was changed twice (v10, v11): panel grok, qwen4max, hydrogen, gemini; luna removed from judging; sonnet last.',
 'objects': '(1) NEW ODV1 Direct LLM Call 4mskYC013vUJARaE, version cc674820, 11 nodes, active, availableInMCP true. (2) WALL-2024 Panel Judge Call Y1VIsNB6KBrs1znP d19d8de6 -> c8656aae, 6 -> 13 nodes. (3) ODV1 Cure Call c7366RPLb8vdMQg6 65444f6f -> 966201a8, 5 -> 13 nodes. (4) WALL-2024 Early Alternate SX4ZWtgHNs96uBOo 497ffa2c -> be6107bb, 4 -> 13 nodes. (5) ODV1 Alternate Pass MqQHRl7mQQ0z8QdT ff37b161 -> fc9719f1, 155 -> 162 nodes. (6) TRUTH - ORACLE_DEBATE_V1 moMxiV4Irg1uRBZN 3434f88a -> 82dbf49b, 431 -> 495 nodes, lib_sha16 ebf6267635acc897, map_sha16_engine a5e3c4e82059bda8. Short version ids only: the ledger gives no full ids in this section.',
 'build_files': 'candidate/verify_rev13.js (333/333); scratch/cost_cache_routing_audit.md (#313); scratch/cost_vs_quality_audit.md (#314). The ledger names no candidate workflow files and no md5 for this revision.',
 'revert': '"5/5 revert bundles SHA-verified": no file names and no hashes given.',
 'grades': 'Independent Section 29 Grade: formal PASS (#327; 333/333 candidate/verify_rev13.js + 16/16 grader adversarial checks; 0 missing refs across 6 workflows; 5/5 revert bundles SHA-verified; 0 pointer findings; engine_manual 04.0 zero reasoning fields; Rulings 382/383 neutrality PASS).',
 'tests': 'Direct-key health check 13 of 13 PASS HTTP 200 across the six direct keys (OpenAI gpt-6.1-sol, gpt-6.2-sol, gpt-6.1-terra, gpt-6-luna; Google gemini-4-hydrogen, gemini-4-argon, gemini-4-neon, gemini-3.8-flash; Anthropic claude-sonnet-5-5, claude-opus-5-5; Grok grok-4.7; DeepSeek deepseek-flash; MiMo mimo-v2.6-pro). Temporary probe workflows deleted.',
 'readbacks': 'Live workflows published and readback-verified (0 js_diffs, connections_equal true, active true, availableInMCP true, audit 43214); unpack_lib V1..V5 ok; verify_manual_pointers 0 findings. No readback file names or md5s given.',
 'objective_met': 'not stated; "Zero live debates started (LIVE AND UNEXERCISED: 0/2)".',
 'manuals': 'none named: the ledger records no engine manual update for Revision 12 or 13 (v383 is current "through Revision 11"; the Rev 12 delta was "queued").',
}
note13 = ('audit_log 43214, 11:40 CST 2026-11-30, title REV13_COST_DIRECT_LIVE, claim Anti_Neon_C1 (matches). IN THE RECORD BUT NOT CITED BY THE LEDGER: audit_log 43205 to 43213, 11:39 CST (function builds record_debate_row_tokens 43205, odv1_record_panel_substitution 43208, dash_judge_lineup 43211, each with its REVOKE and GRANT rows); 43217 to 43219, 12:25 CST (odv1_record_panel_substitution rebuilt again, with REVOKE and GRANT); 43220, 12:25 CST, JUDGE_ORDER_V11_GROK_PANEL. JUDGE ORDER: odv1_judge_order_log id 10, 11:40 CST (sonnet moved last; alternates sol, sol62, spark, chatgpt, argon, neon, opus, luna, sonnet) is NOT DESCRIBED in the ledger; id 11, 12:25 CST, panel grok, qwen4max, hydrogen, gemini; alternates sol, sol62, chatgpt, spark, neon, argon, opus, sonnet (matches the ledger). debate_results max(created_at) is the 43424 row of 01:27 CST 2026-11-30: no run since this deploy (matches "zero live debates"). The engine manual is still v383: it does not describe Revision 12 or 13 (the main engine grew from 431 to 495 nodes). NOT CHECKED: model_prices, model_config and the function bodies (model_config.notes is never selected by this seat; the rest was not read for this draft).')
P13 = (askn, 'not yet', 'written', [43214], [43205, 43206, 43207, 43208, 43209, 43210, 43211, 43212, 43213, 43217, 43218, 43219, 43220], [], None, note13, 'everything: no live run since the deploy. First-run checks: the direct-key calls for each provider, the cost stored per call, the grok panel seat, the new 495-node main path.')
fn = 'aar_row_694_agy_draft%s.sql' % DRAFT
extra = [{'kind': 'database', 'name': 'model_prices, record_debate_row_tokens, model_config, odv1_record_panel_substitution, dash_judge_lineup, odv1_judge_order v10 and v11', 'as_the_ledger_states': 'model_prices: 10 direct models seeded (13 rows total). record_debate_row_tokens: model-name normalization + longest-prefix dated snapshot match + $0 OpenRouter guard. model_config: all 6 direct provider routes active; deepseek_debate (deepseek-flash) active for Synthesis; deepseek judge row active=false; luna active for enforcers. odv1_record_panel_substitution (+opus, +grok), dash_judge_lineup (+opus). odv1_judge_order v11.', 'checked': 'audit rows and the judge order log by SQL (W3); table contents and function bodies NOT CHECKED'}]
osrc = mk(key, askn, 'not yet', 'written', P13[3], P13[4], [], None, note13, P13[8], 'ASK 694 (REV13-COST-DIRECT, Antigravity import): Revision 13, direct provider keys and cost trims; judge order v10 and v11', f13, extra_objects=extra, draftfile=fn)
p = OUT + fn; s = open(p).read()
osrc = osrc.replace('section 2, REV13-COST-DIRECT', 'section 10 (Revision 13)')
a = s.index("$t$,\n  '", s.index("'not yet',")) + 6
b = s.index("',\n  current_setting('truth.session_id')", a)
s = s[:a] + "'" + osrc.replace("'", "''") + s[b:]
s = s.replace('"section": "2, REV13-COST-DIRECT"', '"section": "10 (Revision 13); the section has no AGY-DEPLOY key and no field list"')
s = s.replace('IMPORT of Antigravity package REV13-COST-DIRECT', 'IMPORT of Antigravity Revision 13 (REV13-COST-DIRECT; ledger section 10, which has no AGY-DEPLOY key)')
open(p, 'w').write(s)

def fixsrc(fn, met, old, new, sec):
    p = OUT + fn; s = open(p).read()
    s = s.replace(old, new).replace('"section": "2, %s"' % sec[0], '"section": "%s"' % sec[1]).replace('IMPORT of Antigravity package ' + sec[0], 'IMPORT of Antigravity activity ' + sec[0] + ' (ledger section ' + sec[1] + '; no AGY-DEPLOY key)')
    open(p, 'w').write(s)

# ---- ASK 695: engine manual compression (ledger section 3, updates 2, 3, 5, 6, 7, 8)
N8N['MANUAL-COMPRESSION'] = 'no n8n change in this item. '
f95 = {
 'status': 'live (ledger section 3: "applied via append-only versioned inserts")',
 'owner_seat / builder_seats': 'Anti_Neon_C1 (section 3: under SET LOCAL truth.session_id = Anti_Neon_C1)',
 'aar_at': '11:36 CST 2026-11-28 to 14:59 CST 2026-11-29, six batches',
 'operator_words': 'the ledger gives NO approval line for the compression batches. Section 3 says only that every update "passed independent grading"; the Authority Note says every production change "was executed under explicit operator approval".',
 'objective': 'Antigravity engine manual compression (ledger section 3, Manual Updates 2, 3, 5, 6, 7 and 8; the ledger states no objective line, so this is W3\'s plain summary): shorten the engine manual without losing a rule. Twenty-four part versions in six batches: Update 2 (17.0 v342, 17.1 v343); Update 3 (11.0 v344, 11.1 v345, 11.2 v346); Update 5 (09.4 v352, 09.5 v353, 09.0 v354, 09.2 v355); Update 6 (09.1 v356, 09.3 v357, 09.6 v358, 09.7 v359, 09.8 v360); Update 7 (07.0 v361, 15.0 v362, 14.0 v363, 04.0 v364, 05.0 v365); Update 8 (13.0 v366, 12.0 v367, 06.0 v368, 10.0 v369, 08.0 v370). Ledger figures: the manual went from 803,764 characters at v338 to 462,194 after Update 8 (minus 42.5 percent); the later Revision 6 to 11 text (ASK 692) brought it to 473,835 at v383. These are parts that W3, the manual writer of the Debate Engine team, had written; W3 took no part in the compression and has not compared the old and new text.',
 'objects': 'engine_manual_parts, 24 new part versions (see manuals). No workflow change.',
 'build_files': 'none named. The ledger names verify_manual_pointers.py (0 findings) and an "independent backtrack #215-#219" (0 lost rules) but no file of the old and new text.',
 'revert': 'none named. The table is append-only: the earlier version of each part is still in engine_manual_parts.',
 'grades': 'Independent grader PASS per batch: Update 2 #65; Update 3 #73; Update 5 #79; Update 6 #97; Update 7 #144; Update 8 #137. "0 lost rules verified in independent backtrack #215-#219".',
 'tests': 'verify_manual_pointers.py 0 pointer findings; independent backtrack #215 to #219, 0 lost rules.',
 'readbacks': 'none stated for the manual parts.',
 'objective_met': 'not stated for the compression; section 1 calls the manual "fully current through Revision 11".',
 'manuals': 'ledger section 3 table, Updates 2, 3, 5, 6, 7, 8.',
}
mver95 = ('Twenty-four part versions, each with its GUARD audit row, by SQL (version, md5 head, length): 17.0 v342 (08841cfc, 11,924), 17.1 v343 (75c03e83, 10,900), 11:36 CST 11-28; 11.0 v344 (a4930941, 22,883), 11.1 v345 (0609a77c, 37,359), 11.2 v346 (8d5d15a1, 13,530), 13:18 CST 11-28; 09.4 v352 (8b520b18, 20,973), 15:36; 09.5 v353 (47fdf434, 15,168), 09.0 v354 (f96ce512, 36,574), 09.2 v355 (455e07d0, 37,714), 15:44 CST 11-28; 09.1 v356 (c3bf59e8, 45,083), 09.3 v357 (b23d87b9, 23,884), 09.6 v358 (2ff83afa, 16,002), 09.7 v359 (fff0200c, 13,791), 09.8 v360 (0d154ff6, 9,599), 16:30 CST 11-28; 07.0 v361 (22be5888, 7,010), 14:44; 15.0 v362 (81d50478, 5,199), 14.0 v363 (9de4cd5b, 5,614), 14:54; 04.0 v364 (f3a8d8fb, 10,337), 05.0 v365 (3723ee49, 8,168), 13.0 v366 (304d9495, 6,951), 12.0 v367 (2cae2aa4, 13,249), 14:56; 06.0 v368 (12f7dc17, 15,047), 10.0 v369 (3a3ebbed, 26,763), 14:57; 08.0 v370 (629f3d38, 34,904), 14:59 CST 11-29')
aud95 = [43121, 43122, 43124, 43125, 43126, 43134, 43135, 43136, 43137, 43138, 43139, 43140, 43141, 43142, 43170, 43171, 43172, 43173, 43174, 43175, 43176, 43177, 43178, 43179]
note95 = ('all 24 GUARD rows exist with claim Anti_Neon_C1 and the part and version the ledger gives; the 24 part versions exist. The whole-manual length and md5 were measured only at v383 (473,835; 40bc039c747a7e404550697227f93af9); the ledger\'s intermediate totals (766,032; 735,985; 591,201; 462,194) and the v338 figure 803,764 were NOT MEASURED. NOT CHECKED AND THE MAIN OPEN POINT: whether any rule was lost. The ledger\'s "0 lost rules" is its own grader\'s finding; no seat of this team has compared the text before and after.')
fn = 'aar_row_695_agy_draft%s.sql' % DRAFT
osrc = mk('MANUAL-COMPRESSION', 695, 'in part', 'written', aud95, [], [], mver95, note95, 'not a run change. Owed by this team if the operator wants it: a before and after comparison of the 24 parts for lost rules.', 'ASK 695 (Antigravity import, no AGY key): engine manual compression, 24 part versions v342 to v346 and v352 to v370', f95, draftfile=fn)
p = OUT + fn; s = open(p).read()
a = s.index("$t$,\n  '", s.index("'in part',")) + 6; b = s.index("',\n  current_setting('truth.session_id')", a)
s = s[:a] + "'Antigravity ledger CLAUDE_LAB_SYNC_LEDGER.md v1.8, section 3, Manual Updates 2, 3, 5, 6, 7, 8; audit_log " + ', '.join(map(str, aud95)) + s[b:]
open(p, 'w').write(s)
fixsrc(fn, 'in part', '\x00', '\x00', ('MANUAL-COMPRESSION', '3, Manual Updates 2, 3, 5, 6, 7, 8'))

# ---- ASK 696: judge roster v7, v8, v10 (ledger section 4 items 1, 2; v10 from the record)
N8N['JUDGE-ROSTER'] = 'no n8n change in this item. '
f96 = {
 'status': 'superseded (v7 by v8, v8 by v9 in ASK 690, v10 by v11 in ASK 694)',
 'owner_seat / builder_seats': 'Anti_Neon_C1 (odv1_judge_order_log saved_by and audit_log performed_by)',
 'aar_at': '16:49, 18:27 and 21:01 CST 2026-11-28; 11:40 CST 2026-11-30',
 'operator_words': 'v7: "under operator approval (18:26 CST)". v8: "operator removed deepseek (slot 8) and glm (slot 9)" after dry regrade 43262. The 16:49 opus insert: "procedural drift logged in Journal 2171". v10: no words in the ledger; the log row saved_by text reads "Anti_Neon_C1 REV13-COST-DIRECT (demote sonnet last pending SQL Editor removal)".',
 'objective': 'Antigravity judge roster changes outside the deploy packages (ledger section 4 items 1 and 2, and judge order v10 from the record; W3\'s plain summary). (1) 16:49 CST 11-28: opus inserted at alternate slot 8 (the ledger calls this procedural drift, Journal 2171). (2) 18:27 CST 11-28, judge order v7: slot 8 replaced with deepseek (deepseek/deepseek-v4.1-flash-1017 through OpenRouter) and glm (z-ai/glm-5.3) appended at slot 9; odv1_record_panel_substitution rebuilt to accept glm and dash_judge_lineup rebuilt with a deepseek OpenRouter branch. (3) 21:01 CST 11-28, judge order v8: deepseek and glm removed after dry regrade 43262 (glm cut off at the length limit 2 of 2 times; deepseek unseated on 3 items), restoring alternates sol, sol62, spark, chatgpt, argon, sonnet, neon; model_config deepseek set inactive; glm stays active as debater and backup enforcer only. (4) 11:40 CST 11-30, judge order v10: sonnet moved to the last alternate slot. Judge order v9 is in ASK 690 and v11 in ASK 694.',
 'objects': 'odv1_judge_order v7, v8, v10; functions odv1_record_panel_substitution and dash_judge_lineup (11-28 builds); model_config deepseek active = false. No workflow change.',
 'build_files': 'none named.',
 'revert': 'none named; v8 is itself the rollback of v7.',
 'grades': 'none stated for these database changes.',
 'tests': 'dry regrade 43262 (the reason for the v8 rollback); functions "verified privilege-locked (anon/authenticated/PUBLIC EXECUTE = false, ASK 494 A2 / ASK 466 intact)".',
 'readbacks': 'function md5s as the ledger gives them: odv1_record_panel_substitution 81118d60 -> 399fa374; dash_judge_lineup c7e27805 -> f49cb822.',
 'objective_met': 'not stated.',
 'manuals': 'none named.',
}
aud96 = [43143, 43146, 43147, 43148, 43152]
note96 = ('audit_log 43143 (16:49 CST 11-28, "UPDATE odv1_judge_order: append opus (alternate ord 8)"), 43146 and 43147 (18:27, the two function builds), 43148 (18:27, JUDGE_POOL_DEEPSEEK_GLM_UPDATE), 43152 (21:01, JUDGE_POOL_REMOVE_DEEPSEEK_GLM): all exist with claim Anti_Neon_C1 and match the ledger. odv1_judge_order_log: id 7 (18:27 CST 11-28; panel gemini, qwen4max, hydrogen; alternates sol, sol62, spark, chatgpt, argon, sonnet, neon, deepseek, glm), id 8 (21:01 CST 11-28; alternates sol, sol62, spark, chatgpt, argon, sonnet, neon), id 10 (11:40 CST 11-30; alternates sol, sol62, spark, chatgpt, argon, neon, opus, luna, sonnet): all saved_by Anti_Neon_C1; ids 7 and 8 match the ledger; id 10 is NOT IN THE LEDGER. NO LOG ROW was found for the 16:49 opus insert (the log goes from the earlier v6 to id 7). No audit row of its own was found for v10; the nearest is 43214 (REV13_COST_DIRECT_LIVE, 11:40 CST 11-30, in ASK 694). PLACED ELSEWHERE: audit_log 43205 to 43213 (11:39 CST 11-30, function builds of Revision 13) and 43217 to 43220 (12:25 CST 11-30, judge order v11) are on the ASK 694 row, where their times and titles put them. NOT CHECKED: the function bodies and md5s; model_config (this seat never selects model_config.notes and did not read the table for this draft); journal 2171.')
fn = 'aar_row_696_agy_draft%s.sql' % DRAFT
osrc = mk('JUDGE-ROSTER', 696, 'in part', 'written', aud96, [], [], None, note96, 'not exercised as such: v7 was live for under three hours and no run row falls in that window (runs 43236 at 13:57 and 43279 at 21:44 CST 11-28 are outside it); v10 was live for 45 minutes with no run.', 'ASK 696 (Antigravity import, no AGY key): judge roster changes v7, v8 and v10, with two function rebuilds and deepseek set inactive', f96, draftfile=fn)
p = OUT + fn; s = open(p).read()
a = s.index("$t$,\n  '", s.index("'in part',")) + 6; b = s.index("',\n  current_setting('truth.session_id')", a)
s = s[:a] + "'Antigravity ledger CLAUDE_LAB_SYNC_LEDGER.md v1.8, section 4 items 1 and 2; odv1_judge_order_log ids 7, 8, 10; audit_log " + ', '.join(map(str, aud96)) + s[b:]
open(p, 'w').write(s)
fixsrc(fn, 'in part', '\x00', '\x00', ('JUDGE-ROSTER', '4 items 1 and 2; judge order v10 from the record'))
import re as _re
for _fn in ['aar_row_695_agy_draft%s.sql' % DRAFT, 'aar_row_696_agy_draft%s.sql' % DRAFT]:
    _s = open(OUT + _fn).read().replace('number assigned by the coordinator, 18:24 CST 2026-11-30', 'number assigned by the coordinator, 18:29 CST 2026-11-30')
    if '696' in _fn:
        _a = _s.index('$j$[{"seat": "Antigravity grader'); _b = _s.index('$j$::jsonb', _a)
        _s = _s[:_a] + '$j$[]' + _s[_b:]
    open(OUT + _fn, 'w').write(_s)

print('done')
