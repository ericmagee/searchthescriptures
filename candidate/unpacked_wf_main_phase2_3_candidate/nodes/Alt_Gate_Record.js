if(false){$("QR Merge");$("Alt Gate Build");$("Alt Seated");$("Alt Send Back Record");$("Cited Verses");$("L2 Lexicon");$("L2 Words");$("Alt Gate Call openrouter");$("Alt Late Gate Build");$("Alt Late Gate Call openrouter");$("Alt Reread Record");$(String());}
const __LT=$('Shared Library').params.jsCode;const __L=JSON.parse(__LT.slice(__LT.indexOf('\n/*LIB*/')+8,__LT.lastIndexOf('\n/*MAP*/')));const __M=JSON.parse(__LT.slice(__LT.lastIndexOf('\n/*MAP*/')+8,__LT.lastIndexOf('\n/*END*/')))["Alt Gate Record"];if(!__M)throw new Error('pkgLIB: the Shared Library holds no entry for Alt Gate Record');
const __N=__M.n,__P=__M.p;
const __S=__P.map(e=>typeof e==='number'?__L[e]:typeof e[0]==='string'?e[0]:__L.slice(e[0],e[1]+1).join('\n')).join('\n');
if(__S.length!==__N)throw new Error('pkgLIB: rebuilt source is '+__S.length+' bytes, expected '+__N+' (Shared Library does not match this stub)');
return await new Function('$','$input','return (async()=>{\n'+__S+'\n})();')($,$input);
