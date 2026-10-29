# FactoryPulse AI
> **“Connecting physical production with trusted enterprise records.”**
> Complete Industrial Production Reconciliation, Sensor Fault Detection and Condition-Based Maintenance Platform (ER-04 Hackathon Problem Statement).

---

## 🏭 Overview & Problem Statement

In industrial manufacturing, plant managers frequently face the dilemma:
**“When the machine says one thing and the ERP says another.”**

- **The Shop Floor Machine** records physical pulse cycles via optical or proximity encoders.
- **The ERP System (SAP, Oracle, NetSuite)** records manual batch confirmations or periodic shift bookings.
- **The Gap:** Telemetry noise, encoder pulse bounce, unreported jams, material leakage, typographic typos, or duplicate batch bookings cause phantom inventory, regulatory non-compliance, and undetected losses.

**FactoryPulse AI** bridges this gap by cross-reconciling physical machine sensors, enterprise ERP transactions, and optical computer vision counters in real time. It diagnoses the root cause of variances, validates sensor signal health, predicts equipment breakdown via Condition-Based Maintenance (CBM), and enforces immutable audit trails for every ledger correction.

---

## 🚀 Key Architectural Features

1. **Deterministic Production Reconciliation Engine**
   - Multi-source comparison: Physical Sensors vs. ERP Transactions vs. Optical Camera Counters vs. Planned Quota.
   - Normalized by line, machine, production order, shift, and Unit of Measure (UoM).
   - Safe percentage variance calculation with zero-reference divide-by-zero protection.
   - Transparent, evidence-based root cause attribution: *Operator Recording Error, Sensor Fault or Miscount, Process Loss / Jam, Recipe Drift, Timing/Shift Boundary Mismatch, Unit Conversion Error, Duplicate ERP Posting, or Undetermined.*

2. **10 Transparent Sensor Diagnostic Scenarios**
   - Signal evaluation for:
     1. Transmitter Silence / Missing packets
     2. Stuck reading / Frozen encoder
     3. Sudden count jump / Optical pulse chatter
     4. Duplicate timestamps / Collision packets
     5. Optical tripwire vs. proximity disagreement
     6. Independent ERP ledger conflict
     7. State-flow inversion (flow detected while machine stopped)
     8. Threshold breach (thermal & vibration ISO limits)
     9. Delayed telemetry / Stale buffering
     10. Implausible / Out-of-bounds readings
   - Quality status flags: `Valid`, `Suspect`, `Invalid`, `Missing`, `Stale`, `Unavailable`.
   - Never silently deletes raw telemetry — preserves original readings with diagnostic flags.

3. **Condition-Based Maintenance (CBM) Module**
   - Continuous thermal signature monitoring (°C) and piezoelectric vibration velocity (mm/s RMS).
   - Evaluated against ISO 10816 Zone D vibration severity standards.
   - Physics-based drift detection triggering automated maintenance recommendations.
   - Direct 1-click **Create Work Order** dispatch from condition alerts.

4. **Interactive Dual-Graph Production Visualizations**
   - **Graph A (Cumulative Production):** Actual cumulative vs Expected quota. During a machine stop, actual cumulative production stays completely **FLAT** (never decreases), while expected cumulative quota continues increasing.
   - **Graph B (Instantaneous Production Rate):** Actual rate vs Target rate. Plummets to **0 PPM** during an infeed jam, annotates stoppage intervals, and shows recovery when production resumes.

5. **Repeatable Hackathon Simulation Engine**
   - Deterministic scenario injection for judges:
     - `Inject Production Jam` (Rate drops to 0, cumulative freezes, alert generated, investigation case opened).
     - `Inject Sensor Failure` (Transmitter offline, readings flagged as Missing).
     - `Inject Sensor Miscount` (25% undercounting variance injected).
     - `Inject Overheating (CBM)` (Spindle bearing reaches 84.5°C > 75°C threshold).
     - `Inject Abnormal Vibration (CBM)` (Gantry vibration reaches 5.8 mm/s > 4.5 mm/s ISO limit).
     - `Inject Material Starvation` (Hopper level drops, rate throttled).
     - `Restore Normal Production` (Restores all lines to rated nominal speed).
     - `Reset Demo Dataset` (Restores factory baseline state).

