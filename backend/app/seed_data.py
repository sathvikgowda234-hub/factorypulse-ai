from backend.app.config import utc_now
import random
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from backend.app.models import (
    User, Factory, ProductionLine, Machine, Product, ProductionOrder,
    Sensor, SensorReading, ProductionCountRecord, BillOfMaterial,
    MaterialConsumptionRecord, ReconciliationResult, VarianceInvestigation,
    Alert, MaintenanceWorkOrder, AuditLog, SimulationState, CameraSession
)
from backend.app.auth import hash_password
from backend.app.reconciliation import ReconciliationEngine

def seed_database(db: Session):
    """
    Seeds comprehensive realistic synthetic data across all manufacturing entities.
    Idempotent: skips if users already exist.
    """
    if db.query(User).first():
        return

    print("Seeding FactoryPulse AI industrial database...")
    now = utc_now()

    # 1. Users & Roles
    users = [
        User(
            username="admin",
            email="admin@factorypulse.ai",
            full_name="Elena Rostova (Operations Director)",
            password_hash=hash_password("admin123"),
            role="Administrator",
            department="Executive Operations"
        ),
        User(
            username="manager",
            email="manager@factorypulse.ai",
            full_name="Marcus Vance (Production Manager)",
            password_hash=hash_password("manager123"),
            role="ProductionManager",
            department="Plant Operations"
        ),
        User(
            username="operator",
            email="operator@factorypulse.ai",
            full_name="David Chen (Senior Line Operator)",
            password_hash=hash_password("operator123"),
            role="Operator",
            department="Line 1 Operations"
        )
    ]
    db.add_all(users)
    db.flush()

    # 2. Factory
    factory = Factory(
        name="Apex Advanced Smart Plant 04",
        code="FAC-01",
        location="Apex Industrial Zone, Hall 3"
    )
    db.add(factory)
    db.flush()

    # 3. Products
    products = [
        Product(
            code="PROD-BEV-500",
            name="500ml Isotonic Mineral Beverage",
            uom="bottles",
            standard_cycle_time_sec=1.0,
            description="High-speed bottled sports recovery beverage in recyclable PET"
        ),
        Product(
            code="PROD-CAN-250",
            name="250ml Aluminum Energy Can",
            uom="cans",
            standard_cycle_time_sec=0.9,
            description="Carbonated clean energy formulation canned under nitrogen purge"
        ),
        Product(
            code="PROD-SNK-12PK",
            name="Organic Snack Box 12-Pack",
            uom="cartons",
            standard_cycle_time_sec=1.33,
            description="Multi-pack carton packed and shrink-wrapped for retail distribution"
        )
    ]
    db.add_all(products)
    db.flush()

    # 4. Production Lines
    line1 = ProductionLine(
        factory_id=factory.id,
        name="Line 1: High-Speed Bottling & Filling",
        code="LINE-01",
        target_rate_per_min=60.0,
        status="Running",
        current_product_id=products[0].id,
        tolerance_pct=3.0
    )
    line2 = ProductionLine(
        factory_id=factory.id,
        name="Line 2: Precision Packaging & Cartoning",
        code="LINE-02",
        target_rate_per_min=45.0,
        status="Running",
        current_product_id=products[2].id,
        tolerance_pct=2.5
    )
    line3 = ProductionLine(
        factory_id=factory.id,
        name="Line 3: Canning & Seaming Facility",
        code="LINE-03",
        target_rate_per_min=50.0,
        status="Running",
        current_product_id=products[1].id,
        tolerance_pct=3.5
    )
    db.add_all([line1, line2, line3])
    db.flush()

    # 5. Production Orders
    order1 = ProductionOrder(
        order_number="PO-2026-1001",
        line_id=line1.id,
        product_id=products[0].id,
        target_quantity=10000.0,
        produced_quantity=8420.0,
        erp_quantity=8410.0,
        camera_quantity=8415.0,
        status="InProgress",
        shift="Morning",
        start_time=now - timedelta(hours=3),
        end_time=now + timedelta(hours=1)
    )
    order2 = ProductionOrder(
        order_number="PO-2026-1002",
        line_id=line2.id,
        product_id=products[2].id,
        target_quantity=5000.0,
        produced_quantity=4120.0,
        erp_quantity=4400.0,  # Intentional discrepancy: operator typo!
        camera_quantity=4115.0,
        status="InProgress",
        shift="Morning",
        start_time=now - timedelta(hours=2, minutes=30),
        end_time=now + timedelta(hours=1, minutes=30)
    )
    order3 = ProductionOrder(
        order_number="PO-2026-1003",
        line_id=line3.id,
        product_id=products[1].id,
        target_quantity=6000.0,
        produced_quantity=5890.0,
        erp_quantity=5890.0,
        camera_quantity=5885.0,
        status="Completed",
        shift="Morning",
        start_time=now - timedelta(hours=4),
        end_time=now - timedelta(minutes=15)
    )
    db.add_all([order1, order2, order3])
    db.flush()

    line1.current_order_id = order1.id
    line2.current_order_id = order2.id
    line3.current_order_id = order3.id

    # 6. Machines
    m1 = Machine(line_id=line1.id, name="Rotary Monobloc Liquid Filler", code="M-01", machine_type="Filler", status="Running", operating_hours=1420.5, rated_speed_ppm=60.0, temp_threshold_c=75.0, vibration_threshold_mm_s=4.5)
    m2 = Machine(line_id=line1.id, name="Pneumatic Capper / Sealer", code="M-02", machine_type="Sealer", status="Running", operating_hours=980.2, rated_speed_ppm=60.0, temp_threshold_c=70.0, vibration_threshold_mm_s=4.0)
    m3 = Machine(line_id=line1.id, name="High-Speed Rotary Labeler", code="M-03", machine_type="Labeler", status="Running", operating_hours=1150.0, rated_speed_ppm=60.0, temp_threshold_c=68.0, vibration_threshold_mm_s=3.8)
    m4 = Machine(line_id=line1.id, name="Robotic Case Packer", code="M-04", machine_type="Packager", status="Running", operating_hours=2100.8, rated_speed_ppm=60.0, temp_threshold_c=72.0, vibration_threshold_mm_s=4.2)
    m5 = Machine(line_id=line2.id, name="Carton Erector & Loader", code="M-05", machine_type="Packager", status="Running", operating_hours=840.0, rated_speed_ppm=45.0, temp_threshold_c=65.0, vibration_threshold_mm_s=3.8)
    m6 = Machine(line_id=line3.id, name="Can Depalletizer & Rinser", code="M-06", machine_type="Conveyor", status="Running", operating_hours=1320.0, rated_speed_ppm=50.0, temp_threshold_c=65.0, vibration_threshold_mm_s=3.5)
    db.add_all([m1, m2, m3, m4, m5, m6])
    db.flush()

    # 7. Sensors
    sensors = [
        # Line 1 / M-01 Filler
        Sensor(machine_id=m1.id, line_id=line1.id, sensor_code="SEN-M01-CNT", name="Infeed Proximity Counter", sensor_type="count", uom="units", reading_min=0, reading_max=20000, last_value=8420.0),
        Sensor(machine_id=m1.id, line_id=line1.id, sensor_code="SEN-M01-TMP", name="Drive Spindle Bearing Temp", sensor_type="temperature", uom="°C", reading_min=20, reading_max=120, warning_threshold=68.0, critical_threshold=75.0, last_value=53.4),
        Sensor(machine_id=m1.id, line_id=line1.id, sensor_code="SEN-M01-VIB", name="Main Bearing Accelerometer", sensor_type="vibration", uom="mm/s", reading_min=0, reading_max=15, warning_threshold=3.5, critical_threshold=4.5, last_value=1.85),
        Sensor(machine_id=m1.id, line_id=line1.id, sensor_code="SEN-M01-FLW", name="Electromagnetic Flow Meter", sensor_type="flow", uom="L/min", reading_min=0, reading_max=100, last_value=46.2),

        # Line 1 / M-02 Capper
        Sensor(machine_id=m2.id, line_id=line1.id, sensor_code="SEN-M02-CNT", name="Capping Verification Optical Sensor", sensor_type="count", uom="units", reading_min=0, reading_max=20000, last_value=8418.0),
        Sensor(machine_id=m2.id, line_id=line1.id, sensor_code="SEN-M02-TMP", name="Chuck Head Motor Temp", sensor_type="temperature", uom="°C", reading_min=20, reading_max=100, warning_threshold=62.0, critical_threshold=70.0, last_value=48.2),

        # Line 1 / M-04 Case Packer
        Sensor(machine_id=m4.id, line_id=line1.id, sensor_code="SEN-M04-CNT", name="Outfeed Case Tally Counter", sensor_type="count", uom="cases", reading_min=0, reading_max=5000, last_value=701.0),
        Sensor(machine_id=m4.id, line_id=line1.id, sensor_code="SEN-M04-VIB", name="Gantry Servo Vibration", sensor_type="vibration", uom="mm/s", reading_min=0, reading_max=10, warning_threshold=3.2, critical_threshold=4.2, last_value=2.1),

        # Line 2 / M-05 Packaging
        Sensor(machine_id=m5.id, line_id=line2.id, sensor_code="SEN-M05-CNT", name="Carton Outfeed Laser Counter", sensor_type="count", uom="cartons", reading_min=0, reading_max=10000, last_value=4120.0),
        Sensor(machine_id=m5.id, line_id=line2.id, sensor_code="SEN-M05-TMP", name="Hot-Melt Glue Pot Temperature", sensor_type="temperature", uom="°C", reading_min=50, reading_max=200, warning_threshold=160.0, critical_threshold=185.0, last_value=162.0),
        Sensor(machine_id=m5.id, line_id=line2.id, sensor_code="SEN-M05-VIB", name="Vacuum Feeder Vibration", sensor_type="vibration", uom="mm/s", reading_min=0, reading_max=10, warning_threshold=3.0, critical_threshold=3.8, last_value=1.65)
    ]
    db.add_all(sensors)
    db.flush()

    # 8. Bills of Materials
    boms = [
        BillOfMaterial(product_id=products[0].id, version="v2.1", component_name="PET Preform 500ml", component_code="RAW-PET-01", standard_quantity=1.0, uom="units", scrap_factor_pct=1.5),
        BillOfMaterial(product_id=products[0].id, version="v2.1", component_name="Isotonic Syrup Blend", component_code="RAW-SYR-01", standard_quantity=0.045, uom="liters", scrap_factor_pct=2.0),
        BillOfMaterial(product_id=products[0].id, version="v2.1", component_name="HDPE Blue Sports Cap 28mm", component_code="RAW-CAP-01", standard_quantity=1.0, uom="units", scrap_factor_pct=1.0),
        BillOfMaterial(product_id=products[0].id, version="v2.1", component_name="BOPP Wrap-Around Label", component_code="RAW-LBL-01", standard_quantity=1.0, uom="units", scrap_factor_pct=2.5),
        BillOfMaterial(product_id=products[2].id, version="v1.0", component_name="Corrugated Outer C-Flute Box", component_code="RAW-BOX-01", standard_quantity=1.0, uom="cartons", scrap_factor_pct=1.0)
    ]
    db.add_all(boms)
    db.flush()

    # 9. Material Consumption Records
    mat_consumptions = [
        MaterialConsumptionRecord(
            order_id=order1.id,
            component_code="RAW-PET-01",
            component_name="PET Preform 500ml",
            expected_quantity=8420.0 * 1.015,
            erp_recorded_quantity=8550.0,
            sensor_recorded_quantity=8545.0,
            scrap_quantity=125.0,
            uom="units",
            variance_abs=3.7,
            variance_pct=0.04,
            recipe_version="v2.1",
            data_quality_status="Valid",
            potential_explanation="Within standard scrap tolerance"
        ),
        MaterialConsumptionRecord(
            order_id=order1.id,
            component_code="RAW-SYR-01",
            component_name="Isotonic Syrup Blend",
            expected_quantity=round(8420.0 * 0.045 * 1.02, 2),
            erp_recorded_quantity=410.0,
            sensor_recorded_quantity=386.5,
            scrap_quantity=4.5,
            uom="liters",
            variance_abs=23.5,
            variance_pct=6.08,
            recipe_version="v2.1",
            data_quality_status="Discrepancy",
            potential_explanation="Possible syrup batch over-dosing or valve leakage"
        )
    ]
    db.add_all(mat_consumptions)
    db.flush()

    # 10. Generate 45 Historical Time-Series Records for Line 1 (last 90 minutes)
    cum_sensor = 6000.0
    cum_expected = 6000.0
    cum_erp = 6000.0

    for i in range(45, 0, -1):
        record_time = now - timedelta(minutes=i * 2)
        # Introduce a historical 6-minute jam between 30 and 24 mins ago
        is_jam_time = 12 <= i <= 15
        if is_jam_time:
            rate = 0.0
            tick_units = 0.0
            # CRITICAL RULE: cumulative stays FLAT during stop!
            event = "jam"
            note = "Historical infeed photoeye obstruction"
        else:
            rate = 60.0 + random.uniform(-2.0, 2.0)
            tick_units = rate * 2.0  # 2 minutes = ~120 units
            cum_sensor += tick_units
            cum_erp += tick_units
            event = "normal"
            note = "Nominal production run"

        # Expected cumulative continues to rise at target speed (60 ppm * 2 mins = 120 units)
        cum_expected += 120.0

        p_rec = ProductionCountRecord(
            line_id=line1.id,
            machine_id=m1.id,
            order_id=order1.id,
            timestamp=record_time,
            sensor_count=round(tick_units, 1),
            camera_count=round(tick_units * (0.99 if not is_jam_time else 0.0), 1),
            erp_count=round(tick_units, 1),
            cumulative_sensor_count=round(cum_sensor, 1),
            cumulative_expected_count=round(cum_expected, 1),
            cumulative_erp_count=round(cum_erp, 1),
            actual_rate=round(rate, 1),
            target_rate=60.0,
            event_type=event,
            notes=note
        )
        db.add(p_rec)

    # 11. Initial Alerts
    alerts = [
        Alert(
            alert_code="ALT-INIT-001",
            alert_type="DiscrepancyVariance",
            severity="High",
            line_id=line2.id,
            order_id=order2.id,
            timestamp=now - timedelta(minutes=45),
            title="PO-2026-1002 Discrepancy: ERP (4,400) vs Sensor (4,120)",
            description="Reconciliation engine detected 6.8% variance on Line 2. ERP batch booking exceeds physical counter by 280 units. Operator transcription typo suspected.",
            supporting_evidence="Sensor quality Valid; optical camera count 4,115 confirms physical quantity."
        ),
        Alert(
            alert_code="ALT-INIT-002",
            alert_type="CbmVibration",
            severity="Medium",
            line_id=line1.id,
            machine_id=m4.id,
            timestamp=now - timedelta(hours=1, minutes=10),
            title="CBM Vibration Drift on M-04 Case Packer (2.1 mm/s)",
            description="Servo gantry accelerometer shows gradual vibration drift over past 8 hours. Approaching warning band of 3.2 mm/s.",
            supporting_evidence="1x RPM harmonic peak increasing at 0.05 mm/s per day."
        )
    ]
    db.add_all(alerts)
    db.flush()

    # 12. Initial Maintenance Work Orders
    work_orders = [
        MaintenanceWorkOrder(
            work_order_number="WO-2026-0891",
            machine_id=m4.id,
            title="Preventive Inspection: Case Packer Drive Belt",
            description="Inspect gantry servo drive belt tension and check linear guide rail lubricant film thickness.",
            maintenance_type="ConditionBased",
            priority="Medium",
            status="Open",
            trigger_reason="Vibration telemetry drift alert ALT-INIT-002",
            target_threshold=3.2,
            actual_reading_value=2.1,
            assigned_technician="Sarah Kowalski (Vibration Tech)",
            created_by_id=users[1].id,
            due_date=now + timedelta(days=2)
        )
    ]
    db.add_all(work_orders)

    # 13. Camera Session (for Camera Counting)
    cam_session = CameraSession(
        line_id=line1.id,
        machine_id=m1.id,
        session_name="Line 1 Outfeed Optical Counter",
        status="active",
        camera_source="simulated",
        total_count=8415,
        target_count=10000,
        fps=30.0,
        tracking_confidence=0.97
    )
    db.add(cam_session)

    # 14. Audit Log
    db.add(AuditLog(
        user_id=users[0].id,
        action="SYSTEM_INITIALIZE",
        entity_type="System",
        entity_id="FAC-01",
        reason="Initialized FactoryPulse AI enterprise platform and seeded industrial baseline data",
        timestamp=now - timedelta(hours=4)
    ))

    # Commit all seed data
    db.commit()

    # 15. Run initial reconciliation
    ReconciliationEngine.run_reconciliation(db)
    print("Database seeding completed successfully.")

