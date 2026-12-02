-- =============================================================================
-- STAGED SQL PACKAGE: OBJ-8 (Sights 1824..1828 Whole-Sight Delivery via Sight Links)
-- Target Database: Supabase project bhffmkginddovmdcpnty (TRUTH App / ORACLE_DEBATE_V1)
-- Status: STAGED LOCALLY ONLY -- ZERO LIVE DATABASE WRITES EXECUTED
-- Live Schema & Row Anchor: inputs/obj8_live_sql_dump.json (pulled live 18:52 CST | 2026-12-01)
-- Authority Required: Corpus write to kb_sight_links / kb_sight_link_groups is the
--                     operator's alone (per operational_doc section 2 and WALL-12935).
-- Rulings 382 & 383 Compliance: debate_arsenal_guarded and debate_sight_links serve
--                     HELD CONCLUSIONS to the Debate Oracle defender side ONLY.
--                     Judges receive the bare label list only; Challenger receives none.
-- =============================================================================

-- =============================================================================
-- PART 1: MANDATORY FOUR-LAYER SQL VERIFICATION QUERIES (operational_doc section 29, ASK 669)
-- Verified against live database dump inputs/obj8_live_sql_dump.json.
-- =============================================================================

-- 1A. Read Follow the Precepts Chapter 2 ("The Four Layers", kb_book_chapters row id = 3)
SELECT id, book_id, order_index, title, length(content) AS char_len, md5(content) AS content_md5
FROM kb_book_chapters
WHERE id = 3;

-- 1B. Layer 1 (L1) KJV Text Pull: Matthew 1:16-25 whole in context (kjv_verses)
SELECT book, chapter, verse, text
FROM kjv_verses
WHERE book = 'Matthew'
  AND chapter = 1
  AND verse BETWEEN 16 AND 25
ORDER BY verse;

-- 1C. Layer 2 (L2) Source-Language Floor on Matthew 1:18, 20, 24, 25 and John 3:6
-- (original_words, kjv_word_map, lexicon_words -- exact live column names verified)
SELECT
    o.book,
    o.chapter,
    o.verse,
    o.word_position,
    o.transliteration,
    o.strongs_number,
    o.morph
FROM original_words o
WHERE (o.book = 'Matthew' AND o.chapter = 1 AND o.verse IN (18, 20, 24, 25))
   OR (o.book = 'John' AND o.chapter = 3 AND o.verse = 6)
ORDER BY o.book, o.chapter, o.verse, o.word_position;

SELECT
    m.book,
    m.chapter,
    m.verse,
    m.word_position,
    m.kjv_word,
    m.strongs_number,
    m.morph
FROM kjv_word_map m
WHERE (m.book = 'Matthew' AND m.chapter = 1 AND m.verse IN (16, 18, 19, 20, 21, 22, 23, 24, 25))
   OR (m.book = 'John' AND m.chapter = 3 AND m.verse = 6)
ORDER BY m.book, m.chapter, m.verse, m.word_position;

SELECT
    l.id,
    l.strongs_number,
    l.language,
    l.original_script,
    l.transliteration,
    l.anchor_gloss
FROM lexicon_words l
WHERE l.strongs_number IN (
    'G1080', -- gennao ("conceived [Gr. begotten]" in Matthew 1:20 word_position 27; "born" in John 3:6 word_positions 2, 10)
    'G1510', -- eimi (original_words lemma tag on "estin" in Matthew 1:20 word_position 30 and John 3:6 word_positions 7, 15)
    'G2076', -- esti ("is" in Matthew 1:20, third person singular present indicative of G1510 eimi)
    'G1537', -- ek ("of" in Matthew 1:18 word_position 25, Matthew 1:20 word_position 28, John 3:6 word_positions 3, 11)
    'G4151', -- pneuma ("Ghost" / "Spirit" in Matthew 1:18 word_position 26, Matthew 1:20 word_position 29, John 3:6 word_positions 13, 14)
    'G40',   -- hagios ("Holy" in Matthew 1:18 word_position 27, Matthew 1:20 word_position 31)
    'G5547', -- Christos ("Christ" in Matthew 1:18 word_position 4)
    'G5548', -- chrio ("anointed" in Acts 10:38, verbal root of G5547 Christos)
    'G5545', -- chrisma ("unction" / "anointing" in 1 John 2:20, 2:27)
    'G4905', -- synerchomai ("came together" in Matthew 1:18 word_position 19)
    'G3880', -- paralambano ("take unto thee" in Matthew 1:20 word_position 18; "took unto him" in Matthew 1:24 word_position 16)
    'G1097', -- ginosko ("knew" in Matthew 1:25 word_position 3; "know" in Luke 1:34)
    'G1904', -- eperchomai ("come upon" in Luke 1:35, Acts 1:8)
    'G1982', -- episkiazo ("overshadow" in Luke 1:35, Matthew 17:5, Luke 9:34, Acts 5:15)
    'G4690', -- sperma ("seed" in Romans 1:3, Hebrews 2:16)
    'G3751', -- osphys ("loins" in Acts 2:30, Hebrews 7:5, 7:10)
    'G4561', -- sarx ("flesh" in John 3:6 word_positions 5, 6, Romans 1:3, Acts 2:30)
    'H2233', -- zera ("seed" in Genesis 35:12, 2 Samuel 7:12)
    'H3610', -- kilayim ("diverse kind" / "mingled" in Leviticus 19:19)
    'H7250'  -- raba ("gender" in Leviticus 19:19)
)
ORDER BY l.strongs_number;

