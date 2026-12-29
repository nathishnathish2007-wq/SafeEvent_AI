# SafeEvent AI — Two-Service Backend Refactor

The single Spring Boot application on port 8080 is now two independently
buildable, independently runnable Spring Boot services, following the
architectural pattern of the `Two Services` reference project (auth-service /
employee-service) applied to SafeEvent's own domain. No business logic was
copied from the Employee sample.

---

## 1. Final folder structure

```text
SafeEvent-AI-Project/
│
├── 1-DATABASE-SQL/                    unchanged
│   ├── schema.sql
│   ├── data.sql
│   └── fix_passwords.sql
│
├── 2-BACKEND-ECLIPSE/
│   ├── README.txt                     NEW — setup, run, troubleshooting
│   │
│   ├── micro-service/                 NEW — port 8081
│   │   ├── pom.xml
│   │   ├── .project / .classpath / .settings/
│   │   └── src/main/
│   │       ├── java/com/safeevent/micro/
│   │       │   ├── MicroServiceApplication.java
│   │       │   ├── auth/{controller,dto,service}
│   │       │   ├── user/{controller,dto,entity,repository,service}
│   │       │   ├── security/   JwtUtil, JwtAuthenticationFilter,
│   │       │   │               CustomUserDetailsService
│   │       │   ├── config/     SecurityConfig, CorsConfig, PasswordEncoderConfig
│   │       │   └── exception/  GlobalExceptionHandler + 4 exception types
│   │       └── resources/application.properties
│   │
│   └── macro-service/                 NEW — port 8082
│       ├── pom.xml
│       ├── .project / .classpath / .settings/
│       └── src/main/
│           ├── java/com/safeevent/macro/
│           │   ├── MacroServiceApplication.java
│           │   ├── event/        + AI prediction model
│           │   ├── zone/         + occupancy-derived risk levels
│           │   ├── volunteer/    staff/    document/
│           │   ├── issue/        acknowledgement/    emergency/
│           │   ├── report/       dashboard, chart, success metrics
│           │   ├── userref/      READ-ONLY users projection
│           │   ├── security/     JwtUtil (verify only), JwtAuthenticationFilter,
│           │   │                 SafeEventPrincipal, CurrentUser
│           │   ├── config/       SecurityConfig, CorsConfig
│           │   └── exception/    GlobalExceptionHandler + 4 exception types
│           └── resources/application.properties
│
├── 3-FRONTEND-VSCODE 2/               only src/app/api.js changed
│
└── _to_delete/                        ARCHIVED — delete when you're satisfied
    ├── 2-BACKEND-ECLIPSE-old-single-service/
    ├── api.js.single-service-backup
    └── _incoming-two-service-backend.zip
```

`_to_delete/` exists because the file bridge into your machine can create and
overwrite files but cannot delete them. Remove that folder yourself once you
have confirmed the new backend runs.

---

## 2. Service responsibility

**Micro Service — identity.** Registration, login, BCrypt password hashing, JWT
issuing, the caller's own profile, and the admin user directory. It is the only
component in the system that verifies a password or signs a token. It owns one
table: `users`.

**Macro Service — operations.** Events and AI attendance prediction, zones and
crowd risk, volunteers, staff, documents, issues, acknowledgements, emergency
scenarios and services, and all dashboard/report aggregation. It authenticates
callers by verifying the JWT locally and never issues one.

The boundary was chosen from the frontend's own usage: `api.js` splits cleanly
into `/auth` + `/users` (4 calls, all identity) and everything else (36 calls,
all event operations). That is the natural seam, and it matches how the
reference project separates auth-service from employee-service.

Nothing is duplicated. There is exactly one `User` entity, one `AuthService`,
one `EventService`, one of each repository — each living in exactly one service.

---

## 3. Port configuration

| Component | Port |
|---|---|
| Frontend (Vite dev server) | 5173 |
| Micro Service | 8081 |
| Macro Service | 8082 |
| MySQL | 3306 |

Port 8080 is now free — the old single-service app no longer runs.

---

## 4. Database configuration

