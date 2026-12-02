import hashlib,sys
B=open('../manual1201/hist/13.0_baseline_v328.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='804faeba73633d37783917420a5a4c03'
b=B.split('\n'); L={i+1:x for i,x in enumerate(b)}; drop=set([1,len(b)])
ST_U="Status: live and UNEXERCISED until a run."
def rep(i,a,c):
    assert L[i].count(a)==1,(i,a,L[i].count(a)); L[i]=L[i].replace(a,c)
def cut_from(i,a,tail=''):
    k=L[i].find(a); assert k>0,(i,a); L[i]=L[i][:k].rstrip()+tail
def D(*r):
    for x in r: drop.add(x)
# 6
L[6]="  - "+ST_U
# pkgRVF 7-22
D(8,10,18,19,20,21)
rep(11,'Before this package, flagKey gave no key to two flag forms, so every such flag printed as "Review flag" even when the seat\'s own cure report said CURED:','Two flag forms have a key of their own:')
cut_from(15,' Not seen in stored data')
L[22]="  - "+ST_U
# pkgNBR 23-36
D(24,26,32,33,34,35)
cut_from(29,' Stored in 30 days')
L[30]="      - Build Save Body cures the flag forms its own key reader knows; pkgSJK gave it the K-W and K-S3 keys (§7)."
L[36]="  - "+ST_U
# pkgRCS 37-66
D(38,54,64)
L[40]="      - Flow (Panel Tokens, Write Tokens, Plain Rule Lines):"
NEW41="        - Usage as each provider reports it: Anthropic input_tokens with cache_creation_input_tokens and cache_read_input_tokens; Gemini usageMetadata (promptTokenCount less cachedContentTokenCount, never below 0, and candidatesTokenCount plus thoughtsTokenCount as output); DeepSeek prompt_cache_miss_tokens and prompt_cache_hit_tokens; OpenAI, Grok and MiMo prompt_tokens and cached_tokens. Panel Tokens and Build Save Body read each form. An OpenRouter reply whose cost is 0 or absent while it reports tokens carries no billed figure, so it is priced from model_prices."
cut_from(45,' Size: code +223',' Status: shown by runs.')
cut_from(46,' Why: in run 42373',' Status: shown by runs.')
rep(47,' Why: google/gemini-3.8-flash reports a cache write equal to its cache read, for the same tokens, so `i` came out negative (57 stored entries, from -1 to -77,682), and the billed cost of those entries fits only prompt minus read.','')
cut_from(47,' Not shown by a run.',' '+ST_U)
rep(48,' A run that reaches the panel is unchanged. No price, prompt or model setting is changed, and record_debate_row_tokens is unchanged.','')
cut_from(48,' Not shown by a run.',' '+ST_U)
L[49]="      - Database:"
L[50]="        - debate_results holds call_costs jsonb and run_cost_usd numeric."
L[51]="        - The table model_prices holds, per million tokens, input, cache read, cache write 5-minute and 1-hour, and output; a peak multiplier and peak hours; the source page; and the date read. Row-level security is on with no policies."
L[52]="        - The prices are the rows of model_prices and are not repeated here: `SELECT * FROM model_prices`."
L[53]="        - record_debate_row_tokens takes p_calls jsonb (default NULL) and prices each call. A call that carries a billed figure above 0, or a billed figure with no input and no output tokens, takes that figure (\"billed\"). Any other call is priced from its model's row in model_prices (\"price list\", an estimate); a model with no row gets no price (\"no price\": NULL, never 0). The model name is matched in lower case, without a leading \"models/\" and without a leading vendor name (openai, google, anthropic, x-ai, xiaomi, deepseek, qwen, meta), with a Claude version written with a dot read with a hyphen, to the longest model_prices name that equals it or that it begins with before a hyphen. A row with a peak multiplier is priced at that multiplier when the call's time falls on Monday to Friday in one of the row's peak hours (UTC), and when the call has no time. It stores call_costs and run_cost_usd (the sum of the priced calls) on the row of that run token written in the last 6 hours. The five-argument call still works."
cut_from(59,' (none in the 11 stored runs)','.')
L[61]="        - A dry run or a regrade stores no cost; its transcript says \"No cost record is stored for this run.\""
D(62)
rep(9," No other node, no prompt, no judge or enforcer text changes.","")
L[63]="    - The record reads only the call nodes: record_debate_row inserts only keys that are real debate_results columns and drops a new key silently; the same usage object is copied into Panel Judge N Route, Panel Judges Collect, the Normalizers and SJ Re-ask Pick and must not be counted twice; the Extract nodes carry their own usage objects that differ from their Call node; panel judges go through the Panel Judge Call subflow and their usage is in Panel Judge N openrouter."
L[66]="    - Status: shown by runs."
# S-C 67-71
D(70)
L[71]="  - Limits: no side is named, because S-C does not record the side; an item whose stored text was cut at 700 characters, or that an older S-C version wrote, gets no note."
# ======== DRAFT 2: W4 Wall 13143 ========
L[3]="- Panel Done -> Panel Tokens (Panel Done also feeds Shadow Gate?). On a failed panel, Panel Done -> Panel Failure Note -> Dry Failed?, which sends a dry run to Dry Failure Stop and any other run to Panel Tokens. Panel Tokens -> Write Tokens? -> Write Tokens -> Get Row; Write Tokens? goes straight to Get Row unless Build Save Body's save body is present and the run is neither a regrade nor dry. Get Row -> Get Judgments -> Get Verse -> Get Guards -> Format Markdown -> Plain Rule Lines -> Save to Drive (one `.md` file in the study folder, operational_doc §11) -> Raise If Incomplete. A failed panel saves the document with `INCOMPLETE - ` and Raise If Incomplete fails the execution. A dry run whose panel fails stops at Dry Failure Stop. A dry regrade writes no document."
rep(11,'otherwise it prints as "Review flag". ','otherwise it prints as "Review flag". A flag also prints as cured when it was answered at the late gate, with the words "CURED at the late gate (pkgLGS)". Flags that name the single judge are left out of the panel flag rows. ')
L[30]="      - Build Save Body holds the K-W and K-S3 keys too (pkgSJK, §7), cures them from CURED report rows and uses the same pattern."
L[41]=L[41]+" The 1-hour cache write is set for an Anthropic call only, the call time for a DeepSeek call only and the billed USD for a billed call only; record_debate_row_tokens adds each entry's `usd` and `src`."
NEW41="        - Usage as each provider reports it: Anthropic input_tokens with cache_creation_input_tokens and cache_read_input_tokens; Gemini usageMetadata (for the call's entry, promptTokenCount less cachedContentTokenCount, never below 0, and candidatesTokenCount plus thoughtsTokenCount as output; the four token totals take promptTokenCount whole); DeepSeek prompt_cache_miss_tokens and prompt_cache_hit_tokens; OpenAI, Grok and MiMo prompt_tokens, with prompt_tokens_details.cached_tokens, else usage.cached_tokens, as the cache read, and for an unbilled call the output also takes total_tokens less the prompt and completion tokens. Panel Tokens and Build Save Body read each form. An OpenRouter reply is billed only when its cost is present and either the billed sum is above 0 or it reports no prompt and no completion tokens; any other reply carries no billed figure and is priced from model_prices."
rep(46,' Status: shown by runs.',' The list also holds the direct call nodes, the batch Primer and Rest nodes and the Lazy Accept calls. Status: shown by runs.')
L[60]="        - The four token totals (input, output, cache write, cache read) are Build Save Body's sums (the eight round Extracts, the Synthesis, Verdict and Diagnostic Normalizers, Lazy Accept SJ Call and its Return Call, and Cure Call openrouter) plus what Panel Tokens adds (Panel Judge 1 to 3, Panel Reserve openrouter and direct, Panel Cure Call 1 to 3, Alternate Call, Early Alternate Reply, Alternate Cure Call and the two R2 nodes). They leave out the resend rounds, Accept Call and Accept Return Call, the other Lazy Accept calls, Send Back, Gate, QR, the single judge's re-ask and every enforcer, close, assume, contradiction, reread and FUM call. The output total is the larger of the call list's output sum and that sum."
L[61]="        - A dry run or a regrade writes no cost: Write Tokens? and Salvage Write Tokens? pass over the write. When the row read by Get Row holds no call cost list, the transcript says \"No cost record is stored for this run.\""
L[63]="    - The record reads only the call nodes: record_debate_row keeps only the keys that are debate_results columns and drops a new key silently; the call list reads Panel Judge N openrouter and not the copies of the same usage object in Panel Judge N Route, Panel Judges Collect, the Normalizers and SJ Re-ask Pick, and skips a response id it has already listed; the Extract nodes carry their own usage objects that differ from their Call node; panel judges go through the Panel Judge Call subflow."
# ======== DRAFT 3: W1 Wall 13145, 13146 G1-G4 ========
L[6]='  - Status: shown by runs; the "not read" branch is live and UNEXERCISED until a run.'
L[22]="  - Status: the K-S3 key is shown by a run; the K-W key is live and UNEXERCISED until a run."
L[36]="  - Status: the export half is shown by a run; the Build Save Body half is live and UNEXERCISED until a run."
assert L[48].endswith(' '+ST_U); L[48]=L[48][:-len(ST_U)]+"Status: shown by a run."
out=[]
for i in range(1,len(b)+1):
    if i in drop: continue
    out.append(L[i])
    if i==41: out.append(NEW41)
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','Shown offline','WALL-','Size','11-11','2026-','first-run check','grade plan','measured'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_13.0_draft{n}.md','w').write(body)
st='\n'+body+'\n'
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
