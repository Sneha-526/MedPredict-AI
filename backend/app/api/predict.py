from fastapi import APIRouter, Depends, HTTPException
from typing import List
from app.dependencies import get_current_user
from app.database import supabase_admin
from app.models.schemas import PredictRequest, PredictResponse, FeedbackRequest
from app.ml.model import prediction_model

router = APIRouter(prefix="/predict", tags=["Predictions"])


@router.get("/symptoms")
async def get_symptoms():
    """Get all available symptoms grouped by body part."""
    symptoms = prediction_model.get_all_symptoms()
    # Group by body_part
    grouped = {}
    for s in symptoms:
        part = s["body_part"]
        if part not in grouped:
            grouped[part] = []
        grouped[part].append(s)
    return {"symptoms": grouped, "total": len(symptoms)}


@router.post("/", response_model=PredictResponse)
async def predict_disease(req: PredictRequest, current_user: dict = Depends(get_current_user)):
    """Predict diseases based on symptoms."""
    if not req.symptoms or len(req.symptoms) < 1:
        raise HTTPException(status_code=400, detail="At least 1 symptom is required")

    result = prediction_model.predict(
        symptoms=req.symptoms,
        severity=req.severity,
        duration_days=req.duration_days,
        top_n=5,
    )

    # Save prediction to database
    prediction_data = {
        "user_id": current_user["id"],
        "input_symptoms": req.symptoms,
        "severity": req.severity,
        "duration_days": req.duration_days,
        "top_diseases": result["top_diseases"],
        "confidence": result["confidence"],
        "recommendations": result["recommendations"],
    }

    db_result = supabase_admin.table("predictions").insert(prediction_data).execute()
    prediction_id = db_result.data[0]["id"] if db_result.data else "unknown"

    return PredictResponse(
        prediction_id=prediction_id,
        top_diseases=result["top_diseases"],
        recommendations=result["recommendations"],
        confidence=result["confidence"],
        model_version=result["model_version"],
    )


@router.get("/history")
async def get_prediction_history(
    limit: int = 20,
    offset: int = 0,
    current_user: dict = Depends(get_current_user),
):
    """Get current user's prediction history."""
    result = (
        supabase_admin.table("predictions")
        .select("*")
        .eq("user_id", current_user["id"])
        .order("created_at", desc=True)
        .range(offset, offset + limit - 1)
        .execute()
    )

    count_result = (
        supabase_admin.table("predictions")
        .select("id", count="exact")
        .eq("user_id", current_user["id"])
        .execute()
    )

    return {
        "predictions": result.data or [],
        "total": count_result.count or 0,
        "limit": limit,
        "offset": offset,
    }


@router.get("/history/{prediction_id}")
async def get_prediction_detail(
    prediction_id: str,
    current_user: dict = Depends(get_current_user),
):
    """Get a specific prediction detail."""
    result = (
        supabase_admin.table("predictions")
        .select("*")
        .eq("id", prediction_id)
        .eq("user_id", current_user["id"])
        .single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Prediction not found")

    return result.data


@router.post("/history/{prediction_id}/feedback")
async def submit_feedback(
    prediction_id: str,
    req: FeedbackRequest,
    current_user: dict = Depends(get_current_user),
):
    """Submit feedback for a prediction."""
    # Verify prediction belongs to user
    pred = (
        supabase_admin.table("predictions")
        .select("id")
        .eq("id", prediction_id)
        .eq("user_id", current_user["id"])
        .single()
        .execute()
    )
    if not pred.data:
        raise HTTPException(status_code=404, detail="Prediction not found")

    feedback_data = {
        "prediction_id": prediction_id,
        "user_id": current_user["id"],
        "rating": req.rating,
        "actual_disease": req.actual_disease,
        "comment": req.comment,
    }

    result = supabase_admin.table("feedback").upsert(feedback_data).execute()
    return {"message": "Feedback submitted", "data": result.data}


@router.get("/stats")
async def get_user_stats(current_user: dict = Depends(get_current_user)):
    """Get user's prediction statistics."""
    predictions = (
        supabase_admin.table("predictions")
        .select("*")
        .eq("user_id", current_user["id"])
        .order("created_at", desc=True)
        .execute()
    )

    data = predictions.data or []
    total = len(data)

    # Analyze diseases
    disease_counts = {}
    severity_counts = {"mild": 0, "moderate": 0, "severe": 0}
    monthly_counts = {}

    for p in data:
        # Top disease
        top_diseases = p.get("top_diseases", [])
        if top_diseases:
            d = top_diseases[0]["disease"] if isinstance(top_diseases[0], dict) else top_diseases[0]
            disease_counts[d] = disease_counts.get(d, 0) + 1

        # Severity
        sev = p.get("severity", "moderate")
        severity_counts[sev] = severity_counts.get(sev, 0) + 1

        # Monthly
        date = p.get("created_at", "")[:7]  # YYYY-MM
        if date:
            monthly_counts[date] = monthly_counts.get(date, 0) + 1

    return {
        "total_predictions": total,
        "disease_distribution": disease_counts,
        "severity_distribution": severity_counts,
        "monthly_trend": monthly_counts,
        "recent_predictions": data[:5],
    }
