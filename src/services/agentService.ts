import type {
  AgentCompanyProfile,
  AgentDocumentRecord,
  AgentEvidenceItem,
  AgentFullReport,
  AgentInvestigationSummary,
  AgentMode,
  AgentShareStatus,
  AgentWorkflowEvent,
  MessageFeedbackRating,
  SharedConversationPayload,
} from '../../shared/types/agent';
import { apiUrl, readApiJson } from './apiClient';

async function agentRequest<T>(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'NEXUS-AI');

  try {
    const resp = await fetch(apiUrl(path), {
      ...init,
      credentials: 'include',
      headers,
    });

    return readApiJson<T>(resp);
  } catch (err) {
    if (init.signal?.aborted || (err as { name?: string })?.name === 'AbortError') {
      return { ok: false as const, data: null, isHtmlFallback: false, error: 'Request cancelled' };
    }
    return {
      ok: false as const,
      data: null,
      isHtmlFallback: false,
      error: err instanceof Error ? err.message : 'Network error.',
    };
  }
}

export async function startInvestigationApi(
  params: {
    problem_statement: string;
    tender_id?: string | null;
    company_id?: string;
    company_profile?: Partial<AgentCompanyProfile> | null;
    agent_mode?: AgentMode;
  },
  signal?: AbortSignal
) {
  return agentRequest<{ report: AgentFullReport }>('/api/agent/start', {
    method: 'POST',
    body: JSON.stringify(params),
    signal,
  });
}

export async function sendAgentChatApi(
  params: {
    thread_id: string;
    message: string;
    company_profile?: Partial<AgentCompanyProfile> | null;
    agent_mode?: AgentMode;
  },
  signal?: AbortSignal
) {
  return agentRequest<{ report: AgentFullReport }>('/api/agent/chat', {
    method: 'POST',
    body: JSON.stringify(params),
    signal,
  });
}

export async function getAgentReportApi(threadId: string) {
  return agentRequest<{ report: AgentFullReport }>(`/api/agent/report/${encodeURIComponent(threadId)}`);
}

export interface UploadAgentDocResponse {
  document: {
    id: string;
    fileName: string;
    pageCount: number;
    extractionMethod: string;
    ocrUsed: boolean;
    warning: string | null;
    scanStatus: string;
  };
  report: AgentFullReport;
}

export function uploadAgentDocumentApi(
  params: {
    thread_id: string;
    fileName: string;
    fileBase64: string;
    reassess?: boolean;
  },
  onProgress?: (percent: number) => void
): Promise<{ ok: true; data: UploadAgentDocResponse } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiUrl('/api/agent/upload'), true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('X-Requested-With', 'NEXUS-AI');

    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && ev.total > 0) {
          onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
    }

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve({ ok: true, data: parsed as UploadAgentDocResponse });
        } else {
          resolve({ ok: false, error: parsed?.error || `Upload failed (HTTP ${xhr.status}).` });
        }
      } catch {
        resolve({ ok: false, error: `Upload failed with unexpected response (HTTP ${xhr.status}).` });
      }
    };

    xhr.onerror = () => {
      resolve({ ok: false, error: 'Network error during upload.' });
    };

    xhr.send(JSON.stringify(params));
  });
}

export async function getEvidenceDetailApi(evidenceId: string) {
  return agentRequest<{
    evidence: AgentEvidenceItem;
    document: AgentDocumentRecord | null;
  }>(`/api/agent/evidence/${encodeURIComponent(evidenceId)}`);
}

export async function reassessInvestigationApi(
  threadId: string,
  companyProfile?: Partial<AgentCompanyProfile> | null,
  agentMode?: AgentMode
) {
  return agentRequest<{ report: AgentFullReport }>(
    `/api/agent/reassess/${encodeURIComponent(threadId)}`,
    {
      method: 'POST',
      body: JSON.stringify({
        company_profile: companyProfile ?? undefined,
        agent_mode: agentMode,
      }),
    }
  );
}

export async function toggleAgentTaskApi(taskId: string) {
  return agentRequest<{
    ok: boolean;
    taskId: string;
    status: string;
    completedAt: string | null;
    report: AgentFullReport;
  }>(`/api/agent/tasks/${encodeURIComponent(taskId)}/complete`, {
    method: 'POST',
  });
}

