export type WorkspaceMode = 'quick' | 'chat' | 'research' | 'planning' | 'agent';

export interface ModeOption {
  id: WorkspaceMode;
  label: string;
  emoji: string;
  description: string;
}

export const WORKSPACE_MODES: ModeOption[] = [
  { id: 'quick', label: 'Quick', emoji: '⚡', description: 'Short, fast answers' },
  { id: 'chat', label: 'Chat', emoji: '💬', description: 'Conversation & follow-ups' },
  { id: 'research', label: 'Research', emoji: '🔍', description: 'Find & compare tenders' },
  { id: 'planning', label: 'Planning', emoji: '🗺️', description: 'End-to-end bid plan' },
  { id: 'agent', label: 'Agent', emoji: '🤖', description: 'Execute approved plan' },
];

export type EligibilityStatus = 'meets' | 'does_not_meet' | 'unknown';
export type RiskSeverity = 'high' | 'medium' | 'low';

export interface SampleTenderEligibility {
  id: string;
  rule: string;
  required: string;
  status: EligibilityStatus;
  pageRef: string;
  note: string;
}

export interface SampleTenderDocument {
  id: string;
  name: string;
  type: 'PDF' | 'DOCX' | 'XLSX';
  required: boolean;
  owner: string;
  status: 'ready' | 'pending' | 'missing';
  pageRef?: string;
}

export interface SampleTenderTimelineItem {
  id: string;
  milestone: string;
  dateOffsetDays: number; // relative to today
  owner: string;
  done: boolean;
}

export interface SampleTenderRisk {
  id: string;
  title: string;
  severity: RiskSeverity;
  clause: string;
  pageRef: string;
  action: string;
}

export interface SampleTender {
  id: string;
  isSample: true;
  externalId: string;
  title: string;
  department: string;
  authority: string;
  state: string;
  category: string;
  estimatedValueInr: number; // in INR
  emdInr: number;
  tenderFeeInr: number;
  closingInDays: number; // relative to today for live demo freshness
  publishedDaysAgo: number;
  sourcePortal: string;
  sourceLink: string;
  lastUpdated: string;
  summary: string;
  scopeBullets: string[];
  eligibility: SampleTenderEligibility[];
  documents: SampleTenderDocument[];
  timeline: SampleTenderTimelineItem[];
  risks: SampleTenderRisk[];
}

export interface SampleProject {
  id: string;
  isSample: true;
  name: string;
  description: string;
  tenderIds: string[];
  chatIds: string[];
  fileIds: string[];
  checklist: Array<{ id: string; label: string; done: boolean }>;
  updatedAt: string;
}

export interface SampleLibraryFile {
  id: string;
  isSample: true;
  name: string;
  kind: 'uploaded' | 'generated';
  format: 'PDF' | 'DOCX' | 'CSV' | 'MD';
  sizeKb: number;
  tenderId?: string;
  pages?: number;
  uploadedAt: string;
  previewText: string;
}

export interface SampleChatRecord {
  id: string;
  isSample: true;
  title: string;
  mode: WorkspaceMode;
  pinned: boolean;
  tenderId?: string;
  messageCount: number;
  lastMessage: string;
  updatedAt: string;
}

export interface SampleCompanyProfile {
  companyName: string;
  annualTurnoverCr: string;
  yearsExperience: string;
  certificates: string[];
  locations: string[];
  language: 'English' | 'Hinglish' | 'Hindi';
}

export function formatIsoDateOffset(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString().slice(0, 10);
}

