"use client";

import { FrameDrawing, type FrameRequest } from "./frame-drawing";
import { Minus, Plus } from "lucide-react";
import type { PathEmphasis } from "../application/request-exploration";
import { placeRates, planWires } from "./wire-layout";
import type { Traffic } from "../domain/workload";
import { formatRate } from "./workload-draft";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ReactFlow,
  useReactFlow,
  useStore,
  Panel,
  type OnConnect,
  type OnNodeDrag,
  type OnNodesChange,
  type ReactFlowInstance,
} from "@xyflow/react";

import type { BoundaryId, ComponentId, ConnectionId } from "../domain/identifiers";
import type { DiagramPosition } from "./diagram-layout";
import {
  BoundaryNode,
  type BoundaryFlowNode,
  type InteractiveBoundaryFlowNode,
  splitBoundaryNodeChanges,
} from "./boundary-renderer";
import {
  ANCHOR_KEYBOARD_INSTRUCTIONS,
  ANCHOR_KEYBOARD_INSTRUCTIONS_ID,
} from "./anchor-keyboard-interaction";
import type { DiagramAnchorSide } from "./adaptive-anchor-geometry";
import { withAdaptiveEdgeAnchors } from "./adaptive-anchor-renderer";
import {
  ArchitektNode,
  type ArchitektFlowNode,
  type CanvasRenamePresentation,
} from "./architekt-node";
import { getArchitectureNodeAccessibleLabel } from "./component-kind-presentation";
import {
  getArchitectureEdgeAccessibleLabel,
  getConnectionKindPresentation,
} from "./connection-kind-presentation";
import type {
  ArchitectureFlowEdge,
  ArchitectureFlowNode,
} from "./react-flow-adapter";
import type { PendingPointerConnectionSource } from "./pointer-connection-controller";
import {
  ReciprocalArchitectureEdge,
  withReciprocalEdgeTypes,
} from "./reciprocal-edge-renderer";

const nodeTypes = { architekt: ArchitektNode, boundary: BoundaryNode };
const edgeTypes = { reciprocal: ReciprocalArchitectureEdge, wire: ReciprocalArchitectureEdge };
const semanticEdgeLabelStyle = {
  fill: "var(--text-secondary)",
  fontSize: 12,
  fontWeight: 600,
} satisfies CSSProperties;
const semanticEdgeLabelBackgroundStyle = {
  fill: "var(--surface)",
  stroke: "none",
} satisfies CSSProperties;

export type CanvasNodeFocusRequest = Readonly<{
  componentId: ComponentId;
  requestId: number;
}>;

export const FIT_VIEW_PADDING = 0.15;

type FitViewApi = Pick<ReactFlowInstance, "fitView">;

export function consumeFitViewRequest(
  requestId: number,
  mostRecentRequestId: number,
  reactFlow: FitViewApi,
): number {
  if (requestId <= mostRecentRequestId) {
    return mostRecentRequestId;
  }

  void reactFlow.fitView({ padding: FIT_VIEW_PADDING });
  return requestId;
}

function compactRate(value: number) {
  if (value === 0) return "0";
  if (value >= 1000000 || value < 0.001) return value.toExponential(2).replace("+", "");
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toPrecision(3)));
}

function TrafficLegend({ forward, traffic }: { forward: boolean; traffic: Traffic }) {
  const tiny = useStore(state => state.transform[2] < 0.5);
  const read = [...traffic.connections.values()].find(i => i.role === "reads");
  return <Panel position="top-left" className="traffic-legend" data-tiny={tiny || undefined}>
    <strong>{forward ? "Modeled forward B/s" : <>
      Modeled {formatRate(traffic.arrivalsPerSecond)} arrivals/s
      {read && ` · ${formatRate(read.perSecond)} reads/s`}
    </>}</strong>
    <span>{tiny ? "Zoom in or inspect for rates" : "Thicker = higher rate · ? unknown"}</span>
  </Panel>;
}

function ZoomTools({ cancel }: { cancel?(): void }) {
  const flow = useReactFlow();
  const zoom = useStore(state => Math.round(state.transform[2] * 100));
  return <Panel position="bottom-left" className="zoom-tools">
    <button type="button" disabled={zoom <= 1} aria-label="Zoom out" onClick={() => { cancel?.(); void flow.zoomOut(); }}><Minus size={16} aria-hidden="true"/></button>
    <span>{zoom}%</span>
    <button type="button" disabled={zoom >= 200} aria-label="Zoom in" onClick={() => { cancel?.(); void flow.zoomIn(); }}><Plus size={16} aria-hidden="true"/></button>
  </Panel>;
}

