import React from 'react';
import { AlertTriangle, CheckCircle2, FileText, Image as ImageIcon, Loader2, X } from 'lucide-react';

export interface UploadedAttachmentItem {
  id: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  pageCount?: number;
  progressPct?: number;
  previewUrl?: string | null;
  isImage?: boolean;
  status: 'uploading' | 'parsed' | 'error';
  warning?: string | null;
  error?: string | null;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AttachmentPreview({
  attachments,
  onRemove,
}: {
  attachments: UploadedAttachmentItem[];
  onRemove?: (id: string) => void;
}) {
  if (attachments.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 pb-2">
      {attachments.map((att) => {
        const isErr = att.status === 'error';
        const isWarn = Boolean(att.warning);
        const typeLabel = att.fileName.includes('.')
          ? att.fileName.split('.').pop()?.toUpperCase()
          : att.isImage
            ? 'IMG'
            : 'DOC';

        return (
          <div
            key={att.id}
            className={`max-w-full sm:max-w-[290px] rounded-xl border p-2 text-xs transition-colors shadow-[var(--shadow-card)] ${
              isErr
                ? 'bg-[var(--danger-soft)] border-[var(--danger)]/35 text-[var(--danger)]'
                : isWarn
                  ? 'bg-[var(--warning-soft)] border-[var(--warning)]/35 text-[var(--accent-text)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-primary)] text-[var(--text-primary)]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {att.isImage && att.previewUrl ? (
                <img
                  src={att.previewUrl}
                  alt={att.fileName}
                  className="w-9 h-9 rounded-lg object-cover border border-[var(--border-primary)] shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-[var(--bg-card)] border border-[var(--border-primary)] flex items-center justify-center shrink-0">
                  {att.status === 'uploading' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--brand-primary)]" />
                  ) : isErr || isWarn ? (
                    <AlertTriangle className={`w-4 h-4 ${isErr ? 'text-[var(--danger)]' : 'text-[var(--accent-text)]'}`} />
                  ) : att.isImage ? (
                    <ImageIcon className="w-4 h-4 text-[var(--brand-primary)]" />
                  ) : (
                    <FileText className="w-4 h-4 text-[var(--brand-primary)]" />
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{att.fileName}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] font-mono tabular-nums">
                  <span>{typeLabel}</span>
                  {att.sizeBytes ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatBytes(att.sizeBytes)}</span>
                    </>
                  ) : null}
                  {att.status === 'parsed' && att.pageCount !== undefined && !att.isImage && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{att.pageCount}p</span>
                    </>
                  )}
                  {att.status === 'parsed' && !att.warning && (
                    <CheckCircle2 className="w-3 h-3 text-[var(--success)] shrink-0" />
                  )}
                </div>
              </div>

              {onRemove && (
                <button
                  type="button"
                  aria-label={`Remove ${att.fileName}`}
                  onClick={() => onRemove(att.id)}
                  className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {att.status === 'uploading' && (
              <div className="mt-2 space-y-1">
                <div className="h-1.5 w-full rounded-full bg-[var(--border-primary)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--brand-primary)] transition-all duration-150"
                    style={{ width: `${Math.max(8, att.progressPct ?? 12)}%` }}
                  />
                </div>
                <div className="text-[10px] font-mono text-[var(--text-secondary)]">
                  Uploading… {att.progressPct ?? 0}%
                </div>
              </div>
            )}

            {(att.warning || att.error) && (
              <div className="mt-1.5 text-[11px] leading-snug line-clamp-2" title={att.error || att.warning || ''}>
                {att.error || att.warning}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
