from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    BillOfMaterial, MaterialConsumptionRecord, Product, ProductionOrder,
    VarianceInvestigation
)

router = APIRouter(prefix="/bom", tags=["Bills of Materials & Consumption"])

@router.get("/recipes")
def list_recipes(product_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    query = db.query(BillOfMaterial)
    if product_id:
        query = query.filter(BillOfMaterial.product_id == product_id)
    boms = query.all()
    output = []
    for b in boms:
        prod = db.query(Product).filter(Product.id == b.product_id).first()
        output.append({
            "id": b.id,
            "product_id": b.product_id,
            "product_name": prod.name if prod else "Product",
            "product_code": prod.code if prod else "PROD",
            "version": b.version,
            "component_name": b.component_name,
            "component_code": b.component_code,
            "standard_quantity": b.standard_quantity,
            "uom": b.uom,
            "scrap_factor_pct": b.scrap_factor_pct,
            "effective_date": b.effective_date.strftime("%Y-%m-%d")
        })
    return output

@router.get("/consumption")
def list_material_consumption(order_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    query = db.query(MaterialConsumptionRecord)
    if order_id:
        query = query.filter(MaterialConsumptionRecord.order_id == order_id)
    records = query.order_by(MaterialConsumptionRecord.timestamp.desc()).all()

    output = []
    for r in records:
        order = db.query(ProductionOrder).filter(ProductionOrder.id == r.order_id).first()
        output.append({
            "id": r.id,
            "order_id": r.order_id,
            "order_number": order.order_number if order else "N/A",
            "component_code": r.component_code,
            "component_name": r.component_name,
            "expected_quantity": r.expected_quantity,
            "erp_recorded_quantity": r.erp_recorded_quantity,
            "sensor_recorded_quantity": r.sensor_recorded_quantity,
            "scrap_quantity": r.scrap_quantity,
            "uom": r.uom,
            "variance_abs": r.variance_abs,
            "variance_pct": r.variance_pct,
            "recipe_version": r.recipe_version,
            "data_quality_status": r.data_quality_status,
            "potential_explanation": r.potential_explanation,
            "timestamp": r.timestamp.strftime("%Y-%m-%d %H:%M")
        })
    return output

@router.post("/consumption/{record_id}/start-investigation")
def start_material_investigation(record_id: int, db: Session = Depends(get_db)):
    rec = db.query(MaterialConsumptionRecord).filter(MaterialConsumptionRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Material consumption record not found")

    order = db.query(ProductionOrder).filter(ProductionOrder.id == rec.order_id).first()
    now = utc_now()
    case_count = db.query(VarianceInvestigation).count() + 1
    case_number = f"CASE-MAT-{now.strftime('%Y%m%d')}-{case_count:03d}"

    inv = VarianceInvestigation(
        case_number=case_number,
        title=f"Material Variance: {rec.component_name} on {order.order_number if order else 'Order'}",
        severity="Medium" if rec.variance_pct < 8.0 else "High",
        status="Open",
        line_id=order.line_id if order else 1,
        order_id=rec.order_id,
        event_start=rec.timestamp,
        event_end=now,
        calculated_lost_output=rec.variance_abs,
        observed_discrepancy=f"Expected {rec.expected_quantity} {rec.uom} vs ERP recorded {rec.erp_recorded_quantity} {rec.uom} (Variance: {rec.variance_pct}%).",
        attribution_status="Possible explanation",
        recommended_action="Conduct physical stock audit in raw material staging buffer and inspect dosing pump calibration."
    )
    db.add(inv)
    rec.data_quality_status = "UnderInvestigation"
    db.commit()
    db.refresh(inv)

    return {"status": "created", "case_id": inv.id, "case_number": inv.case_number}

