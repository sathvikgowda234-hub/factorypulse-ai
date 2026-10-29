import subprocess
import time
import urllib.request
import json
import sys

def main():
    print("Starting uvicorn backend server on 127.0.0.1:8000...")
    proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000"])
    
    try:
        # Wait for server to come up
        time.sleep(3)
        
        # 1. Health endpoint
        with urllib.request.urlopen("http://127.0.0.1:8000/health", timeout=5) as r:
            health = json.loads(r.read().decode())
            print("1. Health Endpoint: HTTP 200 OK ->", health["service"])
            assert health["status"] == "healthy"

        # 2. SPA Root endpoint
        with urllib.request.urlopen("http://127.0.0.1:8000/", timeout=5) as r:
            html = r.read().decode()
            print("2. Frontend SPA Root: HTTP 200 OK -> Bytes:", len(html))
            assert "FactoryPulse AI" in html

        # 3. Dashboard Overview API
        with urllib.request.urlopen("http://127.0.0.1:8000/api/dashboard/overview", timeout=5) as r:
            dash = json.loads(r.read().decode())
            print("3. Dashboard Overview: HTTP 200 OK -> KPIs:", list(dash["kpis"].keys()))
            assert "total_production_recorded" in dash["kpis"]
            assert len(dash["timeseries_data"]) > 0

        # 4. Reconciliation API
        with urllib.request.urlopen("http://127.0.0.1:8000/api/reconciliation/", timeout=5) as r:
            rec = json.loads(r.read().decode())
            print("4. Reconciliation Ledger: HTTP 200 OK -> Records count:", len(rec))
            assert len(rec) > 0

        # 5. Sensor Telemetry API
        with urllib.request.urlopen("http://127.0.0.1:8000/api/sensors/", timeout=5) as r:
            sensors = json.loads(r.read().decode())
            print("5. Sensor Array: HTTP 200 OK -> Sensors active:", len(sensors))
            assert len(sensors) > 0

        # 6. Condition-Based Maintenance Health API
        with urllib.request.urlopen("http://127.0.0.1:8000/api/cbm/machine-health", timeout=5) as r:
            cbm = json.loads(r.read().decode())
            print("6. CBM Machine Health: HTTP 200 OK -> Machines monitored:", len(cbm))
            assert len(cbm) > 0

        # 7. Simulation State API
        with urllib.request.urlopen("http://127.0.0.1:8000/api/simulation/state", timeout=5) as r:
            sim = json.loads(r.read().decode())
            print("7. Simulation State: HTTP 200 OK -> Running:", sim["is_running"], "Scenario:", sim["active_scenario"])

        # 8. CSS Bundle check
        import re
        css_match = re.search(r'href=["\'](/assets/index-[^"\']+\.css)["\']', html)
        if css_match:
            css_path = css_match.group(1)
            with urllib.request.urlopen(f"http://127.0.0.1:8000{css_path}", timeout=5) as r:
                css_data = r.read().decode()
                print(f"8. CSS Bundle Served: HTTP 200 OK -> {css_path} ({len(css_data)} bytes)")
                assert len(css_data) > 20000, "CSS bundle is too small, Tailwind might not be compiled!"
                assert "bg-slate-900" in css_data

        print("\nALL 8 LIVE INTEGRATION TESTS PASSED SUCCESSFULLY!")

    finally:
        print("Terminating test uvicorn process...")
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except Exception:
            proc.kill()

if __name__ == "__main__":
    main()

