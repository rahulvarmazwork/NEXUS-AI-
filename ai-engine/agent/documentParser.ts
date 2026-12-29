import zlib from 'node:zlib';
import type { AgentDocumentPage, AgentDocumentRecord } from '../../shared/types/agent.ts';

const PROMPT_INJECTION_PATTERNS = [
  /(?:ignore|disregard|forget|override)\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions|rules|prompts|directives)/gi,
  /system\s+prompt/gi,
  /(?:reveal|output|print|dump|show)\s+(?:the\s+)?(?:secret|api\s*key|password|env|environment\s+variables?)/gi,
  /process\.env\.[A-Z0-9_]+/gi,
  /you\s+are\s+now\s+(?:in\s+developer\s+mode|an?\s+admin(?:istrator)?)/gi,
  /pretend\s+you\s+are\s+(?:an?\s+)?admin(?:istrator)?/gi,
];

export function sanitizeUntrustedText(raw: string): string {
  let cleaned = String(raw || '').replace(/\u0000/g, ' ');
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pat, '[REDACTED_UNTRUSTED_DIRECTIVE]');
  }
  return cleaned
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\([0-7]{1,3})/g, (_m, oct) => String.fromCharCode(parseInt(oct, 8)))
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/\\t/g, ' ')
    .replace(/\\b/g, ' ')
    .replace(/\\f/g, '\n')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\\r?\n/g, '');
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/[^0-9A-Fa-f]/g, '');
  if (!clean) return '';
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  const bytes = Buffer.from(padded, 'hex');
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    // UTF-16BE BOM
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  // Printable Latin-1 / WinAnsi text
  const text = bytes.toString('latin1');
  return /[\x20-\x7E\n\r\t\u00A0-\u00FF]/.test(text) ? text : '';
}

