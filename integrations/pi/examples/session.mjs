import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAgentSession, DefaultResourceLoader, ModelRuntime, SessionManager, SettingsManager } from '@earendil-works/pi-coding-agent';
const dir = await mkdtemp(join(tmpdir(), 'arcanai-pi-example-'));
process.env.PI_ARCANAI_CONFIG = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('./config.json', import.meta.url));
const settings = SettingsManager.inMemory({ retry: { enabled: false }, compaction: { enabled: false }, cacheWarming: 'off' });
let session;
try {
  const loader = new DefaultResourceLoader({ cwd: dir, agentDir: dir, settingsManager: settings,
    noExtensions: true, noSkills: true, noThemes: true, noPromptTemplates: true, noContextFiles: true,
    additionalExtensionPaths: [fileURLToPath(new URL('../src/extension.mjs', import.meta.url))] });
  await loader.reload();
  if (loader.getExtensions().errors.length) throw new Error(JSON.stringify(loader.getExtensions().errors));
  const modelRuntime = await ModelRuntime.create({ authPath: join(dir, 'auth.json'), modelsPath: null, allowModelNetwork: false, refreshOnCreate: false });
  ({ session } = await createAgentSession({ cwd: dir, agentDir: dir, resourceLoader: loader, modelRuntime,
    sessionManager: SessionManager.inMemory(dir), settingsManager: settings, tools: [], thinkingLevel: 'off' }));
  await session.bindExtensions({});
  await session.prompt('/arcanai-select balanced');
  if (!['arcanai-demo','arcanai-demo-cost'].includes(session.model?.provider)) throw new Error('Pi did not activate the integration model');
  await session.prompt('Check the integration');
  const answer = session.state.messages.filter(m => m.role === 'assistant').at(-1);
  if (answer?.stopReason !== 'stop') throw new Error(answer?.errorMessage ?? 'No completed response');
  console.log(JSON.stringify(answer, null, 2));
} finally {
  session?.dispose();
  await rm(dir, { recursive: true, force: true });
}
