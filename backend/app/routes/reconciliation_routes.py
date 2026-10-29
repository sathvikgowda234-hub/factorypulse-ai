from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    ReconciliationResult, ProductionOrder, ProductionLine, Product,
    VarianceInvestigation, AuditLog
)
from backend.app.reconciliation import ReconciliationEngine

router = APIRouter(prefix="/reconciliation", tags=["Production Reconciliation"])

@router.get("/")
def list_reconciliation_results(
    line_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    shift: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(ReconciliationResult)
    if line_id:
        query = query.filter(ReconciliationResult.line_id == line_id)
    if status:
        query = query.filter(ReconciliationResult.match_status == status)
    if shift:
        query = query.filter(ReconciliationResult.shift == shift)

    results = query.order_by(ReconciliationResult.created_at.desc()).all()
    output = []
    for r in results:
        order = db.query(ProductionOrder).filter(ProductionOrder.id == r.order_id).first()
        line = db.query(ProductionLine).filter(ProductionLine.id == r.line_id).first()
        product = db.query(Product).filter(Product.id == r.product_id).first()

        # Check if an active investigation case is linked
        active_case = db.query(VarianceInvestigation).filter(
            VarianceInvestigation.reconciliation_id == r.id
        ).first()

        output.append({
            "id": r.id,
            "order_id": r.order_id,
            "order_number": order.order_number if order else "N/A",
            "line_id": r.line_id,
            "line_name": line.name if line else "Line",
            "line_code": line.code if line else "LINE",
            "product_id": r.product_id,
            "product_name": product.name if product else "Product",
            "shift": r.shift,
            "time_window_start": r.time_window_start.strftime("%Y-%m-%d %H:%M"),
            "time_window_end": r.time_window_end.strftime("%Y-%m-%d %H:%M"),
            "uom": r.uom,
            "sensor_quantity": r.sensor_quantity,
            "erp_quantity": r.erp_quantity,
            "camera_quantity": r.camera_quantity,
            "expected_quantity": r.expected_quantity,
            "abs_variance": r.abs_variance_sensor_erp,
            "pct_variance": r.pct_variance_sensor_erp,
            "tolerance_pct": r.tolerance_pct,
            "match_status": r.match_status,
            "primary_cause_category": r.primary_cause_category,
            "data_confidence": r.data_confidence,
            "investigation_status": r.investigation_status,
            "linked_case_number": active_case.case_number if active_case else None,
            "linked_case_id": active_case.id if active_case else None
        })
    return output

@router.post("/run")
def trigger_reconciliation(line_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    """
    Executes automated reconciliation matching physical sensor telemetry against ERP transactions.
    """
    results = ReconciliationEngine.run_reconciliation(db, line_id=line_id)
    return {
        "status": "success",
        "records_reconciled": len(results),
        "message": f"Successfully evaluated reconciliation for {len(results)} active production orders."
    }

@router.get("/{reconciliation_id}")
def get_reconciliation_detail(reconciliation_id: int, db: Session = Depends(get_db)):
    r = db.query(ReconciliationResult).filter(ReconciliationResult.id == reconciliation_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reconciliation result not found")

    order = db.query(ProductionOrder).filter(ProductionOrder.id == r.order_id).first()
    line = db.query(ProductionLine).filter(ProductionLine.id == r.line_id).first()
    product = db.query(Product).filter(Product.id == r.product_id).first()

    # Re-evaluate attribution engine for deep transparency
    attr = ReconciliationEngine.attribute_root_cause(
        sensor_qty=r.sensor_quantity,
        erp_qty=r.erp_quantity,
        camera_qty=r.camera_quantity,
        expected_qty=r.expected_quantity,
        sensor_quality="Valid" if r.data_confidence == "High" else "Degraded",
        machine_status=line.status if line else "Running",
        tolerance_pct=r.tolerance_pct
    )

    # Check for existing investigation case
    active_case = db.query(VarianceInvestigation).filter(
        VarianceInvestigation.reconciliation_id == r.id
    ).first()

    return {
        "id": r.id,
        "order_number": order.order_number if order else "N/A",
        "line_name": line.name if line else "N/A",
        "line_code": line.code if line else "N/A",
        "product_name": product.name if product else "N/A",
        "product_code": product.code if product else "N/A",
        "shift": r.shift,
        "time_window_start": r.time_window_start.isoformat(),
        "time_window_end": r.time_window_end.isoformat(),
        "uom": r.uom,
        "metrics": {
            "sensor_quantity": r.sensor_quantity,
            "erp_quantity": r.erp_quantity,
            "camera_quantity": r.camera_quantity,
            "expected_quantity": r.expected_quantity,
            "abs_variance": r.abs_variance_sensor_erp,
            "pct_variance": r.pct_variance_sensor_erp,
            "tolerance_pct": r.tolerance_pct,
            "reference_source": "ERP Transaction Ledger"
        },
        "status": {
            "match_status": r.match_status,
            "data_confidence": r.data_confidence,
            "investigation_status": r.investigation_status,
            "primary_cause_category": r.primary_cause_category
        },
        "attribution_diagnostics": attr,
        "linked_investigation": {
            "id": active_case.id if active_case else None,
            "case_number": active_case.case_number if active_case else None,
            "status": active_case.status if active_case else None,
            "severity": active_case.severity if active_case else None
        } if active_case else None
    }

@router.post("/{reconciliation_id}/start-investigation")
def start_investigation_from_reconciliation(
    reconciliation_id: int,
    db: Session = Depends(get_db)
):
    r = db.query(ReconciliationResult).filter(ReconciliationResult.id == reconciliation_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Reconciliation record not found")

    # Check if investigation already exists
    existing = db.query(VarianceInvestigation).filter(
        VarianceInvestigation.reconciliation_id == r.id
    ).first()
    if existing:
        return {"status": "exists", "case_id": existing.id, "case_number": existing.case_number}

    now = utc_now()
    case_count = db.query(VarianceInvestigation).count() + 1
    case_number = f"CASE-REC-{now.strftime('%Y%m%d')}-{case_count:03d}"

    order = db.query(ProductionOrder).filter(ProductionOrder.id == r.order_id).first()
    line = db.query(ProductionLine).filter(ProductionLine.id == r.line_id).first()

    attr = ReconciliationEngine.attribute_root_cause(
        sensor_qty=r.sensor_quantity,
        erp_qty=r.erp_quantity,
        camera_qty=r.camera_quantity,
        expected_qty=r.expected_quantity,
        sensor_quality="Valid" if r.data_confidence == "High" else "Degraded",
        machine_status=line.status if line else "Running",
        tolerance_pct=r.tolerance_pct
    )

    inv = VarianceInvestigation(
        reconciliation_id=r.id,
        case_number=case_number,
        title=f"Reconciliation Variance: {order.order_number if order else 'Order'} on {line.name if line else 'Line'}",
        severity="High" if r.pct_variance_sensor_erp > 5.0 else "Medium",
        status="Open",
        line_id=r.line_id,
        order_id=r.order_id,
        event_start=r.time_window_start,
        event_end=r.time_window_end,
        calculated_lost_output=r.abs_variance_sensor_erp,
        observed_discrepancy=f"Physical sensor recorded {r.sensor_quantity} units vs ERP recorded {r.erp_quantity} units (Variance: {r.pct_variance_sensor_erp}%).",
        attribution_status=attr["attribution_status"],
        recommended_action=attr["recommended_action"]
    )
    db.add(inv)
    r.investigation_status = "Open"
    db.commit()
    db.refresh(inv)

    return {"status": "created", "case_id": inv.id, "case_number": inv.case_number}

