import { expect, it } from "vitest";
import demo from "../../docs/demo/url-shortener.architekt.json";
import { appendLink, startTemporaryPath } from "../application/request-exploration";
import { resolveShortLink } from "../application/resolve-short-link";
import { applyReactFlowNodeChangesToEditorState } from "../diagram/architecture-editor-state";
import { restoreArchitectureEditorState } from "../persistence/architecture-editor-document";
import type { ArchitectureGraph } from "./architecture-graph";
import type { ComponentId, ConnectionId } from "./identifiers";
import type { RequestOperation } from "./request-operation";
import { calculateWorkload, type Workload, type Demand, type Calculation } from "./workload";

function restore(doc: unknown) {
  const result = restoreArchitectureEditorState(doc);
  if (!result.ok) throw Error("Invalid fixture");
  return result.state;
}
const state = restore(demo);
const { graph } = state;
const id = (s: string) => s as ConnectionId;
const component = (s: string) => s as ComponentId;
const direct = (perSecond: number | null): Demand => ({ kind: "direct", perSecond });
const shares = (hit: number | null, miss: number | null) => new Map([["hit", hit], ["miss", miss]]);
const inputs: Workload = { demand: direct(100), pathPercent: shares(80, 20) };
const run = (changes: Partial<Workload> = {}, source: ArchitectureGraph = graph) =>
  calculateWorkload(source, resolveShortLink, { ...inputs, ...changes });
function value(result: Calculation) {
  if (!result.ok) throw Error(result.reason);
  return result.traffic;
}

it("keeps input, output, offered events and unknown background separate", () => {
  const result = value(run());
  expect(result.arrivalsPerSecond).toBe(100);
  expect(result.components.get(component("gateway"))?.incoming.get("requests")).toBe(100);
  expect(result.components.get(component("links"))).toEqual({
    incoming: new Map([["requests", 100]]),
    outgoing: new Map([["lookups", 100], ["events offered", 100], ["reads", 20]]),
  });
  expect(result.connections.get(id("links-cache"))).toMatchObject({
    perOperation: 1, perSecond: 100, cache: { hitsPerSecond: 80, missesPerSecond: 20 },
  });
  expect(result.connections.get(id("links-urls"))).toMatchObject({ role: "reads", perOperation: 0.2, perSecond: 20 });
  expect(result.connections.get(id("links-clicks"))?.terms).toHaveLength(2);
  expect([...result.background.keys()]).toEqual(["clicks-worker", "worker-reports"]);
  expect(result.components.has(component("worker"))).toBe(false);
  expect(value(run())).toEqual(result);
});

it("reduces reads by 15/s (75%) at 95% hits and preserves both independent effects", () => {
  const result = value(run({ pathPercent: shares(95, 5) }));
  const before = value(run()).connections.get(id("links-urls"))!.perSecond;
  const after = result.connections.get(id("links-urls"))!.perSecond;
  expect(after).toBe(5);
  expect(before - after).toBe(15);
  expect(1 - after / before).toBe(0.75);
  expect(result.connections.get(id("links-clicks"))!.perSecond).toBe(100);
  expect(result.connections.get(id("links-cache"))!.perSecond).toBe(100);
});

it("conserves cache traffic and never increases reads over the closed hit interval", () => {
  let previous = 100;
  for (let i = 0; i <= 1000; i++) {
    const hit = i / 10;
    const { connections } = value(run({ pathPercent: shares(hit, 100 - hit) }));
    const { cache, perSecond } = connections.get(id("links-cache"))!;
    expect(cache!.hitsPerSecond + cache!.missesPerSecond).toBeCloseTo(perSecond, 11);
    const reads = connections.get(id("links-urls"))!.perSecond;
    expect(reads).toBeLessThanOrEqual(previous);
    expect(reads).toBeCloseTo(100 - hit, 11);
    expect(connections.get(id("links-clicks"))!.perSecond).toBeCloseTo(100, 11);
    previous = reads;
  }
  expect(previous).toBe(0);
});

