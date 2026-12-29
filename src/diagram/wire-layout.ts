import { getBezierPath, getSmoothStepPath, Position } from "@xyflow/react";
import type { ArchitectureFlowEdge, ArchitectureFlowNode } from "./react-flow-adapter";
import type { BoundaryFlowNode } from "./boundary-renderer";
import { resolveDiagramNodeSize } from "./diagram-node-size";
import { getReciprocalEdgePath } from "./reciprocal-edge-geometry";
import { DIAGRAM_ANCHOR_HANDLES, DIAGRAM_ANCHOR_SIDES } from "./adaptive-anchor-renderer";

type Box = { x: number; y: number; width: number; height: number };
type Port = { x: number; y: number; side: Position; order: number; room: number };
type Point = { x: number; y: number };
export type Wire = {
  path: string;
  labelX: number;
  labelY: number;
  caption: Point & { text: string };
  crowded: boolean;
  rateSlots: Point[];
  rateLabel?: Point & { text: string };
  detour?: { path: string; caption: Point & { text: string }; crowded: boolean };
};

const captions = {
  "request-response": "Request", "data-access": "Data", "async-messaging": "Async",
  streaming: "Streaming", generic: "",
};

function port(box: Box, other: Box, handle: string | null | undefined, gap: number): Port {
  const side = DIAGRAM_ANCHOR_SIDES.find(key => DIAGRAM_ANCHOR_HANDLES[key].id === handle);
  if (!side) throw new Error("An adaptive anchor is required.");
  const horizontal = side === "left" || side === "right";
  return {
    x: box.x + (side === "left" ? -gap : side === "right" ? box.width + gap : box.width / 2),
    y: box.y + (side === "top" ? -gap : side === "bottom" ? box.height + gap : box.height / 2),
    side: DIAGRAM_ANCHOR_HANDLES[side].position,
    order: horizontal ? other.y + other.height / 2 : other.x + other.width / 2,
    room: Math.max(0, (horizontal ? box.height : box.width) / 2 - 12),
  };
}

function intersects(a: Box, b: Box) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// A long elbow can disappear behind the intervening row. For a highlighted
// wire only, try the gap between rows and two outside lanes. Keep the normal
// path when ports are not opposed, the link is reciprocal or no lane fits.
function horizontalDetour(start: Port, end: Port, center: number, obstacles: Box[], text: string) {
  const direction = Math.sign(end.x - start.x);
  if (Math.abs(end.x - start.x) < 240 ||
    start.side !== (direction > 0 ? Position.Right : Position.Left) ||
    end.side !== (direction > 0 ? Position.Left : Position.Right)) return;

  function clear(points: Point[]) {
    return points.slice(1).every((b, i) => {
      const a = points[i];
      const segment = {
        x: Math.min(a.x, b.x) - 6, y: Math.min(a.y, b.y) - 6,
        width: Math.abs(a.x - b.x) + 12, height: Math.abs(a.y - b.y) + 12,
      };
      return !obstacles.some(box => intersects(segment, box));
    });
  }
  if (clear([start, { x: center, y: start.y }, { x: center, y: end.y }, end])) return;
  const first = start.x + direction * 30;
  const last = end.x - direction * 30;
  for (const y of [(start.y + end.y) / 2, Math.min(start.y, end.y) - 72, Math.max(start.y, end.y) + 72]) {
    if (!clear([start, { x: first, y: start.y }, { x: first, y }, { x: last, y }, { x: last, y: end.y }, end])) continue;
    const x = (first + last) / 2;
    const width = text.length * 8 + 12;
    const label = [y - 18, y + 18].find(cy => !obstacles.some(box =>
      intersects({ x: x - width / 2, y: cy - 12, width, height: 24 }, box)));
    return {
      path: `M${start.x} ${start.y} H${first} V${y} H${last} V${end.y} H${end.x}`,
      caption: { x, y: label ?? y, text }, crowded: label === undefined,
    };
  }
}

