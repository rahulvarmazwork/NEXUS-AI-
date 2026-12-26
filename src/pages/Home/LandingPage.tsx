import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Briefcase,
  Building2,
  Compass,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { useNexus } from '../../context/NexusContext';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { NATIONAL_SOURCES, STATE_SOURCES } from '../../data/sourcesRegistry';
import { BrandMark } from '../../components/common/BrandMark';
import { ContinueWithGoogleButton } from '../../components/auth/ContinueWithGoogleButton';

export function LandingPage() {
  const { navigate, notify, tenders, companies, projects } = useNexus();
  const { user, demoLogin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [heroPrompt, setHeroPrompt] = useState('');
  const [googleError, setGoogleError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const activeTenders = tenders.filter(
      (t) => t.status === 'open' || t.status === 'corrigendum'
    ).length;
    const confirmedAwards = companies.reduce(
      (sum, c) => sum + c.exposures.filter((e) => e.status === 'confirmed').length,
      0
    );
    const authorities = new Set([
      ...tenders.map((t) => t.authority),
      ...projects.map((p) => p.authority),
    ]).size;
    return {
      totalTenders: tenders.length,
      activeTenders,
      confirmedAwards,
      authorities: authorities + NATIONAL_SOURCES.length,
      statesMapped: STATE_SOURCES.length,
    };
  }, [tenders, companies, projects]);

  const handleHeroSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = heroPrompt.trim();
    if (cleaned.length >= 3) {
      navigate(`/nexus-ai?prompt=${encodeURIComponent(cleaned)}`);
    } else {
      navigate('/nexus-ai');
    }
  };

  const entrySections = [
    {
      index: '01',
      title: 'NEXUS AI AGENT',
      description: 'Your intelligent business and procurement copilot.',
      cta: 'Launch AI Copilot',
      path: '/nexus-ai',
      icon: Sparkles,
      primary: true,
    },
    {
      index: '02',
      title: 'PROCUREMENT TOOLS',
      description: 'Discover, analyse and prepare government tenders.',
      cta: 'Open Tools',
      path: '/procurement/discovery',
      icon: Briefcase,
      primary: false,
    },
    {
      index: '03',
      title: 'TRADER INTELLIGENCE',
      description: 'Understand competitors, market trends and historical winners.',
      cta: 'Explore Intelligence',
      path: '/trader-intelligence/market',
      icon: TrendingUp,
      primary: false,
    },
    {
      index: '04',
      title: 'OVERVIEW & ENTITIES',
      description: 'Explore departments and procurement information.',
      cta: 'View Directory',
      path: '/overview',
      icon: Building2,
      primary: false,
    },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B0B0D] text-[#18181B] dark:text-[#F4F4F6] flex flex-col">
      {/* Clean Sitepeel Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#0B0B0D]/90 backdrop-blur border-b border-[#E5E7EB] dark:border-[#26262C]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <BrandMark size={28} />
            <div className="text-left">
              <div className="font-display text-sm sm:text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F6]">
                NEXUS AI
              </div>
              <div className="hidden sm:block text-[10px] text-[#6B7280] dark:text-[#8D8D97]">
                Procurement &amp; Trader Intelligence
              </div>
            </div>
          </button>

          <nav aria-label="Main Sections" className="hidden md:flex items-center gap-1 text-[13.5px] font-medium text-[#6B7280] dark:text-[#B4B4BC]">
            <button
              type="button"
              onClick={() => navigate('/nexus-ai')}
              className="px-3 py-1.5 rounded-full text-[#18181B] dark:text-[#C4A5ED] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] sp-transition cursor-pointer whitespace-nowrap"
            >
              AI Agent
            </button>
            <button
              type="button"
              onClick={() => navigate('/procurement/discovery')}
              className="px-3 py-1.5 rounded-full hover:text-[#18181B] dark:hover:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] sp-transition cursor-pointer whitespace-nowrap"
            >
              Procurement
            </button>
            <button
              type="button"
              onClick={() => navigate('/trader-intelligence/market')}
              className="px-3 py-1.5 rounded-full hover:text-[#18181B] dark:hover:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] sp-transition cursor-pointer whitespace-nowrap"
            >
              Trader Intelligence
            </button>
            <button
              type="button"
              onClick={() => navigate('/overview')}
              className="px-3 py-1.5 rounded-full hover:text-[#18181B] dark:hover:text-[#F4F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#1C1527] sp-transition cursor-pointer whitespace-nowrap"
            >
              Overview
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-9 w-9 rounded-full border border-[#E5E7EB] dark:border-[#26262C] bg-[#F7F8FA] dark:bg-[#151518] text-[#6B7280] dark:text-[#B4B4BC] hover:text-[#18181B] dark:hover:text-[#C4A5ED] sp-transition inline-flex items-center justify-center cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate('/nexus-ai')}
                className="h-9 px-4 rounded-full bg-[#18181B] dark:bg-[#F0F0F0] hover:opacity-90 text-white dark:text-[#101013] text-xs font-semibold sp-transition cursor-pointer whitespace-nowrap"
              >
                Open AI Agent
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="hidden sm:inline-flex h-9 px-4 rounded-full border border-[#E5E7EB] dark:border-[#26262C] bg-white dark:bg-[#151518] hover:bg-[#F7F8FA] dark:hover:bg-[#1C1527] text-xs font-medium text-[#18181B] dark:text-[#F4F4F6] items-center sp-transition cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await demoLogin();
                    if (ok) {
                      notify('Signed in to Demo Workspace');
                      navigate('/nexus-ai');
                    } else {
                      navigate('/login');
                    }
                  }}
                  className="h-9 px-4 rounded-full bg-[#18181B] dark:bg-[#F0F0F0] hover:opacity-90 text-white dark:text-[#101013] text-xs font-semibold sp-transition cursor-pointer whitespace-nowrap"
                >
                  Try Demo
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Sitepeel Hero */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24 space-y-16">
        <section className="max-w-[820px] mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#E5E7EB] dark:border-[#C4A5ED]/25 bg-[#F7F8FA] dark:bg-[#1C1527]/70 text-[11.5px] font-medium tracking-[0.06em] uppercase text-[#2563EB] dark:text-[#C4A5ED]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>NEXUS AI AGENT · Priority Workspace</span>
          </div>

          <h1 className="font-display text-[34px] sm:text-[56px] font-medium tracking-[-0.03em] text-[#18181B] dark:text-[#F4F4F6] leading-[1.1]">
            Your Procurement Intelligence Starts Here.
          </h1>

          <p className="text-[16px] sm:text-[18px] text-[#6B7280] dark:text-[#B4B4BC] max-w-2xl mx-auto leading-[1.5]">
            Research smarter. Evaluate opportunities. Make better business decisions.
          </p>

          {/* Prominent AI Chat Composer */}
          <form
            onSubmit={handleHeroSubmit}
            className="mt-8 rounded-2xl border border-[#E5E7EB] dark:border-[#26262C] focus-within:border-[#2563EB] dark:focus-within:border-[#C4A5ED]/60 bg-white dark:bg-[#151518] shadow-[0_10px_28px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_26px_rgba(0,0,0,0.55),0_0_0_0.5px_rgba(215,181,255,0.2)] p-3 text-left sp-transition"
          >
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-9 h-9 rounded-full bg-[#EFF6FF] dark:bg-[#1C1527] text-[#2563EB] dark:text-[#C4A5ED] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={heroPrompt}
                onChange={(e) => setHeroPrompt(e.target.value)}
                placeholder="Ask NEXUS AI anything..."
                aria-label="Ask NEXUS AI anything"
                className="flex-1 min-w-0 bg-transparent text-[16px] text-[#18181B] dark:text-[#F4F4F6] placeholder:text-[#9CA3AF] dark:placeholder:text-[#8D8D97] focus:outline-none py-1.5"
              />
              <button
                type="submit"
                aria-label="Start AI conversation"
                className="h-10 px-4 rounded-full bg-[#18181B] dark:bg-[#F0F0F0] hover:opacity-90 text-white dark:text-[#101013] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sp-transition cursor-pointer shrink-0 whitespace-nowrap"
              >
                <span className="hidden sm:inline">Ask AI</span>
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2.5 pt-2.5 border-t border-[#F3F4F6] dark:border-[#26262C] flex flex-wrap items-center gap-2 text-[12px] text-[#6B7280] dark:text-[#8D8D97]">
              <span>Try:</span>
              {[
                'Find government tenders for my IT company',
                'Who won similar railway tenders?',
                'Compare open IT opportunities',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => navigate(`/nexus-ai?prompt=${encodeURIComponent(sample)}`)}
                  className="px-3 py-1 rounded-full bg-[#F7F8FA] dark:bg-[#0F0F12] border border-[#E5E7EB] dark:border-[#26262C] hover:border-[#2563EB] dark:hover:border-[#C4A5ED]/55 hover:text-[#2563EB] dark:hover:text-[#C4A5ED] cursor-pointer sp-transition"
                >
                  {sample}
                </button>
              ))}
            </div>
          </form>

          {!user && (
            <div className="max-w-xs mx-auto pt-2 space-y-2">
              <ContinueWithGoogleButton
                variant={theme === 'dark' ? 'dark' : 'light'}
                onResult={(ok, err) => {
                  if (ok) {
                    setGoogleError(null);
                    notify('Signed in with Google');
                    navigate('/nexus-ai');
                  } else if (err && err !== 'Sign-in window closed.') {
                    setGoogleError(err);
                  }
                }}
              />
              {googleError && (
                <p role="alert" className="text-xs text-[#DC2626] dark:text-red-400">
                  {googleError}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Four Priority Entry Cards (Sitepeel tonal monochrome surfaces) */}
        <section aria-label="Platform Sections" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
            {entrySections.map((sec) => {
              const Icon = sec.icon;
              if (sec.primary) {
                return (
                  <button
                    key={sec.index}
                    type="button"
                    onClick={() => navigate(sec.path)}
                    className="md:col-span-6 lg:col-span-6 group text-left p-6 rounded-2xl border border-[#BFDBFE] dark:border-[#C4A5ED]/35 bg-[#EFF6FF]/60 dark:bg-[#1C1527]/70 hover:bg-[#EFF6FF] dark:hover:bg-[#1C1527] sp-transition cursor-pointer flex flex-col justify-between gap-6 shadow-[0_1px_3px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_26px_rgba(0,0,0,0.45)]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-11 h-11 rounded-full bg-[#18181B] dark:bg-[#F0F0F0] text-white dark:text-[#101013] flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="font-mono text-xs font-medium text-[#2563EB] dark:text-[#C4A5ED]">
                          {sec.index} · PRIMARY
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#18181B] dark:text-[#F4F4F6]">
                          {sec.title}
                        </h2>
                        <p className="text-[15px] text-[#4B5563] dark:text-[#B4B4BC] leading-relaxed">
                          {sec.description}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#18181B] dark:text-[#F4F4F6] group-hover:text-[#C4A5ED] sp-transition">
                      <span>{sec.cta}</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>
                );
              }
              return (
                <button
                  key={sec.index}
                  type="button"
                  onClick={() => navigate(sec.path)}
                  className="md:col-span-6 lg:col-span-2 lg:flex-1 group text-left p-5 rounded-2xl border border-[#E5E7EB] dark:border-[#26262C] bg-white dark:bg-[#151518] hover:border-[#2563EB] dark:hover:border-[#C4A5ED]/45 hover:bg-[#FAFAFB] dark:hover:bg-[#1C1527] sp-transition cursor-pointer flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-9 h-9 rounded-full bg-[#F7F8FA] dark:bg-[#1C1C21] border border-[#E5E7EB] dark:border-[#26262C] text-[#2563EB] dark:text-[#C4A5ED] flex items-center justify-center">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="font-mono text-xs text-[#6B7280] dark:text-[#8D8D97]">
                        {sec.index}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h2 className="font-display text-sm font-semibold tracking-[-0.015em] text-[#18181B] dark:text-[#F4F4F6]">
                        {sec.title}
                      </h2>
                      <p className="text-xs text-[#6B7280] dark:text-[#B4B4BC] leading-relaxed">
                        {sec.description}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#C4A5ED]">
                    <span>{sec.cta}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Grounded Dataset Coverage Strip */}
        <section className="rounded-2xl border border-[#E5E7EB] dark:border-[#26262C] bg-[#F7F8FA] dark:bg-[#0F0F12] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#18181B] dark:text-[#F4F4F6]">
              <ShieldCheck className="w-4 h-4 text-[#16A34A] dark:text-emerald-400" />
              <span>Real Catalog &amp; Official Source Coverage</span>
            </div>
            <span className="text-xs text-[#6B7280] dark:text-[#8D8D97]">
              Demo snapshot · Official portals required for formal bid filing
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {[
              { label: 'Tender Records', value: stats.totalTenders, note: `${stats.activeTenders} active / corrigendum` },
              { label: 'Confirmed Awards', value: stats.confirmedAwards, note: 'Verified separately from inferred' },
              { label: 'Departments & Portals', value: stats.authorities, note: 'Central & state sources' },
              { label: 'States / UTs Mapped', value: stats.statesMapped, note: 'Zero-cost local mode' },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="font-display text-3xl font-medium font-mono tabular-nums tracking-[-0.03em] text-[#18181B] dark:text-[#F4F4F6]">
                  {item.value}
                </div>
                <div className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F6]">
                  {item.label}
                </div>
                <div className="text-[11.5px] text-[#6B7280] dark:text-[#8D8D97]">{item.note}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E5E7EB] dark:border-[#26262C] bg-[#F7F8FA] dark:bg-[#0B0B0D]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6B7280] dark:text-[#8D8D97]">
          <div className="flex items-center gap-2">
            <Compass className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#C4A5ED]" />
            <span>NEXUS AI · Government Procurement &amp; Trader Intelligence</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-[#18181B] dark:hover:text-[#F4F4F6] underline underline-offset-4 cursor-pointer"
            >
              Privacy Policy
            </button>
            <span>Zero-cost architecture · Demo records clearly labelled</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