6. **Full 9-Step ERP CSV Ingest Center**
   - Downloadable CSV templates for production orders, ERP transactions, material consumption, BOMs, and equipment master.
   - Preview and column mapping, row-level validation errors, and duplicate handling.
   - CSV formula-injection protection (escapes `=`, `+`, `-`, `@`).

7. **Operator Fault Reporting & Investigation Workspace**
   - Mobile-friendly fault report form with category, severity, description, photo upload, and production impact.
   - Formal investigation workflow: assign investigators, propose ledger corrections, manager approval/rejection, and required justification notes.

8. **Role-Based Access Control (RBAC) & Audit Trail**
   - 3 roles: **Administrator**, **Production Manager**, and **Worker / Operator**.
   - Instant Demo Role Switcher in the top navigation bar.
   - Immutable audit trail recording user, action, timestamp, entity ID, previous/new values, and documented rationale.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| **Backend** | Python 3.14, FastAPI, SQLAlchemy ORM, Pydantic, NumPy, WebSockets, Starlette |
| **Database** | SQLite (Embedded persistent `factorypulse.db` with concurrent thread pooling) / PostgreSQL compatible |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts |
| **Audio/Vision** | HTML5 MediaDevices WebRTC API + Computer Vision Optical Tripwire Tracker |
| **Testing** | Python `unittest` suite (9 test groups, 100% pass rate) + live subprocess integration verification |

---

## 📦 Project Structure

```
sattgo/
├── backend/
│   ├── app/
│   │   ├── config.py                 # Application settings, tolerances, secret keys
│   │   ├── database.py               # SQLAlchemy SQLite engine & session maker
│   │   ├── models.py                 # 22 Normalized relational database tables
│   │   ├── schemas.py                # Pydantic schemas for validation
│   │   ├── auth.py                   # PBKDF2/SHA-256 auth, JWT handling, role checks
│   │   ├── seed_data.py              # Realistic factory baseline data seeder
│   │   ├── simulation.py             # Deterministic simulation & scenario injection engine
│   │   ├── reconciliation.py         # Multi-source variance & root-cause attribution engine
│   │   ├── sensor_diagnostics.py     # 10 Industrial sensor fault evaluation rules
│   │   ├── cbm_engine.py             # ISO 10816 vibration & thermal CBM engine
│   │   ├── websocket_manager.py      # Real-time WebSocket event broadcaster
│   │   ├── main.py                   # FastAPI app entrypoint, routes & SPA static server
│   │   └── routes/
│   │       ├── auth_routes.py        # Login, token validation, demo role switch
│   │       ├── dashboard_routes.py   # Executive KPIs, time-series, line variances
│   │       ├── production_routes.py  # Live line telemetry, Graph A & Graph B
│   │       ├── sensor_routes.py      # Sensor array, historical readings, health audit
│   │       ├── reconciliation_routes.py # Reconciliation run, details, root causes
│   │       ├── erp_routes.py         # 9-step CSV import, preview, templates
│   │       ├── bom_routes.py         # BOM recipes, material consumption variances
│   │       ├── investigation_routes.py # Case management, correction workflows
│   │       ├── cbm_routes.py         # CBM health, work order dispatches
│   │       ├── alert_routes.py       # Alert inbox, acknowledge, resolve, dismiss
│   │       ├── order_routes.py       # Production orders CRUD, status changes
│   │       ├── worker_routes.py      # Operator fault submission, manager queue
│   │       ├── camera_routes.py      # Optical tripwire sessions & count tallies
│   │       ├── report_routes.py      # Sanitized CSV exports & analytics
│   │       ├── audit_routes.py       # Immutable audit trail
│   │       ├── admin_routes.py       # Thresholds, lines, machines, users
│   │       └── simulation_routes.py  # Play, pause, speed, inject, reset
│   ├── tests/
│   │   ├── test_all_core.py          # 9 automated unit & regression tests
│   │   └── verify_live.py            # Live uvicorn subprocess integration probe
│   └── sample_data/
│       ├── erp_production_orders.csv
│       ├── erp_production_transactions.csv
│       └── raw_material_consumption.csv
├── src/                              # Modern React 19 + TypeScript Frontend
│   ├── components/
│   │   ├── layout/                   # Sidebar (16 items), Topbar (Judges toolbar)
│   │   └── common/                   # PageHeader (3 questions), KpiCard, FilterBar
│   ├── context/                      # AuthContext, SimulationContext (WebSockets)
│   ├── pages/                        # 17 Feature Pages
│   ├── services/api.ts               # Clean type-safe REST API client
│   ├── types/index.ts                # TypeScript interfaces
│   ├── App.tsx                       # React Router configuration
│   └── main.tsx                      # Application mount
├── dist/                             # Compiled production bundle
├── package.json                      # Frontend dependencies & scripts
├── vite.config.ts                    # Vite proxy to backend API & WebSockets
└── README.md
```

