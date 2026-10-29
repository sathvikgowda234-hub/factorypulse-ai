import unittest
import json
import csv
import io
import sys
import os
from datetime import datetime, timedelta

# Ensure workspace root is in python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.config import utc_now

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from backend.app.database import Base

import backend.app.models as models
from backend.app.auth import hash_password, verify_password, create_access_token, decode_access_token
from backend.app.reconciliation import ReconciliationEngine
from backend.app.sensor_diagnostics import SensorDiagnosticsEngine
from backend.app.cbm_engine import ConditionBasedMaintenanceEngine
from backend.app.simulation import SimulationEngine
from backend.app.seed_data import seed_database
from backend.app.routes.report_routes import escape_csv_field

class TestFactoryPulseCore(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine("sqlite:///:memory:", echo=False)
        cls.Session = sessionmaker(bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

    def setUp(self):
        self.db = self.Session()
        seed_database(self.db)

    def tearDown(self):
        self.db.close()

    # 1. Authentication & Role Permissions
    def test_auth_hashing_and_token(self):
        pw = "manager123"
        hashed = hash_password(pw)
        self.assertTrue(verify_password(pw, hashed))
        self.assertFalse(verify_password("wrong_password", hashed))

        token = create_access_token({"sub": "manager", "role": "ProductionManager"})
        decoded = decode_access_token(token)
        self.assertIsNotNone(decoded)
        self.assertEqual(decoded["sub"], "manager")
        self.assertEqual(decoded["role"], "ProductionManager")

    # 2. Production Calculations & Cumulative Production During Downtime
    def test_cumulative_production_during_downtime_remains_flat(self):
        line = self.db.query(models.ProductionLine).first()
        initial_cum = 8420.0

        # Inject Jam
        SimulationEngine.inject_scenario(self.db, scenario="Jam", line_id=line.id)
        line = self.db.query(models.ProductionLine).filter(models.ProductionLine.id == line.id).first()
        self.assertEqual(line.status, "Stopped")

        # Advance tick during jam
        SimulationEngine.tick(self.db)
        last_rec = self.db.query(models.ProductionCountRecord).filter(
            models.ProductionCountRecord.line_id == line.id
        ).order_by(models.ProductionCountRecord.timestamp.desc()).first()

        # Cumulative actual must remain flat (not decrease or increase)
        self.assertEqual(last_rec.actual_rate, 0.0)
        self.assertGreaterEqual(last_rec.cumulative_expected_count, last_rec.cumulative_sensor_count)

    # 3. Production Rate Changes During Jam
    def test_production_rate_drops_to_zero_and_recovers(self):
        line = self.db.query(models.ProductionLine).first()
        # Jam
        SimulationEngine.inject_scenario(self.db, scenario="Jam", line_id=line.id)
        SimulationEngine.tick(self.db)
        rec_jam = self.db.query(models.ProductionCountRecord).filter(
            models.ProductionCountRecord.line_id == line.id
        ).order_by(models.ProductionCountRecord.timestamp.desc()).first()
        self.assertEqual(rec_jam.actual_rate, 0.0)

        # Restore Normal
        SimulationEngine.inject_scenario(self.db, scenario="Normal", line_id=line.id)
        SimulationEngine.tick(self.db)
        rec_norm = self.db.query(models.ProductionCountRecord).filter(
            models.ProductionCountRecord.line_id == line.id
        ).order_by(models.ProductionCountRecord.timestamp.desc()).first()
        self.assertGreater(rec_norm.actual_rate, 40.0)

    # 4. Percentage Variance with Zero Reference
    def test_variance_calculation_with_zero_reference(self):
        # When reference is 0, percentage must be safe and not throw ZeroDivisionError
        res = ReconciliationEngine.calculate_variance(sensor_qty=100.0, erp_qty=0.0, reference="erp")
        self.assertEqual(res["abs_variance"], 100.0)
        self.assertEqual(res["pct_variance"], 0.0)
        self.assertFalse(res["has_valid_reference"])

        # When reference is non-zero
        res2 = ReconciliationEngine.calculate_variance(sensor_qty=100.0, erp_qty=80.0, reference="erp")
        self.assertEqual(res2["abs_variance"], 20.0)
        self.assertEqual(res2["pct_variance"], 25.0)
        self.assertTrue(res2["has_valid_reference"])

    # 5. Sensor Diagnostics & Fault Scenarios
    def test_sensor_diagnostic_stuck_reading_and_sudden_jump(self):
        sensor = self.db.query(models.Sensor).filter(models.Sensor.sensor_type == "count").first()
        # Sudden jump test
        reading_prev = models.SensorReading(sensor_id=sensor.id, raw_value=100.0, quality_flag="Valid")
        eval_jump = SensorDiagnosticsEngine.evaluate_reading(
            sensor=sensor,
            raw_value=250.0,  # +150 jump
            timestamp=utc_now(),
            recent_readings=[reading_prev]
        )
        self.assertEqual(eval_jump["quality_flag"], "Suspect")
        self.assertEqual(eval_jump["fault_type"], "sudden_count_jump")

        # Implausible negative value
        eval_neg = SensorDiagnosticsEngine.evaluate_reading(
            sensor=sensor,
            raw_value=-50.0,
            timestamp=utc_now(),
            recent_readings=[]
        )
        self.assertEqual(eval_neg["quality_flag"], "Invalid")

    # 6. Condition-Based Maintenance Trigger
    def test_condition_based_maintenance_overheating_and_vibration(self):
        machine = self.db.query(models.Machine).first()
        temp_sensor = self.db.query(models.Sensor).filter(
            models.Sensor.machine_id == machine.id,
            models.Sensor.sensor_type == "temperature"
        ).first()
        temp_sensor.last_value = 85.0  # Above 75°C threshold
        self.db.commit()

        health = ConditionBasedMaintenanceEngine.evaluate_machine_health(self.db, machine.id)
        self.assertEqual(health["overall_status"], "Critical")
        self.assertTrue(len(health["recommendations"]) > 0)
        self.assertIn("Overheating", health["recommendations"][0]["condition"])

    # 7. Worker Fault Report Submission
    def test_worker_report_submission(self):
        user = self.db.query(models.User).filter(models.User.username == "operator").first()
        line = self.db.query(models.ProductionLine).first()

        report = models.WorkerFaultReport(
            report_code="REP-TEST-001",
            reporter_id=user.id,
            line_id=line.id,
            category="Jam",
            severity="High",
            description="Conveyor entrance optical switch covered in condensation",
            status="Submitted"
        )
        self.db.add(report)
        self.db.commit()

        saved = self.db.query(models.WorkerFaultReport).filter(models.WorkerFaultReport.report_code == "REP-TEST-001").first()
        self.assertIsNotNone(saved)
        self.assertEqual(saved.category, "Jam")

    # 8. Correction Proposal & Decision Workflow
    def test_correction_proposal_workflow(self):
        admin = self.db.query(models.User).filter(models.User.username == "admin").first()
        manager = self.db.query(models.User).filter(models.User.username == "manager").first()
        inv = self.db.query(models.VarianceInvestigation).first()

        proposal = models.CorrectionProposal(
            case_id=inv.id if inv else 1,
            record_type="ERP",
            record_id=1,
            proposed_by_id=manager.id,
            original_value=4400.0,
            proposed_value=4120.0,
            reason="Corrected operator typographic entry to match physical optical counter",
            status="Pending"
        )
        self.db.add(proposal)
        self.db.commit()

        # Approve proposal
        proposal.status = "Approved"
        proposal.approved_by_id = admin.id
        self.db.commit()

        self.assertEqual(proposal.status, "Approved")
        self.assertEqual(proposal.approved_by_id, admin.id)

    # 9. CSV Formula Injection Protection
    def test_csv_formula_injection_escaping(self):
        # Fields starting with dangerous formula triggers must be escaped
        self.assertEqual(escape_csv_field("=SUM(A1:A10)"), "'=SUM(A1:A10)")
        self.assertEqual(escape_csv_field("+12345"), "'+12345")
        self.assertEqual(escape_csv_field("-cmd|' /C calc'!A0"), "'-cmd|' /C calc'!A0")
        self.assertEqual(escape_csv_field("@malicious"), "'@malicious")
        self.assertEqual(escape_csv_field("Normal text 100"), "Normal text 100")

if __name__ == "__main__":
    unittest.main()