Both services connect to the **same existing MySQL database, `safeevent_db`**.
The separation is by table ownership, not by physical schema.

| Table | Written by | Read by |
|---|---|---|
| `users` | micro-service | micro-service; macro-service read-only (display names) |
| `events` | macro-service | macro-service |
| `zones` | macro-service | macro-service |
| `volunteers` | macro-service | macro-service |
| `staff` | macro-service | macro-service |
| `documents` | macro-service | macro-service |
| `acknowledgements` | macro-service | macro-service |
| `issues` | macro-service | macro-service |
| `emergency_scenarios` | macro-service | macro-service |
| `emergency_services` | macro-service | macro-service |

**Why one database and not two schemas.** The existing schema has five real
foreign keys pointing into `users`: `events.created_by`, `issues.reporter_id`,
`volunteers.user_id`, `staff.user_id`, `acknowledgements.user_id`. Splitting
`safeevent_db` into two physical schemas would mean dropping every one of them
and giving up referential integrity, to satisfy an aesthetic rule the reference
architecture does not actually impose. The reference project happens to use one
Oracle login for both services too. Correctness won.

**How macro-service handles the users table without owning it.** JPA
associations to `User` are gone; `created_by`, `reporter_id` and `user_id` are
plain `Long` columns, and the value is taken from the JWT's `userId` claim, so
the foreign keys stay valid. For the two response fields that show a person's
name (`EventResponse.createdByName`, `IssueResponse.reporterName`) there is a
single `@Immutable` read-only projection, `com.safeevent.macro.userref.UserRef`,
with three fields — id, name, email. No password, no role, no authentication,
and Hibernate rejects writes through it. It resolves names in one batched query
per list request rather than N+1.

**No database changes were required.** Every column the frontend needs already
exists in `schema.sql`. No new tables, no new columns, no migration.

---

## 5. API mapping

Every endpoint, and the full path from HTTP request to table:

