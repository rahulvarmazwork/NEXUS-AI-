import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  Mic,
  MicOff,
  Plus,
  Square,
} from 'lucide-react';
import type { AgentMode } from '../../../shared/types/agent';
import type { TenderRecord } from '../../types';
import { AttachmentPreview, type UploadedAttachmentItem } from './AttachmentPreview';

const AGENT_MODES: Array<{ value: AgentMode; label: string; shortLabel: string; hint: string }> = [
  {
    value: 'quick',
    label: 'Quick Answer',
    shortLabel: 'Quick',
    hint: 'Direct, concise verdict skipping deep workflow extras',
  },
  {
    value: 'research',
    label: 'Research Mode',
    shortLabel: 'Research',
    hint: 'Compares sources, citations, and evidence uncertainty',
  },
  {
    value: 'analysis',
    label: 'Analysis Mode',
    shortLabel: 'Analysis',
    hint: 'Focuses on documents, clauses, eligibility, and risks',
  },
  {
    value: 'agent',
    label: 'Agent Mode',
    shortLabel: 'Agent',
    hint: 'Full multi-step plan, checks, solutions, and action checklist',
  },
];

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: any) => void) | null;
  onerror: ((ev: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  onUploadFile,
  submitting,
  uploading,
  attachments,
  onRemoveAttachment,
  selectedTenderId,
  onSelectTenderId,
  tenders,
  showTenderSelector = true,
  agentMode,
  onChangeAgentMode,
  focusTrigger,
}: {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  onStop?: () => void;
  onUploadFile: (file: File) => void;
  submitting: boolean;
  uploading: boolean;
  attachments: UploadedAttachmentItem[];
  onRemoveAttachment?: (id: string) => void;
  selectedTenderId: string;
  onSelectTenderId: (id: string) => void;
  tenders: TenderRecord[];
  showTenderSelector?: boolean;
  agentMode: AgentMode;
  onChangeAgentMode: (mode: AgentMode) => void;
  focusTrigger?: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);
  const modeMenuRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const [attachOpen, setAttachOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const activeModeMeta = AGENT_MODES.find((m) => m.value === agentMode) || AGENT_MODES[3];

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  useEffect(() => {
    if (focusTrigger !== undefined) {
      textareaRef.current?.focus();
    }
  }, [focusTrigger]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(e.target as Node)) {
        setAttachOpen(false);
      }
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setModeOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAttachOpen(false);
        setModeOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoice = () => {
    setVoiceError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-IN';
      const baseText = value ? `${value.trimEnd()} ` : '';

      rec.onresult = (ev: any) => {
        let transcript = '';
        for (let i = 0; i < ev.results.length; i += 1) {
          transcript += ev.results[i][0]?.transcript || '';
        }
        onChange(`${baseText}${transcript}`.trimStart());
      };

      rec.onerror = (ev: any) => {
        setListening(false);
        if (ev?.error === 'not-allowed') {
          setVoiceError('Microphone permission denied. Allow microphone access in your browser settings.');
        } else {
          setVoiceError('Could not capture voice transcript. Please try again or type your message.');
        }
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
      setListening(true);
    } catch {
      setVoiceError('Unable to start browser speech recognition.');
      setListening(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!submitting && value.trim()) {
        if (listening) {
          recognitionRef.current?.stop();
          setListening(false);
        }
        onSubmit();
      }
    }
  };

  return (
    <div className="sticky bottom-0 z-10 bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)]/95 to-transparent pt-2 pb-4 px-3 sm:px-6 shrink-0">
      <div className="max-w-[820px] mx-auto">
        <AttachmentPreview attachments={attachments} onRemove={onRemoveAttachment} />

        {(listening || voiceError) && (
          <div className="mb-2 flex items-center justify-between gap-2 px-3.5 py-2 rounded-lg text-xs border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--shadow-card)]">
            {listening ? (
              <span className="inline-flex items-center gap-2 text-[var(--danger)] font-medium">
                <span className="w-2 h-2 rounded-full bg-[var(--danger)] animate-pulse" />
                Listening… speak now (transcript is editable above)
              </span>
            ) : (
              <span className="text-[var(--accent-text)]">{voiceError}</span>
            )}
            {listening ? (
              <button
                type="button"
                onClick={toggleVoice}
                className="text-xs font-medium text-[var(--text-primary)] hover:underline cursor-pointer"
              >
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setVoiceError(null)}
                className="text-xs text-[var(--text-secondary)] hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] shadow-[var(--shadow-elevated)] focus-within:border-[var(--brand-primary)] sp-transition p-2.5 sm:p-3">
          <textarea
            ref={textareaRef}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask NEXUS anything..."
            aria-label="Message NEXUS AI"
            className="w-full resize-none bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none px-1.5 py-1 max-h-[180px] leading-relaxed"
          />

          <input
            ref={docInputRef}
            type="file"
            accept=".pdf,.txt,.md,.csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              setAttachOpen(false);
              if (f) onUploadFile(f);
            }}
            className="hidden"
          />
          <input
            ref={imgInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              setAttachOpen(false);
              if (f) onUploadFile(f);
            }}
            className="hidden"
          />

          <div className="mt-2 pt-2 border-t border-[var(--border-primary)] flex flex-wrap items-center justify-between gap-2">
            {/* Bottom-left controls: + Attachment menu, Mic, Agent Mode, optional tender selector */}
            <div className="flex items-center gap-1.5 min-w-0">
              <div ref={attachMenuRef} className="relative">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setAttachOpen((v) => !v)}
                  aria-label="Add attachment"
                  aria-expanded={attachOpen}
                  title="Upload document or image"
                  className="h-9 w-9 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] hover:border-[var(--brand-primary)] inline-flex items-center justify-center sp-transition cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                </button>

                {attachOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-11 left-0 z-40 w-60 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] shadow-[var(--shadow-elevated)] py-1.5 nx-dropdown-in"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => docInputRef.current?.click()}
                      className="w-full px-3.5 py-2 text-left hover:bg-[var(--bg-hover)] flex items-start gap-2.5 sp-transition cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          Upload document
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          PDF, TXT, MD, CSV (max 5 MB)
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => imgInputRef.current?.click()}
                      className="w-full px-3.5 py-2 text-left hover:bg-[var(--bg-hover)] flex items-start gap-2.5 sp-transition cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4 text-[var(--brand-primary)] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-xs font-semibold text-[var(--text-primary)]">
                          Upload image
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          JPG, PNG, WEBP (stored securely; no paid vision API)
                        </div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleVoice}
                aria-label={listening ? 'Stop voice input' : 'Start voice input'}
                title={
                  speechSupported
                    ? listening
                      ? 'Stop voice input'
                      : 'Voice input (browser speech recognition)'
                    : 'Voice input unavailable in this browser'
                }
                className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center sp-transition cursor-pointer ${
                  listening
                    ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
                    : 'border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              {/* Agent Mode Selector */}
              <div ref={modeMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setModeOpen((v) => !v)}
                  aria-label="Select AI agent mode"
                  aria-expanded={modeOpen}
                  className="h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[12.5px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 sp-transition cursor-pointer whitespace-nowrap hover:border-[var(--brand-primary)]"
                >
                  <span className="hidden sm:inline">{activeModeMeta.label}</span>
                  <span className="sm:hidden">{activeModeMeta.shortLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                </button>

                {modeOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-11 left-0 z-40 w-64 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] shadow-[var(--shadow-elevated)] py-1.5 nx-dropdown-in"
                  >
                    {AGENT_MODES.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        role="menuitemradio"
                        aria-checked={agentMode === m.value}
                        onClick={() => {
                          onChangeAgentMode(m.value);
                          setModeOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left sp-transition cursor-pointer ${
                          agentMode === m.value
                            ? 'bg-[var(--bg-selected)] text-[var(--brand-primary)]'
                            : 'hover:bg-[var(--bg-hover)] text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="text-xs font-semibold">{m.label}</div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                          {m.hint}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {showTenderSelector && (
                <select
                  aria-label="Target Tender Context"
                  value={selectedTenderId}
                  onChange={(e) => onSelectTenderId(e.target.value)}
                  className="hidden md:block max-w-[210px] h-9 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-subtle)] text-[12.5px] text-[var(--text-primary)] truncate focus:outline-none focus:border-[var(--brand-primary)]"
                >
                  <option value="">Auto-detect tender</option>
                  {tenders.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.externalId} — {t.title.slice(0, 32)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Bottom-right: Send / Stop */}
            <div className="flex items-center gap-2 shrink-0">
              {submitting && onStop ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Stop generation"
                  className="h-9 px-4 rounded-lg bg-[var(--danger)] hover:opacity-90 text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 sp-transition cursor-pointer whitespace-nowrap shadow-sm"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting || !value.trim()}
                  onClick={onSubmit}
                  aria-label="Send message"
                  className="h-9 w-9 sm:w-auto sm:px-4 rounded-lg bg-[var(--brand-primary)] hover:bg-[var(--brand-hover)] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 sp-transition cursor-pointer disabled:opacity-35 whitespace-nowrap shadow-sm"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="mt-2 text-center text-[12px] text-[var(--text-secondary)]">
          Enter to send · Shift+Enter for new line · Official government portals required for final submission
        </div>
      </div>
    </div>
  );
}
