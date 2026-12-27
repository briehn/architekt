"use client";

import { useLayoutEffect, type RefObject } from "react";
import { getViewportForBounds, getNodesBounds, useReactFlow, type Node } from "@xyflow/react";
import type { ArchitectureEditorState } from "./architecture-editor-state";

export type FrameRequest = Pick<ArchitectureEditorState, "graph" | "nodePositions" | "designContext"> & {
  ids?: readonly string[];
  reveal?: boolean;
};

export function frameIsCurrent(request: FrameRequest, state: ArchitectureEditorState) {
  return request.graph === state.graph && request.nodePositions === state.nodePositions &&
    request.designContext === state.designContext;
}

// Explicit commands use the current pane, even before React Flow's observer
// has published a resize. Mount/import/layout keep their separate fit path.
export function FrameDrawing({
  request, pane, finish, nodes,
}: {
  request: FrameRequest;
  nodes: readonly Node[];
  pane: RefObject<HTMLDivElement | null>;
  finish(): void;
}) {
  const flow = useReactFlow();
  useLayoutEffect(() => {
    const root = pane.current;
    if (!root || !flow.viewportInitialized) return;
    const targets = nodes.filter(node => !request.ids || request.ids.includes(node.id));
    if (!targets.length || (request.ids && targets.length !== request.ids.length)) return;
    const rendered = new Map([...root.querySelectorAll<HTMLElement>(".react-flow__node[data-id]")]
      .map(element => [element.dataset.id, element]));
    let active = true;
    function frame() {
      if (!root || !active) return;
      const { width, height } = root.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      const measured = targets.map(node => {
        const element = rendered.get(node.id);
        return { ...node, measured: { width: element?.offsetWidth, height: element?.offsetHeight } };
      });
      if (measured.some(node => !node.measured.width || !node.measured.height)) return;
      const bounds = getNodesBounds(measured);
      if (!(bounds.width > 0 && bounds.height > 0)) return;
      active = false;
      // Stepping preserves a readable view. Reframe clipped or tiny
      // endpoints, reserving room for the canvas controls on small panes.
      const { x, y, zoom } = flow.getViewport();
      const available = request.reveal ? Math.max(1, height - 48) : height;
      const visible = zoom >= 0.55 && x + bounds.x * zoom >= 8 && y + bounds.y * zoom >= 8 &&
        x + (bounds.x + bounds.width) * zoom <= width - 8 &&
        y + (bounds.y + bounds.height) * zoom <= available - 8;
      if (!request.reveal || !visible) {
        void flow.setViewport(getViewportForBounds(bounds, width, available, 0.01, request.ids ? 1.4 : 1.5, 0.18));
      }
      finish();
    }
    frame();
    const observer = new ResizeObserver(frame);
    if (active) {
      observer.observe(root);
      rendered.forEach(element => observer.observe(element));
    }
    return () => { active = false; observer.disconnect(); };
  }, [flow, nodes, pane, request, finish]);
  return null;
}
