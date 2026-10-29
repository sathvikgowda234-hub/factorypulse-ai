from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import ProductionOrder, ProductionLine, Product, AuditLog
from backend.app.auth import get_current_user

router = APIRouter(prefix="/orders", tags=["Production Orders"])

@router.get("/")
def list_orders(
    line_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    shift: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(ProductionOrder)
    if line_id:
        query = query.filter(ProductionOrder.line_id == line_id)
    if status:
        query = query.filter(ProductionOrder.status == status)
    if shift:
        query = query.filter(ProductionOrder.shift == shift)

    orders = query.order_by(ProductionOrder.created_at.desc()).all()
    output = []
    for o in orders:
        line = db.query(ProductionLine).filter(ProductionLine.id == o.line_id).first()
        prod = db.query(Product).filter(Product.id == o.product_id).first()

        achievement_pct = round((o.produced_quantity / o.target_quantity * 100.0), 1) if o.target_quantity > 0 else 0.0
        discrepancy = round(abs((o.produced_quantity or 0) - (o.erp_quantity or 0)), 1)

        output.append({
            "id": o.id,
            "order_number": o.order_number,
            "line_id": o.line_id,
            "line_name": line.name if line else "Line",
            "line_code": line.code if line else "LINE",
            "product_id": o.product_id,
            "product_name": prod.name if prod else "Product",
            "product_code": prod.code if prod else "PROD",
            "target_quantity": o.target_quantity,
            "produced_quantity": o.produced_quantity,
            "erp_quantity": o.erp_quantity,
            "camera_quantity": o.camera_quantity,
            "achievement_pct": achievement_pct,
            "discrepancy": discrepancy,
            "status": o.status,
            "shift": o.shift,
            "start_time": o.start_time.strftime("%Y-%m-%d %H:%M") if o.start_time else None,
            "end_time": o.end_time.strftime("%Y-%m-%d %H:%M") if o.end_time else None
        })
    return output

@router.post("/create")
def create_order(
    order_number: str = Body(...),
    line_id: int = Body(...),
    product_id: int = Body(...),
    target_quantity: float = Body(...),
    shift: str = Body("Morning"),
    db: Session = Depends(get_db)
):
    existing = db.query(ProductionOrder).filter(ProductionOrder.order_number == order_number).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Order {order_number} already exists.")

    order = ProductionOrder(
        order_number=order_number,
        line_id=line_id,
        product_id=product_id,
        target_quantity=target_quantity,
        produced_quantity=0.0,
        erp_quantity=0.0,
        camera_quantity=0.0,
        status="Scheduled",
        shift=shift,
        start_time=utc_now()
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return {"status": "success", "order_id": order.id, "order_number": order.order_number}

@router.post("/{order_id}/status")
def update_order_status(
    order_id: int,
    status: str = Body(..., embed=True),  # Scheduled, InProgress, Completed, Paused
    db: Session = Depends(get_db)
):
    order = db.query(ProductionOrder).filter(ProductionOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    order.status = status
    if status == "InProgress":
        line = db.query(ProductionLine).filter(ProductionLine.id == order.line_id).first()
        if line:
            line.current_order_id = order.id
            line.current_product_id = order.product_id

    db.commit()
    return {"status": "success", "order_status": order.status}

