from typing import Optional, List, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field

# Auth schemas
class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str
    role: str
    full_name: str

class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    full_name: str
    role: str
    department: Optional[str] = "Manufacturing"
    is_active: bool

# Production Line & Machine Schemas
class MachineSchema(BaseModel):
    id: int
    line_id: int
    name: str
    code: str
    machine_type: str
    status: str
    operating_hours: float
    rated_speed_ppm: float
    temp_threshold_c: float
    vibration_threshold_mm_s: float
    total_downtime_minutes: float

class ProductionLineSchema(BaseModel):
    id: int
    factory_id: int
    name: str
    code: str
    target_rate_per_min: float
    status: str
    current_product_id: Optional[int]
    current_order_id: Optional[int]
    tolerance_pct: float
    machines: List[MachineSchema] = []

# Sensor Schemas
class SensorSchema(BaseModel):
    id: int
    machine_id: int
    line_id: int
    sensor_code: str
    name: str
    sensor_type: str
    uom: str
    reading_min: float
    reading_max: float
    warning_threshold: float
    critical_threshold: float
    communication_status: str
    quality_status: str
    last_value: float
    last_seen_at: datetime
    is_fault_injected: bool
    fault_type: Optional[str] = None
    machine_name: Optional[str] = None
    line_code: Optional[str] = None

class SensorReadingSchema(BaseModel):
    id: int
    sensor_id: int
    timestamp: datetime
    raw_value: float
    validated_value: Optional[float]
    quality_flag: str
    quality_reason: Optional[str]
    source_type: str

# Production Record Schemas
class ProductionCountRecordSchema(BaseModel):
    id: int
    line_id: int
    timestamp: datetime
    sensor_count: float
    camera_count: float
    erp_count: float
    verified_count: Optional[float]
    cumulative_sensor_count: float
    cumulative_expected_count: float
    cumulative_erp_count: float
    actual_rate: float
    target_rate: float
    event_type: str
    notes: Optional[str]

# Reconciliation Schemas
class ReconciliationResultSchema(BaseModel):
    id: int
    order_id: int
    line_id: int
    machine_id: Optional[int]
    product_id: int
    shift: str
    time_window_start: datetime
    time_window_end: datetime
    uom: str
    sensor_quantity: float
    erp_quantity: float
    camera_quantity: Optional[float]
    expected_quantity: float
    abs_variance_sensor_erp: float
    pct_variance_sensor_erp: float
    tolerance_pct: float
    match_status: str
    primary_cause_category: str
    data_confidence: str
    supporting_evidence: Optional[str]
    investigation_status: str
    line_name: Optional[str] = None
    product_name: Optional[str] = None
    order_number: Optional[str] = None

# Investigation Schemas
class InvestigationCreate(BaseModel):
    reconciliation_id: Optional[int] = None
    title: str
    severity: str = "Medium"
    line_id: int
    machine_id: Optional[int] = None
    order_id: Optional[int] = None
    observed_discrepancy: str
    recommended_action: Optional[str] = None

class InvestigationSchema(BaseModel):
    id: int
    reconciliation_id: Optional[int]
    case_number: str
    title: str
    severity: str
    status: str
    assigned_to_id: Optional[int]
    line_id: int
    machine_id: Optional[int]
    order_id: Optional[int]
    event_start: Optional[datetime]
    event_end: Optional[datetime]
    calculated_lost_output: float
    observed_discrepancy: str
    candidate_root_causes_json: str
    evidence_json: str
    contradictory_evidence_json: str
    missing_evidence_json: str
    attribution_status: str
    recommended_action: str
    resolution_notes: Optional[str]
    created_at: datetime
    assigned_to_name: Optional[str] = None
    line_name: Optional[str] = None
    machine_name: Optional[str] = None

# Worker Fault Report Schemas
class WorkerFaultReportCreate(BaseModel):
    line_id: int
    machine_id: Optional[int] = None
    order_id: Optional[int] = None
    category: str
    severity: str = "Medium"
    description: str
    photo_data_url: Optional[str] = None
    production_impact: Optional[str] = "Line halted"

class WorkerFaultReportSchema(BaseModel):
    id: int
    report_code: str
    reporter_id: int
    line_id: int
    machine_id: Optional[int]
    order_id: Optional[int]
    category: str
    severity: str
    description: str
    photo_data_url: Optional[str]
    production_impact: str
    status: str
    rejection_reason: Optional[str]
    resolution_notes: Optional[str]
    created_at: datetime
    reporter_name: Optional[str] = None
    line_name: Optional[str] = None
    machine_name: Optional[str] = None

# Alert Schemas
class AlertSchema(BaseModel):
    id: int
    alert_code: str
    alert_type: str
    severity: str
    line_id: Optional[int]
    machine_id: Optional[int]
    order_id: Optional[int]
    sensor_id: Optional[int]
    timestamp: datetime
    title: str
    description: str
    supporting_evidence: str
    is_acknowledged: bool
    acknowledged_by_id: Optional[int]
    acknowledged_at: Optional[datetime]
    is_resolved: bool
    resolved_by_id: Optional[int]
    resolved_at: Optional[datetime]
    dismiss_reason: Optional[str]
    related_case_id: Optional[int]

# Maintenance Work Order Schemas
class WorkOrderCreate(BaseModel):
    machine_id: int
    title: str
    description: str
    maintenance_type: str = "ConditionBased"
    priority: str = "High"
    trigger_reason: str = "Condition-Based Maintenance Alert"
    detected_condition_summary: str = ""
    target_threshold: Optional[float] = None
    actual_reading_value: Optional[float] = None
    assigned_technician: Optional[str] = "Senior Millwright"

class WorkOrderSchema(BaseModel):
    id: int
    work_order_number: str
    machine_id: int
    title: str
    description: str
    maintenance_type: str
    priority: str
    status: str
    trigger_reason: str
    detected_condition_summary: str
    target_threshold: Optional[float]
    actual_reading_value: Optional[float]
    assigned_technician: str
    completion_notes: Optional[str]
    created_at: datetime
    completed_at: Optional[datetime]
    machine_name: Optional[str] = None

# Correction Proposal Schemas
class CorrectionProposalCreate(BaseModel):
    case_id: int
    record_type: str  # ERP, Sensor, Material
    record_id: int
    original_value: float
    proposed_value: float
    uom: str = "units"
    reason: str
    evidence_summary: str = ""

class CorrectionProposalSchema(BaseModel):
    id: int
    case_id: int
    record_type: str
    record_id: int
    proposed_by_id: int
    approved_by_id: Optional[int]
    original_value: float
    proposed_value: float
    uom: str
    reason: str
    evidence_summary: str
    status: str
    rejection_reason: Optional[str]
    executed_at: Optional[datetime]
    created_at: datetime
    proposed_by_name: Optional[str] = None
    approved_by_name: Optional[str] = None

# Simulation Schemas
class SimulationScenarioRequest(BaseModel):
    scenario: str  # Normal, Jam, SensorFault, Miscount, Overheating, Vibration, MaterialShortage
    line_id: Optional[int] = 1
    machine_id: Optional[int] = None
    sensor_id: Optional[int] = None

class SimulationStateSchema(BaseModel):
    is_running: bool
    speed_multiplier: float
    active_scenario: str
    target_machine_id: Optional[int]
    target_sensor_id: Optional[int]
    tick_count: int
    last_tick_at: datetime

