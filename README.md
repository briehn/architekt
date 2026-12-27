# Architekt

[**Open the live workbench**](https://architekt-theta.vercel.app/) · [Sample architecture JSON](docs/demo/url-shortener.architekt.json)

Start with the example on the canvas or add a component. Select an anchor on each of two components to connect them. Open the document title to save a Design Brief, import JSON or export your work.

The public editor needs no account, invite or key. It saves to this browser on this site. Export JSON to keep a backup or move to another device. Generate, Voice Transcription and Grounded Review are disabled in the public demo.

Architekt is a personal software-engineering project I built to explore how a system-design workbench can combine structured modeling, deterministic analysis, and grounded AI reasoning.

![Architekt Workbench showing a URL shortener, Click analytics boundary, and saved Design Brief](docs/screenshots/workbench.png)

## Run locally

Use Node.js 22 and npm. From a clean checkout, run `npm ci` and `npm run dev -- --hostname 127.0.0.1`, then open [the local workbench](http://127.0.0.1:3000). Manual editing, Analysis and file operations work without keys, Redis or an invite. The build uses Inter from Google Fonts.

To try the [URL shortener](docs/demo/url-shortener.architekt.json), open the document title, choose **Import JSON**, inspect the preview and select **Replace document**. Export current work first if you want a separate backup. Replacement is undoable. Editable JSON supports up to 2 MiB in UTF-8. Larger designs can be saved as complete recovery copies. Shorten names or notes in a duplicate before importing it.

For local checks, run `npm audit --omit=dev`, `npm audit --include=dev`, `npx tsc --noEmit`, `npm run lint`, `npm test -- --exclude src/server/paid-ai/paid-ai-redis.integration.test.ts` and `npm run build`. Then run `npm run test:e2e` with port 3100 free and Edge installed on Windows or Playwright Chromium elsewhere. Browser tests use mocked providers. The separate Redis fixture writes and deletes test data and requires a verified disposable store.

## Why I built it

System design is often captured in static diagrams or discussed in free-form AI conversations. I wanted to build a place where the architecture remains structured and editable, while AI helps a person explore possibilities without becoming the source of truth. That constraint shaped the domain model, the review flow, and the separation between facts the graph can prove and questions worth asking about it.

## From idea to architecture

1. **Edit the diagram.** Choose component and connection kinds, group components into boundaries and use Auto-layout or Fit view. Undo and Redo let you revisit edits.
2. **Record the reasoning.** The Design Brief holds requirements, assumptions, open questions, decisions and tradeoffs alongside the diagram.
3. **Inspect the model.** Analysis computes structural and semantic observations locally. It can identify disconnected components and cycles without changing the architecture.
4. **Take the work elsewhere.** Export editable V5 JSON, readable Markdown or a complete-diagram PNG. JSON import previews the replacement and lets you undo it.

The [prepared URL-shortener architecture](docs/demo/url-shortener.architekt.json) runs through this workflow. Its [Markdown artifact](docs/demo/url-shortener.md) and [PNG artifact](docs/screenshots/portable-diagram.png) were exported from Architekt. The diagram models click reporting off the redirect path; the Brief records the assumptions and tradeoffs behind that choice.

## Engineering highlights

- **A domain model independent of the canvas.** Immutable `ArchitectureGraph` owns components, connections, boundaries, and their invariants. React Flow renders a derived view; positions are canonical editor data, while measurements, selection, and viewport state remain transient. Meaningful edits use snapshot history rather than renderer state.
- **A guarded AI boundary.** Generation and Review use provider-independent application contracts. Provider output is untrusted: it is validated and resolved before it can become a proposal or displayed review. Apply is an explicit, single history transition.
- **Facts separated from interpretation.** Analysis computes observations from the graph without AI. Grounded Review uses snapshot-local evidence aliases, formats modeled facts deterministically, and accepts only exact excerpts from the committed Design Brief as stated context. Its tradeoffs and questions remain advisory.
- **Asynchronous work that respects the editor.** Cancellation, operation versions, and review snapshot comparisons protect against stale responses. Browser microphone recording has explicit permission, Stop/Cancel, cleanup, and editable-transcript stages; audio and transcript drafts do not enter document history or persistence.
- **Portable output without hidden state changes.** Strict V1–V5 restoration protects canonical data. JSON is the machine format; Markdown and stable-light PNG are derived local exports. PNG captures the full diagram rather than the current viewport and proportionally reduces resolution when browser limits require it.
- **Optional AI workflows.** In a separately configured environment, a typed prompt or edited transcript can produce a proposal. Grounded Review draws on modeled evidence and saved Brief excerpts. Both workflows require trusted access and shared Redis admission. The [funded release gate](docs/public-demo-runbook.md) remains open.

## Technical design

The data flow is `validated input → domain/editor operation → canonical document → derived renderer`. AI proposals stay transient until explicitly applied; reviews remain transient and never mutate the graph. The document combines graph structure, node positions, and the committed Design Brief. History and V5 persistence exclude renderer measurements, selection, viewport, form drafts, Voice state, and AI review state.

I used **TypeScript, Next.js 16, React 19, React Flow, Dagre, and Tailwind CSS 4** for the Workbench; **Vitest and Playwright** for domain and browser verification; and server-side **OpenAI** integration with an atomic **Redis** admission layer for paid routes. The [architecture notes](ARCHITECTURE.md) cover ownership boundaries and tradeoffs in more detail.

## Validation and evaluation

The public release was checked anonymously in Windows Chrome, Edge and Brave. Checks covered manual edits, boundaries, layout, history, the Brief, Analysis, refresh and actual JSON, Markdown and PNG downloads, including reimport of the downloaded JSON. Targeted browser checks also covered local recovery, keyboard focus, rename contrast and narrow viewports in both themes.

[Release CI](https://github.com/briehn/architekt/actions/runs/52074099533) passed both dependency audits, type checking, zero-warning lint, 1,218 unit tests, the production build and 75 browser tests. CI used mocked providers and skipped live Redis. The downloaded JSON round trip preserved the document. Earlier live AI evaluations and physical microphone checks were separate from this release. Funded access still needs disposable Redis tests and production verification.

The dated [generation](docs/evaluations/ai-generation-2026-10-01.md), [Grounded Review](docs/evaluations/grounded-review-2026-10-11.md), [Voice](docs/evaluations/voice-to-architecture-2026-10-03.md), and [Portable Documents](docs/evaluations/portable-documents-2026-10-04.md) reports record the prompts, browser checks, limitations, and model decisions.

## Demo artifacts

Try the [public editor walkthrough](docs/demo/demo-script.md#public-editor-walkthrough) with the [editable URL-shortener JSON](docs/demo/url-shortener.architekt.json), its [readable Markdown](docs/demo/url-shortener.md) and this diagram exported by the application:

![Complete URL-shortener diagram exported from Architekt](docs/screenshots/portable-diagram.png)

## Current status and limits

Architekt is a personal portfolio project. The public release supports local editing and deterministic Analysis. Traffic simulation is future work. On narrow screens, choosing Fit while a panel is still opening can leave part of the diagram obscured. Select Fit again once the panel is open.

The Design Brief is user-authored context, not verified architecture fact, and Grounded Review is advisory rather than a correctness verdict. Dense diagrams can be hard to read. Voice v1 is verified for English with a physical microphone on Windows desktop Chrome, Edge, and Brave; mobile microphone behavior, Safari, Firefox, macOS, multilingual transcription, and actual screen-reader speech remain unverified.

For deeper context, see the [product decisions](PRODUCT.md), [interaction design](DESIGN.md), [architecture notes](ARCHITECTURE.md), and [evaluation reports](docs/evaluations/).
