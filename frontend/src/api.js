import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "https://zerotrust-8kie.onrender.com",
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("zt_access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export async function loginUser(email, password) {
  const response = await api.post("/api/auth/login", { email, password });
  localStorage.setItem("zt_access_token", response.data.access_token);
  return response.data;
}

export async function registerPatient(payload) {
  const response = await api.post("/api/auth/register", payload);
  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get("/api/auth/me");
  return response.data;
}

export async function getSystemHealth() {
  const response = await api.get("/api/health");
  return response.data;
}

export async function getUsers() {
  const response = await api.get("/api/admin/users");
  return response.data;
}

export async function logoutUser() {
  try {
    await api.post("/api/auth/logout");
  } finally {
    localStorage.removeItem("zt_access_token");
  }
}


function getDeviceId() {
  let id = localStorage.getItem("zt_device_id");
  if (!id) {
    id = (crypto.randomUUID ? crypto.randomUUID() : 
      "device_" + Math.random().toString(36).slice(2) + Date.now().toString(36))
      .replace(/[^A-Za-z0-9_-]/g, "");
    localStorage.setItem("zt_device_id", id);
  }
  return id;
}

api.interceptors.request.use((config) => {
  config.headers["X-Device-ID"] = getDeviceId();
  return config;
});

export const getMfaStatus = async () => (await api.get("/api/security/mfa/status")).data;
export const setupMfa = async () => (await api.post("/api/security/mfa/setup")).data;
export const verifyMfa = async (code) => (await api.post("/api/security/mfa/verify", { code })).data;
export const registerTrustedDevice = async (label) =>
  (await api.post("/api/security/devices/register", null, {
    params: { device_id: getDeviceId(), label }
  })).data;
export const evaluateAccess = async (payload) =>
  (await api.post("/api/security/evaluate", payload)).data;

export const getMedicalRecords = async () =>
  (await api.get("/api/medical-records")).data;
export const createMedicalRecord = async (payload) =>
  (await api.post("/api/medical-records", payload)).data;
export const updateMedicalRecord = async (recordId, payload) =>
  (await api.patch(`/api/medical-records/${recordId}`, payload)).data;


export const getAssignments = async () =>
  (await api.get("/api/assignments")).data;
export const createAssignment = async (payload) =>
  (await api.post("/api/assignments", payload)).data;
export const deleteAssignment = async (id) =>
  (await api.delete(`/api/assignments/${id}`)).data;

export const scanThreats = async () =>
  (await api.post("/api/security/threats/scan")).data;
export const getThreatSummary = async () =>
  (await api.get("/api/security/threats/summary")).data;
export const getThreatAlerts = async () =>
  (await api.get("/api/security/threats/alerts")).data;
export const getUserThreatProfile = async (userId) =>
  (await api.get(`/api/security/threats/user/${userId}`)).data;

export const requestBreakGlass = async (payload) =>
  (await api.post("/api/security/break-glass/request", payload)).data;
export const getBreakGlassRecords = async (id) =>
  (await api.get(`/api/security/break-glass/${id}/records`)).data;
export const revokeBreakGlass = async (id, reason) =>
  (await api.post(`/api/security/break-glass/${id}/revoke`, { reason })).data;
export const getBreakGlassGrants = async () =>
  (await api.get("/api/security/break-glass")).data;

export const syncAuditChain = async () =>
  (await api.post("/api/security/audit-chain/sync")).data;
export const verifyAuditChain = async () =>
  (await api.get("/api/security/audit-chain/verify")).data;
export const getAuditChain = async () =>
  (await api.get("/api/security/audit-chain")).data;
export const getSecurityAudit = async () =>
  (await api.get("/api/security/audit")).data;

export const getAdminSetupStatus = async () =>
  (await api.get("/api/auth/setup-status")).data;

export const setupInitialAdmin = async (payload) =>
  (await api.post("/api/auth/setup-admin", payload)).data;

export const recoverAdminAccount = async (payload) =>
  (await api.post("/api/auth/recover-admin", payload)).data;

export const createManagedUser = async (payload) =>
  (await api.post("/api/admin/users", payload)).data;
export default api;




export async function registerStaff(payload) {
  const response = await api.post("/api/auth/register-staff", payload);
  return response.data;
}

export async function getStaffRequests() {
  const response = await api.get("/api/admin/users/staff-requests");
  return response.data;
}

export async function approveStaffRequest(id) {
  const response = await api.post(`/api/admin/users/staff-requests/${id}/approve`);
  return response.data;
}

export async function rejectStaffRequest(id) {
  const response = await api.post(`/api/admin/users/staff-requests/${id}/reject`);
  return response.data;
}


