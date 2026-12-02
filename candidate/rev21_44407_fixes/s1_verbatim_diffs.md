# Revision 21 (`REV21-44407-FIXES`) Verbatim Diffs (`s1_verbatim_diffs`)

- **Base Main:** `live_snapshots/wf_main_rev20_readback.json` (`id=moMxiV4Irg1uRBZN`, `versionId=1422ee06-64bb-4858-a47a-f657cf81e23c`, `lib_sha16=73544fbefee3a1ce`, `canon_md5=3222cc5ec011419cfc8347b2b3aaad40`)
- **Candidate Main:** `candidate/rev21_44407_fixes/wf_main_rev21_candidate.json` (`lib_sha16=f574dcd26526e58a`, `canon_md5=d43b89aff75475a6eb45b982abe93746`, `child_changed=false`)
- **Base PPJ:** `live_snapshots/wf_ppj_rev19_readback.json` (`id=Y1VIsNB6KBrs1znP`, `versionId=05a88e36-e890-4e18-9067-1507327cdf8d`, `canon_md5=373ceef017a2fe8d3fa69b243e5e643d`)
- **Candidate PPJ:** `candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json` (`canon_md5=d176980f3cf01d8932034a776641b02e`)
- **Base Direct LLM Call:** `live_snapshots/wf_direct_llm_call_rev14_readback.json` (`id=4mskYC013vUJARaE`, `versionId=64ae7660-a6c4-4158-874c-0900803ba2ba`, `canon_md5=24c9a23a25eb088f462dd3a75ca28ade`)
- **Candidate Direct LLM Call:** `candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json` (`canon_md5=823a67782892c4538810e7b16c2ac104`)

## 1. FIX 1 (`CONTINUATION -> length`) -- `Panel Judge Call::Wrap` L16

```diff
-       const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());
+       const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
```

- **jsCode sha256:** `f9e770ad89b884ddef484beae58ef3177c58ceaf43599a4361ae4d02b7a78048` -> `b9cf370e4946f141429a7de6776150d96ffc19853811575d9fbe84f6f2c9daa3`

## 2. FIX 1 (`CONTINUATION -> length`) -- `Direct LLM Call::Normalize Direct Response` L16

```diff
-       const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());
+       const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
```

- **jsCode sha256:** `9f0b4d9a4d29d246cad7a05e3907a9b6af072b457ce6b439208d30cb1064cf2f` -> `aa496c156877bacb1fa95ae420a5eb1ffd6cf44483e11bd3b6dcb5541997fde4`

## 3. BUG-44407-3 (`L2C.tags` `LIB[159..160]`) -- `Main::Shared Library`

### `R21-LIB-159` (`LIB[159]`)
```diff
-   for(const m of t.matchAll(/\[L2\]/g)){const i=m.index;let e=t.length;const nx=t.slice(i+4).search(/\[L[1-4]\]|\n/);if(nx>=0)e=i+4+nx;let seg=t.slice(i+4,Math.min(e,i+4+500));
+   for(const m of t.matchAll(/\[L2\]/g)){const i=m.index;let e=t.length;const nx=t.slice(i+4).search(/\[L[1-4]\]|\n/);if(nx>=0)e=i+4+nx;const __cap=(a,b)=>{let z=Math.min(b,a+4000);if(z<b)while(z<b&&z-a<4120&&/[A-Za-z0-9\u00c0-\u024f\u1e00-\u1eff\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(t[z]))z++;return z;};let seg=t.slice(i+4,__cap(i+4,e));
```

### `R21-LIB-160` (`LIB[160]`)
```diff
-    if(!seg.replace(/[*_\s:.\-]+/g,'').length){const nl=t.indexOf('\n',e+1);seg=t.slice(e,nl<0?t.length:Math.min(nl,e+500));}
+    if(!seg.replace(/[*_\s:.\-]+/g,'').length){const nl=t.indexOf('\n',e+1);seg=t.slice(e,__cap(e,nl<0?t.length:nl));}
```

- **Shared Library sha256:** `0fa815c41a699d1e9caa3aed6bde8d35a392d160d68a00cfe3e306d647d0e5ff` -> `2d81d280afe2220aacef1c2c06248bc7970c5cc1a2cc6bb3108bd881c7e5ef91`
- **MAP entries rebuilt automatically:** `30` entries (Alt Gate Record, Alt Send Back Build, Alt Send Back Record, Alternate Cure Normalize, Alternate Merge Seat, Alternate Payloads, Cure Check, Cure Normalize, Extract Independent Verdict, Gate Record, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, Panel Payloads, R2 Alt Gate Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alternate Cure Normalize, R2 Alternate Merge Seat, R2 Alternate Payloads, Send Back Build, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build, L2C Extract, L2C Build, L2C Citation Scan, L2C Count Plan)
