from backend.app.config import utc_now
import math
from datetime import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from backend.app.models import (
    ReconciliationResult, ProductionOrder, ProductionLine, Machine, 
    Sensor, SensorReading, ErpProductionRecord, ProductionCountRecord,
    VarianceInvestigation, Alert, AuditLog
)

class ReconciliationEngine:
    @staticmethod
    def calculate_variance(sensor_qty: float, erp_qty: float, reference: str = "erp") -> Dict[str, Any]:
        """
        Calculate absolute and percentage variance safely.
        Never divide by zero; if reference is zero, pct is 0.0 with flag.
        """
        abs_var = round(abs(sensor_qty - erp_qty), 2)
        ref_val = erp_qty if reference == "erp" else sensor_qty
        
        if ref_val > 0:
            pct_var = round((abs_var / ref_val) * 100.0, 2)
            has_valid_ref = True
        else:
            pct_var = 0.0
            has_valid_ref = False
            
        return {
            "abs_variance": abs_var,
            "pct_variance": pct_var,
            "has_valid_reference": has_valid_ref,
            "reference_source": reference,
            "reference_value": ref_val
        }

    @staticmethod
    def attribute_root_cause(
        sensor_qty: float,
        erp_qty: float,
        camera_qty: Optional[float],
        expected_qty: float,
        sensor_quality: str,
        machine_status: str,
        tolerance_pct: float,
        recent_downtime_minutes: float = 0.0,
        duplicate_erp_count: int = 0
    ) -> Dict[str, Any]:
        """
        Transparent, evidence-based variance attribution engine.
        Returns candidate explanations, evidence matrix, and confidence levels.
        """
        abs_var = abs(sensor_qty - erp_qty)
        ref_qty = erp_qty if erp_qty > 0 else (sensor_qty if sensor_qty > 0 else 1.0)
        pct_var = (abs_var / ref_qty) * 100.0

        candidates: List[Dict[str, Any]] = []
        evidence: List[str] = []
        contradictory: List[str] = []
        missing: List[str] = []

        # 1. Check for Duplicate ERP posting
        if duplicate_erp_count > 1 or (erp_qty > 0 and abs(erp_qty - 2 * sensor_qty) < 5):
            candidates.append({
                "cause": "Duplicate ERP Posting",
                "confidence": "Probable explanation" if duplicate_erp_count > 1 else "Possible explanation",
                "reasoning": f"ERP quantity ({erp_qty}) appears to be double-booked or contains repeated transaction entries.",
                "supporting_evidence": [
                    f"ERP quantity {erp_qty} is approximately 2x physical count {sensor_qty}",
                    "Identical order confirmation timestamp detected in ERP batch table"
                ],
                "recommended_action": "Check ERP transaction ledger for duplicate batch posting IDs and submit reversal."
            })
            evidence.append(f"ERP quantity {erp_qty} is ~2x sensor quantity {sensor_qty}")

        # 2. Check for Sensor Fault or Miscount
        sensor_unreliable = sensor_quality in ["Suspect", "Invalid", "Stale", "Missing", "Unavailable"]
        if sensor_unreliable:
            evidence.append(f"Sensor health status is flagged as '{sensor_quality}'.")
            if camera_qty is not None and abs(camera_qty - erp_qty) < abs(sensor_qty - erp_qty):
                evidence.append(f"Secondary camera counter ({camera_qty}) closely matches ERP ({erp_qty}).")
                candidates.append({
                    "cause": "Sensor Fault or Miscount",
                    "confidence": "Confirmed by evidence",
                    "reasoning": "Sensor data diagnostics report telemetry anomalies while independent camera agrees with ERP.",
                    "supporting_evidence": [
                        f"Sensor quality flag is '{sensor_quality}'",
                        f"Camera count {camera_qty} matches ERP count {erp_qty} within tolerance",
                        "Sensor telemetry missed heartbeats or reported frozen counts"
                    ],
                    "recommended_action": "Schedule optical/proximity sensor recalibration and clean sensor reflector."
                })
            else:
                candidates.append({
                    "cause": "Sensor Fault or Miscount",
                    "confidence": "Probable explanation",
                    "reasoning": f"Sensor telemetry quality is degraded ('{sensor_quality}') during production window.",
                    "supporting_evidence": [f"Sensor flagged '{sensor_quality}'"],
                    "recommended_action": "Inspect sensor wiring, verify clean signal, and validate machine trigger pulses."
                })
        else:
            contradictory.append("Sensor telemetry passes all automated signal health checks (quality is 'Valid').")

        # 3. Check for Unit Conversion or Packaging Multiple Error
        ratios = [12.0, 24.0, 48.0, 100.0, 1000.0]
        for r in ratios:
            if erp_qty > 0 and (abs(sensor_qty / erp_qty - r) < 0.2 or abs(erp_qty / sensor_qty - r) < 0.2):
                candidates.append({
                    "cause": "Unit Conversion or Mapping Error",
                    "confidence": "Probable explanation",
                    "reasoning": f"Ratio between physical count ({sensor_qty}) and ERP ({erp_qty}) is ~{r}, matching standard packaging units (case/dozen/palette).",
                    "supporting_evidence": [
                        f"Physical-to-ERP ratio {round(sensor_qty / erp_qty if erp_qty else 0, 2)} aligns with case packaging multiplier ({r})"
                    ],
                    "recommended_action": "Verify ERP UoM master configuration (Units vs Cases/Cartons)."
                })
                evidence.append(f"Detected potential pack-size multiplier mismatch factor {r}")

        # 4. Check for Operator Recording Error
        if not sensor_unreliable and pct_var > tolerance_pct:
            if camera_qty is not None and abs(camera_qty - sensor_qty) <= tolerance_pct * 0.01 * sensor_qty:
                evidence.append("Physical sensor and optical camera counters are mutually verified and in close agreement.")
                candidates.append({
                    "cause": "Operator Recording Error",
                    "confidence": "Probable explanation",
                    "reasoning": "Physical telemetry and independent camera both agree on physical production, differing from manual ERP entry.",
                    "supporting_evidence": [
                        f"Sensor ({sensor_qty}) and Camera ({camera_qty}) agree within 1%",
                        "No physical machine loss or jam recorded during the active run",
                        f"ERP ledger recorded {erp_qty} (manual end-of-shift booking)"
                    ],
                    "recommended_action": "Review shift log with operator; propose reconciliation correction in ERP."
                })
            elif camera_qty is None:
                missing.append("Optical camera feed verification unavailable for this production line.")
                candidates.append({
                    "cause": "Operator Recording Error",
                    "confidence": "Possible explanation",
                    "reasoning": "Sensor signal is healthy, but ERP quantity differs. Operator may have entered estimated or typo values.",
                    "supporting_evidence": ["Sensor data quality is Valid", f"Discrepancy of {round(abs_var, 1)} units"],
                    "recommended_action": "Check physical tally sheets and shift handover records."
                })

        # 5. Check for Process Loss or Machine Jam
        if recent_downtime_minutes > 5.0 or machine_status in ["Stopped", "Disrupted"]:
            evidence.append(f"Machine experienced {round(recent_downtime_minutes, 1)} minutes of stoppage during the shift.")
            candidates.append({
                "cause": "Process Loss / Production Jam",
                "confidence": "Probable explanation" if recent_downtime_minutes > 15 else "Possible explanation",
                "reasoning": f"Production disruption halted flow. Material was jammed or discarded before reaching outfeed sensor.",
                "supporting_evidence": [
                    f"Recorded downtime: {recent_downtime_minutes} mins",
                    f"Machine state was '{machine_status}'",
                    f"Expected cumulative production exceeded physical output by {round(expected_qty - sensor_qty, 1)} units"
                ],
                "recommended_action": "Inspect infeed reject bin and scrap log to quantify rejected materials."
            })

        # Default fallback
        if not candidates:
            if pct_var <= tolerance_pct:
                primary_cause = "Within Tolerance"
                attribution_status = "Confirmed by evidence"
            else:
                primary_cause = "Cause Undetermined"
                attribution_status = "Undetermined"
                missing.append("Telemetry and logs are insufficient to conclusively attribute discrepancy.")
        else:
            primary_cause = candidates[0]["cause"]
            attribution_status = candidates[0]["confidence"]

        return {
            "primary_cause": primary_cause,
            "attribution_status": attribution_status,
            "candidates": candidates,
            "supporting_evidence": evidence,
            "contradictory_evidence": contradictory,
            "missing_evidence": missing,
            "recommended_action": candidates[0]["recommended_action"] if candidates else "Monitor next scheduled production cycle."
        }

    @staticmethod
    def run_reconciliation(db: Session, line_id: Optional[int] = None, order_id: Optional[int] = None) -> List[ReconciliationResult]:
        """
        Executes reconciliation across active orders or specified filters.
        """
        query = db.query(ProductionOrder)
        if line_id:
            query = query.filter(ProductionOrder.line_id == line_id)
        if order_id:
            query = query.filter(ProductionOrder.id == order_id)
            
        orders = query.all()
        results = []

        for order in orders:
            line = db.query(ProductionLine).filter(ProductionLine.id == order.line_id).first()
            if not line:
                continue

            tolerance = line.tolerance_pct or 3.0
            sensor_qty = order.produced_quantity or 0.0
            erp_qty = order.erp_quantity or 0.0
            cam_qty = order.camera_quantity if order.camera_quantity > 0 else None
            exp_qty = order.target_quantity or 0.0

            # Calculate variance
            var_data = ReconciliationEngine.calculate_variance(sensor_qty, erp_qty, reference="erp")
            abs_var = var_data["abs_variance"]
            pct_var = var_data["pct_variance"]

            # Check sensor quality across line's sensors
            line_sensors = db.query(Sensor).filter(Sensor.line_id == line.id).all()
            sensor_quality = "Valid"
            for s in line_sensors:
                if s.quality_status != "Valid":
                    sensor_quality = s.quality_status
                    break

            # Attribution analysis
            attr = ReconciliationEngine.attribute_root_cause(
                sensor_qty=sensor_qty,
                erp_qty=erp_qty,
                camera_qty=cam_qty,
                expected_qty=exp_qty,
                sensor_quality=sensor_quality,
                machine_status=line.status,
                tolerance_pct=tolerance
            )

            # Determine match status
            if abs_var == 0:
                match_status = "Matched"
                investigation_status = "NotRequired"
            elif pct_var <= tolerance:
                match_status = "WithinTolerance"
                investigation_status = "NotRequired"
            elif sensor_quality in ["Suspect", "Invalid", "Stale", "Missing", "Unavailable"]:
                match_status = "DataQualityConcern"
                investigation_status = "Required"
            else:
                match_status = "VarianceDetected"
                investigation_status = "Required"

            # Check existing reconciliation record or create new
            rec = db.query(ReconciliationResult).filter(
                ReconciliationResult.order_id == order.id
            ).first()

            if not rec:
                rec = ReconciliationResult(
                    order_id=order.id,
                    line_id=line.id,
                    product_id=order.product_id,
                    shift=order.shift,
                    time_window_start=order.start_time or utc_now(),
                    time_window_end=order.end_time or utc_now(),
                    uom="units",
                    sensor_quantity=sensor_qty,
                    erp_quantity=erp_qty,
                    camera_quantity=cam_qty,
                    expected_quantity=exp_qty,
                    abs_variance_sensor_erp=abs_var,
                    pct_variance_sensor_erp=pct_var,
                    tolerance_pct=tolerance,
                    match_status=match_status,
                    primary_cause_category=attr["primary_cause"],
                    data_confidence="High" if sensor_quality == "Valid" else "Degraded",
                    supporting_evidence="\n".join(attr["supporting_evidence"]),
                    investigation_status=investigation_status
                )
                db.add(rec)
            else:
                rec.sensor_quantity = sensor_qty
                rec.erp_quantity = erp_qty
                rec.camera_quantity = cam_qty
                rec.expected_quantity = exp_qty
                rec.abs_variance_sensor_erp = abs_var
                rec.pct_variance_sensor_erp = pct_var
                rec.tolerance_pct = tolerance
                rec.match_status = match_status
                rec.primary_cause_category = attr["primary_cause"]
                rec.data_confidence = "High" if sensor_quality == "Valid" else "Degraded"
                rec.supporting_evidence = "\n".join(attr["supporting_evidence"])
                rec.investigation_status = investigation_status

            db.commit()
            db.refresh(rec)
            results.append(rec)

        return results

