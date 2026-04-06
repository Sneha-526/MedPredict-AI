"""
run.py — Quick-start helper for the backend.
Usage:
    python run.py            # Start backend dev server
    python run.py --seed     # Seed DB first, then start backend
"""

import sys
import os
import subprocess

BASE = os.path.dirname(os.path.abspath(__file__))


def run_seed():
    print("🌱 Running database seeder...")
    result = subprocess.run(
        [sys.executable, os.path.join(BASE, "seed.py")],
        cwd=BASE,
    )
    if result.returncode != 0:
        print("❌ Seeding failed. Check errors above.")
        sys.exit(1)


def run_server():
    print("\n🚀 Starting FastAPI dev server on http://localhost:8000")
    print("   Docs: http://localhost:8000/docs\n")
    subprocess.run(
        [
            sys.executable, "-m", "uvicorn",
            "app.main:app",
            "--reload",
            "--host", "0.0.0.0",
            "--port", "8000",
        ],
        cwd=BASE,
    )


if __name__ == "__main__":
    if "--seed" in sys.argv:
        run_seed()
    run_server()
