if(false){$("Cited Verses");$("Gate Record");$("Panel Build");$("Panel Cure Check");$("Quote Report");$("R2 Alt Gate Record");$("R2 Alt Judge Enforcer Record");$("R2 Alt Reread Record");$("R2 Alt Seated");$("R2 Alt Send Back Record");$("R2 Alternate Merge");$("R2 Alternate Merge Seat");$(String());}
const __LT=$('Alternate Pass In').first().json.pass.lib/* ASK 578: the engine library text, passed in the call */;const __L=JSON.parse(__LT.slice(__LT.indexOf('\n/*LIB*/')+8,__LT.lastIndexOf('\n/*MAP*/')));const __M=JSON.parse(__LT.slice(__LT.lastIndexOf('\n/*MAP*/')+8,__LT.lastIndexOf('\n/*END*/')))["R2 Alternate Merge"];if(!__M)throw new Error('pkgLIB: the Shared Library holds no entry for R2 Alternate Merge');
const __N=__M.n,__P=__M.p;
const __S=__P.map(e=>typeof e==='number'?__L[e]:typeof e[0]==='string'?e[0]:__L.slice(e[0],e[1]+1).join('\n')).join('\n');
if(__S.length!==__N)throw new Error('pkgLIB: rebuilt source is '+__S.length+' bytes, expected '+__N+' (Shared Library does not match this stub)');
return await new Function('$','$input','return (async()=>{\n'+__S+'\n})();')($,$input);
