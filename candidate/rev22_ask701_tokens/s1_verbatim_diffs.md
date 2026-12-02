# Revision 22C (`ASK 701` / `BUG-44407-2`) Verbatim SQL Diff

- Target function: `public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb)`
- Prior live `prosrc_md5`: `92a05caa3d86fb2ec94e97376bf9b055` (`3420` chars, `live_snapshots/sql_record_debate_row_tokens_live.sql`)
- Candidate `prosrc_md5`: `7774b66923e6425cd549de6f513abd53` (`3409` chars)
- Pricing/cost block (`IF p_calls IS NOT NULL ... END IF;`): **100% byte-for-byte identical** (`2875` chars)
- `ASK 494 A2` grants: `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role, lab_seat;` preserved explicitly.
- Workflow changes required: **NONE** (`0` n8n nodes modified).

## Verbatim `WHERE` Clause Diff (First `UPDATE debate_results`)

Before:
```sql
   WHERE run_token = p_run_token
     AND created_at > now() - interval '6 hours'
     AND p_input >= coalesce(input_tokens, 0)
     AND p_output >= coalesce(output_tokens, 0)
     AND p_cache_write >= coalesce(cache_write_tokens, 0)
     AND p_cache_read >= coalesce(cache_read_tokens, 0);
```

After:
```sql
   WHERE run_token = p_run_token
     AND created_at > now() - interval '6 hours'
     AND p_input IS NOT NULL
     AND (
       p_output >= coalesce(output_tokens, 0)
       OR (p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' AND jsonb_array_length(p_calls) > 0)
     );
```

## Companion `Build Save Body` `__normU` Parity Note

This SQL fix stands cleanly on its own without requiring any `Build Save Body` workflow change:
- Every completed or post-panel fail-closed run (including Run `44407`) reaches `Panel Tokens -> Write Tokens`, which supplies the authoritative normalized post-panel totals (`p_input`, `p_output`, `p_cache_write`, `p_cache_read`, `p_calls`) and now updates all four top-level columns cleanly.
- `Salvage Write Tokens` passes `p_input = NULL` and remains a clean no-op on the first `UPDATE` while still updating `call_costs` and `run_cost_usd`.
- An optional future follow-up aligning `Build Save Body` `__normU` with `Panel Tokens` `ov` / `__oaDir` normalization would only affect rows that abort mid-debate *before* `Panel Tokens` runs, and is not required to close `ASK 701` / `BUG-44407-2`.
