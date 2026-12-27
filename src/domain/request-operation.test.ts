import { expect, it } from "vitest";
import { ArchitectureGraph } from "./architecture-graph";
import type { ArchitectureConnection } from "./architecture-connection";
import type { ComponentId, ConnectionId } from "./identifiers";
import { resolveOperationPath, type OperationStep, type RequestOperation } from "./request-operation";

const web = "c1" as ComponentId;
const stock = "c2" as ComponentId;
const lookup: ArchitectureConnection = {
  id: "stock-check" as ConnectionId, sourceComponentId: web, targetComponentId: stock, kind: "request-response",
};
function inventory(link = lookup) {
  let graph = ArchitectureGraph.empty();
  for (const id of [web, stock]) {
    const added = graph.addComponent({ id, name: "Store", kind: "service" });
    if (!added.ok) throw Error("Invalid fixture");
    graph = added.graph;
  }
  const added = graph.addConnection(link);
  if (!added.ok) throw Error("Invalid link");
  return added.graph;
}
const check: OperationStep = { link: lookup, phase: "request", title: "Check stock", explanation: "Ask for availability." };
const reply: OperationStep = { at: stock, phase: "request", title: "Reply", explanation: "Return availability." };
function operation(steps: OperationStep[]): RequestOperation {
  return { name: "Check inventory", description: "Find available stock.", entry: web,
    paths: [{ id: "one", label: "Stock check", steps }] };
}

it("uses authored order and one directed link even with duplicate names and a response", () => {
  const graph = inventory();
  const definition = operation([check, reply]);
  expect(resolveOperationPath(graph, definition, "one")).toEqual({ ok: true, path: definition.paths[0] });
  expect(graph.getConnections()).toEqual([lookup]);
});

it("rejects a step before its source is reached and a continuation without a handoff", () => {
  for (const steps of [[reply, check], [check, { ...reply, phase: "background" as const }], [{ ...check, phase: "handoff" as const }]]) {
    expect(resolveOperationPath(inventory(), operation(steps), "one").ok).toBe(false);
  }
});

it("rejects empty, unknown and ambiguous paths", () => {
  const valid = operation([check]);
  expect(resolveOperationPath(inventory(), valid, "other").ok).toBe(false);
  expect(resolveOperationPath(inventory(), operation([]), "one").ok).toBe(false);
  expect(resolveOperationPath(inventory(), { ...valid, paths: [...valid.paths, ...valid.paths] }, "one").ok).toBe(false);
});

it("rejects reused IDs with reversed endpoints and equivalent links with different IDs", () => {
  const definition = operation([check]);
  expect(resolveOperationPath(inventory({ ...lookup, sourceComponentId: stock, targetComponentId: web }), definition, "one").ok).toBe(false);
  expect(resolveOperationPath(inventory({ ...lookup, id: "replacement" as ConnectionId }), definition, "one").ok).toBe(false);
});

it.each(["generic", "streaming"] as const)("does not invent %s behavior", kind => {
  const link = { ...lookup, kind };
  expect(resolveOperationPath(inventory(link), operation([{ ...check, link }]), "one").ok).toBe(false);
});
