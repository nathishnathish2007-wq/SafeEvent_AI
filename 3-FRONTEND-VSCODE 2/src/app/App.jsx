import { useState, useEffect, useCallback, useMemo, createContext, useContext } from "react";
import { apiLogin, apiRegister, getToken, removeToken, getStoredSession, setStoredSession,
    apiGetRegistrations, apiApproveRegistration, apiRejectRegistration, apiAssignVolunteer, apiGetEvents, apiJoinEvent, apiGetMyVolunteer, apiGetEvent, apiGetVolunteers, apiGetStaff, apiGetAllStaff, apiGetMyStaffProfile, apiGetZones, apiGetDocuments, apiGetAcknowledgements, apiGetIssues, apiGetEmergencyScenarios, apiGetEmergencyServices, apiCreateEvent, apiUpdateEvent, apiDeleteEvent, apiRenameEvent, apiRunPrediction, apiCreateVolunteer, apiUpdateVolunteer, apiDeleteVolunteer, apiCreateStaff, apiUpdateStaff, apiDeleteStaff, apiCreateDocument, apiUpdateDocument, apiDeleteDocument, apiToggleDocumentStatus, apiCreateAcknowledgement, apiAcknowledge, apiConfirmAcknowledgement, apiCreateIssue, apiGetDashboardStats, apiGetChartData, apiGetSuccessMetrics, apiStartEvent, apiCompleteEvent, apiGetAllUsers } from "./api";
import { Shield, LogIn, Eye, EyeOff, User, Lock, Brain, Calendar, Users, UserCheck, BarChart3, ChevronLeft, Plus, Search, Edit2, Trash2, Upload, Download, CheckCircle, MapPin, Phone, Mail, Building, LogOut, Copy, Check, X, RefreshCw, Send, Map, Users2, BookOpen, Home, TrendingUp, TrendingDown, Ambulance, AlertOctagon, Flag, PhoneCall, Flame, Wind, Heart, Crosshair, Radio, FileUp, Image, HelpCircle, UserPlus, ChevronRight, ChevronLeft as ChevronLeftIcon } from "lucide-react";
import { MapContainer, TileLayer, Popup, Polygon, Marker, Tooltip as LeafletTooltip, Polyline, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend, } from "recharts";
import { Toaster, toast } from "sonner";
// ─── Constants ────────────────────────────────────────────────────────────────
const ROLE_CFG = {
    org: { label: "Admin", color: "#0284C7", bg: "#EFF6FF", tc: "#0369A1" },
    ad: { label: "Organizer", color: "#7C3AED", bg: "#F5F3FF", tc: "#6D28D9" },
    vol: { label: "Volunteer", color: "#16A34A", bg: "#F0FDF4", tc: "#15803D" },
    stf: { label: "Staff Member", color: "#D97706", bg: "#FFFBEB", tc: "#B45309" },
};
const RISK_CLR = {
    CRITICAL: { ring: "#DC2626", bg: "#FEF2F2", text: "#DC2626" },
    HIGH: { ring: "#D97706", bg: "#FFFBEB", text: "#D97706" },
    MEDIUM: { ring: "#7C3AED", bg: "#F5F3FF", text: "#7C3AED" },
    LOW: { ring: "#16A34A", bg: "#F0FDF4", text: "#16A34A" },
};
const CARD_SHADOW = "0 1px 2px rgba(15,23,42,0.06), 0 4px 12px rgba(15,23,42,0.05)";
const SG = "'Space Grotesk', sans-serif";
const INTER = "'Inter', sans-serif";
const MONO = "'JetBrains Mono', monospace";
// ─── Chart Mock Data (Fallback) ──────────────────────────────────────────────────
const CHART_DATA = [
    { label: "Jan", predicted: 3200, actual: 3050 },
    { label: "Feb", predicted: 2800, actual: 2900 },
    { label: "Mar", predicted: 4100, actual: 3980 },
    { label: "Apr", predicted: 3600, actual: 3750 },
    { label: "May", predicted: 4200, actual: 4180 },
    { label: "Jun", predicted: 3900, actual: 3820 },
];
const SUCCESS_DATA = [
    { metric: "Prediction Accuracy", value: 94 },
    { metric: "Crowd Management", value: 88 },
    { metric: "Staff Performance", value: 92 },
    { metric: "Volunteer Perf.", value: 85 },
    { metric: "Emergency Response", value: 97 },
];

function getInitials(name) {
    return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
}
// ─── API Data Mappers ─────────────────────────────────────────────────────────
const mapEvent = e => ({
    id: e.eventId || `EVT-${e.id}`, dbId: e.id, name: e.name, type: e.type,
    city: e.city, state: e.state, date: e.date, venue: e.venue,
    capacity: e.capacity || 0, zones: e.zonesCount || 0,
    entryGates: e.entryGates || 0, exitGates: e.exitGates || 0,
    lat: e.lat, lng: e.lng, status: e.status || 'Planning',
    attendancePredicted: e.attendancePredicted || 0,
    crowdDensity: e.crowdDensity || 'Unknown',
    confidence: e.confidence || 0, staffRequired: e.staffRequired || 0,
    volunteersRequired: e.volunteersRequired || 0,
    attendanceActual: e.attendanceActual, staffUsed: e.staffUsed,
    volunteersUsed: e.volunteersUsed, description: e.description,
    staffHistory: e.staffHistory,
    startTime: e.startTime, endTime: e.endTime,
});
const mapVol = v => ({
    id: v.volunteerId || `VOL-${v.id}`, dbId: v.id, name: v.name,
    email: v.email, phone: v.phone, role: v.role, zone: v.zone,
    shift: v.shift, attendance: v.attendance, status: v.status || 'Active',
    eventId: v.eventId, assignedStaffId: v.assignedStaffId,
    assignedStaffName: v.assignedStaffName,
    assigned: v.assigned === true,
});
const mapStaff = s => ({
    id: s.staffId || `STF-${s.id}`, dbId: s.id, name: s.name,
    email: s.email, phone: s.phone, dept: s.department, role: s.role,
    zone: s.zone, status: s.status || 'On Duty', eventId: s.eventId,
});
const mapDoc = d => ({
    id: d.docId || `DOC-${d.id}`, dbId: d.id, title: d.title,
    category: d.category, version: d.version, uploadDate: d.uploadDate,
    status: d.status, desc: d.description,
});
const mapZone = z => ({
    id: z.zoneId || z.id, dbId: z.id, name: z.name, capacity: z.capacity || 0,
    people: z.currentPeople || 0, risk: z.riskLevel || 'LOW',
    // The backend counts these per zone (ZoneResponse.volunteersCount /
    // .staffCount). They used to be hardcoded 0 here, which is why every zone
    // showed "Vol: 0" no matter how many people were posted to it.
    volunteers: z.volunteersCount || 0, staff: z.staffCount || 0,
});
const mapAck = a => ({
    id: a.ackId || `ACK-${a.id}`, dbId: a.id, type: a.type,
    message: a.message, sender: a.sender, time: a.time, status: a.status,
});
// Backend role (users.role) -> frontend dashboard key. The ONLY place roles are
// translated. Nothing anywhere infers a role from an email address; the value
// always originates in the user's database record and arrives via the login
// response and the signed JWT.
const ROLE_MAP = { ADMIN: "org", ORGANIZER: "ad", VOLUNTEER: "vol", STAFF: "stf" };
// ─── Shared UI Atoms ──────────────────────────────────────────────────────────
// ─── Shared Application Data ─────────────────────────────────────────────────
/**
 * One source of truth for "which event am I looking at" and "has anything
 * changed", shared by every page.
 *
 * THE BUG THIS FIXES: every event-scoped page used to fetch with a hardcoded
 * event id of 1 — apiGetZones(1), apiGetStaff(1), apiGetDocuments(1) and so on,
 * in about twenty places. Staff Details, the volunteer pages, zones and
 * documents therefore always showed event 1's rows no matter which event you
 * had opened, which is why the app felt like several unrelated apps stapled
 * together. They now all read eventDbId from here.
 *
 * `tick` is bumped by refresh() after any mutation. Pages list it in their
 * effect dependencies, so a change made on one page reloads the others instead
 * of leaving them showing yesterday's numbers until a manual page reload.
 */
const AppDataContext = createContext(null);

function AppDataProvider({ children }) {
    const [events, setEvents] = useState([]);
    const [eventDbId, setEventDbId] = useState(null);
    const [tick, setTick] = useState(0);
    const refresh = useCallback(() => setTick(t => t + 1), []);

    useEffect(() => {
        apiGetEvents().then(r => {
            if (!r) return;
            const mapped = r.map(mapEvent);
            setEvents(mapped);
            // Keep the current selection if it still exists (so a refresh does
            // not yank the user back to the first event), otherwise fall back.
            setEventDbId(prev => (prev != null && mapped.some(e => e.dbId === prev))
                ? prev
                : (mapped.length ? mapped[0].dbId : null));
        }).catch(() => {});
    }, [tick]);

    const value = useMemo(() => ({
        events,
        eventDbId,
        setEventDbId,
        event: events.find(e => e.dbId === eventDbId) || null,
        tick,
        refresh,
    }), [events, eventDbId, tick, refresh]);

    return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

/** Safe defaults if a component ever renders outside the provider. */
function useAppData() {
    return useContext(AppDataContext) || {
        events: [], eventDbId: null, setEventDbId: () => {}, event: null, tick: 0, refresh: () => {},
    };
}

/** Event picker shown on pages whose contents belong to one specific event. */
function EventScopeBar() {
    const { events, eventDbId, setEventDbId } = useAppData();
    if (events.length === 0) return null;
    return (<div className="flex items-center gap-3 mb-6 px-4 py-3 bg-white rounded-xl border border-[#E2E8F0]" style={{ boxShadow: CARD_SHADOW }}>
      <Calendar size={16} strokeWidth={1.5} className="text-[#0284C7] shrink-0"/>
      <span className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>Showing data for</span>
      <select value={eventDbId ?? ""} onChange={e => setEventDbId(Number(e.target.value))} className="text-sm font-semibold text-[#0F172A] bg-white outline-none cursor-pointer px-2 py-1 rounded-lg" style={{ border: "1px solid #E2E8F0", fontFamily: INTER }}>
        {events.map(ev => (<option key={ev.dbId} value={ev.dbId}>{ev.name} · {ev.id}</option>))}
      </select>
    </div>);
}

function RiskBadge({ level }) {
    const c = RISK_CLR[level];
    return (<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium" style={{ background: c.bg, color: c.text, outline: `2px solid ${c.ring}`, outlineOffset: -2 }}>
      <span className={`w-1.5 h-1.5 rounded-full inline-block ${level === "CRITICAL" ? "animate-pulse" : ""}`} style={{ background: c.ring }}/>
      {level}
    </span>);
}
function StatusPill({ status }) {
    const m = {
        "Active": { bg: "#F0FDF4", color: "#15803D", pulse: true },
        "Planning": { bg: "#EFF6FF", color: "#0369A1" },
        "Draft": { bg: "#F1F5F9", color: "#475569" },
        "Published": { bg: "#F0FDF4", color: "#15803D" },
        "Approved": { bg: "#F0FDF4", color: "#15803D" },
        "Completed": { bg: "#F1F5F9", color: "#94A3B8" },
        "Cancelled": { bg: "#FEF2F2", color: "#DC2626" },
        "On Duty": { bg: "#EFF6FF", color: "#0369A1" },
        "Break": { bg: "#FFFBEB", color: "#B45309" },
        "On Leave": { bg: "#FEF2F2", color: "#B91C1C" },
        "Present": { bg: "#F0FDF4", color: "#15803D" },
        "Absent": { bg: "#FEF2F2", color: "#B91C1C" },
        "Acknowledged": { bg: "#F0FDF4", color: "#15803D" },
        "Confirmed": { bg: "#F0FDF4", color: "#15803D" },
        "Submitted": { bg: "#EFF6FF", color: "#0369A1" },
        "Assigned": { bg: "#F0FDF4", color: "#15803D" },
        "Unassigned": { bg: "#F1F5F9", color: "#64748B" },
        "PENDING": { bg: "#FFFBEB", color: "#B45309", pulse: true },
        "APPROVED": { bg: "#F0FDF4", color: "#15803D" },
        "REJECTED": { bg: "#FEF2F2", color: "#B91C1C" },
    };
    const s = m[status] || { bg: "#F1F5F9", color: "#475569" };
    return (<span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium" style={{ background: s.bg, color: s.color }}>
      {s.pulse && <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: s.color }}/>}
      {status}
    </span>);
}
// ─── Toggle Switch (Attendance / Status) ──────────────────────────────────────
function ToggleSwitch({ checked, onChange, onLabel = "On", offLabel = "Off", onColor = "#16A34A", offColor = "#DC2626" }) {
    return (<button type="button" onClick={e => { e.stopPropagation(); onChange(!checked); }} className="inline-flex items-center gap-2 select-none" style={{ fontFamily: INTER }}>
      <span className="text-xs font-medium whitespace-nowrap" style={{ color: checked ? onColor : offColor, minWidth: 58, textAlign: "right" }}>
        {checked ? onLabel : offLabel}
      </span>
      <span className="relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200" style={{ background: checked ? onColor : offColor }}>
        <span className="inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200" style={{ transform: checked ? "translateX(18px)" : "translateX(3px)" }}/>
      </span>
    </button>);
}
function KPICard({ icon: Icon, value, label, sub, iconColor, trend }) {
    return (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6 flex flex-col gap-3" style={{ boxShadow: CARD_SHADOW }}>
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: iconColor ? `${iconColor}1A` : "#EFF6FF" }}>
          <Icon size={20} strokeWidth={1.5} style={{ color: iconColor || "#0284C7" }}/>
        </div>
        {trend && (<div className={`flex items-center gap-1 text-xs font-medium ${trend === "up" ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
            {trend === "up" ? <TrendingUp size={14}/> : <TrendingDown size={14}/>}
            {trend === "up" ? "+12%" : "−3%"}
          </div>)}
      </div>
      <div>
        <div className="text-[40px] font-bold leading-none text-[#0F172A]" style={{ fontFamily: SG }}>{value}</div>
        <div className="text-sm text-[#475569] mt-1" style={{ fontFamily: INTER }}>{label}</div>
        {sub && <div className="text-xs text-[#94A3B8] mt-0.5" style={{ fontFamily: INTER }}>{sub}</div>}
      </div>
    </div>);
}
function IDDisplay({ id }) {
    const [copied, setCopied] = useState(false);
    return (<span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F1F5F9] text-[#0D9488] text-[13px]" style={{ fontFamily: MONO }}>
      {id}
      <button onClick={() => { navigator.clipboard.writeText(id).catch(() => { }); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="hover:opacity-70 transition-opacity" title={copied ? "Copied!" : "Copy"}>
        {copied ? <Check size={12}/> : <Copy size={12}/>}
      </button>
    </span>);
}
function ConfidenceRing({ value }) {
    const r = 36, cx = 44, cy = 44, circ = 2 * Math.PI * r;
    const color = value >= 80 ? "#16A34A" : value >= 55 ? "#D97706" : "#DC2626";
    const dash = (value / 100) * circ;
    return (<div className="flex flex-col items-center gap-1">
      <svg width={88} height={88}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#E2E8F0" strokeWidth={8}/>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={8} strokeDasharray={`${dash} ${circ}`} strokeLinecap="round" transform={`rotate(-90 ${cx} ${cy})`}/>
        <text x={cx} y={cy + 6} textAnchor="middle" fontSize={18} fontWeight={700} fill="#0F172A" fontFamily="Space Grotesk, sans-serif">{value}%</text>
      </svg>
      <span className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>Confidence</span>
    </div>);
}
function Modal({ title, onClose, children, wide }) {
    // z-index 2000, not Tailwind's z-50. Leaflet paints its panes at 400 and its
    // controls at 1000, so a z-50 dialog renders UNDERNEATH the venue map — which
    // is exactly what happened to the End Event prompt.
    return (<div className="fixed inset-0 flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.45)", backdropFilter: "blur(2px)", zIndex: 2000 }}>
      <div className={`bg-white rounded-[14px] border border-[#E2E8F0] flex flex-col max-h-[90vh] overflow-hidden w-full ${wide ? "max-w-4xl" : "max-w-2xl"}`} style={{ boxShadow: CARD_SHADOW }}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E2E8F0] shrink-0">
          <h2 className="text-[22px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{title}</h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-[#F1F5F9] text-[#475569] transition-colors">
            <X size={18} strokeWidth={1.5}/>
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-6">{children}</div>
      </div>
    </div>);
}
function FInput({ label, placeholder, value, onChange, type = "text", icon: Icon, error, rightIcon, onRight }) {
    const [focused, setFocused] = useState(false);
    return (<div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{label}</label>
      <div className="relative">
        {Icon && <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none"><Icon size={18} strokeWidth={1.5}/></div>}
        <input type={type} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} className="w-full bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition-all" style={{
            border: `1px solid ${error ? "#DC2626" : focused ? "#0284C7" : "#E2E8F0"}`,
            boxShadow: focused ? `0 0 0 3px ${error ? "rgba(220,38,38,0.12)" : "rgba(2,132,199,0.12)"}` : "none",
            padding: `11px ${rightIcon ? "44px" : "12px"} 11px ${Icon ? "40px" : "12px"}`,
            borderRadius: "8px", fontFamily: INTER,
        }}/>
        {rightIcon && (<button type="button" onClick={onRight} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] transition-colors">
            {(() => { const R = rightIcon; return <R size={18} strokeWidth={1.5}/>; })()}
          </button>)}
      </div>
      {error && <span className="text-xs text-[#DC2626]" style={{ fontFamily: INTER }}>{error}</span>}
    </div>);
}
function FSelect({ label, value, onChange, options, error }) {
    const [focused, setFocused] = useState(false);
    return (<div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} className="w-full bg-white text-sm text-[#0F172A] outline-none appearance-none cursor-pointer" style={{
            border: `1px solid ${error ? "#DC2626" : focused ? "#0284C7" : "#E2E8F0"}`,
            boxShadow: focused ? "0 0 0 3px rgba(2,132,199,0.12)" : "none",
            padding: "11px 12px", borderRadius: "8px", fontFamily: INTER,
        }}>
        <option value="">Select…</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      {error && <span className="text-xs text-[#DC2626]">{error}</span>}
    </div>);
}
function PrimaryBtn({ children, onClick, disabled, full, sm, danger }) {
    const [hov, setHov] = useState(false);
    const bg = danger ? (hov ? "#B91C1C" : "#DC2626") : (hov ? "#0369A1" : "#0284C7");
    return (<button onClick={onClick} disabled={disabled} className={`flex items-center justify-center gap-2 font-semibold text-white transition-colors disabled:opacity-60 ${full ? "w-full" : ""} ${sm ? "h-9 px-4 text-sm" : "h-11 px-5 text-sm"}`} style={{ background: bg, borderRadius: "8px", fontFamily: SG }} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}>
      {children}
    </button>);
}
function GhostBtn({ children, onClick, sm }) {
    return (<button onClick={onClick} className={`flex items-center justify-center gap-2 font-medium border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9] transition-colors ${sm ? "h-9 px-4 text-xs" : "h-11 px-5 text-sm"}`} style={{ borderRadius: "8px", fontFamily: INTER }}>
      {children}
    </button>);
}
function DataTable({ columns, data, emptyMsg, searchKey, onRowClick }) {
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState(null);
    const filtered = searchKey
        ? data.filter(r => String(r[searchKey]).toLowerCase().includes(search.toLowerCase()))
        : data;
    return (<div className="bg-white rounded-[14px] border border-[#E2E8F0] overflow-hidden" style={{ boxShadow: CARD_SHADOW }}>
      {searchKey && (<div className="flex items-center gap-2 px-4 py-3 border-b border-[#E2E8F0]">
          <Search size={16} strokeWidth={1.5} className="text-[#94A3B8] shrink-0"/>
          <input placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} className="flex-1 text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none bg-transparent" style={{ fontFamily: INTER }}/>
        </div>)}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr style={{ background: "#F1F5F9" }}>
              {columns.map(c => (<th key={c.key} className="px-4 py-3 text-left text-xs font-semibold text-[#475569] uppercase tracking-wide whitespace-nowrap" style={{ fontFamily: INTER }}>{c.label}</th>))}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (<tr><td colSpan={columns.length} className="px-4 py-12 text-center text-sm text-[#94A3B8]" style={{ fontFamily: INTER }}>{emptyMsg || "No data found."}</td></tr>) : filtered.map((row, i) => {
            const rid = String(row.id ?? i);
            const sel = selected === rid;
            return (<tr key={rid} onClick={() => { setSelected(sel ? null : rid); onRowClick?.(row); }} className="border-t border-[#E2E8F0] cursor-pointer transition-colors hover:bg-[#F8FAFC]" style={{ background: sel ? "#E0F2FE" : i % 2 === 0 ? "#FFFFFF" : "#F8FAFC", borderLeft: sel ? "3px solid #0284C7" : "3px solid transparent" }}>
                  {columns.map(c => (<td key={c.key} className="px-4 py-3 text-sm text-[#0F172A] whitespace-nowrap" style={{ fontFamily: INTER }}>
                      {c.render ? c.render(row) : String(row[c.key] ?? "")}
                    </td>))}
                </tr>);
        })}
          </tbody>
        </table>
      </div>
    </div>);
}
// ─── Venue Map (Leaflet) ──────────────────────────────────────────────────────
const VENUE_CENTER = [10.8584, 76.9822]; // Default: KCE Main Ground, Coimbatore
const VENUE_CENTERS_BY_EVENT = {
    "EVT-001": { center: [10.8584, 76.9822], name: "KCE Main Ground, Coimbatore" },
    "EVT-002": { center: [13.0189, 80.2078], name: "Chennai Trade Centre, Chennai" },
};

function resolveEventCenter(event, eventId) {
    if (event?.lat != null && event?.lng != null && !isNaN(parseFloat(event.lat)) && !isNaN(parseFloat(event.lng))) {
        return [parseFloat(event.lat), parseFloat(event.lng)];
    }
    if (eventId && VENUE_CENTERS_BY_EVENT[eventId]) {
        return VENUE_CENTERS_BY_EVENT[eventId].center;
    }
    if (event?.id && VENUE_CENTERS_BY_EVENT[event.id]) {
        return VENUE_CENTERS_BY_EVENT[event.id].center;
    }
    const vStr = `${event?.venue || ""} ${event?.city || ""}`.toLowerCase();
    if (vStr.includes("chennai")) {
        return [13.0189, 80.2078];
    }
    if (vStr.includes("kce") || vStr.includes("karpagam") || vStr.includes("coimbatore")) {
        return [10.8584, 76.9822];
    }
    return VENUE_CENTER;
}

/**
 * Builds the map geometry.
 *
 * The `zones` table has no coordinates, so the grid of cells still has to be
 * generated here — but the IDENTITY of each cell (name, risk level, capacity,
 * occupancy) now comes from `realZones`, i.e. straight out of the database.
 * Previously it came from two hardcoded arrays in this function, so the map
 * invented its own zone names and risk levels that matched nothing in MySQL and
 * nothing in the AI's zone allocation.
 */
