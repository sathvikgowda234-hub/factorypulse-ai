from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import AuditLog, User

router = APIRouter(prefix="/audit", tags=["Audit Trail"])

@router.get("/")
def list_audit_logs(
    action: Optional[str] = Query(None),
    entity_type: Optional[str] = Query(None),
    user_id: Optional[int] = Query(None),
    limit: int = Query(50),
    db: Session = Depends(get_db)
):
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action.contains(action))
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type)
    if user_id:
        query = query.filter(AuditLog.user_id == user_id)

    logs = query.order_by(AuditLog.timestamp.desc()).limit(limit).all()
    output = []
    for log in logs:
        user = db.query(User).filter(User.id == log.user_id).first() if log.user_id else None
        output.append({
            "id": log.id,
            "user_name": user.full_name if user else "System Automated",
            "username": user.username if user else "system",
            "role": user.role if user else "Engine",
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "previous_value": log.previous_value_json,
            "new_value": log.new_value_json,
            "reason": log.reason,
            "ip_address": log.ip_address,
            "timestamp": log.timestamp.strftime("%Y-%m-%d %H:%M:%S UTC")
        })
    return output

