# Revision 18 Gemini PPJ & Cure Hotfix (`REV18-PPJ-CURE-GEMINI`) Verbatim Diffs

- **Base PPJ:** `live_snapshots/wf_ppj_rev14_readback.json` (`id=Y1VIsNB6KBrs1znP`, `versionId=abbcde20-7bf0-4543-9abb-792bc9efdbd4`, `canon_md5=9b58ec35ba014b3136686d79674e6dde`)
- **Candidate PPJ:** `candidate/rev18_ppj_cure_gemini_fix/wf_ppj_candidate.json` (`canon_md5=373ceef017a2fe8d3fa69b243e5e643d`, `canon_bytes=19812`)
- **Base Cure:** `live_snapshots/wf_cure_rev14_readback.json` (`id=c7366RPLb8vdMQg6`, `versionId=84200a6b-1d02-4dce-b7ab-2ee2868918df`, `canon_md5=356aabf6fa749da1c6e897f0abe752bf`)
- **Candidate Cure:** `candidate/rev18_ppj_cure_gemini_fix/wf_cure_candidate.json` (`canon_md5=6acc8545027f02374701ba4c009b1074`, `canon_bytes=19522`)

## 1. `Panel Judge Call` (`Y1VIsNB6KBrs1znP`) -> `Prepare PPJ Request` L312

```diff
-     model: q.body.model,
+     model: q.body.model || q.api_model,
```

- **jsCode sha256:** `09946d97cbd00e6dc96899383f83f04e474fc2e7339130f3f0dc224975b80176` -> `17aef8f8c3f9358d76e323613e2351ee0b31e95feae2b6a62cc9504055b99afb`

## 2. `Cure Call` (`c7366RPLb8vdMQg6`) -> `Prepare Cure Request` L309

```diff
-     model: raw.body.model,
+     model: raw.body.model || raw.api_model || raw.model || cureObj.api_model || cureObj.model || itemObj.api_model || itemObj.model,
```

- **jsCode sha256:** `1a7864c6823eb786f04d2f795f32c3385914ca11e02c5d351645c1402ab14ee5` -> `bb338537c57e268bb3bf33ff10adbb3a52e8e8f89d33f04988aacda3732bb6c4`

## Caller Audit Note (Main Rev 18 & Child Rev 14)

- All 6 direct Cure callers (`Panel Cure Call 1..3 openrouter`, `Cure Call openrouter`, `Alternate Cure Call openrouter`, and Child `R2 Alternate Cure Call openrouter`) pass the model name inside `item.cure.model` (`cureObj.model`, populated from `jd.api_model`, `a.api_model`, or `B.judge_model`), NOT `raw.api_model` or `cureObj.api_model`. Including `cureObj.model` in the fallback chain fixes every Main and Child Cure caller for Gemini-form bodies (`{systemInstruction, contents, generationConfig}` with no `body.model`).
- All 6 FUM callers (`FUM Call Panel 1..3`, `FUM Call Alternate`, `FUM Call Cure`, Child `FUM Call R2 Alternate`) pass `$json` as `item` (keeping `item.cure.model` accessible via `cureObj`), though `fumAsk2024` (`LIB[1965]`) itself omits `fum.model` and `fum.api_model` and `LIB[1953]` restricts FUM to `messages`-form requests only.
