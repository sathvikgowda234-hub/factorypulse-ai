from backend.app.config import utc_now
import csv
import io
from datetime import datetime
from typing import Optional, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    ReconciliationResult, ProductionOrder, ProductionLine, Machine,
    Sensor, MaterialConsumptionRecord, MaintenanceWorkOrder, VarianceInvestigation,
    Alert
)

router = APIRouter(prefix="/reports", tags=["Reports & Analytics"])

def escape_csv_field(val: Any) -> str:
    """Protects against CSV formula injection."""
    s = str(val) if val is not None else ""
    if s and s[0] in ['=', '+', '-', '@', '\t', '\r']:
        return f"'{s}"
    return s

@router.get("/export/{report_type}")
def export_report_csv(
    report_type: str,
    line_id: Optional[int] = Query(None),
    shift: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """
    Exports filtered reports in CSV format with formula injection protection and metadata headers.
    """
    output = io.StringIO()
    writer = csv.writer(output)

    now_str = utc_now().strftime("%Y-%m-%d %H:%M:%S UTC")
    # Metadata headers
    writer.writerow(["# Application", "FactoryPulse AI — Production Reconciliation & Diagnostics Platform"])
    writer.writerow(["# Report Type", report_type.replace("_", " ").title()])
    writer.writerow(["# Generated At", now_str])
    writer.writerow(["# Filter Line ID", str(line_id or "All Lines")])
    writer.writerow(["# Filter Shift", str(shift or "All Shifts")])
    writer.writerow(["# Data Notice", "Includes verified physical telemetry, ERP transaction ledgers, and synthetic simulation markers."])
    writer.writerow([])

    if report_type == "reconciliation":
        headers = ["Order Number", "Line Code", "Shift", "UoM", "Sensor Qty", "ERP Qty", "Camera Qty", "Abs Variance", "Pct Variance", "Tolerance %", "Match Status", "Primary Cause Category", "Data Confidence"]
        writer.writerow(headers)
        q = db.query(ReconciliationResult)
        if line_id:
            q = q.filter(ReconciliationResult.line_id == line_id)
        if shift:
            q = q.filter(ReconciliationResult.shift == shift)

        for r in q.all():
            order = db.query(ProductionOrder).filter(ProductionOrder.id == r.order_id).first()
            line = db.query(ProductionLine).filter(ProductionLine.id == r.line_id).first()
            writer.writerow([
                escape_csv_field(order.order_number if order else "N/A"),
                escape_csv_field(line.code if line else "N/A"),
                escape_csv_field(r.shift),
                escape_csv_field(r.uom),
                escape_csv_field(r.sensor_quantity),
                escape_csv_field(r.erp_quantity),
                escape_csv_field(r.camera_quantity if r.camera_quantity is not None else "N/A"),
                escape_csv_field(r.abs_variance_sensor_erp),
                escape_csv_field(f"{r.pct_variance_sensor_erp}%"),
                escape_csv_field(f"{r.tolerance_pct}%"),
                escape_csv_field(r.match_status),
                escape_csv_field(r.primary_cause_category),
                escape_csv_field(r.data_confidence)
            ])

    elif report_type == "material_consumption":
        headers = ["Order Number", "Component Code", "Component Name", "Recipe Version", "Expected Qty", "ERP Recorded Qty", "Variance Abs", "Variance Pct", "UoM", "Quality Status"]
        writer.writerow(headers)
        q = db.query(MaterialConsumptionRecord)
        for m in q.all():
            order = db.query(ProductionOrder).filter(ProductionOrder.id == m.order_id).first()
            writer.writerow([
                escape_csv_field(order.order_number if order else "N/A"),
                escape_csv_field(m.component_code),
                escape_csv_field(m.component_name),
                escape_csv_field(m.recipe_version),
                escape_csv_field(m.expected_quantity),
                escape_csv_field(m.erp_recorded_quantity),
                escape_csv_field(m.variance_abs),
                escape_csv_field(f"{m.variance_pct}%"),
                escape_csv_field(m.uom),
                escape_csv_field(m.data_quality_status)
            ])

    elif report_type == "sensor_health":
        headers = ["Sensor Code", "Sensor Name", "Type", "Machine", "Comm Status", "Quality Status", "Last Value", "UoM", "Warning Threshold", "Critical Threshold"]
        writer.writerow(headers)
        q = db.query(Sensor)
        if line_id:
            q = q.filter(Sensor.line_id == line_id)
        for s in q.all():
            m = db.query(Machine).filter(Machine.id == s.machine_id).first()
            writer.writerow([
                escape_csv_field(s.sensor_code),
                escape_csv_field(s.name),
                escape_csv_field(s.sensor_type),
                escape_csv_field(m.name if m else "N/A"),
                escape_csv_field(s.communication_status),
                escape_csv_field(s.quality_status),
                escape_csv_field(s.last_value),
                escape_csv_field(s.uom),
                escape_csv_field(s.warning_threshold),
                escape_csv_field(s.critical_threshold)
            ])

    elif report_type == "cbm_maintenance":
        headers = ["Work Order No", "Machine Name", "Title", "Type", "Priority", "Status", "Trigger Reason", "Reading Value", "Threshold Limit", "Assigned Tech", "Created Date"]
        writer.writerow(headers)
        q = db.query(MaintenanceWorkOrder)
        for wo in q.all():
            m = db.query(Machine).filter(Machine.id == wo.machine_id).first()
            writer.writerow([
                escape_csv_field(wo.work_order_number),
                escape_csv_field(m.name if m else "Machine"),
                escape_csv_field(wo.title),
                escape_csv_field(wo.maintenance_type),
                escape_csv_field(wo.priority),
                escape_csv_field(wo.status),
                escape_csv_field(wo.trigger_reason),
                escape_csv_field(wo.actual_reading_value),
                escape_csv_field(wo.target_threshold),
                escape_csv_field(wo.assigned_technician),
                escape_csv_field(wo.created_at.strftime("%Y-%m-%d"))
            ])

    else:
        # Default orders report
        headers = ["Order Number", "Line", "Product", "Target Qty", "Produced Qty", "ERP Qty", "Status", "Shift"]
        writer.writerow(headers)
        q = db.query(ProductionOrder)
        if line_id:
            q = q.filter(ProductionOrder.line_id == line_id)
        for o in q.all():
            l = db.query(ProductionLine).filter(ProductionLine.id == o.line_id).first()
            writer.writerow([
                escape_csv_field(o.order_number),
                escape_csv_field(l.name if l else "N/A"),
                escape_csv_field(o.product.name if o.product else "N/A"),
                escape_csv_field(o.target_quantity),
                escape_csv_field(o.produced_quantity),
                escape_csv_field(o.erp_quantity),
                escape_csv_field(o.status),
                escape_csv_field(o.shift)
            ])

    csv_data = output.getvalue()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=FactoryPulse_{report_type}_{utc_now().strftime('%Y%m%d_%H%M%S')}.csv"}
    )
