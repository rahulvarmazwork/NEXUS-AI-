import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, ListChecks, Loader2, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import {
  getChecklistApi,
  updateChecklistItemApi,
  type ChecklistItemRecord,
} from '../../services/tenderiqService';
import { exportToCsv } from '../../utils/formatters';
import { DataNoticeBar, PageHeader } from '../../components/common/Primitives';

const STATUS_OPTIONS: ChecklistItemRecord['status'][] = [
  'Available',
  'Under preparation',
  'Missing',
  'Not applicable',
];

function statusTone(status: ChecklistItemRecord['status']) {
  if (status === 'Available') return 'bg-[#F0FDF4] border-[#BBF7D0] text-[#16A34A]';
  if (status === 'Under preparation') return 'bg-[#FFFBEB] border-[#FDE68A] text-[#D97706]';
  if (status === 'Missing') return 'bg-[#FEF2F2] border-[#FECACA] text-[#DC2626]';
  return 'bg-[#F8FAFC] border-[#E5E7EB] text-[#6B7280]';
}

export function ChecklistsPage() {
  const { user, demoLogin } = useAuth();
  const { tenders, notify } = useNexus();

  const [selectedTenderId, setSelectedTenderId] = useState<string>(
    tenders.find((t) => t.id === 'tnd-it-01')?.id || tenders[0].id
  );
  const [items, setItems] = useState<ChecklistItemRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadChecklist = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    const res = await getChecklistApi(selectedTenderId);
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }
    setItems(res.data.items);
    setLoading(false);
  }, [user, selectedTenderId]);

  useEffect(() => {
    if (user) {
      void loadChecklist();
    }
  }, [user, loadChecklist]);

  const handleStatusChange = async (item: ChecklistItemRecord, status: ChecklistItemRecord['status']) => {
    setUpdatingId(item.id);
    const res = await updateChecklistItemApi(item.id, { status });
    setUpdatingId(null);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setItems((prev) => prev.map((it) => (it.id === item.id ? res.data.item : it)));
    notify(`${item.title} marked ${status}`);
  };

  const handleNotesBlur = async (item: ChecklistItemRecord, notes: string) => {
    if (notes === item.notes) return;
    const res = await updateChecklistItemApi(item.id, { notes });
    if (res.ok) {
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.data.item : it)));
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `tenderiq-checklist-${selectedTenderId}.csv`,
      ['Document', 'Category', 'Clause Ref', 'Page', 'Mandatory', 'Status', 'Notes'],
      items.map((it) => [
        it.title,
        it.category,
        it.clauseRef,
        it.pageNumber ?? 'N/A',
        it.mandatory ? 'Yes' : 'Optional',
        it.status,
        it.notes,
      ])
    );
    notify('Checklist exported to CSV');
  };

  const availableCount = items.filter((i) => i.status === 'Available').length;
  const missingCount = items.filter((i) => i.status === 'Missing').length;
  const prepCount = items.filter((i) => i.status === 'Under preparation').length;
  const pctReady = items.length > 0 ? Math.round((availableCount / items.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="TenderIQ · Action Plans & Document Checklist"
        title="Bid Submission Document Checklist"
        description="Track every mandatory tender document, statutory registration, and technical annexure with persistent SQLite status tracking."
        actions={
          items.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Checklist CSV</span>
            </button>
          )
        }
      />

      <DataNoticeBar text="Checklist progress persists in SQLite per account. Update document status as your team gathers CA certificates, EMD instruments, and signed annexures." />

      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex-1 min-w-0">
          <label className="block text-xs font-medium text-[#374151] mb-1">Select Tender Checklist</label>
          <select
            value={selectedTenderId}
            onChange={(e) => setSelectedTenderId(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-xs sm:text-sm text-[#111827]"
          >
            {tenders.map((t) => (
              <option key={t.id} value={t.id}>
                {t.externalId} — {t.title}
              </option>
            ))}
          </select>
        </div>
        {user && (
          <div className="text-right shrink-0">
            <div className="text-xs text-[#6B7280]">Document Readiness</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#2563EB]">{pctReady}%</div>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
          {error}
        </div>
      )}

      {!user ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-3">
          <ListChecks className="w-8 h-8 text-[#2563EB] mx-auto" />
          <h2 className="text-base font-semibold text-[#111827]">
            Generate &amp; Save Bid Checklist
          </h2>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Start Demo Mode to load the automated checklist derived from this tender&apos;s eligibility clauses and track your document readiness.
          </p>
          <button
            type="button"
            onClick={() => void demoLogin()}
            className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Load Demo Checklist (ABC Tech)</span>
          </button>
        </div>
      ) : loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#6B7280]">
          <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
          <span>Loading tender checklist…</span>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
              <div className="text-xs text-[#6B7280]">Available</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#16A34A]">{availableCount}</div>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
              <div className="text-xs text-[#6B7280]">Under Preparation</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#D97706]">{prepCount}</div>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
              <div className="text-xs text-[#6B7280]">Missing</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#DC2626]">{missingCount}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden divide-y divide-[#E5E7EB]">
            {items.map((item) => (
              <div key={item.id} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.status === 'Available' && <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />}
                    <span className="text-sm font-semibold text-[#111827]">{item.title}</span>
                    {item.mandatory && (
                      <span className="text-[11px] font-mono text-[#DC2626]">· Mandatory</span>
                    )}
                  </div>
                  <div className="text-xs text-[#6B7280] font-mono">
                    {item.category} · {item.clauseRef}
                    {item.pageNumber ? ` · p. ${item.pageNumber}` : ''}
                  </div>
                  <input
                    type="text"
                    defaultValue={item.notes}
                    onBlur={(e) => void handleNotesBlur(item, e.target.value)}
                    placeholder="Add owner, CA/document reference, or remark..."
                    className="mt-2 w-full max-w-lg h-8 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-xs text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label={`Status for ${item.title}`}
                    disabled={updatingId === item.id}
                    value={item.status}
                    onChange={(e) =>
                      void handleStatusChange(item, e.target.value as ChecklistItemRecord['status'])
                    }
                    className={`h-9 px-3 rounded-lg border text-xs font-medium cursor-pointer focus:outline-none ${statusTone(item.status)}`}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt} className="bg-white text-[#111827]">
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
