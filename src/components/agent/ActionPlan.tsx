import React, { useMemo, useState } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import type { AgentTaskItem } from '../../../shared/types/agent';

export function ActionPlan({
  tasks,
  onToggleTask,
}: {
  tasks: AgentTaskItem[];
  onToggleTask: (taskId: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const completedCount = useMemo(
    () => tasks.filter((t) => t.status === 'completed').length,
    [tasks]
  );

  const visible = useMemo(() => {
    if (filter === 'all') return tasks;
    return tasks.filter((t) => (filter === 'completed' ? t.status === 'completed' : t.status !== 'completed'));
  }, [tasks, filter]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--text-secondary)] font-mono tabular-nums">
          {completedCount} of {tasks.length} steps completed
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-primary)]">
          {(['all', 'pending', 'completed'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer transition-colors ${
                filter === tab
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-card)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-[var(--border-primary)] border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] overflow-hidden">
        {visible.map((task) => {
          const done = task.status === 'completed';
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => onToggleTask(task.id)}
              className="w-full p-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors flex items-start gap-3 cursor-pointer"
            >
              {done ? (
                <CheckSquare className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
              ) : (
                <Square className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-sm font-medium ${
                      done ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {task.title}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-medium uppercase ${
                      task.priority === 'urgent'
                        ? 'text-[var(--danger)]'
                        : task.priority === 'high'
                          ? 'text-[var(--accent-text)]'
                          : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {task.priority}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{task.description}</p>
                {(task.requiredDocument || task.dueDate) && (
                  <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                    {task.requiredDocument ? `Doc: ${task.requiredDocument}` : ''}
                    {task.requiredDocument && task.dueDate ? ' · ' : ''}
                    {task.dueDate ? `Due: ${task.dueDate}` : ''}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