export async function selectAgentSolutionApi(solutionId: string) {
  return agentRequest<{ ok: boolean; report: AgentFullReport }>(
    `/api/agent/solutions/${encodeURIComponent(solutionId)}/select`,
    {
      method: 'POST',
    }
  );
}

export async function decideAgentApprovalApi(threadId: string, decision: 'approved' | 'declined') {
  return agentRequest<{ ok: boolean; report: AgentFullReport }>(
    `/api/agent/approvals/${encodeURIComponent(threadId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }
  );
}

export async function getAgentHistoryApi(options?: { q?: string; includeArchived?: boolean }) {
  const qs = new URLSearchParams();
  if (options?.q?.trim()) qs.set('q', options.q.trim());
  if (options?.includeArchived) qs.set('includeArchived', 'true');
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return agentRequest<{ investigations: AgentInvestigationSummary[] }>(`/api/agent/history${suffix}`);
}

export async function updateAgentThreadApi(
  threadId: string,
  patch: { title?: string; pinned?: boolean; archived?: boolean }
) {
  return agentRequest<{
    ok: boolean;
    threadId: string;
    title: string;
    pinned: boolean;
    archived: boolean;
    updatedAt: string;
  }>(`/api/agent/threads/${encodeURIComponent(threadId)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function deleteAgentThreadApi(threadId: string) {
  return agentRequest<{ ok: boolean; deleted: boolean; filesRemoved: number }>(
    `/api/agent/threads/${encodeURIComponent(threadId)}`,
    { method: 'DELETE' }
  );
}

export async function submitMessageFeedbackApi(
  messageId: string,
  rating: MessageFeedbackRating,
  comment?: string
) {
  return agentRequest<{ ok: boolean; messageId: string; rating: MessageFeedbackRating }>(
    `/api/agent/messages/${encodeURIComponent(messageId)}/feedback`,
    {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    }
  );
}

export async function getShareStatusApi(threadId: string) {
  return agentRequest<{ share: AgentShareStatus }>(
    `/api/agent/threads/${encodeURIComponent(threadId)}/share`
  );
}

export async function createShareLinkApi(
  threadId: string,
  options: { expiresInHours?: number | null; includeDocuments?: boolean }
) {
  return agentRequest<{
    shareUrlPath: string;
    token: string;
    permissions: 'read_only';
    includeDocuments: boolean;
    expiresAt: string | null;
    createdAt: string;
  }>(`/api/agent/threads/${encodeURIComponent(threadId)}/share`, {
    method: 'POST',
    body: JSON.stringify(options),
  });
}

export async function revokeShareLinkApi(threadId: string) {
  return agentRequest<{ ok: boolean; isShared: false; revokedAt: string }>(
    `/api/agent/threads/${encodeURIComponent(threadId)}/share`,
    { method: 'DELETE' }
  );
}

export async function getPublicSharedConversationApi(token: string) {
  const resp = await fetch(apiUrl(`/api/shared/${encodeURIComponent(token)}`), {
    method: 'GET',
  });
  return readApiJson<{ conversation: SharedConversationPayload }>(resp);
}

export function subscribeAgentStream(
  threadId: string,
  onEvent: (event: AgentWorkflowEvent) => void
): () => void {
  const es = new EventSource(apiUrl(`/api/agent/stream/${encodeURIComponent(threadId)}`), {
    withCredentials: true,
  });

  const handler = (msg: MessageEvent) => {
    try {
      const parsed = JSON.parse(msg.data) as AgentWorkflowEvent;
      onEvent(parsed);
    } catch {
      // Ignore malformed SSE payload
    }
  };

  es.addEventListener('workflow', handler as EventListener);
  es.onerror = () => {
    // Allow browser EventSource retry quietly
  };

  return () => {
    es.removeEventListener('workflow', handler as EventListener);
    es.close();
  };
}

export interface AgentProviderStatus {
  configuredProvider: 'ollama' | 'gemini' | 'local';
  activeMode: 'gemini' | 'ollama' | 'local-fallback' | 'gemini-blocked';
  statusCode:
    | 'gemini_ready'
    | 'gemini_disabled'
    | 'gemini_key_missing'
    | 'ollama_ready'
    | 'ollama_unavailable_fallback'
    | 'local_fallback_active';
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

export async function getAgentProviderStatusApi(fresh = false) {
  return agentRequest<{ provider: AgentProviderStatus }>(
    fresh ? '/api/agent/provider-status?fresh=1' : '/api/agent/provider-status',
    { method: 'GET' }
  );
}

export interface AgentDashboardStats {
  totals: {
    sessions: number;
    userMessages: number;
    assistantMessages: number;
    documentsUploaded: number;
    documentPagesRead: number;
    webSourcesCited: number;
    planningRuns: number;
  };
  dailyActivity: Array<{
    day: string;
    userMessages: number;
    assistantMessages: number;
  }>;
  modeBreakdown: Array<{
    mode: string;
    count: number;
  }>;
  statusBreakdown: Array<{
    status: string;
    count: number;
  }>;
  asOf: string;
}

export async function getAgentDashboardStatsApi() {
  return agentRequest<{ stats: AgentDashboardStats }>('/api/agent/dashboard-stats', {
    method: 'GET',
  });
}

export interface AgentPlanStep {
  id: string;
  phase: 'goal' | 'plan' | 'tools' | 'check' | 'report';
  label: string;
  status: 'pending' | 'running' | 'completed' | 'skipped' | 'failed';
  detail?: string;
}

export interface AgentPlanState {
  goal: string;
  steps: AgentPlanStep[];
}

export interface BidMitraStreamCallbacks {
  onThread?: (data: { threadId: string; userMessageId: string }) => void;
  onStatus?: (label: string) => void;
  onPlan?: (plan: AgentPlanState) => void;
  onDelta?: (text: string) => void;
  onReset?: () => void;
  onDone?: (data: {
    report: AgentFullReport;
    model: string;
    sources: Array<{ url: string; title: string }>;
    plan?: AgentPlanState | null;
    incomplete?: boolean;
    incompleteReason?: string;
    executionStatus?: 'completed' | 'partial' | 'interrupted';
    providerStatus?: AgentProviderStatus;
  }) => void;
  onError?: (error: string, providerStatus?: AgentProviderStatus) => void;
}

export async function streamBidMitraChatApi(
  params: {
    thread_id?: string | null;
    message: string;
    tender_id?: string | null;
    company_profile?: Partial<AgentCompanyProfile> | null;
    agent_mode?: AgentMode;
    regenerate?: boolean;
  },
  callbacks: BidMitraStreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  let resp: Response;
  try {
    resp = await fetch(apiUrl('/api/agent/bidmitra/stream'), {
      method: 'POST',
      credentials: 'include',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NEXUS-AI',
      },
      body: JSON.stringify(params),
    });
  } catch (err) {
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
    callbacks.onError?.(err instanceof Error ? err.message : 'Unable to connect to stream.');
    return;
  }

  if (!resp.ok) {
    let errText = `Request failed (HTTP ${resp.status}).`;
    try {
      const json = (await resp.json()) as { error?: string };
      if (json?.error) errText = json.error;
    } catch {
      /* ignore */
    }
    callbacks.onError?.(errText);
    return;
  }

  if (!resp.body) {
    callbacks.onError?.('Streaming response unavailable in this browser.');
    return;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchFrame = (frame: string) => {
    const lines = frame.split('\n');
    let eventName = 'message';
    let dataRaw = '';
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataRaw += line.slice(5).trim();
      }
    }
    if (!dataRaw) return;
    try {
      const payload = JSON.parse(dataRaw);
      if (eventName === 'thread') callbacks.onThread?.(payload);
      else if (eventName === 'status') callbacks.onStatus?.(payload.label || 'Thinking…');
      else if (eventName === 'plan') callbacks.onPlan?.(payload as AgentPlanState);
      else if (eventName === 'delta') callbacks.onDelta?.(payload.text || '');
      else if (eventName === 'reset') callbacks.onReset?.();
      else if (eventName === 'done') callbacks.onDone?.(payload);
      else if (eventName === 'error') callbacks.onError?.(payload.error || 'BidMitra error.', payload.providerStatus);
    } catch {
      /* ignore malformed frame */
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';
      for (const frame of parts) {
        if (frame.trim()) dispatchFrame(frame);
      }
    }
    if (buffer.trim()) dispatchFrame(buffer);
  } catch (err) {
    if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
    callbacks.onError?.(err instanceof Error ? err.message : 'Stream interrupted.');
  }
}
