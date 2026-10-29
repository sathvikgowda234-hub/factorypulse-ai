export type UserRole = 'Administrator' | 'ProductionManager' | 'Operator';

export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  is_active: boolean;
}

export interface ProductionLine {
  id: number;
  name: string;
  code: string;
  status: 'Running' | 'Stopped' | 'Disrupted' | 'Maintenance';
  target_rate_per_min: number;
  tolerance_pct: number;
  current_order?: {
    id: number;
    order_number: string;
    product_name: string;
    product_code: string;
    target_quantity: number;
    produced_quantity: number;
    erp_quantity: number;
    camera_quantity: number;
    shift: string;
  };
  machines_count: number;
  sensors_count: number;
}

export interface Machine {
  id: number;
  name: string;
  code: string;
  machine_type: string;
  status: 'Running' | 'Stopped' | 'Disrupted' | 'Maintenance';
  operating_hours: number;
  rated_speed_ppm: number;
  temp_threshold_c: number;
  vibration_threshold_mm_s: number;
  total_downtime_minutes: number;
  sensors?: Sensor[];
}

export interface Sensor {
  id: number;
  sensor_code: string;
  name: string;
  sensor_type: 'count' | 'flow' | 'state' | 'temperature' | 'vibration' | 'level' | 'power';
  uom: string;
  machine_id: number;
  machine_name?: string;
  line_id: number;
  line_name?: string;
  last_value: number;
  reading_min: number;
  reading_max: number;
  warning_threshold: number;
  critical_threshold: number;
  communication_status: 'Connected' | 'Disconnected' | 'Intermittent';
  quality_status: 'Valid' | 'Suspect' | 'Invalid' | 'Missing' | 'Stale' | 'Unavailable';
  is_fault_injected: boolean;
  fault_type?: string;
  last_seen_at?: string;
  invalid_reading_count?: number;
}

export interface ReconciliationResult {
  id: number;
  order_id: number;
  order_number: string;
  line_id: number;
  line_name: string;
  line_code: string;
  product_id: number;
  product_name: string;
  shift: string;
  time_window_start: string;
  time_window_end: string;
  uom: string;
  sensor_quantity: number;
  erp_quantity: number;
  camera_quantity?: number;
  expected_quantity: number;
  abs_variance: number;
  pct_variance: number;
  tolerance_pct: number;
  match_status: 'Matched' | 'WithinTolerance' | 'VarianceDetected' | 'DataIncomplete' | 'DataQualityConcern' | 'InvestigationRequired' | 'UnderReview' | 'Resolved';
  primary_cause_category: string;
  data_confidence: 'High' | 'Medium' | 'Low' | 'Degraded';
  investigation_status: 'NotRequired' | 'Required' | 'Open' | 'InReview' | 'Resolved';
  linked_case_number?: string;
  linked_case_id?: number;
}

export interface VarianceInvestigation {
  id: number;
  case_number: string;
  title: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'InReview' | 'PendingApproval' | 'Resolved' | 'Reopened';
  line_name: string;
  machine_name: string;
  assigned_to?: string;
  calculated_lost_output: number;
  observed_discrepancy: string;
  attribution_status: string;
  created_at: string;
}

export interface WorkerFaultReport {
  id: number;
  report_code: string;
  reporter_name: string;
  line_name: string;
  machine_name: string;
  category: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  photo_data_url?: string;
  production_impact: string;
  status: 'Submitted' | 'Acknowledged' | 'UnderInvestigation' | 'Resolved' | 'Rejected';
  rejection_reason?: string;
  resolution_notes?: string;
  created_at: string;
}

export interface AlertItem {
  id: number;
  alert_code: string;
  alert_type: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  title: string;
  description: string;
  supporting_evidence: string;
  line_name: string;
  machine_name: string;
  timestamp: string;
  is_acknowledged: boolean;
  is_resolved: boolean;
  dismiss_reason?: string;
  related_case_id?: number;
}

export interface MaintenanceWorkOrder {
  id: number;
  work_order_number: string;
  machine_id: number;
  machine_name: string;
  machine_code: string;
  title: string;
  description: string;
  maintenance_type: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Open' | 'InProgress' | 'Completed' | 'Cancelled';
  trigger_reason: string;
  detected_condition_summary: string;
  target_threshold?: number;
  actual_reading_value?: number;
  assigned_technician: string;
  due_date?: string;
  created_at: string;
  completed_at?: string;
}

export interface SimulationState {
  is_running: boolean;
  speed_multiplier: number;
  active_scenario: string;
  target_machine_id?: number;
  target_sensor_id?: number;
  tick_count: number;
  last_tick_at?: string;
}

