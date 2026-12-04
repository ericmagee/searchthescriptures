# Revision 39 (`REV39-SIGHT24-SERVED-SET`) Verbatim SQL Diffs

- Scope: `WALL-14059 D(1)` (add Sight 24 `"Isaiah 7:14: Almah vs Bethulah"`, `ESTABLISHED`, `628` chars to `guard_served_sets(8)` right between `23` and `25`; raise served-set cap `18 -> 19`).
- Workflow changes required for served-set cap: **NONE** (`Init with Guards` `40`-row cap holds comfortably: `19` `GUARD SET (DG-8)` + `1` conclusion + `10` linked + `6` `SIGHT LINK` = `36 <= 40`).
- Grants preserved explicitly on both read RPCs (`ASK 494 A2` / Rev 22D parity): `anon=true, authenticated=false, public=false, service_role=true, lab_seat=true`.
- `operational_doc v152 section 4` SQL Editor DDL split provided: if Supabase MCP `execute_sql` times out on `ALTER TABLE ... DROP CONSTRAINT`, run `sql_editor_ddl_constraint_rev39.sql` in Supabase SQL Editor first, then `sql_rev39_sight24_dml_and_funcs_only.sql` via `execute_sql` (zero `DROP` statements). Revert symmetrically: `revert_sql_rev39_sight24_dml_and_funcs_only.sql` first, then `revert_sql_editor_ddl_constraint_rev39.sql`.

## 1. `public.debate_arsenal_guarded(text)`
- Prior live `prosrc_md5` (Rev 22D v2, `audit 44499`): `991a5935291e0efa92a6c57a3b23eadb` (`2134` chars)
- Candidate `prosrc_md5`: `650884473122e7e785077491b5955e15` (`2134` chars)
- Only change (existing body preserved byte-for-byte):
```sql
-  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 18),
+  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 19),
```

## 2. `public.debate_sight_links(text, integer, integer)`
- Prior live `prosrc_md5` (Rev 22D v2, `audit 44499`): `aa007685c17e73aaab7589a076764560` (`3180` chars)
- Candidate `prosrc_md5`: `c6098c2b79abc1690e69f1bd46ecb711` (`3180` chars)
- Only change (existing body preserved byte-for-byte):
```sql
-  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 18),
+  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 19),
```

## 3. `public.guard_served_sets` CHECK constraint + `guard_num = 8`
- Prior CHECK constraint (`guard_served_sets_sight_numbers_check`): `cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18`
- Candidate CHECK constraint (`guard_served_sets_sight_numbers_check`, altered BEFORE `UPDATE`, restored AFTER revert `UPDATE`): `cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19`
- Prior `sight_numbers` (18): `ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266,6,1825,1826,1824,1827,1828]`
- Candidate `sight_numbers` (19): `ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828]`
- Appended `ruled_ref` provenance (zero operator name per section 0(7)): `Sight 24 (Isaiah 7:14: Almah vs Bethulah) added between 23 and 25 and limit raised to 19 per Claude Lab and Antigravity team agreement 2026-12-03 (WALL-14059 D(1), operational_doc v152 section 2 and section 32)`
