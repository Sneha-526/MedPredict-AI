"""
Seed script to populate the database with initial diseases and symptoms,
and create an admin user.
"""

import os
import sys

# Add parent directory for imports
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import supabase, supabase_admin
from app.ml.disease_data import ALL_SYMPTOMS, DISEASE_SYMPTOM_DATASET, DISEASE_INFO, SYMPTOM_BODY_MAP


def seed_diseases():
    """Insert all diseases from the dataset into the database."""
    print("🏥 Seeding diseases...")
    for disease_name, symptoms in DISEASE_SYMPTOM_DATASET:
        info = DISEASE_INFO.get(disease_name, {})
        data = {
            "name": disease_name,
            "description": info.get("description", ""),
            "risk_level": info.get("risk_level", "medium"),
            "prevention_tips": info.get("prevention_tips", []),
            "specialist": info.get("specialist", "General Physician"),
            "icon_emoji": info.get("icon_emoji", "🏥"),
        }
        try:
            supabase_admin.table("diseases").upsert(data, on_conflict="name").execute()
            print(f"  ✅ {disease_name}")
        except Exception as e:
            print(f"  ❌ {disease_name}: {e}")


def seed_symptoms():
    """Insert all symptoms into the database."""
    print("\n🩺 Seeding symptoms...")
    # Build body part mapping
    symptom_to_part = {}
    for part, syms in SYMPTOM_BODY_MAP.items():
        for s in syms:
            symptom_to_part[s] = part

    for symptom in ALL_SYMPTOMS:
        data = {
            "name": symptom,
            "display_name": symptom.replace("_", " ").title(),
            "body_part": symptom_to_part.get(symptom, "general"),
            "severity_weight": 1.0,
        }
        try:
            supabase_admin.table("symptoms").upsert(data, on_conflict="name").execute()
        except Exception as e:
            print(f"  ❌ {symptom}: {e}")

    print(f"  ✅ {len(ALL_SYMPTOMS)} symptoms seeded")


def seed_admin():
    """Create an admin user."""
    print("\n👤 Creating admin user...")
    admin_email = "admin@diseaseprediction.com"
    admin_password = "Admin@123456"

    try:
        result = supabase_admin.auth.admin.create_user({
            "email": admin_email,
            "password": admin_password,
            "email_confirm": True,
            "user_metadata": {
                "full_name": "System Admin",
                "role": "admin",
            },
        })
        if result.user:
            # Update profile role to admin
            supabase_admin.table("profiles").update(
                {"role": "admin", "full_name": "System Admin"}
            ).eq("id", result.user.id).execute()
            print(f"  ✅ Admin created: {admin_email} / {admin_password}")
        else:
            print("  ❌ Failed to create admin")
    except Exception as e:
        if "already been registered" in str(e).lower() or "already exists" in str(e).lower():
            print(f"  ℹ️  Admin user already exists: {admin_email}")
            # Ensure role is admin
            profiles = supabase_admin.table("profiles").select("id").eq("email", admin_email).execute()
            if profiles.data:
                supabase_admin.table("profiles").update({"role": "admin"}).eq("id", profiles.data[0]["id"]).execute()
                print("  ✅ Ensured admin role")
        else:
            print(f"  ❌ Error: {e}")


def main():
    print("=" * 50)
    print("🌱 Disease Prediction Database Seeder")
    print("=" * 50)

    seed_diseases()
    seed_symptoms()
    seed_admin()

    print("\n" + "=" * 50)
    print("✅ Seeding complete!")
    print("=" * 50)
    print("\n📧 Admin Login:")
    print("   Email: admin@diseaseprediction.com")
    print("   Password: Admin@123456")


if __name__ == "__main__":
    main()
