from backend.app.config import utc_now
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from backend.app.models import Sensor, SensorReading, Machine, ProductionLine, Alert

class SensorDiagnosticsEngine:
    """
    Transparent sensor diagnostic engine supporting 10 industrial fault scenarios.
    Applies configurable detection rules without hiding original telemetry.
    """

    @staticmethod
    def evaluate_reading(
        sensor: Sensor,
        raw_value: float,
        timestamp: datetime,
        recent_readings: List[SensorReading],
        machine_status: Optional[str] = "Running",
        independent_count: Optional[float] = None
    ) -> Dict[str, Any]:
        """
        Evaluates a single reading against diagnostic rules.
        Returns quality flag, reason, and diagnostic fault details if any.
        """
        quality_flag = "Valid"
        quality_reason = "Reading within normal operating parameters"
        validated_value = raw_value
        fault_detected = False
        fault_type = None
        severity = "Low"
        recommended_action = "No action required"

        # Rule 10: Implausible or out-of-range values
        if raw_value < sensor.reading_min or raw_value > sensor.reading_max * 2.0:
            quality_flag = "Invalid"
            quality_reason = f"Value {raw_value} outside physical operating bounds [{sensor.reading_min}, {sensor.reading_max}]"
            fault_detected = True
            fault_type = "implausible_value"
            severity = "High"
            recommended_action = "Check sensor power supply and analog-to-digital converter scaling."

        # Rule 8: Temperature or vibration exceeding equipment limits
        elif sensor.sensor_type == "temperature" and raw_value >= sensor.critical_threshold:
            quality_flag = "Valid"  # Valid reading, but critical machine condition!
            quality_reason = f"Temperature {raw_value}°C exceeds critical threshold {sensor.critical_threshold}°C"
            fault_detected = True
            fault_type = "overheating_critical"
            severity = "Critical"
            recommended_action = "Immediate inspection of spindle bearing and coolant circulation."
        elif sensor.sensor_type == "vibration" and raw_value >= sensor.critical_threshold:
            quality_flag = "Valid"
            quality_reason = f"Vibration {raw_value} mm/s exceeds critical limit {sensor.critical_threshold} mm/s"
            fault_detected = True
            fault_type = "abnormal_vibration_critical"
            severity = "Critical"
            recommended_action = "Inspect mechanical couplings, mounting bolts, and balance rotor."

        # Rule 2: Stuck reading (repeated identical values over time for dynamic signals)
        elif len(recent_readings) >= 5 and sensor.sensor_type in ["flow", "temperature", "vibration"]:
            last_values = [r.raw_value for r in recent_readings[:5]]
            if len(set(last_values)) == 1 and last_values[0] == raw_value:
                quality_flag = "Suspect"
                quality_reason = f"Sensor frozen: reported {raw_value} identically 5 consecutive cycles"
                fault_detected = True
                fault_type = "stuck_reading"
                severity = "Medium"
                recommended_action = "Check for transducer sensor freezing or disconnected cable float."

        # Rule 3: Sudden count jump (for count/accumulating sensors)
        elif sensor.sensor_type == "count" and recent_readings:
            last_val = recent_readings[0].raw_value
            delta = raw_value - last_val
            # If delta in 2 seconds is physically impossible (> 50 units for a 60ppm line)
            if delta > 30.0:
                quality_flag = "Suspect"
                quality_reason = f"Count jumped by +{delta} units in single tick (maximum rated is 5 units)"
                fault_detected = True
                fault_type = "sudden_count_jump"
                severity = "High"
                validated_value = last_val + min(delta, 5.0)  # Preserved original, provide estimated
                recommended_action = "Check photocell for optical bounce, electrical noise, or reflector misalignment."

        # Rule 7: Flow readings conflict with machine state
        elif sensor.sensor_type == "flow":
            if machine_status == "Stopped" and raw_value > 5.0:
                quality_flag = "Suspect"
                quality_reason = f"Flow of {raw_value} L/min detected while machine is Stopped"
                fault_detected = True
                fault_type = "flow_machine_state_conflict"
                severity = "Medium"
                recommended_action = "Inspect shutoff valve for leaks or check auxiliary pump bypass."

        # Rule 5: Sensor disagrees with camera counts
        elif sensor.sensor_type == "count" and independent_count is not None:
            discrepancy = abs(raw_value - independent_count)
            if discrepancy > 15.0 and independent_count > 0:
                pct_disc = (discrepancy / independent_count) * 100.0
                if pct_disc > 10.0:
                    quality_flag = "Suspect"
                    quality_reason = f"Sensor ({raw_value}) disagrees with independent camera ({independent_count}) by {round(pct_disc, 1)}%"
                    fault_detected = True
                    fault_type = "camera_sensor_disagreement"
                    severity = "Medium"
                    recommended_action = "Perform physical tally verification on conveyor outfeed."

        # Rule 9: Delayed / stale timestamp
        age_seconds = (utc_now() - timestamp).total_seconds()
        if age_seconds > 60.0:
            quality_flag = "Stale"
            quality_reason = f"Telemetry delayed by {round(age_seconds, 1)}s (network latency or buffering)"
            fault_detected = True
            fault_type = "timestamp_latency"
            severity = "Low"

        # Injected simulated faults override
        if sensor.is_fault_injected and sensor.fault_type:
            if sensor.fault_type == "stopped_reporting":
                quality_flag = "Missing"
                quality_reason = "Simulated fault: sensor transmitter stopped reporting packets"
                fault_detected = True
                fault_type = "sensor_offline"
                severity = "High"
                recommended_action = "Check fieldbus gateway connection and transmitter fuse."
            elif sensor.fault_type == "stuck_reading":
                quality_flag = "Suspect"
                quality_reason = "Simulated fault: encoder count frozen"
                fault_detected = True
                fault_type = "stuck_reading"
                severity = "High"
            elif sensor.fault_type == "sudden_jump":
                quality_flag = "Suspect"
                quality_reason = "Simulated fault: false pulse injection"
                fault_detected = True
                fault_type = "sudden_count_jump"
                severity = "Medium"

        return {
            "quality_flag": quality_flag,
            "quality_reason": quality_reason,
            "validated_value": validated_value,
            "fault_detected": fault_detected,
            "fault_type": fault_type,
            "severity": severity,
            "recommended_action": recommended_action
        }

    @staticmethod
    def audit_sensor_health(db: Session, line_id: Optional[int] = None) -> List[Dict[str, Any]]:
        """
        Scans all sensors and summarizes health, communication, and fault statuses.
        """
        query = db.query(Sensor)
        if line_id:
            query = query.filter(Sensor.line_id == line_id)
        sensors = query.all()
        now = utc_now()

        diagnostics = []
        for s in sensors:
            time_since_seen = (now - s.last_seen_at).total_seconds() if s.last_seen_at else 9999
            
            # Check heartbeat / Rule 1: Sensor stops reporting
            if time_since_seen > 120.0 or s.is_fault_injected and s.fault_type == "stopped_reporting":
                comm_status = "Disconnected"
                quality_status = "Missing"
                fault_desc = f"No telemetry packets received for {round(time_since_seen, 0)}s"
            elif time_since_seen > 30.0:
                comm_status = "Intermittent"
                quality_status = "Stale"
                fault_desc = "Delayed packet arrival rate"
            else:
                comm_status = "Connected"
                quality_status = s.quality_status
                fault_desc = "Normal periodic heartbeat"

            diagnostics.append({
                "sensor_id": s.id,
                "sensor_code": s.sensor_code,
                "sensor_name": s.name,
                "sensor_type": s.sensor_type,
                "machine_id": s.machine_id,
                "communication_status": comm_status,
                "quality_status": quality_status,
                "last_value": s.last_value,
                "last_seen_seconds_ago": round(time_since_seen, 1),
                "is_fault_injected": s.is_fault_injected,
                "fault_description": fault_desc
            })

        return diagnostics

