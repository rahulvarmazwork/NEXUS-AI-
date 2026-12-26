import { AGENT_TENDER_CATALOG, type TenderCatalogRecord } from './tenderCatalog.ts';

export interface HistoricalAwardRecord {
  id: string;
  companyName: string;
  nseSymbol: string | null;
  sector: string;
  department: string;
  state: string;
  projectOrTenderTitle: string;
  externalRef: string;
  awardedValueCr: number | null;
  awardedDate: string | null;
  verificationStatus: 'confirmed' | 'inferred' | 'candidate';
  sourceName: string;
  sourceUrl: string;
  note: string;
}

export const VERIFIED_AWARD_RECORDS: HistoricalAwardRecord[] = [
  {
    id: 'awd-lt-nh48',
    companyName: 'Larsen & Toubro Ltd (Transportation Infra IC)',
    nseSymbol: 'LT',
    sector: 'Highways & Roads',
    department: 'National Highways Authority of India (NHAI)',
    state: 'Maharashtra',
    projectOrTenderTitle: 'Mumbai–Pune Expressway Capacity Augmentation (Civil EPC Package IV)',
    externalRef: '2025_NHAI_172104_3',
    awardedValueCr: 1588,
    awardedDate: '2025-04-18',
    verificationStatus: 'confirmed',
    sourceName: 'CPPP / Corporate Filing (Demo Catalog)',
    sourceUrl: 'https://www.eprocure.gov.in/',
    note: 'Confirmed EPC contract award recorded in tender catalog (estimated ₹1,620 Cr vs awarded ₹1,588 Cr, −2.0%).',
  },
  {
    id: 'awd-tata-nh48',
    companyName: 'Tata Steel Ltd',
    nseSymbol: 'TATASTEEL',
    sector: 'Metals & Steel',
    department: 'National Highways Authority of India (NHAI)',
    state: 'Maharashtra',
    projectOrTenderTitle: 'Primary TMT steel supply linkage — NH48 Expressway Package IV',
    externalRef: '2025_NHAI_172104_3',
    awardedValueCr: null,
    awardedDate: null,
    verificationStatus: 'confirmed',
    sourceName: 'Corporate Filing Linkage (Demo Catalog)',
    sourceUrl: 'https://paimana-proj.mospi.gov.in/',
    note: 'Confirmed project exposure; individual steel subcontract value not publicly disclosed.',
  },
  {
    id: 'awd-siemens-dfcc',
    companyName: 'Siemens Ltd',
    nseSymbol: 'SIEMENS',
    sector: 'Railways & Metro',
    department: 'Dedicated Freight Corridor Corporation (DFCCIL)',
    state: 'Gujarat',
    projectOrTenderTitle: 'Western Freight Corridor 2×25 kV Traction & Signalling Upgrade',
    externalRef: 'DFCCIL/PAIMANA/GJ-2026-0189',
    awardedValueCr: null,
    awardedDate: null,
    verificationStatus: 'confirmed',
    sourceName: 'MoSPI PAIMANA / Exchange Disclosure (Demo Catalog)',
    sourceUrl: 'https://paimana-proj.mospi.gov.in/',
    note: 'Confirmed railway electrification linkage; exact sub-package award value incomplete in current public catalog.',
  },
  {
    id: 'awd-kec-pgcil',
    companyName: 'KEC International Ltd',
    nseSymbol: 'KEC',
    sector: 'Power & Grid',
    department: 'Power Grid Corporation of India Ltd (PGCIL)',
    state: 'Rajasthan',
    projectOrTenderTitle: 'Bikaner 765 kV GIS Bay & Conductor Package',
    externalRef: '2026_PGCIL_55901_1',
    awardedValueCr: null,
    awardedDate: null,
    verificationStatus: 'inferred',
    sourceName: 'Sector Exposure Model (Inferred)',
    sourceUrl: 'https://www.eprocure.gov.in/',
    note: 'NOT a confirmed award — inferred capability match based on sector history. Verify live award notices on CPPP.',
  },
  {
    id: 'awd-polycab-dfcc',
    companyName: 'Polycab India Ltd',
    nseSymbol: 'POLYCAB',
    sector: 'Railways & Metro',
    department: 'Dedicated Freight Corridor Corporation (DFCCIL)',
    state: 'Gujarat',
    projectOrTenderTitle: 'Railway Signalling & Feeder Cables Package',
    externalRef: '2026_DFCC_88421_1',
    awardedValueCr: null,
    awardedDate: null,
    verificationStatus: 'candidate',
    sourceName: 'Product Category Match (Candidate)',
    sourceUrl: 'https://www.eprocure.gov.in/',
    note: 'NOT a confirmed award — candidate supplier match only; tender is currently in corrigendum stage.',
  },
  {
    id: 'awd-lt-bmrcl',
    companyName: 'Larsen & Toubro Ltd',
    nseSymbol: 'LT',
    sector: 'Railways & Metro',
    department: 'Bangalore Metro Rail Corporation Ltd (BMRCL)',
    state: 'Karnataka',
    projectOrTenderTitle: 'Bengaluru Metro Phase 3 Civil & Depot Works',
    externalRef: '2026_BMRCL_31942_2',
    awardedValueCr: null,
    awardedDate: null,
    verificationStatus: 'inferred',
    sourceName: 'Historical Metro Capability (Inferred)',
    sourceUrl: 'https://kppp.karnataka.gov.in/',
    note: 'NOT a confirmed award — tender is currently open for bidding.',
  },
  {
    id: 'awd-ultratech-bmrcl',
    companyName: 'UltraTech Cement Ltd',
    nseSymbol: 'ULTRACEMCO',
    sector: 'Railways & Metro',
    department: 'Bangalore Metro Rail Corporation Ltd (BMRCL)',
    state: 'Karnataka',
    projectOrTenderTitle: 'Portland / PPC Cement supply exposure — Metro Phase 3',
    externalRef: '2026_BMRCL_31942_2',
    awardedValueCr: null,
    awardedDate: null,
    verificationStatus: 'inferred',
    sourceName: 'Regional Material Linkage (Inferred)',
    sourceUrl: 'https://kppp.karnataka.gov.in/',
    note: 'NOT a confirmed award — inferred material supplier linkage pending official award publication.',
  },
];

