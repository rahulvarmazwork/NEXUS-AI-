import type {
  AgentCompanyProfile,
  AgentEligibilityCheck,
  AgentEvidenceItem,
  AgentProbabilityAssessment,
  AgentRiskItem,
  AgentSolutionOption,
  AgentTaskItem,
} from '../../shared/types/agent';
import type { TenderCatalogRecord } from '../../shared/data/tenderCatalog';
import { apiUrl, readApiJson } from './apiClient';

export interface CompanyProfileRecord {
  id: string;
  profileLabel: string;
  legalName: string;
  businessType: string;
  state: string;
  turnoverLakhs: number;
  turnoverCr: number;
  yearsExperience: number;
  certifications: string[];
  serviceCategories: string[];
  gstRegistered: boolean;
  cinOrMsme: string;
  previousProjectsCount: number;
  largestCompletedWorkCr: number | null;
  availableEmdLakhs: number | null;
  isMsme: boolean;
  isPrimary: boolean;
  isDemo: boolean;
  updatedAt: string;
}

export interface ChecklistItemRecord {
  id: string;
  tenderId: string;
  title: string;
  category: string;
  clauseRef: string;
  pageNumber: number | null;
  mandatory: boolean;
  status: 'Available' | 'Missing' | 'Under preparation' | 'Not applicable';
  notes: string;
  updatedAt: string;
}

export interface TenderEvaluationResult {
  profile: AgentCompanyProfile;
  checks: AgentEligibilityCheck[];
  probability: AgentProbabilityAssessment;
  risks: AgentRiskItem[];
  solutions: AgentSolutionOption[];
  tasks: AgentTaskItem[];
  evidence: AgentEvidenceItem[];
}

export interface TenSectionReport {
  tender: TenderCatalogRecord;
  companyProfile: AgentCompanyProfile;
  recommendationBand: string;
  probability: AgentProbabilityAssessment;
  checks: AgentEligibilityCheck[];
  risks: AgentRiskItem[];
  solutions: AgentSolutionOption[];
  evidence: AgentEvidenceItem[];
  tasks: AgentTaskItem[];
  checklist: ChecklistItemRecord[];
  sections: Array<{ sectionNo: string; title: string; content: string }>;
  generatedAt: string;
}

async function req<T>(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'NEXUS-AI');
  const resp = await fetch(apiUrl(path), {
    ...init,
    credentials: 'include',
    headers,
  });
  return readApiJson<T>(resp);
}

export async function getCompanyProfilesApi() {
  return req<{ profile: CompanyProfileRecord | null; profiles: CompanyProfileRecord[] }>('/api/company/profile');
}

export async function createCompanyProfileApi(payload: Partial<CompanyProfileRecord>) {
  return req<{ profile: CompanyProfileRecord }>('/api/company/profile', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCompanyProfileApi(payload: Partial<CompanyProfileRecord>) {
  return req<{ profile: CompanyProfileRecord }>('/api/company/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchTendersApi(params?: {
  q?: string;
  state?: string;
  category?: string;
  department?: string;
  status?: string;
  minValueCr?: number;
  maxValueCr?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.q) qs.set('q', params.q);
  if (params?.state) qs.set('state', params.state);
  if (params?.category) qs.set('category', params.category);
  if (params?.department) qs.set('department', params.department);
  if (params?.status) qs.set('status', params.status);
  if (params?.minValueCr) qs.set('minValueCr', String(params.minValueCr));
  if (params?.maxValueCr) qs.set('maxValueCr', String(params.maxValueCr));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return req<{ tenders: TenderCatalogRecord[]; total: number; demoLabelNote: string }>(`/api/tenders${suffix}`);
}

export async function uploadCustomTenderApi(payload: {
  fileName: string;
  fileBase64: string;
  title?: string;
  authority?: string;
  state?: string;
  category?: string;
}) {
  return req<{ tender: TenderCatalogRecord; documentId: string; warning: string | null }>('/api/tenders/upload', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getSavedTendersApi() {
  return req<{
    saved: Array<{
      id: string;
      tenderId: string;
      statusTag: string;
      notes: string;
      savedAt: string;
      tender: TenderCatalogRecord;
    }>;
  }>('/api/tenders/saved');
}

export async function toggleSaveTenderApi(tenderId: string, notes = '') {
  return req<{ saved: boolean; tenderId: string }>(`/api/tenders/${encodeURIComponent(tenderId)}/save`, {
    method: 'POST',
    body: JSON.stringify({ notes }),
  });
}

export async function evaluateTwoProfileEligibilityApi(params: {
  tenderId: string;
  profileIds?: string[];
  documentId?: string;
}) {
  return req<{
    tender: TenderCatalogRecord;
    evaluations: TenderEvaluationResult[];
    comparisonMode: boolean;
  }>('/api/ai/eligibility', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchRiskAnalysisApi(params: {
  tenderId: string;
  profileId?: string;
  documentId?: string;
}) {
  return req<{
    tender: TenderCatalogRecord;
    companyProfile: CompanyProfileRecord;
    risks: AgentRiskItem[];
    probability: AgentProbabilityAssessment;
    evidence: AgentEvidenceItem[];
  }>('/api/ai/risk-analysis', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function fetchRecommendationReportApi(tenderOrThreadId: string, profileId?: string) {
  const qs = profileId ? `?profileId=${encodeURIComponent(profileId)}` : '';
  return req<TenSectionReport>(`/api/ai/report/${encodeURIComponent(tenderOrThreadId)}${qs}`);
}

export async function getChecklistApi(tenderId: string) {
  return req<{ tenderId: string; tenderTitle: string; items: ChecklistItemRecord[] }>(
    `/api/checklists/${encodeURIComponent(tenderId)}`
  );
}

export async function updateChecklistItemApi(
  id: string,
  payload: { status?: ChecklistItemRecord['status']; notes?: string }
) {
  return req<{ item: ChecklistItemRecord }>(`/api/checklists/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export interface AnalyticsDashboardData {
  kpis: {
    totalTendersAnalysed: number;
    eligibleCount: number;
    partiallyEligibleCount: number;
    highRiskCount: number;
    savedTendersCount: number;
    documentsUploadedCount: number;
  };
  categoryBreakdown: Array<{ category: string; count: number; valueCr: number }>;
  eligibilityDistribution: Array<{ name: string; value: number; color: string }>;
  commonDisqualificationReasons: Array<{ reason: string; frequencyPct: number }>;
  upcomingDeadlines: Array<{
    id: string;
    externalId: string;
    title: string;
    authority: string;
    closingAt: string;
    category: string;
    estimatedValueCr: number;
  }>;
}

export async function getAnalyticsDashboardApi() {
  return req<AnalyticsDashboardData>('/api/analytics/dashboard');
}