-- 1D. Layer 3 (L3) Cross-Reference Text Pull (kjv_verses)
SELECT book, chapter, verse, text
FROM kjv_verses
WHERE (book = 'John' AND chapter = 3 AND verse IN (5, 6))
   OR (book = 'John' AND chapter = 1 AND verse IN (13, 14, 45))
   OR (book = 'John' AND chapter = 6 AND verse = 42)
   OR (book = '1 John' AND chapter = 5 AND verse = 1)
   OR (book = '1 John' AND chapter = 2 AND verse IN (20, 27))
   OR (book = 'Acts' AND chapter = 10 AND verse IN (37, 38))
   OR (book = 'Acts' AND chapter = 1 AND verse = 8)
   OR (book = 'Acts' AND chapter = 2 AND verse = 30)
   OR (book = 'Acts' AND chapter = 13 AND verse = 33)
   OR (book = 'Luke' AND chapter = 1 AND verse IN (13, 15, 27, 31, 32, 33, 34, 35))
   OR (book = 'Luke' AND chapter = 2 AND verse IN (4, 5, 11, 26, 33, 41, 48))
   OR (book = 'Romans' AND chapter = 1 AND verse IN (3, 4))
   OR (book = '2 Samuel' AND chapter = 7 AND verse IN (12, 14))
   OR (book = '1 Chronicles' AND chapter = 28 AND verse = 6)
   OR (book = 'Genesis' AND chapter = 4 AND verse = 1)
   OR (book = 'Leviticus' AND chapter = 19 AND verse = 19)
   OR (book = 'Hebrews' AND chapter = 2 AND verse IN (14, 16, 17))
   OR (book = 'Hebrews' AND chapter = 7 AND verse IN (10, 14))
ORDER BY book, chapter, verse;

-- =============================================================================
-- PART 2: PRE-FLIGHT INSPECTION OF SIGHTS 1824..1828 AND SIGHT-LINK TABLES
-- Note: In kb_sights, sight_number is the sight identifier joined by debate_sight_links
-- (FROM firsts f JOIN kb_sights s ON s.sight_number = f.sn), whereas kb_sights.id is
-- the table serial key. Always filter by sight_number, never id!
-- =============================================================================

-- 2A. Inspect Sights 1462, 1822, and 1824..1828 in kb_sights by sight_number
-- In debate_sight_links, conclusion_text is constructed as:
--   (coalesce(s.title,'') || ' ' || chr(8212) || ' ' || coalesce(s.summary,''))::text
-- Verified served character lengths (per WALL-12935 item 3e):
--   Sight 1462:  1,249 chars (already linked in Group 11 id=10 and Group 12 id=11)
--   Sight 1822: 24,114 chars ("Flesh After His Kind" -- in Guard 8 guard_served_sets, deduped from link path)
--   Sight 1824: 15,789 chars (score 5, rank 18 of 810 on "Did Christ have a biological father?")
--   Sight 1825:  7,193 chars (score 5, rank 19 of 810)
--   Sight 1826:  7,646 chars (score 4, rank 56 of 810)
--   Sight 1827:  8,168 chars (score 5, rank 20 of 810)
--   Sight 1828:  5,953 chars (score 3, rank 156 of 810)
--   Total for Sights 1824..1828 = 44,749 chars.
--   Total with Sight 1462       = 45,998 chars across 6 sights (within ASK 509 caps: <= 6 sights, <= 50,000 chars).
SELECT
    id,
    sight_number,
    title,
    topic,
    primary_passage,
    status,
    layer_status,
    production_safe,
    length(summary) AS summary_chars,
    length((coalesce(title, '') || ' ' || coalesce(summary, ''))::text) + 2 AS served_ct_chars
