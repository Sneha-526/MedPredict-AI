from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.config import settings
from app.ml.model import prediction_model


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: load or train the ML model
    print("🔄 Loading ML model...")
    if prediction_model.load():
        print(f"✅ Model loaded (v{prediction_model.version}, accuracy: {prediction_model.accuracy:.2%})")
    else:
        print("📊 No saved model found. Training on embedded dataset...")
        result = prediction_model.train()
        print(f"✅ Model trained (v{result['version']}, accuracy: {result['accuracy']:.2%}, {result['n_samples']} samples)")
    yield
    print("👋 Shutting down...")


app = FastAPI(
    title="AI Disease Prediction API",
    description="ML-powered disease prediction from symptoms with health analytics",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routes
from app.api.auth import router as auth_router
from app.api.predict import router as predict_router
from app.api.admin import router as admin_router
from app.api.doctors import router as doctors_router

app.include_router(auth_router, prefix="/api/v1")
app.include_router(predict_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(doctors_router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "name": "AI Disease Prediction API",
        "version": "1.0.0",
        "docs": "/docs",
        "model_version": prediction_model.version,
        "model_accuracy": prediction_model.accuracy,
    }


@app.get("/health")
async def health():
    return {"status": "healthy", "model_loaded": prediction_model.model is not None}
