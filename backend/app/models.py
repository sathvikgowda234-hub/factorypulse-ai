import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text, Enum
)
from sqlalchemy.orm import relationship
from backend.app.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(30), nullable=False, default="Operator")  # Administrator, ProductionManager, Operator
    department = Column(String(50), default="Manufacturing")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    worker_reports = relationship("WorkerFaultReport", back_populates="reporter", foreign_keys="WorkerFaultReport.reporter_id")
    assigned_cases = relationship("VarianceInvestigation", back_populates="assigned_to")
    audit_logs = relationship("AuditLog", back_populates="user")


class Factory(Base):
    __tablename__ = "factories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    code = Column(String(20), unique=True, nullable=False)
    location = Column(String(100), default="Main Plant")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    lines = relationship("ProductionLine", back_populates="factory")


class ProductionLine(Base):
    __tablename__ = "production_lines"

    id = Column(Integer, primary_key=True, index=True)
    factory_id = Column(Integer, ForeignKey("factories.id"), nullable=False)
    name = Column(String(100), nullable=False)
    code = Column(String(20), unique=True, nullable=False)
    target_rate_per_min = Column(Float, default=60.0)
    status = Column(String(30), default="Running")  # Running, Stopped, Disrupted, Maintenance
    current_product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    current_order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=True)
    tolerance_pct = Column(Float, default=3.0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    factory = relationship("Factory", back_populates="lines")
    machines = relationship("Machine", back_populates="line")
    sensors = relationship("Sensor", back_populates="line")
    production_records = relationship("ProductionCountRecord", back_populates="line")
    orders = relationship("ProductionOrder", back_populates="line", foreign_keys="ProductionOrder.line_id")


class Machine(Base):
    __tablename__ = "machines"

    id = Column(Integer, primary_key=True, index=True)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    name = Column(String(100), nullable=False)
    code = Column(String(20), unique=True, nullable=False)
    machine_type = Column(String(50), nullable=False)  # Filler, Sealer, Conveyor, Packager, Press, CNC
    status = Column(String(30), default="Running")  # Running, Stopped, Disrupted, Maintenance
    operating_hours = Column(Float, default=1250.0)
    rated_speed_ppm = Column(Float, default=60.0)
    temp_threshold_c = Column(Float, default=75.0)
    vibration_threshold_mm_s = Column(Float, default=4.5)
    last_downtime_start = Column(DateTime, nullable=True)
    total_downtime_minutes = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    line = relationship("ProductionLine", back_populates="machines")
    sensors = relationship("Sensor", back_populates="machine")
    work_orders = relationship("MaintenanceWorkOrder", back_populates="machine")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(30), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    uom = Column(String(20), default="units")  # units, kg, liters, bottles, cartons
    standard_cycle_time_sec = Column(Float, default=1.0)
    description = Column(String(255), default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    boms = relationship("BillOfMaterial", back_populates="product")


class ProductionOrder(Base):
    __tablename__ = "production_orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, nullable=False)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    target_quantity = Column(Float, nullable=False)
    produced_quantity = Column(Float, default=0.0)
    erp_quantity = Column(Float, default=0.0)
    camera_quantity = Column(Float, default=0.0)
    status = Column(String(30), default="InProgress")  # Scheduled, InProgress, Completed, Paused
    shift = Column(String(20), default="Morning")  # Morning, Evening, Night
    start_time = Column(DateTime, default=datetime.datetime.utcnow)
    end_time = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    line = relationship("ProductionLine", back_populates="orders", foreign_keys=[line_id])
    product = relationship("Product")
    reconciliation_results = relationship("ReconciliationResult", back_populates="order")


class Sensor(Base):
    __tablename__ = "sensors"

    id = Column(Integer, primary_key=True, index=True)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=False)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    sensor_code = Column(String(50), unique=True, nullable=False)
    name = Column(String(100), nullable=False)
    sensor_type = Column(String(30), nullable=False)  # count, flow, state, temperature, vibration, level, power
    uom = Column(String(20), default="units")
    reading_min = Column(Float, default=0.0)
    reading_max = Column(Float, default=100.0)
    warning_threshold = Column(Float, default=70.0)
    critical_threshold = Column(Float, default=85.0)
    communication_status = Column(String(20), default="Connected")  # Connected, Disconnected, Intermittent
    quality_status = Column(String(20), default="Valid")  # Valid, Suspect, Invalid, Missing, Stale, Unavailable
    last_value = Column(Float, default=0.0)
    last_seen_at = Column(DateTime, default=datetime.datetime.utcnow)
    is_fault_injected = Column(Boolean, default=False)
    fault_type = Column(String(50), nullable=True)  # stopped_reporting, stuck_reading, sudden_jump, etc.
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    machine = relationship("Machine", back_populates="sensors")
    line = relationship("ProductionLine", back_populates="sensors")
    readings = relationship("SensorReading", back_populates="sensor", order_by="desc(SensorReading.timestamp)")


class SensorReading(Base):
    __tablename__ = "sensor_readings"

    id = Column(Integer, primary_key=True, index=True)
    sensor_id = Column(Integer, ForeignKey("sensors.id"), nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    raw_value = Column(Float, nullable=False)
    validated_value = Column(Float, nullable=True)
    quality_flag = Column(String(20), default="Valid")  # Valid, Suspect, Invalid, Stale, Missing, Unavailable
    quality_reason = Column(String(255), default="")
    source_type = Column(String(30), default="simulated")  # simulated, hardware, erp

    sensor = relationship("Sensor", back_populates="readings")


class ProductionCountRecord(Base):
    __tablename__ = "production_count_records"

    id = Column(Integer, primary_key=True, index=True)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=True)
    order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    sensor_count = Column(Float, default=0.0)
    camera_count = Column(Float, default=0.0)
    erp_count = Column(Float, default=0.0)
    verified_count = Column(Float, nullable=True)
    cumulative_sensor_count = Column(Float, default=0.0)
    cumulative_expected_count = Column(Float, default=0.0)
    cumulative_erp_count = Column(Float, default=0.0)
    actual_rate = Column(Float, default=60.0)
    target_rate = Column(Float, default=60.0)
    event_type = Column(String(30), default="normal")  # normal, jam, sensor_fault, starvation, changeover, overheat
    notes = Column(String(255), default="")

    line = relationship("ProductionLine", back_populates="production_records")


class CameraSession(Base):
    __tablename__ = "camera_sessions"

    id = Column(Integer, primary_key=True, index=True)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=True)
    session_name = Column(String(100), nullable=False)
    status = Column(String(20), default="active")  # active, paused, stopped
    camera_source = Column(String(30), default="simulated")  # physical, simulated
    total_count = Column(Integer, default=0)
    target_count = Column(Integer, default=1000)
    fps = Column(Float, default=30.0)
    tracking_confidence = Column(Float, default=0.96)
    start_time = Column(DateTime, default=datetime.datetime.utcnow)
    end_time = Column(DateTime, nullable=True)

    events = relationship("CameraDetectionEvent", back_populates="session")