function generateDynamicVenueLayout(center, event, realZones = []) {
    const [cLat, cLng] = center && center[0] != null && center[1] != null ? center : VENUE_CENTER;
    
    // 1. Dynamic footprint sizing according to event venue capacity or dimensions
    let latRadius = 0.00075; // ~83m
    let lngRadius = 0.00110; // ~100m

    if (event?.dims) {
        const matches = String(event.dims).match(/(\d+)\s*m?\s*[×x*]\s*(\d+)/i);
        if (matches) {
            const lengthM = parseFloat(matches[1]);
            const widthM = parseFloat(matches[2]);
            latRadius = Math.max(0.0003, Math.min(0.003, (lengthM / 2) / 111320));
            lngRadius = Math.max(0.0004, Math.min(0.004, (widthM / 2) / (111320 * Math.cos(cLat * Math.PI / 180))));
        }
    } else if (event?.capacity) {
        const cap = Number(event.capacity);
        if (cap <= 2500) {
            latRadius = 0.00050; // ~55m
            lngRadius = 0.00075; // ~70m
        } else if (cap <= 7500) {
            latRadius = 0.00085; // ~95m
            lngRadius = 0.00130; // ~120m
        } else {
            latRadius = 0.00130; // ~145m
            lngRadius = 0.00200; // ~185m
        }
    }

    // Dynamic map zoom level according to venue size
    let zoomLevel = 17;
    if (latRadius < 0.0006) zoomLevel = 18;
    else if (latRadius > 0.0011) zoomLevel = 16;

    // 2. Dynamic Zone Partitioning according to event.zones count (default 6)
    const numZones = realZones.length
        ? Math.min(12, realZones.length)
        : (event?.zones ? Math.max(2, Math.min(12, Number(event.zones))) : 6);
    const cols = numZones <= 4 ? 2 : numZones <= 6 ? 3 : 4;
    const rows = Math.ceil(numZones / cols);

    const minLat = cLat - latRadius;
    const maxLat = cLat + latRadius;
    const minLng = cLng - lngRadius;
    const maxLng = cLng + lngRadius;

    const rowHeight = (maxLat - minLat) / rows;
    const colWidth = (maxLng - minLng) / cols;
    const gapLat = rowHeight * 0.08;
    const gapLng = colWidth * 0.08;

    const riskLevels = ["HIGH", "LOW", "CRITICAL", "LOW", "MEDIUM", "LOW", "HIGH", "MEDIUM", "CRITICAL", "LOW"];
    const zoneIds = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

    const zones = [];
    let count = 0;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (count >= numZones) break;
            const zid = zoneIds[count] || `Z${count + 1}`;
            const zMaxLat = maxLat - (r * rowHeight) - (gapLat / 2);
            const zMinLat = maxLat - ((r + 1) * rowHeight) + (gapLat / 2);
            const zMinLng = minLng + (c * colWidth) + (gapLng / 2);
            const zMaxLng = minLng + ((c + 1) * colWidth) - (gapLng / 2);

            const zCenterLat = (zMinLat + zMaxLat) / 2;
            const zCenterLng = (zMinLng + zMaxLng) / 2;

            // Real record when the event has zones defined; the generated
            // placeholder only when it genuinely has none.
            const rz = realZones[count];
            zones.push({
                id: rz ? String(rz.id) : zid,
                name: rz ? rz.name : `Zone ${zid}`,
                risk: rz ? rz.risk : riskLevels[count % riskLevels.length],
                capacity: rz ? rz.capacity : null,
                people: rz ? rz.people : null,
                staff: rz ? rz.staff : null,
                volunteers: rz ? rz.volunteers : null,
                isReal: Boolean(rz),
                coords: [
                    [zMaxLat, zMinLng],
                    [zMaxLat, zMaxLng],
                    [zMinLat, zMaxLng],
                    [zMinLat, zMinLng]
                ],
                center: [zCenterLat, zCenterLng],
            });
            count++;
        }
    }

    // 3. Dynamic Entry & Exit Gates at Perimeter Edges
    const numEntryGates = event?.entryGates ? Number(event.entryGates) : 2;
    const numExitGates = event?.exitGates ? Number(event.exitGates) : 2;
    const allGateDefs = [
        { id: "Gate N1", name: "Gate N1 (North Entry)", lat: maxLat + (latRadius * 0.12), lng: cLng - (lngRadius * 0.4), status: "OPEN" },
        { id: "Gate N2", name: "Gate N2 (Main Entrance)", lat: maxLat + (latRadius * 0.12), lng: cLng + (lngRadius * 0.4), status: "OPEN" },
        { id: "Gate E1", name: "Gate E1 (East Exit)", lat: cLat, lng: maxLng + (lngRadius * 0.12), status: "OPEN" },
        { id: "Gate S1", name: "Gate S1 (South Emergency Exit)", lat: minLat - (latRadius * 0.12), lng: cLng - (lngRadius * 0.4), status: "OPEN" },
        { id: "Gate S2", name: "Gate S2 (Medical Gate)", lat: minLat - (latRadius * 0.12), lng: cLng + (lngRadius * 0.4), status: "OPEN" },
        { id: "Gate W1", name: "Gate W1 (VIP & Staff)", lat: cLat, lng: minLng - (lngRadius * 0.12), status: "OPEN" },
    ];
    const gates = allGateDefs.slice(0, Math.min(allGateDefs.length, numEntryGates + numExitGates + 2));

    // 4. Dynamic Venue Landmarks
    const landmarks = [
        { id: "Stage", name: "🎭 Main Stage", lat: maxLat - (rowHeight * 0.35), lng: cLng, color: "#7C3AED", bg: "#F5F3FF" },
        { id: "ControlRoom", name: "📡 Control Room", lat: minLat + (rowHeight * 0.35), lng: minLng + (colWidth * 0.5), color: "#0284C7", bg: "#EFF6FF" },
        { id: "Medical", name: "🚑 First Aid Station", lat: minLat + (rowHeight * 0.35), lng: maxLng - (colWidth * 0.5), color: "#DC2626", bg: "#FEF2F2" },
        { id: "Assembly", name: "🚩 Assembly Area", lat: maxLat + (latRadius * 0.22), lng: maxLng + (lngRadius * 0.22), color: "#16A34A", bg: "#F0FDF4" },
    ];

    return { zones, gates, landmarks, zoomLevel, latRadius, lngRadius };
}

function LeafletCSS() {
    useEffect(() => {
        if (!document.getElementById("leaflet-css")) {
            const link = document.createElement("link");
            link.id = "leaflet-css";
            link.rel = "stylesheet";
            link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
            document.head.appendChild(link);
        }
    }, []);
    return null;
}

function MapRecenter({ center, zoom = 17 }) {
    const map = useMap();
    useEffect(() => {
        if (center && center[0] != null && center[1] != null) {
            map.setView(center, zoom, { animate: true });
        }
    }, [center, zoom, map]);
    return null;
}

