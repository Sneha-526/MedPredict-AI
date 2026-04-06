from pydantic import BaseModel, EmailStr
from typing import Optional, List, Any
from datetime import datetime


# ─── Auth ────────────────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict


# ─── Prediction ──────────────────────────────────────────────────────────────
class PredictRequest(BaseModel):
    symptoms: List[str]
    severity: str = "moderate"   # mild | moderate | severe
    duration_days: int = 1


class DiseaseResult(BaseModel):
    disease: str
    confidence: float
    description: Optional[str] = None
    risk_level: Optional[str] = None
    specialist: Optional[str] = None
    prevention_tips: Optional[List[str]] = None
    icon_emoji: Optional[str] = None


class PredictResponse(BaseModel):
    prediction_id: str
    top_diseases: List[DiseaseResult]
    recommendations: List[str]
    confidence: float
    model_version: Optional[str] = None


# ─── Feedback ────────────────────────────────────────────────────────────────
class FeedbackRequest(BaseModel):
    rating: int
    actual_disease: Optional[str] = None
    comment: Optional[str] = None


# ─── Admin ───────────────────────────────────────────────────────────────────
class DiseaseCreate(BaseModel):
    name: str
    description: Optional[str] = None
    risk_level: str = "medium"
    prevention_tips: Optional[List[str]] = []
    specialist: Optional[str] = "General Physician"
    icon_emoji: Optional[str] = "🏥"


class DiseaseUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    risk_level: Optional[str] = None
    prevention_tips: Optional[List[str]] = None
    specialist: Optional[str] = None
    icon_emoji: Optional[str] = None


class SymptomCreate(BaseModel):
    name: str
    display_name: str
    body_part: Optional[str] = None
    severity_weight: float = 1.0


class SymptomUpdate(BaseModel):
    display_name: Optional[str] = None
    body_part: Optional[str] = None
    severity_weight: Optional[float] = None
