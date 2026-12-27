import demo from "../../docs/demo/url-shortener.architekt.json";
import { restoreArchitectureEditorState } from "../persistence/architecture-editor-document";
import { ArrowRight, FilePlus2 } from "lucide-react";
import type { ArchitectureEditorState } from "./architecture-editor-state";
import { ComponentMark } from "./component-mark";

export function loadPracticeDocument() {
  const result = restoreArchitectureEditorState(demo);
  if (!result.ok) throw new Error("The bundled URL shortener is invalid.");
  return result.state;
}

export function practiceChanged(original: ArchitectureEditorState, current: ArchitectureEditorState) {
  return original.graph !== current.graph || original.nodePositions !== current.nodePositions ||
    original.designContext !== current.designContext;
}

export function Brand() {
  return <h1 className="workbench-identity">
    <svg width="27" height="27" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path d="M2 22V11L14 4l12 7v11l-6 3V14l-6-3-6 3v11Z" fill="currentColor"/>
      <path d="m11 17 3-2 3 2v8l-3-2-3 2Z" fill="currentColor"/>
    </svg>Architekt
  </h1>;
}

export function GettingStarted({ onBlank, onExample }: { onBlank(): void; onExample(): void }) {
  return <div className="workbench-shell">
    <header className="workbench-command-bar"><Brand /></header>
    <main className="entry">
      <div className="entry-content">
        <div className="sample-wire" aria-hidden="true">
          <ComponentMark kind="client" size={44}/><ArrowRight /><ComponentMark kind="service" size={44}/><ArrowRight /><ComponentMark kind="database" size={44}/>
        </div>
        <h2>Design and understand software systems.</h2>
        <p>Build an architecture, explore how its parts connect and understand the decisions behind it.</p>
        <div className="entry-actions">
          <button type="button" className="tool primary" onClick={onExample}>Explore an example <ArrowRight size={18} aria-hidden="true"/></button>
          <button type="button" className="tool" onClick={onBlank}><FilePlus2 aria-hidden="true" size={18}/> Start blank</button>
        </div>
        <small>Free to use. No account required. Your workspace stays in this browser. Examples are temporary.</small>
      </div>
    </main>
  </div>;
}

type LessonProps = {
  answer: "wait" | "queue" | null;
  onAnswer(answer: "wait" | "queue"): void;
  changed: boolean;
  canUndoLesson: boolean;
  canEdit: boolean;
  onRemove(): void;
  onUndo(): void;
  onShow(id: string): void;
  onBrief(): void;
  onRequests(): void;
  onClose(): void;
};

export function Lesson({ answer, onAnswer, changed, canUndoLesson, canEdit, onRemove, onUndo, onShow, onBrief, onRequests, onClose }: LessonProps) {
  return <section className="lesson">
    <small>Guided example · Original design</small>
    <h3>Should a redirect wait for click reporting?</h3>
    <p>A visitor opens a short link. What should the Link Service do about the click?</p>
    <button type="button" className="object-row" aria-pressed={answer === "wait"} onClick={() => onAnswer("wait")}>Wait for the report to update</button>
    <button type="button" className="object-row" aria-pressed={answer === "queue"} onClick={() => onAnswer("queue")}>Queue the click for later</button>
    <button type="button" className="tool" onClick={onRequests}>Explore requests <ArrowRight size={16} aria-hidden="true"/></button>
    {changed && <p role="status" className="lesson-change">Your copy has changed. This lesson describes the original example. Undo changes to follow its links again.</p>}
    {answer && <>
      <p>{answer === "wait" ? "That keeps reports current, but a slow report could delay the visitor." : "That lets the visitor continue while the report catches up."}</p>
      <h4>Find the destination</h4>
      <p>Compare the cache hit and miss in Requests. Which lookup can the service skip?</p>
      {!changed && <div className="lesson-links">{[["links", "Link Service"], ["cache", "Redirect Cache"], ["urls", "URL Database"]].map(([id, name]) =>
        <button key={id} className="tool" type="button" onClick={() => onShow(id)}>{name}</button>)}</div>}
      <h4>Separate the reporting work</h4>
      <p>The redirect still depends on handing off the message. Reports may lag because the service does not wait for the worker.</p>
      {!changed && <div className="lesson-links">
        <button className="tool" type="button" onClick={() => onShow("clicks")}>Click Events</button>
        <button className="tool" type="button" onClick={() => onShow("worker")}>Analytics Worker</button>
      </div>}
      <h4>Try one change</h4>
      <p>Remove the link from Link Service to Click Events. Which part loses its input? The destination lookup still has both links. Use Undo to restore reporting.</p>
      {!changed && <button className="tool" type="button" disabled={!canEdit} onClick={onRemove}>Remove reporting link</button>}
      {canUndoLesson && <button className="tool primary" type="button" disabled={!canEdit} onClick={onUndo}>Undo removal</button>}
      <p>Read the saved rationale under Decisions and tradeoffs in the example’s Design Brief.</p>
      <button type="button" className="tool" onClick={onBrief}>Read Design Brief</button>
    </>}
    <button type="button" className="tool" onClick={onClose}>Explore freely</button>
  </section>;
}