| Method | Endpoint | Service | Controller | Service class | Table(s) |
|---|---|---|---|---|---|
| `PUT` | `/api/acknowledgements/{id}/acknowledge` | MACRO :8082 | AcknowledgementController | AcknowledgementService | acknowledgements, events |
| `PUT` | `/api/acknowledgements/{id}/confirm` | MACRO :8082 | AcknowledgementController | AcknowledgementService | acknowledgements, events |
| `DELETE` | `/api/documents/{id}` | MACRO :8082 | DocumentController | DocumentService | documents, events |
| `GET` | `/api/documents/{id}` | MACRO :8082 | DocumentController | DocumentService | documents, events |
| `PUT` | `/api/documents/{id}` | MACRO :8082 | DocumentController | DocumentService | documents, events |
| `PUT` | `/api/documents/{id}/toggle-status` | MACRO :8082 | DocumentController | DocumentService | documents, events |
| `GET` | `/api/events` | MACRO :8082 | EventController | EventService | events |
| `POST` | `/api/events` | MACRO :8082 | EventController | EventService | events |
| `GET` | `/api/events/mine` | MACRO :8082 | EventController | EventService | events |
| `GET` | `/api/events/{eventId}/acknowledgements` | MACRO :8082 | AcknowledgementController | AcknowledgementService | acknowledgements, events |
| `POST` | `/api/events/{eventId}/acknowledgements` | MACRO :8082 | AcknowledgementController | AcknowledgementService | acknowledgements, events |
| `GET` | `/api/events/{eventId}/documents` | MACRO :8082 | DocumentController | DocumentService | documents, events |
| `POST` | `/api/events/{eventId}/documents` | MACRO :8082 | DocumentController | DocumentService | documents, events |
| `GET` | `/api/events/{eventId}/emergency/scenarios` | MACRO :8082 | EmergencyController | EmergencyManagementService | emergency_scenarios, emergency_services, events |
| `GET` | `/api/events/{eventId}/emergency/services` | MACRO :8082 | EmergencyController | EmergencyManagementService | emergency_scenarios, emergency_services, events |
| `GET` | `/api/events/{eventId}/issues` | MACRO :8082 | IssueController | IssueService | events, issues |
| `POST` | `/api/events/{eventId}/issues` | MACRO :8082 | IssueController | IssueService | events, issues |
| `GET` | `/api/events/{eventId}/staff` | MACRO :8082 | StaffController | StaffService | events, staff |
| `POST` | `/api/events/{eventId}/staff` | MACRO :8082 | StaffController | StaffService | events, staff |
| `GET` | `/api/events/{eventId}/volunteers` | MACRO :8082 | VolunteerController | VolunteerService | events, volunteers |
| `POST` | `/api/events/{eventId}/volunteers` | MACRO :8082 | VolunteerController | VolunteerService | events, volunteers |
| `GET` | `/api/events/{eventId}/zones` | MACRO :8082 | ZoneController | ZoneService | events, staff, volunteers, zones |
| `POST` | `/api/events/{eventId}/zones` | MACRO :8082 | ZoneController | ZoneService | events, staff, volunteers, zones |
| `DELETE` | `/api/events/{eventId}/zones/{id}` | MACRO :8082 | ZoneController | ZoneService | events, staff, volunteers, zones |
| `GET` | `/api/events/{eventId}/zones/{id}` | MACRO :8082 | ZoneController | ZoneService | events, staff, volunteers, zones |
| `PUT` | `/api/events/{eventId}/zones/{id}` | MACRO :8082 | ZoneController | ZoneService | events, staff, volunteers, zones |
| `DELETE` | `/api/events/{id}` | MACRO :8082 | EventController | EventService | events |
| `GET` | `/api/events/{id}` | MACRO :8082 | EventController | EventService | events |
| `PUT` | `/api/events/{id}` | MACRO :8082 | EventController | EventService | events |
| `GET` | `/api/events/{id}/dashboard` | MACRO :8082 | EventController | EventService | events |
| `POST` | `/api/events/{id}/predict` | MACRO :8082 | EventController | EventService | events |
| `PUT` | `/api/events/{id}/rename` | MACRO :8082 | EventController | EventService | events |
| `GET` | `/api/issues/{id}` | MACRO :8082 | IssueController | IssueService | events, issues |
| `PUT` | `/api/issues/{id}` | MACRO :8082 | IssueController | IssueService | events, issues |
| `GET` | `/api/reports/chart-data` | MACRO :8082 | ReportController | ReportService | acknowledgements, events, issues, staff, volunteers, zones |
| `GET` | `/api/reports/dashboard-stats` | MACRO :8082 | ReportController | ReportService | acknowledgements, events, issues, staff, volunteers, zones |
| `GET` | `/api/reports/event-summary` | MACRO :8082 | ReportController | ReportService | acknowledgements, events, issues, staff, volunteers, zones |
| `GET` | `/api/reports/success-metrics` | MACRO :8082 | ReportController | ReportService | acknowledgements, events, issues, staff, volunteers, zones |
| `DELETE` | `/api/staff/{id}` | MACRO :8082 | StaffController | StaffService | events, staff |
| `GET` | `/api/staff/{id}` | MACRO :8082 | StaffController | StaffService | events, staff |
| `PUT` | `/api/staff/{id}` | MACRO :8082 | StaffController | StaffService | events, staff |
| `DELETE` | `/api/volunteers/{id}` | MACRO :8082 | VolunteerController | VolunteerService | events, volunteers |
| `GET` | `/api/volunteers/{id}` | MACRO :8082 | VolunteerController | VolunteerService | events, volunteers |
| `PUT` | `/api/volunteers/{id}` | MACRO :8082 | VolunteerController | VolunteerService | events, volunteers |
| `PUT` | `/api/volunteers/{id}/assign` | MACRO :8082 | VolunteerController | VolunteerService | events, volunteers |
| `POST` | `/api/auth/login` | MICRO :8081 | AuthController | AuthService | users |
| `POST` | `/api/auth/register` | MICRO :8081 | AuthController | AuthService | users |
| `GET` | `/api/users` | MICRO :8081 | UserController | UserService | users |
| `GET` | `/api/users/me` | MICRO :8081 | UserController | UserService | users |
| `PUT` | `/api/users/me` | MICRO :8081 | UserController | UserService | users |
| `GET` | `/api/users/{id}` | MICRO :8081 | UserController | UserService | users |

