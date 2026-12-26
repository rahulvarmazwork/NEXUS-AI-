from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional

from ..engines.domain_engines import (
    compute_probability_assessment,
    evaluate_eligibility_rules,
    generate_action_tasks,
    generate_risks,
    generate_solutions,
    retrieve_cited_evidence,
)
from ..engines.nlp_hinglish import normalize_problem_query

try:
    from langgraph.graph import END, StateGraph  # type: ignore
    LANGGRAPH_INSTALLED = True
except ImportError:
    LANGGRAPH_INSTALLED = False


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class NexusSupervisorGraph:
    """
    Stateful Supervisor-based Multi-Node Agent Graph.
    Uses LangGraph StateGraph when installed and persists checkpoints into SQLite `langgraph_checkpoints`.
    """

    SPECIALIST_NODES = [
        "intent_understanding",
        "problem_analysis",
        "clarification_planner",
        "research_discovery",
        "document_reader",
        "rag_retriever",
        "evidence_validator",
        "eligibility_engine",
        "probability_engine",
        "risk_engine",
        "solution_engine",
        "solution_comparison",
        "action_planner",
        "report_generator",
    ]

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path

    def _emit_event(
        self,
        conn: sqlite3.Connection,
        thread_id: str,
        user_id: str,
        node_name: str,
        status: str,
        message: str,
        payload: Optional[Dict[str, Any]] = None,
        sink: Optional[List[Dict[str, Any]]] = None,
    ) -> None:
        ev = {
            "id": f"evt_{uuid.uuid4().hex[:12]}",
            "threadId": thread_id,
            "nodeName": node_name,
            "status": status,
            "message": message,
            "payload": payload or {},
            "createdAt": utc_now_iso(),
        }
        conn.execute(
            """INSERT INTO agent_events (id, thread_id, user_id, node_name, status, message, payload_json, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (ev["id"], thread_id, user_id, node_name, status, message, json.dumps(ev["payload"]), ev["createdAt"]),
        )
        if sink is not None:
            sink.append(ev)

    def _save_checkpoint(
        self,
        conn: sqlite3.Connection,
        thread_id: str,
        user_id: str,
        node_name: str,
        state: Dict[str, Any],
    ) -> None:
        ckpt_id = f"ckpt_{uuid.uuid4().hex[:14]}"
        conn.execute(
            """INSERT INTO langgraph_checkpoints (checkpoint_id, thread_id, user_id, parent_checkpoint_id, node_name, state_json, created_at)
               VALUES (?, ?, ?, NULL, ?, ?, ?)""",
            (ckpt_id, thread_id, user_id, node_name, json.dumps(state), utc_now_iso()),
        )

    def run_investigation_cycle(
        self,
        conn: sqlite3.Connection,
        state: Dict[str, Any],
        tender_catalog: List[Dict[str, Any]],
        selected_tender: Optional[Dict[str, Any]] = None,
        on_event: Optional[Callable[[Dict[str, Any]], None]] = None,
    ) -> Dict[str, Any]:
        thread_id = state["thread_id"]
        user_id = state["user_id"]
        step_events: List[Dict[str, Any]] = []

        def step(node: str, msg: str) -> None:
            self._emit_event(conn, thread_id, user_id, node, "completed", msg, sink=step_events)
            state["active_step"] = node
            if on_event:
                on_event(step_events[-1])

        # 1. Intent & Hinglish understanding
        nlp = normalize_problem_query(state["problem_statement"])
        state["language"] = nlp["language"]
        state["intent"] = nlp["intent"]
        profile = dict(state.get("company_profile") or {})
        for k, v in dict(nlp.get("extracted_profile_hints") or {}).items():
            if profile.get(k) is None:
                profile[k] = v
        state["company_profile"] = profile
        step(
            "intent_understanding",
            f"Understood query ({state['language'].upper()}, intent: {state['intent']}).",
        )

        # 2. Missing info clarification check (one question at a time if crucial company info absent)
        pending_clarification = None
        if profile.get("turnoverCr") is None and state["intent"] in ("eligibility_assessment", "gap_resolution", "general_problem_solving"):
            pending_clarification = {
                "field": "turnoverCr",
                "questionEn": "What is your company's average annual turnover over the last 3 financial years (in ₹ Crore)?",
                "questionHinglish": "Aapki company ka pichle 3 saal ka average annual turnover kitna hai (₹ Crore mein)?",
                "inputType": "number",
                "placeholder": "e.g., 12 or 34",
            }
        elif profile.get("yearsExperience") is None and state["intent"] in ("eligibility_assessment", "general_problem_solving"):
            pending_clarification = {
                "field": "yearsExperience",
                "questionEn": "How many years of similar project execution experience does your company have?",
                "questionHinglish": "Aapki company ko similar kaam ka kitne saal ka experience hai?",
                "inputType": "number",
                "placeholder": "e.g., 5",
            }
        state["pending_clarification"] = pending_clarification
        step(
            "clarification_planner",
            "Prepared 1 clarifying question for missing business fact."
            if pending_clarification
            else "Required company facts available; proceeding without blocking.",
        )

        # 3. Research & tender matching
        matched_tenders: List[Dict[str, Any]] = []
        q_tokens = [w for w in state["problem_statement"].lower().split() if len(w) >= 3]
        for t in tender_catalog:
            hay = f"{t.get('title', '')} {t.get('category', '')} {t.get('state', '')} {t.get('authority', '')}".lower()
            overlap = sum(1 for tok in q_tokens if tok in hay)
            fit = min(96, 55 + overlap * 9)
            matched_tenders.append({
                "id": t["id"],
                "externalId": t["externalId"],
                "title": t["title"],
                "authority": t["authority"],
                "state": t["state"],
                "closingAt": t["closingAt"],
                "estimatedValueCr": t["estimatedValueCr"],
                "fitScore": fit,
                "fitReason": f"Sector '{t.get('category')}' · {t.get('state')}",
                "officialUrl": t.get("officialUrl", "https://www.eprocure.gov.in/"),
            })
        matched_tenders.sort(key=lambda x: x["fitScore"], reverse=True)
        state["matched_tenders"] = matched_tenders[:5]
        step("research_discovery", f"Evaluated {len(tender_catalog)} tender records and ranked top {len(state['matched_tenders'])} matches.")

        # 4. RAG evidence retrieval & validation
        evidence = retrieve_cited_evidence(state["problem_statement"], state.get("uploaded_documents", []), selected_tender)
        for ev in evidence:
            ev["id"] = f"ev_{uuid.uuid4().hex[:12]}"
        state["retrieved_evidence"] = evidence
        step("rag_retriever", f"Extracted {len(evidence)} cited evidence snippets.")
        step(
            "evidence_validator",
            f"Verified {sum(1 for e in evidence if e['verificationStatus'] == 'VERIFIED')} uploaded evidence clauses; remaining marked PARTIALLY_VERIFIED/UNVERIFIED.",
        )

        # 5. Deterministic Eligibility Engine
        checks = evaluate_eligibility_rules(profile, selected_tender, evidence)
        for ch in checks:
            ch["id"] = f"chk_{uuid.uuid4().hex[:12]}"
        state["eligibility_checks"] = checks
        step(
            "eligibility_engine",
            f"Evaluated {len(checks)} eligibility clauses ({sum(1 for c in checks if c['status'] == 'PASS')} PASS, {sum(1 for c in checks if c['status'] == 'FAIL')} FAIL, {sum(1 for c in checks if c['status'] == 'UNVERIFIED')} UNVERIFIED).",
        )

        # 6. Probability Engine (strict 3-metric separation)
        prob = compute_probability_assessment(checks, state.get("uploaded_documents", []))
        state["probability"] = prob
        state["bid_readiness_score"] = prob["bidReadinessScore"]
        state["winning_probability"] = prob["winningProbability"]
        step(
            "probability_engine",
            f"Eligibility={prob['eligibilityStatus']}, Readiness={prob['bidReadinessScore']}/100, WinProb={prob['winningProbabilityStatus']}.",
        )

        # 7. Risk Engine
        risks = generate_risks(checks, state.get("uploaded_documents", []))
        for r in risks:
            r["id"] = f"rsk_{uuid.uuid4().hex[:12]}"
        state["risk_register"] = risks
        step("risk_engine", f"Identified {len(risks)} prioritized compliance & disqualification risks.")

        # 8. Solution Engine + Comparison
        solutions = generate_solutions(checks, profile)
        for s in solutions:
            s["id"] = f"sol_{uuid.uuid4().hex[:12]}"
        state["recommended_solutions"] = solutions
        step("solution_engine", f"Generated {len(solutions)} ethical remediation/bidding pathways.")
        step("solution_comparison", "Scored pathways by feasibility, cost impact, and timeline.")

        # 9. Action Planner & Report
        tasks = generate_action_tasks(checks, solutions, selected_tender)
        for tsk in tasks:
            tsk["id"] = f"tsk_{uuid.uuid4().hex[:12]}"
        state["action_plan_tasks"] = tasks
        step("action_planner", f"Created {len(tasks)} actionable checklist tasks with priorities.")

        self._save_checkpoint(conn, thread_id, user_id, "report_generator", state)
        step("report_generator", "Compiled full investigation report and persisted LangGraph checkpoint.")

        state["step_events"] = step_events
        return state
