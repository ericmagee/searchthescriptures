const W=process.argv[2];
const M=await import(W+'/supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts');
const t=`LINK 1: HELD\n1. Matthew 1:18 "Now the birth of Jesus Christ was on this wise" [L1]\n[L1] Corinthians 15:38: "But God giveth it a body as it hath pleased him"\n[L1] 1 Corinthians 15:38: "But God giveth it a body as it hath pleased him"\n[L1] Hezekiah 3:4: "a verse in no book of the KJV at all here"\n[L1] Matthew 1:99: "a verse that does not exist in Matthew at all"`;
const refs=M.extractVerseRefsFromTexts([t],200); console.log('refs',JSON.stringify(refs.map(r=>r.book+' '+r.chapter+':'+r.verse)));
const kjv=[{book:'Matthew',chapter:1,verse:18,text:'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'},{book:'1 Corinthians',chapter:15,verse:38,text:'But God giveth it a body as it hath pleased him, and to every seed his own body.'}];
const fetched=new Set(refs.map(r=>(r.book+' '+r.chapter+':'+r.verse).toLowerCase()));
const c=M.scanAndVerifyCitations({CR3:t,CR1:'',DR1:'',CR2:'',DR2:'',DR3:'',CR4:'',DR4:''},kjv,refs,null,{fetchedRefKeys:fetched});
for(const i of c.items) console.log(JSON.stringify(i));
