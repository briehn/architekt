"use client";

import {
  type FormEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Connection, NodeChange } from "@xyflow/react";
import { ChartNoAxesCombined, ClipboardList, FileText, LayoutGrid, ListTree, Maximize2, PanelsTopLeft, PanelRightClose, Redo2, Sparkles, Undo2, X } from "lucide-react";

import { BookOpen, Route } from "lucide-react";
import { resolveOperationPath, stepComponents, supportsRequestLink } from "../domain/request-operation";
import { pathEmphasis, startExploration, startTemporaryPath, type Exploration } from "../application/request-exploration";
import { resolveShortLink } from "../application/resolve-short-link";
import { PathAction, RequestMenu, RequestPanel } from "./request-panel";
import { calculateWorkload } from "../domain/workload";
import { newDraft, workloadInputs, type WorkloadDraft } from "./workload-draft";
import { WorkloadPanel } from "./workload-panel";
import { WorkloadInspection } from "./workload-results";
import { Brand, GettingStarted, Lesson, loadPracticeDocument, practiceChanged } from "./practice";
import { ComponentMark } from "./component-mark";
import { Inspector } from "./object-inspector";
import { getConnectionKindLabel } from "../application/architecture-kind-labels";
import { frameIsCurrent, type FrameRequest } from "./frame-drawing";
import { areDesignContextsEqual } from "../application/design-context";

import {
  ARCHITECTURE_COMPONENT_KINDS,
  isArchitectureComponentKind,
  type ArchitectureComponent,
  type ArchitectureComponentKind,
} from "../domain/architecture-component";
import {
  ARCHITECTURE_CONNECTION_KINDS,
  isArchitectureConnectionKind,
  type ArchitectureConnection,
  type ArchitectureConnectionKind,
} from "../domain/architecture-connection";
import {
  type AddComponentRejection,
  type AddConnectionRejection,
  ArchitectureGraph,
} from "../domain/architecture-graph";
import type { BoundaryId, ComponentId, ConnectionId } from "../domain/identifiers";
import {
  clearLocalArchitectureEditorState,
  loadLocalArchitectureEditorState,
  saveLocalArchitectureEditorState,
  type ClearLocalArchitectureEditorStateResult,
  type SaveLocalArchitectureEditorStateResult,
  type StorageLike,
} from "../persistence/local-architecture-editor-storage";
import {
  addConnectionToEditorState,
  applyReactFlowNodeChangesToEditorState,
  autoLayoutArchitectureEditorState,
  changeComponentKindInEditorState,
  changeConnectionKindInEditorState,
  createEmptyArchitectureEditorState,
  createFreshArchitectureEditorState,
  type ArchitectureEditorState,
  renameComponentInEditorState,
  removeComponentFromEditorState,
  removeConnectionFromEditorState,
  removeBoundaryFromEditorState,
  projectKnownNodeSizes,
} from "./architecture-editor-state";
import { BoundaryCreationForm, BoundaryDetails, BoundaryMembershipSelect, getBoundaryDisplayName } from "./boundary-workbench";
import {
  canEditBoundaries,
  getEligibleBoundaryCreationMembers,
  recordBoundaryCreation,
  recordBoundaryDeletion,
  recordBoundaryMembershipChange,
  recordBoundaryRename,
  type BoundaryEditResult,
} from "./boundary-workbench-actions";
import {
  COMPONENT_CREATION_KIND_ORDER,
  recordGeneratedComponentCreation,
} from "./component-creation";
import {
  canRedoArchitectureEditorHistory,
  canUndoArchitectureEditorHistory,
  commitArchitectureEditorHistoryTransaction,
  createArchitectureEditorHistory,
  recordArchitectureEditorState,
  redoArchitectureEditorHistory,
  replaceArchitectureEditorStateWithoutHistory,
  type ArchitectureEditorHistory,
  undoArchitectureEditorHistory,
} from "./architecture-editor-history";
import {
  getArchitectureEditorHistoryNavigationAction,
  type ArchitectureEditorHistoryNavigationAction,
} from "./architecture-editor-keyboard-shortcuts";
import {
  toArchitectureConnection,
  toArchitectureConnectionFromIntent,
  toReactFlowDiagram,
  withReactFlowNodeMeasurements,
} from "./react-flow-adapter";
import type { CanvasRenamePresentation } from "./architekt-node";
import type { DiagramAnchorSide } from "./adaptive-anchor-geometry";
import { getComponentKindPresentation } from "./component-kind-presentation";
import { getConnectionKindPresentation } from "./connection-kind-presentation";
import {
  activatePointerConnectionAnchor,
  clearDeletedPointerConnectionSource,
  shouldCancelPendingPointerConnectionOnEscape,
  type PendingPointerConnectionSource,
} from "./pointer-connection-controller";
import {
  StaticDiagram,
  type CanvasNodeFocusRequest,
} from "./static-diagram";
import {
  ArchitectureGenerationReviewController,
  type ArchitectureGenerationReviewState,
} from "./architecture-generation-review";
import { applyArchitectureProposal } from "./apply-architecture-proposal";
import { ArchitectureGenerationPanel } from "./architecture-generation-panel";
import { ArchitectureVoiceController, type ArchitectureVoiceState } from "./architecture-voice-controller";
import { ArchitectureAnalysisPanel } from "./architecture-analysis-panel";
import { ArchitectureReviewController, type ArchitectureReviewViewState } from "./architecture-review-controller";
import { ArchitectureReviewPanel } from "./architecture-review-panel";
import { ArchitectureAiAccessPanel, useArchitectureAiAccess } from "./architecture-ai-access";
import { getArchitectureReviewSnapshotKey, prepareArchitectureReviewSnapshot } from "../application/architecture-review/review-snapshot";
import { exportPortableArchitectureDocument } from "../persistence/portable-architecture-document";
import { exportArchitectureMarkdown } from "../application/architecture-markdown-export";
import { downloadArchitectureFile } from "./download-architecture-file";
import { captureDiagramPng, PngCaptureError } from "./capture-diagram-png";
import { portableExportFilename } from "../application/portable-export-filename";
import { applyPortableDocument } from "./apply-portable-document";
import { PortableDocumentImportPanel } from "./portable-document-import-panel";
import { replaceDesignContextInEditorState } from "./design-context-editor-state";
import { createDesignBriefSession, DesignBriefPanel, getDesignBriefTitle, isDesignBriefDirty, isDesignBriefStale, reconcileDesignBriefSession, updateDesignBriefField, type DesignBriefSession } from "./design-brief-workbench";
import { toBoundaryFlowNodes } from "./boundary-renderer";
import {
  captureBoundaryMovement,
  moveBoundaryBy,
  translateBoundaryMembers,
  type BoundaryMovementStart,
} from "./boundary-movement";
import type { DiagramPosition } from "./diagram-layout";
import {
  savePendingArchitectureEditorState,
  type PersistedEditorStateBaseline,
} from "./architecture-editor-save";

function componentId(value: string): ComponentId {
  return value as ComponentId;
}

function connectionId(value: string): ConnectionId {
  return value as ConnectionId;
}

function createComponentId(): ComponentId {
  return crypto.randomUUID() as ComponentId;
}

function createConnectionId(): ConnectionId {
  return crypto.randomUUID() as ConnectionId;
}

function createBoundaryId(): BoundaryId {
  return crypto.randomUUID() as BoundaryId;
}

function getAddConnectionErrorMessage(
  error: AddConnectionRejection,
): string {
  switch (error.type) {
    case "source-and-target-component-ids-are-the-same":
      return "A component cannot connect to itself.";
    case "connection-already-exists":
      return "That connection already exists.";
    case "source-component-id-does-not-exist":
    case "target-component-id-does-not-exist":
      return "A connected component no longer exists.";
    case "connection-id-already-exists":
      return "That connection could not be created. Try again.";
  }
}

export function getPendingPointerConnectionStatus(sourceName: string): string {
  return `Connecting from ${sourceName}. Choose a destination.`;
}

export function getPointerConnectionSuccessAnnouncement(
  sourceName: string,
  targetName: string,
): string {
  return `Connected ${sourceName} to ${targetName}.`;
}

function createExampleArchitectureGraph(): ArchitectureGraph {
  const graph = ArchitectureGraph.empty();
  const api: ArchitectureComponent = {
    id: componentId("api"),
    name: "API",
    kind: "service",
  };
  const database: ArchitectureComponent = {
    id: componentId("database"),
    name: "Database",
    kind: "database",
  };
  const apiToDatabase: ArchitectureConnection = {
    id: connectionId("api-to-database"),
    sourceComponentId: api.id,
    targetComponentId: database.id,
    kind: "data-access",
  };

  const apiResult = graph.addComponent(api);
  if (!apiResult.ok) return graph;

  const databaseResult = apiResult.graph.addComponent(database);
  if (!databaseResult.ok) return graph;

  const connectionResult = databaseResult.graph.addConnection(apiToDatabase);
  return connectionResult.ok ? connectionResult.graph : graph;
}

// This module-level value remains stable when position state causes a re-render.
const exampleArchitectureGraph = createExampleArchitectureGraph();

export function createExampleArchitectureEditorState(): ArchitectureEditorState {
  return createFreshArchitectureEditorState(exampleArchitectureGraph);
}

export function createFreshExampleArchitectureEditorHistory(): ArchitectureEditorHistory {
  return createArchitectureEditorHistory(
    createExampleArchitectureEditorState(),
  );
}

type EditableArchitectureEditorViewState = {
  readonly history: ArchitectureEditorHistory;
  readonly connectionRejection: AddConnectionRejection | null;
  readonly announcement?: string;
  readonly componentCreationRejection?: AddComponentRejection | null;
  readonly autoLayoutFailure?: boolean;
  readonly fitViewRequestId?: number;
};

type ArchitectureEditorSaveFailure = Extract<
  SaveLocalArchitectureEditorStateResult,
  { readonly ok: false }
>["error"];

type ArchitectureEditorResetFailure = Extract<
  ClearLocalArchitectureEditorStateResult,
  { readonly ok: false }
>["error"];

type WorkspaceState =
  | { readonly status: "loading" }
  | (EditableArchitectureEditorViewState & {
      readonly status: "ready";
      readonly saveFailure: ArchitectureEditorSaveFailure | null;
    })
  | (EditableArchitectureEditorViewState & {
      readonly status: "recovery-required";
      readonly reason:
        | "saved-state-invalid"
        | "unsupported-schema-version";
      readonly resetFailure: ArchitectureEditorResetFailure | null;
    })
  | (EditableArchitectureEditorViewState & {
      readonly status: "memory-only";
    });

type ArchitectureEditorViewState = WorkspaceState | (EditableArchitectureEditorViewState & {
  readonly status: "practice";
  readonly original: ArchitectureEditorState;
  readonly workspace: Exclude<WorkspaceState, { status: "loading" }>;
});

type UtilityDockView = "requests" | "inspect" | "examples" | "structure" | "analysis" | "review" | "ai" | "design-brief" | "document-import" | "boundary-create" | "boundary-details" | null;

export type RenameDraft = Readonly<{
  componentId: ComponentId;
  name: string;
  validationMessage: string | null;
}>;

export type RenameOrigin = "list" | "canvas";

export type RenameSession = Readonly<{
  draft: RenameDraft;
  origin: RenameOrigin;
}>;

const AUTOSAVE_DELAY_MILLISECONDS = 300;

export function createRenameDraft(
  componentId: ComponentId,
  name: string,
): RenameDraft {
  return { componentId, name, validationMessage: null };
}

export function updateRenameDraftName(
  draft: RenameDraft,
  name: string,
): RenameDraft {
  return { ...draft, name, validationMessage: null };
}

export function createRenameSession(
  componentId: ComponentId,
  name: string,
  origin: RenameOrigin,
): RenameSession {
  return { draft: createRenameDraft(componentId, name), origin };
}

export function getRenameDraftValidationMessage(
  draft: RenameDraft,
): string | null {
  return draft.validationMessage ??
    (draft.name.trim().length === 0 ? "Enter a component name." : null);
}

export function getArchitectureComponentKindFromSelectValue(
  rawKind: unknown,
): ArchitectureComponentKind | null {
  return isArchitectureComponentKind(rawKind) ? rawKind : null;
}

export function getArchitectureConnectionKindFromSelectValue(
  rawKind: unknown,
): ArchitectureConnectionKind | null {
  return isArchitectureConnectionKind(rawKind) ? rawKind : null;
}

function ComponentKindOptions() {
  return ARCHITECTURE_COMPONENT_KINDS.map((kind) => (
    <option key={kind} value={kind}>
      {getComponentKindPresentation(kind).label}
    </option>
  ));
}

function ConnectionKindOptions() {
  return ARCHITECTURE_CONNECTION_KINDS.map((kind) => (
    <option key={kind} value={kind}>
      {getConnectionKindPresentation(kind).accessibleLabel}
    </option>
  ));
}

type ComponentTypePickerProps = Readonly<{
  onAddComponent(kind: ArchitectureComponentKind): void;
}>;

export function ComponentTypePicker({
  onAddComponent,
}: ComponentTypePickerProps) {
  return (
    <div aria-label="Add component" className="workbench-component-picker flex flex-col gap-0.5" role="group">
      {COMPONENT_CREATION_KIND_ORDER.map((kind) => {
        const presentation = getComponentKindPresentation(kind);

        return (
          <button
            aria-label={`Add ${presentation.generatedName} component`}
            className="flex min-h-10 min-w-0 items-center gap-3 rounded-sm px-2.5 text-left text-sm text-text-primary transition-colors hover:bg-chrome-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            key={kind}
            onClick={() => onAddComponent(kind)}
            type="button"
          >
            <ComponentMark kind={kind} size={25} />
            <span className="truncate">{presentation.label}</span>
          </button>
        );
      })}
    </div>
  );
}

type ComponentListKindSelectProps = Readonly<{
  accessibleName: string;
  value: ArchitectureComponentKind;
  onKindChange(kind: ArchitectureComponentKind): void;
}>;