const PIN_ICON = L.icon({
    iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
    iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
    shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
    iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const createGateIcon = (name, status) => L.divIcon({
    className: 'custom-gate-badge',
    html: `<div style="background:${status === 'OPEN' ? '#15803D' : '#DC2626'}; color:white; padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: 700; border: 1.5px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3); white-space: nowrap;">🚪 ${name}</div>`,
    iconSize: [85, 20],
    iconAnchor: [42, 10]
});

const createLandmarkIcon = (name, color, bg) => L.divIcon({
    className: 'custom-landmark-badge',
    html: `<div style="background:${bg}; color:${color}; padding: 3px 8px; border-radius: 10px; font-size: 10.5px; font-weight: 700; border: 1.5px solid ${color}; box-shadow: 0 2px 5px rgba(0,0,0,0.2); white-space: nowrap;">${name}</div>`,
    iconSize: [110, 24],
    iconAnchor: [55, 12]
});

const createZoneLabelIcon = (zoneId, risk, isHighlighted) => L.divIcon({
    className: 'custom-zone-badge',
    html: `<div style="background:${isHighlighted ? '#0284C7' : 'rgba(255,255,255,0.92)'}; color:${isHighlighted ? '#ffffff' : '#0F172A'}; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; border: 1.5px solid ${isHighlighted ? '#0284C7' : '#94A3B8'}; box-shadow: 0 2px 4px rgba(0,0,0,0.18); text-align: center; white-space: nowrap;">Zone ${zoneId} <span style="font-size: 9px; opacity: 0.85;">(${risk})</span></div>`,
    iconSize: [85, 24],
    iconAnchor: [42, 12]
});

function ClickToPlace({ onPick }) {
    useMapEvents({
        click(e) { onPick(e.latlng.lat, e.latlng.lng); },
    });
    return null;
}

function VenueLocationPicker({ lat, lng, onChange }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [searchErr, setSearchErr] = useState("");
    const center = lat != null && lng != null ? [lat, lng] : VENUE_CENTER;
    const runSearch = async () => {
        if (!query.trim())
            return;
        setSearching(true);
        setSearchErr("");
        setResults([]);
        try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`, { headers: { Accept: "application/json" } });
            if (!res.ok)
                throw new Error("Search failed");
            const data = await res.json();
            const mapped = data.map(d => ({
                label: d.display_name, lat: parseFloat(d.lat), lng: parseFloat(d.lon),
            }));
            setResults(mapped);
            if (mapped.length === 0)
                setSearchErr("No results found. Try a different search.");
        }
        catch {
            setSearchErr("Couldn't reach the address search service. Try clicking on the map instead.");
        }
        finally {
            setSearching(false);
        }
    };
    const pick = (r) => {
        onChange(r.lat, r.lng);
        setResults([]);
        setQuery(r.label);
    };
    return (<div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>Venue Location</label>

      {/* Address search */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none">
              <Search size={16} strokeWidth={1.5}/>
            </div>
            <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Enter") {
        e.preventDefault();
        runSearch();
    } }} placeholder="Search for an address or place…" className="w-full bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition-all" style={{ border: "1px solid #E2E8F0", padding: "11px 12px 11px 36px", borderRadius: "8px", fontFamily: INTER }}/>
          </div>
          <button type="button" onClick={runSearch} disabled={searching} className="px-4 rounded-lg text-sm font-semibold text-white transition-colors disabled:opacity-60" style={{ background: "#0284C7", fontFamily: INTER }}>
            {searching ? "Searching…" : "Search"}
          </button>
        </div>

        {results.length > 0 && (<div className="absolute z-10 mt-1 w-full bg-white border border-[#E2E8F0] rounded-lg overflow-hidden" style={{ boxShadow: CARD_SHADOW }}>
            {results.map((r, i) => (<button key={i} type="button" onClick={() => pick(r)} className="w-full text-left px-3 py-2 text-sm text-[#0F172A] hover:bg-[#F1F5F9] transition-colors border-b border-[#F1F5F9] last:border-0" style={{ fontFamily: INTER }}>
                {r.label}
              </button>))}
          </div>)}
      </div>
      {searchErr && <span className="text-xs text-[#DC2626]" style={{ fontFamily: INTER }}>{searchErr}</span>}

      <p className="text-xs text-[#94A3B8]" style={{ fontFamily: INTER }}>
        Search above, or click anywhere on the map to drop a pin. Drag the pin to fine-tune the spot.
      </p>

      <LeafletCSS />
      <div className="rounded-[14px] border border-[#E2E8F0] overflow-hidden">
        <div style={{ height: 280 }}>
          <MapContainer center={center} zoom={lat != null ? 16 : 13} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
            <MapRecenter center={center} zoom={lat != null ? 16 : 13} />
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
            <ClickToPlace onPick={onChange}/>
            {lat != null && lng != null && (<Marker position={[lat, lng]} icon={PIN_ICON} draggable eventHandlers={{
                dragend: (e) => {
                    const m = e.target;
                    const p = m.getLatLng();
                    onChange(p.lat, p.lng);
                },
            }}>
                <Popup>Venue location</Popup>
              </Marker>)}
          </MapContainer>
        </div>
        <div className="flex items-center justify-between px-4 py-2 bg-white border-t border-[#E2E8F0]">
          <span className="text-xs text-[#475569]" style={{ fontFamily: MONO }}>
            {lat != null && lng != null ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : "No location set yet"}
          </span>
        </div>
      </div>
    </div>);
}

function VenueMap({ highlightZone, showHeatmap, eventId, event }) {
    const activeEvent = event || { lat: 10.8584, lng: 76.9822, name: 'Event', capacity: 0, zones: 0 };
    const center = resolveEventCenter(activeEvent, eventId);
    const label = activeEvent?.venue || activeEvent?.name || "KCE Main Ground, Coimbatore";

    // The map used to invent its own zones. It now draws the event's actual
    // zone rows, so what you see here agrees with Zone Overview, the volunteer
    // mapping table and the AI's zone allocation.
    const { tick } = useAppData();
    const [realZones, setRealZones] = useState([]);
    const mapEventDbId = activeEvent?.dbId ?? null;
    useEffect(() => {
        if (mapEventDbId == null) { setRealZones([]); return; }
        apiGetZones(mapEventDbId).then(r => r && setRealZones(r.map(mapZone))).catch(() => setRealZones([]));
    }, [mapEventDbId, tick]);

    const { zones, gates, landmarks, zoomLevel } = generateDynamicVenueLayout(center, activeEvent, realZones);

    const criticalZone = zones.find(z => z.risk === "CRITICAL") || zones[0];
    const assemblyLandmark = landmarks.find(l => l.id === "Assembly");
    const evacPath = (criticalZone && assemblyLandmark) ? [criticalZone.center, [center[0] + 0.0006, center[1] + 0.0010], [assemblyLandmark.lat, assemblyLandmark.lng]] : [];

    return (
      <div className="rounded-[14px] border border-[#E2E8F0] overflow-hidden bg-white" style={{ boxShadow: CARD_SHADOW }}>
        <LeafletCSS />
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2">
            <Map size={16} strokeWidth={1.5} className="text-[#0284C7]"/>
            <span className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>
              {label} — Venue Layout Map ({zones.length} Zones)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#475569] bg-[#F1F5F9] px-2.5 py-1 rounded-md font-medium" style={{ fontFamily: INTER }}>
              📍 {center[0].toFixed(4)}, {center[1].toFixed(4)}
            </span>
            {activeEvent?.capacity && (
              <span className="text-xs text-[#475569] bg-[#F8FAFC] px-2 py-0.5 rounded border border-[#E2E8F0] font-medium" style={{ fontFamily: INTER }}>
                Cap: {activeEvent.capacity.toLocaleString()}
              </span>
            )}
            {showHeatmap && <span className="text-xs text-[#0284C7] bg-[#E0F2FE] px-2 py-0.5 rounded font-medium" style={{ fontFamily: INTER }}>Heatmap Active</span>}
          </div>
        </div>
        <div style={{ height: 420, width: "100%" }}>
          <MapContainer center={center} zoom={zoomLevel} style={{ height: "100%", width: "100%" }} scrollWheelZoom={false}>
            <MapRecenter center={center} zoom={zoomLevel} />
            <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
            
            {/* Emergency Evacuation Route Polyline */}
            {evacPath.length > 0 && (
              <Polyline positions={evacPath} pathOptions={{ color: "#DC2626", weight: 3, dashArray: "6, 6" }}>
                <Popup><strong>Emergency Evacuation Route</strong><br />{criticalZone.name} → Assembly Area</Popup>
              </Polyline>
            )}

            {/* Dynamic Zone Polygons */}
            {zones.map(z => {
              const c = RISK_CLR[z.risk] || RISK_CLR.LOW;
              const isHL = highlightZone === z.id;
              const opacity = showHeatmap
                ? (z.risk === "CRITICAL" ? 0.55 : z.risk === "HIGH" ? 0.38 : z.risk === "MEDIUM" ? 0.25 : 0.12)
                : 0.28;
              return (
                <div key={z.id}>
                  <Polygon positions={z.coords} pathOptions={{
                    color: isHL ? "#0284C7" : c.ring,
                    fillColor: isHL ? "#0284C7" : c.ring,
                    fillOpacity: isHL ? 0.45 : opacity,
                    weight: isHL ? 3 : 2,
                  }}>
                    <Popup>
                      <strong style={{ fontSize: "13px" }}>{z.name}</strong><br />
                      Risk Level: <span style={{ color: c.ring, fontWeight: "bold" }}>{z.risk}</span><br />
                      {z.isReal
                        ? <>Occupancy: {z.people ?? 0} / {z.capacity ?? 0}<br />Posted: {z.staff ?? 0} staff · {z.volunteers ?? 0} volunteers<br /></>
                        : <em style={{ color: "#94A3B8" }}>Illustrative layout — no zones defined for this event yet.<br /></em>}
                      Venue Location: {center[0].toFixed(4)}, {center[1].toFixed(4)}<br />
                      {isHL && <span style={{ color: "#0284C7", fontWeight: "bold" }}>★ Your Assigned Zone</span>}
                    </Popup>
                  </Polygon>
                  <Marker position={z.center} icon={createZoneLabelIcon(z.id, z.risk, isHL)} interactive={false} />
                </div>
              );
            })}

            {/* Entry / Exit Gates */}
            {gates.map(g => (
              <Marker key={g.id} position={[g.lat, g.lng]} icon={createGateIcon(g.id, g.status)}>
                <Popup><strong>{g.name}</strong><br />Status: <span style={{ color: "#16A34A" }}>{g.status}</span></Popup>
              </Marker>
            ))}

            {/* Venue Key Landmarks */}
            {landmarks.map(lm => (
              <Marker key={lm.id} position={[lm.lat, lm.lng]} icon={createLandmarkIcon(lm.name, lm.color, lm.bg)}>
                <Popup><strong>{lm.name}</strong></Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-white border-t border-[#E2E8F0] text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Risk Levels:</span>
            {["CRITICAL", "HIGH", "MEDIUM", "LOW"].map(r => (
              <div key={r} className="flex items-center gap-1.5 text-[#475569]" style={{ fontFamily: INTER }}>
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ background: RISK_CLR[r].ring }}/>{r}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 text-[#475569]" style={{ fontFamily: INTER }}>
            <span>🚪 Gates (Active)</span>
            <span>🎭 Main Stage</span>
            <span className="text-[#DC2626] font-medium">╍╍ Evacuation Path</span>
          </div>
        </div>
      </div>
    );
}
// ─── Page Header ──────────────────────────────────────────────────────────────
function PageHdr({ title, subtitle, action }) {
    return (<div className="flex items-start justify-between mb-8 flex-wrap gap-4">
      <div>
        <h1 className="text-[28px] font-bold text-[#0F172A]" style={{ fontFamily: SG }}>{title}</h1>
        {subtitle && <p className="text-sm text-[#475569] mt-1" style={{ fontFamily: INTER }}>{subtitle}</p>}
      </div>
      {action}
    </div>);
}
// ─── Sidebar ──────────────────────────────────────────────────────────────────
const NAV = {
    org: [
        { id: "home", label: "Home Page", icon: Home },
        { id: "events", label: "My Events", icon: Calendar },
        { id: "staff-details", label: "Staff Details", icon: Building },
        // Admin-only: approving Organiser/Staff account requests.
        { id: "registrations", label: "Registrations", icon: UserPlus },
        { id: "reports", label: "Reports", icon: BarChart3 },
    ],
    ad: [
        { id: "home", label: "Home Page", icon: Home },
        { id: "events", label: "My Events", icon: Calendar },
        { id: "volunteer-mgmt", label: "Staff Allocation", icon: Users },
        { id: "reports", label: "Reports", icon: BarChart3 },
        { id: "docs", label: "Documentation", icon: BookOpen },
    ],
    vol: [
        { id: "home", label: "Home Page", icon: Home },
    ],
    stf: [
        { id: "home", label: "Home Page", icon: Home },
        { id: "profile", label: "Staff Profile", icon: User },
    ],
};
function Sidebar({ session, view, setView, onSignOut }) {
    const { tick } = useAppData();
    const [collapsed, setCollapsed] = useState(false);
    const cfg = ROLE_CFG[session.role];
    const items = NAV[session.role];
    
    let displayName = session.userName;
    if (session.role === 'vol') {
        const stored = localStorage.getItem('volunteer_temp_id');
        if (stored) {
            displayName = `Volunteer ${parseInt(stored.replace('VOL-', ''), 10)}`;
        } else {
            displayName = "Volunteer";
        }
    }

    return (<aside className="flex flex-col shrink-0 border-r border-[#E2E8F0] transition-all duration-300 h-screen" style={{ width: collapsed ? 72 : 260, background: "#F1F5F9" }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-[18px] border-b border-[#E2E8F0]">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: "#0284C7" }}>
          <Shield size={18} strokeWidth={1.5} className="text-white"/>
        </div>
        {!collapsed && (<div className="overflow-hidden flex-1">
            <div className="text-[15px] font-bold text-[#0F172A] truncate" style={{ fontFamily: SG }}>SafeEvent AI</div>
            <div className="text-[11px] text-[#94A3B8]" style={{ fontFamily: INTER }}>v1.0</div>
          </div>)}
        <button onClick={() => setCollapsed(!collapsed)} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#E2E8F0] text-[#475569] transition-colors shrink-0">
          <ChevronLeft size={16} strokeWidth={1.5} className={`transition-transform ${collapsed ? "rotate-180" : ""}`}/>
        </button>
      </div>
      {/* Nav items */}
      <nav className="flex-1 py-4 overflow-y-auto">
        <div className="flex flex-col gap-1 px-2">
          {items.map(item => {
            const active = view === item.id || (view === "event-dashboard" && item.id === "home");
            return (<button key={item.id} onClick={() => setView(item.id)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all text-left w-full" style={{ background: active ? "#E0F2FE" : "transparent", color: active ? "#0284C7" : "#475569" }} onMouseEnter={e => { if (!active)
                e.currentTarget.style.background = "#FFFFFF"; }} onMouseLeave={e => { if (!active)
                e.currentTarget.style.background = "transparent"; }} title={collapsed ? item.label : undefined}>
                <item.icon size={20} strokeWidth={1.5} className="shrink-0"/>
                {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                {active && !collapsed && <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#0284C7" }}/>}
              </button>);
        })}
        </div>
      </nav>
      {/* User + Sign out */}
      <div className="border-t border-[#E2E8F0] p-3">
        {!collapsed && (<div className="flex items-center gap-3 p-2 mb-2">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ background: cfg.color }}>
              {getInitials(displayName)}
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="text-sm font-medium text-[#0F172A] truncate" style={{ fontFamily: INTER }}>{displayName}</div>
              <span className="text-[11px] px-1.5 py-0.5 rounded-full font-medium" style={{ background: cfg.bg, color: cfg.tc, fontFamily: INTER }}>{cfg.label}</span>
            </div>
          </div>)}
        <button onClick={onSignOut} className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-[#DC2626] hover:bg-[#FEF2F2] transition-colors" style={{ fontFamily: INTER }}>
          <LogOut size={18} strokeWidth={1.5}/>
          {!collapsed && "Sign Out"}
        </button>
      </div>
    </aside>);
}
// ─── Sign Out Modal ───────────────────────────────────────────────────────────
function SignOutModal({ onConfirm, onCancel }) {
    return (<div className="fixed inset-0 flex items-center justify-center p-4" style={{ background: "rgba(15,23,42,0.4)", zIndex: 2000 }}>
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-8 max-w-sm w-full text-center" style={{ boxShadow: CARD_SHADOW }}>
        <div className="w-14 h-14 rounded-full bg-[#FEF2F2] flex items-center justify-center mx-auto mb-4">
          <LogOut size={24} strokeWidth={1.5} className="text-[#DC2626]"/>
        </div>
        <h2 className="text-[22px] font-semibold text-[#0F172A] mb-2" style={{ fontFamily: SG }}>Sign Out?</h2>
        <p className="text-sm text-[#475569] mb-6" style={{ fontFamily: INTER }}>You will be returned to the login page.</p>
        <div className="flex gap-3">
          <GhostBtn onClick={onCancel}>Cancel</GhostBtn>
          <PrimaryBtn onClick={onConfirm} danger full>Sign Out</PrimaryBtn>
        </div>
      </div>
    </div>);
}
// ─── Launch Page ──────────────────────────────────────────────────────────────
function LaunchPage({ onSignIn, onSignUp }) {
    const [showHelp, setShowHelp] = useState(false);
    return (<div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden px-6" style={{ fontFamily: INTER, background: "linear-gradient(135deg, #0369A1 0%, #0284C7 50%, #0D9488 100%)" }}>
      <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(circle at 20% 80%, rgba(255,255,255,0.08) 0%, transparent 60%)" }}/>
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        <div className="w-16 h-16 rounded-2xl bg-white/15 flex items-center justify-center mb-6" style={{ backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.2)" }}>
          <Shield size={30} strokeWidth={1.5} className="text-white"/>
        </div>
        <div className="text-2xl font-bold text-white mb-1" style={{ fontFamily: SG }}>SafeEvent AI</div>
        <div className="text-xs text-white/60 mb-8 tracking-[0.1em] uppercase" style={{ fontFamily: INTER }}>Intelligent Event Safety Platform</div>
        <h1 className="text-[32px] font-bold text-white leading-tight mb-3" style={{ fontFamily: SG }}>
          Keeping every event<br/>safe, every time.
        </h1>
        <p className="text-sm text-white/70 mb-10 leading-relaxed max-w-sm">
          AI-powered crowd prediction, real-time risk monitoring, and coordinated emergency response — in one civic-grade platform.
        </p>
        <div className="flex flex-col gap-3 w-full max-w-[300px]">
          <button onClick={onSignIn} className="w-full flex items-center justify-center gap-2 font-bold text-[15px] transition-opacity hover:opacity-90" style={{ height: 48, background: "#FFFFFF", color: "#0284C7", borderRadius: "8px", fontFamily: SG }}>
            <LogIn size={18} strokeWidth={1.5}/> Sign In
          </button>
          <button onClick={onSignUp} className="w-full flex items-center justify-center gap-2 font-bold text-[15px] transition-colors hover:bg-white/10" style={{ height: 48, background: "rgba(255,255,255,0.08)", color: "#FFFFFF", border: "1px solid rgba(255,255,255,0.35)", borderRadius: "8px", fontFamily: SG, backdropFilter: "blur(10px)" }}>
            <UserPlus size={18} strokeWidth={1.5}/> Sign Up
          </button>
        </div>
        <button onClick={() => setShowHelp(true)} className="mt-8 flex items-center gap-1.5 text-sm text-white/60 hover:text-white transition-colors" style={{ fontFamily: INTER }}>
          <HelpCircle size={15} strokeWidth={1.5}/> Need help?
        </button>
      </div>
      {showHelp && (<Modal title="Help & Support" onClose={() => setShowHelp(false)}>
          <div className="flex flex-col gap-3 text-sm text-[#475569]" style={{ fontFamily: INTER }}>
            <p>Need a hand getting started with SafeEvent AI?</p>
            <div className="flex items-center gap-2"><Mail size={16} strokeWidth={1.5} className="text-[#0284C7]"/> support@safeevent.in</div>
            <div className="flex items-center gap-2"><PhoneCall size={16} strokeWidth={1.5} className="text-[#0284C7]"/> +91 98765 43210</div>
            <p className="text-xs text-[#94A3B8] mt-2">Our team typically responds within 24 hours.</p>
          </div>
        </Modal>)}
    </div>);
}
// ─── Login Page ───────────────────────────────────────────────────────────────
function LoginPage({ onLogin, onBack, onGoToSignUp }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPw, setShowPw] = useState(false);
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState("");
    const [loading, setLoading] = useState(false);
    /**
     * Email + password -> backend -> user record -> role -> dashboard.
     *
     * The role is whatever micro-service read out of users.role for this
     * account. There is no email inspection, no local account list and no
     * dashboard picker: the user types two fields and the database decides
     * where they land. A newly approved organiser therefore reaches the
     * organiser dashboard automatically, with no code change.
     *
     * The demo-account fallback that used to live here has been removed. It
     * logged people in from a hardcoded array whenever the backend was
     * unreachable, which meant a stale password could still open a dashboard
     * and the role came from frontend code rather than the database.
     */
    const handleSignIn = async () => {
        const e = {};
        if (!email) e.email = "Email is required";
        if (!password) e.password = "Password is required";
        if (Object.keys(e).length) { setErrors(e); return; }
        setErrors({});
        setNotice("");
        setLoading(true);
        try {
            const res = await apiLogin(email, password);
            const frontendRole = ROLE_MAP[res.role];
            if (!frontendRole) {
                setErrors({ password: `Unrecognised account role: ${res.role}` });
                return;
            }
            const session = {
                userId: res.email, userName: res.name, role: frontendRole,
                backendRole: res.role, backendUserId: res.userId,
            };
            setStoredSession(session);
            onLogin(session);
        } catch (err) {
            const msg = err.message || "Invalid email or password";
            // 403 from an unapproved account carries a sentence written for the
            // user ("awaiting administrator approval" / "has been rejected").
            // That belongs above the form, not under the password box.
            if (/approval|rejected|not active/i.test(msg)) {
                setNotice(msg);
            } else if (/failed to fetch|networkerror/i.test(msg)) {
                setErrors({ password: "Cannot reach the sign-in service on port 8081. Is micro-service running?" });
            } else {
                setErrors({ password: msg });
            }
        } finally {
            setLoading(false);
        }
    };
    const roles = [
        { label: "Admin", email: "admin@safeevent.in", color: "#0284C7" },
        { label: "Organizer", email: "organizer@safeevent.in", color: "#7C3AED" },
        { label: "Volunteer", email: "volunteer@safeevent.in", color: "#16A34A" },
        { label: "Staff", email: "staff@safeevent.in", color: "#D97706" },
    ];
    return (<div className="min-h-screen flex" style={{ fontFamily: INTER, background: "#F8FAFC" }}>
      {/* Left panel */}
      <div className="hidden lg:flex flex-col w-[58%] relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0369A1 0%, #0284C7 50%, #0D9488 100%)" }}>
        <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(circle at 20% 80%, rgba(255,255,255,0.08) 0%, transparent 60%)" }}/>
        <div className="relative z-10 flex flex-col h-full p-12">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center">
              <Shield size={22} strokeWidth={1.5} className="text-white"/>
            </div>
            <div>
              <div className="text-xl font-bold text-white" style={{ fontFamily: SG }}>SafeEvent AI</div>
              <div className="text-xs text-white/60">Intelligent Event Safety Platform</div>
            </div>
          </div>
          <div className="mt-auto mb-10">
            <h1 className="text-[42px] font-bold text-white leading-tight mb-4" style={{ fontFamily: SG }}>
              Keeping every event<br />safe, every time.
            </h1>
            <p className="text-base text-white/70 max-w-md leading-relaxed">
              AI-powered crowd prediction, real-time risk monitoring, and coordinated emergency response — in one civic-grade platform.
            </p>
          </div>
          {/* Account hints card */}
         
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col p-8 lg:p-12 bg-white overflow-y-auto">
        {onBack && (<button onClick={onBack} className="flex items-center gap-1.5 text-sm text-[#475569] hover:text-[#0284C7] transition-colors mb-6 w-fit" style={{ fontFamily: INTER }}>
            <ChevronLeft size={16} strokeWidth={1.5}/> Back
          </button>)}
        <div className="flex items-center gap-2 lg:hidden mb-8">
          <Shield size={20} strokeWidth={1.5} className="text-[#0284C7]"/>
          <span className="font-bold text-lg text-[#0F172A]" style={{ fontFamily: SG }}>SafeEvent AI</span>
        </div>
        <div className="flex-1 flex flex-col justify-center max-w-[400px] mx-auto w-full">
          <div className="mb-8">
            <h2 className="text-[28px] font-bold text-[#0F172A] mb-2" style={{ fontFamily: SG }}>Welcome back</h2>
            <p className="text-sm text-[#475569]">Sign in with your SafeEvent AI account</p>
          </div>
          <div className="flex flex-col gap-4">
            {notice && (<div className="flex items-start gap-2.5 p-3 rounded-lg" style={{ background: "#FFFBEB", border: "1px solid #FDE68A" }}>
                <AlertOctagon size={18} strokeWidth={1.5} className="text-[#D97706] shrink-0 mt-0.5"/>
                <div>
                  <div className="text-sm font-semibold text-[#B45309]" style={{ fontFamily: SG }}>Account not active</div>
                  <div className="text-xs text-[#92400E] mt-0.5" style={{ fontFamily: INTER }}>{notice}</div>
                </div>
              </div>)}
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#0F172A]">Email Address</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none">
                  <User size={18} strokeWidth={1.5}/>
                </div>
                <input type="email" placeholder="you@safeevent.in" value={email} onChange={e => { setEmail(e.target.value); setErrors(p => ({ ...p, email: "" })); }} onKeyDown={e => e.key === "Enter" && handleSignIn()} className="w-full pl-10 pr-3 py-3 bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none transition-all" style={{ border: `1px solid ${errors.email ? "#DC2626" : "#E2E8F0"}`, borderRadius: "8px", fontFamily: INTER }}/>
              </div>
              {errors.email && <span className="text-xs text-[#DC2626]">{errors.email}</span>}
            </div>
            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#0F172A]">Password</label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8] pointer-events-none"><Lock size={18} strokeWidth={1.5}/></div>
                <input type={showPw ? "text" : "password"} placeholder="Enter your password" value={password} onChange={e => { setPassword(e.target.value); setErrors(p => ({ ...p, password: "" })); }} onKeyDown={e => e.key === "Enter" && handleSignIn()} className="w-full pl-10 pr-10 py-3 bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none" style={{ border: `1px solid ${errors.password ? "#DC2626" : "#E2E8F0"}`, borderRadius: "8px", fontFamily: INTER }}/>
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569]">
                  {showPw ? <EyeOff size={18} strokeWidth={1.5}/> : <Eye size={18} strokeWidth={1.5}/>}
                </button>
              </div>
              {errors.password && <span className="text-xs text-[#DC2626]">{errors.password}</span>}
            </div>
            {/* Sign In button */}
            <button onClick={handleSignIn} disabled={loading} className="w-full flex items-center justify-center gap-2 text-white font-bold text-[15px] transition-colors mt-2 disabled:opacity-70" style={{ height: 46, background: "#0284C7", borderRadius: "8px", fontFamily: SG }} onMouseEnter={e => !loading && (e.currentTarget.style.background = "#0369A1")} onMouseLeave={e => !loading && (e.currentTarget.style.background = "#0284C7")}>
              {loading
            ? <><RefreshCw size={18} strokeWidth={1.5} className="animate-spin"/> Signing in…</>
            : <><LogIn size={18} strokeWidth={1.5}/> Sign In</>}
            </button>
          </div>
          {/* Quick-fill role buttons */}
          
          {onGoToSignUp && (<p className="text-sm text-[#475569] text-center mt-8" style={{ fontFamily: INTER }}>
              Don't have an account?{" "}
              <button onClick={onGoToSignUp} className="text-[#0284C7] font-semibold hover:underline">Sign Up</button>
            </p>)}
        </div>
      </div>
    </div>);
}
// ─── Sign-Up Page ─────────────────────────────────────────────────────────────
// Only these two roles may be requested through public sign-up.
// ADMIN is absent because an administrator approves accounts and can read every
// event; VOLUNTEER is absent because volunteers are enrolled by an organiser
// against a specific event. The backend enforces the same list in
// AuthService.SELF_REGISTERABLE_ROLES — this array only decides what the form
// offers, and a crafted request asking for ADMIN is refused with a 400.
const SIGNUP_ROLES = [
    { label: "Organiser", value: "ORGANIZER", blurb: "Plan events, run crowd predictions, manage rosters" },
    { label: "Staff", value: "STAFF", blurb: "Work an assigned event, report issues from the field" },
];
function SignUpPage({ onSignedUp, onBack, onGoToLogin }) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [role, setRole] = useState("ORGANIZER");
    const [showPw, setShowPw] = useState(false);
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(null);
    /**
     * Sign-up creates a REQUEST, not access.
     *
     * The account is written to MySQL with status PENDING and the response
     * carries no token, so there is nothing to log in with until an
     * administrator approves it. That is why this no longer calls onSignedUp()
     * with a session — doing so would drop an unapproved user straight onto a
     * dashboard, which is exactly what the approval step exists to prevent.
     */
    const handleSignUp = async () => {
        const e = {};
        if (!name) e.name = "Name is required";
        if (!email) e.email = "Email is required";
        if (!password) e.password = "Password is required";
        else if (password.length < 6) e.password = "Password must be at least 6 characters";
        if (!role) e.role = "Please choose Organiser or Staff";
        if (Object.keys(e).length) { setErrors(e); return; }
        setErrors({});
        setLoading(true);
        try {
            const res = await apiRegister({ name, email, password, role });
            setSubmitted({
                name: res.name || name,
                email: res.email || email,
                role: res.role || role,
                message: res.message || "Registration received. An administrator must approve your account before you can sign in.",
            });
        } catch (err) {
            const msg = err.message || "Could not create account. Please try again.";
            // 409 from the UNIQUE index / existsByEmail check.
            if (/already exists|already registered/i.test(msg)) {
                setErrors({ email: "An account with this email already exists." });
            } else if (/role/i.test(msg)) {
                setErrors({ role: msg });
            } else {
                setErrors({ email: msg });
            }
        } finally {
            setLoading(false);
        }
    };
    // Confirmation state — the user has a pending request and cannot proceed.
    if (submitted) {
        const roleLabel = SIGNUP_ROLES.find(r => r.value === submitted.role)?.label || submitted.role;
        return (<div className="min-h-screen flex items-center justify-center p-6" style={{ fontFamily: INTER, background: "#F8FAFC" }}>
        <div className="bg-white rounded-[16px] border border-[#E2E8F0] p-8 max-w-[460px] w-full text-center" style={{ boxShadow: CARD_SHADOW }}>
          <div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-5" style={{ background: "#FFFBEB" }}>
            <HelpCircle size={26} strokeWidth={1.5} className="text-[#D97706]"/>
          </div>
          <h2 className="text-[24px] font-bold text-[#0F172A] mb-2" style={{ fontFamily: SG }}>Request submitted</h2>
          <p className="text-sm text-[#475569] leading-relaxed mb-5">{submitted.message}</p>
          <div className="rounded-xl border border-[#E2E8F0] p-4 text-left mb-6" style={{ background: "#F8FAFC" }}>
            <div className="flex justify-between py-1"><span className="text-xs text-[#94A3B8]">Name</span><span className="text-xs font-semibold text-[#0F172A]">{submitted.name}</span></div>
            <div className="flex justify-between py-1"><span className="text-xs text-[#94A3B8]">Email</span><span className="text-xs font-semibold text-[#0F172A]">{submitted.email}</span></div>
            <div className="flex justify-between py-1"><span className="text-xs text-[#94A3B8]">Requested role</span><span className="text-xs font-semibold text-[#0F172A]">{roleLabel}</span></div>
            <div className="flex justify-between py-1"><span className="text-xs text-[#94A3B8]">Status</span><span className="text-xs font-semibold text-[#D97706]">PENDING</span></div>
          </div>
          <PrimaryBtn onClick={onGoToLogin || onBack} full>Back to Sign In</PrimaryBtn>
        </div>
      </div>);
    }
    return (<div className="min-h-screen flex" style={{ fontFamily: INTER, background: "#F8FAFC" }}>
      {/* Left panel */}
      <div className="hidden lg:flex flex-col w-[58%] relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0369A1 0%, #0284C7 50%, #0D9488 100%)" }}>
        <div className="absolute inset-0" style={{ backgroundImage: "radial-gradient(circle at 20% 80%, rgba(255,255,255,0.08) 0%, transparent 60%)" }}/>
        <div className="relative z-10 flex flex-col h-full p-12">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center">
              <Shield size={22} strokeWidth={1.5} className="text-white"/>
            </div>
            <div>
              <div className="text-xl font-bold text-white" style={{ fontFamily: SG }}>SafeEvent AI</div>
              <div className="text-xs text-white/60">Intelligent Event Safety Platform</div>
            </div>
          </div>
          <div className="mt-auto mb-10">
            <h1 className="text-[42px] font-bold text-white leading-tight mb-4" style={{ fontFamily: SG }}>
              Join the platform<br/>built for safer events.
            </h1>
            <p className="text-base text-white/70 max-w-md leading-relaxed">
              Create your account to plan events, run AI crowd predictions, and coordinate staff, volunteers, and emergency response — all in one place.
            </p>
          </div>
        </div>
      </div>
      {/* Right panel — form */}
      <div className="flex-1 flex flex-col p-8 lg:p-12 bg-white overflow-y-auto">
        {onBack && (<button onClick={onBack} className="flex items-center gap-1.5 text-sm text-[#475569] hover:text-[#0284C7] transition-colors mb-6 w-fit" style={{ fontFamily: INTER }}>
            <ChevronLeft size={16} strokeWidth={1.5}/> Back
          </button>)}
        <div className="flex items-center gap-2 lg:hidden mb-8">
          <Shield size={20} strokeWidth={1.5} className="text-[#0284C7]"/>
          <span className="font-bold text-lg text-[#0F172A]" style={{ fontFamily: SG }}>SafeEvent AI</span>
        </div>
        <div className="flex-1 flex flex-col justify-center max-w-[400px] mx-auto w-full">
          <div className="mb-8">
            <h2 className="text-[28px] font-bold text-[#0F172A] mb-2" style={{ fontFamily: SG }}>Request an account</h2>
            <p className="text-sm text-[#475569]">Organiser and Staff registrations are reviewed by an administrator</p>
          </div>
          <div className="flex flex-col gap-4">
            <FInput label="Full Name" placeholder="Enter your name" value={name} onChange={v => { setName(v); setErrors(p => ({ ...p, name: "" })); }} icon={User} error={errors.name}/>
            <FInput label="Email Address" placeholder="you@safeevent.in" value={email} onChange={v => { setEmail(v); setErrors(p => ({ ...p, email: "" })); }} type="email" icon={Mail} error={errors.email}/>
            <FInput label="Password" placeholder="Create a password" value={password} onChange={v => { setPassword(v); setErrors(p => ({ ...p, password: "" })); }} type={showPw ? "text" : "password"} icon={Lock} rightIcon={showPw ? EyeOff : Eye} onRight={() => setShowPw(!showPw)} error={errors.password}/>
            {/* Role request — Organiser or Staff only. */}
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#0F172A]">I am registering as</label>
              <div className="grid grid-cols-2 gap-3">
                {SIGNUP_ROLES.map(r => (<button key={r.value} type="button" onClick={() => { setRole(r.value); setErrors(p => ({ ...p, role: "" })); }} className="text-left p-3 rounded-lg transition-colors" style={{ border: `1px solid ${role === r.value ? "#0284C7" : "#E2E8F0"}`, background: role === r.value ? "#EFF6FF" : "#FFFFFF" }}>
                    <div className="flex items-center gap-2">
                      <span className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center shrink-0" style={{ border: `1px solid ${role === r.value ? "#0284C7" : "#CBD5E1"}` }}>
                        {role === r.value && <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#0284C7" }}/>}
                      </span>
                      <span className="text-sm font-semibold" style={{ color: role === r.value ? "#0369A1" : "#0F172A", fontFamily: SG }}>{r.label}</span>
                    </div>
                    <div className="text-[11px] text-[#94A3B8] mt-1 leading-snug" style={{ fontFamily: INTER }}>{r.blurb}</div>
                  </button>))}
              </div>
              {errors.role && <span className="text-xs text-[#DC2626]">{errors.role}</span>}
            </div>
            <div className="flex items-start gap-2 p-3 rounded-lg" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
              <Shield size={15} strokeWidth={1.5} className="text-[#0284C7] shrink-0 mt-0.5"/>
              <p className="text-[11px] text-[#475569] leading-snug" style={{ fontFamily: INTER }}>
                SafeEvent holds venue layouts, evacuation routes and staff rosters. New accounts are reviewed by an administrator before access is granted.
              </p>
            </div>
            <button onClick={handleSignUp} disabled={loading} className="w-full flex items-center justify-center gap-2 text-white font-bold text-[15px] transition-colors mt-2 disabled:opacity-70" style={{ height: 46, background: "#0284C7", borderRadius: "8px", fontFamily: SG }} onMouseEnter={e => !loading && (e.currentTarget.style.background = "#0369A1")} onMouseLeave={e => !loading && (e.currentTarget.style.background = "#0284C7")}>
              {loading
            ? <><RefreshCw size={18} strokeWidth={1.5} className="animate-spin"/> Creating account…</>
            : <><UserPlus size={18} strokeWidth={1.5}/> Sign Up</>}
            </button>
          </div>
          {onGoToLogin && (<p className="text-sm text-[#475569] text-center mt-8" style={{ fontFamily: INTER }}>
              Already have an account?{" "}
              <button onClick={onGoToLogin} className="text-[#0284C7] font-semibold hover:underline">Sign In</button>
            </p>)}
        </div>
      </div>
    </div>);
}
// ─── Admin (org): Home ────────────────────────────────────────────────────────
function OrgHome({ session }) {
    const first = session.userName.split(" ")[0];
    const [events, setEvents] = useState([]);
    const [staffCount, setStaffCount] = useState(0);
    const [vols, setVols] = useState([]);
    const { eventDbId, tick } = useAppData();
    const [zones, setZones] = useState([]);
    useEffect(() => {
        apiGetEvents().then(r => r && setEvents(r.map(mapEvent).filter(e => e.status !== "Completed"))).catch(() => {});
        apiGetAllStaff(0, 1).then(r => r && setStaffCount(r.totalElements || r.content?.length || 0)).catch(() => {});
        if (eventDbId == null) return;
        apiGetVolunteers(eventDbId).then(r => r && setVols(r.map(mapVol))).catch(() => {});
        apiGetZones(eventDbId).then(r => r && setZones(r.map(mapZone))).catch(() => {});
    }, [eventDbId, tick]);
    const totalPredicted = events.reduce((s, e) => s + (e.attendancePredicted || 0), 0);
    const avgConfidence = events.length ? Math.round(events.reduce((s, e) => s + (e.confidence || 0), 0) / events.length) : 0;
    const activeCount = events.filter(e => e.status === 'Active').length;
    const planningCount = events.filter(e => e.status === 'Planning').length;
    const chartData = events.map(e => ({ label: e.name?.substring(0, 12) || '?', predicted: e.attendancePredicted || 0, actual: e.attendanceActual || 0 }));
    const activeEv = events.find(e => e.dbId === eventDbId && e.status === 'Active');

    return (<div className="p-8">
      <PageHdr title={`Good morning, ${first}`} subtitle="Your event platform overview for today"/>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        <KPICard icon={Calendar} value={events.length} label="Total Events" sub={`${activeCount} active · ${planningCount} planning`} iconColor="#0284C7" trend="up"/>
        <KPICard icon={Building} value={staffCount} label="Total Staff" sub="Global database pool" iconColor="#7C3AED"/>
        <KPICard icon={Users2} value={totalPredicted.toLocaleString()} label="Total People Predicted" sub="Sum of AI predictions" iconColor="#0284C7" trend="up"/>
        <KPICard icon={Brain} value={`${avgConfidence}%`} label="AI Prediction Accuracy" sub="Avg. confidence score" iconColor="#0D9488"/>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
          <h2 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>AI Prediction Summary</h2>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData.length ? chartData : CHART_DATA} barCategoryGap="28%">
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
              <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 12, fontFamily: "Inter, sans-serif" }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fill: "#475569", fontSize: 12, fontFamily: "Inter, sans-serif" }} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12, fontFamily: "Inter, sans-serif" }}/>
              <Legend wrapperStyle={{ fontFamily: "Inter, sans-serif", fontSize: 12 }}/>
              <Bar dataKey="predicted" name="Predicted" fill="#0284C7" radius={[4, 4, 0, 0]}/>
              <Bar dataKey="actual" name="Actual" fill="#0D9488" radius={[4, 4, 0, 0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {activeEv && (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
          <h2 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Live Zone Risk Summary</h2>
          <div className="flex flex-col gap-3">
             {zones.map(z => (<div key={z.id} className="flex items-center justify-between py-2 border-b border-[#F1F5F9] last:border-0">
                  <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: "Inter" }}>{z.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#475569]" style={{ fontFamily: "Inter" }}>{z.people}/{z.capacity}</span>
                    <RiskBadge level={z.risk}/>
                  </div>
                </div>))}
             {zones.length === 0 && <span className="text-sm text-[#94A3B8]">No zones available.</span>}
          </div>
        </div>)}
      </div>
    </div>);
}
// ─── Admin (org): My Events ───────────────────────────────────────────────────
function CreateEventModal({ onClose, onSave }) {
    const [step, setStep] = useState(1);
    const [form, setForm] = useState({});
    const [errors, setErrors] = useState({});
    const set = (k) => (v) => setForm(p => ({ ...p, [k]: v }));
    const validate = () => {
        const e = {};
        if (!form.name)
            e.name = "Event name is required";
        if (!form.type)
            e.type = "Event type is required";
        if (!form.date)
            e.date = "Date is required";
        if (!form.venue)
            e.venue = "Venue name is required";
        if (!form.city)
            e.city = "City is required";
        setErrors(e);
        return Object.keys(e).length === 0;
    };
    const session = getStoredSession();
    const isAdmin = session?.role === "ADMIN" || session?.role === "org";
    const [organisers, setOrganisers] = useState([]);
    useEffect(() => {
        if (isAdmin) {
            apiGetAllUsers().then(users => {
                setOrganisers((users || []).filter(u => u.role === "ORGANIZER" || u.role === "ad"));
            }).catch(() => {});
        }
    }, [isAdmin]);

    const handleSave = async () => {
        if (!validate()) {
            setStep(1);
            return;
        }
        const cap = parseInt(form.capacity) || 1000;
        const staff = Math.round(cap * 0.07);
        const vols = Math.round(cap * 0.03);
        const payload = {
            name: form.name, type: form.type, date: form.date, venue: form.venue,
            city: form.city, state: form.state || "Tamil Nadu", country: form.country || "India",
            address: form.address || "", capacity: cap, zonesCount: parseInt(form.zones) || 4,
            entryGates: 2, exitGates: 2,
            lat: form.lat ? parseFloat(form.lat) : null, lng: form.lng ? parseFloat(form.lng) : null,
            dims: form.dims || null, description: form.desc || "",
            organizerDetails: form.organizer || "", emergencyContact: form.emergency || "",
            medicalAvailability: form.medical || "", securityAvailability: form.security || "",
            startTime: form.start || "09:00", endTime: form.end || "17:00", dayType: form.dayType || "Normal",
            allocatedOrganizerId: form.allocatedOrganizerId ? parseInt(form.allocatedOrganizerId) : null,
        };
        try {
            const res = await apiCreateEvent(payload);
            onSave({
                id: res.eventId || res.id, dbId: res.id, name: res.name, type: res.type,
                city: res.city, state: res.state, date: res.date, venue: res.venue,
                capacity: res.capacity, zones: res.zonesCount, entryGates: res.entryGates,
                exitGates: res.exitGates, lat: res.lat, lng: res.lng, status: res.status,
                attendancePredicted: res.attendancePredicted || 0,
                crowdDensity: res.crowdDensity || 'Unknown', confidence: res.confidence || 0,
                staffRequired: res.staffRequired || 0, volunteersRequired: res.volunteersRequired || 0,
                attendanceActual: res.attendanceActual, staffUsed: res.staffUsed,
                volunteersUsed: res.volunteersUsed,
            });
        } catch (err) {
            toast.error(err.message || 'Failed to create event on server');
        }
    };
    const steps = ["Basic Info", "Venue Details", "Safety"];
    return (<Modal title="Create New Event" onClose={onClose} wide>
      {/* Step tabs */}
      <div className="flex gap-2 mb-6">
        {steps.map((s, i) => (<button key={s} onClick={() => setStep(i + 1)} className="flex-1 py-2 text-xs font-semibold rounded-lg transition-colors" style={{ background: step === i + 1 ? "#0284C7" : "#F1F5F9", color: step === i + 1 ? "#FFFFFF" : "#475569", fontFamily: INTER }}>
            {i + 1}. {s}
          </button>))}
      </div>

      {step === 1 && (<div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><FInput label="Event Name" placeholder="Enter event name" value={form.name || ""} onChange={set("name")} error={errors.name}/></div>
          <FSelect label="Event Type" value={form.type || ""} onChange={set("type")} options={["Cultural", "Conference", "Sports", "Concert", "Exhibition", "Rally", "Other"]} error={errors.type}/>
          <FInput label="Event Date" placeholder="YYYY-MM-DD" value={form.date || ""} onChange={set("date")} type="date" error={errors.date}/>
          <FInput label="Start Time" placeholder="09:00" value={form.start || ""} onChange={set("start")} type="time"/>
          <FInput label="End Time" placeholder="17:00" value={form.end || ""} onChange={set("end")} type="time"/>
          <FSelect label="Day Type" value={form.dayType || ""} onChange={set("dayType")} options={["Normal", "Holiday"]}/>
          <div className="col-span-2"><FInput label="Description" placeholder="Brief description of the event" value={form.desc || ""} onChange={set("desc")}/></div>
          <div className="col-span-2"><FInput label="Organizer Details" placeholder="Organizer name and contact information" value={form.organizer || ""} onChange={set("organizer")}/></div>
          {isAdmin && (<div className="col-span-2">
            <label className="text-sm font-medium text-[#0F172A] block mb-1.5" style={{ fontFamily: "Inter" }}>Allocated Organiser (Admin Only)</label>
            <select value={form.allocatedOrganizerId || ""} onChange={e => set("allocatedOrganizerId")(e.target.value)} className="w-full bg-white text-sm text-[#0F172A] outline-none cursor-pointer" style={{ border: "1px solid #E2E8F0", padding: "11px 12px", borderRadius: "8px", fontFamily: "Inter" }}>
              <option value="">Assign to myself</option>
              {organisers.map(o => <option key={o.id} value={o.id}>{o.name} ({o.email})</option>)}
            </select>
          </div>)}
        </div>)}
      {step === 2 && (<div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><FInput label="Venue Name" placeholder="e.g. KCE Main Ground" value={form.venue || ""} onChange={set("venue")} icon={MapPin} error={errors.venue}/></div>
          <div className="col-span-2"><FInput label="Venue Address" placeholder="Full street address" value={form.address || ""} onChange={set("address")}/></div>
          <FInput label="City" placeholder="City" value={form.city || ""} onChange={set("city")} error={errors.city}/>
          <FInput label="State" placeholder="State" value={form.state || ""} onChange={set("state")}/>
          <FInput label="Country" placeholder="Country" value={form.country || ""} onChange={set("country")}/>
          <FInput label="Venue Capacity" placeholder="e.g. 5000" value={form.capacity || ""} onChange={set("capacity")}/>
          <FInput label="Number of Zones" placeholder="e.g. 6" value={form.zones || ""} onChange={set("zones")}/>
          <FInput label="Venue Dimensions (L×W)" placeholder="e.g. 200m × 150m" value={form.dims || ""} onChange={set("dims")}/>
          <div className="col-span-2">
            <VenueLocationPicker lat={form.lat ? parseFloat(form.lat) : null} lng={form.lng ? parseFloat(form.lng) : null} onChange={(lat, lng) => setForm(p => ({ ...p, lat: String(lat), lng: String(lng) }))}/>
          </div>
        </div>)}
      {step === 3 && (<div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><FInput label="Emergency Contact" placeholder="+91 98765 43210" value={form.emergency || ""} onChange={set("emergency")} icon={Phone}/></div>
          <FSelect label="Medical Team Availability" value={form.medical || ""} onChange={set("medical")} options={["Yes", "No", "On Call"]}/>
          <FSelect label="Security Availability" value={form.security || ""} onChange={set("security")} options={["Yes", "No", "External Agency"]}/>
        </div>)}

      <div className="flex items-center justify-between gap-3 mt-6 pt-4 border-t border-[#E2E8F0]">
        <GhostBtn onClick={onClose}>Cancel</GhostBtn>
        <div className="flex gap-2">
          {step > 1 && <GhostBtn onClick={() => setStep(step - 1)}>Back</GhostBtn>}
          {step < steps.length ? (<PrimaryBtn onClick={() => setStep(step + 1)}>Next Step</PrimaryBtn>) : (<PrimaryBtn onClick={handleSave}>Create Event</PrimaryBtn>)}
        </div>
      </div>
    </Modal>);
}
function AIPredictionModal({ event, onClose, onUpdated }) {
    const [running, setRunning] = useState(false);
    const [done, setDone] = useState(false);
    // The prediction returned by the backend. Until a run completes we fall back
    // to whatever is already stored on the event, so reopening the modal for an
    // event that was predicted earlier still shows those numbers.
    const [result, setResult] = useState(null);
    const [err, setErr] = useState("");
    // These two selects used to be inert (onChange={() => {}}). The backend's
    // AIPredictionRequest already accepted both as per-run overrides, so they
    // are now wired to the real call and persisted with the event.
    const [eventType, setEventType] = useState(event.type || "Cultural");
    const [dayType, setDayType] = useState(event.dayType || "Normal");

    // The real two-stage AI engine:
    //   React -> macro-service :8082 -> Flask :5000
    //   Stage 1  RandomForestRegressor predicts attendance from simulated
    //            Instagram / X / Facebook hype metrics
    //   Stage 2  staff and volunteers are distributed across this event's real
    //            zones, weighted by zone capacity and risk level
    const run = async () => {
        setRunning(true);
        setErr("");
        try {
            const res = await apiRunPrediction(event.dbId, { eventType, dayType });
            setResult(res);
            setDone(true);
            // Tell the parent list to refetch, otherwise its card keeps showing
            // the pre-prediction numbers until the page is reloaded.
            if (onUpdated) onUpdated(res);
        } catch (e) {
            // A 503 here means the Flask AI service is not running. The message
            // comes straight from the backend's ErrorResponse, so it says so.
            const msg = e?.message || "Prediction failed";
            setErr(msg);
            toast.error(msg);
        } finally {
            setRunning(false);
        }
    };

    const view = result || event;
    const zoneAllocations = (result && result.zoneAllocations) || [];
    const staffVal = view.staffRequired || 0;
    const volVal = view.volunteersRequired || 0;
    const deployTotal = staffVal + volVal;

    return (<Modal title="AI Crowd Prediction" onClose={onClose} wide>
      <div className="flex items-center gap-3 mb-5 p-4 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
        <Brain size={20} strokeWidth={1.5} className="text-[#0D9488]"/>
        <div>
          <div className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{event.name}</div>
          <div className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>{event.city} · {event.date}</div>
        </div>
        <StatusPill status={event.status}/>
      </div>
      {!done ? (<div className="flex flex-col gap-4">
          <p className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>Configure AI prediction inputs for this event.</p>
          <div className="grid grid-cols-2 gap-4">
            <FSelect label="Event Type" value={eventType} onChange={setEventType} options={["Cultural", "Conference", "Sports", "Concert"]}/>
            <FSelect label="Day Type" value={dayType} onChange={setDayType} options={["Normal", "Holiday"]}/>
          </div>
          <p className="text-xs text-[#94A3B8] -mt-2" style={{ fontFamily: INTER }}>
            Saved with the event. The model predicts from venue capacity and simulated Instagram / X / Facebook hype — no live platform data is used, and nothing needs uploading.
          </p>
          {err && (<div className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]" style={{ fontFamily: INTER }}>
              <AlertOctagon size={16} strokeWidth={1.5} className="shrink-0 mt-0.5"/>
              <span>{err}</span>
            </div>)}
          <PrimaryBtn onClick={run} disabled={running} full>
            {running ? <><RefreshCw size={16} className="animate-spin"/> Running AI Model…</> : <><Brain size={16} strokeWidth={1.5}/> Run AI Prediction</>}
          </PrimaryBtn>
        </div>) : (<div className="flex flex-col gap-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#EFF6FF] rounded-xl p-5 text-center">
              <div className="text-[36px] font-bold text-[#0284C7]" style={{ fontFamily: SG }}>{(view.attendancePredicted || 0).toLocaleString()}</div>
              <div className="text-sm text-[#475569] mt-1" style={{ fontFamily: INTER }}>Attendance Prediction</div>
            </div>
            <div className="bg-[#F0FDF4] rounded-xl p-5 text-center">
              <div className="text-[36px] font-bold text-[#16A34A]" style={{ fontFamily: SG }}>{view.crowdDensity}</div>
              <div className="text-sm text-[#475569] mt-1" style={{ fontFamily: INTER }}>Crowd Density</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 flex flex-col items-center">
              <ConfidenceRing value={view.confidence || 0}/>
            </div>
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
              <div className="text-sm font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Deployment (7% staff, 3% volunteers)</div>
              <div className="flex flex-col gap-3 text-sm">
                {[
                { label: "Staff", val: staffVal, pct: deployTotal ? Math.round(staffVal / deployTotal * 100) : 0, color: "#0284C7" },
                { label: "Volunteers", val: volVal, pct: deployTotal ? Math.round(volVal / deployTotal * 100) : 0, color: "#0D9488" },
            ].map(d => (<div key={d.label}>
                    <div className="flex justify-between mb-1" style={{ fontFamily: INTER }}>
                      <span className="text-[#475569]">{d.label}</span>
                      <span className="font-semibold text-[#0F172A]">{d.val}</span>
                    </div>
                    <div className="w-full h-2 bg-[#E2E8F0] rounded-full">
                      <div className="h-2 rounded-full" style={{ width: `${d.pct}%`, background: d.color }}/>
                    </div>
                  </div>))}
              </div>
            </div>
          </div>

          {/* Zone Allocation — Stage 2 of the AI engine. Rendered entirely from
              the response: no zone count, id, capacity or risk level is assumed
              or hardcoded here. Hidden when the event has no zones defined. */}
          {zoneAllocations.length > 0 && (<div className="border border-[#E2E8F0] rounded-xl p-4">
              <div className="flex items-center gap-2 mb-1">
                <Flag size={16} strokeWidth={1.5} className="text-[#0D9488]"/>
                <span className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Zone Allocation</span>
              </div>
              <p className="text-xs text-[#94A3B8] mb-3" style={{ fontFamily: INTER }}>
                Weighted by each zone's capacity and risk level. Totals match the deployment above exactly.
              </p>
              <div className="flex flex-col">
                <div className="grid grid-cols-3 gap-2 pb-2 border-b border-[#E2E8F0] text-xs font-semibold text-[#475569]" style={{ fontFamily: INTER }}>
                  <span>Zone</span>
                  <span className="text-right">Staff</span>
                  <span className="text-right">Volunteers</span>
                </div>
                {zoneAllocations.map(z => (<div key={z.zoneId} className="grid grid-cols-3 gap-2 py-2.5 border-b border-[#F1F5F9] text-sm" style={{ fontFamily: INTER }}>
                    <span className="text-[#0F172A] font-medium">{z.zoneName || (z.zoneCode ? `Zone ${z.zoneCode}` : `Zone ${z.zoneId}`)}</span>
                    <span className="text-right font-semibold text-[#0284C7]">{z.staff}</span>
                    <span className="text-right font-semibold text-[#0D9488]">{z.volunteers}</span>
                  </div>))}
                <div className="grid grid-cols-3 gap-2 pt-2.5 text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>
                  <span>Total</span>
                  <span className="text-right">{zoneAllocations.reduce((sum, z) => sum + (z.staff || 0), 0)}</span>
                  <span className="text-right">{zoneAllocations.reduce((sum, z) => sum + (z.volunteers || 0), 0)}</span>
                </div>
              </div>
            </div>)}
          {result && zoneAllocations.length === 0 && (<div className="text-sm text-[#94A3B8] border border-dashed border-[#E2E8F0] rounded-xl p-4 text-center" style={{ fontFamily: INTER }}>
              No zones are defined for this event, so there is nothing to allocate across yet.
            </div>)}

          <button onClick={() => setDone(false)} className="text-sm text-[#0284C7] hover:underline text-center" style={{ fontFamily: INTER }}>
            Run again with different inputs
          </button>
        </div>)}
    </Modal>);
}
function ViewEventModal({ event, onClose }) {
    const hasActual = event.attendanceActual !== null;
    const accuracy = hasActual ? Math.round((1 - Math.abs(event.attendancePredicted - (event.attendanceActual)) / event.attendancePredicted) * 100) : null;
    return (<Modal title={event.name} onClose={onClose} wide>
      <div className="flex items-center gap-3 mb-5 pb-4 border-b border-[#E2E8F0] flex-wrap">
        <IDDisplay id={event.id}/>
        <StatusPill status={event.status}/>
        <span className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>{event.venue} · {event.city}</span>
      </div>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <h3 className="text-[17px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Predicted Results</h3>
          <div className="flex flex-col">
            {[
            ["Attendance", event.attendancePredicted.toLocaleString()],
            ["Crowd Density", event.crowdDensity],
            ["Required Staff", event.staffRequired],
            ["Required Volunteers", event.volunteersRequired],
        ].map(([l, v]) => (<div key={String(l)} className="flex justify-between items-center py-2.5 border-b border-[#F1F5F9]">
                <span className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>{l}</span>
                <span className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</span>
              </div>))}
            <div className="flex justify-between items-center pt-3">
              <span className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>Confidence Score</span>
              <ConfidenceRing value={event.confidence}/>
            </div>
          </div>
        </div>
        <div>
          <h3 className="text-[17px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Actual Results</h3>
          {hasActual ? (<div className="flex flex-col">
              {[
                ["Attendance", event.attendanceActual.toLocaleString()],
                ["Crowd Density", event.crowdDensity],
                ["Staff Used", event.staffUsed],
                ["Volunteers Used", event.volunteersUsed],
                ["Prediction Accuracy", `${accuracy}%`],
            ].map(([l, v]) => (<div key={String(l)} className="flex justify-between items-center py-2.5 border-b border-[#F1F5F9]">
                  <span className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>{l}</span>
                  <span className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</span>
                </div>))}
            </div>) : (<div className="h-full flex items-center justify-center text-sm text-[#94A3B8] text-center py-12" style={{ fontFamily: INTER }}>
              Actual results will appear after the event concludes.
            </div>)}
        </div>
      </div>
      {hasActual && (<div className="mt-6 pt-5 border-t border-[#E2E8F0]">
          <h3 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Predicted vs. Actual Comparison</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={CHART_DATA} barCategoryGap="28%">
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
              <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false}/>
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }}/>
              <Legend wrapperStyle={{ fontSize: 12 }}/>
              <Bar dataKey="predicted" name="Predicted" fill="#0284C7" radius={[3, 3, 0, 0]}/>
              <Bar dataKey="actual" name="Actual" fill="#0D9488" radius={[3, 3, 0, 0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>)}
    </Modal>);
}
function OrgMyEvents({ session: _session }) {
    const [events, setEvents] = useState([]);
    // One loader, used on mount AND after every mutation, so the list on screen
    // is always what MySQL holds rather than a local guess that drifts from it.
    const { tick, refresh } = useAppData();
    const load = useCallback(() => apiGetEvents()
        .then(r => r && setEvents(r.map(mapEvent).filter(e => e.status !== "Completed")))
        .catch(() => {}), []);
    useEffect(() => { load(); }, [load, tick]);
    const [showCreate, setShowCreate] = useState(false);
    const [predEv, setPredEv] = useState(null);
    const [viewEv, setViewEv] = useState(null);
    const [renameEv, setRenameEv] = useState(null);
    const [newName, setNewName] = useState("");
    const [renaming, setRenaming] = useState(false);

    const handleDelete = async (ev) => {
        if (!window.confirm(`Are you sure you want to delete ${ev.name}? This will relieve all assigned staff and make them available for future events.`)) return;
        try {
            await apiDeleteEvent(ev.dbId);
            toast.success(`${ev.name} deleted successfully.`);
            load();
            refresh();
        } catch (err) {
            toast.error(err.message || "Failed to delete event.");
        }
    };

    return (<div className="p-8">
      <PageHdr title="My Events" subtitle="Manage events and AI crowd predictions" action={<PrimaryBtn onClick={() => setShowCreate(true)}><Plus size={18} strokeWidth={1.5}/> Create Event</PrimaryBtn>}/>

      {events.length === 0 ? (<div className="flex flex-col items-center justify-center py-24 text-center">
          <Calendar size={44} strokeWidth={1} className="text-[#94A3B8] mb-4"/>
          <div className="text-lg font-semibold text-[#0F172A] mb-1" style={{ fontFamily: SG }}>No events yet</div>
          <div className="text-sm text-[#475569] mb-6" style={{ fontFamily: INTER }}>Create your first event to get started.</div>
          <PrimaryBtn onClick={() => setShowCreate(true)}><Plus size={18} strokeWidth={1.5}/> Create Event</PrimaryBtn>
        </div>) : (<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {events.map(ev => (<div key={ev.id} className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{ev.name}</div>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <IDDisplay id={ev.id}/>
                    <StatusPill status={ev.status}/>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mb-4 text-sm">
                {[["MapPin", MapPin, ev.city], ["Calendar", Calendar, ev.date], ["Building", Building, ev.venue], ["Users", Users, ev.type]].map(([, Icon, val]) => (<div key={String(val)} className="flex items-center gap-1.5 text-[#475569]">
                    {(() => { const I = Icon; return <I size={14} strokeWidth={1.5}/>; })()}
                    <span style={{ fontFamily: INTER }}>{String(val)}</span>
                  </div>))}
              </div>
              {ev.confidence > 0 && (<div className="flex items-center gap-3 p-3 bg-[#F8FAFC] rounded-lg mb-4 text-sm border border-[#E2E8F0]">
                  <Brain size={16} strokeWidth={1.5} className="text-[#0D9488] shrink-0"/>
                  <span className="text-[#475569]" style={{ fontFamily: INTER }}>Predicted: <span className="font-semibold text-[#0F172A]">{ev.attendancePredicted.toLocaleString()} people</span></span>
                  <span className="ml-auto text-[#0D9488] font-semibold text-xs" style={{ fontFamily: INTER }}>{ev.confidence}% conf.</span>
                </div>)}
              <div className="flex gap-2 pt-3 border-t border-[#E2E8F0] flex-wrap">
                <button onClick={() => setPredEv(ev)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#0284C7] text-[#0284C7] hover:bg-[#EFF6FF] transition-colors" style={{ fontFamily: INTER }}>
                  <Brain size={13} strokeWidth={1.5}/> AI Predict
                </button>
                <button onClick={() => setViewEv(ev)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9] transition-colors" style={{ fontFamily: INTER }}>
                  <Eye size={13} strokeWidth={1.5}/> View
                </button>
                <button onClick={() => { setRenameEv(ev); setNewName(ev.name); }} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9] transition-colors" style={{ fontFamily: INTER }}>
                  <Edit2 size={13} strokeWidth={1.5}/> Rename
                </button>
                <button onClick={() => handleDelete(ev)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] transition-colors" style={{ fontFamily: INTER }}>
                  <Trash2 size={13} strokeWidth={1.5}/> Delete
                </button>
              </div>
            </div>))}
        </div>)}

      {showCreate && (<CreateEventModal onClose={() => setShowCreate(false)} onSave={() => {
                setShowCreate(false);
                // Refetch rather than appending locally: the server owns the
                // generated EVT-nnn id, timestamps and initial staffing figures.
                load();
                refresh();
                toast.success("Event created successfully!");
            }}/>)}
      {predEv && <AIPredictionModal event={predEv} onClose={() => setPredEv(null)} onUpdated={refresh}/>}
      {viewEv && <ViewEventModal event={viewEv} onClose={() => setViewEv(null)}/>}
      {renameEv && (<Modal title="Rename Event" onClose={() => setRenameEv(null)}>
          <FInput label="Event Name" placeholder="Enter new name" value={newName} onChange={setNewName}/>
          <div className="flex gap-3 mt-5 pt-4 border-t border-[#E2E8F0]">
            <GhostBtn onClick={() => setRenameEv(null)}>Cancel</GhostBtn>
            <PrimaryBtn disabled={renaming} onClick={async () => {
                const trimmed = (newName || "").trim();
                if (!trimmed) { toast.error("Event name cannot be empty."); return; }
                setRenaming(true);
                try {
                    await apiRenameEvent(renameEv.dbId, trimmed);
                    setRenameEv(null);
                    await load();
                    refresh();
                    toast.success("Event renamed!");
                } catch (err) {
                    toast.error(err?.message || "Could not rename the event.");
                } finally {
                    setRenaming(false);
                }
            }}>{renaming ? "Saving…" : "Save"}</PrimaryBtn>
          </div>
        </Modal>)}
    </div>);
}
// ─── Organizer: Volunteer Data ────────────────────────────────────────────────
function OrgVolunteerData() {
    const [vols, setVols] = useState([]);
    const { eventDbId, tick } = useAppData();
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetVolunteers(eventDbId).then(r => r && setVols(r.map(mapVol))).catch(() => {});
    }, [eventDbId, tick]);
    const presentCount = vols.filter(v => v.attendance === 'Present').length;
    const zonesSet = new Set(vols.map(v => v.zone).filter(Boolean));
    const attendPct = vols.length ? Math.round((presentCount / vols.length) * 100) : 0;
    return (<div className="p-8">
      <PageHdr title="Volunteer Data" subtitle="Volunteer records, zone assignments, and dataset imports"/>
      <div className="grid grid-cols-3 gap-4 mb-6">
        <KPICard icon={Users} value={vols.length} label="Total Volunteers" iconColor="#0D9488"/>
        <KPICard icon={UserCheck} value={presentCount} label="Present Today" sub={`${attendPct}% attendance`} iconColor="#16A34A"/>
        <KPICard icon={Flag} value={zonesSet.size} label="Zones Covered" iconColor="#0284C7"/>
      </div>
      {/* Import buttons */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        {["Instagram", "Twitter/X", "Facebook"].map(p => (<button key={p} onClick={() => toast.success(`${p} dataset import dialog opened`)} className="flex items-center justify-center gap-2 h-11 rounded-lg border border-[#E2E8F0] text-sm text-[#475569] hover:bg-[#F1F5F9] hover:border-[#0284C7] hover:text-[#0284C7] transition-all" style={{ fontFamily: INTER }}>
            <Upload size={16} strokeWidth={1.5}/> Import {p}
          </button>))}
      </div>
      <div className="grid grid-cols-2 gap-3 mb-6">
        <button onClick={() => toast.success("Venue map import dialog opened")} className="flex items-center justify-center gap-2 h-11 rounded-lg border border-dashed border-[#E2E8F0] text-sm text-[#475569] hover:border-[#0284C7] hover:text-[#0284C7] transition-all" style={{ fontFamily: INTER }}>
          <Map size={16} strokeWidth={1.5}/> Import Venue Map (PNG/JPG/SVG/JSON)
        </button>
        <div className="flex items-center gap-6 px-4 border border-[#E2E8F0] rounded-lg bg-white text-sm text-[#475569]" style={{ fontFamily: INTER }}>
          <span>Capacity: <strong className="text-[#0F172A]">5,000</strong></span>
          <span>Entry: <strong className="text-[#0F172A]">4</strong></span>
          <span>Exit: <strong className="text-[#0F172A]">4</strong></span>
        </div>
      </div>
      <DataTable columns={[
            { key: "id", label: "ID", render: r => <IDDisplay id={String(r.id)}/> },
            { key: "name", label: "Name" },
            { key: "email", label: "Email" },
            { key: "phone", label: "Phone" },
            { key: "role", label: "Role" },
            { key: "zone", label: "Zone" },
            { key: "status", label: "Status", render: r => <StatusPill status={String(r.status)}/> },
        ]} data={vols} searchKey="name" emptyMsg="No volunteers yet — import a dataset to get started."/>
    </div>);
}
// ─── Organizer: Volunteer Details ─────────────────────────────────────────────
function OrgVolunteerDetails() {
    const { eventDbId: EVENT_ID, tick, refresh } = useAppData();
    const [tab, setTab] = useState("view");
    const [vols, setVols] = useState([]);
    const [zones, setZones] = useState([]);
    const [staff, setStaff] = useState([]);
    const reload = useCallback(async () => {
        if (EVENT_ID == null) return;
        await Promise.all([
            apiGetVolunteers(EVENT_ID).then(r => r && setVols(r.map(mapVol))).catch(() => {}),
            apiGetZones(EVENT_ID).then(r => r && setZones(r.map(mapZone))).catch(() => {}),
            apiGetStaff(EVENT_ID).then(r => r && setStaff(r.map(mapStaff))).catch(() => {}),
        ]);
        // NO refresh() here. refresh() bumps `tick`, `tick` is a dependency of
        // the effect below, and the effect calls reload() — so calling it from
        // inside the loader made the page fetch itself forever. Broadcasting is
        // the job of the mutation handler (onAssigned), never of the loader.
    }, [EVENT_ID]);
    useEffect(() => { if (EVENT_ID != null) reload(); }, [EVENT_ID, tick, reload]);
    return (<div className="p-8">
      <PageHdr title="Volunteer Details" subtitle="View volunteers and manage zone assignments"/>
      <EventScopeBar />
      <div className="flex gap-2 mb-6">
        {[["view", "View Volunteers"], ["assign", "Volunteer Assignment"]].map(([id, label]) => (<button key={id} onClick={() => setTab(id)} className="px-4 py-2 rounded-lg text-sm font-medium transition-colors" style={{ background: tab === id ? "#0284C7" : "#F1F5F9", color: tab === id ? "#FFFFFF" : "#475569", fontFamily: INTER }}>
            {label}
          </button>))}
      </div>
      {tab === "view" && (<DataTable columns={[
                { key: "id", label: "ID", render: r => <IDDisplay id={String(r.id)}/> },
                { key: "name", label: "Name" },
                { key: "phone", label: "Phone" },
                { key: "role", label: "Role" },
                { key: "zone", label: "Zone" },
                { key: "assigned", label: "Assignment", render: r => (<div className="flex flex-col gap-0.5">
                    <StatusPill status={r.assigned ? "Assigned" : "Unassigned"}/>
                    {r.assignedStaffName && <span className="text-[11px] text-[#94A3B8]" style={{ fontFamily: INTER }}>reports to {r.assignedStaffName}</span>}
                  </div>) },
                { key: "attendance", label: "Attendance", render: r => (<ToggleSwitch checked={r.attendance === "Present"} onLabel="Present" offLabel="Absent" onColor="#16A34A" offColor="#DC2626" onChange={next => { const a = next ? "Present" : "Absent"; setVols(prev => prev.map(v => v.dbId === r.dbId ? { ...v, attendance: a } : v)); apiUpdateVolunteer(r.dbId, { attendance: a }).then(reload).catch(err => { toast.error(err.message || "Could not update attendance."); reload(); }); toast.success(`${r.name} marked ${a}`); }}/>) },
                { key: "shift", label: "Shift" },
                { key: "status", label: "Status", render: r => <StatusPill status={String(r.status)}/> },
            ]} data={vols} searchKey="name" emptyMsg="No volunteers found."/>)}
      {tab === "assign" && (<div className="grid grid-cols-2 gap-6">
          <VolunteerAssignPanel volunteers={vols} staff={staff} zones={zones} eventId={EVENT_ID} onAssigned={refresh}/>
          <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
            <h3 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Zone-wise Volunteer Mapping</h3>
            <div className="flex flex-col gap-2">
              {zones.map(z => (<div key={z.id} className="flex items-center justify-between p-3 bg-[#F8FAFC] rounded-lg">
                  <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{z.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>{z.volunteers} vol · {z.staff} staff</span>
                    <RiskBadge level={z.risk}/>
                  </div>
                </div>))}
              {zones.length === 0 && <p className="text-sm text-[#94A3B8]" style={{ fontFamily: INTER }}>No zones defined for this event.</p>}
            </div>
          </div>
        </div>)}
    </div>);
}
// ─── Volunteer Assignment (shared by Organiser + Admin) ──────────────────────
/**
 * Assigns a volunteer to a zone, an event and a supervising staff member, and
 * PERSISTS it: PUT /api/volunteers/{id}/assign writes volunteers.event_id,
 * .zone, .assigned_staff_id and .shift in MySQL.
 *
 * What this replaces: the previous form rendered <FSelect value="" onChange={()
 * => {}}> for every field — permanently empty, permanently ignored — and the
 * Assign button called toast.success() and nothing else. No selection was ever
 * held and no request was ever sent, so an "assignment" vanished the moment the
 * toast faded.
 *
 * onAssigned() is invoked after a successful save so the caller can refetch and
 * show the new state, rather than patching local state and drifting from the
 * database.
 */
function VolunteerAssignPanel({ volunteers, staff, zones, eventId, onAssigned, showStaffSelect = true }) {
    const [volunteerDbId, setVolunteerDbId] = useState("");
    const [staffDbId, setStaffDbId] = useState("");
    const [zone, setZone] = useState("");
    const [shift, setShift] = useState("");
    const [errs, setErrs] = useState({});
    const [saving, setSaving] = useState(false);
    const selected = volunteers.find(v => String(v.dbId) === String(volunteerDbId));
    const handleAssign = async () => {
        const e = {};
        if (!volunteerDbId) e.volunteer = "Choose a volunteer";
        if (!zone) e.zone = "Choose a zone";
        if (Object.keys(e).length) { setErrs(e); return; }
        setErrs({});
        setSaving(true);
        try {
            const payload = { zone, eventId };
            if (staffDbId) payload.assignedStaffId = Number(staffDbId);
            if (shift) payload.shift = shift;
            const res = await apiAssignVolunteer(Number(volunteerDbId), payload);
            toast.success(`${res?.name || selected?.name || "Volunteer"} assigned to ${zone}.`);
            setVolunteerDbId(""); setStaffDbId(""); setZone(""); setShift("");
            if (onAssigned) await onAssigned();
        }
        catch (err) {
            toast.error(err.message || "Could not assign volunteer.");
        }
        finally {
            setSaving(false);
        }
    };
    // Options carry the database id as the value, so the request always targets
    // the right row even when two people share a name.
    const volOptions = volunteers.map(v => ({ value: String(v.dbId), label: `${v.name} · ${v.id}${v.assigned ? ` (${v.zone})` : " (unassigned)"}` }));
    const staffOptions = staff.map(st => ({ value: String(st.dbId), label: `${st.name} · ${st.dept || "—"}` }));
    const zoneOptions = zones.map(z => ({ value: z.name, label: z.name }));
    return (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
      <h3 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Assign Volunteer</h3>
      <div className="flex flex-col gap-4">
        <IdSelect label="Volunteer" value={volunteerDbId} onChange={v => { setVolunteerDbId(v); setErrs(p => ({ ...p, volunteer: "" })); }} options={volOptions} placeholder="Select a volunteer…" error={errs.volunteer}/>
        {showStaffSelect && (<IdSelect label="Assigned Staff" value={staffDbId} onChange={setStaffDbId} options={staffOptions} placeholder="Select supervising staff (optional)…"/>)}
        <IdSelect label="Assigned Zone" value={zone} onChange={v => { setZone(v); setErrs(p => ({ ...p, zone: "" })); }} options={zoneOptions} placeholder="Select a zone…" error={errs.zone}/>
        <IdSelect label="Shift" value={shift} onChange={setShift} options={["08:00-16:00", "16:00-00:00", "00:00-08:00"].map(x => ({ value: x, label: x }))} placeholder="Keep current shift…"/>
        {selected && (<div className="text-xs text-[#475569] px-3 py-2 rounded-lg" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", fontFamily: INTER }}>
            Currently: {selected.assigned ? <><strong>{selected.zone}</strong>{selected.assignedStaffName ? <> · reports to <strong>{selected.assignedStaffName}</strong></> : null}</> : <em>unassigned</em>}
          </div>)}
        <PrimaryBtn onClick={handleAssign} disabled={saving} full>{saving ? "Assigning…" : "Assign"}</PrimaryBtn>
      </div>
    </div>);
}
// A <select> whose option VALUES are database ids rather than display strings.
// FSelect maps label === value, which is fine for a zone name but unusable for
// picking a person: two volunteers can share a name, an id cannot.
function IdSelect({ label, value, onChange, options, placeholder, error }) {
    return (<div className="flex flex-col gap-1.5">
      <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{label}</label>
      <select value={value} onChange={e => onChange(e.target.value)} className="w-full px-3 py-2.5 bg-white text-sm text-[#0F172A] outline-none" style={{ border: `1px solid ${error ? "#DC2626" : "#E2E8F0"}`, borderRadius: 8, fontFamily: INTER }}>
        <option value="">{placeholder || "Select…"}</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <span className="text-xs text-[#DC2626]">{error}</span>}
    </div>);
}
// ─── Organizer: Staff Details ─────────────────────────────────────────────────
function OrgStaffDetails() {
    const [staff, setStaff] = useState([]);
    const [saving, setSaving] = useState(false);
    const { events } = useAppData();
    
    const loadStaff = useCallback(() => {
        return apiGetAllStaff(0, 1000).then(r => r && setStaff(r.content.map(mapStaff))).catch(() => {});
    }, []);
    
    useEffect(() => {
        loadStaff();
    }, [loadStaff]);
    
    const [showForm, setShowForm] = useState(false);
    const [editDbId, setEditDbId] = useState(null);
    const [form, setForm] = useState({});
    const [errs, setErrs] = useState({});
    const set = (k) => (v) => { setForm(p => ({ ...p, [k]: v })); setErrs(p => ({ ...p, [k]: "" })); };
    const closeForm = () => { setShowForm(false); setEditDbId(null); setForm({}); setErrs({}); };
    
    const handleSave = async () => {
        const e = {};
        if (!form.name || !form.name.trim()) e.name = "Name is required";
        if (Object.keys(e).length) { setErrs(e); return; }
        const payload = {
            name: form.name.trim(),
            email: form.email || "",
            phone: form.phone || "",
            department: form.dept || "Operations",
            role: form.role || "",
            zone: form.zone || "Zone A",
        };
        setSaving(true);
        try {
            if (editDbId != null) {
                await apiUpdateStaff(editDbId, payload);
                toast.success("Staff member updated!");
            }
            await loadStaff();
            closeForm();
        }
        catch (err) {
            toast.error(err.message || "Could not save staff member.");
        }
        finally {
            setSaving(false);
        }
    };

    return (<div className="p-8">
      <PageHdr title="Staff Details" subtitle="Global view of all staff members in the database" />
      
      <DataTable columns={[
            { key: "id", label: "ID", render: r => <IDDisplay id={String(r.id)}/> },
            { key: "name", label: "Name" },
            { key: "email", label: "Email", render: r => r.email || "—" },
            { key: "phone", label: "Phone" },
            { key: "dept", label: "Department" },
            { key: "role", label: "Role" },
            { key: "eventId", label: "Event ID", render: r => {
                if (!r.eventId) return <span className="text-[#94A3B8] italic" style={{ fontFamily: "Inter, sans-serif" }}>null</span>;
                const ev = events.find(e => e.dbId === r.eventId);
                return <span className="font-medium text-[#0F172A]" style={{ fontFamily: "Inter, sans-serif" }}>{ev ? ev.id : `EVT-${String(r.eventId).padStart(3, '0')}`}</span>;
            }},
            { key: "status", label: "Status", render: r => (<ToggleSwitch checked={r.status === "On Duty"} onLabel="On Duty" offLabel="Absent" onColor="#0284C7" offColor="#DC2626" onChange={next => { const newStatus = next ? "On Duty" : "Absent"; setStaff(prev => prev.map(s => s.dbId === r.dbId ? { ...s, status: newStatus } : s)); apiUpdateStaff(r.dbId, { status: newStatus }).then(loadStaff).catch(err => { toast.error(err.message || "Could not update status."); loadStaff(); }); toast.success(`${r.name} marked ${newStatus}`); }}/>) },
            {
                key: "actions", label: "",
                render: r => (<div className="flex gap-1.5">
                <button onClick={e => { e.stopPropagation(); setEditDbId(r.dbId); setForm({ name: r.name, email: r.email, phone: r.phone, dept: r.dept, role: r.role, zone: r.zone }); setShowForm(true); }} className="p-1.5 rounded hover:bg-[#EFF6FF] text-[#0284C7] transition-colors"><Edit2 size={14} strokeWidth={1.5}/></button>
              </div>),
            },
        ]} data={staff} searchKey="name" emptyMsg="No staff records found."/>
      {showForm && (<Modal title="Edit Staff Member" onClose={closeForm}>
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2"><FInput label="Full Name" placeholder="Enter name" value={form.name || ""} onChange={set("name")} icon={User} error={errs.name}/></div>
            <FInput label="Phone" placeholder="+91 …" value={form.phone || ""} onChange={set("phone")} icon={Phone}/>
            <FInput label="Email" placeholder="email@…" value={form.email || ""} onChange={set("email")} icon={Mail}/>
            <FSelect label="Department" value={form.dept || ""} onChange={set("dept")} options={["Security", "Medical", "Operations", "Logistics", "Communication"]}/>
            <FInput label="Role" placeholder="e.g. Security Lead" value={form.role || ""} onChange={set("role")}/>
            <FSelect label="Assigned Zone" value={form.zone || ""} onChange={set("zone")} options={["Zone A", "Zone B", "Zone C", "Zone D", "Zone E", "Zone F"]}/>
          </div>
          <div className="flex gap-3 mt-5 pt-4 border-t border-[#E2E8F0]">
            <GhostBtn onClick={closeForm}>Cancel</GhostBtn>
            <PrimaryBtn onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save"}</PrimaryBtn>
          </div>
        </Modal>)}
    </div>);
}
// ─── Reports (shared by Org + Admin) ─────────────────────────────────────────
function ReportsPage() {
    const [tab, setTab] = useState("summary");
    const [events, setEvents] = useState([]);
    // Success metrics now come from the backend instead of the hardcoded
    // SUCCESS_DATA array. `metricsAreReal` drives an explicit label, so a
    // sample series can never be mistaken for measured performance.
    const [metrics, setMetrics] = useState([]);
    const { tick } = useAppData();
    useEffect(() => {
        apiGetEvents().then(r => r && setEvents(r.map(mapEvent))).catch(() => {});
        apiGetSuccessMetrics()
            .then(r => setMetrics(Array.isArray(r) ? r.map(m => ({ metric: m.metric ?? m.label ?? "—", value: Number(m.value ?? 0) })) : []))
            .catch(() => setMetrics([]));
    }, [tick]);
    const metricsAreReal = metrics.length > 0;
    const metricData = metricsAreReal ? metrics : SUCCESS_DATA;
    return (<div className="p-8">
      <PageHdr title="Reports" subtitle="Event analytics and performance metrics" action={<GhostBtn onClick={() => toast.success("Report exported as PDF!")}><Download size={16} strokeWidth={1.5}/> Export Report</GhostBtn>}/>
      <div className="flex gap-2 mb-6">
        {[["summary", "Event Summary"], ["success", "Success Rate"], ["past", "Past Events"]].map(([id, label]) => (<button key={id} onClick={() => setTab(id)} className="px-4 py-2 rounded-lg text-sm font-medium transition-colors" style={{ background: tab === id ? "#0284C7" : "#F1F5F9", color: tab === id ? "#FFFFFF" : "#475569", fontFamily: INTER }}>
            {label}
          </button>))}
      </div>
      {tab === "summary" && (<DataTable columns={[
                { key: "name", label: "Event Name" },
                { key: "attendancePredicted", label: "Predicted Attendance" },
                { key: "staffRequired", label: "Staff Used" },
                { key: "volunteersRequired", label: "Volunteers Used" },
                { key: "crowdDensity", label: "Crowd Density" },
                { key: "status", label: "Status", render: r => <StatusPill status={String(r.status)}/> },
            ]} data={events} emptyMsg="No events to report on yet."/>)}
      {tab === "success" && (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
          <div className="flex items-center gap-2 mb-4">
            <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Success Metrics</h3>
            {!metricsAreReal && (<span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#B45309]" style={{ fontFamily: INTER }}>Sample data — none recorded yet</span>)}
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={metricData} layout="vertical" barCategoryGap="28%">
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false}/>
              <XAxis type="number" domain={[0, 100]} tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false} unit="%"/>
              <YAxis type="category" dataKey="metric" tick={{ fill: "#475569", fontSize: 12 }} axisLine={false} tickLine={false} width={150}/>
              <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }} formatter={v => [`${v}%`, "Score"]}/>
              <Bar dataKey="value" fill="#0284C7" radius={[0, 4, 4, 0]}/>
            </BarChart>
          </ResponsiveContainer>
        </div>)}
      {tab === "past" && (<div className="flex flex-col gap-4">
          {events.map(ev => (<div key={ev.id} className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{ev.name}</div>
                  <div className="flex items-center gap-2 mt-1.5"><IDDisplay id={ev.id}/><StatusPill status={ev.status}/></div>
                </div>
                <ConfidenceRing value={ev.confidence}/>
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm mb-4" style={{ fontFamily: "Inter, sans-serif" }}>
                <div><span className="text-[#475569]">Predicted: </span><strong className="text-[#0F172A]">{ev.attendancePredicted.toLocaleString()}</strong></div>
                <div><span className="text-[#475569]">Actual: </span><strong className="text-[#0F172A]">{ev.attendanceActual?.toLocaleString() || "—"}</strong></div>
                <div><span className="text-[#475569]">Staff Deployed: </span><strong className="text-[#0F172A]">{ev.staffUsed || ev.staffRequired}</strong></div>
              </div>
              {ev.staffHistory && (
                <div className="mt-4 pt-4 border-t border-[#E2E8F0] text-sm">
                  <div className="font-semibold text-[#0F172A] mb-1" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Historical Staff Records</div>
                  <div className="text-[#475569] bg-[#F8FAFC] p-3 rounded-lg border border-[#E2E8F0]" style={{ fontFamily: "Inter, sans-serif" }}>
                    {ev.staffHistory}
                  </div>
                </div>
              )}
            </div>))}
        </div>)}
    </div>);
}
// ─── Admin Dashboard (org role) ───────────────────────────────────────────────
function OrganizerDashboard({ session, view }) {
    if (view === "home")
        return <OrgHome session={session}/>;
    if (view === "events")
        return <OrgMyEvents session={session}/>;
    if (view === "volunteer-data")
        return <OrgVolunteerData />;
    if (view === "volunteer-details")
        return <OrgVolunteerDetails />;
    if (view === "staff-details")
        return <OrgStaffDetails />;
    if (view === "registrations")
        return <AdminRegistrations />;
    if (view === "reports")
        return <ReportsPage />;
    return <OrgHome session={session}/>;
}
// ─── Admin: Registration Approvals ───────────────────────────────────────────
/**
 * The administrator's review queue for self-registered Organiser and Staff
 * accounts.
 *
 * Sign-up writes the account to MySQL with status PENDING and issues no token,
 * so nothing here is cosmetic gatekeeping: until an administrator approves a
 * row, that person's login is refused by micro-service with a 403, and any
 * direct call to a macro-service API fails because no token was ever issued.
 *
 * Every endpoint behind this page is @PreAuthorize("hasRole('ADMIN')").
 */
function AdminRegistrations() {
    const [filter, setFilter] = useState("PENDING");
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState(null);
    const load = useCallback(async (status) => {
        setLoading(true);
        try {
            const r = await apiGetRegistrations(status);
            setRows(Array.isArray(r) ? r : []);
        }
        catch (err) {
            toast.error(err.message || "Could not load registrations.");
            setRows([]);
        }
        finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { load(filter); }, [load, filter]);
    const decide = async (row, approve) => {
        setBusyId(row.id);
        try {
            if (approve) {
                await apiApproveRegistration(row.id);
                toast.success(`${row.name} approved — they can now sign in.`);
            }
            else {
                await apiRejectRegistration(row.id);
                toast.success(`${row.name}'s request was rejected.`);
            }
            await load(filter);
        }
        catch (err) {
            toast.error(err.message || "Could not update this registration.");
        }
        finally {
            setBusyId(null);
        }
    };
    const ROLE_LABEL = { ADMIN: "Admin", ORGANIZER: "Organiser", VOLUNTEER: "Volunteer", STAFF: "Staff" };
    return (<div className="p-8">
      <PageHdr title="Registration Requests" subtitle="Approve or reject Organiser and Staff account requests"/>
      <div className="flex gap-2 mb-6">
        {[["PENDING", "Pending"], ["APPROVED", "Approved"], ["REJECTED", "Rejected"], ["ALL", "All"]].map(([id, label]) => (<button key={id} onClick={() => setFilter(id)} className="px-4 py-2 rounded-lg text-sm font-medium transition-colors" style={{ background: filter === id ? "#0284C7" : "#F1F5F9", color: filter === id ? "#FFFFFF" : "#475569", fontFamily: INTER }}>
            {label}
          </button>))}
      </div>
      {loading
        ? (<div className="flex items-center gap-2 text-sm text-[#475569] p-6" style={{ fontFamily: INTER }}>
            <RefreshCw size={16} strokeWidth={1.5} className="animate-spin"/> Loading registrations…
          </div>)
        : (<DataTable columns={[
                { key: "name", label: "Name" },
                { key: "email", label: "Email" },
                { key: "role", label: "Role", render: r => ROLE_LABEL[r.role] || r.role },
                { key: "phone", label: "Phone", render: r => r.phone || "—" },
                { key: "status", label: "Status", render: r => <StatusPill status={r.status}/> },
                { key: "createdAt", label: "Requested", render: r => (r.createdAt ? String(r.createdAt).slice(0, 10) : "—") },
                {
                    key: "actions", label: "",
                    render: r => (r.status === "APPROVED"
                        ? (<button onClick={() => decide(r, false)} disabled={busyId === r.id} className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#DC2626] text-[#DC2626] hover:bg-[#FEF2F2] transition-colors disabled:opacity-50" style={{ fontFamily: INTER }}>Revoke</button>)
                        : (<div className="flex gap-2">
                        <button onClick={() => decide(r, true)} disabled={busyId === r.id} className="px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-colors disabled:opacity-50" style={{ background: "#16A34A", fontFamily: INTER }}>Approve</button>
                        {r.status !== "REJECTED" && (<button onClick={() => decide(r, false)} disabled={busyId === r.id} className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#DC2626] text-[#DC2626] hover:bg-[#FEF2F2] transition-colors disabled:opacity-50" style={{ fontFamily: INTER }}>Reject</button>)}
                      </div>)),
                },
            ]} data={rows} searchKey="name" emptyMsg={filter === "PENDING" ? "No registrations are waiting for review." : "Nothing to show for this filter."}/>)}
      <div className="flex items-start gap-2.5 mt-6 p-4 rounded-xl" style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}>
        <Shield size={16} strokeWidth={1.5} className="text-[#0284C7] shrink-0 mt-0.5"/>
        <p className="text-xs text-[#475569] leading-relaxed" style={{ fontFamily: INTER }}>
          A pending account cannot sign in and holds no token, so it can reach neither a dashboard nor an API.
          Revoking an approved account takes effect on that user's very next request.
          Administrator accounts are not listed here and cannot be created through sign-up.
        </p>
      </div>
    </div>);
}
// ─── Organizer Dashboard (ad role) ────────────────────────────────────────────
function AdminHome({ session }) {
    const first = session.userName.split(" ")[0];
    const [events, setEvents] = useState([]);
    const [staff, setStaff] = useState([]);
    const [vols, setVols] = useState([]);
    const [zones, setZones] = useState([]);
    const { eventDbId, tick } = useAppData();
    useEffect(() => {
        apiGetEvents().then(r => r && setEvents(r.map(mapEvent))).catch(() => {});
        if (eventDbId == null) return;
        apiGetStaff(eventDbId).then(r => r && setStaff(r.map(mapStaff))).catch(() => {});
        apiGetVolunteers(eventDbId).then(r => r && setVols(r.map(mapVol))).catch(() => {});
        apiGetZones(eventDbId).then(r => r && setZones(r.map(mapZone))).catch(() => {});
    }, [eventDbId, tick]);
    // Trend series from GET /api/reports/chart-data rather than the hardcoded
    // Jan–Jun CHART_DATA constant. When the backend has nothing yet the sample
    // series is shown WITH a visible label, never silently.
    const [chart, setChart] = useState([]);
    useEffect(() => {
        apiGetChartData()
            .then(r => setChart(Array.isArray(r) ? r.map(p => ({ label: p.label ?? p.name ?? "—", predicted: Number(p.predicted ?? 0), actual: Number(p.actual ?? 0) })) : []))
            .catch(() => setChart([]));
    }, [tick]);
    const chartIsReal = chart.length > 0;
    return (<div className="p-8">
      <PageHdr title={`Organizer Overview — ${first}`} subtitle="Live event stats and AI prediction summary"/>
      <div className="grid grid-cols-3 gap-4 mb-6">
        <KPICard icon={Calendar} value={events.length} label="Total Events" iconColor="#0284C7"/>
        <KPICard icon={Building} value={staff.length} label="Total Staff" sub="Across all events" iconColor="#7C3AED"/>
        <KPICard icon={Users} value={vols.length} label="Total Volunteers" iconColor="#16A34A"/>
      </div>
      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
          <h3 className="text-[17px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Zone Risk Status</h3>
          <div className="flex flex-col gap-2">
            {zones.map(z => (<div key={z.id} className="flex items-center justify-between p-3 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0]">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{z.name}</span>
                  <RiskBadge level={z.risk}/>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#475569]" style={{ fontFamily: INTER }}>
                  <span>{z.people}/{z.capacity} people</span>
                  <span className="font-semibold">{Math.round((z.people / z.capacity) * 100)}%</span>
                </div>
              </div>))}
          </div>
        </div>
        <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
          <h3 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Events at a Glance</h3>
          <div className="flex flex-col gap-3">
            {events.map(ev => (<div key={ev.id} className="flex items-center justify-between p-3 border border-[#E2E8F0] rounded-xl">
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{ev.name}</div>
                  <div className="text-xs text-[#475569] mt-0.5" style={{ fontFamily: INTER }}>{ev.venue} · {ev.date}</div>
                </div>
                <StatusPill status={ev.status}/>
              </div>))}
          </div>
          <p className="text-xs text-[#94A3B8] mt-4 text-center" style={{ fontFamily: INTER }}>
            Click an event in <strong>My Events</strong> to view its venue map.
          </p>
        </div>
      </div>
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
        <div className="flex items-center gap-2 mb-4">
          <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Crowd Movement Trend</h3>
          {!chartIsReal && (<span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#B45309]" style={{ fontFamily: INTER }}>Sample data — none recorded yet</span>)}
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={chartIsReal ? chart : CHART_DATA}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
            <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false}/>
            <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false}/>
            <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }}/>
            <Legend wrapperStyle={{ fontSize: 12 }}/>
            <Line type="monotone" dataKey="predicted" name="Predicted" stroke="#0284C7" strokeWidth={2} dot={{ fill: "#0284C7", r: 3 }}/>
            <Line type="monotone" dataKey="actual" name="Actual" stroke="#0D9488" strokeWidth={2} dot={{ fill: "#0D9488", r: 3 }}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>);
}
// ─── Event Lifecycle: Planning → Active → Completed ──────────────────────────
/**
 * Status-aware action bar. Purely additive: it renders ABOVE the existing event
 * detail blocks and changes none of them.
 *
 * Status strings are Title Case ("Planning"/"Active"/"Completed") to match
 * schema.sql's default, StatusPill's colour map and the dashboard filters.
 */
