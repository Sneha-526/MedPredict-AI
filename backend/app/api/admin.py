from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from typing import List, Optional
import csv
import io
from app.dependencies import require_admin
from app.database import supabase_admin
from app.models.schemas import DiseaseCreate, DiseaseUpdate, SymptomCreate, SymptomUpdate
from app.ml.model import prediction_model

router = APIRouter(prefix="/admin", tags=["Admin"])


# ─── Dashboard Stats ─────────────────────────────────────────────────────────
@router.get("/stats")
async def get_admin_stats(admin: dict = Depends(require_admin)):
    """Get platform-wide statistics for admin dashboard."""
    users = supabase_admin.table("profiles").select("id", count="exact").execute()
    diseases = supabase_admin.table("diseases").select("id", count="exact").execute()
    symptoms = supabase_admin.table("symptoms").select("id", count="exact").execute()
    predictions = supabase_admin.table("predictions").select("id, created_at, severity, top_diseases", count="exact").execute()

    # Recent predictions
    recent = (
        supabase_admin.table("predictions")
        .select("id, created_at, severity, confidence, top_diseases, input_symptoms")
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    )

    # Disease distribution across all predictions
    disease_dist = {}
    severity_dist = {"mild": 0, "moderate": 0, "severe": 0}
    for p in (predictions.data or []):
        top = p.get("top_diseases", [])
        if top and isinstance(top[0], dict):
            d = top[0].get("disease", "Unknown")
            disease_dist[d] = disease_dist.get(d, 0) + 1
        sev = p.get("severity", "moderate")
        severity_dist[sev] = severity_dist.get(sev, 0) + 1

    return {
        "total_users": users.count or 0,
        "total_diseases": diseases.count or 0,
        "total_symptoms": symptoms.count or 0,
        "total_predictions": predictions.count or 0,
        "recent_predictions": recent.data or [],
        "disease_distribution": disease_dist,
        "severity_distribution": severity_dist,
        "model_version": prediction_model.version,
        "model_accuracy": prediction_model.accuracy,
    }


# ─── Disease Management ──────────────────────────────────────────────────────
@router.get("/diseases")
async def list_diseases(admin: dict = Depends(require_admin)):
    result = supabase_admin.table("diseases").select("*").order("name").execute()
    return {"diseases": result.data or []}


@router.post("/diseases")
async def create_disease(req: DiseaseCreate, admin: dict = Depends(require_admin)):
    data = req.model_dump()
    result = supabase_admin.table("diseases").insert(data).execute()
    return {"disease": result.data[0] if result.data else None}


@router.put("/diseases/{disease_id}")
async def update_disease(disease_id: str, req: DiseaseUpdate, admin: dict = Depends(require_admin)):
    data = {k: v for k, v in req.model_dump().items() if v is not None}
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = supabase_admin.table("diseases").update(data).eq("id", disease_id).execute()
    return {"disease": result.data[0] if result.data else None}


@router.delete("/diseases/{disease_id}")
async def delete_disease(disease_id: str, admin: dict = Depends(require_admin)):
    supabase_admin.table("diseases").delete().eq("id", disease_id).execute()
    return {"message": "Disease deleted"}


# ─── Symptom Management ──────────────────────────────────────────────────────
@router.get("/symptoms")
async def list_symptoms(admin: dict = Depends(require_admin)):
    result = supabase_admin.table("symptoms").select("*").order("name").execute()
    return {"symptoms": result.data or []}


@router.post("/symptoms")
async def create_symptom(req: SymptomCreate, admin: dict = Depends(require_admin)):
    data = req.model_dump()
    result = supabase_admin.table("symptoms").insert(data).execute()
    return {"symptom": result.data[0] if result.data else None}


@router.put("/symptoms/{symptom_id}")
async def update_symptom(symptom_id: str, req: SymptomUpdate, admin: dict = Depends(require_admin)):
    data = {k: v for k, v in req.model_dump().items() if v is not None}
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    result = supabase_admin.table("symptoms").update(data).eq("id", symptom_id).execute()
    return {"symptom": result.data[0] if result.data else None}


@router.delete("/symptoms/{symptom_id}")
async def delete_symptom(symptom_id: str, admin: dict = Depends(require_admin)):
    supabase_admin.table("symptoms").delete().eq("id", symptom_id).execute()
    return {"message": "Symptom deleted"}


# ─── Dataset & Retraining ────────────────────────────────────────────────────
@router.get("/dataset")
async def get_dataset_info(admin: dict = Depends(require_admin)):
    """Get info about the current training dataset."""
    from app.ml.disease_data import DISEASE_SYMPTOM_DATASET, ALL_SYMPTOMS
    return {
        "n_diseases": len(DISEASE_SYMPTOM_DATASET),
        "n_symptoms": len(ALL_SYMPTOMS),
        "diseases": [d[0] for d in DISEASE_SYMPTOM_DATASET],
        "model_version": prediction_model.version,
        "model_accuracy": prediction_model.accuracy,
    }


@router.post("/retrain")
async def retrain_model(admin: dict = Depends(require_admin)):
    """Retrain the ML model."""
    try:
        result = prediction_model.train()

        # Save model version to DB
        supabase_admin.table("model_versions").insert({
            "version": result["version"],
            "accuracy": result["accuracy"],
            "training_rows": result["n_samples"],
            "is_active": True,
        }).execute()

        # Deactivate old versions
        supabase_admin.table("model_versions").update(
            {"is_active": False}
        ).neq("version", result["version"]).execute()

        return {"message": "Model retrained successfully", **result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Training failed: {str(e)}")


@router.post("/dataset/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    admin: dict = Depends(require_admin),
):
    """Upload CSV dataset and retrain model."""
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files accepted")

    content = await file.read()
    text = content.decode("utf-8")
    reader = csv.DictReader(io.StringIO(text))

    extra_data = []
    for row in reader:
        disease = row.get("disease") or row.get("Disease") or row.get("prognosis")
        if not disease:
            continue
        symptoms = []
        for key, val in row.items():
            if key.lower() in ("disease", "prognosis"):
                continue
            if str(val).strip() == "1":
                symptoms.append(key.strip().lower().replace(" ", "_"))
        if symptoms:
            extra_data.append((disease.strip(), symptoms))

    if not extra_data:
        raise HTTPException(status_code=400, detail="No valid data found in CSV")

    result = prediction_model.train(extra_data=extra_data)

    supabase_admin.table("model_versions").insert({
        "version": result["version"],
        "accuracy": result["accuracy"],
        "training_rows": result["n_samples"],
        "is_active": True,
    }).execute()

    return {"message": f"Dataset uploaded ({len(extra_data)} rows) and model retrained", **result}


# ─── Users (admin view) ──────────────────────────────────────────────────────
@router.get("/users")
async def list_users(admin: dict = Depends(require_admin)):
    result = supabase_admin.table("profiles").select("*").order("created_at", desc=True).execute()
    return {"users": result.data or []}


@router.put("/users/{user_id}/role")
async def update_user_role(user_id: str, role: str, admin: dict = Depends(require_admin)):
    if role not in ("user", "admin"):
        raise HTTPException(status_code=400, detail="Role must be 'user' or 'admin'")
    result = supabase_admin.table("profiles").update({"role": role}).eq("id", user_id).execute()
    return {"user": result.data[0] if result.data else None}
