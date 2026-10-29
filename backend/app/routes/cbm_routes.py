from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import Machine, MaintenanceWorkOrder, User, AuditLog
from backend.app.cbm_engine import ConditionBasedMaintenanceEngine
from backend.app.auth import get_current_user

router = APIRouter(prefix="/cbm", tags=["Condition-Based Maintenance"])

@router.get("/machine-health")
def list_all_machine_health(line_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    query = db.query(Machine)
    if line_id:
        query = query.filter(Machine.line_id == line_id)
    machines = query.all()

    return [ConditionBasedMaintenanceEngine.evaluate_machine_health(db, m.id) for m in machines]

@router.get("/machine-health/{machine_id}")
def get_machine_health_detail(machine_id: int, db: Session = Depends(get_db)):
    return ConditionBasedMaintenanceEngine.evaluate_machine_health(db, machine_id)

@router.get("/work-orders")
def list_work_orders(
    machine_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(MaintenanceWorkOrder)
    if machine_id:
        query = query.filter(MaintenanceWorkOrder.machine_id == machine_id)
    if status:
        query = query.filter(MaintenanceWorkOrder.status == status)

    orders = query.order_by(MaintenanceWorkOrder.created_at.desc()).all()
    output = []
    for wo in orders:
        m = db.query(Machine).filter(Machine.id == wo.machine_id).first()
        output.append({
            "id": wo.id,
            "work_order_number": wo.work_order_number,
            "machine_id": wo.machine_id,
            "machine_name": m.name if m else "Machine",
            "machine_code": m.code if m else "M",
            "title": wo.title,
            "description": wo.description,
            "maintenance_type": wo.maintenance_type,
            "priority": wo.priority,
            "status": wo.status,
            "trigger_reason": wo.trigger_reason,
            "detected_condition_summary": wo.detected_condition_summary,
            "target_threshold": wo.target_threshold,
            "actual_reading_value": wo.actual_reading_value,
            "assigned_technician": wo.assigned_technician,
            "due_date": wo.due_date.strftime("%Y-%m-%d") if wo.due_date else None,
            "created_at": wo.created_at.strftime("%Y-%m-%d %H:%M"),
            "completed_at": wo.completed_at.strftime("%Y-%m-%d %H:%M") if wo.completed_at else None
        })
    return output

@router.post("/work-orders/create-from-condition")
def create_work_order_from_condition(
    machine_id: int = Body(...),
    condition_title: str = Body(...),
    description: str = Body(...),
    severity: str = Body("High"),
    reading_value: float = Body(...),
    threshold_value: float = Body(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    wo = ConditionBasedMaintenanceEngine.create_work_order_from_cbm(
        db=db,
        machine_id=machine_id,
        condition_title=condition_title,
        description=description,
        severity=severity,
        reading_value=reading_value,
        threshold_value=threshold_value,
        creator_id=current_user.id
    )

    db.add(AuditLog(
        user_id=current_user.id,
        action="CBM_WORK_ORDER_CREATED",
        entity_type="MaintenanceWorkOrder",
        entity_id=str(wo.id),
        reason=f"Created work order {wo.work_order_number} for condition {condition_title}"
    ))
    db.commit()

    return {"status": "success", "work_order_id": wo.id, "work_order_number": wo.work_order_number}

@router.post("/work-orders/{wo_id}/complete")
def complete_work_order(
    wo_id: int,
    completion_notes: str = Body(..., embed=True),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    wo = db.query(MaintenanceWorkOrder).filter(MaintenanceWorkOrder.id == wo_id).first()
    if not wo:
        raise HTTPException(status_code=404, detail="Work order not found")

    wo.status = "Completed"
    wo.completed_at = utc_now()
    wo.completion_notes = completion_notes

    db.add(AuditLog(
        user_id=current_user.id,
        action="WORK_ORDER_COMPLETED",
        entity_type="MaintenanceWorkOrder",
        entity_id=str(wo.id),
        reason=f"Technician closed work order {wo.work_order_number}: {completion_notes}"
    ))
    db.commit()
    return {"status": "success", "message": f"Work order {wo.work_order_number} closed."}