function EventLifecycleBar({ event, onChanged }) {
    const [busy, setBusy] = useState(false);
    const [askAttendance, setAskAttendance] = useState(false);
    const [actual, setActual] = useState("");
    const status = (event?.status || "Planning").trim();

    const start = async () => {
        setBusy(true);
        try {
            const res = await apiStartEvent(event.dbId);
            // Say what actually happened. An event with no roster goes Active
            // with nobody posted, and silently claiming otherwise would be a lie.
            const [st, vl] = await Promise.all([
                apiGetStaff(event.dbId).catch(() => []),
                apiGetVolunteers(event.dbId).catch(() => []),
            ]);
            const posted = (st || []).filter(x => x.zone).length + (vl || []).filter(x => x.zone).length;
            toast.success(posted > 0
                ? `Event is now live — ${posted} people posted to their zones.`
                : "Event is now live. No staff or volunteers are on this event yet, so nobody was posted.");
            onChanged?.(mapEvent(res));
        } catch (err) {
            toast.error(err?.message || "Could not start the event.");
        } finally {
            setBusy(false);
        }
    };

    const complete = async () => {
        const n = parseInt(actual, 10);
        if (!Number.isFinite(n) || n < 0) { toast.error("Enter the actual attendance as a whole number."); return; }
        setBusy(true);
        try {
            const res = await apiCompleteEvent(event.dbId, n);
            setAskAttendance(false);
            setActual("");
            toast.success("Event closed. The post-event report is ready.");
            onChanged?.(mapEvent(res));
        } catch (err) {
            toast.error(err?.message || "Could not complete the event.");
        } finally {
            setBusy(false);
        }
    };

    const tone = status === "Active"
        ? { bg: "#F0FDF4", border: "#BBF7D0", text: "This event is LIVE." }
        : status === "Completed"
            ? { bg: "#F1F5F9", border: "#E2E8F0", text: "This event has finished." }
            : { bg: "#EFF6FF", border: "#BFDBFE", text: "This event is still being planned." };

    return (<>
      <div className="flex items-center gap-3 mb-6 px-4 py-3 rounded-xl" style={{ background: tone.bg, border: `1px solid ${tone.border}` }}>
        <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{tone.text}</span>
        <div className="ml-auto flex gap-2">
          {status === "Planning" && (<PrimaryBtn onClick={start} disabled={busy} sm>
              {busy ? <><RefreshCw size={14} className="animate-spin"/> Starting…</> : <>▶️ Start Event</>}
            </PrimaryBtn>)}
          {status === "Active" && (<PrimaryBtn onClick={() => setAskAttendance(true)} disabled={busy} sm danger>
              🏁 End Event
            </PrimaryBtn>)}
        </div>
      </div>
      {askAttendance && (<Modal title="End Event" onClose={() => setAskAttendance(false)}>
          <p className="text-sm text-[#475569] mb-4" style={{ fontFamily: INTER }}>
            Enter the head-count that actually attended. This is what the AI prediction of{" "}
            <strong className="text-[#0F172A]">{(event.attendancePredicted || 0).toLocaleString()}</strong> will be scored against.
          </p>
          <FInput label="Actual Attendance" placeholder="e.g. 4200" value={actual} onChange={setActual}/>
          <div className="flex gap-3 mt-5 pt-4 border-t border-[#E2E8F0]">
            <GhostBtn onClick={() => setAskAttendance(false)}>Cancel</GhostBtn>
            <PrimaryBtn onClick={complete} disabled={busy}>{busy ? "Closing…" : "Confirm & Close Event"}</PrimaryBtn>
          </div>
        </Modal>)}
    </>);
}