---

## 🔑 Demo Login Accounts

Quick-fill credentials available on the login page:

| Role | Username | Password | Access Capabilities |
|---|---|---|---|
| **Administrator** | `admin` | `admin123` | Full access: All lines, threshold configuration, user creation, demo resets, audit logs |
| **Production Manager** | `manager` | `manager123` | Operational access: Reconciliation, CBM, work orders, alert resolution, investigations |
| **Worker / Operator** | `operator` | `operator123` | Shop floor access: Assigned lines, fault incident submissions, photo attachments |

*Note: In demo mode, you can also switch roles instantly using the role dropdown in the top bar!*

---

## ⚡ How to Run the Application

### Option A: Single Command Full-Stack Launch (Recommended)
Since the frontend production build has been bundled into `dist/`, starting the FastAPI backend serves both the REST API, WebSockets, and the complete React UI from port 8000:

```powershell
python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
```
Then open your browser at: **`http://localhost:8000`**

### Option B: Development Mode (Vite Hot-Reload)
Run the backend in one terminal and the Vite development server in another:

**Terminal 1 (Backend):**
```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 (Frontend):**
```powershell
npm run dev
```
Then open your browser at: **`http://localhost:5173`**

---

## 🧪 Automated Testing Results

Run the full core test suite:
```powershell
python -m unittest backend/tests/test_all_core.py
```
**Results:**
```
Ran 9 tests in 0.196s
OK
- test_auth_hashing_and_token: PASSED
- test_cumulative_production_during_downtime_remains_flat: PASSED
- test_production_rate_drops_to_zero_and_recovers: PASSED
- test_variance_calculation_with_zero_reference: PASSED
- test_sensor_diagnostic_stuck_reading_and_sudden_jump: PASSED
- test_condition_based_maintenance_overheating_and_vibration: PASSED
- test_worker_report_submission: PASSED
- test_correction_proposal_workflow: PASSED
- test_csv_formula_injection_escaping: PASSED
```

Run the live server integration probe:
```powershell
python backend/tests/verify_live.py
```
**Results:**
```
1. Health Endpoint: HTTP 200 OK -> FactoryPulse AI
2. Frontend SPA Root: HTTP 200 OK -> Bytes: 1068
3. Dashboard Overview: HTTP 200 OK -> KPIs Loaded
4. Reconciliation Ledger: HTTP 200 OK -> Records count: 3
5. Sensor Array: HTTP 200 OK -> Sensors active: 11
6. CBM Machine Health: HTTP 200 OK -> Machines monitored: 6
7. Simulation State: HTTP 200 OK -> Running: True Scenario: Normal
ALL 7 LIVE INTEGRATION TESTS PASSED SUCCESSFULLY!
```

