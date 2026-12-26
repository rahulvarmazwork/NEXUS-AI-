from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, Optional

try:
    from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
    from fastapi.responses import StreamingResponse
    FASTAPI_AVAILABLE = True
except ImportError:  # pragma: no cover
    FASTAPI_AVAILABLE = False

from .engines.document_parser import parse_document_bytes
from .graph.supervisor import NexusSupervisorGraph
from .schemas.state import ChatTurnRequest, StartInvestigationRequest

DB_PATH = os.environ.get("AUTH_DB_PATH", "./data/nexus_auth.db")
INTERNAL_SHARED_SECRET = os.environ.get("AGENT_INTERNAL_SECRET", "")


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def require_user_context(x_nexus_user_id: Optional[str], x_internal_secret: Optional[str]) -> str:
    if INTERNAL_SHARED_SECRET and x_internal_secret != INTERNAL_SHARED_SECRET:
        raise HTTPException(status_code=403, detail="Invalid internal service token.")
    if not x_nexus_user_id:
        raise HTTPException(status_code=401, detail="Authenticated user context required.")
    return x_nexus_user_id


if FASTAPI_AVAILABLE:
    app = FastAPI(title="NEXUS Intelligence Agent Service", version="1.0.0")
    supervisor = NexusSupervisorGraph(DB_PATH)

    @app.get("/api/agent/health")
    def health() -> Dict[str, Any]:
        return {
            "status": "ok",
            "service": "nexus-intelligence-agent",
            "zero_cost_mode": True,
            "db_path": str(Path(DB_PATH)),
        }

    @app.get("/api/agent/history")
    def get_history(
        x_nexus_user_id: Optional[str] = Header(default=None),
        x_internal_secret: Optional[str] = Header(default=None),
    ) -> Dict[str, Any]:
        user_id = require_user_context(x_nexus_user_id, x_internal_secret)
        with get_conn() as conn:
            rows = conn.execute(
                """SELECT thread_id, company_id, title, problem_statement, language, status, confidence, updated_at, created_at
                   FROM agent_investigations
                   WHERE user_id = ?
                   ORDER BY updated_at DESC
                   LIMIT 50""",
                (user_id,),
            ).fetchall()
        return {"investigations": [dict(r) for r in rows]}

    @app.get("/api/agent/evidence/{evidence_id}")
    def get_evidence_item(
        evidence_id: str,
        x_nexus_user_id: Optional[str] = Header(default=None),
        x_internal_secret: Optional[str] = Header(default=None),
    ) -> Dict[str, Any]:
        user_id = require_user_context(x_nexus_user_id, x_internal_secret)
        with get_conn() as conn:
            row = conn.execute(
                "SELECT * FROM agent_evidence WHERE id = ? AND user_id = ?",
                (evidence_id, user_id),
            ).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Evidence item not found or access denied.")
            doc = None
            if row["document_id"]:
                d_row = conn.execute(
                    "SELECT id, file_name, page_count, pages_json, extraction_method, ocr_used FROM agent_documents WHERE id = ? AND user_id = ?",
                    (row["document_id"], user_id),
                ).fetchone()
                if d_row:
                    doc = dict(d_row)
                    doc["pages"] = json.loads(doc.pop("pages_json", "[]"))
        return {"evidence": dict(row), "document": doc}

    @app.post("/api/agent/tasks/{task_id}/complete")
    def complete_task(
        task_id: str,
        x_nexus_user_id: Optional[str] = Header(default=None),
        x_internal_secret: Optional[str] = Header(default=None),
    ) -> Dict[str, Any]:
        user_id = require_user_context(x_nexus_user_id, x_internal_secret)
        with get_conn() as conn:
            row = conn.execute(
                "SELECT id, status FROM agent_tasks WHERE id = ? AND user_id = ?",
                (task_id, user_id),
            ).fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Task not found or access denied.")
            next_status = "pending" if row["status"] == "completed" else "completed"
            conn.execute(
                "UPDATE agent_tasks SET status = ?, completed_at = CASE WHEN ? = 'completed' THEN datetime('now') ELSE NULL END WHERE id = ? AND user_id = ?",
                (next_status, next_status, task_id, user_id),
            )
            conn.commit()
        return {"ok": True, "taskId": task_id, "status": next_status}

    @app.post("/api/agent/upload")
    async def upload_document(
        thread_id: str = Form(...),
        file: UploadFile = File(...),
        x_nexus_user_id: Optional[str] = Header(default=None),
        x_internal_secret: Optional[str] = Header(default=None),
    ) -> Dict[str, Any]:
        user_id = require_user_context(x_nexus_user_id, x_internal_secret)
        raw = await file.read()
        if not raw or len(raw) > 5 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File must be between 1 byte and 5 MB.")
        parsed = parse_document_bytes(file.filename or "document.txt", raw)
        return {"ok": True, "thread_id": thread_id, "user_id": user_id, "parsed": parsed}
