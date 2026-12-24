import json,subprocess,re
b='origin/antigravity-sync';d='weigh_first_d7_raw_83557ad64/'
def L(f):
    raw=subprocess.run(['git','-C','/home/claude/searchthescriptures','show',f'{b}:{d}{f}.raw.json'],capture_output=True).stdout
    for e in('utf-16','utf-8-sig','utf-8'):
        try: t=json.loads(raw.decode(e))['raw_text'];break
        except Exception: pass
    return json.JSONDecoder().raw_decode(t[t.find('{'):])[0]
json.dump({n:[L(a),L(c)] for n,a,c in [('sol','ts73_sol_d7_sol_01_PANEL_JUDGING_sol','ts73_sol_d7_sol_02_PANEL_CURING_STEP2_RETRY_sol'),('spark3','ts73_spark_rep3_d7_spark_05_PANEL_JUDGING_spark','ts73_spark_rep3_d7_spark_06_PANEL_CURING_STEP2_RETRY_spark')]},open('in/pairs.json','w'))