---

## 🎯 Step-by-Step Hackathon Demonstration Script

### Stage 1: Normal Production Operations
1. Open `http://localhost:8000` and sign in as `admin`.
2. View the **Overview Dashboard**: observe live KPIs (Total Output, Expected Quota, Achievement %, Running Machines, No Active Disruptions).
3. Navigate to **Live Production**: observe **Graph A** (Cumulative actual climbing alongside expected) and **Graph B** (Constant 60 PPM rate).

### Stage 2: Inject a Sensor Miscount
1. In the Topbar **Demo Engine** toolbar, click **Inject Event** → **Inject Sensor Miscount**.
2. Navigate to **Sensor Monitoring**: notice the proximity counter is immediately flagged as **Suspect** due to false pulse debouncing.
3. Open **Fault Detection**: view the diagnostic attribution explaining that proximity pulse width violated the minimum threshold.

### Stage 3: Reconcile Physical Production vs. ERP
1. Navigate to **Production Reconciliation**.
2. Notice the order is flagged with **Variance Detected** or **Data Quality Concern**.
3. Click **Inspect** to view the deterministic calculation breakdown comparing the Sensor count (undercounted) against the ERP batch ledger and independent Optical Camera tally.
4. Review the **Evidence-Based Attribution** card indicating a *Sensor Fault or Miscount*.

### Stage 4: Inject an Infeed Production Jam
1. In the top bar, click **Inject Event** → **Inject Production Jam (Line 1)**.
2. Navigate to **Live Production**:
   - **Graph B (Production Rate)** drops straight to **0 PPM**.
   - **Graph A (Cumulative Production)** stays completely **FLAT** during the stoppage (never decreases).
   - An operational disruption alert appears on the machine.

### Stage 5: Submit Worker Observation
1. Switch role to **Operator** using the topbar dropdown.
2. Navigate to **Worker Fault Reports**.
3. Fill out the report: select `Material-flow jam`, severity `High`, description *"Preform jammed in infeed starwheel, photocell beam blocked."* and submit.
4. Note the unique report ID generated (e.g. `REP-20261028-001`).

### Stage 6: Condition-Based Maintenance (Overheating / Vibration)
1. In the top bar, click **Inject Event** → **Inject Overheating (CBM)** or **Inject Vibration Spike**.
2. Navigate to **Machine Health (CBM)**:
   - The machine health meter drops into the warning/danger zone.
   - Temperature rises to 84.5°C (> 75°C threshold) or vibration spikes to 5.8 mm/s (> 4.5 mm/s ISO limit).
3. Click **Create Work Order** directly on the recommendation card to dispatch a condition-based maintenance job.
4. View the dispatched order in **Maintenance Orders** and test closing it with technician notes.

### Stage 7: Manager Investigation & Traceable Correction
1. Switch role to **Production Manager**.
2. Open **Fault Investigation**: select the open case.
3. Assign an investigator.
4. Click **Propose Adjustment**: propose correcting the ERP batch record to match the physical verified camera count.
5. Authorize the correction proposal with manager approval.
6. Click **Resolve Case** and enter the resolution justification notes.

### Stage 8: Verify Non-Repudiation in Audit Trail
1. Switch back to **Administrator**.
2. Open **Audit Trail**: filter by `CorrectionProposal` or `VarianceInvestigation` to verify every decision, previous value, new value, user name, and timestamp is permanently recorded.
3. Open **Reports & Analytics**: click **Export CSV** to verify that sanitized, formula-safe CSV files can be downloaded.

---

## 🔒 Industrial Safety & Security Disclaimers

- **Strictly Read-Only Operational Boundary:** This application communicates with synthetic industrial simulations, database records, and standard browser hardware inputs. It **never** sends write commands to live physical PLCs, conveyors, or SCADA equipment.
- **Traceable Ledger Adjustments:** The application never automatically modifies ERP financial ledgers without human review. All corrections follow a formal Proposal → Approval → Audit workflow.