class CameraDetectionEvent(Base):
    __tablename__ = "camera_detection_events"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(Integer, ForeignKey("camera_sessions.id"), nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    object_id = Column(Integer, nullable=False)
    detection_confidence = Column(Float, default=0.95)
    crossing_direction = Column(String(20), default="infeed_to_outfeed")
    snapshot_url = Column(String(255), nullable=True)

    session = relationship("CameraSession", back_populates="events")


class ErpImport(Base):
    __tablename__ = "erp_imports"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)
    dataset_type = Column(String(50), nullable=False)  # production_orders, erp_production_transactions, material_consumption, bills_of_materials, equipment_master, maintenance_work_orders
    imported_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    total_rows = Column(Integer, default=0)
    accepted_rows = Column(Integer, default=0)
    rejected_rows = Column(Integer, default=0)
    duplicate_rows = Column(Integer, default=0)
    status = Column(String(20), default="Success")  # Success, Partial, Failed
    validation_errors_json = Column(Text, default="[]")
    imported_at = Column(DateTime, default=datetime.datetime.utcnow)


class ErpProductionRecord(Base):
    __tablename__ = "erp_production_records"

    id = Column(Integer, primary_key=True, index=True)
    import_id = Column(Integer, ForeignKey("erp_imports.id"), nullable=True)
    order_number = Column(String(50), nullable=False, index=True)
    line_code = Column(String(20), nullable=False)
    product_code = Column(String(30), nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    quantity = Column(Float, nullable=False)
    uom = Column(String(20), default="units")
    shift = Column(String(20), default="Morning")
    is_reconciled = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class BillOfMaterial(Base):
    __tablename__ = "bills_of_materials"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    version = Column(String(20), default="v1.0")
    component_name = Column(String(100), nullable=False)
    component_code = Column(String(50), nullable=False)
    standard_quantity = Column(Float, nullable=False)  # per 1 unit of product
    uom = Column(String(20), default="kg")
    scrap_factor_pct = Column(Float, default=2.0)
    effective_date = Column(DateTime, default=datetime.datetime.utcnow)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="boms")


