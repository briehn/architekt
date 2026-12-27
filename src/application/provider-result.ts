/** A successful response is terminal. Failures without positive evidence remain ambiguous.
 * Execution evidence is internal and never part of a public application error. */
export type ProviderResult<Failure extends string> =
  | Readonly<{ ok: true; output: unknown }>
  | Readonly<{ ok: false; type: Failure; execution?: "completed" | "rejected" }>;
