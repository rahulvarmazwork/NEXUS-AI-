import React, { useState } from 'react';
import { Moon, RotateCcw, Save, Sun } from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkspacePhase1 } from '../../context/WorkspacePhase1Context';
import { Phase1Banner } from '../../components/phase1/Phase1Primitives';

export function Phase1SettingsPage() {
  const { notify, navigate } = useNexus();
  const { theme, toggleTheme } = useTheme();
  const { companyProfile, updateCompanyProfile, resetSampleData } = useWorkspacePhase1();

  const [form, setForm] = useState(companyProfile);
  const [certInput, setCertInput] = useState(companyProfile.certificates.join(', '));
  const [locInput, setLocInput] = useState(companyProfile.locations.join(', '));
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanyProfile({
      ...form,
      certificates: certInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      locations: locInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setSavedNotice(true);
    notify('Settings saved locally in browser storage');
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <Phase1Banner
        title="Settings"
        subtitle="Company profile used for eligibility checks, language preference, and theme."
      />

      <form
        onSubmit={handleSave}
        className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#151518] border border-[#E5E7EB] dark:border-[#26262C] space-y-5"
      >
        <h2 className="text-base font-semibold text-[#1F2328] dark:text-[#F4F4F6]">Company Profile</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC]">Company name</span>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC]">Annual turnover (₹ Crore)</span>
            <input
              type="text"
              value={form.annualTurnoverCr}
              onChange={(e) => setForm({ ...form, annualTurnoverCr: e.target.value })}
              placeholder="e.g. 3.8"
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm font-mono text-[#1F2328] dark:text-[#F4F4F6]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC]">Years of experience</span>
            <input
              type="text"
              value={form.yearsExperience}
              onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })}
              placeholder="e.g. 6"
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm font-mono text-[#1F2328] dark:text-[#F4F4F6]"
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC]">
              Certificates (comma separated)
            </span>
            <input
              type="text"
              value={certInput}
              onChange={(e) => setCertInput(e.target.value)}
              placeholder="ISO 9001:2015, ISO 27001, MSME / Udyam"
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC]">
              Operating locations (comma separated)
            </span>
            <input
              type="text"
              value={locInput}
              onChange={(e) => setLocInput(e.target.value)}
              placeholder="Maharashtra, Karnataka, Delhi"
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC]">Response language</span>
            <select
              value={form.language}
              onChange={(e) =>
                setForm({ ...form, language: e.target.value as 'English' | 'Hinglish' | 'Hindi' })
              }
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm text-[#1F2328] dark:text-[#F4F4F6]"
            >
              <option value="English">English</option>
              <option value="Hinglish">Hinglish</option>
              <option value="Hindi">Hindi</option>
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#59636E] dark:text-[#B4B4BC] block">Theme</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full h-10 px-4 rounded-full bg-[#FAFAF8] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] text-sm font-medium text-[#1F2328] dark:text-[#F4F4F6] inline-flex items-center justify-between cursor-pointer"
            >
              <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              {theme === 'dark' ? <Moon className="w-4 h-4 text-[#C4A5ED]" /> : <Sun className="w-4 h-4 text-[#B76E00]" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB] dark:border-[#26262C]">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#2F5BEA] dark:bg-[#F0F0F0] text-white dark:text-[#101013] text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save changes
            </button>
            {savedNotice && (
              <span className="text-xs font-medium text-[#18864B] dark:text-emerald-400">Saved locally</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="px-4 py-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#1F2328] dark:text-[#F4F4F6] cursor-pointer"
            >
              Account &amp; Security →
            </button>
            <button
              type="button"
              onClick={() => {
                resetSampleData();
                notify('SAMPLE data reset to defaults');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E5E7EB] dark:border-[#26262C] text-xs font-medium text-[#59636E] dark:text-[#B4B4BC] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset SAMPLE
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