All 40 calls in `src/app/api.js` are served — verified mechanically by matching
every `apiFetch(...)` call against every `@…Mapping` annotation:

```text
POST   /api/auth/login                        → MICRO  AuthController → AuthService → UserRepository → users
POST   /api/auth/register                     → MICRO  AuthController → AuthService → UserRepository → users
GET    /api/users/me                          → MICRO  UserController → UserService → UserRepository → users
PUT    /api/users/me                          → MICRO  UserController → UserService → UserRepository → users
GET    /api/events                            → MACRO  EventController → EventService → EventRepository → events
… 35 more, all MACRO
```

Endpoints beyond the frontend's current usage (`GET /api/events/mine`,
`GET /api/users/{id}`, `PUT`/`DELETE` on zones, `GET` single-resource routes)
exist because the original backend exposed equivalents; none are orphaned.

---

## 6. Files created

**micro-service — 25 Java files + 5 config files**

```text
pom.xml, .project, .classpath, .settings/{org.eclipse.jdt.core.prefs,org.eclipse.m2e.core.prefs}
src/main/resources/application.properties
com/safeevent/micro/MicroServiceApplication.java
com/safeevent/micro/auth/controller/AuthController.java
com/safeevent/micro/auth/dto/{AuthResponse,LoginRequest,RegisterRequest}.java
com/safeevent/micro/auth/service/AuthService.java
com/safeevent/micro/user/controller/UserController.java
com/safeevent/micro/user/dto/{UserResponse,UserUpdateRequest}.java
com/safeevent/micro/user/entity/{Role,User}.java
com/safeevent/micro/user/repository/UserRepository.java
com/safeevent/micro/user/service/UserService.java
com/safeevent/micro/security/{JwtUtil,JwtAuthenticationFilter,CustomUserDetailsService}.java
com/safeevent/micro/config/{SecurityConfig,CorsConfig,PasswordEncoderConfig}.java
com/safeevent/micro/exception/{GlobalExceptionHandler,ErrorResponse,BadRequestException,
                               DuplicateResourceException,ResourceNotFoundException,
                               UnauthorizedException}.java
```

**macro-service — 81 Java files + 5 config files**

```text
pom.xml, .project, .classpath, .settings/{…}
src/main/resources/application.properties
com/safeevent/macro/MacroServiceApplication.java
com/safeevent/macro/event/…          (controller, 6 DTOs, entity, repository, service)
com/safeevent/macro/zone/…           (controller, 3 DTOs, entity, repository, service)
com/safeevent/macro/volunteer/…      (controller, 4 DTOs, entity, repository, service)
com/safeevent/macro/staff/…          (controller, 3 DTOs, entity, repository, service)
com/safeevent/macro/document/…       (controller, 2 DTOs, entity, repository, service)
com/safeevent/macro/issue/…          (controller, 3 DTOs, entity, repository, service)
com/safeevent/macro/acknowledgement/… (controller, 2 DTOs, entity, repository, service)
com/safeevent/macro/emergency/…      (controller, 2 DTOs, 2 entities, 2 repositories, service)
com/safeevent/macro/report/…         (controller, 4 DTOs, service)
com/safeevent/macro/userref/{UserRef,UserRefRepository,UserDirectory}.java
com/safeevent/macro/security/{JwtUtil,JwtAuthenticationFilter,SafeEventPrincipal,CurrentUser}.java
com/safeevent/macro/config/{SecurityConfig,CorsConfig}.java
com/safeevent/macro/exception/{…6 files}.java
```

**Other**

```text
2-BACKEND-ECLIPSE/README.txt
```

---

## 7. Files modified

```text
3-FRONTEND-VSCODE 2/src/app/api.js     the ONLY frontend change
```

---

## 8. Files removed

Nothing was deleted. The old single-service backend was **moved**, not removed:

```text
2-BACKEND-ECLIPSE/{src,pom.xml,README.txt,.classpath,.project,.factorypath,.settings,target}
    → _to_delete/2-BACKEND-ECLIPSE-old-single-service/

3-FRONTEND-VSCODE 2/src/app/api.js (original)
    → _to_delete/api.js.single-service-backup
```

Delete `_to_delete/` yourself once the new services are running.

---

## 9. Maven commands

```bash
cd "2-BACKEND-ECLIPSE/micro-service"
mvn clean
mvn test
mvn package
mvn spring-boot:run          # starts on 8081
```

```bash
cd "2-BACKEND-ECLIPSE/macro-service"
mvn clean
mvn test
mvn package
mvn spring-boot:run          # starts on 8082
```

Run them in two separate terminals. Start micro-service first so a token can be
obtained. Both are plain executable jars — `target/micro-service.jar` and
`target/macro-service.jar` — so `java -jar` works too.

In Eclipse: **File → Import → Maven → Existing Maven Projects**, browse to
`2-BACKEND-ECLIPSE`, and Eclipse will offer **both** poms. Tick both, Finish,
then right-click each `*ServiceApplication.java` → **Run As → Spring Boot App**.

---

## 10. Frontend configuration

`src/app/api.js` — already applied. One constant became two, and `apiFetch`
gained a third parameter:

```javascript
// before
const API_BASE = "http://localhost:8080/api";
async function apiFetch(endpoint, options = {}) {
    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });

// after
const AUTH_BASE = "http://localhost:8081/api";  // micro-service
const CORE_BASE = "http://localhost:8082/api";  // macro-service
async function apiFetch(endpoint, options = {}, base = CORE_BASE) {
    const res = await fetch(`${base}${endpoint}`, { ...options, headers });
```

Four functions pass `AUTH_BASE` — `apiLogin`, `apiRegister`,
`apiGetCurrentUser`, `apiUpdateCurrentUser`. Every other function is untouched
and defaults to `CORE_BASE`.

**Nothing else in the frontend changed.** Every exported function keeps its
name, arguments and return shape, so `App.jsx` and all components work exactly
as before. No UI was redesigned.

---

## 11. Database setup

No schema changes are needed. Run these once in MySQL Workbench:

```sql
-- 1. Tables (creates safeevent_db if absent)
SOURCE 1-DATABASE-SQL/schema.sql;

-- 2. Demo data — users, events, zones, rosters, documents, emergency data
SOURCE 1-DATABASE-SQL/data.sql;

-- 3. Only if login fails: reset the BCrypt hashes to the demo passwords
SOURCE 1-DATABASE-SQL/fix_passwords.sql;
```

Or from a terminal:

```bash
mysql -u root -p < 1-DATABASE-SQL/schema.sql
mysql -u root -p < 1-DATABASE-SQL/data.sql
```

Then set your MySQL password in **both** files:

```text
2-BACKEND-ECLIPSE/micro-service/src/main/resources/application.properties
2-BACKEND-ECLIPSE/macro-service/src/main/resources/application.properties
```

**One behaviour change worth knowing.** The old backend auto-ran `data.sql` at
startup (`spring.sql.init.mode=always`). Both new services set
`spring.sql.init.mode=never`. With two services live, both would race to seed
the same database, and macro-service's rows reference `users.id` — it would try
to insert events before micro-service had created the users they point at, and
`INSERT IGNORE` would silently swallow the foreign-key failure, leaving you with
missing events and no error. Seeding once, explicitly, from `1-DATABASE-SQL` is
deterministic.

---

## 12. Testing procedure

### Step 1 — Database

```bash
mysql -u root -p -e "USE safeevent_db; SELECT COUNT(*) FROM users; SELECT COUNT(*) FROM events;"
# expect 4 users, 2 events
```

### Step 2 — Micro Service

```bash
cd "2-BACKEND-ECLIPSE/micro-service" && mvn clean spring-boot:run
```

Console should end with `Started MicroServiceApplication`. Then:

```bash
# Login — expect 200 and a token
curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@safeevent.in","password":"admin123"}'

# Wrong password — expect 401, message "Invalid email or password"
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@safeevent.in","password":"wrong"}'

# Register — expect 201
curl -s -X POST http://localhost:8081/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Organizer","email":"test@safeevent.in","password":"test123","role":"ORGANIZER"}'

# Duplicate email — expect 409
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8081/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@safeevent.in","password":"test123","role":"ORGANIZER"}'

# Protected route without a token — expect 401
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8081/api/users/me

# With a token — expect 200
TOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@safeevent.in","password":"admin123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -s http://localhost:8081/api/users/me -H "Authorization: Bearer $TOKEN"
```

### Step 3 — Macro Service

In a second terminal:

```bash
cd "2-BACKEND-ECLIPSE/macro-service" && mvn clean spring-boot:run
```

Then, **using the token issued by port 8081** — this is the cross-service check
that proves the shared secret works:

```bash
# No token — expect 401
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8082/api/events

# Token from the OTHER service — expect 200
curl -s http://localhost:8082/api/events            -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/zones    -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/volunteers -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/staff    -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/documents -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/issues   -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/acknowledgements -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/emergency/scenarios -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/events/1/emergency/services  -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/reports/dashboard-stats -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/reports/chart-data      -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/reports/success-metrics -H "Authorization: Bearer $TOKEN"
curl -s http://localhost:8082/api/reports/event-summary   -H "Authorization: Bearer $TOKEN"

# Tampered token — expect 401
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8082/api/events \
  -H "Authorization: Bearer ${TOKEN}x"

# The status-only PUT that used to fail with 400 — expect 200
curl -s -X PUT http://localhost:8082/api/staff/1 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"Absent"}'
curl -s -X PUT http://localhost:8082/api/volunteers/1 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"status":"Absent"}'

# AI prediction — expect a deterministic result; run it twice, same numbers
curl -s -X POST http://localhost:8082/api/events/1/predict \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"eventType":"Cultural","dayType":"Weekend"}'

# Role enforcement: log in as the volunteer, then try to create an event — expect 403
VTOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"volunteer@safeevent.in","password":"vol123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8082/api/events \
  -H "Authorization: Bearer $VTOKEN" -H "Content-Type: application/json" \
  -d '{"name":"X","type":"Cultural","date":"2026-01-01","venue":"V","city":"C"}'

# …but the volunteer CAN file an issue — expect 201
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8082/api/events/1/issues \
  -H "Authorization: Bearer $VTOKEN" -H "Content-Type: application/json" \
  -d '{"type":"Safety","priority":"High","title":"Blocked exit","zone":"Zone A","description":"Gate N2 obstructed"}'

# 404 handling — expect 404 with a JSON body
curl -s http://localhost:8082/api/events/99999 -H "Authorization: Bearer $TOKEN"
```

### Step 4 — Frontend integration

```bash
cd "3-FRONTEND-VSCODE 2" && npm run dev
```

Open http://localhost:5173 and walk through:

1. Log in as `admin@safeevent.in` / `admin123`. If the toast says
   *"Backend unavailable — using demo mode"*, micro-service is not reachable on
   8081 — the app fell back to its local demo accounts.
2. Dashboard loads events, staff, volunteers and zones (four macro-service calls).
3. Create an event → it appears with a fresh `EVT-nnn` id.
4. Run the AI prediction → attendance, confidence, density and staffing update,
   and re-running gives the same numbers.
5. Staff and Volunteer roster → flip a duty toggle. It should stick after a page
   refresh; on the old backend this silently 400'd.
6. Documents → upload, then toggle Draft/Published.
7. Acknowledgements → Acknowledge, then Confirm.
8. Report an issue as the volunteer account.
9. Emergency panel → scenarios and service numbers load.
10. Reports → dashboard stats, chart and success metrics are computed from your
    actual rows, so they change when the data changes.

Keep the browser devtools Network tab open: requests should be going to **both**
`localhost:8081` and `localhost:8082`, and none to 8080.

---

## 13. Bugs found in the existing backend and fixed

These are defects in the code as it stood, not consequences of the split.