export function ComponentListKindSelect({
  accessibleName,
  value,
  onKindChange,
}: ComponentListKindSelectProps) {
  return (
    <select
      aria-label={accessibleName}
      className="h-8 min-w-0 flex-1 rounded-sm border border-border bg-surface px-2 pr-7 text-xs text-text-primary outline-none transition-colors hover:border-text-muted focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-focus-ring"
      onChange={(event) => {
        const kind = getArchitectureComponentKindFromSelectValue(
          event.target.value,
        );

        if (kind !== null) {
          onKindChange(kind);
        }
      }}
      value={value}
    >
      <ComponentKindOptions />
    </select>
  );
}

export function getComponentListKindSelectAccessibleName(
  component: Pick<ArchitectureComponent, "id" | "name">,
  hasDuplicateName: boolean,
): string {
  const componentName = hasDuplicateName
    ? `${component.name} (${component.id})`
    : component.name;

  return `Change type for ${componentName}`;
}

export function recordComponentKindChangeFromList(
  history: ArchitectureEditorHistory,
  componentId: ComponentId,
  kind: ArchitectureComponentKind,
): ArchitectureEditorHistory {
  const result = changeComponentKindInEditorState(
    history.present,
    componentId,
    kind,
  );

  return result.ok
    ? recordArchitectureEditorState(history, result.state)
    : history;
}

export type RecordAutoLayoutFromEditorActionResult =
  | {
      readonly ok: true;
      readonly changed: boolean;
      readonly history: ArchitectureEditorHistory;
    }
  | { readonly ok: false; readonly error: { type: "layout-failed" } };

export function canAutoLayoutFromEditorAction(
  editorState: ArchitectureEditorState,
  nodeDragIsActive: boolean,
  inlineRenameIsActive: boolean,
): boolean {
  return (
    editorState.graph.getComponents().length > 0 &&
    !nodeDragIsActive &&
    !inlineRenameIsActive
  );
}

export function recordAutoLayoutFromEditorAction(
  history: ArchitectureEditorHistory,
): RecordAutoLayoutFromEditorActionResult {
  const result = autoLayoutArchitectureEditorState(history.present);

  if (!result.ok) {
    return result;
  }

  const nextHistory = recordArchitectureEditorState(history, result.state);

  return {
    ok: true,
    changed: nextHistory !== history,
    history: nextHistory,
  };
}

export function getAutoLayoutAnnouncement(changed: boolean): string {
  return changed
    ? "Diagram arranged. Undo is available."
    : "Diagram is already arranged.";
}

export const AUTO_LAYOUT_FAILURE_MESSAGE =
  "Could not arrange the diagram. Try again.";


export function getNextAutoLayoutFitRequestId(
  currentRequestId: number,
  layoutChanged: boolean,
): number {
  return layoutChanged ? currentRequestId + 1 : currentRequestId;
}
type AutoLayoutButtonProps = Readonly<{
  disabled: boolean;
  onAutoLayout(): void;
}>;

export function AutoLayoutButton({
  disabled,
  onAutoLayout,
}: AutoLayoutButtonProps) {
  return (
    <button
      aria-label="Auto-layout"
      title="Auto-layout"
      className="workbench-command"
      disabled={disabled}
      onClick={onAutoLayout}
      type="button"
    >
      <LayoutGrid aria-hidden="true" className="size-4 shrink-0" />
      <span>Auto-layout</span>
    </button>
  );
}

type ConnectionListKindSelectProps = Readonly<{
  accessibleName: string;
  value: ArchitectureConnectionKind;
  onKindChange(kind: ArchitectureConnectionKind): void;
}>;

export function ConnectionListKindSelect({
  accessibleName,
  value,
  onKindChange,
}: ConnectionListKindSelectProps) {
  return (
    <select
      aria-label={accessibleName}
      className="h-8 min-w-0 flex-1 rounded-sm border border-border bg-surface px-2 pr-7 text-xs text-text-primary outline-none transition-colors hover:border-text-muted focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-focus-ring"
      onChange={(event) => {
        const kind = getArchitectureConnectionKindFromSelectValue(
          event.target.value,
        );

        if (kind !== null) {
          onKindChange(kind);
        }
      }}
      value={value}
    >
      <ConnectionKindOptions />
    </select>
  );
}

export function getConnectionListKindSelectAccessibleName(
  connection: Pick<
    ArchitectureConnection,
    "sourceComponentId" | "targetComponentId"
  >,
  sourceName: string,
  targetName: string,
  hasAmbiguousEndpointNames: boolean,
): string {
  const source = hasAmbiguousEndpointNames
    ? `${sourceName} (${connection.sourceComponentId})`
    : sourceName;
  const target = hasAmbiguousEndpointNames
    ? `${targetName} (${connection.targetComponentId})`
    : targetName;

  return `Change connection type from ${source} to ${target}`;
}

export function recordConnectionKindChangeFromList(
  history: ArchitectureEditorHistory,
  connectionId: ConnectionId,
  kind: ArchitectureConnectionKind,
): ArchitectureEditorHistory {
  const result = changeConnectionKindInEditorState(
    history.present,
    connectionId,
    kind,
  );

  return result.ok
    ? recordArchitectureEditorState(history, result.state)
    : history;
}

export function recordSelectedComponentDeletion(
  history: ArchitectureEditorHistory,
  componentIds: readonly ComponentId[],
): ArchitectureEditorHistory {
  let nextState = history.present;

  for (const componentId of new Set(componentIds)) {
    const result = removeComponentFromEditorState(nextState, componentId);
    if (result.ok) {
      nextState = result.state;
    }
  }

  return recordArchitectureEditorState(history, nextState);
}

export function applyCanvasNodeSelectionChanges(
  currentSelection: ReadonlySet<ComponentId>,
  changes: readonly NodeChange[],
): ReadonlySet<ComponentId> {
  let nextSelection: Set<ComponentId> | null = null;

  for (const change of changes) {
    if (change.type !== "select") continue;
    nextSelection ??= new Set(currentSelection);
    if (change.selected) {
      nextSelection.add(change.id as ComponentId);
    } else {
      nextSelection.delete(change.id as ComponentId);
    }
  }

  return nextSelection ?? currentSelection;
}

export function canDeleteSelectedCanvasComponents(
  renameActive: boolean,
  dragActive: boolean,
  focusedEditable: boolean,
): boolean {
  return !renameActive && !dragActive && !focusedEditable;
}

function persistedEditorStateBaseline(
  editorState: ArchitectureEditorState,
): PersistedEditorStateBaseline {
  return {
    graph: editorState.graph,
    nodePositions: editorState.nodePositions,
    designContext: editorState.designContext,
  };
}

