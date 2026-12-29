import { useLayoutEffect, useRef } from "react";
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, Check, Focus, MoveRight, RotateCcw, Route } from "lucide-react";
import type { ArchitectureGraph } from "../domain/architecture-graph";
import type { ComponentId, ConnectionId } from "../domain/identifiers";
import { stepComponents, type PathResolution, type RequestOperation } from "../domain/request-operation";
import { getConnectionKindLabel } from "../application/architecture-kind-labels";
import {
  appendLink, exploreStep, MAX_PATH_LINKS, nextLinks, resetExploration, type Exploration,
} from "../application/request-exploration";

export function RequestMenu({ operations, onStart }: {
  operations: readonly RequestOperation[];
  onStart(operation: RequestOperation): void;
}) {
  return <section className="lesson">
    <h3>Follow a request</h3>
    <p>Choose an operation to follow one request or open Workload to estimate traffic.</p>
    {operations.map(operation => <button key={operation.name} className="object-row request-choice" type="button"
      onClick={() => onStart(operation)}>
      <span>{operation.name}<small>{operation.description}</small></span>
      <ArrowRight size={18} aria-hidden="true"/>
    </button>)}
    <p>These are modeled steps. No requests run and no timing is measured.</p>
  </section>;
}

const phaseName = {
  request: "Request",
  handoff: "Async handoff",
  background: "Background work",
  unspecified: "Your sequence",
};

type Props = {
  graph: ArchitectureGraph;
  current: Exploration;
  resolution: PathResolution;
  name(id: ComponentId): string;
  onChange(next: Exploration): void;
  onFocus(ids: ComponentId[]): void;
  onComponent(id: ComponentId): void;
  onConnection(id: ConnectionId): void;
  onExit(): void;
  onWorkload(): void;
  hasWorkload: boolean;
};

export function RequestPanel({ graph, current, resolution, name, onChange, onFocus, onComponent, onConnection, onExit, onWorkload, hasWorkload }: Props) {
  const { operation, choice, index, temporary } = current;
  const root = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const steps = resolution.ok ? resolution.path.steps : [];
  const active = steps[index];
  const link = active?.link;
  const end = steps.at(-1)?.link?.targetComponentId;
  const candidates = temporary ? nextLinks(graph, current) : [];
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    if (root.current?.parentElement) root.current.parentElement.scrollTop = 0;
  }, [current, resolution.ok]);

  function go(position: number) {
    onChange(exploreStep(current, choice, position));
  }

  return <section ref={root} className="request-view">
    <div className="workload-pair">
      <h3 tabIndex={-1} ref={heading}>{operation.name}</h3>
      <button className="tool" type="button" onClick={onWorkload}>
        <ChartNoAxesCombined size={16} aria-hidden="true"/>Workload
      </button>
    </div>
    {temporary && <p>{operation.description}</p>}
    {operation.paths.length > 1 && <div className="path-choices" role="group" aria-label="Choose a path">
      {operation.paths.map(path => <button className="tool" type="button" key={path.id}
        aria-pressed={choice === path.id} onClick={() => {
          if (choice !== path.id) onChange(exploreStep(current, path.id, 0));
        }}>{choice === path.id && <Check size={15} aria-hidden="true"/>}{path.label}</button>)}
    </div>}
    {!resolution.ok ? <div role="status" className="request-problem">
      <h4>Path unavailable</h4>
      <p>{resolution.step && `Step ${resolution.step} · ${operation.paths.find(path => path.id === choice)?.steps[resolution.step - 1].title}. `}{resolution.reason}</p>
      <p>Undo the change or restore the original type. Recreating a deleted link gives it a new ID.</p>
    </div> : <>
      <div className="step-controls">
        <button className="tool" type="button" aria-label="Previous step" aria-disabled={!index} onClick={() => index > 0 && go(index - 1)}>
          <ArrowLeft size={16} aria-hidden="true"/>Back
        </button>
        <button className="tool" type="button" onClick={() => onChange(resetExploration(current))}>
          <RotateCcw size={15} aria-hidden="true"/>Reset
        </button>
        <button className="tool primary" type="button" aria-label="Next step" aria-disabled={index === steps.length - 1} onClick={() => index < steps.length - 1 && go(index + 1)}>
          Next<ArrowRight size={16} aria-hidden="true"/>
        </button>
      </div>
      <div className="step-summary" aria-live="polite" aria-atomic="true">
        <p>Step {index + 1} of {steps.length} · {phaseName[active.phase]}</p>
        <h4>{active.title}</h4>
        <p>{active.explanation}</p>
        <div className="step-endpoints">
          {stepComponents(active).map((id, i) => <span key={id}>
            {i > 0 && <><MoveRight size={18} aria-hidden="true"/><span className="sr-only"> to </span></>}
            <button type="button" aria-label={`Inspect ${name(id)}`} onClick={() => onComponent(id)}>{name(id)}</button>
          </span>)}
        </div>
      </div>
      <div className="step-actions">
        {link && <button className="tool" type="button" onClick={() => onConnection(link.id)}>
          Inspect {getConnectionKindLabel(link.kind)}
        </button>}
        <button className="tool" type="button" onClick={() => onFocus(stepComponents(active))}>
          <Focus size={16} aria-hidden="true"/>Focus step
        </button>
      </div>
      {temporary && end && (candidates.length ? <label className="path-extend">
        Add a link from {name(end)}
        {hasWorkload && <span>Extending this path clears its workload.</span>}
        <select className="structure-search" value="" onChange={event => {
          const next = appendLink(graph, current, event.target.value);
          if (next !== current) {
            heading.current?.focus({ preventScroll: true });
            onChange(next);
          }
        }}>
          <option value="">Choose next destination</option>
          {candidates.map(link => <option key={link.id} value={link.id}>
            {name(link.targetComponentId)} · {getConnectionKindLabel(link.kind)}
          </option>)}
        </select>
      </label> : <p>{steps.length === MAX_PATH_LINKS ? "Path limit reached." : "No unused supported links leave the last component."}</p>)}
      <ol aria-label="Operation steps" className="step-list">
        {steps.map((step, i) => <li key={i}>
          {step.phase === "background" && steps[i - 1]?.phase !== "background" && <p>Separate background work</p>}
          <button type="button" aria-current={i === index ? "step" : undefined} onClick={() => {
            heading.current?.focus({ preventScroll: true });
            go(i);
          }}>
            <span aria-hidden="true">{i + 1}</span>
            <span>{step.title}<small>{stepComponents(step).map(name).join(" → ")}</small></span>
          </button>
        </li>)}
      </ol>
    </>}
    <button className="tool" type="button" onClick={onExit}>Exit exploration</button>
  </section>;
}

export function PathAction({ onClick, resume }: { onClick(): void; resume: boolean }) {
  return <button type="button" className="tool" onClick={onClick}>
    <Route size={16} aria-hidden="true"/>{resume ? "Back to request" : "Start temporary path"}
  </button>;
}
