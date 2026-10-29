from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import Alert, User, VarianceInvestigation, ProductionLine, Machine, AuditLog
from backend.app.auth import get_current_user

router = APIRouter(prefix="/alerts", tags=["Central Alert Center"])

@router.get("/")
def list_alerts(
    severity: Optional[str] = Query(None),
    alert_type: Optional[str] = Query(None),
    line_id: Optional[int] = Query(None),
    is_resolved: Optional[bool] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(Alert)
    if severity:
        query = query.filter(Alert.severity == severity)
    if alert_type:
        query = query.filter(Alert.alert_type == alert_type)
    if line_id:
        query = query.filter(Alert.line_id == line_id)
    if is_resolved is not None:
        query = query.filter(Alert.is_resolved == is_resolved)

    alerts = query.order_by(Alert.timestamp.desc()).all()
    output = []
    for a in alerts:
        line = db.query(ProductionLine).filter(ProductionLine.id == a.line_id).first() if a.line_id else None
        machine = db.query(Machine).filter(Machine.id == a.machine_id).first() if a.machine_id else None

        output.append({
            "id": a.id,
            "alert_code": a.alert_code,
            "alert_type": a.alert_type,
            "severity": a.severity,
            "title": a.title,
            "description": a.description,
            "supporting_evidence": a.supporting_evidence,
            "line_name": line.name if line else "Plant-wide",
            "machine_name": machine.name if machine else "All",
            "timestamp": a.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            "is_acknowledged": a.is_acknowledged,
            "is_resolved": a.is_resolved,
            "dismiss_reason": a.dismiss_reason,
            "related_case_id": a.related_case_id
        })
    return output

@router.post("/{alert_id}/acknowledge")
def acknowledge_alert(
    alert_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found")

    a.is_acknowledged = True
    a.acknowledged_by_id = current_user.id
    a.acknowledged_at = utc_now()

    db.add(AuditLog(
        user_id=current_user.id,
        action="ALERT_ACKNOWLEDGED",
        entity_type="Alert",
        entity_id=str(a.id),
        reason=f"User {current_user.full_name} acknowledged alert {a.alert_code}"
    ))
    db.commit()
    return {"status": "success", "message": f"Alert {a.alert_code} acknowledged."}

@router.post("/{alert_id}/resolve")
def resolve_alert(
    alert_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found")

    a.is_resolved = True
    a.resolved_by_id = current_user.id
    a.resolved_at = utc_now()

    db.add(AuditLog(
        user_id=current_user.id,
        action="ALERT_RESOLVED",
        entity_type="Alert",
        entity_id=str(a.id),
        reason=f"User {current_user.full_name} resolved alert {a.alert_code}"
    ))
    db.commit()
    return {"status": "success", "message": f"Alert {a.alert_code} marked as resolved."}

@router.post("/{alert_id}/dismiss")
def dismiss_alert(
    alert_id: int,
    reason: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not reason.strip():
        raise HTTPException(status_code=400, detail="A documented dismissal reason is strictly required.")

    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found")

    a.is_resolved = True
    a.dismiss_reason = reason
    a.resolved_by_id = current_user.id
    a.resolved_at = utc_now()

    db.add(AuditLog(
        user_id=current_user.id,
        action="ALERT_DISMISSED",
        entity_type="Alert",
        entity_id=str(a.id),
        reason=f"Dismissed alert {a.alert_code}: {reason}"
    ))
    db.commit()
    return {"status": "success", "message": f"Alert {a.alert_code} dismissed with documented reason."}

@router.post("/{alert_id}/open-investigation")
def open_investigation_from_alert(
    alert_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    a = db.query(Alert).filter(Alert.id == alert_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Alert not found")

    if a.related_case_id:
        return {"status": "exists", "case_id": a.related_case_id}

    now = utc_now()
    case_count = db.query(VarianceInvestigation).count() + 1
    case_number = f"CASE-ALT-{now.strftime('%Y%m%d')}-{case_count:03d}"

    inv = VarianceInvestigation(
        case_number=case_number,
        title=f"Investigation: {a.title}",
        severity=a.severity,
        status="Open",
        line_id=a.line_id or 1,
        machine_id=a.machine_id,
        order_id=a.order_id,
        event_start=a.timestamp,
        event_end=now,
        observed_discrepancy=f"{a.description}\nEvidence: {a.supporting_evidence}",
        attribution_status="Under investigation",
        recommended_action="Review telemetry logs and inspect machine physically."
    )
    db.add(inv)
    db.flush()

    a.related_case_id = inv.id
    a.is_acknowledged = True

    db.add(AuditLog(
        user_id=current_user.id,
        action="INVESTIGATION_OPENED_FROM_ALERT",
        entity_type="Alert",
        entity_id=str(a.id),
        reason=f"Opened investigation {case_number} from alert {a.alert_code}"
    ))
    db.commit()

    return {"status": "created", "case_id": inv.id, "case_number": inv.case_number}

