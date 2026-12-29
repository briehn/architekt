import type { ConnectionId } from "../domain/identifiers";
import type { RequestOperation } from "../domain/request-operation";
import type { Demand, Payload, Size, Workload } from "../domain/workload";
import { resolveShortLink } from "../application/resolve-short-link";

export const modes = {
  registered: "Registered users",
  daily: "Daily active users",
  concurrent: "Concurrent users",
  direct: "Direct rate",
};
export const examples = {
  registered: { registered: "1000", active: "20", frequency: "10" },
  daily: { daily: "200", frequency: "10" },
  concurrent: { concurrent: "1000", seconds: "5" },
  direct: { rate: "100" },
};
export type Field = "registered" | "daily" | "concurrent" | "rate" | "active" | "frequency" | "seconds" | "hit" | "factor";
type SizeField = { value: string; unit: Size["unit"]; example?: boolean };
export type PayloadDraft = { forward?: SizeField; response?: SizeField };

export type WorkloadDraft = {
  operation: RequestOperation;
  visible: boolean;
  mode: Demand["kind"];
  fields: Partial<Record<Field, string>>;
  illustrative: ReadonlySet<Field>;
  accepted: boolean;
  peak: boolean;
  payloads: ReadonlyMap<ConnectionId, PayloadDraft>;
  selected?: ConnectionId;
  overlay: boolean;
  metric: "rate" | "forward";
};

export function newDraft(operation: RequestOperation): WorkloadDraft {
  return { operation, visible: true, mode: "registered", fields: {}, illustrative: new Set(),
    accepted: false, peak: false, payloads: new Map(), overlay: true, metric: "rate" };
}

export function fillExample(draft: WorkloadDraft): WorkloadDraft {
  const values = { ...examples[draft.mode], ...(draft.operation === resolveShortLink && { hit: "80" }) };
  return { ...draft, fields: { ...draft.fields, ...values },
    illustrative: new Set([...draft.illustrative, ...Object.keys(values) as Field[]]) };
}

// Preserve incomplete edits as text. Never let a blank or a non-decimal literal become zero.
export function parseAmount(text = "") {
  const value = text.trim();
  if (!value) return null;
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return NaN;
  const n = Number(value);
  return n === 0 && /[1-9]/.test(value.split(/e/i)[0]) ? NaN : n;
}

export function workloadInputs(draft: WorkloadDraft): Workload {
  const { fields, mode } = draft;
  const users = mode === "direct" ? null : parseAmount(fields[mode]);
  const dailyFrequency = parseAmount(fields.frequency);
  const demand: Demand = mode === "direct" ? { kind: mode, perSecond: parseAmount(fields.rate) }
    : mode === "concurrent" ? { kind: mode, users, secondsBetween: parseAmount(fields.seconds) }
    : mode === "registered" ? { kind: mode, users, activePercent: parseAmount(fields.active), dailyFrequency }
    : { kind: mode, users, dailyFrequency };
  const hit = parseAmount(fields.hit);
  const pathPercent = draft.operation === resolveShortLink
    ? new Map([["hit", hit], ["miss", hit === null ? null : 100 - hit]])
    : new Map([["custom", 100]]);
  const payloads = new Map<ConnectionId, Payload>();
  for (const [id, sizes] of draft.payloads) {
    const size = (field?: SizeField) => field && { value: parseAmount(field.value), unit: field.unit };
    payloads.set(id, { forward: size(sizes.forward), response: size(sizes.response) });
  }
  return { demand, pathPercent, acceptSequence: draft.accepted, payloads,
    peakFactor: draft.peak ? parseAmount(fields.factor) : undefined };
}

const digits = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 6 });
export function formatRate(value: number) {
  return value !== 0 && (Math.abs(value) < 0.00001 || Math.abs(value) >= 1e10)
    ? value.toExponential(3) : digits.format(value);
}
