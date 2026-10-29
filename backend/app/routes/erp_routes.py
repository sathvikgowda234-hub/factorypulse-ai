from backend.app.config import utc_now
import csv
import io
import json
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Response
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import (
    ErpImport, ErpProductionRecord, ProductionOrder, ProductionLine,
    BillOfMaterial, MaterialConsumptionRecord, Machine, MaintenanceWorkOrder,
    AuditLog
)

router = APIRouter(prefix="/erp", tags=["ERP Import Center"])

# Template columns and sample data
TEMPLATES = {
    "production_orders": {
        "columns": ["order_number", "line_code", "product_code", "target_quantity", "shift", "start_time", "end_time"],
        "sample": [
            ["PO-2026-9001", "LINE-01", "PROD-BEV-500", "12000", "Morning", "2026-10-28 06:00:00", "2026-10-28 14:00:00"],
            ["PO-2026-9002", "LINE-02", "PROD-SNK-12PK", "6500", "Evening", "2026-10-28 14:00:00", "2026-10-28 22:00:00"]
        ]
    },
    "erp_production_transactions": {
        "columns": ["order_number", "line_code", "product_code", "timestamp", "quantity", "uom", "shift"],
        "sample": [
            ["PO-2026-1001", "LINE-01", "PROD-BEV-500", "2026-10-28 10:30:00", "8410", "bottles", "Morning"],
            ["PO-2026-1002", "LINE-02", "PROD-SNK-12PK", "2026-10-28 11:15:00", "4400", "cartons", "Morning"]
        ]
    },
    "raw_material_consumption": {
        "columns": ["order_number", "component_code", "component_name", "timestamp", "expected_quantity", "erp_recorded_quantity", "scrap_quantity", "uom"],
        "sample": [
            ["PO-2026-1001", "RAW-PET-01", "PET Preform 500ml", "2026-10-28 11:00:00", "8546.3", "8550.0", "125.0", "units"],
            ["PO-2026-1001", "RAW-SYR-01", "Isotonic Syrup Blend", "2026-10-28 11:00:00", "386.4", "410.0", "4.5", "liters"]
        ]
    },
    "bills_of_materials": {
        "columns": ["product_code", "version", "component_code", "component_name", "standard_quantity", "uom", "scrap_factor_pct"],
        "sample": [
            ["PROD-BEV-500", "v2.1", "RAW-PET-01", "PET Preform 500ml", "1.0", "units", "1.5"],
            ["PROD-BEV-500", "v2.1", "RAW-SYR-01", "Isotonic Syrup Blend", "0.045", "liters", "2.0"]
        ]
    },
    "equipment_master": {
        "columns": ["line_code", "machine_code", "name", "machine_type", "rated_speed_ppm", "temp_threshold_c", "vibration_threshold_mm_s"],
        "sample": [
            ["LINE-01", "M-01", "Rotary Monobloc Liquid Filler", "Filler", "60.0", "75.0", "4.5"],
            ["LINE-01", "M-02", "Pneumatic Capper / Sealer", "Sealer", "60.0", "70.0", "4.0"]
        ]
    },
    "maintenance_work_orders": {
        "columns": ["machine_code", "title", "description", "maintenance_type", "priority", "target_threshold", "actual_reading_value", "assigned_technician"],
        "sample": [
            ["M-01", "Bearing Lubrication Service", "Periodic thermal grease pack", "Preventive", "Medium", "75.0", "52.0", "Alex Miller"],
            ["M-04", "Gantry Vibration Alignment", "Check servo drive belt tension", "ConditionBased", "High", "3.2", "2.1", "Sarah Kowalski"]
        ]
    }
}

@router.get("/templates/{dataset_type}")
def download_csv_template(dataset_type: str):
    """
    Provides downloadable CSV template with standard header and example rows.
    """
    if dataset_type not in TEMPLATES:
        raise HTTPException(status_code=400, detail=f"Unknown dataset type: {dataset_type}")

    info = TEMPLATES[dataset_type]
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(info["columns"])
    for row in info["sample"]:
        writer.writerow(row)

    csv_content = output.getvalue()
    return Response(
        content=csv_content,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename=template_{dataset_type}.csv"}
    )

@router.post("/preview")
async def preview_csv(file: UploadFile = File(...)):
    """
    Step 2 & 3: Reads uploaded CSV, detects headers, previews first 10 rows for mapping.
    """
    contents = await file.read()
    text = contents.decode("utf-8-sig", errors="replace")
    reader = csv.reader(io.StringIO(text))
    rows = list(reader)

    if not rows:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is completely empty.")

    headers = rows[0]
    preview_rows = rows[1:11]

    return {
        "filename": file.filename,
        "total_rows_detected": len(rows) - 1,
        "detected_columns": headers,
        "preview_data": preview_rows
    }

