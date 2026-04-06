"""
ML model training and inference for disease prediction.
Uses RandomForestClassifier with symptom binary encoding.
"""

import os
import json
import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import cross_val_score
from datetime import datetime
from typing import List, Dict, Tuple, Optional

from app.ml.disease_data import ALL_SYMPTOMS, DISEASE_SYMPTOM_DATASET, DISEASE_INFO


class DiseasePredictionModel:
    def __init__(self, model_dir: str = "app/ml/saved_models"):
        self.model_dir = model_dir
        self.model: Optional[RandomForestClassifier] = None
        self.label_encoder: Optional[LabelEncoder] = None
        self.symptom_list: List[str] = ALL_SYMPTOMS
        self.version: str = "1.0.0"
        self.accuracy: float = 0.0
        os.makedirs(model_dir, exist_ok=True)

    def _encode_symptoms(self, symptoms: List[str]) -> np.ndarray:
        """Convert a list of symptom names to a binary feature vector."""
        vector = np.zeros(len(self.symptom_list))
        for symptom in symptoms:
            symptom_clean = symptom.strip().lower().replace(" ", "_")
            if symptom_clean in self.symptom_list:
                idx = self.symptom_list.index(symptom_clean)
                vector[idx] = 1
        return vector

    def _build_training_data(self, extra_data: List[Tuple[str, List[str]]] = None):
        """Build X, y matrices from embedded dataset + any extra data."""
        dataset = list(DISEASE_SYMPTOM_DATASET)
        if extra_data:
            dataset.extend(extra_data)

        # Augment: create multiple samples per disease with slight variations
        X_rows = []
        y_labels = []
        for disease, symptoms in dataset:
            # Original sample
            vec = self._encode_symptoms(symptoms)
            X_rows.append(vec)
            y_labels.append(disease)

            # Augmented: subsets of symptoms (at least 2)
            if len(symptoms) >= 3:
                for _ in range(3):
                    n = max(2, np.random.randint(len(symptoms) - 1, len(symptoms) + 1))
                    n = min(n, len(symptoms))
                    sampled = list(np.random.choice(symptoms, size=n, replace=False))
                    vec2 = self._encode_symptoms(sampled)
                    X_rows.append(vec2)
                    y_labels.append(disease)

        return np.array(X_rows), np.array(y_labels)

    def train(self, extra_data: List[Tuple[str, List[str]]] = None) -> Dict:
        """Train the model and save to disk."""
        X, y = self._build_training_data(extra_data)

        self.label_encoder = LabelEncoder()
        y_encoded = self.label_encoder.fit_transform(y)

        self.model = RandomForestClassifier(
            n_estimators=200,
            max_depth=20,
            min_samples_split=3,
            min_samples_leaf=1,
            random_state=42,
            n_jobs=-1,
            class_weight="balanced",
        )
        self.model.fit(X, y_encoded)

        # Cross-validation accuracy
        # Find minimum samples per class to set safe CV folds
        counts = pd.Series(y_encoded).value_counts()
        min_samples = counts.min()
        cv_folds = min(5, min_samples)
        
        if cv_folds > 1:
            scores = cross_val_score(self.model, X, y_encoded, cv=cv_folds, scoring="accuracy")
            self.accuracy = float(np.mean(scores))
        else:
            # If any class has only 1 sample, fallback to training accuracy as a proxy
            self.accuracy = float(self.model.score(X, y_encoded))
            
        self.version = datetime.now().strftime("%Y%m%d_%H%M%S")

        # Save model artifacts
        joblib.dump(self.model, os.path.join(self.model_dir, "model.pkl"))
        joblib.dump(self.label_encoder, os.path.join(self.model_dir, "label_encoder.pkl"))
        with open(os.path.join(self.model_dir, "metadata.json"), "w") as f:
            json.dump({
                "version": self.version,
                "accuracy": self.accuracy,
                "n_symptoms": len(self.symptom_list),
                "n_diseases": len(self.label_encoder.classes_),
                "n_training_samples": len(X),
                "trained_at": datetime.now().isoformat(),
            }, f, indent=2)

        return {
            "version": self.version,
            "accuracy": self.accuracy,
            "n_samples": len(X),
            "n_diseases": len(self.label_encoder.classes_),
        }

    def load(self) -> bool:
        """Load saved model from disk. Returns True if successful."""
        model_path = os.path.join(self.model_dir, "model.pkl")
        encoder_path = os.path.join(self.model_dir, "label_encoder.pkl")
        meta_path = os.path.join(self.model_dir, "metadata.json")

        if not os.path.exists(model_path):
            return False

        self.model = joblib.load(model_path)
        self.label_encoder = joblib.load(encoder_path)
        if os.path.exists(meta_path):
            with open(meta_path) as f:
                meta = json.load(f)
                self.version = meta.get("version", "unknown")
                self.accuracy = meta.get("accuracy", 0.0)
        return True

    def predict(
        self,
        symptoms: List[str],
        severity: str = "moderate",
        duration_days: int = 1,
        top_n: int = 5,
    ) -> Dict:
        """Predict diseases from symptoms. Returns top N predictions with metadata."""
        if self.model is None:
            if not self.load():
                # Train on embedded data if no saved model
                self.train()

        vec = self._encode_symptoms(symptoms).reshape(1, -1)
        probabilities = self.model.predict_proba(vec)[0]

        # Adjust probabilities based on severity and duration
        severity_multiplier = {"mild": 0.8, "moderate": 1.0, "severe": 1.2}.get(severity, 1.0)
        duration_factor = min(1.0 + (duration_days - 1) * 0.02, 1.3)

        adjusted_probs = probabilities * severity_multiplier * duration_factor
        # Normalize
        total = adjusted_probs.sum()
        if total > 0:
            adjusted_probs = adjusted_probs / total

        # Get top N indices
        top_indices = np.argsort(adjusted_probs)[::-1][:top_n]

        results = []
        for idx in top_indices:
            disease_name = self.label_encoder.inverse_transform([idx])[0]
            confidence = float(adjusted_probs[idx])
            if confidence < 0.01:
                continue

            info = DISEASE_INFO.get(disease_name, {})
            results.append({
                "disease": disease_name,
                "confidence": round(confidence, 4),
                "description": info.get("description", ""),
                "risk_level": info.get("risk_level", "medium"),
                "specialist": info.get("specialist", "General Physician"),
                "prevention_tips": info.get("prevention_tips", []),
                "icon_emoji": info.get("icon_emoji", "🏥"),
            })

        # Generate recommendations based on top disease
        recommendations = self._generate_recommendations(results, severity, duration_days)

        return {
            "top_diseases": results,
            "recommendations": recommendations,
            "confidence": results[0]["confidence"] if results else 0.0,
            "model_version": self.version,
        }

    def _generate_recommendations(
        self, diseases: List[Dict], severity: str, duration_days: int
    ) -> List[str]:
        """Generate contextual health recommendations."""
        recs = []
        if not diseases:
            return ["Please consult a healthcare professional for proper diagnosis."]

        top = diseases[0]
        risk = top.get("risk_level", "medium")

        if risk == "critical":
            recs.append("⚠️ URGENT: Please seek immediate medical attention.")
            recs.append(f"Visit a {top['specialist']} as soon as possible.")
        elif risk == "high":
            recs.append(f"📋 Schedule an appointment with a {top['specialist']} within the next few days.")
        else:
            recs.append(f"💡 Consider consulting a {top['specialist']} if symptoms persist.")

        if severity == "severe":
            recs.append("🏥 Given the severity, please do not delay medical consultation.")
        if duration_days > 7:
            recs.append("⏰ Symptoms lasting over a week warrant professional evaluation.")
        if duration_days > 3:
            recs.append("📝 Keep a symptom diary to help your doctor diagnose accurately.")

        recs.append("💧 Stay hydrated and get adequate rest.")
        recs.append("⚕️ This is an AI prediction — always confirm with a medical professional.")

        return recs

    def get_all_symptoms(self) -> List[Dict]:
        """Return all symptoms with body map info."""
        from app.ml.disease_data import SYMPTOM_BODY_MAP

        symptom_to_body_part = {}
        for part, syms in SYMPTOM_BODY_MAP.items():
            for s in syms:
                symptom_to_body_part[s] = part

        return [
            {
                "name": s,
                "display_name": s.replace("_", " ").title(),
                "body_part": symptom_to_body_part.get(s, "general"),
            }
            for s in self.symptom_list
        ]


# Singleton instance
prediction_model = DiseasePredictionModel()
