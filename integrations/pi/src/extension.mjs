import { resolve } from 'node:path';
import { loadConfiguration } from './config.mjs';
import { createIntegration } from './integration.mjs';

/** Pi owns selection activation and all tool permissions. This package never executes tools. */
export default async function extension(pi) {
  const path = process.env.PI_ARCANAI_CONFIG;
  if (!path) throw new Error('PI_ARCANAI_CONFIG must name an operator-reviewed integration configuration');
  let ui, sessionManager;
  const report = data => pi.appendEntry('arcanai-evidence', data);
  const integration = createIntegration(await loadConfiguration(resolve(path)), {
    report,
    accountingHistory: () => (sessionManager?.getEntries() ?? []).flatMap(entry => entry.type === 'message' ? [entry.message] : entry.type === 'usage' ? [{ role: 'assistant', usage: entry.usage }] : []),
    warn: message => {
      ui?.notify(message, 'warning');
      ui?.setStatus('arcanai-accounting', 'ArcanAI: accounting incomplete — inspect /arcanai-evidence');
    },
  });
  pi.registerProvider(integration.config.providerId, integration.provider());
  pi.on('session_start', async (_event, ctx) => {
    ui = ctx.ui; sessionManager = ctx.sessionManager;
    integration.clearPolicy();
    ctx.ui.notify('ArcanAI uses operator-pinned BML evidence. Run /arcanai-select <policy>. Pi accounting may be incomplete; do not use its displayed totals for budgets or pricing.', 'warning');
  });
  pi.registerCommand('arcanai-select', {
    description: 'Apply a named consumer policy to pinned BML evidence and current ArcanAI capabilities',
    handler: async (args, ctx) => {
      ui = ctx.ui; sessionManager = ctx.sessionManager;
      await ctx.waitForIdle();
      const id = args.trim();
      const result = await integration.decision(id);
      pi.sendMessage({ customType: 'arcanai-selection', content: JSON.stringify(result, null, 2), display: true });
      if (!result.selected) throw new Error('No eligible candidate. Selection report records every rejection; no model was substituted');
      const model = ctx.modelRegistry.find(integration.config.providerId, result.selected);
      if (!model) throw new Error('Selected candidate is not exposed with known Pi context/output limits');
      if (!await pi.setModel(model)) throw new Error('Pi refused model activation; inspect provider authentication');
      integration.activatePolicy(id);
      ctx.ui.notify(`Selected ${result.selected} using ${id}. This grants no tool or execution authority.`, 'info');
    },
  });
  pi.registerCommand('arcanai-evidence', {
    description: 'Display nullable accounting, selection rejections and the pinned integration configuration',
    handler: async (_args, ctx) => {
      const entries = ctx.sessionManager.getEntries().filter(e => e.type === 'custom' && e.customType === 'arcanai-evidence');
      pi.sendMessage({ customType: 'arcanai-evidence-report', content: JSON.stringify({
        policies: integration.config.policies.map(p => p.id), entries: entries.slice(-20),
        warning: 'Pi numeric accounting may contain placeholders. Nullable arcanai-evidence records are authoritative; spending enforcement and active cache accounting are unsupported.',
      }, null, 2), display: true });
    },
  });
  // No prompt-cache TTL is registered: cost/usage placeholders must never trigger warming.
  pi.on('cache_warming_decision', async (_event, ctx) => ctx.model?.provider === integration.config.providerId ? { action: 'stop' } : undefined);
}