| # | Problem | Fix |
|---|---|---|
| 1 | `PUT /api/staff/{id}` and `/api/volunteers/{id}` required every field via `@NotBlank`, but the frontend's duty toggles send only `{status}`. Every toggle 400'd — and the UI swallowed it with `.catch(() => {})`, so it looked like it worked until you refreshed. | Added `StaffUpdateRequest` / `VolunteerUpdateRequest` with all fields optional. |
| 2 | `ReportService.getChartData()` returned seven hardcoded month/value pairs. | Real predicted-vs-actual attendance grouped by event month. |
| 3 | `ReportService.getSuccessMetrics()` returned four invented constants. | Five metrics computed from rows: prediction accuracy (mean absolute % error), crowd management, staff performance, volunteer performance, emergency response. |
| 4 | `runAIPrediction()` used `Math.random()`, so attendance and confidence changed on every click and the confidence figure was meaningless. | Deterministic heuristic over capacity × event-type factor × day-type factor × duration factor. Confidence now reflects how much input data the model actually had. |
| 5 | `"EVT-" + System.currentTimeMillis().substring(8)` produced arbitrary ids that could collide. `DOC-`/`ACK-`/`ISS-` used `% 1000`, colliding roughly once a second. | Sequential `EVT-001`, `DOC-001`, `ACK-001`, `ISS-001` with a collision probe. |
| 6 | `VOL-`/`STF-` ids were numbered per event, but `volunteer_id`/`staff_id` are `UNIQUE` table-wide — adding the first volunteer to a second event threw a constraint violation. | Numbering is now global, matching the constraint. |
| 7 | `ZoneResponse.volunteersCount`/`staffCount` were hardcoded `0` with a `// Default for now` comment. | Real counts of people posted to that zone. |
| 8 | `VolunteerAssignmentRequest` required a `volunteerId` in the body that duplicated (and could contradict) the path variable. | Body is now just the destination zone, plus an optional shift. |
| 9 | Services threw bare `RuntimeException("… not found")`, which `GlobalExceptionHandler` turned into **500** instead of 404. | All use `ResourceNotFoundException` → 404. |
| 10 | The general handler returned `"An unexpected error occurred: " + ex.getMessage()`, leaking internal detail to the browser. | Full detail is logged server-side; the client gets a generic message. |
| 11 | `EventController.renameEvent` took an untyped `Map<String,String>`; a missing `name` key silently set the name to `null`. | Typed, validated `EventRenameRequest`. |
| 12 | Nested-resource endpoints never checked the parent event existed, so `GET /api/events/99999/zones` returned `200 []`. | Parent existence is verified → 404. |

---

## 14. Verification status — please read

**The two services have not been compiled.** Maven Central is blocked from the
cloud sandbox this session runs in (HTTP 403 through the egress proxy), so
`mvn package` cannot resolve `spring-boot-starter-parent` here. The Linux
workspace on your Mac has no network either, and ships Java 11 rather than 21.
Compilation has to happen in your Eclipse or your terminal, where both work.

Rather than claim a build I could not run, I checked what was checkable:

- **Cross-reference pass** over all 106 types: every `com.safeevent.*` import
  resolves; every class name matches its filename and package; every
  `Xxx.builder().field(...)` names a field that exists on the target; every
  getter/setter call resolves against the target's Lombok fields; every Spring
  Data derived query name (`findByEventIdAndZone`, `existsByZoneIdAndEventId`, …)
  maps to real entity properties; every constructor-injected collaborator
  carries a Spring stereotype; and neither service imports a class from the
  other. **No problems found.**
- **Endpoint coverage pass**: all 40 `apiFetch` calls in `api.js` matched
  against all 51 controller mappings by method and path. **40/40 served**, with
  the expected 4-in-micro / 36-in-macro split.
- **`api.js`** was parsed and loaded as an ES module by Node. **Clean.**
- **Column mapping** was checked by hand against `schema.sql` for all ten
  tables, including every explicit `@Column(name=…)`.

What this cannot catch: a genuine type error inside a method body, a Lombok
annotation-processing quirk, or a Hibernate mapping that is syntactically fine
but wrong at runtime. Run `mvn clean package` in both services first — if
anything fails to compile, send me the error output and I will fix it.
