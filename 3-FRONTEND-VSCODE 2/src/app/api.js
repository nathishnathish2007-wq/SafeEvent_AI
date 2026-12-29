
// â”€â”€â”€ SafeEvent AI API Service Layer â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Handles all communication with the two Spring Boot backend services.
// JWT token is stored in localStorage and attached to every request.
//
// The backend is split into two independently running services:
//
//   MICRO SERVICE :8081  identity - login, register, users
//   MACRO SERVICE :8082  events, zones, volunteers, staff,
//                        documents, issues, acknowledgements, emergency, reports
//
// One token works against both services. The micro-service signs it,
// and the macro-service verifies it using the same shared secret.
//
// Backend URLs are configurable through Vite environment variables.
// If the variables are not configured, localhost URLs are used.

const AUTH_BASE = `${import.meta.env.VITE_AUTH_API_URL || "http://localhost:8081"}/api`;
const CORE_BASE = `${import.meta.env.VITE_CORE_API_URL || "http://localhost:8082"}/api`;

// â”€â”€â”€ Token Management â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export function getToken() {
    return localStorage.getItem("safeevent_token");
}

export function setToken(token) {
    localStorage.setItem("safeevent_token", token);
}

export function removeToken() {
    localStorage.removeItem("safeevent_token");
    localStorage.removeItem("safeevent_session");
    localStorage.removeItem("volunteerSessionDeviceId");
    localStorage.removeItem("volunteer_temp_id");
}

export function getStoredSession() {
    const raw = localStorage.getItem("safeevent_session");
    if (!raw) return null;

    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

export function setStoredSession(session) {
    localStorage.setItem("safeevent_session", JSON.stringify(session));
}

// â”€â”€â”€ Base Fetch Helper â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function apiFetch(endpoint, options = {}, base = CORE_BASE) {
    const token = getToken();

    const headers = {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
    };

    const res = await fetch(`${base}${endpoint}`, {
        ...options,
        headers,
    });

    // 401 on an authenticated call means the token expired or was revoked.
    // Auth endpoints are excluded because a 401 there means invalid credentials.
    if (res.status === 401 && !endpoint.startsWith("/auth/")) {
        removeToken();
        window.location.reload();
        throw new Error("Session expired. Please login again.");
    }

    if (res.status === 204) return null;

    const data = await res.json().catch(() => null);

    if (!res.ok) {
        throw new Error(data?.message || `Request failed with status ${res.status}`);
    }

    return data;
}

// â”€â”€â”€ Auth APIs (MICRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiLogin(email, password) {
    const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    }, AUTH_BASE);

    if (data?.token) setToken(data.token);

    return data;
}

export async function apiRegister(payload) {
    return apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
    }, AUTH_BASE);
}

// â”€â”€â”€ User APIs (MICRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetCurrentUser() {
    return apiFetch("/users/me", {}, AUTH_BASE);
}

export async function apiUpdateCurrentUser(payload) {
    return apiFetch("/users/me", {
        method: "PUT",
        body: JSON.stringify(payload),
    }, AUTH_BASE);
}

export async function apiGetAllUsers() {
    return apiFetch("/users", {}, AUTH_BASE);
}

// â”€â”€â”€ Registration Approval APIs (MICRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetRegistrations(status = "PENDING") {
    return apiFetch(
        `/admin/registrations?status=${encodeURIComponent(status)}`,
        {},
        AUTH_BASE
    );
}

export async function apiGetPendingRegistrationCount() {
    return apiFetch("/admin/registrations/pending-count", {}, AUTH_BASE);
}

export async function apiApproveRegistration(id) {
    return apiFetch(`/admin/registrations/${id}/approve`, {
        method: "PUT",
    }, AUTH_BASE);
}

export async function apiRejectRegistration(id, note) {
    return apiFetch(`/admin/registrations/${id}/reject`, {
        method: "PUT",
        body: JSON.stringify({ note: note || "" }),
    }, AUTH_BASE);
}

// â”€â”€â”€ Event APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetEvents() {
    return apiFetch("/events");
}

export async function apiGetEvent(id) {
    return apiFetch(`/events/${id}`);
}