export function queryHistoricalWinners(queryText: string): {
  confirmed: HistoricalAwardRecord[];
  unconfirmed: HistoricalAwardRecord[];
  coverageNote: string;
} {
  const lower = queryText.toLowerCase();
  const terms = lower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !['who', 'won', 'the', 'for', 'and', 'with', 'similar', 'previous', 'previously', 'historical', 'tenders', 'tender', 'winners', 'winner', 'research', 'history', 'award', 'awards'].includes(w));

  const matches = terms.length === 0
    ? VERIFIED_AWARD_RECORDS
    : VERIFIED_AWARD_RECORDS.filter((rec) => {
        const hay = `${rec.companyName} ${rec.sector} ${rec.department} ${rec.state} ${rec.projectOrTenderTitle} ${rec.externalRef}`.toLowerCase();
        return terms.some((t) => hay.includes(t) || (t === 'railways' && hay.includes('railway')) || (t === 'railway' && (hay.includes('dfccil') || hay.includes('metro') || hay.includes('railways'))));
      });

  const scoped = matches.length > 0 ? matches : VERIFIED_AWARD_RECORDS;
  const confirmed = scoped.filter((r) => r.verificationStatus === 'confirmed');
  const unconfirmed = scoped.filter((r) => r.verificationStatus !== 'confirmed');

  return {
    confirmed,
    unconfirmed,
    coverageNote:
      'Historical award coverage in this local zero-cost catalog is partial (demo snapshot). Confirmed awards are strictly separated from inferred or candidate links. Always verify official Award of Contract (AOC) notices on CPPP, GeM, or state e-procurement portals.',
  };
}

