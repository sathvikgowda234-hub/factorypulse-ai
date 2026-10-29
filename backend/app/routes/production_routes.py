from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    ProductionLine, Machine, Sensor, ProductionOrder, ProductionCountRecord, Product
)

router = APIRouter(prefix="/production", tags=["Live Production"])

@router.get("/lines")
def list_production_lines(db: Session = Depends(get_db)):
    lines = db.query(ProductionLine).all()
    output = []
    for line in lines:
        order = db.query(ProductionOrder).filter(ProductionOrder.id == line.current_order_id).first() if line.current_order_id else None
        product = db.query(Product).filter(Product.id == line.current_product_id).first() if line.current_product_id else None
        machines = db.query(Machine).filter(Machine.line_id == line.id).all()
        sensors = db.query(Sensor).filter(Sensor.line_id == line.id).all()

        output.append({
            "id": line.id,
            "name": line.name,
            "code": line.code,
            "status": line.status,
            "target_rate_per_min": line.target_rate_per_min,
            "tolerance_pct": line.tolerance_pct,
            "current_order": {
                "id": order.id if order else None,
                "order_number": order.order_number if order else "N/A",
                "product_name": product.name if product else "N/A",
                "product_code": product.code if product else "N/A",
                "target_quantity": order.target_quantity if order else 0,
                "produced_quantity": order.produced_quantity if order else 0,
                "erp_quantity": order.erp_quantity if order else 0,
                "camera_quantity": order.camera_quantity if order else 0,
                "shift": order.shift if order else "Morning"
            } if order else None,
            "machines_count": len(machines),
            "sensors_count": len(sensors)
        })
    return output

@router.get("/lines/{line_id}")
def get_line_detail(line_id: int, db: Session = Depends(get_db)):
    line = db.query(ProductionLine).filter(ProductionLine.id == line_id).first()
    if not line:
        raise HTTPException(status_code=404, detail="Production line not found")

    order = db.query(ProductionOrder).filter(ProductionOrder.id == line.current_order_id).first() if line.current_order_id else None
    product = db.query(Product).filter(Product.id == line.current_product_id).first() if line.current_product_id else None
    machines = db.query(Machine).filter(Machine.line_id == line.id).all()

    # Telemetry for machines
    machines_data = []
    for m in machines:
        m_sensors = db.query(Sensor).filter(Sensor.machine_id == m.id).all()
        machines_data.append({
            "id": m.id,
            "name": m.name,
            "code": m.code,
            "machine_type": m.machine_type,
            "status": m.status,
            "operating_hours": m.operating_hours,
            "rated_speed_ppm": m.rated_speed_ppm,
            "temp_threshold_c": m.temp_threshold_c,
            "vibration_threshold_mm_s": m.vibration_threshold_mm_s,
            "total_downtime_minutes": m.total_downtime_minutes,
            "sensors": [
                {
                    "id": s.id,
                    "sensor_code": s.sensor_code,
                    "name": s.name,
                    "sensor_type": s.sensor_type,
                    "uom": s.uom,
                    "last_value": s.last_value,
                    "communication_status": s.communication_status,
                    "quality_status": s.quality_status,
                    "is_fault_injected": s.is_fault_injected
                }
                for s in m_sensors
            ]
        })

    # Time-series records for cumulative (Graph A) and production rate (Graph B)
    records = db.query(ProductionCountRecord).filter(
        ProductionCountRecord.line_id == line.id
    ).order_by(ProductionCountRecord.timestamp.desc()).limit(35).all()
    records = list(reversed(records))

    graph_data = [
        {
            "timestamp": r.timestamp.strftime("%H:%M:%S"),
            "time_iso": r.timestamp.isoformat(),
            # Graph A: Cumulative Production (Actual vs Expected vs ERP)
            "cumulative_actual": r.cumulative_sensor_count,
            "cumulative_expected": r.cumulative_expected_count,
            "cumulative_erp": r.cumulative_erp_count,
            # Graph B: Production Rate (Actual rate vs Target rate)
            "actual_rate": r.actual_rate,
            "target_rate": r.target_rate,
            # Annotations & Events
            "event_type": r.event_type,
            "notes": r.notes,
            "is_stopped": r.event_type in ["jam", "starvation"] or r.actual_rate == 0.0
        }
        for r in records
    ]

    return {
        "line": {
            "id": line.id,
            "name": line.name,
            "code": line.code,
            "status": line.status,
            "target_rate_per_min": line.target_rate_per_min,
            "tolerance_pct": line.tolerance_pct
        },
        "order": {
            "id": order.id if order else None,
            "order_number": order.order_number if order else "N/A",
            "product_name": product.name if product else "N/A",
            "product_code": product.code if product else "N/A",
            "target_quantity": order.target_quantity if order else 0,
            "produced_quantity": order.produced_quantity if order else 0,
            "erp_quantity": order.erp_quantity if order else 0,
            "camera_quantity": order.camera_quantity if order else 0,
            "shift": order.shift if order else "Morning",
            "start_time": order.start_time.isoformat() if order and order.start_time else None
        } if order else None,
        "machines": machines_data,
        "graphs": graph_data
    }