export async function apiCreateEvent(payload) {
    return apiFetch("/events", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function apiUpdateEvent(id, payload) {
    return apiFetch(`/events/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

export async function apiRenameEvent(id, name) {
    return apiFetch(`/events/${id}/rename`, {
        method: "PUT",
        body: JSON.stringify({ name }),
    });
}

export async function apiDeleteEvent(id) {
    return apiFetch(`/events/${id}`, {
        method: "DELETE",
    });
}

export async function apiRunPrediction(id, payload) {
    return apiFetch(`/events/${id}/predict`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

// â”€â”€â”€ Zone APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetZones(eventId) {
    return apiFetch(`/events/${eventId}/zones`);
}

export async function apiCreateZone(eventId, payload) {
    return apiFetch(`/events/${eventId}/zones`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

// â”€â”€â”€ Volunteer APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetVolunteers(eventId) {
    return apiFetch(`/events/${eventId}/volunteers`);
}

export async function apiCreateVolunteer(eventId, payload) {
    return apiFetch(`/events/${eventId}/volunteers`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function apiUpdateVolunteer(id, payload) {
    return apiFetch(`/volunteers/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

export async function apiDeleteVolunteer(id) {
    return apiFetch(`/volunteers/${id}`, {
        method: "DELETE",
    });
}

export async function apiAssignVolunteer(id, payload) {
    return apiFetch(`/volunteers/${id}/assign`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

// â”€â”€â”€ Staff APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetMyStaffProfile() {
    return apiFetch("/staff/me");
}

export async function apiGetStaff(eventId) {
    return apiFetch(`/events/${eventId}/staff`);
}

export async function apiGetAllStaff(page = 0, size = 20, search = "") {
    let endpoint = `/staff?page=${page}&size=${size}`;

    if (search) {
        endpoint += `&search=${encodeURIComponent(search)}`;
    }

    return apiFetch(endpoint);
}

export async function apiCreateStaff(eventId, payload) {
    return apiFetch(`/events/${eventId}/staff`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function apiUpdateStaff(id, payload) {
    return apiFetch(`/staff/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

export async function apiDeleteStaff(id) {
    return apiFetch(`/staff/${id}`, {
        method: "DELETE",
    });
}

// â”€â”€â”€ Document APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetDocuments(eventId) {
    return apiFetch(`/events/${eventId}/documents`);
}

export async function apiCreateDocument(eventId, payload) {
    return apiFetch(`/events/${eventId}/documents`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function apiUpdateDocument(id, payload) {
    return apiFetch(`/documents/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

export async function apiToggleDocumentStatus(id) {
    return apiFetch(`/documents/${id}/toggle-status`, {
        method: "PUT",
    });
}

export async function apiDeleteDocument(id) {
    return apiFetch(`/documents/${id}`, {
        method: "DELETE",
    });
}

// â”€â”€â”€ Acknowledgement APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetAcknowledgements(eventId) {
    return apiFetch(`/events/${eventId}/acknowledgements`);
}

export async function apiCreateAcknowledgement(eventId, payload) {
    return apiFetch(`/events/${eventId}/acknowledgements`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function apiAcknowledge(id) {
    return apiFetch(`/acknowledgements/${id}/acknowledge`, {
        method: "PUT",
    });
}

export async function apiConfirmAcknowledgement(id) {
    return apiFetch(`/acknowledgements/${id}/confirm`, {
        method: "PUT",
    });
}

// â”€â”€â”€ Issue APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetIssues(eventId) {
    return apiFetch(`/events/${eventId}/issues`);
}

export async function apiCreateIssue(eventId, payload) {
    return apiFetch(`/events/${eventId}/issues`, {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export async function apiUpdateIssue(id, payload) {
    return apiFetch(`/issues/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
    });
}

// â”€â”€â”€ Emergency APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetEmergencyScenarios(eventId) {
    return apiFetch(`/events/${eventId}/emergency/scenarios`);
}

export async function apiGetEmergencyServices(eventId) {
    return apiFetch(`/events/${eventId}/emergency/services`);
}

// â”€â”€â”€ Report APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiGetEventSummary() {
    return apiFetch("/reports/event-summary");
}

export async function apiGetSuccessMetrics() {
    return apiFetch("/reports/success-metrics");
}

export async function apiGetDashboardStats() {
    return apiFetch("/reports/dashboard-stats");
}

export async function apiGetChartData() {
    return apiFetch("/reports/chart-data");
}

// â”€â”€â”€ Event Lifecycle APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Planning -> Active -> Completed.

export async function apiStartEvent(eventId) {
    return apiFetch(`/events/${eventId}/start`, {
        method: "PUT",
    });
}

export async function apiCompleteEvent(eventId, actualAttendance) {
    return apiFetch(`/events/${eventId}/complete`, {
        method: "PUT",
        body: JSON.stringify({ actualAttendance }),
    });
}

// â”€â”€â”€ Volunteer Session APIs (MACRO SERVICE) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function apiJoinEvent(eventId) {
    return apiFetch("/volunteers/join", {
        method: "POST",
        body: JSON.stringify({ eventId }),
    });
}

export async function apiGetMyVolunteer(sessionDeviceId) {
    return apiFetch("/volunteers/me", {
        headers: {
            "X-Volunteer-Session": sessionDeviceId,
        },
    });
}





