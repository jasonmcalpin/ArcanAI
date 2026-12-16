export interface CostEstimate {
  amount: number | null;
  currency: string | null;
  kind: string;
  pricingId: string | null;
  pricingRevision: number | null;
  formula: string | null;
  reason: string | null;
}
export function estimateCost(snapshot: unknown, usage: unknown, resources?: Record<string, unknown>, at?: number): CostEstimate;
export function taskCost(observation: unknown, basis?: 'estimatedCost' | 'reportedCharge'): {
  amount: number | null; currency: string | null; reason: string | null;
  scope?: string; basis?: string; attempts?: number;
};