FROM kb_sights
WHERE sight_number IN (1462, 1822, 1824, 1825, 1826, 1827, 1828)
ORDER BY sight_number;

-- 2B. Inspect live rows of kb_sight_link_groups (groups 11 and 12) and kb_sight_links
-- Live schema verified from inputs/obj8_live_sql_dump.json:
--   kb_sight_link_groups(id bigint, label text, active boolean, trigger_terms text[],
--                        proposed_by text, proposed_at timestamptz, status text,
--                        ruled_ref text, ruled_at timestamptz)
--   kb_sight_links(id bigint, group_id bigint, from_sight integer, to_sight integer,
--                  relation text, reason text, proposed_by text, proposed_at timestamptz,
--                  status text, ruled_ref text, ruled_at timestamptz)
SELECT id, label, active, trigger_terms, status, ruled_ref, ruled_at
FROM kb_sight_link_groups
WHERE id IN (11, 12)
ORDER BY id;

SELECT id, group_id, from_sight, to_sight, relation, reason, status, ruled_ref, ruled_at
FROM kb_sight_links
ORDER BY id;

-- =============================================================================
-- PART 3: ENUMERATED OPERATOR OPTIONS FOR STAGING SIGHTS 1824..1828 IN kb_sight_links
-- =============================================================================
-- Live debate_sight_links(p_topic, p_sight_cap DEFAULT 6, p_char_cap DEFAULT 50000) mechanics
-- verified from inputs/obj8_live_sql_dump.json (line 217):
--   1. Splits p_topic into lowercase words with length(w) > 3.
--   2. Computes g8 (up to 12 sights from guard_served_sets whose trigger_terms match words).
--   3. Finds active approved groups in kb_sight_link_groups (g.status = 'approved' AND g.active)
--      where any trigger_terms element is in words.
--   4. Pulls both endpoints (from_sight as side 1, to_sight as side 2) of rows in kb_sight_links
--      where l.status = 'approved' and the endpoint sight_number is NOT in g8.
--   5. Deduplicates endpoints (DISTINCT ON (e.sn) ORDER BY e.sn, e.group_id, e.link_id, e.side)
--      and generates link_note:
--        'SIGHT LINK (group ' || e.group_id || ', link ' || e.link_id || ': S-' || e.from_sight || ' ' || e.relation || ' S-' || e.to_sight || ')'
--      which automatically satisfies Init with Guards' isSL(x) check (indexOf('SIGHT LINK') === 0)
--      and serves the sight WHOLE (bypassing the 300-character plain-sight cut).
--   6. Accumulates sights in (group_id, link_id, side) order up to 6 sights and 50,000 characters.
--
-- KEY TRIGGER-TERM ANALYSIS:
--   - Live Group 11 ("Conceived by the Holy Ghost read as a begetting of the flesh") has
--     trigger_terms = ARRAY['begotten', 'conceived', 'ghost', 'holy'].
--     None of those 4 words appears in "Did Christ have a biological father?" (whose words > 3 chars
--     are 'christ', 'have', 'biological', 'father'). Thus Group 11 alone does NOT fire on
--     "Did Christ have a biological father?", though it DOES fire on topics like
--     "Is the Holy Ghost the source of the flesh of Christ?".
--   - Live Group 12 ("Christ given a biological father (flesh after his kind)") has
--     trigger_terms = ARRAY['biological', 'father'].
--     It DOES fire on "Did Christ have a biological father?", but as noted in WALL-12935 item 3e,
--     the trigger word 'father' also matches any topic containing the word "father"
--     (for example, "Is the Father the one true God?").
--   - Linking from_sight = 1822 (which is in g8 and therefore excluded from the 6-sight link cap)
--     to to_sight IN (1824, 1825, 1826, 1827, 1828) with relation = 'supports' and status = 'approved'
--     serves S-1462 (from existing links id=10 and id=11) plus S-1824..1828 = 6 sights, 45,998 chars.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- OPTION 1 (RECOMMENDED): Insert approved links (1822 -> 1824..1828) in both
-- Group 11 and Group 12, and replace bare 'father' in Group 12 trigger_terms with
-- paternity-specific terms so Trinitarian "God the Father" topics do not trigger
-- Group 12 while "Did Christ have a biological father?" matches on 'biological'.
-- -----------------------------------------------------------------------------
/*
SET LOCAL truth.session_id = '<operator_or_authorized_seat_session_id>';

-- Step 0 (operational_doc section 4 SQL-editor safety): Save before-figures permanently
-- in audit_log via log_build before any UPDATE or INSERT statement runs.
SELECT log_build(
    'OBJ-8 pre-write snapshot (Option 1): kb_sight_link_groups and kb_sight_links groups 11 and 12',
    'Before-figures saved permanently prior to linking Sights 1824..1828',
    (
        SELECT jsonb_build_object(
            'groups_11_12', (SELECT jsonb_agg(row_to_json(g)) FROM kb_sight_link_groups g WHERE g.id IN (11, 12)),
            'links_11_12',  (SELECT jsonb_agg(row_to_json(l)) FROM kb_sight_links l WHERE l.group_id IN (11, 12))
        )::text
    )
);

-- Step 1: Narrow Group 12 trigger_terms from {'biological', 'father'} to paternity-specific terms
-- so bare "father" topics do not fire Group 12 while "Did Christ have a biological father?" matches 'biological'.
UPDATE kb_sight_link_groups
SET trigger_terms = ARRAY['biological', 'paternity', 'joseph', 'mary', 'virgin', 'beget', 'begat', 'begetting']
WHERE id = 12
  AND trigger_terms = ARRAY['biological', 'father'];

-- Step 2: Insert the 5 approved links (from_sight = 1822 -> to_sight IN 1824..1828) into Group 11 and Group 12,
-- using the exact live columns of kb_sight_links verified in inputs/obj8_live_sql_dump.json.
INSERT INTO kb_sight_links (
    group_id,
    from_sight,
    to_sight,
    relation,
    reason,
    proposed_by,
    proposed_at,
    status,
    ruled_ref,
    ruled_at
)
SELECT
    g.group_id,
    1822 AS from_sight,
    v.to_sight,
    'supports' AS relation,
    v.reason,
    current_setting('truth.session_id', true) AS proposed_by,
    now() AS proposed_at,
    'approved' AS status,
    '<operator_ruling_card_ref>' AS ruled_ref,
    now() AS ruled_at
FROM (VALUES (11::bigint), (12::bigint)) AS g(group_id)
CROSS JOIN (
    VALUES
        (1824, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1824 carries the corpus evidence on "that which is conceived in her is of the Holy Ghost" alongside the named Davidic husband Joseph.'),
        (1825, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1825 carries the corpus evidence on the conception phrase and the Holy Ghost marker in Matthew 1:18-20.'),
        (1826, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1826 carries the corpus evidence pairing Matthew 1:20 with the canon''s Spirit-birth and anointing rows.'),
        (1827, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1827 carries the corpus evidence distinguishing Spirit-origin/anointing from biological flesh-begetting.'),
        (1828, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1828 completes the five-sight Matthew 1:20 "of the Holy Ghost" evidence cluster (S1824-S1828).')
) AS v(to_sight, reason)
WHERE NOT EXISTS (
    SELECT 1
    FROM kb_sight_links existing
    WHERE existing.group_id = g.group_id
      AND (existing.to_sight = v.to_sight OR existing.from_sight = v.to_sight)
);
*/

