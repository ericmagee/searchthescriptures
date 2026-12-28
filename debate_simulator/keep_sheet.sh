#!/bin/bash
# Keeps the raw replies and the finished sheet of a paid run. bash keep_sheet.sh <folder in runs> <seat> <folder in reports>
set -e; mkdir -p "reports/$3"; cp "runs/$1/paid.jsonl" "reports/$3/raw_replies.jsonl"
python3 -I - "$1" "$2" "$3" <<'P'
import json,sys
run,seat,out=sys.argv[1:]
v=[j['verdict_ledger'] for j in json.load(open(f'runs/{run}/state.json'))['panel_judgments'] if j.get('seat')==seat]
assert len(v)==1 and v[0].get('collisions'), 'no finished sheet of that seat'
json.dump(v[0],open(f'reports/{out}/finished_sheet.json','w'),indent=1,ensure_ascii=False)
P
md5sum reports/$3/raw_replies.jsonl reports/$3/finished_sheet.json