// All coordinates stay in drawing space. Selection and viewport changes don't
// invalidate routes or change which labels get the first available position.
export function planWires(edges: readonly ArchitectureFlowEdge[], nodes: readonly ArchitectureFlowNode[], boundaries: readonly BoundaryFlowNode[]) {
  const boxes = new Map(nodes.map(n => [n.id, {
    ...n.position, ...resolveDiagramNodeSize(n.measured?.width && n.measured.height
      ? { width: n.measured.width, height: n.measured.height } : undefined),
  }]));
  const reserved: Box[] = [...boxes.values(), ...boundaries.map(n => ({
    ...n.position, width: Number(n.style?.width), height: 34,
  }))];
  const obstacles = [...reserved];
  const sides = new Map<string, Port[]>();
  function add(id: string, p: Port) {
    const key = p.side + ":" + id;
    const group = sides.get(key) ?? [];
    group.push(p);
    sides.set(key, group);
    return p;
  }
  const pairs = edges.map(edge => {
    const from = boxes.get(edge.source)!;
    const to = boxes.get(edge.target)!;
    return {
      edge,
      start: add(edge.source, port(from, to, edge.sourceHandle, 1)),
      end: add(edge.target, port(to, from, edge.targetHandle, 6)),
    };
  });
  for (const group of sides.values()) {
    group.sort((a, b) => a.order - b.order);
    group.forEach((p, i) => {
      const axis = p.side === Position.Left || p.side === Position.Right ? "y" : "x";
      p[axis] += (i - (group.length - 1) / 2) * Math.min(16, p.room * 2 / Math.max(group.length - 1, 1));
      reserved.push({ x: p.x - 13, y: p.y - 13, width: 26, height: 26 });
    });
  }
  const captionsReserved = [...reserved];
  const rateObstacles = [...reserved];
  return pairs.map(({ edge, start, end }) => {
    const params = {
      sourceX: start.x, sourceY: start.y, sourcePosition: start.side,
      targetX: end.x, targetY: end.y, targetPosition: end.side,
    };
    // Long diagonal routes use curves to avoid stacking parallel elbows.
    const diagonal = Math.abs(start.x - end.x) > 150 && Math.abs(start.y - end.y) > 90;
    const horizontalEnds = [start.side, end.side].every(side => side === Position.Left || side === Position.Right);
    const crossColumn = Math.abs(start.x - end.x) > 80 && Math.abs(start.y - end.y) > 90;
    const bend = crossColumn && horizontalEnds
      ? { centerX: (start.x + end.x) / 2 + Math.sign(end.y - start.y) * 18 } : {};
    const reciprocal = edge.type === "reciprocal" ? getReciprocalEdgePath(params) : null;
    const [path, x, y] = reciprocal ? [reciprocal.path, reciprocal.labelX, reciprocal.labelY] :
      diagonal && !horizontalEnds ? getBezierPath(params) :
        getSmoothStepPath({ ...params, ...bend, borderRadius: 7, offset: 24 });
    const width = String(edge.label ?? "").length * 7.1 + 10;
    const vertical = Math.abs(start.y - end.y) > Math.abs(start.x - end.x);
    const offsets = vertical
      ? [[0, 0], [0, -30], [0, 30], [width / 2 + 6, 0], [-width / 2 - 6, 0]]
      : [[0, 0], [0, -20], [0, 20], [0, -54], [0, 54]];
    const slot = edge.label && offsets.map(([dx, dy]) => ({
      x: x + dx - width / 2, y: y + dy - 12, width, height: 24,
    })).find(candidate => !reserved.some(box => intersects(candidate, box)));
    if (slot) reserved.push(slot);
    // Compact visible captions get their own slots. The full, fixed-light
    // export labels are always mounted and retain their own measured bounds.
    const text = captions[edge.data.kind];
    const w = text.length * 8 + 10;
    const across = Math.abs(start.y - end.y) < 35;
    const positions = reciprocal ? [[0, 0], [0, Math.sign(y - start.y) * 16]] :
      across ? [[0, -26], [0, 26], [0, 0]] : [[w / 2 + 7, 0], [-w / 2 - 7, 0], [0, 0], [0, 26], [0, -26]];
    const candidate = text && positions.map(([dx, dy]) => ({
      x: x + dx - w / 2, y: y + dy - 12, width: w, height: 24,
    })).find(rect => !captionsReserved.some(box => intersects(rect, box)));
    if (candidate) captionsReserved.push(candidate);
    const wire: Wire = {
      path, labelX: slot ? slot.x + width / 2 : x, labelY: slot ? slot.y + 12 : y,
      caption: { text, x: candidate ? candidate.x + w / 2 : x, y: candidate ? candidate.y + 12 : y },
      crowded: Boolean(text && !candidate), rateSlots: [],
    };
    if (horizontalEnds && !reciprocal && Math.abs(start.x - end.x) >= 240) {
      wire.detour = horizontalDetour(start, end, bend.centerX ?? (start.x + end.x) / 2,
        obstacles.filter(box => box !== boxes.get(edge.source) && box !== boxes.get(edge.target)), text);
    }
    // Use fixed slots so editing a value cannot move a label or reroute a wire.
    // Reserve both ports, including space for the arrowhead.
    const center = wire.detour?.caption ?? { x, y };
    const shifts = wire.detour || reciprocal ? [[0, 0]] : across
      ? [[0, -26], [0, 26], [0, -44], [0, 44]]
      : [[52, 0], [-52, 0], [0, 0], [0, -28], [0, 28]];
    wire.rateSlots = shifts.map(([dx, dy]) => ({ x: center.x + dx, y: center.y + dy }))
      .filter(point => !rateObstacles.some(box => intersects(rateBox(point), box)));
    return { ...edge, type: edge.type ?? "wire", data: { ...edge.data, wire } };
  });
}

function rateBox(point: Point): Box {
  return { x: point.x - 42, y: point.y - 16, width: 84, height: 32 };
}

export function placeRates(priorityOrder: readonly Wire[]) {
  const occupied: Box[] = [];
  const positions = new Map<Wire, Point>();
  for (const wire of priorityOrder) {
    const point = wire.rateSlots.find(p => !occupied.some(box => intersects(rateBox(p), box)));
    if (point) {
      occupied.push(rateBox(point));
      positions.set(wire, point);
    }
  }
  return positions;
}
