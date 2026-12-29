import { useLayoutEffect, useRef } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { resolveShortLink } from "../application/resolve-short-link";
import type { ArchitectureConnection } from "../domain/architecture-connection";
import type { ComponentId, ConnectionId } from "../domain/identifiers";
import type { Calculation } from "../domain/workload";
import {
  examples, modes, newDraft, parseAmount, fillExample, formatRate,
  type Field, type PayloadDraft, type WorkloadDraft,
} from "./workload-draft";
import { Bytes, endpoints, Problem, Results } from "./workload-results";

type Props = {
  draft: WorkloadDraft;
  result: Calculation;
  name(id: ComponentId): string;
  onChange(next: WorkloadDraft): void;
  onConnection(id: ConnectionId): void;
  onComponent(id: ComponentId): void;
  onBack(): void;
  onExit(): void;
};

function PayloadEditor({ draft, result, name, onChange }: Pick<Props, "draft" | "result" | "name" | "onChange">) {
  const links = new Map<ConnectionId, Readonly<ArchitectureConnection>>();
  for (const path of draft.operation.paths) {
    for (const step of path.steps) {
      if (step.link && step.phase !== "background") links.set(step.link.id, step.link);
    }
  }
  const id = draft.selected ?? [...links.keys()][0];
  const link = links.get(id);
  if (!link) return null;
  const sizes = draft.payloads.get(id) ?? {};
  const item = result.ok && result.traffic.connections.get(id);
  const returns = link.kind === "request-response";
  function update(next: PayloadDraft) {
    onChange({ ...draft, payloads: new Map(draft.payloads).set(id, next) });
  }
  function field(key: keyof PayloadDraft, label: string) {
    const size = sizes[key] ?? { value: "", unit: "B" };
    return <div className="workload-size">
      <label>{label}{size.example && <small>Example</small>}
        <input className="structure-search" inputMode="decimal" aria-label={label} placeholder="Unknown"
          value={size.value} onChange={e => update({ ...sizes, [key]: { value: e.target.value, unit: size.unit } })}/>
      </label>
      <select className="structure-search" aria-label={label + " unit"} value={size.unit}
        onChange={e => update({ ...sizes, [key]: { value: size.value, unit: e.target.value === "B" ? "B" : "KiB" } })}>
        <option>B</option><option>KiB</option>
      </select>
    </div>;
  }
  return <details className="workload-payload">
    <summary>Payloads &amp; bandwidth</summary>
    <p>Logical bytes per interaction. 1 KiB = 1,024 B. Excludes network overhead.</p>
    <label>Connection
      <select className="structure-search" value={id} onChange={e => onChange({ ...draft, selected: e.target.value as ConnectionId })}>
        {[...links.values()].map(l => <option key={l.id} value={l.id}>{endpoints(l, name)}</option>)}
      </select>
    </label>
    {field("forward", returns ? "Request size" : link.kind === "async-messaging" ? "Event size" : "Forward size")}
    {returns && <>
      {field("response", "Response size")}
      <button className="tool" type="button" onClick={() => update({
        forward: { value: "512", unit: "B", example: true }, response: { value: "2048", unit: "B", example: true },
      })}>Try 512 B out, 2,048 B back</button>
    </>}
    {item && <Bytes item={item}/>}
    <label className="workload-check">
      <input type="checkbox" checked={draft.metric === "forward"}
        onChange={e => onChange({ ...draft, metric: e.target.checked ? "forward" : "rate", overlay: true })}/>
      Show forward B/s on canvas
    </label>
  </details>;
}