function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }

  return (
    target.closest("input, textarea, select") !== null ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function ArchitectureEditor() {
  const [firstVisit, setFirstVisit] = useState(false);
  const [answer, setAnswer] = useState<"wait" | "queue" | null>(null);
  const examplesToggleRef = useRef<HTMLButtonElement | null>(null);
  const [viewState, setViewState] = useState<ArchitectureEditorViewState>({
    status: "loading",
  });
  const [renameSession, setRenameSession] =
    useState<RenameSession | null>(null);
  const [canvasNodeFocusRequest, setCanvasNodeFocusRequest] =
    useState<CanvasNodeFocusRequest | null>(null);
  const [frameRequest, setFrameRequest] = useState<FrameRequest | null>(null);
  const finishFrame = useCallback(() => setFrameRequest(null), []);
  const [nodeDragIsActive, setNodeDragIsActive] = useState(false);
  const [pendingPointerConnectionSource, setPendingPointerConnectionSource] =
    useState<PendingPointerConnectionSource | null>(null);
  const [selectedCanvasComponentIds, setSelectedCanvasComponentIds] =
    useState<ReadonlySet<ComponentId>>(() => new Set());
  const [selectedBoundaryId, setSelectedBoundaryId] = useState<BoundaryId | null>(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState<ConnectionId | null>(null);
  const [query, setQuery] = useState("");
  const [exploration, setExploration] = useState<Exploration | null>(null);
  const [workload, setWorkload] = useState<WorkloadDraft | null>(null);
  const [inspectingTraffic, setInspectingTraffic] = useState(false);
  // All replacement/exit paths clear exploration. Extending a temporary
  // path also creates a new operation, even if it shares some link IDs.
  if (workload && exploration?.operation !== workload.operation) setWorkload(null);
  const requestsToggleRef = useRef<HTMLButtonElement | null>(null);
  // Imports may reuse every ID. Remember replacement transitions weakly
  // so Undo/Redo cannot bind a new temporary path to the old document.
  const replacements = useRef(new WeakMap<ArchitectureGraph, WeakSet<ArchitectureGraph>>());
  const [dockView, setDockView] = useState<UtilityDockView>(null);
  const aiAccess = useArchitectureAiAccess();
  const [designBriefSession, setDesignBriefSession] = useState<DesignBriefSession | null>(null);
  const [portableActionError, setPortableActionError] = useState<string | null>(null);
  const [pngPreparing, setPngPreparing] = useState(false);
  const pngExportInFlightRef = useRef(false);
  const pngExportAbortRef = useRef<AbortController | null>(null);
  const pngExportButtonRef = useRef<HTMLButtonElement | null>(null);
  const pngRestoreFocusRef = useRef(false);
  const diagramCaptureRootRef = useRef<HTMLDivElement | null>(null);
  const [boundaryCreationPrefill, setBoundaryCreationPrefill] = useState<readonly ComponentId[]>([]);
  const [boundaryCreationSession, setBoundaryCreationSession] = useState(0);
  const [creationLibraryIsOpen, setCreationLibraryIsOpen] = useState(false);
  const [generationReview, setGenerationReview] = useState<ArchitectureGenerationReviewState>({ status: "idle", prompt: "" });
  const [architectureReview, setArchitectureReview] = useState<ArchitectureReviewViewState>({ status: "idle", completed: null });
  const [reviewBriefBlockMessage, setReviewBriefBlockMessage] = useState(false);
  const reviewControllerRef = useRef<ArchitectureReviewController | null>(null);
  const generationControllerRef = useRef<ArchitectureGenerationReviewController | null>(null);
  const [voiceState, setVoiceState] = useState<ArchitectureVoiceState>({ status: "idle" });
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceExitMessage, setVoiceExitMessage] = useState<string | null>(null);
  const voiceControllerRef = useRef<ArchitectureVoiceController | null>(null);
  const generationToggleRef = useRef<HTMLButtonElement | null>(null);
  const designBriefToggleRef = useRef<HTMLButtonElement | null>(null);
  const structureToggleRef = useRef<HTMLButtonElement | null>(null);
  const analysisToggleRef = useRef<HTMLButtonElement | null>(null);
  const reviewToggleRef = useRef<HTMLButtonElement | null>(null);
  const creationToggleRef = useRef<HTMLButtonElement | null>(null);
  const dockCloseRef = useRef<HTMLButtonElement | null>(null);
  const creationCloseRef = useRef<HTMLButtonElement | null>(null);
  const storageRef = useRef<StorageLike | null>(null);
  const autosaveBaselineRef = useRef<PersistedEditorStateBaseline | null>(null);
  const latestEditorStateRef = useRef<ArchitectureEditorState | null>(null);
  const dragStartHistoryRef = useRef<ArchitectureEditorHistory | null>(null);
  const boundaryDragRef = useRef<Readonly<{
    start: BoundaryMovementStart;
    rendererStart: DiagramPosition;
  }> | null>(null);
  const latestViewStateRef = useRef<ArchitectureEditorViewState>(viewState);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const nameControlRefs = useRef(
    new Map<ComponentId, HTMLButtonElement>(),
  );
  const nameControlToFocusRef = useRef<ComponentId | null>(null);

  useEffect(() => () => {
    pngExportAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (pngPreparing || !pngRestoreFocusRef.current) return;
    pngRestoreFocusRef.current = false;
    const button = pngExportButtonRef.current;
    if (document.activeElement === document.body && button?.isConnected && !button.disabled) button.focus();
  }, [pngPreparing]);

  useEffect(() => {
    const controller = new ArchitectureGenerationReviewController(setGenerationReview);
    generationControllerRef.current = controller;
    return () => {
      controller.dispose();
      generationControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const controller = new ArchitectureReviewController(setArchitectureReview, () => {
      const latest = latestEditorStateRef.current;
      if (!latest) return null;
      const prepared = prepareArchitectureReviewSnapshot(latest.graph, latest.designContext);
      return prepared.ok ? getArchitectureReviewSnapshotKey(prepared.snapshot) : null;
    });
    reviewControllerRef.current = controller;
    return () => { controller.dispose(); reviewControllerRef.current = null; };
  }, []);

  useEffect(() => {
    const controller = new ArchitectureVoiceController(setVoiceState, (transcript) => generationControllerRef.current?.setPrompt(transcript));
    voiceControllerRef.current = controller;
    setVoiceSupported(controller.supported());
    return () => {
      controller.dispose();
      voiceControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (aiAccess.status === "enabled" || aiAccess.status === "checking") return;
    const voice = voiceControllerRef.current?.getState();
    if (voice?.status === "recording" || voice?.status === "requesting-permission" || voice?.status === "transcribing") voiceControllerRef.current?.cancel();
  }, [aiAccess.status]);

  const inspectedId = dockView === "inspect" ? selectedConnectionId
    ? "connection-" + selectedConnectionId : "component-" + [...selectedCanvasComponentIds][0]
    : dockView === "boundary-details" ? selectedBoundaryId : null;
  useLayoutEffect(() => {
    if (dockView) dockCloseRef.current?.focus({ preventScroll: true });
  }, [dockView, inspectedId]);

  useLayoutEffect(() => {
    if (creationLibraryIsOpen) creationCloseRef.current?.focus({ preventScroll: true });
  }, [creationLibraryIsOpen]);

  useEffect(() => {
    if (!creationLibraryIsOpen || !dockView) return;
    const narrow = window.matchMedia("(max-width: 1023px)");
    function keepOneSheet(event: MediaQueryListEvent) {
      if (!event.matches) return;
      if (document.activeElement?.closest(".workbench-library")) {
        dockCloseRef.current?.focus({ preventScroll: true });
      }
      setCreationLibraryIsOpen(false);
    }
    narrow.addEventListener("change", keepOneSheet);
    return () => narrow.removeEventListener("change", keepOneSheet);
  }, [creationLibraryIsOpen, dockView]);

  const guardVoiceDockExit = useCallback(() => {
    if (dockView !== "ai") return true;
    const voice = voiceControllerRef.current?.getState();
    if (voice?.status === "recording") {
      setVoiceExitMessage("Stop or Cancel recording first.");
      document.getElementById("voice-stop-recording")?.focus();
      return false;
    }
    if (voice?.status === "requesting-permission") voiceControllerRef.current?.cancel();
    setVoiceExitMessage(null);
    return true;
  }, [dockView]);

  const renameDraft = renameSession?.draft ?? null;
  const activeRenameComponentId = renameDraft?.componentId ?? null;

  const closeRename = useCallback(
    (
      componentId: ComponentId | null,
      focusBehavior: "restore" | "preserve-current" = "restore",
    ) => {
      if (focusBehavior === "restore") {
        if (renameSession?.origin === "canvas" && componentId !== null) {
          setCanvasNodeFocusRequest((currentRequest) => ({
            componentId,
            requestId: (currentRequest?.requestId ?? 0) + 1,
          }));
        } else if (renameSession?.origin === "list") {
          nameControlToFocusRef.current = componentId;
        }
      } else {
        nameControlToFocusRef.current = null;
      }

      setRenameSession(null);
    },
    [renameSession],
  );

  useEffect(() => {
    if (renameSession?.origin === "list" && activeRenameComponentId !== null) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
      return;
    }

    if (renameSession !== null) {
      return;
    }

    const componentId = nameControlToFocusRef.current;
    if (componentId !== null) {
      nameControlRefs.current.get(componentId)?.focus();
      nameControlToFocusRef.current = null;
    }
  }, [activeRenameComponentId, renameSession]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;

      let storage: Storage;

      try {
        storage = window.localStorage;
      } catch {
        storageRef.current = null;
        autosaveBaselineRef.current = null;
        setViewState({
          status: "memory-only",
          history: createFreshExampleArchitectureEditorHistory(),
          connectionRejection: null,
        });
        return;
      }

      storageRef.current = storage;
      const loadResult = loadLocalArchitectureEditorState(storage);

      if (loadResult.status === "loaded") {
        autosaveBaselineRef.current = persistedEditorStateBaseline(
          loadResult.state,
        );
        setViewState({
          status: "ready",
          history: createArchitectureEditorHistory(loadResult.state),
          connectionRejection: null,
          saveFailure: null,
        });
        return;
      }

      const freshHistory = loadResult.status === "missing"
        ? createArchitectureEditorHistory(createEmptyArchitectureEditorState())
        : createFreshExampleArchitectureEditorHistory();
      const editorState = freshHistory.present;

      if (loadResult.status === "missing") {
        setFirstVisit(true);
        autosaveBaselineRef.current = persistedEditorStateBaseline(editorState);
        setViewState({
          status: "ready",
          history: freshHistory,
          connectionRejection: null,
          saveFailure: null,
        });
        return;
      }

      if (loadResult.error.type === "storage-unavailable") {
        storageRef.current = null;
        autosaveBaselineRef.current = null;
        setViewState({
          status: "memory-only",
          history: freshHistory,
          connectionRejection: null,
        });
        return;
      }

      autosaveBaselineRef.current = null;
      setViewState({
        status: "recovery-required",
        reason: loadResult.error.type,
        history: freshHistory,
        connectionRejection: null,
        resetFailure: null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useLayoutEffect(() => {
    latestViewStateRef.current = viewState;

    if (viewState.status !== "loading") {
      latestEditorStateRef.current = viewState.history.present;
    }
  }, [viewState]);

  const confirmDiscardDesignBrief = useCallback(() => {
    if (dockView !== "design-brief" || designBriefSession === null || !isDesignBriefDirty(designBriefSession)) return true;
    return window.confirm("Discard unsaved Design Brief changes?");
  }, [dockView, designBriefSession]);

  const navigateHistory = useCallback(
    (action: ArchitectureEditorHistoryNavigationAction) => {
      const latestViewState = latestViewStateRef.current;

      if (
        latestViewState.status === "loading" ||
        dragStartHistoryRef.current !== null
      ) {
        return false;
      }

      const actionIsAvailable =
        action === "undo"
          ? canUndoArchitectureEditorHistory(latestViewState.history)
          : canRedoArchitectureEditorHistory(latestViewState.history);

      if (!actionIsAvailable) {
        return false;
      }

      const { past, present, future } = latestViewState.history;
      const before = action === "undo" ? past.at(-1) : present;
      const after = action === "undo" ? present : future[0];
      if (before && after && replacements.current.get(after.graph)?.has(before.graph)) {
        setExploration(null);
        setDockView(view => view === "requests" ? null : view);
      }
      setPendingPointerConnectionSource(null);
      setSelectedCanvasComponentIds(new Set());
      setSelectedBoundaryId(null);
      setSelectedConnectionId(null);
      closeRename(activeRenameComponentId);

      setViewState((currentViewState) => {
        if (
          currentViewState.status === "loading" ||
          dragStartHistoryRef.current !== null
        ) {
          return currentViewState;
        }

        const history =
          action === "undo"
            ? undoArchitectureEditorHistory(currentViewState.history)
            : redoArchitectureEditorHistory(currentViewState.history);

        return history === currentViewState.history
          ? currentViewState
          : { ...currentViewState, history };
      });

      return true;
    },
    [activeRenameComponentId, closeRename],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (shouldCancelPendingPointerConnectionOnEscape(
        pendingPointerConnectionSource,
        event.key,
        renameSession !== null,
        isEditableKeyboardTarget(event.target),
      )) {
        event.preventDefault();
        setPendingPointerConnectionSource(null);
        return;
      }

      const action = getArchitectureEditorHistoryNavigationAction({
        key: event.key,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
        originatesFromEditableElement: isEditableKeyboardTarget(event.target),
      });

      if (action !== null && navigateHistory(action)) {
        event.preventDefault();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [navigateHistory, pendingPointerConnectionSource, renameSession]);

  const exitExploration = useCallback(() => {
    setExploration(null);
    setDockView(null);
    (exploration?.temporary ? structureToggleRef : requestsToggleRef).current?.focus();
  }, [exploration]);

  const closeRequests = useCallback(() => {
    if (!workload) return exitExploration();
    setDockView(null);
    requestsToggleRef.current?.focus();
  }, [workload, exitExploration]);

  useEffect(() => {
    function closeActiveSheetOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (creationLibraryIsOpen && target.closest(".workbench-library")) {
        event.preventDefault();
        setCreationLibraryIsOpen(false);
        creationToggleRef.current?.focus();
      } else if (dockView !== null && target.closest(".workbench-dock")) {
        event.preventDefault();
        if (!guardVoiceDockExit()) return;
        if (!confirmDiscardDesignBrief()) return;
        setDockView(null);
        setDesignBriefSession(null);
        if (dockView === "requests") {
          closeRequests();
        } else if (dockView === "boundary-create") {
          creationToggleRef.current?.focus();
        } else {
          (dockView === "examples" ? examplesToggleRef : dockView === "ai" ? generationToggleRef : dockView === "review" ? reviewToggleRef : dockView === "analysis" ? analysisToggleRef : dockView === "design-brief" || dockView === "document-import" ? designBriefToggleRef : structureToggleRef).current?.focus();
        }
      }
    }

    window.addEventListener("keydown", closeActiveSheetOnEscape);
    return () => window.removeEventListener("keydown", closeActiveSheetOnEscape);
  }, [creationLibraryIsOpen, dockView, confirmDiscardDesignBrief, guardVoiceDockExit, closeRequests]);

  const persistEditorState = useCallback(
    (editorStateToSave: ArchitectureEditorState) => {
      const storage = storageRef.current;
      const saveResult: SaveLocalArchitectureEditorStateResult = storage
        ? saveLocalArchitectureEditorState(storage, editorStateToSave)
        : {
            ok: false,
            error: { type: "storage-unavailable" },
          };

      if (saveResult.ok) {
        autosaveBaselineRef.current =
          persistedEditorStateBaseline(editorStateToSave);
      }

      setViewState((currentViewState) => {
        if (currentViewState.status !== "ready") {
          return currentViewState;
        }

        if (!saveResult.ok) {
          return {
            ...currentViewState,
            saveFailure: saveResult.error,
          };
        }

        const savedRevisionIsCurrent =
          currentViewState.history.present.graph === editorStateToSave.graph &&
          currentViewState.history.present.nodePositions ===
            editorStateToSave.nodePositions &&
          currentViewState.history.present.designContext ===
            editorStateToSave.designContext;

        if (!savedRevisionIsCurrent || currentViewState.saveFailure === null) {
          return currentViewState;
        }

        return {
          ...currentViewState,
          saveFailure: null,
        };
      });
    },
    [],
  );

  const flushPendingSave = useCallback(() => {
    const currentViewState = latestViewStateRef.current;
    if (currentViewState.status !== "ready") return true;

    const currentEditorState = currentViewState.history.present;
    const result = savePendingArchitectureEditorState(
      storageRef.current,
      currentEditorState,
      autosaveBaselineRef.current,
    );
    if (result.status === "saved") {
      autosaveBaselineRef.current = persistedEditorStateBaseline(currentEditorState);
    } else if (result.status === "failed") {
      setViewState((state) => state.status === "ready"
        ? { ...state, saveFailure: result.error }
        : state);
    }
    return result.status !== "failed";
  }, []);

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      const current = latestViewStateRef.current;
      if ((current.status === "practice" && (practiceChanged(current.original, current.history.present) ||
        (designBriefSession && isDesignBriefDirty(designBriefSession)) || renameSession)) || !flushPendingSave()) {
        event.preventDefault();
        event.returnValue = "";
      }
    }

    function handlePageHide() {
      flushPendingSave();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        flushPendingSave();
        voiceControllerRef.current?.onPageHidden();
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [flushPendingSave, designBriefSession, renameSession]);

  const autosaveGraph =
    viewState.status === "ready" ? viewState.history.present.graph : null;
  const autosaveNodePositions =
    viewState.status === "ready"
      ? viewState.history.present.nodePositions
      : null;
  const autosaveDesignContext =
    viewState.status === "ready"
      ? viewState.history.present.designContext
      : null;

  const workspace = viewState.status === "practice" ? viewState.workspace : viewState;
  const reviewGraph = workspace.status === "loading" ? null : workspace.history.present.graph;
  const reviewContext = workspace.status === "loading" ? null : workspace.history.present.designContext;
  const reviewSnapshotResult = useMemo(() => {
    if (reviewGraph === null || reviewContext === null) return null;
    return prepareArchitectureReviewSnapshot(reviewGraph, reviewContext);
  }, [reviewGraph, reviewContext]);
  const reviewCurrentKey = reviewSnapshotResult?.ok ? getArchitectureReviewSnapshotKey(reviewSnapshotResult.snapshot) : null;
  useLayoutEffect(() => { reviewControllerRef.current?.onCanonicalChange(reviewCurrentKey); }, [reviewCurrentKey]);

  useEffect(() => {
    if (autosaveGraph === null || autosaveNodePositions === null || autosaveDesignContext === null) {
      return;
    }

    const baseline = autosaveBaselineRef.current;
    if (
      baseline?.graph === autosaveGraph &&
      baseline.nodePositions === autosaveNodePositions &&
      baseline.designContext === autosaveDesignContext
    ) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      const latestEditorState = latestEditorStateRef.current;
      const latestBaseline = autosaveBaselineRef.current;
      if (
        latestEditorState === null ||
        latestEditorState.graph !== autosaveGraph ||
        latestEditorState.nodePositions !== autosaveNodePositions ||
        latestEditorState.designContext !== autosaveDesignContext ||
        (latestBaseline?.graph === autosaveGraph &&
          latestBaseline.nodePositions === autosaveNodePositions &&
          latestBaseline.designContext === autosaveDesignContext)
      ) {
        return;
      }

      persistEditorState(latestEditorState);
    }, AUTOSAVE_DELAY_MILLISECONDS);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [autosaveGraph, autosaveNodePositions, autosaveDesignContext, persistEditorState]);

  const currentDocument = viewState.status === "loading" ? null : viewState.history.present;
  const activeGraph = currentDocument?.graph;
  const resolution = useMemo(() => activeGraph && exploration
    ? resolveOperationPath(activeGraph, exploration.operation, exploration.choice) : null,
    [activeGraph, exploration]);
  const emphasis = useMemo(() => exploration && resolution?.ok && dockView === "requests" && !workload?.visible
    ? pathEmphasis(resolution.path, exploration.index) : undefined, [exploration, resolution, dockView, workload?.visible]);
  const showTraffic = dockView === "requests" || (dockView === "inspect" && inspectingTraffic);
  const calculation = useMemo(() => activeGraph && workload?.visible && showTraffic
    ? calculateWorkload(activeGraph, workload.operation, workloadInputs(workload)) : null, [activeGraph, workload, showTraffic]);
  const drawing = useMemo(() => {
    if (!currentDocument) return null;
    const { graph, nodePositions, nodeMeasurements } = currentDocument;
    const diagram = toReactFlowDiagram(graph, nodePositions);
    return {
      nodes: withReactFlowNodeMeasurements(diagram.nodes, nodeMeasurements),
      edges: diagram.edges,
      boundaryNodes: toBoundaryFlowNodes(graph, nodePositions, projectKnownNodeSizes(currentDocument)),
    };
  }, [currentDocument]);

  if (viewState.status === "loading") {
    return (
      <div className="workbench-shell">
        <header className="workbench-command-bar">
          <Brand />
        </header>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-canvas px-4" role="status">
          <p className="text-sm text-text-muted">Loading saved workspace…</p>
        </div>
      </div>
    );
  }

  const practice = viewState.status === "practice" ? viewState : null;
  const { history, connectionRejection } = viewState;
  if (frameRequest && (!frameIsCurrent(frameRequest, history.present) ||
    (frameRequest.reveal && dockView !== "requests"))) setFrameRequest(null);
  const editorState = history.present;
  const visibleDesignBriefSession = designBriefSession === null
    ? null
    : reconcileDesignBriefSession(designBriefSession, editorState.designContext);
  const undoIsAvailable =
    !nodeDragIsActive && canUndoArchitectureEditorHistory(history);
  const redoIsAvailable =
    !nodeDragIsActive && canRedoArchitectureEditorHistory(history);
  const autoLayoutIsAvailable = canAutoLayoutFromEditorAction(
    editorState,
    nodeDragIsActive,
    renameSession !== null,
  );
  const { nodes, edges, boundaryNodes } = drawing!;
  const activeSelectedBoundaryId = selectedBoundaryId !== null &&
    editorState.graph.getBoundaryById(selectedBoundaryId)
      ? selectedBoundaryId
      : null;

  function handleNodesChange(changes: NodeChange[]) {
    if (changes.some((change) => change.type === "select")) {
      setSelectedCanvasComponentIds((currentSelection) =>
        applyCanvasNodeSelectionChanges(currentSelection, changes),
      );
      if (changes.some((change) => change.type === "select" && change.selected)) {
        setSelectedBoundaryId(null);
        setSelectedConnectionId(null);
      }
    }

    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const nextEditorState = applyReactFlowNodeChangesToEditorState(
        currentViewState.history.present,
        changes,
      );

      const history = replaceArchitectureEditorStateWithoutHistory(
        currentViewState.history,
        nextEditorState,
      );

      return history === currentViewState.history
        ? currentViewState
        : { ...currentViewState, history };
    });
  }

  function handleNodeDragStart() {
    dragStartHistoryRef.current = history;
    setNodeDragIsActive(true);
  }

  function handleNodeDragStop() {
    const dragStartHistory = dragStartHistoryRef.current;
    dragStartHistoryRef.current = null;
    setNodeDragIsActive(false);

    if (dragStartHistory === null) {
      return;
    }

    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const history = commitArchitectureEditorHistoryTransaction(
        dragStartHistory,
        currentViewState.history,
      );

      return history === currentViewState.history
        ? currentViewState
        : { ...currentViewState, history };
    });
  }

  function handleBoundarySelected(boundaryId: BoundaryId | null) {
    setSelectedBoundaryId(boundaryId);
    setSelectedConnectionId(null);
    if (boundaryId !== null) {
      setSelectedCanvasComponentIds(new Set());
      setPendingPointerConnectionSource(null);
    }
  }

  function handleBoundaryDragStart(
    boundaryId: BoundaryId,
    rendererStart: DiagramPosition,
  ) {
    const current = latestViewStateRef.current;
    if (
      current.status === "loading" ||
      dragStartHistoryRef.current !== null ||
      renameSession !== null
    ) return;
    const start = captureBoundaryMovement(current.history.present, boundaryId);
    if (!start) return;
    dragStartHistoryRef.current = current.history;
    boundaryDragRef.current = { start, rendererStart };
    handleBoundarySelected(boundaryId);
    setNodeDragIsActive(true);
  }

  function handleBoundaryPositionChange(
    boundaryId: BoundaryId,
    rendererPosition: DiagramPosition,
  ) {
    const drag = boundaryDragRef.current;
    if (!drag || drag.start.boundaryId !== boundaryId) return;
    const delta = {
      x: rendererPosition.x - drag.rendererStart.x,
      y: rendererPosition.y - drag.rendererStart.y,
    };
    setViewState((current) => {
      if (current.status === "loading") return current;
      const next = translateBoundaryMembers(current.history.present, drag.start, delta);
      const history = replaceArchitectureEditorStateWithoutHistory(current.history, next);
      return history === current.history ? current : { ...current, history };
    });
  }

  function handleBoundaryDragStop(boundaryId: BoundaryId) {
    if (boundaryDragRef.current?.start.boundaryId !== boundaryId) return;
    boundaryDragRef.current = null;
    handleNodeDragStop();
  }

  function handleBoundaryKeyboardMove(boundaryId: BoundaryId, delta: DiagramPosition) {
    if (renameSession !== null || dragStartHistoryRef.current !== null) return;
    handleBoundarySelected(boundaryId);
    setViewState((current) => {
      if (current.status === "loading") return current;
      const next = moveBoundaryBy(current.history.present, boundaryId, delta);
      const history = recordArchitectureEditorState(current.history, next);
      return history === current.history ? current : { ...current, history };
    });
  }

  function handleBoundaryDelete(boundaryId: BoundaryId) {
    if (
      activeSelectedBoundaryId !== boundaryId ||
      !canDeleteSelectedCanvasComponents(
        renameSession !== null,
        dragStartHistoryRef.current !== null,
        isEditableKeyboardTarget(document.activeElement),
      )
    ) return;
    setViewState((current) => {
      if (current.status === "loading") return current;
      const result = removeBoundaryFromEditorState(current.history.present, boundaryId);
      if (!result.ok) return current;
      const history = recordArchitectureEditorState(current.history, result.state);
      return history === current.history ? current : { ...current, history };
    });
    setSelectedBoundaryId(null);
    setSelectedConnectionId(null);
  }

  function handleAddComponent(kind: ArchitectureComponentKind) {
    if (boundaryDragRef.current !== null) return;
    const componentId = createComponentId();

    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const result = recordGeneratedComponentCreation(
        currentViewState.history,
        componentId,
        kind,
      );

      return result.ok
        ? {
            ...currentViewState,
            history: result.history,
            announcement: `${result.component.name} added.`,
            componentCreationRejection: null,
          }
        : {
            ...currentViewState,
            componentCreationRejection: result.error,
          };
    });
  }

  function handleAutoLayout() {
    if (boundaryDragRef.current !== null) return;
    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const result = recordAutoLayoutFromEditorAction(
        currentViewState.history,
      );

      return result.ok
        ? {
            ...currentViewState,
            history: result.history,
            announcement: getAutoLayoutAnnouncement(result.changed),
            fitViewRequestId: getNextAutoLayoutFitRequestId(
              currentViewState.fitViewRequestId ?? 0,
              result.changed,
            ),
            autoLayoutFailure: false,
          }
        : {
            ...currentViewState,
            autoLayoutFailure: true,
          };
    });
  }

  function handleApplyArchitectureProposal() {
    if (generationReview.status !== "review" || renameSession !== null ||
        nodeDragIsActive || dragStartHistoryRef.current !== null) return;
    const currentViewState = latestViewStateRef.current;
    if (currentViewState.status === "loading") return;
    const result = applyArchitectureProposal(currentViewState.history, generationReview.proposal, {
      createComponentId,
      createConnectionId,
    });
    if (!result.ok) {
      generationControllerRef.current?.applyFailed();
      return;
    }
    reviewControllerRef.current?.cancel();
    setExploration(null);
    replacements.current.set(result.history.present.graph, new WeakSet([currentViewState.history.present.graph]));
    setViewState((state) => state.status === "loading" ? state : {
      ...state,
      history: result.history,
      connectionRejection: null,
      componentCreationRejection: null,
      autoLayoutFailure: false,
      fitViewRequestId: (state.fitViewRequestId ?? 0) + 1,
      announcement: "Generated diagram applied. Undo is available.",
    });
    setSelectedCanvasComponentIds(new Set());
    setSelectedBoundaryId(null);
    setSelectedConnectionId(null);
    setPendingPointerConnectionSource(null);
    setCanvasNodeFocusRequest(null);
    generationControllerRef.current?.applied();
    setDockView(null);
    generationToggleRef.current?.focus();
  }

  function handleDeleteComponent(componentId: ComponentId) {
    if (boundaryDragRef.current !== null) return;
    setSelectedCanvasComponentIds((currentSelection) => {
      if (!currentSelection.has(componentId)) return currentSelection;
      const nextSelection = new Set(currentSelection);
      nextSelection.delete(componentId);
      return nextSelection;
    });
    setPendingPointerConnectionSource((pendingSource) =>
      clearDeletedPointerConnectionSource(pendingSource, componentId),
    );

    if (renameDraft?.componentId === componentId) {
      closeRename(null);
    }

    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const result = removeComponentFromEditorState(
        currentViewState.history.present,
        componentId,
      );

      return result.ok
        ? {
            ...currentViewState,
            history: recordArchitectureEditorState(
              currentViewState.history,
              result.state,
            ),
          }
        : currentViewState;
    });
  }

  function handleDeleteSelectedComponents(componentIds: readonly ComponentId[]) {
    if (boundaryDragRef.current !== null) return;
    setSelectedCanvasComponentIds(new Set());
    setPendingPointerConnectionSource((pendingSource) =>
      pendingSource !== null && componentIds.includes(pendingSource.componentId)
        ? null
        : pendingSource,
    );
    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") return currentViewState;
      const history = recordSelectedComponentDeletion(
        currentViewState.history,
        componentIds,
      );
      return history === currentViewState.history
        ? currentViewState
        : { ...currentViewState, history };
    });
  }

  function handleComponentKindChange(
    componentId: ComponentId,
    kind: ArchitectureComponentKind,
  ) {
    if (boundaryDragRef.current !== null) return;
    // A select change is the user's current action, so it must retain focus rather
    // than restoring focus to an abandoned rename control.
    closeRename(null, "preserve-current");

    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const history = recordComponentKindChangeFromList(
        currentViewState.history,
        componentId,
        kind,
      );

      return history === currentViewState.history
        ? currentViewState
        : { ...currentViewState, history };
    });
  }

  function submitRename() {
    if (boundaryDragRef.current !== null) return;
    if (renameDraft === null) {
      return;
    }

    const name = renameDraft.name.trim();

    if (!name) {
      setRenameSession((currentSession) =>
        currentSession === null
          ? currentSession
          : {
              ...currentSession,
              draft: {
                ...currentSession.draft,
                validationMessage: "Enter a component name.",
              },
            },
      );
      return;
    }

    const initialResult = renameComponentInEditorState(
      editorState,
      renameDraft.componentId,
      name,
    );

    if (!initialResult.ok) {
      if (initialResult.error.type === "component-id-does-not-exist") {
        closeRename(null);
      } else {
        setRenameSession((currentSession) =>
          currentSession === null
            ? currentSession
            : {
                ...currentSession,
                draft: {
                  ...currentSession.draft,
                  validationMessage: "Enter a component name.",
                },
              },
        );
      }
      return;
    }

    const componentId = renameDraft.componentId;
    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const latestResult = renameComponentInEditorState(
        currentViewState.history.present,
        componentId,
        name,
      );

      return latestResult.ok
        ? {
            ...currentViewState,
            history: recordArchitectureEditorState(
              currentViewState.history,
              latestResult.state,
            ),
          }
        : currentViewState;
    });
    closeRename(componentId);
  }

  function handleRenameSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitRename();
  }

  function startRename(
    component: Readonly<{ id: ComponentId; name: string }>,
    origin: RenameOrigin,
  ) {
    if (boundaryDragRef.current !== null) return;
    setPendingPointerConnectionSource(null);
    setRenameSession(createRenameSession(component.id, component.name, origin));
  }

  function handleRenameDraftChange(componentId: ComponentId, name: string) {
    setRenameSession((currentSession) => {
      if (currentSession?.draft.componentId !== componentId) {
        return currentSession;
      }

      return {
        ...currentSession,
        draft: updateRenameDraftName(currentSession.draft, name),
      };
    });
  }

  function handleNodeRenameRequested(componentId: ComponentId) {
    const component = editorState.graph
      .getComponents()
      .find((existingComponent) => existingComponent.id === componentId);

    if (component) {
      startRename(component, "canvas");
    }
  }

  const canvasRename: CanvasRenamePresentation | null =
    renameSession?.origin === "canvas" && renameDraft !== null
      ? {
          componentId: renameDraft.componentId,
          name: renameDraft.name,
          validationMessage: getRenameDraftValidationMessage(renameDraft),
          onNameChange: (name) =>
            handleRenameDraftChange(renameDraft.componentId, name),
          onSubmit: submitRename,
          onCancel: () => closeRename(renameDraft.componentId),
        }
      : null;

  function handleDeleteConnection(connectionId: ConnectionId) {
    if (boundaryDragRef.current !== null) return;
    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const result = removeConnectionFromEditorState(
        currentViewState.history.present,
        connectionId,
      );

      return result.ok
        ? {
            ...currentViewState,
            history: recordArchitectureEditorState(
              currentViewState.history,
              result.state,
            ),
            connectionRejection: null,
          }
        : currentViewState;
    });
  }

  function handleConnectionKindChange(
    connectionId: ConnectionId,
    kind: ArchitectureConnectionKind,
  ) {
    if (boundaryDragRef.current !== null) return;
    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const history = recordConnectionKindChangeFromList(
        currentViewState.history,
        connectionId,
        kind,
      );

      return history === currentViewState.history
        ? currentViewState
        : { ...currentViewState, history };
    });
  }

  function submitConnection(
    architectureConnection: ArchitectureConnection,
    announceSuccess: boolean,
  ) {
    if (boundaryDragRef.current !== null) return;
    setViewState((currentViewState) => {
      if (currentViewState.status === "loading") {
        return currentViewState;
      }

      const result = addConnectionToEditorState(
        currentViewState.history.present,
        architectureConnection,
      );

      if (!result.ok) {
        return {
          ...currentViewState,
          connectionRejection: result.error,
        };
      }

      const components = currentViewState.history.present.graph.getComponents();
      const sourceName = components.find(
        (component) => component.id === architectureConnection.sourceComponentId,
      )?.name;
      const targetName = components.find(
        (component) => component.id === architectureConnection.targetComponentId,
      )?.name;

      return {
        ...currentViewState,
        history: recordArchitectureEditorState(
          currentViewState.history,
          result.state,
        ),
        connectionRejection: null,
        announcement:
          announceSuccess && sourceName && targetName
            ? getPointerConnectionSuccessAnnouncement(sourceName, targetName)
            : currentViewState.announcement,
      };
    });
  }

  function handleConnect(connection: Connection) {
    if (boundaryDragRef.current !== null) return;
    setPendingPointerConnectionSource(null);
    submitConnection(
      toArchitectureConnection(connection, createConnectionId()),
      false,
    );
  }

  function handlePointerAnchorActivated(
    componentId: ComponentId,
    side: DiagramAnchorSide,
  ) {
    const activation = activatePointerConnectionAnchor(
      pendingPointerConnectionSource,
      componentId,
      side,
    );

    setPendingPointerConnectionSource(activation.pendingSource);

    if (activation.connectionIntent !== null) {
      submitConnection(
        toArchitectureConnectionFromIntent(
          activation.connectionIntent,
          createConnectionId(),
        ),
        true,
      );
    } else {
      setViewState((currentViewState) =>
        currentViewState.status !== "loading" &&
        currentViewState.connectionRejection !== null
          ? { ...currentViewState, connectionRejection: null }
          : currentViewState,
      );
    }
  }

  function handleRetrySave() {
    if (viewState.status !== "ready") {
      return;
    }

    persistEditorState(viewState.history.present);
  }

  function handleResetSavedWorkspace() {
    if (viewState.status !== "recovery-required") {
      return;
    }

    const shouldReset = window.confirm(
      `Reset saved workspace? Saved data and recovery edits will be permanently deleted.${dockView === "design-brief" && designBriefSession !== null && isDesignBriefDirty(designBriefSession) ? " Your unsaved Design Brief draft will also be discarded." : ""}${voiceState.status !== "idle" ? " Voice recording and transcript work will also be discarded." : ""}`,
    );

    if (!shouldReset) {
      return;
    }

    const storage = storageRef.current;
    const clearResult = storage
      ? clearLocalArchitectureEditorState(storage)
      : {
          ok: false,
          error: { type: "storage-unavailable" as const },
        };

    if (!clearResult.ok) {
      setViewState((currentViewState) =>
        currentViewState.status === "recovery-required"
          ? {
              ...currentViewState,
              resetFailure: clearResult.error,
            }
          : currentViewState,
      );
      return;
    }

    const freshHistory = createArchitectureEditorHistory(
      createEmptyArchitectureEditorState(),
    );
    const editorState = freshHistory.present;
    const saveResult: SaveLocalArchitectureEditorStateResult = storage
      ? saveLocalArchitectureEditorState(storage, editorState)
      : { ok: false, error: { type: "storage-unavailable" } };
    autosaveBaselineRef.current = saveResult.ok
      ? persistedEditorStateBaseline(editorState)
      : null;
    latestEditorStateRef.current = editorState;
    setExploration(null);
    reviewControllerRef.current?.clearForDocumentReplacement();
    closeRename(null);
    setPendingPointerConnectionSource(null);
    setSelectedCanvasComponentIds(new Set());
    setSelectedBoundaryId(null);
    setSelectedConnectionId(null);
    setDesignBriefSession(null);
    voiceControllerRef.current?.reset();
    generationControllerRef.current?.cancel();
    generationControllerRef.current?.discard();
    generationControllerRef.current?.setPrompt("");
    setDockView(null);
    setViewState({
      status: "ready",
      history: freshHistory,
      connectionRejection: null,
      saveFailure: saveResult.ok ? null : saveResult.error,
    });
  }

  const components = editorState.graph.getComponents();
  const connections = editorState.graph.getConnections();
  const boundaries = editorState.graph.getBoundaries();
  const boundaryEditDisabled = !canEditBoundaries(nodeDragIsActive, renameSession !== null, pendingPointerConnectionSource !== null);
  const detailsBoundary = activeSelectedBoundaryId === null ? undefined : editorState.graph.getBoundaryById(activeSelectedBoundaryId);
  const pendingSourceName = pendingPointerConnectionSource === null
    ? null
    : components.find(
        (component) => component.id === pendingPointerConnectionSource.componentId,
      )?.name ?? null;
  const componentNameCounts = new Map<string, number>();
  for (const component of components) {
    componentNameCounts.set(
      component.name,
      (componentNameCounts.get(component.name) ?? 0) + 1,
    );
  }
  const componentNamesById = new Map(
    components.map((component) => [component.id, component.name]),
  );
  const connectionRows = connections.map((connection) => ({
    connection,
    sourceName: componentNamesById.get(connection.sourceComponentId)!,
    targetName: componentNamesById.get(connection.targetComponentId)!,
  }));
  const connectionRowsWithAmbiguity = connectionRows.map((row) => ({
    ...row,
    isAmbiguous: (componentNameCounts.get(row.sourceName) ?? 0) > 1 ||
      (componentNameCounts.get(row.targetName) ?? 0) > 1,
  }));
  function displayName(id: ComponentId) {
    const name = componentNamesById.get(id) ?? id;
    return (componentNameCounts.get(name) ?? 0) > 1 ? `${name} (${id})` : name;
  }
  const searched = query.trim().toLowerCase();
  const matches = (...fields: string[]) => fields.join(" ").toLowerCase().includes(searched);
  const matchingComponents = components.filter(c => c.id === activeRenameComponentId ||
    matches(c.name, c.id, getComponentKindPresentation(c.kind).label));
  const matchingConnections = connectionRowsWithAmbiguity.filter(({ connection: c, sourceName, targetName }) =>
    matches(sourceName, targetName, c.id, c.sourceComponentId, c.targetComponentId, getConnectionKindLabel(c.kind)));
  const matchingBoundaries = boundaries.filter(b => matches(b.name, b.id));
  const inspectedComponent = selectedCanvasComponentIds.size === 1
    ? components.find(c => selectedCanvasComponentIds.has(c.id)) : undefined;
  const inspectedRow = connectionRowsWithAmbiguity.find(row => row.connection.id === selectedConnectionId);
  if (selectedConnectionId && !inspectedRow) setSelectedConnectionId(null);
  if (dockView === "inspect" && !inspectedComponent && !inspectedRow) setDockView(exploration ? "requests" : null);
  if (dockView === "boundary-details" && !detailsBoundary) setDockView("structure");

  // Keep forms and in-progress reviews mounted during canvas selection,
  // including the first click of an inline rename.
  const protectPanel = dockView === "review" || dockView === "ai" || dockView === "design-brief" ||
    dockView === "document-import" || dockView === "boundary-create";

  function startInspection() {
    if (boundaryEditDisabled || protectPanel) return false;
    setInspectingTraffic(!!calculation);
    setDesignBriefSession(null);
    setSelectedBoundaryId(null);
    setCreationLibraryIsOpen(false);
    setDockView("inspect");
    return true;
  }

  function inspectComponent(id: ComponentId) {
    if (!startInspection()) return;
    setSelectedConnectionId(null);
    setSelectedCanvasComponentIds(new Set([id]));
  }

  function inspectConnection(id: ConnectionId) {
    if (!startInspection()) return;
    setSelectedConnectionId(id);
    setSelectedCanvasComponentIds(new Set());
  }

  function componentRow(component: ArchitectureComponent) {
    return (
      <li
        className="flex min-w-0 flex-wrap items-center gap-1 py-2"
        key={component.id}
      >
        {dockView === "structure" && <button className="object-row" type="button"
          aria-label={`Inspect ${displayName(component.id)}`} onClick={() => inspectComponent(component.id)}>
          <ComponentMark kind={component.kind} size={24} /> <span>{displayName(component.id)}</span>
        </button>}
        {renameSession?.origin === "list" &&
        renameDraft?.componentId === component.id ? (
          <div className="flex min-w-0 basis-full flex-col justify-center py-1">
            <form
              className="flex min-w-0 items-center gap-1"
              onSubmit={handleRenameSubmit}
            >
              <label
                className="sr-only"
                htmlFor={`rename-component-${component.id}`}
              >
                Rename {component.name}
              </label>
              <input
                aria-describedby={
                  getRenameDraftValidationMessage(renameDraft)
                    ? `rename-component-error-${component.id}`
                    : undefined
                }
                aria-invalid={
                  getRenameDraftValidationMessage(renameDraft)
                    ? true
                    : undefined
                }
                className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 text-sm text-text-primary outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-focus-ring"
                id={`rename-component-${component.id}`}
                onChange={(event) =>
                  handleRenameDraftChange(
                    component.id,
                    event.target.value,
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    closeRename(component.id);
                  }
                }}
                ref={renameInputRef}
                type="text"
                value={renameDraft.name}
              />
              <button
                className="h-8 rounded-md bg-accent px-2 text-xs font-semibold text-on-accent enabled:hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring disabled:cursor-default disabled:bg-surface-subtle disabled:text-text-secondary"
                disabled={renameDraft.name.trim().length === 0}
                type="submit"
              >
                Save
              </button>
              <button
                className="h-8 rounded-md border border-border bg-surface px-2 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                onClick={() => closeRename(component.id)}
                type="button"
              >
                Cancel
              </button>
            </form>
            {getRenameDraftValidationMessage(renameDraft) ? (
              <p
                className="mt-1 text-sm text-danger"
                id={`rename-component-error-${component.id}`}
                role="alert"
              >
                {getRenameDraftValidationMessage(renameDraft)}
              </p>
            ) : null}
          </div>
        ) : (
          <button
            aria-label={`Rename ${displayName(component.id)}`}
            className="min-w-0 basis-full truncate rounded-sm px-1 py-1 text-left text-sm font-medium text-text-primary transition-colors hover:bg-chrome-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            onClick={() => startRename(component, "list")}
            ref={(element) => {
              if (element) {
                nameControlRefs.current.set(component.id, element);
              } else {
                nameControlRefs.current.delete(component.id);
              }
            }}
            type="button"
          >
            Rename
          </button>
        )}
        <ComponentListKindSelect
          accessibleName={getComponentListKindSelectAccessibleName(
            component,
            (componentNameCounts.get(component.name) ?? 0) > 1,
          )}
          onKindChange={(kind) =>
            handleComponentKindChange(component.id, kind)
          }
          value={component.kind}
        />
        <button
          aria-label={`Delete ${displayName(component.id)}`}
          className="h-8 rounded-sm px-2 text-xs font-medium text-text-secondary transition-colors hover:bg-chrome-hover hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          onClick={() => handleDeleteComponent(component.id)}
          type="button"
        >
          Delete
        </button>
        {boundaries.length > 0 ? <div className="flex min-w-0 basis-full items-center gap-2 px-1"><span className="shrink-0 text-xs text-text-secondary">Boundary</span><BoundaryMembershipSelect boundaries={boundaries} componentId={component.id} componentName={component.name} currentBoundaryId={editorState.graph.getBoundaryContainingComponent(component.id)?.id ?? null} disabled={boundaryEditDisabled} onChange={(boundaryId) => {
          withCurrentBoundaryHistory((currentHistory) => recordBoundaryMembershipChange(currentHistory, component.id, boundaryId), boundaryId === null ? `${component.name} removed from boundary. Undo is available.` : `${component.name} assigned to boundary. Undo is available.`);
        }} /></div> : null}
      </li>
    );
  }

  function connectionRow({ connection, sourceName, targetName, isAmbiguous }: typeof connectionRowsWithAmbiguity[number]) {
    return (
      <li
        className="flex min-w-0 flex-wrap items-center gap-1 py-2"
        key={connection.id}
      >
        {dockView === "structure" && <button className="tool" type="button"
          aria-label={`Inspect ${displayName(connection.sourceComponentId)} to ${displayName(connection.targetComponentId)}`}
          onClick={() => inspectConnection(connection.id)}>Inspect</button>}
        <span className="flex min-w-0 basis-full flex-col justify-center px-1 py-1">
          <span className="break-words text-sm text-text-primary">
            {sourceName} <span aria-hidden="true">→</span>
            <span className="sr-only"> to </span>{" "}
            {targetName}
          </span>
          {isAmbiguous ? (
            <span className="mt-0.5 break-all font-mono text-xs text-text-muted">
              {connection.sourceComponentId}{" "}
              <span aria-hidden="true">→</span>
              <span className="sr-only"> to </span>{" "}
              {connection.targetComponentId}
            </span>
          ) : null}
        </span>
        <ConnectionListKindSelect
          accessibleName={getConnectionListKindSelectAccessibleName(
            connection,
            sourceName,
            targetName,
            isAmbiguous,
          )}
          onKindChange={(kind) =>
            handleConnectionKindChange(connection.id, kind)
          }
          value={connection.kind}
        />
        <button
          aria-label={
            isAmbiguous
              ? `Delete connection from ${sourceName} (${connection.sourceComponentId}) to ${targetName} (${connection.targetComponentId})`
              : `Delete connection from ${sourceName} to ${targetName}`
          }
          className="h-8 rounded-sm px-2 text-xs font-medium text-text-secondary transition-colors hover:bg-chrome-hover hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          onClick={() =>
            handleDeleteConnection(connection.id)
          }
          type="button"
        >
          Delete
        </button>
      </li>
    );
  }

  const recoveryDescription =
    viewState.status === "recovery-required"
      ? viewState.reason === "unsupported-schema-version"
        ? "Saved workspace uses an unsupported version. The example workspace is open, but changes are not saved."
        : "Saved workspace data is invalid or corrupt. The example workspace is open, but changes are not saved."
      : null;
  const memoryOnlyNotice =
    viewState.status === "memory-only"
      ? "Storage is unavailable. The example workspace is open, but changes will be lost on refresh."
      : null;

  function showStep(next: Exploration) {
    const result = resolveOperationPath(editorState.graph, next.operation, next.choice);
    setExploration(next);
    setDockView("requests");
    if (result.ok) {
      setFrameRequest({ ...editorState, ids: stepComponents(result.path.steps[next.index]), reveal: true });
    }
  }

  function openDock(view: Exclude<UtilityDockView, null>) {
    if (!guardVoiceDockExit()) return;
    if (view === "review" && dockView === "design-brief" && designBriefSession !== null && isDesignBriefDirty(designBriefSession)) {
      setReviewBriefBlockMessage(true);
      document.querySelector<HTMLButtonElement>(".design-brief-form button[type=submit]")?.focus();
      return;
    }
    if (!confirmDiscardDesignBrief()) return;
    setReviewBriefBlockMessage(false);
    setCreationLibraryIsOpen(false);
    setPortableActionError(null);
    if (view === "ai" || view === "review") void aiAccess.refresh();
    if (dockView === view) {
      if (view === "requests") return closeRequests();
      setDockView(null);
      setDesignBriefSession(null);
      return;
    }
    if (view === "requests" && exploration && !workload?.visible) showStep(exploration);
    setDesignBriefSession(view === "design-brief" ? createDesignBriefSession(editorState.designContext) : null);
    setDockView(view);
  }

  function openBoundaryCreation() {
    if (boundaryEditDisabled || boundaryDragRef.current !== null) return;
    if (!guardVoiceDockExit()) return;
    if (!confirmDiscardDesignBrief()) return;
    setDesignBriefSession(null);
    setBoundaryCreationPrefill(getEligibleBoundaryCreationMembers(editorState.graph, selectedCanvasComponentIds));
    setBoundaryCreationSession((session) => session + 1);
    setCreationLibraryIsOpen(false);
    setDockView("boundary-create");
  }

  function focusBoundaryCreationTrigger() {
    creationToggleRef.current?.focus();
  }

  function openBoundaryDetails(boundaryId: BoundaryId) {
    if (boundaryEditDisabled || boundaryDragRef.current !== null) return;
    if (!guardVoiceDockExit()) return;
    if (!confirmDiscardDesignBrief()) return;
    setDesignBriefSession(null);
    setCreationLibraryIsOpen(false);
    handleBoundarySelected(boundaryId);
    setDockView("boundary-details");
  }

  function applyBoundaryEdit(result: BoundaryEditResult, announcement: string): BoundaryEditResult {
    if (result.ok) {
      const previousHistory = latestViewStateRef.current.status === "loading" ? null : latestViewStateRef.current.history;
      setViewState((current) => current.status === "loading" || current.history !== previousHistory
        ? current
        : result.changed ? { ...current, history: result.history, announcement } : current);
    }
    return result;
  }

  function withCurrentBoundaryHistory(action: (history: ArchitectureEditorHistory) => BoundaryEditResult, announcement: string): BoundaryEditResult {
    const current = latestViewStateRef.current;
    if (current.status === "loading" || boundaryEditDisabled || boundaryDragRef.current !== null) {
      return { ok: false, message: "Finish the current canvas action before editing boundaries." };
    }
    return applyBoundaryEdit(action(current.history), announcement);
  }

  function closeDock() {
    if (!guardVoiceDockExit()) return;
    if (!confirmDiscardDesignBrief()) return;
    if (dockView === "requests") return closeRequests();
    const closingView = dockView;
    setDockView(null);
    setDesignBriefSession(null);
    if (closingView === "boundary-create") focusBoundaryCreationTrigger();
    else (closingView === "examples" ? examplesToggleRef : closingView === "ai" ? generationToggleRef : closingView === "review" ? reviewToggleRef : closingView === "analysis" ? analysisToggleRef : closingView === "design-brief" || closingView === "document-import" ? designBriefToggleRef : structureToggleRef).current?.focus();
  }

  function exportCurrentDocument(format: "json" | "markdown") {
    if (designBriefSession !== null && isDesignBriefDirty(designBriefSession)) return;
    if (nodeDragIsActive || dragStartHistoryRef.current !== null || boundaryDragRef.current !== null || renameSession !== null) return;
    try {
      const canonical = latestViewStateRef.current;
      if (canonical.status === "loading") return;
      let description = format === "json" ? "JSON" : "Markdown";
      if (format === "json") {
        const exported = exportPortableArchitectureDocument(canonical.history.present);
        if (exported.kind === "recovery") {
          if (!window.confirm(
            "This document exceeds the 2 MiB import limit even as compact JSON. Download a complete recovery copy? " +
            "Keep the original copy safe. To reimport, shorten long names or notes in a duplicate until it fits. Your workspace will stay unchanged.",
          )) return;
          description = "recovery copy";
        }
        downloadArchitectureFile(new Blob([exported.json], { type: "application/json;charset=utf-8" }), exported.filename);
      } else {
        const exported = exportArchitectureMarkdown({
          graph: canonical.history.present.graph,
          designContext: canonical.history.present.designContext,
        });
        downloadArchitectureFile(new Blob([exported.markdown], { type: "text/markdown;charset=utf-8" }), exported.filename);
      }
      setPortableActionError(null);
      setViewState((state) => state.status === "loading" ? state : { ...state, announcement: `Architekt ${description} download started.` });
    } catch {
      setPortableActionError(`Could not export ${format === "json" ? "JSON" : "Markdown"}. Try again.`);
    }
  }

  async function exportCurrentDiagramPng() {
    if (pngExportInFlightRef.current || designBriefSession !== null && isDesignBriefDirty(designBriefSession) ||
      nodeDragIsActive || dragStartHistoryRef.current !== null || boundaryDragRef.current !== null || renameSession !== null) return;
    const current = latestViewStateRef.current;
    const root = diagramCaptureRootRef.current;
    if (current.status === "loading" || !root || current.history.present.graph.getComponents().length === 0) return;
    const graph = current.history.present.graph;
    const positions = current.history.present.nodePositions;
    const filename = portableExportFilename(current.history.present.designContext.title, "png");
    const restoreFocus = document.activeElement === pngExportButtonRef.current;
    pngRestoreFocusRef.current = restoreFocus;
    const controller = new AbortController();
    pngExportAbortRef.current = controller;
    pngExportInFlightRef.current = true;
    setPngPreparing(true);
    setPortableActionError(null);
    try {
      const result = await captureDiagramPng({
        diagramRoot: root,
        graph,
        signal: controller.signal,
        isCurrent: () => {
          const latest = latestViewStateRef.current;
          return latest.status !== "loading" && latest.history.present.graph === graph && latest.history.present.nodePositions === positions;
        },
      });
      if (controller.signal.aborted) return;
      downloadArchitectureFile(result.blob, filename);
      setViewState((state) => state.status === "loading" ? state : {
        ...state,
        announcement: result.reduced
          ? "PNG download started. Resolution was reduced to include the complete diagram."
          : "PNG download started.",
      });
    } catch (error) {
      if (controller.signal.aborted) return;
      setPortableActionError(error instanceof PngCaptureError && error.reason === "changed"
        ? "The diagram changed while preparing the PNG. Export again."
        : error instanceof PngCaptureError && error.reason === "not-ready"
          ? "The diagram is still rendering. Try exporting again."
          : error instanceof PngCaptureError && error.reason === "too-large"
            ? "This diagram is too large to render as a PNG. Move distant components closer and try again."
            : "Could not export PNG. Try again.");
    } finally {
      if (pngExportAbortRef.current === controller) pngExportAbortRef.current = null;
      pngExportInFlightRef.current = false;
      if (!controller.signal.aborted) setPngPreparing(false);
    }
  }

  function replaceFromPortableDocument(imported: ArchitectureEditorState) {
    if (nodeDragIsActive || dragStartHistoryRef.current !== null || renameSession !== null || pendingPointerConnectionSource !== null) return;
    const current = latestViewStateRef.current;
    if (current.status === "loading" || current.status === "practice" || current.status === "recovery-required") return;
    const nextHistory = applyPortableDocument(current.history, imported);
    replacements.current.set(nextHistory.present.graph, new WeakSet([current.history.present.graph]));
    setExploration(null);
    reviewControllerRef.current?.clearForDocumentReplacement();
    setViewState((state) => state.status === "loading" || state.history !== current.history
      ? state
      : { ...state, history: nextHistory, connectionRejection: null, componentCreationRejection: null, autoLayoutFailure: false, fitViewRequestId: (state.fitViewRequestId ?? 0) + 1, announcement: "Document imported. Undo is available." });
    closeRename(null, "preserve-current");
    setSelectedCanvasComponentIds(new Set());
    setSelectedBoundaryId(null);
    setSelectedConnectionId(null);
    setPendingPointerConnectionSource(null);
    setCanvasNodeFocusRequest(null);
    generationControllerRef.current?.cancel();
    generationControllerRef.current?.discard();
    voiceControllerRef.current?.reset();
    generationControllerRef.current?.setPrompt("");
    setDockView(null);
    setPortableActionError(null);
    designBriefToggleRef.current?.focus();
  }

  function saveDesignBrief() {
    const current = latestViewStateRef.current;
    if (current.status === "loading" || nodeDragIsActive || dragStartHistoryRef.current !== null) return;
    const session = designBriefSession === null
      ? null
      : reconcileDesignBriefSession(designBriefSession, current.history.present.designContext);
    if (session === null) return;
    const canonical = current.history.present.designContext;
    if (isDesignBriefStale(session, canonical)) return;
    const result = replaceDesignContextInEditorState(current.history.present, session.draft);
    if (!result.ok) {
      setDesignBriefSession({ ...session, error: result.error });
      if (result.error.type === "invalid-field") {
        const invalidField = result.error.field;
        document.getElementById(`design-brief-${invalidField}`)?.focus();
      }
      return;
    }
    const changed = !areDesignContextsEqual(canonical, result.state.designContext);
    const nextHistory = recordArchitectureEditorState(current.history, result.state);
    setViewState((state) => state.status === "loading" || state.history !== current.history
      ? state
      : { ...state, history: nextHistory, announcement: changed ? "Design Brief saved. Undo is available." : "Design Brief is already up to date." });
    setDesignBriefSession(createDesignBriefSession(result.state.designContext));
    setReviewBriefBlockMessage(false);
  }

  function cancelDesignBrief() {
    setDesignBriefSession(createDesignBriefSession(editorState.designContext));
    setReviewBriefBlockMessage(false);
    setViewState((state) => state.status === "loading" ? state : { ...state, announcement: "Unsaved Design Brief changes discarded." });
  }

  function clearNavigation() {
    setExploration(null);
    setPendingPointerConnectionSource(null);
    setSelectedCanvasComponentIds(new Set());
    setSelectedBoundaryId(null);

    setSelectedConnectionId(null);
    setDesignBriefSession(null);
    setCreationLibraryIsOpen(false);
    setCanvasNodeFocusRequest(null);
    setFrameRequest(null);
    setPortableActionError(null);
    setReviewBriefBlockMessage(false);
    setQuery("");
    setAnswer(null);
    setDockView(null);
  }

  const switchingBlocked = boundaryEditDisabled || pngPreparing || voiceState.status !== "idle";
  function enterPractice() {
    if (viewState.status === "loading" || viewState.status === "practice" || switchingBlocked ||
      !confirmDiscardDesignBrief() || !flushPendingSave()) return;
    // Park the entire workspace including Undo/Redo. A successful flush
    // should also clear an earlier failed-save warning on return.
    const original = loadPracticeDocument();
    clearNavigation();
    setViewState({
      status: "practice", original,
      workspace: viewState.status === "ready" ? { ...viewState, saveFailure: null } : viewState,
      history: createArchitectureEditorHistory(original), connectionRejection: null,
    });
    setDockView("examples");
  }

  const practiceDirty = practice !== null && practiceChanged(practice.original, editorState);
  function exitPractice() {
    if (!practice || nodeDragIsActive || pngPreparing || !confirmDiscardDesignBrief()) return;
    if ((practiceDirty || renameSession) && !window.confirm("Discard your practice changes and exit? Export JSON from the Design Brief first to keep a copy.")) return;
    clearNavigation();
    setRenameSession(null);
    setViewState(practice.workspace);
    examplesToggleRef.current?.focus();
  }

  if (firstVisit && !practice) {
    return <GettingStarted onExample={enterPractice} onBlank={() => {
      persistEditorState(editorState);
      setFirstVisit(false);
    }} />;
  }

  function startArchitectureReview() {
    if (!aiAccess.enabled) return;
    const current = latestViewStateRef.current;
    if (current.status === "loading" || nodeDragIsActive || dragStartHistoryRef.current !== null || boundaryDragRef.current !== null || renameSession !== null) return;
    if (designBriefSession !== null && isDesignBriefDirty(designBriefSession)) {
      setDockView("design-brief");
      setReviewBriefBlockMessage(true);
      document.querySelector<HTMLButtonElement>(".design-brief-form button[type=submit]")?.focus();
      return;
    }
    void reviewControllerRef.current?.start(current.history.present.graph, current.history.present.designContext);
  }

  return (
    <div className="workbench-shell">
      <header className="workbench-command-bar">
        <Brand />
        <button aria-controls={dockView === "design-brief" ? "workbench-utility-dock" : undefined} aria-expanded={dockView === "design-brief"} aria-label={`Open Design Brief: ${getDesignBriefTitle(editorState.designContext)}`} aria-pressed={dockView === "design-brief"} className="workbench-document-title" onClick={() => openDock("design-brief")} ref={designBriefToggleRef} title={getDesignBriefTitle(editorState.designContext)} type="button">
          <FileText aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0 truncate">{getDesignBriefTitle(editorState.designContext)}</span><span className="brief-action">Design Brief</span>
        </button>
        <div className="workbench-command-actions" role="group" aria-label="Workspace actions">
          <div aria-label="History controls" className="workbench-history" role="group">
            <button aria-label="Undo" title="Undo" className="workbench-command" disabled={!undoIsAvailable} onClick={() => navigateHistory("undo")} type="button">
              <Undo2 aria-hidden="true" className="size-4" /><span>Undo</span>
            </button>
            <button aria-label="Redo" title="Redo" className="workbench-command" disabled={!redoIsAvailable} onClick={() => navigateHistory("redo")} type="button">
              <Redo2 aria-hidden="true" className="size-4" /><span>Redo</span>
            </button>
          </div>
          <AutoLayoutButton disabled={!autoLayoutIsAvailable} onAutoLayout={handleAutoLayout} />
          <button aria-label="Fit view" className="workbench-command" disabled={components.length === 0} onClick={() => setFrameRequest({ ...editorState })} type="button">
            <Maximize2 aria-hidden="true" className="size-4" /><span>Fit view</span>
          </button>
        </div>
      </header>
      <div className="workbench-notices">
        {viewState.status === "ready" && viewState.saveFailure !== null ? (
          <div
            className="flex items-center justify-between gap-3"
            role="alert"
          >
            <p className="text-sm text-danger">Changes are not saved.</p>
            <button
              className="h-9 shrink-0 rounded-md border border-border bg-surface px-3 text-xs font-semibold text-text-primary transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={handleRetrySave}
              type="button"
            >
              Retry
            </button>
          </div>
        ) : viewState.status === "recovery-required" ? (
          <div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-danger">{recoveryDescription}</p>
              <button
                className="h-9 shrink-0 rounded-md border border-danger bg-surface px-3 text-xs font-semibold text-danger transition-colors hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                onClick={handleResetSavedWorkspace}
                type="button"
              >
                Reset saved workspace
              </button>
            </div>
            {viewState.resetFailure !== null ? (
              <p className="mt-2 text-sm text-danger" role="alert">
                Could not clear saved workspace. Try again.
              </p>
            ) : null}
          </div>
        ) : memoryOnlyNotice ? (
          <p
            className="text-sm text-text-secondary"
            role="status"
          >
            {memoryOnlyNotice}
          </p>
        ) : null}

        {viewState.componentCreationRejection ? (
          <p className="text-sm text-danger" role="alert">
            Could not create component. Try again.
          </p>
        ) : null}

        {viewState.autoLayoutFailure ? (
          <p className="text-sm text-danger" role="alert">
            {AUTO_LAYOUT_FAILURE_MESSAGE}
          </p>
        ) : null}

        {connectionRejection ? (
          <p className="text-sm text-danger" role="alert">
            {getAddConnectionErrorMessage(connectionRejection)}
          </p>
        ) : null}

        {pendingSourceName !== null ? (
          <p className="text-sm text-text-secondary" role="status">
            {getPendingPointerConnectionStatus(pendingSourceName)}
          </p>
        ) : null}

        <p aria-live="polite" className="sr-only" role="status">{viewState.announcement ?? ""}</p>
        <p aria-live="polite" className="sr-only" role="status">
          {dockView !== "ai" && generationReview.status === "review"
            ? "Architecture draft ready. Review it before applying."
            : ""}
        </p>
        <p aria-live="polite" className="sr-only" role="status">
          {dockView !== "ai" && voiceState.status === "transcript-ready" ? "Transcript ready. Open Generate architecture to review it." : ""}
        </p>
        <p aria-live="polite" className="sr-only" role="status">
          {dockView !== "review" && architectureReview.status === "ready" ? "Grounded review ready. Open Review to inspect it." : dockView !== "review" && architectureReview.status === "error" ? "Grounded review could not be completed. Open Review for details." : ""}
        </p>
      </div>

      {practice && <div className="practice-strip">
        <span><strong>Practice copy</strong> · Changes lost on reload</span>
        <button type="button" className="tool" disabled={nodeDragIsActive || pngPreparing} onClick={exitPractice}>{firstVisit ? "Exit example" : "Return to workspace"}</button>
      </div>}
      <div className="workbench-body">
        <nav className="switchboard" aria-label="Workspace tools">
          <button
            aria-expanded={creationLibraryIsOpen}
            className="workbench-command"
            onClick={() => {
              if (window.matchMedia("(max-width: 1023px)").matches) {
                if (!guardVoiceDockExit() || !confirmDiscardDesignBrief()) return;
                setDockView(null);
                setDesignBriefSession(null);
              }
              setCreationLibraryIsOpen((open) => !open);
            }}
            ref={creationToggleRef}
            type="button"
          >
            <LayoutGrid aria-hidden="true" className="size-4" />
            <span>Add</span>
          </button>

          <button aria-expanded={dockView === "structure"} aria-controls={dockView === "structure" ? "workbench-utility-dock" : undefined} aria-pressed={dockView === "structure"} className="workbench-command" onClick={() => openDock("structure")} ref={structureToggleRef} type="button">
            <ListTree aria-hidden="true" className="size-4" /><span>Structure</span>
          </button>
          <button aria-expanded={dockView === "analysis"} aria-controls={dockView === "analysis" ? "workbench-utility-dock" : undefined} aria-pressed={dockView === "analysis"} className="workbench-command" onClick={() => openDock("analysis")} ref={analysisToggleRef} type="button">
            <ChartNoAxesCombined aria-hidden="true" className="size-4" /><span>Analysis</span>
          </button>

          <button className="workbench-command" ref={examplesToggleRef} aria-pressed={dockView === "examples"} type="button" onClick={() => openDock("examples")}>
            <BookOpen aria-hidden="true" className="size-4" /><span>{practice ? "Guide" : "Examples"}</span>
          </button>
          {(practice || exploration) && <button type="button" className="workbench-command"
            ref={requestsToggleRef} aria-pressed={dockView === "requests"} onClick={() => openDock("requests")}>
            <Route aria-hidden="true"/><span>Requests</span>
          </button>}
          {!practice && <div className="ai-tools" role="group" aria-label="AI tools">
            <span>AI tools</span>
          <button aria-expanded={dockView === "review"} aria-controls={dockView === "review" ? "workbench-utility-dock" : undefined} aria-pressed={dockView === "review"} className="workbench-command" onClick={() => openDock("review")} ref={reviewToggleRef} type="button">
            <ClipboardList aria-hidden="true" className="size-4" /><span>Review</span>
          </button>
          <button aria-label="Generate architecture" aria-expanded={dockView === "ai"} aria-controls={dockView === "ai" ? "workbench-utility-dock" : undefined} aria-pressed={dockView === "ai"} className="workbench-command workbench-command--generate" onClick={() => openDock("ai")} ref={generationToggleRef} type="button">
            <Sparkles aria-hidden="true" className="size-4" /><span>Generate</span>
          </button>

          </div>}
        </nav>
        <aside aria-label="Creation library" className={`workbench-library ${creationLibraryIsOpen ? "is-open" : ""}`}>
          <div className="workbench-pane-heading">
            <h2>Components</h2>
            <button aria-label="Close creation library" className="workbench-pane-close workbench-mobile-close" onClick={() => { setCreationLibraryIsOpen(false); creationToggleRef.current?.focus(); }} ref={creationCloseRef} type="button"><X aria-hidden="true" className="size-4" /></button>
          </div>
          <ComponentTypePicker onAddComponent={(kind) => {
            handleAddComponent(kind);
            if (window.matchMedia("(max-width: 1023px)").matches) {
              setCreationLibraryIsOpen(false);
              creationToggleRef.current?.focus();
            }
          }} />
          <div className="boundary-create-entry mt-3 border-t border-border pt-2">
            <button aria-label="Create boundary" className="flex min-h-10 w-full min-w-0 items-center gap-3 rounded-sm px-2.5 text-left text-sm text-text-primary hover:bg-chrome-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50" disabled={boundaryEditDisabled} onClick={openBoundaryCreation} type="button">
              <PanelsTopLeft aria-hidden="true" className="size-4 shrink-0" /><span>Boundary</span>
            </button>
          </div>
        </aside>

        {dockView !== null ? (
          <aside aria-label={`${dockView === "requests" ? "Requests" : dockView === "ai" ? "AI" : dockView === "review" ? "Review" : dockView === "analysis" ? "Analysis" : dockView === "design-brief" ? "Design Brief" : dockView === "document-import" ? "Import document" : dockView === "inspect" ? "Inspector" : dockView === "examples" ? practice ? "Guide" : "Examples" : dockView.startsWith("boundary-") ? "Boundary" : "Structure"} utility panel`} className="workbench-dock" id="workbench-utility-dock">
            <div className="workbench-pane-heading">
              <h2>{dockView === "requests" ? "Requests" : dockView === "ai" ? "Generate architecture" : dockView === "review" ? "Grounded review" : dockView === "analysis" ? "Analysis" : dockView === "design-brief" ? "Design Brief" : dockView === "document-import" ? "Import document" : dockView === "boundary-create" ? "Create boundary" : dockView === "boundary-details" ? "Boundary details" : dockView === "inspect" ? "Inspector" : dockView === "examples" ? practice ? "Guide" : "Examples" : "Structure"}</h2>
              <button aria-label="Close utility panel" className="workbench-pane-close" onClick={closeDock} ref={dockCloseRef} type="button"><PanelRightClose aria-hidden="true" className="size-4" /></button>
            </div>
            <div className="workbench-dock-content" key={inspectedId ?? dockView}>
              {dockView === "ai" || dockView === "review" ? <ArchitectureAiAccessPanel access={aiAccess} /> : null}
              {dockView === "ai" ? (
                <ArchitectureGenerationPanel
                  review={generationReview}
                  aiAccessEnabled={aiAccess.enabled}
                  voice={voiceState}
                  voiceSupported={voiceSupported}
                  voiceExitMessage={voiceExitMessage}
                  applyDisabled={renameSession !== null || nodeDragIsActive}
                  onPromptChange={(prompt) => generationControllerRef.current?.setPrompt(prompt)}
                  onGenerate={() => { if (!aiAccess.enabled) return; voiceControllerRef.current?.markGenerated(); void generationControllerRef.current?.generate(); }}
                  onCancel={() => { generationControllerRef.current?.cancel(); generationToggleRef.current?.focus(); }}
                  onApply={handleApplyArchitectureProposal}
                  onDiscard={() => { generationControllerRef.current?.discard(); generationToggleRef.current?.focus(); }}
                  onSpeak={() => {
                    if (!aiAccess.enabled) return;
                    if (generationReview.prompt.length > 0 && !window.confirm("Replace the current description with a new recording? Your text will remain until transcription succeeds.")) return;
                    void voiceControllerRef.current?.start();
                  }}
                  onVoiceStop={() => { setVoiceExitMessage(null); void aiAccess.refresh().then((enabled) => {
                    if (enabled) void voiceControllerRef.current?.stop(); else voiceControllerRef.current?.cancel();
                  }); }}
                  onVoiceCancel={() => { setVoiceExitMessage(null); voiceControllerRef.current?.cancel(); }}
                  onVoiceRetry={() => { void aiAccess.refresh().then((enabled) => { if (enabled) void voiceControllerRef.current?.retry(); else voiceControllerRef.current?.cancel(); }); }}
                  onVoiceDiscard={() => { voiceControllerRef.current?.discard(); }}
                />
              ) : null}
              {dockView === "requests" && (exploration && workload && calculation
                ? <WorkloadPanel draft={workload} result={calculation} name={displayName}
                    onChange={setWorkload} onConnection={inspectConnection} onComponent={inspectComponent}
                    onBack={() => { setWorkload({ ...workload, visible: false }); showStep(exploration); }}
                    onExit={exitExploration}/>
                : exploration && resolution
                ? <RequestPanel current={exploration} resolution={resolution} graph={editorState.graph}
                    hasWorkload={!!workload}
                    onWorkload={() => {
                      setWorkload(workload ? { ...workload, visible: true } : newDraft(exploration.operation));
                      const ids = new Set(exploration.operation.paths.flatMap(p => p.steps.flatMap(stepComponents)));
                      if ([...ids].every(id => componentNamesById.has(id))) setFrameRequest({ ...editorState, ids: [...ids] });
                    }}
                    name={displayName} onChange={showStep} onExit={exitExploration}
                    onFocus={ids => setFrameRequest({ ...editorState, ids })}
                    onComponent={inspectComponent} onConnection={inspectConnection}/>
                : practice && <RequestMenu operations={[resolveShortLink]} onStart={operation => showStep(startExploration(operation))}/>)}
              {dockView === "examples" && (practice ? <Lesson
                onRequests={() => openDock("requests")}
                answer={answer} onAnswer={setAnswer} changed={practiceDirty}
                canEdit={!boundaryEditDisabled}
                canUndoLesson={history.past.at(-1)?.graph === practice.original.graph &&
                  !connections.some(c => c.id === "links-clicks") && connections.length === 6 && components.length === 8}
                onShow={id => {
                  if (boundaryEditDisabled) return;
                  const component = components.find(c => c.id === id);
                  if (!component) return;
                  setSelectedBoundaryId(null);
                  setSelectedConnectionId(null);
                  setSelectedCanvasComponentIds(new Set([component.id]));
                  setFrameRequest({ ...editorState, ids: [component.id, ...connections
                    .filter(c => c.targetComponentId === id).map(c => c.sourceComponentId)] });
                }}
                onRemove={() => {
                  const link = connections.find(c => c.id === "links-clicks");
                  if (link && !practiceDirty) handleDeleteConnection(link.id);
                }}
                onUndo={() => navigateHistory("undo")}
                onBrief={() => openDock("design-brief")}
                onClose={closeDock}
              /> : <section className="lesson">
                <h3>URL shortener</h3>
                <p>How can a short link redirect a visitor without waiting for click reporting?</p>
                <p>Explore eight components and an optional lesson in a temporary copy. Your workspace stays separate. Export practice changes before leaving to keep them.</p>
                {switchingBlocked && <p>Finish your current edit, export or voice session first.</p>}
                <button className="tool primary" type="button" disabled={switchingBlocked} onClick={enterPractice}>Open practice copy</button>
              </section>)}
              {dockView === "analysis" ? <ArchitectureAnalysisPanel graph={editorState.graph} /> : null}
              {dockView === "review" ? <ArchitectureReviewPanel
                state={architectureReview}
                aiAccessEnabled={aiAccess.enabled}
                currentKey={reviewCurrentKey}
                unavailableReason={reviewSnapshotResult !== null && !reviewSnapshotResult.ok ? reviewSnapshotResult.error.type === "review-limit-exceeded" ? `${reviewSnapshotResult.error.message} ${reviewSnapshotResult.error.detail ?? ""}` : reviewSnapshotResult.error.message : null}
                editBlocked={nodeDragIsActive || renameSession !== null}
                dirtyBriefBlocked={designBriefSession !== null && isDesignBriefDirty(designBriefSession)}
                onReview={startArchitectureReview}
                onCancel={() => { reviewControllerRef.current?.cancel(); reviewToggleRef.current?.focus(); }}
                onDiscard={() => { reviewControllerRef.current?.discard(); reviewToggleRef.current?.focus(); }}
              /> : null}
              {dockView === "design-brief" && visibleDesignBriefSession !== null ? <>
                {reviewBriefBlockMessage ? <p className="mb-3 border-l-2 border-accent pl-3 text-xs text-text-primary" role="status">Save or Cancel your Design Brief draft before reviewing. The unsaved draft will not be sent.</p> : null}
                <div className="portable-document-actions">
                  <p className="workbench-section-label">Document</p>
                  <div className="flex flex-wrap gap-2">
                    <button className="design-brief-secondary" disabled={isDesignBriefDirty(visibleDesignBriefSession) || nodeDragIsActive || renameSession !== null} onClick={() => exportCurrentDocument("json")} type="button">Export JSON</button>
                    <button className="design-brief-secondary" disabled={isDesignBriefDirty(visibleDesignBriefSession) || nodeDragIsActive || renameSession !== null} onClick={() => exportCurrentDocument("markdown")} type="button">Export Markdown</button>
                    <button className="design-brief-secondary" disabled={isDesignBriefDirty(visibleDesignBriefSession) || nodeDragIsActive || renameSession !== null || editorState.graph.getComponents().length === 0 || pngPreparing} onClick={() => { void exportCurrentDiagramPng(); }} ref={pngExportButtonRef} type="button">{pngPreparing ? "Preparing PNG…" : "Export PNG"}</button>
                    {!practice && <button className="design-brief-secondary" onClick={() => openDock("document-import")} type="button">Import JSON</button>}
                  </div>
                  {isDesignBriefDirty(visibleDesignBriefSession) ? <p className="mt-2 text-xs text-text-secondary">Save or Cancel your draft before exporting.</p> : null}
                  {editorState.graph.getComponents().length === 0 ? <p className="mt-2 text-xs text-text-secondary">Add a component to export a diagram.</p> : null}
                  {pngPreparing ? <p className="mt-2 text-xs text-text-secondary" role="status">Preparing PNG…</p> : null}
                  {portableActionError ? <p className="mt-2 text-xs text-danger" role="alert">{portableActionError}</p> : null}
                </div>
                <DesignBriefPanel
                session={visibleDesignBriefSession}
                canonical={editorState.designContext}
                saveDisabled={nodeDragIsActive}
                onChange={(field, value) => setDesignBriefSession((session) => session === null ? null : updateDesignBriefField(reconcileDesignBriefSession(session, editorState.designContext), field, value))}
                onSave={saveDesignBrief}
                onCancel={cancelDesignBrief}
                onLoadSaved={() => setDesignBriefSession(createDesignBriefSession(editorState.designContext))}
                onKeepDraft={() => setDesignBriefSession((session) => session === null ? null : { ...session, baseline: editorState.designContext, error: null })}
                />
              </> : null}
              {dockView === "document-import" ? <PortableDocumentImportPanel
                hasVoiceWork={voiceState.status !== "idle"}
                replaceDisabledReason={viewState.status === "recovery-required" ? "Reset the invalid saved workspace before importing." : nodeDragIsActive || renameSession !== null || pendingPointerConnectionSource !== null ? "Finish the current canvas action before replacing the document." : null}
                onCancel={closeDock}
                onReplace={replaceFromPortableDocument}
              /> : null}
              {dockView === "boundary-create" ? <BoundaryCreationForm disabled={boundaryEditDisabled} graph={editorState.graph} initialMemberIds={boundaryCreationPrefill} key={boundaryCreationSession} onCancel={closeDock} onCreate={(name, memberIds) => {
                const id = createBoundaryId();
                const result = withCurrentBoundaryHistory(
                  (currentHistory) => recordBoundaryCreation(currentHistory, { id, name, memberComponentIds: memberIds }),
                  `Boundary ${name.trim()} created. Undo is available.`,
                );
                if (result.ok) {

                  setSelectedBoundaryId(id);
                  setSelectedConnectionId(null);
                  setSelectedCanvasComponentIds(new Set());
                  setDockView("boundary-details");
                }
                return result;
              }} /> : null}
              {dockView === "boundary-details" ? detailsBoundary ? <BoundaryDetails onInspect={inspectComponent} displayName={displayName}
                onFocus={() => setFrameRequest({ ...editorState, ids: boundaryNodes.filter(n => n.data.boundaryId === detailsBoundary.id).map(n => n.id) })}
                boundary={detailsBoundary} disabled={boundaryEditDisabled} graph={editorState.graph} key={detailsBoundary.id} onBack={() => { setDockView("structure"); }} onDelete={() => {
                const result = withCurrentBoundaryHistory((currentHistory) => recordBoundaryDeletion(currentHistory, detailsBoundary.id), `Boundary ${detailsBoundary.name} deleted. Components and connections remain. Undo is available.`);
                if (result.ok) { setSelectedBoundaryId(null); setDockView("structure"); }
                return result;
              }} onRename={(name) => withCurrentBoundaryHistory((currentHistory) => recordBoundaryRename(currentHistory, detailsBoundary.id, name), `Boundary renamed to ${name.trim()}. Undo is available.`)} onAssign={(componentId) => withCurrentBoundaryHistory((currentHistory) => recordBoundaryMembershipChange(currentHistory, componentId, detailsBoundary.id), "Component added to boundary. Undo is available.")} onRemove={(componentId) => withCurrentBoundaryHistory((currentHistory) => recordBoundaryMembershipChange(currentHistory, componentId, null), "Component removed from boundary. Undo is available.")} /> : <div><p className="text-sm text-text-secondary">This boundary no longer exists.</p><button className="mt-2 text-sm text-accent-ink underline" onClick={() => setDockView("structure")} type="button">Back to Structure</button></div> : null}
              {dockView === "inspect" && <Inspector
                component={inspectedComponent}
                connection={inspectedRow?.connection}
                components={components}
                connections={connections}
                boundary={inspectedComponent ? editorState.graph.getBoundaryContainingComponent(inspectedComponent.id) ?? undefined : undefined}
                name={displayName}
                onComponent={inspectComponent}
                onBoundary={openBoundaryDetails}
                onConnection={inspectConnection}
                onLesson={practice && !practiceDirty ? () => openDock("examples") : undefined}
                onStructure={() => openDock("structure")}
                onFocus={ids => setFrameRequest({ ...editorState, ids })}
                onConnect={(sourceComponentId, targetComponentId) => submitConnection({
                  id: createConnectionId(), kind: "generic", sourceComponentId, targetComponentId,
                }, true)}
              >
                {calculation ? <WorkloadInspection result={calculation} name={displayName}
                    component={inspectedComponent?.id} connection={inspectedRow?.connection.id}
                    onReturn={() => openDock("requests")}/> :
                  workload?.visible ? <button className="tool" type="button" onClick={() => openDock("requests")}>Back to workload</button> :
                  exploration ? <PathAction resume onClick={() => openDock("requests")}/> :
                  !practice && inspectedRow && (supportsRequestLink(inspectedRow.connection)
                    ? <PathAction resume={false} onClick={() => {
                        const path = startTemporaryPath(editorState.graph, inspectedRow.connection.id);
                        if (path) showStep(path);
                      }}/>
                    : <p>Temporary paths support Request/response, Data access and Async messaging links.</p>)}
                <ul>{inspectedComponent ? componentRow(inspectedComponent) : inspectedRow && connectionRow(inspectedRow)}</ul>
              </Inspector>}
              {dockView === "structure" ? (
        <div className="space-y-6">
          <input type="search" className="structure-search" aria-label="Search Structure" placeholder="Search by name, type or ID" value={query} onChange={event => setQuery(event.target.value)} />
          {searched && <p role="status" className="text-sm text-text-secondary">{matchingBoundaries.length + matchingComponents.length + matchingConnections.length} matches</p>}
          {matchingBoundaries.length > 0 ? (
            <section>
              <h3 className="workbench-section-label">Boundaries</h3>
              <ul aria-label="Boundaries" className="mt-1 divide-y divide-border/60">
                {matchingBoundaries.map((boundary) => (
                  <li className="min-w-0 py-1 text-sm" key={boundary.id}>
                    <button aria-label={`Open boundary ${getBoundaryDisplayName(boundary, boundaries)} (${boundary.memberComponentIds.length} ${boundary.memberComponentIds.length === 1 ? "member" : "members"})`} aria-current={activeSelectedBoundaryId === boundary.id ? "true" : undefined} className="flex min-h-9 w-full min-w-0 items-center justify-between gap-2 rounded-sm px-1 text-left hover:bg-chrome-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50" disabled={boundaryEditDisabled} onClick={() => openBoundaryDetails(boundary.id)} type="button">
                      <span className="min-w-0 truncate text-text-primary" title={getBoundaryDisplayName(boundary, boundaries)}>{boundary.name}{boundaries.some((other) => other.id !== boundary.id && other.name === boundary.name) ? <span className="block truncate font-mono text-xs text-text-muted">{boundary.id}</span> : null}</span>
                      <span className="shrink-0 text-xs text-text-secondary">{boundary.memberComponentIds.length} {boundary.memberComponentIds.length === 1 ? "member" : "members"}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <div>
            <h3 className="workbench-section-label">
              Components
            </h3>
            {matchingComponents.length > 0 ? (
              <ul
                aria-label="Components"
                className="mt-1 divide-y divide-border/60"
              >
                {matchingComponents.map(componentRow)}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-text-muted">
                {searched ? "No matching components." : "No components yet."}
              </p>
            )}
          </div>

          <div>
            <h3 className="workbench-section-label">
              Connections
            </h3>
            {matchingConnections.length > 0 ? (
              <ul
                aria-label="Connections"
                className="mt-1 divide-y divide-border/60"
              >
                {matchingConnections.map(connectionRow)}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-text-muted">
                {searched ? "No matching connections." : "No connections yet."}
              </p>
            )}
          </div>
        </div>
              ) : null}
            </div>
          </aside>
        ) : null}

      <div className="workbench-canvas" ref={diagramCaptureRootRef}>
        {components.length === 0 && !creationLibraryIsOpen && !dockView && <div className="blank-start">
          <h2>Add your first component</h2>
          <p>Start with a client or a service. Connect two components using their side handles or the inspector.</p>
          <button className="tool primary" type="button" onClick={() => creationToggleRef.current?.click()}>Choose a component</button>
        </div>}
        <StaticDiagram
          key={practice ? "practice" : "workspace"}
          emphasis={pngPreparing ? undefined : emphasis}
          traffic={!pngPreparing && workload?.overlay && calculation?.ok ? calculation.traffic : undefined}
          metric={workload?.metric}
          onInspectComponent={protectPanel ? undefined : inspectComponent}
          onInspectConnection={protectPanel ? undefined : inspectConnection}
          onInspectBoundary={protectPanel ? undefined : openBoundaryDetails}
          selectedConnectionId={dockView === "requests" ? null : selectedConnectionId}
          onClearInspection={() => {
            if (renameSession || pendingPointerConnectionSource) return;
            if (dockView === "inspect" || dockView === "boundary-details") setDockView(null);
            setSelectedConnectionId(null);
            setSelectedBoundaryId(null);
            setSelectedCanvasComponentIds(new Set());
          }}
          selectedComponentIds={selectedCanvasComponentIds}
          selectedBoundaryId={activeSelectedBoundaryId}
          boundaryNodes={boundaryNodes}
          onBoundarySelected={handleBoundarySelected}
          onBoundaryDelete={handleBoundaryDelete}
          onBoundaryDragStart={handleBoundaryDragStart}
          onBoundaryDragStop={handleBoundaryDragStop}
          onBoundaryPositionChange={handleBoundaryPositionChange}
          onBoundaryKeyboardMove={handleBoundaryKeyboardMove}
          onSelectedNodesDelete={handleDeleteSelectedComponents}
          canDeleteSelectedNodes={() =>
            canDeleteSelectedCanvasComponents(
              renameSession !== null,
              dragStartHistoryRef.current !== null,
              isEditableKeyboardTarget(document.activeElement),
            )
          }
          canvasNodeFocusRequest={canvasNodeFocusRequest}
          canvasRename={canvasRename}
          activeRenameComponentId={activeRenameComponentId}
          nodes={nodes}
          frameRequest={frameRequest}
          finishFrame={finishFrame}
          fitViewRequestId={viewState.fitViewRequestId ?? 0}
          edges={edges}
          onConnect={handleConnect}
          pendingPointerConnectionSource={pendingPointerConnectionSource}
          onPointerAnchorActivated={handlePointerAnchorActivated}
          onPointerConnectionCancelled={() =>
            setPendingPointerConnectionSource(null)
          }
          onNodeDragStart={handleNodeDragStart}
          onNodeDragStop={handleNodeDragStop}
          onNodeRenameRequested={handleNodeRenameRequested}
          onNodesChange={handleNodesChange}
        />
      </div>
      </div>
    </div>
  );
}
