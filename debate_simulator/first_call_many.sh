# bash first_call_many.sh <situation> <commit> <from> <to>: asks the first call of one judge again, each answer kept as reports/first_call/<situation>/<commit>_<n>.json; an answer kept already is never asked again. Each run is typed by hand; the price is printed first by --plan.
cd "$(dirname "$0")"; S=$1; E=$2; O=reports/first_call/$S; mkdir -p $O
for n in $(seq $3 $4); do F=$O/${E:0:9}_$n.json; [ -e $F ] && { echo "$F stands"; continue; }
  node --experimental-strip-types --no-warnings sim.mts situations/$S.json --engine $E --quiet --pay 2>&1 | grep -E "ended|NOT SENT"; cp runs/${S}__${E:0:9}/paid.jsonl $F; done
python3 -I - $O <<'P'
import json,glob,sys
for f in sorted(glob.glob(sys.argv[1]+'/*.json')):
    j=json.loads(json.loads(open(f).readline())['text']); print(f.split('/')[-1],[(s['side'][0],s['id'],s.get('fault')) for s in j['statement'] if s['point']=='WEAKEST'])
P
