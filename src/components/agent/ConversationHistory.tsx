import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronRight,
  Link2,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import type { AgentInvestigationSummary } from '../../../shared/types/agent';
import {
  deleteAgentThreadApi,
  getAgentHistoryApi,
  updateAgentThreadApi,
} from '../../services/agentService';
import { ShareChatModal } from './ShareChatModal';

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="bg-amber-200/80 dark:bg-amber-500/35 text-inherit rounded px-0.5"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

type GroupKey = 'Pinned' | 'Today' | 'Yesterday' | 'Previous 7 days' | 'Previous 30 days' | 'Older';

function classifyGroup(item: AgentInvestigationSummary): GroupKey {
  if (item.pinned) return 'Pinned';
  const updated = new Date(item.updatedAt).getTime();
  const now = Date.now();
  const diffDays = (now - updated) / (1000 * 60 * 60 * 24);
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  if (updated >= startOfToday.getTime()) return 'Today';
  if (updated >= startOfToday.getTime() - 24 * 3600 * 1000) return 'Yesterday';
  if (diffDays <= 7) return 'Previous 7 days';
  if (diffDays <= 30) return 'Previous 30 days';
  return 'Older';
}

const GROUP_ORDER: GroupKey[] = [
  'Pinned',
  'Today',
  'Yesterday',
  'Previous 7 days',
  'Previous 30 days',
  'Older',
];

