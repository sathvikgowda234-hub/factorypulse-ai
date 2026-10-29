from backend.app.config import utc_now
import math
import random
from datetime import datetime, timedelta
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from backend.app.models import (
    SimulationState, ProductionLine, Machine, Sensor, SensorReading,
    ProductionCountRecord, ProductionOrder, Alert, VarianceInvestigation,
    MaintenanceWorkOrder, AuditLog
)
from backend.app.sensor_diagnostics import SensorDiagnosticsEngine
from backend.app.cbm_engine import ConditionBasedMaintenanceEngine
from backend.app.reconciliation import ReconciliationEngine

class SimulationEngine:
    @staticmethod
    def get_or_create_state(db: Session) -> SimulationState:
        state = db.query(SimulationState).first()
        if not state:
            state = SimulationState(
                is_running=True,
                speed_multiplier=1.0,
                active_scenario="Normal",
                seed=42,
                tick_count=0,
                last_tick_at=utc_now()
            )
            db.add(state)
            db.commit()
            db.refresh(state)
        return state

    @staticmethod
    def tick(db: Session) -> Dict[str, Any]:
        """
        Executes one simulation step for all active production lines and sensors.
        Called periodically by background scheduler or manual step API.
        """
        state = SimulationEngine.get_or_create_state(db)
        if not state.is_running:
            return {"status": "paused", "tick_count": state.tick_count}

        now = utc_now()
        state.tick_count += 1
        state.last_tick_at = now
        speed = state.speed_multiplier or 1.0

        # Lines to advance
        lines = db.query(ProductionLine).all()
        for line in lines:
            order = db.query(ProductionOrder).filter(
                ProductionOrder.id == line.current_order_id
            ).first() if line.current_order_id else None

            # Get machines for this line
            machines = db.query(Machine).filter(Machine.line_id == line.id).all()
            is_jammed = line.status in ["Stopped", "Disrupted"]

            # Target rate is e.g. 60 units/minute -> per 2s tick that's 2.0 units
            base_tick_units = (line.target_rate_per_min / 30.0) * speed

            # 1. Update Expected Cumulative Output (always increases while order runs)
            last_record = db.query(ProductionCountRecord).filter(
                ProductionCountRecord.line_id == line.id
            ).order_by(ProductionCountRecord.timestamp.desc()).first()

            prev_cum_sensor = last_record.cumulative_sensor_count if last_record else (order.produced_quantity if order else 0.0)
            prev_cum_expected = last_record.cumulative_expected_count if last_record else (order.target_quantity * 0.4 if order else 0.0)
            prev_cum_erp = last_record.cumulative_erp_count if last_record else (order.erp_quantity if order else 0.0)

            new_cum_expected = prev_cum_expected + base_tick_units

            # 2. Actual rate and actual cumulative units
            if is_jammed:
                actual_rate = 0.0
                actual_tick_units = 0.0
                # CRITICAL RULE: cumulative production remains FLAT during stop, NEVER decreases
                new_cum_sensor = prev_cum_sensor
                new_cum_erp = prev_cum_erp
                event_type = "jam"
                notes = "Line stopped: mechanical infeed jam"
            else:
                # Normal variation around target rate (+/- 5%)
                noise = random.uniform(-0.1, 0.1) * base_tick_units
                actual_tick_units = max(0.0, base_tick_units + noise)
                actual_rate = (actual_tick_units / (2.0 / 60.0))
                new_cum_sensor = prev_cum_sensor + actual_tick_units
                new_cum_erp = prev_cum_erp + actual_tick_units
                event_type = "normal"
                notes = "Nominal continuous production"

            # Check if active scenario is Sensor Miscount
            if state.active_scenario == "Miscount" and line.id == (state.target_machine_id or 1):
                # Sensor undercounts by 25%
                actual_tick_units_sensor = actual_tick_units * 0.75
                new_cum_sensor = prev_cum_sensor + actual_tick_units_sensor
                event_type = "sensor_fault"
                notes = "Proximity sensor miscounting due to optical reflector jitter"

            # Create production count record for time-series charts
            new_record = ProductionCountRecord(
                line_id=line.id,
                machine_id=machines[0].id if machines else None,
                order_id=order.id if order else None,
                timestamp=now,
                sensor_count=round(actual_tick_units, 2),
                camera_count=round(actual_tick_units * (1.0 if not is_jammed else 0.0), 2),
                erp_count=round(actual_tick_units, 2),
                cumulative_sensor_count=round(new_cum_sensor, 1),
                cumulative_expected_count=round(new_cum_expected, 1),
                cumulative_erp_count=round(new_cum_erp, 1),
                actual_rate=round(actual_rate, 1),
                target_rate=round(line.target_rate_per_min, 1),
                event_type=event_type,
                notes=notes
            )
            db.add(new_record)

            # Update current order counters
            if order:
                order.produced_quantity = round(new_cum_sensor, 1)
                if state.active_scenario != "Miscount":
                    order.erp_quantity = round(new_cum_erp, 1)
                order.camera_quantity = round(new_cum_sensor * 0.99, 1)

            # 3. Advance Sensors for each Machine
            for machine in machines:
                sensors = db.query(Sensor).filter(Sensor.machine_id == machine.id).all()
                for s in sensors:
                    val = s.last_value
                    if s.sensor_type == "temperature":
                        if state.active_scenario == "Overheating" and machine.id == (state.target_machine_id or machine.id):
                            val = min(val + 0.8 * speed, 92.5)  # Rising above 75°C limit
                        elif is_jammed:
                            val = max(val - 0.2 * speed, 38.0)  # Cooling down when stopped
                        else:
                            val = 52.0 + random.uniform(-1.5, 1.5)  # Normal around 52°C
                    elif s.sensor_type == "vibration":
                        if state.active_scenario == "Vibration" and machine.id == (state.target_machine_id or machine.id):
                            val = min(val + 0.15 * speed, 6.8)  # Rising above 4.5 mm/s limit
                        elif is_jammed:
                            val = max(val - 0.3 * speed, 0.4)  # Machine idling
                        else:
                            val = 1.9 + random.uniform(-0.2, 0.2)  # Normal 1.9 mm/s
                    elif s.sensor_type == "flow":
                        if is_jammed:
                            val = 0.0
                        else:
                            val = 45.0 + random.uniform(-2.0, 2.0)
                    elif s.sensor_type == "count":
                        if s.is_fault_injected and s.fault_type == "stuck_reading":
                            val = s.last_value  # No change
                        else:
                            val = new_cum_sensor

                    s.last_value = round(val, 2)
                    s.last_seen_at = now

                    # Save sensor reading
                    reading = SensorReading(
                        sensor_id=s.id,
                        timestamp=now,
                        raw_value=round(val, 2),
                        validated_value=round(val, 2),
                        quality_flag=s.quality_status,
                        quality_reason="Telemetry updated",
                        source_type="simulated"
                    )
                    db.add(reading)

        db.commit()
        return {"status": "ok", "tick": state.tick_count, "scenario": state.active_scenario}

    @staticmethod
    def inject_scenario(
        db: Session,
        scenario: str,
        line_id: int = 1,
        machine_id: Optional[int] = None,
        sensor_id: Optional[int] = None,
        user_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """
        Injects specific deterministic industrial fault scenarios.
        """
        state = SimulationEngine.get_or_create_state(db)
        state.active_scenario = scenario
        state.target_machine_id = machine_id
        state.target_sensor_id = sensor_id
        now = utc_now()

        line = db.query(ProductionLine).filter(ProductionLine.id == line_id).first()
        target_machine = db.query(Machine).filter(
            Machine.id == (machine_id or (line.machines[0].id if line and line.machines else 1))
        ).first()

        alert_created = None
        case_created = None

        if scenario == "Jam":
            # 1. Line and machine to Stopped
            if line:
                line.status = "Stopped"
            if target_machine:
                target_machine.status = "Stopped"
                target_machine.last_downtime_start = now
                target_machine.total_downtime_minutes += 5.0

            # 2. Create high priority Production Stop Alert
            alert_count = db.query(Alert).count() + 1
            alert = Alert(
                alert_code=f"ALT-JAM-{now.strftime('%H%M%S')}-{alert_count:03d}",
                alert_type="ProductionStop",
                severity="Critical",
                line_id=line_id,
                machine_id=target_machine.id if target_machine else None,
                timestamp=now,
                title=f"Line Stop: Infeed Jam Detected on {target_machine.name if target_machine else 'Line'}",
                description="Machine photocell sensor detected flow interruption. Production rate dropped to 0 PPM. Infeed hopper motor tripped on thermal overload.",
                supporting_evidence="Zero pulse output on outfeed encoder while drive contactor is energized."
            )
            db.add(alert)
            db.flush()
            alert_created = alert.alert_code

            # 3. Create Investigation Case
            case_count = db.query(VarianceInvestigation).count() + 1
            inv = VarianceInvestigation(
                case_number=f"CASE-JAM-{now.strftime('%Y%m%d')}-{case_count:03d}",
                title=f"Unplanned Line Stop on {line.name if line else 'Line 1'}",
                severity="High",
                status="Open",
                line_id=line_id,
                machine_id=target_machine.id if target_machine else None,
                order_id=line.current_order_id if line else None,
                event_start=now,
                calculated_lost_output=120.0,  # ~2 minutes at 60ppm
                observed_discrepancy="Cumulative production rate flatlined at 0 units/min while ERP production order was active.",
                candidate_root_causes_json='["Mechanical packaging material jam at infeed", "Photocell proximity beam misalignment"]',
                evidence_json='["Conveyor motor current spike to 18A", "Zero delta on outfeed accumulation counter"]',
                attribution_status="Probable explanation",
                recommended_action="Inspect hopper infeed guide rails, clear obstruction, and verify optical alignment."
            )
            db.add(inv)
            db.flush()
            case_created = inv.case_number
            alert.related_case_id = inv.id

        elif scenario == "SensorFault":
            # Sensor transmitter offline or missing
            sensor = db.query(Sensor).filter(
                Sensor.id == (sensor_id or (target_machine.sensors[0].id if target_machine and target_machine.sensors else 1))
            ).first()
            if sensor:
                sensor.is_fault_injected = True
                sensor.fault_type = "stopped_reporting"
                sensor.communication_status = "Disconnected"
                sensor.quality_status = "Missing"

                alert_count = db.query(Alert).count() + 1
                alert = Alert(
                    alert_code=f"ALT-SEN-{now.strftime('%H%M%S')}-{alert_count:03d}",
                    alert_type="SensorQuality",
                    severity="High",
                    line_id=line_id,
                    machine_id=target_machine.id if target_machine else None,
                    sensor_id=sensor.id,
                    timestamp=now,
                    title=f"Sensor Communication Lost: {sensor.name} ({sensor.sensor_code})",
                    description=f"Sensor has stopped transmitting telemetry packets. Last valid value {sensor.last_value} {sensor.uom} at {now.strftime('%H:%M:%S')}. Downstream reconciliation flagged as DataQualityConcern.",
                    supporting_evidence="No Modbus TCP response packets after 3 retry attempts."
                )
                db.add(alert)
                db.flush()
                alert_created = alert.alert_code

        elif scenario == "Miscount":
            # Proximity sensor miscount
            sensor = db.query(Sensor).filter(
                Sensor.sensor_type == "count",
                Sensor.line_id == line_id
            ).first()
            if sensor:
                sensor.is_fault_injected = True
                sensor.fault_type = "sudden_jump"
                sensor.quality_status = "Suspect"

            alert_count = db.query(Alert).count() + 1
            alert = Alert(
                alert_code=f"ALT-CNT-{now.strftime('%H%M%S')}-{alert_count:03d}",
                alert_type="DiscrepancyVariance",
                severity="Medium",
                line_id=line_id,
                machine_id=target_machine.id if target_machine else None,
                timestamp=now,
                title="Sensor Counting Discrepancy Flagged",
                description="Variance of 25% detected between proximity counter and optical verification feed. Proximity pulse chatter suspected.",
                supporting_evidence="Photocell pulse width < 2ms detected, violating minimum debouncing threshold."
            )
            db.add(alert)
            db.flush()
            alert_created = alert.alert_code

        elif scenario == "Overheating":
            # Condition-Based Maintenance Overheat
            temp_sensor = db.query(Sensor).filter(
                Sensor.machine_id == target_machine.id,
                Sensor.sensor_type == "temperature"
            ).first() if target_machine else None

            if temp_sensor:
                temp_sensor.last_value = 84.5  # Exceeds 75°C
                temp_sensor.quality_status = "Valid"

            alert_count = db.query(Alert).count() + 1
            alert = Alert(
                alert_code=f"ALT-CBM-{now.strftime('%H%M%S')}-{alert_count:03d}",
                alert_type="CbmOverheat",
                severity="Critical",
                line_id=line_id,
                machine_id=target_machine.id if target_machine else None,
                sensor_id=temp_sensor.id if temp_sensor else None,
                timestamp=now,
                title=f"CBM Alert: Thermal Overheat on {target_machine.name if target_machine else 'Machine'} (84.5°C)",
                description=f"Bearing housing temperature reached 84.5°C, exceeding safety threshold of {target_machine.temp_threshold_c if target_machine else 75.0}°C. Condition-based maintenance inspection recommended.",
                supporting_evidence="Continuous upward thermal drift across past 20 minutes."
            )
            db.add(alert)
            db.flush()
            alert_created = alert.alert_code

        elif scenario == "Vibration":
            # Condition-Based Maintenance Vibration
            vib_sensor = db.query(Sensor).filter(
                Sensor.machine_id == target_machine.id,
                Sensor.sensor_type == "vibration"
            ).first() if target_machine else None

            if vib_sensor:
                vib_sensor.last_value = 5.8  # Exceeds 4.5 mm/s
                vib_sensor.quality_status = "Valid"

            alert_count = db.query(Alert).count() + 1
            alert = Alert(
                alert_code=f"ALT-VIB-{now.strftime('%H%M%S')}-{alert_count:03d}",
                alert_type="CbmVibration",
                severity="Critical",
                line_id=line_id,
                machine_id=target_machine.id if target_machine else None,
                sensor_id=vib_sensor.id if vib_sensor else None,
                timestamp=now,
                title=f"CBM Alert: Excessive Vibration on {target_machine.name if target_machine else 'Machine'} (5.8 mm/s)",
                description=f"Vibration velocity reached 5.8 mm/s RMS, breaching ISO 10816 Zone D limit of {target_machine.vibration_threshold_mm_s if target_machine else 4.5} mm/s. Structural fatigue hazard.",
                supporting_evidence="FFT harmonic peak at 1x rotational speed indicating unbalance or loose mountings."
            )
            db.add(alert)
            db.flush()
            alert_created = alert.alert_code

        elif scenario == "MaterialShortage":
            if line:
                line.status = "Disrupted"
            alert_count = db.query(Alert).count() + 1
            alert = Alert(
                alert_code=f"ALT-MAT-{now.strftime('%H%M%S')}-{alert_count:03d}",
                alert_type="MaterialShortage",
                severity="Medium",
                line_id=line_id,
                machine_id=target_machine.id if target_machine else None,
                timestamp=now,
                title="Material Feed Starvation Warning",
                description="Infeed hopper level dropped below 5% reserve threshold. Machine rate automatically throttled.",
                supporting_evidence="Hopper capacitive level sensor indicates empty state for > 60 seconds."
            )
            db.add(alert)
            db.flush()
            alert_created = alert.alert_code

        elif scenario == "Normal":
            # Restore normal operation
            if line:
                line.status = "Running"
            if target_machine:
                target_machine.status = "Running"

            # Reset sensors for this machine
            sensors = db.query(Sensor).filter(Sensor.machine_id == target_machine.id).all() if target_machine else []
            for s in sensors:
                s.is_fault_injected = False
                s.fault_type = None
                s.communication_status = "Connected"
                s.quality_status = "Valid"
                if s.sensor_type == "temperature":
                    s.last_value = 52.0
                elif s.sensor_type == "vibration":
                    s.last_value = 1.9

        # Audit log entry for scenario injection
        log = AuditLog(
            user_id=user_id or 1,
            action=f"SIMULATION_INJECT_{scenario.upper()}",
            entity_type="Simulation",
            entity_id=str(state.id),
            reason=f"Judges demonstration trigger: {scenario} on Line {line_id}",
            timestamp=now
        )
        db.add(log)
        db.commit()

        # Run reconciliation update so tables immediately reflect changes
        ReconciliationEngine.run_reconciliation(db, line_id=line_id)

        return {
            "status": "success",
            "scenario": scenario,
            "line_id": line_id,
            "machine_id": target_machine.id if target_machine else None,
            "alert_created": alert_created,
            "case_created": case_created
        }

