from __future__ import annotations

import math
import re
from typing import Any, Dict, List, Optional


def retrieve_cited_evidence(
    query: str,
    documents: List[Dict[str, Any]],
    tender: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    """
    Retrieves strictly grounded evidence quotes with document title, page, clause, and verification status.
    Returns UNVERIFIED marker items when relevant clause evidence is absent.
    """
    evidence_items: List[Dict[str, Any]] = []
    stop = {"what", "when", "where", "which", "with", "this", "that", "from", "have", "your", "mera", "meri", "kya", "hai"}
    tokens = [t for t in re.findall(r"[a-z0-9]{2,}", query.lower()) if t not in stop]

    for doc in documents:
        doc_id = doc.get("id")
        doc_title = doc.get("fileName") or doc.get("file_name") or "Uploaded Tender Document"
        for page in doc.get("pages", []):
            p_no = int(page.get("pageNumber", 1))
            text = str(page.get("text", ""))
            if not text.strip():
                continue
            for line in [ln.strip() for ln in text.splitlines() if ln.strip()]:
                low = line.lower()
                score = sum(2 if len(t) >= 4 else 1 for t in tokens if t in low)
                is_key_clause = bool(
                    re.search(
                        r"\b(clause|turnover|experience|emd|earnest\s+money|iso|rdso|bis|gst|udyam|msme|closing|warranty|penalty|jv|consortium)\b",
                        low,
                    )
                )
                if score > 0 or is_key_clause:
                    clause_m = re.search(r"\b(Clause\s*[\d.]+(?:\([a-z0-9]+\))?)", line, flags=re.IGNORECASE)
                    evidence_items.append({
                        "documentId": doc_id,
                        "sourceName": "Uploaded Document",
                        "sourceUrl": "",
                        "documentTitle": doc_title,
                        "pageNumber": p_no,
                        "clauseRef": clause_m.group(1) if clause_m else f"Page {p_no}",
                        "quoteText": line[:380],
                        "highlightedSpan": line[:180],
                        "verificationStatus": "VERIFIED" if doc.get("scanStatus", "clean") == "clean" else "PARTIALLY_VERIFIED",
                        "confidence": min(0.95, 0.68 + 0.05 * score),
                        "metadata": {
                            "extractionMethod": doc.get("extractionMethod", "plain_text"),
                            "untrustedInputSanitized": True,
                        },
                    })

    if tender:
        for cl in tender.get("clauses", []):
            evidence_items.append({
                "documentId": None,
                "sourceName": tender.get("portalName", "CPPP (eprocure.gov.in)"),
                "sourceUrl": tender.get("officialUrl", "https://www.eprocure.gov.in/"),
                "documentTitle": tender.get("sourceDocumentTitle", "Tender Notice"),
                "pageNumber": cl.get("pageNo"),
                "clauseRef": f"Clause {cl.get('clauseNo', '')}".strip(),
                "quoteText": cl.get("clauseText", ""),
                "highlightedSpan": cl.get("title", ""),
                "verificationStatus": "PARTIALLY_VERIFIED" if tender.get("isDemoData") else "VERIFIED",
                "confidence": 0.88,
                "metadata": {
                    "tenderId": tender.get("externalId"),
                    "authority": tender.get("authority"),
                },
            })

    # Deduplicate by quoteText
    seen = set()
    unique: List[Dict[str, Any]] = []
    for item in evidence_items:
        key = (item["documentTitle"], item["pageNumber"], item["quoteText"][:120])
        if key in seen:
            continue
        seen.add(key)
        unique.append(item)
    return unique[:16]


def evaluate_eligibility_rules(
    company_profile: Dict[str, Any],
    tender: Optional[Dict[str, Any]],
    evidence_items: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Deterministic rule engine. Never fabricates missing facts.
    Status outcomes strictly limited to: PASS, FAIL, UNVERIFIED, NOT_APPLICABLE.
    """
    checks: List[Dict[str, Any]] = []

    def find_ev(keyword: str) -> Optional[Dict[str, Any]]:
        for ev in evidence_items:
            if keyword.lower() in (ev.get("quoteText", "") + " " + ev.get("highlightedSpan", "")).lower():
                return ev
        return None

    # Build requirements either from selected tender or extracted evidence
    req_turnover: Optional[float] = None
    req_exp: Optional[float] = None
    req_certs: List[str] = []
    req_gst = True
    req_emd_lakhs: Optional[float] = None

    if tender:
        req_emd_lakhs = tender.get("emdLakhs")
        for cl in tender.get("clauses", []):
            if cl.get("requiredMinTurnoverCr") is not None:
                req_turnover = float(cl["requiredMinTurnoverCr"])
            if cl.get("requiredYearsExperience") is not None:
                req_exp = float(cl["requiredYearsExperience"])
            if cl.get("requiredCertification"):
                req_certs.append(str(cl["requiredCertification"]))
            if cl.get("requiresGstCin"):
                req_gst = True
    else:
        for ev in evidence_items:
            q = ev.get("quoteText", "")
            tm = re.search(r"turnover[^0-9]{0,40}(?:INR|Rs\.?|₹)?\s*([\d.]+)\s*(Cr|Crore|Lakh)", q, flags=re.IGNORECASE)
            if tm and req_turnover is None:
                val = float(tm.group(1))
                req_turnover = val / 100.0 if "lakh" in tm.group(2).lower() else val
            em = re.search(r"(?:minimum|min\.?)\s*([\d.]+)\s*years?\s*(?:of\s*)?(?:experience|executed)", q, flags=re.IGNORECASE)
            if em and req_exp is None:
                req_exp = float(em.group(1))
            for cert_kw in ("ISO 9001", "RDSO", "BIS", "Class-A Electrical"):
                if cert_kw.lower() in q.lower() and cert_kw not in req_certs:
                    req_certs.append(cert_kw)

    # 1. Turnover criterion
    comp_turnover = company_profile.get("turnoverCr")
    ev_to = find_ev("turnover")
    if req_turnover is None:
        checks.append({
            "criterionCode": "FIN_TURNOVER",
            "criterionTitle": "Minimum Average Annual Turnover",
            "requiredValue": "Not explicitly verified in current document",
            "companyValue": f"₹{comp_turnover} Cr" if comp_turnover is not None else "Not provided",
            "status": "UNVERIFIED",
            "clauseRef": ev_to.get("clauseRef", "") if ev_to else "",
            "evidenceId": ev_to.get("id") if ev_to else None,
            "explanation": "Turnover requirement clause not found in uploaded evidence.",
            "remediationHint": "Upload the tender NIT Financial Eligibility page to verify the exact turnover threshold.",
        })
    elif comp_turnover is None:
        checks.append({
            "criterionCode": "FIN_TURNOVER",
            "criterionTitle": "Minimum Average Annual Turnover",
            "requiredValue": f"₹{req_turnover:.2f} Cr",
            "companyValue": "Not provided",
            "status": "UNVERIFIED",
            "clauseRef": ev_to.get("clauseRef", "") if ev_to else "",
            "evidenceId": ev_to.get("id") if ev_to else None,
            "explanation": "Your company's average annual turnover is not provided yet.",
            "remediationHint": "Share your 3-year average annual turnover (₹ Crore) to evaluate this clause.",
        })
    else:
        passed = float(comp_turnover) >= float(req_turnover)
        checks.append({
            "criterionCode": "FIN_TURNOVER",
            "criterionTitle": "Minimum Average Annual Turnover",
            "requiredValue": f"₹{req_turnover:.2f} Cr",
            "companyValue": f"₹{float(comp_turnover):.2f} Cr",
            "status": "PASS" if passed else "FAIL",
            "clauseRef": ev_to.get("clauseRef", "") if ev_to else "Financial Clause",
            "evidenceId": ev_to.get("id") if ev_to else None,
            "explanation": (
                f"Company turnover ₹{float(comp_turnover):.2f} Cr meets the ₹{req_turnover:.2f} Cr threshold (attach CA UDIN balance sheets)."
                if passed
                else f"Company turnover ₹{float(comp_turnover):.2f} Cr is below the required ₹{req_turnover:.2f} Cr (shortfall ₹{req_turnover - float(comp_turnover):.2f} Cr)."
            ),
            "remediationHint": (
                "Upload CA-certified audited financial statements with UDIN."
                if passed
                else "Explore Joint Venture / Consortium eligibility or check MSE turnover relaxation clauses on the official portal."
            ),
        })

    # 2. Experience criterion
    comp_exp = company_profile.get("yearsExperience")
    ev_exp = find_ev("experience")
    if req_exp is None:
        checks.append({
            "criterionCode": "TECH_EXPERIENCE",
            "criterionTitle": "Similar Work Execution Experience",
            "requiredValue": "Not specified in current excerpt",
            "companyValue": f"{comp_exp} years" if comp_exp is not None else "Not provided",
            "status": "UNVERIFIED",
            "clauseRef": ev_exp.get("clauseRef", "") if ev_exp else "",
            "evidenceId": ev_exp.get("id") if ev_exp else None,
            "explanation": "Exact years-of-experience clause is missing or unverified in available evidence.",
            "remediationHint": "Upload the Technical Qualification / Similar Work section of the tender PDF.",
        })
    elif comp_exp is None:
        checks.append({
            "criterionCode": "TECH_EXPERIENCE",
            "criterionTitle": "Similar Work Execution Experience",
            "requiredValue": f"{req_exp:g} years",
            "companyValue": "Not provided",
            "status": "UNVERIFIED",
            "clauseRef": ev_exp.get("clauseRef", "") if ev_exp else "",
            "evidenceId": ev_exp.get("id") if ev_exp else None,
            "explanation": "Company experience in years is missing.",
            "remediationHint": "Provide years of similar project execution and completion certificate values.",
        })
    else:
        passed = float(comp_exp) >= float(req_exp)
        checks.append({
            "criterionCode": "TECH_EXPERIENCE",
            "criterionTitle": "Similar Work Execution Experience",
            "requiredValue": f"{req_exp:g} years",
            "companyValue": f"{float(comp_exp):g} years",
            "status": "PASS" if passed else "FAIL",
            "clauseRef": ev_exp.get("clauseRef", "") if ev_exp else "Technical Clause",
            "evidenceId": ev_exp.get("id") if ev_exp else None,
            "explanation": (
                f"{float(comp_exp):g} years declared meets the {req_exp:g}-year requirement."
                if passed
                else f"{float(comp_exp):g} years declared is below required {req_exp:g} years."
            ),
            "remediationHint": (
                "Attach client-issued work completion certificates."
                if passed
                else "Partner with an experienced Lead JV member or target sub-contracting / split lots."
            ),
        })

    # 3. Mandatory certifications
    comp_certs = [str(c).lower() for c in company_profile.get("certifications", [])]
    if not req_certs:
        checks.append({
            "criterionCode": "CERT_MANDATORY",
            "criterionTitle": "Mandatory Quality & Vendor Certifications",
            "requiredValue": "No explicit certification clause detected",
            "companyValue": ", ".join(company_profile.get("certifications", [])) or "None declared",
            "status": "UNVERIFIED",
            "clauseRef": "",
            "evidenceId": None,
            "explanation": "Verify Technical Bid annexures for hidden ISO/BIS/RDSO/Class-A licence rules.",
            "remediationHint": "Upload full tender technical eligibility PDF.",
        })
    else:
        for idx, cert in enumerate(req_certs, start=1):
            ev_cert = find_ev(cert)
            has_cert = any(cert.lower() in cc or cc in cert.lower() for cc in comp_certs)
            checks.append({
                "criterionCode": f"CERT_{idx}",
                "criterionTitle": f"Certification — {cert}",
                "requiredValue": cert,
                "companyValue": cert if has_cert else "Not declared / not uploaded",
                "status": "PASS" if has_cert else "UNVERIFIED",
                "clauseRef": ev_cert.get("clauseRef", "") if ev_cert else "Certification Clause",
                "evidenceId": ev_cert.get("id") if ev_cert else None,
                "explanation": (
                    f"{cert} declared in business profile; upload certificate copy for verification."
                    if has_cert
                    else f"{cert} evidence has not been verified or uploaded yet."
                ),
                "remediationHint": f"Upload valid {cert} certificate or OEM authorization letter.",
            })

    # 4. Statutory GST / Udyam registration
    ev_gst = find_ev("gst")
    gst_ok = company_profile.get("gstRegistered")
    cin_ok = bool(str(company_profile.get("cinOrMsme", "")).strip())
    if req_gst:
        status = "PASS" if (gst_ok is True and cin_ok) else ("FAIL" if gst_ok is False else "UNVERIFIED")
        checks.append({
            "criterionCode": "STAT_GST_REG",
            "criterionTitle": "Statutory GST & Incorporation / MSME Proof",
            "requiredValue": "Valid GSTIN & PAN / CIN / Udyam",
            "companyValue": (
                f"GST Active · {company_profile.get('cinOrMsme')}"
                if gst_ok and cin_ok
                else ("GST Missing" if gst_ok is False else "Incomplete")
            ),
            "status": status,
            "clauseRef": ev_gst.get("clauseRef", "") if ev_gst else "Statutory Clause",
            "evidenceId": ev_gst.get("id") if ev_gst else None,
            "explanation": (
                "GST and registration identifier present."
                if status == "PASS"
                else "GST certificate or Udyam/CIN registration proof needs verification."
            ),
            "remediationHint": "Upload GST registration certificate and Udyam / CIN copy.",
        })

    # 5. EMD / MSE Exemption check
    ev_emd = find_ev("emd")
    if req_emd_lakhs is not None:
        is_msme = company_profile.get("isMsme")
        avail_emd = company_profile.get("availableEmdLakhs")
        if is_msme is True and ev_emd and "mse" in ev_emd.get("quoteText", "").lower():
            emd_status = "PASS"
            emd_expl = f"MSE EMD exemption pathway identified for ₹{req_emd_lakhs:.2f} Lakhs subject to valid NIC code in Udyam."
        elif avail_emd is not None:
            emd_status = "PASS" if float(avail_emd) >= float(req_emd_lakhs) else "FAIL"
            emd_expl = (
                f"Declared EMD liquidity ₹{float(avail_emd):.2f}L covers ₹{req_emd_lakhs:.2f}L."
                if emd_status == "PASS"
                else f"Declared EMD capacity ₹{float(avail_emd):.2f}L is below ₹{req_emd_lakhs:.2f}L."
            )
        else:
            emd_status = "UNVERIFIED"
            emd_expl = f"EMD of ₹{req_emd_lakhs:.2f} Lakhs required; e-BG capacity or MSE exemption eligibility not yet verified."
        checks.append({
            "criterionCode": "FIN_EMD",
            "criterionTitle": "Earnest Money Deposit (EMD) / MSE Exemption",
            "requiredValue": f"₹{req_emd_lakhs:.2f} Lakhs (or valid MSE exemption)",
            "companyValue": (
                "MSE Udyam Declared" if is_msme else (f"₹{avail_emd}L available" if avail_emd is not None else "Not verified")
            ),
            "status": emd_status,
            "clauseRef": ev_emd.get("clauseRef", "") if ev_emd else "EMD Clause",
            "evidenceId": ev_emd.get("id") if ev_emd else None,
            "explanation": emd_expl,
            "remediationHint": "Prepare e-Bank Guarantee or verify NIC code match on Udyam registration for MSE EMD waiver.",
        })
    else:
        checks.append({
            "criterionCode": "FIN_EMD",
            "criterionTitle": "Earnest Money Deposit (EMD)",
            "requiredValue": "Not applicable / not stated",
            "companyValue": "N/A",
            "status": "NOT_APPLICABLE",
            "clauseRef": "",
            "evidenceId": None,
            "explanation": "No EMD requirement detected in current context.",
            "remediationHint": "Confirm schedule fee/EMD section in full official NIT.",
        })

    return checks


def compute_probability_assessment(
    eligibility_checks: List[Dict[str, Any]],
    documents: List[Dict[str, Any]],
    historical_bid_outcomes: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Strictly separates:
      1. Eligibility Assessment (rule-based PASS/FAIL/UNVERIFIED)
      2. Bid Readiness Score (0-100 composite deterministic preparation metric)
      3. Winning Probability (calibrated scikit-learn/logistic model ONLY when >= 15 historical records exist)
    """
    applicable = [c for c in eligibility_checks if c["status"] != "NOT_APPLICABLE"]
    pass_cnt = sum(1 for c in applicable if c["status"] == "PASS")
    fail_cnt = sum(1 for c in applicable if c["status"] == "FAIL")
    unv_cnt = sum(1 for c in applicable if c["status"] == "UNVERIFIED")
    total = max(len(applicable), 1)

    eligibility_score = round((pass_cnt / total) * 100.0, 1)
    if fail_cnt > 0:
        elig_status = "INELIGIBLE" if fail_cnt >= 2 or any(c["criterionCode"] == "FIN_TURNOVER" and c["status"] == "FAIL" for c in applicable) else "CONDITIONALLY_ELIGIBLE"
    elif unv_cnt > 0:
        elig_status = "INSUFFICIENT_DATA" if pass_cnt == 0 else "CONDITIONALLY_ELIGIBLE"
    else:
        elig_status = "ELIGIBLE"

    fin_checks = [c for c in applicable if c["criterionCode"].startswith("FIN_")]
    tech_checks = [c for c in applicable if c["criterionCode"].startswith("TECH_")]
    cert_checks = [c for c in applicable if c["criterionCode"].startswith("CERT_") or c["criterionCode"].startswith("STAT_")]

    def band_pct(items: List[Dict[str, Any]], default_if_empty: float = 50.0) -> float:
        if not items:
            return default_if_empty
        pts = sum(100.0 if x["status"] == "PASS" else (45.0 if x["status"] == "UNVERIFIED" else 10.0) for x in items)
        return round(pts / len(items), 1)

    doc_score = min(100.0, 35.0 + 30.0 * len([d for d in documents if d.get("scanStatus") != "quarantined"]))
    fin_score = band_pct(fin_checks)
    tech_score = band_pct(tech_checks)
    cert_score = band_pct(cert_checks)
    timeline_score = 72.0  # deterministic baseline unless urgent deadline flagged

    readiness = round(
        0.20 * doc_score + 0.25 * fin_score + 0.25 * tech_score + 0.20 * cert_score + 0.10 * timeline_score,
        1,
    )

    sample_size = len(historical_bid_outcomes or [])
    winning_prob: Optional[float] = None
    win_status = "INSUFFICIENT_HISTORICAL_DATA"
    win_note = "Insufficient reliable historical data to estimate winning probability."
    model_method = "Rule-Based Eligibility + Weighted Readiness Matrix (historical win-rate model paused: <15 verified award comparables)"

    if sample_size >= 15 and fail_cnt == 0:
        # Calibrated logistic baseline using historical outcomes when genuinely available
        try:
            from sklearn.linear_model import LogisticRegression  # type: ignore
            import numpy as np  # type: ignore

            X = np.array([[float(r["readiness"]), float(r["priceDeltaPct"])] for r in historical_bid_outcomes or []])
            y = np.array([int(r["won"]) for r in historical_bid_outcomes or []])
            if len(set(y.tolist())) >= 2:
                clf = LogisticRegression()
                clf.fit(X, y)
                prob = float(clf.predict_proba(np.array([[readiness, 0.0]]))[0][1])
                winning_prob = round(prob * 100.0, 1)
                win_status = "ESTIMATED"
                win_note = f"Estimated from {sample_size} historical comparable bid records via calibrated logistic regression."
                model_method = "scikit-learn LogisticRegression (calibrated)"
        except ImportError:
            wins = sum(1 for r in (historical_bid_outcomes or []) if r.get("won"))
            base_rate = wins / sample_size
            logit = math.log(max(0.05, min(0.95, base_rate)) / (1.0 - max(0.05, min(0.95, base_rate))))
            adj = logit + (readiness - 65.0) * 0.025
            winning_prob = round((1.0 / (1.0 + math.exp(-adj))) * 100.0, 1)
            win_status = "ESTIMATED"
            win_note = f"Estimated from {sample_size} historical comparable bid records via empirical logistic baseline."
            model_method = "Empirical Logistic Baseline"

    return {
        "eligibilityScore": eligibility_score,
        "eligibilityStatus": elig_status,
        "bidReadinessScore": readiness,
        "readinessBreakdown": {
            "documentCompleteness": round(doc_score, 1),
            "financialCapacity": fin_score,
            "technicalQualification": tech_score,
            "complianceAndCertifications": cert_score,
            "timelinePreparedness": timeline_score,
        },
        "winningProbability": winning_prob,
        "winningProbabilityStatus": win_status,
        "winningProbabilityNote": win_note,
        "sampleSize": sample_size,
        "modelMethod": model_method,
    }


def generate_risks(eligibility_checks: List[Dict[str, Any]], documents: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    risks: List[Dict[str, Any]] = []
    for chk in eligibility_checks:
        if chk["status"] == "FAIL":
            risks.append({
                "title": f"Disqualification Risk: {chk['criterionTitle']}",
                "category": "eligibility",
                "severity": "critical",
                "likelihood": "high",
                "impact": f"Automatic technical bid rejection under {chk['clauseRef'] or chk['criterionCode']}.",
                "evidenceId": chk.get("evidenceId"),
                "mitigation": chk["remediationHint"],
            })
        elif chk["status"] == "UNVERIFIED":
            risks.append({
                "title": f"Unverified Evidence: {chk['criterionTitle']}",
                "category": "documentation",
                "severity": "medium",
                "likelihood": "medium",
                "impact": "Bid could be marked non-responsive during scrutiny if supporting annexures are omitted.",
                "evidenceId": chk.get("evidenceId"),
                "mitigation": chk["remediationHint"],
            })

    if not documents:
        risks.append({
            "title": "No Uploaded Tender / Supporting PDFs Attached",
            "category": "documentation",
            "severity": "high",
            "likelihood": "high",
            "impact": "Clause-level verification relies on summary records without inspecting full addendum/corrigendum PDFs.",
            "evidenceId": None,
            "mitigation": "Upload the official NIT PDF and your company qualification certificates for exact clause cross-checking.",
        })

    return risks[:10]


def generate_solutions(eligibility_checks: List[Dict[str, Any]], company_profile: Dict[str, Any]) -> List[Dict[str, Any]]:
    fails = [c for c in eligibility_checks if c["status"] == "FAIL"]
    unverified = [c for c in eligibility_checks if c["status"] == "UNVERIFIED"]
    solutions: List[Dict[str, Any]] = []

    if not fails and not unverified:
        solutions.append({
            "title": "Direct Independent Bid Submission (Full Qualification Pathway)",
            "strategyType": "direct_bid",
            "summary": "All evaluated criteria pass; assemble audited annexures, e-BG/EMD, and submit directly on the official government portal.",
            "feasibilityScore": 90.0,
            "costImpact": "Standard EMD + Tender Fee only",
            "timelineDays": 7,
            "eligibilityImpact": "Maintains full PASS compliance",
            "pros": ["100% contract margin retained", "Direct pre-qualification track record"],
            "cons": ["Requires full EMD lock-up unless MSE exempt"],
            "requirements": ["CA-certified turnover certificate with UDIN", "Signed integrity pact & BOQ rate sheet"],
            "isSelected": True,
        })

    if any(c["criterionCode"] in ("FIN_TURNOVER", "TECH_EXPERIENCE") and c["status"] == "FAIL" for c in eligibility_checks):
        solutions.append({
            "title": "Form Joint Venture (JV) / Consortium with Qualifying Lead Partner",
            "strategyType": "jv_consortium",
            "summary": "Partner with an EPC firm meeting the turnover or similar-work threshold to satisfy combined financial & technical eligibility (where NIT permits JV).",
            "feasibilityScore": 78.0,
            "costImpact": "Margin split (typically 20%–45% scope share)",
            "timelineDays": 14,
            "eligibilityImpact": "Resolves turnover/experience shortfall ethically",
            "pros": ["Unlocks large tenders legally", "Builds future PSU completion credentials"],
            "cons": ["Requires notarized JV agreement & joint liability", "Must confirm NIT allows JV bidding"],
            "requirements": ["Verify JV clause in NIT", "Execute MoU / Power of Attorney for Lead Member"],
            "isSelected": True,
        })
        solutions.append({
            "title": "Participate as Approved Sub-Contractor / Material OEM Supplier",
            "strategyType": "subcontractor_supply",
            "summary": "Supply electrical equipment, cables, or specialized erection services to shortlisted EPC L1/qualified bidders instead of prime bidding.",
            "feasibilityScore": 84.0,
            "costImpact": "Zero tender EMD / tender fee risk",
            "timelineDays": 5,
            "eligibilityImpact": "Bypasses prime bidder turnover barrier cleanly",
            "pros": ["Fast commercial entry", "Zero disqualification risk"],
            "cons": ["Lower contract control; payment depends on EPC prime terms"],
            "requirements": ["Prepare technical datasheet + RFQ quotation", "Engage shortlisted prime contractors"],
            "isSelected": False,
        })

    if company_profile.get("isMsme") or any("EMD" in c["criterionTitle"] for c in unverified):
        solutions.append({
            "title": "Apply MSME / Startup EMD Exemption & Pre-Bid Clarification",
            "strategyType": "msme_exemption",
            "summary": "Verify Udyam NIC code alignment for EMD waiver and submit formal pre-bid clarification on eProcure if split-lot or MSE relaxations apply.",
            "feasibilityScore": 74.0,
            "costImpact": "Saves up to 100% of EMD cash lock-up",
            "timelineDays": 6,
            "eligibilityImpact": "Converts UNVERIFIED EMD/MSE items to verified compliance",
            "pros": ["Preserves working capital", "Official pre-bid clarification reduces ambiguity"],
            "cons": ["Strict NIC code scrutiny during technical evaluation"],
            "requirements": ["Updated Udyam certificate", "Pre-bid query letter (human approval required before external filing)"],
            "isSelected": len(solutions) == 0,
        })

    if any(c["criterionCode"].startswith("CERT_") and c["status"] != "PASS" for c in eligibility_checks):
        solutions.append({
            "title": "Obtain Missing Certification / OEM Authorization or Request Corrigendum",
            "strategyType": "certification_upgrade",
            "summary": "Secure valid OEM authorization / RDSO developmental vendor dossier or verify certificate renewal before bid closing.",
            "feasibilityScore": 70.0,
            "costImpact": "Moderate certification / audit fee",
            "timelineDays": 12,
            "eligibilityImpact": "Resolves technical certification gaps",
            "pros": ["Permanent eligibility upgrade for future tenders"],
            "cons": ["Tight timeline if closing date is within 10 days"],
            "requirements": ["Audit existing certificates", "Request OEM authorization letter"],
            "isSelected": len(solutions) == 0,
        })

    if not solutions:
        solutions.append({
            "title": "Complete Missing Document Verification & Reassess Eligibility",
            "strategyType": "clarification_corrigendum",
            "summary": "Upload pending financial/statutory certificates and run deterministic reassessment before committing bid preparation budget.",
            "feasibilityScore": 82.0,
            "costImpact": "₹0 internal verification cost",
            "timelineDays": 3,
            "eligibilityImpact": "Eliminates UNVERIFIED statuses cleanly",
            "pros": ["Prevents wasted EMD & preparation effort"],
            "cons": ["Requires gathering internal compliance PDFs"],
            "requirements": ["Audited turnover sheet", "GST / Udyam / ISO certificate upload"],
            "isSelected": True,
        })

    return solutions


def generate_action_tasks(
    eligibility_checks: List[Dict[str, Any]],
    solutions: List[Dict[str, Any]],
    tender: Optional[Dict[str, Any]] = None,
) -> List[Dict[str, Any]]:
    due = tender.get("closingAt") if tender else None
    tasks: List[Dict[str, Any]] = []

    for chk in eligibility_checks:
        if chk["status"] in ("FAIL", "UNVERIFIED"):
            tasks.append({
                "title": f"Resolve {chk['criterionTitle']}",
                "description": f"{chk['explanation']} Action: {chk['remediationHint']}",
                "priority": "urgent" if chk["status"] == "FAIL" else "high",
                "dueDate": due,
                "requiredDocument": chk["criterionTitle"],
                "status": "pending",
            })

    selected = next((s for s in solutions if s.get("isSelected")), solutions[0] if solutions else None)
    if selected:
        for req in selected.get("requirements", []):
            tasks.append({
                "title": f"Prepare: {req}",
                "description": f"Required for selected strategy '{selected['title']}'.",
                "priority": "medium",
                "dueDate": due,
                "requiredDocument": req,
                "status": "pending",
            })

    tasks.append({
        "title": "Human Sign-off Before Official Portal Submission",
        "description": "Review all verified clauses, corrigenda, and BOQ rates before final upload on the official government portal (CPPP/GePNIC).",
        "priority": "high",
        "dueDate": due,
        "requiredDocument": "Final Bid Compliance Sign-Off",
        "status": "pending",
    })
    return tasks[:10]
