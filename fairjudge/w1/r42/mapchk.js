const fs=require('fs'),C=require('/tmp/claude-0/r42/wt/tools/libcore');
const wf=C.loadWorkflow(fs.readFileSync(process.argv[2],'utf8')).wf;
const P=C.splitLib(wf.nodes.find(n=>n.name==='Shared Library').parameters.jsCode);
let ok=0,bad=[];
for(const [k,v] of Object.entries(P.map)){const s=C.rebuild(P.lines,v);if(s.length!==v.n){bad.push(k+' len '+s.length+'!='+v.n);continue;}try{new Function('$','$input','$execution','$json','$runIndex','$node','$items',s);ok++;}catch(e){try{new (Object.getPrototypeOf(async function(){}).constructor)(s);ok++;}catch(e2){bad.push(k+' compile '+e2.message);}}}
// stubs: every code node referencing Shared Library compiles
let st=0,sb=[];for(const n of wf.nodes){const s=n.parameters&&n.parameters.jsCode;if(!s||n.name==='Shared Library')continue;try{new (Object.getPrototypeOf(async function(){}).constructor)(s);st++;}catch(e){sb.push(n.name+': '+e.message);}}
console.log('MAP entries',Object.keys(P.map).length,'rebuild+compile ok',ok,'bad',bad.length,bad.slice(0,5));console.log('code nodes compile',st,'bad',sb.length,sb.slice(0,5));
