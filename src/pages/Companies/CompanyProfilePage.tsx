import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Plus, Save, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useNexus } from '../../context/NexusContext';
import {
  createCompanyProfileApi,
  getCompanyProfilesApi,
  updateCompanyProfileApi,
  type CompanyProfileRecord,
} from '../../services/tenderiqService';
import { DataNoticeBar, PageHeader } from '../../components/common/Primitives';

export function CompanyProfilePage() {
  const { user, demoLogin } = useAuth();
  const { navigate, notify, updateBusinessProfile, businessProfile } = useNexus();

  const [profiles, setProfiles] = useState<CompanyProfileRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creatingNew, setCreatingNew] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    profileLabel: '',
    legalName: '',
    businessType: 'IT & Software Services (Private Limited)',
    state: 'Maharashtra',
    turnoverLakhs: '65',
    yearsExperience: '2',
    previousProjectsCount: '3',
    largestCompletedWorkCr: '0.45',
    availableEmdLakhs: '15',
    certifications: 'ISO 9001',
    serviceCategories: 'Cloud, Cybersecurity, e-Governance, SaaS',
    cinOrMsme: 'UDYAM-MH-01-0048219',
    gstRegistered: true,
    isMsme: true,
  });

  const hydrateForm = (p: CompanyProfileRecord) => {
    setForm({
      profileLabel: p.profileLabel,
      legalName: p.legalName,
      businessType: p.businessType,
      state: p.state,
      turnoverLakhs: String(p.turnoverLakhs),
      yearsExperience: String(p.yearsExperience),
      previousProjectsCount: String(p.previousProjectsCount),
      largestCompletedWorkCr: p.largestCompletedWorkCr !== null ? String(p.largestCompletedWorkCr) : '',
      availableEmdLakhs: p.availableEmdLakhs !== null ? String(p.availableEmdLakhs) : '',
      certifications: p.certifications.join(', '),
      serviceCategories: p.serviceCategories.join(', '),
      cinOrMsme: p.cinOrMsme,
      gstRegistered: p.gstRegistered,
      isMsme: p.isMsme,
    });
  };

  const loadProfiles = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const res = await getCompanyProfilesApi();
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }
    setProfiles(res.data.profiles);
    const first = res.data.profile || res.data.profiles[0] || null;
    if (first) {
      setSelectedId(first.id);
      hydrateForm(first);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  const handleSelectProfile = (p: CompanyProfileRecord) => {
    setCreatingNew(false);
    setSelectedId(p.id);
    hydrateForm(p);
  };

  const handleStartNew = () => {
    setCreatingNew(true);
    setSelectedId('');
    setForm({
      profileLabel: 'Custom Comparison Profile',
      legalName: '',
      businessType: 'IT & Software Services',
      state: 'Karnataka',
      turnoverLakhs: '150',
      yearsExperience: '4',
      previousProjectsCount: '5',
      largestCompletedWorkCr: '1.2',
      availableEmdLakhs: '25',
      certifications: 'ISO 9001, ISO 27001',
      serviceCategories: 'IT Services, Cloud, Software Development',
      cinOrMsme: '',
      gstRegistered: true,
      isMsme: false,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setError(null);

    const payload: Partial<CompanyProfileRecord> = {
      id: creatingNew ? undefined : selectedId,
      profileLabel: form.profileLabel.trim() || form.legalName.trim() || 'Company Profile',
      legalName: form.legalName.trim(),
      businessType: form.businessType.trim(),
      state: form.state.trim(),
      turnoverLakhs: Number(form.turnoverLakhs) || 0,
      yearsExperience: Number(form.yearsExperience) || 0,
      previousProjectsCount: Number(form.previousProjectsCount) || 0,
      largestCompletedWorkCr: form.largestCompletedWorkCr ? Number(form.largestCompletedWorkCr) : null,
      availableEmdLakhs: form.availableEmdLakhs ? Number(form.availableEmdLakhs) : null,
      certifications: form.certifications
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      serviceCategories: form.serviceCategories
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      cinOrMsme: form.cinOrMsme.trim(),
      gstRegistered: form.gstRegistered,
      isMsme: form.isMsme,
    };

    try {
      const res = creatingNew
        ? await createCompanyProfileApi(payload)
        : await updateCompanyProfileApi(payload);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const saved = res.data.profile;
      if (saved.isPrimary) {
        updateBusinessProfile({
          ...businessProfile,
          legalName: saved.legalName,
          businessType: saved.businessType,
          state: saved.state,
          turnoverCr: saved.turnoverCr,
          yearsExperience: saved.yearsExperience,
          certifications: saved.certifications,
          serviceCategories: saved.serviceCategories,
          gstRegistered: saved.gstRegistered,
          cinOrMsme: saved.cinOrMsme,
        });
      }
      notify(creatingNew ? 'New company profile created' : 'Company profile updated');
      setCreatingNew(false);
      await loadProfiles();
      setSelectedId(saved.id);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="space-y-6">
        <PageHeader
          kicker="TenderIQ · Company Profiles"
          title="Company Capability & Eligibility Profiles"
          description="Save multiple company profiles in SQLite to evaluate eligibility and compare bids side by side."
        />
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center max-w-xl mx-auto space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
            <Building2 className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#111827]">
            Load Demo Workspace Profiles (ABC Technologies)
          </h2>
          <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
            Start Demo Mode to inspect pre-loaded profiles (ABC Technologies [DEMO] &amp; Apex GovTech Systems Pvt Ltd [DEMO]) or create your own company profiles.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => void demoLogin()}
              className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Start Demo Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="px-4 py-2.5 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-xs font-medium text-[#111827] cursor-pointer"
            >
              Sign In with Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="TenderIQ · Company Profiles"
        title="Company Capability & Eligibility Profiles"
        description="Maintain your primary profile and additional comparison profiles (for consortium partners or subsidiary entities) stored in SQLite."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/business/eligibility')}
              className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-xs font-medium text-[#111827] cursor-pointer whitespace-nowrap"
            >
              Compare Profiles on Tender
            </button>
            <button
              type="button"
              onClick={handleStartNew}
              className="px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Profile</span>
            </button>
          </div>
        }
      />

      <DataNoticeBar text="Demo company profiles (ABC Technologies & Apex GovTech Systems Pvt Ltd) are clearly labelled [DEMO]. You can edit them or add custom profiles for eligibility comparisons." />

      {error && (
        <div role="alert" className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Saved Profiles ({profiles.length})</h2>
          </div>

          {loading ? (
            <p className="text-xs text-[#6B7280] py-4">Loading company profiles…</p>
          ) : (
            <div className="space-y-2">
              {profiles.map((p) => {
                const active = !creatingNew && selectedId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProfile(p)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] border-[#2563EB]'
                        : 'bg-[#F8FAFC] border-[#E5E7EB] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#111827] truncate">
                        {p.legalName}
                      </span>
                      {p.isPrimary && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
                      )}
                    </div>
                    <div className="mt-1 text-[11px] font-mono text-[#6B7280]">
                      ₹{p.turnoverLakhs} L (₹{p.turnoverCr} Cr) · {p.yearsExperience} yrs · {p.previousProjectsCount} projects
                    </div>
                    <div className="mt-1 text-[11px] text-[#4B5563] truncate">
                      {p.certifications.length > 0 ? p.certifications.join(', ') : 'No ISO listed'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        <form
          onSubmit={handleSave}
          className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
            <h2 className="text-base font-semibold text-[#111827]">
              {creatingNew ? 'Create Comparison Company Profile' : 'Edit Selected Profile'}
            </h2>
            {!creatingNew && selectedId && (
              <span className="text-xs font-mono text-[#6B7280]">ID: {selectedId}</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-medium text-[#374151] mb-1">Legal Company Name *</label>
              <input
                required
                value={form.legalName}
                onChange={(e) => setForm((f) => ({ ...f, legalName: e.target.value }))}
                placeholder="e.g. ABC Technologies [DEMO]"
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Profile Label</label>
              <input
                value={form.profileLabel}
                onChange={(e) => setForm((f) => ({ ...f, profileLabel: e.target.value }))}
                placeholder="Primary IT Vendor"
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Business Type</label>
              <input
                value={form.businessType}
                onChange={(e) => setForm((f) => ({ ...f, businessType: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Operating State</label>
              <input
                value={form.state}
                onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Annual Turnover (₹ Lakhs)</label>
              <input
                type="number"
                min={0}
                step="1"
                value={form.turnoverLakhs}
                onChange={(e) => setForm((f) => ({ ...f, turnoverLakhs: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] font-mono tabular-nums text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
              <span className="text-[11px] text-[#6B7280] font-mono">
                = ₹{(Number(form.turnoverLakhs || 0) / 100).toFixed(2)} Cr
              </span>
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Experience (Years)</label>
              <input
                type="number"
                min={0}
                value={form.yearsExperience}
                onChange={(e) => setForm((f) => ({ ...f, yearsExperience: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] font-mono tabular-nums text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Completed IT / Domain Projects</label>
              <input
                type="number"
                min={0}
                value={form.previousProjectsCount}
                onChange={(e) => setForm((f) => ({ ...f, previousProjectsCount: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] font-mono tabular-nums text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Available EMD Liquidity (₹ Lakhs)</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={form.availableEmdLakhs}
                onChange={(e) => setForm((f) => ({ ...f, availableEmdLakhs: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] font-mono tabular-nums text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-[#374151] mb-1">
                Certifications (comma-separated, e.g., ISO 9001, ISO 27001, CMMI Level 3)
              </label>
              <input
                value={form.certifications}
                onChange={(e) => setForm((f) => ({ ...f, certifications: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-[#374151] mb-1">
                Service Categories (comma-separated)
              </label>
              <input
                value={form.serviceCategories}
                onChange={(e) => setForm((f) => ({ ...f, serviceCategories: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-medium text-[#374151] mb-1">Optional CIN / Udyam ID</label>
              <input
                value={form.cinOrMsme}
                onChange={(e) => setForm((f) => ({ ...f, cinOrMsme: e.target.value }))}
                className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] font-mono text-sm text-[#111827] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-5 pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#111827]">
                <input
                  type="checkbox"
                  checked={form.gstRegistered}
                  onChange={(e) => setForm((f) => ({ ...f, gstRegistered: e.target.checked }))}
                />
                <span>GST Active</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-[#111827]">
                <input
                  type="checkbox"
                  checked={form.isMsme}
                  onChange={(e) => setForm((f) => ({ ...f, isMsme: e.target.checked }))}
                />
                <span>MSME / Startup</span>
              </label>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving…' : creatingNew ? 'Create Profile' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
