# Public demo deployment and operations

The [live workbench](https://architekt-theta.vercel.app/) serves the manual editor. Preview and Production have no configured provider, Redis or paid-AI credentials. [Release status](../TODO.md) tracks the separate funded AI gate.

## R1 • Manual release procedure

Keep the Vercel project disconnected from Git and automatic production domain assignment off. A push to `master` runs CI. A release requires a separate manual promotion. Run CLI commands with the verified team and project selected. Stop on a target mismatch, failed check, unexpected credential, data loss or failed recovery.

1. **Pin the source.** Confirm release approval, the full remote `master` SHA, its reviewed tree and a successful push CI run for that SHA. Check the lockfile with both `npm audit --omit=dev` and `npm audit --include=dev`. Record any Redis skip. Inspect the current stable URL with `vercel inspect https://architekt-theta.vercel.app` and record its deployment ID and recovery eligibility before staging.
2. **Check isolation.** Confirm Next.js at the project root, Node 22, `npm ci` and `npm run build`. Inspect inherited variables and run `vercel env ls --environment preview` and `vercel env ls --environment production`. Keep both environments free of AI and Redis settings. Use an empty directory outside the checkout and target the existing project explicitly. Linking can generate a local token file. Keep credentials outside the upload tree.
3. **Review the upload.** Extract unchanged blobs from the pinned SHA for `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, public assets and application source. Exclude tests, test support and fixtures. Review new paths. Compare every path and content hash in `vercel deploy --dry --json` to the reviewed files. Reject unexpected files. Keep a local manifest and record its digest with the SHA.
4. **Verify Preview.** Deploy those files with `vercel deploy --environment preview --meta releaseSha=<sha> --meta releaseManifest=<digest>`. Check `vercel inspect <id> --logs` and the deployed source inventory. Treat the link as public. If anonymous verification requires a temporary [Preview domain exception](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/deployment-protection-exceptions), scope it to this verified URL and remove it immediately after testing. Recheck protection from a fresh session.
5. **Stage and promote.** Use the identical manifest and metadata with `vercel deploy --prod --skip-domain`. Confirm the staged ID, SHA, file hashes, build logs and environment. Test the unique staged URL with authorized access where protected. Vercel's [staging guide](https://vercel.com/docs/deployments/promoting-a-deployment) explains why a generated team URL may already serve the staged build. Keep the stable domain on the known-good release. Promote only the verified staged ID with `vercel promote <id>`. Promoting a Preview directly triggers a rebuild.
6. **Confirm routing.** Check `vercel promote status <project>`, the Current deployment and the stable URL with `vercel inspect`. Confirm they agree on the deployment ID. Leave Standard Protection on for previews and deployment URLs. Repeat anonymous acceptance on the stable HTTPS origin and record sanitized results.

For an empty Vercel project the first deployment may require a production target. Protect **All Deployments** before staging with `--prod --skip-domain`. Verify that the stable URL cannot serve the app anonymously. Create and test a Preview from the same manifest, close its exception, then promote the staged ID under protection. Restore Standard Protection only after checking the alias and ID.

### Anonymous acceptance and logs

Use fresh browser contexts and sample data on each origin. Check editing, boundaries, layout, Fit with open panels, history, the Brief, Analysis, refresh, recovery, keyboard focus and both themes. Download JSON, Markdown and PNG. Reimport the downloaded JSON and compare the saved document. Check mobile Fit after the panel opens and separately exercise immediate Fit during resize.

Expect HTTPS with a valid certificate, the workbench without sign-in and `GET /api/ai-access/status` returning `temporarily-unavailable` with `Cache-Control: no-store`. With no allowed origins configured, anonymous POSTs to Generate, Transcribe, Review, redeem and logout return 403 even from the site itself. Check missing, opaque and cross-site origins too. Verify no permissive CORS, session issuance, microphone access or paid calls.

Use the project's Logs view or `vercel logs --deployment <id> --since 15m`. For route counts, use `vercel logs function-invocations --deployment <id> --since 15m --json --fields requestPath,httpStatus`. Keep request contents, credentials, cookies and personal identifiers out of reports. Empty application logs alone cannot establish that a provider was never called.

### Recovery

The first release has no known-good predecessor. If unsafe, enable [Vercel Authentication for All Deployments](https://vercel.com/docs/deployment-protection), remove any Preview exception and verify that anonymous requests can no longer reach the editor or API. If necessary, [pause the project](https://vercel.com/docs/projects/managing-projects) with authorization. Use the [local walkthrough](demo/demo-script.md) until a corrected, verified build is ready.

On a later release, confirm the immediately previous production deployment is eligible and known safe. Use `vercel rollback <previous-id>` and verify the stable alias, editor and disabled AI again. [Hobby rollback](https://vercel.com/docs/instant-rollback) is limited to the previous deployment. Protect the project if no safe target exists. Do not change live routing just to rehearse recovery.

## R2B • Separately authorized paid AI

R2A covers local engineering and planning. Keep funded AI disabled until the [reservation blocker](paid-ai-operator.md) is resolved and tested. The following steps require separate R2B authorization.

### Services and isolation

- Retain manual promotion and verify the production HTTPS origin. Keep Preview AI disabled. Any Git integration or separate funded Preview requires its own approval.
- Provide an Upstash-compatible managed Redis REST endpoint and write token. Use a dedicated production database; use a disposable, separately credentialed database for the atomic integration suite. The app adds `production`, `preview`, or `development` to its configured key prefix, but that prefix is not a substitute for separate database credentials.
- Use a dedicated OpenAI project/key for this demo. The owner should set conservative provider spending controls and billing alerts and know how to revoke/replace the key. Architekt's 2/1/8 admission units limit application requests, **not** exact tokens, dollars, or provider charges; alerts may lag spending.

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

1. Verify the existing project, approved SHA and production domain. Use the isolated upload and manual promotion procedure above. [Vercel's CLI deployment guide](https://vercel.com/docs/projects/deploy-from-cli) documents linking and production deployment.
2. Create/configure the production Redis database and server-only Vercel variables. Verify the named variables and their Production/Preview scopes without printing values. Redeploy after environment changes.
3. Deploy with the Redis control switch **unset/disabled**. Confirm the public Workbench loads and manual editing/export work while status reports AI unavailable and direct paid requests cannot reach a provider.
4. From a secure operator shell with the production variables injected into the process environment, set `VERCEL=1` and `VERCEL_ENV=production`. Run `npm run paid-ai:operator -- --confirm-production disable`, then `npm run paid-ai:operator -- --confirm-production status switch`. Expect `disabled`. Do not copy Vercel secrets into tracked `.env` files.
5. Verify the real managed Redis scripts with a separate disposable test database using `ARCHITEKT_TEST_REDIS_REST_URL` and `ARCHITEKT_TEST_REDIS_REST_TOKEN`: `npx vitest run src/server/paid-ai/paid-ai-redis.integration.test.ts`. Test single-use invite races, grant/global concurrency, allowance boundaries, release, and TTL without OpenAI calls. Never aim this destructive test fixture at the production database.
6. After origin, cookie, Redis, and no-invite checks pass, issue one test invite with `npm run paid-ai:operator -- --confirm-production issue-invite`. Its plaintext is shown **only once**; handle it privately and do not record terminal output. Enable with `npm run paid-ai:operator -- --confirm-production enable`. Recheck the switch and complete the invited browser acceptance.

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
- **Rollback:** disable admissions before redeploying the last known-good Vercel deployment. Recheck exact origin, cookie, Redis namespace/control state, public editor, and direct unauthorized denial before re-enabling.
