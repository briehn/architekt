import type { ArchitectureConnection } from "../domain/architecture-connection";
import type { ArchitectureGraph } from "../domain/architecture-graph";
import type { ComponentId, ConnectionId } from "../domain/identifiers";
import {
  resolveOperationPath, stepComponents, supportsRequestLink,
  type OperationPath, type OperationStep, type RequestOperation,
} from "../domain/request-operation";
import { getConnectionKindLabel } from "./architecture-kind-labels";

export type Exploration = Readonly<{
  operation: RequestOperation;
  choice: string;
  index: number;
  temporary: boolean;
}>;

export function startExploration(operation: RequestOperation): Exploration {
  return { operation, choice: operation.paths[0]?.id ?? "", index: 0, temporary: false };
}

export function exploreStep(current: Exploration, choice: string, index: number): Exploration {
  const path = current.operation.paths.find(p => p.id === choice);
  if (!path || !Number.isInteger(index) || !path.steps[index]) return current;
  if (choice === current.choice && index === current.index) return current;
  return { ...current, choice, index };
}

export function resetExploration(current: Exploration) {
  return exploreStep(current, current.operation.paths[0].id, 0);
}

// A temporary sequence expresses the user's order only. No scheduling,
// response, branching or read/write semantics are inferred from the links.
export const MAX_PATH_LINKS = 12;

function chosenLink(link: ArchitectureConnection): OperationStep {
  return {
    link: { ...link }, phase: "unspecified", title: getConnectionKindLabel(link.kind),
    explanation: link.kind === "async-messaging"
      ? "A message can be handled separately. Delivery and timing are unknown."
      : link.kind === "data-access"
        ? "The source accesses data. This link does not say whether it reads or writes."
        : "The source expects a response. The return route and outcome are unknown.",
  };
}

export function startTemporaryPath(graph: ArchitectureGraph, id: ConnectionId): Exploration | null {
  const link = graph.getConnections().find(c => c.id === id);
  if (!link || !supportsRequestLink(link)) return null;
  const operation: RequestOperation = {
    name: "Temporary path", entry: link.sourceComponentId,
    description: "You choose the order. Timing and outcomes are unknown. This path is discarded on exit or reload.",
    paths: [{ id: "custom", label: "Your sequence", steps: [chosenLink(link)] }],
  };
  return { ...startExploration(operation), temporary: true };
}

export function nextLinks(graph: ArchitectureGraph, current: Exploration): ArchitectureConnection[] {
  if (!current.temporary) return [];
  const resolved = resolveOperationPath(graph, current.operation, current.choice);
  if (!resolved.ok || resolved.path.steps.length >= MAX_PATH_LINKS) return [];
  const steps = resolved.path.steps;
  const last = steps.at(-1)?.link;
  const used = new Set(steps.map(s => s.link?.id));
  return graph.getConnections().filter(link => link.sourceComponentId === last?.targetComponentId &&
    !used.has(link.id) && supportsRequestLink(link));
}

export function appendLink(graph: ArchitectureGraph, current: Exploration, id: string): Exploration {
  const link = nextLinks(graph, current).find(candidate => candidate.id === id);
  if (!link) return current;
  const path = current.operation.paths[0];
  const steps = [...path.steps, chosenLink(link)];
  return { ...current, index: steps.length - 1, operation: { ...current.operation, paths: [{ ...path, steps }] } };
}

type Emphasis = "current" | "past" | "upcoming";
export function pathEmphasis(path: OperationPath, index: number) {
  const components = new Map<ComponentId, Emphasis>();
  const links = new Map<ConnectionId, Emphasis>();
  // Work backwards so earlier visits win over future ones, then promote
  // the active step even when the same service appears several times.
  function mark(step: OperationStep, state: Emphasis) {
    for (const id of stepComponents(step)) components.set(id, state);
    if (step.link) links.set(step.link.id, state);
  }
  for (let i = path.steps.length - 1; i >= 0; i--) {
    mark(path.steps[i], i < index ? "past" : "upcoming");
  }
  mark(path.steps[index], "current");
  return { components, links, phase: path.steps[index].phase };
}

export type PathEmphasis = ReturnType<typeof pathEmphasis>;
