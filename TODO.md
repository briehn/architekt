# Architekt TODO

## R1 • Public manual editor

* [x] **R0 and publication.** [PR #1](https://github.com/briehn/architekt/pull/1) merged with the accepted tree. [Post-merge CI](https://github.com/briehn/architekt/actions/runs/52074099533) passed both audits, type checking, lint, 1,218 unit tests, the production build and 75 browser tests. The disposable Redis fixture was skipped.
* [x] **R1.** The [first production release](https://github.com/briehn/architekt/commit/cf8aef017df75ae65ba69184310f8698dab4aa3c) established anonymous editing, recovery, local exports and AI denial. It remains the verified previous deployment for M1C.

## Switchboard release and next steps

* [x] **R2A publication.** [PR #3](https://github.com/briehn/architekt/pull/3) merged at `aeea09e47161fba50b0154288b3102addfc6ea85`. [Master CI](https://github.com/briehn/architekt/actions/runs/52082473492) passed. The response headers shipped with M1C.
* [ ] **R2B activation deferred indefinitely.** Keep funded AI disabled. This work does not gate M1.
* [x] **M1A direction accepted.** Switchboard with optional guided practice and an expandable library.
* [x] **M1B accepted.** First-command Fit, panel focus, contextual inspection, searchable Structure, responsive tools and isolated practice with an optional lesson.
* [x] **M1C released.** [PR #4](https://github.com/briehn/architekt/pull/4) combined R2A and Switchboard at `e7ca1754e1383e5b6cdea39840eb60f078df0ed9`. [Post-merge CI](https://github.com/briehn/architekt/actions/runs/52093741213) passed with the real Redis fixture skipped. See the [M1C record](docs/public-demo-runbook.md#m1c-release).
* [x] **M2 released.** [PR #6](https://github.com/briehn/architekt/pull/6) shipped the [request walkthrough](README.md#follow-a-request), both cache paths, separate reporting, invalidation and temporary paths. [Release checks and recovery](docs/public-demo-runbook.md#m2-release) cover the public build. Overview text can be small. Dense labels and wire crossings remain possible.
* [x] **M2-PUB accepted and closed.** The [documentation change](https://github.com/briehn/architekt/pull/7) and [master CI](https://github.com/briehn/architekt/actions/runs/52103778072) complete the M2 baseline.
* [x] **M3 released.** [PR #8](https://github.com/briehn/architekt/pull/8) shipped the [workload walkthrough](README.md#estimate-traffic), population and direct demand, conditional traffic, logical payloads and temporary custom paths. [Release checks and recovery](docs/public-demo-runbook.md#m3-release) cover the public build.
* [ ] **M4 candidate.** Compare the same demand against declared sustainable capacities, instance counts and explicit balancing assumptions. Distinguish queue arrivals from processing before estimating backlog growth or recovery. [Capacity analysis](ARCHITECTURE.md#future-capacity-analysis) needs separate approval.
* [ ] **Later decisions.** Keep [durable operation and workload definitions and a possible V6 schema](ARCHITECTURE.md#future-persistence-decision) separate. Consider compatible simultaneous workloads, optional traffic animation, explicit failures and further mobile and dense-diagram refinement.
* [ ] **Further evaluation.** Refine narrow-screen navigation, add educational examples and profile large drawings. A local 100-component, 200-connection PNG took about 9.6 seconds in one run. Verify usability with people, physical devices and actual screen readers. Investigate the historical mobile null bounding box if it recurs. It did not reproduce in the M1C checks and the cause remains unknown.

Completed milestones below describe their original behavior.

## Public demo hardening history

**Slices 1–3 complete.** The public editor is live with AI disabled. Refresh both audits for every candidate. Generate, Transcribe and Review require trusted access and shared Redis admission before provider construction. Mocked admission passed in Edge, Chrome and Brave. Server-funded AI remains blocked on R2.

* [x] Slice 1: transitive remediation, Review conditional wording, and current-state documentation cleanup
* [x] Slice 2: one-time invites, short-lived HttpOnly sessions, atomic Redis admission/reservations, operator controls, access endpoints, and fail-closed tests
* [x] Slice 3: integrate shared admission and reservation lifecycle into Generate, Transcribe, and Review; harden origin/body/cancellation handling; add Workbench access UX and mocked production-browser acceptance
* [ ] Slice 4: deploy with exact HTTPS origins and isolated managed Redis, then verify real external access, quota, kill switch, provider calls, and operational recovery
  * [x] Prepare the recruiter-facing README, current Workbench screenshot, actual URL-shortener JSON/Markdown/PNG artifacts, interview demo shot list, deployment runbook, and CI production-dependency audit.
  * [ ] **R2B requires separate approval.** Verify atomic admission against authorized disposable Redis, isolate production Redis and set up a dedicated restricted OpenAI project. Approve and verify spending safeguards. Verify production authorization, quotas, concurrency, revocation, the kill switch and funded Generate, Transcription and Grounded Review before opening access.

## Completed milestone: Grounded Architecture Review v1

**Status: Complete.** The [dated live evaluation](docs/evaluations/grounded-review-2026-10-11.md) compares ten frozen cases on Luna and Sol medium, records targeted repeats and bounds checks, and verifies the real-provider Workbench flow in Windows Chrome and Edge plus Brave smoke. Sol medium is the selected Review default. Review stays advisory and transient; server admission is implemented and funded deployment remains gated.

* [x] Slice 1: versioned review snapshot, deterministic facts, exact Design Brief excerpts, alias-only evidence catalog, strict provider-result validation, injected service, and cancellation
* [x] Slice 2: server endpoint and provider adapter with bounded requests, authoritative Analysis, safe failure mapping, and [frozen ten-case evaluation inputs](docs/evaluations/grounded-review-v1-fixtures.json) with [rubric](docs/evaluations/grounded-review-v1-rubric.md)
* [x] Slice 3: transient Workbench review interaction and mocked-response browser acceptance in installed Windows Edge, Chrome, and Brave
* [x] Slice 4: live quality evaluation using the frozen ten-case set and milestone closeout

## Completed milestone: Voice-to-Architecture v1

**Status: Complete.** English voice input is verified on Windows desktop with a physical microphone in Google Chrome, Microsoft Edge, and Brave, with the user reviewing/editing transcription before it enters the existing architecture-proposal flow. The UI was also verified around 390px. Mobile microphone behavior, Safari, Firefox, macOS, multilingual transcription, and actual screen-reader speech remain unverified.

### Slice 1: Transcription service and server endpoint

* [x] Define provider-independent, validated transcription input/output and safe failure categories
* [x] Add bounded WebM/Opus and MP4/AAC HTTP admission with minimal container checks
* [x] Add server-only `gpt-transcribe` adapter with in-memory upload, timeout, cancellation, and zero retries
* [x] Cover application, provider, route, and existing-generation regressions

### Completed slices

* [x] Slice 2: Browser recording, editable transcript, existing generation handoff, and Workbench UX, verified with synthetic media and mocked provider responses
* [x] Slice 3: Real microphone/browser acceptance, quality evaluation, and milestone closeout; see `docs/evaluations/voice-to-architecture-2026-10-03.md`

## Completed milestone: Portable Architecture Documents

**Status: Complete.** JSON export and strict, previewed full-document import, deterministic Markdown export, and complete-diagram PNG export passed cross-format acceptance with actual downloads in installed Windows Chrome, Edge, and Brave. The dated [acceptance record](docs/evaluations/portable-documents-2026-10-04.md) includes the 100-component/200-connection export and explicit unverified platforms.

### Slice 1: JSON export and safe import

* [x] Export the complete canonical V5 document as readable UTF-8 JSON with a safe title-based filename
* [x] Read bounded user-selected files, validate through the V1–V5 codec, and preview before any edit
* [x] Replace the entire document only on confirmation, with one-step Undo/Redo and ordinary autosave
* [x] Verify dirty-draft, drag, accessibility, responsive, and production-browser behavior

### Slice 2A: Markdown export and shared utilities

* [x] Export deterministic, escaped Markdown from committed ArchitectureGraph and DesignContext only
* [x] Share safe title-based filenames and browser Blob download cleanup with JSON export
* [x] Verify duplicate names, stable ordering, empty documents, dirty drafts, and browser downloads

### Completed slices

* [x] Slice 2B: Complete-diagram, stable-light PNG export with bounded local rasterization
* [x] Slice 2C: Cross-format browser acceptance and milestone closeout

## Completed milestone: Design Brief + Decision Rationale

**Status: Complete.** Slice 1 establishes canonical document context, V5 persistence, and history. Slice 2 adds the restrained Workbench editor and browser acceptance.

### Slice 1: Design Context model, V5 persistence, and history foundation

* [x] Add immutable, plain-text document-level DesignContext with typed validation and explicit whole-context replacement
* [x] Preserve context across graph, layout, movement, boundary, and AI Apply operations; include committed edits in one-step Undo/Redo
* [x] Persist and strictly restore V5 context; migrate V1–V4 to empty context without eager writes
* [x] Treat context-only documents as canonical work, include context in autosave/page-hide checks, and clear it on full Reset
* [x] Keep deterministic Analysis graph-only and cover validation, persistence, history, AI, movement, and recovery regressions

### Slice 2: Design Brief interaction

* [x] Add a restrained Workbench brief surface with transient whole-brief draft and explicit Save/Cancel, using the Slice 1 validation and history operations; block Save during an active drag transaction
* [x] Verify editing, keyboard/accessibility, narrow layouts, unsaved-draft handling, and browser persistence/Undo acceptance

## Completed checkpoint: Release readiness and portfolio packaging

**Status: Complete.** At this checkpoint, Design Brief + Decision Rationale had started with its canonical foundation.

* [x] Add viewport-only Fit view for components and non-empty boundaries, including with the utility dock open on narrow screens
* [x] Refresh the product-led README, three-minute demo, and prepared local fallback
* [x] Capture real current Workbench, boundary, and AI review screenshots under `docs/screenshots/`
* [x] Add GitHub Actions validation and five small production-browser smoke tests, including durable recovery Reset
* [x] Flush pending local edits on navigation/page hiding and verify immediate refresh plus failed-write Retry
* [x] Reconcile accessibility claims with the verification actually performed; screen-reader speech remains unverified
* [x] Audit the editor coordination seam and public AI abuse exposure without broadening this pass into a refactor or account system

## Completed milestone: Schematic Workbench visual overhaul

**Status: Complete and approved.** Phases 1–2.1 establish the compact editor shell and polished diagram drawing language. Empty boundaries remain canonical and listed in Structure; they have no canvas rectangle.

### Phase 1: Editor shell and visual foundations

* [x] Move high-level actions into a compact command bar and nine component kinds into a narrow labeled library
* [x] Move existing Structure, Analysis, and AI workflows into a bounded, independently scrolling utility dock without changing their domain behavior
* [x] Keep the canvas height stable as utility views open, close, and switch
* [x] Provide lower-sheet creation and utility access at narrow widths with keyboard-accessible close/focus behavior
* [x] Establish quieter chrome, compact radii, restrained borders, and unboxed Structure rows in light and dark palettes
* [x] Complete Phase 1 browser acceptance and validation: light desktop and 390px production views, dark responsive view, isolated boundary/empty workspace, AI review, editing/Undo, focused/full tests, lint, build, diff check, and source design detector

### Phase 2: Drawing-language refinement

* [x] Refine node, edge, anchor, selection/focus, canvas, and non-empty boundary presentation without changing graph or interaction semantics
* [x] Keep the 176 x 72 fallback and existing measured node dimensions after browser inspection
* [x] Validate the drawing language with a temporary 20-component, 24-connection fixture: two non-empty boundaries, an empty boundary, reciprocal pairs, cross-boundary edges, Auto-Layout, light/dark, desktop, and 390px
* [x] Verify boundary and component dragging, keyboard boundary movement, roving anchor focus and connection creation, selection, rename, kind edits, and Undo

### Phase 2.1: Diagram visual polish

* [x] Quiet idle anchors while preserving 32px targets and clear hover, selection, focus, and pending states
* [x] Make kind metadata secondary and tighten node content without changing measured dimensions or fallback geometry
* [x] Reduce edge and arrowhead weight while preserving semantics and reciprocal rendering; simplify the creation library to one Components heading
* [x] Complete focused regressions, full validation, and light/dark desktop/mobile browser acceptance

## Completed milestone: Generic Architecture Boundaries / Groups

**Status: Complete.** Slices 1–5 establish canonical one-level membership, V4 persistence/history, derived canvas containment and group movement, boundary-aware explicit Auto-Layout, and accessible creation/membership management in the Schematic Workbench. Nested/overlapping membership, provider-specific semantics, AI-generated boundaries, boundary-aware Analysis, boundary-to-boundary canonical connections, automatic visual-containment membership, obstacle-aware routing, and collaborative grouping remain deferred.

### Slice 1: Boundary domain foundation

* [x] Add branded BoundaryId and generic ArchitectureBoundary with one authoritative member list
* [x] Validate IDs, names, existing members, duplicate members, and exclusive membership in immutable graph operations
* [x] Support atomic assignment/transfer, boundary rename/deletion, and component-deletion membership cleanup
* [x] Canonicalize member IDs in ordinal order and protect graph snapshots from caller-owned arrays
* [x] Cover new behavior and existing component/connection regressions with focused domain tests

### Slice 2: Persistence and editor operations

* [x] Add V4 persistence with V1–V3 read compatibility and validated boundary restoration
* [x] Add pure editor operations and snapshot-history integration for boundary membership
* [x] Verify AI Apply replaces boundaries atomically and Undo restores them

### Slice 3: Derived geometry, renderer, and movement

* [x] Derive boundary geometry from canonical membership, component positions, and valid measurements without persisting renderer dimensions
* [x] Render non-empty top-level boundaries behind components and edges without React Flow parent relationships
* [x] Support exclusive selection, header drag, keyboard movement, deletion, one-step history, and focused tests

### Slice 4: Boundary-aware two-pass Auto-Layout

* [x] Arrange members inside each non-empty boundary, then arrange derived blocks with ungrouped components
* [x] Preserve exact ungrouped coordinates, canonical component-only positions, and one-step history
* [x] Cover grouped topology, deterministic ordering, failure atomicity, scale, and browser behavior

### Slice 5: Membership UI and final acceptance

* [x] Add creation, rename, deletion, and explicit membership editing controls without geometry-based membership inference
* [x] Complete browser accessibility, responsive, theme, and interaction acceptance for those controls
* [x] Close the overall boundary milestone after final validation

## Completed milestone: Deterministic Architecture Analysis

**Status: Complete.** Slices 1–3 provide deterministic graph observations and cautious relationship-review questions in a read-only editor disclosure. Findings are derived from the current graph and are neither saved nor added to history.

### Slice 1: Pure topology analysis

* [x] Add a framework-independent `analyzeArchitecture(graph)` API with typed summary, per-component degree counts, and structured findings
* [x] Report grouped isolated components, disconnected weak regions, and directed cyclic regions with one valid cycle witness per strongly connected region
* [x] Produce canonical ordering and deterministic finding keys independent of graph insertion order
* [x] Keep factual wording separate from typed evidence; preserve graph, history, and persistence boundaries
* [x] Cover topology, false cycle counterexamples, references, determinism, graph immutability, and a 100-node / 198-edge fixture

### Slice 2: Relationship-review findings

* [x] Report explicit Client → Database connections with directed endpoint kinds, connection kind, and current-name wording
* [x] Report pairs with two opposite Request/response connections once, while retaining their separate cyclic-region observation
* [x] Disambiguate duplicate names, keep keys stable across renames, and test insertion order and semantic counterexamples

### Slice 3: Editor presentation and acceptance

* [x] Add a restrained, accessible analysis disclosure to the editor and complete browser acceptance

## Completed milestone: AI Architecture Generation

**Status: Complete.** Steps 1–4 are implemented and accepted for the controlled-access application. Live quality evaluation retains `gpt-6-luna` with medium reasoning. See [Step 4 evidence and limitations](docs/evaluations/ai-generation-2026-10-01.md).

### Step 1: Architecture proposal contract and translation

* [x] Define bounded proposal-local components, connections, summary, and assumptions using existing kinds
* [x] Reject malformed/extra fields and invalid proposal semantics through one runtime parser
* [x] Translate with application-owned IDs through public graph operations, returning no partial graph
* [x] Add representative systems, validation, deterministic translation, and atomic failure tests
* [x] Verify 111 proposal tests, 62 ArchitectureGraph regression tests, 663 full-suite tests, quiet lint, production build, and diff checks

### Step 2: Server generation boundary

* [x] Validate exact prompt-only requests with prompt and streamed raw-body limits
* [x] Add a provider-independent service, safe typed failures, and final parser/domain admission
* [x] Add a lazy server-only OpenAI Responses adapter with strict Structured Outputs and bounded execution
* [x] Add POST `/api/architecture/generate` without editor, history, layout, or persistence effects
* [x] Add network-free service, SDK-seam, schema contract, and Route Handler coverage
* [x] Verify 208 focused tests (97 generation + 111 proposal regressions), 760 full-suite tests, quiet lint, production build with configuration absent, client-boundary inspection, diff check, and zero production audit vulnerabilities
* [x] Smoke-test the built app without a key: home 200, generation 503, invalid prompt 400, unsupported GET 405; no real provider call

### Step 3: Transient proposal review and explicit Apply

* [x] Add compact prompt, loading/Cancel, safe errors, AI draft review, Apply, and Discard while keeping the canvas primary
* [x] Abort and invalidate cancelled requests; ignore late and post-unmount completions
* [x] Prepare real IDs, a full domain graph, fallback-sized Auto-Layout, and replacement editor state before one history commit
* [x] Preserve the workspace on Apply failure; clear stale renderer/UI state on success; use ordinary undo/redo and V3 autosave
* [x] Verify transient and atomic behavior with mocked generation, 772 full-suite tests, quiet lint, build, diff check, and UI/design detector
* [x] Resolve the Step 3 production audit finding for Next.js 16.3.5 in the separate security maintenance slice by updating Next.js and `eslint-config-next` to 16.3.8; the production audit now reports zero vulnerabilities.

### Step 4: Live generation quality evaluation and browser acceptance

* [x] Evaluate the fixed seven prompts with real Luna medium requests and the real editor
* [x] Compare all seven identical prompts with Sol medium after clarifying semantic definitions; preserve proposals, timings and token usage
* [x] Retain Luna medium based on useful draft quality and cost; document model limitations rather than claim validated designs
* [x] Verify review/Apply, one-step undo/redo, reload, failure preservation, keyboard operation and editor regressions
* [x] Fix collapsed canvas space, replacement/Undo copy, draft-ready status, primary-action contrast and Generate/Cancel focus continuity
* [x] Spot-check dark, forced light palette and narrow viewport; record unavailable screen-reader speech and OS-switch verification
* [x] Run focused/full tests, quiet lint, production build, diff check and production audit

## Completed milestone: Adaptive Multi-Side Connection Anchors

**Status: Complete.** Implementation, architecture audit, automated verification, and manual browser acceptance are complete.

### Completed

* [x] Share the finite-positive size policy and 176 x 72 fallback with Auto-Layout; preserve exact layout fixtures
* [x] Add pure deterministic dimension-aware candidate-pair geometry, including mixed sides and reciprocal reversal symmetry
* [x] Derive four shared renderer handle IDs under React Flow loose connection mode
* [x] Render reciprocal pairs on one shared center path with opposite target arrowheads and separately offset semantic labels; preserve canonical direction
* [x] Share one transient pending-source controller across click/tap and keyboard activation, alongside native drag
* [x] Add one roving anchor Tab stop per node, arrow navigation, accessible names/instructions, and shared status feedback
* [x] Verify unchanged graph invariants, V3 shape, legacy restoration, generic history, and renderer-only metadata
* [x] Audit O(nodes + edges) derivation and exercise a 100-node / 198-edge fixture without timing-sensitive thresholds
* [x] Close audit gaps: disable anchors during list-origin rename, expose disabled semantics, and stop anchor double-click from starting rename
* [x] Update architecture, product, design, and README capability documentation

### Live acceptance gate

* [x] Four restrained marks, practical hit areas, hover/focus clarity, and unchanged node dimensions
* [x] Native drag from each side: correct source/target, Generic kind, exactly one add, no trailing-click draft
* [x] Two-step click/tap from all sides; same-source switching; empty-canvas/Escape cancellation; duplicate rejection; reciprocal creation
* [x] Real Tab/Shift+Tab order, initial right side, arrow focus movement without node movement, Enter/Space completion, and no focus trap
* [x] Pointer/keyboard switching, unchanged undo/redo shortcuts, accessible names/instructions, duplicate-name disambiguation, and actual announcements
* [x] Triangle and central Service with Client/Cache/Database/Queue; fan-in/out and shared-side edges; correct arrows and readable labels
* [x] Movement across side thresholds, one drag history entry, undo/redo attachment, Auto-layout followed by manual movement
* [x] Shared reciprocal path with arrowheads at both ends and different semantic labels on opposite sides; deleting reverse restores built-in rendering
* [x] List/canvas rename disables anchors; Save/Cancel restores them; longer names remeasure without movement or extra history
* [x] Light/dark focus states, narrow canvas, short/long edges, label readability, and restrained visual density
* [x] Meaningful touch emulation or device testing without hover dependency (desktop clicks are not touch acceptance)
* [x] Pending-state behavior after focus leaves canvas; explicit Escape/canvas-click cancellation remains supported

Canvas-exit cancellation remains intentionally absent: navigation between node anchors works, and acceptance did not justify blur heuristics. The live acceptance gate is complete. No next milestone is started by this closeout.

### Deferred

Canonical named/provider/service ports, protocol/per-port validation, persisted or manually locked sides, additional same-ordered-pair edges, routing/orthogonal routing/obstacle avoidance, editable Bezier controls, label collision handling, grouped/nested boundaries, topology linting, and AI generation remain separate decisions. Existing Auto-Layout deferrals (animation, automatic/incremental layout, pinning, orientation, semantic weighting, worker execution, and viewport persistence) remain unchanged. Impeccable tooling and its stale generated sidecar remain deferred maintenance.

## Completed milestone: Project foundation

### Goal

Establish a clean, working application foundation before introducing diagramming, state management, persistence, or AI features.

**Milestone status: Complete.**

### Completed tasks

* [x] Scaffold the Next.js application
* [x] Enable TypeScript, Tailwind CSS, ESLint, the App Router, and the `src/` directory
* [x] Add repository-level coding-agent instructions
* [x] Replace the generated starter page with a minimal Architekt application shell
* [x] Replace the generated README with an Architekt-specific README
* [x] Create the initial architecture documentation
* [x] Verify the application with lint and production build commands

## Completed milestone: Domain graph foundation

### Goal

Establish the smallest useful framework-independent domain graph: architecture components, connections between them, explicit invariants, and deterministic operations verified by meaningful tests.

The domain graph remains independent from React, Next.js, React Flow, Zustand, persistence, and AI concerns.

**Milestone status: Complete.**

### Completed tasks

* [x] Define a minimal architecture component with stable identity and a human-readable name
* [x] Define a minimal directional connection between two architecture components, including the identity needed by supported operations
* [x] Define an immutable graph aggregate that owns components and connections as canonical domain state
* [x] Decide and document the initial graph invariants:
  * component and connection identifier uniqueness
  * endpoint validity
  * duplicate-connection policy
  * self-connection policy
  * component-removal behavior
* [x] Decide how domain operations report predictable success and rejection outcomes without coupling behavior to a UI or framework
* [x] Implement the deterministic operation set needed to create and modify the graph while preserving the adopted invariants
* [x] Configure Vitest and add the `npm run test` script for domain tests
* [x] Test meaningful success and failure behavior through the domain model's public API, including invariant enforcement and removal effects (27 tests pass)
* [x] Update `ARCHITECTURE.md` with the domain decisions adopted during the milestone
* [x] Verify tests, lint, production build, and framework independence

## Not in scope

Do not implement these during this milestone:

* React Flow installation, adapters, or rendering
* React or Next.js integration with the domain graph
* Zustand or other application state management
* Zod or other external-input validation
* UI diagram editing
* Persistence or serialization design
* Authentication
* AI integration
* Capacity calculations
* Version history or undo/redo
* Collaboration
* A broad catalog or hierarchy of infrastructure component types
* Layout coordinates, visual styling, or renderer-specific metadata in the domain model

## Completion criteria

This milestone is complete when:

* The repository has a minimal graph model for components and connections
* Graph invariants are documented and enforced by deterministic domain operations
* Meaningful domain tests cover accepted operations, rejected operations, and removal behavior
* Domain tests run without React, Next.js, React Flow, a browser, persistence, or AI
* `npm run test`, `npm run lint`, and `npm run build` succeed
* `ARCHITECTURE.md` reflects the implemented domain decisions without specifying future infrastructure

## Completed milestone: Static Diagram Rendering

### Goal

Render the canonical domain graph through React Flow without making React Flow state canonical or introducing editing behavior.

**Milestone status: Complete.**

### Completed tasks

* [x] Add a renderer adapter that converts `ArchitectureGraph` components and connections into React Flow `Node[]` and `Edge[]`
* [x] Keep all renderer-specific node positions and edge shapes outside the domain graph
* [x] Render the adapted collections through `StaticDiagram`
* [x] Configure the renderer as read-only: node dragging, connecting, selecting, and edge reconnection are disabled
* [x] Preserve panning and zooming for diagram inspection
* [x] Use `fitView` to frame the supplied diagram on initial render
* [x] Add focused adapter coverage for empty graphs, deterministic mapping, directional connections, and domain immutability (4 tests pass)
* [x] Verify the full test suite (31 tests), lint, and production build

## Still out of scope

* Diagram editing and renderer-to-domain commands
* Persistence or serialization
* Custom React Flow nodes
* AI integration
* Layout logic beyond the adapter's deterministic placeholder positions

## Completed milestone: Interactive Node Movement

### Goal

Introduce the narrow client-side state boundary needed to translate future React Flow node-position changes into renderer metadata without making React Flow canonical.

**Milestone status: Complete.**

### Completed tasks

* [x] Keep renderer-specific node positions in `DiagramNodePositions`, outside the domain graph
* [x] Translate recognized React Flow position changes through a deterministic adapter
* [x] Add `ArchitectureEditor` as the Client Component that owns position state
* [x] Initialize positions once and derive React Flow nodes and edges from graph plus positions
* [x] Keep the example `ArchitectureGraph` stable across position-triggered renders
* [x] Wire `onNodesChange` through a functional React state update
* [x] Enable node dragging in React Flow while preserving the controlled position-state loop
* [x] Preserve measured node dimensions as renderer-only metadata across controlled position updates
## Completed milestone: Component Creation and Deletion

### Goal

Allow users to deliberately create and delete architecture components while preserving ArchitectureGraph as canonical structure, DiagramNodePositions as canonical layout, and React Flow as a controlled derived renderer.

**Milestone status: Complete.**

### Completed tasks

* [x] Reject blank component names as a domain invariant
* [x] Add immutable layout helpers for new and removed component positions
* [x] Add immutable cleanup for renderer-only node measurements
* [x] Coordinate graph, layout, and renderer metadata through pure ArchitectureEditorState operations
* [x] Keep React Flow structural add/remove changes from mutating the domain graph
* [x] Refactor ArchitectureEditor to own one coordinated editor-state value
* [x] Add a compact form and component list with explicit delete actions
* [x] Generate component IDs at the UI boundary and submit accepted input through editor-state operations
* [x] Preserve node dragging while connecting, selection, and edge reconnection remain disabled
* [x] Verify domain, layout, adapter, and editor-state behavior through focused Vitest coverage

## Still out of scope

* Connection creation or deletion through the UI
* Node selection, keyboard deletion, renaming, or custom nodes
* Persistence, undo/redo, collaboration, authentication, or AI integration
* Automatic layout, collision avoidance, or viewport-aware placement

## Completed milestone: Connection Creation

### Goal

Allow users to create directional architecture connections through React Flow while preserving ArchitectureGraph as canonical connection state and keeping renderer gestures at the application boundary.

**Milestone status: Complete.**

### Completed tasks

* [x] Translate React Flow Connection payloads into ArchitectureConnection values
* [x] Generate ConnectionId values at the UI boundary
* [x] Add connections through a pure ArchitectureEditorState operation
* [x] Delegate connection invariants and rejection types to ArchitectureGraph
* [x] Synchronize the authoritative latest-state transition with concise rejection feedback
* [x] Derive rendered edges from the accepted domain graph
* [x] Enable strict source-to-target connection gestures while preserving node dragging
* [x] Keep selection and edge reconnection disabled
* [x] Verify translation, accepted connections, rejected connections, reference preservation, and derived edges through focused Vitest coverage

## Still out of scope

* Connection deletion or edge reconnection
* Node or edge selection and keyboard deletion
* Custom nodes, handles, ports, connection labels, or connection types
* Persistence, undo/redo, collaboration, authentication, or AI integration
* Zustand or renderer-owned canonical edge state

## Completed milestone: Connection Deletion

### Goal

Allow users to deliberately delete existing architecture connections without making React Flow canonical or introducing canvas selection.

**Milestone status: Complete.**

### Completed tasks

* [x] Add connection removal through a pure ArchitectureEditorState operation
* [x] Delegate unknown-ID rejection, immutability, and removal semantics to ArchitectureGraph
* [x] Preserve DiagramNodePositions and ReactFlowNodeMeasurements by reference
* [x] Add a compact connection list with directional endpoint names and explicit delete actions
* [x] Disambiguate duplicate visible endpoint-name pairs with existing full endpoint IDs only where needed
* [x] Keep React Flow selection, structural edge changes, and edge reconnection disabled
* [x] Verify successful deletion, rejection, preservation behavior, and derived edges through focused Vitest coverage

## Still out of scope

* Node or edge selection and keyboard deletion
* Edge reconnection, custom edges, inline edge controls, or context menus
* Connection labels, types, ports, or display-specific identifiers
* Persistence, undo/redo, collaboration, authentication, or AI integration
* Zustand or renderer-owned canonical edge state

## Completed milestone: Persistence

### Goal

Preserve the current single-workspace graph and node positions across refreshes without making persisted or renderer data canonical and without bypassing domain invariants during restoration.

**Milestone status: Complete.**

### Completed tasks

* [x] Define a plain, explicitly versioned V1 editor-document schema
* [x] Serialize graph components, graph connections, and DiagramNodePositions without renderer measurements
* [x] Runtime-validate persisted `unknown` data at the codec seam
* [x] Restore ArchitectureGraph exclusively through `empty`, `addComponent`, and `addConnection`
* [x] Reject invalid graphs and incomplete, duplicate, orphaned, or non-finite node positions atomically
* [x] Restore ReactFlowNodeMeasurements as empty transient state
* [x] Verify serialization, restoration, invariant enforcement, round trips, and immutability with focused tests
* [x] Add a typed localStorage adapter around the pure codec with injected storage
* [x] Handle missing data, invalid saved state, unsupported versions, and unavailable storage without duplicating domain validation
* [x] Verify load, save, clear, failure mapping, single-write behavior, and adapter round trips with a browser-free fake
* [x] Add a stable server/client loading state and load local persistence after mount
* [x] Resolve loaded, missing, recovery-required, and memory-only editor modes without mounting React Flow early
* [x] Keep the example workspace editable in recovery and memory-only modes while preserving invalid saved data
* [x] Preserve functional graph, position, and measurement updates across every editable persistence mode
* [x] Verify that server rendering emits only the loading shell

### Remaining tasks

* [x] Add 300 ms trailing-debounced automatic saving for graph and position changes
* [x] Keep failed saves editable and support explicit Retry plus automatic retry after a later persistable edit
* [x] Add clear-first saved-workspace reset and recovery actions
* [x] Verify persistence and recovery through browser-level checks

## Still out of scope

* IndexedDB, a server or database, authentication, projects, or multi-user infrastructure
* Cross-device synchronization or cross-tab conflict resolution
* React Flow nodes, edges, measurements, viewport, or transient UI-state persistence
* Import/export, a general migration framework beyond the explicit V1-to-V2 compatibility path, backups, or history
* AI, Zustand, undo/redo, or collaboration

## Completed milestone: Undo/Redo

### Goal

Allow users to reverse accepted graph and layout edits without making renderer metadata historical or changing the domain graph's authority.

**Milestone status: Complete.**

### Completed tasks

* [x] Add a framework-independent ArchitectureEditorHistory module
* [x] Store only ArchitectureGraph and DiagramNodePositions in bounded past/future snapshots
* [x] Keep ReactFlowNodeMeasurements transient and reconcile them against restored graphs
* [x] Verify recording, undo/redo, redo invalidation, history limits, measurement behavior, and immutability with focused tests

* [x] Integrate history ownership into ArchitectureEditor editable view states
* [x] Record accepted component and connection edits while excluding rejected and measurement-only transitions
* [x] Coalesce each completed node drag into one history entry
* [x] Add accessible Undo and Redo controls and guarded keyboard shortcuts
* [x] Verify autosave compatibility and user-facing behavior

## Still out of scope

* Persisting undo/redo history across reloads
* Command logs, inverse commands, branching history, or a visual timeline
* Viewport, selection, form, validation, persistence-status, or renderer-measurement history
* Zustand, AI, projects, authentication, server persistence, or collaboration

## Completed milestone: Component Renaming

### Goal

Allow users to rename an architecture component directly from the editor while
preserving the graph as canonical state and relying on existing history,
persistence, and derived-rendering boundaries.

### Completed tasks

* [x] Add immutable, validated component renaming to `ArchitectureGraph`
* [x] Coordinate renames through `ArchitectureEditorState` without changing layout or transient measurements
* [x] Record changed renames through the existing undo/redo history model
* [x] Add accessible inline rename controls with save, cancel, validation, and focus restoration
* [x] Verify V1 persistence and React Flow derivation remain compatible with renamed components

## Completed milestone: Component Types

### Goal

Add a small canonical component classification that survives editing, history,
persistence, and rendering without making React Flow or presentation metadata
authoritative.

**Milestone status: Complete.**

### Completed tasks

* [x] Define the nine canonical component kinds and runtime trust-boundary guard
* [x] Require an explicit kind on every trusted in-memory component
* [x] Add immutable graph and editor-state operations for changing kind
* [x] Record changed kinds through ordinary graph history snapshots
* [x] Persist required kinds in schema V2 while restoring V1 components as Generic
* [x] Derive kind into React Flow node data without creating renderer-owned state
* [x] Add neutral canvas icons, visible kind labels, and accessible node naming
* [x] Add a direct component-type picker for creation and native kind selects for existing-component list editing
* [x] Preserve rename, focus, layout, connection, autosave, and undo/redo behavior
* [x] Verify the milestone across domain, editor, history, persistence, renderer, and UI boundaries

## Completed milestone: Connection Semantics

### Goal

Add a small provider-independent semantic classification to directional connections
without forcing protocol details, restricting valid topology, or making React Flow
canonical.

**Milestone status: Complete.**

### Completed tasks

* [x] Define the five canonical connection kinds and runtime trust-boundary guard
* [x] Require an explicit kind on every trusted in-memory connection
* [x] Add immutable graph and editor-state operations for changing connection kind
* [x] Record changed connection kinds through ordinary graph history snapshots
* [x] Persist required connection kinds in schema V3 while restoring V1/V2 connections as Generic
* [x] Derive connection kind into React Flow edge data without creating renderer-owned state
* [x] Add neutral non-Generic edge labels and accessible semantic descriptions
* [x] Add compact native connection-list selects with runtime DOM-value narrowing
* [x] Seed the fresh API to Database example as Data access while keeping drag creation Generic
* [x] Preserve topology, direction, layout, measurements, autosave, undo/redo, and legacy restoration behavior
* [x] Verify the milestone across domain, editor state, history, persistence, renderer, UI, and accessibility boundaries

### Deliberately deferred

* Protocol or transport fields and arbitrary free-form connection annotations
* Canvas edge selection, direct edge editing, context menus, and inspectors/properties panels
* Ports, per-port connection rules, bandwidth, traffic, latency, and capacity metadata
* Semantic colors, icons, animation, line patterns, or provider-specific connection styling
* Architecture linting, kind-based topology restrictions, and automated semantic analysis
* Grouped boundaries, AI generation, collaboration, and server persistence


## Completed milestone: Auto-Layout

### Goal

Arrange fresh architecture diagrams deterministically and let users explicitly rearrange a whole existing diagram without changing graph semantics, persistence format, or renderer state ownership.

**Milestone status: Complete.**

### Completed tasks

* [x] Isolate synchronous left-to-right Dagre layout behind a framework-independent graph-and-sizes to positions API
* [x] Use valid transient node sizes or deterministic fallback dimensions; support disconnected components, isolated nodes, cycles, and bidirectional connections
* [x] Normalize and integer-round stable results without mutating the canonical graph or consuming custom edge routes
* [x] Arrange fresh examples before rendering, preserve loaded positions, and retain deterministic row placement only if fresh layout fails
* [x] Expose one accessible whole-diagram Auto-layout action with disabled states, status feedback, and failure preservation
* [x] Record changed layouts through generic history as one undo step; preserve history and redo for exact no-ops and failures
* [x] Fit only changed explicit layouts through a transient renderer request with no animation or viewport persistence
* [x] Align the single target/source handles left/right while keeping canonical connection direction and rename disabling
* [x] Verify the layout, editor-state, history, persistence, renderer, and action boundaries with focused and full automated tests

### Deferred follow-ups

* Layout animation and automatic layout after ordinary edits
* Node pinning and partial or incremental layout
* Orientation controls and semantic edge weighting
* Label collision avoidance and custom or orthogonal edge routing
* Ports and grouped or nested layout
* Worker execution and viewport persistence

## Later considerations

* Keep canvas kind presentation read-only unless a later product decision changes the established list-editing interaction
* Consider richer component metadata, provider-specific technologies, or an inspector only when a concrete workflow requires them
* Extend semantic connection analysis or validation only when supported by stronger metadata; current kinds still classify the graph without restricting topology
* Extend the existing validated AI proposal contract only when a concrete workflow requires new fields
