from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import SimulationState, AuditLog
from backend.app.schemas import SimulationScenarioRequest
from backend.app.simulation import SimulationEngine
from backend.app.auth import get_current_user

router = APIRouter(prefix="/simulation", tags=["Demo Simulation Engine"])

@router.get("/state")
def get_simulation_state(db: Session = Depends(get_db)):
    state = SimulationEngine.get_or_create_state(db)
    return {
        "is_running": state.is_running,
        "speed_multiplier": state.speed_multiplier,
        "active_scenario": state.active_scenario,
        "target_machine_id": state.target_machine_id,
        "target_sensor_id": state.target_sensor_id,
        "tick_count": state.tick_count,
        "last_tick_at": state.last_tick_at.strftime("%H:%M:%S") if state.last_tick_at else None
    }

@router.post("/start")
def start_simulation(db: Session = Depends(get_db)):
    state = SimulationEngine.get_or_create_state(db)
    state.is_running = True
    db.commit()
    return {"status": "running"}

@router.post("/pause")
def pause_simulation(db: Session = Depends(get_db)):
    state = SimulationEngine.get_or_create_state(db)
    state.is_running = False
    db.commit()
    return {"status": "paused"}

@router.post("/speed")
def set_speed(speed: float = Body(..., embed=True), db: Session = Depends(get_db)):
    state = SimulationEngine.get_or_create_state(db)
    state.speed_multiplier = max(0.5, min(speed, 20.0))
    db.commit()
    return {"status": "success", "speed_multiplier": state.speed_multiplier}

@router.post("/tick")
def execute_tick(db: Session = Depends(get_db)):
    """
    Executes one simulation step across all production lines and machines.
    """
    return SimulationEngine.tick(db)

@router.post("/inject")
def inject_scenario(
    req: SimulationScenarioRequest,
    db: Session = Depends(get_db)
):
    """
    Judges trigger: injects a deterministic scenario (Jam, SensorFault, Miscount, Overheating, Vibration, MaterialShortage, Normal).
    """
    result = SimulationEngine.inject_scenario(
        db=db,
        scenario=req.scenario,
        line_id=req.line_id or 1,
        machine_id=req.machine_id,
        sensor_id=req.sensor_id
    )
    return result

@router.post("/reset-demo-dataset")
def reset_demo_dataset(db: Session = Depends(get_db)):
    from sqlalchemy import text
    from backend.app.models import (
        User, Factory, ProductionLine, Machine, Product, ProductionOrder,
        Sensor, SensorReading, ProductionCountRecord, BillOfMaterial,
        MaterialConsumptionRecord, ReconciliationResult, VarianceInvestigation,
        Alert, MaintenanceWorkOrder, CameraSession, AuditLog, WorkerFaultReport,
        CorrectionProposal
    )
    try:
        db.execute(text("PRAGMA foreign_keys = OFF;"))
        for model in [
            CorrectionProposal, WorkerFaultReport, AuditLog, CameraSession,
            MaintenanceWorkOrder, Alert, VarianceInvestigation, ReconciliationResult,
            MaterialConsumptionRecord, BillOfMaterial, ProductionCountRecord,
            SensorReading, Sensor, ProductionOrder, Machine, Product,
            ProductionLine, Factory, User
        ]:
            db.query(model).delete()
        db.commit()
        db.execute(text("PRAGMA foreign_keys = ON;"))
        db.commit()
    except Exception:
        db.rollback()
        for model in [
            CorrectionProposal, WorkerFaultReport, AuditLog, CameraSession,
            MaintenanceWorkOrder, Alert, VarianceInvestigation, ReconciliationResult,
            MaterialConsumptionRecord, BillOfMaterial, ProductionCountRecord,
            SensorReading, Sensor, ProductionOrder, Machine, Product,
            ProductionLine, Factory, User
        ]:
            try:
                db.query(model).delete()
            except Exception:
                pass
        db.commit()

    from backend.app.seed_data import seed_database
    seed_database(db)

    state = SimulationEngine.get_or_create_state(db)
    state.active_scenario = "Normal"
    state.is_running = True
    db.commit()

    return {"status": "success", "message": "Demo dataset cleanly reseeded."}
