import React, { useMemo, useState } from 'react';
import { Building2, ExternalLink, Landmark, Search, Sparkles } from 'lucide-react';
import { NATIONAL_SOURCES, STATE_SOURCES } from '../../data/sourcesRegistry';
import { useNexus } from '../../context/NexusContext';
import { formatCrore } from '../../utils/formatters';

type EntityBucket =
  | 'Central Government'
  | 'State Government'
  | 'Municipal Corporations'
  | 'PSUs'
  | 'Indian Railways'
  | 'Defence'
  | 'Educational & Research Institutions';

const BUCKET_ORDER: EntityBucket[] = [
  'Central Government',
  'State Government',
  'Indian Railways',
  'PSUs',
  'Municipal Corporations',
  'Defence',
  'Educational & Research Institutions',
];

function classifyEntity(authority: string, state: string): EntityBucket {
  const hay = `${authority} ${state}`.toLowerCase();
  if (/dfcc|rail|bmrcl|metro|irctc|rvnl|rites/.test(hay)) return 'Indian Railways';
  if (/defence|mod\b|army|navy|air force|drdo|ordnance|bel\b|hal\b/.test(hay)) return 'Defence';
  if (/municipal|mcgm|bmc|bbmp|corporation|smart city|civic|ulb/.test(hay)) {
    return 'Municipal Corporations';
  }
  if (/university|iit|nit|aiims|institute|college|school|research/.test(hay)) {
    return 'Educational & Research Institutions';
  }
  if (/pgcil|powergrid|ntpc|bhel|ongc|gail|sail|ioc|coal india|psu|mahagenco|msetcl|getco/.test(hay)) {
    return 'PSUs';
  }
  if (/nhai|morth|central|ministry|cpwd|gem|cppp|mospi|multi-state/.test(hay)) {
    return 'Central Government';
  }
  return 'State Government';
}

interface EntityRecord {
  name: string;
  bucket: EntityBucket;
  jurisdiction: string;
  tenderCount: number;
  projectCount: number;
  totalValueCr: number;
  portalUrl?: string;
  portalName?: string;
}

