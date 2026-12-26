import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  HelpCircle,
  Map,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { formatInrShort, formatIsoDateOffset } from '../../data/phase1SampleData';
import { EmptyStateCard, SampleBadge } from '../../components/phase1/Phase1Primitives';

type DetailTab = 'summary' | 'eligibility' | 'documents' | 'timeline' | 'risks' | 'ask';

const TABS: Array<{ id: DetailTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'eligibility', label: 'Eligibility', icon: ShieldCheck },
  { id: 'documents', label: 'Documents', icon: FileText },
  { id: 'timeline', label: 'Timeline', icon: Clock },
  { id: 'risks', label: 'Risks', icon: AlertTriangle },
  { id: 'ask', label: 'Ask', icon: Sparkles },
];

export function Phase1TenderDetailPage({ tenderId }: { tenderId?: string }) {
  const { navigate } = useNexus();
  const { tenders, savedTenderIds, toggleSaveTender, setMode } = useWorkspacePhase1();
  const [activeTab, setActiveTab] = useState<DetailTab>('summary');
  const [question, setQuestion] = useState('');

  const tender = tenders.find((t) => t.id === tenderId) || tenders[0];

  if (!tender) {
    return (
      <EmptyStateCard
        title="Tender not found"
        description="Return to Search to select a SAMPLE tender record."
        actionLabel="Go to Search"
        onAction={() => navigate('/search')}
      />
    );
  }

  const saved = savedTenderIds.includes(tender.id);

  const sendToAi = (promptText: string, mode: 'chat' | 'planning') => {
    setMode(mode);
    navigate(`/nexus-ai?prompt=${encodeURIComponent(promptText)}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/search')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#59636E] dark:text-[#B4B4BC] hover:text-[#1F2328] dark:hover:text-[#F4F4F6] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleSaveTender(tender.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer ${
              saved
                ? 'border-[#2F5BEA]/40 dark:border-[#C4A5ED]/40 bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED]'
                : 'border-[#E5E7EB] dark:border-[#26262C] text-[#1F2328] dark:text-[#F4F4F6]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
            {saved ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => sendToAi(`Prepare a complete bid plan for SAMPLE tender ${tender.externalId}: ${tender.title}`, 'planning')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <Map className="w-3.5 h-3.5" />
            Plan this
          </button>
        </div>
      </div>

      {/* Header card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <SampleBadge />
            <span className="text-xs font-mono text-[#59636E] dark:text-[#8D8D97]">{tender.externalId}</span>
            <span className="text-xs text-[#59636E] dark:text-[#8D8D97]">· Updated: {tender.lastUpdated}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2328] dark:text-[#F4F4F6]">{tender.title}</h1>
          <p className="text-sm text-[#59636E] dark:text-[#B4B4BC]">
            {tender.authority} · {tender.department} · {tender.state}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[#EEF2FF] dark:bg-[#1C1527] text-[#2F5BEA] dark:text-[#C4A5ED]">
            Estimated Value: {formatInrShort(tender.estimatedValueInr)}
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[#FFF4E5] dark:bg-amber-950/40 text-[#B76E00] dark:text-amber-300">
            EMD: {formatInrShort(tender.emdInr)}
          </span>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-medium bg-[#F3F4F6] dark:bg-[#1C1C21] text-[#1F2328] dark:text-[#F4F4F6]">
            Fee: {formatInrShort(tender.tenderFeeInr)}
          </span>
          <span
            className={`px-3 py-1 rounded-full text-xs font-mono font-semibold ${
              tender.closingInDays <= 7
                ? 'bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300'
                : 'bg-[#E6F4EA] dark:bg-emerald-950/40 text-[#18864B] dark:text-emerald-300'
            }`}
          >
            Closing: {formatIsoDateOffset(tender.closingInDays)} ({tender.closingInDays}d left)
          </span>
          <a
            href={tender.sourceLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium border border-[#E5E7EB] dark:border-[#26262C] text-[#2F5BEA] dark:text-[#C4A5ED] hover:underline"
          >
            {tender.sourcePortal}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* 6 Required Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013]'
                  : 'bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] text-[#59636E] dark:text-[#B4B4BC] hover:text-[#1F2328] dark:hover:text-[#F4F4F6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panel */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C]">
        {activeTab === 'summary' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Tender Summary</h2>
            <p className="text-sm text-[#374151] dark:text-[#B4B4BC] leading-relaxed">{tender.summary}</p>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#59636E] dark:text-[#8D8D97]">Scope highlights</h3>
              <ul className="space-y-2">
                {tender.scopeBullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-[#1F2328] dark:text-[#F4F4F6]">
                    <CheckCircle2 className="w-4 h-4 text-[#18864B] dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-xs text-[#59636E] dark:text-[#8D8D97] pt-3 border-t border-[#E5E7EB] dark:border-[#26262C]">
              Reminder: Formal bid submission and fee payments must always be completed on the official government portal.
            </p>
          </div>
        )}

        {activeTab === 'eligibility' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Eligibility Matrix</h2>
              <SampleBadge />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left min-w-[600px]">
                <thead className="bg-[#FAFAF8] dark:bg-[#0F0F12] text-xs font-semibold text-[#59636E] dark:text-[#8D8D97]">
                  <tr>
                    <th className="px-4 py-2.5">Rule</th>
                    <th className="px-4 py-2.5">Required</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Page</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#26262C]">
                  {tender.eligibility.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1F2328] dark:text-[#F4F4F6]">{e.rule}</div>
                        <div className="text-xs text-[#59636E] dark:text-[#8D8D97]">{e.note}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#1F2328] dark:text-[#F4F4F6]">{e.required}</td>
                      <td className="px-4 py-3">
                        {e.status === 'meets' && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E6F4EA] dark:bg-emerald-950/50 text-[#18864B] dark:text-emerald-300">
                            Meets
                          </span>
                        )}
                        {e.status === 'does_not_meet' && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300">
                            Does not meet
                          </span>
                        )}
                        {e.status === 'unknown' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF4E5] dark:bg-amber-950/50 text-[#B76E00] dark:text-amber-300">
                            <HelpCircle className="w-3 h-3" />
                            Unknown
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-[#59636E] dark:text-[#8D8D97]">{e.pageRef}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Required Documents</h2>
            <ul className="space-y-2.5">
              {tender.documents.map((doc) => (
                <li
                  key={doc.id}
                  className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-medium text-[#1F2328] dark:text-[#F4F4F6]">{doc.name}</div>
                    <div className="text-xs text-[#59636E] dark:text-[#8D8D97]">
                      {doc.type} · Owner: {doc.owner} {doc.pageRef ? `· ${doc.pageRef}` : ''}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                      doc.status === 'ready'
                        ? 'bg-[#E6F4EA] dark:bg-emerald-950/50 text-[#18864B] dark:text-emerald-300'
                        : doc.status === 'pending'
                        ? 'bg-[#FFF4E5] dark:bg-amber-950/50 text-[#B76E00] dark:text-amber-300'
                        : 'bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300'
                    }`}
                  >
                    {doc.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Bid Timeline</h2>
            <ol className="space-y-3 border-l-2 border-[#E5E7EB] dark:border-[#26262C] pl-4 ml-1">
              {tender.timeline.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    className={`absolute -left-[23px] top-1.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#151518] ${
                      item.done ? 'bg-[#18864B] dark:bg-emerald-400' : 'bg-[#2F5BEA] dark:bg-[#C4A5ED]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm font-medium text-[#1F2328] dark:text-[#F4F4F6]">{item.milestone}</div>
                    <span className="text-xs font-mono text-[#59636E] dark:text-[#8D8D97]">
                      {formatIsoDateOffset(item.dateOffsetDays)} · {item.owner}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {activeTab === 'risks' && (
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Risk Register</h2>
            <ul className="space-y-3">
              {tender.risks.map((r) => (
                <li
                  key={r.id}
                  className="p-4 rounded-xl bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-[#1F2328] dark:text-[#F4F4F6]">{r.title}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                        r.severity === 'high'
                          ? 'bg-[#FEE2E2] dark:bg-red-950/50 text-[#C93434] dark:text-red-300'
                          : r.severity === 'medium'
                          ? 'bg-[#FFF4E5] dark:bg-amber-950/50 text-[#B76E00] dark:text-amber-300'
                          : 'bg-[#E6F4EA] dark:bg-emerald-950/50 text-[#18864B] dark:text-emerald-300'
                      }`}
                    >
                      {r.severity}
                    </span>
                  </div>
                  <div className="text-xs text-[#59636E] dark:text-[#8D8D97]">
                    {r.clause} · <span className="font-mono">{r.pageRef}</span>
                  </div>
                  <div className="text-xs text-[#1F2328] dark:text-[#F4F4F6]">
                    <span className="font-medium">Suggested action:</span> {r.action}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {activeTab === 'ask' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Ask AI about this tender</h2>
              <p className="text-xs text-[#59636E] dark:text-[#8D8D97] mt-0.5">
                Full PDF page-cited RAG answers activate in Phase 3. Questions currently open in the existing NEXUS AI Agent chat workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                'When does this tender close and what is the EMD?',
                'Am I eligible based on my company profile?',
                'List top disqualification risks.',
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendToAi(`${q} (Tender: ${tender.externalId} - ${tender.title})`, 'chat')}
                  className="px-3 py-1.5 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] hover:border-[#2F5BEA]/50 dark:hover:border-[#C4A5ED]/50 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!question.trim()) return;
                sendToAi(`${question.trim()} (Tender: ${tender.externalId} - ${tender.title})`, 'chat');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about clauses, EMD, fees, or deadlines..."
                className="flex-1 h-11 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6] focus:outline-none focus:border-[#2F5BEA] dark:focus:border-[#C4A5ED]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 h-11 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Ask
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
