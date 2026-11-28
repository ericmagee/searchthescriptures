# ORACLE_DEBATE_V1 Engine Service — Phase 0 Scaffold

Pure Node.js (`>= 24`) / TypeScript microservice and offline `§27` canonical parity harness corresponding to `candidate/rec1_extraction_blueprint.md` (§4 Phase 0).

- **Zero live workflow or database mutations** during Phase 0.
- **Zero external npm dependencies** (runs natively on Node 24 TypeScript type-stripping, `node:http`, `node:crypto`, and `node:test`).
- **Fail-closed contract pinning:** requires `schema_version: "2026-11-28.phase0.v1"` and echoes `x-schema-version`, `x-service-version`, `x-engine-sha`, and `output_sha256` on every response.
- **Rulings 382/383 neutrality invariant:** zero `drift_guards`, `kb_sights`, `kb_conclusions`, `Sight`, or `Conclusion` corpus content is loaded or referenced by any judge/enforcer/assume/reread/send-back module. *(One pre-existing parenthetical rule reference `(DG-61)` inside the verbatim `Assume Check Build` prompt string is retained solely for byte-for-byte §27 parity and explicitly verified by `check:neutrality`.)*

## Endpoints

- `GET /health` -> service metadata, git short SHA, supported handler list, neutrality policy
- `POST /v1/execute/:handler` -> executes one pure handler:
  - `panel-check`
  - `assume-check-build`
  - `reread-build` (`panel | alternate | r2`)
  - `reread-record` (`panel | alternate | r2`)
  - `resend-build` (`panel | alternate | r2`)
  - `es2-adjudicate` (`panel | alternate | r2`)
  - `sendback-extract`

### Optional Environment Variables

- `HOST` (default `127.0.0.1`)
- `PORT` (default `8787`)
- `ENGINE_AUTH_TOKEN` (if set, requires `Authorization: Bearer <token>` on `/v1/execute/*`)
- `ENGINE_MAX_BODY_BYTES` (default `16777216`)

## Verification

```powershell
cd engine_service
npm run check:neutrality
npm test
```
