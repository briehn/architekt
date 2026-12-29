import type { ArchitectureConnectionKind } from "../domain/architecture-connection";
import type { ComponentId, ConnectionId } from "../domain/identifiers";
import type { OperationStep, RequestOperation } from "../domain/request-operation";

const browser = "browser" as ComponentId;
const gateway = "gateway" as ComponentId;
const service = "links" as ComponentId;
const cache = "cache" as ComponentId;
const database = "urls" as ComponentId;
const events = "clicks" as ComponentId;
const worker = "worker" as ComponentId;
const reports = "reports" as ComponentId;

function link(id: string, sourceComponentId: ComponentId, targetComponentId: ComponentId, kind: ArchitectureConnectionKind) {
  return { id: id as ConnectionId, sourceComponentId, targetComponentId, kind };
}

const start: OperationStep[] = [
  {
    title: "Open the short link", phase: "request",
    link: link("browser-gateway", browser, gateway, "request-response"),
    explanation: "The browser asks the gateway for a short URL. It needs the destination before it can continue.",
  },
  {
    title: "Forward the request", phase: "request",
    link: link("gateway-links", gateway, service, "request-response"),
    explanation: "The gateway passes the short code to the service that resolves it.",
  },
];

const finish: OperationStep[] = [
  {
    title: "Hand off the click", phase: "handoff",
    link: link("links-clicks", service, events, "async-messaging"),
    explanation: "The service sends a click event to the queue. It waits to hand off the message, without waiting for a report.",
  },
  {
    title: "Return the redirect", phase: "request", at: service,
    explanation: "In this example the service returns the destination for the browser to follow. The exact return route and failure cases are unspecified.",
  },
  {
    title: "Process the click", phase: "background",
    link: link("clicks-worker", events, worker, "async-messaging"),
    explanation: "The worker can process a queued event independently of the redirect. Delivery and timing are unknown.",
  },
  {
    title: "Update the report", phase: "background", dataAction: "write",
    link: link("worker-reports", worker, reports, "data-access"),
    explanation: "The worker writes the click to the reporting database. Reports can lag behind redirects.",
  },
];

const lookup = link("links-cache", service, cache, "data-access");

export const resolveShortLink: RequestOperation = {
  name: "Resolve a short URL",
  description: "Follow a redirect with or without a cached destination, then see how click reporting works separately.",
  entry: browser,
  roles: [
    { id: browser, kind: "client" }, { id: gateway, kind: "gateway" },
    { id: service, kind: "service" }, { id: cache, kind: "cache" },
    { id: database, kind: "database" }, { id: events, kind: "queue" },
    { id: worker, kind: "service" }, { id: reports, kind: "database" },
  ],
  paths: [
    { id: "hit", label: "Cache hit", steps: [
      ...start,
      {
        title: "Find a cached destination", phase: "request", link: lookup, dataAction: "cache-hit",
        explanation: "The service finds the destination in the cache. It can skip the URL database entirely.",
      },
      ...finish,
    ] },
    { id: "miss", label: "Cache miss", steps: [
      ...start,
      {
        title: "Check the cache", phase: "request", link: lookup, dataAction: "cache-miss",
        explanation: "The cache has no destination for this code. In this example the service checks the URL database next.",
      },
      {
        title: "Read the destination", phase: "request", dataAction: "read",
        link: link("links-urls", service, database, "data-access"),
        explanation: "The service reads the mapping from the URL database. Whether it also fills the cache is unknown.",
      },
      ...finish,
    ] },
  ],
};
