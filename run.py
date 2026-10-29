import sys
import os
import uvicorn

# Add current workspace root to Python path
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from backend.app.database import engine, Base, SessionLocal
import backend.app.models
from backend.app.seed_data import seed_database

def check_setup():
    print("=" * 70)
    print(" FACTORYPULSE AI - INDUSTRIAL PRODUCTION RECONCILIATION & CBM")
    print(" 'Connecting physical production with trusted enterprise records'")
    print("=" * 70)
    
    # 1. Ensure DB & Tables exist
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
        
    dist_index = os.path.join(os.path.abspath(os.path.dirname(__file__)), "dist", "index.html")
    if os.path.exists(dist_index):
        print("[OK] Pre-built styled React frontend found in /dist.")
    else:
        print("[!] Warning: /dist folder not found. Run 'npm run build' to bundle frontend.")
        
    print("\n[OK] Unified Server starting on http://0.0.0.0:8000")
    print("    - Local machine:   http://localhost:8000")
    print("    - Local Network:   http://0.0.0.0:8000 (replace 0.0.0.0 with your WiFi IP)")
    print("    - REST API Docs:   http://localhost:8000/docs")
    print("    - Live WebSockets: ws://localhost:8000/ws")
    print("\nDemo Accounts:")
    print("  - Administrator:      admin    / admin123")
    print("  - Production Manager: manager  / manager123")
    print("  - Operator:           operator / operator123")
    print("=" * 70 + "\n")

if __name__ == "__main__":
    check_setup()
    uvicorn.run("backend.app.main:app", host="0.0.0.0", port=8000, reload=False)

