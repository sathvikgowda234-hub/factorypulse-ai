from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    WorkerFaultReport, User, ProductionLine, Machine, ProductionOrder,
    VarianceInvestigation, Alert, AuditLog
)
from backend.app.schemas import WorkerFaultReportCreate
from backend.app.auth import get_current_user

router = APIRouter(prefix="/worker", tags=["Worker Fault Reports"])

@router.get("/reports")
def list_worker_reports(
    line_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(WorkerFaultReport)
    if line_id:
        query = query.filter(WorkerFaultReport.line_id == line_id)
    if status:
        query = query.filter(WorkerFaultReport.status == status)
    if severity:
        query = query.filter(WorkerFaultReport.severity == severity)

    reports = query.order_by(WorkerFaultReport.created_at.desc()).all()
    output = []
    for r in reports:
        reporter = db.query(User).filter(User.id == r.reporter_id).first()
        line = db.query(ProductionLine).filter(ProductionLine.id == r.line_id).first()
        machine = db.query(Machine).filter(Machine.id == r.machine_id).first() if r.machine_id else None

        output.append({
            "id": r.id,
            "report_code": r.report_code,
            "reporter_name": reporter.full_name if reporter else "Operator",
            "line_name": line.name if line else "Line",
            "machine_name": machine.name if machine else "All Machines",
            "category": r.category,
            "severity": r.severity,
            "description": r.description,
            "photo_data_url": r.photo_data_url,
            "production_impact": r.production_impact,
            "status": r.status,
            "rejection_reason": r.rejection_reason,
            "resolution_notes": r.resolution_notes,
            "created_at": r.created_at.strftime("%Y-%m-%d %H:%M:%S")
        })
    return output

@router.post("/reports/submit")
def submit_fault_report(
    report: WorkerFaultReportCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    now = utc_now()
    count = db.query(WorkerFaultReport).count() + 1
    report_code = f"REP-{now.strftime('%Y%m%d')}-{count:03d}"

    new_report = WorkerFaultReport(
        report_code=report_code,
        reporter_id=current_user.id,
        line_id=report.line_id,
        machine_id=report.machine_id,
        order_id=report.order_id,
        category=report.category,
        severity=report.severity,
        description=report.description,
        photo_data_url=report.photo_data_url,
        production_impact=report.production_impact or "Line halted",
        status="Submitted",
        created_at=now,
        updated_at=now
    )
    db.add(new_report)
    db.flush()

    # Create associated notification Alert for production managers
    alert_count = db.query(Alert).count() + 1
    alert = Alert(
        alert_code=f"ALT-REP-{now.strftime('%H%M%S')}-{alert_count:03d}",
        alert_type="WorkerReport",
        severity=report.severity,
        line_id=report.line_id,
        machine_id=report.machine_id,
        order_id=report.order_id,
        timestamp=now,
        title=f"Worker Fault Report {report_code}: {report.category}",
        description=f"Operator {current_user.full_name} reported '{report.description}' with impact: {report.production_impact}",
        supporting_evidence="Worker physical observation submitted via operator terminal."
    )
    db.add(alert)

    db.add(AuditLog(
        user_id=current_user.id,
        action="WORKER_FAULT_SUBMITTED",
        entity_type="WorkerFaultReport",
        entity_id=str(new_report.id),
        reason=f"Operator submitted report {report_code} ({report.category})"
    ))
    db.commit()
    db.refresh(new_report)

    return {
        "status": "success",
        "report_id": new_report.id,
        "report_code": new_report.report_code,
        "message": f"Fault report {new_report.report_code} submitted successfully to manager queue."
    }

@router.post("/reports/{report_id}/acknowledge")
def acknowledge_report(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    r = db.query(WorkerFaultReport).filter(WorkerFaultReport.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")

    r.status = "Acknowledged"
    r.updated_at = utc_now()

    db.add(AuditLog(
        user_id=current_user.id,
        action="WORKER_FAULT_ACKNOWLEDGED",
        entity_type="WorkerFaultReport",
        entity_id=str(r.id),
        reason=f"Manager {current_user.full_name} acknowledged report {r.report_code}"
    ))
    db.commit()
    return {"status": "success", "message": f"Report {r.report_code} acknowledged."}

@router.post("/reports/{report_id}/reject")
def reject_report(
    report_id: int,
    rejection_reason: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not rejection_reason.strip():
        raise HTTPException(status_code=400, detail="A documented rejection reason is strictly required.")

    r = db.query(WorkerFaultReport).filter(WorkerFaultReport.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")

    r.status = "Rejected"
    r.rejection_reason = rejection_reason
    r.updated_at = utc_now()

    db.add(AuditLog(
        user_id=current_user.id,
        action="WORKER_FAULT_REJECTED",
        entity_type="WorkerFaultReport",
        entity_id=str(r.id),
        reason=f"Manager {current_user.full_name} rejected report {r.report_code}: {rejection_reason}"
    ))
    db.commit()
    return {"status": "success", "message": f"Report {r.report_code} rejected with documented reason."}

@router.post("/reports/{report_id}/resolve")
def resolve_report(
    report_id: int,
    resolution_notes: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not resolution_notes.strip():
        raise HTTPException(status_code=400, detail="Resolution notes are required.")

    r = db.query(WorkerFaultReport).filter(WorkerFaultReport.id == report_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Report not found")

    r.status = "Resolved"
    r.resolution_notes = resolution_notes
    r.updated_at = utc_now()

    db.add(AuditLog(
        user_id=current_user.id,
        action="WORKER_FAULT_RESOLVED",
        entity_type="WorkerFaultReport",
        entity_id=str(r.id),
        reason=f"Resolved report {r.report_code}: {resolution_notes}"
    ))
    db.commit()
    return {"status": "success", "message": f"Report {r.report_code} resolved."}

