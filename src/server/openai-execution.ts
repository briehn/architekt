import "server-only";
import OpenAI from "openai";
import type { ProviderResult } from "../application/provider-result";

export function isBillingDenial(code: string | null | undefined): boolean {
  return ["insufficient_quota", "billing_hard_limit_reached", "billing_not_active",
    "organization_usage_limit_exceeded", "credit_balance_exhausted",
    "project_spend_limit_exceeded", "organization_spend_limit_exceeded", "api_key_spend_limit_exceeded"].includes(code ?? "");
}

/** Only explicit request, authorization and rate refusals prove rejection.
 * A timeout, server error or unknown SDK exception supplies no such evidence. */
export function classifyOpenAIError<F extends string>(error: unknown, result: ProviderResult<F>): ProviderResult<F> {
  if (!result.ok && error instanceof OpenAI.APIError && [400, 401, 403, 404, 422, 429].includes(error.status ?? 0)) {
    return { ...result, execution: "rejected" };
  }
  return result;
}

export function terminalResponse(status: unknown): boolean {
  return status === "completed" || status === "failed" || status === "incomplete" || status === "cancelled";
}

/** The SDK fetch deadline can end at response headers. Bound the entire operation
 * even when body consumption ignores the abort. A local deadline proves no remote outcome. */
export async function runOpenAIRequest<T>(caller: AbortSignal | undefined, timeoutMs: number,
  send: (signal: AbortSignal) => Promise<T>): Promise<T> {
  caller?.throwIfAborted();
  const controller = new AbortController();
  const interrupt = () => controller.abort();
  caller?.addEventListener("abort", interrupt, { once: true });
  const timer = setTimeout(interrupt, timeoutMs);
  const interrupted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener("abort", () => reject(new OpenAI.APIConnectionTimeoutError()), { once: true });
  });
  try {
    return await Promise.race([send(controller.signal), interrupted]);
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", interrupt);
  }
}
