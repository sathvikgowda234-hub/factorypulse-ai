from backend.app.config import utc_now
from datetime import datetime, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    ProductionLine, Machine, Sensor, ProductionOrder, ProductionCountRecord,
    ReconciliationResult, WorkerFaultReport, Alert, MaintenanceWorkOrder,
    VarianceInvestigation
)

router = APIRouter(prefix="/dashboard", tags=["Executive Dashboard"])

@router.get("/overview")
def get_dashboard_overview(
    line_id: Optional[int] = Query(None),
    shift: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Returns unified executive dashboard KPIs and graph datasets.
    All metrics are derived from shared database tables.
    """
    # Filter base queries
    line_query = db.query(ProductionLine)
    machine_query = db.query(Machine)
    order_query = db.query(ProductionOrder)
    sensor_query = db.query(Sensor)

    if line_id:
        line_query = line_query.filter(ProductionLine.id == line_id)
        machine_query = machine_query.filter(Machine.line_id == line_id)
        order_query = order_query.filter(ProductionOrder.line_id == line_id)
        sensor_query = sensor_query.filter(Sensor.line_id == line_id)

    if shift:
        order_query = order_query.filter(ProductionOrder.shift == shift)

    lines = line_query.all()
    machines = machine_query.all()
    orders = order_query.all()
    sensors = sensor_query.all()

    # KPI 1 & 2: Total Recorded vs Expected Production
    total_recorded = sum(o.produced_quantity or 0.0 for o in orders)
    total_expected = sum(o.target_quantity or 0.0 for o in orders)
    achievement_pct = round((total_recorded / total_expected * 100.0), 1) if total_expected > 0 else 0.0

    # KPI 3 & 4: Machine states
    running_machines = sum(1 for m in machines if m.status == "Running")
    stopped_machines = sum(1 for m in machines if m.status in ["Stopped", "Disrupted"])

    # KPI 5: Active disruptions
    active_disruptions = sum(1 for l in lines if l.status in ["Stopped", "Disrupted"])

    # KPI 6: Unreconciled ERP Discrepancies
    rec_query = db.query(ReconciliationResult)
    if line_id:
        rec_query = rec_query.filter(ReconciliationResult.line_id == line_id)
    reconciliations = rec_query.all()
    unreconciled_discrepancies = sum(1 for r in reconciliations if r.match_status in ["VarianceDetected", "DataQualityConcern", "InvestigationRequired"])

    # KPI 7: Suspected sensor faults
    suspected_sensor_faults = sum(1 for s in sensors if s.quality_status != "Valid" or s.is_fault_injected)

    # KPI 8: Unresolved worker reports
    rep_query = db.query(WorkerFaultReport).filter(WorkerFaultReport.status.in_(["Submitted", "Acknowledged", "UnderInvestigation"]))
    if line_id:
        rep_query = rep_query.filter(WorkerFaultReport.line_id == line_id)
    unresolved_worker_reports = rep_query.count()

    # KPI 9: Machines requiring inspection (high temp, vibration, or alert)
    machines_requiring_inspection = 0
    for m in machines:
        m_sensors = [s for s in sensors if s.machine_id == m.id]
        has_warning = any(
            (s.sensor_type == "temperature" and s.last_value >= (m.temp_threshold_c or 75) * 0.9) or
            (s.sensor_type == "vibration" and s.last_value >= (m.vibration_threshold_mm_s or 4.5) * 0.9)
            for s in m_sensors
        )
        if has_warning or m.status == "Stopped":
            machines_requiring_inspection += 1

    # KPI 10: Estimated production loss
    inv_query = db.query(VarianceInvestigation)
    if line_id:
        inv_query = inv_query.filter(VarianceInvestigation.line_id == line_id)
    estimated_loss_units = sum(inv.calculated_lost_output or 0.0 for inv in inv_query.all())

    # Time-series Production Graph Data (Last 30 records for Line 1 or selected line)
    target_line_id = line_id or 1
    prod_records = db.query(ProductionCountRecord).filter(
        ProductionCountRecord.line_id == target_line_id
    ).order_by(ProductionCountRecord.timestamp.desc()).limit(30).all()
    prod_records = list(reversed(prod_records))

    timeseries_data = [
        {
            "timestamp": r.timestamp.strftime("%H:%M:%S"),
            "actual_rate": r.actual_rate,
            "target_rate": r.target_rate,
            "cumulative_actual": r.cumulative_sensor_count,
            "cumulative_expected": r.cumulative_expected_count,
            "cumulative_erp": r.cumulative_erp_count,
            "event_type": r.event_type
        }
        for r in prod_records
    ]

    # Variances by line comparison
    line_variances = []
    for l in db.query(ProductionLine).all():
        l_order = db.query(ProductionOrder).filter(ProductionOrder.id == l.current_order_id).first()
        l_sensor = l_order.produced_quantity if l_order else 0.0
        l_erp = l_order.erp_quantity if l_order else 0.0
        l_cam = l_order.camera_quantity if l_order else 0.0
        line_variances.append({
            "line_name": l.name,
            "line_code": l.code,
            "sensor_count": l_sensor,
            "erp_count": l_erp,
            "camera_count": l_cam,
            "abs_variance": round(abs(l_sensor - l_erp), 1),
            "status": l.status
        })

    # Sensor Quality Summary breakdown
    sensor_quality_breakdown = {
        "Valid": sum(1 for s in sensors if s.quality_status == "Valid"),
        "Suspect": sum(1 for s in sensors if s.quality_status == "Suspect"),
        "Invalid": sum(1 for s in sensors if s.quality_status == "Invalid"),
        "Missing": sum(1 for s in sensors if s.quality_status == "Missing"),
        "Stale": sum(1 for s in sensors if s.quality_status == "Stale")
    }

    # Recent Alerts (last 5)
    recent_alerts = db.query(Alert).order_by(Alert.timestamp.desc()).limit(5).all()
    alerts_data = [
        {
            "id": a.id,
            "alert_code": a.alert_code,
            "type": a.alert_type,
            "severity": a.severity,
            "title": a.title,
            "description": a.description,
            "timestamp": a.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            "is_acknowledged": a.is_acknowledged,
            "is_resolved": a.is_resolved
        }
        for a in recent_alerts
    ]

    # Pending Maintenance Work Orders (last 5)
    recent_work_orders = db.query(MaintenanceWorkOrder).filter(
        MaintenanceWorkOrder.status.in_(["Open", "InProgress"])
    ).order_by(MaintenanceWorkOrder.created_at.desc()).limit(5).all()
    work_orders_data = [
        {
            "id": wo.id,
            "work_order_number": wo.work_order_number,
            "machine_name": wo.machine.name if wo.machine else "Machine",
            "title": wo.title,
            "priority": wo.priority,
            "status": wo.status,
            "maintenance_type": wo.maintenance_type,
            "created_at": wo.created_at.strftime("%Y-%m-%d %H:%M")
        }
        for wo in recent_work_orders
    ]

    return {
        "kpis": {
            "total_production_recorded": round(total_recorded, 0),
            "expected_production": round(total_expected, 0),
            "production_achievement_pct": achievement_pct,
            "running_machines": running_machines,
            "stopped_machines": stopped_machines,
            "active_disruptions": active_disruptions,
            "unreconciled_discrepancies": unreconciled_discrepancies,
            "suspected_sensor_faults": suspected_sensor_faults,
            "unresolved_worker_reports": unresolved_worker_reports,
            "machines_requiring_inspection": machines_requiring_inspection,
            "estimated_production_loss": round(estimated_loss_units, 0),
            "last_sync_timestamp": utc_now().strftime("%Y-%m-%d %H:%M:%S UTC")
        },
        "timeseries_data": timeseries_data,
        "line_variances": line_variances,
        "sensor_quality_summary": sensor_quality_breakdown,
        "recent_alerts": alerts_data,
        "recent_work_orders": work_orders_data
    }

