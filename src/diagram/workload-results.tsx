import { ChevronRight } from "lucide-react";
import type { ArchitectureConnection } from "../domain/architecture-connection";
import type { ComponentId, ConnectionId } from "../domain/identifiers";
import type { Calculation, Interaction, Traffic } from "../domain/workload";
import { formatRate as fmt } from "./workload-draft";

type Names = (id: ComponentId) => string;

export function endpoints(link: ArchitectureConnection, name: Names) {
  return `${name(link.sourceComponentId)} → ${name(link.targetComponentId)}`;
}

export function Problem({ result }: { result: Extract<Calculation, { ok: false }> }) {
  return <p className="workload-problem" role="status">
    <strong className="block">{{ unknown: "Traffic unknown", unavailable: "Operation unavailable",
      invalid: "Check inputs", unsupported: "Unsupported workload" }[result.kind]}</strong>
    {" "}{result.reason}
    {result.kind === "unavailable" && " Undo the change or restore the original type. A new link has a different ID."}
  </p>;
}

function demandFormula({ demand, perDay, basePerSecond, peakFactor, arrivalsPerSecond }: Traffic) {
  const base = `${fmt(basePerSecond)}/s`;
  const equation = demand.kind === "direct" ? `Direct input · ${base}`
    : demand.kind === "concurrent" ? `${fmt(demand.users!)} users ÷ ${fmt(demand.secondsBetween!)} s = ${base}`
    : `${fmt(demand.users!)} users${demand.kind === "registered" ? " × " + fmt(demand.activePercent!) + "%" : ""} × ${fmt(demand.dailyFrequency!)} per day = ${fmt(perDay!)} per day. Divide by 86,400 s for ${base}.`;
  return peakFactor === undefined ? equation : `${equation} Peak · ${base} × ${fmt(peakFactor)} = ${fmt(arrivalsPerSecond)}/s`;
}

function RateFormula({ item, traffic }: { item: Interaction; traffic: Traffic }) {
  const terms = item.terms.map(t => `${fmt(t.percent)}% × ${t.count}`).join(" + ");
  return <p className="workload-equation">
    {fmt(traffic.arrivalsPerSecond)}/s × ({terms}) = <strong>{fmt(item.perSecond)} {item.role}/s</strong>
  </p>;
}

export function Bytes({ item }: { item: Interaction }) {
  function show(label: string, rate: Interaction["forward"]) {
    return <p>{label} · {rate
      ? <>{fmt(item.perSecond)}/s × {fmt(rate.bytes)} B = <strong>{fmt(rate.bytesPerSecond)} B/s</strong></>
      : "Unknown size"}</p>;
  }
  return <div className="workload-bytes">
    {show(item.role === "events offered" ? "Event" : item.response !== undefined ? "Request" : "Forward", item.forward)}
    {item.response !== undefined && show("Response back", item.response)}
  </div>;
}

export function WorkloadInspection({ result, connection, component, name, onReturn }: {
  result: Calculation;
  connection?: ConnectionId;
  component?: ComponentId;
  name: Names;
  onReturn(): void;
}) {
  const traffic = result.ok ? result.traffic : null;
  const item = connection && traffic?.connections.get(connection);
  const work = component && traffic?.components.get(component);
  const background = traffic && [...traffic.background.values()].some(link =>
    link.id === connection || link.targetComponentId === component || link.sourceComponentId === component);
  return <div className="workload-inspection">
    <button type="button" className="tool" onClick={onReturn}>Back to workload</button>
    {!result.ok ? <Problem result={result}/> : <>
      <h4>Modeled interactions</h4>
      {item && <>
        <p>{endpoints(item.link, name)} · {fmt(item.perOperation)} per operation</p>
        <RateFormula item={item} traffic={result.traffic}/>
        {item.cache && <p>{fmt(item.cache.hitsPerSecond)} hits/s · {fmt(item.cache.missesPerSecond)} misses/s</p>}
        <Bytes item={item}/>
      </>}
      {work && (["incoming", "outgoing"] as const).map(direction =>
        [...work[direction]].map(([role, amount]) => <div className="workload-pair" key={direction + role}>
          <span>{direction === "incoming" ? "In" : "Out"} · {role}</span><strong>{fmt(amount)}/s</strong>
        </div>))}
      {work && component && <details>
        <summary>Interactions by link</summary>
        {[...result.traffic.connections.values()].filter(i =>
          i.link.sourceComponentId === component || i.link.targetComponentId === component).map(i =>
          <div key={i.link.id} className="workload-breakdown">
            <strong>{endpoints(i.link, name)}</strong>
            <RateFormula item={i} traffic={result.traffic}/>
            <Bytes item={i}/>
          </div>)}
      </details>}
      {background ? <p>Background rate unknown. Delivery and processing are unspecified.</p>
        : !work && !item && <p>Outside this operation. No rate assigned.</p>}
    </>}
  </div>;
}

