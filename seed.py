import sys
import os

# Add current workspace root to Python path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from backend.app.database import engine, Base, SessionLocal
import backend.app.models
from backend.app.seed_data import seed_database

def run_seed():
    print("=" * 60)
    print("FactoryPulse AI - Database Initialization & Seed Utility")
    print("=" * 60)
    print("Creating tables if not present...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        print("Database ready and populated successfully!")
        print("\nDemo Accounts:")
        print("  - Administrator:      admin / admin123")
        print("  - Production Manager: manager / manager123")
        print("  - Operator:           operator / operator123")
    finally:
        db.close()
    print("=" * 60)

if __name__ == "__main__":
    run_seed()

