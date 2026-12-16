/** Definitions remain schema-validated JSON; TypeScript is not a validation or authority boundary. */
export interface CandidateDecision {
  id: string;
  profileId: string;
  eligible: boolean;
  rejected: Array<{code: string; detail: string | undefined}>;
  notices: string[];
  metrics: Record<string, {value: number | null; unit: string; [field: string]: unknown}>;
  availability: Record<string, unknown>;
  capabilityState: unknown;
}
export interface SelectionDecision {
  revision: string;
  policyId: string;
  policyDigest: string;
  catalogDigest: string;
  observedAt: string;
  selected: string | null;
  candidates: CandidateDecision[];
  authority: string;
  identityAssurance: string;
}
export function digest(value: unknown): string;
export function pointer(value: unknown, path: string): unknown;
export function select(input: {
  catalog: unknown; candidates: unknown[]; policy: unknown;
  capabilities: Record<string, unknown>; availability: Record<string, unknown>;
  taskCosts?: unknown[]; now?: number;
}): SelectionDecision;
