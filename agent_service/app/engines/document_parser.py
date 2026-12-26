from __future__ import annotations

import io
import re
import zlib
from typing import Any, Dict, List

PROMPT_INJECTION_PATTERNS = (
    r"ignore\s+(?:all\s+)?previous\s+instructions",
    r"system\s+prompt",
    r"reveal\s+(?:secret|api\s*key|password)",
    r"you\s+are\s+now\s+in\s+developer\s+mode",
)


def sanitize_untrusted_text(raw: str) -> str:
    cleaned = raw.replace("\x00", " ")
    for pat in PROMPT_INJECTION_PATTERNS:
        cleaned = re.sub(pat, "[REDACTED_UNTRUSTED_DIRECTIVE]", cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


def _extract_pdf_streams_stdlib(pdf_bytes: bytes) -> List[Dict[str, Any]]:
    """
    Zero-cost pure-Python PDF text extractor for standard text-based PDFs
    without requiring external binaries when pypdf/pymupdf are not installed.
    Decompresses FlateDecode streams and extracts BT..ET text strings.
    """
    pages_text: List[str] = []
    # Match stream ... endstream blocks
    for match in re.finditer(rb"stream[\r\n]+(.*?)[\r\n]+endstream", pdf_bytes, flags=re.DOTALL):
        stream_data = match.group(1)
        decoded_bytes = stream_data
        try:
            decoded_bytes = zlib.decompress(stream_data)
        except Exception:
            pass
        text_chunk = decoded_bytes.decode("latin1", errors="ignore")
        if "BT" not in text_chunk and "Tj" not in text_chunk and "TJ" not in text_chunk:
            continue
        literals: List[str] = []
        for lit in re.finditer(r"\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*T[jJ]", text_chunk):
            val = lit.group(1).replace(r"\(", "(").replace(r"\)", ")").replace(r"\\", "\\")
            if val.strip():
                literals.append(val.strip())
        for tj_arr in re.finditer(r"\[(.*?)\]\s*TJ", text_chunk, flags=re.DOTALL):
            parts = re.findall(r"\(([^()\\]*(?:\\.[^()\\]*)*)\)", tj_arr.group(1))
            joined = "".join(p.replace(r"\(", "(").replace(r"\)", ")") for p in parts).strip()
            if joined:
                literals.append(joined)
        if literals:
            pages_text.append("\n".join(literals))

    # Fallback: scan ASCII printable runs if uncompressed literal text exists
    if not pages_text:
        latin = pdf_bytes.decode("latin1", errors="ignore")
        direct_literals = [
            m.group(1).strip()
            for m in re.finditer(r"\(([^()]{4,240})\)", latin)
            if re.search(r"[a-zA-Z]{3,}", m.group(1))
        ]
        if direct_literals:
            pages_text.append("\n".join(direct_literals))

    return [
        {
            "pageNumber": idx + 1,
            "text": sanitize_untrusted_text(txt),
            "extractionMethod": "pdf_stream",
        }
        for idx, txt in enumerate(pages_text)
        if txt.strip()
    ]


def parse_document_bytes(file_name: str, file_bytes: bytes) -> Dict[str, Any]:
    ext = file_name.lower().rsplit(".", 1)[-1] if "." in file_name else "txt"
    if ext in ("txt", "md", "csv"):
        raw = file_bytes.decode("utf-8", errors="replace")
        # Split on explicit [Page N] markers if present
        page_blocks = re.split(r"(?=\[?\bPage\s+\d+\b\]?)", raw, flags=re.IGNORECASE)
        pages: List[Dict[str, Any]] = []
        for idx, block in enumerate([b.strip() for b in page_blocks if b.strip()], start=1):
            p_match = re.match(r"^\[?\bPage\s+(\d+)\b\]?", block, flags=re.IGNORECASE)
            page_no = int(p_match.group(1)) if p_match else idx
            pages.append({
                "pageNumber": page_no,
                "text": sanitize_untrusted_text(block),
                "extractionMethod": "plain_text",
            })
        if not pages:
            pages = [{"pageNumber": 1, "text": sanitize_untrusted_text(raw), "extractionMethod": "plain_text"}]
        return {
            "extraction_method": "plain_text",
            "ocr_used": False,
            "page_count": len(pages),
            "pages": pages,
            "warning": None,
        }

    # Binary PDF parsing priority: PyMuPDF (fitz) -> pypdf -> pure-Python zlib stream parser -> OCR fallback
    pages_out: List[Dict[str, Any]] = []
    method = "pdf_stream"
    ocr_used = False
    warning = None

    try:
        import fitz  # type: ignore  # PyMuPDF

        doc = fitz.open(stream=file_bytes, filetype="pdf")
        method = "pymupdf"
        for i, page in enumerate(doc, start=1):
            txt = page.get_text("text") or ""
            if not txt.strip():
                try:
                    import pytesseract  # type: ignore
                    from PIL import Image  # type: ignore

                    pix = page.get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    txt = pytesseract.image_to_string(img)
                    if txt.strip():
                        ocr_used = True
                except Exception:
                    pass
            if txt.strip():
                pages_out.append({
                    "pageNumber": i,
                    "text": sanitize_untrusted_text(txt),
                    "extractionMethod": "ocr_tesseract" if ocr_used else "pymupdf",
                })
    except ImportError:
        try:
            from pypdf import PdfReader  # type: ignore

            reader = PdfReader(io.BytesIO(file_bytes))
            method = "pypdf"
            for i, page in enumerate(reader.pages, start=1):
                txt = page.extract_text() or ""
                if txt.strip():
                    pages_out.append({
                        "pageNumber": i,
                        "text": sanitize_untrusted_text(txt),
                        "extractionMethod": "pypdf",
                    })
        except ImportError:
            pages_out = _extract_pdf_streams_stdlib(file_bytes)

    if not pages_out:
        warning = (
            "PDF appears to be scanned/image-only and local OCR binary (Tesseract) is not installed in this runtime. "
            "Text-layer extraction returned 0 characters; evidence checks remain UNVERIFIED until searchable text or OCR is provided."
        )
        pages_out = [{"pageNumber": 1, "text": "", "extractionMethod": method}]

    return {
        "extraction_method": method,
        "ocr_used": ocr_used,
        "page_count": len(pages_out),
        "pages": pages_out,
        "warning": warning,
    }
