"use client";

import { useLayoutEffect, type RefObject } from "react";
import { getViewportForBounds, getNodesBounds, useReactFlow, type Node } from "@xyflow/react";
import type { ArchitectureEditorState } from "./architecture-editor-state";

export type FrameRequest = Pick<ArchitectureEditorState, "graph" | "nodePositions" | "designContext"> & {
  ids?: readonly string[];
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
      void flow.setViewport(getViewportForBounds(bounds, width, height, 0.01, request.ids ? 1.4 : 1.5, 0.18));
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