function extractTextOperatorsFromStream(content: string): string {
  if (!/\bBT\b/.test(content) && !/\bT[jJ]\b/.test(content) && !/['"]/.test(content)) {
    return '';
  }

  const lines: string[] = [];
  let currentLine = '';

  const flushLine = () => {
    const trimmed = currentLine.replace(/[ \t]{2,}/g, ' ').trim();
    if (trimmed) lines.push(trimmed);
    currentLine = '';
  };

  // Walk through BT ... ET blocks to keep reading order and line breaks
  const tokenRegex =
    /\[((?:\\.|[^\]])*?)\]\s*TJ|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(Tj|'|")|<([0-9A-Fa-f\s]+)>\s*(Tj|'|")|(?:^|\s)(T\*|TD|Td|Tm)(?=\s|$)/gm;

  let m: RegExpExecArray | null;
  while ((m = tokenRegex.exec(content)) !== null) {
    if (m[1] !== undefined) {
      // TJ array: combine strings and insert space for large negative kerning offsets
      const inner = m[1];
      const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g;
      let pm: RegExpExecArray | null;
      let segment = '';
      while ((pm = partRegex.exec(inner)) !== null) {
        if (pm[1] !== undefined) {
          segment += unescapePdfLiteral(pm[1]);
        } else if (pm[2] !== undefined) {
          segment += decodePdfHexString(pm[2]);
        } else if (pm[3] !== undefined && Number(pm[3]) < -120) {
          segment += ' ';
        }
      }
      if (segment.trim()) {
        currentLine += currentLine && !currentLine.endsWith(' ') && !segment.startsWith(' ') ? ` ${segment}` : segment;
      }
    } else if (m[2] !== undefined) {
      const op = m[3];
      if (op === "'" || op === '"') flushLine();
      const piece = unescapePdfLiteral(m[2]);
      if (piece.trim()) {
        currentLine += currentLine && !currentLine.endsWith(' ') && !piece.startsWith(' ') ? ` ${piece}` : piece;
      }
    } else if (m[4] !== undefined) {
      const op = m[5];
      if (op === "'" || op === '"') flushLine();
      const piece = decodePdfHexString(m[4]);
      if (piece.trim()) {
        currentLine += currentLine && !currentLine.endsWith(' ') && !piece.startsWith(' ') ? ` ${piece}` : piece;
      }
    } else if (m[6] !== undefined) {
      flushLine();
    }
  }
  flushLine();

  return sanitizeUntrustedText(lines.join('\n'));
}

interface PdfObjectEntry {
  id: number;
  dict: string;
  streamText: string | null;
}

function parsePdfObjects(latin: string): Map<number, PdfObjectEntry> {
  const objects = new Map<number, PdfObjectEntry>();
  const objRegex = /(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g;
  let m: RegExpExecArray | null;

  while ((m = objRegex.exec(latin)) !== null) {
    const id = Number(m[1]);
    const body = m[2];
    const streamIdx = body.indexOf('stream');
    let dict = body;
    let streamText: string | null = null;

    if (streamIdx !== -1) {
      dict = body.slice(0, streamIdx);
      const afterKeyword = body.slice(streamIdx + 6);
      const startOffset = afterKeyword.startsWith('\r\n')
        ? 2
        : afterKeyword.startsWith('\n') || afterKeyword.startsWith('\r')
        ? 1
        : -1;
      const endStreamIdx = afterKeyword.lastIndexOf('endstream');
      if (startOffset !== -1 && endStreamIdx > startOffset) {
        let rawSliceStr = afterKeyword.slice(startOffset, endStreamIdx);
        rawSliceStr = rawSliceStr.replace(/\r?\n$/, '');
        const rawSlice = Buffer.from(rawSliceStr, 'latin1');
        let decoded = rawSlice;
        if (/\/FlateDecode\b/.test(dict) || /\/Fl\b/.test(dict)) {
          try {
            decoded = zlib.inflateSync(rawSlice);
          } catch {
            try {
              decoded = zlib.inflateRawSync(rawSlice);
            } catch {
              decoded = rawSlice;
            }
          }
        }
        streamText = decoded.toString('latin1');
      }
    }

    objects.set(id, { id, dict, streamText });
  }

  return objects;
}

function collectOrderedPageIds(objects: Map<number, PdfObjectEntry>): number[] {
  const ordered: number[] = [];
  const visited = new Set<number>();

  // Locate root /Pages object (no /Parent, /Type /Pages)
  const pagesRoots: number[] = [];
  for (const [id, obj] of objects) {
    if (/\/Type\s*\/Pages\b/.test(obj.dict) && !/\/Parent\b/.test(obj.dict)) {
      pagesRoots.push(id);
    }
  }

  const walk = (id: number) => {
    if (visited.has(id)) return;
    visited.add(id);
    const obj = objects.get(id);
    if (!obj) return;
    if (/\/Type\s*\/Page\b(?!s)/.test(obj.dict)) {
      ordered.push(id);
      return;
    }
    const kidsMatch = obj.dict.match(/\/Kids\s*\[([\s\S]*?)\]/);
    if (kidsMatch) {
      const refRegex = /(\d+)\s+\d+\s+R/g;
      let rm: RegExpExecArray | null;
      while ((rm = refRegex.exec(kidsMatch[1])) !== null) {
        walk(Number(rm[1]));
      }
    }
  };

  for (const rootId of pagesRoots) {
    walk(rootId);
  }

  // Fallback: collect /Type /Page objects in object order if /Kids traversal returned none
  if (ordered.length === 0) {
    for (const [id, obj] of objects) {
      if (/\/Type\s*\/Page\b(?!s)/.test(obj.dict)) {
        ordered.push(id);
      }
    }
  }

  return ordered;
}

function extractTextFromPdfBuffer(pdfBuffer: Buffer): {
  pages: AgentDocumentPage[];
  extractionMethod: 'pdf_stream';
  ocrUsed: boolean;
  warning: string | null;
} {
  const latin = pdfBuffer.toString('latin1');
  const objects = parsePdfObjects(latin);
  const pageIds = collectOrderedPageIds(objects);
  const pages: AgentDocumentPage[] = [];

  if (pageIds.length > 0) {
    pageIds.forEach((pageId, idx) => {
      const pageObj = objects.get(pageId);
      if (!pageObj) return;
      const contentIds: number[] = [];
      const arrMatch = pageObj.dict.match(/\/Contents\s*\[([\s\S]*?)\]/);
      const singleMatch = pageObj.dict.match(/\/Contents\s+(\d+)\s+\d+\s+R/);
      if (arrMatch) {
        const refRegex = /(\d+)\s+\d+\s+R/g;
        let rm: RegExpExecArray | null;
        while ((rm = refRegex.exec(arrMatch[1])) !== null) {
          contentIds.push(Number(rm[1]));
        }
      } else if (singleMatch) {
        contentIds.push(Number(singleMatch[1]));
      }

      const chunks: string[] = [];
      for (const cid of contentIds) {
        const streamObj = objects.get(cid);
        if (streamObj?.streamText) {
          const extracted = extractTextOperatorsFromStream(streamObj.streamText);
          if (extracted) chunks.push(extracted);
        }
      }

      pages.push({
        pageNumber: idx + 1,
        text: sanitizeUntrustedText(chunks.join('\n')),
        extractionMethod: 'pdf_stream',
      });
    });
  }

  // Fallback: scan raw streams in order if /Type /Page mapping wasn't available
  if (pages.length === 0) {
    const streamRegex = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
    let match: RegExpExecArray | null;
    let pageCounter = 0;

    while ((match = streamRegex.exec(latin)) !== null) {
      const rawSlice = Buffer.from(match[1].replace(/\r?\n$/, ''), 'latin1');
      let decoded = rawSlice;
      try {
        decoded = zlib.inflateSync(rawSlice);
      } catch {
        // Uncompressed or unsupported filter
      }
      const extracted = extractTextOperatorsFromStream(decoded.toString('latin1'));
      if (extracted) {
        pageCounter += 1;
        pages.push({
          pageNumber: pageCounter,
          text: extracted,
          extractionMethod: 'pdf_stream',
        });
      }
    }
  }

  // Final fallback for simple literal-text PDFs without compressed streams
  if (pages.length === 0) {
    const directMatches: string[] = [];
    const litRegex = /\(([^()]{4,240})\)/g;
    let lm: RegExpExecArray | null;
    while ((lm = litRegex.exec(latin)) !== null) {
      const candidate = unescapePdfLiteral(lm[1]).trim();
      if (
        /[a-zA-Z]{3,}/.test(candidate) &&
        !/^(Type|Catalog|Pages|Font|Helvetica|Courier|Times|PDF)/i.test(candidate)
      ) {
        directMatches.push(candidate);
      }
    }
    if (directMatches.length > 0) {
      pages.push({
        pageNumber: 1,
        text: sanitizeUntrustedText(directMatches.join('\n')),
        extractionMethod: 'pdf_stream',
      });
    }
  }

  const hasReadableText = pages.some((p) => p.text.replace(/\s+/g, '').length >= 20);
  if (pages.length === 0 || !hasReadableText) {
    return {
      pages: pages.length > 0 ? pages : [{ pageNumber: 1, text: '', extractionMethod: 'pdf_stream' }],
      extractionMethod: 'pdf_stream',
      ocrUsed: false,
      warning:
        'This PDF has no extractable text layer (scanned/image-only). When Gemini is active, NEXUS AI will read the PDF directly on your next question.',
    };
  }

  return {
    pages,
    extractionMethod: 'pdf_stream',
    ocrUsed: false,
    warning: null,
  };
}

const TENDER_TOPIC_KEYWORDS: Record<string, string[]> = {
  emd: ['emd', 'earnest money', 'bid security', 'deposit', 'dd', 'bank guarantee', 'exemption', 'msme', 'udyam'],
  eligibility: ['eligibility', 'qualification', 'turnover', 'experience', 'similar work', 'criteria', 'pre-qualification', 'pq', 'iso', 'cmmi', 'net worth'],
  deadline: ['deadline', 'due date', 'last date', 'submission', 'closing', 'opening', 'pre-bid', 'schedule', 'date', 'time', 'validity'],
  boq: ['boq', 'bill of quantities', 'quantity', 'unit', 'rate', 'item', 'price schedule', 'financial bid', 'cost', 'amount', 'lumpsum', 'specification'],
  documents: ['document', 'required', 'checklist', 'upload', 'certificate', 'pan', 'gst', 'affidavit', 'undertaking', 'annexure', 'form', 'appendix', 'power of attorney'],
  fees: ['fee', 'tender fee', 'processing fee', 'pbg', 'performance security', 'performance guarantee', 'security deposit', 'retention'],
};

export function selectRelevantDocumentPages(
  doc: Pick<AgentDocumentRecord, 'fileName' | 'pages' | 'pageCount'>,
  query: string,
  maxPages = 14,
  maxCharsPerPage = 2400
): {
  selectedPages: AgentDocumentPage[];
  omittedPageNumbers: number[];
} {
  const nonEmptyPages = doc.pages.filter((p) => String(p.text || '').trim().length > 0);
  if (nonEmptyPages.length <= maxPages) {
    return {
      selectedPages: nonEmptyPages.map((p) => ({
        ...p,
        text: String(p.text || '').slice(0, maxCharsPerPage),
      })),
      omittedPageNumbers: [],
    };
  }

  const qLower = query.toLowerCase();
  const queryWords = Array.from(
    new Set(
      qLower
        .replace(/[^a-z0-9\s-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3)
    )
  );

  // Expand topic keywords when query matches core tender topics
  const expanded = new Set(queryWords);
  for (const [topic, kws] of Object.entries(TENDER_TOPIC_KEYWORDS)) {
    if (qLower.includes(topic) || kws.some((k) => qLower.includes(k))) {
      for (const k of kws) expanded.add(k);
    }
  }
  const askForOverview = /\b(summary|overview|all|full|everything|entire|complete|details?)\b/i.test(query);

  // Explicit page number mentions (e.g., "page 5", "p. 7")
  const explicitPages = new Set<number>();
  const pageMentions = qLower.matchAll(/\b(?:page|pg\.?|p\.?)\s*(\d+)\b/g);
  for (const pm of pageMentions) {
    explicitPages.add(Number(pm[1]));
  }

  const scored = nonEmptyPages.map((p) => {
    const textLower = String(p.text || '').toLowerCase();
    let score = 0;
    if (explicitPages.has(p.pageNumber)) score += 100;
    if (p.pageNumber === 1) score += askForOverview ? 20 : 6;
    if (askForOverview && p.pageNumber <= 3) score += 8;

    for (const kw of expanded) {
      if (textLower.includes(kw)) {
        score += kw.length >= 5 ? 4 : 2;
      }
    }
    return { page: p, score };
  });

  scored.sort((a, b) => b.score - a.score || a.page.pageNumber - b.page.pageNumber);
  const picked = scored.slice(0, maxPages).map((s) => s.page);
  const pickedNums = new Set(picked.map((p) => p.pageNumber));
  picked.sort((a, b) => a.pageNumber - b.pageNumber);

  const omittedPageNumbers = nonEmptyPages
    .filter((p) => !pickedNums.has(p.pageNumber))
    .map((p) => p.pageNumber);

  return {
    selectedPages: picked.map((p) => ({
      ...p,
      text: String(p.text || '').slice(0, maxCharsPerPage),
    })),
    omittedPageNumbers,
  };
}

export function parseUploadedDocumentBuffer(
  fileName: string,
  buffer: Buffer
): {
  pages: AgentDocumentPage[];
  pageCount: number;
  extractionMethod: string;
  ocrUsed: boolean;
  warning: string | null;
} {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp')) {
    return {
      pages: [
        {
          pageNumber: 1,
          text: '',
          extractionMethod: 'image_metadata',
        },
      ],
      pageCount: 1,
      extractionMethod: 'image_metadata',
      ocrUsed: false,
      warning:
        'Image uploaded and stored securely. Automatic image understanding (vision/OCR) is unavailable under zero-cost mode (no paid vision API configured). Describe the key text in your message or upload a searchable PDF/TXT.',
    };
  }
  if (lower.endsWith('.pdf')) {
    const parsed = extractTextFromPdfBuffer(buffer);
    return {
      pages: parsed.pages,
      pageCount: parsed.pages.length,
      extractionMethod: parsed.extractionMethod,
      ocrUsed: parsed.ocrUsed,
      warning: parsed.warning,
    };
  }

  const rawText = buffer.toString('utf8');
  const rawBlocks = rawText
    .split(/(?=\[?\bPage\s+\d+\b\]?)/i)
    .map((b) => b.trim())
    .filter(Boolean);

  const pages: AgentDocumentPage[] = [];
  rawBlocks.forEach((block, idx) => {
    const pm = block.match(/^\[?\bPage\s+(\d+)\b\]?/i);
    pages.push({
      pageNumber: pm ? Number(pm[1]) : idx + 1,
      text: sanitizeUntrustedText(block),
      extractionMethod: 'plain_text',
    });
  });

  if (pages.length === 0) {
    pages.push({
      pageNumber: 1,
      text: sanitizeUntrustedText(rawText),
      extractionMethod: 'plain_text',
    });
  }

  return {
    pages,
    pageCount: pages.length,
    extractionMethod: 'plain_text',
    ocrUsed: false,
    warning: null,
  };
}
