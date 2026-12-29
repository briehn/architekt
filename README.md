# Architekt

[**Open the live workbench**](https://architekt-theta.vercel.app/) · [Sample architecture JSON](docs/demo/url-shortener.architekt.json)

Architekt is an interactive system-design workbench. Draw an architecture, follow a request through it and see how changing one assumption redistributes traffic. Start with **Explore an example** to model a URL shortener or **Start blank** to build your own. A saved workspace opens directly, even if it’s empty.

[Compare 80% and 95% cache hits](#estimate-traffic) at the same 100 redirects/s. The model estimates 20 database reads/s in the first case and 5 in the second.

The public editor needs no account, invite or key. It saves to this browser on this site. Export JSON to keep a backup or move to another device. Generate, Voice Transcription and Grounded Review are disabled in the public demo.

[Walk through the first minute](docs/demo/demo-script.md#public-editor-walkthrough) · [See the exported diagram](docs/screenshots/portable-diagram.png)

## Follow a request

In the [live workbench](https://architekt-theta.vercel.app/), choose **Explore an example** or, from a saved workspace, **Examples → Open practice copy**. Open **Requests → Resolve a short URL**. The drawing shows which connections exist. The operation describes which ones a redirect uses.

1. Choose **Cache hit** and select step 3. The cache supplies the destination. This path has seven steps.
2. Switch to **Cache miss**. Step 4 adds a database read, bringing the total to eight. Use **Back**, **Next** or any numbered step to match the explanation to the highlighted arrow.
3. Follow the click into the queue. The service can return the redirect without waiting for the worker to update reports. The return step highlights the service alone because the example leaves the return route open.

![Cache miss at step 4 of 8. Link Service reads from URL Database while the numbered list separates background reporting.](docs/screenshots/request-cache-miss.png)

Select an endpoint or **Inspect** to examine the underlying object, then **Back to request** to resume. **Focus step** frames the active components. **Fit view** shows the whole design. **Reset** returns to the first step and default path. **Exit exploration** clears the walkthrough.

### Trace your own path

In a regular workspace, inspect a Request/response, Data access or Async messaging link and choose **Start temporary path**. Pick each next destination explicitly, up to 12 distinct directed links. Paths track IDs, endpoints and link types. Renames and moves preserve them. Deleting a referenced link makes the path unavailable. Undo can restore it, but creating a lookalike gives it a different ID.

Closing **Requests** clears a path unless you’ve opened **Workload**. In that case, closing pauses the scenario. Switching documents or reloading discards it. Exploration leaves the document, history and exports unchanged. The example’s authored alternatives belong to practice, even if you import its JSON. [See how request paths work](ARCHITECTURE.md#request-lifecycle-visualization).

## Estimate traffic

In the [live example](https://architekt-theta.vercel.app/), open **Requests → Resolve a short URL → Workload**. Choose **Direct rate**, then **Use example · 80% hits**. Keep the arrival rate at 100 redirects/s and select **Try 95% hits**. Watch the arrow to URL Database get thinner.

| Assumed cache hits | Cache lookups/s | Database reads/s | Click events offered/s |
| --- | ---: | ---: | ---: |
| [80%](docs/screenshots/workload-80.png) | 100 | 20 | 100 |
| [95%](docs/screenshots/workload-95.png) | 100 | 5 | 100 |

Only misses read the database. At 95% hits, 100 × 0.05 = 5 reads/s, **75% fewer** than at 80%. Every redirect in this example succeeds and offers one event, regardless of the cache outcome. The queue’s delivery rate and the worker’s throughput remain unknown.

![At 95% hits, the workbench shows 100 cache lookups, 5 database reads and 100 offered click events per second. Question marks identify unknown worker rates.](docs/screenshots/workload-95.png)

### Derive arrivals from demand

Change **Describe demand** and enter your assumptions, or choose **Use example** for that input mode. The estimates update in your browser. Architekt sends no test traffic and measures no infrastructure performance.

| Demand source | Assumption | Expected arrivals |
| --- | --- | --- |
| Registered users | 1,000 users × 20% active daily × 10 redirects per active user | 2,000/day, about 0.02315/s on average |
| Daily active users | 200 active users × 10 redirects each day | The same daily average |
| Concurrent users | 1,000 sessions, each starting a redirect every 5 seconds | 200/s, independent of response time |
| Direct rate | Enter 100 redirects/s | 100/s |

### Inspect components and connections

Select an arrow or component to inspect its traffic, or open **Inspect traffic** for a text breakdown. **How traffic is calculated** shows the formulas. **Model a peak** multiplies the selected rate by an explicit factor. A daily average alone says nothing about peaks.

For logical bandwidth, choose **Concurrent users** and load the example. In **Payloads & bandwidth**, try a 512 B request and 2,048 B response. At 200 requests/s, that gives 102,400 B/s forward and 409,600 B/s back. A missing size leaves that direction unknown.

On your own diagram, [trace a path](#trace-your-own-path), open **Workload** and confirm one traversal per chosen step. End at the first message offer. The model cannot infer later processing, retries or alternate paths. **Back to request** preserves the workload independently of the step on screen. Turn off **Show traffic** for ordinary wire captions. Once a workload is open, closing the panel pauses it. **Reset** clears inputs. Extending the path, exiting exploration, switching documents or reloading discards the scenario. [Calculation model and limits](ARCHITECTURE.md#traffic-and-workload-modeling)

### Inspect the structure

Select **Link Service** to inspect its incoming request, lookup dependencies and reporting queue.

![Switchboard with Link Service selected, four directed connections in the inspector and a separate Click analytics boundary](docs/screenshots/workbench.png)

## Run locally

Use Node.js 22 and npm. From a clean checkout, run `npm ci` and `npm run dev -- --hostname 127.0.0.1`, then open [the local workbench](http://127.0.0.1:3000). Manual editing, Analysis and file operations work without keys, Redis or an invite. The build uses Inter from Google Fonts.

To try the [URL shortener](docs/demo/url-shortener.architekt.json), open the document title, choose **Import JSON**, inspect the preview and select **Replace document**. Export current work first if you want a separate backup. Replacement is undoable. Editable JSON supports up to 2 MiB in UTF-8. Larger designs can be saved as complete recovery copies. Shorten names or notes in a duplicate before importing it.

For local checks, run `npm audit --omit=dev`, `npm audit --include=dev`, `npx tsc --noEmit`, `npm run lint`, `npm test -- --exclude src/server/paid-ai/paid-ai-redis.integration.test.ts` and `npm run build`. Then run `npm run test:e2e` with port 3100 free and Edge installed on Windows or Playwright Chromium elsewhere. Browser tests use mocked providers. The separate Redis fixture writes and deletes test data and requires a verified disposable store.

## Why I built it

System design is often captured in static diagrams or discussed in free-form AI conversations. I wanted to build a place where the architecture remains structured and editable, while AI helps a person explore possibilities without becoming the source of truth. That constraint shaped the domain model, the review flow, and the separation between facts the graph can prove and questions worth asking about it.

## From idea to architecture

1. **Build and inspect.** Use **Add** to open the library, then choose a component. Select a component to see its neighbors, change its type or connect it to a destination. You can also join two side handles. Select an arrow or boundary header to inspect it. Search **Structure** for small or overlapping objects. **Fit view** frames the drawing and **Focus** frames a selection.
2. **Record the reasoning.** The Design Brief holds requirements, assumptions, open questions, decisions and tradeoffs alongside the diagram.
3. **Inspect the model.** Analysis computes structural and semantic observations locally. It can identify disconnected components and cycles without changing the architecture.
4. **Take the work elsewhere.** Export editable V5 JSON, readable Markdown or a complete-diagram PNG. JSON import previews the replacement and lets you undo it.

**Examples** opens a temporary copy of the [URL shortener](docs/demo/url-shortener.architekt.json). Predict whether a redirect should wait for click reporting, inspect the lookup and reporting branches, remove the reporting link and Undo. Dismiss the guide at any time. The document title opens the Design Brief and export actions. Export practice edits before returning or reloading. To continue in your saved workspace, return and import the JSON through the usual replacement preview. The example’s [Markdown](docs/demo/url-shortener.md) and [PNG](docs/screenshots/portable-diagram.png) illustrate the document formats.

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

The [M3 release checks](docs/public-demo-runbook.md#m3-release) covered protected Preview, staged Production and the anonymous public origin. Each passed 77 Chrome tests without retries, plus separate Edge checks. The example produced byte-identical PNG exports before and after modeling traffic.

[M3 release CI](https://github.com/briehn/architekt/actions/runs/52447311848) passed both dependency audits, type checking, zero-warning lint, 1,356 unit tests, the production build and 114 browser tests. The isolated Redis fixture was skipped. Earlier live AI evaluations and physical microphone checks were separate from this release.

The dated [generation](docs/evaluations/ai-generation-2026-10-01.md), [Grounded Review](docs/evaluations/grounded-review-2026-10-11.md), [Voice](docs/evaluations/voice-to-architecture-2026-10-03.md), and [Portable Documents](docs/evaluations/portable-documents-2026-10-04.md) reports record the prompts, browser checks, limitations, and model decisions.

## Demo artifacts

Try the [public editor walkthrough](docs/demo/demo-script.md#public-editor-walkthrough) with the [editable URL-shortener JSON](docs/demo/url-shortener.architekt.json) and its [readable Markdown](docs/demo/url-shortener.md). The PNG below comes from the live editor. It uses a light background and spells out every relationship type at any editor zoom.

![Complete URL-shortener diagram exported from Architekt](docs/screenshots/portable-diagram.png)

## Current status and limits

Analysis examines the modeled structure. Workload estimates traffic for one temporary operation at a time. They provide no evidence of sustainable capacity, latency or queue behavior. Dense drawings can have crossings, obscured lines and small labels at overview zoom. Use **Structure** and **Focus** to inspect a connection.

The Windows Brave smoke check downloaded the PNG, but a solid white canvas did not return exact white for every pixel. Pixel equality is unverified in Brave. Browser automation and touch emulation leave human usability, physical mobile devices and screen-reader speech untested in this release.

For deeper context, see the [product decisions](PRODUCT.md), [interaction design](DESIGN.md), [architecture notes](ARCHITECTURE.md), and [evaluation reports](docs/evaluations/).
