# Offline Revision 48 MiniMax M4 Debater Patch (`candidate/rev48_minimax4/`)

**Status:** Strictly offline local staging package on top of live Main Revision 48 (`live_snapshots/wf_main_rev48_readback.json`, `moMxiV4Irg1uRBZN`, `versionId ee769935-71dc-4e63-92ba-65008be9bf88`, `canon_md5 2f925f1b05fef7d5e31550dd5aa90aaa`).
**Non-Authorization Notice (`the_wall_manual v24 section 7.1`):** Strictly offline staging only. Zero live n8n edits/publishes, zero Supabase writes, zero corpus/manual writes, zero git commits/pushes, zero live runs.

## Scope (3 Nodes Changed, 0 LIB Lines Changed, 0 Connections Changed)

Enables `minimax4` as a valid debater seat cleanly (e.g. `{defender:{engine:'minimax4',profile:'oracle'}, challenger:{engine:'spark',profile:'plain'}}`) while keeping `deepseek` and legacy `alt_minimax3`/`alt_minimax31` blocked and making zero changes to `Shared Library`, connections, Child (`MqQHRl7mQQ0z8QdT`), sub-workflows, Rulings 382/383 prompts, `04.0 NO REASONING FIELD`, or OpenRouter `cache_control`:

1. **`Init Seats`**:
   - L13 `ENG`: added `minimax4:{fam:'openrouter',mc:'minimax4'}`.
   - L19: exempted `String(x.engine||'').trim().toLowerCase()!=='minimax4'` from the legacy `BB-6997` MiniMax debater block so `alt_minimax3`, `alt_minimax31`, and generic `minimax` remain blocked (and L20 `deepseek` remains blocked).
2. **`Resolve Seats`**:
   - L16: changed `debFam.indexOf('minimax')>=0` to `[D,C].some((s,i)=>debFam[i]==='minimax'&&s.mc_seat!=='minimax4')` so `minimax4` resolves with `fam:'openrouter'`, `model:'minimax/minimax-m4'`, `tok:131072`, `family:'minimax'`, while any non-`minimax4` seat of family `minimax` remains blocked even if paired alongside `minimax4`.
3. **`Accept Build`**:
   - L6 `ENG_SEAT`: added `minimax4:'minimax4'`.

## Downstream Audit Summary

- `D1..D4 Build`, `C1..C4 Build`, `D2B..D4B Build`, `C1B..C4B Build`: zero engine allow-lists; `minimax4` routes cleanly to `fam:'openrouter'` (`fam_idx: 5` -> `D* Call openrouter`) with `max_tokens: 131072`, `session_id`, and zero `cache_control` injection; `spark` routes to `fam:'meta'` (`fam_idx: 8` -> `C* Call direct`).
- `QR Final`, `QR Merge`, `QR Follow Build`, `QR Follow Final`: route `openrouter` cleanly via `QR Answer D Route` / `QR Follow D Route` output `[1]`.
- `Format Markdown` L106 & `Failure Salvage` L28: `MN('minimax/minimax-m4')` already renders `'MiniMax M4'`.

## Build & Verify Commands

```bash
python candidate/rev48_minimax4/build_rev48_minimax4.py
node candidate/rev48_minimax4/verify_rev48_minimax4.js
```
