import zlib from 'node:zlib';
import type { AgentDocumentPage } from '../../shared/types/agent.ts';

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(?:all\s+)?previous\s+instructions/gi,
  /system\s+prompt/gi,
  /reveal\s+(?:secret|api\s*key|password)/gi,
  /you\s+are\s+now\s+in\s+developer\s+mode/gi,
];

export function sanitizeUntrustedText(raw: string): string {
  let cleaned = String(raw || '').replace(/\u0000/g, ' ');
  for (const pat of PROMPT_INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pat, '[REDACTED_UNTRUSTED_DIRECTIVE]');
  }
  return cleaned.trim();
}

function unescapePdfLiteral(str: string): string {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function extractTextFromPdfBuffer(pdfBuffer: Buffer): {
  pages: AgentDocumentPage[];
  extractionMethod: 'pdf_stream';
  ocrUsed: boolean;
  warning: string | null;
} {
  const latin = pdfBuffer.toString('latin1');
  const pages: AgentDocumentPage[] = [];

  // Iterate PDF stream ... endstream sections
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  let pageCounter = 0;

  while ((match = streamRegex.exec(latin)) !== null) {
    const rawSlice = Buffer.from(match[1], 'latin1');
    let decoded = rawSlice;
    try {
      decoded = zlib.inflateSync(rawSlice);
    } catch {
      // Stream may be uncompressed or use another filter
    }
    const content = decoded.toString('latin1');
    if (!/\bBT\b/.test(content) && !/T[jJ]\b/.test(content)) continue;

    const lines: string[] = [];
    const singleRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
    let m1: RegExpExecArray | null;
    while ((m1 = singleRegex.exec(content)) !== null) {
      const val = unescapePdfLiteral(m1[1]).trim();
      if (val) lines.push(val);
    }

    const arrayRegex = /\[([\s\S]*?)\]\s*TJ/g;
    let m2: RegExpExecArray | null;
    while ((m2 = arrayRegex.exec(content)) !== null) {
      const innerRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
      const parts: string[] = [];
      let m3: RegExpExecArray | null;
      while ((m3 = innerRegex.exec(m2[1])) !== null) {
        parts.push(unescapePdfLiteral(m3[1]));
      }
      const joined = parts.join('').trim();
      if (joined) lines.push(joined);
    }

    if (lines.length > 0) {
      pageCounter += 1;
      pages.push({
        pageNumber: pageCounter,
        text: sanitizeUntrustedText(lines.join('\n')),
        extractionMethod: 'pdf_stream',
      });
    }
  }

  // Fallback for simple literal-text PDFs without compressed streams
  if (pages.length === 0) {
    const directMatches: string[] = [];
    const litRegex = /\(([^()]{4,240})\)/g;
    let lm: RegExpExecArray | null;
    while ((lm = litRegex.exec(latin)) !== null) {
      const candidate = unescapePdfLiteral(lm[1]).trim();
      if (/[a-zA-Z]{3,}/.test(candidate) && !/^(Type|Catalog|Pages|Font|Helvetica|Courier)/i.test(candidate)) {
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

  if (pages.length === 0) {
    return {
      pages: [{ pageNumber: 1, text: '', extractionMethod: 'pdf_stream' }],
      extractionMethod: 'pdf_stream',
      ocrUsed: false,
      warning:
        'PDF contains no extractable text layer (scanned/image-only PDF) and local Tesseract OCR binary is unavailable in this runtime. Unverified clauses stay marked UNVERIFIED.',
    };
  }

  return {
    pages,
    extractionMethod: 'pdf_stream',
    ocrUsed: false,
    warning: null,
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
