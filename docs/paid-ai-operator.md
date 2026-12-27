# Paid-AI operator commands

The public manual editor runs with AI disabled. These commands apply to separately authorized AI environments only. Generate, Transcribe and Review require a valid browser session and central Redis admission before any paid provider is constructed. Funded access still requires [R2 acceptance](public-demo-runbook.md).

Use Node 22.13+ with server-only environment variables from a secure operator environment. `.env.example` lists names and defaults; never commit actual values or place them in command arguments. Provide a managed Upstash-compatible REST URL and standard write token, two independent 32-byte hex HMAC secrets, and a base namespace. Vercel production and preview use distinct key suffixes; use distinct Redis databases as an additional operational safeguard. The switch is absent by default and therefore fails closed. Set `ARCHITEKT_PAID_AI_ALLOWED_ORIGINS` to the exact HTTPS production origin. Development localhost and 127.0.0.1 origins must each be listed explicitly when needed. Preview AI stays unavailable without its own exact origin and separately configured Redis environment. Invite exchange and all three paid routes reject missing, opaque, or cross-site Origins. Do not put secrets or policy under `NEXT_PUBLIC_`.

Run `npm run paid-ai:operator -- enable` to enable admissions after configuration, or `disable` to block new admissions immediately. `status switch` reports only enabled/disabled. `issue-invite` prints a one-time invite code and its non-secret ID; deliver the code privately. It cannot be retrieved later. `status invite <id>` and `status grant <id>` return state and safe timestamps (plus used units for a grant). `revoke invite <id>` blocks an unredeemed invite. Once redeemed, `revoke grant <id>` blocks its session and future admissions. Revoking an already consumed invite alone does not revoke the grant. The invite and grant share the same random ID; the plaintext credential is never stored in Redis.

For a production namespace, prefix **every** command with `--confirm-production`, for example `npm run paid-ai:operator -- --confirm-production status switch`. An expiring local/preview test namespace should be used first. The CLI requires `VERCEL=1` and `VERCEL_ENV=production` to select production; without those it selects development. Never copy production secrets into a preview environment. The operator command emits no document content or raw Redis errors.

## Settlement

The switch gates new admissions. Disabling it or revoking a grant cannot recall a dispatch. Admission charges the grant and UTC-day counters once, even if the caller leaves before dispatch or provider setup fails. Default weights are 2 for Generate, 1 for Voice and 8 for Grounded Review, with 24 per grant and 120 globally per UTC day. A release or expired reservation changes concurrency only.

| Evidence when the request settles | Concurrency |
| --- | --- |
| Canceled before admission | No reservation unless an in-flight admission succeeds |
| Admitted but no provider invocation, including cancellation or setup failure | Release |
| Completed transcription or terminal Responses status (`completed`, `failed`, `incomplete`, `cancelled`), even if output validation fails | Release |
| Explicit SDK request rejection (400, 401, 403, 404, 422 or 429) | Release |
| Unconfirmed execution, including 408, 5xx, connection loss, unclassified exceptions, nonterminal status or cancellation during the call | Retain until expiry |

The service observes evidence before translating errors. The same public error can represent different outcomes. A failed terminal response and an interrupted connection can both report provider unavailability. An SDK promise settling alone proves nothing about remote completion. The 40-second Generate and Voice deadlines and 60-second Review deadline interrupt local waiting even when the SDK ignores abort. The server makes one settlement decision, ignores later results and never automatically retries a provider call or an uncertain Redis write.

The reservation lifetime starts at admission. It defaults to 120 seconds and must be 90–300 seconds, covering the route duration and bounding recovery. Redis counts only unexpired slots for each grant and globally. Release checks the reservation identity, so a duplicate or stale release cannot free a replacement. If settlement cannot be confirmed, rely on expiry. This bounds local admission pressure. Remote work and billing may continue beyond the deadline or even beyond expiry.

Use a dedicated project and restricted key with [enforced spend limits](https://developers.openai.com/api/docs/guides/spend-limits) and alerts. Enforcement may lag. A billing denial reports unavailable configuration. Investigate before inviting another attempt.

## Disposable verification

The isolated Redis integration suite runs with `ARCHITEKT_TEST_REDIS_REST_URL` and `ARCHITEKT_TEST_REDIS_REST_TOKEN` pointing to a disposable test database: `npx vitest run src/server/paid-ai/paid-ai-redis.integration.test.ts`. It never needs real invite, document, or provider data. The unit suite skips this file when test Redis is unconfigured. It was exercised against an expiring Upstash scratch instance during Slice 2. CI runs the same atomic suite when those two isolated test secrets are configured; otherwise it reports the skip without weakening production behavior.
