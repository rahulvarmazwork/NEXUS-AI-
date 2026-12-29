import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import type {
  AgentCompanyProfile,
  AgentDocumentRecord,
  AgentEvidenceItem,
  AgentFullReport,
  AgentMode,
  AgentWorkflowEvent,
  MessageFeedbackRating,
} from '../../../shared/types/agent';
import { useAuth } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import {
  type AgentPlanState,
  type AgentProviderStatus,
  decideAgentApprovalApi,
  getAgentProviderStatusApi,
  getAgentReportApi,
  getEvidenceDetailApi,
  reassessInvestigationApi,
  selectAgentSolutionApi,
  sendAgentChatApi,
  startInvestigationApi,
  streamBidMitraChatApi,
  submitMessageFeedbackApi,
  subscribeAgentStream,
  toggleAgentTaskApi,
  uploadAgentDocumentApi,
} from '../../services/agentService';
import { AgentActivity } from '../../components/agent/AgentActivity';
import { AnalysisSection } from '../../components/agent/AnalysisSection';
import { ExecutionPlanCard } from '../../components/agent/ExecutionPlanCard';
import { MarkdownMessage } from '../../components/agent/MarkdownMessage';
import type { UploadedAttachmentItem } from '../../components/agent/AttachmentPreview';
import { ChatComposer } from '../../components/agent/ChatComposer';
import { ChatHeader } from '../../components/agent/ChatHeader';
import { ChatMessage } from '../../components/agent/ChatMessage';
import { RecommendationReportModal } from '../../components/agent/RecommendationReportModal';
import { ShareChatModal } from '../../components/agent/ShareChatModal';
import { WelcomeScreen, type WelcomeStarter } from '../../components/agent/WelcomeScreen';
import { EvidenceViewerModal } from './EvidenceViewerModal';

interface QueuedFile {
  attachmentId: string;
  file: File;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}

function isImageFile(file: File): boolean {
  return (
    file.type.startsWith('image/') ||
    /\.(png|jpe?g|webp)$/i.test(file.name)
  );
}

function isTenderAnalysisQuery(text: string): boolean {
  const t = text.toLowerCase();
  if (
    /^(hi|hello|hey|thanks|thank you|ok|okay|what is|what's|define|meaning of|how to register|how do i register|steps to register|gem registration)\b/.test(
      t
    ) ||
    t.split(/\s+/).length <= 4
  ) {
    return false;
  }
  return /\b(tender|nit|rfp|boq|eligib|readiness|analysis|report|winning chance|match|tender id|tnd-|procurement|audit|evaluation)\b/.test(
    t
  );
}

