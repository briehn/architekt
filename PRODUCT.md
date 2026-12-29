# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary users are software engineers and aspiring software engineers practicing system design or planning a software architecture. They need to turn an idea—such as a URL shortener, chat application, or job platform—into a clear visual architecture they can inspect and discuss.

## Product Purpose

Architekt is a system-design workspace for constructing and understanding software architectures. Its current priority is the developer workspace and system-design experience, rather than a marketing site. Success means helping users produce a clear, editable diagram of a system's components and relationships.

## Positioning

Architekt treats an architecture diagram as a real domain graph rather than merely a drag-and-drop canvas. Validated AI proposals and deterministic analysis already use that foundation. The Workbench also lets users edit a document-level Design Brief for requirements, assumptions, open questions, and decision rationale. Portable JSON documents support local export and full-document import. Deterministic Markdown and complete-diagram PNG exports support written and visual sharing. Grounded Review is a separate advisory workflow.

Grounded Architecture Review is delivered as advisory, transient assistance. Its foundation admits documents with at least one component, formats graph and Analysis facts deterministically, and quotes only exact committed Design Brief excerpts as stated context. The bounded `/api/architecture/review` server route now reconstructs the canonical graph and Analysis before an OpenAI provider selects evidence and contributes conditional tradeoffs and focused questions; the provider cannot author modeled facts. The Workbench now offers Review as an explicit paid action. It sends only modeled architecture and the saved Design Brief to OpenAI, keeps the resolved result transient, and never changes the architecture. Captured evidence stays readable after edits; review-relevant edits mark it stale until an explicit rerun, while position and viewport changes do not. Deterministic Analysis remains a separate local tool. The selected Review default is `gpt-6-sol` with medium reasoning after the frozen ten-case live comparison; generation and transcription defaults are independent. Windows Chrome and Edge passed real-provider Workbench acceptance, and Brave passed a representative smoke check. Reviews remain advisory, not a security, capacity, availability, or correctness verdict; trusted access and shared rate and budget controls are implemented. Funded deployment still requires verified reservation handling and deployed acceptance.

The public Workbench remains editable without AI access. When configured, Generate, Voice Transcription and Grounded Review require a redeemed one-time invite and short-lived HttpOnly browser session. All three validate input before shared Redis admission reserves concurrency and charges grant/global operational units (2/1/8 respectively); a global kill switch and unavailable central state fail closed before provider construction. These units bound application admissions, not exact OpenAI billing; a dedicated provider project with spending limits and alerts is still needed. The existing dock offers compact demo-code entry, safe denial feedback, and a local "Disable AI access on this browser" action. No account system or cloud document storage is introduced. The public manual editor is live with AI disabled. Funded AI remains blocked until the separate R2 checks pass.

The Workbench action discloses: “Sends the modeled architecture and saved Design Brief to OpenAI for an advisory review.” This describes the transmitted content without promising provider retention behavior beyond the request's `store:false` setting.

## Operating Context

Users model systems with Generic, Client, Service, Database, Cache, Queue, Gateway, Storage, and External service components. Directional connections can be classified as Generic, Request/response, Async messaging, Streaming, or Data access. The architecture canvas is the visual focus of the workspace.

## First use and inspection

The public Switchboard workbench checks browser storage before showing the first-visit screen. Only a missing document offers the example or blank choice. Starting blank saves an empty document. Preserve saved empty work and Brief-only documents. Storage failure or invalid data uses the existing memory-only or recovery path.

Examples opens an independently editable, in-memory URL shortener. An optional authored lesson asks whether redirects should wait for analytics. It connects the cache and database lookup to the asynchronous reporting tradeoff, an explicit removal and Undo, and the saved Brief. The guide flags divergence from the original. Practice has independent history and exports. Leaving or reloading discards the copy. Returning restores the workspace. The regular workspace owns imports and AI tools.

