# Architekt demonstration

Open the [live workbench](https://architekt-theta.vercel.app/). The public demo needs no account or invite. Generate, Voice Transcription and Grounded Review are disabled.

## Public editor walkthrough

### The first minute

1. **0–10 seconds.** Choose **Explore an example**. If a saved document opens, use **Examples** → **Open practice copy**. The URL shortener is temporary. Your saved workspace stays separate.
2. **10–25 seconds.** Ask whether a redirect should wait for click reporting. Choose **Queue the click for later**, then **Explore requests → Resolve a short URL**. You can also open **Requests** directly.
3. **25–40 seconds.** Select step 3 on **Cache hit**. The cache supplies the destination. Switch to **Cache miss** and select step 4. Follow the arrow from Link Service to URL Database. That extra read takes the walkthrough from seven steps to eight.
4. **40–60 seconds.** Choose **Next** twice. The service hands the click to the queue, then returns the redirect. Select step 7. The dashed arrow and text show the worker processing the click separately. The service does not wait for a report. Delivery and timing are unknown.

![Background step 7 highlights Click Events and Analytics Worker. The report update is a separate step.](../screenshots/request-background.png)

### Test the design decision

- Choose **Focus step**, then **Inspect Async messaging**. Confirm the source and destination. Use **Back to request** to resume at step 7, then **Fit view** to see the whole architecture.
- Open **Guide** and choose **Remove reporting link**. Return to **Requests**. The missing handoff makes the path unavailable even though the lookup links still exist. **Undo** restores the original link. **Reset** returns to the start of the cache-hit path.
- The graph describes structure. The example separately defines the operation and its alternatives. Changing the step you inspect leaves the workload probabilities alone.

![The guide asks whether to wait for reporting and offers a link to explore requests.](../screenshots/guided-example.png)

### Change one workload assumption

1. From **Resolve a short URL**, open **Workload**. Choose **Direct rate → Use example · 80% hits**. Point to the 100/s cache lookup and the 20/s database read.
2. Keep 100 redirects/s and choose **Try 95% hits**. Ask which arrow changed. The 5% miss share now gives 5 reads/s. Compare the [80% case](../screenshots/workload-80.png) with the [95% case](../screenshots/workload-95.png).
3. Inspect the link to Click Events. Both paths offer one event per successful redirect, so the offer stays at 100/s. The question mark on the worker link means throughput is unknown. **Back to workload → How traffic is calculated** shows the reasoning.
4. Use **Back to request** to follow one cache miss. Reopen **Workload** to see that the 95% assumption still holds. These numbers are estimates from the example. No load test runs.

### Explore and keep a copy

- Search **Structure** for “worker” and inspect **Analytics Worker**. Follow a connection to its other endpoint. Select the **Click analytics** boundary header to see the group.
- Open **Analysis** to see structural checks. Open the document title to read the saved Design Brief. Point out the queue tradeoff and the unresolved traffic assumption.
- Export JSON to keep edits before leaving practice. **Exit example** or **Return to workspace** discards the temporary copy. Reloading also loses practice changes. For a new drawing, choose **Start blank**, then **Choose a component**.
- In a regular workspace, back up your current work first. Open the document title, choose **Import JSON** and inspect the [sample](url-shortener.architekt.json) or your export. Choose **Replace document** only if you want to replace the current workspace. Undo restores it.
- Show the [Markdown](url-shortener.md) and [full diagram PNG](../screenshots/portable-diagram.png). These are presentation formats. JSON is the editable document.

### Trace a path in your workspace

The imported sample has the same structure as the practice copy. Its JSON carries no authored operations. In **Structure**, inspect **Browser → API Gateway** and choose **Start temporary path**. Pick **Link Service**, then **Redirect Cache**. Each choice must follow a supported outgoing link. A path can use up to 12 distinct links.

Rename a component and return to the request. Its label changes while the step still refers to the same ID. Deleting a referenced link invalidates the path. A newly created link with matching names has a new ID. Undo the deletion to recover the original. Exiting exploration, replacing the document or refreshing clears the temporary path. There is no persistent operation editor.

## Optional interview sequence for a separately configured environment

This sequence requires authorized AI access and is unavailable in the public demo. Use the public walkthrough above for the current release. Keep credentials and operator controls out of recordings.

| Time | Action | Point to make |
| --- | --- | --- |
| 0:00–0:35 | Speak a concise URL-shortener requirement, Stop, inspect/edit the transcript, then Generate. | Voice feeds the same proposal path as typed text; recording is sent only after Stop. |
| 0:35–1:05 | Inspect the draft's assumptions and connection directions, then Apply. | Apply is explicit; the proposal does not directly mutate the workspace. |
| 1:05–1:35 | Switch explicitly to the prepared JSON using the import steps above. Show Click analytics, edit one connection kind, then Undo and Redo. | The prepared file supplies the boundary and Brief. Generation supplies neither. |
| 1:35–2:00 | Open the prepared Design Brief and point to the queue tradeoff and unresolved traffic assumption. | User-authored reasoning is stored alongside the diagram but is not verified fact. |
| 2:00–2:40 | Open Analysis, then Grounded Review; expand Evidence on a useful question. | Local deterministic observations differ from advisory AI reasoning grounded in captured evidence. |
| 2:40–3:10 | Export PNG and Markdown, then show the downloaded files. | The diagram and brief travel as presentation artifacts; V5 JSON is the editable round-trip format. |

## Recruiter clip shot list for the public demo

1. **0–10 s** — Open the example and make the reporting prediction.
2. **10–25 s** — Remove the reporting link, then restore it with Undo.
3. **25–40 s** — Inspect Link Service and show the saved decision in the Brief.
4. **40–55 s** — Export the diagram and show the complete relationship labels in the downloaded PNG.

Use the synthetic example and capture just the application and exported diagram.