class MaterialConsumptionRecord(Base):
    __tablename__ = "material_consumption_records"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=False)
    component_code = Column(String(50), nullable=False)
    component_name = Column(String(100), nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
    expected_quantity = Column(Float, nullable=False)
    erp_recorded_quantity = Column(Float, nullable=False)
    sensor_recorded_quantity = Column(Float, nullable=True)
    scrap_quantity = Column(Float, default=0.0)
    uom = Column(String(20), default="kg")
    variance_abs = Column(Float, default=0.0)
    variance_pct = Column(Float, default=0.0)
    recipe_version = Column(String(20), default="v1.0")
    data_quality_status = Column(String(20), default="Valid")  # Valid, Suspect, Discrepancy
    potential_explanation = Column(String(255), default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ReconciliationResult(Base):
    __tablename__ = "reconciliation_results"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=False)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    shift = Column(String(20), default="Morning")
    time_window_start = Column(DateTime, nullable=False)
    time_window_end = Column(DateTime, nullable=False)
    uom = Column(String(20), default="units")
    sensor_quantity = Column(Float, default=0.0)
    erp_quantity = Column(Float, default=0.0)
    camera_quantity = Column(Float, nullable=True)
    expected_quantity = Column(Float, default=0.0)
    abs_variance_sensor_erp = Column(Float, default=0.0)
    pct_variance_sensor_erp = Column(Float, default=0.0)
    tolerance_pct = Column(Float, default=3.0)
    match_status = Column(String(30), default="Matched")
    # Matched, WithinTolerance, VarianceDetected, DataIncomplete, DataQualityConcern, InvestigationRequired, UnderReview, Resolved
    primary_cause_category = Column(String(50), default="None")
    # OperatorRecordingError, SensorFaultOrMiscount, ProcessLoss, RecipeDrift, TimingShiftMismatch, UnitConversionError, DuplicateErpPosting, MissingData, Undetermined
    data_confidence = Column(String(20), default="High")  # High, Medium, Low, Degraded
    supporting_evidence = Column(Text, default="")
    investigation_status = Column(String(30), default="NotRequired")  # NotRequired, Required, Open, InReview, Resolved
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("ProductionOrder", back_populates="reconciliation_results")
    line = relationship("ProductionLine")
    product = relationship("Product")
    investigations = relationship("VarianceInvestigation", back_populates="reconciliation")


class VarianceInvestigation(Base):
    __tablename__ = "variance_investigations"

    id = Column(Integer, primary_key=True, index=True)
    reconciliation_id = Column(Integer, ForeignKey("reconciliation_results.id"), nullable=True)
    case_number = Column(String(50), unique=True, nullable=False)
    title = Column(String(255), nullable=False)
    severity = Column(String(20), default="Medium")  # Low, Medium, High, Critical
    status = Column(String(30), default="Open")  # Open, InReview, PendingApproval, Resolved, Reopened
    assigned_to_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=True)
    order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=True)
    event_start = Column(DateTime, nullable=True)
    event_end = Column(DateTime, nullable=True)
    calculated_lost_output = Column(Float, default=0.0)
    observed_discrepancy = Column(Text, default="")
    candidate_root_causes_json = Column(Text, default="[]")
    evidence_json = Column(Text, default="[]")
    contradictory_evidence_json = Column(Text, default="[]")
    missing_evidence_json = Column(Text, default="[]")
    attribution_status = Column(String(30), default="Undetermined")
    # ConfirmedByEvidence, ProbableExplanation, PossibleExplanation, Undetermined
    recommended_action = Column(Text, default="")
    resolution_notes = Column(Text, default="")
    closed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    reconciliation = relationship("ReconciliationResult", back_populates="investigations")
    assigned_to = relationship("User", back_populates="assigned_cases")
    correction_proposals = relationship("CorrectionProposal", back_populates="case")


