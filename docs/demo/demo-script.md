# Architekt demonstration

Open the [live workbench](https://architekt-theta.vercel.app/). The public demo needs no account or invite. Generate, Voice Transcription and Grounded Review are disabled.

## Public editor walkthrough

### The first minute

1. **0–10 seconds.** Choose **Explore an example**. If a saved document opens, use **Examples** → **Open practice copy**. The URL shortener is temporary. Your saved workspace stays separate.
2. **10–25 seconds.** Ask whether a redirect should wait for click reporting. Choose **Queue the click for later**. Select **Redirect Cache** and **URL Database** in the guide. A cache miss adds a database read.
3. **25–40 seconds.** Select **Click Events** and **Analytics Worker**. The service hands off the click so the report can update later. Choose **Remove reporting link**. The lookup still has both dependencies, but the queue has lost its input. Choose **Undo removal**.
4. **40–60 seconds.** Choose **Fit view** to bring the whole drawing back into view. Select **Link Service** on the canvas. Its inspector explains the component and lists incoming and outgoing connections. Inspect the link to **Click Events**, then use **Focus** and **Fit view**. The guide describes a design decision. The diagram shows modeled connections, without simulating a request.

![The URL-shortener practice copy in dark mode with the guide explaining a cache miss and queued reporting](../screenshots/guided-example.png)

### Explore and keep a copy

- Search **Structure** for “worker” and inspect **Analytics Worker**. Follow a connection to its other endpoint. Select the **Click analytics** boundary header to see the group.
- Open **Analysis** to see structural checks. Open the document title to read the saved Design Brief. Point out the queue tradeoff and the unresolved traffic assumption.
- Export JSON to keep edits before leaving practice. **Exit example** or **Return to workspace** discards the temporary copy. Reloading also loses practice changes. For a new drawing, choose **Start blank**, then **Choose a component**.
- In a regular workspace, back up your current work first. Open the document title, choose **Import JSON** and inspect the [sample](url-shortener.architekt.json) or your export. Choose **Replace document** only if you want to replace the current workspace. Undo restores it.
- Show the [Markdown](url-shortener.md) and [full diagram PNG](../screenshots/portable-diagram.png). These are presentation formats. JSON is the editable document.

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