The guide asks why reporting is separate. [Requests](README.md#follow-a-request) shows which links the example uses on a cache hit or miss, what the service returns and what the worker can do independently. In a regular workspace, users can compose a temporary sequence of directed links from the inspector. A diagram alone never establishes execution order. Requests adds no saved fields, measured traffic or simulation.

The [local Workload view](README.md#estimate-traffic-locally) asks how often an operation starts. A beginner can start with registered users and daily activity. An engineer can enter a rate directly. Examples require a deliberate choice. The same operation drives the walkthrough and aggregate calculations, while each has independent controls. Explain a rate through the corresponding arrow and its inspector. Keep textual results available at overview zoom. Missing payloads, unspecified delivery and unsupported continuations must remain visible. Scenarios are temporary. Public M2 continues to offer the walkthrough alone.

The canvas, searchable Structure and contextual inspector share one document. Use domain IDs to disambiguate repeated names where necessary. Selecting a component reveals its role, membership and incoming and outgoing neighbors. A directed relationship exposes both endpoints and any modeled reverse link. Use Focus for detail and Fit view for an overview. Analysis explains its coverage even when there are no findings. It cannot establish runtime correctness or capacity.

## Capabilities and Constraints

- `ArchitectureGraph` is the canonical source of truth for architecture structure. `DesignContext` is separate, document-level user-authored reasoning, not a graph fact or an Analysis input.
- V5 persists a plain-text title, requirements and constraints, assumptions and open questions, and decisions and tradeoffs. Empty values and a context-only document are valid. The compact document title opens the Design Brief dock; typing remains a draft until explicit whole-brief Save. This user-authored content is not verified architecture fact, is not used by deterministic Analysis, and is not AI-authored in v1.
- The document-title dock exports committed canonical state as a portable V5 JSON file. Import accepts valid V1–V5 Architekt documents through the existing migration and validation path, previews them, and requires explicit full-document replacement. One Undo restores the prior document. JSON files contain no renderer or interaction state.
- The same dock exports deterministic, local Markdown from committed graph and DesignContext only. Brief prose is escaped and remains user-authored, not verified architectural fact. Markdown omits positions, renderer state, Analysis, AI drafts, and voice state; it is not an import format. JSON remains the canonical machine-readable portable format.
- With at least one component, the dock can export the complete rendered diagram as a local, stable-light PNG. Export ignores the current pan, zoom, theme, and viewport; it omits grid and editor overlays. The preferred resolution is 2 output pixels per diagram pixel, reduced when needed to keep the whole image within 8192 pixels per side and 16,777,216 total pixels. PNG is for presentation, not import or canonical state; no server or provider receives the image.
- Portable Documents is complete: JSON is the canonical machine-readable format; Markdown and PNG are derived human-facing exports. Export does not edit the document or history. Actual downloads and a 100-component/200-connection PNG were accepted in installed Windows Chrome, Edge, and Brave; other browser platforms were not part of this acceptance.
- New components are created directly from a compact, type-first picker. Each action assigns its chosen kind and a deterministic generated name such as `Service`, `Service 2`, or `Database`; users rename components later through the existing list or canvas rename flows.
- Edit kinds in the inspector or Structure. The pictogram supplements a visible type label. Double-click a component to rename it.
- Generic represents migrated or intentionally unclassified components. V1 saved workspaces restore their previously untyped components as Generic.
- Component kinds classify the architecture for understanding and future analysis; they do not currently restrict connections.
- A connection starts as Generic. Use the inspector or Structure to classify it. The inspector also offers an explicit source-to-destination form.
- Components offer shared connection anchors on all four sides. Attachment adapts to relative geometry, independently of canonical source-to-target direction; multiple edges may share a side.
- Native drag and two-step click/tap creation use the same canvas anchors as keyboard creation. The first activated component is the source and the second is the destination. Selecting another side of the pending source changes only the start affordance. Escape or an empty-canvas click cancels pending creation without editing the graph.
- Keyboard users Tab to one anchor per node, choose a side with arrow keys, and use Enter/Space to start or complete a connection. Focus may leave the canvas without cancelling the pending source; there is no focus trap.
- Reciprocal directions have separate paths, arrows and accessible descriptions. Side choices and fan offsets are presentation details. At overview zoom on touch screens, select the component first to reveal its connection targets.
- Connection semantics describe the architectural relationship rather than its transport: Generic is intentionally unclassified, Request/response is a directed interaction that expects a response, Async messaging is decoupled message delivery, Streaming is an ongoing flow of values or events, and Data access is a read/write relationship with a data-holding component.
- Generic has no visible caption. Other types use compact captions where space permits. Every relationship retains a full accessible description, a Structure row and an inspector even when the caption is hidden.
- Connection semantics classify intent without restricting valid topology. Any supported kind can describe any structurally valid directional connection, and Request/response does not imply a reverse edge.
- Protocols and arbitrary free-form connection annotations are not supported yet. They remain separate future product decisions rather than being inferred from semantic kind.
- React Flow is a renderer only; it is never canonical application state.
- Fresh diagrams begin in a deterministic left-to-right arrangement before canvas measurements exist; saved V1–V5 diagrams keep their stored positions exactly.
- Auto-layout is an explicit whole-diagram action. A changed arrangement is one undo step and fits the canvas immediately; failure keeps the current workspace intact.
- Fit view reframes the current graph and non-empty boundaries without moving components, creating history, or persisting viewport state.
- AI generation produces a transient draft for review: summary, assumptions, typed components, and directed typed connections. The draft is an aid to inspect, not a validated system design. Apply explicitly replaces the diagram with an editable, arranged graph in one undo step while preserving user-authored DesignContext; Discard, error, and cancellation leave the workspace untouched.
- Voice-to-Architecture captures a bounded WebM/Opus or MP4/AAC recording in the Generate dock, transcribes it, and lets the user edit the resulting text before explicitly using the existing proposal review and Apply path. Typed input remains available. Audio and transcript drafts are transient and are not canonical document data. English, Windows desktop, a physical microphone, Google Chrome, Microsoft Edge, Brave, and the approximately 390px UI are verified for v1; mobile microphone use, Safari, Firefox, macOS, multilingual transcription, and actual screen-reader speech remain unverified. See the dated Voice evaluation for the small-sample quality and browser results.
- Live evaluation retains Luna with medium reasoning for reviewed starting diagrams. Generated assumptions, calculations, access-control details and failure handling still require human review; structural validation does not establish system-design correctness. See `docs/evaluations/ai-generation-2026-10-01.md` for the fixed prompt set and acceptance limits.
- The Analysis view in the utility dock presents deterministic counts, structural observations, and limited relationship-review questions from the current graph. Evidence can be expanded, but analysis never edits the diagram. Its findings are transient and cannot prove runtime behavior, security, scalability, or correctness.
- Ordinary graph edits and later node measurements never rearrange the diagram automatically. Pinning, partial layout, and orientation choice are outside the current product scope.
- Users can create named, one-level generic boundaries with zero or more explicitly chosen members; empty boundaries remain available in Structure for later use and have no canvas rectangle. Structure supports rename, deletion, assignment, transfer, and ungrouping. Boundary deletion keeps components and connections; membership edits preserve positions and use ordinary Undo/Redo and V5 local persistence. Visual containment never changes membership automatically.
- Boundaries are generic organizational groups. Nested or overlapping membership, provider-specific meanings, AI-generated boundaries, boundary-aware Analysis, boundary-to-boundary canonical connections, obstacle-aware routing, and collaborative grouping remain outside the current scope.
- The domain layer remains independent of React, Next.js, React Flow, Zustand, persistence, and AI.
- React Flow-specific position and visual-style data stay outside the domain model.
- AI output must be validated before it affects the graph, and AI must never mutate React Flow state directly.
- Prefer deterministic TypeScript over AI when appropriate.
- Keep the initial scope focused; do not introduce a broad infrastructure-component catalog prematurely.
- Do not show controls for unimplemented functionality.

## Brand Commitments

Architekt should feel like a polished, professional developer tool—not a generic AI chatbot or a colorful consumer SaaS product. The product direction is modern, restrained, technical, and highly readable, with consistent tokens for color, typography, spacing, radius, and diagram elements.

## Evidence on Hand

- The implemented framework-independent graph and its invariants are documented in `ARCHITECTURE.md` and tested in `src/domain/architecture-graph.test.ts`.
- The current workspace shell and interactive editor are in `src/app/page.tsx` and `src/diagram/architecture-editor.tsx`; `src/diagram/static-diagram.tsx` renders the derived canvas.
- There are no customer testimonials, case studies, benchmarks, pricing claims, or production-use evidence; future work must not fabricate them.

## Product Principles

1. The domain graph, not the rendered canvas, defines architecture truth.
2. Preserve a clear boundary between deterministic domain behavior and framework, renderer, persistence, and AI concerns.
3. Make system-design thinking easier to inspect, discuss, and evolve visually.
4. Earn intelligent assistance through validation and deterministic operations.
5. Keep the product focused, legible, and credible at each milestone.
