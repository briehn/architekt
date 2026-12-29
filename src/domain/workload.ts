import type { ArchitectureConnection } from "./architecture-connection";
import type { ArchitectureGraph } from "./architecture-graph";
import type { ComponentId, ConnectionId } from "./identifiers";
import { resolveOperationPath, type OperationStep, type RequestOperation } from "./request-operation";

type Input = number | null;
export type Demand =
  | { kind: "direct"; perSecond: Input }
  | { kind: "registered"; users: Input; activePercent: Input; dailyFrequency: Input }
  | { kind: "daily"; users: Input; dailyFrequency: Input }
  | { kind: "concurrent"; users: Input; secondsBetween: Input };

export type Size = { value: Input; unit: "B" | "KiB" };
export type Payload = { forward?: Size; response?: Size };

export type Workload = Readonly<{
  demand: Demand;
  peakFactor?: Input;
  pathPercent: ReadonlyMap<string, Input>;
  acceptSequence?: boolean;
  payloads?: ReadonlyMap<ConnectionId, Payload>;
}>;

type Role = "requests" | "accesses" | "lookups" | "reads" | "writes" | "events offered";
type Contribution = {
  path: string;
  percent: number;
  count: number;
  outcome?: "cache-hit" | "cache-miss";
};
export type Interaction = {
  link: Readonly<ArchitectureConnection>;
  role: Role;
  terms: Contribution[];
  perOperation: number;
  perSecond: number;
  cache?: { hitsPerSecond: number; missesPerSecond: number };
  forward: DataRate;
  response?: DataRate;
};
type DataRate = { bytes: number; bytesPerSecond: number } | null;
type ComponentWork = {
  incoming: Map<Role, number>;
  outgoing: Map<Role, number>;
};
export type Traffic = {
  demand: Demand;
  perDay?: number;
  basePerSecond: number;
  peakFactor?: number;
  arrivalsPerSecond: number;
  connections: Map<ConnectionId, Interaction>;
  components: Map<ComponentId, ComponentWork>;
  background: Map<ConnectionId, Readonly<ArchitectureConnection>>;
};
type Problem = "unknown" | "invalid" | "unsupported" | "unavailable";
export type Calculation = { ok: true; traffic: Traffic } | { ok: false; kind: Problem; reason: string };

class WorkloadProblem extends Error {
  constructor(readonly kind: Problem, reason: string) { super(reason); }
}

function numberInput(value: Input, name: string, max = Number.MAX_VALUE): number {
  if (value === null) throw new WorkloadProblem("unknown", `Enter ${name} to calculate traffic.`);
  if (!Number.isFinite(value) || value < 0 || value > max) {
    throw new WorkloadProblem("invalid", max === 100
      ? `Use 0 to 100 for ${name}.` : `Use a finite, nonnegative value for ${name}.`);
  }
  return value;
}

function checked(value: number, underflow = false) {
  if (!Number.isFinite(value) || underflow) {
    throw new WorkloadProblem("invalid", "Calculation outside the numeric range. Adjust the inputs.");
  }
  return value;
}

function product(a: number, b: number) {
  return checked(a * b, a !== 0 && b !== 0 && a * b === 0);
}

function arrivals(demand: Demand) {
  if (demand.kind === "direct") return { basePerSecond: numberInput(demand.perSecond, "operations per second") };
  if (demand.kind !== "registered" && demand.kind !== "daily" && demand.kind !== "concurrent") {
    throw new WorkloadProblem("unsupported", "Choose a supported source of demand.");
  }
  const users = numberInput(demand.users, "the number of users");
  if (!Number.isSafeInteger(users)) throw new WorkloadProblem("invalid", "Enter a whole, safe number of users.");
  if (demand.kind === "concurrent") {
    const seconds = numberInput(demand.secondsBetween, "seconds between operations");
    if (!seconds) throw new WorkloadProblem("invalid", "Seconds between operations must be positive.");
    return { basePerSecond: checked(users / seconds) };
  }
  const active = demand.kind === "registered"
    ? product(users, product(numberInput(demand.activePercent, "daily active percentage", 100), 0.01))
    : users;
  const perDay = product(active, numberInput(demand.dailyFrequency, "daily operations per active user"));
  return { perDay, basePerSecond: checked(perDay / 86400, perDay > 0 && perDay / 86400 === 0) };
}

function dataRate(size: Size | undefined, rate: number): DataRate {
  if (!size || size.value === null) return null;
  if (size.unit !== "B" && size.unit !== "KiB") throw new WorkloadProblem("invalid", "Choose B or KiB.");
  const bytes = product(numberInput(size.value, "payload size"), size.unit === "KiB" ? 1024 : 1);
  return { bytes, bytesPerSecond: product(bytes, rate) };
}

type LinkedStep = Extract<OperationStep, { link: unknown }>;
function roleFor(step: LinkedStep): Role {
  if (step.dataAction && step.link.kind !== "data-access") {
    throw new WorkloadProblem("unsupported", "Data actions require a data access link.");
  }
  if (step.link.kind === "request-response") return "requests";
  if (step.link.kind === "async-messaging") return "events offered";
  switch (step.dataAction) {
    case "read": return "reads";
    case "write": return "writes";
    case "cache-hit": case "cache-miss": return "lookups";
    default: return "accesses";
  }
}

