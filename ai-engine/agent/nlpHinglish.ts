import type { AgentCompanyProfile, AgentLanguage } from '../../shared/types/agent.ts';

const HINGLISH_MARKERS = new Set([
  'kya',
  'meri',
  'mera',
  'hamari',
  'humari',
  'kar',
  'sakte',
  'sakta',
  'sakti',
  'hai',
  'hain',
  'nahi',
  'nahin',
  'kaise',
  'kitna',
  'kitni',
  'chahiye',
  'batao',
  'bataiye',
  'samjhao',
  'mil',
  'milega',
  'kaun',
  'kaunse',
  'kaunsa',
  'kaunsi',
  'agar',
  'lekin',
  'par',
  'liye',
  'bina',
  'reject',
  'gaya',
  'diya',
  'karna',
  'bana',
  'lagta',
  'kam',
  'zyada',
  'paisa',
  'saal',
  'kagaz',
  'upay',
  'madad',
  'karen',
  'mein',
  'ko',
  'ke',
  'ki',
  'wala',
  'wali',
  'bhejo',
  'dikhao',
]);

const HINGLISH_PHRASE_MAP: Array<[string, string]> = [
  ['qualify kar sakte hai', 'qualify for tender'],
  ['qualify karegi', 'qualify for tender'],
  ['qualify kar payenge', 'qualify for tender'],
  ['kya lagta hai', 'what is the assessment'],
  ['document missing', 'missing documents'],
  ['kaunse document', 'which documents'],
  ['kaun se document', 'which documents'],
  ['kaunse kagaz', 'which documents'],
  ['turnover kam hai', 'turnover is below requirement'],
  ['turnover kitna chahiye', 'minimum turnover required'],
  ['reject ho sakta hai', 'risk of rejection'],
  ['reject kyon', 'why rejected'],
  ['jv bana sakte', 'form joint venture'],
  ['consortium bana', 'form consortium'],
  ['jeetne ka chance', 'winning probability'],
  ['winning chance', 'winning probability'],
  ['tender dhundo', 'find tenders'],
  ['tender chahiye', 'find tenders'],
  ['upload kar diya', 'uploaded document'],
  ['dobara check karo', 'reassess eligibility'],
  ['kya karna chahiye', 'what should we do create action plan'],
];

export interface NlpAnalysisResult {
  language: AgentLanguage;
  normalizedQuery: string;
  intent: string;
  extractedProfileHints: Partial<AgentCompanyProfile>;
}

export function detectLanguage(text: string): AgentLanguage {
  const tokens = text.toLowerCase().match(/[a-z]+/g) || [];
  let hits = 0;
  for (const tok of tokens) {
    if (HINGLISH_MARKERS.has(tok)) hits += 1;
  }
  if (hits >= 2) return 'hinglish';
  if (hits === 1 && /\b(kya|mera|meri|chahiye|batao|karna|karegi|sakte)\b/i.test(text)) {
    return 'hinglish';
  }
  return 'en';
}

export function analyzeNaturalQuery(text: string): NlpAnalysisResult {
  const lower = text.toLowerCase().trim();
  const language = detectLanguage(text);

  let normalized = lower;
  for (const [src, dst] of HINGLISH_PHRASE_MAP) {
    normalized = normalized.replaceAll(src, dst);
  }

  let intent = 'general_problem_solving';
  if (/\b(find|suitable|search|discover|match)\b.*\btenders?\b|\bbusiness ke liye tender\b/.test(normalized)) {
    intent = 'tender_discovery';
  } else if (/\b(reassess|re-?check|re-?run|updated|uploaded|dobara)\b/.test(normalized)) {
    intent = 'reassessment';
  } else if (/\b(alternative|solution|solve|jv|joint venture|consortium|shortfall|below|gap|workaround|without)\b/.test(normalized)) {
    intent = 'gap_resolution';
  } else if (/\b(reject|rejection|risk|disqualif|penalty)\b/.test(normalized)) {
    intent = 'rejection_risk_analysis';
  } else if (/\b(winning probability|win probability|win chance|chance of winning|probability)\b/.test(normalized)) {
    intent = 'probability_analysis';
  } else if (/\b(missing|which documents|checklist|action plan|steps|prepare)\b/.test(normalized)) {
    intent = 'document_readiness_plan';
  } else if (/\b(qualify|eligible|eligibility|bid readiness|status)\b/.test(normalized)) {
    intent = 'eligibility_assessment';
  }

  const hints: Partial<AgentCompanyProfile> = {};

  const turnoverMatch = lower.match(
    /(?:turnover|t\.?o\.?)\s*(?:is|of|hai|=|:|around|approx)?\s*(?:inr|rs\.?|₹)?\s*([\d]+(?:\.\d+)?)\s*(cr|crore|crores|lakh|lakhs)?/
  );
  if (turnoverMatch) {
    let val = Number(turnoverMatch[1]);
    const unit = (turnoverMatch[2] || 'cr').toLowerCase();
    if (unit.startsWith('lakh')) val = Number((val / 100).toFixed(2));
    if (Number.isFinite(val)) hints.turnoverCr = val;
  }

  const expMatch = lower.match(/([\d]+(?:\.\d+)?)\s*(?:years?|yrs?|saal)\s*(?:of\s*)?(?:experience|exp)?/);
  if (expMatch) {
    const val = Number(expMatch[1]);
    if (Number.isFinite(val)) hints.yearsExperience = val;
  }

  const certs: string[] = [];
  if (/iso\s*9001/i.test(text)) certs.push('ISO 9001');
  if (/iso\s*45001/i.test(text)) certs.push('ISO 45001');
  if (/rdso/i.test(text)) certs.push('RDSO Approved');
  if (/bis\s*cert|bis\s*licen|isi\s*mark/i.test(text)) certs.push('BIS Certified');
  if (certs.length > 0) hints.certifications = certs;

  if (/\b(msme|udyam|mse)\b/i.test(text)) {
    hints.isMsme = true;
  }
  if (/\bgst\b/i.test(text) && !/\bno gst|without gst|gst nahi\b/i.test(text)) {
    hints.gstRegistered = true;
  }

  return {
    language,
    normalizedQuery: normalized,
    intent,
    extractedProfileHints: hints,
  };
}