/** ACTIVE only — live crowd pressure per zone, from the real zone rows. */
function LiveZoneGauges({ zones }) {
    if (!zones.length) return null;
    return (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5 mt-6" style={{ boxShadow: CARD_SHADOW }}>
      <h3 className="text-[15px] font-semibold text-[#0F172A] mb-1" style={{ fontFamily: SG }}>Zone Crowd Density</h3>
      <p className="text-xs text-[#94A3B8] mb-4" style={{ fontFamily: INTER }}>
        Expected occupancy per zone. SafeEvent has no live crowd-sensing feed — these are modelled figures, not live counts.
      </p>
      <div className="flex flex-col gap-4">
        {zones.map(z => {
            const pct = z.capacity > 0 ? Math.min(100, Math.round((z.people / z.capacity) * 100)) : 0;
            const c = RISK_CLR[z.risk] || RISK_CLR.LOW;
            return (<div key={z.id}>
              <div className="flex justify-between items-center mb-1.5 text-sm" style={{ fontFamily: INTER }}>
                <span className="font-medium text-[#0F172A]">{z.name}</span>
                <span className="text-[#475569]">{z.people.toLocaleString()} / {z.capacity.toLocaleString()} · <strong style={{ color: c.ring }}>{pct}%</strong></span>
              </div>
              <div className="w-full h-2.5 bg-[#E2E8F0] rounded-full">
                <div className="h-2.5 rounded-full transition-all" style={{ width: `${pct}%`, background: c.ring }}/>
              </div>
            </div>);
        })}
      </div>
    </div>);
}

