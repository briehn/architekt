import { describe, expect, it, vi } from "vitest";
import OpenAI from "openai";
import { createOpenAIArchitectureProvider } from "../openai-architecture-provider";
import { createOpenAIArchitectureReviewProvider } from "../openai-architecture-review-provider";
import { createOpenAIArchitectureTranscriptionProvider } from "../openai-architecture-transcription-provider";
vi.mock("server-only", () => ({}));

import { handleArchitectureGenerationPost } from "../architecture-generation-http";
import { handleArchitectureTranscriptionPost } from "../architecture-transcription-http";
import { handleArchitectureReviewPost } from "../architecture-review-http";
import type { PaidAiRuntime } from "./runtime.ts";
import type { PaidAiWorkload } from "./policy.ts";
import { DEFAULT_PAID_AI_POLICY } from "./policy.ts";
import { createPaidAiAccess } from "./access.ts";
import { createPaidAiRedisStore, RedisUnavailableError } from "./redis-store.ts";
import { ACCESS_STATUS_SCRIPT, ADMIT_SCRIPT, LOOKUP_SESSION_SCRIPT, RATE_ATTEMPT_SCRIPT } from "./redis-scripts.ts";

const origin = "http://localhost";
const cookie = "architekt-ai-session=test-credential";
const headers = (contentType: string) => ({ origin, cookie, "content-type": contentType });
const generationRequest = () => new Request(`${origin}/api/architecture/generate`, { method: "POST",
  headers: headers("application/json"), body: JSON.stringify({ prompt: "A service" }) });
const voiceRequest = () => new Request(`${origin}/api/architecture/transcribe`, { method: "POST",
  headers: headers("audio/webm"), body: Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3, 1) });
const reviewRequest = () => new Request(`${origin}/api/architecture/review`, { method: "POST",
  headers: headers("application/json"), body: JSON.stringify({ version: 1, graph: {
    components: [{ id: "api", name: "API", kind: "service" }], connections: [], boundaries: [],
  }, designContext: { title: "", requirementsAndConstraints: "", assumptionsAndOpenQuestions: "", decisionsAndTradeoffs: "" } }) });

function runtimeWithSharedBudget() {
  const state = { used: 0, concurrent: 0, workloads: [] as PaidAiWorkload[] };
  const admitPaidAiRequest = vi.fn(async ({ workload }: { workload: PaidAiWorkload }) => {
    state.workloads.push(workload);
    if (state.concurrent >= 1) return { ok: false as const, reason: "concurrency-limited" as const };
    const units = workload === "review" ? 8 : workload === "generate" ? 2 : 1;
    if (state.used + units > 12) return { ok: false as const, reason: "grant-allowance-exhausted" as const };
    state.used += units; state.concurrent++;
    return { ok: true as const, reservation: { id: String(state.used), grantId: "same-grant", workload, units, expiresInSeconds: 120 } };
  });
  const settleReservation = vi.fn(async (_reservation: unknown, completion: "known" | "ambiguous") => {
    if (completion === "known") state.concurrent--;
  });
  const runtime = { deployment: "development", localClientIp: "203.0.113.10",
    access: { status: async () => "enabled", admitPaidAiRequest, settleReservation } } as unknown as PaidAiRuntime;
  return { runtime, state, admitPaidAiRequest, settleReservation };
}

const config = { model: "test", apiKey: "test" };
const workloads = [
  { name: "generate", units: 2, request: generationRequest,
    run: (request: Request, runtime: PaidAiRuntime, create: () => Promise<never>) =>
      handleArchitectureGenerationPost(request, () => createOpenAIArchitectureProvider(config, () => ({ responses: { create } })), runtime, origin) },
  { name: "review", units: 8, request: reviewRequest,
    run: (request: Request, runtime: PaidAiRuntime, create: () => Promise<never>) =>
      handleArchitectureReviewPost(request, () => createOpenAIArchitectureReviewProvider(config, () => ({ responses: { create } })), runtime, origin) },
  { name: "transcription", units: 1, request: voiceRequest,
    run: (request: Request, runtime: PaidAiRuntime, create: () => Promise<never>) =>
      handleArchitectureTranscriptionPost(request, () => createOpenAIArchitectureTranscriptionProvider(config, () => ({ audio: { transcriptions: { create } } })), runtime, origin) },
];

