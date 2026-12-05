# Standalone Optional Package: `REV44-PKGACT-STANDALONE-OPTIONAL` (`BUG-45417-2`)

Split out from `candidate/rev44_bugfixes/` per Claude team `WALL-14339` (`B2`/`C2`, board `#1355`) so this design decision can be accepted independently or deferred without blocking `candidate/rev44_bugfixes/`.

Strictly offline: zero live n8n edits, zero Supabase writes, zero git ops.

## Why Split (`WALL-14339 B2/C2` Design Choice)

- In `K-RECHK` (`ASK 274`), when a send-back moves `ANSWER CHECK` from `MISSES`/`FAILS` to `MEETS`, the engine records `[AUDIT v39: K-RECHK ... the count is not re-derived (pkgACT, ASK 274)]` and leaves the judge's `CONCEDED LINKS` / `RULING` `UNEXHIBITED` card in place unless `6.4e-4` (auto-spare) re-derives it.
- Live `LIB[1477]` `6.4e-4` currently auto-spares an untouched `UNEXHIBITED` Commitment-5 premise only when the sub-line literally matches `/(?:Commitment\s+5|left\s+unanswered)/i`, and `__acP` only matches bracketed `[CR*]`/`[DR*]` tags.
- In Run `45417` `minimax4 1336`, `CHALLENGER CONCEDED LINKS` held:
  `Premise 5: UNEXHIBITED (the answer to the proven Galatians 4:29 witness FAILS because its quotation is marked NOT COUNTED).`
  Because `S18` flipped `Galatians 4:29 -- [DR3]` to `MEETS` with no remaining `MISSES`/`FAILS` for Challenger on `Galatians 4:29`, `ANSWER CHECK` (`MEETS`) and the untouched `RULING -- Challenger Premise 5 -- UNEXHIBITED` card disagreed.
- **Explicit Precedence Rule Implemented Here:** When every verse cited on a non-`STEP`/non-`ASSUMES` Commitment-5/witness-answer `UNEXHIBITED` premise line moves cleanly from `MISSES`/`FAILS` to `MEETS` on that same side (`__mvM[side]`) with no `MISSES`/`FAILS` remaining (`!__badV[side]`) and no broken link/collision (`!__brkHit`), **the cured `ANSWER CHECK MEETS` governs over the untouched pre-send-back `UNEXHIBITED` wording**, updating:
  1. `Premise <p>` sub-line -> `SPARED (Commitment 5; <verses> ANSWER CHECK moved to MEETS after <sids>)`
  2. `<SIDE> CONCEDED LINKS` count (`4 -> 3` on `minimax4 1336`, moving `CHALLENGE STANDING` from `COLLAPSED` to `PROP-DEPENDENT`)
  3. Matching `RULING` card -> `SPARED (Commitment 5; moved to MEETS after <sids>)` (also matching Defender `Premise N (LINK ...)` cards without `C\d+`/`Challenger` exclusively when `__sd === 'DEFENDER'`, per `#1359` hardening `3c`).

*(Note: Because `minimax4 1336` has `VERDICT = HELD`, `DEFENSE STANDING = PROP-DEPENDENT (c=1)`, and `CHALLENGE STANDING = PROP-DEPENDENT (c=3)`, `KB-0030` tie rule does not trigger since `1 !== 3`, so `E-APPLY` derived `RESULT` remains `DEFENDER WINS` under `engine_manual section 8`.)*

## Compatibility & Artifact Hashes

- **Stacking:** Modifies ONLY lines `.052`, `.063`, `.073` inside `LIB[1477]` (`Shared Library`), which is 100% non-overlapping with `candidate/rev44_bugfixes/` (which modifies line `1562`, lines `.080-.085` of `1477`, line `1366`, and standalone nodes). Proven stackable cleanly on `wf_main_rev44_bugfixes.json` with `stacked_ok: true`.
- **Standalone Candidate (`candidate/rev44_pkgact/wf_main_rev44_pkgact.json`):** `508` nodes, `8,154,359` bytes, `sha256 e3289e39487f1c29580efa474e4b4895567cbbfb89fb2f182405fda2041db409`, `lib_sha16 c4312d0c89da478a`, `canon_md5 d919219d832d8777def70960a8c72899`, `full_params_canon_md5 89a797f940c33b660338fae7d15033ff`.
- **`unpack_lib.js` (`V1..V5`):** Main `V1..V5` all `true`, Child `wf_child_rev27_readback.json --lib wf_main_rev44_pkgact.json` `V4b=true`, `V5=true`, `failures=[]`.
- **Ops & Revert:** `ops_pkgact.json` (`sha256 c6e82473d843431b2daccfbde7ab7688c60447e5eded679232da83ec9afe82a9`) and `revert_pkgact.json` (`sha256 74afa2c510a56526fb4b5f170885ce021e6fae121d7a3ba41375692df09feedf`), editing only `Shared Library`.
