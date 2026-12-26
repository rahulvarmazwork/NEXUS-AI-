export interface TenderClause {
  id: string;
  clauseNo: string;
  type: 'eligibility' | 'financial' | 'technical' | 'registration' | 'emd' | 'submission';
  title: string;
  clauseText: string;
  pageNo: number;
  requiredMinTurnoverCr?: number;
  requiredYearsExperience?: number;
  requiredCategory?: string;
  requiredCertification?: string;
  requiredLargestWorkCr?: number;
  requiresGstCin?: boolean;
}

export interface TenderRecord {
  id: string;
  externalId: string;
  title: string;
  authority: string;
  portalName: string;
  officialUrl: string;
  state: string;
  category: string;
  status: string;
  publishedAt: string;
  closingAt: string;
  bidOpeningAt: string;
  estimatedValueCr: number;
  emdLakhs: number;
  tenderFeeInr: number;
  summary: string;
  sourceDocumentTitle: string;
  clauses: TenderClause[];
  isDemoData: boolean;
}

export type TenderCatalogRecord = TenderRecord;