describe.each(workloads)("$name provider settlement", ({ name, request, run, units }) => {
  it.each([
    ["bad", "unused", 401],
    ["duplicate", "unused", 401],
    ["expired", "missing", 401],
    ["unavailable", "offline", 503],
    ["wrong Redis type", "malformed", 503],
    ["revoked during validation", "revoked-access", 403],
    ["disabled during validation", "global-ai-disabled", 503],
    ["rate", "rate-limited", 429],
    ["budget", "global-budget-exhausted", 503],
  ] as const)("denies %s through the real access and store adapters", async (scenario, reply, expected) => {
    const execute = vi.fn(async (script: string) => {
      if (reply === "offline") throw new RedisUnavailableError();
      if (script === LOOKUP_SESSION_SCRIPT) return reply === "missing" || reply === "malformed" ? reply : "b".repeat(32);
      if (script === ACCESS_STATUS_SCRIPT) return "enabled";
      if (script === RATE_ATTEMPT_SCRIPT) return "allowed";
      if (script === ADMIT_SCRIPT) return reply;
      throw Error("Unexpected transition");
    });
    const store = createPaidAiRedisStore({ eval: execute }, "test");
    const policy = DEFAULT_PAID_AI_POLICY;
    const access = createPaidAiAccess({ store, policy, credentialSecret: "a".repeat(64), ipSecret: "b".repeat(64) });
    const runtime: PaidAiRuntime = { deployment: "production", policy, store, access };
    const post = request();
    const credential = "__Host-architekt-ai-session=" + "s".repeat(43);
    post.headers.set("cookie", scenario === "duplicate" ? credential + "; " + credential : scenario === "bad" ? credential + "!" : credential);
    post.headers.set("x-forwarded-for", "203.0.113.4");
    const create = vi.fn<() => Promise<never>>();
    const response = await run(post, runtime, create);
    expect(response.status).toBe(expected);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).not.toMatch(/203\.0\.113|ssssssss|Redis|API key/);
    expect(create).not.toHaveBeenCalled();
    if (reply === "unused") expect(execute).not.toHaveBeenCalled();
    if (reply.endsWith("access") || reply.startsWith("global-") || reply === "rate-limited") {
      expect(execute.mock.calls.map(([script]) => script)).toEqual([
        LOOKUP_SESSION_SCRIPT, ACCESS_STATUS_SCRIPT, RATE_ATTEMPT_SCRIPT, LOOKUP_SESSION_SCRIPT, ADMIT_SCRIPT,
      ]);
    }
  });

  it("releases the slot but keeps the charge if the caller leaves during admission", async () => {
    const fixture = runtimeWithSharedBudget();
    const controller = new AbortController();
    const admit = fixture.admitPaidAiRequest.getMockImplementation()!;
    fixture.admitPaidAiRequest.mockImplementationOnce(async (input) => {
      const admission = await admit(input);
      controller.abort();
      return admission;
    });
    const create = vi.fn<() => Promise<never>>();
    const result = await run(new Request(request(), { signal: controller.signal }), fixture.runtime, create);
    expect(result.status).toBe(499);
    expect(create).not.toHaveBeenCalled();
    expect(fixture.state).toMatchObject({ used: units, concurrent: 0 });
    expect(fixture.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units }), "known");
  });

  it("settles at the deadline even if the SDK ignores abort and later rejects", async () => {
    vi.useFakeTimers();
    try {
      const fixture = runtimeWithSharedBudget();
      let reject!: (error: Error) => void;
      const create = vi.fn(() => new Promise<never>((_, fail) => { reject = fail; }));
      const pending = run(request(), fixture.runtime, create);
      await vi.advanceTimersByTimeAsync(name === "review" ? 60_000 : 40_000);
      expect(create).toHaveBeenCalledOnce();
      expect(fixture.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units }), "ambiguous");
      expect((await pending).status).toBe(504);
      reject(new OpenAI.APIError(401, {}, "late", new Headers()));
      await vi.advanceTimersByTimeAsync(1);
      expect(fixture.settleReservation).toHaveBeenCalledOnce();
      expect(fixture.state).toMatchObject({ used: units, concurrent: 1 });
    } finally { vi.useRealTimers(); }
  });

  it("retains on a caller abort racing an SDK rejection and never settles twice", async () => {
    const fixture = runtimeWithSharedBudget();
    const controller = new AbortController();
    const create = vi.fn(async () => {
      controller.abort();
      throw new OpenAI.APIError(401, {}, "late", new Headers());
    });
    const result = await run(new Request(request(), { signal: controller.signal }), fixture.runtime, create);
    expect(result.status).toBe(499);
    expect(create).toHaveBeenCalledOnce();
    expect(fixture.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units }), "ambiguous");
  });

  it("skips Redis on a paid POST without a cookie", async () => {
    const fixture = runtimeWithSharedBudget();
    const status = vi.spyOn(fixture.runtime.access, "status").mockResolvedValue("access-required");
    const anonymous = request();
    anonymous.headers.delete("cookie");
    const create = vi.fn<() => Promise<never>>();
    expect((await run(anonymous, fixture.runtime, create)).status).toBe(401);
    expect(status).not.toHaveBeenCalled();
    expect(fixture.admitPaidAiRequest).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    [new OpenAI.APIError(429, { code: "credit_balance_exhausted" }, "private", new Headers()), 503, "known"],
    [new OpenAI.APIError(429, { code: "organization_usage_limit_exceeded" }, "private", new Headers()), 503, "known"],
    [new OpenAI.APIError(429, { code: "project_spend_limit_exceeded" }, "private", new Headers()), 503, "known"],
    [new OpenAI.APIError(401, {}, "private", new Headers()), 503, "known"],
    [new OpenAI.APIError(429, {}, "private", new Headers()), 429, "known"],
    [new OpenAI.APIConnectionError({ message: "private" }), 503, "ambiguous"],
    [new OpenAI.APIError(408, {}, "private", new Headers()), 504, "ambiguous"],
    [new OpenAI.APIError(504, {}, "private", new Headers()), 504, "ambiguous"],
    [new OpenAI.APIError(503, {}, "private", new Headers()), 503, "ambiguous"],
    [new Error("private"), 502, "ambiguous"],
  ] as const)("settles SDK failure %# once without leaking details", async (error, status, completion) => {
    const fixture = runtimeWithSharedBudget();
    const create = vi.fn(async () => { throw error; });
    const response = await run(request(), fixture.runtime, create);
    expect(response.status).toBe(status);
    expect(await response.text()).not.toMatch(/private|execution/);
    expect(fixture.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units }), completion);
    expect(fixture.state).toMatchObject({ used: units, concurrent: completion === "known" ? 0 : 1 });
    expect(create).toHaveBeenCalledOnce();
  });

  it("retains both the charge and the slot on an SDK timeout", async () => {
    const fixture = runtimeWithSharedBudget();
    const create = vi.fn(async () => { throw new OpenAI.APIConnectionTimeoutError(); });
    const response = await run(request(), fixture.runtime, create);
    expect(response.status).toBe(504);
    expect(fixture.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units }), "ambiguous");
    expect(fixture.state).toMatchObject({ used: units, concurrent: 1 });
    expect(create).toHaveBeenCalledOnce();
  });
});

