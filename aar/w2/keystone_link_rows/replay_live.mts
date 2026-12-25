import zlib from 'node:zlib'; import fs from 'node:fs';
const R='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/tr/kr/supabase/functions/debate-engine-ts/';
const b:any=await import(R+'core/bad_testimony_dashboard.ts');
const I='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/wt410/aar/w2/break_rule_test/inputs/', K='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/wt410/aar/w2/kept_lines_test/raw_in_engine/';
for (const d of ['first','second','third']) {
  const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(I+d+'_debate.json.gz')).toString()); const ks=j.dash.keystone_grants_entries; const rounds=j.cp.rounds;
  for (const ke of ks) {
    const st=j.dash.order7_keystone[ke.side]; const o=ks.find((x:any)=>x.side!==ke.side);
    const oldR=b.extractOrder7KeystoneRefs(o.keystone_line), newR=b.order7RowsOfKeystone(o,rounds);
    console.log('==',d,ke.side,'facts',JSON.stringify(st.line_facts),'other rows',oldR.length,'->',newR.length,'added:',newR.slice(oldR.length).map((r:any)=>r.ref).join('; '));
    const cand=st.reader_answers.map((a:any)=>({num:a.line_num,round:a.round,quote:a.line}));
    const items=(k:string)=>st.reader_answers.filter((a:any)=>a[k]).map((a:any)=>({num:a.line_num,line:a.line,...a[k]}));
    const run=(refs:any)=>b.evaluateOrder7KeystoneJoin({side:ke.side,keystoneEntry:ke,candidateLines:cand,lineFacts:st.line_facts,rounds,terraCStatus:'OK',terraDStatus:'OK',terraCItems:items('terra_c'),terraDItems:items('terra_d'),otherKeystoneRefs:refs,enforceLayers:true,ownWords:true});
    const A=run(oldR),B=run(newR); const show=(r:any)=>r.sideState.joined_lines.map((l:any)=>l.line_num+':'+l.row_ref).join(' ; ');
    console.log('  stored',st.joined_lines.map((l:any)=>l.line_num+':'+l.row_ref).join(' ; '),'\n  old   ',show(A),'\n  new   ',show(B));
    for (const l of B.sideState.joined_lines) if(!A.sideState.joined_lines.some((x:any)=>x.line_num===l.line_num)) console.log('   NEW',l.line_num,l.round,l.row_ref,JSON.stringify(l.facts),'\n      ',l.line);
    for (const w of A.warnings.filter((w:string)=>/laid no row/.test(w))) console.log('   old warn',w);
    const gy=st.reader_answers.filter((a:any)=>['terra_c','terra_d'].some(k=>a[k]?.fact!=null)).length; console.log('  lines with a fact from a reader:',gy,'own words old/new',A.sideState.own_words_lines?.length,B.sideState.own_words_lines?.length);
  }
}
