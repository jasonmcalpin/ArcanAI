import type {Api, Model} from '@earendil-works/pi-ai';
import type {ProviderConfig} from '@earendil-works/pi-coding-agent';
import type {SelectionDecision} from './selection.js';
/** All definitions are validated against the distributed schemas before provider registration. */
export interface IntegrationInput {config: unknown; catalog: unknown; pricing?: unknown; taskCosts?: unknown}
export interface IntegrationOptions {
  fetcher?: typeof fetch;
  env?: Record<string, string | undefined>;
  report?(event: Record<string, unknown>): void;
  warn?(message: string): void;
  accountingHistory?(): unknown[];
}
export interface PiIntegration {
  config: Record<string, unknown>;
  catalog: Record<string, unknown>;
  decision(policyId: string, signal?: AbortSignal): Promise<SelectionDecision>;
  models(): Model<Api>[];
  streamSimple: NonNullable<ProviderConfig['streamSimple']>;
  clearPolicy(): void;
  activatePolicy(id: string): void;
  provider(): ProviderConfig;
}
export function createIntegration(input: IntegrationInput, options?: IntegrationOptions): PiIntegration;