describe("three paid routes share one central admission", () => {
  it.each([
    ["queued", "ambiguous"], ["in_progress", "ambiguous"], ["completed", "known"],
    ["failed", "known"], ["incomplete", "known"], ["cancelled", "known"],
  ] as const)("observes %s even when neither text workload gets usable output", async (status, evidence) => {
    const fixture = runtimeWithSharedBudget();
    const create = vi.fn(async () => ({ status, output: [], error: null, incomplete_details: null }));
    const client = () => ({ responses: { create } });
    await handleArchitectureGenerationPost(generationRequest(),
      () => createOpenAIArchitectureProvider(config, client), fixture.runtime, origin);
    expect(fixture.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units: 2 }), evidence);
    const second = runtimeWithSharedBudget();
    await handleArchitectureReviewPost(reviewRequest(),
      () => createOpenAIArchitectureReviewProvider(config, client), second.runtime, origin);
    expect(second.settleReservation).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ units: 8 }), evidence);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("charges 1/2/8 workload units to the same allowance and denies before constructing a provider", async () => {
    const fixture = runtimeWithSharedBudget();
    const createVoice = vi.fn(() => ({ transcribe: async () => ({ ok: false as const, type: "provider-unavailable" as const, execution: "completed" as const }) }));
    const createGeneration = vi.fn(() => ({ generate: async () => ({ ok: false as const, type: "generation-refused" as const, execution: "completed" as const }) }));
    const createReview = vi.fn(() => ({ review: async () => ({ ok: false as const, type: "provider-refused" as const, execution: "completed" as const }) }));
    expect((await handleArchitectureTranscriptionPost(voiceRequest(), createVoice, fixture.runtime, origin)).status).toBe(503);
    expect((await handleArchitectureGenerationPost(generationRequest(), createGeneration, fixture.runtime, origin)).status).toBe(422);
    expect((await handleArchitectureReviewPost(reviewRequest(), createReview, fixture.runtime, origin)).status).toBe(422);
    expect((await handleArchitectureTranscriptionPost(voiceRequest(), createVoice, fixture.runtime, origin)).status).toBe(503);
    expect(fixture.state.used).toBe(12);
    expect(fixture.state.workloads).toEqual(["transcription", "generate", "review", "transcription"]);
    expect((await handleArchitectureGenerationPost(generationRequest(), createGeneration, fixture.runtime, origin)).status).toBe(429);
    expect(createGeneration).toHaveBeenCalledTimes(1);
    expect(createVoice).toHaveBeenCalledTimes(2);
    expect(createReview).toHaveBeenCalledTimes(1);
    expect(fixture.state.concurrent).toBe(0);
    expect(fixture.settleReservation).toHaveBeenCalledTimes(4);
  });

  it("a generation request holding the shared slot prevents transcription provider construction", async () => {
    const fixture = runtimeWithSharedBudget();
    let finish!: (value: { ok: false; type: "generation-refused"; execution: "completed" }) => void;
    const generate = vi.fn(() => new Promise<{ ok: false; type: "generation-refused"; execution: "completed" }>((resolve) => { finish = resolve; }));
    const createVoice = vi.fn(() => ({ transcribe: async () => ({ ok: true as const, output: "should not run" }) }));
    const pending = handleArchitectureGenerationPost(generationRequest(), () => ({ generate }), fixture.runtime, origin);
    await vi.waitFor(() => expect(generate).toHaveBeenCalledOnce());
    expect((await handleArchitectureTranscriptionPost(voiceRequest(), createVoice, fixture.runtime, origin)).status).toBe(429);
    expect(createVoice).not.toHaveBeenCalled();
    finish({ ok: false, type: "generation-refused", execution: "completed" });
    expect((await pending).status).toBe(422);
    expect(fixture.state.concurrent).toBe(0);
    expect(fixture.state.used).toBe(2);
  });
});
