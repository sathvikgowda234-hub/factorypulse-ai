const BASE_URL = '/api';

export function getAuthToken(): string | null {
  return localStorage.getItem('factorypulse_token');
}

export function setAuthToken(token: string) {
  localStorage.setItem('factorypulse_token', token);
}

export function clearAuthToken() {
  localStorage.removeItem('factorypulse_token');
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = 'API request failed';
    try {
      const err = await response.json();
      errorDetail = err.detail || err.message || errorDetail;
    } catch {
      // fallback
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    request<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    }),
  getMe: () => request<any>('/auth/me'),
  switchDemoRole: (role: string) =>
    request<any>(`/auth/switch-demo-role?role=${encodeURIComponent(role)}`, {
      method: 'POST'
    }),

  // Dashboard
  getDashboardOverview: (lineId?: number, shift?: string) => {
    const params = new URLSearchParams();
    if (lineId) params.append('line_id', lineId.toString());
    if (shift) params.append('shift', shift);
    return request<any>(`/dashboard/overview?${params.toString()}`);
  },

  // Production
  getProductionLines: () => request<any[]>('/production/lines'),
  getLineDetail: (lineId: number) => request<any>(`/production/lines/${lineId}`),

  // Sensors
  getSensors: (params?: { line_id?: number; machine_id?: number; sensor_type?: string; quality_status?: string }) => {
    const q = new URLSearchParams();
    if (params?.line_id) q.append('line_id', params.line_id.toString());
    if (params?.machine_id) q.append('machine_id', params.machine_id.toString());
    if (params?.sensor_type) q.append('sensor_type', params.sensor_type);
    if (params?.quality_status) q.append('quality_status', params.quality_status);
    return request<any[]>(`/sensors/?${q.toString()}`);
  },
  getSensorDetail: (sensorId: number) => request<any>(`/sensors/${sensorId}`),
  auditSensors: () => request<any[]>('/sensors/diagnostics/audit'),

  // Reconciliation
  getReconciliationResults: (params?: { line_id?: number; status?: string; shift?: string }) => {
    const q = new URLSearchParams();
    if (params?.line_id) q.append('line_id', params.line_id.toString());
    if (params?.status) q.append('status', params.status);
    if (params?.shift) q.append('shift', params.shift);
    return request<any[]>(`/reconciliation/?${q.toString()}`);
  },
  runReconciliation: (lineId?: number) => {
    const q = lineId ? `?line_id=${lineId}` : '';
    return request<any>(`/reconciliation/run${q}`, { method: 'POST' });
  },
  getReconciliationDetail: (id: number) => request<any>(`/reconciliation/${id}`),
  startInvestigationFromReconciliation: (id: number) =>
    request<any>(`/reconciliation/${id}/start-investigation`, { method: 'POST' }),

  // ERP Imports
  previewCsv: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<any>('/erp/preview', { method: 'POST', body: fd });
  },
  validateAndImportCsv: (file: File, datasetType: string) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('dataset_type', datasetType);
    return request<any>('/erp/validate-and-import', { method: 'POST', body: fd });
  },
  getImportHistory: () => request<any[]>('/erp/history'),

  // BOM & Consumption
  getRecipes: (productId?: number) => {
    const q = productId ? `?product_id=${productId}` : '';
    return request<any[]>(`/bom/recipes${q}`);
  },
  getConsumption: (orderId?: number) => {
    const q = orderId ? `?order_id=${orderId}` : '';
    return request<any[]>(`/bom/consumption${q}`);
  },
  startMaterialInvestigation: (recordId: number) =>
    request<any>(`/bom/consumption/${recordId}/start-investigation`, { method: 'POST' }),

  // Investigations
  getInvestigations: (params?: { status?: string; severity?: string; line_id?: number }) => {
    const q = new URLSearchParams();
    if (params?.status) q.append('status', params.status);
    if (params?.severity) q.append('severity', params.severity);
    if (params?.line_id) q.append('line_id', params.line_id.toString());
    return request<any[]>(`/investigations/?${q.toString()}`);
  },
  getInvestigationDetail: (id: number) => request<any>(`/investigations/${id}`),
  assignInvestigator: (caseId: number, userId: number) =>
    request<any>(`/investigations/${caseId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId })
    }),
  resolveInvestigation: (caseId: number, notes: string) =>
    request<any>(`/investigations/${caseId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution_notes: notes })
    }),
  reopenInvestigation: (caseId: number, reason: string) =>
    request<any>(`/investigations/${caseId}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    }),
  proposeCorrection: (caseId: number, data: { record_type: string; original_value: number; proposed_value: number; reason: string; uom?: string }) =>
    request<any>(`/investigations/${caseId}/propose-correction`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  decideCorrection: (proposalId: number, decision: 'Approved' | 'Rejected', rejectionReason?: string) =>
    request<any>(`/investigations/corrections/${proposalId}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision, rejection_reason: rejectionReason })
    }),

  // CBM & Maintenance
  getMachineHealth: (lineId?: number) => {
    const q = lineId ? `?line_id=${lineId}` : '';
    return request<any[]>(`/cbm/machine-health${q}`);
  },
  getWorkOrders: (params?: { machine_id?: number; status?: string }) => {
    const q = new URLSearchParams();
    if (params?.machine_id) q.append('machine_id', params.machine_id.toString());
    if (params?.status) q.append('status', params.status);
    return request<any[]>(`/cbm/work-orders?${q.toString()}`);
  },
  createWorkOrderFromCondition: (data: { machine_id: number; condition_title: string; description: string; severity?: string; reading_value: number; threshold_value: number }) =>
    request<any>('/cbm/work-orders/create-from-condition', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  completeWorkOrder: (woId: number, completionNotes: string) =>
    request<any>(`/cbm/work-orders/${woId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ completion_notes: completionNotes })
    }),

  // Alerts
  getAlerts: (params?: { severity?: string; alert_type?: string; line_id?: number; is_resolved?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.severity) q.append('severity', params.severity);
    if (params?.alert_type) q.append('alert_type', params.alert_type);
    if (params?.line_id) q.append('line_id', params.line_id.toString());
    if (params?.is_resolved !== undefined) q.append('is_resolved', params.is_resolved.toString());
    return request<any[]>(`/alerts/?${q.toString()}`);
  },
  acknowledgeAlert: (alertId: number) =>
    request<any>(`/alerts/${alertId}/acknowledge`, { method: 'POST' }),
  resolveAlert: (alertId: number) =>
    request<any>(`/alerts/${alertId}/resolve`, { method: 'POST' }),
  dismissAlert: (alertId: number, reason: string) =>
    request<any>(`/alerts/${alertId}/dismiss`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    }),
  openInvestigationFromAlert: (alertId: number) =>
    request<any>(`/alerts/${alertId}/open-investigation`, { method: 'POST' }),

  // Orders
  getOrders: (params?: { line_id?: number; status?: string; shift?: string }) => {
    const q = new URLSearchParams();
    if (params?.line_id) q.append('line_id', params.line_id.toString());
    if (params?.status) q.append('status', params.status);
    if (params?.shift) q.append('shift', params.shift);
    return request<any[]>(`/orders/?${q.toString()}`);
  },
  createOrder: (data: { order_number: string; line_id: number; product_id: number; target_quantity: number; shift?: string }) =>
    request<any>('/orders/create', { method: 'POST', body: JSON.stringify(data) }),
  updateOrderStatus: (orderId: number, status: string) =>
    request<any>(`/orders/${orderId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status })
    }),

  // Worker Fault Reports
  getWorkerReports: (params?: { line_id?: number; status?: string; severity?: string }) => {
    const q = new URLSearchParams();
    if (params?.line_id) q.append('line_id', params.line_id.toString());
    if (params?.status) q.append('status', params.status);
    if (params?.severity) q.append('severity', params.severity);
    return request<any[]>(`/worker/reports?${q.toString()}`);
  },
  submitWorkerReport: (data: { line_id: number; machine_id?: number; order_id?: number; category: string; severity?: string; description: string; photo_data_url?: string; production_impact?: string }) =>
    request<any>('/worker/reports/submit', { method: 'POST', body: JSON.stringify(data) }),
  acknowledgeWorkerReport: (reportId: number) =>
    request<any>(`/worker/reports/${reportId}/acknowledge`, { method: 'POST' }),
  rejectWorkerReport: (reportId: number, reason: string) =>
    request<any>(`/worker/reports/${reportId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejection_reason: reason })
    }),
  resolveWorkerReport: (reportId: number, notes: string) =>
    request<any>(`/worker/reports/${reportId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution_notes: notes })
    }),

  // Audit Logs
  getAuditLogs: (params?: { action?: string; entity_type?: string; limit?: number }) => {
    const q = new URLSearchParams();
    if (params?.action) q.append('action', params.action);
    if (params?.entity_type) q.append('entity_type', params.entity_type);
    if (params?.limit) q.append('limit', params.limit.toString());
    return request<any[]>(`/audit/?${q.toString()}`);
  },

  // Camera Counting
  getCameraSessions: (lineId?: number) => {
    const q = lineId ? `?line_id=${lineId}` : '';
    return request<any[]>(`/camera/sessions${q}`);
  },
  controlCameraSession: (sessionId: number, action: 'start' | 'pause' | 'resume' | 'reset') =>
    request<any>(`/camera/sessions/${sessionId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action })
    }),
  incrementCameraCount: (sessionId: number, count: number = 1) =>
    request<any>(`/camera/sessions/${sessionId}/increment`, {
      method: 'POST',
      body: JSON.stringify({ detected_count: count })
    }),

  // Simulation
  getSimulationState: () => request<any>('/simulation/state'),
  startSimulation: () => request<any>('/simulation/start', { method: 'POST' }),
  pauseSimulation: () => request<any>('/simulation/pause', { method: 'POST' }),
  setSimulationSpeed: (speed: number) =>
    request<any>('/simulation/speed', {
      method: 'POST',
      body: JSON.stringify({ speed })
    }),
  tickSimulation: () => request<any>('/simulation/tick', { method: 'POST' }),
  injectScenario: (scenario: string, lineId: number = 1, machineId?: number, sensorId?: number) =>
    request<any>('/simulation/inject', {
      method: 'POST',
      body: JSON.stringify({ scenario, line_id: lineId, machine_id: machineId, sensor_id: sensorId })
    }),
  resetDemoDataset: () => request<any>('/simulation/reset-demo-dataset', { method: 'POST' }),

  // Admin
  getAdminLines: () => request<any[]>('/admin/lines'),
  createAdminLine: (data: { name: string; code: string; target_rate_per_min?: number; tolerance_pct?: number }) =>
    request<any>('/admin/lines/create', { method: 'POST', body: JSON.stringify(data) }),
  updateAdminLine: (lineId: number, data: any) =>
    request<any>(`/admin/lines/${lineId}`, { method: 'PUT', body: JSON.stringify(data) }),
  updateMachineThresholds: (machineId: number, tempLimit: number, vibLimit: number) =>
    request<any>(`/admin/machines/${machineId}/thresholds`, {
      method: 'PUT',
      body: JSON.stringify({ temp_threshold_c: tempLimit, vibration_threshold_mm_s: vibLimit })
    }),
  getAdminUsers: () => request<any[]>('/admin/users'),
  createAdminUser: (data: any) =>
    request<any>('/admin/users/create', { method: 'POST', body: JSON.stringify(data) })
};