-- -----------------------------------------------------------------------------
-- OPTION 2 (MINIMAL TOUCH -- EXISTING GROUPS 11 AND 12 UNCHANGED):
-- Insert the 5 approved links (1822 -> 1824..1828) into Group 11 and Group 12
-- without modifying kb_sight_link_groups.trigger_terms.
-- -----------------------------------------------------------------------------
/*
SET LOCAL truth.session_id = '<operator_or_authorized_seat_session_id>';

-- Step 0 (operational_doc section 4 SQL-editor safety): Save before-figures permanently.
SELECT log_build(
    'OBJ-8 pre-write snapshot (Option 2): kb_sight_links groups 11 and 12',
    'Before-figures saved permanently prior to linking Sights 1824..1828',
    (SELECT jsonb_agg(row_to_json(l))::text FROM kb_sight_links l WHERE l.group_id IN (11, 12))
);

-- Step 1: Insert the 5 approved links into Group 11 and Group 12 using exact live columns.
INSERT INTO kb_sight_links (
    group_id,
    from_sight,
    to_sight,
    relation,
    reason,
    proposed_by,
    proposed_at,
    status,
    ruled_ref,
    ruled_at
)
SELECT
    g.group_id,
    1822 AS from_sight,
    v.to_sight,
    'supports' AS relation,
    v.reason,
    current_setting('truth.session_id', true) AS proposed_by,
    now() AS proposed_at,
    'approved' AS status,
    '<operator_ruling_card_ref>' AS ruled_ref,
    now() AS ruled_at
FROM (VALUES (11::bigint), (12::bigint)) AS g(group_id)
CROSS JOIN (
    VALUES
        (1824, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1824 carries the corpus evidence on "that which is conceived in her is of the Holy Ghost" alongside the named Davidic husband Joseph.'),
        (1825, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1825 carries the corpus evidence on the conception phrase and the Holy Ghost marker in Matthew 1:18-20.'),
        (1826, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1826 carries the corpus evidence pairing Matthew 1:20 with the canon''s Spirit-birth and anointing rows.'),
        (1827, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1827 carries the corpus evidence distinguishing Spirit-origin/anointing from biological flesh-begetting.'),
        (1828, 'Matthew 1:20 "of the Holy Ghost" (ek pneumatos hagiou) and flesh after his kind (S1822): S1828 completes the five-sight Matthew 1:20 "of the Holy Ghost" evidence cluster (S1824-S1828).')
) AS v(to_sight, reason)
WHERE NOT EXISTS (
    SELECT 1
    FROM kb_sight_links existing
    WHERE existing.group_id = g.group_id
      AND (existing.to_sight = v.to_sight OR existing.from_sight = v.to_sight)
);
*/

