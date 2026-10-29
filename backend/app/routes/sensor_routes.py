from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import Sensor, SensorReading, Machine, ProductionLine, AuditLog
from backend.app.sensor_diagnostics import SensorDiagnosticsEngine

router = APIRouter(prefix="/sensors", tags=["Sensor Monitoring & Diagnostics"])

@router.get("/")
def list_sensors(
    line_id: Optional[int] = Query(None),
    machine_id: Optional[int] = Query(None),
    sensor_type: Optional[str] = Query(None),
    quality_status: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    query = db.query(Sensor)
    if line_id:
        query = query.filter(Sensor.line_id == line_id)
    if machine_id:
        query = query.filter(Sensor.machine_id == machine_id)
    if sensor_type:
        query = query.filter(Sensor.sensor_type == sensor_type)
    if quality_status:
        query = query.filter(Sensor.quality_status == quality_status)

    sensors = query.all()
    output = []
    for s in sensors:
        machine = db.query(Machine).filter(Machine.id == s.machine_id).first()
        line = db.query(ProductionLine).filter(ProductionLine.id == s.line_id).first()

        # Count invalid or suspect readings in last 24h
        bad_count = db.query(SensorReading).filter(
            SensorReading.sensor_id == s.id,
            SensorReading.quality_flag.in_(["Suspect", "Invalid", "Missing", "Stale"])
        ).count()

        output.append({
            "id": s.id,
            "sensor_code": s.sensor_code,
            "name": s.name,
            "sensor_type": s.sensor_type,
            "uom": s.uom,
            "machine_id": s.machine_id,
            "machine_name": machine.name if machine else "Machine",
            "line_id": s.line_id,
            "line_name": line.name if line else "Line",
            "last_value": s.last_value,
            "reading_min": s.reading_min,
            "reading_max": s.reading_max,
            "warning_threshold": s.warning_threshold,
            "critical_threshold": s.critical_threshold,
            "communication_status": s.communication_status,
            "quality_status": s.quality_status,
            "is_fault_injected": s.is_fault_injected,
            "fault_type": s.fault_type,
            "last_seen_at": s.last_seen_at.strftime("%Y-%m-%d %H:%M:%S UTC") if s.last_seen_at else "Never",
            "invalid_reading_count": bad_count
        })
    return output

@router.get("/{sensor_id}")
def get_sensor_detail(sensor_id: int, db: Session = Depends(get_db)):
    sensor = db.query(Sensor).filter(Sensor.id == sensor_id).first()
    if not sensor:
        raise HTTPException(status_code=404, detail="Sensor not found")

    machine = db.query(Machine).filter(Machine.id == sensor.machine_id).first()
    line = db.query(ProductionLine).filter(ProductionLine.id == sensor.line_id).first()

    # Fetch last 30 readings
    readings = db.query(SensorReading).filter(
        SensorReading.sensor_id == sensor.id
    ).order_by(SensorReading.timestamp.desc()).limit(30).all()

    return {
        "id": sensor.id,
        "sensor_code": sensor.sensor_code,
        "name": sensor.name,
        "sensor_type": sensor.sensor_type,
        "uom": sensor.uom,
        "machine_name": machine.name if machine else "N/A",
        "line_name": line.name if line else "N/A",
        "last_value": sensor.last_value,
        "reading_min": sensor.reading_min,
        "reading_max": sensor.reading_max,
        "warning_threshold": sensor.warning_threshold,
        "critical_threshold": sensor.critical_threshold,
        "communication_status": sensor.communication_status,
        "quality_status": sensor.quality_status,
        "is_fault_injected": sensor.is_fault_injected,
        "fault_type": sensor.fault_type,
        "last_seen_at": sensor.last_seen_at.isoformat() if sensor.last_seen_at else None,
        "historical_readings": [
            {
                "id": r.id,
                "timestamp": r.timestamp.strftime("%H:%M:%S"),
                "raw_value": r.raw_value,
                "validated_value": r.validated_value,
                "quality_flag": r.quality_flag,
                "quality_reason": r.quality_reason
            }
            for r in reversed(readings)
        ]
    }

@router.get("/diagnostics/audit")
def audit_all_sensors(db: Session = Depends(get_db)):
    return SensorDiagnosticsEngine.audit_sensor_health(db)