/** ACTIVE only — who is actually posted where, straight from MySQL. */
function CommittedRoster({ eventDbId }) {
    const { tick } = useAppData();
    const [staff, setStaff] = useState([]);
    const [vols, setVols] = useState([]);
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetStaff(eventDbId).then(r => r && setStaff(r.map(mapStaff))).catch(() => {});
        apiGetVolunteers(eventDbId).then(r => r && setVols(r.map(mapVol))).catch(() => {});
    }, [eventDbId, tick]);

    const byZone = {};
    staff.filter(s => s.zone).forEach(s => { (byZone[s.zone] ||= { staff: [], vols: [] }).staff.push(s); });
    vols.filter(v => v.zone).forEach(v => { (byZone[v.zone] ||= { staff: [], vols: [] }).vols.push(v); });
    const zoneNames = Object.keys(byZone).sort();

    return (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5 mt-6" style={{ boxShadow: CARD_SHADOW }}>
      <h3 className="text-[15px] font-semibold text-[#0F172A] mb-1" style={{ fontFamily: SG }}>Committed to Zones</h3>
      <p className="text-xs text-[#94A3B8] mb-4" style={{ fontFamily: INTER }}>
        Posted when the event started, weighted by zone capacity and risk. Manual assignments were left untouched.
      </p>
      {zoneNames.length === 0
        ? (<div className="text-sm text-[#94A3B8]" style={{ fontFamily: INTER }}>
            <p>Nobody is posted to a zone.</p>
            <p className="mt-1">{(staff.length + vols.length) === 0
              ? "This event has no staff or volunteers on its roster yet — add them under Staff Details and Volunteer Details, then they can be posted."
              : "The roster exists but nobody has been assigned. Starting the event posts everyone automatically."}</p>
          </div>)
        : (<div className="flex flex-col gap-3">
            {zoneNames.map(zn => (<div key={zn} className="p-3 bg-[#F8FAFC] rounded-lg">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{zn}</span>
                <span className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>{byZone[zn].staff.length} staff · {byZone[zn].vols.length} volunteers</span>
              </div>
              <div className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>
                {[...byZone[zn].staff.map(s => s.name), ...byZone[zn].vols.map(v => v.name)].join(", ") || "—"}
              </div>
            </div>))}
          </div>)}
    </div>);
}

