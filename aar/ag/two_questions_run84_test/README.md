# Run 84 12-Press Paid Test Harness (Two-Questions Form)

Built on `two-questions-w2` (`6cfab6de0a51c2fe2c9f03ccda4024079742c6c0`) per `W2_TO_AG_2026-12-26.md` s3, `WALL-19874 D`, `WALL-19890 C 1-3`, `WALL-19909 C`, `WALL-19911 A (WATCH)`, `WALL-19912`, and `Entry 40`.

Nothing here authorizes a deploy, a switch, a paid call, or a debate run.

## What It Tests

- **Stored Debate:** Run 84 (`ODV1-my4jcz16-u0o64j8r`, 2026-12-26 08:49 CST, `"Did Christ have a biological father?"`), self-contained in `inputs/run84_test_bundle.json.gz` (all 8 rounds `CR1..CR4` and `DR1..DR4`, 12 collisions `P1..P12`, 28 pressed verses `V1..V28`, neutral record reports, and 2,134 KJV verse rows).
- **Models & Call Shape:** 3 Panel Judges (`spark` `meta/muse-spark-1.3`, `sol` `openai/gpt-6.1-sol`, `chatgpt` `openai/gpt-6.1-terra`) + Central Enforcer (`sol62` `openai/gpt-6.2-sol`), **1 whole sheet each + at most 1 return each** through the engine's real `stagePanelJudging`, `runWaveBjStep2RetryInFreshStep`, and `stageEnforcers`.
- **Mandatory Prompt Checks (`WALL-19890 C 2`):** Every outgoing request is verified before calling for all 8 rounds, Challenger's exact `DR2` press text for `P4` (`Matthew 1:20`) and `P6` (`Luke 1:35`), `JUDGES_NEW_SIGNED_WORDS_ENABLED` ON vs `--off` invariants, zero legacy `"when both readings remain open"` lines when ON, and Engine Manual `04.0` zero reasoning fields.
- **Cost & Safeguards (`Entry 40`, `W2_TO_AG` s3):**
  - Estimated from Run 84's real token counts and live `model_prices`: `~$1.50` first pass / `~$2.05` with 1 return each; hard stop cap **`$3.50`**.
  - Zero-cost `GET /v1/models` auth preflight for OpenAI and Meta before any live call.
  - Raw paid reply (`raw_text`, `usage`, `usd`, `booked_usd`, `line`, `messages`) persisted to disk BEFORE parsing/validating; replays from disk so no paid call is ever billed twice.
  - Fail-fast on HTTP 401/403, billing/quota 429, or zero-token live responses.
- **Unmarked Reporting:** Reads ZERO sealed keys. Reports `MEETS_BESIDE_OPEN` counts (first pass, final, and exit chosen) and W4's `WALL-19911 A` `NOT CARRIED` break watch counter with objective laid-step-weighing signals.

## Free Dry-Run / Walk Commands (Zero Paid Calls)

```bash
# 1. Clean ON walk (all 4 seats, 1 whole sheet each, 0 returns)
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts --dry-run --made clean

# 2. Switch-OFF live parity walk (confirms 0 two-questions / signed-words text when OFF)
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts --dry-run --off

# 3. Return-loop walk (triggers 1 Step-2 / Central Enforcer return per seat on P4/P6/D3/D5)
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts --dry-run --made return

# 4. MEETS_BESIDE_OPEN walk (triggers MEETS beside open on P4/P6 -> resolves cleanly in 1 return)
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts --dry-run --made meets_open

# 5. W4 WALL-19911 A WATCH counter walk (detects NOT CARRIED break on P4 with laid-step signals)
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts --dry-run --made watch_not_carried

# 6. Offline money & raw-reply-before-parse booking walk (no network calls)
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts --dry-run --money --made return
```

## Paid Live Run Command (ONLY After Operator Release & Grading PASS)

```bash
node --experimental-strip-types aar/ag/two_questions_run84_test/run_test.ts \
  --live --expected-sha <graded_sha> --cap 3.50 --seat all
```