export function GovernmentEntitiesPage() {
  const { tenders, projects, navigate } = useNexus();
  const [bucketFilter, setBucketFilter] = useState<'all' | EntityBucket>('all');
  const [query, setQuery] = useState('');

  const entities = useMemo<EntityRecord[]>(() => {
    const map = new Map<string, EntityRecord>();
    for (const t of tenders) {
      const key = t.authority.trim();
      const prev = map.get(key) || {
        name: key,
        bucket: classifyEntity(t.authority, t.state),
        jurisdiction: t.state,
        tenderCount: 0,
        projectCount: 0,
        totalValueCr: 0,
        portalUrl: t.officialUrl,
        portalName: t.portalName,
      };
      prev.tenderCount += 1;
      prev.totalValueCr += t.estimatedValueCr;
      map.set(key, prev);
    }
    for (const p of projects) {
      const key = p.authority.trim();
      const prev = map.get(key) || {
        name: key,
        bucket: classifyEntity(p.authority, p.state),
        jurisdiction: p.state,
        tenderCount: 0,
        projectCount: 0,
        totalValueCr: 0,
      };
      prev.projectCount += 1;
      prev.totalValueCr += p.revisedCostCr;
      map.set(key, prev);
    }
    return [...map.values()].sort((a, b) => b.totalValueCr - a.totalValueCr);
  }, [tenders, projects]);

  const bucketCounts = useMemo(() => {
    const counts = new Map<EntityBucket, number>();
    for (const b of BUCKET_ORDER) counts.set(b, 0);
    for (const e of entities) counts.set(e.bucket, (counts.get(e.bucket) || 0) + 1);
    return counts;
  }, [entities]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entities.filter((e) => {
      if (bucketFilter !== 'all' && e.bucket !== bucketFilter) return false;
      if (!q) return true;
      return `${e.name} ${e.bucket} ${e.jurisdiction}`.toLowerCase().includes(q);
    });
  }, [entities, bucketFilter, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
            <Landmark className="w-3.5 h-3.5" />
            <span>Overview &amp; Entities</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#202123] dark:text-[#F3F4F6]">
            Government Entities
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
            Procuring agencies, railways, PSUs, and authorities grouped from currently indexed catalog tenders and projects.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            navigate(
              `/nexus-ai?prompt=${encodeURIComponent(
                'Which government entities and authorities have the largest procurement notices in the catalog?'
              )}`
            )
          }
          className="h-9 px-3.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ask AI Agent</span>
        </button>
      </div>

      {/* Category Filter Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
        <button
          type="button"
          onClick={() => setBucketFilter('all')}
          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
            bucketFilter === 'all'
              ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/15'
              : 'border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] hover:bg-[#F7F8FA] dark:hover:bg-[#303642]'
          }`}
        >
          <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">All Entities</div>
          <div className="text-lg font-bold font-mono text-[#202123] dark:text-[#F3F4F6]">
            {entities.length}
          </div>
        </button>
        {BUCKET_ORDER.map((bucket) => {
          const count = bucketCounts.get(bucket) || 0;
          const active = bucketFilter === bucket;
          return (
            <button
              key={bucket}
              type="button"
              onClick={() => setBucketFilter(bucket)}
              className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'border-[#2563EB] bg-[#EFF6FF] dark:bg-[#2563EB]/15'
                  : 'border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] hover:bg-[#F7F8FA] dark:hover:bg-[#303642]'
              }`}
            >
              <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">{bucket}</div>
              <div className="text-lg font-bold font-mono text-[#202123] dark:text-[#F3F4F6]">
                {count}
              </div>
            </button>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search authority, ministry, PSU, or state..."
          className="w-full h-10 pl-9 pr-3 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-sm text-[#202123] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#2563EB]"
        />
      </div>

      {/* Entity Cards */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] text-center space-y-2">
          <Building2 className="w-6 h-6 text-[#9CA3AF] mx-auto" />
          <div className="text-sm font-semibold text-[#202123] dark:text-[#F3F4F6]">
            No catalog records in this category yet
          </div>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] max-w-md mx-auto">
            The current demo snapshot does not contain active notices matching &ldquo;
            {bucketFilter === 'all' ? query : bucketFilter}&rdquo;. Connect live CPPP, GeM, or state feeds in the Source Registry to expand coverage.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((entity) => (
            <div
              key={entity.name}
              className="p-4 rounded-2xl border border-[#E5E7EB] dark:border-[#303642] bg-white dark:bg-[#1D222C] flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-[#2563EB]">{entity.bucket}</div>
                <div className="text-sm font-semibold text-[#202123] dark:text-[#F3F4F6]">
                  {entity.name}
                </div>
                <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  Jurisdiction: {entity.jurisdiction}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5E7EB] dark:border-[#303642] grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Tenders</div>
                  <div className="font-mono font-semibold text-[#202123] dark:text-[#F3F4F6]">
                    {entity.tenderCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Projects</div>
                  <div className="font-mono font-semibold text-[#202123] dark:text-[#F3F4F6]">
                    {entity.projectCount}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Est. Value</div>
                  <div className="font-mono font-semibold text-[#202123] dark:text-[#F3F4F6]">
                    {formatCrore(entity.totalValueCr)}
                  </div>
                </div>
              </div>

              {entity.portalUrl && (
                <a
                  href={entity.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:underline"
                >
                  <span>{entity.portalName || 'Official Portal'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Registry Summary */}
      <div className="p-4 rounded-xl border border-[#E5E7EB] dark:border-[#303642] bg-[#F7F8FA] dark:bg-[#171A21] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        <span>
          Source Registry coverage: <strong className="text-[#202123] dark:text-[#F3F4F6]">{NATIONAL_SOURCES.length}</strong> national portals and{' '}
          <strong className="text-[#202123] dark:text-[#F3F4F6]">{STATE_SOURCES.length}</strong> state/UT e-procurement portals indexed.
        </span>
        <button
          type="button"
          onClick={() => navigate('/overview/departments')}
          className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
        >
          Open Department Directory →
        </button>
      </div>
    </div>
  );
}
