from backend.app.config import utc_now
import json
from datetime import datetime
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    VarianceInvestigation, User, ProductionLine, Machine, ProductionOrder,
    WorkerFaultReport, CorrectionProposal, AuditLog, ReconciliationResult
)
from backend.app.auth import get_current_user

router = APIRouter(prefix="/investigations", tags=["Fault Investigation Workspace"])

@router.get("/")
def list_investigations(
    status: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    line_id: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(VarianceInvestigation)
    if status:
        query = query.filter(VarianceInvestigation.status == status)
    if severity:
        query = query.filter(VarianceInvestigation.severity == severity)
    if line_id:
        query = query.filter(VarianceInvestigation.line_id == line_id)

    cases = query.order_by(VarianceInvestigation.created_at.desc()).all()
    output = []
    for c in cases:
        line = db.query(ProductionLine).filter(ProductionLine.id == c.line_id).first()
        machine = db.query(Machine).filter(Machine.id == c.machine_id).first() if c.machine_id else None
        assigned_user = db.query(User).filter(User.id == c.assigned_to_id).first() if c.assigned_to_id else None

        output.append({
            "id": c.id,
            "case_number": c.case_number,
            "title": c.title,
            "severity": c.severity,
            "status": c.status,
            "line_name": line.name if line else "Line",
            "machine_name": machine.name if machine else "All Machines",
            "assigned_to": assigned_user.full_name if assigned_user else "Unassigned",
            "calculated_lost_output": c.calculated_lost_output,
            "observed_discrepancy": c.observed_discrepancy,
            "attribution_status": c.attribution_status,
            "created_at": c.created_at.strftime("%Y-%m-%d %H:%M")
        })
    return output

@router.get("/{case_id}")
def get_investigation_detail(case_id: int, db: Session = Depends(get_db)):
    c = db.query(VarianceInvestigation).filter(VarianceInvestigation.id == case_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Investigation case not found")

    line = db.query(ProductionLine).filter(ProductionLine.id == c.line_id).first()
    machine = db.query(Machine).filter(Machine.id == c.machine_id).first() if c.machine_id else None
    order = db.query(ProductionOrder).filter(ProductionOrder.id == c.order_id).first() if c.order_id else None
    assigned_user = db.query(User).filter(User.id == c.assigned_to_id).first() if c.assigned_to_id else None

    # Linked worker fault reports
    worker_reports = db.query(WorkerFaultReport).filter(
        WorkerFaultReport.line_id == c.line_id
    ).order_by(WorkerFaultReport.created_at.desc()).limit(5).all()

    # Linked correction proposals
    proposals = db.query(CorrectionProposal).filter(
        CorrectionProposal.case_id == c.id
    ).all()

    return {
        "id": c.id,
        "case_number": c.case_number,
        "title": c.title,
        "severity": c.severity,
        "status": c.status,
        "line_name": line.name if line else "Line",
        "machine_name": machine.name if machine else "All Machines",
        "order_number": order.order_number if order else "N/A",
        "assigned_to_id": c.assigned_to_id,
        "assigned_to_name": assigned_user.full_name if assigned_user else "Unassigned",
        "event_start": c.event_start.isoformat() if c.event_start else None,
        "event_end": c.event_end.isoformat() if c.event_end else None,
        "calculated_lost_output": c.calculated_lost_output,
        "observed_discrepancy": c.observed_discrepancy,
        "attribution_status": c.attribution_status,
        "recommended_action": c.recommended_action,
        "resolution_notes": c.resolution_notes,
        "created_at": c.created_at.isoformat(),
        "candidate_root_causes": json.loads(c.candidate_root_causes_json or "[]"),
        "evidence": json.loads(c.evidence_json or "[]"),
        "linked_worker_reports": [
            {
                "id": wr.id,
                "report_code": wr.report_code,
                "category": wr.category,
                "severity": wr.severity,
                "description": wr.description,
                "status": wr.status,
                "created_at": wr.created_at.strftime("%H:%M:%S")
            }
            for wr in worker_reports
        ],
        "correction_proposals": [
            {
                "id": cp.id,
                "record_type": cp.record_type,
                "original_value": cp.original_value,
                "proposed_value": cp.proposed_value,
                "uom": cp.uom,
                "reason": cp.reason,
                "status": cp.status,
                "created_at": cp.created_at.strftime("%Y-%m-%d %H:%M")
            }
            for cp in proposals
        ]
    }

@router.post("/{case_id}/assign")
def assign_investigator(
    case_id: int,
    user_id: int = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = db.query(VarianceInvestigation).filter(VarianceInvestigation.id == case_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Case not found")

    assignee = db.query(User).filter(User.id == user_id).first()
    if not assignee:
        raise HTTPException(status_code=404, detail="User to assign not found")

    c.assigned_to_id = user_id
    if c.status == "Open":
        c.status = "InReview"

    db.add(AuditLog(
        user_id=current_user.id,
        action="INVESTIGATION_ASSIGNED",
        entity_type="VarianceInvestigation",
        entity_id=str(c.id),
        reason=f"Assigned case {c.case_number} to {assignee.full_name}"
    ))
    db.commit()
    return {"status": "success", "assigned_to": assignee.full_name}

@router.post("/{case_id}/resolve")
def resolve_investigation(
    case_id: int,
    resolution_notes: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = db.query(VarianceInvestigation).filter(VarianceInvestigation.id == case_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Case not found")

    if not resolution_notes.strip():
        raise HTTPException(status_code=400, detail="Resolution notes and justification are required.")

    c.status = "Resolved"
    c.resolution_notes = resolution_notes
    c.closed_at = utc_now()

    # If linked to reconciliation, mark reconciliation resolved as well
    if c.reconciliation_id:
        rec = db.query(ReconciliationResult).filter(ReconciliationResult.id == c.reconciliation_id).first()
        if rec:
            rec.match_status = "Resolved"
            rec.investigation_status = "Resolved"

    db.add(AuditLog(
        user_id=current_user.id,
        action="INVESTIGATION_RESOLVED",
        entity_type="VarianceInvestigation",
        entity_id=str(c.id),
        reason=f"Resolved case {c.case_number}: {resolution_notes}"
    ))
    db.commit()
    return {"status": "success", "message": f"Case {c.case_number} marked as Resolved."}

@router.post("/{case_id}/reopen")
def reopen_investigation(
    case_id: int,
    reason: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    c = db.query(VarianceInvestigation).filter(VarianceInvestigation.id == case_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Case not found")

    if not reason.strip():
        raise HTTPException(status_code=400, detail="Reopening reason is strictly required.")

    c.status = "Reopened"
    c.closed_at = None

    db.add(AuditLog(
        user_id=current_user.id,
        action="INVESTIGATION_REOPENED",
        entity_type="VarianceInvestigation",
        entity_id=str(c.id),
        reason=f"Reopened case {c.case_number}: {reason}"
    ))
    db.commit()
    return {"status": "success", "message": f"Case {c.case_number} has been reopened."}

@router.post("/{case_id}/propose-correction")
def propose_correction(
    case_id: int,
    record_type: str = Body(...),
    original_value: float = Body(...),
    proposed_value: float = Body(...),
    reason: str = Body(...),
    uom: str = Body("units"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Creates a formal correction proposal. Never silently overwrites records.
    """
    c = db.query(VarianceInvestigation).filter(VarianceInvestigation.id == case_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Case not found")

    proposal = CorrectionProposal(
        case_id=c.id,
        record_type=record_type,
        record_id=c.order_id or 1,
        proposed_by_id=current_user.id,
        original_value=original_value,
        proposed_value=proposed_value,
        uom=uom,
        reason=reason,
        evidence_summary=c.observed_discrepancy,
        status="Pending"
    )
    db.add(proposal)
    db.flush()

    db.add(AuditLog(
        user_id=current_user.id,
        action="CORRECTION_PROPOSED",
        entity_type="CorrectionProposal",
        entity_id=str(proposal.id),
        previous_value_json=json.dumps({"val": original_value}),
        new_value_json=json.dumps({"val": proposed_value}),
        reason=f"Proposed adjustment for case {c.case_number}: {reason}"
    ))
    db.commit()
    return {"status": "success", "proposal_id": proposal.id}

@router.post("/corrections/{proposal_id}/decide")
def decide_correction_proposal(
    proposal_id: int,
    decision: str = Body(..., embed=True),  # Approved or Rejected
    rejection_reason: Optional[str] = Body(None, embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["Administrator", "ProductionManager"]:
        raise HTTPException(status_code=403, detail="Only Managers or Admins can approve corrections.")

    p = db.query(CorrectionProposal).filter(CorrectionProposal.id == proposal_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Proposal not found")

    if decision == "Approved":
        p.status = "Approved"
        p.approved_by_id = current_user.id
        p.executed_at = utc_now()

        # Update order ERP quantity if it was an ERP correction
        case = db.query(VarianceInvestigation).filter(VarianceInvestigation.id == p.case_id).first()
        if case and case.order_id:
            order = db.query(ProductionOrder).filter(ProductionOrder.id == case.order_id).first()
            if order:
                order.erp_quantity = p.proposed_value

        action = "CORRECTION_APPROVED"
    else:
        p.status = "Rejected"
        p.rejection_reason = rejection_reason or "Disapproved by manager"
        action = "CORRECTION_REJECTED"

    db.add(AuditLog(
        user_id=current_user.id,
        action=action,
        entity_type="CorrectionProposal",
        entity_id=str(p.id),
        reason=f"Manager {current_user.full_name} {decision.lower()} proposal {p.id}. {rejection_reason or ''}"
    ))
    db.commit()
    return {"status": "success", "decision": decision}