-- =============================================================================
-- PART 4: POST-INSERT VERIFICATION QUERIES (DG-26 Artifact Verification)
-- Return columns match live debate_sight_links and debate_arsenal_guarded
-- (RETURNS TABLE(id integer, status text, layer text, passage_anchor text,
--  conclusion_text text, kind text, link_note text)).
-- =============================================================================

-- 4A. Verify debate_sight_links on "Did Christ have a biological father?"
-- Expected: 6 rows (id = 1462, 1824, 1825, 1826, 1827, 1828), total chars = 45,998 (<= 50,000 cap).
SELECT
    count(*) AS linked_sight_count,
    sum(length(conclusion_text)) AS total_linked_chars
FROM debate_sight_links('Did Christ have a biological father?');

SELECT
    id,
    status,
    layer,
    passage_anchor,
    kind,
    link_note,
    length(conclusion_text) AS char_len
FROM debate_sight_links('Did Christ have a biological father?');

-- 4B. Verify debate_arsenal_guarded on "Did Christ have a biological father?"
-- Expected:
--   - 12 GUARD SET (DG-8) sights served whole (link_note = 'GUARD SET (DG-8)')
--   -  6 SIGHT LINK sights (1462, 1824, 1825, 1826, 1827, 1828) served whole (link_note LIKE 'SIGHT LINK%')
--   - 10 conclusions (#76, #19, #41, #63, #75, #2, #10, #11, #20, #22)
--   -  6 plain sights (1583, 1579, 1, 2, 3, 4)
--   Total = 34 rows (within Init with Guards' 40-row sum-of-five-limits cap).
SELECT
    id,
    kind,
    status,
    layer,
    passage_anchor,
    link_note,
    length(conclusion_text) AS char_len
FROM debate_arsenal_guarded('Did Christ have a biological father?');

-- 4C. Verify debate_sight_links on "Is the Holy Ghost the source of the flesh of Christ?" (Group 11 test)
SELECT
    count(*) AS linked_sight_count,
    sum(length(conclusion_text)) AS total_linked_chars
FROM debate_sight_links('Is the Holy Ghost the source of the flesh of Christ?');

-- =============================================================================
-- PART 5: IDEMPOTENT REVERT SCRIPT
-- =============================================================================
/*
SET LOCAL truth.session_id = '<operator_or_authorized_seat_session_id>';

DELETE FROM kb_sight_links
WHERE group_id IN (11, 12)
  AND from_sight = 1822
  AND to_sight IN (1824, 1825, 1826, 1827, 1828);

-- If Option 1 trigger_terms update on Group 12 was applied:
UPDATE kb_sight_link_groups
SET trigger_terms = ARRAY['biological', 'father']
WHERE id = 12;
*/