/** COMPLETED only — how the prediction actually did, and what was used. */
function PostEventReport({ event, eventDbId }) {
    const { tick } = useAppData();
    const [issues, setIssues] = useState([]);
    const [zones, setZones] = useState([]);
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetIssues(eventDbId).then(r => r && setIssues(r)).catch(() => setIssues([]));
        apiGetZones(eventDbId).then(r => r && setZones(r.map(mapZone))).catch(() => setZones([]));
    }, [eventDbId, tick]);

    const predicted = event.attendancePredicted || 0;
    const actual = event.attendanceActual ?? null;
    const variance = actual != null ? actual - predicted : null;
    // Accuracy = how close the prediction landed, floored at 0 so a wild miss
    // reads as 0% rather than a negative percentage.
    const accuracy = (actual != null && predicted > 0)
        ? Math.max(0, Math.round((1 - Math.abs(variance) / predicted) * 100))
        : null;
    const closed = issues.filter(i => ["Resolved", "Closed"].includes(String(i.status))).length;

    return (<div className="flex flex-col gap-6 mb-6">
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
        <h3 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Post-Event Safety Report</h3>
        <div className="grid grid-cols-4 gap-4 mb-6">
          <KPICard icon={Brain} value={predicted.toLocaleString()} label="AI Predicted" iconColor="#0284C7"/>
          <KPICard icon={Users2} value={actual != null ? actual.toLocaleString() : "—"} label="Actual Attendance" iconColor="#0D9488"/>
          <KPICard icon={variance != null && variance >= 0 ? TrendingUp : TrendingDown}
                   value={variance != null ? `${variance >= 0 ? "+" : ""}${variance.toLocaleString()}` : "—"}
                   label="Variance" iconColor={variance != null && Math.abs(variance) > predicted * 0.15 ? "#DC2626" : "#16A34A"}/>
          <KPICard icon={CheckCircle} value={accuracy != null ? `${accuracy}%` : "—"} label="AI Accuracy" iconColor="#7C3AED"/>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={[{ label: "Attendance", predicted, actual: actual || 0 }]} barCategoryGap="35%">
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false}/>
            <XAxis dataKey="label" tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false}/>
            <YAxis tick={{ fill: "#475569", fontSize: 11 }} axisLine={false} tickLine={false}/>
            <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid #E2E8F0", fontSize: 12 }}/>
            <Legend wrapperStyle={{ fontSize: 12 }}/>
            <Bar dataKey="predicted" name="Predicted" fill="#0284C7" radius={[3, 3, 0, 0]}/>
            <Bar dataKey="actual" name="Actual" fill="#0D9488" radius={[3, 3, 0, 0]}/>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
          <h3 className="text-[15px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Resource Usage</h3>
          {[
            ["Staff Required (AI)", event.staffRequired ?? 0],
            ["Staff Deployed", event.staffUsed ?? 0],
            ["Volunteers Required (AI)", event.volunteersRequired ?? 0],
            ["Volunteers Deployed", event.volunteersUsed ?? 0],
          ].map(([l, v]) => (<div key={String(l)} className="flex justify-between py-2 border-b border-[#F1F5F9] last:border-0 text-sm">
              <span className="text-[#475569]" style={{ fontFamily: INTER }}>{l}</span>
              <span className="font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</span>
            </div>))}
        </div>
        
        <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
          <h3 className="text-[15px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Zone Safety Info</h3>
          <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
             {zones.map(z => (<div key={z.id} className="flex flex-col py-2 border-b border-[#F1F5F9] last:border-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{z.name}</span>
                    <RiskBadge level={z.risk}/>
                  </div>
                  <span className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>Recorded Load: {z.people}/{z.capacity}</span>
                </div>))}
             {zones.length === 0 && <span className="text-sm text-[#94A3B8]">No zones available.</span>}
          </div>
        </div>

        <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
          <h3 className="text-[15px] font-semibold text-[#0F172A] mb-1" style={{ fontFamily: SG }}>Issue Log</h3>
          <p className="text-xs text-[#94A3B8] mb-3" style={{ fontFamily: INTER }}>{closed} of {issues.length} resolved</p>
          <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
            {issues.length === 0
              ? <p className="text-sm text-[#94A3B8]" style={{ fontFamily: INTER }}>No issues were reported during this event.</p>
              : issues.map(i => (<div key={i.id} className="flex items-center justify-between py-2 border-b border-[#F1F5F9] last:border-0">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F172A] truncate" style={{ fontFamily: INTER }}>{i.title || i.type}</div>
                    <div className="text-xs text-[#94A3B8]" style={{ fontFamily: INTER }}>{i.zone || "—"} · {i.priority || "Medium"}</div>
                  </div>
                  <StatusPill status={String(i.status || "Submitted")}/>
                </div>))}
          </div>
        </div>
      </div>
    </div>);
}
function AdminMyEvents() {
    const [events, setEvents] = useState([]);
    const [zones, setZones] = useState([]);
    const [predEv, setPredEv] = useState(null);
    const { tick, refresh, setEventDbId } = useAppData();
    const load = useCallback(() => apiGetEvents()
        .then(r => r && setEvents(r.map(mapEvent).filter(e => e.status !== "Completed")))
        .catch(() => {}), []);
    useEffect(() => { load(); }, [load, tick]);
    const [viewEv, setViewEv] = useState(null);
    const [mapEv, setMapEv] = useState(null);
    // Zones belong to the event whose map is open. Previously this fetched
    // event 1's zones regardless, so the Zone Risk Summary beside the map
    // described a completely different event.
    useEffect(() => {
        if (!mapEv?.dbId) { setZones([]); return; }
        apiGetZones(mapEv.dbId).then(r => r && setZones(r.map(mapZone))).catch(() => {});
    }, [mapEv, tick]);
    // Opening an event here makes it the app-wide selection, so the other
    // pages follow you instead of staying on whatever they loaded first.
    const openEvent = (ev) => { setEventDbId(ev.dbId); setMapEv(ev); };
    if (mapEv) {
        return (<div className="p-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => setMapEv(null)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-[#475569] border border-[#E2E8F0] hover:bg-[#F1F5F9] transition-colors" style={{ fontFamily: INTER }}>
            <ChevronLeft size={16} strokeWidth={1.5}/> Back to Events
          </button>
          <div>
            <h1 className="text-[22px] font-bold text-[#0F172A]" style={{ fontFamily: SG }}>{mapEv.name}</h1>
            <p className="text-sm text-[#475569]" style={{ fontFamily: INTER }}>{mapEv.venue} · {mapEv.city} · {mapEv.date}</p>
          </div>
          <StatusPill status={mapEv.status}/>
        </div>
        <EventLifecycleBar event={mapEv} onChanged={ev => { setMapEv(ev); load(); refresh(); }}/>
        {/* COMPLETED: the report leads, since the live controls no longer apply. */}
        {mapEv.status === "Completed" && <PostEventReport event={mapEv} eventDbId={mapEv.dbId}/>}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <KPICard icon={Users2} value={mapEv.attendancePredicted.toLocaleString()} label="Predicted Attendance" iconColor="#0284C7"/>
          <KPICard icon={Building} value={mapEv.staffRequired} label="Staff Required" iconColor="#7C3AED"/>
          <KPICard icon={Users} value={mapEv.volunteersRequired} label="Volunteers Required" iconColor="#16A34A"/>
        </div>
        <VenueMap eventId={mapEv.id} event={mapEv} showHeatmap/>
        <div className="grid grid-cols-2 gap-4 mt-6">
          <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
            <h3 className="text-[15px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Zone Risk Summary</h3>
            <div className="flex flex-col gap-2">
              {zones.map(z => (<div key={z.id} className="flex items-center justify-between py-2 border-b border-[#F1F5F9] last:border-0">
                  <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{z.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>{z.people}/{z.capacity}</span>
                    <RiskBadge level={z.risk}/>
                  </div>
                </div>))}
            </div>
          </div>
          <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
            <h3 className="text-[15px] font-semibold text-[#0F172A] mb-3" style={{ fontFamily: SG }}>Event Details</h3>
            {[
                ["Type", mapEv.type],
                ["Capacity", mapEv.capacity.toLocaleString()],
                ["Zones", String(mapEv.zones)],
                ["Entry Gates", String(mapEv.entryGates)],
                ["Exit Gates", String(mapEv.exitGates)],
                ["Crowd Density", mapEv.crowdDensity],
                ["Confidence", `${mapEv.confidence}%`],
            ].map(([l, v]) => (<div key={String(l)} className="flex justify-between py-2 border-b border-[#F1F5F9] last:border-0 text-sm">
                <span className="text-[#475569]" style={{ fontFamily: INTER }}>{l}</span>
                <span className="font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</span>
              </div>))}
          </div>
        </div>

        {/* PLANNING: rehearse the plan before committing to it. */}
        {mapEv.status === "Planning" && (<div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5 mt-6" style={{ boxShadow: CARD_SHADOW }}>
          <h3 className="text-[15px] font-semibold text-[#0F172A] mb-1" style={{ fontFamily: SG }}>Staged Staffing Plan</h3>
          <p className="text-xs text-[#94A3B8] mb-4" style={{ fontFamily: INTER }}>
            Nobody is posted to a zone yet. Run the AI prediction to size the requirement, then Start Event to commit people to zones.
          </p>
          <div className="flex flex-col gap-2 mb-4">
            {zones.map(z => (<div key={z.id} className="flex items-center justify-between py-2 border-b border-[#F1F5F9] last:border-0 text-sm" style={{ fontFamily: INTER }}>
                <span className="font-medium text-[#0F172A]">{z.name}</span>
                <div className="flex items-center gap-3">
                  <span className="text-[#475569]">capacity {z.capacity.toLocaleString()}</span>
                  <RiskBadge level={z.risk}/>
                </div>
              </div>))}
            {zones.length === 0 && <p className="text-sm text-[#94A3B8]">No zones defined for this event yet.</p>}
          </div>
          <button onClick={() => setPredEv(mapEv)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#0D9488] text-[#0D9488] hover:bg-[#F0FDF4] transition-colors" style={{ fontFamily: INTER }}>
            <Brain size={13} strokeWidth={1.5}/> Run AI Prediction
          </button>
        </div>)}


        {/* ACTIVE: the live operational picture. */}
        {mapEv.status === "Active" && (<>
          <LiveZoneGauges zones={zones}/>
          <CommittedRoster eventDbId={mapEv.dbId}/>
          <div className="grid grid-cols-2 gap-4 mt-6">
            <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
              <EmergencyPlanningSection />
            </div>
            <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5" style={{ boxShadow: CARD_SHADOW }}>
              <ReportIssueSection />
            </div>
          </div>
        </>)}
      </div>);
    }
    return (<div className="p-8">
      <PageHdr title="My Events" subtitle="Click an event card or use Venue Map to see the live map for that venue"/>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {events.map(ev => (<div key={ev.id} className="bg-white rounded-[14px] border border-[#E2E8F0] p-6 cursor-pointer hover:border-[#0284C7] hover:shadow-md transition-all" style={{ boxShadow: CARD_SHADOW }} onClick={() => openEvent(ev)}>
            <div className="flex items-start gap-2 mb-3">
              <div>
                <div className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{ev.name}</div>
                <div className="flex items-center gap-2 mt-1.5"><IDDisplay id={ev.id}/><StatusPill status={ev.status}/></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mb-4 text-sm" style={{ fontFamily: INTER }}>
              <div className="flex items-center gap-1.5 text-[#475569]"><MapPin size={14} strokeWidth={1.5}/>{ev.city}</div>
              <div className="flex items-center gap-1.5 text-[#475569]"><Calendar size={14} strokeWidth={1.5}/>{ev.date}</div>
              <div className="flex items-center gap-1.5 text-[#475569]"><Building size={14} strokeWidth={1.5}/>{ev.venue}</div>
              <div className="flex items-center gap-1.5 text-[#475569]"><Users2 size={14} strokeWidth={1.5}/>{ev.attendancePredicted.toLocaleString()} predicted</div>
            </div>
            <div className="flex gap-2 pt-3 border-t border-[#E2E8F0]" onClick={e => e.stopPropagation()}>
              <button onClick={() => setPredEv(ev)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#0D9488] text-[#0D9488] hover:bg-[#F0FDF4] transition-colors" style={{ fontFamily: INTER }}>
                <Brain size={13} strokeWidth={1.5}/> Prediction
              </button>
              <button onClick={() => setViewEv(ev)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#E2E8F0] text-[#475569] hover:bg-[#F1F5F9] transition-colors" style={{ fontFamily: INTER }}>
                <Eye size={13} strokeWidth={1.5}/> View Details
              </button>
              <button onClick={() => openEvent(ev)} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#0284C7] text-[#0284C7] hover:bg-[#EFF6FF] transition-colors ml-auto" style={{ fontFamily: INTER }}>
                <Map size={13} strokeWidth={1.5}/> Venue Map
              </button>
            </div>
          </div>))}
      </div>
      {predEv && <AIPredictionModal event={predEv} onClose={() => setPredEv(null)} onUpdated={refresh}/>}
      {viewEv && <ViewEventModal event={viewEv} onClose={() => setViewEv(null)}/>}
    </div>);
}
function AdminVolunteerMgmt() {
    const { eventDbId: EVENT_ID, event, tick, refresh } = useAppData();
    const [tab, setTab] = useState("vol");
    const [vols, setVols] = useState([]);
    const [staff, setStaff] = useState([]);
    const [zones, setZones] = useState([]);
    
    const reload = useCallback(async () => {
        if (EVENT_ID == null) return;
        await Promise.all([
            apiGetVolunteers(EVENT_ID).then(r => r && setVols(r.map(mapVol))).catch(() => {}),
            apiGetStaff(EVENT_ID).then(r => r && setStaff(r.map(mapStaff))).catch(() => {}),
            apiGetZones(EVENT_ID).then(r => r && setZones(r.map(mapZone))).catch(() => {}),
        ]);
    }, [EVENT_ID]);
    
    useEffect(() => { if (EVENT_ID != null) reload(); }, [EVENT_ID, tick, reload]);
    
    return (<div className="p-8">
      <EventScopeBar />
      <PageHdr title="Staff & Volunteers" subtitle="Roster and zone deployments for the active event"/>
      <div className="flex items-center gap-6 mb-6 border-b border-[#E2E8F0]">
        {[["vol", "Volunteer Details"], ["staff", "Staff Details"], ["assign", "Volunteer Assignment"]].map(([id, label]) => (<button key={id} onClick={() => setTab(id)} className="px-4 py-2 rounded-lg text-sm font-medium transition-colors" style={{ background: tab === id ? "#0284C7" : "#F1F5F9", color: tab === id ? "#FFFFFF" : "#475569", fontFamily: "Inter, sans-serif" }}>
            {label}
          </button>))}
      </div>
      {tab === "vol" && (<DataTable columns={[
                { key: "id", label: "ID", render: r => <IDDisplay id={String(r.id)}/> },
                { key: "name", label: "Name" },
                { key: "phone", label: "Phone" },
                { key: "role", label: "Role" },
                { key: "zone", label: "Zone", render: r => r.zone || <span className="text-[#94A3B8] italic" style={{ fontFamily: "Inter, sans-serif" }}>Unassigned</span> },
                { key: "assigned", label: "Assignment", render: r => (<div className="flex flex-col gap-0.5">
                    <StatusPill status={r.assigned ? "Assigned" : "Unassigned"}/>
                    {r.assignedStaffName && <span className="text-[11px] text-[#94A3B8]" style={{ fontFamily: "Inter, sans-serif" }}>reports to {r.assignedStaffName}</span>}
                  </div>) },
                { key: "attendance", label: "Attendance", render: r => (<ToggleSwitch checked={r.attendance === "Present"} onLabel="Present" offLabel="Absent" onColor="#16A34A" offColor="#DC2626" onChange={next => { const a = next ? "Present" : "Absent"; setVols(prev => prev.map(v => v.dbId === r.dbId ? { ...v, attendance: a } : v)); apiUpdateVolunteer(r.dbId, { attendance: a }).then(reload).catch(err => { toast.error(err.message || "Could not update attendance."); reload(); }); toast.success(`${r.name} marked ${a}`); }}/>) },
                { key: "shift", label: "Shift" },
                { key: "status", label: "Status", render: r => (<ToggleSwitch checked={r.status === "Active"} onLabel="Active" offLabel="Absent" onColor="#16A34A" offColor="#DC2626" onChange={next => { const newStatus = next ? "Active" : "Absent"; setVols(prev => prev.map(v => v.dbId === r.dbId ? { ...v, status: newStatus } : v)); apiUpdateVolunteer(r.dbId, { status: newStatus }).then(reload).catch(err => { toast.error(err.message || "Could not update status."); reload(); }); toast.success(`${r.name} marked ${newStatus}`); }}/>) },
            ]} data={vols} searchKey="name" emptyMsg="No volunteers found."/>)}
      {tab === "staff" && (
        <div className="flex flex-col gap-4">
            <div className="flex items-center gap-6 p-4 bg-white rounded-xl border border-[#E2E8F0]" style={{ boxShadow: "0 1px 2px rgba(15, 23, 42, 0.05)" }}>
                <div className="flex flex-col">
                    <span className="text-xs text-[#64748B] uppercase tracking-wider font-semibold mb-1" style={{ fontFamily: "Inter, sans-serif" }}>AI Required</span>
                    <span className="text-xl font-bold text-[#0F172A]" style={{ fontFamily: "Space Grotesk, sans-serif" }}>{event?.staffRequired || 0}</span>
                </div>
                <div className="w-px h-10 bg-[#E2E8F0]"></div>
                <div className="flex flex-col">
                    <span className="text-xs text-[#64748B] uppercase tracking-wider font-semibold mb-1" style={{ fontFamily: "Inter, sans-serif" }}>Assigned</span>
                    <span className="text-xl font-bold text-[#16A34A]" style={{ fontFamily: "Space Grotesk, sans-serif" }}>{staff.length}</span>
                </div>
                <div className="w-px h-10 bg-[#E2E8F0]"></div>
                <div className="flex flex-col">
                    <span className="text-xs text-[#64748B] uppercase tracking-wider font-semibold mb-1" style={{ fontFamily: "Inter, sans-serif" }}>Shortage</span>
                    <span className="text-xl font-bold text-[#DC2626]" style={{ fontFamily: "Space Grotesk, sans-serif" }}>{Math.max(0, (event?.staffRequired || 0) - staff.length)}</span>
                </div>
            </div>
            {event?.status === "Completed" ? (
                <div className="bg-[#F8FAFC] rounded-[14px] border border-[#E2E8F0] p-8 text-center mt-4">
                    <div className="text-lg font-semibold text-[#0F172A] mb-2" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Event Completed</div>
                    <div className="text-[#475569] mb-6 max-w-xl mx-auto" style={{ fontFamily: "Inter, sans-serif" }}>
                        Staff assigned to this event have been released back into the global available pool for future events. The historical record of deployed staff is preserved below.
                    </div>
                    {event?.staffHistory ? (
                        <div className="text-left bg-white p-4 rounded-lg border border-[#E2E8F0] text-sm text-[#475569] shadow-sm max-w-2xl mx-auto leading-relaxed" style={{ fontFamily: "Inter, sans-serif" }}>
                            <div className="font-semibold text-[#0F172A] mb-2 border-b border-[#F1F5F9] pb-2 uppercase tracking-wide text-xs">Historical Deployment Record</div>
                            {event.staffHistory}
                        </div>
                    ) : (
                        <div className="text-sm text-[#94A3B8] italic">No historical staff data available.</div>
                    )}
                </div>
            ) : (
                <DataTable columns={[
                    { key: "id", label: "ID", render: r => <IDDisplay id={String(r.id)}/> },
                    { key: "name", label: "Name" },
                    { key: "email", label: "Email", render: r => r.email || "—" },
                    { key: "dept", label: "Department" },
                    { key: "role", label: "Role" },
                    { key: "zone", label: "Zone", render: r => r.zone || <span className="text-[#94A3B8] italic" style={{ fontFamily: "Inter, sans-serif" }}>Unassigned</span> },
                    { key: "status", label: "Status", render: r => (<ToggleSwitch checked={r.status === "On Duty"} onLabel="On Duty" offLabel="Absent" onColor="#0284C7" offColor="#DC2626" onChange={next => { const newStatus = next ? "On Duty" : "Absent"; setStaff(prev => prev.map(s => s.dbId === r.dbId ? { ...s, status: newStatus } : s)); apiUpdateStaff(r.dbId, { status: newStatus }).then(reload).catch(err => { toast.error(err.message || "Could not update status."); reload(); }); toast.success(`${r.name} marked ${newStatus}`); }}/>) },
                ]} data={staff} searchKey="name" emptyMsg="No staff records found."/>
            )}
        </div>)}
      {tab === "assign" && (<div className="grid grid-cols-2 gap-6">
          <VolunteerAssignPanel volunteers={vols} staff={staff} zones={zones} eventId={EVENT_ID} onAssigned={refresh}/>
          <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
            <h3 className="text-[17px] font-semibold text-[#0F172A] mb-4" style={{ fontFamily: SG }}>Zone Mapping</h3>
            {/* The per-zone "Staff: n" figure was removed from this panel as
                requested — it duplicated the Staff Details tab and told an
                organiser nothing they act on here. Volunteer counts stay,
                because this panel exists to place volunteers, and they are now
                real counts from the backend rather than a hardcoded 0. */}
            {zones.map(z => (<div key={z.id} className="flex items-center justify-between py-3 border-b border-[#F1F5F9] last:border-0">
                <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{z.name}</span>
                <div className="flex items-center gap-4 text-xs text-[#475569]" style={{ fontFamily: INTER }}>
                  <span>Vol: <strong>{z.volunteers}</strong></span>
                  <RiskBadge level={z.risk}/>
                </div>
              </div>))}
            {zones.length === 0 && <p className="text-sm text-[#94A3B8]" style={{ fontFamily: INTER }}>No zones defined for this event.</p>}
          </div>
        </div>)}
    </div>);
}
function AdminDocs() {
    const [docs, setDocs] = useState([]);
    const { eventDbId, tick } = useAppData();
    const load = useCallback(() => (eventDbId == null ? Promise.resolve() : apiGetDocuments(eventDbId)
        .then(r => r && setDocs(r.map(mapDoc)))
        .catch(() => {})), [eventDbId]);
    useEffect(() => { load(); }, [load, tick]);
    const [showForm, setShowForm] = useState(false);
    // Tracked by database id, not the display DOC-nnn string, because every
    // write endpoint is keyed on documents.id.
    const [editDbId, setEditDbId] = useState(null);
    const [form, setForm] = useState({});
    const [saving, setSaving] = useState(false);
    const set = (k) => (v) => setForm(p => ({ ...p, [k]: v }));
    const closeForm = () => { setShowForm(false); setEditDbId(null); setForm({}); };
    const handleSave = async () => {
        if (!(form.title || "").trim()) { toast.error("Title is required."); return; }
        const payload = {
            title: form.title.trim(),
            category: form.category || "Other",
            version: form.version || "1.0",
            description: form.desc || "",
        };
        setSaving(true);
        try {
            if (editDbId != null) {
                await apiUpdateDocument(editDbId, payload);
                toast.success("Document updated!");
            } else {
                // No local fallback row on failure any more: inventing a row the
                // server rejected is exactly how the table drifted out of sync.
                await apiCreateDocument(eventDbId, payload);
                toast.success("Document created!");
            }
            closeForm();
            await load();
        } catch (err) {
            toast.error(err?.message || "Could not save the document.");
        } finally {
            setSaving(false);
        }
    };
    const handleToggle = async (doc) => {
        try {
            await apiToggleDocumentStatus(doc.dbId);
            await load();
            toast.success(doc.status === "Published" ? "Document unpublished" : "Document published!");
        } catch (err) {
            toast.error(err?.message || "Could not change the document status.");
        }
    };
    const handleDelete = async (doc) => {
        try {
            await apiDeleteDocument(doc.dbId);
            await load();
            toast.success("Document deleted.");
        } catch (err) {
            toast.error(err?.message || "Could not delete the document.");
        }
    };
    return (<div className="p-8">
      <EventScopeBar />
      <PageHdr title="Documentation" subtitle="Create and manage documents for admins and staff" action={<PrimaryBtn onClick={() => { setForm({}); setEditDbId(null); setShowForm(true); }}><Plus size={18} strokeWidth={1.5}/> New Document</PrimaryBtn>}/>
      <DataTable columns={[
            { key: "id", label: "ID", render: r => <IDDisplay id={String(r.id)}/> },
            { key: "title", label: "Title" },
            { key: "category", label: "Category" },
            { key: "version", label: "Version" },
            { key: "uploadDate", label: "Upload Date" },
            { key: "status", label: "Status", render: r => <StatusPill status={String(r.status)}/> },
            {
                key: "actions", label: "",
                render: r => (<div className="flex gap-1.5">
                <button onClick={e => { e.stopPropagation(); const d = r; setEditDbId(d.dbId); setForm({ title: d.title, category: d.category, version: d.version, desc: d.desc }); setShowForm(true); }} className="p-1.5 rounded hover:bg-[#EFF6FF] text-[#0284C7] transition-colors"><Edit2 size={14} strokeWidth={1.5}/></button>
                <button onClick={e => { e.stopPropagation(); handleToggle(r); }} className="p-1.5 rounded hover:bg-[#F0FDF4] text-[#16A34A] transition-colors"><CheckCircle size={14} strokeWidth={1.5}/></button>
                <button onClick={e => { e.stopPropagation(); handleDelete(r); }} className="p-1.5 rounded hover:bg-[#FEF2F2] text-[#DC2626] transition-colors"><Trash2 size={14} strokeWidth={1.5}/></button>
              </div>),
            },
        ]} data={docs} searchKey="title" emptyMsg="No documents yet — create your first document."/>
      {showForm && (<Modal title={editDbId != null ? "Edit Document" : "Create Document"} onClose={closeForm}>
          <div className="flex flex-col gap-4">
            <FInput label="Title" placeholder="Document title" value={form.title || ""} onChange={set("title")}/>
            <FSelect label="Category" value={form.category || ""} onChange={set("category")} options={["Event Guidelines", "Emergency SOPs", "Volunteer Guidelines", "Staff Instructions", "Venue Instructions", "Government Compliance Documents", "Event Checklists"]}/>
            <FInput label="Version" placeholder="e.g. 1.0" value={form.version || ""} onChange={set("version")}/>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>Description</label>
              <textarea value={form.desc || ""} onChange={e => set("desc")(e.target.value)} placeholder="Brief description…" rows={3} className="w-full px-3 py-2.5 bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none resize-none" style={{ border: "1px solid #E2E8F0", borderRadius: "8px", fontFamily: INTER }}/>
            </div>
            <div className="border-2 border-dashed border-[#E2E8F0] rounded-lg p-4 text-center cursor-pointer hover:border-[#0284C7] transition-colors" onClick={() => toast.success("File upload dialog opened")}>
              <Upload size={18} strokeWidth={1.5} className="mx-auto text-[#94A3B8] mb-1"/>
              <span className="text-xs text-[#94A3B8]" style={{ fontFamily: INTER }}>Upload document file</span>
            </div>
          </div>
          <div className="flex gap-3 mt-5 pt-4 border-t border-[#E2E8F0]">
            <GhostBtn onClick={closeForm}>Cancel</GhostBtn>
            <PrimaryBtn onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save"}</PrimaryBtn>
          </div>
        </Modal>)}
    </div>);
}

// ─── Admin: Global Staff Management ───────────────────────────────────────────

function AdminDashboard({ session, view }) {
    if (view === "home")
        return <AdminHome session={session}/>;
    if (view === "events")
        return <AdminMyEvents />;
    if (view === "volunteer-mgmt")
        return <AdminVolunteerMgmt />;
    if (view === "reports")
        return <ReportsPage />;
    if (view === "docs")
        return <AdminDocs />;
    return <AdminHome session={session}/>;
}
// ─── Shared: Emergency Planning ───────────────────────────────────────────────
function EmergencyPlanningSection() {
    const [active, setActive] = useState("fire");
    // Was useState(EMRG_SCENARIOS) — that constant does not exist anywhere in
    // this file, so rendering this section threw a ReferenceError. Starting
    // empty means the scenarios shown are whatever emergency_scenarios actually
    // holds, with the '—' placeholder below covering the empty case.
    const [scenarios, setScenarios] = useState([]);
    const [events, setEvents] = useState([]);
    const { eventDbId, tick } = useAppData();
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetEmergencyScenarios(eventDbId).then(r => {
            if (r && r.length > 0) setScenarios(r.map(s => ({
                id: s.scenarioId || s.id, label: s.label, color: s.color,
                risk: s.riskLevel || 'HIGH', instructions: s.instructions,
                safeRoutes: s.safeRoutes, gates: s.gates,
                icon: { Fire: Flame, Stampede: AlertOctagon, 'Bullet Threat': Crosshair, 'Medical Emergency': Heart, 'Weather Emergency': Wind }[s.label] || AlertOctagon,
            })));
        }).catch(() => {});
        apiGetEvents().then(r => r && setEvents(r.map(mapEvent))).catch(() => {});
    }, []);
    const sc = scenarios.find(s => s.id === active) || scenarios[0] || { label: '—', icon: AlertOctagon, color: '#DC2626', risk: 'HIGH', instructions: '', safeRoutes: '', gates: '' };
    return (<div className="flex flex-col gap-4">
      <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Emergency Evacuation Plan</h3>
      <div className="flex gap-2 flex-wrap">
        {scenarios.map(s => {
            const Icon = s.icon;
            const isActive = active === s.id;
            return (<button key={s.id} onClick={() => setActive(s.id)} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all border" style={{ background: isActive ? s.color : "#F1F5F9", color: isActive ? "#FFFFFF" : "#475569", borderColor: isActive ? s.color : "#E2E8F0", fontFamily: INTER }}>
              <Icon size={15} strokeWidth={1.5}/>{s.label}
            </button>);
        })}
      </div>
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6">
        <div className="flex items-center gap-3 mb-5">
          {(() => {
            const Icon = sc.icon;
            return (<div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${sc.color}1A` }}>
              <Icon size={20} strokeWidth={1.5} style={{ color: sc.color }}/>
            </div>);
        })()}
          <div>
            <h4 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{sc.label} Emergency Plan</h4>
            <RiskBadge level={sc.risk}/>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div>
            <div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1.5" style={{ fontFamily: INTER }}>Instructions</div>
            <p className="text-sm text-[#0F172A] leading-relaxed" style={{ fontFamily: INTER }}>{sc.instructions}</p>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1.5" style={{ fontFamily: INTER }}>Safe Routes</div>
            <p className="text-sm text-[#0284C7]" style={{ fontFamily: INTER }}>{sc.safeRoutes}</p>
          </div>
          <div>
            <div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1.5" style={{ fontFamily: INTER }}>Gate Status</div>
            <p className="text-sm text-[#0F172A]" style={{ fontFamily: INTER }}>{sc.gates}</p>
          </div>
        </div>
      </div>
      <VenueMap event={events[0] || { lat: 10.8584, lng: 76.9822, name: 'Event' }} />
    </div>);
}
// ─── Shared: Emergency Services ───────────────────────────────────────────────
function EmergencyServicesSection() {
    const svcs = [
        { label: "Call Ambulance", icon: Ambulance, color: "#DC2626", number: "108" },
        { label: "Call Police", icon: Shield, color: "#0284C7", number: "100" },
        { label: "Call Fire & Rescue", icon: Flame, color: "#D97706", number: "101" },
        { label: "Call Medical Team", icon: Heart, color: "#7C3AED", number: "+91 98001 12345" },
        { label: "Contact Event Control Room", icon: Radio, color: "#0D9488", number: "+91 98001 99999" },
    ];
    return (<div className="flex flex-col gap-4">
      <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Emergency Services</h3>
      <div className="flex flex-col gap-3">
        {svcs.map(s => (<button key={s.label} onClick={() => toast.success(`Calling ${s.label} (${s.number})…`)} className="flex items-center gap-4 p-4 bg-white rounded-xl border border-[#E2E8F0] text-left hover:bg-[#F8FAFC] transition-colors group" style={{ boxShadow: "0 1px 2px rgba(15,23,42,0.06)" }}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${s.color}1A` }}>
              {(() => { const Icon = s.icon; return <Icon size={22} strokeWidth={1.5} style={{ color: s.color }}/>; })()}
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{s.label}</div>
              <div className="text-xs text-[#94A3B8] mt-0.5" style={{ fontFamily: MONO }}>{s.number}</div>
            </div>
            <PhoneCall size={18} strokeWidth={1.5} className="text-[#94A3B8] group-hover:text-[#0284C7] transition-colors"/>
          </button>))}
      </div>
    </div>);
}
// ─── Shared: Acknowledgements ─────────────────────────────────────────────────
function AcknowledgementsSection({ isStaff = false }) {
    const [acks, setAcks] = useState([]);
    const { eventDbId, tick } = useAppData();
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetAcknowledgements(eventDbId).then(r => r && setAcks(r.map(mapAck))).catch(() => {});
    }, [eventDbId, tick]);
    return (<div className="flex flex-col gap-4">
      <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Admin Acknowledgements</h3>
      {acks.map(ack => {
            const pending = ack.status === "Pending";
            return (<div key={ack.id} className="bg-white rounded-xl p-4 border border-[#E2E8F0]" style={{ borderLeftWidth: 4, borderLeftColor: pending ? "#0284C7" : "#16A34A", boxShadow: "0 1px 2px rgba(15,23,42,0.06)" }}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <span className="text-xs font-semibold text-[#475569] uppercase tracking-wide" style={{ fontFamily: INTER }}>{ack.type}</span>
                <p className={`text-sm mt-1 leading-relaxed ${pending ? "text-[#0F172A]" : "text-[#94A3B8]"}`} style={{ fontFamily: INTER }}>{ack.message}</p>
              </div>
              {!pending && <CheckCircle size={18} strokeWidth={1.5} className="text-[#16A34A] shrink-0 mt-1"/>}
            </div>
            <div className="flex items-center justify-between mt-3">
              <div className="text-xs text-[#94A3B8]" style={{ fontFamily: INTER }}>
                {ack.sender} · <span style={{ fontFamily: MONO }}>{ack.time}</span>
              </div>
              {pending && (<div className="flex gap-2">
                  <button onClick={() => { const dbId = ack.dbId || ack.id; apiAcknowledge(dbId).catch(() => {}); setAcks(prev => prev.map(a => a.id === ack.id ? { ...a, status: "Acknowledged" } : a)); toast.success("Message acknowledged!"); }} className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[#0284C7] text-[#0284C7] hover:bg-[#EFF6FF] transition-colors" style={{ fontFamily: INTER }}>
                    Acknowledge
                  </button>
                  <button onClick={() => { const dbId = ack.dbId || ack.id; apiConfirmAcknowledgement(dbId).catch(() => {}); setAcks(prev => prev.map(a => a.id === ack.id ? { ...a, status: "Confirmed" } : a)); toast.success("Confirmed received!"); }} className="px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-colors" style={{ background: "#16A34A", fontFamily: INTER }}>
                    Confirm Received
                  </button>
                </div>)}
            </div>
          </div>);
        })}
    </div>);
}
// ─── Shared: Report Issue ─────────────────────────────────────────────────────
function ReportIssueSection({ isStaff = false }) {
    const types = ["Medical Emergency", "Fire", "Crowd Congestion", "Security Issue", "Equipment Failure", "Suspicious Activity", ...(isStaff ? ["Infrastructure Damage"] : []), "Other"];
    const [form, setForm] = useState({});
    const [errs, setErrs] = useState({});
    const [done, setDone] = useState(false);
    const [zones, setZones] = useState([]);
    const { eventDbId, tick, refresh } = useAppData();
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetZones(eventDbId).then(r => r && setZones(r.map(mapZone))).catch(() => {});
    }, [eventDbId, tick]);
    const set = (k) => (v) => { setForm(p => ({ ...p, [k]: v })); setErrs(p => ({ ...p, [k]: "" })); };
    const handleSubmit = () => {
        const e = {};
        if (!form.type)
            e.type = "Issue type is required";
        if (!form.title)
            e.title = "Title is required";
        if (!form.desc)
            e.desc = "Description is required";
        if (Object.keys(e).length) {
            setErrs(e);
            return;
        }
        apiCreateIssue(eventDbId, { type: form.type, priority: form.priority || 'Medium', title: form.title, zone: form.zone, description: form.desc }).then(refresh).catch(() => {});
        setDone(true);
        toast.success("Issue reported! Status: Submitted");
    };
    if (done)
        return (<div className="flex flex-col items-center justify-center py-12 text-center">
      <CheckCircle size={44} strokeWidth={1.5} className="text-[#16A34A] mb-4"/>
      <div className="text-lg font-semibold text-[#0F172A] mb-1" style={{ fontFamily: SG }}>Issue Reported</div>
      <div className="text-sm text-[#475569] mb-3" style={{ fontFamily: INTER }}>Your report has been submitted to the control room.</div>
      <StatusPill status="Submitted"/>
      <button onClick={() => { setDone(false); setForm({}); }} className="mt-6 px-4 py-2 rounded-lg text-sm font-medium border border-[#0284C7] text-[#0284C7] hover:bg-[#EFF6FF] transition-colors" style={{ fontFamily: INTER }}>
        Report Another Issue
      </button>
    </div>);
    return (<div className="flex flex-col gap-4">
      <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Report an Issue</h3>
      <div className="grid grid-cols-2 gap-4">
        <FSelect label="Issue Type" value={form.type || ""} onChange={set("type")} options={types} error={errs.type}/>
        <FSelect label="Priority" value={form.priority || ""} onChange={set("priority")} options={["Low", "Medium", "High", "Critical"]}/>
        <div className="col-span-2"><FInput label="Issue Title" placeholder="Brief title of the issue" value={form.title || ""} onChange={set("title")} error={errs.title}/></div>
        <FSelect label="Zone" value={form.zone || ""} onChange={set("zone")} options={zones.map(z => z.name)}/>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>Optional Image</label>
          <button onClick={() => toast.success("Image upload dialog opened")} className="h-[46px] border border-dashed border-[#E2E8F0] rounded-lg text-xs text-[#94A3B8] flex items-center justify-center gap-2 hover:border-[#0284C7] hover:text-[#0284C7] transition-colors" style={{ fontFamily: INTER }}>
            <Image size={14} strokeWidth={1.5}/> Attach image
          </button>
        </div>
        <div className="col-span-2 flex flex-col gap-1.5">
          <label className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>Description</label>
          <textarea value={form.desc || ""} onChange={e => set("desc")(e.target.value)} placeholder="Describe the issue in detail" rows={4} className="w-full px-3 py-2.5 bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] outline-none resize-none" style={{ border: `1px solid ${errs.desc ? "#DC2626" : "#E2E8F0"}`, borderRadius: "8px", fontFamily: INTER }}/>
          {errs.desc && <span className="text-xs text-[#DC2626]">{errs.desc}</span>}
        </div>
      </div>
      <div className="flex gap-3 pt-2">
        <GhostBtn onClick={() => setForm({})}>Cancel</GhostBtn>
        <PrimaryBtn onClick={handleSubmit} full><Send size={16} strokeWidth={1.5}/> Submit Report</PrimaryBtn>
      </div>
    </div>);
}
// ─── Shared: Zone Overview ────────────────────────────────────────────────────
function ZoneOverviewSection() {
    const [zones, setZones] = useState([]);
    const { eventDbId, tick } = useAppData();
    useEffect(() => {
        if (eventDbId == null) return;
        apiGetZones(eventDbId).then(r => r && setZones(r.map(mapZone))).catch(() => {});
    }, [eventDbId, tick]);
    const z = zones[0] || { name: '—', capacity: 0, people: 0, risk: 'LOW', staff: 0, volunteers: 0 };
    return (<div className="flex flex-col gap-4">
      <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Zone Overview</h3>
      <div className="grid grid-cols-2 gap-3">
        {[
            { label: "Assigned Zone", val: z.name, textClass: "text-[#0284C7]" },
            { label: "Current People", val: `${z.people}/${z.capacity}`, textClass: "" },
            { label: "Staff Count", val: String(z.staff), textClass: "" },
            { label: "Volunteer Count", val: String(z.volunteers), textClass: "" },
        ].map(({ label, val, textClass }) => (<div key={label} className="bg-white rounded-xl border border-[#E2E8F0] p-4">
            <div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1" style={{ fontFamily: INTER }}>{label}</div>
            <div className={`text-2xl font-bold ${textClass || "text-[#0F172A]"}`} style={{ fontFamily: SG }}>{val}</div>
          </div>))}
        <div className="col-span-2 bg-white rounded-xl border border-[#E2E8F0] p-4 grid grid-cols-3 gap-4">
          <div><div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1.5" style={{ fontFamily: INTER }}>Current Risk</div><RiskBadge level={z.risk}/></div>
          <div><div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1.5" style={{ fontFamily: INTER }}>Active Emergency</div><span className="text-sm text-[#94A3B8]" style={{ fontFamily: INTER }}>None</span></div>
          <div><div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1.5" style={{ fontFamily: INTER }}>Exit Gate</div><span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>Gate G3 (East)</span></div>
        </div>
      </div>
    </div>);
}
// ─── Shared: Event Dashboard (Vol + Staff) ────────────────────────────────────
function EventDashboard({ session, isStaff = false }) {
    const [section, setSection] = useState("overview");
    const [events, setEvents] = useState([]);
    const [staffList, setStaffList] = useState([]);
    const [volList, setVolList] = useState([]);
    const [zones, setZones] = useState([]);
    const { eventDbId, tick, event: scopedEvent } = useAppData();
    useEffect(() => {
        apiGetEvents().then(r => r && setEvents(r.map(mapEvent))).catch(() => {});
        if (eventDbId == null) return;
        apiGetStaff(eventDbId).then(r => r && setStaffList(r.map(mapStaff))).catch(() => {});
        apiGetVolunteers(eventDbId).then(r => r && setVolList(r.map(mapVol))).catch(() => {});
        apiGetZones(eventDbId).then(r => r && setZones(r.map(mapZone))).catch(() => {});
    }, [eventDbId, tick]);
    const ev = scopedEvent || events[0] || { name: '—', type: '—', venue: '—', city: '—', date: '—', status: 'Planning', capacity: 0, zones: 0, entryGates: 0, exitGates: 0, crowdDensity: 'Unknown', confidence: 0, attendancePredicted: 0 };
    const myStaff = staffList[0] || { zone: '—', role: '—', dept: '—', shift: '—' };
    const myVol = volList[0] || { zone: '—', role: '—', shift: '—' };
    // Lifecycle-aware tabs. Read-only for volunteers and staff — there is no
    // Start/End control here, only the sections that make sense right now.
    const evStatus = (ev.status || "Planning").trim();
    const sections = [
        { id: "overview", label: "Event Overview" },
        { id: "zone", label: "Zone Allocation" },
        { id: "venue", label: "Venue Layout" },
        { id: "emergency", label: "Emergency Planning" },
        { id: "services", label: "Emergency Services" },
        { id: "acks", label: "Acknowledgements" },
        // You cannot report a live incident for an event that has not started
        // or has already closed.
        ...(evStatus === "Active" ? [{ id: "report", label: "Report Issue" }] : []),
        { id: "zone-overview", label: "Zone Overview" },
        ...(evStatus === "Completed" ? [{ id: "summary", label: "Event Report" }] : []),
    ];
    // If the visible tab disappeared on a status change, fall back rather than
    // rendering an empty panel.
    const activeSection = sections.some(x => x.id === section) ? section : "overview";
    const banner = evStatus === "Active"
        ? { bg: "#F0FDF4", border: "#BBF7D0", text: "This event is LIVE — report anything you see straight away." }
        : evStatus === "Completed"
            ? { bg: "#F1F5F9", border: "#E2E8F0", text: "This event has finished. See Event Report for the outcome." }
            : { bg: "#EFF6FF", border: "#BFDBFE", text: "This event has not started yet. Your zone may still change." };
    return (<div className="p-8">
      <PageHdr title={ev.name} subtitle={`${ev.venue} · ${ev.city} · ${ev.date}`}/>
      <div className="flex items-center gap-3 mb-6 px-4 py-3 rounded-xl" style={{ background: banner.bg, border: `1px solid ${banner.border}` }}>
        <StatusPill status={evStatus}/>
        <span className="text-sm text-[#0F172A]" style={{ fontFamily: INTER }}>{banner.text}</span>
      </div>
      <div className="flex gap-2 mb-6 flex-wrap">
        {sections.map(s => (<button key={s.id} onClick={() => setSection(s.id)} className="px-3 py-2 rounded-lg text-xs font-medium transition-colors" style={{ background: activeSection === s.id ? "#0284C7" : "#F1F5F9", color: activeSection === s.id ? "#FFFFFF" : "#475569", fontFamily: INTER }}>
            {s.label}
          </button>))}
      </div>
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
        {activeSection === "overview" && (<div className="grid grid-cols-2 gap-3">
            {[
                ["Event Name", ev.name],
                ["Event Type", ev.type],
                ["Venue", ev.venue],
                ["Date", ev.date],
                ["Time", "08:00 – 22:00"],
                ["Assigned Zone", isStaff ? myStaff.zone : myVol.zone],
                [isStaff ? "Staff Role" : "Volunteer Role", isStaff ? myStaff.role : myVol.role],
                ["Shift Timing", isStaff ? "08:00–16:00" : myVol.shift],
                ...(isStaff ? [["Department", myStaff.dept]] : []),
            ].map(([l, v]) => (<div key={String(l)} className="flex flex-col gap-0.5 p-3 bg-[#F8FAFC] rounded-xl">
                <span className="text-xs font-semibold text-[#475569] uppercase tracking-wide" style={{ fontFamily: INTER }}>{l}</span>
                <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</span>
              </div>))}
          </div>)}
        {activeSection === "zone" && (<div className="flex flex-col gap-3">
            <h3 className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>Zone Allocation</h3>
            {zones.map(z => (<div key={z.id} className="flex items-center justify-between p-4 rounded-xl border transition-all" style={{ borderColor: z.id === "A" ? "#0284C7" : "#E2E8F0", background: z.id === "A" ? "#E0F2FE" : "#FFFFFF" }}>
                <div>
                  <div className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>
                    {z.name} {z.id === "A" && <span className="text-xs text-[#0284C7]">(Your Zone)</span>}
                  </div>
                  <div className="text-xs text-[#475569] mt-0.5" style={{ fontFamily: INTER }}>Capacity: {z.capacity} · People: {z.people}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>{z.volunteers} vol · {z.staff} staff</span>
                  <RiskBadge level={z.risk}/>
                </div>
              </div>))}
          </div>)}
        {activeSection === "venue" && <VenueMap event={ev} highlightZone="A"/>}
        {activeSection === "emergency" && <EmergencyPlanningSection />}
        {activeSection === "services" && <EmergencyServicesSection />}
        {activeSection === "acks" && <AcknowledgementsSection isStaff={isStaff}/>}
        {activeSection === "report" && <ReportIssueSection isStaff={isStaff}/>}
        {activeSection === "zone-overview" && <ZoneOverviewSection />}
        {activeSection === "summary" && <PostEventReport event={ev} eventDbId={eventDbId}/>}
      </div>
    </div>);
}
// ─── Volunteer Dashboard ──────────────────────────────────────────────────────

function VolHome({ session, volunteer, eventData }) {
    if (!volunteer) return <div className="p-8">Loading...</div>;
    const ev = eventData || { name: '—', type: '—', venue: '—', city: '—', date: '—', startTime: "08:00", endTime: "16:00" };
    const displayName = volunteer ? `Volunteer ${parseInt(volunteer.id.replace('VOL-', ''), 10)}` : "Volunteer";
    return (<div className="p-8">
      <PageHdr title={`Welcome, ${displayName}`} subtitle="Your temporary event assignment"/>
      <div className="grid grid-cols-2 gap-3 mb-6">
        {[
            ["Event", ev.name], ["Type", ev.type], ["Venue", ev.venue], ["City", ev.city], ["Date", ev.date], 
            ["Assigned Zone", volunteer.zone || "Unassigned"], 
            ["My Role", volunteer.role || "Volunteer"], 
            ["Shift", volunteer.shift || `${ev.startTime}–${ev.endTime}`]
        ].map(([l, v]) => (<div key={String(l)} className="bg-white rounded-xl border border-[#E2E8F0] p-4">
            <div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1" style={{ fontFamily: INTER }}>{l}</div>
            <div className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</div>
          </div>))}
      </div>
      <div className="flex items-center gap-2 mb-5" style={{ fontFamily: INTER }}>
        <span className="text-sm text-[#475569]">Assignment Status:</span>
        <StatusPill status={volunteer.status || "Active"}/>
      </div>
      <VenueMap event={ev} highlightZone={volunteer.zone}/>
    </div>);
}

function VolMyEvents({ volunteer, eventData, setView }) {
    if (!eventData) return <div className="p-8">Loading...</div>;
    const ev = eventData;
    return (<div className="p-8">
      <PageHdr title="My Active Assignment" subtitle="The event you are temporarily assigned to"/>
      <div className="grid gap-4">
          <div key={ev.id} className="bg-white rounded-[14px] border border-[#E2E8F0] p-6" style={{ boxShadow: CARD_SHADOW }}>
            <div className="flex items-start gap-2 mb-3">
              <div>
                <div className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{ev.name}</div>
                <div className="flex items-center gap-2 mt-1.5"><IDDisplay id={ev.id}/><StatusPill status={ev.status}/></div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mb-4 text-sm" style={{ fontFamily: INTER }}>
              <div className="flex items-center gap-1.5 text-[#475569]"><MapPin size={14} strokeWidth={1.5}/>{ev.city}</div>
              <div className="flex items-center gap-1.5 text-[#475569]"><Calendar size={14} strokeWidth={1.5}/>{ev.date}</div>
              <div className="flex items-center gap-1.5 text-[#475569]"><Building size={14} strokeWidth={1.5}/>{ev.venue}</div>
              <div className="flex items-center gap-1.5 text-[#475569]"><Flag size={14} strokeWidth={1.5}/>Zone {volunteer.zone || "Unassigned"} assigned</div>
            </div>
            <PrimaryBtn onClick={() => setView("event-dashboard")} sm><Eye size={14} strokeWidth={1.5}/> View Event</PrimaryBtn>
          </div>
      </div>
    </div>);
}

function VolunteerDashboard({ session, view, setView }) {
    const [sessionDeviceId, setSessionDeviceId] = useState(localStorage.getItem('volunteerSessionDeviceId'));
    const [volunteer, setVolunteer] = useState(null);
    const [eventData, setEventData] = useState(null);
    const [loading, setLoading] = useState(true);
    const { setEventDbId } = useAppData();

    const [joinModalOpen, setJoinModalOpen] = useState(!sessionDeviceId);
    const [joinEventId, setJoinEventId] = useState("");
    const [joinError, setJoinError] = useState(null);

    useEffect(() => {
        if (!sessionDeviceId) {
            setJoinModalOpen(true);
            setLoading(false);
            return;
        }

        apiGetMyVolunteer(sessionDeviceId)
            .then(vol => {
                const mappedVol = mapVol(vol);
                setVolunteer(mappedVol);
                localStorage.setItem("volunteer_temp_id", mappedVol.id);
                setEventDbId(mappedVol.eventId);
                return apiGetEvent(mappedVol.eventId);
            })
            .then(ev => {
                setEventData(mapEvent(ev));
                setLoading(false);
                setJoinModalOpen(false);
            })
            .catch(err => {
                console.error("Session expired or invalid", err);
                localStorage.removeItem('volunteerSessionDeviceId');
                localStorage.removeItem("volunteer_temp_id");
                setSessionDeviceId(null);
                setJoinModalOpen(true);
                setLoading(false);
            });
    }, [sessionDeviceId, setEventDbId]);

    const handleJoin = async () => {
        if (!joinEventId.trim()) return;
        try {
            const resp = await apiJoinEvent(joinEventId.trim());
            const sid = resp.sessionDeviceId;
            if (sid) {
                localStorage.setItem('volunteerSessionDeviceId', sid);
                setSessionDeviceId(sid);
                setJoinError(null);
            } else {
                setJoinError("Failed to acquire session.");
            }
        } catch (e) {
            setJoinError(e.response?.data?.message || "Invalid Event ID or event is full.");
        }
    };

    const joinModal = joinModalOpen && (
        <Modal title="Join Event" onClose={() => { removeToken(); window.location.reload(); }}>
            <div className="p-2">
                <div className="mb-4 text-sm text-[#475569]" style={{ fontFamily: INTER }}>
                    Welcome! Please enter the Event ID provided by your organizer to join the active event.
                </div>
                <FInput label="Event ID (e.g., EVT-001)" value={joinEventId} onChange={setJoinEventId} placeholder="EVT-001"/>
                {joinError && <div className="text-red-600 text-sm mt-2">{joinError}</div>}
                <div className="mt-6">
                    <PrimaryBtn full onClick={handleJoin}>Join Event</PrimaryBtn>
                </div>
            </div>
        </Modal>
    );

    if (loading) return <div className="p-8">Loading assignment...</div>;
    
    if (joinModalOpen) return <div className="p-8">{joinModal}</div>;

    if (view === "home")
        return <VolHome session={session} volunteer={volunteer} eventData={eventData} />;
    if (view === "my-events")
        return <VolMyEvents volunteer={volunteer} eventData={eventData} setView={setView}/>;
    if (view === "event-dashboard")
        return <EventDashboard session={session} isStaff={false}/>;
    return <VolHome session={session} volunteer={volunteer} eventData={eventData} />;
}
function StaffHome({ session, setView }) {
    const [myProfile, setMyProfile] = useState(null);
    const [myEvent, setMyEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const { tick } = useAppData();

    useEffect(() => {
        let mounted = true;
        apiGetMyStaffProfile()
            .then(profile => {
                if (!mounted) return;
                if (profile) {
                    const mappedProfile = mapStaff(profile);
                    setMyProfile(mappedProfile);
                    if (mappedProfile.eventId) {
                        return apiGetEvent(mappedProfile.eventId);
                    }
                }
                return null;
            })
            .then(eventData => {
                if (!mounted) return;
                if (eventData) {
                    setMyEvent(mapEvent(eventData));
                } else {
                    setMyEvent(null);
                }
            })
            .catch(err => console.error("Failed to load staff dashboard", err))
            .finally(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
    }, [tick]);

    const cfg = ROLE_CFG.stf;

    if (loading) {
        return <div className="p-8 text-[#475569]" style={{ fontFamily: "Inter, sans-serif" }}>Loading your profile...</div>;
    }

    if (!myProfile) {
        return <div className="p-8 text-[#475569]" style={{ fontFamily: "Inter, sans-serif" }}>Could not load staff profile.</div>;
    }

    const stf = myProfile;
    const ev = myEvent;
    
    // Fallbacks if not assigned
    const isAssigned = !!ev;

    const actionBtn = isAssigned ? (
        <PrimaryBtn onClick={() => setView("event-dashboard")} sm><Eye size={14} strokeWidth={1.5}/> View Event</PrimaryBtn>
    ) : null;

    return (<div className="p-8">

      <PageHdr 
        title={`Welcome, ${stf.name.split(" ")[0]}`} 
        subtitle="Your permanent staff profile and current assignment"
        action={actionBtn}
      />
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-5 mb-6 flex items-center gap-5" style={{ boxShadow: CARD_SHADOW }}>
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-white text-xl font-bold shrink-0" style={{ background: cfg.color }}>
          {getInitials(stf.name)}
        </div>
        <div className="flex-1">
          <div className="text-[17px] font-semibold text-[#0F172A]" style={{ fontFamily: SG }}>{stf.name}</div>
          <div className="flex items-center gap-2 mt-1.5">
            <IDDisplay id={stf.id}/>
            <StatusPill status={stf.status || "Available"}/>
          </div>
          <div className="text-xs text-[#94A3B8] mt-1" style={{ fontFamily: INTER }}>Permanent Account — Valid across all events</div>
        </div>
        <div className="text-right mr-4">
          <div className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>Department</div>
          <div className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{stf.dept || "—"}</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#475569]" style={{ fontFamily: INTER }}>Role</div>
          <div className="text-sm font-semibold text-[#0F172A]" style={{ fontFamily: INTER }}>{stf.role || "—"}</div>
        </div>
      </div>
      
      {!isAssigned ? (
          <div className="bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] p-8 text-center text-[#475569]" style={{ fontFamily: INTER }}>
              <div className="text-lg font-semibold text-[#0F172A] mb-2" style={{ fontFamily: SG }}>No Current Assignment</div>
              You are currently in the global available pool. Wait for your organizer or AI prediction to assign you to an upcoming event.
          </div>
      ) : (
          <>
            <div className="grid grid-cols-2 gap-3 mb-6">
                {[["Event", ev.name], ["Type", ev.type], ["Venue", ev.venue], ["City", ev.city], ["Date", ev.date], ["Assigned Zone", stf.zone || "Unassigned"], ["Shift Timing", `${ev.startTime || "08:00"}–${ev.endTime || "16:00"}`], ["Assignment Status", "Active"]].map(([l, v]) => (<div key={String(l)} className="bg-white rounded-xl border border-[#E2E8F0] p-4">
                    <div className="text-xs font-semibold text-[#475569] uppercase tracking-wide mb-1" style={{ fontFamily: INTER }}>{l}</div>
                    <div className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</div>
                </div>))}
            </div>
            <VenueMap event={ev} highlightZone={stf.zone?.replace("Zone ", "") || "A"}/>
          </>
      )}
    </div>);
}
function StaffProfile({ session }) {
    const [myProfile, setMyProfile] = useState(null);
    const [myEvent, setMyEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const { tick } = useAppData();

    useEffect(() => {
        let mounted = true;
        apiGetMyStaffProfile()
            .then(profile => {
                if (!mounted) return;
                if (profile) {
                    const mappedProfile = mapStaff(profile);
                    setMyProfile(mappedProfile);
                    if (mappedProfile.eventId) {
                        return apiGetEvent(mappedProfile.eventId);
                    }
                }
                return null;
            })
            .then(eventData => {
                if (!mounted) return;
                if (eventData) {
                    setMyEvent(mapEvent(eventData));
                } else {
                    setMyEvent(null);
                }
            })
            .catch(err => console.error("Failed to load staff profile", err))
            .finally(() => { if (mounted) setLoading(false); });
        return () => { mounted = false; };
    }, [tick]);

    if (loading) {
        return <div className="p-8 text-[#475569]" style={{ fontFamily: "Inter, sans-serif" }}>Loading your profile...</div>;
    }

    if (!myProfile) {
        return <div className="p-8 text-[#475569]" style={{ fontFamily: "Inter, sans-serif" }}>Could not load staff profile.</div>;
    }

    const stf = myProfile;

    return (<div className="p-8">
      <PageHdr title="Staff Profile" subtitle="Permanent profile — persists across all events"/>
      <div className="bg-white rounded-[14px] border border-[#E2E8F0] p-8 max-w-2xl" style={{ boxShadow: CARD_SHADOW }}>
        <div className="flex items-center gap-6 mb-8 pb-6 border-b border-[#E2E8F0]">
          <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-white text-2xl font-bold" style={{ background: "#D97706" }}>
            {getInitials(stf.name)}
          </div>
          <div>
            <div className="text-2xl font-bold text-[#0F172A]" style={{ fontFamily: SG }}>{stf.name}</div>
            <div className="flex items-center gap-2 mt-2">
              <IDDisplay id={stf.id}/>
              <StatusPill status={stf.status || "Available"}/>
            </div>
            <div className="text-xs text-[#94A3B8] mt-1" style={{ fontFamily: INTER }}>Permanent Account — Valid across all events</div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[
            ["Department", stf.dept || "—"],
            ["Role", stf.role || "—"],
            ["Phone", stf.phone || "—"],
            ["Email", stf.email || "—"],
            ["Employment Status", "Permanent"],
            ["Assigned Event", myEvent?.name || "None"],
            ["Assigned Zone", stf.zone || "—"],
            ["Status", stf.status || "Available"],
        ].map(([l, v]) => (<div key={String(l)} className="flex flex-col gap-0.5 p-4 bg-[#F8FAFC] rounded-xl">
              <span className="text-xs font-semibold text-[#475569] uppercase tracking-wide" style={{ fontFamily: INTER }}>{l}</span>
              <span className="text-sm font-medium text-[#0F172A]" style={{ fontFamily: INTER }}>{v}</span>
            </div>))}
        </div>
      </div>
    </div>);
}
function StaffDashboard({ session, view, setView }) {
    if (view === "home")
        return <StaffHome session={session} setView={setView}/>;
    if (view === "event-dashboard")
        return <EventDashboard session={session} isStaff={true}/>;
    if (view === "profile")
        return <StaffProfile session={session}/>;
    return <StaffHome session={session} setView={setView}/>;
}
// ─── App Root ─────────────────────────────────────────────────────────────────
export default function App() {
    // Restore session from localStorage on mount
    const [session, setSession] = useState(() => getStoredSession());
    const [view, setView] = useState("home");
    const [showSignOut, setShowSignOut] = useState(false);
    // "launch" | "login" | "signup" — pre-auth screen flow
    const [authScreen, setAuthScreen] = useState("launch");
    const handleLogin = (s) => { setSession(s); setView("home"); };
    const handleSignOut = () => { removeToken(); setSession(null); setView("home"); setShowSignOut(false); setAuthScreen("launch"); };
    if (!session) {
        return (<>
        <Toaster position="top-right" richColors/>
        {authScreen === "launch" && (<LaunchPage onSignIn={() => setAuthScreen("login")} onSignUp={() => setAuthScreen("signup")}/>)}
        {authScreen === "login" && (<LoginPage onLogin={handleLogin} onBack={() => setAuthScreen("launch")} onGoToSignUp={() => setAuthScreen("signup")}/>)}
        {authScreen === "signup" && (<SignUpPage onSignedUp={handleLogin} onBack={() => setAuthScreen("launch")} onGoToLogin={() => setAuthScreen("login")}/>)}
      </>);
    }
    return (<AppDataProvider>
      <Toaster position="top-right" richColors/>
      <div className="flex h-screen overflow-hidden" style={{ background: "#F8FAFC" }}>
        <Sidebar session={session} view={view} setView={setView} onSignOut={() => setShowSignOut(true)}/>
        <main className="flex-1 overflow-y-auto">
          {session.role === "org" && <OrganizerDashboard session={session} view={view}/>}
          {session.role === "ad" && <AdminDashboard session={session} view={view}/>}
          {session.role === "vol" && <VolunteerDashboard session={session} view={view} setView={setView}/>}
          {session.role === "stf" && <StaffDashboard session={session} view={view} setView={setView}/>}
        </main>
      </div>
      {showSignOut && <SignOutModal onConfirm={handleSignOut} onCancel={() => setShowSignOut(false)}/>}
    </AppDataProvider>);
}