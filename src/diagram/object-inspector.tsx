import { useState, type ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, Focus, MoveRight, Waypoints } from "lucide-react";
import type { ArchitectureComponent, ArchitectureComponentKind } from "../domain/architecture-component";
import type { ArchitectureConnection, ArchitectureConnectionKind } from "../domain/architecture-connection";
import type { ArchitectureBoundary } from "../domain/architecture-boundary";
import type { BoundaryId, ComponentId, ConnectionId } from "../domain/identifiers";
import { getConnectionKindLabel } from "../application/architecture-kind-labels";
import { getComponentKindPresentation } from "./component-kind-presentation";
import { ComponentMark } from "./component-mark";

export const componentDefinition: Record<ArchitectureComponentKind, string> = {
  service: "Handles a specific job, such as looking up a link or counting a click.",
  database: "Stores records so they can be found and changed later.",
  cache: "Keeps copies of frequently used data for faster lookups.",
  queue: "Holds messages until another component can handle them.",
  client: "The part someone uses to interact with the system, such as a browser.",
  gateway: "Receives requests and passes them to the appropriate service.",
  storage: "Keeps files or other objects for later use.",
  "external-service": "A service provided by another system.",
  generic: "A component whose role has not been specified.",
};

const relationshipDefinition: Record<ArchitectureConnectionKind, string> = {
  generic: "The arrow shows the direction. Choose a relationship if you know what it represents.",
  "request-response": "The source expects a response. The arrow points to the component it asks.",
  "data-access": "The source reads or writes data. This relationship does not specify which.",
  "async-messaging": "A message can be handled separately from the work that sends it.",
  streaming: "The source sends an ongoing flow of values or events.",
};

type InspectorProps = {
  component?: ArchitectureComponent;
  connection?: ArchitectureConnection;
  boundary?: ArchitectureBoundary;
  components: readonly ArchitectureComponent[];
  connections: readonly ArchitectureConnection[];
  name(id: ComponentId): string;
  onComponent(id: ComponentId): void;
  onConnection(id: ConnectionId): void;
  onBoundary(id: BoundaryId): void;
  onConnect(source: ComponentId, target: ComponentId): void;
  onFocus(ids: ComponentId[]): void;
  onStructure(): void;
  onLesson?: () => void;
  children: ReactNode;
};

export function Inspector({
  component, connection, boundary, components, connections, name, onComponent,
  onConnection, onBoundary, onConnect, onFocus, onStructure, onLesson, children,
}: InspectorProps) {
  const [destination, setDestination] = useState<ComponentId | "">("");
  if (!component && !connection) return <button className="tool" type="button" onClick={onStructure}>Browse Structure</button>;

  const related = component ? connections.filter(edge =>
    edge.sourceComponentId === component.id || edge.targetComponentId === component.id) : [];
  const reverse = connection && connections.find(edge =>
    edge.targetComponentId === connection.sourceComponentId && edge.sourceComponentId === connection.targetComponentId);
  const destinations = new Set(related.map(edge => edge.targetComponentId));
  const targets = component && components.filter(target => target.id !== component.id && !destinations.has(target.id));
  return (
    <section className="inspector">
      <div className="object-heading">
        {component ? <ComponentMark kind={component.kind} size={44} /> : <Waypoints aria-hidden="true" size={32} />}
        <div>
          <p>{component ? getComponentKindPresentation(component.kind).label : "Connection"}</p>
          <h3>{component ? name(component.id) : connection && getConnectionKindLabel(connection.kind)}</h3>
        </div>
      </div>
      <p>{component ? componentDefinition[component.kind] : connection && relationshipDefinition[connection.kind]}</p>
      <button type="button" className="tool" onClick={() => onFocus(component ? [component.id] :
        connection ? [connection.sourceComponentId, connection.targetComponentId] : [])}>
        <Focus size={16} aria-hidden="true"/> Focus
      </button>
      {children}
      {onLesson && <button className="tool" type="button" onClick={onLesson}>Why separate click reporting?</button>}
      {component && <>
        {boundary && <button type="button" className="object-row" onClick={() => onBoundary(boundary.id)}>Inspect group · {boundary.name}</button>}
        <details>
          <summary>Connect to another component</summary>
          {targets?.length ? <form onSubmit={event => {
            event.preventDefault();
            if (destination && targets.some(target => target.id === destination)) {
              onConnect(component.id, destination);
              setDestination("");
            }
          }}>
            <label htmlFor="connect-destination">Destination
              <select id="connect-destination" value={destination} onChange={event => setDestination(targets.find(target => target.id === event.target.value)?.id ?? "")}>
                <option value="">Choose a destination</option>
                {targets.map(target => <option key={target.id} value={target.id}>{name(target.id)}</option>)}
              </select>
            </label>
            <button className="tool primary" type="submit" disabled={!targets.some(target => target.id === destination)}>Connect</button>
          </form> : <p>Add another component to create a new connection.</p>}
        </details>
        <h4>Connections ({related.length})</h4>
        {!related.length && <p>No connections yet.</p>}
        {related.map(edge => {
          const incoming = edge.targetComponentId === component.id;
          const other = incoming ? edge.sourceComponentId : edge.targetComponentId;
          const Direction = incoming ? ArrowDownLeft : ArrowUpRight;
          return <div className="related" key={edge.id}>
            <button className="object-row" type="button" onClick={() => onConnection(edge.id)}>
              <Direction size={18} aria-hidden="true" />
              <span>{incoming ? "From" : "To"} {name(other)}<small>{getConnectionKindLabel(edge.kind)}</small></span>
            </button>
            <button type="button" className="tool" aria-label={`Inspect ${name(other)}`} onClick={() => onComponent(other)}><MoveRight size={18} aria-hidden="true" /></button>
          </div>;
        })}
      </>}
      {connection && <>
        <h4>Direction</h4>
        <button className="object-row" type="button" onClick={() => onComponent(connection.sourceComponentId)}>Source · {name(connection.sourceComponentId)}</button>
        <button className="object-row" type="button" onClick={() => onComponent(connection.targetComponentId)}>Destination · {name(connection.targetComponentId)}</button>
        {reverse && <button className="object-row" type="button" onClick={() => onConnection(reverse.id)}>Reverse link · {getConnectionKindLabel(reverse.kind)}</button>}
      </>}
      <button type="button" className="tool" onClick={onStructure}>Browse Structure</button>
    </section>
  );
}