export function compareCatalogTenders(queryText: string, explicitIds?: string[]): TenderCatalogRecord[] {
  if (explicitIds && explicitIds.length >= 2) {
    const picked = explicitIds
      .map((id) => AGENT_TENDER_CATALOG.find((t) => t.id === id || t.externalId === id))
      .filter((x): x is TenderCatalogRecord => Boolean(x));
    if (picked.length >= 2) return picked.slice(0, 4);
  }

  const lower = queryText.toLowerCase();
  const explicitMatches = AGENT_TENDER_CATALOG.filter(
    (t) => lower.includes(t.id.toLowerCase()) || lower.includes(t.externalId.toLowerCase())
  );
  if (explicitMatches.length >= 2) return explicitMatches.slice(0, 4);

  const sectorMatches = AGENT_TENDER_CATALOG.filter((t) => {
    const hay = `${t.title} ${t.category} ${t.authority} ${t.state}`.toLowerCase();
    if (/it|software|saas|cloud|portal|cyber/i.test(lower)) return hay.includes('it') || hay.includes('software');
    if (/rail|metro|dfcc|bmrcl|signal/i.test(lower)) return hay.includes('rail') || hay.includes('dfcc') || hay.includes('bmrcl');
    if (/power|grid|cable|electrical|substation/i.test(lower)) return hay.includes('power') || hay.includes('cable');
    return t.status === 'open' || t.status === 'corrigendum';
  });

  const pool = sectorMatches.length >= 2 ? sectorMatches : AGENT_TENDER_CATALOG.filter((t) => t.status !== 'awarded');
  return pool.slice(0, 3);
}

export interface EmdCalculationResult {
  tenderValueInr: number;
  emdPct: number;
  emdAmountInr: number;
  pbgPct: number;
  pbgAmountInr: number;
  tenderFeeInr: number;
  totalUpfrontCashInr: number;
  workingCapitalBufferPct: number;
  workingCapitalInr: number;
  msmeExemptEmd: boolean;
  formulas: string[];
  assumptions: string[];
}

export function calculateEmdAndFinancials(params: {
  tenderValueCr: number;
  emdPct?: number;
  pbgPct?: number;
  tenderFeeInr?: number;
  workingCapitalBufferPct?: number;
  msmeExemptEmd?: boolean;
}): EmdCalculationResult {
  const safeValueCr = Math.max(0, Number.isFinite(params.tenderValueCr) ? params.tenderValueCr : 0);
  const tenderValueInr = Math.round(safeValueCr * 10_000_000);
  const emdPct = Math.max(0, Math.min(10, Number.isFinite(params.emdPct) ? Number(params.emdPct) : 2));
  const pbgPct = Math.max(0, Math.min(15, Number.isFinite(params.pbgPct) ? Number(params.pbgPct) : 5));
  const tenderFeeInr = Math.max(0, Math.round(Number.isFinite(params.tenderFeeInr) ? Number(params.tenderFeeInr) : 0));
  const workingCapitalBufferPct = Math.max(
    0,
    Math.min(50, Number.isFinite(params.workingCapitalBufferPct) ? Number(params.workingCapitalBufferPct) : 15)
  );
  const msmeExemptEmd = Boolean(params.msmeExemptEmd);

  const emdAmountInr = msmeExemptEmd ? 0 : Math.round((tenderValueInr * emdPct) / 100);
  const pbgAmountInr = Math.round((tenderValueInr * pbgPct) / 100);
  const workingCapitalInr = Math.round((tenderValueInr * workingCapitalBufferPct) / 100);
  const totalUpfrontCashInr = emdAmountInr + tenderFeeInr;

  return {
    tenderValueInr,
    emdPct,
    emdAmountInr,
    pbgPct,
    pbgAmountInr,
    tenderFeeInr,
    totalUpfrontCashInr,
    workingCapitalBufferPct,
    workingCapitalInr,
    msmeExemptEmd,
    formulas: [
      `EMD = Tender Value × ${emdPct}%${msmeExemptEmd ? ' (Exempted for eligible MSME/Udyam)' : ''}`,
      `Performance Security (PBG) = Tender Value × ${pbgPct}% (payable on award)`,
      `Upfront Bid Outlay = EMD + Non-refundable Tender Fee`,
      `Working Capital Reserve = Tender Value × ${workingCapitalBufferPct}% (planning assumption)`,
    ],
    assumptions: [
      'Typical Indian government procurement EMD ranges between 1% and 2.5% (GFR 2017 guidance); verify exact RFP clause.',
      'MSME EMD exemption requires valid Udyam registration matching the tender NIC/service category.',
      'Bank guarantee charges, GST on fees, and stamp duty are excluded — consult your CA/bank before bidding.',
    ],
  };
}
