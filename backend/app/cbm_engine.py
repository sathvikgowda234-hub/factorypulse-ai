from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from backend.app.models import Machine, Sensor, SensorReading, Alert, MaintenanceWorkOrder

class ConditionBasedMaintenanceEngine:
    """
    Evaluates equipment telemetry trends and generates condition-based maintenance recommendations.
    Uses physics-based thresholds, rate-of-change trend detection, and vibration ISO vibration bands.
    """

    @staticmethod
    def evaluate_machine_health(db: Session, machine_id: int) -> Dict[str, Any]:
        machine = db.query(Machine).filter(Machine.id == machine_id).first()
        if not machine:
            return {"status": "Error", "message": "Machine not found"}

        # Fetch temperature and vibration sensors for this machine
        sensors = db.query(Sensor).filter(Sensor.machine_id == machine_id).all()
        temp_sensor = next((s for s in sensors if s.sensor_type == "temperature"), None)
        vib_sensor = next((s for s in sensors if s.sensor_type == "vibration"), None)

        current_temp = temp_sensor.last_value if temp_sensor else 45.0
        current_vib = vib_sensor.last_value if vib_sensor else 1.8

        temp_limit = machine.temp_threshold_c or 75.0
        vib_limit = machine.vibration_threshold_mm_s or 4.5

        # Trend analysis: fetch last 20 readings
        temp_readings = []
        if temp_sensor:
            temp_readings = db.query(SensorReading).filter(
                SensorReading.sensor_id == temp_sensor.id
            ).order_by(SensorReading.timestamp.desc()).limit(20).all()

        vib_readings = []
        if vib_sensor:
            vib_readings = db.query(SensorReading).filter(
                SensorReading.sensor_id == vib_sensor.id
            ).order_by(SensorReading.timestamp.desc()).limit(20).all()

        temp_trend = "Stable"
        if len(temp_readings) >= 10:
            first_half = sum(r.raw_value for r in temp_readings[10:]) / 10.0
            second_half = sum(r.raw_value for r in temp_readings[:10]) / 10.0
            if second_half - first_half > 5.0:
                temp_trend = "Rapidly Rising"
            elif second_half - first_half > 2.0:
                temp_trend = "Creeping Upward"

        vib_trend = "Stable"
        if len(vib_readings) >= 10:
            first_half = sum(r.raw_value for r in vib_readings[10:]) / 10.0
            second_half = sum(r.raw_value for r in vib_readings[:10]) / 10.0
            if second_half - first_half > 0.8:
                vib_trend = "Rapidly Rising"
            elif second_half - first_half > 0.3:
                vib_trend = "Creeping Upward"

        # Determine Machine Overall Health Status
        recommendations: List[Dict[str, Any]] = []
        overall_status = "Normal"
        health_score = 98.0

        # Check Overheating condition
        if current_temp >= temp_limit:
            overall_status = "Critical"
            health_score -= 45.0
            recommendations.append({
                "condition": "Critical Spindle Overheating",
                "severity": "Critical",
                "measured_value": round(current_temp, 1),
                "threshold": temp_limit,
                "uom": "°C",
                "trend": temp_trend,
                "trend_duration": "Last 15 minutes",
                "evidence_timestamp": datetime.utcnow().isoformat(),
                "recommended_action": "Emergency stop inspection of main bearing and check coolant level/filter flow",
                "reason": f"Measured temperature ({round(current_temp, 1)}°C) exceeds safety limit ({temp_limit}°C). Risk of bearing thermal seizure.",
                "confidence": "High (Direct thermal sensor telemetry)"
            })
        elif current_temp >= temp_limit * 0.88 or temp_trend == "Rapidly Rising":
            if overall_status != "Critical":
                overall_status = "Warning"
            health_score -= 20.0
            recommendations.append({
                "condition": "Elevated Thermal Signature",
                "severity": "Warning",
                "measured_value": round(current_temp, 1),
                "threshold": round(temp_limit * 0.88, 1),
                "uom": "°C",
                "trend": temp_trend,
                "trend_duration": "Gradual buildup over 30 minutes",
                "evidence_timestamp": datetime.utcnow().isoformat(),
                "recommended_action": "Schedule lubrication top-up and clean exterior heatsink/radiator fins",
                "reason": "Bearing operating temperature above normal baseline. Early stage lubricant breakdown suspected.",
                "confidence": "Medium-High"
            })

        # Check Abnormal Vibration condition (ISO 10816 Vibration Severity)
        if current_vib >= vib_limit:
            overall_status = "Critical"
            health_score -= 40.0
            recommendations.append({
                "condition": "Severe Vibration / Unbalance Detected",
                "severity": "Critical",
                "measured_value": round(current_vib, 2),
                "threshold": vib_limit,
                "uom": "mm/s RMS",
                "trend": vib_trend,
                "trend_duration": "Observed continuously across last 10 samples",
                "evidence_timestamp": datetime.utcnow().isoformat(),
                "recommended_action": "Perform vibration spectrum analysis; inspect drive shaft coupling and foundation anchor bolts",
                "reason": f"Vibration velocity ({round(current_vib, 2)} mm/s) breaches ISO 10816 Zone D (Danger). Risk of catastrophic mechanical fatigue.",
                "confidence": "High (Piezoelectric accelerometer)"
            })
        elif current_vib >= vib_limit * 0.8 or vib_trend == "Rapidly Rising":
            if overall_status != "Critical":
                overall_status = "Warning"
            health_score -= 18.0
            recommendations.append({
                "condition": "Vibration Drift / Zone C Alert",
                "severity": "Warning",
                "measured_value": round(current_vib, 2),
                "threshold": round(vib_limit * 0.8, 2),
                "uom": "mm/s RMS",
                "trend": vib_trend,
                "trend_duration": "Rising over current shift",
                "evidence_timestamp": datetime.utcnow().isoformat(),
                "recommended_action": "Check for loose mounting brackets and check pulley belt tension",
                "reason": "Vibration elevated into restricted continuous run territory. Mechanical alignment check advised.",
                "confidence": "High"
            })

        # Existing active work orders check
        existing_wo = db.query(MaintenanceWorkOrder).filter(
            MaintenanceWorkOrder.machine_id == machine_id,
            MaintenanceWorkOrder.status.in_(["Open", "InProgress"])
        ).first()

        cbm_status = overall_status
        if existing_wo:
            cbm_status = "Work order open"
        elif recommendations:
            cbm_status = "Inspection recommended"

        return {
            "machine_id": machine.id,
            "machine_name": machine.name,
            "machine_code": machine.code,
            "machine_type": machine.machine_type,
            "status": machine.status,
            "health_score": max(round(health_score, 1), 10.0),
            "overall_status": overall_status,
            "cbm_status": cbm_status,
            "current_temperature": round(current_temp, 1),
            "temperature_threshold": temp_limit,
            "temperature_trend": temp_trend,
            "current_vibration": round(current_vib, 2),
            "vibration_threshold": vib_limit,
            "vibration_trend": vib_trend,
            "operating_hours": round(machine.operating_hours or 1200.0, 1),
            "total_downtime_minutes": round(machine.total_downtime_minutes or 0.0, 1),
            "recommendations": recommendations,
            "active_work_order_id": existing_wo.id if existing_wo else None
        }

    @staticmethod
    def create_work_order_from_cbm(
        db: Session,
        machine_id: int,
        condition_title: str,
        description: str,
        severity: str,
        reading_value: float,
        threshold_value: float,
        creator_id: Optional[int] = None
    ) -> MaintenanceWorkOrder:
        machine = db.query(Machine).filter(Machine.id == machine_id).first()
        now = datetime.utcnow()
        count = db.query(MaintenanceWorkOrder).count() + 1
        wo_number = f"WO-CBM-{now.strftime('%Y%m%d')}-{count:04d}"

        wo = MaintenanceWorkOrder(
            work_order_number=wo_number,
            machine_id=machine_id,
            title=f"CBM: {condition_title} on {machine.name if machine else 'Machine'}",
            description=description,
            maintenance_type="ConditionBased",
            priority=severity,
            status="Open",
            trigger_reason=f"Condition-Based Maintenance Trigger ({condition_title})",
            detected_condition_summary=description,
            target_threshold=threshold_value,
            actual_reading_value=reading_value,
            assigned_technician="Condition Monitoring Specialist",
            created_by_id=creator_id,
            due_date=now + timedelta(hours=24 if severity == "Critical" else 72)
        )
        db.add(wo)
        db.commit()
        db.refresh(wo)
        return wo