export function ConversationHistory({
  investigations,
  activeThreadId,
  onSelectThread,
  onDeletedThread,
  onChanged,
  onNotify,
}: {
  investigations: AgentInvestigationSummary[];
  activeThreadId: string | null;
  onSelectThread: (threadId: string) => void;
  onDeletedThread?: (threadId: string) => void;
  onChanged?: () => void;
  onNotify?: (msg: string) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<AgentInvestigationSummary[] | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [archivedList, setArchivedList] = useState<AgentInvestigationSummary[]>([]);
  const [menuThreadId, setMenuThreadId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ threadId: string; title: string } | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ threadId: string; title: string } | null>(null);
  const [shareTarget, setShareTarget] = useState<{ threadId: string; title: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuThreadId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuThreadId(null);
        setRenameTarget(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Backend full-text search across conversation titles AND message content
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      void getAgentHistoryApi({ q, includeArchived: true }).then((res) => {
        if (cancelled) return;
        setSearching(false);
        if (res.ok) setSearchResults(res.data.investigations);
      });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  // Fetch archived threads when user expands Archived section
  useEffect(() => {
    if (!showArchived) return;
    let active = true;
    void getAgentHistoryApi({ includeArchived: true }).then((res) => {
      if (!active) return;
      if (res.ok) {
        setArchivedList(res.data.investigations.filter((i) => i.archived));
      }
    });
    return () => {
      active = false;
    };
  }, [showArchived, investigations]);

  const activeItems = useMemo(() => {
    if (searchResults !== null) return searchResults;
    return investigations.filter((i) => !i.archived);
  }, [investigations, searchResults]);

  const grouped = useMemo(() => {
    const map = new Map<GroupKey, AgentInvestigationSummary[]>();
    for (const key of GROUP_ORDER) map.set(key, []);
    for (const item of activeItems) {
      const k = classifyGroup(item);
      map.get(k)!.push(item);
    }
    return GROUP_ORDER.map((key) => ({ key, items: map.get(key)! })).filter((g) => g.items.length > 0);
  }, [activeItems]);

  const handleTogglePin = async (item: AgentInvestigationSummary) => {
    setMenuThreadId(null);
    setBusyId(item.threadId);
    const res = await updateAgentThreadApi(item.threadId, { pinned: !item.pinned });
    setBusyId(null);
    if (res.ok) {
      onNotify?.(res.data.pinned ? 'Conversation pinned' : 'Conversation unpinned');
      onChanged?.();
    } else {
      onNotify?.(res.error);
    }
  };

  const handleToggleArchive = async (item: AgentInvestigationSummary) => {
    setMenuThreadId(null);
    setBusyId(item.threadId);
    const res = await updateAgentThreadApi(item.threadId, { archived: !item.archived });
    setBusyId(null);
    if (res.ok) {
      onNotify?.(res.data.archived ? 'Conversation archived' : 'Conversation restored');
      onChanged?.();
    } else {
      onNotify?.(res.error);
    }
  };

  const submitRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setBusyId(renameTarget.threadId);
    const res = await updateAgentThreadApi(renameTarget.threadId, { title: renameValue.trim() });
    setBusyId(null);
    if (res.ok) {
      setRenameTarget(null);
      onNotify?.('Conversation renamed');
      onChanged?.();
    } else {
      onNotify?.(res.error);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.threadId);
    const res = await deleteAgentThreadApi(deleteTarget.threadId);
    setBusyId(null);
    if (res.ok) {
      const deletedId = deleteTarget.threadId;
      setDeleteTarget(null);
      onNotify?.('Conversation permanently deleted');
      onDeletedThread?.(deletedId);
      onChanged?.();
    } else {
      onNotify?.(res.error);
    }
  };

  const renderRow = (item: AgentInvestigationSummary) => {
    const isSelected = activeThreadId === item.threadId;
    const isMenuOpen = menuThreadId === item.threadId;

    return (
      <li key={item.threadId} className="relative group">
        <div
          className={`flex items-center rounded-lg transition-colors ${
            isSelected
              ? 'bg-[var(--bg-selected)] text-[var(--brand-primary)] font-semibold'
              : 'text-[var(--text-body)] hover:bg-[var(--bg-hover)]'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectThread(item.threadId)}
            className="flex-1 min-w-0 flex items-start gap-2 px-2.5 py-2 text-left cursor-pointer"
          >
            {item.pinned ? (
              <Pin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--brand-primary)]" />
            ) : (
              <MessageSquare
                className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                  isSelected ? 'text-[var(--brand-primary)]' : 'text-[var(--text-secondary)]'
                }`}
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium truncate">
                <HighlightText text={item.title} query={searchQuery} />
              </div>
              {item.matchSnippet ? (
                <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                  <HighlightText text={item.matchSnippet} query={searchQuery} />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)] mt-0.5">
                  <span>{new Date(item.updatedAt).toLocaleDateString()}</span>
                  {item.shareStatus === 'shared' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 text-[var(--success)]">
                        <Link2 className="w-2.5 h-2.5" />
                        Shared
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>
          </button>

          <button
            type="button"
            disabled={busyId === item.threadId}
            aria-label={`Conversation options for ${item.title}`}
            onClick={(e) => {
              e.stopPropagation();
              setMenuThreadId(isMenuOpen ? null : item.threadId);
            }}
            className={`mr-1 p-1 rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer shrink-0 transition-opacity ${
              isMenuOpen || isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
            }`}
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>

        {isMenuOpen && (
          <div
            ref={menuRef}
            role="menu"
            className="absolute right-1 top-9 z-40 w-44 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] shadow-[var(--shadow-elevated)] py-1 nx-dropdown-in"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuThreadId(null);
                setRenameTarget({ threadId: item.threadId, title: item.title });
                setRenameValue(item.title);
              }}
              className="w-full px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              Rename
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleTogglePin(item)}
              className="w-full px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
            >
              {item.pinned ? (
                <PinOff className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              ) : (
                <Pin className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              )}
              {item.pinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuThreadId(null);
                setShareTarget({ threadId: item.threadId, title: item.title });
              }}
              className="w-full px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              Share
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => void handleToggleArchive(item)}
              className="w-full px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] flex items-center gap-2 cursor-pointer"
            >
              {item.archived ? (
                <ArchiveRestore className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              ) : (
                <Archive className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              )}
              {item.archived ? 'Restore' : 'Archive'}
            </button>
            <div className="my-1 border-t border-[var(--border-primary)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuThreadId(null);
                setDeleteTarget({ threadId: item.threadId, title: item.title });
              }}
              className="w-full px-3 py-2 text-left text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)] flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-3">
      {/* Search Chats */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search chats & messages..."
          aria-label="Search chats"
          className="w-full h-8 pl-8 pr-7 rounded-lg bg-[var(--bg-input)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--brand-primary)]"
        />
        {searchQuery && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Grouped Chats */}
      {searching ? (
        <div className="px-2 py-2 text-xs text-[var(--text-secondary)]">Searching…</div>
      ) : grouped.length === 0 ? (
        <div className="px-2 py-2 text-xs text-[var(--text-secondary)]">
          {searchQuery.trim()
            ? `No chats matched "${searchQuery.trim()}".`
            : 'No conversations yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map((group) => (
            <div key={group.key} className="space-y-1">
              <div className="px-2 text-[11px] font-medium text-[var(--text-secondary)]">
                {group.key}
              </div>
              <ul className="space-y-0.5">{group.items.map(renderRow)}</ul>
            </div>
          ))}
        </div>
      )}

      {/* Collapsible Archived Section */}
      {!searchQuery.trim() && (
        <div className="pt-1 border-t border-[var(--border-primary)]">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="w-full flex items-center justify-between px-2 py-1.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Archive className="w-3 h-3" />
              Archived Chats
            </span>
            {showArchived ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {showArchived && (
            <div className="mt-1 space-y-0.5">
              {archivedList.length === 0 ? (
                <div className="px-2 py-1.5 text-[11px] text-[var(--text-secondary)]">
                  No archived chats.
                </div>
              ) : (
                <ul className="space-y-0.5">{archivedList.map(renderRow)}</ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Rename Modal */}
      {renameTarget && (
        <div role="dialog" aria-modal="true" aria-label="Rename conversation" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 nx-backdrop-in" onClick={() => setRenameTarget(null)} />
          <form
            onSubmit={submitRename}
            className="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-elevated)] space-y-4 nx-modal-in"
          >
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Rename chat</h3>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              maxLength={160}
              className="w-full h-10 px-3 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-input)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--brand-primary)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="h-9 px-3 rounded-lg border border-[var(--border-primary)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!renameValue.trim() || busyId === renameTarget.threadId}
                className="h-9 px-4 rounded-lg bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div role="dialog" aria-modal="true" aria-label="Delete conversation" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 nx-backdrop-in" onClick={() => setDeleteTarget(null)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-[var(--shadow-elevated)] space-y-4 nx-modal-in">
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Permanently delete chat?
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                This will permanently remove &ldquo;{deleteTarget.title}&rdquo;, all messages, citations, tasks, shared links, and uploaded files in this thread. This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-9 px-3 rounded-lg border border-[var(--border-primary)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.threadId}
                onClick={() => void confirmDelete()}
                className="h-9 px-4 rounded-lg bg-[var(--danger)] hover:opacity-90 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {shareTarget && (
        <ShareChatModal
          threadId={shareTarget.threadId}
          title={shareTarget.title}
          onClose={() => setShareTarget(null)}
          onStatusChange={() => onChanged?.()}
        />
      )}
    </div>
  );
}
