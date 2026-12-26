import {
  checkDynamicOllamaReachable,
  getConfiguredAiProvider,
  getOllamaBaseUrl,
  getOllamaModel,
  isPaidCloudAiAllowed,
  resetOllamaReachabilityCache,
} from './providerConfig.ts';

// Kept for backward compatibility with existing startup log and tests.
export const AI_PROVIDER = getConfiguredAiProvider();
export const ALLOW_PAID_CLOUD_AI = isPaidCloudAiAllowed();
export const OLLAMA_BASE_URL = getOllamaBaseUrl();
export const OLLAMA_MODEL = getOllamaModel();

export { resetOllamaReachabilityCache };

export function parseJsonResponse(raw: string | undefined): unknown {
  const cleaned = (raw || '').trim();
  if (!cleaned) {
    throw new Error('Empty JSON output.');
  }
  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(unfenced);
}

export async function checkOllamaReachable(options?: { fresh?: boolean }): Promise<boolean> {
  return checkDynamicOllamaReachable(options);
}

export async function callOllama(params: {
  system: string;
  prompt: string;
  expectJson?: boolean;
}): Promise<string | null> {
  if (getConfiguredAiProvider() !== 'ollama') return null;
  try {
    const reachable = await checkDynamicOllamaReachable();
    if (!reachable) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const resp = await fetch(`${getOllamaBaseUrl()}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: getOllamaModel(),
        system: params.system,
        prompt: params.prompt,
        stream: false,
        format: params.expectJson ? 'json' : undefined,
      }),
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = (await resp.json()) as { response?: string };
    return json.response?.trim() || null;
  } catch {
    return null;
  }
}

export function getProviderMeta(usedOllama: boolean) {
  const model = getOllamaModel();
  const paidAllowed = isPaidCloudAiAllowed();
  return {
    provider: usedOllama ? `ollama (${model})` : 'local-deterministic-fallback',
    model: usedOllama ? model : 'local-rule-engine-v1',
    zero_cost: true,
    paid_cloud_ai_blocked: !paidAllowed,
    note: usedOllama
      ? 'Generated locally via Ollama (₹0 API cost).'
      : 'Ollama server unavailable — executed deterministic local extraction/analysis at ₹0 (no paid API called).',
  };
}