export function formatInrShort(amount: number): string {
  if (amount >= 1e7) return `₹${(amount / 1e7).toFixed(2).replace(/\.00$/, '')} Cr`;
  if (amount >= 1e5) return `₹${(amount / 1e5).toFixed(2).replace(/\.00$/, '')} L`;
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function getValueBucket(amount: number): string {
  if (amount < 1e7) return 'Under ₹1 Cr';
  if (amount < 10e7) return '₹1–10 Cr';
  if (amount < 50e7) return '₹10–50 Cr';
  return '₹50 Cr+';
}

export const SAMPLE_TENDERS: SampleTender[] = [
  {
    id: 'smp-mh-health-01',
    isSample: true,
    externalId: 'SAMPLE-MH-HLTH-2026-101',
    title: 'Hospital Cloud EHR & OPD Queue Management System',
    department: 'Health & Family Welfare',
    authority: 'State Digital Health Mission (Sample)',
    state: 'Maharashtra',
    category: 'IT & Software',
    estimatedValueInr: 4_80_00_000,
    emdInr: 9_60_000,
    tenderFeeInr: 15_000,
    closingInDays: 4,
    publishedDaysAgo: 18,
    sourcePortal: 'GeM Portal (Sample Link)',
    sourceLink: 'https://gem.gov.in',
    lastUpdated: 'Today, 09:30 IST (SAMPLE)',
    summary:
      'Design, deployment, and 3-year operations of a cloud-hosted Electronic Health Record and patient token queue platform across 24 district hospitals.',
    scopeBullets: [
      'ABDM-compliant patient identity and longitudinal EHR module.',
      'Multilingual (English/Marathi/Hindi) kiosk & SMS OPD queue workflows.',
      '24x7 helpdesk with 99.5% uptime SLA and quarterly security audits.',
    ],
    eligibility: [
      {
        id: 'e1',
        rule: 'Minimum Average Annual Turnover (last 3 FY)',
        required: '₹3.00 Cr',
        status: 'meets',
        pageRef: 'Page 11, Clause 4.2',
        note: 'Compare against audited balance sheet in Settings → Company Profile.',
      },
      {
        id: 'e2',
        rule: 'Prior Healthcare Software Deployment',
        required: 'At least 2 government hospitals',
        status: 'unknown',
        pageRef: 'Page 12, Clause 4.5',
        note: 'Needs completion certificate uploaded to Library.',
      },
      {
        id: 'e3',
        rule: 'Security Certification',
        required: 'ISO 27001 & CERT-In empaneled audit',
        status: 'does_not_meet',
        pageRef: 'Page 14, Clause 4.9',
        note: 'Add CERT-In audit partner letter before bidding.',
      },
    ],
    documents: [
      { id: 'd1', name: 'Sample Tender RFP Document.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–42' },
      { id: 'd2', name: 'Audited Financial Statements (3 FY)', type: 'PDF', required: true, owner: 'Finance', status: 'pending' },
      { id: 'd3', name: 'EMD Payment Receipt / MSME Exemption', type: 'PDF', required: true, owner: 'Finance', status: 'pending', pageRef: 'Page 7' },
      { id: 'd4', name: 'Technical Solution Architecture Note', type: 'DOCX', required: true, owner: 'Tech Lead', status: 'missing', pageRef: 'Page 19' },
    ],
    timeline: [
      { id: 't1', milestone: 'RFP Published', dateOffsetDays: -18, owner: 'Authority', done: true },
      { id: 't2', milestone: 'Internal Go / No-Go Review', dateOffsetDays: 0, owner: 'Bid Lead', done: false },
      { id: 't3', milestone: 'Pre-Bid Queries & Audit Letter', dateOffsetDays: 1, owner: 'Tech Lead', done: false },
      { id: 't4', milestone: 'Final Technical & BOQ Upload', dateOffsetDays: 3, owner: 'Finance', done: false },
      { id: 't5', milestone: 'Bid Closing Deadline', dateOffsetDays: 4, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'Tight 4-day closing window', severity: 'high', clause: 'Section 1, Schedule', pageRef: 'Page 3', action: 'Confirm all certificates exist today before committing EMD.' },
      { id: 'r2', title: 'Uncapped uptime SLA penalty clause', severity: 'high', clause: 'Clause 18.4', pageRef: 'Page 31', action: 'Raise pre-bid clarification requesting a 10% monthly cap.' },
      { id: 'r3', title: 'Local data residency requirement', severity: 'medium', clause: 'Clause 12.2', pageRef: 'Page 24', action: 'Budget MeitY-empaneled Indian cloud region hosting.' },
    ],
  },
  {
    id: 'smp-ka-it-02',
    isSample: true,
    externalId: 'SAMPLE-KA-IT-2026-204',
    title: 'AI Grievance Redressal Portal & Voice Bot Maintenance',
    department: 'IT & Electronics',
    authority: 'Directorate of e-Governance (Sample)',
    state: 'Karnataka',
    category: 'IT & Software',
    estimatedValueInr: 1_85_00_000,
    emdInr: 3_70_000,
    tenderFeeInr: 5_000,
    closingInDays: 6,
    publishedDaysAgo: 12,
    sourcePortal: 'eProcurement Karnataka (Sample Link)',
    sourceLink: 'https://eproc.karnataka.gov.in',
    lastUpdated: 'Today, 08:15 IST (SAMPLE)',
    summary:
      'Support, accuracy tuning, and Kannada/English voice-to-text upgrade for the state citizen grievance helpline portal.',
    scopeBullets: [
      'Upgrade ticketing classifier with transparent human review queues.',
      'Integrate WhatsApp & toll-free IVR status notifications.',
      'Monthly SLA reporting and role-based audit logs.',
    ],
    eligibility: [
      { id: 'e1', rule: 'Minimum Average Annual Turnover', required: '₹1.20 Cr', status: 'meets', pageRef: 'Page 8, Clause 3.1', note: 'Matches typical SME software vendor threshold.' },
      { id: 'e2', rule: 'NLP / Chatbot Implementation', required: '1 project ≥ ₹50 L', status: 'unknown', pageRef: 'Page 9, Clause 3.4', note: 'Attach PO + completion certificate.' },
    ],
    documents: [
      { id: 'd1', name: 'Sample Corrigendum & RFP.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–28' },
      { id: 'd2', name: 'GST & PAN Verification Pack', type: 'PDF', required: true, owner: 'Finance', status: 'ready' },
      { id: 'd3', name: 'Price Bid Sheet (BOQ)', type: 'XLSX', required: true, owner: 'Finance', status: 'pending', pageRef: 'Page 22' },
    ],
    timeline: [
      { id: 't1', milestone: 'Corrigendum Issued', dateOffsetDays: -3, owner: 'Authority', done: true },
      { id: 't2', milestone: 'Draft Technical Proposal', dateOffsetDays: 2, owner: 'Tech Lead', done: false },
      { id: 't3', milestone: 'Final Bid Closing', dateOffsetDays: 6, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'Language accuracy SLA metric undefined', severity: 'medium', clause: 'Clause 9.3', pageRef: 'Page 17', action: 'Ask for benchmark dataset & evaluation method.' },
      { id: 'r2', title: 'Strict 30-day warranty retention', severity: 'low', clause: 'Clause 14.1', pageRef: 'Page 21', action: 'Factor working capital buffer in Cost Sheet.' },
    ],
  },
  {
    id: 'smp-dl-smart-03',
    isSample: true,
    externalId: 'SAMPLE-DL-SC-2026-309',
    title: 'Smart Streetlight IoT Telemetry & Energy Dashboard',
    department: 'Smart Cities & Urban',
    authority: 'New Delhi Municipal Smart Cell (Sample)',
    state: 'Delhi',
    category: 'IoT & Infrastructure',
    estimatedValueInr: 14_50_00_000,
    emdInr: 29_00_000,
    tenderFeeInr: 25_000,
    closingInDays: 14,
    publishedDaysAgo: 9,
    sourcePortal: 'CPPP eProcure (Sample Link)',
    sourceLink: 'https://eprocure.gov.in',
    lastUpdated: 'Yesterday, 18:40 IST (SAMPLE)',
    summary:
      'Central command dashboard, feeder pillar telemetry gateways, and automated outage ticketing for 18,000 LED streetlights.',
    scopeBullets: [
      'Real-time energy metering alerts and automatic dimming schedules.',
      'Mobile app for field maintenance technicians with geo-tagged photos.',
      '5-year preventive maintenance SLA.',
    ],
    eligibility: [
      { id: 'e1', rule: 'Minimum Annual Turnover', required: '₹8.00 Cr', status: 'does_not_meet', pageRef: 'Page 15, Clause 5.1', note: 'Requires consortium partner or larger entity.' },
      { id: 'e2', rule: 'Smart City / IoT Experience', required: '5,000+ connected nodes', status: 'unknown', pageRef: 'Page 16, Clause 5.3', note: 'Verify client reference letters.' },
    ],
    documents: [
      { id: 'd1', name: 'Smart Streetlight RFP.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–64' },
      { id: 'd2', name: 'Joint Venture / Consortium Agreement', type: 'DOCX', required: true, owner: 'Legal', status: 'missing', pageRef: 'Page 18' },
    ],
    timeline: [
      { id: 't1', milestone: 'Site Survey', dateOffsetDays: 5, owner: 'Field Team', done: false },
      { id: 't2', milestone: 'Technical Bid Freeze', dateOffsetDays: 11, owner: 'Bid Lead', done: false },
      { id: 't3', milestone: 'Bid Closing Date', dateOffsetDays: 14, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'High EMD capital lock-in (₹29 L)', severity: 'high', clause: 'Section 2', pageRef: 'Page 5', action: 'Confirm Bank Guarantee limit or consortium share.' },
      { id: 'r2', title: 'Hardware warranty transfers to vendor', severity: 'medium', clause: 'Clause 21.6', pageRef: 'Page 38', action: 'Obtain back-to-back OEM warranty letters.' },
    ],
  },
  {
    id: 'smp-tn-rail-04',
    isSample: true,
    externalId: 'SAMPLE-TN-RLY-2026-412',
    title: 'Depot Inventory Barcode & Predictive Maintenance App',
    department: 'Railways & Transport',
    authority: 'Regional Rail Workshop Division (Sample)',
    state: 'Tamil Nadu',
    category: 'IT & Software',
    estimatedValueInr: 78_00_000,
    emdInr: 1_56_000,
    tenderFeeInr: 2_500,
    closingInDays: 5,
    publishedDaysAgo: 15,
    sourcePortal: 'IREPS (Sample Link)',
    sourceLink: 'https://www.ireps.gov.in',
    lastUpdated: 'Today, 07:05 IST (SAMPLE)',
    summary:
      'Handheld scanner web/mobile software for spare parts tracking across 3 maintenance depots with SAP export connectors.',
    scopeBullets: [
      'Offline-first barcode/QR scanning with conflict sync.',
      'Low-stock reorder threshold alerts and audit trail.',
      'On-premise installation on Linux servers.',
    ],
    eligibility: [
      { id: 'e1', rule: 'MSME / Startup Relaxation', required: 'Turnover relaxed for DPIIT startups', status: 'meets', pageRef: 'Page 6, Clause 2.8', note: 'Verify DPIIT certificate validity.' },
      { id: 'e2', rule: 'ISO 9001:2015 Certificate', required: 'Valid on closing date', status: 'meets', pageRef: 'Page 9, Clause 3.2', note: 'Upload current certificate PDF.' },
    ],
    documents: [
      { id: 'd1', name: 'Depot App Technical Spec.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–22' },
      { id: 'd2', name: 'MSME / DPIIT Certificate', type: 'PDF', required: false, owner: 'Admin', status: 'ready' },
    ],
    timeline: [
      { id: 't1', milestone: 'Demo Prototype Check', dateOffsetDays: 2, owner: 'Tech Lead', done: false },
      { id: 't2', milestone: 'Final Bid Closing', dateOffsetDays: 5, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'On-premise Linux deployment dependency', severity: 'low', clause: 'Clause 7.4', pageRef: 'Page 14', action: 'Prepare Docker offline bundle checklist.' },
    ],
  },
  {
    id: 'smp-gj-enr-05',
    isSample: true,
    externalId: 'SAMPLE-GJ-PWR-2026-518',
    title: 'Solar Rooftop Net-Metering Inspection Platform',
    department: 'Energy & Power',
    authority: 'State Renewable Energy Agency (Sample)',
    state: 'Gujarat',
    category: 'Energy & Analytics',
    estimatedValueInr: 7_20_00_000,
    emdInr: 14_40_000,
    tenderFeeInr: 10_000,
    closingInDays: 21,
    publishedDaysAgo: 7,
    sourcePortal: 'nProcure Gujarat (Sample Link)',
    sourceLink: 'https://www.nprocure.com',
    lastUpdated: 'Yesterday, 14:20 IST (SAMPLE)',
    summary:
      'GIS-enabled inspection tracking, installer compliance checklist, and subsidy disbursement workflow portal.',
    scopeBullets: [
      'Geo-fenced photo verification for field engineers.',
      'Automated subsidy calculation audit trail.',
      'Public dashboard for installation totals.',
    ],
    eligibility: [
      { id: 'e1', rule: 'Minimum Average Annual Turnover', required: '₹4.00 Cr', status: 'unknown', pageRef: 'Page 10, Clause 4.1', note: 'Update Company Profile turnover to evaluate.' },
      { id: 'e2', rule: 'GIS Web Application Experience', required: '1 state-level portal', status: 'meets', pageRef: 'Page 11, Clause 4.3', note: 'Reference link required in technical cover.' },
    ],
    documents: [
      { id: 'd1', name: 'Solar Portal RFP Notice.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–36' },
      { id: 'd2', name: 'Field App Mockups', type: 'DOCX', required: false, owner: 'Design', status: 'pending' },
    ],
    timeline: [
      { id: 't1', milestone: 'Pre-Bid Meeting', dateOffsetDays: 7, owner: 'Bid Lead', done: false },
      { id: 't2', milestone: 'Bid Closing Date', dateOffsetDays: 21, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'Payment linked to state subsidy cycle', severity: 'medium', clause: 'Clause 16.2', pageRef: 'Page 29', action: 'Confirm milestone-based invoicing schedule.' },
    ],
  },
  {
    id: 'smp-up-edu-06',
    isSample: true,
    externalId: 'SAMPLE-UP-EDU-2026-625',
    title: 'District School Digital Attendance & Mid-Day Meal Tracker',
    department: 'Education',
    authority: 'State School Education Board (Sample)',
    state: 'Uttar Pradesh',
    category: 'IT & Software',
    estimatedValueInr: 62_00_00_000,
    emdInr: 1_24_00_000,
    tenderFeeInr: 50_000,
    closingInDays: 28,
    publishedDaysAgo: 4,
    sourcePortal: 'UP eTender (Sample Link)',
    sourceLink: 'https://etender.up.nic.in',
    lastUpdated: 'Yesterday, 11:00 IST (SAMPLE)',
    summary:
      'Statewide tablet attendance and meal distribution reporting suite covering 12,000 primary schools with offline sync.',
    scopeBullets: [
      'Low-bandwidth sync for rural blocks.',
      'Automated anomaly alerts for headmasters and district officers.',
      'Training manuals in Hindi and English.',
    ],
    eligibility: [
      { id: 'e1', rule: 'Minimum Average Annual Turnover', required: '₹25.00 Cr', status: 'does_not_meet', pageRef: 'Page 14, Clause 6.1', note: 'Requires Tier-1 SI lead bidder.' },
      { id: 'e2', rule: 'CMMI Level 3 or Higher', required: 'Valid certificate', status: 'unknown', pageRef: 'Page 15, Clause 6.4', note: 'Upload certification or partner MoU.' },
    ],
    documents: [
      { id: 'd1', name: 'State Education RFP v1.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–78' },
    ],
    timeline: [
      { id: 't1', milestone: 'Partner Outreach', dateOffsetDays: 5, owner: 'Strategy', done: false },
      { id: 't2', milestone: 'Bid Closing Date', dateOffsetDays: 28, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'Large-scale rural support logistics', severity: 'high', clause: 'Clause 19.1', pageRef: 'Page 52', action: 'Evaluate district field engineer partner costs.' },
    ],
  },
  {
    id: 'smp-mh-hwy-07',
    isSample: true,
    externalId: 'SAMPLE-MH-HWY-2026-731',
    title: 'Highway Toll Plaza ANPR & Incident Alert Analytics',
    department: 'Highways & Roads',
    authority: 'State Road Development Corp (Sample)',
    state: 'Maharashtra',
    category: 'IoT & Infrastructure',
    estimatedValueInr: 22_00_00_000,
    emdInr: 44_00_000,
    tenderFeeInr: 20_000,
    closingInDays: 10,
    publishedDaysAgo: 11,
    sourcePortal: 'MahaTenders (Sample Link)',
    sourceLink: 'https://mahatenders.gov.in',
    lastUpdated: 'Today, 06:45 IST (SAMPLE)',
    summary:
      'Analytics software integrating existing toll camera streams for vehicle classification, congestion alerts, and incident logs.',
    scopeBullets: [
      'REST API integration with existing FASTag clearing feeds.',
      'Real-time control room dashboard with CSV/PDF export.',
      '2-year operations and model drift monitoring.',
    ],
    eligibility: [
      { id: 'e1', rule: 'Minimum Annual Turnover', required: '₹10.00 Cr', status: 'unknown', pageRef: 'Page 12, Clause 4.1', note: 'Verify latest audited FY figures.' },
    ],
    documents: [
      { id: 'd1', name: 'ANPR Analytics Scope.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–48' },
    ],
    timeline: [
      { id: 't1', milestone: 'Technical Clarification', dateOffsetDays: 4, owner: 'Tech Lead', done: false },
      { id: 't2', milestone: 'Bid Closing Date', dateOffsetDays: 10, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'Legacy camera stream compatibility', severity: 'medium', clause: 'Clause 8.2', pageRef: 'Page 19', action: 'Confirm RTSP codec specs before pricing compute.' },
    ],
  },
  {
    id: 'smp-ka-def-08',
    isSample: true,
    externalId: 'SAMPLE-KA-DEF-2026-842',
    title: 'Quality Assurance Document Vault & Audit Workflow',
    department: 'Defence & PSU',
    authority: 'Aerospace Component PSU (Sample)',
    state: 'Karnataka',
    category: 'IT & Software',
    estimatedValueInr: 95_00_000,
    emdInr: 1_90_000,
    tenderFeeInr: 3_000,
    closingInDays: 18,
    publishedDaysAgo: 6,
    sourcePortal: 'GeM Portal (Sample Link)',
    sourceLink: 'https://gem.gov.in',
    lastUpdated: 'Today, 09:00 IST (SAMPLE)',
    summary:
      'Air-gapped document approval workflow, version tracking, and digital signature audit log for QA inspection records.',
    scopeBullets: [
      'Role-based approval routing with immutable audit entries.',
      'Full-text search across uploaded PDF inspection reports.',
      'On-premise backup and role handover training.',
    ],
    eligibility: [
      { id: 'e1', rule: 'Minimum Annual Turnover', required: '₹60 L', status: 'meets', pageRef: 'Page 7, Clause 3.1', note: 'Suitable for boutique Indian IT firms.' },
      { id: 'e2', rule: 'Security Clearance / NDA', required: 'Signed Annexure-B', status: 'meets', pageRef: 'Page 10, Clause 3.5', note: 'Keep signed PDF ready before bid upload.' },
    ],
    documents: [
      { id: 'd1', name: 'QA Vault RFP.pdf', type: 'PDF', required: true, owner: 'Procurement Team', status: 'ready', pageRef: 'pp. 1–25' },
      { id: 'd2', name: 'Annexure-B NDA Draft', type: 'DOCX', required: true, owner: 'Legal', status: 'ready', pageRef: 'Page 24' },
    ],
    timeline: [
      { id: 't1', milestone: 'Sign NDA & Review', dateOffsetDays: 6, owner: 'Legal', done: false },
      { id: 't2', milestone: 'Bid Closing Date', dateOffsetDays: 18, owner: 'Authority', done: false },
    ],
    risks: [
      { id: 'r1', title: 'Air-gapped environment restricts external APIs', severity: 'low', clause: 'Clause 10.1', pageRef: 'Page 15', action: 'Confirm offline search indexing library.' },
    ],
  },
];

export const INITIAL_SAMPLE_PROJECTS: SampleProject[] = [
  {
    id: 'prj-health-q1',
    isSample: true,
    name: 'Maharashtra Health EHR Bid',
    description: 'Shortlisted digital health cloud & hospital queue tenders closing this quarter.',
    tenderIds: ['smp-mh-health-01', 'smp-ka-it-02'],
    chatIds: ['cht-01', 'cht-02'],
    fileIds: ['lib-01', 'lib-03'],
    checklist: [
      { id: 'c1', label: 'Review eligibility clauses (pp. 11–14)', done: true },
      { id: 'c2', label: 'Confirm CERT-In audit partner letter', done: false },
      { id: 'c3', label: 'Collect 3 FY audited balance sheets', done: true },
      { id: 'c4', label: 'Finalize pre-bid SLA cap query', done: false },
    ],
    updatedAt: 'Today, 09:40 IST',
  },
  {
    id: 'prj-rail-msme',
    isSample: true,
    name: 'MSME Quick-Win IT Tenders',
    description: 'Under ₹1 Cr IT & PSU tenders compatible with startup/MSME exemptions.',
    tenderIds: ['smp-tn-rail-04', 'smp-ka-def-08'],
    chatIds: ['cht-03'],
    fileIds: ['lib-02'],
    checklist: [
      { id: 'c5', label: 'Verify DPIIT / Udyam renewal date', done: true },
      { id: 'c6', label: 'Prepare Annexure-B NDA draft', done: true },
      { id: 'c7', label: 'Estimate deployment & server hours', done: false },
    ],
    updatedAt: 'Yesterday, 17:10 IST',
  },
  {
    id: 'prj-smart-consortium',
    isSample: true,
    name: 'Smart City & Highway Consortium',
    description: 'Larger IoT analytics bids requiring OEM or Tier-1 system integrator partnerships.',
    tenderIds: ['smp-dl-smart-03', 'smp-mh-hwy-07'],
    chatIds: ['cht-04'],
    fileIds: ['lib-04'],
    checklist: [
      { id: 'c8', label: 'Shortlist joint-venture hardware partners', done: false },
      { id: 'c9', label: 'Check Bank Guarantee limit for ₹29 L EMD', done: false },
    ],
    updatedAt: '2 days ago',
  },
];

export const INITIAL_SAMPLE_FILES: SampleLibraryFile[] = [
  {
    id: 'lib-01',
    isSample: true,
    name: 'SAMPLE_MH_Health_EHR_RFP.pdf',
    kind: 'uploaded',
    format: 'PDF',
    sizeKb: 1840,
    tenderId: 'smp-mh-health-01',
    pages: 42,
    uploadedAt: 'Today, 08:50 IST',
    previewText:
      'SAMPLE NOTICE EXCERPT (Page 11, Clause 4.2)\n\nMinimum Average Annual Turnover: ₹3.00 Cr over last 3 financial years.\nEMD Amount: ₹9,60,000 (refundable / MSME exemption as applicable).\nNote: This is a SAMPLE preview document created for Phase 1 testing.',
  },
  {
    id: 'lib-02',
    isSample: true,
    name: 'SAMPLE_TN_Rail_Depot_Spec.pdf',
    kind: 'uploaded',
    format: 'PDF',
    sizeKb: 920,
    tenderId: 'smp-tn-rail-04',
    pages: 22,
    uploadedAt: 'Yesterday, 16:15 IST',
    previewText:
      'SAMPLE SPECIFICATION EXCERPT (Page 6, Clause 2.8)\n\nTurnover relaxed for DPIIT-recognized startups and MSME bidders subject to valid certificate upload.\nOffline barcode sync must buffer up to 10,000 scans.',
  },
  {
    id: 'lib-03',
    isSample: true,
    name: 'Draft_PreBid_Queries_MH_Health.md',
    kind: 'generated',
    format: 'MD',
    sizeKb: 18,
    tenderId: 'smp-mh-health-01',
    uploadedAt: 'Today, 09:20 IST',
    previewText:
      '# Draft Pre-Bid Queries (SAMPLE)\n\n1. **Clause 18.4 (Page 31):** Please clarify whether monthly uptime SLA penalties are capped at 10% of the quarterly billing.\n2. **Clause 12.2 (Page 24):** Please confirm MeitY-empaneled cloud tier requirements for disaster recovery.',
  },
  {
    id: 'lib-04',
    isSample: true,
    name: 'Consortium_Partner_Comparison.csv',
    kind: 'generated',
    format: 'CSV',
    sizeKb: 12,
    tenderId: 'smp-dl-smart-03',
    uploadedAt: '2 days ago',
    previewText:
      'Partner,Role,Turnover_Cr,ISO_27001,Status\nPartner Alpha (Sample),Hardware Lead,18.5,Yes,Shortlisted\nPartner Beta (Sample),Field O&M,9.2,Pending,In Review',
  },
  {
    id: 'lib-05',
    isSample: true,
    name: 'Company_Profile_Summary_Draft.docx',
    kind: 'generated',
    format: 'DOCX',
    sizeKb: 64,
    uploadedAt: '3 days ago',
    previewText:
      'SAMPLE DRAFT COVER LETTER\n\nTo: Evaluation Committee\nSubject: Expression of Interest & Technical Eligibility Summary\n\nPrepared locally as a SAMPLE document for Phase 1 review.',
  },
];

export const INITIAL_SAMPLE_CHATS: SampleChatRecord[] = [
  {
    id: 'cht-01',
    isSample: true,
    title: 'MH Health EHR closing date & EMD check',
    mode: 'quick',
    pinned: true,
    tenderId: 'smp-mh-health-01',
    messageCount: 4,
    lastMessage: 'Closing in 4 days; EMD is ₹9,60,000 (SAMPLE Page 7).',
    updatedAt: 'Today, 09:35 IST',
  },
  {
    id: 'cht-02',
    isSample: true,
    title: 'Pre-bid SLA penalty queries draft',
    mode: 'planning',
    pinned: true,
    tenderId: 'smp-mh-health-01',
    messageCount: 7,
    lastMessage: 'Drafted 2 pre-bid clarification questions for Clause 18.4.',
    updatedAt: 'Today, 09:18 IST',
  },
  {
    id: 'cht-03',
    isSample: true,
    title: 'MSME startup relaxation for TN Railways',
    mode: 'research',
    pinned: false,
    tenderId: 'smp-tn-rail-04',
    messageCount: 5,
    lastMessage: 'DPIIT startup relaxation noted on Page 6, Clause 2.8.',
    updatedAt: 'Yesterday, 16:40 IST',
  },
  {
    id: 'cht-04',
    isSample: true,
    title: 'Compare Smart Streetlight vs Highway ANPR',
    mode: 'agent',
    pinned: false,
    tenderId: 'smp-dl-smart-03',
    messageCount: 9,
    lastMessage: 'Side-by-side EMD and turnover comparison prepared (SAMPLE).',
    updatedAt: '2 days ago',
  },
];

export const DEFAULT_SAMPLE_COMPANY_PROFILE: SampleCompanyProfile = {
  companyName: 'ABC Technologies Pvt. Ltd. (Sample)',
  annualTurnoverCr: '3.8',
  yearsExperience: '6',
  certificates: ['ISO 9001:2015', 'MSME / Udyam', 'DPIIT Startup'],
  locations: ['Maharashtra', 'Karnataka', 'Tamil Nadu'],
  language: 'English',
};