export function IntelligenceAgentPage({
  initialThreadId,
  initialPrompt,
}: {
  initialThreadId?: string;
  initialPrompt?: string;
}) {
  const { user, demoLogin } = useAuth();
  const { tenders, businessProfile, navigate, notify } = useNexus();
  const autoStartedPromptRef = useRef<string | null>(null);

  const [activeThreadId, setActiveThreadId] = useState<string | null>(initialThreadId || null);
  const [report, setReport] = useState<AgentFullReport | null>(null);
  const [loadingReport, setLoadingReport] = useState(Boolean(initialThreadId));
  const loadedThreadIdRef = useRef<string | null>(null);

  const [composerValue, setComposerValue] = useState('');
  const [agentMode, setAgentMode] = useState<AgentMode>('agent');
  const [selectedTenderId, setSelectedTenderId] = useState<string>('');
  const [clarifyAnswer, setClarifyAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [streamingStatus, setStreamingStatus] = useState<string>('Thinking…');
  const [streamingText, setStreamingText] = useState<string>('');
  const [streamingPlan, setStreamingPlan] = useState<AgentPlanState | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [liveEvents, setLiveEvents] = useState<AgentWorkflowEvent[]>([]);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [providerStatus, setProviderStatus] = useState<AgentProviderStatus | null>(null);
  const [loadingProvider, setLoadingProvider] = useState(false);
  const lastRetryRef = useRef<(() => void) | null>(null);

  const [attachments, setAttachments] = useState<UploadedAttachmentItem[]>([]);
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerEvidence, setViewerEvidence] = useState<AgentEvidenceItem | null>(null);
  const [viewerDocument, setViewerDocument] = useState<AgentDocumentRecord | null>(null);

  const [reportModalTargetId, setReportModalTargetId] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const emitHistoryUpdated = () => {
    window.dispatchEvent(new CustomEvent('nexus:agent-updated'));
  };

  const revokeAllObjectUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current.clear();
  }, []);

  const refreshProviderStatus = useCallback(async (fresh = false) => {
    setLoadingProvider(true);
    try {
      const res = await getAgentProviderStatusApi(fresh);
      if (res.ok && res.data.provider) {
        setProviderStatus(res.data.provider);
      }
    } finally {
      setLoadingProvider(false);
    }
  }, []);

  useEffect(() => {
    void refreshProviderStatus(false);
  }, [refreshProviderStatus]);

  useEffect(() => {
    return () => {
      revokeAllObjectUrls();
    };
  }, [revokeAllObjectUrls]);

  const ensureAuthenticated = useCallback(async (): Promise<boolean> => {
    if (user) return true;
    const ok = await demoLogin();
    if (!ok) {
      setErrorBanner('Could not establish a session. Please sign in or retry Demo Mode.');
      return false;
    }
    return true;
  }, [user, demoLogin]);

  const abortActiveStream = useCallback(() => {
    const ctrl = abortRef.current;
    abortRef.current = null;
    if (!ctrl || ctrl.signal.aborted) return;
    try {
      ctrl.abort();
    } catch {
      // Ignore AbortError emitted synchronously by aborted signal listeners
    }
  }, []);

  const loadThread = useCallback(async (threadId: string) => {
    abortActiveStream();
    setStreamingText('');
    setStreamingPlan(null);
    setLoadingReport(true);
    setErrorBanner(null);
    lastRetryRef.current = null;
    try {
      const res = await getAgentReportApi(threadId);
      if (!res.ok) {
        setErrorBanner(res.error);
        return;
      }
      loadedThreadIdRef.current = threadId;
      setReport(res.data.report);
      setActiveThreadId(threadId);
      setSelectedTenderId(res.data.report.investigation.tenderId || '');
      setAgentMode(res.data.report.investigation.agentMode || 'agent');
      setLiveEvents(res.data.report.events || []);
    } finally {
      setLoadingReport(false);
    }
  }, []);

  const resetToNewChat = useCallback(() => {
    abortActiveStream();
    revokeAllObjectUrls();
    loadedThreadIdRef.current = null;
    setActiveThreadId(null);
    setSelectedTenderId('');
    setReport(null);
    setLoadingReport(false);
    setLiveEvents([]);
    setAttachments([]);
    setQueuedFiles([]);
    setComposerValue('');
    setStreamingText('');
    setStreamingPlan(null);
    setStreamingStatus('Thinking…');
    setErrorBanner(null);
    lastRetryRef.current = null;
    setShareOpen(false);
    setFocusTrigger((n) => n + 1);
    navigate('/nexus-ai');
  }, [navigate, revokeAllObjectUrls]);

  // Listen to sidebar "New Chat" trigger so input auto-focuses even when already on /nexus-ai
  useEffect(() => {
    const onNewChat = () => {
      resetToNewChat();
    };
    window.addEventListener('nexus:new-chat', onNewChat);
    return () => window.removeEventListener('nexus:new-chat', onNewChat);
  }, [resetToNewChat]);

  useEffect(() => {
    if (initialThreadId) {
      if (loadedThreadIdRef.current !== initialThreadId) {
        void loadThread(initialThreadId);
      }
    } else if (!submitting && loadedThreadIdRef.current !== null) {
      // Allow immediate render right after startConversation before router updates initialThreadId
      const timer = window.setTimeout(() => {
        if (!window.location.hash.includes('/chat/') && !window.location.hash.includes('/agent/')) {
          loadedThreadIdRef.current = null;
          setActiveThreadId(null);
          setReport(null);
          setLoadingReport(false);
          setLiveEvents([]);
        }
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [initialThreadId, submitting, loadThread]);

  // SSE Live Workflow Subscription
  useEffect(() => {
    if (!activeThreadId || !user) return;
    const unsub = subscribeAgentStream(activeThreadId, (ev) => {
      setLiveEvents((prev) => {
        if (prev.some((p) => p.id === ev.id)) return prev;
        return [...prev, ev].slice(-30);
      });
    });
    return unsub;
  }, [activeThreadId, user]);

  const userScrolledUpRef = useRef(false);

  const handleScrollContainerScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    userScrolledUpRef.current = distanceToBottom > 80;
  };

  useEffect(() => {
    if (!userScrolledUpRef.current && (report?.messages.length || streamingText)) {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [report?.messages.length, streamingText]);

  const uploadFileToThread = useCallback(
    async (threadId: string, file: File, existingAttId?: string) => {
      const attId = existingAttId || `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isImg = isImageFile(file);
      let previewUrl: string | null = null;
      if (isImg) {
        previewUrl = URL.createObjectURL(file);
        objectUrlsRef.current.add(previewUrl);
      }

      setAttachments((prev) => {
        const exists = prev.some((p) => p.id === attId);
        if (exists) {
          return prev.map((p) =>
            p.id === attId
              ? { ...p, status: 'uploading', progress: 0, error: null, isImage: isImg, previewUrl: p.previewUrl || previewUrl }
              : p
          );
        }
        return [
          ...prev,
          {
            id: attId,
            fileName: file.name,
            sizeBytes: file.size,
            status: 'uploading',
            progress: 0,
            isImage: isImg,
            previewUrl,
          },
        ];
      });
      setUploading(true);
      try {
        const b64 = await readFileAsDataUrl(file);
        const res = await uploadAgentDocumentApi(
          {
            thread_id: threadId,
            fileName: file.name,
            fileBase64: b64,
            reassess: false,
          },
          (percent) => {
            setAttachments((prev) =>
              prev.map((p) => (p.id === attId ? { ...p, progress: percent } : p))
            );
          }
        );
        if (!res.ok) {
          setAttachments((prev) =>
            prev.map((p) => (p.id === attId ? { ...p, status: 'error', error: res.error } : p))
          );
          setErrorBanner(res.error);
          return;
        }
        setAttachments((prev) =>
          prev.map((p) =>
            p.id === attId
              ? {
                  ...p,
                  status: 'parsed',
                  progress: 100,
                  pageCount: res.data.document.pageCount,
                  warning: res.data.document.warning,
                }
              : p
          )
        );
        setReport(res.data.report);
        setLiveEvents(res.data.report.events || []);
        emitHistoryUpdated();
        if (res.data.document.warning) {
          setErrorBanner(res.data.document.warning);
        } else {
          notify(`Parsed ${res.data.document.fileName} (${res.data.document.pageCount} page(s))`);
        }
      } finally {
        setUploading(false);
      }
    },
    [notify]
  );

  const startConversation = useCallback(
    async (promptText: string, tenderOverride?: string | null) => {
      const statement = promptText.trim();
      if (statement.length < 2) {
        setErrorBanner('Please enter your tender question or problem.');
        return;
      }

      const authed = await ensureAuthenticated();
      if (!authed) return;

      abortActiveStream();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      userScrolledUpRef.current = false;
      setSubmitting(true);
      setStreamingText('');
      setStreamingPlan(null);
      setStreamingStatus(
        queuedFiles.length > 0
          ? 'Reading tender…'
          : /\b(find|search|latest|winner|award|open tender|current)\b/i.test(statement) || agentMode === 'research'
          ? 'Searching…'
          : 'Thinking…'
      );
      setErrorBanner(null);
      lastRetryRef.current = () => {
        void startConversation(statement, tenderOverride);
      };

      try {
        const tenderChoice = tenderOverride !== undefined ? tenderOverride : selectedTenderId || null;
        const companyProfilePayload = {
          companyId: 'cmp_primary',
          legalName: businessProfile.legalName,
          state: businessProfile.state,
          gstRegistered: businessProfile.gstRegistered,
          cinOrMsme: businessProfile.cinOrMsme,
          isMsme:
            businessProfile.businessType.toLowerCase().includes('mse') ||
            businessProfile.cinOrMsme.toUpperCase().includes('UDYAM'),
        };

        // If user attached PDF/documents before sending, initialize thread and parse document pages first
        let preCreatedThreadId: string | null = null;
        if (queuedFiles.length > 0) {
          const initRes = await startInvestigationApi(
            {
              problem_statement: statement,
              tender_id: tenderChoice,
              company_id: 'cmp_primary',
              agent_mode: agentMode,
              company_profile: companyProfilePayload,
            },
            ctrl.signal
          );
          if (!initRes.ok) {
            if (initRes.error !== 'Request cancelled') setErrorBanner(initRes.error);
            return;
          }
          preCreatedThreadId = initRes.data.report.investigation.threadId;
          loadedThreadIdRef.current = preCreatedThreadId;
          setActiveThreadId(preCreatedThreadId);
          setReport(initRes.data.report);
          navigate(`/nexus-ai/chat/${preCreatedThreadId}`);

          const toProcess = [...queuedFiles];
          setQueuedFiles([]);
          for (const qf of toProcess) {
            await uploadFileToThread(preCreatedThreadId, qf.file, qf.attachmentId);
          }
          setStreamingStatus('Reading tender…');
        }

        let createdThreadId = preCreatedThreadId;
        await streamBidMitraChatApi(
          {
            thread_id: preCreatedThreadId,
            message: statement,
            tender_id: tenderChoice,
            agent_mode: agentMode,
            company_profile: companyProfilePayload,
            regenerate: Boolean(preCreatedThreadId),
          },
          {
            onThread: ({ threadId }) => {
              createdThreadId = threadId;
              loadedThreadIdRef.current = threadId;
              setActiveThreadId(threadId);
              setComposerValue('');
              if (!preCreatedThreadId) {
                navigate(`/nexus-ai/chat/${threadId}`);
                setReport((prev) =>
                  prev
                    ? prev
                    : {
                        investigation: {
                          threadId,
                          companyId: 'cmp_primary',
                          title: statement.slice(0, 72),
                          problemStatement: statement,
                          language: 'en',
                          domain: 'government_tenders',
                          intent: 'general',
                          agentMode,
                          pinned: false,
                          archived: false,
                          shareStatus: 'private',
                          tenderId: tenderChoice,
                          tenderExternalId: null,
                          status: 'active',
                          activeStep: 'thinking',
                          confidence: 0,
                          eligibilityStatus: 'INSUFFICIENT_DATA',
                          bidReadinessScore: 0,
                          createdAt: new Date().toISOString(),
                          updatedAt: new Date().toISOString(),
                        },
                        companyProfile: companyProfilePayload as AgentCompanyProfile,
                        pendingClarification: null,
                        approvalRequest: null,
                        messages: [
                          {
                            id: `tmp-u-${Date.now()}`,
                            threadId,
                            role: 'user',
                            content: statement,
                            language: 'en',
                            agentMode,
                            stepEvents: [],
                            citations: [],
                            followUpPrompts: [],
                            createdAt: new Date().toISOString(),
                          },
                        ],
                        events: [],
                        documents: [],
                        evidence: [],
                        eligibilityChecks: [],
                        probability: {
                          eligibilityScore: 0,
                          eligibilityStatus: 'INSUFFICIENT_DATA',
                          bidReadinessScore: 0,
                          readinessBreakdown: {
                            documentCompleteness: 0,
                            financialCapacity: 0,
                            technicalQualification: 0,
                            complianceAndCertifications: 0,
                            timelinePreparedness: 0,
                          },
                          winningProbability: null,
                          winningProbabilityStatus: 'INSUFFICIENT_HISTORICAL_DATA',
                          winningProbabilityNote: 'Insufficient data yet — BidMitra is analyzing your request.',
                          sampleSize: 0,
                          modelMethod: 'gemini-streaming',
                          updatedAt: new Date().toISOString(),
                        },
                        risks: [],
                        solutions: [],
                        tasks: [],
                        matchedTenders: [],
                        executiveSummary: '',
                        disclaimer: 'Final bid submission happens only on the official government portal.',
                      }
                );
              }
            },
            onStatus: (label) => setStreamingStatus(label),
            onPlan: (plan) => setStreamingPlan(plan),
            onDelta: (chunk) => setStreamingText((prev) => prev + chunk),
            onReset: () => setStreamingText(''),
            onDone: ({ report: doneReport, incomplete, incompleteReason, providerStatus: nextStatus }) => {
              setStreamingText('');
              setStreamingPlan(null);
              setReport(doneReport);
              setLiveEvents(doneReport.events || []);
              if (nextStatus) setProviderStatus(nextStatus);
              emitHistoryUpdated();
              if (createdThreadId) {
                loadedThreadIdRef.current = createdThreadId;
                setActiveThreadId(createdThreadId);
              }
              if (incomplete) {
                setErrorBanner(
                  incompleteReason ||
                    'The response may be incomplete or hit the output token limit. Click Retry or Regenerate to complete it.'
                );
              } else {
                lastRetryRef.current = null;
              }
            },
            onError: (errMsg, nextStatus) => {
              setStreamingText('');
              setStreamingPlan(null);
              if (nextStatus) setProviderStatus(nextStatus);
              setErrorBanner(errMsg);
            },
          },
          ctrl.signal
        );
      } catch (err) {
        if (!ctrl.signal.aborted && (err as { name?: string })?.name !== 'AbortError') {
          setErrorBanner(err instanceof Error ? err.message : 'Unable to send message.');
        }
      } finally {
        if (abortRef.current === ctrl) {
          setSubmitting(false);
          setStreamingText('');
          setStreamingPlan(null);
          abortRef.current = null;
        }
      }
    },
    [
      ensureAuthenticated,
      selectedTenderId,
      agentMode,
      businessProfile,
      navigate,
      queuedFiles,
      uploadFileToThread,
      abortActiveStream,
    ]
  );

  // Auto-start conversation when arriving from Landing Page or tool "Ask AI Agent" ?prompt=...
  useEffect(() => {
    const clean = initialPrompt?.trim();
    if (!clean || initialThreadId || activeThreadId) return;
    if (autoStartedPromptRef.current === clean) return;
    autoStartedPromptRef.current = clean;
    setComposerValue(clean);
    void startConversation(clean);
  }, [initialPrompt, initialThreadId, activeThreadId, startConversation]);

  const sendFollowUp = useCallback(
    async (messageText: string, options?: { regenerate?: boolean }) => {
      if (!activeThreadId) return;
      const msg = messageText.trim();
      if (!msg) return;

      const authed = await ensureAuthenticated();
      if (!authed) return;

      abortActiveStream();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      userScrolledUpRef.current = false;
      setSubmitting(true);
      setStreamingText('');
      setStreamingPlan(null);
      setStreamingStatus(
        report?.documents && report.documents.length > 0
          ? 'Reading tender…'
          : /\b(find|search|latest|winner|award|open tender|current)\b/i.test(msg) || agentMode === 'research'
          ? 'Searching…'
          : 'Thinking…'
      );
      setErrorBanner(null);
      setComposerValue('');
      lastRetryRef.current = () => {
        void sendFollowUp(msg, options);
      };

      const optimisticId = `tmp-user-${Date.now()}`;
      if (!options?.regenerate) {
        setReport((prev) =>
          prev
            ? {
                ...prev,
                messages: [
                  ...prev.messages,
                  {
                    id: optimisticId,
                    threadId: activeThreadId,
                    role: 'user',
                    content: msg,
                    language: prev.investigation.language,
                    agentMode,
                    stepEvents: [],
                    citations: [],
                    followUpPrompts: [],
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : prev
        );
      }

      try {
        await streamBidMitraChatApi(
          {
            thread_id: activeThreadId,
            message: msg,
            agent_mode: agentMode,
            regenerate: options?.regenerate,
          },
          {
            onStatus: (label) => setStreamingStatus(label),
            onPlan: (plan) => setStreamingPlan(plan),
            onDelta: (chunk) => setStreamingText((prev) => prev + chunk),
            onReset: () => setStreamingText(''),
            onDone: ({ report: doneReport, incomplete, incompleteReason, providerStatus: nextStatus }) => {
              setStreamingText('');
              setStreamingPlan(null);
              setReport(doneReport);
              setLiveEvents(doneReport.events || []);
              if (nextStatus) setProviderStatus(nextStatus);
              emitHistoryUpdated();
              if (incomplete) {
                setErrorBanner(
                  incompleteReason ||
                    'The response may be incomplete or hit the output token limit. Click Retry or Regenerate to complete it.'
                );
              } else {
                lastRetryRef.current = null;
              }
            },
            onError: (errMsg, nextStatus) => {
              setStreamingText('');
              setStreamingPlan(null);
              if (nextStatus) setProviderStatus(nextStatus);
              if (!options?.regenerate) {
                setReport((prev) =>
                  prev
                    ? { ...prev, messages: prev.messages.filter((m) => m.id !== optimisticId) }
                    : prev
                );
              }
              setErrorBanner(errMsg);
            },
          },
          ctrl.signal
        );
      } catch (err) {
        if (!ctrl.signal.aborted && (err as { name?: string })?.name !== 'AbortError') {
          setErrorBanner(err instanceof Error ? err.message : 'Unable to send message.');
        }
      } finally {
        if (abortRef.current === ctrl) {
          setSubmitting(false);
          setStreamingText('');
          setStreamingPlan(null);
          abortRef.current = null;
        }
      }
    },
    [activeThreadId, ensureAuthenticated, agentMode, report?.documents, abortActiveStream]
  );

  const handleComposerSubmit = () => {
    if (!composerValue.trim()) return;
    if (!activeThreadId) {
      void startConversation(composerValue);
    } else {
      void sendFollowUp(composerValue);
    }
  };

  const handleSelectStarter = (starter: WelcomeStarter) => {
    void startConversation(starter.prompt, starter.tenderId);
  };

  const handleStop = () => {
    const hadPartial = streamingText.trim().length > 0;
    abortActiveStream();
    setSubmitting(false);
    setStreamingText('');
    setStreamingPlan(null);
    if (hadPartial) {
      setErrorBanner('Response generation was stopped before completion. Click Retry or Regenerate for a full answer.');
    }
    notify('Generation stopped');
  };

  const handleUploadFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setErrorBanner('Document exceeds 5 MB upload limit.');
      return;
    }

    if (!activeThreadId) {
      const attId = `queued-${Date.now()}`;
      const isImg = isImageFile(file);
      let previewUrl: string | null = null;
      if (isImg) {
        previewUrl = URL.createObjectURL(file);
        objectUrlsRef.current.add(previewUrl);
      }
      setAttachments((prev) => [
        ...prev,
        {
          id: attId,
          fileName: file.name,
          sizeBytes: file.size,
          status: 'parsed',
          isImage: isImg,
          previewUrl,
          warning: isImg
            ? 'Image will be stored securely on send; paid vision OCR is disabled under zero-cost mode.'
            : null,
        },
      ]);
      setQueuedFiles((prev) => [...prev, { attachmentId: attId, file }]);
      if (!composerValue.trim()) {
        setComposerValue(
          isImg
            ? `Review context for attached image "${file.name}".`
            : `Analyze attached tender document "${file.name}" for eligibility, risks, and action items.`
        );
      }
      return;
    }

    const authed = await ensureAuthenticated();
    if (!authed) return;
    await uploadFileToThread(activeThreadId, file);
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        objectUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((a) => a.id !== id);
    });
    setQueuedFiles((prev) => prev.filter((q) => q.attachmentId !== id));
  };

  const handleFeedback = async (messageId: string, rating: MessageFeedbackRating) => {
    const res = await submitMessageFeedbackApi(messageId, rating);
    if (!res.ok) {
      setErrorBanner(res.error);
      return;
    }
    setReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        messages: prev.messages.map((m) =>
          m.id === messageId ? { ...m, feedback: rating } : m
        ),
      };
    });
    notify(rating === 'helpful' ? 'Feedback saved: Helpful' : 'Feedback saved: Not helpful');
  };

  const handleRegenerate = () => {
    if (!report) return;
    const lastUserMsg = [...report.messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      void sendFollowUp(lastUserMsg.content, { regenerate: true });
    } else {
      void handleReassess();
    }
  };

  const handleReassess = async () => {
    if (!activeThreadId) return;
    setSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await reassessInvestigationApi(activeThreadId, undefined, agentMode);
      if (!res.ok) {
        setErrorBanner(res.error);
        return;
      }
      setReport(res.data.report);
      setLiveEvents(res.data.report.events || []);
      emitHistoryUpdated();
      notify('Eligibility & Bid Readiness reassessed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitClarification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !report?.pendingClarification || !clarifyAnswer.trim()) return;
    const field = report.pendingClarification.field;
    const numVal = Number(clarifyAnswer.trim());
    const update: Partial<AgentCompanyProfile> = {};
    if (field === 'turnoverCr' && Number.isFinite(numVal)) update.turnoverCr = numVal;
    if (field === 'yearsExperience' && Number.isFinite(numVal)) update.yearsExperience = numVal;

    setSubmitting(true);
    setErrorBanner(null);
    try {
      const res = await sendAgentChatApi({
        thread_id: activeThreadId,
        message:
          field === 'turnoverCr'
            ? `Our 3-year average annual turnover is ${clarifyAnswer.trim()} Crore.`
            : `We have ${clarifyAnswer.trim()} years of similar experience.`,
        company_profile: update,
        agent_mode: agentMode,
      });
      if (!res.ok) {
        setErrorBanner(res.error);
        return;
      }
      setClarifyAnswer('');
      setReport(res.data.report);
      setLiveEvents(res.data.report.events || []);
      emitHistoryUpdated();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleTask = async (taskId: string) => {
    const res = await toggleAgentTaskApi(taskId);
    if (!res.ok) {
      setErrorBanner(res.error);
      return;
    }
    setReport(res.data.report);
    notify(res.data.status === 'completed' ? 'Task marked completed' : 'Task reopened');
  };

  const handleSelectSolution = async (solutionId: string) => {
    const res = await selectAgentSolutionApi(solutionId);
    if (!res.ok) {
      setErrorBanner(res.error);
      return;
    }
    setReport(res.data.report);
    notify('Solution strategy selected');
  };

  const handleApprovalDecision = async (decision: 'approved' | 'declined') => {
    if (!activeThreadId) return;
    const res = await decideAgentApprovalApi(activeThreadId, decision);
    if (!res.ok) {
      setErrorBanner(res.error);
      return;
    }
    setReport(res.data.report);
    notify(`External action ${decision}`);
  };

  const openEvidenceViewer = async (evidenceId: string | null) => {
    if (!evidenceId) return;
    setViewerOpen(true);
    setViewerLoading(true);
    setViewerEvidence(null);
    setViewerDocument(null);
    try {
      const res = await getEvidenceDetailApi(evidenceId);
      if (!res.ok) {
        setViewerOpen(false);
        setErrorBanner(res.error);
        return;
      }
      setViewerEvidence(res.data.evidence);
      setViewerDocument(res.data.document);
    } finally {
      setViewerLoading(false);
    }
  };

  const latestAssistantId = report
    ? [...report.messages].reverse().find((m) => m.role === 'assistant')?.id
    : undefined;

  return (
    <div className="-mx-3 sm:-mx-6 lg:-mx-8 -my-5 sm:-my-7 bg-[var(--bg-primary)] text-[var(--text-body)] min-h-[calc(100vh-4rem)] flex flex-col">
      <ChatHeader
        report={report}
        submitting={submitting}
        providerStatus={providerStatus}
        loadingProvider={loadingProvider}
        onRefreshProvider={() => void refreshProviderStatus(true)}
        onNewChat={resetToNewChat}
        onReassess={() => void handleReassess()}
        onOpenReportModal={() => {
          if (report) setReportModalTargetId(report.investigation.threadId);
        }}
        onOpenShareModal={() => {
          if (report) setShareOpen(true);
        }}
      />

      {errorBanner && (
        <div role="alert" className="max-w-[820px] w-full mx-auto px-4 mt-3">
          <div className="px-4 py-2.5 rounded-xl bg-[var(--danger-soft)] border border-[var(--danger)]/35 text-xs text-[var(--danger)] flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="break-words">{errorBanner}</span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {lastRetryRef.current && (
                <button
                  type="button"
                  onClick={() => {
                    const fn = lastRetryRef.current;
                    setErrorBanner(null);
                    fn?.();
                  }}
                  className="px-3 py-1 rounded-lg bg-[var(--danger)] text-white text-xs font-bold cursor-pointer hover:opacity-90"
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs font-medium underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Centered Column */}
      <div className="flex-1 flex flex-col min-h-0">
        {!activeThreadId && !report ? (
          <WelcomeScreen onSelectStarter={handleSelectStarter} disabled={submitting} />
        ) : (
          <div
            ref={scrollContainerRef}
            onScroll={handleScrollContainerScroll}
            className="flex-1 overflow-y-auto px-4 sm:px-6 py-6"
          >
            <div className="max-w-[820px] mx-auto space-y-6">
              {liveEvents.length > 0 && <AgentActivity events={liveEvents} />}

              {loadingReport && !report ? (
                <div className="py-12 text-center text-sm text-[var(--text-secondary)]">
                  Loading conversation and structured evidence…
                </div>
              ) : (
                <>
                  <div className="space-y-6">
                    {report?.messages.map((msg) => (
                      <ChatMessage
                        key={msg.id}
                        message={msg}
                        isLatestAssistant={msg.id === latestAssistantId}
                        submitting={submitting}
                        onCopy={(text) => {
                          void navigator.clipboard?.writeText(text);
                          notify('Copied response to clipboard');
                        }}
                        onRegenerate={handleRegenerate}
                        onShare={() => setShareOpen(true)}
                        onFeedback={(mid, rating) => void handleFeedback(mid, rating)}
                        onFollowUp={(fp) => void sendFollowUp(fp)}
                        onInspectEvidence={(eid) => void openEvidenceViewer(eid)}
                        onScrollTop={() =>
                          scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
                        }
                      />
                    ))}
                  </div>

                  {submitting && (
                    <div className="flex items-start gap-3.5">
                      <div className="w-7 h-7 rounded-full bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-1 shadow-sm">
                        B
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                          <Sparkles className="w-3.5 h-3.5 text-[var(--brand-primary)] animate-pulse" />
                          <span className="font-semibold text-[var(--text-primary)]">BidMitra</span>
                          <span>· {streamingStatus}</span>
                        </div>
                        {streamingPlan && (
                          <ExecutionPlanCard plan={streamingPlan} defaultOpen isLive />
                        )}
                        {streamingText ? (
                          <div className="rounded-2xl bg-[var(--brand-soft)] text-[var(--text-body)] border border-[var(--brand-soft-border)] p-4 sm:p-5 shadow-sm">
                            <MarkdownMessage content={streamingText} idPrefix="streaming" />
                            <span className="inline-block w-2.5 h-4 bg-[var(--brand-primary)] ml-1 animate-pulse align-middle" />
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] italic">
                            <span>Thinking…</span>
                            <span className="inline-block w-2.5 h-4 bg-[var(--brand-primary)] animate-pulse align-middle" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Missing Info Single Clarification Widget */}
                  {report?.pendingClarification && (
                    <form
                      onSubmit={handleSubmitClarification}
                      className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-[var(--shadow-card)] space-y-2.5"
                    >
                      <div className="text-xs font-semibold text-[var(--brand-primary)]">
                        Quick Clarification Needed
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--text-primary)]">
                        {report.investigation.language === 'hinglish'
                          ? report.pendingClarification.questionHinglish
                          : report.pendingClarification.questionEn}
                      </p>
                      <div className="flex gap-2">
                        <input
                          type={report.pendingClarification.inputType === 'number' ? 'number' : 'text'}
                          step="0.5"
                          value={clarifyAnswer}
                          onChange={(e) => setClarifyAnswer(e.target.value)}
                          placeholder={report.pendingClarification.placeholder || 'Enter value...'}
                          className="flex-1 min-h-[40px] px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-primary)] text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--brand-primary)]"
                        />
                        <button
                          type="submit"
                          disabled={submitting || !clarifyAnswer.trim()}
                          className="min-h-[40px] px-4 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Update
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Human Approval Gate */}
                  {report?.approvalRequest && report.approvalRequest.status === 'pending' && (
                    <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] shadow-[var(--shadow-card)] space-y-2.5">
                      <div className="text-xs font-semibold text-[var(--accent-text)]">
                        {report.approvalRequest.title}
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed">
                        {report.approvalRequest.description}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleApprovalDecision('approved')}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[var(--success)] hover:opacity-90 text-white text-xs font-bold cursor-pointer shadow-sm"
                        >
                          Approve External Prep
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleApprovalDecision('declined')}
                          className="min-h-[38px] px-3.5 rounded-lg border border-[var(--danger)] text-[var(--danger)] hover:bg-[var(--danger-soft)] text-xs font-medium cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

                  {report && isTenderAnalysisQuery(report.investigation.problemStatement) && (
                    <AnalysisSection
                      report={report}
                      onInspectEvidence={(eid) => void openEvidenceViewer(eid)}
                      onSelectSolution={(sid) => void handleSelectSolution(sid)}
                      onToggleTask={(tid) => void handleToggleTask(tid)}
                      onOpenExternalTender={(tid) => navigate(`/tenders/${tid}`)}
                    />
                  )}
                </>
              )}

              <div ref={chatBottomRef} />
            </div>
          </div>
        )}

        <ChatComposer
          value={composerValue}
          onChange={setComposerValue}
          onSubmit={handleComposerSubmit}
          onStop={handleStop}
          onUploadFile={(file) => void handleUploadFile(file)}
          submitting={submitting}
          uploading={uploading}
          attachments={attachments}
          onRemoveAttachment={handleRemoveAttachment}
          selectedTenderId={selectedTenderId}
          onSelectTenderId={setSelectedTenderId}
          tenders={tenders}
          showTenderSelector={!activeThreadId}
          agentMode={agentMode}
          onChangeAgentMode={setAgentMode}
          focusTrigger={focusTrigger}
        />
      </div>

      {viewerOpen && (
        <EvidenceViewerModal
          evidence={viewerEvidence}
          document={viewerDocument}
          loading={viewerLoading}
          onClose={() => setViewerOpen(false)}
        />
      )}

      {reportModalTargetId && (
        <RecommendationReportModal
          targetId={reportModalTargetId}
          onClose={() => setReportModalTargetId(null)}
        />
      )}

      {shareOpen && report && (
        <ShareChatModal
          threadId={report.investigation.threadId}
          title={report.investigation.title}
          onClose={() => setShareOpen(false)}
          onStatusChange={(isShared) => {
            setReport((prev) =>
              prev
                ? {
                    ...prev,
                    investigation: {
                      ...prev.investigation,
                      shareStatus: isShared ? 'shared' : 'private',
                    },
                  }
                : prev
            );
          }}
        />
      )}
    </div>
  );
}
