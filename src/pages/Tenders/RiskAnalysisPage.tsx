import React, { useCallback, useEffect, useState } from 'react';
import { FileCheck2, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import type { AgentEvidenceItem, AgentRiskItem } from '../../../shared/types/agent';
import { useAuth } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import {
  fetchRiskAnalysisApi,
  getCompanyProfilesApi,
  type CompanyProfileRecord,
} from '../../services/tenderiqService';
import { RiskCard } from '../../components/agent/RiskCard';
import { RecommendationReportModal } from '../../components/agent/RecommendationReportModal';
import { EvidenceViewerModal } from '../Agent/EvidenceViewerModal';
import { DataNoticeBar, PageHeader } from '../../components/common/Primitives';

export function RiskAnalysisPage() {
  const { user, demoLogin } = useAuth();
  const { tenders, notify } = useNexus();

  const [selectedTenderId, setSelectedTenderId] = useState<string>(
    tenders.find((t) => t.id === 'tnd-it-01')?.id || tenders[0].id
  );
  const [profiles, setProfiles] = useState<CompanyProfileRecord[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [risks, setRisks] = useState<AgentRiskItem[]>([]);
  const [evidenceList, setEvidenceList] = useState<AgentEvidenceItem[]>([]);
  const [readinessScore, setReadinessScore] = useState<number | null>(null);
  const [band, setBand] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [viewerEvidence, setViewerEvidence] = useState<AgentEvidenceItem | null>(null);
  const [reportTarget, setReportTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void getCompanyProfilesApi().then((res) => {
      if (res.ok && res.data.profiles.length > 0) {
        setProfiles(res.data.profiles);
        setSelectedProfileId(res.data.profile?.id || res.data.profiles[0].id);
      }
    });
  }, [user]);

  const runAnalysis = useCallback(async () => {
    if (!user) {
      const ok = await demoLogin();
      if (!ok) return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchRiskAnalysisApi({
        tenderId: selectedTenderId,
        profileId: selectedProfileId || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setRisks(res.data.risks);
      setEvidenceList(res.data.evidence);
      setReadinessScore(res.data.probability.bidReadinessScore);
      setBand(res.data.probability.recommendationBand || res.data.probability.eligibilityStatus);
      notify('Disqualification risk scan updated');
    } finally {
      setLoading(false);
    }
  }, [user, demoLogin, selectedTenderId, selectedProfileId, notify]);

  useEffect(() => {
    if (user) {
      void runAnalysis();
    }
  }, [user, selectedTenderId, selectedProfileId, runAnalysis]);

  const criticalCount = risks.filter((r) => r.severity === 'critical' || r.severity === 'high').length;
  const mediumCount = risks.filter((r) => r.severity === 'medium').length;

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="TenderIQ · Risk Intelligence"
        title="Disqualification & Compliance Risk Analysis"
        description="Detect eligibility gaps, missing certifications, EMD blocks, and tight submission deadlines with cited clause evidence and ethical mitigations."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  void demoLogin().then((ok) => ok && setReportTarget(selectedTenderId));
                } else {
                  setReportTarget(selectedTenderId);
                }
              }}
              className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-xs font-medium text-[#111827] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>10-Section Report</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void runAnalysis()}
              className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Run Risk Audit</span>
            </button>
          </div>
        }
      />

      <DataNoticeBar text="Risk severities reflect missing profile documents, financial/experience thresholds, and portal deadline windows extracted from notice clauses." />

      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-7">
          <label className="block text-xs font-medium text-[#374151] mb-1">Target Tender</label>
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

        <div className="md:col-span-5">
          <label className="block text-xs font-medium text-[#374151] mb-1">Company Profile Evaluated</label>
          <select
            value={selectedProfileId}
            onChange={(e) => setSelectedProfileId(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-xs sm:text-sm text-[#111827]"
          >
            {profiles.length === 0 ? (
              <option value="">ABC Technologies [DEMO] (Default)</option>
            ) : (
              profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.legalName} (₹{p.turnoverLakhs} L · {p.yearsExperience} yrs)
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
          {error}
        </div>
      )}

      {!user ? (
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-[#D97706] mx-auto" />
          <h2 className="text-base font-semibold text-[#111827]">Run Tender Disqualification Scan</h2>
          <p className="text-xs text-[#6B7280] max-w-md mx-auto">
            Click &ldquo;Run Risk Audit&rdquo; above to automatically evaluate {tenders.find((t) => t.id === selectedTenderId)?.externalId} against ABC Technologies [DEMO].
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
              <div className="text-xs text-[#6B7280]">High / Critical Risks</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#DC2626]">
                {criticalCount}
              </div>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
              <div className="text-xs text-[#6B7280]">Moderate Warnings</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#D97706]">
                {mediumCount}
              </div>
            </div>
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4">
              <div className="text-xs text-[#6B7280]">Readiness &amp; Recommendation</div>
              <div className="mt-1 text-base font-semibold text-[#111827]">
                {readinessScore !== null ? `${readinessScore}/100` : '—'} · {band}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-[#111827]">
              Risk Findings &amp; Mitigation Actions ({risks.length})
            </h2>
            <RiskCard
              risks={risks}
              onInspectEvidence={(eid) => {
                const found = evidenceList.find((ev) => ev.id === eid) || null;
                if (found) setViewerEvidence(found);
              }}
            />
          </div>
        </>
      )}

      {viewerEvidence && (
        <EvidenceViewerModal
          evidence={viewerEvidence}
          document={null}
          loading={false}
          onClose={() => setViewerEvidence(null)}
        />
      )}

      {reportTarget && (
        <RecommendationReportModal
          targetId={reportTarget}
          profileId={selectedProfileId || undefined}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