// Validate the entire operation, including zero-weight paths. A cursor is never an input.
function resolveTerms(graph: ArchitectureGraph, operation: RequestOperation, input: Workload) {
  const groups = new Map<ConnectionId, Pick<Interaction, "link" | "role" | "terms">>();
  const background: Traffic["background"] = new Map();
  const paths = operation.paths.map(path => {
    const result = resolveOperationPath(graph, operation, path.id);
    if (!result.ok) throw new WorkloadProblem("unavailable", `${path.label} · ${result.reason}`);
    return result.path;
  });
  if (!paths.length || [...input.pathPercent.keys()].some(id => !paths.some(p => p.id === id))) {
    throw new WorkloadProblem("invalid", "Check the operation alternatives.");
  }

  let total = 0;
  for (const path of paths) {
    const percent = numberInput(input.pathPercent.get(path.id) ?? null, `the share for ${path.label}`, 100);
    total += percent;
    let last = operation.entry;
    let handedOff = false;
    for (const step of path.steps) {
      if (!step.link) continue;
      const { link } = step;
      if (step.phase === "unspecified") {
        if (!input.acceptSequence) throw new WorkloadProblem("unknown", "Confirm one traversal per chosen link.");
        if (handedOff || link.sourceComponentId !== last) {
          throw new WorkloadProblem("unsupported", "End the sequence at the first message. Delivery and subsequent work are unknown.");
        }
        handedOff = link.kind === "async-messaging";
        last = link.targetComponentId;
      }
      if (step.phase === "background") {
        background.set(link.id, link);
        continue;
      }
      const count = step.times ?? 1;
      if (!Number.isSafeInteger(count) || count < 1 || (step.phase === "unspecified" && count !== 1)) {
        throw new WorkloadProblem("invalid", "Each traversal count must be a positive whole number matching the path.");
      }
      const role = roleFor(step);
      const group = groups.get(link.id) ?? { link, role, terms: [] as Contribution[] };
      if (group.role !== role) throw new WorkloadProblem("unsupported", "Different work types on the same connection need separate models.");
      const outcome = step.dataAction;
      group.terms.push({ path: path.id, percent, count,
        ...(outcome === "cache-hit" || outcome === "cache-miss" ? { outcome } : {}) });
      groups.set(link.id, group);
    }
  }
  if (Math.abs(total - 100) > 1e-10) throw new WorkloadProblem("invalid", "Exclusive path shares must total 100%.");
  if (!groups.size || [...background.keys()].some(id => groups.has(id))) {
    throw new WorkloadProblem("unsupported", "This operation needs distinct foreground and background links.");
  }
  for (const id of input.payloads?.keys() ?? []) {
    if (!groups.has(id)) throw new WorkloadProblem("invalid", "A payload does not match a modeled interaction.");
  }
  return { groups, background };
}

export function calculateWorkload(graph: ArchitectureGraph, operation: RequestOperation, input: Workload): Calculation {
  try {
    const { groups, background } = resolveTerms(graph, operation, input);
    const base = arrivals(input.demand);
    const peakFactor = input.peakFactor === undefined ? undefined : numberInput(input.peakFactor, "a peak multiplier");
    if (peakFactor !== undefined && peakFactor < 1) throw new WorkloadProblem("invalid", "Use a peak multiplier of at least 1.");
    const rate = product(base.basePerSecond, peakFactor ?? 1);
    const connections: Traffic["connections"] = new Map();
    const components: Traffic["components"] = new Map();
    function record(id: ComponentId, direction: keyof ComponentWork, role: Role, amount: number) {
      const work = components.get(id) ?? { incoming: new Map<Role, number>(), outgoing: new Map<Role, number>() };
      const rates = work[direction];
      rates.set(role, checked((rates.get(role) ?? 0) + amount));
      components.set(id, work);
    }

    for (const [id, group] of groups) {
      const { link, role, terms } = group;
      const expected = (parts: Contribution[]) => {
        const weighted = parts.reduce((sum, t) => sum + product(t.percent, t.count), 0);
        return checked(weighted / 100, weighted > 0 && weighted / 100 === 0);
      };
      const perOperation = expected(terms);
      const perSecond = product(rate, perOperation);
      const sizes = input.payloads?.get(id);
      if (sizes?.response && link.kind !== "request-response") {
        throw new WorkloadProblem("unsupported", "Only request/response links model return bytes.");
      }
      const interaction: Interaction = { ...group, perOperation, perSecond, forward: dataRate(sizes?.forward, perSecond) };
      if (link.kind === "request-response") interaction.response = dataRate(sizes?.response, perSecond);
      if (role === "lookups") {
        interaction.cache = {
          hitsPerSecond: product(rate, expected(terms.filter(t => t.outcome === "cache-hit"))),
          missesPerSecond: product(rate, expected(terms.filter(t => t.outcome === "cache-miss"))),
        };
      }
      connections.set(id, interaction);
      record(link.sourceComponentId, "outgoing", role, perSecond);
      record(link.targetComponentId, "incoming", role, perSecond);
    }
    return { ok: true, traffic: { demand: input.demand, ...base, peakFactor, arrivalsPerSecond: rate,
      components, connections, background } };
  } catch (error) {
    if (error instanceof WorkloadProblem) return { ok: false, kind: error.kind, reason: error.message };
    throw error;
  }
}
