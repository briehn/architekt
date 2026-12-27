import { describe, expect, it } from "vitest";
import type { ComponentId } from "../domain/identifiers";
import type { ArchitectureFlowNode, ArchitectureFlowEdge } from "./react-flow-adapter";
import { withAdaptiveEdgeAnchors } from "./adaptive-anchor-renderer";
import { withReciprocalEdgeTypes } from "./reciprocal-edge-renderer";
import { planWires } from "./wire-layout";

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

  it("retains the entire edge and full label when an intervening node obscures every candidate", () => {
    const edges = withAdaptiveEdgeAnchors([edge("a", "b")], nodes);
    const [wire] = planWires(edges, [...nodes, node("cover", 205, 0)], []);
    expect(wire).toMatchObject({ source: "a", target: "b", label: "Request/response", data: { wire: { crowded: true } } });
    expect(wire.data.wire.path.length).toBeGreaterThan(0);
  });
});
