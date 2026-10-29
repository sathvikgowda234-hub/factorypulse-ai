import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from backend.app.config import settings
from backend.app.database import engine, Base, SessionLocal
from backend.app.seed_data import seed_database
from backend.app.simulation import SimulationEngine
from backend.app.websocket_manager import ws_manager

# Import route modules
from backend.app.routes import (
    auth_routes,
    dashboard_routes,
    production_routes,
    sensor_routes,
    reconciliation_routes,
    erp_routes,
    bom_routes,
    investigation_routes,
    cbm_routes,
    alert_routes,
    order_routes,
    worker_routes,
    report_routes,
    audit_routes,
    admin_routes,
    camera_routes,
    simulation_routes
)

async def simulation_background_loop():
    """
    Background worker loop that periodically ticks the active simulation
    and broadcasts state updates over WebSockets.
    """
    while True:
        try:
            await asyncio.sleep(settings.SIMULATION_TICK_SECONDS)
            db = SessionLocal()
            try:
                state = SimulationEngine.get_or_create_state(db)
                if state.is_running:
                    tick_res = SimulationEngine.tick(db)
                    await ws_manager.broadcast({
                        "type": "TICK",
                        "tick_count": state.tick_count,
                        "scenario": state.active_scenario,
                        "timestamp": state.last_tick_at.isoformat()
                    })
            finally:
                db.close()
        except asyncio.CancelledError:
            break
        except Exception as e:
            # Prevent background loop crash
            await asyncio.sleep(2)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: ensure models registered, create tables and seed baseline data
    import backend.app.models
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    # Launch background simulation ticker
    sim_task = asyncio.create_task(simulation_background_loop())
    yield
    # Shutdown
    sim_task.cancel()

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="FactoryPulse AI: Connecting physical production with trusted enterprise records.",
    version=settings.VERSION,
    lifespan=lifespan
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register REST Routers
app.include_router(auth_routes.router, prefix=settings.API_PREFIX)
app.include_router(dashboard_routes.router, prefix=settings.API_PREFIX)
app.include_router(production_routes.router, prefix=settings.API_PREFIX)
app.include_router(sensor_routes.router, prefix=settings.API_PREFIX)
app.include_router(reconciliation_routes.router, prefix=settings.API_PREFIX)
app.include_router(erp_routes.router, prefix=settings.API_PREFIX)
app.include_router(bom_routes.router, prefix=settings.API_PREFIX)
app.include_router(investigation_routes.router, prefix=settings.API_PREFIX)
app.include_router(cbm_routes.router, prefix=settings.API_PREFIX)
app.include_router(alert_routes.router, prefix=settings.API_PREFIX)
app.include_router(order_routes.router, prefix=settings.API_PREFIX)
app.include_router(worker_routes.router, prefix=settings.API_PREFIX)
app.include_router(report_routes.router, prefix=settings.API_PREFIX)
app.include_router(audit_routes.router, prefix=settings.API_PREFIX)
app.include_router(admin_routes.router, prefix=settings.API_PREFIX)
app.include_router(camera_routes.router, prefix=settings.API_PREFIX)
app.include_router(simulation_routes.router, prefix=settings.API_PREFIX)

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            # Keep-alive receive
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "tagline": settings.TAGLINE,
        "version": settings.VERSION
    }

# Serve static frontend build if present
import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

dist_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "dist")
if os.path.exists(dist_dir):
    assets_dir = os.path.join(dist_dir, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api") or full_path in ["ws", "health"]:
            return {"error": "Endpoint not found"}
        candidate_file = os.path.join(dist_dir, full_path)
        if os.path.exists(candidate_file) and os.path.isfile(candidate_file):
            return FileResponse(candidate_file)
        return FileResponse(os.path.join(dist_dir, "index.html"))

