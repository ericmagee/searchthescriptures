-- DRAFT, NOT APPLIED. Wall 18862 item 3. Goes in only on the operator's yes, together with the engine change of the same branch.
-- One change to record_debate_row_tokens: the price row must bear exactly the stored name; the row of a shorter name no longer
-- gives a price. A call without a row is stored with usd null and src 'no price', as the function does today for such a call.
-- Way back: the same text with these three lines in place of "AND mp.model = n.nm":
--   AND (mp.model = n.nm OR n.nm LIKE mp.model || '-%')
--   ORDER BY length(mp.model) DESC
--   LIMIT 1
CREATE OR REPLACE FUNCTION public.record_debate_row_tokens(p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb DEFAULT NULL::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_n integer; v_c jsonb;
BEGIN
  UPDATE debate_results
     SET input_tokens = p_input,
         output_tokens = p_output,
         cache_write_tokens = p_cache_write,
         cache_read_tokens = p_cache_read
   WHERE run_token = p_run_token
     AND created_at > now() - interval '6 hours'
     AND p_input IS NOT NULL
     AND (
       p_output >= coalesce(output_tokens, 0)
       OR (p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' AND jsonb_array_length(p_calls) > 0)
     );
  GET DIAGNOSTICS v_n = ROW_COUNT;

  IF p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' THEN
    SELECT coalesce(jsonb_agg(e.x || jsonb_build_object('usd', e.usd, 'src', e.src) ORDER BY e.ord), '[]'::jsonb)
      INTO v_c
      FROM (
        SELECT
          c.x,
          c.ord,
          CASE
            WHEN (c.x ? 'b') AND (
              coalesce((c.x->>'b')::numeric, 0) > 0
              OR (coalesce((c.x->>'i')::numeric, 0) = 0 AND coalesce((c.x->>'o')::numeric, 0) = 0)
            ) THEN (c.x->>'b')::numeric
            WHEN p.model IS NOT NULL THEN round(
              (
                coalesce((c.x->>'i')::numeric, 0) * p.input_per_m
                + coalesce((c.x->>'cr')::numeric, 0) * coalesce(p.cache_read_per_m, p.input_per_m)
                + coalesce((c.x->>'w5')::numeric, 0) * coalesce(p.cache_write_5m_per_m, p.input_per_m)
                + coalesce((c.x->>'w1')::numeric, 0) * coalesce(p.cache_write_1h_per_m, p.input_per_m)
                + coalesce((c.x->>'o')::numeric, 0) * p.output_per_m
              ) / 1000000
              * CASE
                  WHEN p.peak_mult IS NULL THEN 1
                  WHEN (c.x->>'t') IS NULL THEN p.peak_mult
                  WHEN extract(isodow FROM to_timestamp((c.x->>'t')::bigint) AT TIME ZONE 'UTC') < 6
                   AND extract(hour FROM to_timestamp((c.x->>'t')::bigint) AT TIME ZONE 'UTC')::int = ANY(p.peak_utc_hours)
                    THEN p.peak_mult
                  ELSE 1
                END,
              6
            )
            ELSE NULL
          END AS usd,
          CASE
            WHEN (c.x ? 'b') AND (
              coalesce((c.x->>'b')::numeric, 0) > 0
              OR (coalesce((c.x->>'i')::numeric, 0) = 0 AND coalesce((c.x->>'o')::numeric, 0) = 0)
            ) THEN 'billed'
            WHEN p.model IS NOT NULL THEN 'price list'
            ELSE 'no price'
          END AS src
        FROM jsonb_array_elements(p_calls) WITH ORDINALITY c(x, ord)
        CROSS JOIN LATERAL (
          SELECT regexp_replace(
                   regexp_replace(
                     regexp_replace(lower(btrim(coalesce(c.x->>'m', ''))), '^models/', ''),
                     '^(?:openai|google|anthropic|x-ai|xiaomi|deepseek|qwen|meta)/', ''
                   ),
                   '^(claude-[a-z-]+-)(\d+)\.(\d+)', '\1\2-\3'
                 ) AS nm
        ) n
        LEFT JOIN LATERAL (
          SELECT mp.*
            FROM model_prices mp
           WHERE n.nm <> ''
             AND mp.model = n.nm
        ) p ON true
      ) e;

    UPDATE debate_results
       SET call_costs = v_c,
           run_cost_usd = (SELECT sum((y->>'usd')::numeric) FROM jsonb_array_elements(v_c) y)
     WHERE run_token = p_run_token
       AND created_at > now() - interval '6 hours';
  END IF;

  RETURN v_n;
END
$function$;
