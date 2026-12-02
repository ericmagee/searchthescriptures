# Revision 22D (`P2a` + `P4` Served-Set Expansion) Verbatim SQL Diffs

- Scope: `WALL-13683`, `WALL-13733..13738` (engine-side SQL served-set cap `12 -> 18` + 6 DG-8 sights `6, 1825, 1826, 1824, 1827, 1828`).
- Workflow changes required: **NONE** (`0` n8n nodes modified; `Init with Guards` 40-row cap holds comfortably: `18` `GUARD SET (DG-8)` + `1` conclusion + `10` linked + `6` `SIGHT LINK` = `35 <= 40`).
- Grants preserved explicitly on both functions: `anon=true, authenticated=false, public=false, service_role=true, lab_seat=true`.

## 1. `public.debate_arsenal_guarded(text)`
- Prior `prosrc_md5`: `c1c3261ee50c190497e9280ce17c8a7b` (`2134` chars)
- Candidate `prosrc_md5`: `991a5935291e0efa92a6c57a3b23eadb` (`2134` chars)
- Only change (existing body including its existing `' — '` separator preserved byte-for-byte):
```sql
-  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 12),
+  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 18),
```

## 2. `public.debate_sight_links(text, integer, integer)`
- Prior `prosrc_md5`: `d47c9ad63fa0f0f60a7c71873cce5516` (`3180` chars)
- Candidate `prosrc_md5`: `aa007685c17e73aaab7589a076764560` (`3180` chars)
- Only change (existing body including its existing `' — '` separator preserved byte-for-byte):
```sql
-  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 12),
+  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 18),
```

## 3. `public.guard_served_sets` (`guard_num = 8`)
- Prior `sight_numbers` (12): `ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266]`
- Candidate `sight_numbers` (18): `ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266,6,1825,1826,1824,1827,1828]`
- Appended `ruled_ref` provenance (zero operator name per section 0(7)): `P2a+P4 (WALL-13683, WALL-13734, WALL-13736): +6,1825,1826,1824,1827,1828; cap 12->18`