it("distinguishes daily averages, explicit peak and concurrent session frequency", () => {
  const registered = value(run({ demand: { kind: "registered", users: 1000, activePercent: 20, dailyFrequency: 10 } }));
  expect(registered.perDay).toBe(2000);
  expect(registered.arrivalsPerSecond).toBeCloseTo(2000 / 86400, 14);
  expect(value(run({ demand: { kind: "daily", users: 200, dailyFrequency: 10 }, peakFactor: 4 })))
    .toMatchObject({ perDay: 2000, basePerSecond: 2000 / 86400, arrivalsPerSecond: 8000 / 86400 });
  expect(value(run({ demand: { kind: "concurrent", users: 1000, secondsBetween: 5 } })).arrivalsPerSecond).toBe(200);
});

it("distinguishes known zero from missing demand and unknown sizes", () => {
  expect(value(run({ demand: direct(0) })).connections.get(id("browser-gateway")))
    .toMatchObject({ perSecond: 0, forward: null, response: null });
  expect(run({ demand: direct(null) })).toMatchObject({ ok: false, kind: "unknown" });
  expect(run({ pathPercent: shares(null, 20) })).toMatchObject({ ok: false, kind: "unknown" });
  expect(run({ pathPercent: new Map() })).toMatchObject({ ok: false, kind: "unknown" });
});

it.each<Partial<Workload>>([
  { demand: direct(-1) }, { demand: direct(Infinity) }, { demand: direct(NaN) },
  { demand: { kind: "concurrent", users: 1000, secondsBetween: 0 } },
  { demand: { kind: "concurrent", users: 1000, secondsBetween: -5 } },
  { demand: { kind: "concurrent", users: 1000, secondsBetween: Number.MIN_VALUE } },
  { demand: { kind: "daily", users: 1.1, dailyFrequency: 1 } },
  { demand: { kind: "daily", users: 2, dailyFrequency: Number.MAX_VALUE } },
  { demand: { kind: "registered", users: 100, activePercent: 101, dailyFrequency: 1 } },
  { peakFactor: 0.99 }, { peakFactor: Number.MAX_VALUE },
  { pathPercent: shares(Number.MIN_VALUE, 100) },
  { pathPercent: new Map([["hit", 80], ["miss", 20], ["other", 0]]) },
  { demand: direct(Number.MIN_VALUE) },
  { pathPercent: shares(-1, 101) }, { pathPercent: shares(80, 10) }, { pathPercent: shares(80, 30) },
  { pathPercent: shares(NaN, 0) },
  ...[-1, Infinity, Number.MAX_VALUE].map(n => ({ payloads: new Map([[id("browser-gateway"), {
    forward: { value: n, unit: "B" as const },
  }]]) })),
])("rejects invalid numbers, units of time and arithmetic overflow %#", change => {
  expect(run(change)).toMatchObject({ ok: false, kind: "invalid" });
});

it("models logical return data without a reverse edge and handles missing event sizes", () => {
  const key = id("browser-gateway");
  const payloads: Workload["payloads"] = new Map([
    [key, { forward: { value: 512, unit: "B" }, response: { value: 2, unit: "KiB" } }],
    [id("links-clicks"), { forward: { value: 0, unit: "B" } }],
  ]);
  const { connections } = value(run({ demand: direct(200), payloads }));
  expect(connections.get(key)).toMatchObject({
    forward: { bytes: 512, bytesPerSecond: 102400 }, response: { bytes: 2048, bytesPerSecond: 409600 },
  });
  expect(connections.size).toBe(5);
  expect(connections.get(id("links-clicks"))?.forward?.bytesPerSecond).toBe(0);
  expect(connections.get(id("links-cache"))?.forward).toBeNull();
  expect(run({ payloads: new Map([[id("links-clicks"), { response: { value: 4, unit: "B" } }]]) }))
    .toMatchObject({ ok: false, kind: "unsupported" });
  expect(run({ payloads: new Map([[key, { forward: { value: 1, unit: "MB" as "B" } }]]) }))
    .toMatchObject({ ok: false, kind: "invalid" });
});