function FitViewRequest({
  requestId,
}: Readonly<{ requestId: number }>) {
  const reactFlow = useReactFlow();
  const mostRecentRequestId = useRef(0);

  useEffect(() => {
    mostRecentRequestId.current = consumeFitViewRequest(
      requestId,
      mostRecentRequestId.current,
      reactFlow,
    );
  }, [reactFlow, requestId]);

  return null;
}

export function requestComponentRenameFromNode(
  node: ArchitectureFlowNode,
  onNodeRenameRequested: (componentId: ComponentId) => void,
): void {
  onNodeRenameRequested(node.data.componentId);
}

type StaticDiagramProps = {
  nodes: ArchitectureFlowNode[];
  edges: ArchitectureFlowEdge[];
  boundaryNodes?: readonly BoundaryFlowNode[];
  onInspectComponent?(id: ComponentId): void;
  onInspectConnection?(id: ConnectionId): void;
  onInspectBoundary?(id: BoundaryId): void;
  onClearInspection?(): void;
  selectedConnectionId?: ConnectionId | null;
  emphasis?: PathEmphasis;
  traffic?: Traffic;
  metric?: "rate" | "forward";
  selectedBoundaryId?: BoundaryId | null;
  selectedComponentIds?: ReadonlySet<ComponentId>;
  onSelectedNodesDelete?(componentIds: readonly ComponentId[]): void;
  onBoundarySelected?(boundaryId: BoundaryId | null): void;
  onBoundaryDelete?(boundaryId: BoundaryId): void;
  onBoundaryDragStart?(boundaryId: BoundaryId, position: DiagramPosition): void;
  onBoundaryDragStop?(boundaryId: BoundaryId): void;
  onBoundaryPositionChange?(boundaryId: BoundaryId, position: DiagramPosition): void;
  onBoundaryKeyboardMove?(boundaryId: BoundaryId, delta: DiagramPosition): void;
  canDeleteSelectedNodes?(): boolean;
  onConnect: OnConnect;
  onNodeDragStart: OnNodeDrag;
  onNodeDragStop: OnNodeDrag;
  onNodesChange: OnNodesChange;
  canvasRename: CanvasRenamePresentation | null;
  activeRenameComponentId?: ComponentId | null;
  canvasNodeFocusRequest: CanvasNodeFocusRequest | null;
  fitViewRequestId: number;
  frameRequest?: FrameRequest | null;
  finishFrame?(): void;
  pendingPointerConnectionSource?: PendingPointerConnectionSource | null;
  onPointerAnchorActivated?(componentId: ComponentId, side: DiagramAnchorSide): void;
  onPointerConnectionCancelled?(): void;
  onNodeRenameRequested(componentId: ComponentId): void;
};

function getAccessibleEndpointName(
  node: ArchitectureFlowNode,
  nameCounts: ReadonlyMap<string, number>,
): string {
  return nameCounts.get(node.data.name) === 1
    ? node.data.name
    : `${node.data.name} (${node.data.componentId})`;
}

export function withArchitectureEdgePresentation(
  edges: readonly ArchitectureFlowEdge[],
  nodes: readonly ArchitectureFlowNode[],
): ArchitectureFlowEdge[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const nameCounts = new Map<string, number>();

  for (const node of nodes) {
    nameCounts.set(node.data.name, (nameCounts.get(node.data.name) ?? 0) + 1);
  }

  return edges.map((edge) => {
    const sourceNode = nodesById.get(edge.source);
    const targetNode = nodesById.get(edge.target);

    if (!sourceNode || !targetNode) {
      throw new Error(
        `Missing architecture component for derived edge "${edge.id}".`,
      );
    }

    const presentation = getConnectionKindPresentation(edge.data.kind);
    const visibleLabel = presentation.visibleLabel;

    return {
      ...edge,
      label: visibleLabel ?? undefined,
      labelShowBg: visibleLabel !== null,
      ...(visibleLabel === null
        ? {}
        : {
            labelStyle: semanticEdgeLabelStyle,
            labelBgStyle: semanticEdgeLabelBackgroundStyle,
            labelBgPadding: [1, 3] as [number, number],
            labelBgBorderRadius: 0,
          }),
      ariaLabel: getArchitectureEdgeAccessibleLabel(
        getAccessibleEndpointName(sourceNode, nameCounts),
        getAccessibleEndpointName(targetNode, nameCounts),
        edge.data.kind,
      ),
    };
  });
}

