from backend.app.config import utc_now
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from backend.app.database import get_db
from backend.app.models import CameraSession, CameraDetectionEvent, Sensor, AuditLog
from backend.app.auth import get_current_user

router = APIRouter(prefix="/camera", tags=["Camera-Based Counting"])

@router.get("/sessions")
def get_camera_sessions(line_id: Optional[int] = Query(None), db: Session = Depends(get_db)):
    query = db.query(CameraSession)
    if line_id:
        query = query.filter(CameraSession.line_id == line_id)
    sessions = query.all()

    output = []
    for s in sessions:
        # Compare with physical sensor count on same line
        sensor = db.query(Sensor).filter(
            Sensor.line_id == s.line_id,
            Sensor.sensor_type == "count"
        ).first()

        sensor_count = sensor.last_value if sensor else 0.0
        discrepancy = round(abs(s.total_count - sensor_count), 1)
        pct_discrepancy = round((discrepancy / s.total_count * 100.0), 2) if s.total_count > 0 else 0.0

        output.append({
            "id": s.id,
            "session_name": s.session_name,
            "line_id": s.line_id,
            "machine_id": s.machine_id,
            "status": s.status,
            "camera_source": s.camera_source,
            "total_count": s.total_count,
            "target_count": s.target_count,
            "fps": s.fps,
            "tracking_confidence": s.tracking_confidence,
            "sensor_count": sensor_count,
            "count_discrepancy": discrepancy,
            "pct_discrepancy": pct_discrepancy,
            "start_time": s.start_time.strftime("%Y-%m-%d %H:%M:%S")
        })
    return output

@router.post("/sessions/{session_id}/action")
def control_camera_session(
    session_id: int,
    action: str = Body(..., embed=True),  # start, pause, resume, reset
    db: Session = Depends(get_db)
):
    s = db.query(CameraSession).filter(CameraSession.id == session_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Camera session not found")

    if action == "pause":
        s.status = "paused"
    elif action in ["start", "resume"]:
        s.status = "active"
    elif action == "reset":
        s.total_count = 0
        s.start_time = utc_now()
    else:
        raise HTTPException(status_code=400, detail="Invalid action: choose start, pause, resume, reset")

    db.add(AuditLog(
        action=f"CAMERA_SESSION_{action.upper()}",
        entity_type="CameraSession",
        entity_id=str(s.id),
        reason=f"Operator executed {action} on optical counting session {s.session_name}"
    ))
    db.commit()
    return {"status": "success", "session_status": s.status, "total_count": s.total_count}

@router.post("/sessions/{session_id}/increment")
def increment_camera_count(
    session_id: int,
    detected_count: int = Body(1, embed=True),
    db: Session = Depends(get_db)
):
    """
    Called by browser WebRTC client or automated detector when objects cross the virtual tripwire.
    """
    s = db.query(CameraSession).filter(CameraSession.id == session_id).first()
    if not s or s.status != "active":
        return {"status": "inactive"}

    s.total_count += detected_count
    event = CameraDetectionEvent(
        session_id=s.id,
        timestamp=utc_now(),
        object_id=s.total_count,
        detection_confidence=0.97,
        crossing_direction="infeed_to_outfeed"
    )
    db.add(event)
    db.commit()
    return {"status": "counted", "total_count": s.total_count}

