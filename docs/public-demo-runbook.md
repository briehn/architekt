# Public demo deployment and operations

The [live workbench](https://architekt-theta.vercel.app/) serves the manual editor. Preview and Production have no configured provider, Redis or paid-AI credentials. [Release status](../TODO.md) tracks the separate funded AI gate.

## M3 release

The [live workbench](https://architekt-theta.vercel.app/) serves [`64e7f15`](https://github.com/briehn/architekt/commit/64e7f15239ef14819d8d90c99a8c1ec781a552b2) from [PR #8](https://github.com/briehn/architekt/pull/8). [Master CI](https://github.com/briehn/architekt/actions/runs/52447311848) passed clean installation, both audits, type checking, strict lint, 1,356 unit tests, the build and 114 browser tests. The isolated Redis fixture was skipped.

Protected Preview `dpl_8pJ6AS364XEHy5YRKsUuwfR39Vig` and staged Production `dpl_GV2K6AGrcfwhUSeVpBmAS3KuRMBi` matched all 122 runtime files. The SHA-256 digest of the manifest is `cf472699f395043092422271bacf5d6ca0328330c44e47a1a60c14fdae20e2b1`. Promotion preserved the staged ID. The stable alias and Current deployment matched. Temporary test access was revoked and both unique URLs still required sign-in.

Each origin passed 77 Chrome checks without retries. The [cache comparison](demo/demo-script.md#change-one-workload-assumption) reproduced 20 then 5 reads/s at 100 redirects/s. PNG exports matched byte for byte before and after modeling. Checks covered V1–V5 documents, temporary paths, replacement, recovery and responsive layouts. Separate Edge checks covered older saved data, dense and reciprocal drawings, exports and path limits. See the [browser qualifications](../README.md#current-status-and-limits).

HTTPS and R2A checks passed. AI status remained disabled and non-cacheable. Each of five POST routes rejected all four origin cases with 403. The API granted no cross-origin access. The static shell retained its wildcard origin header without credentials or document content.

**Recovery target at promotion.** M2 `dpl_7s3MkBeqojfHTiFqXtkHX4CdvbtA` was ready and rollback-eligible. Recheck before [recovery](#recovery). Documentation and screenshots are outside the runtime manifest.

## M2 release

The [public workbench](https://architekt-theta.vercel.app/) serves [`495e8d8`](https://github.com/briehn/architekt/commit/495e8d865b4bd09fe0c40992ac0840ea0b6828cc) from [PR #6](https://github.com/briehn/architekt/pull/6). [Master CI](https://github.com/briehn/architekt/actions/runs/52101278989) passed both audits, type checking, strict lint, 1,320 unit tests, the production build and 98 browser tests. The isolated Redis suite was skipped.

Protected Preview `dpl_2wQoWF1LdS3EMaCXnCXK1PDKzkUT` and staged Production `dpl_7s3MkBeqojfHTiFqXtkHX4CdvbtA` matched all 118 runtime files. The SHA-256 digest of the manifest is `9539112ab4c183a4f09078b6043de4926563bba4721df54a82d2cc43759009ef`. Production was promoted without rebuilding. The stable alias and Current deployment matched. The temporary test authorization was revoked. Both unique URLs still required sign-in.

Preview, staged Production and the anonymous stable origin each passed 62 Chrome tests without retries. Separate Edge checks covered older V5 data, dense diagrams, exports, invalid steps, the 12-link limit, deletion and same-name replacements. The [walkthrough](demo/demo-script.md#public-editor-walkthrough) covers both alternatives and the reporting handoff. Browser automation included touch emulation and reduced motion. Physical devices, actual screen readers and human usability remain unverified. Brave downloaded the PNG, but exact canvas pixel readback remains unverified.

The stable site retained R2A headers, a valid HTTPS certificate and the disabled, non-cacheable AI status. All five POST routes rejected all four tested origins with 403. API responses granted no cross-origin access. The static shell retained its wildcard origin header without credentials or document content.

**Recovery target at promotion.** M1C `dpl_71nSxC3KcAyRgnw8Grd4Zi9woKHz` was ready and rollback-eligible. Recheck before [recovery](#recovery). Documentation and portfolio captures are outside the runtime manifest.

## M1C release

M1C shipped Switchboard and the R2A security headers from [`e7ca175`](https://github.com/briehn/architekt/commit/e7ca1754e1383e5b6cdea39840eb60f078df0ed9). [Release CI](https://github.com/briehn/architekt/actions/runs/52093741213) passed with the isolated Redis fixture skipped. Both protected builds matched the same 114-file inventory, including the bundled example. The SHA-256 digest of the file manifest is `47bc6be386eef888c08f14fcd328de97213961590a24341f1bc08114f15c193f`.

Production deployment `dpl_71nSxC3KcAyRgnw8Grd4Zi9woKHz` was staged, verified and promoted without a rebuild. The preceding R1 deployment `dpl_9vibkwwwozCf51aisxAwcy8LPV8f` was ready and eligible for rollback at promotion. Recheck eligibility and safety before using it. Subsequent documentation and portfolio images are outside the runtime inventory.

The deployed checks passed on Preview, staged Production and the stable domain. Each ran 54 Chrome tests without retries plus separate Edge checks of R1 data, dense diagrams and exports. All five POST routes rejected missing, opaque, same-origin and unrelated origins with 403. The six API routes granted no cross-origin access. The static HTML shell retained the same wildcard origin header as R1, without credentials or user documents. Keep checking the static response separately from the APIs.

## Manual release procedure

Keep the Vercel project disconnected from Git and automatic production domain assignment off. A push to `master` runs CI. A release requires a separate manual promotion. Run CLI commands with the verified team and project selected. Stop on a target mismatch, failed check, unexpected credential, data loss or failed recovery.

1. **Pin the source.** Confirm release approval, the full remote `master` SHA, its reviewed tree and a successful push CI run for that SHA. Check the lockfile with both `npm audit --omit=dev` and `npm audit --include=dev`. Record any Redis skip. Inspect the current stable URL with `vercel inspect https://architekt-theta.vercel.app` and record its deployment ID and recovery eligibility before staging.
2. **Check isolation.** Confirm Next.js at the project root, Node 22, `npm ci` and `npm run build`. Inspect inherited variables and run `vercel env ls --environment preview` and `vercel env ls --environment production`. Keep both environments free of AI and Redis settings. Use an empty directory outside the checkout and target the existing project explicitly. Linking can generate a local token file. Keep credentials outside the upload tree.
3. **Review the upload.** Extract unchanged blobs from the pinned SHA for `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, public assets and application source. Include the tracked runtime example at `docs/demo/url-shortener.architekt.json`. The app imports it at build time. Exclude other documentation, tests, test support and fixtures. Review new paths. Compare every path and content hash in `vercel deploy --dry --json` to the reviewed files. Reject unexpected files. Keep a local manifest and record its digest with the SHA.
4. **Verify Preview.** Deploy those files with `vercel deploy --environment preview --meta releaseSha=<sha> --meta releaseManifest=<digest>`. Check `vercel inspect <id> --logs` and the deployed source inventory. Test the protected URL in a disposable authorized session. Keep authentication in memory. [Vercel CLI requests](https://vercel.com/docs/cli/curl) can create an automation credential. Record existing entries before testing. [Revoke](https://vercel.com/docs/rest-api/projects/update-protection-bypass-for-automation) only credentials created for this release after both protected builds have been tested. Verify anonymous access still requires sign-in.
5. **Stage and promote.** Use the identical manifest and metadata with `vercel deploy --prod --skip-domain`. Confirm the staged ID, SHA, file hashes, build logs and environment. Test the unique staged URL with authorized access where protected. Vercel's [staging guide](https://vercel.com/docs/deployments/promoting-a-deployment) explains why a generated team URL may already serve the staged build. Keep the stable domain on the known-good release. Promote only the verified staged ID with `vercel promote <id>`. Promoting a Preview directly triggers a rebuild.
6. **Confirm routing.** Check `vercel promote status <project>`, the Current deployment and the stable URL with `vercel inspect`. Confirm they agree on the deployment ID. Leave Standard Protection on for previews and deployment URLs. Repeat anonymous acceptance on the stable HTTPS origin and record sanitized results.

For an empty Vercel project the first deployment may require a production target. Protect **All Deployments** before staging with `--prod --skip-domain`. Verify that the stable URL cannot serve the app anonymously. Test a protected Preview from the same manifest, then promote the staged ID under protection. Restore Standard Protection only after checking the alias and ID.

### Anonymous acceptance and logs

Use fresh browser contexts and sample data on each origin. Check editing, boundaries, layout, Fit with open panels, history, the Brief, Analysis, refresh, recovery, keyboard focus and both themes. Download JSON, Markdown and PNG. Reimport the downloaded JSON and compare the saved document. Check mobile Fit after the panel opens and separately exercise immediate Fit during resize. The first explicit Fit must work. Check first entry, saved empty and Brief-only returns, practice export and discard, isolated Undo and reload. Confirm that the original local document survives. Inspect reciprocal links, search Structure, and test focus after switching sheets.

Expect HTTPS with a valid certificate, the workbench without sign-in and `GET /api/ai-access/status` returning `temporarily-unavailable` with `Cache-Control: no-store`. With no allowed origins configured, anonymous POSTs to Generate, Transcribe, Review, redeem and logout return 403 even from the site itself. Check missing, opaque and cross-site origins too. Verify no permissive API CORS, session issuance, microphone access or paid calls.

Use the project's Logs view or `vercel logs --deployment <id> --since 15m`. For route counts, use `vercel logs function-invocations --deployment <id> --since 15m --json --fields requestPath,httpStatus`. Keep request contents, credentials, cookies and personal identifiers out of reports. Empty application logs alone cannot establish that a provider was never called.

### Recovery

If no safe rollback target exists, obtain authorization to restrict access with [Vercel Authentication for All Deployments](https://vercel.com/docs/deployment-protection) or [pause the project](https://vercel.com/docs/projects/managing-projects). Verify anonymous requests can no longer reach the editor or API. Use the [walkthrough](demo/demo-script.md) locally until a corrected build passes acceptance.

Confirm the immediately previous production deployment is eligible and known safe. Use `vercel rollback <previous-id>` in the verified project scope. Confirm the stable alias, editor, saved document compatibility and disabled AI again. [Hobby rollback](https://vercel.com/docs/instant-rollback) is limited to the previous deployment. Do not change live routing just to rehearse recovery.

## R2B • Separately authorized paid AI

R2A covers local engineering and planning. Keep funded AI disabled pending approval of the [reservation policy](paid-ai-operator.md#settlement), candidate and spending controls. The following steps require separate R2B authorization. Save credentials as Production-only [Secrets](https://vercel.com/docs/environment-variables/sensitive-environment-variables) and keep a separate protected operator environment.

### Services and isolation

- Retain manual promotion and verify the production HTTPS origin. Keep Preview AI disabled. Any Git integration or separate funded Preview requires its own approval.
- Provide an Upstash-compatible managed Redis REST endpoint and write token. Keep [eviction](https://upstash.com/docs/redis/features/eviction) off so limiter and accounting records survive until their intended expiry. Confirm default [Lua global locking](https://upstash.com/docs/redis/features/key-locking) on both databases. Admission derives a UTC-day key inside Lua and the test cleanup discovers keys dynamically. Use a dedicated production database; use a disposable, separately credentialed database for the atomic integration suite. The app adds `production`, `preview`, or `development` to its configured key prefix, but that prefix is not a substitute for separate database credentials.
- Use a dedicated OpenAI project/key for this demo. Restrict models to the three evaluated defaults and enable only the capabilities needed for Responses and audio transcription. Verify [enforced monthly project and key limits](https://developers.openai.com/api/docs/guides/spend-limits), separate alerts and revocation access. Architekt's 2/1/8 admission units limit application requests, **not** exact tokens, dollars, or provider charges; alerts cannot stop traffic and enforcement can lag.

Configure these **server-only** Vercel Production variables through Project Settings or a secure operator workflow. Never commit values, pass them on a shell command line, put them under `NEXT_PUBLIC_`, or paste them into an issue or chat:

| Category | Variables / rule |
| --- | --- |
| Provider | `OPENAI_API_KEY`; leave the existing model defaults unless an intentional evaluation supports an override. |
| Redis | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` for the production database. |
| Credential protection | Independent random 32-byte hex values for `ARCHITEKT_PAID_AI_CREDENTIAL_SECRET` and `ARCHITEKT_PAID_AI_IP_SECRET`. |
| Origin and namespace | `ARCHITEKT_PAID_AI_ALLOWED_ORIGINS` set to the exact production HTTPS origin; `ARCHITEKT_PAID_AI_NAMESPACE` set to a production-specific base prefix. |
| Policy | `ARCHITEKT_PAID_AI_POLICY_JSON` only if intentionally overriding validated defaults. Do not lower limits to make a failing release test pass. |

Vercel supplies `VERCEL=1` and `VERCEL_ENV=production` to its production functions. The app fails closed if required configuration, the exact-origin list, Redis, or the authoritative switch state is absent or invalid. `ARCHITEKT_PAID_AI_LOCAL_CLIENT_IP` is development-only. See [.env.example](../.env.example) for the variable names and [ARCHITECTURE.md](../ARCHITECTURE.md) for default limits and settlement semantics.

### First protected deployment

1. Verify the approved SHA, CI, isolated upload, domain and known-good rollback target. Test the same source in an AI-disabled Preview. Verify HTTPS, HSTS, page and API headers and manual workflows on every release.
2. Run the destructive atomic suite only against a verified, separately credentialed disposable Redis database. Inject only `ARCHITEKT_TEST_REDIS_REST_URL` and `ARCHITEKT_TEST_REDIS_REST_TOKEN`, then run `npx vitest run src/server/paid-ai/paid-ai-redis.integration.test.ts`. Check single-use races, limits, revocation, expiry and retained charges. Stop on any failure. Retire the test credentials and database.
3. Configure the dedicated production database with a fresh namespace and an unset switch. Confirm the approved provider limits and secret scopes. Keep all paid settings out of Preview. Stage the identical manifest with automatic promotion off.
4. From the protected operator environment with `VERCEL=1` and `VERCEL_ENV=production`, run `npm run paid-ai:operator -- --confirm-production disable` and then `npm run paid-ai:operator -- --confirm-production status switch`. Expect `disabled`. The operator does not need the OpenAI key.
5. Verify the staged deployment with paid AI disabled, manually promote only the reviewed deployment and recheck the stable alias, anonymous editing, exports, headers, unavailable status and paid denials before enabling.
6. After origin, Redis and no-invite checks pass, issue one test invite with `npm run paid-ai:operator -- --confirm-production issue-invite`. Its plaintext is shown **only once**. Handle it privately and do not record terminal output. Enable with `npm run paid-ai:operator -- --confirm-production enable`. Recheck the switch, redeem once, inspect cookie attributes and complete the invited browser acceptance.

The Vercel CLI can list configured variable **names** with `vercel env ls`; its [environment-variable guide](https://vercel.com/docs/cli/env) also describes running a command with environment variables injected without writing a local file. Check the selected project/environment before every operator command.

### Protected release acceptance record

Record actual URL, deployment identifier, browser versions, latency observations, and safe outcomes in a dated evaluation file. Do not mark [TODO.md](../TODO.md) complete until the deployed gates pass:

- Clean Chrome and Edge sessions: public editor, boundaries, Brief, Analysis, history, layout, JSON/Markdown/PNG, narrow light/dark UI; Brave representative smoke. No invite must not trigger a paid provider or microphone permission. Direct missing/opaque/cross-origin requests fail without permissive CORS.
- One invite: single-use redemption, `__Host-` Secure/HttpOnly/SameSite cookie over HTTPS, refresh, no browser storage/export leakage, safe logout. Inspect only hashed credential and operational Redis records.
- One real Generation, physical-microphone transcription in Chrome and Edge where available, and real Grounded Review. Check disclosure, evidence, explicit Apply, stale/Undo/Redo, transient state, and 2/1/8 shared admission units. Do not rerun the model-quality benchmarks.
- Controlled admissions: grant/global concurrency, rate and allowance denials, kill switch, revocation, Redis outage, provider failure, and cancellation through safe test seams. Restore production policy and Redis configuration after isolated tests; do not burn provider requests to test races or limits.
- Logs: inspect the acceptance window for prompts, diagram/Brief content, transcript/audio, provider response, invite, cookie, raw IP, hashes, and secrets. Telemetry may contain only workload, safe outcome/denial, latency, and units. Confirm production dependency audit and CI are clean.
- Focused keyboard and screen-reader speech check when available. If speech was not tested, record exactly: “Actual screen-reader speech was not manually verified.”

## R2 controls and incidents

- **Inspect:** `status switch`, `status invite <id>`, or `status grant <id>` with the production confirmation flag. IDs are non-secret operational identifiers. `status grant` returns safe usage units, not provider billing.
- **Revoke:** `revoke invite <id>` before redemption; after redemption use `revoke grant <id>` to invalidate the session centrally. Browser logout only clears that browser's cookie and does not reset allowance.
- **Suspicious traffic or spending:** `disable` first, inspect safe denial counts and provider spend controls, revoke affected grants, then rotate relevant credentials. Do not paste request bodies or secrets into logs/tickets.
- **Provider outage:** keep the public editor available; paid routes return safe errors. The switch may stay disabled until a controlled request succeeds. A previously admitted call may still incur provider charges after cancellation.
- **Redis outage:** paid AI must fail closed. Restore connectivity/control state and verify no provider construction before re-enabling. Never add a process-local fallback.
- **Secret rotation:** disable admissions, replace the affected server-only Vercel values, redeploy, then reinitialize/verify the switch. Rotating the credential-HMAC secret invalidates outstanding invites and sessions; coordinate new invites. Rotate Redis/OpenAI tokens through their providers and verify old credentials are revoked. Keep Preview isolated.
- **Rollback:** disable admissions, confirm the previous known-good production ID is eligible and use the rollback procedure above. Recheck exact origin, cookie, Redis namespace/control state, public editor, and direct unauthorized denial before re-enabling.
