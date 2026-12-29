import type { ArchitectureComponent } from "./architecture-component";
import type { ArchitectureConnection } from "./architecture-connection";
import type { ArchitectureGraph } from "./architecture-graph";
import type { ComponentId } from "./identifiers";

// A response can be an outcome at a component without a reverse traversal.
export type OperationStep = Readonly<{
  title: string;
  explanation: string;
  phase: "request" | "handoff" | "background" | "unspecified";
} & (
  | {
      link: Readonly<ArchitectureConnection>;
      at?: never;
      // A listed interaction occurs once unless the author specifies more.
      times?: number;
      dataAction?: "cache-hit" | "cache-miss" | "read" | "write";
    }
  | { at: ComponentId; link?: never }
)>;

export type OperationPath = Readonly<{
  id: string;
  label: string;
  steps: readonly OperationStep[];
}>;

export type RequestOperation = Readonly<{
  name: string;
  description: string;
  entry: ComponentId;
  roles?: readonly Pick<ArchitectureComponent, "id" | "kind">[];
  paths: readonly OperationPath[];
}>;

export function stepComponents(step: OperationStep): ComponentId[] {
  return step.link ? [step.link.sourceComponentId, step.link.targetComponentId] : [step.at];
}

export type PathResolution =
  | { ok: true; path: OperationPath }
  | { ok: false; reason: string; step?: number };

export function supportsRequestLink(link: ArchitectureConnection) {
  return link.kind === "request-response" || link.kind === "data-access" || link.kind === "async-messaging";
}

// Check only the chosen alternative. Never substitute an edge by name or pair.
export function resolveOperationPath(
  graph: ArchitectureGraph,
  operation: RequestOperation,
  choice: string,
): PathResolution {
  const path = operation.paths.find(candidate => candidate.id === choice);
  if (!path || !choice.trim() || new Set(operation.paths.map(p => p.id)).size !== operation.paths.length) {
    return { ok: false, reason: "This path is unknown or ambiguous." };
  }
  if (!operation.name.trim() || !operation.description.trim() || !path.label.trim() || !path.steps.length) {
    return { ok: false, reason: "This operation has no complete path." };
  }
  const components = new Map(graph.getComponents().map(c => [c.id, c]));
  const links = new Map(graph.getConnections().map(c => [c.id, c]));
  const roles = new Map(operation.roles?.map(c => [c.id, c.kind]));
  const reached = new Set([operation.entry]);
  const background = new Set<ComponentId>();
  for (const [index, step] of path.steps.entries()) {
    const invalid = (reason: string): PathResolution => ({ ok: false, reason, step: index + 1 });
    if (!step.title.trim() || !step.explanation.trim()) return invalid("This step lacks an explanation.");
    const [source, target] = stepComponents(step);
    const thread = step.phase === "background" ? background : reached;
    if (!thread.has(source)) return invalid("The step has no preceding request or handoff here.");
    for (const id of stepComponents(step)) {
      const component = components.get(id);
      if (!component) return invalid(`Component “${id}” was removed.`);
      if (roles.has(id) && roles.get(id) !== component.kind) {
        return invalid(`The type of “${component.name}” has changed.`);
      }
    }
    const expected = step.link;
    if (!expected) {
      if (step.phase === "handoff") return invalid("A handoff needs a messaging link.");
      continue;
    }
    const link = links.get(expected.id);
    if (!link) return invalid(`Connection “${expected.id}” was removed.`);
    if (link.sourceComponentId !== source || link.targetComponentId !== target) {
      return invalid("The connection endpoints or direction changed.");
    }
    if (link.kind !== expected.kind) return invalid("The connection type changed.");
    if (!supportsRequestLink(link)) return invalid("This connection type has no supported request behavior.");
    if (step.phase === "handoff") {
      if (link.kind !== "async-messaging") return invalid("A handoff needs a messaging link.");
      background.add(target);
    } else {
      if (step.phase === "request" && link.kind === "async-messaging") {
        return invalid("A messaging link cannot represent a synchronous request.");
      }
      thread.add(target);
    }
  }
  return { ok: true, path };
}