class WorkerFaultReport(Base):
    __tablename__ = "worker_fault_reports"

    id = Column(Integer, primary_key=True, index=True)
    report_code = Column(String(50), unique=True, nullable=False)
    reporter_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=True)
    order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=True)
    category = Column(String(50), nullable=False)
    # Jam, Breakdown, SensorMalfunction, CountingError, QualityIssue, MaterialShortage, PowerInterruption, OperatorIssue, MaintenanceConcern, SafetyConcern, Other
    severity = Column(String(20), default="Medium")  # Low, Medium, High, Critical
    description = Column(Text, nullable=False)
    photo_data_url = Column(Text, nullable=True)
    production_impact = Column(String(100), default="Line halted")
    status = Column(String(30), default="Submitted")  # Submitted, Acknowledged, UnderInvestigation, Resolved, Rejected
    rejection_reason = Column(Text, nullable=True)
    resolution_notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow)

    reporter = relationship("User", back_populates="worker_reports")
    line = relationship("ProductionLine")
    machine = relationship("Machine")


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    alert_code = Column(String(50), unique=True, nullable=False)
    alert_type = Column(String(50), nullable=False)
    # ProductionStop, SensorQuality, DiscrepancyVariance, CbmOverheat, CbmVibration, MaterialShortage, WorkerReport, Safety
    severity = Column(String(20), default="Medium")  # Low, Medium, High, Critical
    line_id = Column(Integer, ForeignKey("production_lines.id"), nullable=True)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=True)
    order_id = Column(Integer, ForeignKey("production_orders.id"), nullable=True)
    sensor_id = Column(Integer, ForeignKey("sensors.id"), nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    supporting_evidence = Column(Text, default="")
    is_acknowledged = Column(Boolean, default=False)
    acknowledged_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    acknowledged_at = Column(DateTime, nullable=True)
    is_resolved = Column(Boolean, default=False)
    resolved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    resolved_at = Column(DateTime, nullable=True)
    dismiss_reason = Column(Text, nullable=True)
    related_case_id = Column(Integer, ForeignKey("variance_investigations.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class MaintenanceWorkOrder(Base):
    __tablename__ = "maintenance_work_orders"

    id = Column(Integer, primary_key=True, index=True)
    work_order_number = Column(String(50), unique=True, nullable=False)
    machine_id = Column(Integer, ForeignKey("machines.id"), nullable=False)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    maintenance_type = Column(String(30), default="ConditionBased")  # ConditionBased, Preventive, Corrective, Emergency
    priority = Column(String(20), default="High")  # Low, Medium, High, Critical
    status = Column(String(30), default="Open")  # Open, InProgress, Completed, Cancelled
    trigger_reason = Column(String(255), default="Condition-Based Maintenance Alert")
    detected_condition_summary = Column(Text, default="")
    target_threshold = Column(Float, nullable=True)
    actual_reading_value = Column(Float, nullable=True)
    assigned_technician = Column(String(100), default="Senior Millwright")
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    due_date = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    completion_notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    machine = relationship("Machine", back_populates="work_orders")


class CorrectionProposal(Base):
    __tablename__ = "correction_proposals"

    id = Column(Integer, primary_key=True, index=True)
    case_id = Column(Integer, ForeignKey("variance_investigations.id"), nullable=False)
    record_type = Column(String(30), nullable=False)  # ERP, Sensor, Material
    record_id = Column(Integer, nullable=False)
    proposed_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    approved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    original_value = Column(Float, nullable=False)
    proposed_value = Column(Float, nullable=False)
    uom = Column(String(20), default="units")
    reason = Column(Text, nullable=False)
    evidence_summary = Column(Text, default="")
    status = Column(String(20), default="Pending")  # Pending, Approved, Rejected
    rejection_reason = Column(Text, nullable=True)
    executed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    case = relationship("VarianceInvestigation", back_populates="correction_proposals")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String(100), nullable=False)
    entity_type = Column(String(50), nullable=False)
    entity_id = Column(String(50), nullable=True)
    previous_value_json = Column(Text, nullable=True)
    new_value_json = Column(Text, nullable=True)
    reason = Column(Text, nullable=True)
    ip_address = Column(String(50), default="127.0.0.1")
    timestamp = Column(DateTime, default=datetime.datetime.utcnow, index=True)

    user = relationship("User", back_populates="audit_logs")


class SimulationState(Base):
    __tablename__ = "simulation_states"

    id = Column(Integer, primary_key=True, index=True)
    is_running = Column(Boolean, default=True)
    speed_multiplier = Column(Float, default=1.0)
    active_scenario = Column(String(50), default="Normal")  # Normal, Jam, SensorFault, Miscount, Overheating, Vibration, MaterialShortage
    target_machine_id = Column(Integer, nullable=True)
    target_sensor_id = Column(Integer, nullable=True)
    seed = Column(Integer, default=42)
    tick_count = Column(Integer, default=0)
    last_tick_at = Column(DateTime, default=datetime.datetime.utcnow)

