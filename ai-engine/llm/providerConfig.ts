export type ConfiguredAiProvider = 'ollama' | 'gemini' | 'local';
export type ActiveAiMode = 'gemini' | 'ollama' | 'local-fallback' | 'gemini-blocked';
export type ProviderStatusCode =
  | 'gemini_ready'
  | 'gemini_disabled'
  | 'gemini_key_missing'
  | 'ollama_ready'
  | 'ollama_unavailable_fallback'
  | 'local_fallback_active';

export interface AiProviderStatus {
  configuredProvider: ConfiguredAiProvider;
  activeMode: ActiveAiMode;
  statusCode: ProviderStatusCode;
  label: string;
  message: string;
  model: string;
  paidCloudAiAllowed: boolean;
  geminiKeyConfigured: boolean;
  ollamaReachable: boolean;
  ollamaUrl: string;
  zeroCost: boolean;
  asOf: string;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function getConfiguredAiProvider(): ConfiguredAiProvider {
  const raw = (process.env.AI_PROVIDER || 'ollama').trim().toLowerCase();
  if (raw === 'gemini') return 'gemini';
  if (raw === 'local' || raw === 'fallback' || raw === 'deterministic') return 'local';
  return 'ollama';
}

export function isPaidCloudAiAllowed(): boolean {
  return (process.env.ALLOW_PAID_CLOUD_AI || '').trim().toLowerCase() === 'true';
}

export function getOllamaBaseUrl(): string {
  return (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').trim().replace(/\/$/, '');
}

export function getOllamaModel(): string {
  return (process.env.OLLAMA_MODEL || 'llama3.2:3b').trim();
}

export function readSanitizedGeminiKey(): string {
  const raw = process.env.GEMINI_API_KEY || '';
  return raw.trim().replace(/^(['"])([\s\S]*)\1$/, '$2').trim();
}

export function isGeminiKeyConfigured(): boolean {
  const key = readSanitizedGeminiKey();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

let cachedOllama: { baseUrl: string; value: boolean; checkedAt: number } | null = null;
const OLLAMA_CACHE_TTL_MS = 15_000;

export function resetOllamaReachabilityCache(): void {
  cachedOllama = null;
}

export async function checkDynamicOllamaReachable(options?: { fresh?: boolean }): Promise<boolean> {
  if (getConfiguredAiProvider() !== 'ollama') return false;
  const baseUrl = getOllamaBaseUrl();
  const now = Date.now();
  if (
    !options?.fresh &&
    cachedOllama &&
    cachedOllama.baseUrl === baseUrl &&
    now - cachedOllama.checkedAt < OLLAMA_CACHE_TTL_MS
  ) {
    return cachedOllama.value;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 450);
    const resp = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    cachedOllama = { baseUrl, value: resp.ok, checkedAt: now };
    return resp.ok;
  } catch {
    cachedOllama = { baseUrl, value: false, checkedAt: now };
    return false;
  }
}

export async function resolveAiProviderStatus(options?: { fresh?: boolean }): Promise<AiProviderStatus> {
  const configuredProvider = getConfiguredAiProvider();
  const paidCloudAiAllowed = isPaidCloudAiAllowed();
  const geminiKeyConfigured = isGeminiKeyConfigured();
  const ollamaUrl = getOllamaBaseUrl();
  const ollamaModel = getOllamaModel();
  const asOf = new Date().toISOString();

  if (configuredProvider === 'gemini') {
    if (!paidCloudAiAllowed) {
      return {
        configuredProvider,
        activeMode: 'gemini-blocked',
        statusCode: 'gemini_disabled',
        label: 'Gemini Disabled',
        message:
          'Gemini provider disabled. Set ALLOW_PAID_CLOUD_AI=true on the server to enable Gemini API calls, or set AI_PROVIDER=ollama to use the local fallback engine.',
        model: DEFAULT_GEMINI_MODEL,
        paidCloudAiAllowed,
        geminiKeyConfigured,
        ollamaReachable: false,
        ollamaUrl,
        zeroCost: true,
        asOf,
      };
    }

    if (!geminiKeyConfigured) {
      return {
        configuredProvider,
        activeMode: 'gemini-blocked',
        statusCode: 'gemini_key_missing',
        label: 'Gemini Key Missing',
        message:
          'Gemini API key missing. Add GEMINI_API_KEY in Settings > Secrets (or your hosting Environment variables) and restart the server.',
        model: DEFAULT_GEMINI_MODEL,
        paidCloudAiAllowed,
        geminiKeyConfigured,
        ollamaReachable: false,
        ollamaUrl,
        zeroCost: false,
        asOf,
      };
    }

    return {
      configuredProvider,
      activeMode: 'gemini',
      statusCode: 'gemini_ready',
      label: 'Gemini Active',
      message: `Gemini provider ready (${DEFAULT_GEMINI_MODEL}). API key stays strictly on the server.`,
      model: DEFAULT_GEMINI_MODEL,
      paidCloudAiAllowed,
      geminiKeyConfigured,
      ollamaReachable: false,
      ollamaUrl,
      zeroCost: false,
      asOf,
    };
  }

  if (configuredProvider === 'local') {
    return {
      configuredProvider,
      activeMode: 'local-fallback',
      statusCode: 'local_fallback_active',
      label: 'Local Fallback',
      message: 'Local fallback engine active. No external or paid cloud AI calls are made.',
      model: 'local-rule-engine-v1',
      paidCloudAiAllowed,
      geminiKeyConfigured,
      ollamaReachable: false,
      ollamaUrl,
      zeroCost: true,
      asOf,
    };
  }

  // AI_PROVIDER=ollama
  const ollamaReachable = await checkDynamicOllamaReachable({ fresh: options?.fresh });
  if (ollamaReachable) {
    return {
      configuredProvider,
      activeMode: 'ollama',
      statusCode: 'ollama_ready',
      label: 'Ollama Active',
      message: `Ollama server reachable (${ollamaModel}). Generating responses locally with zero paid cloud AI calls.`,
      model: ollamaModel,
      paidCloudAiAllowed,
      geminiKeyConfigured,
      ollamaReachable: true,
      ollamaUrl,
      zeroCost: true,
      asOf,
    };
  }

  return {
    configuredProvider,
    activeMode: 'local-fallback',
    statusCode: 'ollama_unavailable_fallback',
    label: 'Local Fallback',
    message: 'Ollama server unavailable — local fallback engine active (no paid cloud AI calls made).',
    model: 'local-rule-engine-v1',
    paidCloudAiAllowed,
    geminiKeyConfigured,
    ollamaReachable: false,
    ollamaUrl,
    zeroCost: true,
    asOf,
  };
}