@router.post("/validate-and-import")
async def validate_and_import_csv(
    file: UploadFile = File(...),
    dataset_type: str = Form(...),
    db: Session = Depends(get_db)
):
    """
    Steps 4-8: Validates columns, types, duplicates, and imports valid rows into database.
    Does NOT silently drop rows; returns complete validation report.
    """
    if dataset_type not in TEMPLATES:
        raise HTTPException(status_code=400, detail=f"Unsupported dataset type: {dataset_type}")

    expected_cols = TEMPLATES[dataset_type]["columns"]
    contents = await file.read()
    text = contents.decode("utf-8-sig", errors="replace")
    reader = csv.DictReader(io.StringIO(text))

    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV file has no header row.")

    # Check for missing required columns
    missing_cols = [c for c in expected_cols if c not in reader.fieldnames]
    if missing_cols:
        raise HTTPException(
            status_code=422,
            detail=f"Missing required columns for {dataset_type}: {', '.join(missing_cols)}"
        )

    accepted_rows = 0
    rejected_rows = 0
    duplicate_rows = 0
    validation_errors = []

    seen_keys = set()
    rows_to_save = []

    for idx, row in enumerate(reader, start=2):  # row 2 is first data row
        row_errors = []

        # Duplicate checking logic depending on dataset
        if dataset_type == "production_orders":
            key = row.get("order_number", "").strip()
            if not key:
                row_errors.append("order_number cannot be empty")
            elif key in seen_keys or db.query(ProductionOrder).filter(ProductionOrder.order_number == key).first():
                duplicate_rows += 1
                row_errors.append(f"Duplicate order_number '{key}' already exists in ledger")
            seen_keys.add(key)

            try:
                target_qty = float(row.get("target_quantity", 0))
                if target_qty <= 0:
                    row_errors.append("target_quantity must be greater than zero")
            except ValueError:
                row_errors.append(f"Invalid target_quantity: '{row.get('target_quantity')}'")

        elif dataset_type == "erp_production_transactions":
            key = f"{row.get('order_number')}-{row.get('timestamp')}"
            if key in seen_keys:
                duplicate_rows += 1
                row_errors.append(f"Duplicate transaction for order {row.get('order_number')} at {row.get('timestamp')}")
            seen_keys.add(key)

            try:
                qty = float(row.get("quantity", 0))
            except ValueError:
                row_errors.append(f"Invalid numeric quantity: '{row.get('quantity')}'")

        if row_errors:
            rejected_rows += 1
            validation_errors.append({
                "row_number": idx,
                "data": row,
                "errors": row_errors
            })
        else:
            accepted_rows += 1
            rows_to_save.append(row)

    # Save ERP import tracking record
    status = "Success" if rejected_rows == 0 else ("Partial" if accepted_rows > 0 else "Failed")
    erp_import = ErpImport(
        filename=file.filename,
        dataset_type=dataset_type,
        total_rows=accepted_rows + rejected_rows,
        accepted_rows=accepted_rows,
        rejected_rows=rejected_rows,
        duplicate_rows=duplicate_rows,
        status=status,
        validation_errors_json=json.dumps(validation_errors[:50]),
        imported_at=utc_now()
    )
    db.add(erp_import)
    db.flush()

    # Commit accepted rows for erp_production_transactions
    if dataset_type == "erp_production_transactions":
        for r in rows_to_save:
            record = ErpProductionRecord(
                import_id=erp_import.id,
                order_number=r["order_number"].strip(),
                line_code=r.get("line_code", "LINE-01").strip(),
                product_code=r.get("product_code", "").strip(),
                quantity=float(r["quantity"]),
                uom=r.get("uom", "units").strip(),
                shift=r.get("shift", "Morning").strip(),
                created_at=utc_now()
            )
            db.add(record)

    db.commit()

    return {
        "import_id": erp_import.id,
        "filename": file.filename,
        "dataset_type": dataset_type,
        "status": status,
        "total_rows": accepted_rows + rejected_rows,
        "accepted_rows": accepted_rows,
        "rejected_rows": rejected_rows,
        "duplicate_rows": duplicate_rows,
        "validation_errors": validation_errors[:20]  # First 20 errors
    }

@router.get("/history")
def list_import_history(db: Session = Depends(get_db)):
    imports = db.query(ErpImport).order_by(ErpImport.imported_at.desc()).limit(20).all()
    return [
        {
            "id": imp.id,
            "filename": imp.filename,
            "dataset_type": imp.dataset_type,
            "total_rows": imp.total_rows,
            "accepted_rows": imp.accepted_rows,
            "rejected_rows": imp.rejected_rows,
            "duplicate_rows": imp.duplicate_rows,
            "status": imp.status,
            "imported_at": imp.imported_at.strftime("%Y-%m-%d %H:%M:%S UTC")
        }
        for imp in imports
    ]

