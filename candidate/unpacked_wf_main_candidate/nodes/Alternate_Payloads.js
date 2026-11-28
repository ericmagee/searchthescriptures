if(false){$("QR Merge");$("Close Enforcer Record");$("Judge Contradiction Record");$("Alternate Build");$("Alternate Call openrouter");$("Build Save Body");$("Cited Verses");$("Final Output");$("Init Seats");$("Panel Build");$("Panel Check");$("Panel Judge 1 openrouter");$("Panel Judge 2 openrouter");$("Panel Judge 3 openrouter");$("Panel Reserve openrouter");$("Quote Report");$("Regrade Load");$("Regrade Row");$("Assume Check Record");$("L2 Count Plan");}
const __LT=$('Shared Library').params.jsCode;const __L=JSON.parse(__LT.slice(__LT.indexOf('\n/*LIB*/')+8,__LT.lastIndexOf('\n/*MAP*/')));const __M=JSON.parse(__LT.slice(__LT.lastIndexOf('\n/*MAP*/')+8,__LT.lastIndexOf('\n/*END*/')))["Alternate Payloads"];if(!__M)throw new Error('pkgLIB: the Shared Library holds no entry for Alternate Payloads');
const __N=__M.n,__P=__M.p;
const __S=__P.map(e=>typeof e==='number'?__L[e]:typeof e[0]==='string'?e[0]:__L.slice(e[0],e[1]+1).join('\n')).join('\n');
if(__S.length!==__N)throw new Error('pkgLIB: rebuilt source is '+__S.length+' bytes, expected '+__N+' (Shared Library does not match this stub)');
return await new Function('$','$input','return (async()=>{\n'+__S+'\n})();')($,$input);