function CacheSplit({ traffic, lookup, read, event }: {
  traffic: Traffic; lookup: Interaction; read: Interaction; event: Interaction;
}) {
  const { hitsPerSecond, missesPerSecond } = lookup.cache!;
  const miss = read.terms[0].percent;
  const baseline = traffic.arrivalsPerSecond * 0.2;
  const change = read.perSecond - baseline;
  return <div className="workload-split">
    <div className="workload-pair">
      <span>{fmt(hitsPerSecond)} hits/s</span><span>{fmt(missesPerSecond)} misses/s</span>
    </div>
    <div className="workload-bar" aria-hidden="true">
      <span style={{ width: `${100 - miss}%` }}/>
    </div>
    <div className="workload-pair"><span>Cache lookups</span><strong>{fmt(lookup.perSecond)}/s</strong></div>
    <div className="workload-pair"><span>Database reads</span><strong>{fmt(read.perSecond)}/s</strong></div>
    <div className="workload-pair"><span>Events offered</span><strong>{fmt(event.perSecond)}/s</strong></div>
    <p>Only misses read the database. {fmt(traffic.arrivalsPerSecond)}/s × {fmt(miss)}% × 1 read = {fmt(read.perSecond)} reads/s.</p>
    {baseline > 0 && miss !== 20 && change !== 0 && <p className="workload-delta">
      {fmt(Math.abs(change))} {change < 0 ? "fewer" : "more"} reads/s ({fmt(Math.abs(miss - 20) * 5)}% {change < 0 ? "lower" : "higher"}) than at 80% hits with the same demand.
    </p>}
  </div>;
}

export function Results({ traffic, name, onConnection, onComponent }: {
  traffic: Traffic;
  name: Names;
  onConnection(id: ConnectionId): void;
  onComponent(id: ComponentId): void;
}) {
  const links = [...traffic.connections.values()];
  const lookup = links.find(i => i.cache);
  const read = links.find(i => i.role === "reads");
  const event = links.find(i => i.role === "events offered");
  return <>
    <div className="workload-results" role="status" aria-atomic="true">
      <div className="workload-pair">
        <span>{traffic.peakFactor ? "Modeled peak" : traffic.perDay !== undefined ? "Daily average" : "Modeled arrivals"}</span>
        <strong>{fmt(traffic.arrivalsPerSecond)}/s</strong>
      </div>
      <p>{demandFormula(traffic)}</p>
      {lookup && read && event && <CacheSplit traffic={traffic} lookup={lookup} read={read} event={event}/>}
    </div>
    <details>
      <summary>Inspect traffic</summary>
      <p>Expected interactions per second. Select a link or component here or on the canvas.</p>
      {links.map(item => <button className="workload-row" type="button" key={item.link.id}
        onClick={() => onConnection(item.link.id)}>
        <span>{endpoints(item.link, name)}<strong>{fmt(item.perSecond)} {item.role}/s</strong></span>
        <ChevronRight size={16} aria-hidden="true"/>
      </button>)}
      {[...traffic.components.keys()].map(id => <button className="workload-row" type="button" key={id}
        onClick={() => onComponent(id)}>{name(id)}<ChevronRight size={16} aria-hidden="true"/></button>)}
      {[...traffic.background.values()].map(link => <p key={link.id}>{endpoints(link, name)} · Background rate unknown</p>)}
    </details>
    <details>
      <summary>How traffic is calculated</summary>
      <p>Arrivals × sum of (path share × traversals per path). Each arrow keeps its own unit.</p>
      <p>{demandFormula(traffic)}</p>
      {links.map(item => <div className="workload-breakdown" key={item.link.id}>
        <strong>{endpoints(item.link, name)}</strong>
        <RateFormula item={item} traffic={traffic}/>
        <span>{fmt(item.perOperation)} per operation</span>
      </div>)}
      <p>Inputs marked “Example” are illustrative. Other numbers in the fields are yours. Calculations use unrounded inputs.</p>
    </details>
  </>;
}
