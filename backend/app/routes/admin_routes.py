from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import ProductionLine, Machine, Sensor, Product, User, AuditLog
from backend.app.auth import hash_password, get_current_user

router = APIRouter(prefix="/admin", tags=["Administration & Settings"])

@router.get("/lines")
def admin_get_lines(db: Session = Depends(get_db)):
    return db.query(ProductionLine).all()

@router.post("/lines/create")
def admin_create_line(
    name: str = Body(...),
    code: str = Body(...),
    target_rate_per_min: float = Body(60.0),
    tolerance_pct: float = Body(3.0),
    db: Session = Depends(get_db)
):
    line = ProductionLine(
        factory_id=1,
        name=name,
        code=code,
        target_rate_per_min=target_rate_per_min,
        tolerance_pct=tolerance_pct,
        status="Running"
    )
    db.add(line)
    db.commit()
    db.refresh(line)
    return {"status": "success", "line_id": line.id}

@router.put("/lines/{line_id}")
def admin_update_line(
    line_id: int,
    name: Optional[str] = Body(None),
    target_rate_per_min: Optional[float] = Body(None),
    tolerance_pct: Optional[float] = Body(None),
    status: Optional[str] = Body(None),
    db: Session = Depends(get_db)
):
    line = db.query(ProductionLine).filter(ProductionLine.id == line_id).first()
    if not line:
        raise HTTPException(status_code=404, detail="Line not found")

    if name:
        line.name = name
    if target_rate_per_min is not None:
        line.target_rate_per_min = target_rate_per_min
    if tolerance_pct is not None:
        line.tolerance_pct = tolerance_pct
    if status:
        line.status = status

    db.commit()
    return {"status": "success", "line": line.name}

@router.put("/machines/{machine_id}/thresholds")
def admin_update_machine_thresholds(
    machine_id: int,
    temp_threshold_c: float = Body(...),
    vibration_threshold_mm_s: float = Body(...),
    db: Session = Depends(get_db)
):
    m = db.query(Machine).filter(Machine.id == machine_id).first()
    if not m:
        raise HTTPException(status_code=404, detail="Machine not found")

    m.temp_threshold_c = temp_threshold_c
    m.vibration_threshold_mm_s = vibration_threshold_mm_s
    db.commit()
    return {"status": "success", "message": f"Updated health limits for {m.name}"}

@router.get("/users")
def admin_get_users(db: Session = Depends(get_db)):
    users = db.query(User).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "email": u.email,
            "full_name": u.full_name,
            "role": u.role,
            "department": u.department,
            "is_active": u.is_active,
            "created_at": u.created_at.strftime("%Y-%m-%d")
        }
        for u in users
    ]

@router.post("/users/create")
def admin_create_user(
    username: str = Body(...),
    email: str = Body(...),
    full_name: str = Body(...),
    password: str = Body(...),
    role: str = Body("Operator"),
    department: str = Body("Manufacturing"),
    db: Session = Depends(get_db)
):
    existing = db.query(User).filter(User.username == username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    u = User(
        username=username,
        email=email,
        full_name=full_name,
        password_hash=hash_password(password),
        role=role,
        department=department,
        is_active=True
    )
    db.add(u)
    db.commit()
    return {"status": "success", "user_id": u.id, "username": u.username}

