import { BaseEdge, type EdgeProps } from "@xyflow/react";

import type { ArchitectureFlowEdge } from "./react-flow-adapter";
import type { Wire } from "./wire-layout";
import { getReciprocalEdgePath } from "./reciprocal-edge-geometry";

export const RECIPROCAL_EDGE_TYPE = "reciprocal";

export function withReciprocalEdgeTypes(
  edges: readonly ArchitectureFlowEdge[],
): ArchitectureFlowEdge[] {
  const targetsBySource = new Map<string, Set<string>>();

  for (const edge of edges) {
    let targets = targetsBySource.get(edge.source);
    if (!targets) {
      targets = new Set<string>();
      targetsBySource.set(edge.source, targets);
    }
    targets.add(edge.target);
  }

  return edges.map((edge) =>
    edge.source !== edge.target &&
    targetsBySource.get(edge.target)?.has(edge.source)
      ? { ...edge, type: RECIPROCAL_EDGE_TYPE }
      : edge,
  );
}

export function ReciprocalArchitectureEdge({
  data,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  style,
  label,
  labelStyle,
  labelShowBg,
  labelBgStyle,
  labelBgPadding,
  labelBgBorderRadius,
}: EdgeProps<ArchitectureFlowEdge> & { data?: { wire?: Wire } }) {
  const { path, labelX, labelY } = data?.wire ?? getReciprocalEdgePath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
  });

  const caption = data?.wire?.caption;
  return <>
    {data?.wire && <path d={path} className="wire-clearance" fill="none" stroke="none" pointerEvents="none" aria-hidden="true"/>}
    <BaseEdge
      path={path}
      labelX={labelX}
      labelY={labelY}
      markerEnd={markerEnd}
      style={style}
      label={label}
      labelStyle={labelStyle}
      labelShowBg={labelShowBg}
      labelBgStyle={labelBgStyle}
      labelBgPadding={labelBgPadding}
      labelBgBorderRadius={labelBgBorderRadius}
    />
    {caption?.text && <text className="wire-caption" x={caption.x} y={caption.y}
      textAnchor="middle" dominantBaseline="central" aria-hidden="true">{caption.text}</text>}
  </>;
}
