if(false){$("Alt Judge Enforcer Build");$("Alt Judge Enforcer Call openrouter");$("Alt Judge Enforcer Retry Build");$("Alt Judge Enforcer Retry Call openrouter");$("Alt Judge Enforcer Resend Build");$("Alt Judge Enforcer Resend Call openrouter");$("Alt Seated");$("Panel Cure Normalize 1");$("Panel Cure Normalize 2");$("Panel Cure Normalize 3");$("Cited Verses");$("L2 Words");}
const __LT=$('Shared Library').params.jsCode;const __L=JSON.parse(__LT.slice(__LT.indexOf('\n/*LIB*/')+8,__LT.lastIndexOf('\n/*MAP*/')));const __M=JSON.parse(__LT.slice(__LT.lastIndexOf('\n/*MAP*/')+8,__LT.lastIndexOf('\n/*END*/')))["Alt Judge Enforcer Record"];if(!__M)throw new Error('pkgLIB: the Shared Library holds no entry for Alt Judge Enforcer Record');
const __N=__M.n,__P=__M.p;
const __S=__P.map(e=>typeof e==='number'?__L[e]:typeof e[0]==='string'?e[0]:__L.slice(e[0],e[1]+1).join('\n')).join('\n');
if(__S.length!==__N)throw new Error('pkgLIB: rebuilt source is '+__S.length+' bytes, expected '+__N+' (Shared Library does not match this stub)');
return await new Function('$','$input','return (async()=>{\n'+__S+'\n})();')($,$input);