export function StaticDiagram({
  nodes,
  edges,
  boundaryNodes = [],
  emphasis,
  traffic, metric = "rate",
  onInspectComponent, onInspectConnection, onInspectBoundary, onClearInspection, selectedConnectionId,
  selectedBoundaryId = null,
  selectedComponentIds = new Set(),
  onSelectedNodesDelete,
  onBoundarySelected,
  onBoundaryDelete,
  onBoundaryDragStart,
  onBoundaryDragStop,
  onBoundaryPositionChange,
  onBoundaryKeyboardMove,
  canDeleteSelectedNodes,
  onConnect,
  onNodeDragStart,
  onNodeDragStop,
  onNodesChange,
  canvasRename,
  activeRenameComponentId = null,
  canvasNodeFocusRequest,
  fitViewRequestId,
  frameRequest, finishFrame,
  pendingPointerConnectionSource = null,
  onPointerAnchorActivated,
  onPointerConnectionCancelled,
  onNodeRenameRequested,
}: StaticDiagramProps) {
  const pane = useRef<HTMLDivElement>(null);
  const nativeConnectionDragStarted = useRef(false);
  const nameCounts = new Map<string, number>();
  for (const node of nodes) {
    nameCounts.set(node.data.name, (nameCounts.get(node.data.name) ?? 0) + 1);
  }
  const pendingSourceNode = nodes.find(
    (node) => node.id === pendingPointerConnectionSource?.componentId,
  );
  const pendingSourceAccessibleName = pendingSourceNode
    ? getAccessibleEndpointName(pendingSourceNode, nameCounts)
    : null;

  function handleAnchorPointerDown() {
    nativeConnectionDragStarted.current = false;
  }

  function handleAnchorClick(componentId: ComponentId, side: DiagramAnchorSide) {
    if (!nativeConnectionDragStarted.current) {
      onPointerAnchorActivated?.(componentId, side);
    }
  }

  function handleConnectStart() {
    nativeConnectionDragStarted.current = true;
    onPointerConnectionCancelled?.();
  }

  const architektNodes: ArchitektFlowNode[] = nodes.map((node) => ({
    ...node,
    selected: selectedComponentIds.has(node.data.componentId),
    className: emphasis ? `path-${emphasis.components.get(node.data.componentId) ?? "other"}` : node.className,
    connectable: node.connectable !== false && node.id !== activeRenameComponentId,
    ariaLabel: getArchitectureNodeAccessibleLabel(
      node.data.name,
      node.data.kind,
    ),
    type: "architekt",
    zIndex: 1,
    data: {
      componentId: node.data.componentId,
      name: node.data.name,
      kind: node.data.kind,
      rename:
        canvasRename?.componentId === node.id ? canvasRename : null,
      focusRequestId:
        canvasNodeFocusRequest?.componentId === node.id
          ? canvasNodeFocusRequest.requestId
          : null,
      pointerConnection: {
        accessibleComponentName: getAccessibleEndpointName(node, nameCounts),
        pendingSourceAccessibleName,
        pendingSourceSide:
          pendingPointerConnectionSource?.componentId === node.id
            ? pendingPointerConnectionSource.side
            : null,
        destinationAvailable:
          pendingPointerConnectionSource !== null &&
          pendingPointerConnectionSource.componentId !== node.id,
        onAnchorPointerDown: handleAnchorPointerDown,
        onAnchorClick: (side) => handleAnchorClick(node.data.componentId, side),
        onAnchorActivate: (side) =>
          onPointerAnchorActivated?.(node.data.componentId, side),
      },
    },
  }));
  const boundaryNodesById = new Map(boundaryNodes.map((node) => [node.id, node]));
  const interactiveBoundaryNodes: InteractiveBoundaryFlowNode[] = boundaryNodes.map((node) => ({
    ...node,
    selected: node.data.boundaryId === selectedBoundaryId,
    data: {
      ...node.data,
      onSelect: () => (onInspectBoundary ?? onBoundarySelected)?.(node.data.boundaryId),
      onMove: (delta) => onBoundaryKeyboardMove?.(node.data.boundaryId, delta),
      onDelete: () => onBoundaryDelete?.(node.data.boundaryId),
    },
  }));
  const wires = useMemo(() => planWires(
    withReciprocalEdgeTypes(withArchitectureEdgePresentation(withAdaptiveEdgeAnchors(edges, nodes), nodes)),
    nodes, boundaryNodes,
  ), [edges, nodes, boundaryNodes]);
  const overlay = useMemo(() => {
    if (!traffic) return;
    const values = new Map<ConnectionId, number | null>();
    for (const [id, item] of traffic.connections) {
      values.set(id, metric === "rate" ? item.perSecond : item.forward?.bytesPerSecond ?? null);
    }
    const maximum = Math.max(0, ...[...values.values()].map(v => v ?? 0));
    for (const id of traffic.background.keys()) values.set(id, null);
    const priority = (edge: ArchitectureFlowEdge) => edge.id === selectedConnectionId ? 3 :
      selectedComponentIds.has(edge.source as ComponentId) || selectedComponentIds.has(edge.target as ComponentId) ? 2 :
        values.get(edge.id as ConnectionId) !== null ? 1 : 0;
    const positions = placeRates(wires.filter(e => values.has(e.id as ConnectionId))
      .sort((a, b) => priority(b) - priority(a)).map(e => e.data.wire));
    return { values, maximum, positions };
  }, [traffic, metric, wires, selectedComponentIds, selectedConnectionId]);
  const architektEdges = useMemo(() => wires.map(edge => {
    const incident = !emphasis && (selectedComponentIds.has(edge.source as ComponentId) || selectedComponentIds.has(edge.target as ComponentId));
    const state = emphasis?.links.get(edge.id as ConnectionId);
    const active = state === "current";
    const selected = edge.id === selectedConnectionId;
    const priority = active || (!emphasis && selected);
    const value = overlay?.values.get(edge.id as ConnectionId);
    const modeled = value !== undefined;
    const detour = state || modeled ? edge.data.wire.detour : undefined;
    const slot = overlay?.positions.get(edge.data.wire);
    const unit = metric === "forward" ? " B/s" : "/s";
    const text = value == null ? "?" : compactRate(value) + unit;
    const strength = overlay?.maximum && value ? value / overlay.maximum : 0;
    return {
      ...edge, selected, selectable: false, deletable: false,
      ...((detour || modeled) && { data: { ...edge.data, wire: { ...edge.data.wire,
        ...(detour || {}), ...(slot && { rateLabel: { ...slot, text } }) } } }),
      ...(modeled && {
        ariaLabel: `${edge.ariaLabel}. Modeled ${metric === "forward" ? "forward bytes" : "interactions"} per second · ${value === null ? "unknown" : formatRate(value)}`,
        style: { ...edge.style, strokeWidth: 1.6 + strength * 3.4 },
      }),
      className: [
        incident && "incident", (detour ?? edge.data.wire).crowded && "crowded", priority && "wire-priority",
        emphasis && `path-${state ?? "other"}`,
        overlay && (modeled ? value === null ? "rate-unknown" : value === 0 ? "rate-zero" : "rate-known" : "rate-other"),
      ].filter(Boolean).join(" "),
      ...((active || modeled) && typeof edge.markerEnd === "object" ? {
        markerEnd: { ...edge.markerEnd, color: "var(--accent-ink)", markerUnits: "userSpaceOnUse", width: 31, height: 31 },
      } : {}),
    };
  }), [wires, selectedConnectionId, selectedComponentIds, emphasis, overlay, metric]);

  return (
    <div ref={pane} data-path-phase={emphasis?.phase} data-traffic={overlay && metric} className="architekt-diagram h-full min-h-0 w-full"
      onKeyDownCapture={event => {
        if (event.key !== "Enter" || !(event.target instanceof Element)) return;
        const target = event.target;
        if (!target.matches(".react-flow__node-architekt, .react-flow__edge")) return;
        const id = target.getAttribute("data-id");
        const component = nodes.find(node => node.id === id);
        const edge = edges.find(edge => edge.id === id);
        if (target.matches(".react-flow__edge") && edge) onInspectConnection?.(edge.id as ConnectionId);
        else if (component) onInspectComponent?.(component.data.componentId);
        event.preventDefault();
        event.stopPropagation();
      }}>
      <p className="sr-only" id={ANCHOR_KEYBOARD_INSTRUCTIONS_ID}>
        {ANCHOR_KEYBOARD_INSTRUCTIONS}
      </p>
      <ReactFlow
        nodes={[...interactiveBoundaryNodes, ...architektNodes]}
        edges={architektEdges}
        onConnect={onConnect}
        onConnectStart={handleConnectStart}
        onPaneClick={() => { onPointerConnectionCancelled?.(); onClearInspection?.(); }}
        onNodeClick={(event, node) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey ||
            (event.target instanceof Element && event.target.closest(".react-flow__handle, form, input"))) return;
          const component = nodes.find(item => item.id === node.id);
          if (component) onInspectComponent?.(component.data.componentId);
        }}
        onEdgeClick={(_, edge) => onInspectConnection?.(edge.id as ConnectionId)}
        onNodeDragStart={(event, node, nodes) => {
          const boundary = boundaryNodesById.get(node.id);
          if (boundary) onBoundaryDragStart?.(boundary.data.boundaryId, node.position);
          else onNodeDragStart(event, node, nodes);
        }}
        onNodeDragStop={(event, node, nodes) => {
          const boundary = boundaryNodesById.get(node.id);
          if (boundary) onBoundaryDragStop?.(boundary.data.boundaryId);
          else onNodeDragStop(event, node, nodes);
        }}
        onNodesChange={(changes) => {
          const { componentChanges, boundaryChanges } =
            splitBoundaryNodeChanges(changes, boundaryNodes);
          let nextSelectedBoundaryId: BoundaryId | null = null;
          let boundarySelectionChanged = false;
          for (const change of boundaryChanges) {
            if (!("id" in change)) continue;
            const boundary = boundaryNodesById.get(change.id);
            if (!boundary) continue;
            if (change.type === "position" && change.position) {
              onBoundaryPositionChange?.(boundary.data.boundaryId, change.position);
            } else if (change.type === "select") {
              if (change.selected) {
                nextSelectedBoundaryId = boundary.data.boundaryId;
                boundarySelectionChanged = true;
              } else if (selectedBoundaryId === boundary.data.boundaryId) {
                boundarySelectionChanged = true;
              }
            }
          }
          if (boundarySelectionChanged) onBoundarySelected?.(nextSelectedBoundaryId);
          if (componentChanges.length > 0) onNodesChange(componentChanges);
        }}
        onNodesDelete={(deletedNodes) => {
          const componentIds: ComponentId[] = [];
          for (const node of deletedNodes) {
            const boundary = boundaryNodesById.get(node.id);
            if (boundary) onBoundaryDelete?.(boundary.data.boundaryId);
            else {
              const component = nodes.find((candidate) => candidate.id === node.id);
              if (component) componentIds.push(component.data.componentId);
            }
          }
          if (componentIds.length > 0) onSelectedNodesDelete?.(componentIds);
        }}
        onBeforeDelete={async ({ nodes: nodesToDelete, edges: edgesToDelete }) =>
          nodesToDelete.length > 0 && (canDeleteSelectedNodes?.() ?? true)
            ? { nodes: nodesToDelete, edges: edgesToDelete }
            : false
        }
        onNodeDoubleClick={(_event, node) => {
          const component = nodes.find((candidate) => candidate.id === node.id);
          if (component) requestComponentRenameFromNode(component, onNodeRenameRequested);
        }}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        minZoom={0.01}
        onInit={flow => pane.current?.toggleAttribute("data-overview", flow.getZoom() < 0.64)}
        onMove={(_, viewport) => {
          const root = pane.current;
          const overview = viewport.zoom < 0.64;
          if (root && overview !== root.hasAttribute("data-overview")) root.toggleAttribute("data-overview", overview);
        }}
        onMoveStart={(event) => { if (event && frameRequest) finishFrame?.(); }}
        nodesDraggable
        nodesConnectable
        connectionMode={ConnectionMode.Loose}
        connectionDragThreshold={5}
        connectOnClick={false}
        elementsSelectable
        elevateNodesOnSelect={false}
        deleteKeyCode={["Delete", "Backspace"]}
        edgesReconnectable={false}
      >
        {frameRequest && finishFrame && <FrameDrawing nodes={[...interactiveBoundaryNodes, ...architektNodes]} pane={pane} request={frameRequest} finish={finishFrame} />}
        {nodes.length > 0 && <ZoomTools cancel={finishFrame} />}
        {traffic && <TrafficLegend forward={metric === "forward"} traffic={traffic}/>}
        <FitViewRequest requestId={fitViewRequestId} />
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          bgColor="var(--canvas)"
          color="var(--diagram-grid)"
          className="architekt-diagram__background"
        />
      </ReactFlow>
    </div>
  );
}
