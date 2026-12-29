import { describe, expect, it } from "vitest";
import type { ComponentId } from "../domain/identifiers";
import type { ArchitectureFlowNode, ArchitectureFlowEdge } from "./react-flow-adapter";
import { withAdaptiveEdgeAnchors } from "./adaptive-anchor-renderer";
import { withReciprocalEdgeTypes } from "./reciprocal-edge-renderer";
import { placeRates, planWires } from "./wire-layout";

function node(id: string, x: number, y: number): ArchitectureFlowNode {
  return { id, position: { x, y }, measured: { width: 184, height: 80 },
    data: { componentId: id as ComponentId, name: id, kind: "service" } };
}

function edge(source: string, target: string): ArchitectureFlowEdge {
  return { id: source + target, source, target, label: "Request/response", data: { kind: "request-response" } };
}

describe("drawing-space routing", () => {
  const nodes = [node("a", 0, 0), node("b", 400, 0), node("c", 400, 80)];
  function route(edges: ArchitectureFlowEdge[]) {
    return planWires(withReciprocalEdgeTypes(withAdaptiveEdgeAnchors(edges, nodes)), nodes, []);
  }

  it("separates both directions and preserves the derived full label", () => {
    const edges = [edge("a", "b"), edge("b", "a")];
    const [forward, reverse] = route(edges);
    expect(forward.data.wire.path).toMatch(/^M185,32/);
    expect(reverse.data.wire.path).toMatch(/^M399,48/);
    expect(forward.data.wire.caption.y).not.toEqual(reverse.data.wire.caption.y);
    expect(forward.label).toBe("Request/response");
    expect(forward.data.wire.caption.text).toBe("Request");
    expect(edges[0].data).toEqual({ kind: "request-response" });
    expect(route(edges)).toEqual([forward, reverse]);
  });

  it("fans out on the same side and stops short of the target for arrow clearance", () => {
    const [first, second] = route([edge("a", "b"), edge("a", "c")]);
    expect(first.data.wire.path).toMatch(/^M185 32/);
    expect(first.data.wire.path).toMatch(/394 40$/);
    expect(second.data.wire.path).toMatch(/^M185 48/);
    expect(first.data.wire.caption).not.toEqual(second.data.wire.caption);
  });

  it("offers a clear lane for the highlighted long crossing without rerouting the normal diagram or reciprocals", () => {
    const rows = [node("a", 1185, 0), node("b", 0, 150), node("c", 790, 0), node("d", 395, 150)];
    const forward = edge("a", "b");
    const result = planWires(withAdaptiveEdgeAnchors([forward], rows), rows, [])[0].data.wire;
    expect(result.detour?.path).toMatch(/ V115 H/);
    expect(result.path).not.toEqual(result.detour?.path);
    const pair = withReciprocalEdgeTypes(withAdaptiveEdgeAnchors([forward, edge("b", "a")], rows));
    expect(planWires(pair, rows, []).every(e => !e.data.wire.detour)).toBe(true);
    const blocked = [...rows, node("wall", 395, -96), node("middle", 395, 84), node("bottom", 395, 240)];
    expect(planWires(withAdaptiveEdgeAnchors([forward], blocked), blocked, [])[0].data.wire.detour).toBeUndefined();
  });

  it("retains the entire edge and full label when an intervening node obscures every candidate", () => {
    const edges = withAdaptiveEdgeAnchors([edge("a", "b")], nodes);
    const [wire] = planWires(edges, [...nodes, node("cover", 205, 0)], []);
    expect(wire).toMatchObject({ source: "a", target: "b", label: "Request/response", data: { wire: { crowded: true } } });
    expect(wire.data.wire.path.length).toBeGreaterThan(0);
    expect(wire.data.wire.rateSlots).toEqual([]);
  });

  it("allocates scarce label space by priority and keeps arrow margins", () => {
    const wire = route([edge("a", "b")])[0].data.wire;
    const a = { ...wire, rateSlots: wire.rateSlots.slice(0, 1) };
    const b = { ...a };
    expect(placeRates([a, b]).has(a)).toBe(true);
    expect(placeRates([a, b]).has(b)).toBe(false);
    expect(placeRates([b, a]).has(b)).toBe(true);
    for (const point of wire.rateSlots) {
      expect(point.x - 42).toBeGreaterThan(185 + 13);
      expect(point.x + 42).toBeLessThan(394 - 13);
    }
  });
});
