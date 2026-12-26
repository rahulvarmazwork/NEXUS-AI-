from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

try:
    from pydantic import BaseModel, Field
except ImportError:  # pragma: no cover - stdlib fallback for bare environments
    class BaseModel:  # type: ignore[no-redef]
        def __init__(self, **kwargs: Any) -> None:
            for k, v in kwargs.items():
                setattr(self, k, v)

        def model_dump(self) -> Dict[str, Any]:
            return dict(self.__dict__)

    def Field(default: Any = None, **kwargs: Any) -> Any:  # type: ignore[no-redef]
        if "default_factory" in kwargs:
            return kwargs["default_factory"]()
        return default


EligibilityOutcome = Literal["PASS", "FAIL", "UNVERIFIED", "NOT_APPLICABLE"]
VerificationStatus = Literal["VERIFIED", "PARTIALLY_VERIFIED", "UNVERIFIED"]
LanguageCode = Literal["en", "hinglish"]


class CompanyProfileInput(BaseModel):
    companyId: str = "cmp_default"
    legalName: str = ""
    businessType: str = ""
    state: str = ""
    turnoverCr: Optional[float] = None
    yearsExperience: Optional[float] = None
    certifications: List[str] = Field(default_factory=list)
    serviceCategories: List[str] = Field(default_factory=list)
    gstRegistered: Optional[bool] = None
    cinOrMsme: str = ""
    pastSimilarWorksCount: Optional[int] = None
    largestCompletedWorkCr: Optional[float] = None
    availableEmdLakhs: Optional[float] = None
    isMsme: Optional[bool] = None


class StartInvestigationRequest(BaseModel):
    problem_statement: str
    tender_id: Optional[str] = None
    company_id: str = "cmp_default"
    company_profile: Optional[CompanyProfileInput] = None


class ChatTurnRequest(BaseModel):
    thread_id: str
    message: str
    company_profile: Optional[CompanyProfileInput] = None


class AgentState(BaseModel):
    user_id: str
    company_id: str
    thread_id: str
    conversation_history: List[Dict[str, Any]] = Field(default_factory=list)
    problem_statement: str = ""
    language: LanguageCode = "en"
    domain: str = "government_tenders"
    intent: str = "general_problem_solving"
    missing_information_questions: List[Dict[str, Any]] = Field(default_factory=list)
    extracted_requirements: List[Dict[str, Any]] = Field(default_factory=list)
    uploaded_documents: List[Dict[str, Any]] = Field(default_factory=list)
    retrieved_evidence: List[Dict[str, Any]] = Field(default_factory=list)
    eligibility_checks: List[Dict[str, Any]] = Field(default_factory=list)
    bid_readiness_score: float = 0.0
    winning_probability: Optional[float] = None
    risk_register: List[Dict[str, Any]] = Field(default_factory=list)
    recommended_solutions: List[Dict[str, Any]] = Field(default_factory=list)
    action_plan_tasks: List[Dict[str, Any]] = Field(default_factory=list)
    active_step: str = "supervisor"
    errors: List[str] = Field(default_factory=list)
    final_report: Dict[str, Any] = Field(default_factory=dict)
