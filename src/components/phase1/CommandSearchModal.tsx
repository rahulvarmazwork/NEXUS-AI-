import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, FolderKanban, MessageSquare, Search, Sparkles, X } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { SampleBadge } from './Phase1Primitives';

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function CommandSearchModal() {
  const { commandOpen, setCommandOpen, tenders, projects, files, chats } = useWorkspacePhase1();
  const { navigate } = useNexus();
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const pages: PaletteItem[] = [
      { id: 'pg-dash', group: 'Pages', label: 'Dashboard', subtitle: 'KPI cards & interactive charts (SAMPLE)', path: '/workspace-dashboard', icon: Sparkles },
      { id: 'pg-search', group: 'Pages', label: 'Search Tenders', subtitle: 'Full filter search with Ask AI & Plan this', path: '/search', icon: Search },
      { id: 'pg-projects', group: 'Pages', label: 'Projects', subtitle: 'Group tenders, chats, files & checklists', path: '/workspace-projects', icon: FolderKanban },
      { id: 'pg-lib', group: 'Pages', label: 'Library', subtitle: 'Uploaded and generated files', path: '/library', icon: FileText },
      { id: 'pg-chats', group: 'Pages', label: 'Chats', subtitle: 'History, search, rename, pin & delete', path: '/chats', icon: MessageSquare },
      { id: 'pg-settings', group: 'Pages', label: 'Settings', subtitle: 'Company profile, language & theme', path: '/settings', icon: Sparkles },
    ];
    const tenderItems: PaletteItem[] = tenders.map((t) => ({
      id: `t-${t.id}`,
      group: 'SAMPLE Tenders',
      label: t.title,
      subtitle: `${t.department} · ${t.state} · closes in ${t.closingInDays}d`,
      path: `/tender/${t.id}`,
      icon: Search,
    }));
    const projectItems: PaletteItem[] = projects.map((p) => ({
      id: `p-${p.id}`,
      group: 'Projects',
      label: p.name,
      subtitle: p.description,
      path: '/workspace-projects',
      icon: FolderKanban,
    }));
    const fileItems: PaletteItem[] = files.map((f) => ({
      id: `f-${f.id}`,
      group: 'Library',
      label: f.name,
      subtitle: `${f.format} · ${f.kind}`,
      path: '/library',
      icon: FileText,
    }));
    const chatItems: PaletteItem[] = chats.map((c) => ({
      id: `c-${c.id}`,
      group: 'Chats',
      label: c.title,
      subtitle: c.lastMessage,
      path: '/chats',
      icon: MessageSquare,
    }));

    const all = [...pages, ...tenderItems, ...projectItems, ...fileItems, ...chatItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 14);
    return all
      .filter((i) => i.label.toLowerCase().includes(q) || i.subtitle.toLowerCase().includes(q) || i.group.toLowerCase().includes(q))
      .slice(0, 14);
  }, [query, tenders, projects, files, chats]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!commandOpen) return null;

  const selectItem = (item: PaletteItem) => {
    setCommandOpen(false);
    navigate(item.path);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick search (Ctrl+K)"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px] nx-backdrop-in" onClick={() => setCommandOpen(false)} />
      <div className="relative z-10 w-full max-w-xl bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-2xl shadow-2xl overflow-hidden nx-modal-in">
        <div className="flex items-center gap-3 px-4 h-14 border-b border-[var(--border-primary)]">
          <Search className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setCommandOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(i + 1, Math.max(0, items.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && items[selectedIdx]) {
                e.preventDefault();
                selectItem(items[selectedIdx]);
              }
            }}
            placeholder="Jump to tenders, projects, files, chats, or pages..."
            aria-label="Search workspace"
            className="flex-1 bg-transparent border-0 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          <SampleBadge />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
              No matches for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === selectedIdx;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => selectItem(item)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer sp-transition ${
                        active
                          ? 'bg-[var(--bg-selected)] text-[var(--brand-primary)]'
                          : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[var(--text-primary)] truncate">{item.label}</div>
                          <div className="text-xs text-[var(--text-secondary)] truncate">{item.subtitle}</div>
                        </div>
                      </div>
                      <span className="text-[11px] font-medium text-[var(--text-secondary)] shrink-0">{item.group}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[var(--border-primary)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
          <span>Use ↑ ↓ to navigate · Enter to open · Esc to close</span>
          <button
            type="button"
            onClick={() => {
              setCommandOpen(false);
              navigate('/search');
            }}
            className="font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
          >
            Open full Search →
          </button>
        </div>
      </div>
    </div>
  );
}
