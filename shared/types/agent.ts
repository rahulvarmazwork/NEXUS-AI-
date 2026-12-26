export type AgentLanguage = 'en' | 'hinglish';

export type AgentMode = 'quick' | 'research' | 'analysis' | 'agent';

export type MessageFeedbackRating = 'helpful' | 'not_helpful';

export type EligibilityStatus = 'PASS' | 'FAIL' | 'UNVERIFIED' | 'NOT_APPLICABLE';

export type VerificationStatus = 'VERIFIED' | 'PARTIALLY_VERIFIED' | 'UNVERIFIED';

export type RiskSeverity = 'critical' | 'high' | 'medium' | 'low';

export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

export interface AgentCompanyProfile {
  companyId: string;
  legalName: string;
  businessType: string;
  state: string;
  turnoverCr: number | null;
  yearsExperience: number | null;
  certifications: string[];
  serviceCategories: string[];
  gstRegistered: boolean | null;
  cinOrMsme: string;
  pastSimilarWorksCount: number | null;
  largestCompletedWorkCr: number | null;
  availableEmdLakhs: number | null;
  isMsme: boolean | null;
}

export interface AgentWorkflowEvent {
  id: string;
  threadId: string;
  nodeName: string;
  status: 'started' | 'completed' | 'waiting_input' | 'failed';
  message: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export interface AgentDocumentPage {
  pageNumber: number;
  text: string;
  extractionMethod: 'pdf_stream' | 'pypdf' | 'pymupdf' | 'ocr_tesseract' | 'plain_text' | 'image_metadata';
}

export interface AgentDocumentRecord {
  id: string;
  threadId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  extractionMethod: string;
  ocrUsed: boolean;
  pageCount: number;
  pages: AgentDocumentPage[];
  scanStatus: 'clean' | 'flagged' | 'quarantined';
  scanDetail: string;
  uploadedAt: string;
  isImage?: boolean;
}

export interface AgentEvidenceItem {
  id: string;
  threadId: string;
  documentId: string | null;
  sourceName: string;
  sourceUrl: string;
  documentTitle: string;
  pageNumber: number | null;
  clauseRef: string;
  quoteText: string;
  highlightedSpan: string;
  verificationStatus: VerificationStatus;
  confidence: number;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AgentEligibilityCheck {
  id: string;
  criterionCode: string;
  criterionTitle: string;
  requiredValue: string;
  companyValue: string;
  status: EligibilityStatus;
  clauseRef: string;
  evidenceId: string | null;
  explanation: string;
  remediationHint: string;
}

export interface AgentProbabilityAssessment {
  eligibilityScore: number;
  eligibilityStatus: 'ELIGIBLE' | 'CONDITIONALLY_ELIGIBLE' | 'INELIGIBLE' | 'INSUFFICIENT_DATA';
  recommendationBand?:
    | 'Strong potential fit'
    | 'Potential fit — verification required'
    | 'High eligibility risk'
    | 'Not recommended based on identified mandatory requirements';
  bidReadinessScore: number;
  readinessBreakdown: {
    documentCompleteness: number;
    financialCapacity: number;
    technicalQualification: number;
    complianceAndCertifications: number;
    timelinePreparedness: number;
  };
  winningProbability: number | null;
  winningProbabilityStatus: 'ESTIMATED' | 'INSUFFICIENT_HISTORICAL_DATA';
  winningProbabilityNote: string;
  sampleSize: number;
  modelMethod: string;
  updatedAt: string;
}

export interface AgentRiskItem {
  id: string;
  title: string;
  category: 'eligibility' | 'documentation' | 'financial' | 'deadline' | 'legal' | 'execution';
  severity: RiskSeverity;
  likelihood: 'high' | 'medium' | 'low';
  impact: string;
  evidenceId: string | null;
  pageNumber?: number | null;
  clauseRef?: string;
  mitigation: string;
}

export interface AgentSolutionOption {
  id: string;
  title: string;
  strategyType:
    | 'direct_bid'
    | 'jv_consortium'
    | 'msme_exemption'
    | 'clarification_corrigendum'
    | 'certification_upgrade'
    | 'subcontractor_supply'
    | 'alternative_tender';
  summary: string;
  feasibilityScore: number;
  costImpact: string;
  timelineDays: number;
  eligibilityImpact: string;
  pros: string[];
  cons: string[];
  requirements: string[];
  isSelected: boolean;
}

export interface AgentTaskItem {
  id: string;
  solutionId: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  dependencyTaskId: string | null;
  requiredDocument: string | null;
  status: TaskStatus;
  completedAt: string | null;
}

export interface AgentPendingClarification {
  field: string;
  questionEn: string;
  questionHinglish: string;
  inputType: 'number' | 'text' | 'boolean' | 'select';
  options?: string[];
  placeholder?: string;
}

export interface AgentApprovalRequest {
  id: string;
  actionType: 'external_portal_submission' | 'official_clarification_letter';
  title: string;
  description: string;
  status: 'pending' | 'approved' | 'declined';
  requestedAt: string;
  decidedAt?: string | null;
}

export interface AgentMessage {
  id: string;
  threadId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  language: AgentLanguage;
  agentMode?: AgentMode;
  executionStatus?: 'completed' | 'partial' | 'interrupted';
  feedback?: MessageFeedbackRating | null;
  stepEvents: Array<{ nodeName: string; message: string; status: string }>;
  citations: Array<{ evidenceId: string; label: string; quote: string; url?: string; verificationStatus: VerificationStatus }>;
  followUpPrompts: string[];
  createdAt: string;
}

export interface AgentInvestigationSummary {
  threadId: string;
  companyId: string;
  title: string;
  problemStatement: string;
  language: AgentLanguage;
  domain: string;
  intent: string;
  agentMode: AgentMode;
  pinned: boolean;
  archived: boolean;
  shareStatus: 'private' | 'shared';
  preview?: string;
  matchSnippet?: string | null;
  tenderId: string | null;
  tenderExternalId: string | null;
  status: 'active' | 'needs_clarification' | 'completed' | 'awaiting_approval';
  activeStep: string;
  confidence: number;
  eligibilityStatus: string;
  bidReadinessScore: number;
  updatedAt: string;
  createdAt: string;
}

export interface AgentShareStatus {
  isShared: boolean;
  permissions: 'read_only';
  includeDocuments: boolean;
  expiresAt: string | null;
  createdAt: string | null;
  revokedAt: string | null;
}

export interface SharedConversationPayload {
  title: string;
  agentMode: AgentMode;
  language: AgentLanguage;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  executiveSummary: string;
  eligibilityStatus: string;
  bidReadinessScore: number;
  winningProbabilityNote: string;
  messages: Array<{
    id: string;
    role: 'user' | 'assistant' | 'system';
    content: string;
    agentMode?: AgentMode;
    citations: Array<{ label: string; quote: string; verificationStatus: VerificationStatus }>;
    createdAt: string;
  }>;
  evidence: Array<{
    sourceName: string;
    sourceUrl: string;
    documentTitle: string;
    pageNumber: number | null;
    clauseRef: string;
    quoteText: string;
    verificationStatus: VerificationStatus;
  }>;
  documents?: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    pageCount: number;
    uploadedAt: string;
  }>;
  disclaimer: string;
}

export interface AgentFullReport {
  investigation: AgentInvestigationSummary;
  companyProfile: AgentCompanyProfile;
  pendingClarification: AgentPendingClarification | null;
  approvalRequest: AgentApprovalRequest | null;
  executiveSummary: string;
  matchedTenders: Array<{
    id: string;
    externalId: string;
    title: string;
    authority: string;
    state: string;
    closingAt: string;
    estimatedValueCr: number;
    fitScore: number;
    fitReason: string;
    officialUrl: string;
  }>;
  messages: AgentMessage[];
  documents: AgentDocumentRecord[];
  evidence: AgentEvidenceItem[];
  eligibilityChecks: AgentEligibilityCheck[];
  probability: AgentProbabilityAssessment;
  risks: AgentRiskItem[];
  solutions: AgentSolutionOption[];
  tasks: AgentTaskItem[];
  events: AgentWorkflowEvent[];
  disclaimer: string;
}