export function WorkloadPanel({ draft, result, name, onChange, onConnection, onComponent, onBack, onExit }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const pane = heading.current?.closest(".workbench-dock-content");
    if (pane) pane.scrollTop = 0;
  }, []);
  const { fields, mode, operation } = draft;
  const prepared = operation === resolveShortLink;
  const hit = parseAmount(fields.hit);
  const sample: Partial<Record<Field, string>> = { ...examples[mode], hit: "80" };
  function edit(key: Field, value: string) {
    const illustrative = new Set(draft.illustrative);
    illustrative.delete(key);
    onChange({ ...draft, fields: { ...fields, [key]: value }, illustrative });
  }
  function field(key: Field, label: string) {
    return <label className="workload-field">
      <span>{label}{draft.illustrative.has(key) && <small>Example</small>}</span>
      <input className="structure-search" inputMode="decimal" aria-label={label}
        placeholder={sample[key] ? "e.g. " + sample[key] : "Unknown"}
        value={fields[key] ?? ""} onChange={e => edit(key, e.target.value)}/>
    </label>;
  }
  return <section className="request-view workload-view">
    <div className="workload-pair">
      <h3 tabIndex={-1} ref={heading}>Workload</h3>
      <button className="tool" type="button" onClick={onBack}><ArrowLeft size={16} aria-hidden="true"/>Back to request</button>
    </div>
    <p><strong>{operation.name}</strong> · Temporary model. Reload or exit clears your inputs.</p>
    {!prepared && <p>{[operation.entry, ...operation.paths[0].steps.flatMap(step =>
      step.link ? [step.link.targetComponentId] : [])].map(name).join(" → ")}</p>}
    <label>Describe demand
      <select className="structure-search" value={mode} onChange={e => {
        const next = e.target.value;
        if (Object.hasOwn(modes, next)) onChange({ ...draft, mode: next as WorkloadDraft["mode"] });
      }}>
        {Object.entries(modes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {mode === "direct" ? field("rate", prepared ? "Redirects per second" : "Operations per second") : <>
      {field(mode, modes[mode])}
      {mode === "registered" && field("active", "Daily active (%)")}
      {mode === "concurrent" ? <>
        {field("seconds", "Seconds per operation")}
        <p>Each session starts one operation every interval, regardless of response time. Sessions differ from requests in flight.</p>
      </> : field("frequency", "Daily operations per active user")}
    </>}
    {prepared ? <>
      <div className="workload-branch">
        {field("hit", "Cache hits (%)")}
        <div className="workload-pair">
          <span>{hit !== null && hit >= 0 && hit <= 100 ? formatRate(100 - hit) + "% misses" : "Miss share unknown"}</span>
          <button className="tool" type="button" onClick={() => edit("hit", "95")}>Try 95% hits</button>
        </div>
      </div>
      <p>Assume every redirect succeeds. Hits and misses each offer one click event. Delivery and worker rates are unknown.</p>
    </> : <label className="workload-check">
      <input type="checkbox" checked={draft.accepted} onChange={e => onChange({ ...draft, accepted: e.target.checked })}/>
      Assume one traversal per chosen step. Messaging ends at the offer. No retries or branches.
    </label>}
    <div className="step-actions">
      <button className="tool primary" type="button" onClick={() => onChange(fillExample(draft))}>Use example{prepared && " · 80% hits"}</button>
      <button className="tool" type="button" onClick={() => onChange(newDraft(operation))}>
        <RotateCcw size={14} aria-hidden="true"/>Reset
      </button>
    </div>
    <div className="workload-pair workload-options">
      <label className="workload-check">
        <input type="checkbox" checked={draft.overlay} onChange={e => onChange({ ...draft, overlay: e.target.checked })}/>
        Show traffic
      </label>
      <label className="workload-check">
        <input type="checkbox" checked={draft.peak} onChange={e => onChange({ ...draft, peak: e.target.checked })}/>
        Model a peak
      </label>
    </div>
    {draft.peak && <>
      {field("factor", "Peak multiplier (×)")}
      <p>Multiply base demand by 1 or more. This is a scenario assumption. No percentile is measured.</p>
    </>}
    {!result.ok ? <Problem result={result}/> : <Results traffic={result.traffic}
      name={name} onConnection={onConnection} onComponent={onComponent}/>}
    <PayloadEditor draft={draft} name={name} result={result} onChange={onChange}/>
    <button className="tool" type="button" onClick={onExit}>Exit exploration</button>
  </section>;
}
