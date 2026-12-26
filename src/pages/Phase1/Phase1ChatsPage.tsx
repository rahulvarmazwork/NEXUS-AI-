import React, { useMemo, useState } from 'react';
import { Check, MessageSquare, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { WORKSPACE_MODES } from '../../data/phase1SampleData';
import { EmptyStateCard, Phase1Banner, SampleBadge } from '../../components/phase1/Phase1Primitives';

export function Phase1ChatsPage() {
  const { navigate, notify } = useNexus();
  const { chats, renameChat, togglePinChat, deleteChat, setMode } = useWorkspacePhase1();

  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = chats.filter(
      (c) => !q || c.title.toLowerCase().includes(q) || c.lastMessage.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [chats, query]);

  const startRename = (id: string, current: string) => {
    setEditingId(id);
    setEditTitle(current);
  };

  const saveRename = (id: string) => {
    renameChat(id, editTitle);
    setEditingId(null);
    notify('Chat renamed locally');
  };

  return (
    <div className="space-y-6">
      <Phase1Banner
        title="Chats"
        subtitle="Manage chat history: search, rename, pin, and delete. Full Gemini streaming history sync arrives in Phase 2."
        rightSlot={
          <button
            type="button"
            onClick={() => navigate('/nexus-ai')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New chat
          </button>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#59636E] dark:text-[#8D8D97] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search conversations..."
          aria-label="Search chats"
          className="w-full h-10 pl-10 pr-4 rounded-full bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyStateCard
          title="No chats found"
          description="Try a different keyword or start a new chat."
          actionLabel="New chat"
          onAction={() => navigate('/nexus-ai')}
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((chat) => {
            const modeMeta = WORKSPACE_MODES.find((m) => m.id === chat.mode);
            const isEditing = editingId === chat.id;
            return (
              <li
                key={chat.id}
                className="p-4 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <MessageSquare className="w-4 h-4 text-[#2F5BEA] dark:text-[#C4A5ED] shrink-0" />
                    {isEditing ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveRename(chat.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          aria-label="Rename chat title"
                          className="flex-1 h-8 px-3 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#2F5BEA] dark:border-[#C4A5ED] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
                        />
                        <button
                          type="button"
                          aria-label="Save rename"
                          onClick={() => saveRename(chat.id)}
                          className="p-1.5 rounded-full bg-[#18864B] text-white cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel rename"
                          onClick={() => setEditingId(null)}
                          className="p-1.5 rounded-full text-[#59636E] dark:text-[#8D8D97] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMode(chat.mode);
                          navigate(`/nexus-ai?prompt=${encodeURIComponent(chat.title)}`);
                        }}
                        className="text-left text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6] hover:text-[#2F5BEA] dark:hover:text-[#C4A5ED] truncate cursor-pointer"
                      >
                        {chat.title}
                      </button>
                    )}
                    {chat.pinned && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED]">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    <SampleBadge />
                  </div>
                  <p className="text-xs text-[#59636E] dark:text-[#B4B4BC] truncate">{chat.lastMessage}</p>
                  <div className="text-[11px] text-[#59636E] dark:text-[#8D8D97]">
                    {modeMeta ? `${modeMeta.emoji} ${modeMeta.label}` : chat.mode} · {chat.messageCount} messages · {chat.updatedAt}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={chat.pinned ? 'Unpin chat' : 'Pin chat'}
                    onClick={() => {
                      togglePinChat(chat.id);
                      notify(chat.pinned ? 'Unpinned chat' : 'Pinned chat');
                    }}
                    className={`p-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] cursor-pointer ${
                      chat.pinned
                        ? 'text-[#2F5BEA] dark:text-[#C4A5ED] bg-[#EEF2FF] dark:bg-[#1C1527]'
                        : 'text-[#59636E] dark:text-[#8D8D97]'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Rename chat"
                    onClick={() => startRename(chat.id, chat.title)}
                    className="p-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-[#59636E] dark:text-[#8D8D97] hover:text-[#1F2328] dark:hover:text-[#F4F4F6] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {confirmDeleteId === chat.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deleteChat(chat.id);
                          setConfirmDeleteId(null);
                          notify('Chat deleted locally');
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#C93434] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-[11px] text-[#59636E] dark:text-[#8D8D97] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label="Delete chat"
                      onClick={() => setConfirmDeleteId(chat.id)}
                      className="p-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-[#C93434] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
