import React, { useState } from 'react';
import { CheckSquare, FileText, FolderPlus, MessageSquare, Plus, Square } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { EmptyStateCard, Phase1Banner, SampleBadge } from '../../components/phase1/Phase1Primitives';

export function Phase1ProjectsPage() {
  const { navigate, notify } = useNexus();
  const {
    projects,
    tenders,
    files,
    chats,
    addProject,
    toggleProjectChecklistItem,
    addProjectChecklistItem,
  } = useWorkspacePhase1();

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [taskDrafts, setTaskDrafts] = useState<Record<string, string>>({});

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addProject(newName, newDesc);
    setNewName('');
    setNewDesc('');
    setShowCreate(false);
    notify('Project created locally (SAMPLE workspace)');
  };

  return (
    <div className="space-y-6">
      <Phase1Banner
        title="Projects"
        subtitle="Group tenders, chats, files, and checklists in one workspace with live completion progress."
        rightSlot={
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            New project
          </button>
        }
      />

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="p-4 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] space-y-3"
        >
          <div className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Create local SAMPLE project</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Project name"
              className="h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short description"
              className="h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold cursor-pointer"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#59636E] dark:text-[#B4B4BC] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <EmptyStateCard
          title="No projects yet"
          description="Create a project to group target tenders, files, chats, and submission checklists."
          actionLabel="New project"
          onAction={() => setShowCreate(true)}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {projects.map((p) => {
            const total = p.checklist.length;
            const done = p.checklist.filter((c) => c.done).length;
            const pct = total > 0 ? Math.round((done / total) * 100) : 0;
            const linkedTenders = tenders.filter((t) => p.tenderIds.includes(t.id));
            const linkedFiles = files.filter((f) => p.fileIds.includes(f.id));
            const linkedChats = chats.filter((c) => p.chatIds.includes(c.id));

            return (
              <article
                key={p.id}
                className="p-5 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] space-y-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6] truncate">{p.name}</h2>
                      <SampleBadge />
                    </div>
                    <span className="text-[11px] text-[#59636E] dark:text-[#8D8D97] shrink-0">{p.updatedAt}</span>
                  </div>
                  <p className="text-xs text-[#59636E] dark:text-[#B4B4BC]">{p.description}</p>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1F2328] dark:text-[#F4F4F6]">Checklist progress</span>
                    <span className="font-mono font-semibold text-[#2F5BEA] dark:text-[#C4A5ED]">
                      {done}/{total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E5E7EB] dark:bg-[#26262C] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#18864B] dark:bg-[#C4A5ED] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Grouped counts & quick links */}
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate('/search')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-[#1F2328] dark:text-[#F4F4F6] cursor-pointer"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-[#2F5BEA] dark:text-[#C4A5ED]" />
                    {linkedTenders.length} tenders
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/chats')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-[#1F2328] dark:text-[#F4F4F6] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#18864B] dark:text-emerald-400" />
                    {linkedChats.length} chats
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/library')}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-[#1F2328] dark:text-[#F4F4F6] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#B76E00] dark:text-amber-300" />
                    {linkedFiles.length} files
                  </button>
                </div>

                {linkedTenders.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#59636E] dark:text-[#8D8D97]">
                      Tenders
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {linkedTenders.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => navigate(`/tender/${t.id}`)}
                          className="text-xs px-2.5 py-1 rounded-lg bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED] hover:underline cursor-pointer"
                        >
                          {t.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interactive Checklist */}
                <div className="space-y-2 pt-2 border-t border-[#E5E7EB] dark:border-[#26262C]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#59636E] dark:text-[#8D8D97]">
                    Checklist
                  </div>
                  <ul className="space-y-1.5">
                    {p.checklist.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleProjectChecklistItem(p.id, item.id)}
                          className="w-full text-left flex items-center gap-2 text-xs py-1 text-[#1F2328] dark:text-[#F4F4F6] cursor-pointer hover:opacity-80"
                        >
                          {item.done ? (
                            <CheckSquare className="w-4 h-4 text-[#18864B] dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-[#6B7280] dark:text-[#8D8D97] shrink-0" />
                          )}
                          <span className={item.done ? 'line-through text-[#6B7280] dark:text-[#8D8D97]' : ''}>
                            {item.label}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = (taskDrafts[p.id] || '').trim();
                      if (!val) return;
                      addProjectChecklistItem(p.id, val);
                      setTaskDrafts((prev) => ({ ...prev, [p.id]: '' }));
                    }}
                    className="flex gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={taskDrafts[p.id] || ''}
                      onChange={(e) => setTaskDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      placeholder="Add checklist item..."
                      className="flex-1 h-8 px-3 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-xs text-[#1F2328] dark:text-[#F4F4F6]"
                    />
                    <button
                      type="submit"
                      aria-label="Add checklist item"
                      className="h-8 px-3 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
