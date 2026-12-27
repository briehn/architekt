import { expect, it } from "vitest";
import { resolveOperationPath } from "../domain/request-operation";
import type { ComponentId, ConnectionId } from "../domain/identifiers";
import { resolveShortLink } from "./resolve-short-link";
import {
  appendLink, exploreStep, nextLinks, pathEmphasis, resetExploration, startExploration, startTemporaryPath,
} from "./request-exploration";
import { restoreArchitectureEditorState, toPersistedArchitectureEditorDocument } from "../persistence/architecture-editor-document";
import demo from "../../docs/demo/url-shortener.architekt.json";
import {
  applyReactFlowNodeChangesToEditorState, changeComponentKindInEditorState, changeConnectionKindInEditorState,
  removeComponentFromEditorState, removeConnectionFromEditorState, renameComponentInEditorState,
  type ArchitectureEditorState,
} from "../diagram/architecture-editor-state";
import {
  createArchitectureEditorHistory, recordArchitectureEditorState, redoArchitectureEditorHistory, undoArchitectureEditorHistory,
} from "../diagram/architecture-editor-history";

function accepted(result: { ok: true; state: ArchitectureEditorState } | { ok: false }) {
  if (!result.ok) throw Error("Invalid fixture edit");
  return result.state;
}

const initial = accepted(restoreArchitectureEditorState(demo));
const resolve = (state: ArchitectureEditorState, path = "hit") => resolveOperationPath(state.graph, resolveShortLink, path);
const cache = "cache" as ComponentId;
const lookup = "links-cache" as ConnectionId;

it.each(["hit", "miss"])("models %s in authored order with a local response and independent reporting", choice => {
  const result = resolve(initial, choice);
  if (!result.ok) throw Error(result.reason);
  const { steps } = result.path;
  expect(steps.map(s => s.link?.id ?? s.at)).toEqual([
    "browser-gateway", "gateway-links", "links-cache", ...(choice === "miss" ? ["links-urls"] : []),
    "links-clicks", "links", "clicks-worker", "worker-reports",
  ]);
  expect(steps.slice(-4).map(s => s.phase)).toEqual(["handoff", "request", "background", "background"]);
  const active = pathEmphasis(result.path, 2);
  expect(active.links.get(lookup)).toBe("current");
  expect(active.components.get("links" as ComponentId)).toBe("current");
  expect(active.components.get("gateway" as ComponentId)).toBe("past");
  expect(active.components.get("worker" as ComponentId)).toBe("upcoming");
  expect(active.links.has("links-urls" as ConnectionId)).toBe(choice === "miss");
  expect([...pathEmphasis(result.path, steps.length - 3).links.values()]).not.toContain("current");
});

it("limits a miss-only deletion to its chosen branch", () => {
  const removed = accepted(removeComponentFromEditorState(initial, "urls" as ComponentId));
  expect(resolve(removed).ok).toBe(true);
  expect(resolve(removed, "miss")).toMatchObject({ ok: false, step: 4 });
});

it("follows IDs after a rename and move without using positions or display names", () => {
  const renamed = accepted(renameComponentInEditorState(initial, cache, "Link Service"));
  const moved = applyReactFlowNodeChangesToEditorState(renamed, [{ type: "position", id: cache, position: { x: 1, y: 2 } }]);
  expect(moved.nodePositions).not.toBe(initial.nodePositions);
  expect(resolve(moved)).toEqual(resolve(initial));
});

it.each([
  ["relationship deletion", removeConnectionFromEditorState(initial, lookup)],
  ["type change", changeConnectionKindInEditorState(initial, lookup, "streaming")],
  ["component deletion", removeComponentFromEditorState(initial, cache)],
  ["role change", changeComponentKindInEditorState(initial, cache, "database")],
] as const)("reconciles %s through Undo and Redo", (_, edit) => {
  const changed = recordArchitectureEditorState(createArchitectureEditorHistory(initial), accepted(edit));
  expect(resolve(changed.present)).toMatchObject({ ok: false, step: 3 });
  const restored = undoArchitectureEditorHistory(changed);
  expect(resolve(restored.present).ok).toBe(true);
  expect(resolve(redoArchitectureEditorHistory(restored).present).ok).toBe(false);
});

it("rejects unknown choices and out-of-bounds steps, resets without an edit", () => {
  const document = toPersistedArchitectureEditorDocument(initial);
  const current = startExploration(resolveShortLink);
  expect(exploreStep(current, "other", 1)).toBe(current);
  expect(exploreStep(current, "hit", -1)).toBe(current);
  expect(exploreStep(current, "hit", 7)).toBe(current);
  expect(resetExploration(exploreStep(current, "miss", 7))).toEqual(current);
  expect(toPersistedArchitectureEditorDocument(initial)).toEqual(document);
});

it("lets the user choose only explicit contiguous links and revalidates each addition", () => {
  const graph = initial.graph;
  const first = startTemporaryPath(graph, "gateway-links" as ConnectionId)!;
  expect(nextLinks(graph, first).map(link => link.id).sort()).toEqual(["links-cache", "links-clicks", "links-urls"]);
  expect(appendLink(graph, first, "clicks-worker")).toBe(first);
  expect(appendLink(graph, first, "unknown")).toBe(first);
  const second = appendLink(graph, first, "links-clicks");
  expect(second.index).toBe(1);
  expect(second.operation.paths[0].steps.every(s => s.phase === "unspecified")).toBe(true);
  const changed = accepted(changeConnectionKindInEditorState(initial, "links-clicks" as ConnectionId, "generic"));
  expect(startTemporaryPath(changed.graph, "links-clicks" as ConnectionId)).toBeNull();
  expect(appendLink(changed.graph, second, "clicks-worker")).toBe(second);
});
