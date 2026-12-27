import { allowedPaidAiOrigin, paidAiClientIp, paidAiJsonContentType, paidAiSessionCookie, parseBoundedJson, readBoundedBody } from "./request.ts";
import type { PaidAiRuntime } from "./runtime.ts";
import type { PaidAiDenial } from "./policy.ts";

const bodyLimitBytes = 256;
const noStore = { "Cache-Control": "no-store" };

function cookieName(runtime: PaidAiRuntime): string {
  return runtime.deployment === "development" ? "architekt-ai-session" : "__Host-architekt-ai-session";
}

function cookieAttributes(runtime: PaidAiRuntime): string {
  return `Path=/; HttpOnly; SameSite=Strict${runtime.deployment === "development" ? "" : "; Secure"}`;
}

function sessionCookie(runtime: PaidAiRuntime, credential: string): string {
  return `${cookieName(runtime)}=${credential}; Max-Age=${runtime.policy.sessionLifetimeSeconds}; ${cookieAttributes(runtime)}`;
}

function clearedCookie(runtime: PaidAiRuntime): string {
  return `${cookieName(runtime)}=; Max-Age=0; ${cookieAttributes(runtime)}`;
}


function response(status: number, body: object, cookie?: string): Response {
  return Response.json(body, { status, headers: { ...noStore, ...(cookie ? { "Set-Cookie": cookie } : {}) } });
}

function denialResponse(reason: PaidAiDenial): Response {
  const status = reason === "rate-limited" ? 429 : reason === "invalid-or-expired-access" || reason === "access-required" ? 401 :
    reason === "revoked-access" ? 403 : 503;
  const message = status === 429 ? "Too many attempts. Try again later." : status === 401 ? "Invite is invalid or expired." :
    status === 403 ? "Access was revoked." : "AI access is temporarily unavailable.";
  return response(status, { error: { type: reason, message } });
}

async function readInviteBody(request: Request): Promise<unknown> {
  const body = await readBoundedBody(request, bodyLimitBytes, 5_000);
  if (!body.ok) return;
  try {
    const parsed = parseBoundedJson(body.bytes);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) ||
      Reflect.ownKeys(parsed).length !== 1 || !Object.hasOwn(parsed, "inviteCode")) return;
    return (parsed as { inviteCode: unknown }).inviteCode;
  } catch { return; }
}

export async function handlePaidAiRedeem(request: Request, runtime: PaidAiRuntime | undefined): Promise<Response> {
  if (!allowedPaidAiOrigin(request)) return response(403, { error: { type: "invalid-request-origin", message: "Request origin was rejected." } });
  if (!paidAiJsonContentType(request.headers.get("content-type")))
    return response(415, { error: { type: "invalid-request", message: "Send JSON invite data." } });
  if (!runtime) return denialResponse("admission-store-unavailable");
  const inviteCode = await readInviteBody(request);
  if (request.signal.aborted || typeof inviteCode !== "string") return response(400, { error: { type: "invalid-request", message: "Send one invite code." } });
  try {
    const result = await runtime.access.redeemInvite(inviteCode, paidAiClientIp(request, runtime));
    return result.ok ? response(200, { status: "enabled" }, sessionCookie(runtime, result.sessionCredential)) : denialResponse(result.reason);
  } catch { return denialResponse("unexpected-admission-failure"); }
}

export async function handlePaidAiStatus(request: Request, runtime: PaidAiRuntime | undefined): Promise<Response> {
  // Same-origin GETs need not carry Origin. Drop explicit cross-site traffic before Redis.
  const site = request.headers.get("sec-fetch-site");
  if (!runtime || (site && site !== "same-origin" && site !== "none") ||
    (request.headers.has("origin") && !allowedPaidAiOrigin(request))) {
    return response(200, { status: "temporarily-unavailable" });
  }
  try { return response(200, { status: await runtime.access.status(paidAiSessionCookie(request, runtime)) }); }
  catch { return response(200, { status: "temporarily-unavailable" }); }
}

/** Browser logout is local cookie clearing; an operator can separately revoke the grant. */
export function handlePaidAiLogout(request: Request, runtime: PaidAiRuntime | undefined): Response {
  if (!allowedPaidAiOrigin(request)) return response(403, { error: { type: "invalid-request-origin", message: "Request origin was rejected." } });
  if (!runtime) {
    const deployed = process.env.VERCEL === "1";
    return response(200, { status: "cleared" },
      `${deployed ? "__Host-" : ""}architekt-ai-session=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict${deployed ? "; Secure" : ""}`);
  }
  return response(200, { status: "cleared" }, clearedCookie(runtime));
}
