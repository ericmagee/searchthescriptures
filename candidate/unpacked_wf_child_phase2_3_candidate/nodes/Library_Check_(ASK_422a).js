 
const __SHA422=(s)=>{const u=[];for(let i=0;i<s.length;i++){let c=s.charCodeAt(i);if(c>=0xd800&&c<0xdc00&&i+1<s.length){const d=s.charCodeAt(i+1);if(d>=0xdc00&&d<0xe000){c=0x10000+((c-0xd800)<<10)+(d-0xdc00);i++;}else c=0xfffd;}else if(c>=0xd800&&c<0xe000)c=0xfffd;
 if(c<0x80)u.push(c);else if(c<0x800)u.push(0xc0|c>>6,0x80|c&63);else if(c<0x10000)u.push(0xe0|c>>12,0x80|c>>6&63,0x80|c&63);else u.push(0xf0|c>>18,0x80|c>>12&63,0x80|c>>6&63,0x80|c&63);}
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];const l=u.length;u.push(0x80);while(u.length%64!==56)u.push(0);const hb=Math.floor(l/0x20000000),lb=(l*8)>>>0;u.push(hb>>>24&255,hb>>>16&255,hb>>>8&255,hb&255,lb>>>24,lb>>>16&255,lb>>>8&255,lb&255);
 const W=new Array(64);for(let o=0;o<u.length;o+=64){for(let t=0;t<16;t++)W[t]=(u[o+4*t]<<24|u[o+4*t+1]<<16|u[o+4*t+2]<<8|u[o+4*t+3])>>>0;
  for(let t=16;t<64;t++){const a=W[t-15],b=W[t-2];const s0=(a>>>7|a<<25)^(a>>>18|a<<14)^(a>>>3),s1=(b>>>17|b<<15)^(b>>>19|b<<13)^(b>>>10);W[t]=(W[t-16]+s0+W[t-7]+s1)>>>0;}
  let [a,b,c,d,e,f,g,h]=H;for(let t=0;t<64;t++){const S1=(e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7),ch=(e&f)^(~e&g),T1=(h+S1+ch+K[t]+W[t])>>>0,S0=(a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10),mj=(a&b)^(a&c)^(b&c),T2=(S0+mj)>>>0;h=g;g=f;f=e;e=(d+T1)>>>0;d=c;c=b;b=a;a=(T1+T2)>>>0;}
  H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;}
 return H.map(x=>x.toString(16).padStart(8,'0')).join('');};
const __LIBSHA422=(code)=>{const s=String(code||'');const a=s.indexOf('\n/*LIB*/'),b=s.indexOf('\n/*MAP*/');if(a<0||b<a)return null;try{return __SHA422(JSON.stringify(JSON.parse(s.slice(a+8,b)))).slice(0,16);}catch(e){return null;}};  



const __MAPEXTRA422=["REFP","Alternate Merge CPD"];
const __MAPSHA422=(code,side)=>{const s=String(code||'');const a=s.lastIndexOf('\n/*MAP*/'),b=s.lastIndexOf('\n/*END*/');if(a<0||b<a)return null;try{const M=JSON.parse(s.slice(a+8,b));let k=Object.keys(M);
 if(side==='engine'){if(!__MAPEXTRA422.every(x=>k.includes(x)))return null;k=k.filter(x=>!__MAPEXTRA422.includes(x));}return __SHA422(JSON.stringify(k.sort().map(x=>[x,M[x]]))).slice(0,16);}catch(e){return null;}};  
 
/* ASK 578: the child has no Shared Library node; it checks the engine library text passed in the call, then drops it from pass */
const __it=$input.all();const __p=(__it[0]&&__it[0].json&&__it[0].json.pass)||{};const __eng=(typeof __p.lib_sha==='string'&&__p.lib_sha)?__p.lib_sha:null;const __engm=(typeof __p.map_sha==='string'&&__p.map_sha)?__p.map_sha:null;const __lc=(typeof __p.lib==='string'&&__p.lib)?__p.lib:null;
if(!__lc)throw new Error('pkgLIB1: the call carries no library text (ASK 578)');const __own=__LIBSHA422(__lc),__ownm=__MAPSHA422(__lc,'engine');
if(!__eng||!__own||__eng!==__own||!__engm||!__ownm||__engm!==__ownm)throw new Error('pkgLIB1: the library text received differs from the engine library, engine lib '+(__eng||'none')+' map '+(__engm||'none')+', received lib '+(__own||'none')+' map '+(__ownm||'none'));
return __it.map((i,k)=>{const {lib:__x,...__rest}=i.json.pass;return {json:{...i.json,pass:__rest,lib422:{engine:__eng,child:__own,engine_map:__engm,child_map:__ownm,same:true}},pairedItem:{item:k}};});