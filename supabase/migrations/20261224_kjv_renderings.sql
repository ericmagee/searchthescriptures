-- Every rendering the KJV text gives each Hebrew or Greek number, with counts. Reads kjv_word_map only.
-- Called by the engine for the served sheet (core/original_words.ts). Run only on the operator's yes.
CREATE OR REPLACE FUNCTION public.kjv_renderings(p_numbers text[])
RETURNS TABLE(strongs_number text, renderings jsonb)
LANGUAGE sql STABLE SET search_path = public AS $f$
  WITH hit AS (
    SELECT m.strongs_number AS sn, m.kjv_word FROM kjv_word_map m WHERE m.strongs_number = ANY(p_numbers)
    UNION ALL
    SELECT x.sn, m.kjv_word FROM kjv_word_map m CROSS JOIN LATERAL unnest(string_to_array(m.strongs_number, '+')) AS x(sn)
     WHERE m.strongs_number LIKE '%+%' AND x.sn = ANY(p_numbers)
  ), counted AS (
    SELECT sn, lower(regexp_replace(kjv_word, '[^A-Za-z''-]', '', 'g')) AS w, count(*) AS n FROM hit GROUP BY 1, 2
  )
  SELECT sn, jsonb_object_agg(w, n) FROM counted WHERE w <> '' GROUP BY sn
$f$;
GRANT EXECUTE ON FUNCTION public.kjv_renderings(text[]) TO anon, authenticated, service_role;