it("keeps stable, ordered quantities across duplicate names and position changes", () => {
  const doc = structuredClone(demo);
  doc.graph.components.forEach(c => c.name = "Same");
  const moved = applyReactFlowNodeChangesToEditorState(restore(doc),
    [{ type: "position", id: "links", position: { x: 56, y: 80 } }]);
  expect(moved.nodePositions).not.toEqual(state.nodePositions);
  expect(run({}, moved.graph)).toEqual(run());
  expect([...value(run()).connections.keys()]).toEqual(["browser-gateway", "gateway-links", "links-cache", "links-clicks", "links-urls"]);
});

it.each(["id", "kind", "direction", "role"])("withholds all results on a stale %s even at zero probability", change => {
  const doc = structuredClone(demo);
  const link = doc.graph.connections.find(c => c.id === "links-urls")!;
  if (change === "id") link.id = "new";
  if (change === "kind") link.kind = "streaming";
  if (change === "direction") [link.sourceComponentId, link.targetComponentId] = [link.targetComponentId, link.sourceComponentId];
  if (change === "role") doc.graph.components.find(c => c.id === "urls")!.kind = "cache";
  expect(run({ pathPercent: shares(100, 0) }, restore(doc).graph)).toMatchObject({ ok: false, kind: "unavailable" });
});

const shop = restore({
  ...demo, graph: {
    components: ["store", "orders", "audit"].map(id => ({ id, name: "Shop", kind: "service" })),
    connections: ["orders", "audit"].map(targetComponentId => ({
      id: targetComponentId, sourceComponentId: "store", targetComponentId, kind: "data-access",
    })), boundaries: [],
  }, nodePositions: ["store", "orders", "audit"].map((componentId, i) => ({ componentId, x: i * 250, y: 0 })),
}).graph;

it("counts only explicitly accepted steps on an independent architecture", () => {
  const { operation } = startTemporaryPath(shop, id("orders"))!;
  const custom = { demand: direct(12), pathPercent: new Map([["custom", 100]]) };
  expect(calculateWorkload(shop, operation, custom)).toMatchObject({ ok: false, kind: "unknown" });
  const result = value(calculateWorkload(shop, operation, { ...custom, acceptSequence: true }));
  expect(result.connections.size).toBe(1);
  expect(result.connections.get(id("orders"))).toMatchObject({ role: "accesses", perOperation: 1, perSecond: 12 });
});

it("aggregates compatible writes with explicit multiplicity and rejects mixed roles", () => {
  const [first, second] = shop.getConnections();
  const step = { phase: "request", title: "Save", explanation: "Save order", dataAction: "write" } as const;
  function model(times: number, mixed = false): RequestOperation {
    return { name: "Order", description: "Place order", entry: component("store"), paths: [
      { id: "place", label: "Order", steps: [{ ...step, link: first, times }, { ...step, link: second },
        { ...step, link: first, dataAction: mixed ? "read" : "write" }] },
    ] };
  }
  const custom = { demand: direct(4), pathPercent: new Map([["place", 100]]) };
  const result = value(calculateWorkload(shop, model(3), custom));
  expect(result.connections.get(first.id)?.perSecond).toBe(16);
  expect(result.components.get(component("store"))?.outgoing.get("writes")).toBe(20);
  expect(calculateWorkload(shop, model(1, true), custom)).toMatchObject({ ok: false, kind: "unsupported" });
  for (const n of [0, 0.5, Infinity, -1]) expect(calculateWorkload(shop, model(n), custom).ok).toBe(false);
});

it("does not carry a temporary workload through a messaging boundary", () => {
  const first = startTemporaryPath(graph, id("links-clicks"))!;
  const custom = { demand: direct(50), pathPercent: new Map([["custom", 100]]), acceptSequence: true };
  expect(value(calculateWorkload(graph, first.operation, custom)).connections.get(id("links-clicks"))?.role).toBe("events offered");
  const path = appendLink(graph, first, "clicks-worker");
  expect(calculateWorkload(graph, path.operation, custom)).toMatchObject({ ok: false, kind: "unsupported" });
});
